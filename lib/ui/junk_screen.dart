import 'package:material_ui/material_ui.dart';

import 'mark_bar.dart';
import 'photo_grid.dart';
import 'style.dart';

class JunkScreen extends StatelessWidget {
  const JunkScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final junk = m.junk;
    return Scaffold(
      appBar: AppBar(title: const Text('지워도 될 것')),
      bottomNavigationBar: const MarkBar(),
      body: junk.isEmpty
          ? const Center(
              child: Text('확인할 사진이 없어요', style: TextStyle(color: dim)),
            )
          : CustomScrollView(
              slivers: [
                const SliverToBoxAdapter(
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(20, 0, 20, 8),
                    child: Text(
                      '얼굴이 나온 사진, 영수증·계약서, 즐겨찾기는 후보에서 뺐어요. 눈으로 보고 골라 주세요.',
                      style: TextStyle(color: dim, height: 1.4),
                    ),
                  ),
                ),
                for (final e in junk.entries) ...[
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 14, 8, 6),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${e.key.label} ${count(e.value.length)}',
                              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                            ),
                          ),
                          TextButton(onPressed: () => m.keep(e.value), child: const Text('모두 남기기')),
                          m.marked.containsAll(e.value)
                              ? TextButton(
                                  onPressed: () => m.unmark(e.value),
                                  child: const Text('선택 해제'),
                                )
                              : TextButton(
                                  style: TextButton.styleFrom(foregroundColor: red),
                                  onPressed: () => m.mark(e.value),
                                  child: const Text('모두 담기'),
                                ),
                        ],
                      ),
                    ),
                  ),
                  PhotoGrid(e.value),
                ],
              ],
            ),
    );
  }
}
