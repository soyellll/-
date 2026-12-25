import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import 'data/device_analyzer.dart';
import 'data/device_gallery.dart';
import 'data/store.dart';
import 'data/tidy_model.dart';
import 'ui/app.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  final gallery = DeviceGallery();
  final model = TidyModel(
    gallery: gallery,
    analyzer: DeviceAnalyzer(gallery),
    store: Store(await getApplicationSupportDirectory()),
  );
  runApp(TidyApp(model: model));
  await model.start();
}
