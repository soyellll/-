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
      AsyncSnapshot(connectionState: ConnectionState.done) => ColoredBox(
        color: context.card,
        child: Icon(Icons.broken_image_outlined, color: context.dim),
      ),
      _ => ColoredBox(color: context.card),
    },
  );
}

/// 사진 한 칸. 고르는 중에는 오른쪽 아래에 동그라미가 생긴다.
class PhotoTile extends StatelessWidget {
  const PhotoTile({
    super.key,
    required this.item,
    required this.selecting,
    required this.selected,
    required this.onTap,
    this.onLongPress,
    this.caption,
    this.radius = 0,
  });

  final PhotoItem item;
  final bool selecting, selected;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  final String? caption;
  final double radius;

  static const _onPhoto = TextStyle(
    color: Colors.white,
    fontSize: 12,
    fontWeight: FontWeight.w600,
    shadows: [Shadow(color: Colors.black87, blurRadius: 4)],
  );

  String get _length =>
      '${item.duration.inMinutes}:${'${item.duration.inSeconds % 60}'.padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selecting ? selected : null,
    label: '${item.isVideo ? '동영상' : '사진'} ${item.createdAt.month}월 ${item.createdAt.day}일',
    child: GestureDetector(
      onTap: onTap,
      onLongPress: onLongPress,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: Stack(
            fit: StackFit.expand,
            children: [
              PhotoThumb(item.id),
              // 배경과 같은 색의 캡처가 묻히지 않게 한다.
              DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(radius),
                  border: Border.all(color: context.ink.withValues(alpha: 0.08), width: 0.5),
                ),
              ),
              if (selected) ColoredBox(color: context.paper.withValues(alpha: 0.5)),
              if (caption != null)
                Positioned(left: 6, bottom: 5, child: Text(caption!, style: _onPhoto)),
              if (item.isVideo && !selecting)
                Positioned(right: 6, bottom: 5, child: Text(_length, style: _onPhoto)),
              if (selecting)
                Positioned(
                  right: 5,
                  bottom: 5,
                  child: Container(
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: selected ? Colors.black : Colors.black26,
                      border: Border.all(color: Colors.white, width: 1.5),
                    ),
                    child: selected ? const Icon(Icons.check, color: Colors.white, size: 14) : null,
                  ),
                ),
            ],
          ),
        ),
      ),
    ),
  );
}
