import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../data/gallery.dart';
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
      return const _Message(
        title: '사진에 접근할 수 없음',
        body: '설정에서 사진 접근을 ‘모두 허용’으로 바꿔 주세요. 사진은 기기 밖으로 나가지 않아요.',
      );
    }
    if (m.items.isEmpty) {
      return const _Message(title: '사진 없음', body: '일부 사진만 허용했다면 설정에서 ‘모두 허용’으로 바꿔 주세요.');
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
            if (!selecting) _Tabs(_tab, (i) => setState(() => _tab = i)),
          ],
        ),
      ),
    );
  }
}

class _Tabs extends StatelessWidget {
  const _Tabs(this.index, this.onTap);

  final int index;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) => SafeArea(
    top: false,
    minimum: const EdgeInsets.fromLTRB(20, 8, 20, 14),
    child: Glass(
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (i, icon, label) in const [
              (0, CupertinoIcons.photo_fill_on_rectangle_fill, '보관함'),
              (1, CupertinoIcons.rectangle_stack_fill, '정리'),
            ])
              Semantics(
                button: true,
                selected: i == index,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onTap(i),
                  child: Container(
                    width: 104,
                    padding: const EdgeInsets.symmetric(vertical: 7),
                    decoration: ShapeDecoration(
                      shape: const StadiumBorder(),
                      color: i == index ? context.ink.withValues(alpha: 0.08) : null,
                    ),
                    child: Column(
                      children: [
                        Icon(icon, size: 25, color: i == index ? context.ink : context.dim),
                        const SizedBox(height: 2),
                        MediaQuery.withClampedTextScaling(
                          maxScaleFactor: 1.3,
                          child: Text(
                            label,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: i == index ? context.ink : context.dim,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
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
              Icon(CupertinoIcons.photo_on_rectangle, size: 56, color: context.faint),
              const SizedBox(height: 18),
              Text(title, textAlign: TextAlign.center, style: sectionTitle),
              const SizedBox(height: 8),
              Text(
                body,
                textAlign: TextAlign.center,
                style: TextStyle(color: context.dim, fontSize: 15, height: 1.45),
              ),
              const SizedBox(height: 14),
              TextButton(
                onPressed: ModelScope.read(context).gallery.openSettings,
                child: const Text('설정 열기'),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
