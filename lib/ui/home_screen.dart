import 'package:material_ui/material_ui.dart';

import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'result_view.dart';
import 'scan_screen.dart';
import 'style.dart';
import 'scan_art.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    if (m.loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (m.access == GalleryAccess.denied) return const _Denied();
    if (m.items.isEmpty) return const _Empty();
    // 분석 중에는 스캔 화면이 위에 있으므로 결과 화면을 미리 그리지 않는다.
    return m.hasResults && !m.scanning ? const ResultView() : const _Start();
  }
}

class _Denied extends StatelessWidget {
  const _Denied();

  @override
  Widget build(BuildContext context) => _Message(
    title: '사진 접근이 꺼져 있어요',
    body: '설정에서 사진 접근을 "모두 허용"으로 바꾸면 정리를 시작할 수 있어요. 사진은 기기 밖으로 나가지 않아요.',
    action: FilledButton(
      onPressed: ModelScope.read(context).gallery.openSettings,
      child: const Text('설정 열기'),
    ),
  );
}

class _Empty extends StatelessWidget {
  const _Empty();

  @override
  Widget build(BuildContext context) => _Message(
    title: '정리할 사진이 없어요',
    body: '일부 사진만 허용했다면 설정에서 "모두 허용"으로 바꿔 주세요.',
    action: FilledButton(
      onPressed: ModelScope.read(context).gallery.openSettings,
      child: const Text('설정 열기'),
    ),
  );
}

class _Message extends StatelessWidget {
  const _Message({required this.title, required this.body, required this.action});

  final String title, body;
  final Widget action;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: FillScroll(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.end,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600)),
              const SizedBox(height: 12),
              Text(body, style: const TextStyle(color: dim, fontSize: 16, height: 1.5)),
              const SizedBox(height: 28),
              action,
            ],
          ),
        ),
      ),
    ),
  );
}

class _Start extends StatelessWidget {
  const _Start();

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    return Scaffold(
      body: SafeArea(
        child: FillScroll(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.fromLTRB(24, 28, 24, 0),
                child: Text('사진정리', style: heading),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: ScanArt(
                    ids: const Stream.empty(),
                    seedIds: [for (final p in m.items.take(60)) p.id],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 0, 24, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${count(m.items.length)}장', style: figure),
                    const Text('갤러리에 있는 사진과 동영상', style: TextStyle(color: dim)),
                  ],
                ),
              ),
              const Padding(padding: EdgeInsets.fromLTRB(24, 0, 24, 20), child: RangePicker()),
            ],
          ),
        ),
      ),
    );
  }
}

/// 분석할 범위를 고르고 시작한다. 처음에는 300장만 해보도록 기본값을 둔다.
class RangePicker extends StatefulWidget {
  const RangePicker({super.key});

  @override
  State<RangePicker> createState() => _RangePickerState();
}

class _RangePickerState extends State<RangePicker> {
  late ScanRange _range = _firstPending();

  ScanRange _firstPending() {
    final m = ModelScope.read(context);
    return ScanRange.values.firstWhere((r) => m.pendingIn(r) > 0, orElse: () => ScanRange.recent);
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final pending = m.pendingIn(_range);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final r in ScanRange.values)
          Semantics(
            inMutuallyExclusiveGroup: true,
            checked: r == _range,
            child: InkWell(
              onTap: () => setState(() => _range = r),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 14),
                child: Row(
                  children: [
                    Icon(
                      r == _range ? Icons.radio_button_checked : Icons.radio_button_off,
                      color: r == _range ? ink : faint,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Text(
                        r.label,
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                      ),
                    ),
                    Text(
                      m.pendingIn(r) == 0 ? '분석 완료' : '${count(m.pendingIn(r))}장 분석',
                      style: const TextStyle(color: dim),
                    ),
                  ],
                ),
              ),
            ),
          ),
        const SizedBox(height: 8),
        FilledButton(
          onPressed: pending == 0
              ? null
              : () {
                  final nav = Navigator.of(context)..popUntil((r) => r.isFirst);
                  nav.push(MaterialPageRoute<void>(builder: (_) => ScanScreen(range: _range)));
                },
          child: Text(pending == 0 ? '새로 분석할 사진이 없어요' : '정리 시작'),
        ),
        const SizedBox(height: 10),
        const Text(
          '분석만 하고 아무것도 지우지 않아요.\n사진은 기기 밖으로 나가지 않아요.',
          textAlign: TextAlign.center,
          style: TextStyle(color: dim, fontSize: 13),
        ),
      ],
    );
  }
}
