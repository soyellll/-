import SwiftUI
import UIKit
import WidgetKit

#if !SNAP
@main
#endif
struct MyNotesWidgets: WidgetBundle {
    var body: some Widget {
        CalendarWidget()
        RecentWidget()
        MakeWidget()
    }
}

// ───────── 자료와 갱신

struct Moment: TimelineEntry {
    let date: Date
    let board: Board
    var today: String { Day.text(date) }
}

/// 앱이 새로 적어 줄 때마다 다시 그리고, 자정에는 스스로 날짜를 넘긴다.
struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Moment { Moment(date: .now, board: .sample(.now)) }
    func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
        let b = Board.load()
        completion(Moment(date: .now, board: context.isPreview && b == Board() ? .sample(.now) : b))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
        let b = Board.load()
        completion(Timeline(entries: Day.midnights(.now, 7).map { Moment(date: $0, board: b) }, policy: .atEnd))
    }
}

extension Board {
    /// 위젯을 고르는 화면에 보이는 본보기
    static func sample(_ now: Date) -> Board {
        func day(_ n: Int) -> String { Day.text(Day.cal.date(byAdding: .day, value: n, to: now) ?? now) }
        func due(_ t: String, _ s: String, _ n: Int, _ w: String) -> Due { Due(t: Say.t(t), s: s, e: day(n), todo: true, done: false, w: Say.t(w), u: "mynotes://cal") }
        func note(_ t: String, _ w: String, _ ic: String, _ n: Int) -> Recent { Recent(t: Say.t(t), w: Say.t(w), ic: "sf:" + ic, pic: "", d: day(-n), u: "mynotes://cal") }
        return Board(due: [due("발표 자료 보내기", "", 0, "회의록"), due("시료 정리", day(1), 3, "업무일지"), due("다음 회의", "", 6, "회의록")],
                     recent: [note("읽던 논문", "논문", "doc.text", 0), note("주간 회의", "회의록", "person.2", 0), note("오늘 한 일", "업무일지", "briefcase", 1), note("연습할 악보", "악보", "music.note", 3)],
                     make: [("새 노트", "plus"), ("회의록", "person.2"), ("업무일지", "briefcase"), ("세미나·학회", "book")].map { Make(n: Say.t($0.0), ic: "sf:" + $0.1, u: "mynotes://cal") })
    }
}

// ───────── 공통 모양

extension Font {
    static func note(_ size: CGFloat, bold: Bool = false) -> Font { .custom(bold ? "Pretendard-SemiBold" : "Pretendard-Regular", fixedSize: size) }
}

private func picture(_ base64: String) -> UIImage? { Data(base64Encoded: base64).flatMap { UIImage(data: $0) } }

/// 앱에서 그려 보낸 아이콘. 본보기에는 비슷한 기본 아이콘(sf:이름)
struct Glyph: View {
    let ic: String
    var size: CGFloat = 20
    var body: some View {
        Group {
            if let i = picture(ic) { Image(uiImage: i).renderingMode(.template).resizable() } else { Image(systemName: ic.hasPrefix("sf:") ? String(ic.dropFirst(3)) : "doc").resizable() }
        }
        .aspectRatio(contentMode: .fit)
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

/// 누르면 앱의 그 자리로 간다. 링크 안의 .primary는 파란색이 되므로 색은 늘 Color.primary로 적는다
struct Go<Content: View>: View {
    let to: String
    @ViewBuilder let content: Content
    var body: some View {
        if let url = URL(string: to) { Link(destination: url) { content } } else { content }
    }
}

struct Hint: View {
    let text: String
    var body: some View {
        Text(text).font(.note(12)).foregroundStyle(Color.secondary).multilineTextAlignment(.center).frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// 놓인 위젯의 크기를 알려 준다
struct Fit<Content: View>: View {
    @Environment(\.widgetFamily) private var family
    @ViewBuilder let content: (WidgetFamily) -> Content
    var body: some View { content(family) }
}

extension View {
    func paper() -> some View { containerBackground(for: .widget) { Color(uiColor: .systemBackground) } }
}

// ───────── 캘린더

struct CalendarWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "calendar", provider: Provider()) { m in Fit { CalendarGate(family: $0, now: m) }.paper() }
            .configurationDisplayName(Say.t("캘린더"))
            .description(Say.t("이번 달과 다가오는 기한을 봅니다."))
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}

/// 무료에서는 캘린더가 흐리게 비치고 자물쇠가 보인다. 누르면 앱의 캘린더로 가고, 거기서 평생 이용권을 살 수 있다
struct CalendarGate: View {
    let family: WidgetFamily
    let now: Moment
    private var still: Moment { var b = now.board; b.due = b.due.map { var d = $0; d.u = ""; return d }; return Moment(date: now.date, board: b) } // 잠긴 칸은 눌러도 그 노트로 가지 않는다
    var body: some View {
        if now.board.lock == true {
            ZStack {
                CalendarFace(family: family, now: still, links: false).blur(radius: 1.6).accessibilityHidden(true)
                Color(uiColor: .systemBackground).opacity(0.3).padding(-20)
                Image(systemName: "lock.fill").font(.system(size: family == .accessoryRectangular ? 13 : 17, weight: .semibold)).foregroundStyle(Color(uiColor: .systemBackground))
                    .frame(width: family == .accessoryRectangular ? 30 : 46, height: family == .accessoryRectangular ? 30 : 46).background(Circle().fill(Color.primary))
                    .accessibilityLabel(Say.t("평생 이용권으로 열기"))
            }
            .widgetURL(URL(string: "mynotes://cal"))
        } else { CalendarFace(family: family, now: now) }
    }
}

struct CalendarFace: View {
    let family: WidgetFamily
    let now: Moment
    var links = true
    var body: some View {
        switch family {
        case .accessoryRectangular: Next(now: now).widgetURL(URL(string: "mynotes://cal"))
        case .systemSmall: Month(now: now, big: false, links: false).widgetURL(URL(string: "mynotes://cal"))
        case .systemLarge:
            VStack(spacing: 12) {
                Month(now: now, big: true, links: links)
                Divider()
                Upcoming(now: now, rows: Day.month(now.today).count > 35 ? 2 : 3, head: false) // 여섯 줄인 달에는 한 줄 덜 적는다
            }
        default:
            HStack(spacing: 16) {
                Month(now: now, big: false, links: links).frame(maxWidth: 136)
                Upcoming(now: now, rows: 3, head: true)
            }
        }
    }
}

struct Month: View {
    let now: Moment
    let big: Bool
    let links: Bool
    var body: some View {
        let cells = Day.month(now.today), weeks = (cells.count + 6) / 7
        VStack(spacing: big ? 2 : 1) {
            HStack {
                Go(to: links ? "mynotes://cal" : "") { Text(Say.month(now.today)).font(.note(big ? 17 : 13, bold: true)).foregroundStyle(Color.primary) }
                Spacer()
                if big, now.board.late(now.today) > 0 { Text(Say.t("지난 것 {0}", now.board.late(now.today))).font(.note(12)).foregroundStyle(Color.secondary) }
            }
            HStack(spacing: 0) {
                ForEach(Array(Say.week.enumerated()), id: \.offset) { _, d in
                    Text(d).font(.note(big ? 11 : 8)).foregroundStyle(Color.secondary).frame(maxWidth: .infinity)
                }
            }
            .accessibilityHidden(true)
            ForEach(0..<weeks, id: \.self) { w in
                HStack(spacing: 0) {
                    ForEach(0..<7, id: \.self) { k in
                        let i = w * 7 + k
                        if i < cells.count, let day = cells[i] {
                            Go(to: links ? "mynotes://cal?d=" + day : "") { cell(day) }
                        } else {
                            Color.clear.frame(maxWidth: .infinity, maxHeight: .infinity)
                        }
                    }
                }
                .frame(maxHeight: .infinity)
            }
        }
    }

    private func cell(_ day: String) -> some View {
        let l = now.board.due.filter { $0.covers(day) }, open = l.contains { $0.open(on: now.today) || !$0.todo }, on = day == now.today, d: CGFloat = big ? 24 : 13
        return VStack(spacing: big ? 1 : 0) {
            Text("\(Int(day.suffix(2)) ?? 0)")
                .font(.note(big ? 13 : 9, bold: on))
                .foregroundStyle(on ? Color(uiColor: .systemBackground) : Color.primary)
                .frame(width: d, height: d)
                .background { if on { Circle().fill(Color.primary) } }
            // 마감일은 점, 기간은 이어지는 줄. 다 끝난 날은 흐리게
            ZStack {
                if l.contains(where: { !$0.s.isEmpty }) { Rectangle().frame(height: big ? 2 : 1.5) }
                if l.contains(where: { $0.s.isEmpty }) { Circle().frame(width: big ? 4 : 2.5, height: big ? 4 : 2.5) }
            }
            .foregroundStyle(open ? Color.primary : Color.secondary.opacity(0.5))
            .frame(height: big ? 4 : 2.5)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Say.day(day) + (l.isEmpty ? "" : Say.t(", 기한 {0}개", l.count)))
    }
}

struct Upcoming: View {
    let now: Moment
    let rows: Int
    let head: Bool
    var body: some View {
        let l = now.board.list(now.today, rows), late = now.board.late(now.today)
        VStack(alignment: .leading, spacing: head ? 5 : 7) {
            if head {
                HStack {
                    Text(Say.t("다가오는 기한")).font(.note(12, bold: true))
                    Spacer()
                    if late > 0 { Text(Say.t("지난 것 {0}", late)).font(.note(11)).foregroundStyle(Color.secondary) }
                }
            }
            if l.isEmpty { Hint(text: Say.t("남은 기한이 없습니다")).frame(maxHeight: head ? .infinity : 40) }
            ForEach(Array(l.enumerated()), id: \.offset) { _, d in
                Go(to: d.u) {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text(d.t).font(.note(12.5, bold: true)).foregroundStyle(Color.primary)
                            Text(d.w).font(.note(10)).foregroundStyle(Color.secondary)
                        }
                        .lineLimit(1)
                        Spacer(minLength: 0)
                        Text(Day.say(d, now.today)).font(.note(11, bold: d.e <= now.today)).foregroundStyle(d.e <= now.today ? Color.primary : Color.secondary).fixedSize()
                    }
                }
            }
            if head { Spacer(minLength: 0) }
        }
        .frame(maxWidth: .infinity, alignment: .topLeading)
    }
}

/// 잠금 화면: 가장 가까운 기한 하나
struct Next: View {
    let now: Moment
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let d = now.board.list(now.today, 1).first {
                Text(Day.say(d, now.today)).font(.note(13, bold: true)).widgetAccentable()
                Text(d.t).font(.note(13)).lineLimit(2)
            } else {
                Text(Say.t("캘린더")).font(.note(13, bold: true)).widgetAccentable()
                Text(Say.t("남은 기한이 없습니다")).font(.note(12)).foregroundStyle(Color.secondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// ───────── 최근 노트

struct RecentWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "recent", provider: Provider()) { m in Fit { RecentFace(family: $0, now: m) }.paper() }
            .configurationDisplayName(Say.t("최근 노트"))
            .description(Say.t("최근에 연 노트를 바로 엽니다."))
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct RecentFace: View {
    let family: WidgetFamily
    let now: Moment
    var body: some View {
        let l = now.board.recent
        if l.isEmpty {
            Hint(text: Say.t("앱에서 노트를 열면\n여기에 나타납니다"))
        } else if family == .systemSmall {
            VStack(alignment: .leading, spacing: 8) {
                Thumb(note: l[0], width: 52, height: 65)
                Spacer(minLength: 0)
                Words(note: l[0], lines: 2)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .widgetURL(URL(string: l[0].u))
        } else if family == .systemLarge {
            // 한 줄에 노트 하나. 네 줄이 높이를 똑같이 나눠 갖는다
            VStack(alignment: .leading, spacing: 0) {
                Text(Say.t("최근 노트")).font(.note(17, bold: true)).foregroundStyle(Color.primary).padding(.bottom, 4)
                ForEach(0..<4, id: \.self) { i in
                    if i < l.count { Go(to: l[i].u) { row(l[i], line: i > 0) } } else { Color.clear.frame(maxHeight: .infinity) }
                }
            }
        } else {
            VStack(spacing: 10) {
                ForEach(0..<2, id: \.self) { r in
                    HStack(spacing: 14) {
                        ForEach(0..<2, id: \.self) { c in
                            if r * 2 + c < l.count { Go(to: l[r * 2 + c].u) { card(l[r * 2 + c]) } } else { Color.clear.frame(maxWidth: .infinity, maxHeight: .infinity) }
                        }
                    }
                    .frame(maxHeight: .infinity)
                }
            }
        }
    }

    private func card(_ n: Board.Recent) -> some View {
        HStack(spacing: 10) {
            Thumb(note: n, width: 44, height: 55)
            Words(note: n, lines: 2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private func row(_ n: Board.Recent, line: Bool) -> some View {
        HStack(spacing: 14) {
            Thumb(note: n, width: 44, height: 55)
            Words(note: n, lines: 1, size: 15)
            Spacer(minLength: 0)
            if let d = n.d { Text(Day.ago(d, now.today)).font(.note(12)).foregroundStyle(Color.secondary).fixedSize() }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .overlay(alignment: .top) { if line { Rectangle().fill(Color(uiColor: .separator)).frame(height: 0.5).padding(.leading, 58) } }
    }
}

struct Thumb: View {
    let note: Board.Recent
    let width: CGFloat
    let height: CGFloat
    var body: some View {
        ZStack {
            Color(uiColor: .secondarySystemBackground)
            if let i = picture(note.pic) { Image(uiImage: i).resizable().scaledToFill() } else { Glyph(ic: note.ic, size: 20).foregroundStyle(Color.primary) }
        }
        .frame(width: width, height: height)
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .overlay { if !note.pic.isEmpty { RoundedRectangle(cornerRadius: 8).strokeBorder(Color(uiColor: .separator), lineWidth: 0.5) } }
        .accessibilityHidden(true)
    }
}

struct Words: View {
    let note: Board.Recent
    let lines: Int
    var size: CGFloat = 12.5
    var body: some View {
        VStack(alignment: .leading, spacing: size > 13 ? 4 : 2) {
            Text(note.t).font(.note(size, bold: true)).foregroundStyle(Color.primary).lineLimit(lines).multilineTextAlignment(.leading)
            Text(note.w).font(.note(size > 13 ? 12 : 10)).foregroundStyle(Color.secondary).lineLimit(1)
        }
    }
}

// ───────── 바로 쓰기

struct MakeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "make", provider: Provider()) { m in Fit { MakeFace(family: $0, board: m.board) }.paper() }
            .configurationDisplayName(Say.t("바로 쓰기"))
            .description(Say.t("새 노트, 회의록, 업무일지를 바로 만들어 엽니다."))
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
    }
}

struct MakeFace: View {
    let family: WidgetFamily
    let board: Board
    var body: some View {
        if let first = board.make.first {
            switch family {
            case .accessoryCircular:
                ZStack {
                    AccessoryWidgetBackground()
                    Image(systemName: "square.and.pencil").font(.system(size: 22, weight: .medium)).widgetAccentable()
                }
                .accessibilityLabel(first.n)
                .widgetURL(URL(string: first.u))
            case .systemSmall:
                button(first, 60).frame(maxWidth: .infinity, maxHeight: .infinity).widgetURL(URL(string: first.u))
            default:
                HStack(spacing: 0) {
                    ForEach(Array(board.make.prefix(4).enumerated()), id: \.offset) { _, m in
                        Go(to: m.u) { button(m, 54).frame(maxWidth: .infinity, maxHeight: .infinity) }
                    }
                }
            }
        } else {
            Hint(text: Say.t("앱을 한 번 열어 주세요"))
        }
    }

    private func button(_ m: Board.Make, _ size: CGFloat) -> some View {
        VStack(spacing: 8) {
            Glyph(ic: m.ic, size: size * 0.44)
                .foregroundStyle(Color.primary)
                .frame(width: size, height: size)
                .background { Circle().fill(Color(uiColor: .secondarySystemBackground)) }
            Text(m.n).font(.note(12, bold: true)).foregroundStyle(Color.primary).lineLimit(1).minimumScaleFactor(0.8)
        }
    }
}
