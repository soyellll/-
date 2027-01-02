import 'dart:io';
import 'dart:ui' as ui;

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoSwitch;
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/album_book.dart';
import 'package:photo_tidy/core/lang.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/core/trips.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/style.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/album_screen.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/thumb.dart';

import 'fakes.dart';

/// 화면을 PNG로 남기려면: SHOTS=폴더 ICONS=MaterialIcons파일 flutter test test/ui_test.dart
final _shots = Platform.environment['SHOTS'];

void main() {
  late Directory dir;
  late FakeGallery gallery;
  late TidyModel model;

  setUpAll(() async {
    Future<void> font(String family, String? path) async {
      if (path == null) return;
      final bytes = File(path).readAsBytesSync();
      await (FontLoader(family)..addFont(Future.value(ByteData.sublistView(bytes)))).load();
    }

    for (final w in ['Regular', 'Medium', 'SemiBold', 'Bold']) {
      await font('Pretendard', 'assets/fonts/Pretendard-$w.otf');
    }
    for (final w in ['Regular', 'Medium', 'SemiBold', 'Bold']) {
      await font('Pretendard JP', 'assets/fonts/PretendardJP-$w.otf');
    }
    await font('Chinese', Platform.environment['CHINESE']);
    await font('MaterialIcons', Platform.environment['ICONS']);
    final messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockDecodedMessageHandler<Object?>(
      const BasicMessageChannel(
        'dev.flutter.pigeon.wakelock_plus_platform_interface.WakelockPlusApi.toggle',
        StandardMessageCodec(),
      ),
      (_) async => <Object?>[null],
    );
  });

  setUp(() {
    ThumbCache.clear();
    dir = Directory.systemTemp.createTempSync('tidy');
    final photos = <PhotoItem>[];
    final files = <String, String>{};
    void add(String file, int n, {bool shot = false, int width = 4000, int gap = 700}) {
      for (var i = 0; i < n; i++) {
        final id = '$file-$i';
        files[id] = file;
        photos.add(
          photo(id, minute: photos.length * gap, shot: shot, width: width, height: width * 3 ~/ 4),
        );
      }
    }

    add('coffee', 3);
    add('coffee_small', 1, width: 1000);
    add('cat', 2);
    add('portrait', 1);
    add('rocket', 1);
    add('bike', 1);
    add('receipt', 1);
    add('chat_a', 1, shot: true);
    add('chat_b', 1, shot: true);
    add('otp', 1, shot: true);
    add('bike_blurry', 1);
    add('cat_blurry', 1);
    add('dark', 1);
    gallery = FakeGallery(photos, files);
    model = TidyModel(
      gallery: gallery,
      analyzer: FakeAnalyzer(files),
      store: Store(dir),
      now: () => now,
      cities: () async => Cities.parse(File('assets/cities.tsv').readAsStringSync()),
    );
  });
  tearDown(() => dir.deleteSync(recursive: true));

  /// 이미지 디코딩·파일 쓰기는 진짜 시간이 필요하다.
  Future<void> settle(WidgetTester t, [int rounds = 12]) async {
    for (var i = 0; i < rounds; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 25)));
      await t.pump(const Duration(milliseconds: 120));
    }
  }

  Future<void> shot(WidgetTester t, String name) async {
    if (_shots == null) return;
    await t.runAsync(() async {
      final layer = t.binding.renderViews.first.debugLayer! as OffsetLayer;
      final image = await layer.toImage(const Offset(0, 0) & const Size(780, 1688));
      final png = await image.toByteData(format: ui.ImageByteFormat.png);
      File('$_shots/$name.png').writeAsBytesSync(png!.buffer.asUint8List());
    });
  }

  Future<void> launch(
    WidgetTester t, {
    Locale locale = const Locale('ko', 'KR'),
    Size screen = const Size(780, 1688),
  }) async {
    t.platformDispatcher.localesTestValue = [locale];
    addTearDown(t.platformDispatcher.clearLocalesTestValue);
    t.view.physicalSize = screen;
    t.view.devicePixelRatio = 2;
    // 다이내믹 아일랜드와 홈 막대 자리(아이폰 16 Pro 크기).
    t.view.padding = const FakeViewPadding(top: 118, bottom: 68);
    t.view.viewPadding = t.view.padding;
    addTearDown(t.view.reset);
    await t.pumpWidget(TidyApp(model: model));
    await t.runAsync(model.start);
    await settle(t);
  }

  Future<void> tap(WidgetTester t, Finder f) async {
    // 느린 컴퓨터에서는 앞 동작의 파일 저장이 늦게 끝난다.
    for (var i = 0; i < 40 && f.evaluate().isEmpty; i++) {
      await settle(t);
    }
    await t.ensureVisible(f);
    await t.pump();
    await t.tap(f);
    await settle(t);
  }

  testWidgets('분석 → 비슷한 사진 선택 → 확인 → 실제 삭제 → 되돌리기', (t) async {
    await launch(t);
    expect(find.text('16개의 항목'), findsOneWidget);
    await shot(t, '1_library');

    await tap(t, find.text('정리'));
    await shot(t, '2_start');
    await t.tap(find.text('정리 시작'));
    await settle(t, 3);
    await shot(t, '3_scan');
    await settle(t, 60);
    expect(model.analyzedCount, 16);
    await shot(t, '4_tidy');

    await tap(t, find.text('비슷한 사진'));
    await tap(t, find.text('모두 선택'));
    await shot(t, '5_similar');
    final marked = {...model.marked};
    expect(marked, isNotEmpty);
    expect(gallery.trashCalls, isEmpty, reason: '선택만 해서는 지우지 않는다');

    await tap(t, find.text('삭제'));
    await shot(t, '6_review');
    expect(gallery.trashCalls, isEmpty, reason: '확인 화면을 여는 것만으로 지우지 않는다');

    // 한 장 살리기
    final saved = marked.first;
    await tap(t, find.byKey(ValueKey(saved)));
    gallery.approve = false;
    await tap(t, find.text('사진 ${marked.length - 1}장 삭제'));
    expect(gallery.photos, hasLength(16), reason: '시스템 창에서 취소');

    gallery.approve = true;
    await tap(t, find.text('사진 ${marked.length - 1}장 삭제'));
    expect(find.text('사진 ${marked.length - 1}장을 삭제했어요'), findsOneWidget);
    await shot(t, '7_done');
    final gone = marked.difference({saved});
    expect(gallery.trashBin.map((p) => p.id).toSet(), gone);
    expect(gallery.photos.map((p) => p.id), contains(saved));

    await tap(t, find.text('되돌리기'));
    expect(gallery.photos, hasLength(16));
  });

  Future<void> toTop(WidgetTester t) async {
    await t.drag(find.byType(CustomScrollView).last, const Offset(0, 3000));
    await settle(t, 6);
  }

  testWidgets('보관함: 분석하지 않아도 골라서 지우고, 크게 보다가 지우고 되돌린다', (t) async {
    await launch(t);
    await tap(t, find.text('선택'));
    await tap(t, find.byKey(const ValueKey('cat-0')));
    expect(find.text('1장 선택됨'), findsOneWidget, reason: '모르는 용량은 적지 않는다');
    await tap(t, find.text('취소'));
    expect(model.marked, isEmpty);

    await tap(t, find.text('선택'));
    await tap(t, find.byKey(const ValueKey('cat-0')));
    await tap(t, find.text('삭제'));
    await tap(t, find.text('사진 1장 삭제'));
    await tap(t, find.text('완료'));
    expect(gallery.trashBin.single.id, 'cat-0');
    expect(find.text('선택'), findsOneWidget, reason: '지운 뒤에는 고르기가 끝난다');

    await tap(t, find.byKey(const ValueKey('rocket-0')));
    expect(find.byType(PhotoScreen), findsOneWidget);
    await shot(t, '8_photo');
    // 휴지통 버튼도 바로 지우지 않고 지울 사진에 넣는다.
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, ['rocket-0']);
    expect(gallery.photos, hasLength(15));
    expect(find.byType(PhotoScreen), findsOneWidget, reason: '다음 사진을 이어서 보여준다');

    // 시스템 창에서 취소하면 모아 둔 채로 남는다.
    gallery.approve = false;
    await tap(t, find.text('지울 사진 1장 확인'));
    await tap(t, find.text('사진 1장 삭제'));
    expect(gallery.photos, hasLength(15));
    gallery.approve = true;
    await tap(t, find.text('사진 1장 삭제'));
    expect(gallery.photos.map((p) => p.id), isNot(contains('rocket-0')));
    await tap(t, find.text('되돌리기'));
    expect(gallery.photos.map((p) => p.id), contains('rocket-0'));
  });

  testWidgets('크게 보기에서 옆으로 넘긴 사진이 지울 사진에 들어간다', (t) async {
    await launch(t);
    final ids = [for (final p in model.items) p.id];
    await tap(t, find.byKey(ValueKey(ids[4])));
    // 첫 움직임부터 크게 튀는 빠른 손짓.
    final quick = await t.startGesture(t.getCenter(find.byType(PageView)));
    for (var i = 0; i < 5; i++) {
      await quick.moveBy(const Offset(-60, 0));
    }
    await quick.up();
    await settle(t);
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, [ids[3]], reason: '오른쪽은 더 최신 사진');
    expect(gallery.trashCalls, isEmpty);
  });

  testWidgets('앨범에서 크게 볼 때도 위로 밀면 지울 사진에 모인다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('음식·카페'));
    final ids = model.inCategory(PhotoCategory.food);
    expect(ids, hasLength(4));
    await tap(t, find.byKey(ValueKey(ids[2])));
    final page = find.byType(PageView);
    final hold = await t.startGesture(t.getCenter(page));
    for (var i = 0; i < 6; i++) {
      await hold.moveBy(const Offset(0, -40));
    }
    await settle(t, 2);
    await shot(t, '29_photo_up');
    await hold.up();
    await settle(t, 6);
    expect(model.tossed, [ids[2]]);
    expect(gallery.trashCalls, isEmpty, reason: '확인하기 전에는 지우지 않는다');
    await shot(t, '30_photo_next');

    // 마지막 장까지 모으면 앞쪽에 남은 사진으로 간다.
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, [ids[2], ids[3]]);
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, [ids[1], ids[2], ids[3]]);

    // 아직 모으지 않은 사진은 아래로 밀어도 그대로고, 모은 사진은 버튼으로 뺀다.
    await t.drag(page, const Offset(0, 300));
    await settle(t, 6);
    expect(model.verdictOf(ids[0]), isNull);
    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);
    expect(find.text('지울 사진'), findsOneWidget);
    await shot(t, '31_untoss');
    await tap(t, find.byTooltip('지울 사진에서 빼기'));
    expect(model.tossed, [ids[2], ids[3]]);

    await tap(t, find.text('지울 사진 2장 확인'));
    await tap(t, find.text('사진 2장 삭제'));
    await tap(t, find.text('완료'));
    expect(gallery.trashBin.map((p) => p.id).toSet(), {ids[2], ids[3]});
    expect(find.byType(PhotoScreen), findsOneWidget);
    expect(find.byKey(ValueKey(ids[1])), findsOneWidget, reason: '보던 사진에서 이어진다');
    expect(t.takeException(), isNull);
  });

  testWidgets('앨범에서 모아 둔 사진은 한 장씩 정리에 나오지 않는다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    final first = model.items.first.id;
    await tap(t, find.byKey(ValueKey(first)));
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, [first]);
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);
    await tap(t, find.text('정리'));
    await tap(t, find.text('한 장씩 정리'));
    expect(find.byKey(ValueKey(first)), findsNothing);
    expect(find.byKey(ValueKey(model.items[1].id)), findsOneWidget);
    expect(find.text('15장 남음'), findsOneWidget);
    expect(find.text('지울 사진 1장 확인'), findsOneWidget);
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);
    expect(find.text('지우려고 모아 둔 사진'), findsOneWidget);
  });

  testWidgets('고르는 중에 옆으로 끌면 이어서 선택된다', (t) async {
    gallery.photos = [for (var i = 0; i < 200; i++) photo('p$i', minute: i)];
    gallery.files.addAll({for (var i = 0; i < 200; i++) 'p$i': 'cat'});
    await launch(t);
    Offset at(String id) => t.getCenter(find.byKey(ValueKey(id)));
    Set<String> ids(int a, int b) => {for (var i = a; i <= b; i++) 'p$i'};

    // 고르는 중이 아니면 끌어도 아무 일 없다.
    await t.dragFrom(at('p190'), const Offset(200, 0));
    await settle(t, 2);
    expect(model.marked, isEmpty);

    await tap(t, find.text('선택'));
    expect(find.text('모두 선택'), findsOneWidget);
    // 최신 사진이 오른쪽 아래. 한 줄에 다섯 장, p195~p199가 맨 아랫줄이다.
    var hold = await t.startGesture(at('p181'));
    await hold.moveTo(at('p183'));
    await t.pump();
    expect(model.marked, ids(181, 183));
    // 아래로 내리면 줄째로 이어지고, 되돌리면 도로 풀린다.
    await hold.moveTo(at('p192'));
    await t.pump();
    expect(model.marked, ids(181, 192));
    await shot(t, '34_drag');
    await hold.moveTo(at('p184'));
    await t.pump();
    expect(model.marked, ids(181, 184));
    await hold.up();
    await settle(t, 2);
    expect(model.marked, ids(181, 184));

    // 이미 고른 사진에서 시작하면 풀린다.
    hold = await t.startGesture(at('p183'));
    await hold.moveTo(at('p181'));
    await t.pump();
    await hold.up();
    expect(model.marked, {'p184'});

    // 처음부터 위아래로 움직이면 넘기기다.
    await t.drag(find.byType(CustomScrollView).first, const Offset(0, 200));
    await settle(t, 6);
    expect(model.marked, {'p184'});
    await t.drag(find.byType(CustomScrollView).first, const Offset(0, -400));
    await settle(t, 6);

    // 위쪽 끝에 대고 있으면 저절로 넘어가며 이어진다.
    hold = await t.startGesture(at('p180'));
    await hold.moveBy(const Offset(60, 0));
    await hold.moveTo(const Offset(200, 90));
    for (var i = 0; i < 200; i++) {
      await t.pump(const Duration(milliseconds: 16));
    }
    await hold.up();
    await settle(t, 2);
    expect(model.marked, containsAll(ids(100, 180)));
    expect(find.byKey(const ValueKey('p180')), findsNothing);
    final n = model.marked.length;
    await t.pump(const Duration(seconds: 1));
    expect(model.marked, hasLength(n), reason: '손을 떼면 멈춘다');

    await tap(t, find.text('모두 선택'));
    expect(model.marked, hasLength(200));
    await tap(t, find.text('선택 해제'));
    expect(model.marked, isEmpty);
    expect(t.takeException(), isNull);
  });

  testWidgets('정리 분류마다 모두 선택이 있고, 묶음을 넘어 끌어서 고를 수 있다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('지워도 될 사진'));
    final junk = [for (final e in model.junk.values) ...e];
    await shot(t, '35_junk');
    await tap(t, find.descendant(of: find.byType(AppBar), matching: find.text('모두 선택')));
    expect(model.marked, junk.toSet());
    await tap(t, find.descendant(of: find.byType(AppBar), matching: find.text('선택 해제')));
    expect(model.marked, isEmpty);
    final hold = await t.startGesture(t.getCenter(find.byKey(ValueKey(junk[0]))));
    await hold.moveBy(const Offset(60, 0));
    await hold.moveTo(t.getCenter(find.byKey(ValueKey(junk[2]))));
    await t.pump();
    await hold.up();
    expect(model.marked, {...junk.take(3)});
    await tap(t, find.text('삭제'));
    expect(find.text('선택 해제'), findsOneWidget);
    await tap(t, find.text('선택 해제'));
    expect(find.text('선택한 사진이 없어요'), findsOneWidget);
    await tap(t, find.byTooltip('뒤로'));
    await tap(t, find.byTooltip('뒤로'));

    await tap(t, find.text('음식·카페'));
    await tap(t, find.text('선택'));
    await shot(t, '36_album_select');
    await tap(t, find.text('모두 선택'));
    expect(model.marked, model.inCategory(PhotoCategory.food).toSet());
  });

  testWidgets('휴지통은 앨범에서 볼 때와 한 장씩 정리에서 같은 자리에 있다', (t) async {
    await launch(t);
    await tap(t, find.byKey(const ValueKey('rocket-0')));
    final viewer = t.getCenter(find.byTooltip('삭제'));
    await tap(t, find.byTooltip('뒤로'));
    await tap(t, find.text('정리'));
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    await tap(t, find.text('한 장씩 정리'));
    expect(t.getCenter(find.byTooltip('삭제')), viewer);
    await tap(t, find.byTooltip('삭제'));
    await t.fling(find.byType(PageView), const Offset(300, 0), 1500);
    await settle(t, 6);
    expect(t.getCenter(find.byTooltip('지울 사진에서 빼기')), viewer);
  });

  for (final (name, locale) in [
    ('en', const Locale('en', 'US')),
    ('ja', const Locale('ja', 'JP')),
    ('zh_hans', const Locale.fromSubtags(languageCode: 'zh', scriptCode: 'Hans')),
    ('zh_hant', const Locale('zh', 'TW')),
  ]) {
    testWidgets('$name: 모든 화면이 그 언어로 나오고 작은 휴대폰에서도 넘치지 않는다', (t) async {
      for (var i = 0; i < 6; i++) {
        final id = 'trip-$i';
        gallery.photos.add(photo(id, minute: 60 * 24 * 40 + i * 40));
        gallery.files[id] = 'cat';
        gallery.places[id] = (35.17, 136.88);
      }
      for (var i = 0; i < 3; i++) {
        gallery.places['coffee-$i'] = (37.56, 126.97);
      }
      gallery.photos.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      final hangul = RegExp('[가-힣]');
      Future<void> check(String screen) async {
        expect(t.takeException(), isNull, reason: '$name $screen');
        final left = [
          for (final w in t.widgetList<RichText>(find.byType(RichText)))
            if (hangul.hasMatch(w.text.toPlainText())) w.text.toPlainText(),
          for (final w in t.widgetList<Tooltip>(find.byType(Tooltip)))
            if (hangul.hasMatch(w.message ?? '')) w.message,
          for (final w in t.widgetList<Icon>(find.byType(Icon)))
            if (hangul.hasMatch(w.semanticLabel ?? '')) w.semanticLabel,
          for (final w in t.widgetList<Semantics>(find.byType(Semantics)))
            if (hangul.hasMatch(w.properties.label ?? '')) w.properties.label,
        ];
        expect(left, isEmpty, reason: '$name $screen');
        await shot(t, 'lang_${name}_$screen');
      }

      Future<void> open(String ko, String screen) async {
        await tap(t, find.text(tr(ko)).last);
        await check(screen);
      }

      Future<void> back() => tap(t, find.byTooltip(tr('뒤로')));

      await launch(t, locale: locale, screen: const Size(720, 1280));
      await check('1library');
      await open('선택', '2select');
      await open('모두 선택', '3all');
      await open('삭제', '4review');
      await back();
      await tap(t, find.text(tr('취소')));
      await open('정리', '5start');
      await t.runAsync(() => model.scan(ScanRange.all));
      await settle(t, 3);
      await check('6tidy');
      final trip = model.trips.single.name;
      expect(trip, switch (name) {
        'en' => '2026 Nagoya',
        _ => '26名古屋',
      });
      await open('비슷한 사진', '7similar');
      await back();
      await open('지워도 될 사진', '8junk');
      await back();
      await toTop(t);
      await open('한 장씩 정리', '9swipe');
      await t.fling(find.byType(PageView), const Offset(0, -300), 1500);
      await settle(t, 3);
      await check('10tossed');
      await back();
      await toTop(t);
      await tap(t, find.text(trip));
      await check('11trip');
      await tap(t, find.byTooltip(tr('더 보기')));
      await check('12menu');
      await open('이름 바꾸기', '13rename');
      await tap(t, find.text(tr('취소')));
      await back();
      await toTop(t);
      await open('설정', '15settings');
      await open('정리 기록', '14history');
      await back();
    });
  }

  testWidgets('앱을 켠 채 휴대폰의 언어를 바꾸면 여행 이름까지 바뀐다', (t) async {
    for (var i = 0; i < 6; i++) {
      final id = 'trip-$i';
      gallery.photos.add(photo(id, minute: 60 * 24 * 40 + i * 40));
      gallery.files[id] = 'cat';
      gallery.places[id] = (35.17, 136.88);
    }
    gallery.places['coffee-0'] = (37.56, 126.97);
    gallery.places['coffee-1'] = (37.56, 126.97);
    await launch(t);
    await tap(t, find.text('정리'));
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    await tap(t, find.text('26나고야'));
    t.platformDispatcher.localesTestValue = [const Locale('fr'), const Locale('ja', 'JP')];
    await settle(t);
    expect(find.text('26名古屋'), findsOneWidget);
    expect(find.text('端末に作成'), findsWidgets);
    expect(t.takeException(), isNull);
  });

  testWidgets('설정: 가끔 쓰는 것이 모여 있고, 같은 단추나 바깥을 누르면 닫힌다', (t) async {
    await launch(t);
    await tap(t, find.text('정리'));
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    expect(find.text('정리 기록'), findsNothing);
    expect(find.text('오픈소스 라이선스'), findsNothing);
    await tap(t, find.text('설정'));
    final open = t.getCenter(find.text('설정'));
    expect(find.text('정리 기록'), findsOneWidget);
    await shot(t, '40_settings');

    // 스위치를 바꿔도 메뉴는 열려 있다.
    final was = model.remind;
    await tap(t, find.text('새 사진 알림'));
    expect(model.remind, !was);
    expect(t.widget<CupertinoSwitch>(find.byType(CupertinoSwitch)).value, !was);

    await t.tapAt(open);
    await settle(t);
    expect(find.text('정리 기록'), findsNothing, reason: '같은 단추');
    await tap(t, find.text('설정'));
    await t.tapAt(const Offset(60, 700));
    await settle(t);
    expect(find.text('정리 기록'), findsNothing, reason: '바깥');

    await tap(t, find.text('설정'));
    await tap(t, find.text('오픈소스 라이선스'));
    expect(find.byType(LicensePage), findsOneWidget);
    expect(t.takeException(), isNull);
  });

  for (final dark in [false, true]) {
    testWidgets('하단 바는 정한 자리와 크기이고 선택된 칸은 회색 알약이다 (${dark ? '어두운' : '밝은'} 화면)', (t) async {
      t.platformDispatcher.platformBrightnessTestValue = dark ? Brightness.dark : Brightness.light;
      addTearDown(t.platformDispatcher.clearPlatformBrightnessTestValue);
      t.view.padding = const FakeViewPadding(top: 59 * 2, bottom: 34 * 2);
      t.view.viewPadding = t.view.padding;
      addTearDown(t.view.reset);
      await launch(t, screen: const Size(393 * 2, 852 * 2));

      final bar = t.getRect(find.byType(Glass));
      expect(bar, const Rect.fromLTWH((393 - 168) / 2, 852 - 34 - 16 - 52, 168, 52));
      final cells = [
        for (final e in ['보관함', '정리'])
          find
              .ancestor(
                of: find.descendant(of: find.byType(Glass), matching: find.text(e)),
                matching: find.byType(DecoratedBox),
              )
              .first,
      ];
      expect([for (final c in cells) t.getSize(c)], everyElement(const Size(80, 44)));
      Color? fill(int i) => (t.widget<DecoratedBox>(cells[i]).decoration as ShapeDecoration).color;
      const grey = (Color(0xFFF2F2F7), Color(0xFF1C1C1E));
      expect((fill(0), fill(1)), (dark ? grey.$2 : grey.$1, null));
      final icons = find.descendant(of: find.byType(Glass), matching: find.byType(LineIcon));
      expect([for (final e in icons.evaluate()) e.size], everyElement(const Size.square(20)));
      await shot(t, '41_library_${dark ? 'dark' : 'light'}');

      await tap(t, find.text('정리').last);
      expect((fill(0), fill(1)), (null, dark ? grey.$2 : grey.$1));
      await t.runAsync(() => model.scan(ScanRange.all));
      await settle(t, 3);
      expect(find.byType(Icon), findsNothing, reason: '선 아이콘만 쓴다');
      double letters(Finder f) => t
          .widget<RichText>(find.descendant(of: f, matching: find.byType(RichText)).first)
          .text
          .style!
          .fontSize!;
      expect(letters(find.text('정리').first), 28);
      expect(letters(find.text('비슷한 사진')), 15);
      expect(letters(find.text('앨범')), 15);
      await shot(t, '42_tidy_${dark ? 'dark' : 'light'}');
      // 끝까지 내리면 마지막 줄이 하단 바 위에 있다.
      await t.drag(find.byType(CustomScrollView).last, const Offset(0, -5000));
      await settle(t, 6);
      expect(t.getRect(find.text('기타')).bottom, lessThan(bar.top));
      expect(852 - 34 - t.getRect(find.byType(PhotoThumb).last).bottom, closeTo(116, 0.5));
      await shot(t, '43_end_${dark ? 'dark' : 'light'}');
      expect(t.takeException(), isNull);
    });
  }

  testWidgets('넓은 화면에서는 내용이 960, 하단 탭은 168로 가운데에 있다', (t) async {
    await launch(t, screen: const Size(1366 * 2, 1024 * 2));
    expect(
      t.getRect(find.byType(Glass)),
      const Rect.fromLTWH((1366 - 168) / 2, 1024 - 34 - 68, 168, 52),
    );
    expect(
      t.getRect(find.byType(PhotoTile).first).top,
      greaterThan(t.getRect(find.text('16개의 항목')).bottom),
    );
    await shot(t, '44_wide');
    await tap(t, find.text('정리').last);
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    expect(t.getRect(find.text('정리').first).left, (1366 - 960) / 2);
    await shot(t, '45_wide_tidy');
    expect(t.takeException(), isNull);
  });

  test('아이콘 그림은 모두 24칸 안에 있다', () {
    for (final d in [
      Ic.library,
      Ic.tidy,
      Ic.search,
      Ic.bars,
      Ic.settings,
      Ic.circle,
      Ic.checked,
      Ic.more,
      Ic.clock,
      Ic.check,
      Ic.close,
      Ic.back,
      Ic.next,
      Ic.play,
      Ic.undo,
      Ic.trash,
      Ic.folder,
      Ic.oneByOne,
      Ic.similar,
      Ic.tray,
      Ic.fresh,
      Ic.addAlbum,
      Ic.lock,
      Ic.pencil,
      Ic.merge,
      Ic.split,
      Ic.work,
      Ic.albums,
      Ic.broken,
    ]) {
      final box = readPath(d).getBounds();
      expect(
        box.left >= 1 && box.top >= 1 && box.right <= 23 && box.bottom <= 23,
        isTrue,
        reason: '$d $box',
      );
    }
  });

  testWidgets('휴대폰의 단추와 입력 칸은 높이 32, 본문은 13이다', (t) async {
    await launch(t, screen: const Size(393 * 2, 852 * 2));
    await tap(t, find.byTooltip('검색'));
    expect(t.getSize(find.byType(TextField)).height, closeTo(32, 0.5));
    expect(t.widget<TextField>(find.byType(TextField)).style!.fontSize, 13);
    await tap(t, find.byTooltip('뒤로'));
    await tap(t, find.text('정리'));
    expect(t.getSize(find.byType(FilledButton)).height, 32);
    await tap(t, find.text('정리 시작'));
    await settle(t, 60);
    await tap(t, find.text('스크린샷'));
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('이름 바꾸기'));
    expect(t.getSize(find.byType(TextField)).height, closeTo(32, 0.5));
    for (final e in find.byType(FilledButton).evaluate()) {
      expect(e.size!.height, 32);
    }
    await shot(t, '46_window');
    expect(t.takeException(), isNull);
  });

  testWidgets('크게 보기: 두 손가락으로 벌리거나 확대한 채 밀어도 지울 사진이 되지 않는다', (t) async {
    await launch(t);
    await tap(t, find.byKey(const ValueKey('rocket-0')));
    final c = t.getCenter(find.byType(PageView));
    final a = await t.startGesture(c - const Offset(0, 20), pointer: 7);
    final b = await t.startGesture(c + const Offset(0, 20), pointer: 8);
    for (var i = 0; i < 8; i++) {
      await a.moveBy(const Offset(0, -20));
      await b.moveBy(const Offset(0, 20));
      await t.pump();
    }
    await a.up();
    await b.up();
    await settle(t, 6);
    final zoom = t.widget<InteractiveViewer>(find.byType(InteractiveViewer));
    expect(zoom.transformationController!.value.getMaxScaleOnAxis(), greaterThan(1.5));
    await t.drag(find.byType(PageView), const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, isEmpty);
  });

  testWidgets('고르는 중에 크게 보면 위로 밀어 선택한다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('지워도 될 사진'));
    final id = model.junk.values.first.first;
    await t.longPress(find.byKey(ValueKey(id)));
    await settle(t, 6);
    await t.drag(find.byType(PageView), const Offset(0, -300));
    await settle(t, 6);
    expect(model.marked, {id});
    expect(model.tossed, isEmpty);
  });

  testWidgets('사진이 많으면 보관함은 최신 사진에서 시작한다', (t) async {
    gallery.photos = [
      for (var i = 0; i < 400; i++) photo('p$i', minute: i, width: 4000, height: 3000),
    ];
    gallery.files.addAll({for (var i = 0; i < 400; i++) 'p$i': 'cat'});
    await launch(t);
    final newest = model.items.first.id, oldest = model.items.last.id;
    expect(find.byKey(ValueKey(newest)).hitTestable(), findsOneWidget);
    expect(find.byKey(ValueKey(oldest)), findsNothing);
    final at = t.getCenter(find.byKey(ValueKey(newest)));
    expect(at.dx, greaterThan(300), reason: '최신 사진은 오른쪽 아래');
    await tap(t, find.byKey(ValueKey(model.items[4].id)));
    await t.fling(find.byType(PageView), const Offset(-300, 0), 1500);
    await settle(t);
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, ['p396']);
  });

  testWidgets('분석 중에 지우고 되돌려도 결과가 남는다', (t) async {
    await launch(t);
    await t.runAsync(() async {
      final scan = model.scan(ScanRange.all);
      await model.trash(['cat-1']);
      await model.restore({'cat-1'});
      await scan;
    });
    expect(model.scanning, isFalse);
    final again = TidyModel(
      gallery: gallery,
      analyzer: FakeAnalyzer(const {}),
      store: Store(dir),
      now: () => now,
    );
    await t.runAsync(again.start);
    expect(again.analyzedCount, model.analyzedCount);
    expect(again.analyzedCount, greaterThanOrEqualTo(15));
  });

  testWidgets('지워도 될 사진과 스크린샷 하위 폴더, 앨범 바꾸기', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('지워도 될 사진'));
    expect(find.text('심하게 흔들린 사진'), findsOneWidget);
    expect(find.text('지난 인증번호 캡처'), findsOneWidget);
    expect(find.text('2'), findsOneWidget);
    await shot(t, '9_junk');
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);

    await tap(t, find.text('스크린샷'));
    expect(find.text('대화 2'), findsOneWidget);
    await tap(t, find.text('인증번호 1'));
    final photo = find.descendant(of: find.byType(AlbumScreen), matching: find.byType(PhotoTile));
    expect(photo, findsOneWidget);
    await shot(t, '10_album');

    await tap(t, photo);
    expect(find.byType(PhotoScreen), findsOneWidget);
    await tap(t, find.byTooltip('앨범 바꾸기'));
    await tap(t, find.text('문서·영수증').last);
    expect(model.categoryOf('otp-0'), PhotoCategory.document);
  });

  testWidgets('다크 모드', (t) async {
    t.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
    addTearDown(t.platformDispatcher.clearAllTestValues);
    await launch(t);
    await shot(t, '11_dark_library');
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await shot(t, '12_dark_tidy');
    expect(Theme.of(t.element(find.text('앨범'))).scaffoldBackgroundColor, Colors.black);
  });

  testWidgets('권한을 거절하면 설정으로 안내한다', (t) async {
    gallery.access = GalleryAccess.denied;
    await launch(t);
    expect(find.text('사진에 접근할 수 없음'), findsOneWidget);
    expect(find.text('설정 열기'), findsOneWidget);
  });

  testWidgets('작은 화면에서 글자를 크게 키워도 넘치지 않는다', (t) async {
    await launch(t);
    t.view.physicalSize = const Size(640, 1136);
    t.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(t.platformDispatcher.clearAllTestValues);
    await settle(t, 3);
    expect(t.takeException(), isNull, reason: '보관함');
    await tap(t, find.text('정리'));
    expect(t.takeException(), isNull, reason: '시작 화면');
    await t.runAsync(() => model.scan(ScanRange.all));
    model.mark(['cat-0']);
    await settle(t);
    expect(t.takeException(), isNull);
    for (final (row, reason) in [
      ('비슷한 사진', '비슷한 사진'),
      ('휴대폰에 만들기', '앨범 만들기'),
      ('동물', '앨범'),
      ('한 장씩 정리', '한 장씩'),
      ('정리 기록', '기록'),
    ]) {
      if (row == '정리 기록' || row == '한 장씩 정리') await toTop(t);
      if (row == '정리 기록') await tap(t, find.text('설정'));
      expect(t.takeException(), isNull, reason: '설정');
      await tap(t, find.text(row));
      expect(t.takeException(), isNull, reason: reason);
      await t.tap(find.byTooltip('뒤로'));
      await settle(t, 6);
    }
  });

  testWidgets('여행 앨범, 큰 항목, 휴대폰에 앨범 만들기, 정리 기록', (t) async {
    for (var i = 0; i < 6; i++) {
      final id = 'trip-$i';
      gallery.files[id] = ['rocket', 'coffee', 'cat'][i % 3];
      gallery.photos.add(photo(id, at: DateTime(2027, 1, 1 + i, 10)));
      gallery.places[id] = (35.17, 136.9);
    }
    gallery.photos.add(photo('clip', video: true));
    gallery.files['clip'] = 'bike';
    gallery.sizes['clip'] = 300 << 20;
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await shot(t, '13_trips');

    await tap(t, find.text('용량이 큰 사진·동영상'));
    expect(find.text('300.0MB'), findsOneWidget);
    await shot(t, '14_large');
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);

    await tap(t, find.text('27나고야'));
    expect(find.text('1월 1일 – 6일 · 6장'), findsOneWidget);
    expect(find.byType(PhotoTile), findsNWidgets(6));
    await shot(t, '15_trip');
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);

    await settle(t, 8);
    // 여행 제목 옆 버튼은 여행만, 앨범 제목 옆 버튼은 종류별 앨범만.
    await toTop(t);
    await tap(t, find.text('휴대폰에 만들기').first);
    expect(find.text('휴대폰에 여행 앨범 만들기'), findsOneWidget);
    expect(find.text('카페'), findsNothing);
    await tap(t, find.text('앨범 1개 만들기'));
    expect(gallery.made.keys, ['27나고야']);
    expect(gallery.made['27나고야'], hasLength(6));

    await settle(t, 8);
    await tap(t, find.text('휴대폰에 만들기').last);
    await shot(t, '16_make');
    await tap(t, find.text('카페'));
    await tap(t, find.textContaining('개 만들기'));
    expect(gallery.made.keys, isNot(contains('카페')), reason: '고르지 않은 앨범');
    expect(gallery.made.keys, isNot(contains('기타')), reason: '분류 못 한 것은 처음에 빼 둔다');

    await settle(t, 40);
    await toTop(t);
    await tap(t, find.text('설정'));
    await tap(t, find.text('정리 기록'));
    expect(find.text('휴대폰에 앨범 ${gallery.made.length - 1}개 만듦'), findsOneWidget);
    expect(find.text('사진 23장 정리'), findsOneWidget);
    await shot(t, '17_history');
  });

  testWidgets('한 장씩: 위로 밀면 삭제, 옆으로 넘기면 남기기. 확인해야 지워진다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    final ids = [for (final p in model.items) p.id];
    await tap(t, find.text('한 장씩 정리'));
    expect(find.text('16장 남음'), findsOneWidget);
    await shot(t, '18_swipe');

    final page = find.byType(PageView);
    // 조금 밀었다 놓으면 아무 일도 없다.
    await t.drag(page, const Offset(0, -60));
    await settle(t, 4);
    expect(model.verdictOf(ids[0]), isNull);

    final hold = await t.startGesture(t.getCenter(page));
    for (var i = 0; i < 6; i++) {
      await hold.moveBy(const Offset(0, -40));
    }
    await settle(t, 2);
    await shot(t, '19_swipe_up');
    await hold.up();
    await settle(t, 6);
    expect(model.verdictOf(ids[0]), Verdict.toss);

    // 아래로는 아무 일도 없다.
    await t.drag(page, const Offset(0, 300));
    await settle(t, 6);
    expect(model.verdictOf(ids[1]), isNull);
    expect(find.byTooltip('지울 사진에서 빼기'), findsNothing);

    // 옆으로 돌아가면 잘못 올린 사진을 뺄 수 있다.
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    await tap(t, find.byTooltip('지울 사진에서 빼기'));
    expect(model.tossed, isEmpty);
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, [ids[0]]);
    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);
    expect(model.verdictOf(ids[1]), Verdict.seen);

    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);
    expect(model.verdictOf(ids[2]), Verdict.seen);

    // 옆으로 돌아가 마음을 바꿀 수 있다.
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.verdictOf(ids[2]), Verdict.toss);
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, [ids[0], ids[2], ids[3]]);
    expect(gallery.trashCalls, isEmpty);
    expect(find.text('12장 남음'), findsOneWidget);

    // 나갔다 오면 하던 곳부터.
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);
    expect(find.text('지우려고 모아 둔 사진'), findsOneWidget);
    await tap(t, find.text('한 장씩 정리'));
    expect(find.byKey(ValueKey(ids[4])), findsOneWidget);
    expect(find.text('12장 남음'), findsOneWidget);

    // 넘긴 사진은 남아 있어 되돌아가 볼 수 있다. 모아 둔 사진은 그 목록에만 있다.
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    expect(find.byKey(ValueKey(ids[1])), findsOneWidget);
    expect(find.text('이미 본 사진 · 12장 남음'), findsOneWidget);
    await shot(t, '32_seen');
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    expect(find.byKey(ValueKey(ids[1])), findsOneWidget, reason: '앞에 모아 둔 사진은 나오지 않는다');
    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);

    await tap(t, find.text('지울 사진 3장 확인'));
    await tap(t, find.byKey(ValueKey(ids[3])).last);
    await tap(t, find.text('사진 2장 삭제'));
    await tap(t, find.text('완료'));
    expect(gallery.trashBin.map((p) => p.id).toSet(), {ids[0], ids[2]});
    expect(model.verdictOf(ids[3]), Verdict.keep, reason: '확인 화면에서 뺀 사진은 남긴다');
    expect(find.byKey(ValueKey(ids[4])), findsOneWidget, reason: '보던 사진에서 이어진다');
    expect(model.marked, isEmpty);
    expect(t.takeException(), isNull);
  });

  testWidgets('한 장씩: 끝까지 보면 마무리 화면이 나온다', (t) async {
    await launch(t);
    await tap(t, find.text('정리'));
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    await tap(t, find.text('동물'));
    await tap(t, find.byTooltip('더 보기'));
    await shot(t, '20_menu');
    await tap(t, find.text('한 장씩 정리'));
    final n = model.inCategory(PhotoCategory.pet).length;
    for (var i = 0; i < n; i++) {
      await t.fling(find.byType(PageView), const Offset(-300, 0), 1500);
      await settle(t, 6);
    }
    expect(find.text('끝까지 봤어요'), findsOneWidget);
    await shot(t, '21_end');
    // 끝에서도 되돌아가 볼 수 있고, 다 본 뒤 다시 열면 첫 장부터 나온다.
    await t.fling(find.byType(PageView), const Offset(300, 0), 1500);
    await settle(t, 6);
    expect(find.text('이미 본 사진 · 0장 남음'), findsOneWidget);
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('한 장씩 정리'));
    expect(find.text('1 / $n'), findsOneWidget);
    for (var i = 0; i < n; i++) {
      await t.fling(find.byType(PageView), const Offset(-300, 0), 1500);
      await settle(t, 6);
    }
    await tap(t, find.text('완료'));
    expect(find.byType(AlbumScreen), findsOneWidget);
  });

  testWidgets('여행 이름 바꾸기·나누기·합치기와 여행 화면의 휴대폰에 만들기', (t) async {
    void trip(String tag, (double, double) where, DateTime from) {
      for (var i = 0; i < 6; i++) {
        final id = '$tag$i';
        gallery.files[id] = ['rocket', 'coffee', 'cat'][i % 3];
        gallery.photos.add(photo(id, at: from.add(Duration(days: i ~/ 2, hours: 9))));
        gallery.places[id] = where;
      }
    }

    trip('n', (35.17, 136.9), DateTime(2026, 6));
    trip('p', (48.86, 2.35), DateTime(2026, 9));
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('26나고야'));
    await tap(t, find.byTooltip('더 보기'));
    await shot(t, '22_trip_menu');
    await tap(t, find.text('이름 바꾸기'));
    await t.enterText(find.byType(TextField), '26파리');
    await tap(t, find.text('바꾸기'));
    expect(find.text('이미 있는 이름이에요'), findsOneWidget);
    await t.enterText(find.byType(TextField), '나고야 가족여행');
    await shot(t, '23_rename');
    await tap(t, find.text('바꾸기'));
    expect(find.text('나고야 가족여행'), findsOneWidget);

    await tap(t, find.text('휴대폰에 만들기'));
    await shot(t, '24_phone');
    expect(gallery.made, isEmpty);
    await tap(t, find.text('만들기'));
    expect(gallery.made['나고야 가족여행'], hasLength(6));

    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('여행 둘로 나누기'));
    await shot(t, '25_split');
    await tap(t, find.text('6월 3일'));
    expect(
      {for (final x in model.trips) x.name: x.ids.length},
      {'26파리': 6, '26나고야': 2, '나고야 가족여행': 4},
    );
    await toTop(t);

    await tap(t, find.text('26파리'));
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('다른 여행과 합치기'));
    await tap(t, find.text('26나고야').last);
    expect(model.trips.firstWhere((x) => x.name == '26파리').ids, hasLength(8));
    expect(find.text('6월 3일 – 9월 3일 · 8장'), findsOneWidget);
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('처음 묶음으로 되돌리기'));
    expect({for (final x in model.trips) x.name: x.ids.length}, {'26파리': 6, '26나고야': 6});

    await tap(t, find.text('26나고야'));
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('여행이 아니에요'));
    expect(model.trips.map((x) => x.name), ['26파리']);
    // 저장이 끝나야 안내가 뜬다. 느린 기계에서도 기다린다.
    for (var i = 0; i < 100 && find.text('되돌리기').evaluate().isEmpty; i++) {
      await settle(t, 1);
    }
    expect(find.text('되돌리기'), findsOneWidget);
    await t.pump(const Duration(seconds: 6));
    await settle(t, 20);
    expect(find.text('되돌리기'), findsNothing);
    await toTop(t);
    await tap(t, find.text('설정'));
    await shot(t, '28_settings');
    await tap(t, find.text('여행에서 뺀 곳'));
    await tap(t, find.text('나고야'));
    expect(model.trips, hasLength(2));
  });

  testWidgets('검색과 새 사진 이어서 정리', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    await tap(t, find.byTooltip('검색'));
    await t.enterText(find.byType(TextField), '인증번호');
    await settle(t, 3);
    expect(find.text('1장'), findsOneWidget);
    expect(find.byKey(const ValueKey('otp-0')), findsWidgets);
    await shot(t, '26_search');
    await t.enterText(find.byType(TextField), '없는말');
    await settle(t, 3);
    expect(find.text('찾은 사진이 없어요.'), findsOneWidget);
    await t.tap(find.byTooltip('뒤로'));
    await settle(t, 6);

    gallery.photos.add(photo('fresh', at: now.add(const Duration(hours: 1))));
    gallery.files['fresh'] = 'cat';
    await t.runAsync(model.refresh);
    await settle(t, 3);
    await tap(t, find.text('정리'));
    await shot(t, '27_new');
    await tap(t, find.text('새 사진 1장'));
    await settle(t, 20);
    expect(model.categoryOf('fresh'), PhotoCategory.pet);
    expect(find.text('새 사진 1장'), findsNothing);
  });
}
