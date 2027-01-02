import StoreKitTest
import SwiftUI
import XCTest

/// GitHub의 맥에서 시험용 서버(ci/mock.py)를 켜고 돌린다.
final class BookshelfUITests: XCTestCase {
    override func setUp() { continueAfterFailure = false }

    private func shot(_ name: String) {
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }

    private func tree(_ app: XCUIApplication) -> String {
        shot("9-missing")
        for line in app.debugDescription.split(separator: "\n") where line.contains("label:") { print(line) }
        return "화면 목록은 기록에"
    }

    /// 비디오가 다 될 때까지 기다린다. 못 만들었다는 안내가 나오면 쓰는 사람처럼 한 번 다시 누르고, 그때의 화면을 남긴다
    private func made(_ app: XCUIApplication, _ web: XCUIElement) -> Bool {
        let done = web.staticTexts.matching(NSPredicate(format: "label BEGINSWITH '비디오를 다 만들었습니다.'")).firstMatch
        let again = web.buttons["다시 만들기"]
        var pressed = false
        for turn in 0..<24 {
            if done.waitForExistence(timeout: 9) { print("label: 비디오 완성 \(turn)번째 확인, 다시 누름 \(pressed)"); return true }
            if again.exists, !pressed { shot("u-again"); print("label: 만들지 못해 다시 누름 \(turn)"); pressed = true; again.tap() }
        }
        _ = tree(app)
        return false
    }

    private func any(_ web: XCUIElement, _ label: String) -> XCUIElement {
        web.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
    }

    /// 화면이 막 바뀌는 순간에는 위치가 무한대로 나와서, 제대로 잡힐 때까지 다시 묻는다
    private func titleY(_ web: XCUIElement) -> CGFloat {
        for _ in 0..<20 {
            let y = web.staticTexts.matching(NSPredicate(format: "label == '나의 책장'")).firstMatch.frame.minY
            if y.isFinite { return y }
            sleep(1)
        }
        return .infinity
    }

    /// 막 켠 가상 아이폰은 첫 누름을 놓치기도 해서, 다음 화면이 나올 때까지 다시 누른다
    private func tap(_ element: XCUIElement, until next: XCUIElement) {
        for _ in 0..<5 {
            tap(element)
            if next.waitForExistence(timeout: 8) { return }
            print("label: 누름을 놓쳐 다시 누름 \(element)")
        }
    }

    private func tap(_ element: XCUIElement, _ wait: TimeInterval = 30) {
        if !element.waitForExistence(timeout: wait) {
            shot("9-missing")
            print(XCUIApplication().debugDescription)
            return XCTFail("\(element)")
        }
        element.tap()
    }

    func testSearchAddAndKeep() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(2)
        shot("1-home")
        let top = titleY(web)
        XCTAssertGreaterThan(top, XCUIScreen.main.screenshot().image.size.height > 700 ? 58 : 30, "제목이 시계에 가리면 안 된다")
        XCTAssertLessThan(top, 200)
        tap(web.buttons["추가"], until: any(web, "빠른 입력"))
        // 켜고 끄는 단추는 iOS 판에 따라 단추가 아닌 스위치로 잡힌다
        tap(any(web, "빠른 입력"))
        let line = web.textViews["추가할 작품 검색"].exists ? web.textViews["추가할 작품 검색"] : web.textFields["추가할 작품 검색"]
        tap(line)
        line.typeText("Test Book 4.5 good\n")
        XCTAssertTrue(web.staticTexts["Tester · Mock · 2020"].waitForExistence(timeout: 60))
        shot("2-search")
        tap(web.buttons["넣기"])
        XCTAssertTrue(web.staticTexts["책장에 꽂았습니다"].waitForExistence(timeout: 60))
        shot("3-added")
        app.terminate()
        app.launch()
        let kept = web.buttons.matching(NSPredicate(format: "label CONTAINS 'Test Book'")).firstMatch
        XCTAssertTrue(kept.waitForExistence(timeout: 60), "껐다 켜도 남아 있어야 한다")
        sleep(3)
        tap(web.buttons["추가"], until: web.buttons["바코드로 넣기"])
        tap(web.buttons["바코드로 넣기"], until: web.staticTexts["바코드 찍기"])
        sleep(3)
        shot("4-barcode")
        tap(web.buttons["닫기"], until: web.buttons["취소"])
        tap(web.buttons["취소"])
        sleep(2)
        shot("5-cancelled")
        XCTAssertEqual(titleY(web), top, accuracy: 4, "취소하면 보던 자리 그대로여야 한다")
        tap(any(web, "설정"))
        tap(web.buttons["백업"])
        tap(web.buttons["백업 파일 저장"])
        sleep(4)
        shot("7-backup")
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "identifier == 'ActivityListView'")).firstMatch.waitForExistence(timeout: 30), "저장할 곳을 고르는 창")
    }

    /// 책을 길게 눌러 들고 아래 '완독' 칸에 놓는다. 햅틱 자체는 가상 아이폰에서 느낄 수 없다.
    func testHoldAndDrag() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(2)
        let book = web.buttons.matching(NSPredicate(format: "label BEGINSWITH '월든'")).firstMatch
        XCTAssertTrue(book.waitForExistence(timeout: 30))
        let moved = web.staticTexts.matching(NSPredicate(format: "label CONTAINS '옮겼습니다'")).firstMatch
        for _ in 0..<3 {
            // 책 가운데가 화면 가운데쯤 오게 맞춘다. 관성으로 더 밀리지 않게 천천히 끌고 잠깐 멈춘다
            for _ in 0..<4 {
                let off = book.frame.midY / app.frame.height - 0.42
                if abs(off) < 0.08 { break }
                let move = max(-0.3, min(0.3, off))
                app.coordinate(withNormalizedOffset: CGVector(dx: 0.97, dy: 0.5 + move / 2))
                    .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.97, dy: 0.5 - move / 2)),
                           withVelocity: .slow, thenHoldForDuration: 0.4)
                sleep(1)
            }
            print("label: 책 자리 \(book.frame) 화면 \(app.frame)")
            shot("d-before")
            book.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)).press(forDuration: 1.2, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.62, dy: 0.94)),
                       withVelocity: .slow, thenHoldForDuration: 0.6)
            if moved.waitForExistence(timeout: 8) { break }
            print("label: 끌기를 놓쳐 다시 함")
        }
        shot("d-dragged")
        XCTAssertTrue(moved.exists, "끌어 놓으면 상태가 바뀌어야 한다")
    }

    /// 한 해 정산의 둘러보기 비디오: 별점 높은 책이 위로 올라온다
    func testZReportLook() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(any(web, "정산").waitForExistence(timeout: 60))
        sleep(2)
        tap(any(web, "정산"), until: any(web, "한 해"))
        tap(any(web, "한 해"))
        tap(web.buttons["이미지로 저장"], until: any(web, "표지 모음"))
        tap(any(web, "둘러보기"), until: any(web, "직접 고르기"))
        sleep(2)
        shot("y-image")
        tap(any(web, "나란히"))
        tap(any(web, "비디오"), until: any(web, "비디오로 저장"))
        sleep(2)
        shot("y-making")
        XCTAssertTrue(made(app, web), "정산 둘러보기 비디오가 만들어져야 한다")
        tap(any(web, "직접 고르기"))
        sleep(1)
        shot("y-pick")
        // 둘러보기처럼 표지를 차례로 펼치는 비디오도 정산에서 만들어지는지
        tap(any(web, "차례로 펼치기"))
        sleep(3)
        shot("y-spread")
        XCTAssertTrue(made(app, web), "차례로 펼치는 비디오가 만들어져야 한다")
    }

    /// 둘러보기를 비디오로 만들어 저장 창까지 띄운다
    func testZLookVideo() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(2)
        tap(any(web, "둘러보기"), until: any(web, "기울이기"))
        // 길게 늘어선 모양으로 바꿔 비디오까지 만든다
        tap(any(web, "길게"))
        sleep(2)
        shot("x-long")
        let done = web.staticTexts["비디오를 다 만들었습니다."]
        tap(any(web, "비디오"), until: any(web, "비디오로 저장"))
        sleep(6)
        shot("x-making")
        XCTAssertTrue(done.waitForExistence(timeout: 180), "둘러보기 비디오가 만들어져야 한다")
        sleep(5)
        shot("x-made")
        tap(web.buttons["저장"])
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "identifier == 'ActivityListView'")).firstMatch.waitForExistence(timeout: 30), "저장할 곳을 고르는 창")
    }

    /// (정산 화면에서 끝나므로 이름을 Z로 시작해 맨 뒤에 돈다) 정산을 비디오로 만들어 저장 창까지 띄운다. 아이폰의 웹 화면이 실제로 녹화할 수 있는지 본다.
    func testZReportVideo() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        // 앞 시험이 정산 화면에서 끝나 앱이 정산으로 열리기도 한다
        XCTAssertTrue(any(web, "정산").waitForExistence(timeout: 60))
        sleep(2)
        tap(any(web, "정산"), until: any(web, "한 해"))
        tap(any(web, "한 해"))
        tap(web.buttons["이미지로 저장"], until: any(web, "비디오"))
        tap(any(web, "비디오"))
        sleep(3)
        shot("v-making")
        XCTAssertTrue(made(app, web), "비디오가 만들어져야 한다")
        sleep(1)
        shot("v-made")
        tap(web.buttons["저장"])
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "identifier == 'ActivityListView'")).firstMatch.waitForExistence(timeout: 30), "저장할 곳을 고르는 창")
        sleep(2)
        shot("v-sheet")
    }

    /// 둘러보기: 열고, 두 손가락으로 벌려 표지를 펼치고, 눌러서 상세를 연다.
    func testLookAround() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(2)
        tap(any(web, "둘러보기"), until: any(web, "기울이기"))
        sleep(1)
        shot("w-spines")
        web.pinch(withScale: 3, velocity: 2)
        sleep(2)
        shot("w-open")
        web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.42)).tap()
        XCTAssertTrue(web.buttons["기록 보기"].waitForExistence(timeout: 15), "표지를 누르면 상세가 열려야 한다")
        sleep(1)
        shot("w-detail")
        tap(web.buttons["기록 보기"])
        XCTAssertTrue(any(web, "책 정보 복사").waitForExistence(timeout: 15), "둘러보기 위에 기록 창이 떠야 한다")
        sleep(1)
        shot("w-record")
        XCTAssertTrue(any(web, "컬렉션에 저장").exists, "아래 단추가 보여야 한다")
        // 창이 제목 높이로 쪼그라들면 닫기 단추가 화면 가운데에 온다
        XCTAssertLessThan(web.buttons.matching(NSPredicate(format: "label == '닫기'")).allElementsBoundByIndex.map(\.frame.midY).filter(\.isFinite).max() ?? .infinity, app.frame.height * 0.35, "기록 창에 내용이 보여야 한다")
    }

    /// 잠가 보기를 켜고 가상 결제로 사면, 누르려던 둘러보기가 이어서 열려야 한다
    func testBuyOpensLookAround() throws {
        let store = try SKTestSession(configurationFileNamed: "Bookshelf")
        store.resetToDefaultState()
        store.disableDialogs = true
        store.clearTransactions()
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(2)
        tap(any(web, "설정"), until: any(web, "유료 기능 잠가 보기"))
        tap(any(web, "유료 기능 잠가 보기"))
        sleep(1)
        app.terminate()
        app.launch()
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(2)
        tap(any(web, "둘러보기"), until: web.buttons["잠긴 기능. 이용권 보기"])
        sleep(1)
        shot("p-locked")
        tap(web.buttons["잠긴 기능. 이용권 보기"], until: web.buttons["구입하기"])
        let price = web.staticTexts.matching(NSPredicate(format: "label CONTAINS '12,000'")).firstMatch
        let shown = price.waitForExistence(timeout: 30)
        shot("p-buy")
        if !shown {
            // 잠금을 풀어 두어야 뒤 시험이 함께 실패하지 않는다
            web.buttons.matching(NSPredicate(format: "label == '닫기'")).allElementsBoundByIndex.last(where: \.isHittable)?.tap()
            sleep(1)
            tap(web.buttons["닫기"])
            sleep(1)
            tap(any(web, "설정"), until: any(web, "유료 기능 다시 열기"))
            tap(any(web, "유료 기능 다시 열기"))
            sleep(1)
            throw XCTSkip("이 가상 아이폰은 시험용 상점에서 상품을 주지 않음")
        }
        tap(web.buttons["구입하기"])
        XCTAssertTrue(any(web, "기울이기").waitForExistence(timeout: 30), "사면 둘러보기가 열려야 한다")
        sleep(1)
        shot("p-open")
        store.clearTransactions()
        // 다음 시험을 위해 잠금을 풀어 둔다
        tap(web.buttons["닫기"])
        sleep(1)
        tap(any(web, "설정"), until: any(web, "유료 기능 다시 열기"))
        tap(any(web, "유료 기능 다시 열기"))
        sleep(1)
    }

    func testFirstLaunchAsksServer() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "", "-server-later", "NO", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let alert = app.alerts["검색 서버"]
        XCTAssertTrue(alert.waitForExistence(timeout: 60))
        shot("6-first")
        alert.textFields.firstMatch.tap()
        alert.textFields.firstMatch.typeText("nowhere.invalid")
        alert.buttons["연결"].tap()
        XCTAssertTrue(app.alerts.staticTexts["이 주소에서 책장 서버를 찾지 못했습니다. 주소와 인터넷 연결을 확인해 주세요."].waitForExistence(timeout: 60))
        app.alerts.buttons["나중에"].tap()
        XCTAssertTrue(app.webViews.firstMatch.staticTexts["나의 책장"].waitForExistence(timeout: 60))
    }

    /// 위젯 화면을 크기별로 그려 본다. 기록은 화면이 예시 책으로 만든 widget.json을 쓴다.
    @MainActor func testWidgetLooks() throws {
        let bundle = Bundle(for: Self.self)
        for name in ["Pretendard-Regular", "Pretendard-SemiBold"] {
            CTFontManagerRegisterFontsForURL(try XCTUnwrap(bundle.url(forResource: name, withExtension: "otf")) as CFURL, .process, nil)
            XCTAssertNotNil(UIFont(name: name, size: 12), name)
        }
        let data = try JSONDecoder().decode(ShelfData.self, from: Data(contentsOf: XCTUnwrap(bundle.url(forResource: "widget", withExtension: "json"))))
        XCTAssertGreaterThan(data.book.count, 10)
        let marked = try XCTUnwrap(data.q.first { !$0.h.isEmpty })
        let plain = try XCTUnwrap(data.q.first { $0.h.isEmpty })
        let cover = data.c[marked.k + ":" + marked.id]
        XCTAssertNotNil(cover)
        var long = marked
        long.h = []
        long.t = Array(repeating: marked.t, count: 6).joined(separator: " ")
        let sizes: [(ShelfSize, CGFloat, CGFloat)] = [(.small, 158, 158), (.medium, 338, 158), (.large, 338, 354)]

        func sheet(_ name: String, _ scheme: ColorScheme, _ views: [(CGFloat, CGFloat, AnyView)]) throws {
            let page = VStack(spacing: 12) {
                ForEach(0..<views.count, id: \.self) { n in
                    views[n].2.padding(16).frame(width: views[n].0, height: views[n].1)
                        .background(Color(UIColor.systemBackground)).clipShape(RoundedRectangle(cornerRadius: 22))
                }
            }
            .padding(16).background(Color.gray).environment(\.colorScheme, scheme)
            let renderer = ImageRenderer(content: page)
            renderer.scale = 2
            let picture = XCTAttachment(image: try XCTUnwrap(renderer.uiImage))
            picture.name = name
            picture.lifetime = .keepAlways
            add(picture)
        }
        try sheet("a-spines", .light, sizes.map { ($0.1, $0.2, AnyView(SpinesView(books: data.book, size: $0.0))) })
        try sheet("b-spines-dark", .dark, sizes.map { ($0.1, $0.2, AnyView(SpinesView(books: data.book, size: $0.0))) })
        try sheet("c-quote", .light, sizes.map { ($0.1, $0.2, AnyView(QuoteView(quote: marked, cover: cover, size: $0.0))) })
        try sheet("d-quote-long", .dark, sizes.map { ($0.1, $0.2, AnyView(QuoteView(quote: long, cover: cover, size: $0.0))) })
        try sheet("e-posters", .light, sizes.map { ($0.1, $0.2, AnyView(PostersView(films: data.film, size: $0.0))) })
        let day = try XCTUnwrap(Calendar(identifier: .gregorian).date(from: DateComponents(year: 2026, month: 12, day: 28)))
        let books = StatsSum(data.s["book"], now: day), films = StatsSum(data.s["film"], now: day)
        XCTAssertEqual(books.thisYear.count, data.s["book"]?.e.filter { $0.hasPrefix("2026-") }.count)
        XCTAssertEqual(books.months.reduce(0, +), books.thisYear.count)
        XCTAssertEqual(books.spread.reduce(0, +), books.rated.count)
        XCTAssertEqual([books.blank, books.days], [1, 31], "2026년 12월 1일은 화요일")
        // 해가 바뀌면 앱을 열지 않아도 0부터 다시 센다
        let next = StatsSum(data.s["book"], now: day.addingTimeInterval(86400 * 5))
        XCTAssertEqual([next.year, next.thisYear.count, next.lastMonth], [2027, 0, books.thisMonth.count])
        for (name, page) in [("j-year", StatsPage.year), ("k-month", .month), ("l-stars", .stars)] {
            try sheet(name, .light, sizes.map { ($0.1, $0.2, AnyView(StatsView(sum: books, film: false, page: page, size: $0.0))) })
        }
        try sheet("m-film-dark", .dark, sizes.map { ($0.1, $0.2, AnyView(StatsView(sum: films, film: true, page: .year, size: $0.0))) })
        try sheet("f-few", .light, [
            (158, 158, AnyView(SpinesView(books: [], size: .small))),
            (338, 158, AnyView(SpinesView(books: Array(data.book.prefix(2)), size: .medium))),
            (158, 158, AnyView(PostersView(films: Array(data.film.prefix(1)), size: .small))),
            (338, 158, AnyView(QuoteView(quote: plain, cover: nil, size: .medium))),
            (200, 90, AnyView(QuoteView(quote: marked, cover: nil, size: .lock)))])
    }

    /// 앱에서 책을 넣고, 홈 화면에 진짜 위젯을 달아 그 책이 나오고 눌러서 열리는지 본다
    func testWidgetOnHomeScreen() {
        let app = XCUIApplication()
        app.launchArguments = ["-server", "localhost:8443", "-AppleLanguages", "(ko)", "-AppleLocale", "ko_KR"]
        app.launch()
        let web = app.webViews.firstMatch
        // 앞 시험이 정산 화면에서 끝났으면 책장으로 돌아온다
        if !web.staticTexts["나의 책장"].waitForExistence(timeout: 30) { tap(any(web, "책")) }
        XCTAssertTrue(web.staticTexts["나의 책장"].waitForExistence(timeout: 60))
        sleep(3)
        // 앞 시험에서 넣은 책이 남아 있으면 그대로 쓴다
        if !web.buttons.matching(NSPredicate(format: "label CONTAINS 'Test Book'")).firstMatch.exists {
            tap(web.buttons["추가"], until: any(web, "빠른 입력"))
            tap(any(web, "빠른 입력"))
            let line = web.textViews["추가할 작품 검색"].exists ? web.textViews["추가할 작품 검색"] : web.textFields["추가할 작품 검색"]
            tap(line)
            line.typeText("Test Book 4.5 good\n")
            XCTAssertTrue(web.staticTexts["Tester · Mock · 2020"].waitForExistence(timeout: 60))
            tap(web.buttons["넣기"])
            sleep(3)
        }
        // 문장 하나와 영화 한 편을 더 넣어, 네 위젯에 모두 진짜 기록이 나오게 한다
        // 마지막에 연 책이 문장의 책으로 골라진다
        tap(web.buttons.matching(NSPredicate(format: "label CONTAINS 'Test Book'")).firstMatch, until: any(web, "책 정보 복사"))
        shot("h0-record")
        tap(web.buttons["닫기"])
        sleep(1)
        tap(web.buttons["구절 추가"], until: web.buttons["구절 저장"])
        let words = web.textViews["구절"]
        tap(words)
        words.typeText("Test line")
        if app.buttons["완료"].exists { app.buttons["완료"].tap(); sleep(1) }
        tap(web.buttons["구절 저장"])
        XCTAssertTrue(web.buttons["구절 저장"].waitForNonExistence(timeout: 10), "저장하면 입력 칸이 닫혀야 한다")
        sleep(2)
        shot("h1-quote")
        XCTAssertTrue(web.staticTexts.matching(NSPredicate(format: "label CONTAINS 'Test line'")).firstMatch.waitForExistence(timeout: 10), "구절이 저장되어야 한다")
        tap(any(web, "영화"))
        sleep(2)
        tap(web.buttons["추가"], until: any(web, "빠른 입력"))
        if any(web, "빠른 입력").exists { any(web, "빠른 입력").tap() }
        let line = web.textViews["추가할 작품 검색"].exists ? web.textViews["추가할 작품 검색"] : web.textFields["추가할 작품 검색"]
        tap(line)
        line.typeText("Test Film 4 good\n")
        tap(web.buttons["넣기"], 60)
        sleep(5)
        shot("h2-film")
        XCUIDevice.shared.press(.home)
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        sleep(2)
        func put(_ kind: String) {
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72)).press(forDuration: 2.5)
            sleep(1)
            if home.buttons["Edit"].waitForExistence(timeout: 5) { home.buttons["Edit"].tap() }
            let add = home.buttons["Add Widget"]
            XCTAssertTrue(add.waitForExistence(timeout: 10), tree(home))
            add.tap()
            let search = home.searchFields.firstMatch
            XCTAssertTrue(search.waitForExistence(timeout: 20), tree(home))
            func mine() -> XCUIElement? {
                home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH '나의 책장' AND NOT (elementType IN {45, 49})")).allElementsBoundByIndex.last { $0.isHittable }
            }
            // iOS 18의 위젯 검색 칸은 시험에서 글자를 못 받아, 목록을 내려 찾는다
            let typing: Bool
            if #available(iOS 26, *) { typing = true } else { typing = false }
            // 막 켠 가상 아이폰은 위젯 목록이 한동안 통째로 비어 있다. Apple 위젯이라도 보일 때까지 기다리고, 안 되면 다시 연다
            if !typing {
                func listed() -> Bool {
                    home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Batteries' OR label BEGINSWITH 'Reminders' OR label BEGINSWITH 'Photos' OR label BEGINSWITH 'News'")).allElementsBoundByIndex.contains { $0.isHittable }
                }
                for turn in 1...4 {
                    for _ in 0..<15 where !listed() { sleep(4) }
                    if listed() { break }
                    print("label: 위젯 목록이 \(turn)번째에도 비어 있음")
                    XCUIDevice.shared.press(.home)
                    sleep(3)
                    if !add.exists {
                        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72)).press(forDuration: 2.5)
                        if home.buttons["Edit"].waitForExistence(timeout: 5) { home.buttons["Edit"].tap() }
                    }
                    if add.waitForExistence(timeout: 10) { add.tap() }
                }
            }
            if typing { search.tap() }
            if typing, home.keyboards.firstMatch.waitForExistence(timeout: 8) { search.typeText("나의 책장") } else {
                for _ in 0..<15 where mine() == nil { home.swipeUp(velocity: .slow); sleep(1) }
            }
            sleep(3)
            let found = mine()
            XCTAssertNotNil(found, tree(home))
            found?.tap()
            sleep(3)
            // 옆으로 넘겨 원하는 위젯을 찾는다
            let title = home.staticTexts.matching(NSPredicate(format: "label == %@", kind))
            for _ in 0..<12 where !title.allElementsBoundByIndex.contains(where: { $0.isHittable }) { home.swipeLeft(); sleep(1) }
            shot("h3-" + kind.replacingOccurrences(of: " ", with: "-"))
            XCTAssertTrue(title.allElementsBoundByIndex.contains { $0.isHittable }, kind + tree(home))
            let place = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).allElementsBoundByIndex.last { $0.isHittable }
            XCTAssertNotNil(place, tree(home))
            place?.tap()
            sleep(3)
            if home.buttons["Done"].exists { home.buttons["Done"].tap() } else { XCUIDevice.shared.press(.home) }
            sleep(3)
        }
        put("My shelf")
        shot("h4-home")
        let book = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Test Book'")).firstMatch
        XCTAssertTrue(book.waitForExistence(timeout: 20), "넣은 책이 위젯에 보여야 한다" + tree(home))
        // 길게 눌러 영화로 바꿨다가 다시 책으로 돌린다
        func choose(_ from: String, _ to: String) {
            let hold = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Test Book' OR label CONTAINS 'Test Film'")).firstMatch
            let shown = home.descendants(matching: .any).matching(NSPredicate(format: "(label CONTAINS %@ OR value CONTAINS %@) AND NOT (label CONTAINS 'Bookshelf')", from, from))
            // 시험용 앱 이름(BookshelfUITests)이 Books로 잡히지 않게 뺀다. 60초 안에 안 열리면 닫았다가 다시 연다
            for turn in 1...4 {
                hold.press(forDuration: 1.5)
                let edit = home.buttons["Edit Widget"]
                XCTAssertTrue(edit.waitForExistence(timeout: 10), tree(home))
                edit.tap()
                let from = Date()
                if shown.firstMatch.waitForExistence(timeout: 60) { print("label: 편집 창 \(turn)번째에 \(Int(Date().timeIntervalSince(from)))초 만에 열림"); break }
                XCUIDevice.shared.press(.home)
                sleep(3)
            }
            sleep(2)
            shot("h5-" + to)
            let now = shown.allElementsBoundByIndex.last { $0.isHittable }
            XCTAssertNotNil(now, tree(home))
            now?.tap()
            let picks = home.descendants(matching: .any).matching(NSPredicate(format: "label == %@", to))
            _ = picks.firstMatch.waitForExistence(timeout: 30)
            sleep(1)
            shot("h6-" + to)
            let pick = picks.allElementsBoundByIndex.last { $0.isHittable }
            XCTAssertNotNil(pick, tree(home))
            pick?.tap()
            sleep(1)
            XCUIDevice.shared.press(.home)
            sleep(4)
        }
        // iOS 26.4부터 가상 아이폰은 고른 값을 위젯에 넘기지 않는 문제가 있어, 바꾸기는 그 아래 판에서만 본다
        if #available(iOS 26.4, *) { print("label: 책과 영화 바꾸기는 이 iOS에서 건너뜀") } else {
            choose("Books", "Films")
            shot("h7-films")
            XCTAssertTrue(home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Test Film'")).firstMatch.waitForExistence(timeout: 60), "영화로 바뀌어야 한다" + tree(home))
            choose("Films", "Books")
            XCTAssertTrue(book.waitForExistence(timeout: 20), "책으로 돌아와야 한다" + tree(home))
        }
        app.terminate()
        book.tap()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 30))
        // 홈 화면에서 연 앱은 가상 아이폰의 언어(영어)로 나온다
        sleep(3)
        if app.alerts.buttons["Later"].exists { app.alerts.buttons["Later"].tap() }
        sleep(1)
        shot("h8-opened")
        let title = app.webViews.firstMatch.staticTexts.matching(NSPredicate(format: "label IN {'My Bookshelf', '나의 책장'}")).firstMatch
        XCTAssertTrue(title.waitForExistence(timeout: 60), tree(app))
        // 영화 전용 위젯은 고르지 않아도 영화가 나와야 한다
        XCUIDevice.shared.press(.home)
        sleep(2)
        put("My films")
        let film = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Test Film'")).firstMatch
        XCTAssertTrue(film.waitForExistence(timeout: 30), "영화 위젯이 보여야 한다" + tree(home))
        XCTAssertTrue(book.exists, "책 위젯도 그대로 있어야 한다")
        shot("h9-both")
        // 문장과 통계도 홈 화면에 나오고, 누르면 그 책과 정산이 열려야 한다
        func opens(_ label: String, _ inApp: String, _ name: String) {
            let widget = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
            XCTAssertTrue(widget.waitForExistence(timeout: 30), label + tree(home))
            shot(name + "-home")
            app.terminate()
            widget.tap()
            XCTAssertTrue(app.wait(for: .runningForeground, timeout: 30), label)
            let there = app.webViews.firstMatch.descendants(matching: .any).matching(NSPredicate(format: "label == %@", inApp)).firstMatch
            let ok = there.waitForExistence(timeout: 60)
            sleep(2)
            shot(name + "-app")
            XCTAssertTrue(ok, inApp + tree(app))
            XCUIDevice.shared.press(.home)
            sleep(2)
        }
        opens("Test Film", "My Cinema", "i1-film")
        put("Saved lines")
        opens("Test line", "Close", "i2-quote")
        put("Statistics")
        opens("Books in ", "Reading Report", "i3-stats")
    }
}
