import 'package:material_ui/material_ui.dart';

import 'review_screen.dart';
import 'style.dart';

/// 지울 목록에 담긴 장수. 여기서는 지우지 않고 확인 화면으로만 보낸다.
class MarkBar extends StatelessWidget {
  const MarkBar({super.key});

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    if (m.marked.isEmpty) return const SizedBox.shrink();
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
        child: Material(
          color: ink,
          borderRadius: BorderRadius.circular(32),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(22, 8, 8, 8),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    '${count(m.marked.length)}장 · ${size(m.bytesOfAll(m.marked))}',
                    style: const TextStyle(color: paper, fontWeight: FontWeight.w600),
                  ),
                ),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: paper,
                    foregroundColor: ink,
                    minimumSize: const Size(0, 48),
                  ),
                  onPressed: () =>
                      Navigator.of(context)
                          .push(MaterialPageRoute<void>(builder: (_) => const ReviewScreen())),
                  child: const Text('확인하고 지우기'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
