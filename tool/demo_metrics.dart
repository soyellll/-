import 'dart:convert';
import 'dart:io';

import 'package:photo_tidy/core/metrics.dart';

/// 체험판 예시 사진의 픽셀 수치를 앱과 같은 코드로 미리 계산해 적어 둔다.
/// 브라우저에서는 이 계산이 화면과 같은 스레드에서 돌아 애니메이션이 끊기기 때문이다.
void main(List<String> args) {
  final file = File(args.single);
  final photos = (jsonDecode(file.readAsStringSync()) as List).cast<Map<String, Object?>>();
  for (final p in photos) {
    final m = computeMetrics(base64Decode(p['data']! as String))!;
    p['m'] = {
      'h': m.hash.toList(),
      'rgb': m.color,
      'sh': m.sharpness,
      'ct': m.contrast,
      'hl': m.highlight,
    };
  }
  file.writeAsStringSync('[\n${photos.map(jsonEncode).join(',\n')}\n]');
}
