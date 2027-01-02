import NaturalLanguage
import SwiftUI
import UIKit
#if canImport(Translation)
import Translation
#endif

/// 기기에 들어 있는 번역(iOS 18부터). 글을 인터넷으로 보내지 않는다. 처음 쓰는 언어는 아이폰이 내려받을지 묻는다.
/// 화면 쪽에는 차례대로 옮긴 글을 준다. 못 쓰는 까닭은 why로: same 이미 그 언어, lang 지원하지 않는 언어, fail 옮기지 못함
@MainActor
final class Translator {
    private var job: Any?

    /// 시뮬레이터에는 번역이 없다
    private var on: Bool {
        #if compiler(>=6.0) && canImport(Translation) && !targetEnvironment(simulator)
        if #available(iOS 18.0, *) { return true }
        #endif
        return false
    }

    func answer(_ act: String, _ list: [String], _ to: String, in host: UIViewController) async -> [String: Any] {
        guard on, act == "run", !list.isEmpty else { return ["on": on] }
        #if compiler(>=6.0) && canImport(Translation) && !targetEnvironment(simulator)
        if #available(iOS 18.0, *) {
            let guess = NLLanguageRecognizer()
            guess.processString(String(list.joined(separator: " ").prefix(4000)))
            guard let code = guess.dominantLanguage?.rawValue else { return ["why": "lang"] }
            let from = Locale.Language(identifier: code), into = Locale.Language(identifier: to)
            if from.languageCode == into.languageCode, from.script == into.script { return ["why": "same"] }
            guard await LanguageAvailability().status(from: from, to: into) != .unsupported else { return ["why": "lang"] }
            let now = job as? TranslateJob ?? TranslateJob(in: host)
            job = now
            return await now.run(list, from, into).map { ["list": $0] } ?? ["why": "fail"]
        }
        #endif
        return ["on": false]
    }
}

#if compiler(>=6.0) && canImport(Translation) && !targetEnvironment(simulator)
/// 애플 번역은 SwiftUI 화면에 붙은 채로만 일한다. 보이지 않는 작은 화면을 하나 두고 거기서 차례대로 옮긴다.
@available(iOS 18.0, *)
@MainActor
final class TranslateJob: ObservableObject {
    @Published var config: TranslationSession.Configuration?
    private var list: [String] = []
    private var done: CheckedContinuation<[String]?, Never>?

    init(in host: UIViewController) {
        let c = UIHostingController(rootView: TranslateView(job: self))
        c.view.frame = CGRect(x: 0, y: 0, width: 1, height: 1)
        c.view.backgroundColor = .clear
        c.view.isUserInteractionEnabled = false
        host.addChild(c)
        host.view.addSubview(c.view)
        c.didMove(toParent: host)
    }

    func run(_ list: [String], _ from: Locale.Language, _ to: Locale.Language) async -> [String]? {
        while done != nil { try? await Task.sleep(nanoseconds: 80_000_000) } // 앞의 것이 끝난 뒤에
        return await withCheckedContinuation { c in
            self.list = list
            done = c
            if config?.source == from, config?.target == to { config?.invalidate() } else { config = .init(source: from, target: to) }
        }
    }

    func work(_ session: TranslationSession) async {
        guard done != nil else { return }
        var out = list
        do {
            let asked = list.enumerated().map { TranslationSession.Request(sourceText: $0.element, clientIdentifier: String($0.offset)) }
            for r in try await session.translations(from: asked) {
                if let i = r.clientIdentifier.flatMap({ Int($0) }), out.indices.contains(i) { out[i] = r.targetText }
            }
            finish(out)
        } catch { finish(nil) }
    }

    private func finish(_ value: [String]?) { let d = done; done = nil; d?.resume(returning: value) }
}

@available(iOS 18.0, *)
struct TranslateView: View {
    @ObservedObject var job: TranslateJob
    var body: some View { Color.clear.translationTask(job.config) { await job.work($0) } }
}
#endif
