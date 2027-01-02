import 'package:material_ui/material_ui.dart';

import 'style.dart';

/// 광고가 놓이는 자리.
enum AdSpot {
  /// 정리 화면 아래의 긴 띠.
  banner(Size(320, 50)),

  /// 사진을 정리하는 동안 기다리는 화면의 큰 네모.
  waiting(Size(300, 250));

  const AdSpot(this.size);

  final Size size;
}

/// 광고를 그리는 것. 없으면 자리도 만들지 않는다.
/// 지금은 체험판만 견본을 넣어 두고, 휴대폰 앱에는 아직 광고가 없다.
Widget Function(BuildContext, AdSpot)? adView;

/// 정해진 크기의 광고 한 칸. 크기를 미리 잡아 두어 광고가 늦게 떠도 화면이 밀리지 않는다.
class AdBox extends StatelessWidget {
  const AdBox(this.spot, {super.key});

  final AdSpot spot;

  @override
  Widget build(BuildContext context) => switch (adView) {
    null => const SizedBox.shrink(),
    final view => Center(
      heightFactor: 1,
      child: SizedBox.fromSize(size: spot.size, child: view(context, spot)),
    ),
  };
}

/// 하단 바 위에 띠 광고를 얹는다. 잘못 눌리지 않게 바와 띄우고, 사진을 가리지 않게 바탕을 칠한다.
class AdShelf extends StatelessWidget {
  const AdShelf({super.key, required this.show, required this.child});

  final bool show;
  final Widget child;

  @override
  Widget build(BuildContext context) => !show || adView == null
      ? child
      : ColoredBox(
          color: context.paper,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(height: 8),
              const AdBox(AdSpot.banner),
              const SizedBox(height: 16),
              child,
            ],
          ),
        );
}
