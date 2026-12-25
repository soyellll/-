import 'package:material_ui/material_ui.dart';

import 'photo_screen.dart';
import 'style.dart';
import 'thumb.dart';

class PhotoGrid extends StatelessWidget {
  const PhotoGrid(this.ids, {super.key, this.showSize = false});

  final List<String> ids;
  final bool showSize;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    return SliverPadding(
      padding: const EdgeInsets.only(bottom: 24),
      sliver: SliverGrid.builder(
        gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
          maxCrossAxisExtent: 140,
          mainAxisSpacing: 2,
          crossAxisSpacing: 2,
        ),
        itemCount: ids.length,
        itemBuilder: (context, i) {
          final item = m.item(ids[i]);
          if (item == null) return const SizedBox.shrink();
          return SelectableThumb(
            key: ValueKey(item.id),
            item: item,
            selected: m.marked.contains(item.id),
            caption: showSize ? size(m.bytesOf(item.id)) : null,
            onTap: () => m.toggle(item.id),
            onOpen: () => PhotoScreen.open(context, item.id),
          );
        },
      ),
    );
  }
}
