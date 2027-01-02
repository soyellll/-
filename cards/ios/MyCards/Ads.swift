import GoogleMobileAds
import UIKit

/// 화면 아래에 띄우는 작은 띠 광고(320×50). 언제 어디에 띄울지는 웹(app.js의 adSpot)이 정해 알려 준다.
/// 광고를 받았을 때만 나타나고, 받지 못하면 자리를 차지하지 않는다. 맞춤 광고는 쓰지 않는다.
@MainActor
final class AdBanner: NSObject, BannerViewDelegate {
    /// 구글이 시험용으로 열어 둔 번호. 진짜 광고를 내 기기에서 누르면 계정이 정지될 수 있어 시험할 때는 늘 이것을 쓴다.
    private static let sample = "ca-app-pub-3940256099942544/2435281174"
    /// 맞춤이 아니어도 광고에 동의 화면이 있어야 하는 나라(유럽 경제 지역, 영국, 스위스)에서는 띄우지 않는다.
    private static let quiet: Set<String> = [
        "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE", "IT",
        "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "GB", "CH",
    ]

    private static var unit: String? {
        if let here = Locale.current.region?.identifier, quiet.contains(here) { return nil }
        #if DEBUG
        return sample
        #else
        if Shop.trial { return sample }
        let id = Bundle.main.object(forInfoDictionaryKey: "AdUnit") as? String ?? ""
        return id.hasPrefix("ca-app-pub-") ? id : nil
        #endif
    }

    private weak var host: UIViewController?
    private let ready: (Bool) -> Void
    private var banner: BannerView?
    private var loaded = false
    private var wanted = false
    private var asked = Date.distantPast

    init(in host: UIViewController, ready: @escaping (Bool) -> Void) {
        self.host = host
        self.ready = ready
    }

    /// bottom: 화면 맨 아래에서 광고 아랫변까지의 거리. 없으면 감춘다.
    func place(_ bottom: CGFloat?) {
        wanted = bottom != nil
        banner?.isHidden = !(wanted && loaded)
        guard let bottom, let host, let unit = Self.unit else { return }
        let view = banner ?? make(unit, host)
        let size = view.adSize.size
        view.frame = CGRect(
            x: (host.view.bounds.width - size.width) / 2, y: host.view.bounds.height - bottom - size.height,
            width: size.width, height: size.height)
        if !loaded, Date().timeIntervalSince(asked) > 60 { ask(view) }
    }

    private func make(_ unit: String, _ host: UIViewController) -> BannerView {
        let set = MobileAds.shared.requestConfiguration
        set.maxAdContentRating = .general
        set.publisherPrivacyPersonalizationState = .disabled
        set.setPublisherFirstPartyIDEnabled(false)
        MobileAds.shared.start(completionHandler: nil)

        let view = BannerView(adSize: AdSizeBanner)
        view.adUnitID = unit
        view.rootViewController = host
        view.delegate = self
        view.isHidden = true
        view.autoresizingMask = [.flexibleLeftMargin, .flexibleRightMargin, .flexibleTopMargin]
        host.view.addSubview(view)
        banner = view
        return view
    }

    private func ask(_ view: BannerView) {
        asked = Date()
        let extras = Extras()
        extras.additionalParameters = ["npa": "1"]
        let request = Request()
        request.register(extras)
        view.load(request)
    }

    func bannerViewDidReceiveAd(_ bannerView: BannerView) {
        loaded = true
        bannerView.isHidden = !wanted
        ready(true)
    }

    func bannerView(_ bannerView: BannerView, didFailToReceiveAdWithError error: any Error) {
        // 이미 보이던 광고는 그대로 두고, 처음부터 받지 못했으면 나중에 다시 묻는다.
        if !loaded { ready(false) }
    }
}
