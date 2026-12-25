import 'package:material_ui/material_ui.dart';

import 'photo_screen.dart';
import 'style.dart';
import 'thumb.dart';

/// 빈틈없는 사진 격자. 누르면 크게 보고, 고르는 중에는 선택된다(길게 누르면 크게 보기).
class PhotoGrid extends StatelessWidget {
  const PhotoGrid(
    this.ids, {
    super.key,
    this.selecting = false,
    this.showSize = false,
    this.columns = 3,
    this.pages,
  });

  final List<String> ids;
  final bool selecting;
  final bool showSize;

  /// 휴대폰 폭에서의 칸 수. 태블릿에서는 폭에 맞춰 늘어난다.
  final int columns;

  /// 크게 볼 때 옆으로 넘기는 순서. 없으면 [ids] 순서.
  final List<String>? pages;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    return SliverGrid.builder(
      gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
        // 폭이 가장 넓은 휴대폰(약 440)에서도 칸 수가 유지되는 크기.
        maxCrossAxisExtent: 440 / columns,
        mainAxisSpacing: 2,
        crossAxisSpacing: 2,
      ),
      itemCount: ids.length,
      itemBuilder: (context, i) {
        final item = m.item(ids[i]);
        if (item == null) return const SizedBox.shrink();
        void open() => PhotoScreen.open(context, item.id, pages ?? ids, selecting: selecting);
        return PhotoTile(
          key: ValueKey(item.id),
          item: item,
          selecting: selecting,
          selected: m.marked.contains(item.id),
          caption: showSize && m.bytesOf(item.id) > 0 ? size(m.bytesOf(item.id)) : null,
          onTap: selecting ? () => m.toggle(item.id) : open,
          onLongPress: selecting ? open : null,
        );
      },
    );
  }
}
