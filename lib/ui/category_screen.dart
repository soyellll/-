import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'mark_bar.dart';
import 'photo_grid.dart';
import 'style.dart';

class CategoryScreen extends StatefulWidget {
  const CategoryScreen(this.category, {super.key});

  final PhotoCategory category;

  @override
  State<CategoryScreen> createState() => _CategoryScreenState();
}

class _CategoryScreenState extends State<CategoryScreen> {
  ShotKind? _shot;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final c = widget.category;
    final all = m.inCategory(c);
    final kinds = [
      if (c == PhotoCategory.screenshot)
        for (final k in ShotKind.values)
          if (m.inCategory(c, shot: k).length case final n when n > 0) (k, n),
    ];
    // 지우거나 옮겨서 비어버린 하위 폴더에 머물지 않게 한다.
    final shot = kinds.any((k) => k.$1 == _shot) ? _shot : null;
    final ids = shot == null ? all : m.inCategory(c, shot: shot);

    return Scaffold(
      appBar: AppBar(title: Text('${c.label} ${count(ids.length)}')),
      bottomNavigationBar: const MarkBar(),
      body: CustomScrollView(
        slivers: [
          if (kinds.length > 1)
            SliverToBoxAdapter(
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Row(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: Text('전체 ${count(all.length)}'),
                      selected: shot == null,
                      onSelected: (_) => setState(() => _shot = null),
                    ),
                    for (final (k, n) in kinds)
                      ChoiceChip(
                        label: Text('${k.label} ${count(n)}'),
                        selected: shot == k,
                        onSelected: (_) => setState(() => _shot = k),
                      ),
                  ],
                ),
              ),
            ),
          if (c == PhotoCategory.video)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Text('용량이 큰 순서예요', style: TextStyle(color: dim)),
              ),
            ),
          PhotoGrid(ids, showSize: c == PhotoCategory.video),
        ],
      ),
    );
  }
}
