import 'dart:async';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import '../data/tidy_model.dart';
import 'scan.dart';
import 'show_layout.dart';
import 'style.dart';

const _white = Color(0xFFFFFFFF);
const _gray = Color(0xFF98989F);

/// 장면 순서. 모든 숫자와 묶음·폴더는 실제 분석 결과다.
enum _Scene { cloud, grid, read, twins, found, folders, shots, result }

/// 정리하는 동안 보여주는 전체 화면 애니메이션.
class ScanShow extends StatefulWidget {
  const ScanShow({super.key, required this.range});

  final ScanRange range;

  static Future<void> open(BuildContext context, ScanRange range) => Navigator.of(context).push(
    PageRouteBuilder<void>(
      transitionDuration: const Duration(milliseconds: 500),
      reverseTransitionDuration: const Duration(milliseconds: 500),
      pageBuilder: (_, _, _) => ScanShow(range: range),
      transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child),
    ),
  );

  @override
  State<ScanShow> createState() => _ScanShowState();
}

class _ScanShowState extends State<ScanShow> with SingleTickerProviderStateMixin {
  /// 화면에 띄우는 조각 수의 한계. 사진이 더 많으면 고르게 골라 보여준다.
  static const _most = 2400;

  late final TidyModel _model;
  late final List<String> _ids;
  late final Map<String, int> _index;
  late final int _total;
  late final _Stage _stage;
  late final Ticker _ticker;
  final _callouts = Random(3);
  var _nextCallout = 0.0;
  var _analyzed = false;
  var _closing = false;

  @override
  void initState() {
    super.initState();
    _model = ModelScope.read(context);
    final queue = _model.pendingItems(widget.range);
    _total = queue.length;
    final step = max(1.0, queue.length / _most);
    _ids = [for (var i = 0.0; i < queue.length; i += step) queue[i.floor()].id];
    _index = {for (final (i, id) in _ids.indexed) id: i};
    _stage = _Stage(_ids.length);
    _ticker = createTicker((t) {
      _stage.time.value = t.inMicroseconds / 1e6;
      if (_stage.scene == _Scene.read) _callOut();
    })..start();
    unawaited(_loadTiles());
    WidgetsBinding.instance.addPostFrameCallback((_) => _play());
  }

  @override
  void dispose() {
    _ticker.dispose();
    _stage.dispose();
    super.dispose();
  }

  // ---- 진행 ----

  Future<void> _play() async {
    final scan = scanAwake(_model, widget.range);
    await _wait(2600);
    _go(_Scene.grid);
    await _wait(1700);
    _go(_Scene.read);
    await Future.wait([scan, _wait(1800)]);
    if (!mounted || _closing) return;
    if (_ids.every((id) => _model.analysis(id) == null)) return _close();
    setState(() => _analyzed = true);

    final groups = [
      for (final g in _model.duplicates)
        if (g.ids.any(_index.containsKey)) g,
    ];
    if (groups.isNotEmpty) {
      _stage.groupCount = groups.length;
      // 글자뿐인 캡처보다 사진이 알아보기 쉽다.
      final clear = [...groups]..sort((a, b) => _shotRank(a).compareTo(_shotRank(b)));
      for (final g in clear.take(3)) {
        final twins = await _loadTwins(g);
        if (!mounted || _closing) return;
        if (twins == null) continue;
        _stage.twins = twins;
        _go(_Scene.twins);
        await _wait(_Twins.length);
        if (!mounted || _closing) return;
      }
      final extras = [for (final g in groups) ...g.extras.keys];
      _stage
        ..extraCount = extras.length
        ..extraBytes = _model.bytesOfAll(extras);
      _go(_Scene.found);
      await _wait(1500);
    }
    if (!mounted || _closing) return;

    _stage.folders = _split(PhotoCategory.values, _model.categoryOf, (c) => c.label);
    _go(_Scene.folders);
    await _wait(4200);
    if (!mounted || _closing) return;

    final shots = _split(ShotKind.values, (id) => _model.analysis(id)?.shotKind, (k) => k.label);
    if (shots.length > 1 && shots.fold(0, (n, f) => n + f.$2) >= 6) {
      _stage.shots = shots;
      _go(_Scene.shots);
      await _wait(3800);
      if (!mounted || _closing) return;
    }

    final spare = {
      for (final g in groups) ...g.extras.keys,
      for (final ids in _model.junk.values) ...ids.where(_index.containsKey),
    };
    _stage
      ..spare = [for (final id in spare) ?_index[id]]
      ..spareCount = spare.length
      ..spareBytes = _model.bytesOfAll(spare);
    _go(_Scene.result);
  }

  int _shotRank(DuplicateGroup g) => _model.item(g.keep)?.isScreenshot ?? false ? 1 : 0;

  Future<void> _wait(int ms) => Future<void>.delayed(Duration(milliseconds: ms));

  void _go(_Scene scene) {
    if (!mounted || _closing) return;
    setState(() => _stage.enter(scene));
  }

  /// 분석 중에 닫으면 분석은 정리 탭에서 이어진다.
  void _close() {
    if (_closing || !mounted) return;
    _closing = true;
    Navigator.of(context).pop();
  }

  /// 사진을 [keys] 별로 나눈다. 많은 순서.
  List<(String, int, List<int>)> _split<K>(
    List<K> keys,
    K? Function(String id) of,
    String Function(K) label,
  ) {
    final count = <K, int>{}, tiles = <K, List<int>>{};
    for (final p in _model.items) {
      final i = _index[p.id];
      if (i == null) continue;
      final k = of(p.id);
      if (k == null) continue;
      count[k] = (count[k] ?? 0) + 1;
      (tiles[k] ??= []).add(i);
    }
    // 일부만 조각으로 띄웠으면 실제 장수를 따로 센다.
    if (_total > _ids.length) {
      count.clear();
      for (final p in _model.items) {
        final k = of(p.id);
        if (k != null) count[k] = (count[k] ?? 0) + 1;
      }
    }
    return [
      for (final k in keys)
        if (tiles[k] case final list?) (label(k), count[k]!, list),
    ]..sort((a, b) => b.$2.compareTo(a.$2));
  }

  // ---- 그림 준비 ----

  Future<ui.Image?> _decode(String id, int from, {int? to}) async {
    try {
      final bytes = await _model.thumbnail(id, from);
      if (bytes == null) return null;
      final codec = await ui.instantiateImageCodec(bytes, targetWidth: to);
      final image = (await codec.getNextFrame()).image;
      codec.dispose();
      return image;
    } catch (_) {
      return null;
    }
  }

  Future<void> _loadTiles() async {
    const batch = 16;
    for (var i = 0; i < _ids.length && mounted && !_closing; i += batch) {
      final part = _ids.sublist(i, min(i + batch, _ids.length));
      final images = await Future.wait(part.map((id) => _decode(id, 128, to: 64)));
      if (!mounted) {
        for (final image in images) {
          image?.dispose();
        }
        return;
      }
      _stage.paintTiles(i, images);
    }
  }

  Future<_Twins?> _loadTwins(DuplicateGroup g) async {
    final cards = <(ui.Image, String)>[];
    for (final id in [g.keep, ...g.extras.keys.take(2)]) {
      final image = await _decode(id, 240);
      if (image == null) continue;
      final match = g.extras[id];
      cards.add((image, match == null ? '남길 사진' : '${(match * 100).toStringAsFixed(1)}% 일치'));
    }
    if (cards.length > 1 && mounted) return _Twins(cards);
    for (final (image, _) in cards) {
      image.dispose();
    }
    return null;
  }

  void _callOut() {
    final now = _stage.time.value;
    if (now < _nextCallout) return;
    _nextCallout = now + 0.32;
    // 방금 읽은 사진 가운데 하나를 짚어 어떻게 읽었는지 보여준다.
    for (var n = 0; n < 12; n++) {
      final i = _callouts.nextInt(_ids.length), id = _ids[i];
      final c = _model.categoryOf(id);
      _stage.known[i] = c == null ? 0 : 1;
      if (c == null || _stage.calls.any((e) => e.tile == i)) continue;
      _stage.calls.add(_Call(i, c.label, size(_model.bytesOf(id)), now));
      break;
    }
    for (final (i, id) in _ids.indexed) {
      if (_model.analysis(id) != null) _stage.known[i] = 1;
    }
  }

  // ---- 화면 ----

  (String, String) _words(double t) {
    final s = _stage, m = _model;
    final p = Curves.easeOutCubic.transform((s.elapsed / 2.4).clamp(0, 1));
    return switch (s.scene) {
      _Scene.cloud => ('${count((_total * p).round())}장', '사진 불러오는 중'),
      _Scene.grid => ('${count(_total)}장', '사진 불러오는 중'),
      _Scene.read => ('내용 읽는 중', '${count(m.scanning ? m.scanDone : _total)} / ${count(_total)}장'),
      _Scene.twins => ('비슷한 사진 발견', '${count(s.groupCount)}묶음'),
      _Scene.found => ('비슷한 사진 ${count(s.extraCount)}장', '지우면 ${size(s.extraBytes)}가 비어요'),
      _Scene.folders => (
        '앨범으로 나누는 중',
        '${count((_total * s.arrived).round())} / ${count(_total)}장',
      ),
      _Scene.shots => ('스크린샷도 나누는 중', _shotWords(s)),
      _Scene.result => ('', ''),
    };
  }

  String _shotWords(_Stage s) {
    final n = s.shots.fold(0, (n, f) => n + f.$2);
    return '${count((n * s.arrived).round())} / ${count(n)}장';
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) _close();
    },
    child: AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: Theme(
        data: buildTheme(Brightness.dark),
        child: Scaffold(
          body: Stack(
            fit: StackFit.expand,
            children: [
              ExcludeSemantics(
                child: RepaintBoundary(
                  child: CustomPaint(painter: _ShowPainter(_stage, MediaQuery.paddingOf(context))),
                ),
              ),
              SafeArea(
                child: MediaQuery.withClampedTextScaling(
                  maxScaleFactor: 1.3,
                  child: _stage.scene == _Scene.result ? _result() : _caption(),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );

  Widget _caption() => Stack(
    children: [
      Padding(
        padding: const EdgeInsets.only(top: 44),
        child: Align(
          alignment: Alignment.topCenter,
          child: ValueListenableBuilder(
            valueListenable: _stage.time,
            builder: (_, t, _) {
              final (title, sub) = _words(t);
              return Opacity(
                opacity: (_stage.elapsed / 0.35).clamp(0, 1),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(title, style: sectionTitle.copyWith(fontSize: 26, color: _white)),
                    const SizedBox(height: 4),
                    Text(
                      sub,
                      style: const TextStyle(
                        fontSize: 14,
                        color: _gray,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
      ),
      Align(
        alignment: Alignment.topRight,
        child: Padding(
          padding: const EdgeInsets.only(right: 8),
          child: TextButton(
            onPressed: _close,
            child: Text(_analyzed ? '건너뛰기' : '작게 보기', style: const TextStyle(color: _gray)),
          ),
        ),
      ),
    ],
  );

  Widget _result() {
    final s = _stage;
    return FillScroll(
      child: TweenAnimationBuilder(
        tween: Tween(begin: 0.0, end: 1.0),
        duration: const Duration(milliseconds: 800),
        curve: const Interval(0.45, 1),
        builder: (_, v, child) => Opacity(opacity: v, child: child),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(28, 24, 28, 20),
          child: Column(
            children: [
              const Spacer(flex: 5),
              if (s.spareCount == 0) ...[
                const Text('정리를 마쳤어요', style: largeTitle),
                const SizedBox(height: 8),
                const Text('지울 만한 사진은 없어요', style: TextStyle(fontSize: 15, color: _gray)),
              ] else ...[
                const Text('비울 수 있는 용량', style: TextStyle(fontSize: 15, color: _gray)),
                const SizedBox(height: 2),
                ValueListenableBuilder(
                  valueListenable: s.time,
                  builder: (_, _, _) {
                    final p = Curves.easeOutCubic.transform((s.elapsed / 1.6).clamp(0, 1));
                    return FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        size((s.spareBytes * p).round()),
                        style: const TextStyle(
                          fontSize: 60,
                          height: 1.15,
                          fontWeight: FontWeight.w700,
                          letterSpacing: -2,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                    );
                  },
                ),
                const SizedBox(height: 6),
                Text(
                  '${count(_total)}장 가운데 ${count(s.spareCount)}장',
                  style: const TextStyle(fontSize: 15, color: _gray),
                ),
              ],
              const Spacer(flex: 2),
              FilledButton(onPressed: _close, child: const Text('결과 보기')),
              const SizedBox(height: 12),
              const Text('아직 아무것도 지우지 않았어요', style: TextStyle(fontSize: 13, color: _gray)),
            ],
          ),
        ),
      ),
    );
  }
}

/// 짚어 보여주는 사진 하나.
class _Call {
  const _Call(this.tile, this.label, this.size, this.born);

  static const life = 1.7;

  final int tile;
  final String label, size;
  final double born;
}

/// 비슷한 사진 한 묶음. 남길 사진 옆의 나머지는 조각나 흩어진다.
class _Twins {
  _Twins(this.cards);

  static const length = 1900;

  final List<(ui.Image, String)> cards;

  void dispose() {
    for (final (image, _) in cards) {
      image.dispose();
    }
  }
}

/// 조각 그림과 장면 상태.
class _Stage {
  _Stage(this.n)
    : now = Tiles(n),
      from = Tiles(n),
      to = Tiles(n),
      known = Uint8List(n),
      delay = Float32List(n) {
    final r = Random(11);
    seed = List.generate(5, (_) => Float32List.fromList(List.generate(n, (_) => r.nextDouble())));
    for (var i = 0; i < n; i += pageTiles) {
      pages.add(_blankPage());
    }
  }

  static const pageCols = 16, pageTiles = pageCols * pageCols, cell = 48;

  final int n;
  final time = ValueNotifier<double>(0);
  final Tiles now, from, to;
  final Uint8List known;
  final Float32List delay;
  late final List<Float32List> seed;

  /// 작은 사진 256장씩을 한 이미지에 모아 한 번에 그린다.
  final pages = <ui.Image>[];

  _Scene scene = _Scene.cloud;
  double since = 0;
  double get elapsed => time.value - since;

  /// 새 장면이 시작돼 자리를 다시 잡아야 하는지.
  bool stale = true;

  /// 제자리에 도착한 조각의 비율.
  double arrived = 0;

  final calls = <_Call>[];
  var groupCount = 0, extraCount = 0, extraBytes = 0, spareCount = 0, spareBytes = 0;
  List<(String, int, List<int>)> folders = const [], shots = const [];
  List<int> spare = const [];
  List<FolderSpot> spots = const [];

  _Twins? _twins;
  _Twins? get twins => _twins;
  set twins(_Twins? value) {
    final old = _twins;
    _twins = value;
    // 지금 그려진 프레임이 끝난 뒤에 이전 그림을 버린다.
    if (old != null) WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
  }

  void enter(_Scene next) {
    from.copyFrom(now);
    scene = next;
    since = time.value;
    arrived = 0;
    stale = true;
    if (next != _Scene.read) calls.clear();
  }

  static ui.Image _blankPage() {
    final recorder = ui.PictureRecorder();
    Canvas(recorder).drawRect(
      Rect.fromLTWH(0, 0, pageCols * cell.toDouble(), pageCols * cell.toDouble()),
      Paint()..color = const Color(0xFF3A3A3C),
    );
    return _finish(recorder);
  }

  static ui.Image _finish(ui.PictureRecorder recorder) {
    final picture = recorder.endRecording();
    final image = picture.toImageSync(pageCols * cell, pageCols * cell);
    picture.dispose();
    return image;
  }

  static Rect slot(int i) => Rect.fromLTWH(
    (i % pageTiles % pageCols * cell).toDouble(),
    (i % pageTiles ~/ pageCols * cell).toDouble(),
    cell.toDouble(),
    cell.toDouble(),
  );

  /// [first]번 조각부터 차례로 사진을 채운다. 한 번에 받는 묶음은 한 쪽을 넘지 않는다.
  void paintTiles(int first, List<ui.Image?> images) {
    final page = first ~/ pageTiles;
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder)..drawImage(pages[page], Offset.zero, Paint());
    for (final (k, image) in images.indexed) {
      if (image == null) continue;
      final side = min(image.width, image.height).toDouble();
      canvas.drawImageRect(
        image,
        Rect.fromCenter(
          center: Offset(image.width / 2, image.height / 2),
          width: side,
          height: side,
        ),
        slot(first + k),
        Paint()..filterQuality = FilterQuality.medium,
      );
      image.dispose();
    }
    final old = pages[page];
    pages[page] = _finish(recorder);
    WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
  }

  void dispose() {
    time.dispose();
    _twins?.dispose();
    for (final page in pages) {
      page.dispose();
    }
  }
}

class _ShowPainter extends CustomPainter {
  _ShowPainter(this.s, this.inset) : super(repaint: s.time);

  final _Stage s;
  final EdgeInsets inset;

  static final _texts = <(String, double, bool, int), TextPainter>{};

  @override
  bool shouldRepaint(_ShowPainter old) => true;

  @override
  void paint(Canvas canvas, Size size) {
    final area = Rect.fromLTRB(
      16,
      inset.top + 128,
      size.width - 16,
      size.height - inset.bottom - 28,
    );
    if (area.height < 60 || s.n == 0) return;
    if (s.stale) {
      s.stale = false;
      _aim(area);
    }
    _move(area);
    _drawTiles(canvas);
    switch (s.scene) {
      case _Scene.read:
        _drawSweep(canvas, area);
        _drawCalls(canvas, size);
      case _Scene.twins:
        _drawTwins(canvas, area);
      case _Scene.folders || _Scene.shots:
        _drawLabels(canvas);
      case _:
    }
  }

  // ---- 자리 잡기 ----

  void _aim(Rect area) {
    final all = [for (var i = 0; i < s.n; i++) i];
    final to = s.to..copyFrom(s.from);
    switch (s.scene) {
      case _Scene.cloud:
        break;
      case _Scene.grid || _Scene.read || _Scene.twins || _Scene.found:
        final light = switch (s.scene) {
          _Scene.read => 0.2,
          _Scene.twins => 0.1,
          _ => 1.0,
        };
        placeGrid(to, all, area, fitCell(s.n, area.size), center: true, light: light);
        final far = area.size.longestSide / 2;
        for (var i = 0; i < s.n; i++) {
          final d = (Offset(to.x[i], to.y[i]) - area.center).distance / far;
          s.delay[i] = d.clamp(0, 1) * (s.scene == _Scene.grid ? 0.75 : 0.25);
        }
      case _Scene.folders || _Scene.shots:
        final (spots, cell) = placeFolders(s.scene == _Scene.folders ? s.folders : s.shots, area);
        s.spots = spots;
        for (var i = 0; i < s.n; i++) {
          to.b[i] = 0;
          s.delay[i] = 0;
        }
        for (final spot in s.spots) {
          placeGrid(to, spot.tiles, spot.body, cell);
          // 아래 줄부터 쌓이는 느낌이 나게 뒤쪽 사진이 먼저 간다.
          for (final (k, i) in spot.tiles.indexed) {
            s.delay[i] = 0.35 + 1.9 * (0.6 * k / spot.tiles.length + 0.4 * s.seed[0][i]);
          }
        }
      case _Scene.result:
        for (var i = 0; i < s.n; i++) {
          to.b[i] = 0;
          s.delay[i] = 0;
        }
        final top = Rect.fromLTRB(
          area.left + 20,
          inset.top + 40,
          area.right - 20,
          area.top + area.height * 0.34,
        );
        placeGrid(to, s.spare, top, fitCell(s.spare.length, top.size, most: 46), center: true);
        for (final i in s.spare) {
          s.delay[i] = s.seed[0][i] * 0.7;
        }
    }
  }

  void _move(Rect area) {
    final t = s.time.value, e = s.elapsed;
    final now = s.now, from = s.from, to = s.to;
    final base = fitCell(s.n, area.size, most: 40) * 0.95;
    final cloudy = s.scene == _Scene.cloud, flying = s.scene.index >= _Scene.folders.index;
    final span = flying ? 1.1 : 0.85;
    var landed = 0;
    for (var i = 0; i < s.n; i++) {
      final a = s.seed[0][i], b = s.seed[1][i], c = s.seed[2][i];
      var x0 = from.x[i], y0 = from.y[i], s0 = from.s[i], b0 = from.b[i];
      if (cloudy || s.scene == _Scene.grid) {
        // 안쪽일수록 빨리 도는 납작한 구름. 앞뒤 거리는 크기와 밝기로 나타낸다.
        final r = sqrt(a), angle = b * 2 * pi + t * (0.75 - 0.4 * r);
        final z = (sin(angle) * r + sin(c * 2 * pi + t * 0.7) * 0.5) / 1.5;
        x0 = area.center.dx + cos(angle) * r * area.width * 0.66;
        y0 = area.center.dy + sin(angle) * r * area.height * 0.3 + (c - 0.5) * area.height * 0.22;
        final seen = ((t * 1.1 - a * 1.6) / 0.5).clamp(0.0, 1.0);
        s0 = base * (0.95 + 0.4 * z) * (0.4 + 0.6 * seen);
        b0 = (0.62 + 0.38 * z) * seen;
      }
      if (cloudy) {
        now.x[i] = x0;
        now.y[i] = y0;
        now.s[i] = s0;
        now.b[i] = b0;
        continue;
      }
      // 마지막 장면에서 빠지는 사진은 글자가 나오기 전에 먼저 사라진다.
      final leaving = s.scene == _Scene.result && to.b[i] == 0;
      final raw = ((e - s.delay[i]) / (leaving ? 0.35 : span)).clamp(0.0, 1.0);
      if (raw >= 1) landed++;
      // 차례를 기다리는 조각은 어두워져 날아가는 조각과 이름이 잘 보인다.
      if (flying && to.b[i] > 0) b0 = min(b0, ui.lerpDouble(1, 0.2, (e / 0.4).clamp(0, 1))!);
      final p = Curves.easeInOutCubic.transform(raw);
      // 날아가는 동안에는 살짝 휘고 커진다.
      final lift = flying && to.b[i] > 0 ? sin(raw * pi) : 0.0;
      now.x[i] = x0 + (to.x[i] - x0) * p + lift * (b - 0.5) * 120;
      now.y[i] = y0 + (to.y[i] - y0) * p + lift * (c - 0.7) * 90;
      now.s[i] = (s0 + (to.s[i] - s0) * p) * (1 + lift * 0.5);
      now.b[i] = b0 + (to.b[i] - b0) * p + lift * 0.2;
    }
    s.arrived = landed / s.n;

    if (s.scene == _Scene.read) {
      // 읽은 사진은 조금 밝아지고, 빛이 지나는 자리는 환해진다.
      final bar = _bar(area);
      for (var i = 0; i < s.n; i++) {
        final near = 1 - ((now.x[i] - bar).abs() / 30).clamp(0.0, 1.0);
        now.b[i] = max(now.b[i] + (s.known[i] == 1 ? 0.25 : 0), near);
      }
    }
  }

  double _bar(Rect area) {
    // 왼쪽 끝에서 오른쪽 끝까지 갔다가 되돌아온다.
    final p = (s.elapsed / 1.7) % 2;
    return area.left + Curves.easeInOut.transform(p < 1 ? p : 2 - p) * area.width;
  }

  // ---- 그리기 ----

  void _drawTiles(Canvas canvas) {
    final now = s.now;
    final paint = Paint()..filterQuality = FilterQuality.medium;
    for (final (page, image) in s.pages.indexed) {
      final first = page * _Stage.pageTiles, end = min(s.n, first + _Stage.pageTiles);
      final moves = Float32List((end - first) * 4), rects = Float32List((end - first) * 4);
      final colors = Int32List(end - first);
      var k = 0;
      for (var i = first; i < end; i++) {
        final light = now.b[i].clamp(0.0, 1.0);
        if (light < 0.01) continue;
        final scale = now.s[i] / _Stage.cell, half = now.s[i] / 2;
        moves[k * 4] = scale;
        moves[k * 4 + 2] = now.x[i] - half;
        moves[k * 4 + 3] = now.y[i] - half;
        final r = _Stage.slot(i);
        // 옆 칸 그림이 번져 들어오지 않게 조금 안쪽을 쓴다.
        rects[k * 4] = r.left + 0.5;
        rects[k * 4 + 1] = r.top + 0.5;
        rects[k * 4 + 2] = r.right - 0.5;
        rects[k * 4 + 3] = r.bottom - 0.5;
        // 배경이 검정이라 투명도가 곧 밝기다.
        final a = (light * 255).round();
        colors[k] = Color.fromARGB(a, 255, 255, 255).toARGB32();
        k++;
      }
      if (k == 0) continue;
      canvas.drawRawAtlas(
        image,
        Float32List.sublistView(moves, 0, k * 4),
        Float32List.sublistView(rects, 0, k * 4),
        Int32List.sublistView(colors, 0, k),
        BlendMode.modulate,
        null,
        paint,
      );
    }
  }

  void _drawSweep(Canvas canvas, Rect area) {
    final x = _bar(area);
    final glow = Rect.fromLTRB(x - 34, area.top - 10, x + 34, area.bottom + 10);
    canvas.drawRect(
      glow,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0x00FFFFFF), Color(0x59FFFFFF), Color(0x00FFFFFF)],
        ).createShader(glow),
    );
    canvas.drawRect(
      Rect.fromLTRB(x - 0.75, glow.top, x + 0.75, glow.bottom),
      Paint()..color = _white,
    );
  }

  void _drawCalls(Canvas canvas, Size size) {
    final t = s.time.value;
    s.calls.removeWhere((c) => t - c.born > _Call.life);
    for (final c in s.calls) {
      final age = (t - c.born) / _Call.life;
      final show = (min(age / 0.15, (1 - age) / 0.25)).clamp(0.0, 1.0);
      const side = 40.0;
      final name = _text(c.label, 13, bold: true), bytes = _text(c.size, 11, color: _gray);
      final wide = side + 20 + max(name.width, bytes.width);
      final left = (s.now.x[c.tile] - side / 2).clamp(12.0, max(12.0, size.width - wide - 12));
      final top = s.now.y[c.tile] - side / 2;
      final box = Rect.fromLTWH(left.toDouble(), top, wide, side);
      canvas.saveLayer(box.inflate(6), Paint()..color = Color.fromRGBO(255, 255, 255, show));
      canvas.drawRRect(
        RRect.fromRectAndRadius(box.inflate(4), const Radius.circular(12)),
        Paint()..color = const Color(0xF01C1C1E),
      );
      canvas.clipRRect(RRect.fromRectAndRadius(box.inflate(4), const Radius.circular(12)));
      canvas.drawImageRect(
        s.pages[c.tile ~/ _Stage.pageTiles],
        _Stage.slot(c.tile),
        Rect.fromLTWH(box.left, box.top, side, side),
        Paint()..filterQuality = FilterQuality.medium,
      );
      name.paint(canvas, Offset(box.left + side + 10, box.top + 3));
      bytes.paint(canvas, Offset(box.left + side + 10, box.top + 21));
      canvas.restore();
    }
  }

  void _drawTwins(Canvas canvas, Rect area) {
    final twins = s.twins;
    if (twins == null) return;
    const gap = 14.0;
    final n = twins.cards.length;
    final w = min(118.0, (area.width - gap * (n - 1)) / n), h = w * 4 / 3;
    final left = area.center.dx - (w * n + gap * (n - 1)) / 2;
    final top = area.center.dy - h / 2 - 20;
    final e = s.elapsed;
    final gone = ((e - 1.6) / 0.28).clamp(0.0, 1.0);
    for (final (i, (image, label)) in twins.cards.indexed) {
      final come = Curves.easeOutCubic.transform(((e - i * 0.1) / 0.35).clamp(0.0, 1.0));
      final light = come * (1 - gone);
      if (light <= 0) continue;
      final box = Rect.fromLTWH(left + i * (w + gap), top + (1 - come) * 24, w, h);
      _drawBracket(canvas, box.inflate(5), light);
      final text = _text(label, 13, bold: i == 0, color: i == 0 ? _white : _gray);
      if (light > 0.6) {
        text.paint(canvas, Offset(box.center.dx - text.width / 2, box.bottom + 14));
      }
      final shatter = i == 0 ? 0.0 : ((e - 0.75 - i * 0.12) / 0.8).clamp(0.0, 1.0);
      _drawPieces(canvas, image, box, light, shatter);
    }
  }

  static const _across = 8, _down = 10;
  static final _chance = List.generate(
    _across * _down,
    (_) => (_random.nextDouble(), _random.nextDouble(), _random.nextDouble()),
  );
  static final _random = Random(5);

  /// 사진을 조각으로 나눠 그린다. [q]가 0이면 온전하고 1이면 다 흩어졌다.
  void _drawPieces(Canvas canvas, ui.Image image, Rect box, double light, double q) {
    // 카드 비율에 맞춰 가운데를 잘라 쓴다.
    final scale = max(box.width / image.width, box.height / image.height);
    final pw = box.width / _across, ph = box.height / _down;
    final sx = (image.width - box.width / scale) / 2, sy = (image.height - box.height / scale) / 2;
    final moves = <RSTransform>[], rects = <Rect>[], colors = <Color>[];
    for (var k = 0; k < _across * _down; k++) {
      final (a, b, c) = _chance[k];
      final p = Curves.easeInQuad.transform(((q - a * 0.35) / 0.65).clamp(0.0, 1.0));
      final alpha = light * (1 - p);
      if (alpha <= 0) continue;
      final cx = k % _across, cy = k ~/ _across;
      moves.add(
        RSTransform.fromComponents(
          rotation: (b - 0.5) * 2.4 * p,
          scale: scale * (1 - 0.35 * p),
          anchorX: pw / scale / 2,
          anchorY: ph / scale / 2,
          translateX: box.left + (cx + 0.5) * pw + (b - 0.5) * 130 * p,
          translateY: box.top + (cy + 0.5) * ph - (30 + c * 170) * p,
        ),
      );
      rects.add(Rect.fromLTWH(sx + cx * pw / scale, sy + cy * ph / scale, pw / scale, ph / scale));
      colors.add(Color.fromRGBO(255, 255, 255, alpha));
    }
    if (moves.isEmpty) return;
    canvas.drawAtlas(
      image,
      moves,
      rects,
      colors,
      BlendMode.modulate,
      null,
      Paint()..filterQuality = FilterQuality.medium,
    );
  }

  void _drawBracket(Canvas canvas, Rect r, double light) {
    const arm = 16.0;
    final path = Path();
    for (final (corner, dx, dy) in [
      (r.topLeft, 1, 1),
      (r.topRight, -1, 1),
      (r.bottomRight, -1, -1),
      (r.bottomLeft, 1, -1),
    ]) {
      path
        ..moveTo(corner.dx + dx * arm, corner.dy)
        ..lineTo(corner.dx, corner.dy)
        ..lineTo(corner.dx, corner.dy + dy * arm);
    }
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = Color.fromRGBO(255, 255, 255, light),
    );
  }

  void _drawLabels(Canvas canvas) {
    if (s.elapsed < 0.2) return;
    for (final spot in s.spots) {
      var landed = 0;
      for (final i in spot.tiles) {
        if (s.elapsed - s.delay[i] >= 1.1) landed++;
      }
      final n = (spot.total * landed / spot.tiles.length).round();
      final number = _text(count(n), 13, color: _gray);
      final label = _text(spot.label, 13, bold: true, width: spot.area.width - number.width - 6);
      label.paint(canvas, spot.area.topLeft);
      number.paint(canvas, Offset(spot.area.left + label.width + 6, spot.area.top));
    }
  }

  TextPainter _text(
    String text,
    double size, {
    bool bold = false,
    Color color = _white,
    double width = double.infinity,
  }) {
    if (_texts.length > 300) {
      for (final p in _texts.values) {
        p.dispose();
      }
      _texts.clear();
    }
    return _texts[(text, size, bold, color.toARGB32())] ??= TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          fontFamily: 'Pretendard',
          fontSize: size,
          fontWeight: bold ? FontWeight.w600 : FontWeight.w400,
          color: color,
        ),
      ),
      textDirection: TextDirection.ltr,
      maxLines: 1,
      ellipsis: '…',
    )..layout(maxWidth: max(20, width));
  }
}
