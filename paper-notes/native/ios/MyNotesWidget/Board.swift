import Foundation

/// 위젯에 보일 것. 앱(native/web/widget.js)이 추려서 함께 쓰는 폴더에 적어 두고, 위젯은 읽기만 한다.
/// 앱과 위젯이 이 파일을 같이 쓴다.
struct Board: Codable, Equatable {
    /// 기한 하나. s는 기간의 시작(마감일만 있으면 빈칸), e는 마감일
    struct Due: Codable, Equatable {
        var t: String, s: String, e: String, todo: Bool, done: Bool, w: String, u: String
        /// 아직 챙겨야 하는 것인지. 할 일은 끝낼 때까지, 정한 것은 그날까지
        func open(on today: String) -> Bool { todo ? !done : e >= today }
        func covers(_ day: String) -> Bool { s.isEmpty ? day == e : s <= day && day <= e }
    }
    struct Recent: Codable, Equatable { var t: String, w: String, ic: String, pic: String, d: String?, u: String } // d는 마지막으로 연 날
    struct Make: Codable, Equatable { var n: String, ic: String, u: String }
    var v = 1, lang: String?, lock: Bool?, due: [Due] = [], recent: [Recent] = [], make: [Make] = []

    /// 앞으로의 것을 가까운 순서로 먼저, 자리가 남으면 지난 것을 최근 순서로
    func list(_ today: String, _ n: Int) -> [Due] {
        let l = due.filter { $0.open(on: today) }
        return Array((l.filter { $0.e >= today }.sorted { $0.e < $1.e } + l.filter { $0.e < today }.sorted { $0.e > $1.e }).prefix(n))
    }
    func late(_ today: String) -> Int { due.filter { $0.open(on: today) && $0.e < today }.count }

    // 저장하는 곳. 앱 이름이 바뀌어도 앱과 위젯이 같은 폴더를 찾도록 이름에서 만든다
    static var group: String {
        let id = Bundle.main.bundleIdentifier ?? ""
        return "group." + (id.hasSuffix(".widget") ? String(id.dropLast(7)) : id)
    }
    #if !os(Linux)
    static var file: URL? { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("widget.json") }
    static func read() -> Board { file.flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONDecoder().decode(Board.self, from: $0) } ?? Board() }
    /// 위젯이 읽는 길. 앱의 설정에서 고른 언어도 함께 따른다
    static func load() -> Board { let b = read(); if let l = b.lang { Say.lang = Say.index(l) }; return b }
    #endif
}

/// 위젯의 말. 한국어로 적고 지금 언어로 바꾼다. 앱과 같은 다섯 언어이고, 다른 언어에서는 영어로 나온다
enum Say {
    static let codes = ["ko", "en", "ja", "zh-Hans", "zh-Hant"]
    static func index(_ l: String) -> Int { codes.firstIndex { l.hasPrefix($0) } ?? 1 }
    nonisolated(unsafe) static var lang = index(Bundle.main.preferredLocalizations.first ?? "en")
    static var locale: Locale { Locale(identifier: codes[lang]) }
    static func t(_ ko: String, _ n: Int? = nil) -> String {
        let s = lang == 0 ? ko : table[ko]?[lang - 1] ?? ko
        guard let n else { return s }
        return s.replacingOccurrences(of: "{0s}", with: n == 1 ? "" : "s").replacingOccurrences(of: "{0}", with: String(n))
    }
    /// 그 언어의 달 이름(5월, May)과 요일 머리글자
    static func month(_ s: String) -> String { let f = DateFormatter(); f.calendar = Day.cal; f.locale = locale; f.setLocalizedDateFormatFromTemplate("LLLL"); return Day.date(s).map { f.string(from: $0) } ?? "" }
    static func day(_ s: String) -> String { let f = DateFormatter(); f.calendar = Day.cal; f.locale = locale; f.setLocalizedDateFormatFromTemplate("MMMMd"); return Day.date(s).map { f.string(from: $0) } ?? "" }
    static var week: [String] { var c = Day.cal; c.locale = locale; return c.veryShortStandaloneWeekdaySymbols }
    static let table: [String: [String]] = [
        "오늘": ["Today", "今日", "今天", "今天"], "어제": ["Yesterday", "昨日", "昨天", "昨天"],
        "{0}일 뒤 시작": ["In {0} day{0s}", "{0}日後に開始", "{0}天后开始", "{0}天後開始"], "{0}일 지남": ["{0}d overdue", "{0}日超過", "已过{0}天", "已過{0}天"],
        "캘린더": ["Calendar", "カレンダー", "日历", "日曆"], "이번 달과 다가오는 기한을 봅니다.": ["See this month and what is due.", "今月と近づいている期限を表示します。", "查看本月和即将到来的期限。", "檢視本月和即將到來的期限。"],
        "최근 노트": ["Recent notes", "最近のノート", "最近的笔记", "最近的筆記"], "최근에 연 노트를 바로 엽니다.": ["Open your latest notes right away.", "最近開いたノートをすぐ開きます。", "直接打开最近的笔记。", "直接開啟最近的筆記。"],
        "바로 쓰기": ["Quick note", "すぐ書く", "快速书写", "快速書寫"], "새 노트, 회의록, 업무일지를 바로 만들어 엽니다.": ["Start a new note, meeting notes or a work log.", "新しいノート、議事録、業務日誌をすぐ作って開きます。", "直接新建并打开笔记、会议记录或工作日志。", "直接新增並開啟筆記、會議紀錄或工作日誌。"],
        "지난 것 {0}": ["Overdue {0}", "期限切れ {0}", "已过期 {0}", "已過期 {0}"], ", 기한 {0}개": [", {0} due", "、期限{0}件", "，{0} 项期限", "，{0} 項期限"],
        "다가오는 기한": ["Coming up", "近づいている期限", "即将到期", "即將到期"], "남은 기한이 없습니다": ["Nothing due", "残っている期限はありません", "没有待办期限", "沒有待辦期限"],
        "앱에서 노트를 열면\n여기에 나타납니다": ["Notes you open in the app\nappear here", "アプリでノートを開くと\nここに表示されます", "在 App 中打开笔记后\n会显示在这里", "在 App 中開啟筆記後\n會顯示在這裡"], "앱을 한 번 열어 주세요": ["Open the app once", "アプリを一度開いてください", "请先打开一次 App", "請先開啟一次 App"],
        "평생 이용권으로 열기": ["Unlock with Lifetime Access", "買い切り版で使う", "购买终身版解锁", "購買終身版解鎖"],
        "영상 닫기": ["Close video", "動画を閉じる", "关闭视频", "關閉影片"],
        "발표 자료 보내기": ["Send slides", "発表資料を送る", "发送演示文稿", "傳送簡報"], "시료 정리": ["Sort samples", "試料の整理", "整理样品", "整理樣品"], "다음 회의": ["Next meeting", "次の会議", "下次会议", "下次會議"], "주간 회의": ["Weekly meeting", "週次会議", "每周例会", "每週例會"],
        "읽던 논문": ["Paper in progress", "読みかけの論文", "正在读的论文", "正在讀的論文"], "오늘 한 일": ["What I did today", "今日やったこと", "今天做的事", "今天做的事"], "연습할 악보": ["Score to practice", "練習する楽譜", "要练习的乐谱", "要練習的樂譜"],
        "논문": ["Papers", "論文", "论文", "論文"], "회의록": ["Meeting notes", "議事録", "会议记录", "會議紀錄"], "업무일지": ["Work log", "業務日誌", "工作日志", "工作日誌"], "악보": ["Music", "楽譜", "乐谱", "樂譜"], "새 노트": ["New note", "新しいノート", "新笔记", "新筆記"], "세미나·학회": ["Seminars", "セミナー・学会", "研讨会·学会", "研討會·學會"],
    ]
}

/// 날짜는 앱과 같은 글자(2026-12-29)로 다룬다. 기기의 달력 종류가 달라도 서기로 센다.
enum Day {
    static var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = .current; return c }
    static func text(_ d: Date) -> String {
        let c = cal.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }
    static func date(_ s: String) -> Date? {
        let p = s.split(separator: "-").compactMap { Int($0) }
        return p.count == 3 ? cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) : nil
    }
    static func left(_ s: String, from today: String) -> Int {
        guard let a = date(today), let b = date(s) else { return 0 }
        return cal.dateComponents([.day], from: a, to: b).day ?? 0
    }
    /// 그 달의 칸. 일요일부터이고, 달 앞의 빈칸은 nil
    static func month(_ today: String) -> [String?] {
        guard let first = date(today.prefix(8) + "01"), let days = cal.range(of: .day, in: .month, for: first) else { return [] }
        return Array(repeating: nil, count: cal.component(.weekday, from: first) - 1) + days.map { today.prefix(8) + String(format: "%02d", $0) }
    }
    static func short(_ s: String) -> String { "\(Int(s.dropFirst(5).prefix(2)) ?? 0)/\(Int(s.suffix(2)) ?? 0)" }
    /// 앱의 기한 말과 같은 뜻: 오늘, D-3, 2일 지남, 3일 뒤 시작
    static func say(_ d: Board.Due, _ today: String) -> String {
        let n = left(d.e, from: today)
        if !d.s.isEmpty, left(d.s, from: today) > 0 { return Say.t("{0}일 뒤 시작", left(d.s, from: today)) }
        return n > 0 ? "D-\(n)" : n == 0 ? Say.t("오늘") : Say.t("{0}일 지남", -n)
    }
    /// 마지막으로 연 날: 오늘, 어제, 12/27
    static func ago(_ s: String, _ today: String) -> String {
        let n = left(today, from: s)
        return n <= 0 ? Say.t("오늘") : n == 1 ? Say.t("어제") : short(s)
    }
    /// 오늘과 다음 자정들. 자정마다 위젯의 '오늘'이 바뀐다
    static func midnights(_ now: Date, _ n: Int) -> [Date] {
        [now] + (1...n).compactMap { cal.date(byAdding: .day, value: $0, to: cal.startOfDay(for: now)) }
    }
}
