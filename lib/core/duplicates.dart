import 'dart:typed_data';

import 'models.dart';

int _popcount(int v) {
  v = v - ((v >> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >> 2) & 0x33333333);
  v = (v + (v >> 4)) & 0x0f0f0f0f;
  return ((v * 0x01010101) & 0xffffffff) >> 24;
}

int hashDistance(Uint32List a, Uint32List b, {int limit = 256}) {
  var d = 0;
  for (var i = 0; i < 8; i++) {
    d += _popcount(a[i] ^ b[i]);
    if (d > limit) return d;
  }
  return d;
}

bool _similarColor(int a, int b) =>
    ((a >> 16) - (b >> 16)).abs() <= 16 &&
    ((a >> 8 & 255) - (b >> 8 & 255)).abs() <= 16 &&
    ((a & 255) - (b & 255)).abs() <= 16;

const _burst = Duration(minutes: 2);

/// 두 사진이 "거의 같다"고 볼 수 있는 최대 해시 거리. 같을 수 없으면 -1.
int _allowed(PhotoItem p, Analysis a, PhotoItem q, Analysis b) {
  // 채팅·은행 화면은 배치가 같아 글자까지 같아야 중복이다.
  if (p.isScreenshot || q.isScreenshot) {
    return p.isScreenshot == q.isScreenshot && a.textHash == b.textHash ? 6 : -1;
  }
  // 문서도 양식이 같을 수 있어 사실상 같은 파일만 묶는다.
  if (a.category == PhotoCategory.document || b.category == PhotoCategory.document) return 6;
  if ((p.width >= p.height) != (q.width >= q.height)) return -1;
  final close = p.createdAt.difference(q.createdAt).abs() <= _burst;
  if (!close) return 10;
  // 표정이 다른 사진을 묶지 않도록 얼굴이 있으면 더 엄격하게 본다.
  return a.hasFace || b.hasFace ? 18 : 32;
}

/// 거의 같은 사진끼리 묶는다. 대표 한 장과 직접 비교해, 조금씩 다른 사진이
/// 줄줄이 이어져 전혀 다른 사진까지 한 묶음이 되는 일을 막는다.
List<DuplicateGroup> findDuplicates(List<(PhotoItem, Analysis)> input) {
  final list = [
    for (final e in input)
      // 단색에 가까운 이미지는 해시가 의미 없다.
      if (!e.$1.isVideo && e.$2.metrics != null && e.$2.metrics!.contrast >= 4) e,
  ]..sort((x, y) => x.$1.createdAt.compareTo(y.$1.createdAt));

  final clusters = <List<(PhotoItem, Analysis)>>[];
  for (final e in list) {
    final m = e.$2.metrics!;
    List<(PhotoItem, Analysis)>? home;
    var best = 257;
    for (final c in clusters) {
      final (q, b) = c.first;
      final n = b.metrics!;
      if (!_similarColor(m.color, n.color)) continue;
      final allowed = _allowed(e.$1, e.$2, q, b);
      final d = hashDistance(m.hash, n.hash, limit: allowed);
      if (d <= allowed && d < best) {
        best = d;
        home = c;
      }
    }
    home == null ? clusters.add([e]) : home.add(e);
  }

  return [
    for (final c in clusters)
      if (c.length > 1)
        if (_group(c) case final g when g.extras.isNotEmpty) g,
  ]..sort((a, b) => b.extras.length.compareTo(a.extras.length));
}

DuplicateGroup _group(List<(PhotoItem, Analysis)> c) {
  double top(double Function((PhotoItem, Analysis)) f) =>
      c.map(f).reduce((a, b) => a > b ? a : b).clamp(1e-9, double.infinity);
  final maxPixels = top((e) => e.$1.pixels.toDouble());
  final maxSharp = top((e) => e.$2.metrics!.sharpness);
  final maxBytes = top((e) => e.$2.bytes.toDouble());

  // 즐겨찾기 > 해상도·선명도 > 용량(압축이 덜 된 쪽) 순서로 고른다.
  double score((PhotoItem, Analysis) e) =>
      (e.$1.isFavorite ? 10 : 0) +
      e.$1.pixels / maxPixels +
      e.$2.metrics!.sharpness / maxSharp +
      0.2 * e.$2.bytes / maxBytes;

  final keep = c.reduce((a, b) => score(b) > score(a) ? b : a);
  return DuplicateGroup(
    keep: keep.$1.id,
    extras: {
      for (final e in c)
        // 즐겨찾기한 사진은 여러 장이어도 지울 후보로 내지 않는다.
        if (e.$1.id != keep.$1.id && !e.$1.isFavorite)
          e.$1.id: 1 - hashDistance(e.$2.metrics!.hash, keep.$2.metrics!.hash) / 256,
    },
  );
}
