import 'dart:math' as math;
import 'dart:ui';

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoPageTransitionsBuilder;
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../data/tidy_model.dart';
import 'line_icon.dart';

export 'line_icon.dart';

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

/// Pretendard에는 한자가 없어 일본어는 Pretendard JP를 쓴다. 중국어 한자는 휴대폰 글꼴로 나온다
/// ('Chinese'는 체험판에만 넣는 글꼴이고, 앱에는 없어서 그냥 지나간다).
String get _font => lang == Lang.ja ? 'Pretendard JP' : 'Pretendard';
List<String>? get _more => lang.code == 'zh' ? const ['Chinese'] : null;

// 여기부터의 수치는 같이 만드는 앱들이 함께 쓴다. 기준은 '나의 책장'이다.
// 휴대폰은 작고 촘촘하게, 폭이 640을 넘으면 한 단계 크게 한다. 자간은 글자 크기에 대한 비율(em)이다.

/// 휴대폰과 넓은 화면의 글자.
class Type {
  const Type(this.wide, this.width);

  final bool wide;
  final double width;

  TextStyle call(double phone, double big, FontWeight weight, {double? em, double? height}) {
    final size = wide ? big : phone;
    return TextStyle(
      fontSize: size,
      fontWeight: weight,
      height: height ?? (wide ? 1.45 : 1.6),
      letterSpacing: size * (em ?? (wide ? -0.018 : 0.01)),
      wordSpacing: wide ? 0 : size * 0.04,
    );
  }

  TextStyle get title => call(
    28,
    (width * 0.05).clamp(34, 48),
    FontWeight.w700,
    em: wide ? -0.04 : -0.02,
    height: 1.1,
  );
  TextStyle get lead => call(12, 15, FontWeight.w400);
  TextStyle get body => call(13, 16, FontWeight.w400);

  /// 묶음 제목과 항목 제목.
  TextStyle get heading => call(15, 20, FontWeight.w700, em: wide ? -0.03 : 0, height: 1.3);
  TextStyle get window => call(17, 20, FontWeight.w700, em: wide ? -0.03 : 0, height: 1.3);
  TextStyle get tally => call(12, 14, FontWeight.w500);
  TextStyle get note => call(12, 14, FontWeight.w400);
  TextStyle get foot => call(11, 14, FontWeight.w400);
  TextStyle get button => call(12, 15, FontWeight.w600);

  /// 단추, 입력 칸, 글자 메뉴의 높이.
  double get control => wide ? 44 : 32;
}

extension Sizes on BuildContext {
  bool get wide => MediaQuery.sizeOf(this).width > 640;
  Type get type => Type(wide, MediaQuery.sizeOf(this).width);

  TextStyle get title => type.title;
  TextStyle get heading => type.heading;
  TextStyle get lead => type.lead;
  TextStyle get body => type.body;
  TextStyle get note => type.note;
  TextStyle get tally => type.tally;

  /// 화면 안쪽 아이콘.
  double get icon => wide ? 23 : 18;

  /// 글자 메뉴는 양옆에 누를 자리가 있어, 글자가 화면 끝에서 20에 오려면 이만큼만 비운다.
  double get edge => wide ? 10 : 12;

  double get pageTop => wide ? (MediaQuery.sizeOf(this).width * 0.04).clamp(22, 48) : 20;
  double get between => wide ? 32 : 22;
}

/// 하단 바. 어느 화면에서나 같다.
const barHeight = 52.0, barWidth = 340.0, tabsWidth = 168.0, _barGap = 16.0;

/// 넓은 화면에서 내용을 가운데 960에 모으려고 양옆에 더 비울 폭.
double spare(BuildContext context) =>
    context.wide ? math.max(4, (MediaQuery.sizeOf(context).width - 1000) / 2) : 0;

/// 목록의 조각들을 가운데 폭에 모으고, 끝에는 하단 바에 가리지 않을 만큼 비운다.
List<Widget> column(BuildContext context, List<Widget> slivers) => [
  SliverPadding(
    padding: EdgeInsets.symmetric(horizontal: spare(context)),
    sliver: SliverMainAxisGroup(slivers: slivers),
  ),
  SliverPadding(padding: EdgeInsets.only(bottom: listEnd(context))),
];

/// 하단 바 자리까지 더해 안전 영역에서 116이 된다.
double listEnd(BuildContext context) =>
    MediaQuery.paddingOf(context).bottom + 116 - barHeight - _barGap;

/// 앱바 오른쪽의 글자 메뉴들. 글자는 작아도 앱바 높이만큼 눌린다.
List<Widget> acts(BuildContext context, List<Widget> children) => [
  Theme(
    data: Theme.of(context).copyWith(
      textButtonTheme: TextButtonThemeData(
        style: Theme.of(context).textButtonTheme.style!
            .copyWith(minimumSize: const WidgetStatePropertyAll(Size(36, 44))),
      ),
    ),
    child: Row(mainAxisSize: MainAxisSize.min, children: children),
  ),
  SizedBox(width: context.edge),
];

ThemeData buildTheme(Brightness brightness, Type type) {
  final wide = type.wide;
  final light = brightness == Brightness.light;
  final ink = light ? const Color(0xFF000000) : const Color(0xFFFFFFFF);
  final paper = light ? const Color(0xFFFFFFFF) : const Color(0xFF000000);
  final card = light ? const Color(0xFFF2F2F7) : const Color(0xFF1C1C1E);
  final dim = light ? const Color(0xFF6C6C70) : const Color(0xFF98989F);
  final line = light ? const Color(0xFFE5E5EA) : const Color(0xFF2C2C2E);
  TextStyle own(TextStyle s) => s.copyWith(fontFamily: _font, fontFamilyFallback: _more);
  final button = own(type.button);
  final base = own(type.body).copyWith(color: ink);
  return ThemeData(
    brightness: brightness,
    fontFamily: _font,
    fontFamilyFallback: _more,
    textTheme: TextTheme(bodyLarge: base, bodyMedium: base),
    scaffoldBackgroundColor: paper,
    canvasColor: paper,
    splashFactory: NoSplash.splashFactory,
    highlightColor: ink.withValues(alpha: 0.06),
    iconTheme: IconThemeData(size: wide ? 23 : 18, color: ink),
    actionIconTheme: ActionIconThemeData(
      backButtonIconBuilder: (_) => LineIcon(Ic.back, label: tr('뒤로')),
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
      onSurfaceVariant: dim,
      surfaceContainer: card,
      outline: light ? const Color(0xFFC7C7CC) : const Color(0xFF48484A),
      outlineVariant: line,
      error: ink,
      onError: paper,
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: paper,
      foregroundColor: ink,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      centerTitle: true,
      toolbarHeight: 48,
      titleTextStyle: own(type.heading).copyWith(color: ink),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: Size(44, type.control),
        padding: EdgeInsets.symmetric(horizontal: wide ? 18 : 14, vertical: 4),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        visualDensity: VisualDensity.standard,
        shape: const StadiumBorder(),
        textStyle: button,
        disabledBackgroundColor: card,
        disabledForegroundColor: dim,
      ),
    ),
    // 설정 같은 글자 메뉴.
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: dim,
        minimumSize: Size(36, type.control),
        // 글자 사이가 16, 넓은 화면은 20이 된다.
        padding: EdgeInsets.symmetric(horizontal: wide ? 10 : 8),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        visualDensity: VisualDensity.standard,
        textStyle: button.copyWith(fontWeight: FontWeight.w500),
      ),
    ),
    // 검색, 입력 칸.
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: card,
      isDense: true,
      contentPadding: EdgeInsets.symmetric(horizontal: wide ? 14 : 10, vertical: wide ? 10.4 : 5.6),
      constraints: BoxConstraints(minHeight: type.control),
      suffixIconConstraints: BoxConstraints(minWidth: 36, minHeight: type.control),
      hintStyle: own(type.body).copyWith(color: dim),
      errorStyle: own(type.note).copyWith(color: ink),
      errorMaxLines: 3,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(wide ? 14 : 10),
        borderSide: BorderSide.none,
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: paper,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(24),
        side: BorderSide(color: line, width: 0.5),
      ),
      titleTextStyle: own(type.window).copyWith(color: ink),
      contentTextStyle: own(type.note).copyWith(color: dim),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: paper,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        side: BorderSide(color: line, width: 0.5),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: light ? const Color(0xFF1C1C1E) : const Color(0xFFE5E5EA),
      contentTextStyle: own(type.body).copyWith(color: paper),
      actionTextColor: paper,
      behavior: SnackBarBehavior.floating,
      elevation: 0,
      // 하단 바 위, 안전 영역에서 80.
      insetPadding: const EdgeInsets.fromLTRB(20, 0, 20, 80 - barHeight - _barGap),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(wide ? 20 : 16)),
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
  const Glass({super.key, required this.child});

  final Widget child;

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
          color: context.paper.withValues(alpha: 0.88),
          shape: StadiumBorder(side: BorderSide(color: context.line, width: 0.5)),
          child: child,
        ),
      ),
    ),
  );
}

/// 하단 바의 자리. 안전 영역에서 16, 화면 양옆에서 24씩 띄우고 [width]보다 넓어지지 않는다.
class BarSpot extends StatelessWidget {
  const BarSpot({super.key, this.child, this.last = true, this.width = barWidth});

  /// 없으면 자리만 비워 둔다. 바가 나타나도 목록이 움직이지 않고, 알림도 같은 높이에 뜬다.
  final Widget? child;

  /// 화면 맨 아래에 있는지. 아래에 다른 바가 있으면 그 위에 8만 띄운다.
  final bool last;

  final double width;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      24,
      0,
      24,
      last ? MediaQuery.paddingOf(context).bottom + _barGap : 8,
    ),
    child: Align(
      heightFactor: 1,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: width),
        child: SizedBox(width: double.infinity, height: barHeight, child: child),
      ),
    ),
  );
}

/// 화면 아래의 주요 단추. 하단 바와 같은 자리에 놓인다.
class BottomButton extends StatelessWidget {
  const BottomButton(this.label, this.onTap, {super.key});

  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => BarSpot(
    child: Center(
      child: FilledButton(
        // 보이는 크기는 같고, 손가락이 닿는 자리만 넓다.
        style: FilledButton.styleFrom(tapTargetSize: MaterialTapTargetSize.padded),
        onPressed: onTap,
        child: Text(label),
      ),
    ),
  );
}

/// 보조 단추. 창 안과 넓은 화면에서는 옅은 회색 알약, 휴대폰 본문에서는 밑줄 그은 글자다.
class SoftButton extends StatelessWidget {
  const SoftButton({
    super.key,
    required this.onPressed,
    required this.child,
    this.inWindow = false,
  });

  final VoidCallback? onPressed;
  final Widget child;
  final bool inWindow;

  @override
  Widget build(BuildContext context) => inWindow || context.wide
      ? FilledButton(
          style: FilledButton.styleFrom(
            backgroundColor: context.card,
            foregroundColor: context.ink,
          ),
          onPressed: onPressed,
          child: child,
        )
      : TextButton(
          style: TextButton.styleFrom(
            minimumSize: const Size(44, 32),
            tapTargetSize: MaterialTapTargetSize.padded,
            textStyle: Theme.of(context).textButtonTheme.style!.textStyle!
                .resolve({})!
                .copyWith(
                  fontWeight: FontWeight.w400,
                  decoration: TextDecoration.underline,
                  decorationColor: context.dim,
                ),
          ),
          onPressed: onPressed,
          child: child,
        );
}

/// 화면 아래에 떠 있는 동그란 버튼.
class ToolButton extends StatelessWidget {
  const ToolButton(this.icon, this.label, this.onTap, {super.key});

  final String icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Glass(
    child: IconButton(
      tooltip: label,
      iconSize: 20,
      padding: EdgeInsets.zero,
      style: IconButton.styleFrom(tapTargetSize: MaterialTapTargetSize.shrinkWrap),
      constraints: const BoxConstraints.tightFor(width: 44, height: 44),
      onPressed: onTap,
      icon: LineIcon(icon),
    ),
  );
}

/// 뒤로 가는 화면의 제목과 그 아래 설명.
class PageHead extends StatelessWidget {
  const PageHead(this.title, {super.key, this.sub, this.action});

  final String title;
  final String? sub;

  /// 설명 오른쪽의 글자 메뉴.
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(20, 4, action == null ? 20 : context.edge, 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(header: true, child: Text(title, style: context.title)),
        if (sub != null || action != null)
          Padding(
            padding: EdgeInsets.only(top: action != null ? 0 : (context.wide ? 8 : 6)),
            child: Row(
              children: [
                Expanded(
                  child: Text(sub ?? '', style: context.lead.copyWith(color: context.dim)),
                ),
                ?action,
              ],
            ),
          ),
      ],
    ),
  );
}

/// 묶음 제목. [tail]은 제목에서 8 떨어진 작은 개수다.
class GroupTitle extends StatelessWidget {
  const GroupTitle(this.text, {super.key, this.tail});

  final String text;
  final String? tail;

  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: Wrap(
      spacing: 8,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Text(text, style: context.heading),
        if (tail != null) Text(tail!, style: context.tally.copyWith(color: context.dim)),
      ],
    ),
  );
}

/// 꼭 읽어야 할 말을 담는 안내 상자.
class NoticeBox extends StatelessWidget {
  const NoticeBox(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: context.wide
        ? const EdgeInsets.symmetric(horizontal: 18, vertical: 14)
        : const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
    decoration: BoxDecoration(
      color: context.card,
      borderRadius: BorderRadius.circular(context.wide ? 20 : 16),
    ),
    child: Text(text, style: context.note),
  );
}

/// 목록 한 줄.
class ListRow extends StatelessWidget {
  const ListRow({
    super.key,
    required this.title,
    this.icon,
    this.value,
    this.trailing,
    this.onTap,
    this.last = false,
    this.note,
    this.plain = false,
  });

  final String title;
  final String? icon;
  final String? value;
  final String? trailing;
  final VoidCallback? onTap;
  final bool last;

  /// 제목 아래 작은 글씨.
  final String? note;

  /// 누르는 줄이 아니라 읽기만 하는 줄. 흐리게 하지 않는다.
  final bool plain;

  @override
  Widget build(BuildContext context) {
    final color = onTap == null && !plain ? context.dim : context.ink;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.only(left: 20),
        child: Row(
          children: [
            if (icon != null) ...[
              LineIcon(icon!, size: context.icon, color: color),
              const SizedBox(width: 12),
            ],
            Expanded(
              child: Container(
                constraints: BoxConstraints(minHeight: context.wide ? 54 : 44),
                padding: const EdgeInsets.fromLTRB(0, 8, 20, 8),
                decoration: BoxDecoration(
                  border: last ? null : Border(bottom: BorderSide(color: context.line)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title, style: context.heading.copyWith(color: color)),
                          if (note != null)
                            Padding(
                              padding: EdgeInsets.only(top: context.wide ? 4 : 3),
                              child: Text(note!, style: context.note.copyWith(color: context.dim)),
                            ),
                        ],
                      ),
                    ),
                    if (value != null) ...[
                      const SizedBox(width: 12),
                      Text(value!, style: context.tally.copyWith(color: context.dim)),
                    ],
                    if (trailing != null) ...[
                      const SizedBox(width: 6),
                      LineIcon(trailing!, size: context.wide ? 18 : 15, color: context.faint),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 누른 단추 바로 아래에 펼치는 메뉴. 같은 단추를 다시 누르거나 바깥을 누르면 닫힌다.
/// [button]은 누른 단추의 context다.
Future<T?> dropDown<T>(BuildContext button, List<Widget> Function(BuildContext) rows) {
  final box = button.findRenderObject()! as RenderBox;
  final spot = box.localToGlobal(
    box.size.bottomRight(Offset.zero),
    ancestor: Navigator.of(button).context.findRenderObject(),
  );
  return showGeneralDialog<T>(
    context: button,
    useRootNavigator: false,
    barrierDismissible: true,
    barrierLabel: MaterialLocalizations.of(button).modalBarrierDismissLabel,
    barrierColor: Colors.transparent,
    transitionDuration: Duration.zero,
    pageBuilder: (context, _, _) {
      final screen = MediaQuery.sizeOf(context), safe = MediaQuery.paddingOf(context);
      final corner = BorderRadius.circular(context.wide ? 20 : 16);
      return Stack(
        children: [
          Positioned(
            top: spot.dy + 2,
            right: math.max(20, screen.width - spot.dx),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minWidth: context.wide ? 190 : 150,
                maxWidth: math.min(context.wide ? 340 : 270, screen.width - 40),
                maxHeight: math.max(120, screen.height - spot.dy - safe.bottom - 20),
              ),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: corner,
                  boxShadow: const [
                    BoxShadow(color: Color(0x1F000000), blurRadius: 24, offset: Offset(0, 6)),
                  ],
                ),
                child: Material(
                  color: context.paper,
                  clipBehavior: Clip.antiAlias,
                  shape: RoundedRectangleBorder(
                    borderRadius: corner,
                    side: BorderSide(color: context.line, width: 0.5),
                  ),
                  child: IntrinsicWidth(
                    child: SingleChildScrollView(
                      padding: EdgeInsets.all(context.wide ? 8 : 6),
                      // 메뉴를 연 채로 바뀌는 것(스위치)도 다시 그린다.
                      child: Builder(
                        builder: (context) => Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: rows(context),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      );
    },
  );
}

/// 펼침 메뉴의 한 줄.
class MenuRow extends StatelessWidget {
  const MenuRow(this.title, this.onTap, {super.key, this.icon, this.note, this.tail});

  final String title;
  final VoidCallback onTap;
  final String? icon, note;
  final Widget? tail;

  @override
  Widget build(BuildContext context) => InkWell(
    borderRadius: BorderRadius.circular(context.wide ? 14 : 11),
    onTap: onTap,
    child: ConstrainedBox(
      constraints: BoxConstraints(minHeight: context.wide ? 44 : 38),
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: context.wide ? 14 : 12, vertical: 6),
        child: Row(
          children: [
            if (icon != null) ...[LineIcon(icon!, size: context.icon), const SizedBox(width: 10)],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: context.type(13, 15, FontWeight.w500)),
                  if (note != null)
                    Text(note!, style: context.type.foot.copyWith(color: context.dim)),
                ],
              ),
            ),
            if (tail != null) ...[const SizedBox(width: 12), tail!],
          ],
        ),
      ),
    ),
  );
}

/// 메뉴 안에서 크기를 한 단계씩 바꾸는 줄. 더 바꿀 수 없는 쪽은 흐려진다.
class SizeRow extends StatelessWidget {
  const SizeRow(this.title, {super.key, required this.smaller, required this.bigger});

  final String title;
  final VoidCallback? smaller, bigger;

  @override
  Widget build(BuildContext context) {
    Widget button(String icon, String label, VoidCallback? onTap) => IconButton(
      tooltip: '$title $label',
      padding: EdgeInsets.zero,
      constraints: BoxConstraints.tightFor(width: 40, height: context.wide ? 44 : 38),
      style: IconButton.styleFrom(tapTargetSize: MaterialTapTargetSize.shrinkWrap),
      onPressed: onTap,
      icon: LineIcon(icon, size: context.icon),
    );
    return Padding(
      padding: EdgeInsets.only(left: context.wide ? 14 : 12),
      child: Row(
        children: [
          Expanded(child: Text(title, style: context.type(13, 15, FontWeight.w500))),
          const SizedBox(width: 12),
          button(Ic.minus, tr('작게'), smaller),
          button(Ic.plus, tr('크게'), bigger),
        ],
      ),
    );
  }
}

/// 묻는 창. 단추는 오른쪽 아래에 놓는다.
class AskWindow extends StatelessWidget {
  const AskWindow({super.key, required this.title, required this.child, required this.actions});

  final String title;
  final Widget child;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => Dialog(
    insetPadding: const EdgeInsets.all(20),
    child: ConstrainedBox(
      constraints: BoxConstraints(maxWidth: context.wide ? 440 : 340),
      child: SingleChildScrollView(
        padding: EdgeInsets.all(context.wide ? 24 : 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Semantics(header: true, child: Text(title, style: context.type.window)),
            SizedBox(height: context.wide ? 16 : 10),
            DefaultTextStyle.merge(
              style: context.note.copyWith(color: context.dim),
              child: child,
            ),
            const SizedBox(height: 12),
            Wrap(
              alignment: WrapAlignment.end,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 8,
              children: actions,
            ),
          ],
        ),
      ),
    ),
  );
}
