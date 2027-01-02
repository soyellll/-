import SwiftUI
import UIKit
import WidgetKit

// 검사용. 위젯 화면을 시뮬레이터에서 실제 SwiftUI로 그려 그림 파일로 남긴다. 앱에는 들어가지 않는다.
@main
struct Snap: App {
    var body: some Scene { WindowGroup { Color.white.task { shoot() } } }

    @MainActor func shoot() {
        Say.lang = 0
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let real = (try? Data(contentsOf: docs.appendingPathComponent("widget.json"))).flatMap { try? JSONDecoder().decode(Board.self, from: $0) }
        print("SNAP 앱이 적은 자료", real.map { "기한 \($0.due.count) 최근 \($0.recent.count) 바로 \($0.make.count)" } ?? "없음")
        let day = Day.date("2026-12-29")!, boards = [("sample", Moment(date: day, board: .sample(day))), ("six", Moment(date: Day.date("2026-08-05")!, board: .sample(Day.date("2026-08-05")!))), ("real", Moment(date: .now, board: real ?? Board())), ("empty", Moment(date: .now, board: Board()))]
        for (name, m) in boards {
            for (f, w, h) in [(WidgetFamily.systemSmall, 158.0, 158.0), (.systemMedium, 338, 158), (.systemLarge, 338, 354), (.accessoryRectangular, 172, 76)] {
                save(CalendarFace(family: f, now: m), f, w, h, docs, "\(name)-cal-\(Int(w))x\(Int(h))")
                if f != .accessoryRectangular { save(RecentFace(family: f, now: m), f, w, h, docs, "\(name)-recent-\(Int(w))x\(Int(h))") }
                if f == .systemSmall || f == .systemMedium { save(MakeFace(family: f, board: m.board), f, w, h, docs, "\(name)-make-\(Int(w))x\(Int(h))") }
            }
        }
        var b = Board.sample(day); b.lock = true; let shut = Moment(date: day, board: b) // 무료의 캘린더
        for (f, w, h) in [(WidgetFamily.systemSmall, 158.0, 158.0), (.systemMedium, 338, 158), (.systemLarge, 338, 354), (.accessoryRectangular, 172, 76)] { save(CalendarGate(family: f, now: shut), f, w, h, docs, "lock-cal-\(Int(w))x\(Int(h))") }
        for (i, l) in Say.codes.enumerated() { // 언어마다 한 장씩. 긴 말이 잘리지 않는지 본다
            Say.lang = i; let m = Moment(date: day, board: .sample(day))
            save(HStack(spacing: 24) { CalendarFace(family: .systemMedium, now: m).frame(width: 306, height: 126); RecentFace(family: .systemMedium, now: m).frame(width: 306, height: 126); MakeFace(family: .systemMedium, board: m.board).frame(width: 306, height: 126) }, .systemMedium, 998, 158, docs, "lang-\(l)")
        }
        print("SNAP 끝", UIFont(name: "Pretendard-SemiBold", size: 12) == nil ? "글꼴 없음" : "글꼴 있음"); fflush(stdout)
    }

    @MainActor func save(_ v: some View, _ f: WidgetFamily, _ w: CGFloat, _ h: CGFloat, _ dir: URL, _ name: String) {
        let r = ImageRenderer(content: v.padding(f == .accessoryRectangular ? 4 : 16).frame(width: w, height: h).background(Color(uiColor: .systemBackground)).environment(\.colorScheme, .light))
        r.scale = 2
        try? r.uiImage?.pngData()?.write(to: dir.appendingPathComponent(name + ".png"))
    }
}
