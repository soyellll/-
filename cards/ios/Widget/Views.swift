import AppIntents
import SwiftUI
import WidgetKit

extension Font {
    static func pretendard(_ weight: String, _ size: CGFloat) -> Font { .custom("Pretendard-" + weight, size: size, relativeTo: .body) }
}

/// 가려 둔 뜻을 보여 준다. 다음 단어로 바뀌면 다시 가린다.
struct RevealIntent: AppIntent {
    static var title: LocalizedStringResource = "뜻 보기"
    static var isDiscoverable = false
    @Parameter(title: "단어") var id: String

    init() {}
    init(id: String) { self.id = id }

    static let store = UserDefaults(suiteName: Snapshot.group)
    func perform() async throws -> some IntentResult {
        Self.store?.set(id, forKey: "shown")
        return .result()
    }
}

struct WordView: View {
    let word: Snapshot.Word
    let hidden: Bool
    let show: String
    let family: WidgetFamily

    /// 같은 한자도 일본어와 중국어의 모양이 다르므로 단어의 언어를 알려 준다.
    private var language: TypesettingLanguage { word.l.isEmpty ? .automatic : .explicit(Locale.Language(identifier: word.l)) }

    var body: some View {
        if family == .accessoryRectangular {
            VStack(alignment: .leading, spacing: 2) {
                Text(word.f).font(.pretendard("Bold", 17)).lineLimit(1).minimumScaleFactor(0.7).typesettingLanguage(language)
                if hidden { reveal(13) } else { Text(word.b).font(.pretendard("SemiBold", 14)).lineLimit(2).opacity(0.8) }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 0) {
                Text(word.f).font(.pretendard("Bold", 24)).lineLimit(2).minimumScaleFactor(0.55).typesettingLanguage(language)
                if !word.p.isEmpty {
                    Text(word.p).font(.pretendard("Regular", 13)).foregroundStyle(.secondary).lineLimit(1).padding(.top, 3)
                }
                Spacer(minLength: 6)
                if hidden { reveal(14) } else {
                    Text(word.b).font(.pretendard("SemiBold", 16)).lineLimit(family == .systemMedium && !word.e.isEmpty ? 1 : 3).minimumScaleFactor(0.8)
                }
                if family == .systemMedium, !word.e.isEmpty {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(word.e).typesettingLanguage(language)
                        if !hidden, !word.x.isEmpty { Text(word.x) }
                    }
                    .font(.pretendard("Regular", 13)).foregroundStyle(.secondary).lineLimit(1).padding(.top, 6)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }

    private func reveal(_ size: CGFloat) -> some View {
        Button(intent: RevealIntent(id: word.i)) {
            Text(show).font(.pretendard("SemiBold", size)).padding(.horizontal, 12).padding(.vertical, size > 13 ? 7 : 3)
                .background(.primary.opacity(0.1), in: Capsule())
        }
        .buttonStyle(.plain)
    }
}

struct GoalView: View {
    let day: Snapshot.Day
    let title: String
    let family: WidgetFamily

    private var part: Double { min(1, Double(day.done) / Double(max(1, day.goal))) }

    private var bar: some View {
        GeometryReader { g in
            Capsule().fill(.primary.opacity(0.12))
                .overlay(alignment: .leading) { Capsule().fill(.primary).frame(width: day.done == 0 ? 0 : max(6, g.size.width * part)) }
        }
        .frame(height: 6)
    }

    var body: some View {
        if family == .accessoryCircular {
            Gauge(value: part) { EmptyView() } currentValueLabel: {
                Text("\(day.done)").font(.pretendard("Bold", 18))
            }
            .gaugeStyle(.accessoryCircularCapacity)
        } else if family == .accessoryRectangular {
            VStack(alignment: .leading, spacing: 4) {
                Text(day.run).font(.pretendard("Bold", 17)).lineLimit(1).minimumScaleFactor(0.7)
                HStack(spacing: 6) {
                    bar
                    Text("\(day.done)/\(day.goal)").font(.pretendard("SemiBold", 13)).fixedSize()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.pretendard("SemiBold", 13)).foregroundStyle(.secondary).lineLimit(1)
                HStack(alignment: .firstTextBaseline, spacing: 2) {
                    Text("\(day.done)").font(.pretendard("Bold", 36))
                    Text("/\(day.goal)").font(.pretendard("SemiBold", 16)).foregroundStyle(.secondary)
                }
                .lineLimit(1).minimumScaleFactor(0.6).padding(.top, 4)
                bar.padding(.top, 6)
                Spacer(minLength: 6)
                VStack(alignment: .leading, spacing: 2) {
                    Text(day.run).font(.pretendard("Bold", 16))
                    if !day.left.isEmpty { Text(day.left).foregroundStyle(.secondary) }
                }
                .font(.pretendard("SemiBold", 13)).lineLimit(1).minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }
}

struct EmptyWidgetView: View {
    let text: String?
    var body: some View {
        Group { if let text { Text(text) } else { Text("앱을 한 번 열어 주세요") } }
            .font(.pretendard("SemiBold", 13)).foregroundStyle(.secondary)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}
