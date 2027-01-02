import SwiftUI
import UIKit
import WebKit
import WidgetKit

/// 나의 노트. 화면과 기능은 app 폴더의 웹 파일 그대로이고, 여기서는 그 파일을 띄우고
/// 저장, 파일 내보내기, 복사, 바깥 링크만 아이폰 기능으로 잇는다. 인터넷은 PubMed를 찾을 때, 유튜브를 볼 때, 무료에서 PDF나 JPG로 내보내며 광고를 받을 때만 쓴다.
@main
struct MyNotesApp: App {
    var body: some Scene {
        WindowGroup {
            NoteScreen().ignoresSafeArea()
                .onOpenURL { NoteController.go($0) } // 홈 화면 위젯에서 눌렀을 때
                .handlesExternalEvents(preferring: ["*"], allowing: ["*"]) // 아이패드에서 창을 새로 띄우지 않는다
        }
    }
}

struct NoteScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> NoteController { NoteController() }
    func updateUIViewController(_ controller: NoteController, context: Context) {}
}

final class NoteController: UIViewController {
    private var web: WKWebView!
    private let store = NoteStore()
    private lazy var cloud = NoteCloud(store)
    private let shop = Shop()
    private let ads = Ads()
    private let translator = Translator()
    private var player: VideoPanel?
    private static weak var shown: NoteController?
    private static var link: URL?
    private var loaded = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(NoteFiles(store), forURLScheme: "note")
        config.allowsInlineMediaPlayback = true
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "note")
        // 앱 안의 이름도 홈 화면에 보이는 이름과 같은 언어로
        config.userContentController.addUserScript(WKUserScript(source: "window.appLang = '\(Bundle.main.preferredLocalizations.first ?? "en")'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        for name in ["pubmed", "bridge", "widget"] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "js", subdirectory: "web"),
                  let source = try? String(contentsOf: url, encoding: .utf8) else { fatalError("web/\(name).js가 앱에 없습니다") }
            config.userContentController.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        Self.shown = self
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsLinkPreview = false
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        web.scrollView.backgroundColor = .systemBackground
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        let pencil = UIPencilInteraction()
        pencil.delegate = self
        view.addInteraction(pencil)
        web.load(URLRequest(url: URL(string: "note://app/index.html")!))
        shop.watch { [weak self] own in self?.web.evaluateJavaScript("window.__shop && __shop(\(own))") }
        NotificationCenter.default.addObserver(self, selector: #selector(leave), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    /// 위젯에서 누른 자리로 간다. 앱이 막 켜지는 중이면 화면이 다 뜬 뒤에 간다.
    static func go(_ url: URL) {
        link = url
        shown?.follow()
    }

    private func follow() {
        guard loaded, let url = Self.link else { return }
        Self.link = nil
        if url.isFileURL { return bring(url) }
        web.callAsyncJavaScript("await window.__go(url)", arguments: ["url": url.absoluteString], in: nil, in: .page)
    }

    /// 파일 앱이나 메시지에서 누른 .mynotes 파일. 앱의 폴더로 옮겨 담은 뒤, 지금 자료와 합칠지는 화면 쪽에서 묻는다.
    private func bring(_ url: URL) {
        let open = url.startAccessingSecurityScopedResource()
        store.run({ [weak self] _, error in
            if open { url.stopAccessingSecurityScopedResource() }
            guard error == nil else { return }
            self?.web.evaluateJavaScript("window.__import && __import(); true")
        }) { store in
            try store.adopt(url, "blobs", "_import")
            if url.path.contains("/Documents/Inbox/") { try? FileManager.default.removeItem(at: url) }
            return true
        }
    }

    /// 다른 앱으로 넘어갈 때 쓰던 글을 마저 저장하고, 바뀐 것을 iCloud에 백업한다.
    @objc private func leave() {
        let app = UIApplication.shared
        var id = UIBackgroundTaskIdentifier.invalid
        let end = { if id != .invalid { app.endBackgroundTask(id); id = .invalid } }
        id = app.beginBackgroundTask { [cloud] in cloud.pause(); end() }
        // 화면 쪽의 답이 늦거나 오지 않아도 이미 저장된 것은 백업한다
        var heard = false
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [store, cloud] in if !heard { store.settle { cloud.save() } } }
        web.evaluateJavaScript("window.__leave && __leave(); true") { [store, cloud] _, _ in
            heard = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { store.settle { cloud.save(end) } } // 마저 저장한 뒤에 iCloud로
        }
    }

    /// 공유 창을 띄운다. '파일에 저장', 에어드롭, 메일, 다른 앱으로 보내기가 여기 있다.
    private func share(_ files: [URL], _ reply: @escaping (Any?, String?) -> Void) {
        let sheet = UIActivityViewController(activityItems: files, applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        sheet.completionWithItemsHandler = { _, done, _, _ in
            for f in files { try? FileManager.default.removeItem(at: f.deletingLastPathComponent()) }
            reply(done, nil)
        }
        present(sheet, animated: true)
    }
}

/// 애플펜슬 몸통을 두 번 톡톡 치면 지우개와 쓰던 도구를 오간다. 아이패드 설정에서 이 동작을 껐으면 따른다.
extension NoteController: UIPencilInteractionDelegate {
    func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
        guard UIPencilInteraction.preferredTapAction != .ignore else { return }
        web.evaluateJavaScript("window.__pencil && __pencil()")
    }
}

extension NoteController: WKScriptMessageHandlerWithReply {
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let m = message.body as? [String: Any], let op = m["op"] as? String else { return reply(nil, "bad message") }
        func s(_ k: String) -> String { m[k] as? String ?? "" }
        let box = s("store"), key = s("key"), id = s("id")
        switch op {
        case "list": let prefix = s("prefix"); store.run(reply) { try $0.list(box, prefix) }
        case "get": store.run(reply) { try $0.get(box, key) as Any? ?? NSNull() }
        case "has": store.run(reply) { FileManager.default.fileExists(atPath: $0.file(box, key).path) }
        case "set": let value = s("value"); store.run(reply) { try $0.set(box, key, value); return true }
        case "del": store.run(reply) { try $0.del(box, key); return true }
        case "chunk": let first = m["first"] as? Bool ?? false, data = s("data"); store.run(reply) { try $0.chunk(id, first, data); return true }
        case "keep": store.run(reply) { try $0.keep(id, box, key); return true }
        case "share":
            let files = m["files"] as? [[String: String]] ?? [["id": id, "name": s("name")]]
            store.run({ [weak self] paths, error in
                guard let self, let paths = paths as? [String], !paths.isEmpty else { return reply(nil, error ?? "no file") }
                self.share(paths.map { URL(fileURLWithPath: $0) }, reply)
            }) { store in try files.map { try store.named($0["id"] ?? "", $0["name"] ?? "").path } }
        case "copy": UIPasteboard.general.string = s("text"); reply(true, nil)
        case "copyImage":
            guard let data = Data(base64Encoded: s("data")), let image = UIImage(data: data) else { return reply(nil, "bad image") }
            UIPasteboard.general.image = image; reply(true, nil)
        case "paste":
            let board = UIPasteboard.general
            if let data = board.image?.jpegData(compressionQuality: 0.92) { reply(["image": "data:image/jpeg;base64," + data.base64EncodedString()], nil) } else { reply(["text": board.string ?? board.url?.absoluteString ?? ""], nil) }
        case "widget":
            let value = s("value")
            store.run({ done, error in
                if done as? Bool == true { WidgetCenter.shared.reloadAllTimelines() }
                reply(done, error)
            }) { _ in
                // 위젯과 함께 쓰는 폴더가 없으면(서명할 때 App Groups를 빼면) 앱만 그대로 쓴다
                guard let file = Board.file else { return false }
                try Data(value.utf8).write(to: file, options: .atomic)
                return true
            }
        case "video":
            player?.close(); player = nil
            if VideoPanel.valid(id) {
                func n(_ k: String) -> CGFloat { CGFloat((m[k] as? NSNumber)?.doubleValue ?? 0) }
                let panel = VideoPanel(id: id, start: Int(n("at")), over: CGRect(x: n("x"), y: n("y"), width: n("w"), height: 0), in: view)
                view.addSubview(panel); player = panel
            }
            reply(true, nil)
        case "shop":
            let act = s("act")
            Task { @MainActor in reply(await shop.answer(act), nil) }
        case "ad":
            let act = s("act")
            Task { @MainActor in
                if await shop.owned() { return reply([:], nil) }
                reply(await ads.answer(act, in: self), nil)
            }
        case "cloud": cloud.answer(m, reply)
        case "trans":
            let act = s("act"), to = s("to"), list = m["list"] as? [String] ?? []
            Task { @MainActor in reply(await translator.answer(act, list, to, in: self), nil) }
        case "peek":
            guard VideoPanel.valid(id) else { return reply(nil, "bad id") }
            Task { @MainActor in reply(await VideoPanel.peek(id), nil) }
        default: reply(nil, "unknown op")
        }
    }
}

extension NoteController: WKNavigationDelegate, WKUIDelegate {
    /// 앱의 파일만 앱 안에서 연다. 사전, 번역, 논문 링크는 사파리나 그 앱으로 보낸다.
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, !["note", "about", "blob"].contains(url.scheme ?? "") else { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    /// 메모리가 모자라 화면이 꺼졌으면 다시 띄운다. 자료는 파일에 있고, 보던 쪽도 다시 열린다.
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { loaded = false; w.reload() }

    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        follow()
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [cloud] in cloud.save() } // 지난번에 하다 만 백업이 있으면 잇는다
        #if DEBUG // 자동 검사용: NOTES_URL은 위젯에서 누른 것처럼 열고, NOTES_JS에 적힌 자바스크립트는 돌려서 결과를 찍는다.
        if let u = ProcessInfo.processInfo.environment["NOTES_URL"].flatMap({ URL(string: $0) }) { Self.go(u) }
        guard let js = ProcessInfo.processInfo.environment["NOTES_JS"] else { return }
        w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { print("CHECK", $0); fflush(stdout) }
        #endif
    }
}

/// 유튜브를 앱 안에서 보는 작은 창. 카드가 있던 자리에 뜨고, 위쪽을 잡아 옮긴다. 노트를 넘겨도 계속 재생된다.
/// 유튜브는 어느 앱이 여는지(Referer)를 요구해서, 앱 이름을 주소로 삼은 별도의 웹 화면에서 연다.
final class VideoPanel: UIView, WKNavigationDelegate, WKUIDelegate {
    private static let home = URL(string: "https://" + (Bundle.main.bundleIdentifier ?? "com.leylos.mynotes"))!
    private static let bar: CGFloat = 40
    private let web: WKWebView

    static func valid(_ id: String) -> Bool { id.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil }

    init(id: String, start: Int, over: CGRect, in host: UIView) {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        web = WKWebView(frame: .zero, configuration: config)
        let safe = host.bounds.inset(by: host.safeAreaInsets).insetBy(dx: 8, dy: 8)
        let w = min(max(over.width, 300), safe.width, 640), h = w * 9 / 16 + Self.bar
        super.init(frame: CGRect(x: min(max(over.minX, safe.minX), safe.maxX - w), y: min(max(over.minY - Self.bar, safe.minY), max(safe.minY, safe.maxY - h)), width: w, height: h))
        backgroundColor = .black
        layer.cornerRadius = 14
        clipsToBounds = true
        autoresizingMask = [.flexibleLeftMargin, .flexibleRightMargin, .flexibleTopMargin, .flexibleBottomMargin]

        web.frame = CGRect(x: 0, y: Self.bar, width: w, height: h - Self.bar)
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.isScrollEnabled = false
        web.navigationDelegate = self
        web.uiDelegate = self
        addSubview(web)

        let grip = UIView(frame: CGRect(x: w / 2 - 20, y: Self.bar / 2 - 2.5, width: 40, height: 5))
        grip.backgroundColor = UIColor(white: 1, alpha: 0.45)
        grip.layer.cornerRadius = 2.5
        addSubview(grip)
        let shut = UIButton(type: .system, primaryAction: UIAction(image: UIImage(systemName: "xmark")) { [weak self] _ in self?.close() })
        shut.frame = CGRect(x: w - 48, y: 0, width: 48, height: Self.bar)
        shut.tintColor = .white
        shut.accessibilityLabel = Say.t("영상 닫기")
        addSubview(shut)
        addGestureRecognizer(UIPanGestureRecognizer(target: self, action: #selector(drag)))

        let page = "<!doctype html><meta name=viewport content='width=device-width'><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;background:#000;overflow:hidden}</style><iframe src='https://www.youtube.com/embed/\(id)?playsinline=1&autoplay=1&rel=0&start=\(max(0, start))' allow='autoplay; encrypted-media; picture-in-picture; fullscreen' allowfullscreen referrerpolicy='strict-origin-when-cross-origin'></iframe>"
        web.loadHTMLString(page, baseURL: Self.home)
    }

    required init?(coder: NSCoder) { fatalError("쓰지 않음") }

    func close() {
        web.stopLoading()
        web.loadHTMLString("", baseURL: nil)
        removeFromSuperview()
    }

    @objc private func drag(_ g: UIPanGestureRecognizer) {
        guard let host = superview else { return }
        let d = g.translation(in: host), safe = host.bounds.inset(by: host.safeAreaInsets)
        g.setTranslation(.zero, in: host)
        frame.origin.x = min(max(frame.minX + d.x, safe.minX + 60 - bounds.width), safe.maxX - 60)
        frame.origin.y = min(max(frame.minY + d.y, safe.minY), safe.maxY - Self.bar)
    }

    /// 재생 창 안에서 누른 바깥 링크는 사파리나 유튜브 앱으로 보낸다.
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard action.navigationType == .linkActivated, let url = action.request.url, url.scheme == "https" else { return decisionHandler(.allow) }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    /// 제목과 미리보기 그림. 못 받으면 빈 값으로 둔다.
    static func peek(_ id: String) async -> [String: String] {
        var out: [String: String] = [:]
        if let url = URL(string: "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D\(id)"), let (data, _) = try? await URLSession.shared.data(from: url),
           let info = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let title = info["title"] as? String { out["title"] = title }
        for size in ["maxresdefault", "mqdefault"] {
            guard let url = URL(string: "https://i.ytimg.com/vi/\(id)/\(size).jpg"), let (data, answer) = try? await URLSession.shared.data(from: url), (answer as? HTTPURLResponse)?.statusCode == 200 else { continue }
            out["image"] = "data:image/jpeg;base64," + data.base64EncodedString()
            break
        }
        return out
    }
}

/// 자료, 필기, PDF. 한 항목이 파일 하나이고, 아이폰 백업(iCloud, 맥)에 들어간다.
final class NoteStore: @unchecked Sendable {
    private let queue = DispatchQueue(label: "notes.store", qos: .userInitiated)
    private let fm = FileManager.default
    private let root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("notes")
    private let temp = FileManager.default.temporaryDirectory.appendingPathComponent("notes")
    private static let boxes: Set<String> = ["items", "ann", "misc", "blobs"]

    init() { try? fm.removeItem(at: temp) }

    /// 일을 차례대로 하나씩 하고, 답은 화면 쪽 줄에서 돌려준다.
    func run(_ reply: @escaping (Any?, String?) -> Void, _ work: @escaping (NoteStore) throws -> Any) {
        queue.async { [self] in
            var value: Any?, failed: String?
            do { value = try work(self) } catch { failed = error.localizedDescription }
            let result = (value, failed)
            DispatchQueue.main.async { reply(result.0, result.1) }
        }
    }

    /// 부른 줄에서 기다렸다가 바로 받는다. 화면 쪽 줄에서는 부르지 않는다.
    func now<T>(_ work: (NoteStore) throws -> T) rethrows -> T { try queue.sync { try work(self) } }

    func settle(_ done: @escaping () -> Void) { queue.async { DispatchQueue.main.async(execute: done) } }

    private func folder(_ box: String) -> URL { root.appendingPathComponent(Self.boxes.contains(box) ? box : "misc") }
    static func safe(_ key: String) -> String { key.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "_" }
    func file(_ box: String, _ key: String) -> URL { folder(box).appendingPathComponent(Self.safe(key)) }
    /// 파일 이름을 그대로 아는 때
    func path(_ box: String, _ name: String) -> URL { folder(box).appendingPathComponent(name) }
    func files(_ box: String) -> [URL] { (try? fm.contentsOfDirectory(at: folder(box), includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey])) ?? [] }

    /// 백업에서 온 파일을 들인다. 옮기다 멈춰도 반쪽짜리가 남지 않는다.
    func adopt(_ from: URL, _ box: String, _ key: String) throws {
        try fm.createDirectory(at: folder(box), withIntermediateDirectories: true)
        try fm.createDirectory(at: temp, withIntermediateDirectories: true)
        let t = temp.appendingPathComponent(UUID().uuidString)
        try fm.copyItem(at: from, to: t)
        try del(box, key)
        try fm.moveItem(at: t, to: file(box, key))
    }

    func list(_ box: String, _ prefix: String) throws -> [String: String] {
        guard fm.fileExists(atPath: folder(box).path) else { return [:] }
        let start = prefix.isEmpty ? "" : Self.safe(prefix)
        var out: [String: String] = [:]
        for f in try fm.contentsOfDirectory(at: folder(box), includingPropertiesForKeys: nil) where f.lastPathComponent.hasPrefix(start) {
            if let key = f.lastPathComponent.removingPercentEncoding { out[key] = try String(contentsOf: f, encoding: .utf8) }
        }
        return out
    }

    func get(_ box: String, _ key: String) throws -> String? {
        let f = file(box, key)
        return fm.fileExists(atPath: f.path) ? try String(contentsOf: f, encoding: .utf8) : nil
    }

    func set(_ box: String, _ key: String, _ value: String) throws {
        try fm.createDirectory(at: folder(box), withIntermediateDirectories: true)
        try Data(value.utf8).write(to: file(box, key), options: .atomic)
    }

    func del(_ box: String, _ key: String) throws {
        let f = file(box, key)
        if fm.fileExists(atPath: f.path) { try fm.removeItem(at: f) }
    }

    private func part(_ id: String) -> URL { temp.appendingPathComponent(Self.safe(id)) }

    func chunk(_ id: String, _ first: Bool, _ text: String) throws {
        guard let data = Data(base64Encoded: text) else { throw CocoaError(.fileReadCorruptFile) }
        if first {
            try fm.createDirectory(at: temp, withIntermediateDirectories: true)
            return try data.write(to: part(id))
        }
        let h = try FileHandle(forWritingTo: part(id))
        defer { try? h.close() }
        try h.seekToEnd()
        try h.write(contentsOf: data)
    }

    func keep(_ id: String, _ box: String, _ key: String) throws {
        try fm.createDirectory(at: folder(box), withIntermediateDirectories: true)
        try del(box, key)
        try fm.moveItem(at: part(id), to: file(box, key))
    }

    /// 내보낼 파일에 이름을 붙인다.
    func named(_ id: String, _ name: String) throws -> URL {
        let dir = temp.appendingPathComponent("out-" + Self.safe(id))
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        let to = dir.appendingPathComponent(name.replacingOccurrences(of: "/", with: "-"))
        try fm.moveItem(at: part(id), to: to)
        return to
    }

    func data(_ box: String, _ key: String, _ done: @escaping (Data?) -> Void) {
        queue.async { [self] in
            let d = try? Data(contentsOf: file(box, key), options: .mappedIfSafe)
            DispatchQueue.main.async { done(d) }
        }
    }
}

/// note://app/… 주소로 앱에 담긴 웹 파일과 저장해 둔 PDF를 내준다.
final class NoteFiles: NSObject, WKURLSchemeHandler {
    private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "woff2": "font/woff2", "txt": "text/plain"]
    private static let font = "https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"
    private let store: NoteStore
    private var live = Set<ObjectIdentifier>()

    init(_ store: NoteStore) { self.store = store }

    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        live.insert(ObjectIdentifier(task))
        guard let url = task.request.url, let base = Bundle.main.resourceURL?.standardizedFileURL else { return send(task, nil, "") }
        if url.path.hasPrefix("/_file/blobs/") {
            return store.data("blobs", url.lastPathComponent) { [weak self] in self?.send(task, $0, "application/pdf") }
        }
        let native = url.path.hasPrefix("/_native/")
        let folder = base.appendingPathComponent(native ? "web" : "app")
        let file = folder.appendingPathComponent(native ? String(url.path.dropFirst(9)) : url.path).standardizedFileURL
        guard file.path.hasPrefix(folder.path + "/"), let type = Self.types[file.pathExtension], var data = try? Data(contentsOf: file) else { return send(task, nil, "") }
        if file.lastPathComponent == "index.html", let html = String(data: data, encoding: .utf8) {
            // 인터넷 글꼴 대신 앱에 담긴 글꼴을 쓴다.
            data = Data(html.replacingOccurrences(of: Self.font, with: "_native/fonts/pretendard.css").utf8)
        }
        send(task, data, type.hasPrefix("text") ? type + "; charset=utf-8" : type)
    }

    /// 이미 그만둔 요청에 답하면 앱이 꺼지므로, 살아 있는지 먼저 본다.
    private func send(_ task: WKURLSchemeTask, _ data: Data?, _ type: String) {
        guard live.remove(ObjectIdentifier(task)) != nil else { return }
        guard let data, let url = task.request.url,
              let head = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": "\(data.count)"])
        else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(head)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }
}
