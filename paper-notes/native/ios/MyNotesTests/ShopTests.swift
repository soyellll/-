import StoreKitTest
import XCTest
@testable import MyNotes

/// 앱스토어 대신 MyNotes.storekit으로 사고, 되살리고, 환불해 본다.
@MainActor
final class ShopTests: XCTestCase {
    func testLifetime() async throws {
        let session = try SKTestSession(configurationFileNamed: "MyNotes")
        session.resetToDefaultState()
        session.disableDialogs = true
        session.clearTransactions()
        Shop.tried = false
        let shop = Shop()

        var own = await shop.owned()
        XCTAssertFalse(own, "사기 전")
        let price = await shop.answer("price")
        print("SHOP 값", price["price"] ?? "없음")
        fflush(stdout)
        // 상품이 없으면 뒤의 구매 복원이 앱스토어 로그인 창을 기다리며 멈추므로 여기서 끝낸다
        guard (price["price"] as? String ?? "").contains("9,900") else { return XCTFail("시험용 상품을 불러오지 못함") }

        let bought = await shop.answer("buy")
        XCTAssertEqual(bought["own"] as? Bool, true, "산 뒤 \(bought)")
        print("SHOP 샀음"); fflush(stdout)
        own = await Shop().owned()
        XCTAssertTrue(own, "앱을 다시 켠 뒤")
        let back = await Shop().answer("restore")
        XCTAssertEqual(back["own"] as? Bool, true, "구매 복원")

        print("SHOP 복원함"); fflush(stdout)
        let told = expectation(description: "환불을 앱이 알게 됨")
        told.assertForOverFulfill = false
        shop.watch { if !$0 { told.fulfill() } }
        try session.refundTransaction(identifier: UInt(session.allTransactions()[0].identifier))
        await fulfillment(of: [told], timeout: 20)
        own = await shop.owned()
        XCTAssertFalse(own, "환불한 뒤")
        print("SHOP 끝")
    }
}
