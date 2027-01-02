import Foundation
import StoreKit

/// 평생 이용권(비소모성 상품). 산 것인지는 애플이 서명한 기록으로만 판단하고, 인터넷이 없어도 확인된다.
/// 상품 번호는 App Store Connect와 MyNotes.storekit에 적은 것과 같아야 한다.
@MainActor
final class Shop {
    static let id = "com.leylos.mynotes.lifetime"
    private var product: Product?
    private var watching: Task<Void, Never>?

    #if DEBUG
    /// Xcode에서 산 시험 구매는 Xcode 없이 앱을 열면 보이지 않는다. 내 기기에 깔아 쓰는 동안만 기억해 둔다. 스토어에 올리는 앱에는 들어가지 않는다.
    static var tried: Bool {
        get { UserDefaults.standard.bool(forKey: "shop.tried") }
        set { UserDefaults.standard.set(newValue, forKey: "shop.tried") }
    }
    #endif

    /// 앱 밖에서 일어난 일(가족의 승인, 다른 기기에서 산 것, 환불)을 듣는다.
    func watch(_ changed: @escaping @MainActor (Bool) -> Void) {
        watching?.cancel()
        watching = Task {
            for await result in Transaction.updates {
                if case .verified(let t) = result {
                    await t.finish()
                    #if DEBUG
                    if t.revocationDate != nil { Self.tried = false }
                    #endif
                }
                changed(await owned())
            }
        }
    }

    func owned() async -> Bool {
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.productID == Self.id, t.revocationDate == nil {
                #if DEBUG
                Self.tried = true
                #endif
                return true
            }
        }
        #if DEBUG
        return Self.tried
        #else
        return false
        #endif
    }

    private func load() async throws -> Product? {
        if product == nil { product = try await Product.products(for: [Self.id]).first }
        return product
    }

    /// 웹 화면의 물음에 답한다. own: 샀는지, price: 그 나라 돈으로 적은 값, wait: 승인을 기다림, fail: 앱스토어에 닿지 못함
    func answer(_ act: String) async -> [String: Any] {
        do {
            switch act {
            case "price":
                return ["own": await owned(), "price": try await load()?.displayPrice ?? ""]
            case "buy":
                guard let item = try await load() else { return ["own": await owned(), "fail": true] }
                switch try await item.purchase() {
                case .success(.verified(let t)): await t.finish(); return ["own": true]
                case .success(.unverified): return ["own": false, "fail": true]
                case .pending: return ["own": false, "wait": true]
                case .userCancelled: return ["own": await owned(), "stop": true]
                @unknown default: return ["own": await owned()]
                }
            case "restore":
                if await owned() { return ["own": true] }
                try await AppStore.sync()
                return ["own": await owned()]
            default:
                return ["own": await owned()]
            }
        } catch StoreKitError.userCancelled {
            return ["own": await owned(), "stop": true]
        } catch {
            return ["own": await owned(), "fail": true]
        }
    }
}
