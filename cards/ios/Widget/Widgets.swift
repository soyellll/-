import AppIntents
import SwiftUI
import WidgetKit

@main
struct MyCardsWidgets: WidgetBundle {
    var body: some Widget { WordWidget(); GoalWidget() }
}

// MARK: 단어

struct DeckEntity: AppEntity {
    let id: String
    let name: String
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "단어장"
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }
    static var defaultQuery = DeckQuery()
}

struct DeckQuery: EntityQuery {
    private var all: [DeckEntity] { (Snapshot.load()?.choices ?? []).map { DeckEntity(id: $0.id, name: $0.name) } }
    func entities(for ids: [String]) async throws -> [DeckEntity] { all.filter { ids.contains($0.id) } }
    func suggestedEntities() async throws -> [DeckEntity] { all }
    /// 처음에는 전체
    func defaultResult() async -> DeckEntity? { all.first }
}

enum WordPick: String, AppEnum {
    case first, all
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "보여 줄 단어"
    static var caseDisplayRepresentations: [WordPick: DisplayRepresentation] = [.first: "자주 틀리는 단어와 오늘 볼 단어", .all: "모든 단어"]
}

struct WordConfig: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "단어"
    @Parameter(title: "단어장") var deck: DeckEntity?
    @Parameter(title: "보여 줄 단어", default: .first) var pick: WordPick
    @Parameter(title: "뜻 가리기", default: false) var hide: Bool
}

struct WordEntry: TimelineEntry {
    let date: Date
    var word: Snapshot.Word?
    var hidden = false
    var show = ""
    var none: String?
}

struct WordProvider: AppIntentTimelineProvider {
    static let sample = Snapshot.Word(i: "", d: "", f: "word", b: "단어", p: "/wɜːrd/", e: "", x: "", l: "en-US", w: 0)

    func placeholder(in context: Context) -> WordEntry { WordEntry(date: .now, word: Self.sample) }

    func snapshot(for config: WordConfig, in context: Context) async -> WordEntry {
        let entry = entries(config, count: 1)[0]
        return context.isPreview && entry.word == nil ? placeholder(in: context) : entry
    }

    /// 여덟 시간치 단어를 10분 간격으로 미리 정해 둔다. 다 쓰면 다시 만든다.
    func timeline(for config: WordConfig, in context: Context) async -> Timeline<WordEntry> {
        Timeline(entries: entries(config, count: 48), policy: .atEnd)
    }

    private func entries(_ config: WordConfig, count: Int) -> [WordEntry] {
        guard let data = Snapshot.load() else { return [WordEntry(date: .now)] }
        var shuffle = Shuffle(data.pool(deck: config.deck?.id, first: config.pick == .first))
        guard !shuffle.words.isEmpty else { return [WordEntry(date: .now, none: data.t.none)] }
        let now = Date.now, slot = Shuffle.slot(now), shown = RevealIntent.store?.string(forKey: "shown")
        return (0..<count).map { n in
            let word = shuffle.word(slot + n)
            let hidden = config.hide && !(n == 0 && word?.i == shown)
            return WordEntry(date: n == 0 ? now : Shuffle.start(slot + n), word: word, hidden: hidden, show: data.t.show)
        }
    }
}

struct WordWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "word", intent: WordConfig.self, provider: WordProvider()) { WordEntryView(entry: $0) }
            .configurationDisplayName("단어")
            .description("단어와 뜻이 10분마다 바뀝니다.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
    }
}

struct WordEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: WordEntry
    var body: some View {
        Group {
            if let word = entry.word {
                WordView(word: word, hidden: entry.hidden, show: entry.show, family: family)
                    .widgetURL(word.i.addingPercentEncoding(withAllowedCharacters: .alphanumerics).flatMap { URL(string: "mycards://card/" + $0) })
            } else {
                EmptyWidgetView(text: entry.none)
            }
        }
        .containerBackground(Color(.systemBackground), for: .widget)
    }
}

// MARK: 오늘 목표

struct GoalEntry: TimelineEntry {
    let date: Date
    var day: Snapshot.Day?
    var title = ""
}

struct GoalProvider: TimelineProvider {
    func placeholder(in context: Context) -> GoalEntry { GoalEntry(date: .now, day: .init(from: 0, done: 12, goal: 20, run: "", left: "")) }

    func getSnapshot(in context: Context, completion: @escaping (GoalEntry) -> Void) {
        let entry = entries()[0]
        completion(context.isPreview && entry.day == nil ? placeholder(in: context) : entry)
    }

    /// 새벽 4시에 날이 바뀌면 0부터 다시 센다. 앱에서 외우면 앱이 위젯을 새로 그리게 한다.
    func getTimeline(in context: Context, completion: @escaping (Timeline<GoalEntry>) -> Void) {
        completion(Timeline(entries: entries(), policy: .atEnd))
    }

    private func entries() -> [GoalEntry] {
        guard let data = Snapshot.load() else { return [GoalEntry(date: .now)] }
        let now = Date.now
        let next = data.days.filter { $0.from > now.timeIntervalSince1970 * 1000 }
        return [GoalEntry(date: now, day: data.day(at: now), title: data.t.goal)]
            + next.map { GoalEntry(date: Date(timeIntervalSince1970: $0.from / 1000), day: $0, title: data.t.goal) }
    }
}

struct GoalWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "goal", provider: GoalProvider()) { GoalEntryView(entry: $0) }
            .configurationDisplayName("오늘 목표")
            .description("오늘 외운 횟수와 며칠째 이어서 외웠는지 보여 줍니다.")
            .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
    }
}

struct GoalEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: GoalEntry
    var body: some View {
        Group {
            if let day = entry.day { GoalView(day: day, title: entry.title, family: family) } else { EmptyWidgetView(text: nil) }
        }
        .containerBackground(Color(.systemBackground), for: .widget)
    }
}
