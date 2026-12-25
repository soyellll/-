import 'dart:math';
import 'dart:ui';

import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'category_screen.dart';
import 'duplicates_screen.dart';
import 'home_screen.dart';
import 'junk_screen.dart';
import 'mark_bar.dart';
import 'style.dart';
import 'thumb.dart';

class ResultView extends StatelessWidget {
  const ResultView({super.key});

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final folders = m.categories.entries.toList()
      ..sort((a, b) => b.value.length.compareTo(a.value.length));
    final groups = m.duplicates;
    final extras = [for (final g in groups) ...g.extras.keys];
    final junk = m.junk.values.expand((e) => e).toList();
    // 비슷한 사진이면서 흔들린 사진을 두 번 세지 않는다.
    final candidates = {...extras, ...junk};
    final pending = m.pendingIn(ScanRange.all);

    void open(Widget screen) =>
        Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

    return Scaffold(
      bottomNavigationBar: const MarkBar(),
      body: SafeArea(
        bottom: false,
        child: CustomScrollView(
          slivers: [
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(24, 28, 24, 0),
              sliver: SliverList.list(
                children: [
                  Text('${count(m.analyzedCount)}장을 나눴어요', style: heading),
                  const SizedBox(height: 36),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerLeft,
                    child: Text(size(m.bytesOfAll(candidates)), style: figure),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    candidates.isEmpty
                        ? '비울 만한 사진이 없어요'
                        : '비울 수 있어요 · 사진 ${count(candidates.length)}장',
                    style: const TextStyle(color: dim),
                  ),
                  const SizedBox(height: 24),
                  IntrinsicHeight(
                    child: Row(
                      spacing: 10,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(
                          child: _Card(
                            label: '비슷한 사진',
                            value: '${count(extras.length)}장',
                            note: '${count(groups.length)}묶음',
                            onTap: extras.isEmpty ? null : () => open(const DuplicatesScreen()),
                          ),
                        ),
                        Expanded(
                          child: _Card(
                            label: '지워도 될 것',
                            value: '${count(junk.length)}장',
                            note: '흔들림·지난 캡처',
                            onTap: junk.isEmpty ? null : () => open(const JunkScreen()),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (pending > 0) ...[
                    const SizedBox(height: 10),
                    _Card(
                      label: '아직 분석하지 않은 사진',
                      value: '${count(pending)}장',
                      note: '이어서 분석하기',
                      onTap: () => showModalBottomSheet<void>(
                        context: context,
                        backgroundColor: paper,
                        isScrollControlled: true,
                        builder: (_) => const SafeArea(
                          child: SingleChildScrollView(
                            padding: EdgeInsets.all(24),
                            child: RangePicker(),
                          ),
                        ),
                      ),
                    ),
                  ],
                  if (m.access == GalleryAccess.limited) ...[
                    const SizedBox(height: 10),
                    _Card(
                      label: '허용한 일부 사진만 보여요',
                      value: '모두 허용하기',
                      note: '설정 열기',
                      onTap: m.gallery.openSettings,
                    ),
                  ],
                  const SizedBox(height: 44),
                ],
              ),
            ),
            SliverList.builder(
              itemCount: folders.length,
              itemBuilder: (_, i) => _Folder(
                category: folders[i].key,
                ids: folders[i].value,
                bytes: m.bytesOfAll(folders[i].value),
                onTap: () => open(CategoryScreen(folders[i].key)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.label, required this.value, required this.note, required this.onTap});

  final String label, value, note;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: card,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(14),
      side: const BorderSide(color: line),
    ),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(label, style: const TextStyle(fontSize: 14, color: dim)),
                ),
                if (onTap != null) const Icon(Icons.arrow_outward, size: 16),
              ],
            ),
            const SizedBox(height: 22),
            Text(
              value,
              style: TextStyle(
                fontSize: 21,
                fontWeight: FontWeight.w600,
                color: onTap == null ? dim : ink,
              ),
            ),
            Text(note, style: const TextStyle(fontSize: 13, color: dim)),
          ],
        ),
      ),
    ),
  );
}

/// 폴더 하나. 사진 몇 장을 겹쳐 놓고, 마지막 장은 흐리게 해 남은 장수를 적는다.
class _Folder extends StatelessWidget {
  const _Folder({
    required this.category,
    required this.ids,
    required this.bytes,
    required this.onTap,
  });

  final PhotoCategory category;
  final List<String> ids;
  final int bytes;
  final VoidCallback onTap;

  static const _tilt = [-0.02, 0.035, -0.03, 0.025];

  @override
  Widget build(BuildContext context) {
    final shown = min(ids.length, 4);
    final rest = ids.length - shown;
    return Semantics(
      button: true,
      label: '${category.label} ${ids.length}장',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 48),
          child: Column(
            children: [
              SizedBox(
                height: 176,
                child: LayoutBuilder(
                  builder: (context, box) {
                    const width = 122.0;
                    final step = min(96.0, (box.maxWidth - width - 8) / 3);
                    final left = (box.maxWidth - width - step * (shown - 1)) / 2;
                    return Stack(
                      children: [
                        for (var i = 0; i < shown; i++)
                          Positioned(
                            left: left + step * i,
                            top: i.isEven ? 10 : 4,
                            width: width,
                            height: 160,
                            child: Transform.rotate(
                              angle: _tilt[i],
                              child: _Print(ids[i], more: i == 3 && rest > 0 ? rest : 0),
                            ),
                          ),
                      ],
                    );
                  },
                ),
              ),
              const SizedBox(height: 12),
              Text(
                category.label,
                style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 2),
              Text(
                '${count(ids.length)}장 · ${size(bytes)}',
                style: const TextStyle(fontSize: 14, color: dim),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Print extends StatelessWidget {
  const _Print(this.id, {required this.more});

  final String id;
  final int more;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: paper,
      borderRadius: BorderRadius.circular(14),
      boxShadow: const [BoxShadow(color: Color(0x1F000000), blurRadius: 10, offset: Offset(0, 3))],
    ),
    child: Padding(
      padding: const EdgeInsets.all(3),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(11),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (more == 0)
              PhotoThumb(id)
            else ...[
              ImageFiltered(
                imageFilter: ImageFilter.blur(sigmaX: 9, sigmaY: 9),
                child: PhotoThumb(id),
              ),
              ColoredBox(color: paper.withValues(alpha: 0.55)),
              Center(
                child: Text(
                  '+${count(more)}',
                  style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w300),
                ),
              ),
            ],
          ],
        ),
      ),
    ),
  );
}
