import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'style.dart';

/// 최근에 본 썸네일만 메모리에 둔다.
class ThumbCache {
  static const _max = 600;
  static final _data = <(String, int), Future<Uint8List?>>{};

  static Future<Uint8List?> get(BuildContext context, String id, int size) {
    final key = (id, size);
    final hit = _data.remove(key) ?? ModelScope.read(context).thumbnail(id, size);
    _data[key] = hit;
    if (_data.length > _max) _data.remove(_data.keys.first);
    return hit;
  }

  static void clear() => _data.clear();
}

class PhotoThumb extends StatefulWidget {
  const PhotoThumb(this.id, {super.key, this.size = 240, this.fit = BoxFit.cover});

  final String id;
  final int size;
  final BoxFit fit;

  @override
  State<PhotoThumb> createState() => _ThumbState();
}

class _ThumbState extends State<PhotoThumb> {
  late Future<Uint8List?> _bytes = ThumbCache.get(context, widget.id, widget.size);

  @override
  void didUpdateWidget(PhotoThumb old) {
    super.didUpdateWidget(old);
    if (old.id != widget.id || old.size != widget.size) {
      _bytes = ThumbCache.get(context, widget.id, widget.size);
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _bytes,
    builder: (context, snap) => switch (snap) {
      AsyncSnapshot(data: final bytes?) => Image.memory(
        bytes,
        fit: widget.fit,
        gaplessPlayback: true,
      ),
      AsyncSnapshot(connectionState: ConnectionState.done) => const ColoredBox(
        color: card,
        child: Icon(Icons.broken_image_outlined, color: dim),
      ),
      _ => const ColoredBox(color: card),
    },
  );
}

/// 고를 수 있는 사진 한 칸. 누르면 지울 목록에 넣고 빼며, 오른쪽 위 버튼으로 크게 본다.
class SelectableThumb extends StatelessWidget {
  const SelectableThumb({
    super.key,
    required this.item,
    required this.selected,
    required this.onTap,
    required this.onOpen,
    this.caption,
  });

  final PhotoItem item;
  final bool selected;
  final VoidCallback onTap;
  final VoidCallback onOpen;
  final String? caption;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    label: selected ? '지울 목록에 담긴 사진' : '사진',
    child: GestureDetector(
      onTap: onTap,
      onLongPress: onOpen,
      child: Stack(
        fit: StackFit.expand,
        children: [
          PhotoThumb(item.id),
          // 흰 캡처가 배경에 묻히지 않게 한다.
          DecoratedBox(
            decoration: BoxDecoration(border: Border.all(color: Colors.black12, width: 0.5)),
          ),
          // 색을 쓰지 않고, 고른 사진을 하얗게 가라앉혀 구분한다.
          if (selected) ColoredBox(color: paper.withValues(alpha: 0.62)),
          Align(
            alignment: Alignment.topLeft,
            child: Container(
              width: 24,
              height: 24,
              margin: const EdgeInsets.all(7),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: selected ? ink : Colors.black26,
                border: Border.all(color: paper, width: 1.5),
              ),
              child: selected ? const Icon(Icons.check, color: paper, size: 15) : null,
            ),
          ),
          Align(
            alignment: Alignment.topRight,
            child: IconButton(
              tooltip: '크게 보기',
              iconSize: 18,
              color: Colors.white,
              style: IconButton.styleFrom(
                backgroundColor: Colors.black38,
                minimumSize: const Size.square(28),
                padding: EdgeInsets.zero,
              ),
              onPressed: onOpen,
              icon: const Icon(Icons.open_in_full),
            ),
          ),
          if (caption != null)
            Align(
              alignment: Alignment.bottomLeft,
              child: Container(
                margin: const EdgeInsets.all(6),
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.black54,
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(caption!, style: const TextStyle(fontSize: 12, color: paper)),
              ),
            ),
        ],
      ),
    ),
  );
}
