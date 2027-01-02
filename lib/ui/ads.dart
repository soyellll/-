import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import 'style.dart';

/// 광고를 그리고 띄우는 것.
abstract interface class Ads {
  /// 정리 화면 아래의 띠. 크기는 [AdShelf.size].
  Widget banner(BuildContext context);

  /// 보상형 광고가 준비됐는지. 준비되지 않았으면 권하지 않는다.
  bool get rewardReady;

  /// 보상형 광고를 보여준다. 끝까지 봤으면 true.
  Future<bool> reward(BuildContext context);

  /// 전체 화면 광고. 준비되지 않았으면 그냥 끝난다.
  Future<void> full(BuildContext context);
}

/// 없으면 광고도 광고 자리도 없다.
/// 지금은 체험판만 견본을 넣어 두고, 휴대폰 앱에는 아직 광고가 없다.
Ads? ads;

/// 하단 바 위에 띠 광고를 얹는다. 잘못 눌리지 않게 바와 띄우고, 사진을 가리지 않게 바탕을 칠한다.
class AdShelf extends StatelessWidget {
  const AdShelf({super.key, required this.show, required this.child});

  /// 크기를 미리 잡아 두어 광고가 늦게 떠도 화면이 밀리지 않는다.
  static const size = Size(320, 50);

  final bool show;
  final Widget child;

  @override
  Widget build(BuildContext context) => switch (ads) {
    final ads? when show && !ModelScope.of(context).adFree => ColoredBox(
      color: context.paper,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: 8),
          SizedBox.fromSize(size: size, child: ads.banner(context)),
          const SizedBox(height: 16),
          child,
        ],
      ),
    ),
    _ => child,
  };
}

/// 사진 [n]장을 정리하는 동안 볼 광고를 권한다. 금방 끝날 때는 묻지 않는다.
/// 보상형 광고는 미리 보상을 알리고, 직접 골랐을 때만 띄워야 한다(애드몹 정책).
Future<void> offerAd(BuildContext context, int n) async {
  final ads_ = ads, m = ModelScope.read(context);
  if (ads_ == null || n < 100 || m.adFree || !ads_.rewardReady) return;
  final yes = await showDialog<bool>(
    context: context,
    builder: (context) => AskWindow(
      title: tr('기다리는 동안 광고를 볼까요?'),
      actions: [
        SoftButton(onPressed: () => Navigator.pop(context), child: Text(tr('괜찮아요'))),
        FilledButton(onPressed: () => Navigator.pop(context, true), child: Text(tr('광고 보기'))),
      ],
      child: Text(tr('끝까지 보면 24시간 동안 다른 광고가 나오지 않아요.\n보지 않아도 정리는 계속돼요.')),
    ),
  );
  if (yes != true || !context.mounted) return;
  if (!await ads_.reward(context)) return;
  m.earnAdFree();
  if (!context.mounted) return;
  ScaffoldMessenger.of(context)
      .showSnackBar(SnackBar(content: Text(tr('24시간 동안 다른 광고가 나오지 않아요.'))));
}

/// 정리를 마치고 나온 자리에서 부른다. 그동안 30장 넘게 정리했으면 전체 화면 광고를 한 번 띄운다.
Future<void> adAfterTidying(BuildContext context) async {
  final ads_ = ads;
  if (ads_ == null || !context.mounted) return;
  if (ModelScope.read(context).takeAdBreak()) await ads_.full(context);
}
