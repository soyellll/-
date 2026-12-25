import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/metrics.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/scan_art.dart';
import 'package:photo_tidy/ui/style.dart';
import 'package:photo_tidy/ui/thumb.dart';

/// 브라우저에서 앱을 만져보는 체험판. 화면·분류 규칙·중복 판정은 앱과 같은 코드이고,
/// 갤러리와 AI가 읽은 라벨만 미리 준비한 예시다. 빌드: tool/build_demo.sh
void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final list = jsonDecode(await rootBundle.loadString('demo/photos.json')) as List;
  final samples = {
    for (final j in list.cast<Map<String, Object?>>()) j['id']! as String: _Sample(j),
  };

  TidyModel? running;
  // 그림을 고를 때마다 처음 상태로 돌아가, 정리되는 모습을 다시 볼 수 있다.
  void restart(int style) {
    running?.stopScan();
    ThumbCache.clear();
    artStyle.value = ArtStyle.values[style];
    final navigator = GlobalKey<NavigatorState>();
    final model = running = TidyModel(
      gallery: _DemoGallery(samples, navigator),
      analyzer: _DemoAnalyzer(samples),
      store: _MemoryStore(),
    );
    runApp(TidyApp(key: UniqueKey(), model: model, navigatorKey: navigator));
    unawaited(model.start());
  }

  // 페이지의 번호 버튼이 부른다.
  globalContext['showArt'] = restart.toJS;
  restart(0);
}

class _Sample {
  _Sample(Map<String, Object?> j)
    : file = j['file']! as String,
      bytes = j['bytes']! as int,
      signals = Signals(
        labels: (j['labels'] as Map<String, Object?>? ?? {}).map(
          (k, v) => MapEntry(k, (v! as num).toDouble()),
        ),
        faceCount: j['faces'] as int? ?? 0,
        largestFace: (j['face'] as num? ?? 0).toDouble(),
        text: j['text'] as String? ?? '',
      ),
      item = _item(j);

  static PhotoItem _item(Map<String, Object?> j) {
    final at = DateTime.now().subtract(Duration(minutes: j['ago']! as int));
    return PhotoItem(
      id: j['id']! as String,
      createdAt: at,
      modifiedAt: at,
      width: j['w']! as int,
      height: j['h']! as int,
      isVideo: j['video'] == true,
      isScreenshot: j['shot'] == true,
      duration: Duration(seconds: j['seconds'] as int? ?? 0),
    );
  }

  final String file;
  final int bytes;
  final Signals signals;
  final PhotoItem item;

  late final Future<Uint8List> data = rootBundle
      .load('demo/$file')
      .then((d) => d.buffer.asUint8List(d.offsetInBytes, d.lengthInBytes));
}

class _DemoGallery implements Gallery {
  _DemoGallery(this._samples, this._navigator) : _present = {..._samples.keys};

  final Map<String, _Sample> _samples;
  final GlobalKey<NavigatorState> _navigator;
  final Set<String> _present;

  @override
  Future<GalleryAccess> requestAccess() async => GalleryAccess.full;
  @override
  Future<void> openSettings() async {}
  @override
  Future<List<PhotoItem>> load() async =>
      [for (final id in _present) _samples[id]!.item]
        ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  @override
  Future<Uint8List?> thumbnail(String id, int size) async => _samples[id]?.data;
  @override
  Future<int> bytesOf(String id) async => _samples[id]?.bytes ?? 0;

  @override
  Future<Set<String>> trash(List<String> ids) async {
    if (!await _ask('사진 ${ids.length}장을 휴지통으로\n이동하도록 허용할까요?')) return {};
    _present.removeAll(ids);
    return ids.toSet();
  }

  @override
  bool get canRestore => true;

  @override
  Future<Set<String>> restore(List<String> ids) async {
    if (!await _ask('사진 ${ids.length}장을 휴지통에서\n꺼내도록 허용할까요?')) return {};
    _present.addAll(ids);
    return ids.toSet();
  }

  /// 실제 앱에서는 이 자리에 휴대폰의 시스템 확인 창이 뜬다.
  Future<bool> _ask(String text) async =>
      await showDialog<bool>(
        context: _navigator.currentContext!,
        builder: (context) => AlertDialog(
          backgroundColor: paper,
          title: Text(text, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
          content: const Text('실제 앱에서는 휴대폰이 직접 띄우는 확인 창이에요.', style: TextStyle(color: dim)),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('거부')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('허용')),
          ],
        ),
      ) ??
      false;
}

class _DemoAnalyzer implements Analyzer {
  _DemoAnalyzer(this._samples);

  final Map<String, _Sample> _samples;

  @override
  Future<Signals> read(PhotoItem item) async {
    final sample = _samples[item.id]!;
    // 휴대폰에서 한 장을 읽는 데 걸리는 시간을 흉내 낸다.
    await Future<void>.delayed(const Duration(milliseconds: 450));
    final s = sample.signals;
    return Signals(
      labels: s.labels,
      faceCount: s.faceCount,
      largestFace: s.largestFace,
      text: s.text,
      metrics: computeMetrics(await sample.data),
    );
  }

  @override
  Future<void> close() async {}
}

class _MemoryStore implements Store {
  @override
  Future<Map<String, Analysis>> loadAnalyses() async => {};
  @override
  Future<void> append(List<Analysis> items) async {}
  @override
  Future<void> rewrite(Iterable<Analysis> items) async {}
  @override
  Future<(Map<String, PhotoCategory>, Set<String>)> loadChoices() async =>
      (<String, PhotoCategory>{}, <String>{});
  @override
  Future<void> saveChoices(Map<String, PhotoCategory> moved, Set<String> kept) async {}
}
