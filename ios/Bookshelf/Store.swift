import StoreKit

/// 한 번만 사는 전체 이용권. 가격은 App Store Connect에 정한 값을 그대로 받아 보여 준다.
enum Store {
    static let id = "com.leylos.mybooks.pro"
    private static var watch: Task<Void, Never>?

    /// 환불되지 않은 구입 내역이 있는지. 인터넷이 끊겨도 아이폰에 남은 내역으로 답한다.
    static func owns() async -> Bool {
        for await result in Transaction.currentEntitlements {
            if case .verified(let item) = result, item.productID == id, item.revocationDate == nil { return true }
        }
        return false
    }

    /// 다른 기기에서 샀거나, 보호자가 승인했거나, 환불되었을 때 알린다
    static func listen(_ tell: @escaping @MainActor (Bool) -> Void) {
        watch?.cancel()
        watch = Task {
            for await result in Transaction.updates {
                guard case .verified(let item) = result, item.productID == id else { continue }
                await item.finish()
                let own = await owns()
                await tell(own)
            }
        }
    }

    static func run(_ kind: String) async -> [String: Any]? {
        switch kind {
        case "info":
            let price = (try? await Product.products(for: [id]))?.first?.displayPrice
            return ["own": await owns(), "price": price ?? ""]
        case "buy":
            return await buy()
        case "restore":
            do { try await AppStore.sync() } catch StoreKitError.userCancelled { return state("cancel") } catch {
                let own = await owns()
                return own ? ["own": true] : state("fail")
            }
            let own = await owns()
            return own ? ["own": true] : state("none")
        default:
            return nil
        }
    }

    private static func buy() async -> [String: Any] {
        do {
            guard let product = try await Product.products(for: [id]).first else { return state("fail") }
            switch try await product.purchase() {
            case .success(.verified(let item)):
                await item.finish()
                return ["own": true]
            case .userCancelled: return state("cancel")
            case .pending: return state("wait")
            default: return state("fail")
            }
        } catch {
            return state("fail")
        }
    }

    private static func state(_ name: String) -> [String: Any] { ["own": false, "state": name] }
}
