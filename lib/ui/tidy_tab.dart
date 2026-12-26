import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons, CupertinoSwitch;
import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'category_screen.dart';
import 'duplicates_screen.dart';
import 'junk_screen.dart';
import 'scan.dart';
import 'scan_show.dart';
import 'style.dart';
import 'thumb.dart';

class TidyTab extends StatefulWidget {
  const TidyTab({super.key});

  @override
  State<TidyTab> createState() => _TidyTabState();
}

class _TidyTabState extends State<TidyTab> {
  // 처음에는 300장만 해보도록 기본값을 둔다.
  ScanRange? _picked;

  Future<void> _start(ScanRange range) async {
    final m = ModelScope.read(context);
    // 휴대폰에서 '동작 줄이기'를 켰으면 애니메이션을 띄우지 않는다.
    final show = m.animate && !MediaQuery.disableAnimationsOf(context);
    await (show ? ScanShow.open(context, range) : scanAwake(m, range));
    if (mounted) setState(() => _picked = null);
  }

  void _open(Widget screen) =>
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final inset = MediaQuery.paddingOf(context);
    final similar = m.duplicates.fold(0, (n, g) => n + g.extras.length);
    final junk = m.junk.values.fold(0, (n, ids) => n + ids.length);
    final albums = m.categories.entries.toList()
      ..sort((a, b) {
        // '기타'는 많아도 맨 뒤에 둔다.
        final rest =
            (a.key == PhotoCategory.unsure ? 1 : 0) - (b.key == PhotoCategory.unsure ? 1 : 0);
        return rest != 0 ? rest : b.value.length.compareTo(a.value.length);
      });

    return CustomScrollView(
      slivers: [
        SliverPadding(
          padding: EdgeInsets.fromLTRB(20, inset.top + 14, 20, 12),
          sliver: const SliverToBoxAdapter(child: Text('정리', style: largeTitle)),
        ),
        if (m.scanning)
          SliverToBoxAdapter(child: _progress(context, m))
        else if (!m.hasResults)
          SliverToBoxAdapter(child: _picker(context, m)),
        if (m.hasResults) ...[
          if (!m.scanning)
            SliverList.list(
              children: [
                ListRow(
                  icon: CupertinoIcons.square_on_square,
                  title: '비슷한 사진',
                  value: count(similar),
                  trailing: CupertinoIcons.chevron_forward,
                  onTap: similar == 0 ? null : () => _open(const DuplicatesScreen()),
                ),
                ListRow(
                  icon: CupertinoIcons.trash,
                  title: '지워도 될 사진',
                  value: count(junk),
                  trailing: CupertinoIcons.chevron_forward,
                  onTap: junk == 0 ? null : () => _open(const JunkScreen()),
                  last: m.pendingIn(ScanRange.all) == 0 && m.access != GalleryAccess.limited,
                ),
                if (m.pendingIn(ScanRange.all) case final n when n > 0)
                  ListRow(
                    icon: CupertinoIcons.clock,
                    title: '아직 정리하지 않은 사진',
                    value: count(n),
                    trailing: CupertinoIcons.chevron_forward,
                    onTap: () => _more(context),
                    last: m.access != GalleryAccess.limited,
                  ),
                if (m.access == GalleryAccess.limited)
                  ListRow(
                    icon: CupertinoIcons.lock,
                    title: '일부 사진만 허용됨',
                    value: '설정',
                    trailing: CupertinoIcons.chevron_forward,
                    onTap: m.gallery.openSettings,
                    last: true,
                  ),
              ],
            ),
          const SliverPadding(
            padding: EdgeInsets.fromLTRB(20, 28, 20, 12),
            sliver: SliverToBoxAdapter(child: Text('앨범', style: sectionTitle)),
          ),
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            sliver: SliverGrid.builder(
              gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
                maxCrossAxisExtent: 220,
                crossAxisSpacing: 14,
                mainAxisSpacing: 18,
                // 정사각형 표지 아래에 글자 두 줄.
                mainAxisExtent:
                    (MediaQuery.sizeOf(context).width - 54) / 2 * 1.0 +
                    MediaQuery.textScalerOf(context).scale(46) +
                    8,
              ),
              itemCount: albums.length,
              itemBuilder: (_, i) => _Album(
                title: albums[i].key.label,
                ids: albums[i].value,
                onTap: () => _open(CategoryScreen(albums[i].key)),
              ),
            ),
          ),
        ],
        SliverPadding(padding: EdgeInsets.only(bottom: inset.bottom + 24)),
      ],
    );
  }

  Widget _progress(BuildContext context, TidyModel m) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Expanded(child: Text('사진을 정리하는 중', style: body)),
            Text(
              '${count(m.scanDone)} / ${count(m.scanTotal)}',
              style: body.copyWith(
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
              child: Text('앱을 켜 두세요. 멈춰도 여기까지는 저장돼요.', style: note.copyWith(color: context.dim)),
            ),
            TextButton(onPressed: m.stopScan, child: const Text('멈추기')),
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
                  value: m.pendingIn(r) == 0 ? '완료' : count(m.pendingIn(r)),
                  trailing: r == now ? CupertinoIcons.checkmark_alt : null,
                  onTap: () {
                    _picked = r;
                    redraw(() {});
                  },
                  last: r == ScanRange.values.last,
                ),
              ),
            const SizedBox(height: 14),
            MergeSemantics(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 16, 4),
                child: Row(
                  children: [
                    const Expanded(child: Text('정리 애니메이션', style: body)),
                    CupertinoSwitch(
                      value: ModelScope.of(context).animate,
                      activeTrackColor: context.ink,
                      thumbColor: context.paper,
                      onChanged: m.setAnimate,
                    ),
                  ],
                ),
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
                    child: const Text('정리 시작'),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    '종류별로 나누기만 하고 지우지는 않아요.\n사진은 기기 밖으로 나가지 않아요.',
                    textAlign: TextAlign.center,
                    style: note.copyWith(color: context.dim),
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
        minimum: const EdgeInsets.only(top: 14, bottom: 20),
        child: SingleChildScrollView(
          child: _picker(sheet, ModelScope.of(sheet), onStart: () => Navigator.pop(sheet)),
        ),
      ),
    );
  }
}

class _Album extends StatelessWidget {
  const _Album({required this.title, required this.ids, required this.onTap});

  final String title;
  final List<String> ids;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: '$title ${ids.length}장',
    excludeSemantics: true,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Container(
              width: double.infinity,
              foregroundDecoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: context.ink.withValues(alpha: 0.08), width: 0.5),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: PhotoThumb(ids.first, size: 480),
              ),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 15, height: 1.35, fontWeight: FontWeight.w600),
          ),
          Text(count(ids.length), style: TextStyle(fontSize: 15, height: 1.35, color: context.dim)),
        ],
      ),
    ),
  );
}
