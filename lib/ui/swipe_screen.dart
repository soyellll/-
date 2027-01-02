import 'package:material_ui/material_ui.dart';

import '../core/album_book.dart';
import '../core/lang.dart';
import 'ads.dart';
import 'flick.dart';
import 'review_screen.dart';
import 'style.dart';
import 'thumb.dart';
import 'video_play.dart';

/// 한 장씩 정리. 위로 밀면 삭제, 옆으로 넘기면 남기기.
/// 여기서는 '지울 사진'에 모으기만 하고, 확인 화면에서 한꺼번에 지운다.
class SwipeScreen extends StatefulWidget {
  const SwipeScreen({super.key, this.ids, this.title});

  /// 없으면 전체 사진.
  final List<String>? ids;
  final String? title;

  @override
  State<SwipeScreen> createState() => _SwipeScreenState();
}

class _SwipeScreenState extends State<SwipeScreen> with SingleTickerProviderStateMixin, Flick {
  late List<String> _deck;
  late int _at;
  late final PageController _pages;

  /// 다 본 뒤에 다시 열어 처음부터 보는 중.
  late final bool _again;

  /// 하던 곳에서 이어지되, 넘긴 사진도 왼쪽에 그대로 두어 되돌아가 지울 수 있게 한다.
  /// 다 봤으면 처음부터 다시 본다.
  @override
  void initState() {
    super.initState();
    final m = ModelScope.read(context);
    final all = widget.ids ?? [for (final p in m.items) p.id];
    final (seen, fresh) = m.bySeen(all);
    _again = fresh.isEmpty;
    _deck = _again ? all.where(seen.toSet().contains).toList() : [...seen, ...fresh];
    _at = _again ? 0 : seen.length;
    _pages = PageController(initialPage: _at);
  }

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  void _toss() {
    if (_at >= _deck.length) return;
    // 밀려나는 사이에 옆으로 넘어가도 민 사진을 지운다.
    final at = _at, id = _deck[at];
    flyOut(() {
      ModelScope.read(context).judge(id, Verdict.toss);
      // 밀려난 사진 뒤에 다음 사진이 이미 보이므로 넘기는 움직임은 필요 없다.
      if (_at == at) _pages.jumpToPage(at + 1);
    });
  }

  Future<void> _review() async {
    final id = _deck.elementAtOrNull(_at);
    await reviewTossed(context);
    if (!mounted) return;
    final m = ModelScope.read(context);
    final before = _at;
    setState(() {
      _deck = _deck.where((id) => m.item(id) != null).toList();
      final same = id == null ? _deck.length : _deck.indexOf(id);
      _at = same >= 0 ? same : before.clamp(0, _deck.length);
    });
    _pages.jumpToPage(_at);
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final item = _at < _deck.length ? m.item(_deck[_at]) : null;
    final left = _deck.where((id) => m.verdictOf(id) == null).length;
    final tossed = m.tossed.length;
    final picked = item != null && m.verdictOf(item.id) == Verdict.toss;
    final d = item?.createdAt;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 52,
        title: MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.2,
          child: Column(
            children: [
              Text(d == null ? widget.title ?? tr('한 장씩 정리') : fullDate(d)),
              Text(
                item == null && left == 0
                    ? tr('모두 봤어요')
                    : _again
                    ? '${count((_at + 1).clamp(0, _deck.length))} / ${count(_deck.length)}'
                    : item != null && m.verdictOf(item.id) != null
                    ? tr('이미 본 사진 · {0}장 남음', [count(left)])
                    : tr('{0}장 남음', [count(left)]),
                style: context.note.copyWith(color: context.dim, fontWeight: FontWeight.w400),
              ),
            ],
          ),
        ),
      ),
      body: PageView.builder(
        controller: _pages,
        itemCount: _deck.length + 1,
        onPageChanged: (i) {
          // 옆으로 넘긴 사진은 남기되, 본 것으로 적어 다음에는 그 뒤부터 이어지게 한다.
          if (i > _at && _at < _deck.length) m.judge(_deck[_at], Verdict.seen);
          setState(() => _at = i);
        },
        itemBuilder: (context, i) => i == _deck.length ? _end(tossed) : _card(i),
      ),
      bottomNavigationBar: BarSpot(
        child: Row(
          children: [
            const SizedBox(width: 44),
            Expanded(
              child: tossed == 0
                  ? Text(
                      tr('위로 밀면 삭제, 옆으로 넘기면 남기기'),
                      textAlign: TextAlign.center,
                      style: context.note.copyWith(color: context.dim),
                    )
                  : Center(
                      child: FilledButton(
                        style: FilledButton.styleFrom(tapTargetSize: MaterialTapTargetSize.padded),
                        onPressed: _review,
                        child: Text(tr('지울 사진 {0}장 확인', [count(tossed)])),
                      ),
                    ),
            ),
            // 앨범에서 크게 볼 때와 같은 자리.
            picked
                ? UntossButton(item.id)
                : ToolButton(Ic.trash, tr('삭제'), item == null ? null : _toss),
          ],
        ),
      ),
    );
  }

  Widget _card(int i) {
    if (i != _at) return _photo(i);
    return flickable(
      photo: _photo(i, live: true),
      behind: i + 1 < _deck.length ? _photo(i + 1) : null,
      label: tr('삭제'),
      onUp: _toss,
      badge: ModelScope.of(context).verdictOf(_deck[i]) == Verdict.toss ? tr('지울 사진') : null,
    );
  }

  Widget _photo(int i, {bool live = false}) {
    final id = _deck[i];
    return ColoredBox(
      color: context.paper,
      child: SizedBox.expand(
        child: ModelScope.of(context).item(id)?.isVideo ?? false
            ? VideoPlay(id, key: ValueKey(id), live: live)
            : PhotoThumb(id, key: ValueKey(id), size: 1600, fit: BoxFit.contain),
      ),
    );
  }

  Widget _end(int tossed) => Padding(
    padding: const EdgeInsets.all(32),
    child: Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        LineIcon(Ic.checked, size: 56, color: context.ink),
        const SizedBox(height: 18),
        Text(tr('끝까지 봤어요'), style: context.heading),
        const SizedBox(height: 8),
        Text(
          tossed == 0 ? tr('지우기로 한 사진은 없어요.') : tr('아직 지우지 않았어요. 확인한 뒤 한꺼번에 지워요.'),
          textAlign: TextAlign.center,
          style: context.lead.copyWith(color: context.dim),
        ),
        const SizedBox(height: 24),
        if (tossed > 0)
          FilledButton(onPressed: _review, child: Text(tr('사진 {0}장 확인하고 지우기', [count(tossed)])))
        else
          FilledButton(onPressed: () => Navigator.pop(context), child: Text(tr('완료'))),
      ],
    ),
  );
}

/// 한 장씩 정리를 연다. 마치고 나오면 광고가 나올 수 있다.
Future<void> openSwipe(BuildContext context, {List<String>? ids, String? title}) async {
  await Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => SwipeScreen(ids: ids, title: title),
    ),
  );
  if (context.mounted) await adAfterTidying(context);
}

/// 한 장씩 보며 모은 사진을 확인 화면으로 보낸다. 거기서 뺀 사진은 남기기로 바꾼다.
Future<void> reviewTossed(BuildContext context) async {
  final m = ModelScope.read(context);
  final ids = m.tossed;
  // 다른 화면에서 골라 둔 사진이 함께 지워지지 않게 잠시 치워 둔다.
  final others = m.marked.difference(ids.toSet());
  m.remark(ids.toSet());
  await Navigator.of(context)
      .push(MaterialPageRoute<void>(builder: (_) => const ReviewScreen(stay: true)));
  for (final id in ids) {
    if (m.item(id) != null && !m.marked.contains(id)) m.judge(id, Verdict.keep);
  }
  m.remark({
    for (final id in others)
      if (m.item(id) != null) id,
  });
}

/// 잘못 올린 사진을 지울 사진에서 뺀다. 이미 모은 사진을 볼 때만 보인다.
class UntossButton extends StatelessWidget {
  const UntossButton(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context) =>
      ToolButton(Ic.undo, tr('지울 사진에서 빼기'), () => ModelScope.read(context).judge(id, Verdict.keep));
}
