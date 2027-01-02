import 'dart:async';
import 'dart:math' as math;

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoSwitch;
import 'package:material_ui/material_ui.dart';

import '../core/album_book.dart';
import '../core/lang.dart';
import '../core/models.dart';
import '../data/gallery.dart';
import '../data/reminder.dart';
import '../data/tidy_model.dart';
import 'ads.dart';
import 'album_menu.dart';
import 'album_screen.dart';
import 'duplicates_screen.dart';
import 'history_screen.dart';
import 'junk_screen.dart';
import 'large_screen.dart';
import 'make_albums_screen.dart';
import 'pinch.dart';
import 'scan.dart';
import 'style.dart';
import 'swipe_screen.dart';
import 'thumb.dart';

class TidyTab extends StatefulWidget {
  const TidyTab({super.key});

  @override
  State<TidyTab> createState() => _TidyTabState();
}

class _TidyTabState extends State<TidyTab> {
  // 처음에는 300장만 해보도록 기본값을 둔다.
  ScanRange? _picked;

  Future<void> _start([ScanRange? range]) async {
    final m = ModelScope.read(context);
    final n = range == null ? m.newItems.length : m.pendingIn(range);
    final work = scanAwake(m, range);
    // 광고를 보든 말든 정리는 바로 시작한다.
    unawaited(offerAd(context, n));
    await work;
    if (mounted) setState(() => _picked = null);
  }

  var _adding = false;
  Future<void> _addToPhone(List<Album> gaps) async {
    setState(() => _adding = true);
    await makeOnPhone(context, gaps);
    if (mounted) setState(() => _adding = false);
  }

  Future<void> _tray() async {
    await reviewTossed(context);
    if (mounted) await adAfterTidying(context);
  }

  void _open(Widget screen) =>
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final inset = MediaQuery.paddingOf(context);
    final similar = m.duplicates.fold(0, (n, g) => n + g.extras.length);
    final junk = m.junk.values.fold(0, (n, ids) => n + ids.length);
    final large = m.large(video: true).length + m.large(video: false).length;
    final trips = m.trips;
    final fresh = m.newItems.length, pending = m.pendingIn(ScanRange.all) - fresh;
    final unseen = m.unseen.length, tossed = m.tossed.length;
    final gaps = m.phoneGaps;
    final albums = m.categories.entries.toList()
      ..sort((a, b) {
        // '기타'는 많아도 맨 뒤에 둔다.
        final rest =
            (a.key == PhotoCategory.unsure ? 1 : 0) - (b.key == PhotoCategory.unsure ? 1 : 0);
        return rest != 0 ? rest : b.value.length.compareTo(a.value.length);
      });

    final list = CustomScrollView(
      slivers: column(context, [
        SliverPadding(
          padding: EdgeInsets.fromLTRB(20, context.pageTop, context.edge, 2),
          sliver: SliverToBoxAdapter(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: Text(tr('정리'), style: context.title)),
                const _Settings(),
              ],
            ),
          ),
        ),
        if (m.scanning)
          SliverToBoxAdapter(child: _progress(context, m))
        else if (!m.hasResults)
          SliverToBoxAdapter(child: _picker(context, m)),
        if (m.hasResults) ...[
          if (!m.scanning)
            SliverList.list(
              children: _rows([
                if (fresh > 0) (Ic.fresh, tr('새 사진 {0}장', [count(fresh)]), tr('정리하기'), _start),
                (
                  Ic.oneByOne,
                  tr('한 장씩 정리'),
                  unseen == 0 ? tr('모두 봄') : count(unseen),
                  () => openSwipe(context),
                ),
                if (tossed > 0) (Ic.tray, tr('지우려고 모아 둔 사진'), count(tossed), _tray),
                (
                  Ic.similar,
                  tr('비슷한 사진'),
                  count(similar),
                  similar == 0 ? null : () => _open(const DuplicatesScreen()),
                ),
                (
                  Ic.trash,
                  tr('지워도 될 사진'),
                  count(junk),
                  junk == 0 ? null : () => _open(const JunkScreen()),
                ),
                (
                  Ic.bars,
                  tr('용량이 큰 사진·동영상'),
                  count(large),
                  large == 0 ? null : () => _open(const LargeScreen()),
                ),
                if (pending > 0)
                  (Ic.clock, tr('아직 정리하지 않은 사진'), count(pending), () => _more(context)),
                if (gaps.isNotEmpty)
                  (
                    Ic.addAlbum,
                    tr('휴대폰 앨범에 더할 사진'),
                    count({for (final a in gaps) ...a.ids}.length),
                    _adding ? null : () => _addToPhone(gaps),
                  ),
                if (m.access == GalleryAccess.limited)
                  (Ic.lock, tr('일부 사진만 허용됨'), tr('설정'), m.gallery.openSettings),
              ]),
            ),
          if (trips.isNotEmpty) ...[
            _heading(
              tr('여행'),
              action: m.scanning
                  ? null
                  : TextButton(
                      onPressed: () => _open(const MakeAlbumsScreen(trips: true)),
                      child: Text(tr('휴대폰에 만들기')),
                    ),
            ),
            _grid([
              for (final t in trips)
                _Album(
                  title: t.name,
                  note: tr('{0} · {1}장', [period(t.start, t.end), count(t.ids.length)]),
                  ids: t.ids,
                  onTap: () => _open(AlbumScreen.trip(t.name)),
                ),
            ]),
          ],
          _heading(
            tr('앨범'),
            action: m.scanning
                ? null
                : TextButton(
                    onPressed: () => _open(const MakeAlbumsScreen(trips: false)),
                    child: Text(tr('휴대폰에 만들기')),
                  ),
          ),
          _grid([
            for (final a in albums)
              _Album(
                title: m.labelOf(a.key),
                note: count(a.value.length),
                ids: a.value,
                onTap: () => _open(AlbumScreen.category(a.key)),
              ),
          ]),
        ],
      ]),
    );
    // 목록이 상태 표시줄 아래에서 시작해야, 넘기는 내용이 시계나 다이내믹 아일랜드와 겹치지 않는다.
    return Padding(
      padding: EdgeInsets.only(top: inset.top),
      child: Pinch(onStep: (by, _) => m.resizeAlbums(by), child: list),
    );
  }

  List<Widget> _rows(List<(String, String, String, VoidCallback?)> rows) => [
    for (final (i, (icon, title, value, onTap)) in rows.indexed)
      ListRow(
        icon: icon,
        title: title,
        value: value,
        trailing: Ic.next,
        onTap: onTap,
        last: i == rows.length - 1,
      ),
  ];

  Widget _heading(String text, {Widget? action}) => SliverPadding(
    padding: EdgeInsets.fromLTRB(20, context.between, context.edge, 6),
    sliver: SliverToBoxAdapter(
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: context.type.control),
        child: Row(
          children: [
            Expanded(child: Text(text, style: context.heading)),
            ?action,
          ],
        ),
      ),
    ),
  );

  Widget _grid(List<Widget> albums) => SliverPadding(
    padding: const EdgeInsets.symmetric(horizontal: 20),
    sliver: SliverLayoutBuilder(
      builder: (context, box) {
        final size = ModelScope.of(context).albumSize, wide = context.wide;
        final cards = size > 1;
        // 줄로 볼 때 휴대폰은 한 줄에 하나, 넓은 화면은 둘.
        final across = switch (size) {
          2 => wide ? (box.crossAxisExtent / 230).floor() : 2,
          _ => wide ? 2 : 1,
        };
        final gap = cards ? (wide ? 20.0 : 12.0) : 32.0;
        final width = (box.crossAxisExtent - gap * (across - 1)) / across;
        return SliverGrid.builder(
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: across,
            crossAxisSpacing: gap,
            mainAxisSpacing: cards ? 18 : 8,
            mainAxisExtent: _Album.height(context, size, width),
          ),
          itemCount: albums.length,
          itemBuilder: (_, i) => albums[i],
        );
      },
    ),
  );

  Widget _progress(BuildContext context, TidyModel m) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(child: Text(tr('사진을 정리하는 중'), style: context.heading)),
            Text(
              '${count(m.scanDone)} / ${count(m.scanTotal)}',
              style: context.tally.copyWith(
                color: context.dim,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        LinearProgressIndicator(
          value: m.scanTotal == 0 ? 0 : m.scanDone / m.scanTotal,
          minHeight: 4,
          borderRadius: BorderRadius.circular(2),
          backgroundColor: context.line,
          color: context.ink,
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: Text(
                tr('앱을 나가 있어도 이어서 정리해요.\n멈춰도 여기까지는 저장돼요.'),
                style: context.note.copyWith(color: context.dim),
              ),
            ),
            SoftButton(onPressed: m.stopScan, child: Text(tr('멈추기'))),
          ],
        ),
      ],
    ),
  );

  Widget _picker(BuildContext context, TidyModel m, {VoidCallback? onStart}) {
    final range =
        _picked ??
        ScanRange.values.firstWhere((r) => m.pendingIn(r) > 0, orElse: () => ScanRange.all);
    return StatefulBuilder(
      builder: (context, redraw) {
        final now = _picked ?? range;
        return Column(
          children: [
            for (final r in ScanRange.values)
              Semantics(
                inMutuallyExclusiveGroup: true,
                checked: r == now,
                child: ListRow(
                  title: r.label,
                  value: m.pendingIn(r) == 0 ? tr('완료') : count(m.pendingIn(r)),
                  trailing: r == now ? Ic.check : null,
                  onTap: () {
                    _picked = r;
                    redraw(() {});
                  },
                  last: r == ScanRange.values.last,
                ),
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
              child: Column(
                children: [
                  FilledButton(
                    onPressed: m.pendingIn(now) == 0
                        ? null
                        : () {
                            onStart?.call();
                            _start(now);
                          },
                    child: Text(tr('정리 시작')),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    tr('종류별로 나누기만 하고 지우지는 않아요.\n사진은 기기 밖으로 나가지 않아요.'),
                    textAlign: TextAlign.center,
                    style: context.type.foot.copyWith(color: context.dim),
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }

  void _more(BuildContext context) {
    _picked = null;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheet) => SafeArea(
        minimum: const EdgeInsets.only(top: 8, bottom: 16),
        child: SingleChildScrollView(
          child: _picker(sheet, ModelScope.of(sheet), onStart: () => Navigator.pop(sheet)),
        ),
      ),
    );
  }
}

class _Album extends StatelessWidget {
  const _Album({required this.title, required this.note, required this.ids, required this.onTap});

  final String title, note;
  final List<String> ids;
  final VoidCallback onTap;

  /// 줄로 볼 때 왼쪽 그림의 크기.
  static double _side(BuildContext context, int size) =>
      size == 0 ? (context.wide ? 88 : 64) : (context.wide ? 160 : 130);

  /// 칸으로 볼 때 그림의 높이. 한 칸은 가로가 긴 그림.
  static double _tall(int size, double width) => size == 2 ? width : width * 0.66;

  /// 글자를 키워도 넘치지 않는 높이.
  static double height(BuildContext context, int size, double width) {
    final scaler = MediaQuery.textScalerOf(context);
    double line(TextStyle s) => scaler.scale(s.fontSize!) * s.height!;
    final text = line(context.heading) + line(context.note) + 6;
    return (size > 1
            ? _tall(size, width) + 8 + text
            : math.max(_side(context, size), size == 0 ? text : text * 2))
        .ceilToDouble();
  }

  @override
  Widget build(BuildContext context) {
    final size = ModelScope.of(context).albumSize;
    final corner = BorderRadius.circular(size == 0 ? 10 : 12);
    final picture = Container(
      foregroundDecoration: BoxDecoration(
        borderRadius: corner,
        border: Border.all(color: context.ink.withValues(alpha: 0.08), width: 0.5),
      ),
      child: ClipRRect(
        borderRadius: corner,
        child: SizedBox.expand(
          child: PhotoThumb(ids.first, size: size == 3 ? 960 : (size == 0 ? 240 : 480)),
        ),
      ),
    );
    final lines = size == 1 ? 2 : 1;
    final words = Column(
      mainAxisAlignment: MainAxisAlignment.center,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, maxLines: lines, overflow: TextOverflow.ellipsis, style: context.heading),
        SizedBox(height: context.wide ? 4 : 3),
        Text(
          note,
          maxLines: lines,
          overflow: TextOverflow.ellipsis,
          style: context.note.copyWith(color: context.dim),
        ),
      ],
    );
    return Semantics(
      button: true,
      label: '$title $note',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: size > 1
            ? LayoutBuilder(
                builder: (_, box) => Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(height: _tall(size, box.maxWidth), child: picture),
                    const SizedBox(height: 8),
                    Expanded(child: words),
                  ],
                ),
              )
            : Row(
                children: [
                  SizedBox.square(dimension: _side(context, size), child: picture),
                  const SizedBox(width: 14),
                  Expanded(child: words),
                ],
              ),
      ),
    );
  }
}

/// 제목 줄 오른쪽 끝의 설정. 가끔 쓰는 것은 모두 여기에 있다.
class _Settings extends StatelessWidget {
  const _Settings();

  void _open(BuildContext button) => dropDown<void>(button, (menu) {
    final m = ModelScope.of(menu);
    void go(VoidCallback then) {
      Navigator.pop(menu);
      then();
    }

    return [
      if (m.history.isNotEmpty)
        MenuRow(
          tr('정리 기록'),
          () => go(
            () =>
                Navigator.of(button)
                    .push(MaterialPageRoute<void>(builder: (_) => const HistoryScreen())),
          ),
        ),
      if (m.hasResults)
        MergeSemantics(
          child: MenuRow(
            tr('새 사진 알림'),
            () => _remind(m, !m.remind),
            note: tr('마지막 정리 뒤 새 사진이 {0}장 쌓이면 알려드려요', [TidyModel.remindAt]),
            tail: SizedBox(
              height: 26,
              child: FittedBox(
                child: CupertinoSwitch(
                  value: m.remind,
                  activeTrackColor: menu.ink,
                  thumbColor: menu.paper,
                  onChanged: (on) => _remind(m, on),
                ),
              ),
            ),
          ),
        ),
      if (m.hasResults)
        SizeRow(
          tr('앨범 크기'),
          smaller: m.canResizeAlbums(-1) ? () => m.resizeAlbums(-1) : null,
          bigger: m.canResizeAlbums(1) ? () => m.resizeAlbums(1) : null,
        ),
      for (final library in [true, false])
        SizeRow(
          library ? tr('보관함 사진 크기') : tr('앨범 속 사진 크기'),
          smaller: m.nextColumns(-1, library: library) == null
              ? null
              : () => m.resizePhotos(-1, library: library),
          bigger: m.nextColumns(1, library: library) == null
              ? null
              : () => m.resizePhotos(1, library: library),
        ),
      if (m.notTrips.isNotEmpty)
        MenuRow(
          tr('여행에서 뺀 곳'),
          () => go(() => _notTrips(button, m)),
          tail: Text(count(m.notTrips.length), style: menu.tally.copyWith(color: menu.dim)),
        ),
      MenuRow(
        tr('오픈소스 라이선스'),
        () => go(() => showLicensePage(context: button, applicationName: tr('나의 사진'))),
      ),
    ];
  });

  Future<void> _remind(TidyModel m, bool on) async {
    await m.setRemind(on);
    await Reminder.sync(m);
  }

  Future<void> _notTrips(BuildContext context, TidyModel m) async {
    final place = await pickFrom<NotTrip>(context, title: tr('눌러서 다시 여행으로 묶기'), [
      for (final p in m.notTrips) (value: p, title: p.name, note: null, icon: null),
    ]);
    if (place != null) await m.allowTrip(place);
  }

  @override
  Widget build(BuildContext context) => TextButton(
    style: TextButton.styleFrom(
      minimumSize: Size(44, context.wide ? 44 : 40),
      textStyle: Theme.of(context).textButtonTheme.style!.textStyle!
          .resolve({})!
          .merge(context.type(13, 15, FontWeight.w500)),
    ),
    onPressed: () => _open(context),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        LineIcon(Ic.settings, size: context.icon, color: context.dim),
        const SizedBox(width: 6),
        Text(tr('설정')),
      ],
    ),
  );
}
