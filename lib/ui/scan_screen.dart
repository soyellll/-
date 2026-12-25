import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../data/tidy_model.dart';
import 'style.dart';
import 'dot_disk.dart';

class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key, required this.range});

  final ScanRange range;

  @override
  State<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends State<ScanScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _run());
  }

  Future<void> _run() async {
    final model = ModelScope.read(context);
    final nav = Navigator.of(context);
    // 화면이 꺼지면 분석이 멈추므로 켜 둔다. 실패해도 분석에는 지장이 없다.
    unawaited(WakelockPlus.enable().catchError((_) {}));
    try {
      await model.scan(widget.range);
    } finally {
      unawaited(WakelockPlus.disable().catchError((_) {}));
    }
    if (mounted) nav.pop();
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final progress = m.scanTotal == 0 ? 0.0 : m.scanDone / m.scanTotal;
    return PopScope(
      canPop: !m.scanning,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) m.stopScan();
      },
      child: Scaffold(
        body: SafeArea(
          child: FillScroll(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.fromLTRB(24, 28, 24, 0),
                  child: Text('사진 읽는 중', style: heading),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: DotDisk(ids: m.scanned),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 0, 24, 18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${(progress * 100).floor()}%', style: figure),
                      Text(
                        '전체 ${count(m.scanTotal)}장 중 ${count(m.scanDone)}장',
                        style: const TextStyle(color: dim),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 0, 20, 20),
                  child: Column(
                    children: [
                      LinearProgressIndicator(value: progress, minHeight: 3, backgroundColor: line),
                      const SizedBox(height: 14),
                      const Text(
                        '앱을 켜 둔 상태에서 진행돼요. 멈춰도 여기까지는 저장돼요.',
                        style: TextStyle(color: dim, fontSize: 13),
                      ),
                      TextButton(onPressed: m.stopScan, child: const Text('여기까지만 하기')),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
