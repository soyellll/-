import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'home_screen.dart';
import 'style.dart';

class TidyApp extends StatefulWidget {
  const TidyApp({super.key, required this.model, this.navigatorKey});

  final TidyModel model;
  final GlobalKey<NavigatorState>? navigatorKey;

  @override
  State<TidyApp> createState() => _TidyAppState();
}

class _TidyAppState extends State<TidyApp> {
  // 다른 앱에서 사진을 찍거나 지우고 돌아오면 목록을 새로 맞춘다.
  late final _lifecycle = AppLifecycleListener(onResume: _onResume);

  Future<void> _onResume() async {
    widget.model.access == GalleryAccess.denied
        ? await widget.model.start()
        : await widget.model.refresh();
  }

  @override
  void initState() {
    super.initState();
    _lifecycle;
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ModelScope(
    model: widget.model,
    child: MaterialApp(
      title: '사진정리',
      debugShowCheckedModeBanner: false,
      navigatorKey: widget.navigatorKey,
      // 앱바가 없는 화면에서도 상태 표시줄 글자가 보이게 한다.
      builder: (context, child) => AnnotatedRegion(
        value: Theme.of(context).brightness == Brightness.dark
            ? SystemUiOverlayStyle.light
            : SystemUiOverlayStyle.dark,
        child: child!,
      ),
      // 휴대폰의 라이트·다크 설정을 따른다.
      theme: buildTheme(Brightness.light),
      darkTheme: buildTheme(Brightness.dark),
      home: const HomeScreen(),
    ),
  );
}
