import 'package:material_ui/material_ui.dart';

import '../data/tidy_model.dart';

// 흰 바탕에 검정과 회색만 쓴다. 색은 사진에서만 나온다.
const paper = Color(0xFFFFFFFF);
const card = Color(0xFFF6F6F6);
const line = Color(0xFFE6E6E6);
const faint = Color(0xFFC4C4C4);
const dim = Color(0xFF6E6E6E);
const ink = Color(0xFF111111);

const _font = 'Pretendard';

/// 화면 맨 위의 큰 숫자.
const figure = TextStyle(
  fontSize: 64,
  height: 1.05,
  fontWeight: FontWeight.w300,
  letterSpacing: -2.5,
);
const heading = TextStyle(fontSize: 26, height: 1.25, fontWeight: FontWeight.w600);

ThemeData buildTheme() {
  const button = TextStyle(fontFamily: _font, fontSize: 16, fontWeight: FontWeight.w600);
  return ThemeData(
    brightness: Brightness.light,
    fontFamily: _font,
    scaffoldBackgroundColor: paper,
    canvasColor: paper,
    colorScheme: const ColorScheme.light(
      primary: ink,
      onPrimary: paper,
      secondary: ink,
      onSecondary: paper,
      surface: paper,
      onSurface: ink,
      error: ink,
      onError: paper,
      outline: line,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: paper,
      foregroundColor: ink,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontFamily: _font,
        fontSize: 18,
        fontWeight: FontWeight.w600,
        color: ink,
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(56),
        shape: const StadiumBorder(),
        textStyle: button,
        disabledBackgroundColor: line,
        disabledForegroundColor: dim,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(56),
        shape: const StadiumBorder(),
        side: const BorderSide(color: line),
        foregroundColor: ink,
        textStyle: button,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: ink, textStyle: button.copyWith(fontSize: 14)),
    ),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: ink,
      contentTextStyle: TextStyle(fontFamily: _font, color: paper),
      behavior: SnackBarBehavior.floating,
      shape: StadiumBorder(),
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
