import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../data/tidy_model.dart';
import 'photo_grid.dart';
import 'style.dart';

/// 지우기 직전 마지막 확인. 이 화면의 버튼만 실제 삭제를 부른다.
class ReviewScreen extends StatefulWidget {
  const ReviewScreen({super.key});

  @override
  State<ReviewScreen> createState() => _ReviewScreenState();
}

class _ReviewScreenState extends State<ReviewScreen> {
  // 눌러서 뺀 사진도 자리를 지켜야 다시 담을 수 있다.
  late final List<String> _ids = ModelScope.read(context).marked.toList();
  var _busy = false;

  Future<void> _trash() async {
    final m = ModelScope.read(context);
    final nav = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    // 이전 알림이 남아 완료 화면의 버튼을 가리지 않게 한다.
    messenger.clearSnackBars();
    setState(() => _busy = true);
    try {
      final result = await m.trash(m.marked.toList());
      if (!mounted) return;
      if (result.ids.isEmpty) {
        messenger.showSnackBar(const SnackBar(content: Text('취소했어요. 지운 사진은 없어요.')));
        return;
      }
      await nav.pushReplacement(
        MaterialPageRoute<void>(builder: (_) => DoneScreen(result: result)),
      );
    } catch (e) {
      debugPrint('삭제 실패: $e');
      if (mounted) {
        messenger.showSnackBar(const SnackBar(content: Text('지우지 못했어요. 앱을 다시 열어 목록을 확인해 주세요.')));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final ios = Theme.of(context).platform == TargetPlatform.iOS;
    final whole = m.fullyMarkedGroups;
    final n = m.marked.length;
    return Scaffold(
      appBar: AppBar(title: const Text('삭제할 사진')),
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('남길 사진은 눌러서 빼 주세요.', style: body),
                  const SizedBox(height: 4),
                  Text(
                    ios
                        ? 'iCloud 사진을 쓰면 아이패드·맥·iCloud에서도 같이 지워져요. 30일 동안은 사진 앱의 "최근 삭제된 항목"에서 되살릴 수 있어요.'
                        : '휴지통에 30일 동안 있다가 완전히 지워져요. 구글 포토·삼성 클라우드 동기화를 쓰면 그쪽에서도 지워질 수 있어요.',
                    style: note.copyWith(color: context.dim),
                  ),
                  if (whole > 0) ...[
                    const SizedBox(height: 10),
                    Text(
                      '비슷한 사진 ${count(whole)}묶음은 한 장도 남지 않아요. 확인해 주세요.',
                      style: note.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ],
                ],
              ),
            ),
          ),
          PhotoGrid(_ids, selecting: true, showSize: true),
        ],
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(20, 10, 20, 16),
        child: FilledButton(
          onPressed: n == 0 || _busy ? null : _trash,
          child: Text(n == 0 ? '선택한 사진이 없어요' : '사진 ${count(n)}장 삭제'),
        ),
      ),
    );
  }
}

class DoneScreen extends StatefulWidget {
  const DoneScreen({super.key, required this.result});

  final TrashResult result;

  @override
  State<DoneScreen> createState() => _DoneScreenState();
}

class _DoneScreenState extends State<DoneScreen> {
  int? _restored;

  Future<void> _restore() async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final n = await ModelScope.read(context).restore(widget.result.ids);
      if (mounted && n > 0) setState(() => _restored = n);
    } catch (e) {
      debugPrint('복구 실패: $e');
      messenger.showSnackBar(const SnackBar(content: Text('되돌리지 못했어요. 갤러리 휴지통에서 복원해 주세요.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final ios = Theme.of(context).platform == TargetPlatform.iOS;
    final n = widget.result.ids.length, bytes = widget.result.bytes;
    return Scaffold(
      body: SafeArea(
        child: FillScroll(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Spacer(),
                Icon(CupertinoIcons.checkmark_circle, size: 60, color: context.ink),
                const SizedBox(height: 18),
                Text(
                  _restored == null ? '사진 ${count(n)}장을 삭제했어요' : '사진 ${count(_restored!)}장을 되돌렸어요',
                  textAlign: TextAlign.center,
                  style: sectionTitle,
                ),
                const SizedBox(height: 8),
                if (_restored == null)
                  Text(
                    '${ios ? '사진 앱의 ‘최근 삭제된 항목’' : '갤러리 앱의 휴지통'}을 비우면\n'
                    '${bytes == null ? '저장 공간이 늘어나요.' : '저장 공간 ${size(bytes)}가 늘어나요.'}',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: context.dim, fontSize: 15, height: 1.45),
                  ),
                const Spacer(),
                FilledButton(
                  onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
                  child: const Text('완료'),
                ),
                if (m.gallery.canRestore && _restored == null)
                  TextButton(onPressed: _restore, child: const Text('되돌리기')),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
