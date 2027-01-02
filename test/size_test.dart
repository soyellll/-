import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/album_book.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/ads.dart';
import 'package:photo_tidy/ui/album_screen.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/drag_select.dart';
import 'package:photo_tidy/ui/home_screen.dart';
import 'package:photo_tidy/ui/photo_grid.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/style.dart';
import 'package:photo_tidy/ui/swipe_screen.dart';
import 'package:photo_tidy/ui/thumb.dart';

import 'fakes.dart';

/// 사진 칸과 앨범의 크기를 바꾸는 것.
void main() {
  late Directory dir;
  late FakeGallery gallery;
  late TidyModel m;

  TidyModel fresh() => TidyModel(
    gallery: gallery,
    analyzer: FakeAnalyzer(gallery.files),
    store: Store(dir),
    now: () => now,
  );

  setUp(() {
    ThumbCache.clear();
    dir = Directory.systemTemp.createTempSync('size');
    final files = {for (var i = 0; i < 400; i++) 'p$i': i.isEven ? 'cat' : 'coffee'};
    gallery = FakeGallery([for (var i = 0; i < 400; i++) photo('p$i', minute: i * 90)], files);
    m = fresh();
  });
  tearDown(() => dir.deleteSync(recursive: true));

  Future<void> settle(WidgetTester t, [int rounds = 6]) async {
    for (var i = 0; i < rounds; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
      await t.pump(const Duration(milliseconds: 120));
    }
  }

  final nav = GlobalKey<NavigatorState>();
  Future<void> launch(WidgetTester t, {Size size = const Size(390, 844), bool scan = false}) async {
    t.platformDispatcher.localesTestValue = [const Locale('ko', 'KR')];
    addTearDown(t.platformDispatcher.clearLocalesTestValue);
    t.view.physicalSize = size * 2;
    t.view.devicePixelRatio = 2;
    addTearDown(t.view.reset);
    await t.runAsync(() async {
      await m.start();
      if (scan) await m.scan(ScanRange.all);
    });
    await t.pumpWidget(TidyApp(model: m, navigatorKey: nav));
    await settle(t);
  }

  /// 두 손가락 사이를 [from]에서 [to]로. 가운데는 [at].
  Future<void> pinch(WidgetTester t, Offset at, double from, double to) async {
    final a = await t.startGesture(at - Offset(0, from / 2), pointer: 11);
    final b = await t.startGesture(at + Offset(0, from / 2), pointer: 12);
    for (var i = 1; i <= 10; i++) {
      final gap = from + (to - from) * i / 10;
      await a.moveTo(at - Offset(0, gap / 2));
      await b.moveTo(at + Offset(0, gap / 2));
      await t.pump(const Duration(milliseconds: 16));
    }
    await a.up();
    await b.up();
    await settle(t, 3);
  }

  /// 화면의 [at]에 있는 사진.
  String? under(WidgetTester t, Offset at) {
    for (final e in find.byType(MetaData).evaluate()) {
      final data = (e.widget as MetaData).metaData;
      if (data is PhotoSpot && t.getRect(find.byWidget(e.widget)).contains(at)) return data.id;
    }
    return null;
  }

  /// 사진 [id]가 [at]과 같은 높이에 있는지. 칸 수가 바뀌면 좌우 자리는 달라진다.
  void stays(WidgetTester t, String? id, Offset at) {
    final box = t.getRect(
      find.byWidgetPredicate(
        (w) => w is MetaData && w.metaData is PhotoSpot && (w.metaData as PhotoSpot).id == id,
      ),
    );
    expect(at.dy, inInclusiveRange(box.top - 1, box.bottom + 1));
  }

  int across(WidgetTester t) {
    final rects = [
      for (final e in find.byType(PhotoTile).evaluate()) t.getRect(find.byWidget(e.widget)),
    ];
    final row = rects[rects.length ~/ 2].top;
    return rects.where((r) => r.top == row).length;
  }

  /// 앱을 껐다 켠다. 느린 컴퓨터에서는 저장이 늦게 끝나므로 [saved]가 될 때까지 다시 연다.
  Future<TidyModel> reopen(WidgetTester t, bool Function(TidyModel) saved) async {
    for (var i = 0; ; i++) {
      final again = fresh();
      await t.runAsync(again.start);
      if (saved(again) || i == 40) return again;
      await settle(t);
    }
  }

  testWidgets('보관함: 벌리면 커지고 오므리면 작아지며, 보던 사진이 그 자리에 남고, 껐다 켜도 그대로다', (t) async {
    await launch(t);
    expect(across(t), 5);
    await t.drag(find.byType(CustomScrollView), const Offset(0, 900));
    await settle(t, 3);
    const at = Offset(200, 400);
    final seen = under(t, at);
    expect(seen, isNotNull);
    await pinch(t, at, 100, 130);
    expect(across(t), 4);
    stays(t, seen, at);
    await pinch(t, at, 100, 160);
    expect(across(t), 2);
    stays(t, seen, at);
    // 가장 큰 크기에서 더 벌려도 그대로다.
    await pinch(t, at, 100, 200);
    expect(across(t), 2);
    await pinch(t, at, 300, 60);
    expect(across(t), 9);
    stays(t, seen, at);
    // 끝까지 오므린 채 목록 끝을 넘어가지 않는다.
    final scroll = t.state<ScrollableState>(find.byType(Scrollable).first).position;
    expect(scroll.pixels, inInclusiveRange(scroll.minScrollExtent, scroll.maxScrollExtent));
    expect(find.byType(PhotoScreen), findsNothing);

    final again = await reopen(t, (a) => a.photoColumns(library: true) == 9);
    expect(again.photoColumns(library: true), 9);
    expect(again.photoColumns(library: false), 3);
  });

  testWidgets('한 손가락으로는 여전히 넘기고, 누르면 크게 보고, 끌어서 고른다', (t) async {
    await launch(t);
    final scroll = t.state<ScrollableState>(find.byType(Scrollable).first).position;
    final before = scroll.pixels;
    await t.drag(find.byType(CustomScrollView), const Offset(0, 300));
    await settle(t, 2);
    expect(scroll.pixels, greaterThan(before + 200));
    await t.tap(find.text('선택'));
    await settle(t, 2);
    await t.dragFrom(const Offset(40, 400), const Offset(200, 0));
    await settle(t, 2);
    expect(m.marked.length, inInclusiveRange(3, 5));
    // 고르는 중에 벌려도 고른 것은 그대로다.
    final marked = {...m.marked};
    await pinch(t, const Offset(200, 400), 100, 130);
    expect(across(t), 4);
    expect(m.marked, marked);
    await t.tap(find.text('취소'));
    await settle(t, 2);
    await t.tapAt(const Offset(200, 400));
    await settle(t);
    expect(find.byType(PhotoScreen), findsOneWidget);
  });

  testWidgets('목록을 넘기던 손가락에 하나를 더 대도 크기가 바뀐다', (t) async {
    await launch(t);
    final a = await t.startGesture(const Offset(200, 380), pointer: 21);
    for (var i = 0; i < 5; i++) {
      await a.moveBy(const Offset(0, 12));
      await t.pump(const Duration(milliseconds: 16));
    }
    final b = await t.startGesture(const Offset(200, 540), pointer: 22);
    await b.moveBy(const Offset(0, 40));
    await t.pump();
    await a.up();
    await b.up();
    await settle(t, 3);
    expect(across(t), 4);
  });

  testWidgets('앨범 속 사진은 보관함과 따로 기억하고, 여러 묶음 화면에서도 보던 사진이 남는다', (t) async {
    await launch(t, scan: true);
    unawaited(
      nav.currentState!.push(
        MaterialPageRoute<void>(builder: (_) => AlbumScreen.category(m.categories.keys.first)),
      ),
    );
    await settle(t);
    await t.drag(find.byType(CustomScrollView).last, const Offset(0, -1500));
    await settle(t, 3);
    expect(find.byType(PhotoGrid), findsOneWidget);
    const at = Offset(200, 400);
    final seen = under(t, at);
    await pinch(t, at, 160, 100);
    expect(m.photoColumns(library: false), greaterThan(3));
    expect(m.photoColumns(library: true), 5);
    stays(t, seen, at);
  });

  testWidgets('앞 묶음의 길이가 바뀌어도 뒤 묶음에서 보던 사진이 남는다', (t) async {
    await launch(t);
    unawaited(
      nav.currentState!.push(
        MaterialPageRoute<void>(
          builder: (_) => Material(
            child: DragSelect(
              ids: [for (var i = 0; i < 400; i++) 'p$i'],
              enabled: true,
              child: CustomScrollView(
                slivers: [
                  const SliverToBoxAdapter(child: SizedBox(height: 90)),
                  PhotoGrid([for (var i = 0; i < 150; i++) 'p$i'], selecting: true),
                  const SliverToBoxAdapter(child: SizedBox(height: 60)),
                  SliverPadding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    sliver: PhotoGrid([for (var i = 150; i < 400; i++) 'p$i'], selecting: true),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await settle(t);
    t.state<ScrollableState>(find.byType(Scrollable).last).position.jumpTo(8500);
    await settle(t, 2);
    const at = Offset(200, 400);
    var seen = under(t, at);
    expect(int.parse(seen!.substring(1)), greaterThan(160));
    await pinch(t, at, 160, 100);
    expect(m.photoColumns(library: false), 5);
    stays(t, seen, at);
    seen = under(t, at);
    await pinch(t, at, 100, 160);
    stays(t, seen, at);
  });

  testWidgets('앨범 크기: 벌리면 네 단계로 커지고, 설정에서도 바꾼다', (t) async {
    await launch(t, scan: true);
    await t.tap(find.text('정리').last);
    await settle(t);
    final widths = <double>[];
    const at = Offset(200, 500);
    double cover() => t.getSize(find.byType(PhotoThumb).first).width;
    await pinch(t, at, 160, 100);
    for (var i = 0; i < AlbumBook.albumSizes; i++) {
      widths.add(cover());
      expect(t.takeException(), isNull);
      await pinch(t, at, 100, 130);
    }
    expect(widths, [64, 130, 169, 350]);
    expect(cover(), 350);

    await t.tap(find.text('설정'));
    await settle(t, 2);
    IconButton button(String tip) =>
        t.widget(find.ancestor(of: find.byTooltip(tip), matching: find.byType(IconButton)).first);
    expect(button('앨범 크기 크게').onPressed, isNull);
    await t.tap(find.byTooltip('앨범 크기 작게'));
    await settle(t, 2);
    expect(cover(), 169);
    expect(find.byTooltip('앨범 크기 작게'), findsOneWidget);
    await t.tap(find.byTooltip('보관함 사진 크기 크게'));
    await t.tap(find.byTooltip('앨범 속 사진 크기 작게'));
    await settle(t, 2);
    expect(m.photoColumns(library: true), 4);
    expect(m.photoColumns(library: false), 4);
    final again = await reopen(t, (a) => a.albumSize == 2 && a.photoColumns(library: true) == 4);
    expect((again.albumSize, again.photoColumns(library: true)), (2, 4));
  });

  for (final (size, scale) in [
    (const Size(320, 568), 1.0),
    (const Size(320, 568), 2.0),
    (const Size(390, 844), 3.0),
    (const Size(820, 1180), 1.0),
    (const Size(820, 1180), 2.0),
  ]) {
    testWidgets('앨범이 어떤 크기에서도 넘치지 않는다 (${size.width} · 글자 $scale배)', (t) async {
      t.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
      await launch(t, size: size, scan: true);
      await t.tap(find.bySemanticsLabel(RegExp('정리')).last);
      await settle(t, 3);
      m.resizeAlbums(-1);
      for (var i = 0; i < AlbumBook.albumSizes; i++) {
        await settle(t, 2);
        expect(t.takeException(), isNull);
        await t.drag(find.byType(CustomScrollView).last, const Offset(0, -400));
        await settle(t, 1);
        expect(t.takeException(), isNull);
        m.resizeAlbums(1);
      }
    });
  }

  test('저장한 크기가 이상하면 원래 크기로 연다', () {
    final j = AlbumBook().toJson()
      ..['libraryColumns'] = 0
      ..['photoColumns'] = 'x'
      ..['albumSize'] = 9;
    final b = AlbumBook.fromJson(j);
    expect((b.libraryColumns, b.photoColumns, b.albumSize), (5, 3, 1));
    // 이 기능이 없던 때의 파일.
    final old = AlbumBook().toJson()
      ..remove('libraryColumns')
      ..remove('photoColumns')
      ..remove('albumSize');
    expect(AlbumBook.fromJson(old).libraryColumns, 5);
  });

  testWidgets('띠 광고는 정리 화면 아래에만 있고, 하단 탭과 떨어져 있고, 목록 끝을 가리지 않는다', (t) async {
    addTearDown(() => ads = null);
    ads = FakeAds();
    final banner = find.byKey(FakeAds.bannerKey);
    await launch(t, scan: true);
    expect(banner, findsNothing, reason: '보관함');
    final tab = find.descendant(of: find.byType(HomeScreen), matching: find.text('정리'));
    await t.tap(tab.last);
    await settle(t);
    expect(t.getSize(banner), const Size(320, 50));
    final bar = find.byWidgetPredicate((w) => w is BarSpot && w.width == tabsWidth);
    expect(
      t.getRect(find.descendant(of: bar, matching: find.byType(Glass))).top,
      t.getRect(banner).bottom + 16,
    );
    await t.drag(find.byType(CustomScrollView).last, const Offset(0, -4000));
    await settle(t);
    expect(t.getRect(find.byType(PhotoThumb).last).bottom, lessThan(t.getRect(banner).top));
    m.earnFullAdFree();
    await settle(t);
    expect(banner, findsOneWidget, reason: '보상을 받아도 띠는 남는다');
  });

  testWidgets('정리를 시작하면 보상형 광고를 권하고, 끝까지 봤을 때만 전체 화면 광고가 쉰다', (t) async {
    addTearDown(() => ads = null);
    final fake = ads = FakeAds();
    await launch(t);
    final context = t.element(find.byType(HomeScreen));
    Future<void> offer(int n, String? answer) async {
      offerAd(context, n).ignore();
      await settle(t);
      if (answer != null) await t.tap(find.text(answer));
      await settle(t);
    }

    await offer(99, null);
    expect(find.text('광고 보기'), findsNothing, reason: '금방 끝나는 정리');
    await offer(100, '괜찮아요');
    expect((fake.rewards, m.fullAdFree), (0, false));
    await offer(100, '광고 보기');
    expect((fake.rewards, m.fullAdFree), (1, false), reason: '중간에 닫음');
    fake.watched = true;
    await offer(100, '광고 보기');
    expect((fake.rewards, m.fullAdFree), (2, true));
    expect(find.text('24시간 동안 전체 화면 광고가 나오지 않아요.'), findsOneWidget);
    await offer(100, null);
    expect(find.text('광고 보기'), findsNothing, reason: '쉬는 중');
  });

  testWidgets('정리 시작을 누르면 창이 떠 있어도 정리가 이어진다', (t) async {
    addTearDown(() => ads = null);
    ads = FakeAds();
    await launch(t);
    await t.tap(find.descendant(of: find.byType(HomeScreen), matching: find.text('정리')).last);
    await settle(t);
    await t.tap(find.text('정리 시작'));
    await settle(t, 3);
    expect(find.text('광고 보기'), findsOneWidget);
    for (var i = 0; i < 200 && (m.scanning || !m.hasResults); i++) {
      await settle(t, 1);
    }
    expect(m.scanning, isFalse);
    expect(m.hasResults, isTrue);
    expect(find.text('광고 보기'), findsOneWidget);
  });

  testWidgets('전체 화면 광고는 30장을 정리하고 나올 때 한 번만 나온다', (t) async {
    addTearDown(() => ads = null);
    final fake = ads = FakeAds();
    await launch(t, scan: true);
    final context = t.element(find.byType(HomeScreen));
    final ids = [for (final p in m.items) p.id];
    Future<void> swipe(Iterable<String> ids) async {
      final done = openSwipe(context);
      await settle(t);
      await t.runAsync(() async {
        for (final id in ids) {
          await m.judge(id, Verdict.seen);
        }
      });
      await settle(t);
      expect(find.byType(SwipeScreen), findsOneWidget);
      final before = fake.fulls;
      nav.currentState!.pop();
      await settle(t);
      await done;
      fakeShown = fake.fulls - before;
    }

    await swipe(ids.take(29));
    expect(fakeShown, 0);
    await swipe([ids[28], ids[29]]);
    expect(fakeShown, 1, reason: '같은 사진은 한 번만 센다');
    await swipe(ids.skip(30).take(5));
    expect(fakeShown, 0);
    m.earnFullAdFree();
    await swipe(ids.skip(40).take(40));
    expect(fakeShown, 0, reason: '쉬는 중');
  });

  test('광고를 쉬는 시간은 앱을 껐다 켜도 남고, 24시간이 지나면 끝난다', () async {
    var clock = now;
    TidyModel open() => TidyModel(
      gallery: gallery,
      analyzer: FakeAnalyzer(gallery.files),
      store: Store(dir),
      now: () => clock,
    );
    final a = open();
    await a.start();
    expect(a.fullAdFree, isFalse);
    a.earnFullAdFree();
    await Future<void>.delayed(const Duration(milliseconds: 100));
    clock = now.add(const Duration(hours: 23));
    final b = open();
    await b.start();
    expect(b.fullAdFree, isTrue);
    clock = now.add(const Duration(hours: 24));
    expect(b.fullAdFree, isFalse);
    clock = now.subtract(const Duration(days: 30));
    expect(b.fullAdFree, isFalse, reason: '시계를 되돌림');
  });
}

var fakeShown = 0;

class FakeAds implements Ads {
  static const bannerKey = ValueKey('banner');
  var rewards = 0, fulls = 0, watched = false;

  @override
  Widget banner(BuildContext context) => const ColoredBox(key: bannerKey, color: Color(0xFF888888));

  @override
  bool get rewardReady => true;

  @override
  Future<bool> reward(BuildContext context) async {
    rewards++;
    return watched;
  }

  @override
  Future<void> full(BuildContext context) async => fulls++;
}
