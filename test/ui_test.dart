import 'dart:io';
import 'dart:ui' as ui;

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoSwitch;
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/category_screen.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/style.dart' show size;
import 'package:photo_tidy/ui/thumb.dart';

import 'fakes.dart';

/// 화면을 PNG로 남기려면: SHOTS=폴더 ICONS=MaterialIcons파일 CUPERTINO=CupertinoIcons파일 flutter test test/ui_test.dart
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

    for (final w in ['Regular', 'SemiBold', 'Bold']) {
      await font('Pretendard', 'assets/fonts/Pretendard-$w.otf');
    }
    await font('MaterialIcons', Platform.environment['ICONS']);
    await font('packages/cupertino_icons/CupertinoIcons', Platform.environment['CUPERTINO']);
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
    );
  });
  // 애니메이션을 끈 흐름이 기본이고, 켠 흐름은 따로 확인한다.
  setUp(() => File('${dir.path}/plain').writeAsStringSync(''));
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

  Future<void> launch(WidgetTester t) async {
    t.view.physicalSize = const Size(780, 1688);
    t.view.devicePixelRatio = 2;
    addTearDown(t.view.reset);
    await t.pumpWidget(TidyApp(model: model));
    await t.runAsync(model.start);
    await settle(t);
  }

  Future<void> tap(WidgetTester t, Finder f) async {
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

  Future<void> startShow(WidgetTester t) async {
    await launch(t);
    await tap(t, find.text('정리'));
    await tap(t, find.byType(CupertinoSwitch));
    expect(File('${dir.path}/plain').existsSync(), isFalse, reason: '고른 설정이 저장된다');
    await t.tap(find.text('정리 시작'));
    await t.pump();
  }

  testWidgets('정리 애니메이션이 끝까지 나오고 실제 결과를 보여준다', (t) async {
    await startShow(t);
    final seen = <String>{};
    for (var i = 0; i < 260 && find.text('결과 보기').evaluate().isEmpty; i++) {
      await settle(t, 1);
      expect(t.takeException(), isNull);
      for (final w in t.widgetList<Text>(find.byType(Text))) {
        if (w.data case final s? when seen.add(s)) await shot(t, 'show_${seen.length}');
      }
    }
    await settle(t, 20);
    final spare = {
      for (final g in model.duplicates) ...g.extras.keys,
      for (final ids in model.junk.values) ...ids,
    };
    expect(seen, containsAll(['내용 읽는 중', '비슷한 사진 발견', '앨범으로 나누는 중']));
    expect(find.text(size(model.bytesOfAll(spare))), findsOneWidget);
    expect(find.text('16장 가운데 ${spare.length}장'), findsOneWidget);
    expect(gallery.trashCalls, isEmpty, reason: '흩어지는 연출은 실제 삭제가 아니다');
    expect(gallery.photos, hasLength(16));
    await tap(t, find.text('결과 보기'));
    expect(find.text('앨범'), findsOneWidget);
  });

  testWidgets('애니메이션을 작게 보기로 닫아도 분석은 이어진다', (t) async {
    await startShow(t);
    await settle(t, 6);
    await tap(t, find.text('작게 보기'));
    await settle(t, 60);
    expect(find.text('작게 보기'), findsNothing);
    expect(model.analyzedCount, 16);
    expect(find.text('앨범'), findsOneWidget);
  });

  testWidgets('작은 화면·큰 글자에서도 애니메이션이 넘치지 않는다', (t) async {
    await startShow(t);
    t.view.physicalSize = const Size(640, 1136);
    t.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(t.platformDispatcher.clearAllTestValues);
    for (var i = 0; i < 260 && find.text('결과 보기').evaluate().isEmpty; i++) {
      await settle(t, 1);
      expect(t.takeException(), isNull);
    }
    await tap(t, find.text('결과 보기'));
    expect(t.takeException(), isNull);
  });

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
    gallery.approve = false;
    await tap(t, find.byTooltip('삭제'));
    expect(gallery.photos, hasLength(15), reason: '시스템 창에서 취소');
    gallery.approve = true;
    await tap(t, find.byTooltip('삭제'));
    expect(gallery.photos.map((p) => p.id), isNot(contains('rocket-0')));
    expect(find.byType(PhotoScreen), findsOneWidget, reason: '다음 사진을 이어서 보여준다');
    await tap(t, find.text('되돌리기'));
    expect(gallery.photos.map((p) => p.id), contains('rocket-0'));
  });

  testWidgets('크게 보기에서 옆으로 넘긴 사진이 지워진다', (t) async {
    await launch(t);
    final ids = [for (final p in model.items) p.id];
    await tap(t, find.byKey(ValueKey(ids[4])));
    await t.fling(find.byType(PageView), const Offset(-300, 0), 1500);
    await settle(t);
    await tap(t, find.byTooltip('삭제'));
    expect(gallery.trashBin.single.id, ids[3], reason: '오른쪽은 더 최신 사진');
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
    expect(gallery.trashBin.single.id, 'p396');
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
    expect(find.text('심하게 흔들린 사진 2'), findsOneWidget);
    expect(find.text('지난 인증번호 캡처 1'), findsOneWidget);
    await shot(t, '9_junk');
    await t.pageBack();
    await settle(t, 6);

    await tap(t, find.text('스크린샷'));
    expect(find.text('대화 2'), findsOneWidget);
    await tap(t, find.text('인증번호 1'));
    final photo = find.descendant(
      of: find.byType(CategoryScreen),
      matching: find.byType(PhotoTile),
    );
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
    await tap(t, find.text('비슷한 사진'));
    expect(t.takeException(), isNull);
  });
}
