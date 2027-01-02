@preconcurrency import GoogleMobileAds
import UIKit
@preconcurrency import UserMessagingPlatform

/// 무료로 쓰는 앱에서 PDF나 JPG로 내보낼 때 나오는 전면 광고(AdMob). 평생 이용권을 사면 켜지 않는다.
/// 내보내기 창을 열기 전에는 구글에 아무것도 보내지 않는다. 맞춤형 광고, 추적 권한, 광고용 기기 번호(IDFA)를 쓰지 않는다.
/// 광고가 없거나 늦거나 인터넷이 없으면 그냥 내보낸다.
@MainActor
final class Ads: NSObject, FullScreenContentDelegate {
    private static let test = "ca-app-pub-3940256099942544" // 구글이 공개한 시험용 광고
    private static let unit = Bundle.main.object(forInfoDictionaryKey: "NotesAdUnit") as? String ?? ""
    private static var on: Bool {
        #if DEBUG
        return unit.hasPrefix("ca-app-pub-")
        #else
        return unit.hasPrefix("ca-app-pub-") && !unit.hasPrefix(test) // 내 광고 번호를 넣지 않고 올린 앱에는 광고가 나오지 않는다
        #endif
    }
    private var ad: InterstitialAd?
    private var got = Date.distantPast
    private var job: Task<Void, Never>?
    private var closed: CheckedContinuation<Void, Never>?

    func answer(_ act: String, in host: UIViewController) async -> [String: Any] {
        guard Self.on else { return [:] }
        switch act {
        case "load":
            await load(host)
            return ["set": ConsentInformation.shared.privacyOptionsRequirementStatus == .required, "ready": ad != nil]
        case "show":
            return ["shown": await show(host)]
        case "set":
            try? await ConsentForm.presentPrivacyOptionsForm(from: host)
            return [:]
        default: return [:]
        }
    }

    private func load(_ host: UIViewController) async {
        if let job { return await job.value }
        if ad != nil, Date().timeIntervalSince(got) < 3000 { return } // 받은 광고는 한 시간이 지나면 쓸 수 없다
        let task = Task { @MainActor in
            // 유럽처럼 동의가 필요한 곳에서는 먼저 묻는다
            try? await ConsentInformation.shared.requestConsentInfoUpdate(with: RequestParameters())
            try? await ConsentForm.loadAndPresentIfRequired(from: host)
            guard ConsentInformation.shared.canRequestAds else { return }
            let config = MobileAds.shared.requestConfiguration
            config.publisherPrivacyPersonalizationState = .disabled // 맞춤형 광고를 받지 않는다
            config.setPublisherFirstPartyIDEnabled(false)
            config.coarseLocationCollectionEnabled = false
            config.maxAdContentRating = .general
            MobileAds.shared.isApplicationMuted = true
            await MobileAds.shared.start()
            ad = try? await InterstitialAd.load(with: Self.unit, request: Request())
            ad?.fullScreenContentDelegate = self
            got = Date()
        }
        job = task
        await task.value
        job = nil
    }

    private func show(_ host: UIViewController) async -> Bool {
        if ad == nil, job != nil { for _ in 0..<40 where ad == nil && job != nil { try? await Task.sleep(for: .milliseconds(100)) } } // 오래 붙잡지 않는다
        guard let now = ad, host.presentedViewController == nil else { return false }
        ad = nil
        await withCheckedContinuation { c in
            closed = c
            now.present(from: host)
        }
        return true
    }

    private func close() { closed?.resume(); closed = nil }
    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) { close() }
    func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) { close() }
}
