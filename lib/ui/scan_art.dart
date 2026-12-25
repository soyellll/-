import 'dart:async';
import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'dot_disk.dart';
import 'style.dart';
import 'thumb.dart';

/// 사진이 정리되는 모습을 보여주는 그림. 넷 중 하나를 고르기 위해 함께 둔다.
enum ArtStyle { dots, shelves, album, wall }

final artStyle = ValueNotifier(ArtStyle.dots);

class ScanArt extends StatelessWidget {
  const ScanArt({super.key, required this.ids, this.seedIds = const []});

  /// 새로 나타날 사진.
  final Stream<String> ids;

  /// 처음부터 보일 사진.
  final List<String> seedIds;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: artStyle,
    builder: (_, style, _) => style == ArtStyle.dots
        ? DotDisk(ids: ids, seedIds: seedIds)
        : ExcludeSemantics(
            // 화면을 채우는 레이아웃이 내용의 높이를 미리 물어도 답할 수 있게 감싼다.
            child: CustomSingleChildLayout(
              delegate: const _Fill(),
              child: MediaQuery.withNoTextScaling(
                child: LayoutBuilder(
                  builder: (_, box) => box.maxHeight < 120
                      ? const SizedBox()
                      : _Feed(key: ValueKey(style), style: style, ids: ids, seedIds: seedIds),
                ),
              ),
            ),
          ),
  );
}

class _Fill extends SingleChildLayoutDelegate {
  const _Fill();

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints box) => BoxConstraints.tight(box.biggest);
  @override
  bool shouldRelayout(_Fill old) => false;
}

const _albumSize = 480;

/// 들어오는 사진을 눈으로 따라갈 수 있는 속도로 화면에 넘긴다.
class _Feed extends StatefulWidget {
  const _Feed({super.key, required this.style, required this.ids, required this.seedIds});

  final ArtStyle style;
  final Stream<String> ids;
  final List<String> seedIds;

  @override
  State<_Feed> createState() => _FeedState();
}

class _FeedState extends State<_Feed> {
  late final _shown = [...widget.seedIds];
  final _waiting = <String>[];
  late final StreamSubscription<String> _sub = widget.ids.listen(_waiting.add);
  late final Timer _timer = Timer.periodic(switch (widget.style) {
    ArtStyle.album => const Duration(milliseconds: 520),
    _ => const Duration(milliseconds: 140),
  }, (_) => _tick());

  var _busy = false;

  Future<void> _tick() async {
    if (_waiting.isEmpty || _busy) return;
    // 앨범은 한 장씩만 넘기므로 밀린 사진은 건너뛰고 가장 새것을 보여준다.
    final album = widget.style == ArtStyle.album;
    final fresh = album ? [_waiting.last] : [..._waiting];
    _waiting.clear();
    if (album) {
      // 빈 장이 넘어오지 않게 사진을 먼저 준비한다.
      _busy = true;
      try {
        final bytes = await ThumbCache.get(context, fresh.single, _albumSize);
        if (bytes != null && mounted) {
          await precacheImage(MemoryImage(bytes), context, onError: (_, _) {});
        }
      } finally {
        _busy = false;
      }
    }
    if (mounted) setState(() => _shown.addAll(fresh));
  }

  @override
  void initState() {
    super.initState();
    _sub;
    _timer;
  }

  @override
  void dispose() {
    _sub.cancel();
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final idle = widget.seedIds.isNotEmpty;
    return switch (widget.style) {
      ArtStyle.shelves => _Shelves(_shown, idle: idle),
      ArtStyle.album => _Album(_shown, idle: idle),
      _ => _Wall(_shown, idle: idle),
    };
  }
}

class _Photo extends StatelessWidget {
  const _Photo(this.id, {this.radius = 6, this.size = 240});

  final String id;
  final double radius;
  final int size;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    position: DecorationPosition.foreground,
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: Colors.black12, width: 0.5),
    ),
    child: ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: SizedBox.expand(child: PhotoThumb(id, size: size)),
    ),
  );
}

// ---- 책장: 폴더마다 선반이 있고, 읽은 사진이 자기 선반에 꽂힌다. ----

class _Shelves extends StatelessWidget {
  const _Shelves(this.ids, {required this.idle});

  final List<String> ids;
  final bool idle;

  @override
  Widget build(BuildContext context) {
    if (idle) {
      const rows = 3, each = 7;
      return Column(
        children: [
          for (var r = 0; r < rows; r++)
            Expanded(
              child: _Shelf(ids: ids.skip(r * each).take(each).toList(), slots: each),
            ),
        ],
      );
    }
    final model = ModelScope.read(context);
    final sorted = {for (final c in PhotoCategory.values) c: <String>[]};
    for (final id in ids) {
      sorted[model.categoryOf(id) ?? PhotoCategory.unsure]!.add(id);
    }
    const all = PhotoCategory.values;
    return Column(
      children: [
        for (var i = 0; i < all.length; i += 2)
          Expanded(
            child: Row(
              children: [
                for (final c in all.skip(i).take(2)) ...[
                  if (c != all[i]) const SizedBox(width: 20),
                  Expanded(
                    child: _Shelf(label: c.label, ids: sorted[c]!, slots: 6),
                  ),
                ],
              ],
            ),
          ),
      ],
    );
  }
}

class _Shelf extends StatelessWidget {
  const _Shelf({required this.ids, required this.slots, this.label});

  final String? label;
  final List<String> ids;
  final int slots;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 10),
    child: Column(
      children: [
        Expanded(
          child: LayoutBuilder(
            builder: (_, box) {
              final last = ids.length <= slots ? ids : ids.sublist(ids.length - slots);
              final width = min(box.maxHeight * 0.75, box.maxWidth / 2.4);
              final step = (box.maxWidth - width) / (slots - 1);
              return Stack(
                clipBehavior: Clip.none,
                children: [
                  for (final (i, id) in last.indexed)
                    AnimatedPositioned(
                      key: ValueKey(id),
                      duration: const Duration(milliseconds: 320),
                      curve: Curves.easeOutCubic,
                      left: i * step,
                      bottom: 0,
                      width: width,
                      height: box.maxHeight,
                      child: TweenAnimationBuilder(
                        tween: Tween(begin: 0.0, end: 1.0),
                        duration: const Duration(milliseconds: 420),
                        curve: Curves.easeOutCubic,
                        builder: (_, t, child) => Opacity(
                          opacity: t,
                          child: Transform.translate(
                            offset: Offset(0, -26 * (1 - t)),
                            child: child,
                          ),
                        ),
                        child: _Photo(id, radius: 4),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
        const ColoredBox(
          color: ink,
          child: SizedBox(height: 1, width: double.infinity),
        ),
        if (label case final label?)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: ids.isEmpty ? faint : ink,
                    ),
                  ),
                ),
                if (ids.isNotEmpty)
                  Text(count(ids.length), style: const TextStyle(fontSize: 13, color: dim)),
              ],
            ),
          ),
      ],
    ),
  );
}

// ---- 앨범: 한 장씩 크게 넘어가고, 아직 안 읽은 사진은 빈 장으로 기다린다. ----

class _Album extends StatefulWidget {
  const _Album(this.ids, {required this.idle});

  final List<String> ids;
  final bool idle;

  @override
  State<_Album> createState() => _AlbumState();
}

class _AlbumState extends State<_Album> with SingleTickerProviderStateMixin {
  late final _head = AnimationController.unbounded(vsync: this, value: widget.idle ? 0 : -1);
  Timer? _turn;
  var _target = -1;

  @override
  void initState() {
    super.initState();
    if (widget.idle) {
      _target = 0;
      _turn = Timer.periodic(const Duration(milliseconds: 1900), (_) => _go(_target + 1, 800));
    } else {
      _go(widget.ids.length - 1, 460);
    }
  }

  @override
  void didUpdateWidget(_Album old) {
    super.didUpdateWidget(old);
    if (!widget.idle) _go(widget.ids.length - 1, 460);
  }

  void _go(int to, int ms) {
    if (to == _target) return;
    _target = to;
    _head.animateTo(
      to.toDouble(),
      duration: Duration(milliseconds: ms),
      curve: Curves.easeInOutCubic,
    );
  }

  @override
  void dispose() {
    _turn?.cancel();
    _head.dispose();
    super.dispose();
  }

  String? _at(int i) {
    final n = widget.ids.length;
    if (widget.idle) return widget.ids[i % n];
    return i >= 0 && i < n ? widget.ids[i] : null;
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (_, box) {
      final height = min(box.maxHeight - 46, box.maxWidth * 0.92);
      final width = height * 0.75;
      return AnimatedBuilder(
        animation: _head,
        builder: (context, _) {
          final head = _head.value, center = head.round();
          final near = [for (var i = center - 4; i <= center + 4; i++) i]
            ..sort((a, b) => (b - head).abs().compareTo((a - head).abs()));
          final id = _at(center);
          final category = id == null ? null : ModelScope.read(context).categoryOf(id);
          return Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              SizedBox(
                height: height,
                width: box.maxWidth,
                child: Stack(
                  clipBehavior: Clip.none,
                  alignment: Alignment.center,
                  children: [for (final i in near) _page(i, i - head, width, height)],
                ),
              ),
              SizedBox(
                height: 46,
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: Text(
                    category?.label ?? '',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
                  ),
                ),
              ),
            ],
          );
        },
      );
    },
  );

  Widget _page(int i, double d, double width, double height) {
    final id = _at(i);
    // 가운데 한 장만 정면을 보고, 옆 장들은 비스듬히 겹쳐 선다.
    final near = d.clamp(-1.0, 1.0);
    final x = near * width * 0.62 + (d - near) * width * 0.17;
    return Transform(
      key: ValueKey(i),
      alignment: Alignment.center,
      transform: Matrix4.identity()
        ..setEntry(3, 2, 0.0014)
        ..translateByDouble(x, 0, 0, 1)
        ..rotateY(-near * 1.05)
        ..scaleByDouble(1 - near.abs() * 0.14, 1 - near.abs() * 0.14, 1, 1),
      child: Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          color: card,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: line),
          boxShadow: const [
            BoxShadow(color: Color(0x1F000000), blurRadius: 18, offset: Offset(0, 8)),
          ],
        ),
        child: id == null ? null : _Photo(id, radius: 13, size: _albumSize),
      ),
    );
  }
}

// ---- 벽: 폴더 이름이 차례로 진해지고, 그 폴더의 사진만 또렷해진다. ----

class _Wall extends StatefulWidget {
  const _Wall(this.ids, {required this.idle});

  final List<String> ids;
  final bool idle;

  @override
  State<_Wall> createState() => _WallState();
}

class _WallState extends State<_Wall> {
  static const _cols = 5;

  PhotoCategory? _current;
  final _seen = <PhotoCategory, int>{};
  var _turns = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    if (!widget.idle) {
      // 사진마다 바꾸면 어지러워서 천천히 옮겨 간다.
      _timer = Timer.periodic(const Duration(milliseconds: 900), (_) => _pick());
    }
  }

  void _pick() {
    if (widget.ids.isEmpty) return;
    final model = ModelScope.read(context);
    final many = <PhotoCategory, int>{};
    for (final id in widget.ids.reversed.take(30)) {
      if (model.categoryOf(id) case final c?) many[c] = (many[c] ?? 0) + 1;
    }
    // 또렷해질 사진이 몇 장은 있는 폴더를 최근 것부터 돌아가며 고른다.
    final ready = [
      for (final e in many.entries)
        if (e.value >= 3 && e.key != _current) e.key,
    ];
    if (ready.isEmpty) return;
    ready.sort((a, b) => (_seen[a] ?? 0).compareTo(_seen[b] ?? 0));
    setState(() => _current = ready.first);
    _seen[ready.first] = ++_turns;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!widget.idle && box.maxHeight >= 260)
          Padding(
            padding: const EdgeInsets.only(bottom: 18),
            child: Text.rich(
              TextSpan(
                children: [
                  for (final c in PhotoCategory.values)
                    TextSpan(
                      text: c == PhotoCategory.values.last ? c.label : '${c.label}, ',
                      style: TextStyle(color: c == _current ? ink : faint),
                    ),
                ],
              ),
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 20, height: 1.35, fontWeight: FontWeight.w600),
            ),
          ),
        Expanded(child: LayoutBuilder(builder: _grid)),
      ],
    ),
  );

  Widget _grid(BuildContext context, BoxConstraints box) {
    final model = ModelScope.read(context);
    final pitch = box.maxWidth / (_cols + 0.5);
    final rows = max(1, (box.maxHeight / (pitch * 0.98)).floor());
    final slots = rows * _cols;
    final order = List.generate(slots, (i) => i)..shuffle(Random(7));
    // 칸마다 가장 나중에 들어온 사진 하나.
    final at = <int, String>{};
    for (final (i, id) in widget.ids.indexed) {
      at[order[i % slots]] = id;
    }
    return Stack(
      children: [
        for (var s = 0; s < slots; s++)
          Positioned(
            // 한 줄 걸러 반 칸씩 밀어 엇갈리게 건다.
            left: (s % _cols + (s ~/ _cols).isOdd.half) * pitch + pitch * 0.12,
            top: s ~/ _cols * box.maxHeight / rows,
            width: pitch * 0.76,
            height: pitch * 0.86,
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 380),
              switchInCurve: Curves.easeOutBack,
              transitionBuilder: (child, t) => ScaleTransition(scale: t, child: child),
              child: switch (at[s]) {
                null => const Center(
                  key: ValueKey(''),
                  child: SizedBox.square(
                    dimension: 3,
                    child: DecoratedBox(
                      decoration: BoxDecoration(color: faint, shape: BoxShape.circle),
                    ),
                  ),
                ),
                final id => AnimatedOpacity(
                  key: ValueKey(id),
                  duration: const Duration(milliseconds: 300),
                  opacity: _current == null || model.categoryOf(id) == _current ? 1 : 0.3,
                  child: _Photo(id, radius: 5),
                ),
              },
            ),
          ),
      ],
    );
  }
}

extension on bool {
  double get half => this ? 0.5 : 0;
}
