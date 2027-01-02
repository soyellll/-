import Foundation

/// 앱이 위젯에 남기는 요약(app.js의 widgetData). 앱과 위젯이 함께 쓰는 폴더에 파일 하나로 둔다.
struct Snapshot: Codable {
    struct Day: Codable { let from: Double; let done: Int; let goal: Int; let run: String; let left: String }
    struct Word: Codable, Hashable {
        /// i 번호, d 단어장, f 단어, b 뜻, p 발음, e 예문, x 예문 뜻, l 언어, w 자주 틀리거나 오늘 볼 카드면 1
        let i, d, f, b, p, e, x, l: String
        let w: Int
    }
    struct Deck: Codable { let id: String; let name: String; let `in`: [String] }
    /// all은 나중에 생겨서, 앱을 다시 열기 전의 요약에는 없을 수 있다.
    struct Texts: Codable { let all: String?; let goal, show, none: String }

    let days: [Day]
    let words: [Word]
    let decks: [Deck]
    let t: Texts

    /// com.….mywords와 com.….mywords.widget이 같은 이름을 얻는다. MyCards.entitlements의 이름과 같아야 한다.
    static let group: String = {
        let id = Bundle.main.bundleIdentifier ?? ""
        return "group." + (id.hasSuffix(".widget") ? String(id.dropLast(7)) : id)
    }()
    static var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("widget.json")
    }
    static func load() -> Snapshot? {
        file.flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONDecoder().decode(Snapshot.self, from: $0) }
    }

    /// 위젯 편집에서 고를 것: 전체, 그리고 만들어 둔 단어장들
    static let everything = "*"
    var choices: [(id: String, name: String)] { [(Self.everything, t.all ?? "전체")] + decks.map { ($0.id, $0.name) } }

    func day(at date: Date) -> Day? { days.last { $0.from <= date.timeIntervalSince1970 * 1000 } }

    /// 보여 줄 단어들. 전체이거나 고른 단어장이 지워졌으면 모두에서 고른다. first면 자주 틀리는 단어와 오늘 볼 단어만 고르고, 모자라면 다른 단어로 채운다.
    func pool(deck: String?, first: Bool) -> [Word] {
        let ids = deck.flatMap { id in decks.first { $0.id == id } }.map { Set($0.in) }
        let all = ids.map { ids in words.filter { ids.contains($0.d) } } ?? words
        guard first else { return all }
        let some = all.filter { $0.w == 1 }
        return some.count >= 10 ? some : some + all.filter { $0.w != 1 }.prefix(10 - some.count)
    }
}

/// 시각만으로 단어를 정한다. 그래서 위젯을 다시 그려도 같은 10분 동안은 같은 단어가 나오고,
/// 한 바퀴 도는 동안 같은 단어가 두 번 나오지 않는다.
struct Shuffle {
    static let step: TimeInterval = 10 * 60
    let words: [Snapshot.Word]
    private var turn = -1
    private var order: [Snapshot.Word] = []

    init(_ words: [Snapshot.Word]) { self.words = words }

    static func slot(_ date: Date) -> Int { Int(date.timeIntervalSince1970 / step) }
    static func start(_ slot: Int) -> Date { Date(timeIntervalSince1970: Double(slot) * step) }

    mutating func word(_ slot: Int) -> Snapshot.Word? {
        guard !words.isEmpty else { return nil }
        let now = slot / words.count
        if now != turn {
            turn = now
            order = words.map { ($0, Self.hash("\(now)/" + $0.i)) }.sorted { $0.1 < $1.1 }.map(\.0)
        }
        return order[slot % words.count]
    }

    private static func hash(_ s: String) -> UInt64 {
        var h: UInt64 = 0xcbf2_9ce4_8422_2325
        for b in s.utf8 { h = (h ^ UInt64(b)) &* 0x100_0000_01b3 }
        h ^= h >> 33; h = h &* 0xff51_afd7_ed55_8ccd; h ^= h >> 33
        return h
    }
}
