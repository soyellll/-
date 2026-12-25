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
    return Material(
      color: panel,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 10, 12, 10),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  '지울 목록 ${count(m.marked.length)}장 · ${size(m.bytesOfAll(m.marked))}',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: red,
                  foregroundColor: ink,
                  minimumSize: const Size(0, 44),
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
    );
  }
}
