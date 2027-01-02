#if DEBUG
import CoreText
import SwiftUI
import WidgetKit

/// 자동 검사용: 앱이 남긴 요약으로 위젯들을 한 화면에 그려 본다(CARDS_WIDGETS=light 또는 dark).
struct WidgetGallery: View {
    let data = Snapshot.load()

    init() {
        let fonts = Bundle.main.builtInPlugInsURL?.appendingPathComponent("MyCardsWidget.appex")
        for w in ["Bold", "SemiBold", "Regular"] {
            if let url = fonts?.appendingPathComponent("Pretendard-\(w).otf") { CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil) }
        }
        var s = Shuffle(data?.pool(deck: nil, first: true) ?? [])
        let n = s.words.count, seen = Set((0..<n).compactMap { s.word(n * 7 + $0)?.i }).count
        print("CHECK widgets words=\(data?.words.count ?? -1) pool=\(n) seen=\(seen) decks=\(data?.decks.count ?? -1) days=\(data?.days.count ?? -1) choices=\(data?.choices.map(\.name).joined(separator: "|") ?? "") picked=\(data?.pool(deck: data?.decks.first?.id, first: false).count ?? -1) every=\(data?.pool(deck: Snapshot.everything, first: false).count ?? -1) font=\(UIFont(name: "Pretendard-Bold", size: 10) != nil)")
        fflush(stdout)
    }

    var body: some View {
        page.environment(\.colorScheme, ProcessInfo.processInfo.environment["CARDS_WIDGETS"] == "dark" ? .dark : .light).ignoresSafeArea()
    }

    @ViewBuilder private var page: some View {
        if let data, let day = data.days.first, data.words.count > 1 {
            let a = data.words[0], b = data.words[1]
            VStack(spacing: 14) {
                HStack(spacing: 14) {
                    box(158, 158) { WordView(word: a, hidden: false, show: data.t.show, family: .systemSmall) }
                    box(158, 158) { GoalView(day: .init(from: 0, done: 12, goal: day.goal, run: day.run, left: day.left), title: data.t.goal, family: .systemSmall) }
                }
                box(330, 142) { WordView(word: b, hidden: false, show: data.t.show, family: .systemMedium) }
                HStack(spacing: 14) {
                    WordView(word: b, hidden: false, show: data.t.show, family: .accessoryRectangular).frame(width: 160, height: 66)
                    WordView(word: a, hidden: true, show: data.t.show, family: .accessoryRectangular).frame(width: 90, height: 66)
                    GoalView(day: .init(from: 0, done: 12, goal: day.goal, run: "", left: ""), title: "", family: .accessoryCircular).frame(width: 66, height: 66)
                }
                GoalView(day: .init(from: 0, done: 12, goal: day.goal, run: day.run, left: ""), title: "", family: .accessoryRectangular).frame(width: 160, height: 66)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color(.secondarySystemBackground))
        } else {
            Text("요약 없음")
        }
    }

    private func box(_ w: CGFloat, _ h: CGFloat, @ViewBuilder _ view: () -> some View) -> some View {
        view().padding(16).frame(width: w, height: h).background(Color(.systemBackground), in: RoundedRectangle(cornerRadius: 22))
    }
}
#endif
