import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'mark_bar.dart';
import 'photo_screen.dart';
import 'style.dart';
import 'thumb.dart';

class DuplicatesScreen extends StatelessWidget {
  const DuplicatesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final groups = m.duplicates;
    final extras = [for (final g in groups) ...g.extras.keys];
    final allMarked = m.marked.containsAll(extras);
    return Scaffold(
      appBar: AppBar(title: const Text('비슷한 사진')),
      bottomNavigationBar: const MarkBar(),
      body: groups.isEmpty
          ? const Center(
              child: Text('비슷한 사진이 없어요', style: TextStyle(color: dim)),
            )
          : ListView.builder(
              padding: const EdgeInsets.only(bottom: 24),
              itemCount: groups.length + 1,
              itemBuilder: (context, i) => i == 0
                  ? Padding(
                      padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            '묶음마다 가장 크고 선명한 한 장을 "남길 사진"으로 골랐어요. 사진을 눌러 바꿀 수 있어요.',
                            style: TextStyle(color: dim, height: 1.4),
                          ),
                          const SizedBox(height: 12),
                          OutlinedButton(
                            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(46)),
                            onPressed: () => allMarked ? m.unmark(extras) : m.mark(extras),
                            child: Text(
                              allMarked ? '모두 선택 해제' : '남길 사진 빼고 모두 담기 (${count(extras.length)}장)',
                            ),
                          ),
                        ],
                      ),
                    )
                  : _Group(groups[i - 1], key: ValueKey(groups[i - 1].keep)),
            ),
    );
  }
}

class _Group extends StatelessWidget {
  const _Group(this.group, {super.key});

  final DuplicateGroup group;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final keep = m.item(group.keep);
    if (keep == null) return const SizedBox.shrink();

    Widget tile(PhotoItem p, String label, {required bool recommended}) {
      final marked = m.marked.contains(p.id);
      return SizedBox(
        width: 132,
        child: Column(
          children: [
            Container(
              height: 132,
              decoration: BoxDecoration(
                border: Border.all(
                  width: 2,
                  color: marked ? red : (recommended ? Colors.white : line),
                ),
              ),
              padding: const EdgeInsets.all(3),
              child: SelectableThumb(
                item: p,
                selected: marked,
                onTap: () => m.toggle(p.id),
                onOpen: () => PhotoScreen.open(context, p.id),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: recommended ? Colors.white : red,
              ),
            ),
            Text(size(m.bytesOf(p.id)), style: const TextStyle(color: dim, fontSize: 12)),
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Divider(color: line, height: 1),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 8, 4),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  '${keep.createdAt.year}.${keep.createdAt.month}.${keep.createdAt.day}'
                  ' · ${group.ids.length}장',
                ),
              ),
              TextButton(onPressed: () => m.keep(group.ids), child: const Text('모두 남기기')),
            ],
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Row(
            spacing: 10,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              tile(keep, '남길 사진', recommended: true),
              for (final e in group.extras.entries)
                if (m.item(e.key) case final p?)
                  tile(p, '${(e.value * 100).toStringAsFixed(1)}% 일치', recommended: false),
            ],
          ),
        ),
      ],
    );
  }
}
