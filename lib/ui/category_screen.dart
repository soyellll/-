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
  var _selecting = false;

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
      extendBody: true,
      appBar: AppBar(
        title: Text(c.label),
        actions: [
          TextButton(
            onPressed: () {
              if (_selecting) m.unmark(all);
              setState(() => _selecting = !_selecting);
            },
            child: Text(_selecting ? '취소' : '선택'),
          ),
          const SizedBox(width: 8),
        ],
      ),
      bottomNavigationBar: MarkBar(onDone: () => setState(() => _selecting = false)),
      body: Builder(
        builder: (context) => CustomScrollView(
          slivers: [
            if (kinds.length > 1)
              SliverToBoxAdapter(
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                  child: Row(
                    spacing: 8,
                    children: [
                      _Chip('전체 ${count(all.length)}', shot == null, () => _pick(null)),
                      for (final (k, n) in kinds)
                        _Chip('${k.label} ${count(n)}', shot == k, () => _pick(k)),
                    ],
                  ),
                ),
              ),
            if (c == PhotoCategory.video)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                  child: Text('용량이 큰 순서', style: note.copyWith(color: context.dim)),
                ),
              ),
            PhotoGrid(ids, selecting: _selecting, showSize: c == PhotoCategory.video),
            SliverPadding(
              padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
            ),
          ],
        ),
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip(this.text, this.selected, this.onTap);

  final String text;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    child: GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        decoration: ShapeDecoration(
          shape: const StadiumBorder(),
          color: selected ? context.ink : context.card,
        ),
        child: Text(
          text,
          style: TextStyle(
            fontSize: 15,
            height: 1.2,
            fontWeight: FontWeight.w600,
            color: selected ? context.paper : context.ink,
          ),
        ),
      ),
    ),
  );
}
