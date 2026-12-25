import 'package:material_ui/material_ui.dart';

import 'review_screen.dart';
import 'style.dart';

/// 고른 장수. 여기서는 지우지 않고 확인 화면으로만 보낸다.
class MarkBar extends StatelessWidget {
  const MarkBar({super.key, this.last = true, this.onDone});

  /// 화면 맨 아래에 있는지. 아래에 탭이 있으면 홈 막대 여백을 넣지 않는다.
  final bool last;

  /// 확인 화면에서 돌아왔을 때 고른 것이 남아 있지 않으면 부른다.
  final VoidCallback? onDone;

  Future<void> _review(BuildContext context) async {
    final m = ModelScope.read(context);
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ReviewScreen()));
    if (m.marked.isEmpty) onDone?.call();
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    if (m.marked.isEmpty) return const SizedBox.shrink();
    final bytes = m.knownBytes(m.marked);
    return SafeArea(
      top: false,
      bottom: last,
      minimum: EdgeInsets.fromLTRB(20, 8, 20, last ? 14 : 0),
      child: Glass(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(22, 5, 5, 5),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  '${count(m.marked.length)}장 선택됨${bytes == null ? '' : ' · ${size(bytes)}'}',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                ),
              ),
              FilledButton(
                style: FilledButton.styleFrom(minimumSize: const Size(84, 46)),
                onPressed: () => _review(context),
                child: const Text('삭제'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
