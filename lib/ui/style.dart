import 'dart:ui';

import 'package:cupertino_ui/cupertino_ui.dart'
    show CupertinoIcons, CupertinoPageTransitionsBuilder;
import 'package:material_ui/material_ui.dart';

import '../data/tidy_model.dart';

/// 흑백만 쓴다. 색은 사진에서만 나온다. 라이트·다크에 따라 값이 뒤집힌다.
extension Tones on BuildContext {
  ColorScheme get _c => Theme.of(this).colorScheme;

  Color get paper => _c.surface;
  Color get card => _c.surfaceContainer;
  Color get line => _c.outlineVariant;
  Color get faint => _c.outline;
  Color get dim => _c.onSurfaceVariant;
  Color get ink => _c.onSurface;
}

const _font = 'Pretendard';

// iOS의 글자 크기·굵기 단계를 따른다.
const largeTitle = TextStyle(
  fontSize: 34,
  height: 1.2,
  fontWeight: FontWeight.w700,
  letterSpacing: -0.6,
);
const sectionTitle = TextStyle(
  fontSize: 22,
  height: 1.25,
  fontWeight: FontWeight.w700,
  letterSpacing: -0.4,
);
const body = TextStyle(fontSize: 17, height: 1.3, letterSpacing: -0.3);
const note = TextStyle(fontSize: 13, height: 1.4);

ThemeData buildTheme(Brightness brightness) {
  final light = brightness == Brightness.light;
  final ink = light ? const Color(0xFF000000) : const Color(0xFFFFFFFF);
  final paper = light ? const Color(0xFFFFFFFF) : const Color(0xFF000000);
  final card = light ? const Color(0xFFF2F2F7) : const Color(0xFF1C1C1E);
  final button = const TextStyle(
    fontFamily: _font,
    fontSize: 17,
    fontWeight: FontWeight.w600,
    letterSpacing: -0.3,
  );
  return ThemeData(
    brightness: brightness,
    fontFamily: _font,
    scaffoldBackgroundColor: paper,
    canvasColor: paper,
    splashFactory: NoSplash.splashFactory,
    highlightColor: ink.withValues(alpha: 0.06),
    actionIconTheme: ActionIconThemeData(
      backButtonIconBuilder: (_) => const Icon(CupertinoIcons.chevron_back, semanticLabel: '뒤로'),
    ),
    pageTransitionsTheme: PageTransitionsTheme(
      builders: {for (final p in TargetPlatform.values) p: const CupertinoPageTransitionsBuilder()},
    ),
    colorScheme: (light ? const ColorScheme.light() : const ColorScheme.dark()).copyWith(
      primary: ink,
      onPrimary: paper,
      secondary: ink,
      onSecondary: paper,
      surface: paper,
      onSurface: ink,
      onSurfaceVariant: light ? const Color(0xFF6C6C70) : const Color(0xFF98989F),
      surfaceContainer: card,
      outline: light ? const Color(0xFFC7C7CC) : const Color(0xFF48484A),
      outlineVariant: light ? const Color(0xFFE5E5EA) : const Color(0xFF2C2C2E),
      error: ink,
      onError: paper,
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: paper,
      foregroundColor: ink,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      centerTitle: true,
      titleTextStyle: button.copyWith(color: ink),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(50),
        shape: const StadiumBorder(),
        textStyle: button,
        disabledBackgroundColor: card,
        disabledForegroundColor: light ? const Color(0xFF6C6C70) : const Color(0xFF98989F),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: ink, textStyle: button.copyWith(fontSize: 15)),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: light ? paper : card,
      surfaceTintColor: Colors.transparent,
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: light ? const Color(0xFF1C1C1E) : const Color(0xFFE5E5EA),
      contentTextStyle: TextStyle(fontFamily: _font, fontSize: 15, color: paper),
      actionTextColor: paper,
      behavior: SnackBarBehavior.floating,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
  );
}

class ModelScope extends InheritedNotifier<TidyModel> {
  const ModelScope({super.key, required TidyModel model, required super.child})
    : super(notifier: model);

  static TidyModel of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ModelScope>()!.notifier!;

  /// 다시 그리기를 걸지 않고 읽기만 한다.
  static TidyModel read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<ModelScope>()!.notifier!;
}

String count(int n) {
  final s = n.toString();
  return s.replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]},');
}

String size(int bytes) {
  if (bytes >= 1 << 30) return '${(bytes / (1 << 30)).toStringAsFixed(1)}GB';
  if (bytes >= 1 << 20) return '${(bytes / (1 << 20)).toStringAsFixed(1)}MB';
  return '${(bytes / 1024).ceil()}KB';
}

/// 평소에는 화면을 꽉 채우고, 글자를 키워 내용이 넘치면 스크롤된다.
class FillScroll extends StatelessWidget {
  const FillScroll({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) =>
      CustomScrollView(slivers: [SliverFillRemaining(hasScrollBody: false, child: child)]);
}

/// 뒤가 비치는 떠 있는 알약. 탭과 도구 막대가 쓴다.
class Glass extends StatelessWidget {
  const Glass({super.key, required this.child, this.onTap});

  final Widget child;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const ShapeDecoration(
      shape: StadiumBorder(),
      shadows: [BoxShadow(color: Color(0x1F000000), blurRadius: 24, offset: Offset(0, 6))],
    ),
    child: ClipPath(
      clipper: const ShapeBorderClipper(shape: StadiumBorder()),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
        child: Material(
          color: context.paper.withValues(alpha: 0.78),
          shape: StadiumBorder(side: BorderSide(color: context.line, width: 0.5)),
          child: onTap == null ? child : InkWell(onTap: onTap, child: child),
        ),
      ),
    ),
  );
}

/// 설정 앱 같은 목록 한 줄.
class ListRow extends StatelessWidget {
  const ListRow({
    super.key,
    required this.title,
    this.icon,
    this.value,
    this.trailing,
    this.onTap,
    this.last = false,
  });

  final String title;
  final IconData? icon;
  final String? value;
  final IconData? trailing;
  final VoidCallback? onTap;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final color = onTap == null ? context.dim : context.ink;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.only(left: 20),
        child: Row(
          children: [
            if (icon != null) ...[Icon(icon, size: 24, color: color), const SizedBox(width: 14)],
            Expanded(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  border: last ? null : Border(bottom: BorderSide(color: context.line)),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(0, 14, 16, 14),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(title, style: body.copyWith(color: color)),
                      ),
                      if (value != null) Text(value!, style: body.copyWith(color: context.dim)),
                      if (trailing != null) ...[
                        const SizedBox(width: 6),
                        Icon(trailing, size: 17, color: context.faint),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
