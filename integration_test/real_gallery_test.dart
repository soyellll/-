import 'dart:io';

import 'package:flutter/painting.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:path_provider/path_provider.dart';
import 'package:photo_manager/photo_manager.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/data/device_analyzer.dart';
import 'package:photo_tidy/data/device_gallery.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';

/// 진짜 갤러리·진짜 ML Kit으로 돌린다. tool/e2e_android.sh 가 사진을 넣고,
/// 시스템 삭제 확인 창의 "허용"을 눌러 준다. 갤러리 사진을 지우므로
/// 개인 휴대폰에서 돌리지 않는다.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('실제 갤러리에서 분석하고, 지우고, 되돌린다', (t) async {
    const expected = 12;
    final dir = await (await getTemporaryDirectory()).createTemp('e2e');
    final gallery = DeviceGallery();
    final analyzer = DeviceAnalyzer(gallery);
    final model = TidyModel(gallery: gallery, analyzer: analyzer, store: Store(dir));
    await t.pumpWidget(TidyApp(model: model));
    await model.start();
    await t.pump();
    expect(model.access, GalleryAccess.full);
    expect(model.items, hasLength(expected));

    await model.scan(ScanRange.all);
    await t.pump(const Duration(seconds: 1));

    final names = <String, String>{};
    for (final p in model.items) {
      final e = (await AssetEntity.fromId(p.id))!;
      names[p.id] = (await e.titleAsync).split('.').first;
      final a = model.analysis(p.id);
      // ignore: avoid_print
      print(
        'E2E ${names[p.id]}: ${a?.category.label} / ${a?.shotKind?.label} / '
        '${a?.junk?.label} / ${a?.bytes}B / 얼굴 ${a?.hasFace}',
      );
    }
    for (final p in model.items) {
      final s = await analyzer.read(p);
      final thumb = await decodeImageFromList((await gallery.thumbnail(p.id, 640))!);
      // ignore: avoid_print
      print(
        'E2E 신호 ${names[p.id]}: ${p.width}x${p.height} → ${thumb.width}x${thumb.height} '
        '얼굴 ${s.faceCount}(${s.largestFace.toStringAsFixed(3)}) ${s.labels} '
        '${s.text.replaceAll('\n', ' | ')}',
      );
    }
    String id(String name) => names.entries.firstWhere((e) => e.value == name).key;

    expect(model.analyzedCount, expected, reason: '모든 사진이 분석돼야 한다');
    expect(model.items.every((p) => model.bytesOf(p.id) > 0), isTrue);
    expect(model.categoryOf(id('cat')), PhotoCategory.pet);
    expect(model.categoryOf(id('coffee')), PhotoCategory.food);
    expect(model.analysis(id('portrait'))!.hasFace, isTrue);
    expect(model.categoryOf(id('receipt')), PhotoCategory.document);
    expect(model.analysis(id('otp'))!.shotKind, ShotKind.code, reason: '한글 글자 인식');
    expect(model.analysis(id('chat_a'))!.shotKind, ShotKind.chat);
    expect(model.junk[JunkReason.blurry], contains(id('bike_blurry')));
    expect(model.junk[JunkReason.dark], contains(id('dark')));
    final group = model.duplicates.firstWhere((g) => g.ids.contains(id('cat')));
    expect(group.keep, id('cat'));
    expect(group.extras.keys, [id('cat_small')]);

    // 시스템 확인 창 → 허용
    final target = {id('cat_small'), id('bike_blurry')};
    model.mark(target);
    final result = await model.trash(target.toList());
    expect(result.ids, target);

    // 앱의 기억이 아니라 갤러리에 다시 물어본다.
    final after = {for (final p in await DeviceGallery().load()) p.id};
    expect(after, hasLength(expected - 2));
    expect(after.intersection(target), isEmpty);

    // 시스템 확인 창 → 허용
    expect(await model.restore(target), 2);
    expect(await DeviceGallery().load(), hasLength(expected));

    // ignore: avoid_print
    print('E2E 통과 (${Platform.operatingSystemVersion})');
  }, timeout: const Timeout(Duration(minutes: 8)));
}
