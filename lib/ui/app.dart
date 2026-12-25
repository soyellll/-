import 'package:material_ui/material_ui.dart';

import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'home_screen.dart';
import 'style.dart';

class TidyApp extends StatefulWidget {
  const TidyApp({super.key, required this.model, this.fontFamily});

  final TidyModel model;
  final String? fontFamily;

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
      theme: buildTheme(widget.fontFamily),
      home: const HomeScreen(),
    ),
  );
}
