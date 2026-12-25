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

  void _pick(ShotKind? k) => setState(() => _shot = k);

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
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
                child: Wrap(
                  spacing: 12,
                  children: [
                    _Word('전체 ${count(all.length)}', shot == null, () => _pick(null)),
                    for (final (k, n) in kinds)
                      _Word('${k.label} ${count(n)}', shot == k, () => _pick(k)),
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

/// 테두리 없이 글자 색만으로 고른 것을 나타내는 필터.
class _Word extends StatelessWidget {
  const _Word(this.text, this.selected, this.onTap);

  final String text;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Text(
          text,
          style: TextStyle(
            fontSize: 26,
            height: 1.3,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.6,
            color: selected ? ink : faint,
          ),
        ),
      ),
    ),
  );
}
