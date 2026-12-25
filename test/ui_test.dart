import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/scan_art.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/thumb.dart';

import 'fakes.dart';

/// 화면을 PNG로 남기려면: SHOTS=폴더 ICONS=MaterialIcons flutter test test/ui_test.dart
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

    for (final w in ['Light', 'Regular', 'SemiBold', 'Bold']) {
      await font('Pretendard', 'assets/fonts/Pretendard-$w.otf');
    }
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

  testWidgets('분석 → 비슷한 사진 담기 → 확인 → 실제 삭제 → 되돌리기', (t) async {
    await launch(t);
    expect(find.text('16장'), findsOneWidget);
    await shot(t, '1_start');

    await t.tap(find.text('정리 시작'));
    await settle(t, 3);
    await shot(t, '2_scan');
    await settle(t, 60);
    expect(find.text('16장을 나눴어요'), findsOneWidget);
    await shot(t, '3_result');

    await tap(t, find.text('비슷한 사진'));
    await shot(t, '4_duplicates');
    await tap(t, find.textContaining('남길 사진 빼고 모두 담기'));
    await shot(t, '5_marked');
    final marked = {...model.marked};
    expect(marked, isNotEmpty);
    expect(gallery.trashCalls, isEmpty, reason: '담기만 해서는 지우지 않는다');

    await tap(t, find.text('확인하고 지우기'));
    await shot(t, '6_review');
    expect(gallery.trashCalls, isEmpty, reason: '확인 화면을 여는 것만으로 지우지 않는다');

    // 한 장 살리기
    final saved = marked.first;
    await tap(t, find.byKey(ValueKey(saved)));
    gallery.approve = false;
    await tap(t, find.textContaining('갤러리에서 지우기'));
    expect(gallery.photos, hasLength(16), reason: '시스템 창에서 취소');

    gallery.approve = true;
    await tap(t, find.textContaining('갤러리에서 지우기'));
    expect(find.text('정리 완료'), findsOneWidget);
    await shot(t, '7_done');
    final gone = marked.difference({saved});
    expect(gallery.trashBin.map((p) => p.id).toSet(), gone);
    expect(gallery.photos.map((p) => p.id), contains(saved));

    await tap(t, find.text('방금 지운 사진 되돌리기'));
    expect(gallery.photos, hasLength(16));
  });

  testWidgets('지워도 될 것과 스크린샷 하위 폴더, 폴더 바꾸기', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t);
    await tap(t, find.text('지워도 될 것'));
    expect(find.text('심하게 흔들린 사진 2'), findsOneWidget);
    expect(find.text('지난 인증번호 캡처 1'), findsOneWidget);
    await shot(t, '8_junk');
    await t.pageBack();
    await settle(t, 6);

    await tap(t, find.text('스크린샷'));
    expect(find.text('대화 2'), findsOneWidget);
    await tap(t, find.text('인증번호 1'));
    expect(find.byType(SelectableThumb), findsOneWidget);
    await shot(t, '9_screenshots');

    await t.longPress(find.byType(SelectableThumb));
    await settle(t);
    expect(find.byType(PhotoScreen), findsOneWidget);
    await tap(t, find.text('폴더 바꾸기'));
    await tap(t, find.text('문서·영수증').last);
    expect(model.categoryOf('otp-0'), PhotoCategory.document);
  });

  for (final style in ArtStyle.values) {
    testWidgets('정리 그림 ${style.name}: 큰 글자·작은 화면에서도 끝까지 진행된다', (t) async {
      artStyle.value = style;
      addTearDown(() => artStyle.value = ArtStyle.dots);
      await launch(t);
      await settle(t, 6);
      await shot(t, 'art_${style.name}_1');
      await t.tap(find.text('정리 시작'));
      await settle(t, 8);
      await shot(t, 'art_${style.name}_2');
      t.view.physicalSize = const Size(640, 1136);
      t.platformDispatcher.textScaleFactorTestValue = 1.6;
      addTearDown(t.platformDispatcher.clearAllTestValues);
      await settle(t, 60);
      expect(t.takeException(), isNull);
      expect(find.text('16장을 나눴어요'), findsOneWidget);
    });
  }

  testWidgets('권한을 거절하면 설정으로 안내한다', (t) async {
    gallery.access = GalleryAccess.denied;
    await launch(t);
    expect(find.text('사진 접근이 꺼져 있어요'), findsOneWidget);
    expect(find.text('설정 열기'), findsOneWidget);
  });

  testWidgets('작은 화면에서 글자를 크게 키워도 넘치지 않는다', (t) async {
    await launch(t);
    t.view.physicalSize = const Size(640, 1136);
    t.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(t.platformDispatcher.clearAllTestValues);
    await settle(t, 3);
    expect(t.takeException(), isNull, reason: '시작 화면');
    await t.runAsync(() => model.scan(ScanRange.all));
    model.mark(['cat-0']);
    await settle(t);
    expect(t.takeException(), isNull);
    await tap(t, find.text('비슷한 사진'));
    expect(t.takeException(), isNull);
  });
}
