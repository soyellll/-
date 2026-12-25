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
      extendBody: true,
      appBar: AppBar(
        title: const Text('비슷한 사진'),
        actions: [
          if (extras.isNotEmpty)
            TextButton(
              onPressed: () => allMarked ? m.unmark(extras) : m.mark(extras),
              child: Text(allMarked ? '선택 해제' : '모두 선택'),
            ),
          const SizedBox(width: 8),
        ],
      ),
      bottomNavigationBar: const MarkBar(),
      body: groups.isEmpty
          ? Center(
              child: Text('비슷한 사진 없음', style: body.copyWith(color: context.dim)),
            )
          : Builder(
              builder: (context) => ListView.builder(
                padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
                itemCount: groups.length + 1,
                itemBuilder: (context, i) => i == 0
                    ? Padding(
                        padding: const EdgeInsets.fromLTRB(20, 2, 20, 8),
                        child: Text(
                          '‘모두 선택’을 누르면 묶음마다 가장 좋은 한 장은 남겨요. 길게 누르면 크게 볼 수 있어요.',
                          style: note.copyWith(color: context.dim),
                        ),
                      )
                    : _Group(groups[i - 1], key: ValueKey(groups[i - 1].keep)),
              ),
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

    Widget tile(PhotoItem p, {required bool best}) => SizedBox(
      width: 148,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            height: 148,
            child: PhotoTile(
              item: p,
              radius: 12,
              selecting: true,
              selected: m.marked.contains(p.id),
              onTap: () => m.toggle(p.id),
              onLongPress: () => PhotoScreen.open(context, p.id, group.ids, selecting: true),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            best ? '가장 좋은 사진' : size(m.bytesOf(p.id)),
            style: note.copyWith(
              color: best ? context.ink : context.dim,
              fontWeight: best ? FontWeight.w600 : null,
            ),
          ),
        ],
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 8, 2),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  '${keep.createdAt.month}월 ${keep.createdAt.day}일 · ${group.ids.length}장',
                  style: body.copyWith(fontWeight: FontWeight.w600),
                ),
              ),
              TextButton(onPressed: () => m.keep(group.ids), child: const Text('모두 남기기')),
            ],
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
          child: Row(
            spacing: 8,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              tile(keep, best: true),
              for (final id in group.extras.keys)
                if (m.item(id) case final p?) tile(p, best: false),
            ],
          ),
        ),
      ],
    );
  }
}
