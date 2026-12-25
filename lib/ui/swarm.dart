import 'dart:async';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/scheduler.dart';

import 'style.dart';

/// 분석이 끝난 사진이 한 장씩 나타나 넓은 원반처럼 천천히 도는 화면.
/// 썸네일을 이미지 한 장(아틀라스)에 모아 한 번에 그려 수백 장도 가볍다.
class Swarm extends StatefulWidget {
  const Swarm({super.key, required this.ids, this.seedIds = const []});

  /// 새로 나타날 사진.
  final Stream<String> ids;

  /// 처음부터 보일 사진.
  final List<String> seedIds;

  @override
  State<Swarm> createState() => _SwarmState();
}

class _SwarmState extends State<Swarm> with SingleTickerProviderStateMixin {
  static const _cols = 32, _rows = 20, _cell = 40;
  static const _capacity = _cols * _rows;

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
        final n = min(16, _waiting.length);
        final batch = _waiting.sublist(0, n);
        _waiting.removeRange(0, n);
        final model = ModelScope.read(context);
        final images = [
          for (final i in await Future.wait(batch.map((id) => _decode(model.thumbnail(id, 80)))))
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
      final slot = _next++ % _capacity;
      final side = min(image.width, image.height).toDouble();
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
    child: CustomPaint(size: Size.infinite, painter: _SwarmPainter(_atlas, _born, _time)),
  );
}

class _SwarmPainter extends CustomPainter {
  _SwarmPainter(this.atlas, this.born, this.time) : super(repaint: time);

  final ui.Image? atlas;
  final Float64List born;
  final ValueNotifier<double> time;

  @override
  void paint(Canvas canvas, Size size) {
    final image = atlas;
    if (image == null) return;
    final t = time.value;
    final dots = <(double, int, double, double, double, double)>[];
    final alive = born.where((b) => b >= 0).length;
    // 사진이 적으면 원반을 좁은 범위로 채우되 조각을 키운다.
    final spread = max(40, alive);
    final zoom = 1 + 1.6 * (1 - alive / born.length);
    for (var i = 0; i < born.length; i++) {
      if (born[i] < 0) continue;
      // 황금각으로 고르게 흩뿌린다.
      final radius = sqrt((i + 0.5) / spread);
      final angle = i * 2.39996 + t * 0.12;
      final x = cos(angle) * radius, depth = sin(angle) * radius;
      final near = (depth + 1) / 2;
      final appear = Curves.easeOutCubic.transform(((t - born[i]) / 0.9).clamp(0, 1));
      dots.add((
        depth,
        i,
        size.width / 2 + x * size.width * 0.56,
        size.height * 0.5 +
            depth * size.height * 0.36 +
            sin(i * 1.7 + t * 0.6) * 5 -
            (1 - appear) * 60,
        (0.22 + near * 0.42) * zoom * (0.4 + 0.6 * appear),
        (0.25 + near * 0.75) * appear,
      ));
    }
    dots.sort((a, b) => a.$1.compareTo(b.$1));
    canvas.drawAtlas(
      image,
      [
        for (final d in dots)
          RSTransform.fromComponents(
            rotation: 0,
            scale: d.$5,
            anchorX: 20,
            anchorY: 20,
            translateX: d.$3,
            translateY: d.$4,
          ),
      ],
      [for (final d in dots) _SwarmState._slotRect(d.$2)],
      [for (final d in dots) Color.fromRGBO(255, 255, 255, d.$6)],
      BlendMode.modulate,
      null,
      Paint()..filterQuality = FilterQuality.low,
    );
  }

  @override
  bool shouldRepaint(_SwarmPainter old) => old.atlas != atlas;
}
