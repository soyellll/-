import 'package:material_ui/material_ui.dart';

import 'photo_grid.dart';
import 'style.dart';

/// 갤러리 전체. 최신 사진이 맨 아래에 오고, 위로 올릴수록 예전 사진이다.
class LibraryTab extends StatelessWidget {
  const LibraryTab({super.key, required this.selecting, required this.onSelecting});

  final bool selecting;
  final ValueChanged<bool> onSelecting;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final ids = [for (final p in m.items) p.id];
    final oldestFirst = ids.reversed.toList();
    final inset = MediaQuery.paddingOf(context);
    return Stack(
      children: [
        LayoutBuilder(
          builder: (_, box) {
            const columns = 5;
            final top = inset.top + 96, bottom = inset.bottom + 8;
            final rows = (ids.length / columns).ceil();
            // 한 화면에 다 들어가면 위에서부터, 넘치면 최신 사진이 있는 아래에서 시작한다.
            final fits = top + bottom + rows * box.maxWidth / columns <= box.maxHeight;
            return Directionality(
              textDirection: fits ? TextDirection.ltr : TextDirection.rtl,
              child: CustomScrollView(
                key: ValueKey(fits),
                reverse: !fits,
                slivers: [
                  SliverPadding(
                    padding: EdgeInsets.only(top: fits ? top : bottom, bottom: fits ? bottom : top),
                    sliver: PhotoGrid(
                      fits ? oldestFirst : ids,
                      pages: oldestFirst,
                      selecting: selecting,
                      columns: columns,
                    ),
                  ),
                ],
              ),
            );
          },
        ),
        // 사진 위에 제목이 떠 있어도 읽히게 위쪽을 배경색으로 덮는다.
        IgnorePointer(
          child: Container(
            height: inset.top + 124,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                stops: const [0, 0.62, 1],
                colors: [
                  context.paper,
                  context.paper.withValues(alpha: 0.88),
                  context.paper.withValues(alpha: 0),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(20, inset.top + 14, 16, 0),
          child: MediaQuery.withClampedTextScaling(
            maxScaleFactor: 1.3,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: IgnorePointer(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('보관함', style: largeTitle),
                        Text(
                          '${count(ids.length)}개의 항목',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                ),
                Glass(
                  onTap: () => onSelecting(!selecting),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                    child: Text(
                      selecting ? '취소' : '선택',
                      style: const TextStyle(
                        fontSize: 16,
                        height: 1.2,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
