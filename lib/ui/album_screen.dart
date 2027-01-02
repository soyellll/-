import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../core/models.dart';
import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'album_menu.dart';
import 'chips.dart';
import 'drag_select.dart';
import 'make_albums_screen.dart';
import 'mark_bar.dart';
import 'photo_grid.dart';
import 'style.dart';
import 'swipe_screen.dart';

/// 앨범 하나. 종류별 앨범은 [category], 여행 앨범은 [trip] 이름으로 연다.
class AlbumScreen extends StatefulWidget {
  const AlbumScreen.category(PhotoCategory this.category, {super.key}) : trip = null;
  const AlbumScreen.trip(String this.trip, {super.key}) : category = null;

  final PhotoCategory? category;
  final String? trip;

  @override
  State<AlbumScreen> createState() => _AlbumScreenState();
}

class _AlbumScreenState extends State<AlbumScreen> {
  SubKind? _kind;
  var _selecting = false;

  /// 이름을 바꾸면 따라 바뀐다.
  late var _trip = widget.trip;

  Future<void> _menu(BuildContext button, SubKind? kind, List<String> ids, String title) =>
      openAlbumMenu(
        button,
        category: widget.category,
        kind: kind,
        trip: _trip,
        onSwipe: () => openSwipe(context, ids: ids, title: title),
        // 나누거나 되돌려 이 앨범이 없어졌으면 목록으로 돌아간다.
        onTrip: (name) {
          if (!mounted) return;
          name == null ? Navigator.pop(context) : setState(() => _trip = name);
        },
      );

  /// 지금 보고 있는 것을 휴대폰에 만들 때의 앨범. 갈래가 있는 종류는 갈래마다 하나씩이다.
  List<Album> _forPhone(TidyModel m, SubKind? kind) => _trip != null
      ? [
          for (final a in m.tripAlbums)
            if (a.name == _trip) a,
        ]
      : [
          for (final a in m.albumsBy(widget.category))
            if (kind == null || a.name == m.kindAlbum(kind)) a,
        ];

  void _pick(SubKind? k) => setState(() => _kind = k);

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final c = widget.category;
    final trip = m.trips.where((t) => t.name == _trip).firstOrNull;
    final all = c == null ? trip?.ids ?? const <String>[] : m.inCategory(c);
    final kinds = [
      for (final k in SubKind.values)
        if (k.parent == c)
          if (m.inCategory(k.parent, kind: k).length case final n when n > 0) (k, n),
    ];
    // 지우거나 옮겨서 비어버린 갈래에 머물지 않게 한다.
    final kind = kinds.any((k) => k.$1 == _kind) ? _kind : null;
    final ids = kind == null ? all : m.inCategory(kind.parent, kind: kind);

    final title = c == null
        ? _trip!
        : kind != null
        ? m.kindLabel(kind)
        : m.labelOf(c);

    return Scaffold(
      extendBody: true,
      appBar: AppBar(
        actions: acts(context, [
          if (_selecting) SelectAll(ids),
          TextButton(
            onPressed: () {
              if (_selecting) m.unmark(all);
              setState(() => _selecting = !_selecting);
            },
            child: Text(_selecting ? tr('취소') : tr('선택')),
          ),
          if (!_selecting && all.isNotEmpty)
            Builder(
              builder: (button) => IconButton(
                tooltip: tr('더 보기'),
                onPressed: () => _menu(button, kind, ids, title),
                icon: const LineIcon(Ic.more),
              ),
            ),
        ]),
      ),
      bottomNavigationBar: MarkBar(onDone: () => setState(() => _selecting = false)),
      body: Builder(
        builder: (context) => DragSelect(
          ids: ids,
          enabled: _selecting,
          child: CustomScrollView(
            slivers: column(context, [
              SliverToBoxAdapter(
                child: PageHead(
                  title,
                  sub: trip != null
                      ? tr('{0} · {1}장', [period(trip.start, trip.end), count(ids.length)])
                      : c == PhotoCategory.video
                      ? tr('{0}장 · 용량이 큰 순서', [count(ids.length)])
                      : tr('{0}장', [count(ids.length)]),
                  action: ids.isEmpty ? null : PhoneButton(_forPhone(m, kind)),
                ),
              ),
              if (kinds.length > 1)
                SliverToBoxAdapter(
                  child: Chips(tabs: true, [
                    (tr('전체 {0}', [count(all.length)]), kind == null, () => _pick(null)),
                    for (final (k, n) in kinds)
                      ('${m.kindLabel(k)} ${count(n)}', kind == k, () => _pick(k)),
                  ]),
                ),
              PhotoGrid(ids, selecting: _selecting, showSize: c == PhotoCategory.video),
            ]),
          ),
        ),
      ),
    );
  }
}
