import AVFoundation
import StoreKit
import SwiftUI
import UIKit
import WebKit
import WidgetKit

/// 나의 단어장. 화면과 기능은 ../의 웹 파일 그대로이고, 여기서는 그 파일을 띄우고
/// 저장, 파일 내보내기, 복사, 발음, 결제, 광고만 아이폰 기능으로 잇는다. 결제(애플)와 광고(구글) 말고는 인터넷을 쓰지 않는다.
@main
struct MyCardsApp: App {
    var body: some Scene {
        WindowGroup {
            screen.onOpenURL { CardsController.open($0) }
        }
    }
}

extension MyCardsApp {
    @ViewBuilder private var screen: some View {
        #if DEBUG
        if ProcessInfo.processInfo.environment["CARDS_WIDGETS"] != nil { WidgetGallery() } else { CardsScreen().ignoresSafeArea() }
        #else
        CardsScreen().ignoresSafeArea()
        #endif
    }
}

struct CardsScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CardsController { CardsController() }
    func updateUIViewController(_ controller: CardsController, context: Context) {}
}

final class CardsController: UIViewController {
    private var web: WKWebView!
    private let store = CardStore()
    private let voice = AVSpeechSynthesizer()
    private var speaking: [ObjectIdentifier: Int] = [:]
    private lazy var ad = AdBanner(in: self) { [weak self] on in
        self?.web.evaluateJavaScript("window.__ad && void __ad(\(on))", completionHandler: nil)
    }

    // MARK: 위젯에서 누른 카드

    private static weak var current: CardsController?
    private static var asked: String?

    /// mycards://card/<번호>. 화면이 아직 준비되지 않았으면 웹이 시작하면서 가져간다.
    static func open(_ url: URL) {
        guard url.host() == "card", !url.lastPathComponent.isEmpty else { return }
        asked = url.lastPathComponent
        current?.web?.evaluateJavaScript("window.__opened && void __opened()")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        voice.delegate = self
        Self.current = self
        #if DEBUG
        if let url = ProcessInfo.processInfo.environment["CARDS_OPEN"].flatMap(URL.init(string:)) { Self.open(url) }
        #endif
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.duckOthers])

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleFiles(), forURLScheme: "cards")
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "cards")
        config.userContentController.addUserScript(
            WKUserScript(source: Self.bridge(), injectionTime: .atDocumentStart, forMainFrameOnly: true))

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        web.scrollView.backgroundColor = .systemBackground
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        watchShop()
        web.load(URLRequest(url: URL(string: "cards://app/index.html")!))
        // 설정 앱에서 목소리를 새로 받으면 목록을 다시 읽는다.
        NotificationCenter.default.addObserver(
            forName: AVSpeechSynthesizer.availableVoicesDidChangeNotification, object: nil, queue: .main
        ) { [weak self] _ in self?.web.evaluateJavaScript("window.__loadVoices && __loadVoices()") }
    }

    /// 다른 기기에서 샀거나, 보호자가 승인했거나, 환불된 것을 화면에 알린다.
    private func watchShop() {
        if Shop.trial { return }
        Task { [weak self] in
            for await result in StoreKit.Transaction.updates {
                if case .verified(let t) = result { await t.finish() }
                let owned = await Shop.owned().map { "\"\($0)\"" }.joined(separator: ",")
                self?.web.evaluateJavaScript("window.__shop && void __shop([\(owned)])", completionHandler: nil)
            }
        }
    }

    private static func bridge() -> String {
        let file = Bundle.main.url(forResource: "bridge", withExtension: "js")!
        let langs = (try? JSONEncoder().encode(Locale.preferredLanguages)).flatMap { String(data: $0, encoding: .utf8) }
        return try! String(contentsOf: file, encoding: .utf8).replacingOccurrences(of: "__LANGS__", with: langs ?? "[\"en\"]", options: [], range: nil)
    }

    // MARK: 발음

    private func voices() -> [[String: String]] {
        AVSpeechSynthesisVoice.speechVoices().filter { !$0.voiceTraits.contains(.isNoveltyVoice) }.map {
            let quality = $0.quality == .premium ? " (Premium)" : $0.quality == .enhanced ? " (Enhanced)" : ""
            return ["name": $0.name.contains("(") ? $0.name : $0.name + quality, "lang": $0.language, "voiceURI": $0.identifier]
        }
    }

    private func speak(_ m: [String: Any]) {
        voice.stopSpeaking(at: .immediate)
        let u = AVSpeechUtterance(string: m["text"] as? String ?? "")
        let picked = m["voice"] as? String ?? ""
        u.voice = AVSpeechSynthesisVoice(identifier: picked) ?? AVSpeechSynthesisVoice(language: m["lang"] as? String)
        let rate = Float((m["rate"] as? NSNumber)?.doubleValue ?? 1)
        // 웹의 1배가 아이폰의 0.5다. 빠른 쪽은 아이폰이 더 가파르게 빨라진다.
        u.rate = rate <= 1 ? AVSpeechUtteranceDefaultSpeechRate * rate : AVSpeechUtteranceDefaultSpeechRate + (rate - 1) * 0.25
        speaking[ObjectIdentifier(u)] = (m["id"] as? NSNumber)?.intValue ?? 0
        voice.speak(u)
    }

    private func tell(_ u: AVSpeechUtterance, _ what: String, done: Bool) {
        let key = ObjectIdentifier(u)
        guard let id = speaking[key] else { return }
        if done { speaking[key] = nil }
        web.evaluateJavaScript("window.__spoke && __spoke(\(id), '\(what)')")
    }

    // MARK: 파일 내보내기

    private func export(_ name: String, _ data: Data, reply: @escaping (Any?, String?) -> Void) {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(name.replacingOccurrences(of: "/", with: "-"))
        do { try data.write(to: file, options: .atomic) } catch { return reply(nil, error.localizedDescription) }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.completionWithItemsHandler = { _, done, _, _ in
            try? FileManager.default.removeItem(at: file)
            reply(done, nil)
        }
        present(sheet, animated: true)
    }
}

extension CardsController: WKScriptMessageHandlerWithReply {
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let m = message.body as? [String: Any], let op = m["op"] as? String else { return reply(nil, "bad message") }
        switch op {
        case "load": store.load { reply($0, nil) }
        case "put": store.put(m["store"] as? String ?? "docs", m["rows"] as? [String: String] ?? [:]) { reply(true, $0) }
        case "media": store.media(m["key"] as? String ?? "") { reply($0 ?? NSNull(), nil) }
        case "widget":
            store.widget(m["text"] as? String ?? "") {
                WidgetCenter.shared.reloadAllTimelines()
                reply(true, $0)
            }
        case "opened":
            reply(Self.asked ?? NSNull(), nil)
            Self.asked = nil
        case "save": export(m["name"] as? String ?? "cards.json", (m["data"] as? String).flatMap { Data(base64Encoded: $0) } ?? Data((m["text"] as? String ?? "").utf8), reply: reply)
        case "ad":
            ad.place((m["bottom"] as? NSNumber).map { CGFloat($0.doubleValue) })
            reply(true, nil)
        case "shop":
            if Shop.trial { return reply(nil, "trial") }
            Task { reply(await Shop.owned(), nil) }
        case "price": Task { reply(await Shop.prices(m["ids"] as? [String] ?? []), nil) }
        case "buy": Task { reply(await Shop.buy(m["id"] as? String ?? ""), nil) }
        case "restore": Task { reply(await Shop.restore(), nil) }
        case "copy": UIPasteboard.general.string = m["text"] as? String; reply(true, nil)
        case "voices": reply(voices(), nil)
        case "speak": speak(m); reply(true, nil)
        case "buzz": // 진동
            switch m["kind"] as? String {
            case "ok": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "no": UINotificationFeedbackGenerator().notificationOccurred(.error)
            case "near", "edge": UIImpactFeedbackGenerator(style: .light).impactOccurred()
            case "tick": UISelectionFeedbackGenerator().selectionChanged()
            default: UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            }
            reply(true, nil)
        case "hush": voice.stopSpeaking(at: .immediate); reply(true, nil)
        default: reply(nil, "unknown op")
        }
    }
}

extension CardsController: AVSpeechSynthesizerDelegate {
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didStart u: AVSpeechUtterance) { tell(u, "start", done: false) }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { tell(u, "end", done: true) }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) { speaking[ObjectIdentifier(u)] = nil }
}

extension CardsController: WKNavigationDelegate, WKUIDelegate {
    /// 앱의 파일만 앱 안에서 연다. 다른 AI로 가는 링크는 사파리나 그 앱으로 보낸다.
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, url.scheme != "cards", url.scheme != "about" else { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    /// 메모리가 모자라 화면이 꺼졌으면 다시 띄운다. 카드는 파일에 있어 그대로다.
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    #if DEBUG
    /// 자동 검사용: CARDS_JS에 적힌 자바스크립트를 돌리고 결과를 찍는다.
    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
        guard let js = ProcessInfo.processInfo.environment["CARDS_JS"] else { return }
        w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { print("CHECK", $0); fflush(stdout) }
    }
    #endif
}

/// 한 번 사면 계속 쓰는 상품(비소모성). 화면에서는 평생 이용권(기능만 연다)을 full, 단어장 하나를 toeic, ja-travel처럼 부른다.
/// 상품 번호에는 -를 쓸 수 없어 _로 바꾼다. 샀는지는 애플이 기기에 남긴 영수증으로 확인한다.
@MainActor
enum Shop {
    private static let full = "com.leylos.mywords.full"
    private static let pack = "com.leylos.mywords.pack."

    /// 무료 개발자 계정으로 내 아이폰에 깔아 보는 시험용(앱 번호가 .test로 끝남). 살 수 없으므로 잠그지 않는다.
    static let trial = Bundle.main.bundleIdentifier?.hasSuffix(".test") == true

    static func product(_ name: String) -> String { name == "full" ? full : pack + name.replacingOccurrences(of: "-", with: "_") }

    static func name(_ product: String) -> String? {
        if product == full { return "full" }
        return product.hasPrefix(pack) ? String(product.dropFirst(pack.count)).replacingOccurrences(of: "_", with: "-") : nil
    }

    static func prices(_ names: [String]) async -> [String: String] {
        var out: [String: String] = [:]
        for p in (try? await Product.products(for: names.map(product))) ?? [] {
            if let n = name(p.id) { out[n] = p.displayPrice }
        }
        return out
    }

    static func owned() async -> [String] {
        var out: [String] = []
        for await result in StoreKit.Transaction.currentEntitlements {
            if case .verified(let t) = result, t.revocationDate == nil, let n = name(t.productID) { out.append(n) }
        }
        return out
    }

    static func buy(_ name: String) async -> String {
        guard let item = (try? await Product.products(for: [product(name)]))?.first,
              let result = try? await item.purchase() else { return "fail" }
        switch result {
        case .success(.verified(let t)):
            await t.finish()
            return "done"
        case .userCancelled: return "cancel"
        case .pending: return "pending"
        default: return "fail"
        }
    }

    static func restore() async -> [String] {
        try? await AppStore.sync()
        return await owned()
    }
}

/// 카드와 기록. 한 항목이 파일 하나이고, 아이폰 백업에 들어간다.
final class CardStore: @unchecked Sendable {
    private let queue = DispatchQueue(label: "cards.store", qos: .userInitiated)
    private let root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("cards")

    private func file(_ store: String, _ key: String) -> URL {
        let name = key.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? key
        return root.appendingPathComponent(store == "media" ? "media" : "docs").appendingPathComponent(name)
    }

    func load(_ done: @escaping ([String: String]) -> Void) {
        queue.async { [self] in
            var out: [String: String] = [:]
            let files = (try? FileManager.default.contentsOfDirectory(at: root.appendingPathComponent("docs"), includingPropertiesForKeys: nil)) ?? []
            for f in files { if let key = f.lastPathComponent.removingPercentEncoding, let text = try? String(contentsOf: f, encoding: .utf8) { out[key] = text } }
            let all = out
            DispatchQueue.main.async { done(all) }
        }
    }

    func put(_ store: String, _ rows: [String: String], _ done: @escaping (String?) -> Void) {
        queue.async { [self] in
            var failed: String?
            do {
                try FileManager.default.createDirectory(at: root.appendingPathComponent(store == "media" ? "media" : "docs"), withIntermediateDirectories: true)
                for (k, v) in rows { try Data(v.utf8).write(to: file(store, k), options: .atomic) }
            } catch { failed = error.localizedDescription }
            let result = failed
            DispatchQueue.main.async { done(result) }
        }
    }

    /// 위젯이 읽을 요약. 공용 폴더를 못 쓰면(서명에 App Groups가 없으면) 위젯만 비고 앱은 그대로 된다.
    func widget(_ text: String, _ done: @escaping (String?) -> Void) {
        queue.async {
            var failed: String?
            do {
                guard let file = Snapshot.file else { throw CocoaError(.fileNoSuchFile) }
                try Data(text.utf8).write(to: file, options: .atomic)
            } catch { failed = error.localizedDescription }
            let result = failed
            DispatchQueue.main.async { done(result) }
        }
    }

    func media(_ key: String, _ done: @escaping (String?) -> Void) {
        queue.async { [self] in
            let text = try? String(contentsOf: file("media", key), encoding: .utf8)
            DispatchQueue.main.async { done(text) }
        }
    }
}

/// cards://app/… 주소로 앱에 담긴 웹 파일을 내준다.
final class BundleFiles: NSObject, WKURLSchemeHandler {
    private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "woff2": "font/woff2", "txt": "text/plain"]

    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let base = Bundle.main.resourceURL?.standardizedFileURL else { return task.didFailWithError(URLError(.badURL)) }
        let file = base.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(base.path + "/"), let type = Self.types[file.pathExtension], var data = try? Data(contentsOf: file) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        if file.lastPathComponent == "index.html", let html = String(data: data, encoding: .utf8) {
            // 인터넷 글꼴 대신 앱에 담긴 글꼴을 쓴다.
            data = Data(html.replacingOccurrences(of: "https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css", with: "offline/pretendard.css").utf8)
        }
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type.hasPrefix("text") ? type + "; charset=utf-8" : type, "Content-Length": "\(data.count)"])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}
}
