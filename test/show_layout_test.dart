import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:photo_tidy/ui/show_layout.dart';

void main() {
  test('몇 장이든 조각이 영역을 벗어나거나 겹치지 않는다', () {
    const area = Rect.fromLTWH(16, 128, 358, 600);
    for (final n in [1, 2, 7, 46, 400, 2400]) {
      final t = Tiles(n), cell = fitCell(n, area.size);
      placeGrid(t, [for (var i = 0; i < n; i++) i], area, cell, center: true);
      final spots = <(int, int)>{};
      for (var i = 0; i < n; i++) {
        expect(area.inflate(0.5).contains(Offset(t.x[i], t.y[i])), isTrue, reason: '$n장의 $i번');
        spots.add((t.x[i].round(), t.y[i].round()));
      }
      expect(spots, hasLength(n));
    }
  });

  test('폴더는 서로 겹치지 않고 사진이 자기 자리 안에 들어간다', () {
    const area = Rect.fromLTWH(16, 128, 358, 560);
    for (final sizes in [
      [5],
      [900, 3],
      [1200, 400, 300, 200, 90, 60, 20, 10, 5, 1],
      [40, 38, 20, 9, 1],
    ]) {
      var next = 0;
      final (spots, cell) = placeFolders([
        for (final n in sizes) ('폴더', n, [for (var i = 0; i < n; i++) next++]),
      ], area);
      final t = Tiles(next);
      for (final a in spots) {
        expect(a.area.left >= area.left - 0.1 && a.area.right <= area.right + 0.1, isTrue);
        expect(a.area.bottom, lessThanOrEqualTo(area.bottom + 0.1));
        expect(spots.where((b) => b != a && b.area.overlaps(a.area)), isEmpty);
        placeGrid(t, a.tiles, a.body, cell);
        for (final i in a.tiles) {
          expect(a.body.inflate(0.5).contains(Offset(t.x[i], t.y[i])), isTrue);
        }
      }
    }
  });
}
