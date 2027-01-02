import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../data/tidy_model.dart';
import 'ads.dart';
import 'drag_select.dart';
import 'photo_grid.dart';
import 'style.dart';

/// 지우기 직전 마지막 확인. 이 화면의 버튼만 실제 삭제를 부른다.
class ReviewScreen extends StatefulWidget {
  const ReviewScreen({super.key, this.stay = false});

  /// 다 지운 뒤 첫 화면이 아니라 보던 화면으로 돌아간다.
  final bool stay;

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
        messenger.showSnackBar(SnackBar(content: Text(tr('취소했어요. 지운 사진은 없어요.'))));
        return;
      }
      await nav.pushReplacement(
        MaterialPageRoute<void>(
          builder: (_) => DoneScreen(stay: widget.stay, result: result),
        ),
      );
    } catch (e) {
      debugPrint('삭제 실패: $e');
      if (mounted) {
        messenger.showSnackBar(SnackBar(content: Text(tr('지우지 못했어요. 앱을 다시 열어 목록을 확인해 주세요.'))));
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
      appBar: AppBar(actions: acts(context, [SelectAll(_ids)])),
      body: DragSelect(
        ids: _ids,
        enabled: true,
        child: CustomScrollView(
          slivers: column(context, [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(tr('삭제할 사진'), style: context.title),
                    const SizedBox(height: 6),
                    Text(tr('남길 사진은 눌러서 빼 주세요.'), style: context.lead.copyWith(color: context.dim)),
                    const SizedBox(height: 8),
                    Text(
                      ios
                          ? tr(
                              'iCloud 사진을 쓰면 아이패드·맥·iCloud에서도 같이 지워져요. 30일 동안은 사진 앱의 "최근 삭제된 항목"에서 되살릴 수 있어요.',
                            )
                          : tr('휴지통에 30일 동안 있다가 완전히 지워져요. 구글 포토·삼성 클라우드 동기화를 쓰면 그쪽에서도 지워질 수 있어요.'),
                      style: context.note.copyWith(color: context.dim),
                    ),
                    if (whole > 0) ...[
                      const SizedBox(height: 10),
                      NoticeBox(tr('비슷한 사진 {0}묶음은 한 장도 남지 않아요. 확인해 주세요.', [count(whole)])),
                    ],
                  ],
                ),
              ),
            ),
            PhotoGrid(_ids, selecting: true, showSize: true),
          ]),
        ),
      ),
      bottomNavigationBar: BottomButton(
        n == 0 ? tr('선택한 사진이 없어요') : tr('사진 {0}장 삭제', [count(n)]),
        n == 0 || _busy ? null : _trash,
      ),
    );
  }
}

class DoneScreen extends StatefulWidget {
  const DoneScreen({super.key, this.stay = false, required this.result});

  /// 첫 화면이 아니라 보던 화면으로 돌아간다.
  final bool stay;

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
      messenger.showSnackBar(SnackBar(content: Text(tr('되돌리지 못했어요. 갤러리 휴지통에서 복원해 주세요.'))));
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
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                const Spacer(),
                LineIcon(Ic.checked, size: 60, color: context.ink),
                const SizedBox(height: 18),
                Text(
                  _restored == null
                      ? tr('사진 {0}장을 삭제했어요', [count(n)])
                      : tr('사진 {0}장을 되돌렸어요', [count(_restored!)]),
                  textAlign: TextAlign.center,
                  style: context.heading,
                ),
                const SizedBox(height: 8),
                if (_restored == null)
                  Text(
                    [
                      ios ? tr('사진 앱의 ‘최근 삭제된 항목’을 비우면') : tr('갤러리 앱의 휴지통을 비우면'),
                      bytes == null ? tr('저장 공간이 늘어나요.') : tr('저장 공간 {0}가 늘어나요.', [size(bytes)]),
                    ].join('\n'),
                    textAlign: TextAlign.center,
                    style: context.lead.copyWith(color: context.dim),
                  ),
                const Spacer(),
                FilledButton(
                  onPressed: () {
                    final nav = Navigator.of(context);
                    if (widget.stay) return nav.pop();
                    nav.popUntil((r) => r.isFirst);
                    adAfterTidying(nav.context);
                  },
                  child: Text(tr('완료')),
                ),
                if (m.gallery.canRestore && _restored == null)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: SoftButton(onPressed: _restore, child: Text(tr('되돌리기'))),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
