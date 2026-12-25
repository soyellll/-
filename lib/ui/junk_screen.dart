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
      extendBody: true,
      appBar: AppBar(title: const Text('지워도 될 사진')),
      bottomNavigationBar: const MarkBar(),
      body: junk.isEmpty
          ? Center(
              child: Text('확인할 사진 없음', style: body.copyWith(color: context.dim)),
            )
          : Builder(
              builder: (context) => CustomScrollView(
                slivers: [
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 2, 20, 4),
                      child: Text(
                        '얼굴, 영수증, 즐겨찾기 사진은 넣지 않았어요. 길게 누르면 크게 볼 수 있어요.',
                        style: note.copyWith(color: context.dim),
                      ),
                    ),
                  ),
                  for (final e in junk.entries) ...[
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(20, 16, 8, 4),
                        // 글자를 키워 좁아지면 버튼이 다음 줄로 내려간다.
                        child: Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(
                              '${e.key.label} ${count(e.value.length)}',
                              style: body.copyWith(fontWeight: FontWeight.w600),
                            ),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                TextButton(
                                  onPressed: () => m.keep(e.value),
                                  child: const Text('남기기'),
                                ),
                                m.marked.containsAll(e.value)
                                    ? TextButton(
                                        onPressed: () => m.unmark(e.value),
                                        child: const Text('선택 해제'),
                                      )
                                    : TextButton(
                                        onPressed: () => m.mark(e.value),
                                        child: const Text('모두 선택'),
                                      ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                    PhotoGrid(e.value, selecting: true),
                  ],
                  SliverPadding(
                    padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
                  ),
                ],
              ),
            ),
    );
  }
}
