import 'dart:async';

import 'package:wakelock_plus/wakelock_plus.dart';

import '../data/tidy_model.dart';

/// 화면을 켜 둔 채 분석한다. 화면이 꺼지면 분석이 멈추기 때문이다.
Future<void> scanAwake(TidyModel model, ScanRange range) async {
  // 켜 두기에 실패해도 분석에는 지장이 없다.
  unawaited(WakelockPlus.enable().catchError((_) {}));
  try {
    await model.scan(range);
  } finally {
    unawaited(WakelockPlus.disable().catchError((_) {}));
  }
}
