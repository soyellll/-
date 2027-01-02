import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../data/gallery.dart';
import 'ads.dart';
import 'library_tab.dart';
import 'mark_bar.dart';
import 'style.dart';
import 'tidy_tab.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  var _tab = 0;
  var _selecting = false;

  void _select(bool on) {
    if (!on) ModelScope.read(context).unmark([...ModelScope.read(context).marked]);
    setState(() => _selecting = on);
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    if (m.loading) return const Scaffold();
    if (m.access == GalleryAccess.denied) {
      return _Message(
        title: tr('사진에 접근할 수 없음'),
        body: tr('설정에서 사진 접근을 ‘모두 허용’으로 바꿔 주세요. 사진은 기기 밖으로 나가지 않아요.'),
      );
    }
    if (m.items.isEmpty) {
      return _Message(title: tr('사진 없음'), body: tr('일부 사진만 허용했다면 설정에서 ‘모두 허용’으로 바꿔 주세요.'));
    }
    final selecting = _tab == 0 && _selecting;
    return PopScope(
      canPop: !selecting,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) _select(false);
      },
      child: Scaffold(
        extendBody: true,
        body: IndexedStack(
          index: _tab,
          children: [
            LibraryTab(selecting: selecting, onSelecting: _select),
            const TidyTab(),
          ],
        ),
        bottomNavigationBar: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            MarkBar(last: selecting, onDone: () => setState(() => _selecting = false)),
            if (!selecting)
              AdShelf(
                show: _tab == 1 && !m.scanning,
                child: _Tabs(_tab, m.newItems.isNotEmpty, (i) => setState(() => _tab = i)),
              ),
          ],
        ),
      ),
    );
  }
}

class _Tabs extends StatelessWidget {
  const _Tabs(this.index, this.fresh, this.onTap);

  final int index;

  /// 새 사진이 있으면 정리 탭에 점을 찍는다.
  final bool fresh;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) => BarSpot(
    // 두 칸뿐이라 짧게 모은다.
    width: tabsWidth,
    child: Glass(
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Row(
          children: [
            for (final (i, icon, label) in [(0, Ic.library, tr('보관함')), (1, Ic.tidy, tr('정리'))])
              Expanded(
                child: _Tab(
                  icon,
                  label,
                  selected: i == index,
                  dot: i == 1 && fresh,
                  onTap: () => onTap(i),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}

class _Tab extends StatefulWidget {
  const _Tab(
    this.icon,
    this.label, {
    required this.selected,
    required this.dot,
    required this.onTap,
  });

  final String icon, label;
  final bool selected, dot;
  final VoidCallback onTap;

  @override
  State<_Tab> createState() => _TabState();
}

class _TabState extends State<_Tab> {
  var _down = false;

  void _press(bool on) => setState(() => _down = on);

  @override
  Widget build(BuildContext context) {
    final color = widget.selected ? context.ink : context.dim;
    return Semantics(
      button: true,
      selected: widget.selected,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: widget.onTap,
        onTapDown: (_) => _press(true),
        onTapUp: (_) => _press(false),
        onTapCancel: () => _press(false),
        child: Opacity(
          opacity: _down ? 0.6 : 1,
          child: DecoratedBox(
            decoration: ShapeDecoration(
              shape: const StadiumBorder(),
              color: widget.selected ? context.card : null,
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Badge(
                  isLabelVisible: widget.dot,
                  smallSize: 7,
                  backgroundColor: context.ink,
                  child: LineIcon(widget.icon, size: 20, color: color),
                ),
                const SizedBox(height: 1),
                // 바의 크기가 앱마다 같도록 글자 크기 설정을 따르지 않는다(아이폰의 탭 막대와 같다).
                MediaQuery.withNoTextScaling(
                  child: Text(
                    widget.label,
                    maxLines: 1,
                    style: context
                        .type(10, 10, FontWeight.w600, em: 0, height: 1.4)
                        .copyWith(wordSpacing: 0, color: color),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Message extends StatelessWidget {
  const _Message({required this.title, required this.body});

  final String title, body;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: FillScroll(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              LineIcon(Ic.library, size: 56, color: context.faint),
              const SizedBox(height: 18),
              Text(title, textAlign: TextAlign.center, style: context.heading),
              const SizedBox(height: 8),
              Text(
                body,
                textAlign: TextAlign.center,
                style: context.lead.copyWith(color: context.dim),
              ),
              const SizedBox(height: 14),
              SoftButton(
                onPressed: ModelScope.read(context).gallery.openSettings,
                child: Text(tr('설정 열기')),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
