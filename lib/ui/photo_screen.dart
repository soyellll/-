import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'style.dart';
import 'thumb.dart';

/// 크게 보기. 분류가 틀렸으면 여기서 옮긴다.
class PhotoScreen extends StatelessWidget {
  const PhotoScreen(this.id, {super.key});

  final String id;

  static void open(BuildContext context, String id) =>
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => PhotoScreen(id)));

  Future<void> _move(BuildContext context) async {
    final m = ModelScope.read(context);
    final now = m.categoryOf(id);
    final to = await showModalBottomSheet<PhotoCategory>(
      context: context,
      backgroundColor: panel,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(height: 12),
              for (final c in PhotoCategory.values)
                if (c != PhotoCategory.video)
                  ListTile(
                    leading: Icon(c == now ? Icons.folder : Icons.folder_outlined),
                    title: Text(c.label),
                    trailing: c == now ? const Text('지금 폴더', style: TextStyle(color: dim)) : null,
                    onTap: () => Navigator.pop(context, c),
                  ),
            ],
          ),
        ),
      ),
    );
    if (to != null && to != now) await m.move(id, to);
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final item = m.item(id);
    if (item == null) return Scaffold(appBar: AppBar());
    final marked = m.marked.contains(id);
    final d = item.createdAt;
    return Scaffold(
      appBar: AppBar(title: Text('${d.year}년 ${d.month}월 ${d.day}일')),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: InteractiveViewer(
                maxScale: 5,
                child: SizedBox.expand(child: PhotoThumb(id, size: 1600, fit: BoxFit.contain)),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
              child: Text(
                [
                  m.categoryOf(id)?.label ?? '아직 분석 전',
                  if (item.isVideo)
                    '동영상 ${item.duration.inMinutes}분 ${item.duration.inSeconds % 60}초',
                  '${item.width}×${item.height}',
                  size(m.bytesOf(id)),
                ].join(' · '),
                textAlign: TextAlign.center,
                style: const TextStyle(color: dim),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                spacing: 12,
                children: [
                  if (!item.isVideo)
                    Expanded(
                      child: OutlinedButton(
                        style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52)),
                        onPressed: () => _move(context),
                        child: const Text('폴더 바꾸기'),
                      ),
                    ),
                  Expanded(
                    child: FilledButton(
                      style: marked
                          ? null
                          : FilledButton.styleFrom(backgroundColor: red, foregroundColor: ink),
                      onPressed: () => m.toggle(id),
                      child: Text(marked ? '목록에서 빼기' : '지울 목록에 담기'),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
