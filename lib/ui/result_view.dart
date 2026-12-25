import 'dart:math';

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
    final categories = m.categories.entries.toList()
      ..sort((a, b) => b.value.length.compareTo(a.value.length));
    final biggest = categories.isEmpty ? 1 : categories.first.value.length;
    final duplicates = m.duplicates;
    final extras = [for (final g in duplicates) ...g.extras.keys];
    final junk = m.junk.values.expand((e) => e).toList();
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
              padding: const EdgeInsets.fromLTRB(20, 28, 20, 8),
              sliver: SliverList.list(
                children: [
                  Text(
                    '${count(m.analyzedCount)}장을 나눴어요',
                    style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    pending == 0 ? '갤러리 전체를 분석했어요' : '아직 분석하지 않은 사진 ${count(pending)}장',
                    style: const TextStyle(color: dim),
                  ),
                  if (m.access == GalleryAccess.limited) ...[
                    const SizedBox(height: 14),
                    _Notice(
                      text: '허용한 일부 사진만 보여요. 전체를 정리하려면 "모두 허용"으로 바꿔 주세요.',
                      action: '설정',
                      onTap: m.gallery.openSettings,
                    ),
                  ],
                  if (pending > 0) ...[
                    const SizedBox(height: 14),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(46)),
                      onPressed: () => showModalBottomSheet<void>(
                        context: context,
                        backgroundColor: panel,
                        isScrollControlled: true,
                        builder: (_) => const SafeArea(
                          child: SingleChildScrollView(
                            padding: EdgeInsets.all(20),
                            child: RangePicker(),
                          ),
                        ),
                      ),
                      child: const Text('나머지 사진 분석하기'),
                    ),
                  ],
                  const SizedBox(height: 22),
                  _CleanRow(
                    title: '비슷한 사진',
                    detail: extras.isEmpty
                        ? '비슷한 사진이 없어요'
                        : '${count(duplicates.length)}묶음 · 한 장씩만 남기면 ${size(m.bytesOfAll(extras))}',
                    n: extras.length,
                    onTap: extras.isEmpty ? null : () => open(const DuplicatesScreen()),
                  ),
                  const Divider(color: line, height: 1),
                  _CleanRow(
                    title: '지워도 될 것',
                    detail: junk.isEmpty
                        ? '골라낸 사진이 없어요'
                        : '흔들림·빈 화면·지난 인증번호 · ${size(m.bytesOfAll(junk))}',
                    n: junk.length,
                    onTap: junk.isEmpty ? null : () => open(const JunkScreen()),
                  ),
                  const SizedBox(height: 26),
                ],
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 32),
              sliver: SliverGrid.builder(
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisSpacing: 26,
                  crossAxisSpacing: 18,
                  mainAxisExtent: 172 + MediaQuery.textScalerOf(context).scale(44) - 44,
                ),
                itemCount: categories.length,
                itemBuilder: (_, i) => _Pile(
                  category: categories[i].key,
                  ids: categories[i].value,
                  share: categories[i].value.length / biggest,
                  cols: biggest > 24 ? 8 : 4,
                  bytes: m.bytesOfAll(categories[i].value),
                  onTap: () => open(CategoryScreen(categories[i].key)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice({required this.text, required this.action, required this.onTap});

  final String text, action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.fromLTRB(14, 6, 6, 6),
    decoration: BoxDecoration(color: panel, borderRadius: BorderRadius.circular(12)),
    child: Row(
      children: [
        Expanded(child: Text(text, style: const TextStyle(fontSize: 13, height: 1.4))),
        TextButton(onPressed: onTap, child: Text(action)),
      ],
    ),
  );
}

class _CleanRow extends StatelessWidget {
  const _CleanRow({
    required this.title,
    required this.detail,
    required this.n,
    required this.onTap,
  });

  final String title, detail;
  final int n;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsets.symmetric(vertical: 4),
    onTap: onTap,
    title: Text(
      title,
      style: TextStyle(
        fontSize: 18,
        fontWeight: FontWeight.w700,
        color: n > 0 ? red : Colors.white,
      ),
    ),
    subtitle: Text(detail, style: const TextStyle(color: dim)),
    trailing: n == 0
        ? null
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                count(n),
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: red),
              ),
              const Icon(Icons.chevron_right, color: dim),
            ],
          ),
  );
}

/// 폴더 하나. 장수에 비례해 썸네일이 아래에서부터 쌓인다.
class _Pile extends StatelessWidget {
  const _Pile({
    required this.category,
    required this.ids,
    required this.share,
    required this.cols,
    required this.bytes,
    required this.onTap,
  });

  final PhotoCategory category;
  final List<String> ids;
  final double share;

  /// 한 줄에 놓을 칸 수. 사진이 적으면 크게 보여준다.
  final int cols;
  final int bytes;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final rows = cols * 3 ~/ 4;
    final n = min(ids.length, max(1, (share * cols * rows).round()));
    return Semantics(
      button: true,
      label: '${category.label} ${ids.length}장',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.folder, size: 18),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    category.label,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
                Text(
                  count(ids.length),
                  style: const TextStyle(color: dim, fontWeight: FontWeight.w700),
                ),
              ],
            ),
            Text(size(bytes), style: const TextStyle(color: dim, fontSize: 12)),
            const SizedBox(height: 8),
            Expanded(
              child: LayoutBuilder(
                builder: (context, box) {
                  final cell = min(box.maxWidth / cols, box.maxHeight / rows);
                  return Stack(
                    children: [
                      for (var i = 0; i < n; i++)
                        AnimatedPositioned(
                          key: ValueKey(ids[i]),
                          duration: const Duration(milliseconds: 300),
                          left: i % cols * cell,
                          bottom: i ~/ cols * cell,
                          width: cell - 1,
                          height: cell - 1,
                          child: PhotoThumb(ids[i], size: 80),
                        ),
                    ],
                  );
                },
              ),
            ),
            const Divider(color: line, height: 1),
          ],
        ),
      ),
    );
  }
}
