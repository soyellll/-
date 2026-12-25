import 'package:material_ui/material_ui.dart';

import '../data/tidy_model.dart';

// PDF의 화면처럼 거의 검은 배경, 흰 글씨, 강조는 빨강 하나.
const ink = Color(0xFF0B0C0E);
const panel = Color(0xFF17191D);
const line = Color(0xFF2A2D33);
const dim = Color(0xFF9A9EA6);
const red = Color(0xFFF0685C);

ThemeData buildTheme(String? fontFamily) => ThemeData(
  brightness: Brightness.dark,
  fontFamily: fontFamily,
  scaffoldBackgroundColor: ink,
  colorScheme: const ColorScheme.dark(
    primary: Colors.white,
    onPrimary: ink,
    surface: ink,
    error: red,
    onError: ink,
  ),
  appBarTheme: const AppBarTheme(backgroundColor: ink, scrolledUnderElevation: 0),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(
      minimumSize: const Size.fromHeight(52),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      textStyle: TextStyle(fontFamily: fontFamily, fontSize: 16, fontWeight: FontWeight.w700),
    ),
  ),
  chipTheme: ChipThemeData(
    backgroundColor: ink,
    selectedColor: Colors.white,
    checkmarkColor: ink,
    side: const BorderSide(color: line),
    labelStyle: TextStyle(
      fontFamily: fontFamily,
      color: WidgetStateColor.resolveWith(
        (s) => s.contains(WidgetState.selected) ? ink : Colors.white,
      ),
    ),
  ),
  snackBarTheme: const SnackBarThemeData(
    backgroundColor: panel,
    contentTextStyle: TextStyle(color: Colors.white),
    behavior: SnackBarBehavior.floating,
  ),
);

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
