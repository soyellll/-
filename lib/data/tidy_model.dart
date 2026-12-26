import 'dart:async';

import 'package:flutter/foundation.dart';

import '../core/classifier.dart';
import '../core/duplicates.dart';
import '../core/models.dart';
import 'gallery.dart';
import 'store.dart';

enum ScanRange {
  recent('최근 300장'),
  thisYear('올해 사진'),
  all('전체');

  const ScanRange(this.label);
  final String label;
}

class TrashResult {
  const TrashResult(this.ids, this.bytes);
  final Set<String> ids;

  /// 용량을 모르면 null.
  final int? bytes;
}

/// 앱 전체 상태. 화면은 이것만 보고 그린다.
class TidyModel extends ChangeNotifier {
  TidyModel({
    required this.gallery,
    required this.analyzer,
    required this.store,
    DateTime Function()? now,
  }) : _now = now ?? DateTime.now;

  final Gallery gallery;
  final Analyzer analyzer;
  final Store store;
  final DateTime Function() _now;

  GalleryAccess? access;
  bool loading = true;

  /// 최신순.
  List<PhotoItem> items = [];
  Map<String, PhotoItem> _byId = {};
  Map<String, Analysis> _analyses = {};
  Map<String, PhotoCategory> _moved = {};
  Set<String> _kept = {};
  List<DuplicateGroup> _groups = [];

  /// 지울 목록. 시스템 확인 창을 통과하기 전에는 아무것도 지우지 않는다.
  final marked = <String>{};

  /// 정리할 때 전체 화면 애니메이션을 보여줄지. 끄면 진행 막대만 나온다.
  bool animate = true;

  Future<void> setAnimate(bool on) async {
    animate = on;
    notifyListeners();
    await store.saveAnimate(on);
  }

  bool scanning = false;
  bool _stop = false;
  int scanDone = 0;
  int scanTotal = 0;

  // ---- 불러오기 ----

  Future<void> start() async {
    access = await gallery.requestAccess();
    if (access != GalleryAccess.denied) {
      _analyses = await store.loadAnalyses();
      final (moved, kept) = await store.loadChoices();
      _moved = moved;
      _kept = kept;
      animate = await store.loadAnimate();
      await _reload();
    }
    loading = false;
    notifyListeners();
  }

  /// 시스템 삭제·복구 창이 떠 있는 동안. 창이 닫히며 생기는 복귀 이벤트와
  /// 삭제 결과 처리가 겹치지 않게 한다.
  bool _asking = false;

  /// 다른 앱에서 사진을 찍거나 지우고 돌아왔을 때 목록을 맞춘다.
  Future<void> refresh() async {
    if (loading || scanning || _asking || access == GalleryAccess.denied) return;
    await _reload();
    notifyListeners();
  }

  Future<void> _reload() async {
    items = await gallery.load();
    _byId = {for (final p in items) p.id: p};
    marked.removeWhere((id) => !_byId.containsKey(id));
    // 일부 사진만 허용한 상태에서는 안 보이는 사진이 지워진 게 아니므로 기록을 남긴다.
    if (access == GalleryAccess.full) {
      final before = _analyses.length;
      _analyses.removeWhere((id, _) => !_byId.containsKey(id));
      if (_analyses.length != before) {
        // 분석 중에도 삭제·복구를 할 수 있어 파일 쓰기가 겹치지 않게 줄을 세운다.
        _writes = _writes.then((_) => store.rewrite([..._analyses.values]));
        await _writes;
      }
    }
    await _regroup();
  }

  // ---- 분석 ----

  List<PhotoItem> _inRange(ScanRange r) => switch (r) {
    ScanRange.recent => items.take(300).toList(),
    ScanRange.thisYear => items.where((p) => p.createdAt.year == _now().year).toList(),
    ScanRange.all => items,
  };

  bool _isAnalyzed(PhotoItem p) => _analyses[p.id]?.isFreshFor(p) ?? false;

  int countIn(ScanRange r) => _inRange(r).length;
  List<PhotoItem> pendingItems(ScanRange r) => _inRange(r).where((p) => !_isAnalyzed(p)).toList();
  int pendingIn(ScanRange r) => _inRange(r).where((p) => !_isAnalyzed(p)).length;

  Future<void> scan(ScanRange range) async {
    if (scanning) return;
    final queue = pendingItems(range);
    scanning = true;
    _stop = false;
    scanDone = 0;
    scanTotal = queue.length;
    notifyListeners();

    var next = 0;
    final sinceNotice = Stopwatch()..start();
    final unsaved = <Analysis>[];
    Future<void> flush() async {
      if (unsaved.isEmpty) return;
      final batch = [...unsaved];
      unsaved.clear();
      _writes = _writes.then((_) => store.append(batch));
      await _writes;
    }

    Future<void> worker() async {
      while (!_stop && next < queue.length) {
        final p = queue[next++];
        final a = await _analyze(p);
        if (a != null) {
          _analyses[p.id] = a;
          unsaved.add(a);
        }
        scanDone++;
        // 사진마다 화면을 다시 그리면 느려져서 가끔만 알린다.
        if (sinceNotice.elapsedMilliseconds >= 200) {
          sinceNotice.reset();
          notifyListeners();
        }
        if (unsaved.length >= 50) await flush();
      }
    }

    try {
      await Future.wait([for (var i = 0; i < 3; i++) worker()]);
      await flush();
      await _regroup();
    } finally {
      scanning = false;
      notifyListeners();
    }
  }

  Future<void> _writes = Future.value();

  void stopScan() => _stop = true;

  /// 한 장이 실패해도 전체 정리는 계속한다. 실패한 사진은 저장하지 않아
  /// 다음 번에 다시 시도한다.
  Future<Analysis?> _analyze(PhotoItem p) async {
    try {
      final bytes = await gallery.bytesOf(p.id);
      final signals = p.isVideo ? const Signals() : await analyzer.read(p);
      if (!p.isVideo && signals.metrics == null) return null;
      return classify(p, signals, bytes: bytes);
    } catch (e) {
      debugPrint('분석 실패 ${p.id}: $e');
      return null;
    }
  }

  Future<void> _regroup() async {
    final input = [
      for (final p in items)
        if (_analyses[p.id] case final a?) (p, a),
    ];
    _groups = input.length < 500 ? findDuplicates(input) : await compute(findDuplicates, input);
  }

  // ---- 결과 ----

  bool get hasResults => items.any((p) => _analyses.containsKey(p.id));
  PhotoItem? item(String id) => _byId[id];
  Analysis? analysis(String id) => _analyses[id];
  int bytesOf(String id) => _analyses[id]?.bytes ?? 0;

  /// 아직 분석하지 않아 용량을 모르는 사진이 섞여 있으면 null.
  int? knownBytes(Iterable<String> ids) =>
      ids.every(_analyses.containsKey) ? bytesOfAll(ids) : null;
  int bytesOfAll(Iterable<String> ids) => ids.fold(0, (s, id) => s + bytesOf(id));

  int get analyzedCount => items.where((p) => _analyses.containsKey(p.id)).length;

  PhotoCategory? categoryOf(String id) => _moved[id] ?? _analyses[id]?.category;

  List<String> inCategory(PhotoCategory c, {ShotKind? shot}) {
    final ids = [
      for (final p in items)
        if (categoryOf(p.id) == c && (shot == null || _analyses[p.id]?.shotKind == shot)) p.id,
    ];
    if (c == PhotoCategory.video) {
      ids.sort((a, b) => bytesOf(b).compareTo(bytesOf(a)));
    }
    return ids;
  }

  Map<PhotoCategory, List<String>> get categories {
    final out = {for (final c in PhotoCategory.values) c: <String>[]};
    for (final p in items) {
      final c = categoryOf(p.id);
      if (c != null) out[c]!.add(p.id);
    }
    return out..removeWhere((_, ids) => ids.isEmpty);
  }

  /// 내가 "남기기"를 누른 사진은 빼고 보여준다.
  List<DuplicateGroup> get duplicates => [
    for (final g in _groups)
      if (_byId.containsKey(g.keep))
        if ({
              for (final e in g.extras.entries)
                if (_byId.containsKey(e.key) && !_kept.contains(e.key)) e.key: e.value,
            }
            case final extras when extras.isNotEmpty)
          DuplicateGroup(keep: g.keep, extras: extras),
  ];

  Map<JunkReason, List<String>> get junk {
    final out = <JunkReason, List<String>>{};
    for (final p in items) {
      final reason = _analyses[p.id]?.junk;
      if (reason == null || p.isFavorite || _kept.contains(p.id)) continue;
      if (!isJunkDue(p, reason, _now())) continue;
      (out[reason] ??= []).add(p.id);
    }
    return out;
  }

  // ---- 내 선택 ----

  void toggle(String id) {
    if (!marked.remove(id)) marked.add(id);
    notifyListeners();
  }

  void mark(Iterable<String> ids) {
    marked.addAll(ids);
    notifyListeners();
  }

  void unmark(Iterable<String> ids) {
    marked.removeAll(ids.toList());
    notifyListeners();
  }

  Future<void> move(String id, PhotoCategory to) async {
    _moved[id] = to;
    notifyListeners();
    await store.saveChoices(_moved, _kept);
  }

  /// 앞으로 중복·삭제 후보로 내지 않는다.
  Future<void> keep(Iterable<String> ids) async {
    _kept.addAll(ids);
    marked.removeAll(ids.toList());
    notifyListeners();
    await store.saveChoices(_moved, _kept);
  }

  /// 지울 목록에 비슷한 사진이 한 장도 남지 않고 전부 들어간 묶음 수.
  int get fullyMarkedGroups => _groups.where((g) {
    final alive = g.ids.where(_byId.containsKey);
    return alive.length > 1 && alive.every(marked.contains);
  }).length;

  // ---- 삭제 ----

  /// [ids]를 휴지통으로 보낸다. 실제로 지워진 것만 목록에서 뺀다.
  Future<TrashResult> trash(List<String> ids) async {
    if (_asking) return const TrashResult({}, 0);
    _asking = true;
    final Set<String> gone;
    try {
      gone = await gallery.trash(ids);
    } finally {
      _asking = false;
    }
    final result = TrashResult(gone, knownBytes(gone));
    if (gone.isNotEmpty) {
      items = [
        for (final p in items)
          if (!gone.contains(p.id)) p,
      ];
      gone.forEach(_byId.remove);
      marked.removeAll(gone);
      // 남긴 한 장이 지워졌을 수 있으니 묶음을 다시 계산한다.
      await _regroup();
      notifyListeners();
    }
    return result;
  }

  Future<int> restore(Set<String> ids) async {
    if (_asking) return 0;
    _asking = true;
    final Set<String> back;
    try {
      back = await gallery.restore(ids.toList());
    } finally {
      _asking = false;
    }
    if (back.isNotEmpty) {
      await _reload();
      notifyListeners();
    }
    return back.length;
  }

  Future<Uint8List?> thumbnail(String id, int size) => gallery.thumbnail(id, size);

  @override
  void dispose() {
    analyzer.close();
    super.dispose();
  }
}
