import 'dart:math';
import 'dart:typed_data';

import 'package:image/image.dart' as img;

import 'models.dart';

/// 썸네일(JPEG/PNG)을 풀어 중복·흔들림 판정에 쓸 수치를 계산한다.
/// 디코딩이 무거우므로 별도 isolate에서 부른다. 못 읽는 이미지면 null.
ImageMetrics? computeMetrics(Uint8List encoded) {
  final img.Image? source;
  try {
    source = img.decodeImage(encoded);
  } catch (_) {
    return null;
  }
  if (source == null || source.width < 16 || source.height < 16) return null;

  // 긴 변을 256으로 맞춰야 사진끼리 선명도를 비교할 수 있다.
  final scale = 256 / max(source.width, source.height);
  final small = img.copyResize(
    source,
    width: max(16, (source.width * scale).round()),
    height: max(16, (source.height * scale).round()),
    interpolation: img.Interpolation.average,
  );
  final w = small.width, h = small.height;
  final luma = Float64List(w * h);
  final histogram = List.filled(256, 0);
  var r = 0.0, g = 0.0, b = 0.0, sum = 0.0, sumSq = 0.0;
  var i = 0;
  for (final p in small) {
    final y = 0.299 * p.r + 0.587 * p.g + 0.114 * p.b;
    luma[i++] = y;
    histogram[y.round().clamp(0, 255)]++;
    r += p.r;
    g += p.g;
    b += p.b;
    sum += y;
    sumSq += y * y;
  }
  final n = w * h;
  final mean = sum / n;

  var above = 0, highlight = 255;
  while (highlight > 0 && (above += histogram[highlight]) < n * 0.02) {
    highlight--;
  }

  return ImageMetrics(
    hash: _dHash(luma, w, h),
    color: (r / n).round() << 16 | (g / n).round() << 8 | (b / n).round(),
    sharpness: _sharpness(luma, w, h),
    contrast: sqrt(max(0, sumSq / n - mean * mean)),
    highlight: highlight.toDouble(),
  );
}

/// 17x16칸 평균 밝기에서 옆 칸보다 밝은지를 256비트로 기록한다.
Uint32List _dHash(Float64List luma, int w, int h) {
  double cell(int cx, int cy) {
    final x0 = cx * w ~/ 17, x1 = max(x0 + 1, (cx + 1) * w ~/ 17);
    final y0 = cy * h ~/ 16, y1 = max(y0 + 1, (cy + 1) * h ~/ 16);
    var s = 0.0;
    for (var y = y0; y < y1; y++) {
      for (var x = x0; x < x1; x++) {
        s += luma[y * w + x];
      }
    }
    return s / ((x1 - x0) * (y1 - y0));
  }

  final out = Uint32List(8);
  for (var y = 0; y < 16; y++) {
    var left = cell(0, y);
    for (var x = 0; x < 16; x++) {
      final right = cell(x + 1, y);
      final bit = y * 16 + x;
      // 단색 영역의 압축 잡음이 비트를 흔들지 않도록 1 이상 차이만 본다.
      if (left > right + 1) out[bit >> 5] |= 1 << (bit & 31);
      left = right;
    }
  }
  return out;
}

/// 4x4 구역 중 가장 선명한 구역의 값. 배경만 흐린 인물 사진을
/// 흔들린 사진으로 오해하지 않기 위해 전체 평균을 쓰지 않는다.
double _sharpness(Float64List luma, int w, int h) {
  var best = 0.0;
  for (var ty = 0; ty < 4; ty++) {
    for (var tx = 0; tx < 4; tx++) {
      final x0 = max(1, tx * w ~/ 4), x1 = min(w - 1, (tx + 1) * w ~/ 4);
      final y0 = max(1, ty * h ~/ 4), y1 = min(h - 1, (ty + 1) * h ~/ 4);
      var s = 0.0, sq = 0.0, n = 0;
      for (var y = y0; y < y1; y++) {
        for (var x = x0; x < x1; x++) {
          final k = y * w + x;
          final v = 4 * luma[k] - luma[k - 1] - luma[k + 1] - luma[k - w] - luma[k + w];
          s += v;
          sq += v * v;
          n++;
        }
      }
      if (n > 0) best = max(best, sq / n - (s / n) * (s / n));
    }
  }
  return best;
}
