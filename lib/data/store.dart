import 'dart:convert';
import 'dart:io';

import '../core/models.dart';

/// 분석 결과와 내가 고친 내용을 기기 안 파일로 보관한다.
/// 덕분에 다음 번에는 새 사진만 분석한다.
class Store {
  Store(Directory dir)
    : _analyses = File('${dir.path}/analyses.jsonl'),
      _choices = File('${dir.path}/choices.json'),
      _plain = File('${dir.path}/plain');

  final File _analyses;
  final File _choices;

  /// 이 파일이 있으면 정리 애니메이션을 끈 것이다.
  final File _plain;

  Future<Map<String, Analysis>> loadAnalyses() async {
    final out = <String, Analysis>{};
    if (!await _analyses.exists()) return out;
    // 앱이 쓰는 도중 꺼져 마지막 줄이 깨졌을 수 있어 줄마다 따로 읽는다.
    for (final line in const LineSplitter().convert(
      utf8.decode(await _analyses.readAsBytes(), allowMalformed: true),
    )) {
      Object? json;
      try {
        json = jsonDecode(line);
      } on FormatException {
        continue;
      }
      final a = Analysis.tryParse(json);
      if (a != null) out[a.id] = a;
    }
    return out;
  }

  Future<void> append(List<Analysis> items) => _analyses.writeAsString(
    '\n${items.map((a) => jsonEncode(a.toJson())).join('\n')}\n',
    mode: FileMode.append,
    flush: true,
  );

  /// 사라진 사진의 기록을 정리한다.
  Future<void> rewrite(Iterable<Analysis> items) =>
      _replace(_analyses, items.map((a) => '${jsonEncode(a.toJson())}\n').join());

  Future<(Map<String, PhotoCategory>, Set<String>)> loadChoices() async {
    try {
      final j = jsonDecode(await _choices.readAsString()) as Map<String, Object?>;
      return (
        {
          for (final e in (j['moved']! as Map<String, Object?>).entries)
            e.key: PhotoCategory.values.byName(e.value! as String),
        },
        (j['kept']! as List).cast<String>().toSet(),
      );
    } catch (_) {
      return (<String, PhotoCategory>{}, <String>{});
    }
  }

  Future<void> saveChoices(Map<String, PhotoCategory> moved, Set<String> kept) => _replace(
    _choices,
    jsonEncode({
      'moved': {for (final e in moved.entries) e.key: e.value.name},
      'kept': kept.toList(),
    }),
  );

  Future<bool> loadAnimate() async => !await _plain.exists();

  Future<void> saveAnimate(bool on) async {
    if (!on) {
      await _plain.writeAsString('');
    } else if (await _plain.exists()) {
      await _plain.delete();
    }
  }

  Future<void> _replace(File target, String text) async {
    final temp = File('${target.path}.tmp');
    await temp.writeAsString(text, flush: true);
    await temp.rename(target.path);
  }
}
