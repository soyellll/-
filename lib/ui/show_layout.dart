import 'dart:math';
import 'dart:typed_data';
import 'dart:ui';

/// 조각마다의 가운데 위치·크기·밝기.
class Tiles {
  Tiles(int n) : x = Float32List(n), y = Float32List(n), s = Float32List(n), b = Float32List(n);

  final Float32List x, y, s, b;

  int get length => x.length;

  void copyFrom(Tiles o) {
    x.setAll(0, o.x);
    y.setAll(0, o.y);
    s.setAll(0, o.s);
    b.setAll(0, o.b);
  }
}

/// [n]개가 [area] 안에 다 들어가는 가장 큰 정사각형 한 칸.
double fitCell(int n, Size area, {double most = 64}) {
  if (n == 0 || area.width <= 0 || area.height <= 0) return 0;
  var cell = min(most, sqrt(area.width * area.height / n));
  while (cell > 1 && (area.width ~/ cell) * (area.height ~/ cell) < n) {
    cell *= 0.98;
  }
  return cell;
}

/// [ids]번 조각을 [area] 안에 줄 맞춰 놓는다. [center]면 가운데로 모은다.
void placeGrid(
  Tiles out,
  List<int> ids,
  Rect area,
  double cell, {
  bool center = false,
  double light = 1,
}) {
  if (ids.isEmpty || cell <= 0) return;
  final cols = max(1, min(ids.length, area.width ~/ cell));
  final rows = (ids.length / cols).ceil();
  final left = center ? area.center.dx - cols * cell / 2 : area.left;
  final top = center ? area.center.dy - rows * cell / 2 : area.top;
  for (final (k, i) in ids.indexed) {
    out.x[i] = left + (k % cols + 0.5) * cell;
    out.y[i] = top + (k ~/ cols + 0.5) * cell;
    out.s[i] = cell * 0.9;
    out.b[i] = light;
  }
}

/// 폴더 하나가 놓일 자리.
class FolderSpot {
  const FolderSpot(this.label, this.total, this.tiles, this.area);

  final String label;

  /// 실제 사진 수. 사진이 아주 많으면 조각 수보다 크다.
  final int total;
  final List<int> tiles;
  final Rect area;

  static const labelHeight = 24.0;

  Rect get body => Rect.fromLTRB(area.left, area.top + labelHeight, area.right, area.bottom);
}

/// 가장 큰 폴더는 맨 위에 한 줄 다 쓰고, 나머지는 아래에 나눠 놓는다. [folders]는 큰 순서.
/// 조각 크기는 모든 폴더가 같고, 화면에 다 들어가는 가장 큰 값으로 고른다.
(List<FolderSpot>, double) placeFolders(List<(String, int, List<int>)> folders, Rect area) {
  if (folders.isEmpty) return (const [], 0);
  const gap = 14.0;
  final rest = folders.skip(1).toList();
  final cols = rest.length <= 4 ? 2 : 3;
  final w = (area.width - gap * (cols - 1)) / cols;
  final lines = [
    [folders.first],
    for (var i = 0; i < rest.length; i += cols) rest.sublist(i, min(i + cols, rest.length)),
  ];
  double height(int line, double cell) {
    final most = lines[line].map((f) => f.$3.length).reduce(max);
    final perRow = max(1, (line == 0 ? area.width : w) ~/ cell);
    return FolderSpot.labelHeight + (most / perRow).ceil() * cell;
  }

  double total(double cell) =>
      [for (var i = 0; i < lines.length; i++) height(i, cell)]
          .fold(gap * (lines.length - 1), (a, b) => a + b);

  var cell = 40.0;
  while (cell > 1 && total(cell) > area.height) {
    cell *= 0.97;
  }

  final spots = <FolderSpot>[];
  var top = area.top;
  for (final (i, line) in lines.indexed) {
    final h = height(i, cell);
    for (final (k, f) in line.indexed) {
      spots.add(
        FolderSpot(
          f.$1,
          f.$2,
          f.$3,
          Rect.fromLTWH(area.left + k * (w + gap), top, i == 0 ? area.width : w, h),
        ),
      );
    }
    top += h + gap;
  }
  return (spots, cell);
}
