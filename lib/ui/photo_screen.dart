import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'style.dart';
import 'thumb.dart';

/// 크게 보기. 옆으로 넘기고, 분류가 틀렸으면 앨범을 바꾸고, 바로 지울 수 있다.
class PhotoScreen extends StatefulWidget {
  const PhotoScreen(this.id, this.ids, {super.key, this.selecting = false});

  final String id;
  final List<String> ids;

  /// 고르는 중에 열었으면 지우기 대신 선택 버튼을 둔다.
  final bool selecting;

  static void open(BuildContext context, String id, List<String> ids, {bool selecting = false}) =>
      Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => PhotoScreen(id, ids, selecting: selecting)));

  @override
  State<PhotoScreen> createState() => _PhotoScreenState();
}

class _PhotoScreenState extends State<PhotoScreen> {
  late final _ids = [...widget.ids];
  late var _at = _ids.indexOf(widget.id);
  late final _pages = PageController(initialPage: _at);
  final _zoom = TransformationController();
  var _zoomed = false;
  var _busy = false;

  @override
  void initState() {
    super.initState();
    _zoom.addListener(() {
      // 확대한 동안에는 옆 사진으로 넘어가지 않게 한다.
      final zoomed = _zoom.value.getMaxScaleOnAxis() > 1.01;
      if (zoomed != _zoomed) setState(() => _zoomed = zoomed);
    });
  }

  @override
  void dispose() {
    _pages.dispose();
    _zoom.dispose();
    super.dispose();
  }

  Future<void> _move(String id) async {
    final m = ModelScope.read(context);
    final now = m.categoryOf(id);
    final to = await showModalBottomSheet<PhotoCategory>(
      context: context,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        minimum: const EdgeInsets.symmetric(vertical: 12),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final c in PhotoCategory.values)
                if (c != PhotoCategory.video)
                  ListRow(
                    title: c.label,
                    trailing: c == now ? CupertinoIcons.checkmark_alt : null,
                    onTap: () => Navigator.pop(context, c),
                    last: c == PhotoCategory.unsure,
                  ),
            ],
          ),
        ),
      ),
    );
    if (to != null && to != now) await m.move(id, to);
  }

  /// 시스템 확인 창이 한 번 더 묻는다.
  Future<void> _trash(String id) async {
    final m = ModelScope.read(context);
    final nav = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context)..clearSnackBars();
    setState(() => _busy = true);
    try {
      final gone = (await m.trash([id])).ids;
      if (gone.isEmpty) return;
      messenger.showSnackBar(
        SnackBar(
          content: const Text('사진 1장을 삭제했어요'),
          action: m.gallery.canRestore
              ? SnackBarAction(
                  label: '되돌리기',
                  onPressed: () => m.restore(gone).catchError((Object e) {
                    debugPrint('복구 실패: $e');
                    return 0;
                  }),
                )
              : null,
        ),
      );
      if (!mounted) return;
      _zoom.value = Matrix4.identity();
      setState(() {
        _ids.remove(id);
        if (_at >= _ids.length) _at = _ids.length - 1;
      });
      if (_ids.isEmpty) nav.pop();
    } catch (e) {
      debugPrint('삭제 실패: $e');
      messenger.showSnackBar(const SnackBar(content: Text('지우지 못했어요. 잠시 뒤 다시 해 주세요.')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final item = _at < 0 ? null : m.item(_ids[_at]);
    if (item == null) return Scaffold(appBar: AppBar());
    final id = item.id, d = item.createdAt, bytes = m.bytesOf(id);
    final marked = m.marked.contains(id);
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 60,
        title: MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.2,
          child: Column(
            children: [
              Text('${d.year}년 ${d.month}월 ${d.day}일'),
              Text(
                [
                  m.categoryOf(id)?.label ?? '정리 전',
                  if (item.isVideo) '동영상',
                  if (bytes > 0) size(bytes),
                ].join(' · '),
                style: note.copyWith(color: context.dim, fontWeight: FontWeight.w400),
              ),
            ],
          ),
        ),
      ),
      body: PageView.builder(
        controller: _pages,
        physics: _zoomed ? const NeverScrollableScrollPhysics() : null,
        itemCount: _ids.length,
        onPageChanged: (i) => setState(() {
          _at = i;
          _zoom.value = Matrix4.identity();
        }),
        itemBuilder: (_, i) {
          final photo = SizedBox.expand(
            child: PhotoThumb(_ids[i], key: ValueKey(_ids[i]), size: 1600, fit: BoxFit.contain),
          );
          return i == _at
              ? InteractiveViewer(transformationController: _zoom, maxScale: 5, child: photo)
              : photo;
        },
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(20, 8, 20, 14),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            item.isVideo
                ? const SizedBox(width: 48)
                : _Tool(CupertinoIcons.folder, '앨범 바꾸기', () => _move(id)),
            widget.selecting
                ? _Tool(
                    marked ? CupertinoIcons.checkmark_circle_fill : CupertinoIcons.circle,
                    marked ? '선택 해제' : '선택',
                    () => m.toggle(id),
                  )
                : _Tool(CupertinoIcons.trash, '삭제', _busy ? null : () => _trash(id)),
          ],
        ),
      ),
    );
  }
}

class _Tool extends StatelessWidget {
  const _Tool(this.icon, this.label, this.onTap);

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Glass(
    child: IconButton(
      tooltip: label,
      iconSize: 23,
      constraints: const BoxConstraints.tightFor(width: 48, height: 48),
      onPressed: onTap,
      icon: Icon(icon),
    ),
  );
}
