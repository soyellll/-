import 'dart:async';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/scheduler.dart';

import 'style.dart';

/// 점으로 채운 원판. 사진을 읽을 때마다 점 하나가 그 사진으로 바뀐다.
/// 썸네일을 이미지 한 장(아틀라스)에 모아 한 번에 그려 가볍다.
class DotDisk extends StatefulWidget {
  const DotDisk({super.key, required this.ids, this.seedIds = const []});

  /// 새로 나타날 사진.
  final Stream<String> ids;

  /// 처음부터 보일 사진.
  final List<String> seedIds;

  @override
  State<DotDisk> createState() => _DotDiskState();
}

class _DotDiskState extends State<DotDisk> with SingleTickerProviderStateMixin {
  static const _cols = 13, _cell = 64;

  /// 가운데 1개 + 안쪽부터 6, 12, 18 … 42개인 고리 일곱 겹.
  static const _rings = 7;
  static const _capacity = 1 + 3 * _rings * (_rings + 1);
  static const _rows = _capacity ~/ _cols;

  /// 사진이 한쪽부터 차지 않고 원판 곳곳에 흩어지게 하는 순서.
  static final _order = List.generate(_capacity, (i) => i)..shuffle(Random(7));

  late final Ticker _ticker;
  final _time = ValueNotifier<double>(0);
  final _born = Float64List(_capacity)..fillRange(0, _capacity, -1);
  final _waiting = <String>[];
  StreamSubscription<String>? _sub;
  ui.Image? _atlas;
  var _next = 0;
  var _busy = false;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker((t) => _time.value = t.inMicroseconds / 1e6)..start();
    _waiting.addAll(widget.seedIds.take(_capacity));
    _sub = widget.ids.listen((id) {
      // 화면이 못 따라가면 오래 밀린 사진은 건너뛴다.
      if (_waiting.length < 64) _waiting.add(id);
      _drain();
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => _drain());
  }

  Future<void> _drain() async {
    if (_busy || !mounted) return;
    _busy = true;
    try {
      while (_waiting.isNotEmpty && mounted) {
        final n = min(6, _waiting.length);
        final batch = _waiting.sublist(0, n);
        _waiting.removeRange(0, n);
        final model = ModelScope.read(context);
        final images = [
          for (final i in await Future.wait(batch.map((id) => _decode(model.thumbnail(id, 96)))))
            ?i,
        ];
        if (!mounted) {
          for (final i in images) {
            i.dispose();
          }
          return;
        }
        _paintInto(images);
      }
    } finally {
      _busy = false;
    }
  }

  static Future<ui.Image?> _decode(Future<Uint8List?> source) async {
    try {
      final bytes = await source;
      if (bytes == null) return null;
      final codec = await ui.instantiateImageCodec(bytes);
      final frame = await codec.getNextFrame();
      codec.dispose();
      return frame.image;
    } catch (_) {
      return null;
    }
  }

  void _paintInto(List<ui.Image> images) {
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    if (_atlas case final old?) canvas.drawImage(old, Offset.zero, Paint());
    for (final image in images) {
      final slot = _order[_next++ % _capacity];
      final side = min(image.width, image.height).toDouble();
      canvas.save();
      canvas.clipPath(Path()..addOval(_slotRect(slot).deflate(1)));
      canvas.drawImageRect(
        image,
        Rect.fromCenter(
          center: Offset(image.width / 2, image.height / 2),
          width: side,
          height: side,
        ),
        _slotRect(slot),
        Paint()..filterQuality = FilterQuality.medium,
      );
      canvas.restore();
      // 흰 캡처도 둥근 모양이 보이게 한다.
      canvas.drawOval(
        _slotRect(slot).deflate(2),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = const Color(0x22000000),
      );
      _born[slot] = _time.value;
      image.dispose();
    }
    final picture = recorder.endRecording();
    final fresh = picture.toImageSync(_cols * _cell, _rows * _cell);
    picture.dispose();
    final old = _atlas;
    setState(() => _atlas = fresh);
    // 지금 그려진 프레임이 끝난 뒤에 이전 이미지를 버린다.
    WidgetsBinding.instance.addPostFrameCallback((_) => old?.dispose());
  }

  static Rect _slotRect(int i) => Rect.fromLTWH(
    (i % _cols * _cell).toDouble(),
    (i ~/ _cols * _cell).toDouble(),
    _cell.toDouble(),
    _cell.toDouble(),
  );

  @override
  void dispose() {
    _sub?.cancel();
    _ticker.dispose();
    _time.dispose();
    _atlas?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: CustomPaint(size: Size.infinite, painter: _DotDiskPainter(_atlas, _born, _time)),
  );
}

class _DotDiskPainter extends CustomPainter {
  _DotDiskPainter(this.atlas, this.born, this.time) : super(repaint: time);

  final ui.Image? atlas;
  final Float64List born;
  final ValueNotifier<double> time;

  @override
  void paint(Canvas canvas, Size size) {
    final t = time.value;
    final center = size.center(Offset.zero);
    final gap = min(size.width, size.height) / 2 / (_DotDiskState._rings + 0.6);
    if (gap <= 0) return;
    final dots = Paint()..color = ink;
    final transforms = <RSTransform>[];
    final sources = <Rect>[];
    final colors = <Color>[];
    var slot = 0;
    for (var ring = 0; ring <= _DotDiskState._rings; ring++) {
      final n = ring == 0 ? 1 : ring * 6;
      // 고리마다 번갈아 아주 천천히 돈다.
      final turn = (ring.isEven ? 1 : -1) * t * 0.05;
      for (var k = 0; k < n; k++, slot++) {
        final angle = k / n * 2 * pi + turn;
        final at = center + Offset(cos(angle), sin(angle)) * (ring * gap);
        final age = born[slot] < 0
            ? 0.0
            : Curves.easeOutBack.transform(((t - born[slot]) / 0.6).clamp(0, 1));
        if (age <= 0 || atlas == null) {
          canvas.drawCircle(at, 1.4, dots);
          continue;
        }
        transforms.add(
          RSTransform.fromComponents(
            rotation: 0,
            scale: age * gap * 0.9 / _DotDiskState._cell,
            anchorX: _DotDiskState._cell / 2,
            anchorY: _DotDiskState._cell / 2,
            translateX: at.dx,
            translateY: at.dy,
          ),
        );
        sources.add(_DotDiskState._slotRect(slot));
        colors.add(const Color(0xFFFFFFFF));
      }
    }
    if (transforms.isEmpty) return;
    canvas.drawAtlas(
      atlas!,
      transforms,
      sources,
      colors,
      BlendMode.modulate,
      null,
      Paint()..filterQuality = FilterQuality.medium,
    );
  }

  @override
  bool shouldRepaint(_DotDiskPainter old) => old.atlas != atlas;
}
