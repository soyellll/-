import 'dart:async';

import 'package:flutter/foundation.dart';

import '../core/album_book.dart';
import '../core/classifier.dart';
import '../core/duplicates.dart';
import '../core/history.dart';
import '../core/lang.dart';
import '../core/models.dart';
import '../core/trips.dart';
import 'gallery.dart';
import 'store.dart';

enum ScanRange {
  recent('최근 300장'),
  thisYear('올해 사진'),
  all('전체');

  const ScanRange(this._ko);
  final String _ko;
  String get label => tr(_ko);
}

class TrashResult {
  const TrashResult(this.ids, this.bytes);
  final Set<String> ids;

  /// 용량을 모르면 null.
  final int? bytes;
}

List<Trip> _findTrips((Lang, List<Spot>, Cities, List<(double, double)>) input) {
  // 다른 아이솔레이트에서 돌아 언어를 따로 받는다.
  lang = input.$1;
  return findTrips(input.$2, input.$3, routine: input.$4);
}

/// 앱 전체 상태. 화면은 이것만 보고 그린다.
class TidyModel extends ChangeNotifier {
  TidyModel({
    required this.gallery,
    required this.analyzer,
    required this.store,
    Future<Cities> Function()? cities,
    DateTime Function()? now,
  }) : _now = now ?? DateTime.now,
       _loadCities = cities;

  final Gallery gallery;
  final Analyzer analyzer;
  final Store store;
  final DateTime Function() _now;
  final Future<Cities> Function()? _loadCities;
  Cities? _cities;

  GalleryAccess? access;
  bool loading = true;

  /// 최신순.
  List<PhotoItem> items = [];
  Map<String, PhotoItem> _byId = {};
  Map<String, Analysis> _analyses = {};
  Map<String, PhotoCategory> _moved = {};
  Set<String> _kept = {};
  List<DuplicateGroup> _groups = [];
  AlbumBook _book = AlbumBook();
  final _spots = <String, Spot>{};

  /// 자동으로 묶은 여행과, 거기에 내가 고친 것을 덮어쓴 여행.
  List<Trip> _autoTrips = [], _trips = [];

  Map<String, Verdict> _verdicts = {};

  /// 검색용으로 띄어쓰기를 없앤 글자.
  Map<String, String> _texts = {};

  /// 정리·삭제·되돌리기·앨범 만들기 기록. 최신순.
  List<HistoryEntry> history = [];

  /// 지울 목록. 시스템 확인 창을 통과하기 전에는 아무것도 지우지 않는다.
  final marked = <String>{};

  bool scanning = false;
  bool _stop = false;
  int scanDone = 0;
  int scanTotal = 0;

  // ---- 불러오기 ----

  bool _starting = false;

  Future<void> start() async {
    if (_starting) return;
    _starting = true;
    try {
      access = await gallery.requestAccess();
      if (access != GalleryAccess.denied) {
        _analyses = await store.loadAnalyses();
        final (moved, kept) = await store.loadChoices();
        _moved = moved;
        _kept = kept;
        _book = await store.loadBook();
        _verdicts = await store.loadVerdicts();
        _texts = (await store.loadTexts()).map((id, t) => MapEntry(id, _plain(t)));
        history = (await store.loadHistory()).reversed.toList();
        await _reload();
      }
    } finally {
      // 목록을 못 읽었어도 빈 화면에 갇히지 않는다. 앱에 돌아올 때 다시 읽는다.
      _starting = false;
      loading = false;
      notifyListeners();
    }
  }

  /// 시스템 삭제·복구 창이 떠 있는 동안. 창이 닫히며 생기는 복귀 이벤트와
  /// 삭제 결과 처리가 겹치지 않게 한다.
  bool _asking = false;

  /// 정리하는 동안 앱에 돌아온 적이 있어, 정리가 끝나면 목록을 다시 읽어야 하는지.
  bool _missed = false;

  /// 다른 앱에서 사진을 찍거나 지우고, 또는 설정에서 권한을 바꾸고 돌아왔을 때 맞춘다.
  /// 여기서 권한을 다시 묻지는 않는다. 묻는 창이 닫히는 것도 '돌아온 것'이라 끝없이 되풀이된다.
  Future<void> refresh() async {
    if (scanning) _missed = true;
    if (loading || scanning || _asking || _starting) return;
    final now = await gallery.checkAccess();
    if (access == null || access == GalleryAccess.denied) {
      if (now != GalleryAccess.denied) await start();
      return;
    }
    if (scanning || _asking) return;
    access = now;
    if (now != GalleryAccess.denied) await _reload();
    notifyListeners();
  }

  /// 이번에 지운 사진의 분석 기록. 되돌리면 다시 분석하지 않고 그대로 쓴다.
  final _trashed = <String, (Analysis, String?)>{};

  Future<void> _reload() async {
    items = await gallery.load();
    _byId = {for (final p in items) p.id: p};
    marked.removeWhere((id) => !_byId.containsKey(id));
    // 일부 사진만 허용한 상태에서는 안 보이는 사진이 지워진 게 아니므로 기록을 남긴다.
    // 한 장도 없다고 나오면 갤러리가 아직 준비되지 않은 것일 수 있어 그때도 남긴다.
    if (access == GalleryAccess.full && items.isNotEmpty) {
      final before = _analyses.length;
      _analyses.removeWhere((id, _) => !_byId.containsKey(id));
      if (_analyses.length != before) {
        _texts.removeWhere((id, _) => !_byId.containsKey(id));
        await _save(() async {
          await store.rewrite([..._analyses.values]);
          await store.rewriteTexts({
            for (final e in (await store.loadTexts()).entries)
              if (_texts.containsKey(e.key)) e.key: e.value,
          });
        });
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

  /// 마지막으로 정리를 시작한 때. 정리한 적이 없으면 null.
  DateTime? get lastScan => history.where((e) => e.deed == Deed.scan).firstOrNull?.at;

  /// 마지막 정리 뒤에 새로 찍은 사진.
  List<PhotoItem> get newItems => switch (lastScan) {
    null => const [],
    final last => items.where((p) => p.createdAt.isAfter(last) && !_isAnalyzed(p)).toList(),
  };

  /// 새 사진이 이만큼 쌓이면 알린다.
  static const remindAt = 50;

  bool get remind => _book.remind;
  Future<void> setRemind(bool on) {
    _book.remind = on;
    notifyListeners();
    return _saveBook();
  }

  int photoColumns({required bool library}) => library ? _book.libraryColumns : _book.photoColumns;

  /// 사진 칸을 한 단계 키우거나(1) 줄인다(-1). 바꾼 뒤의 칸 수. 더 바꿀 수 없으면 null.
  int? nextColumns(int by, {required bool library}) => AlbumBook.columnSteps.elementAtOrNull(
    // 음수 자리는 없으므로 끝을 넘긴 자리로 보낸다.
    switch (AlbumBook.columnSteps.indexOf(photoColumns(library: library)) - by) {
      < 0 => AlbumBook.columnSteps.length,
      final i => i,
    },
  );

  bool resizePhotos(int by, {required bool library}) {
    final columns = nextColumns(by, library: library);
    if (columns == null) return false;
    library ? _book.libraryColumns = columns : _book.photoColumns = columns;
    notifyListeners();
    _saveBook().ignore();
    return true;
  }

  /// 앱을 켠 뒤, 마지막 전체 화면 광고 뒤에 남기거나 지운 사진.
  final _tidied = <String>{};

  /// 전체 화면 광고를 띄울 차례인지. 띄울 차례면 처음부터 다시 센다.
  bool takeAdBreak() {
    if (fullAdFree || _tidied.length < 30) return false;
    _tidied.clear();
    return true;
  }

  static const _fullAdFreeFor = Duration(hours: 24);

  /// 보상형 광고를 봐서 전체 화면 광고를 쉬는 중인지. 휴대폰 시계를 되돌려도 24시간을 넘기지 않는다.
  bool get fullAdFree => switch (_book.fullAdFreeUntil?.difference(_now())) {
    final left? => left > Duration.zero && left <= _fullAdFreeFor,
    null => false,
  };

  void earnFullAdFree() {
    _book.fullAdFreeUntil = _now().add(_fullAdFreeFor);
    notifyListeners();
    _saveBook().ignore();
  }

  int get albumSize => _book.albumSize;
  bool canResizeAlbums(int by) =>
      _book.albumSize + by >= 0 && _book.albumSize + by < AlbumBook.albumSizes;

  bool resizeAlbums(int by) {
    if (!canResizeAlbums(by)) return false;
    _book.albumSize += by;
    notifyListeners();
    _saveBook().ignore();
    return true;
  }

  Future<void> scan(ScanRange range) => _scan(pendingItems(range));
  Future<void> scanNew() => _scan(newItems);

  Future<void> _scan(List<PhotoItem> queue) async {
    if (scanning) return;
    scanning = true;
    _stop = _missed = false;
    scanDone = 0;
    scanTotal = queue.length;
    notifyListeners();

    var next = 0;
    final sinceNotice = Stopwatch()..start();
    final began = _now();
    final unsaved = <Analysis>[];
    final read = <String, String>{};
    Future<void> flush() async {
      if (unsaved.isEmpty) return;
      final batch = [...unsaved], texts = {...read};
      unsaved.clear();
      read.clear();
      await _save(() async {
        await store.append(batch);
        if (texts.isNotEmpty) await store.appendTexts(texts);
      });
    }

    Future<void> worker() async {
      while (!_stop && next < queue.length) {
        final p = queue[next++];
        if (await _analyze(p) case (final a, final text)?) {
          _analyses[p.id] = a;
          unsaved.add(a);
          if (text.isNotEmpty || _texts.containsKey(p.id)) read[p.id] = text;
          text.isEmpty ? _texts.remove(p.id) : _texts[p.id] = _plain(text);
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
      await (_missed ? _reload() : _regroup());
    } finally {
      scanning = false;
      if (scanDone > 0) {
        await _log(
          HistoryEntry(
            at: began,
            deed: Deed.scan,
            photos: scanDone,
            seconds: _now().difference(began).inSeconds,
            stopped: scanDone < scanTotal,
          ),
        );
      }
      notifyListeners();
    }
  }

  Future<void> _log(HistoryEntry e) async {
    history = [e, ...history];
    try {
      await store.addHistory(e);
    } catch (error) {
      debugPrint('기록 저장 실패: $error');
    }
  }

  Future<void> _writes = Future.value();

  /// 분석 중에도 삭제·복구·이름 바꾸기를 할 수 있어, 파일 쓰기가 겹치지 않게 줄을 세운다.
  Future<void> _save(Future<void> Function() write) {
    final mine = _writes.then((_) => write());
    // 한 번 실패해도 다음 쓰기는 이어진다.
    _writes = mine.catchError((Object _) {});
    return mine;
  }

  Future<void> _saveBook() => _save(() => store.saveBook(_book));

  void stopScan() => _stop = true;

  /// 한 장이 실패해도 전체 정리는 계속한다. 실패한 사진은 저장하지 않아
  /// 다음 번에 다시 시도한다.
  Future<(Analysis, String)?> _analyze(PhotoItem p) async {
    try {
      final bytes = await gallery.bytesOf(p.id);
      final signals = p.isVideo ? const Signals() : await analyzer.read(p);
      if (!p.isVideo && signals.metrics == null) return null;
      final place = p.isScreenshot ? null : await gallery.placeOf(p.id);
      final text = signals.text.replaceAll(RegExp(r'\s+'), ' ').trim();
      return (
        classify(p, signals, bytes: bytes, place: place),
        text.length > 4000 ? text.substring(0, 4000) : text,
      );
    } catch (e) {
      debugPrint('분석 실패 ${p.id}: $e');
      return null;
    }
  }

  /// 정리 중에 지우면 묶는 일이 겹친다. 늦게 시작한 쪽의 결과만 쓴다.
  int _turn = 0;

  Future<void> _regroup() async {
    final turn = ++_turn;
    final input = [
      for (final p in items)
        if (_analyses[p.id] case final a?) (p, a),
    ];
    final groups = input.length < 500
        ? findDuplicates(input)
        : await compute(findDuplicates, input);
    if (turn != _turn) return;
    _groups = groups;
    _spots.clear();
    for (final (p, a) in input) {
      if (a.place case (final lat, final lng)) {
        _spots[p.id] = (id: p.id, at: p.createdAt, lat: lat, lng: lng);
      }
    }
    if (_spots.isEmpty || _loadCities == null) {
      _autoTrips = [];
    } else {
      final cities = _cities ??= await _loadCities();
      final found = await compute(_findTrips, (
        lang,
        [..._spots.values],
        cities,
        [for (final p in _book.notTrips) (p.lat, p.lng)],
      ));
      if (turn != _turn) return;
      _autoTrips = found;
    }
    _applyEdits();
  }

  /// 언어가 바뀌면 도시 이름을 다시 읽어 여행 이름을 새로 짓는다. 내가 붙인 이름은 그대로 둔다.
  Future<void> relearnPlaces() async {
    _cities = null;
    if (loading) return;
    await _regroup();
    notifyListeners();
  }

  void _applyEdits() => _trips = applyEdits(_autoTrips, _book.trips, (id) => _byId[id]?.createdAt);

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

  /// 앨범을 직접 바꾼 사진은 그 앨범의 기본 갈래로 본다.
  SubKind? kindOf(String id) {
    final c = categoryOf(id), kind = _analyses[id]?.kind;
    if (kind?.parent == c) return kind;
    return switch (c) {
      PhotoCategory.food => SubKind.meal,
      PhotoCategory.screenshot => SubKind.other,
      _ => null,
    };
  }

  /// 여행별 사진. 최근 여행부터.
  List<Trip> get trips => [
    for (final t in _trips)
      if (t.keepOnly(_byId.containsKey) case final alive when alive.ids.isNotEmpty) alive,
  ];

  String labelOf(PhotoCategory c) => _book.names[c.name] ?? c.label;
  static String _key(SubKind k) => '${k.parent.name}.${k.name}';
  String kindLabel(SubKind k) => _book.names[_key(k)] ?? k.label;

  /// 휴대폰 갤러리에 만들 앨범 이름.
  String kindAlbum(SubKind k) =>
      _book.names[_key(k)] ??
      (k.parent == PhotoCategory.screenshot ? '${labelOf(k.parent)} ${k.label}' : k.label);

  List<Album> get tripAlbums => [for (final t in trips) (name: t.name, ids: t.ids)];

  /// 휴대폰 갤러리에 만들 수 있는 종류별 앨범. [only]를 주면 그 종류만.
  List<Album> albumsBy([PhotoCategory? only]) {
    final found = categories..removeWhere((c, _) => only != null && c != only);
    return [
      for (final c in found.keys)
        for (final k in SubKind.values)
          if (k.parent == c)
            if (inCategory(c, kind: k) case final ids when ids.isNotEmpty)
              (name: kindAlbum(k), ids: ids),
      for (final e in found.entries)
        if (!SubKind.values.any((k) => k.parent == e.key)) (name: labelOf(e.key), ids: e.value),
    ];
  }

  /// 휴대폰에 만들 수 있는 앨범 전부. 여행이 먼저다.
  List<Album> get albums => [...tripAlbums, ...albumsBy()];

  /// 휴대폰에 이미 만든 앨범에 아직 넣지 않은 사진.
  List<Album> get phoneGaps {
    if (_book.phone.isEmpty) return const [];
    final placed = gallery.albumsMoveFiles ? _book.phone.values.expand((e) => e).toSet() : null;
    final gaps = [
      for (final a in albums)
        if (_book.phone[a.name] case final inside?)
          (name: a.name, ids: a.ids.where((id) => !(placed ?? inside).contains(id)).toList()),
    ]..removeWhere((a) => a.ids.isEmpty);
    return placed == null ? gaps : _exclusive(gaps);
  }

  bool isOnPhone(String album) => _book.phone.containsKey(album);

  static List<Album> _exclusive(List<Album> albums) {
    final used = <String>{};
    return [
      for (final a in albums)
        if (a.ids.where(used.add).toList() case final ids when ids.isNotEmpty)
          (name: a.name, ids: ids),
    ];
  }

  /// [picked]를 휴대폰 갤러리의 진짜 앨범으로 만든다. 넣은 사진 수를 돌려준다.
  Future<int> makeAlbums(List<Album> picked) async {
    if (_asking) return 0;
    _asking = true;
    // 파일이 옮겨지는 기기에서는 한 사진이 한 앨범에만 들어갈 수 있다.
    // 이미 여행 앨범으로 옮긴 사진을 종류별 앨범이 다시 빼 가지 않게 한다.
    final moves = gallery.albumsMoveFiles;
    final trip = {for (final t in trips) t.name};
    final inTrip = moves
        ? {
            for (final e in _book.phone.entries)
              if (trip.contains(e.key)) ...e.value,
          }
        : const <String>{};
    final albums = !moves
        ? picked
        : _exclusive([
            for (final a in picked)
              trip.contains(a.name)
                  ? a
                  : (name: a.name, ids: a.ids.where((id) => !inTrip.contains(id)).toList()),
          ]);
    if (albums.isEmpty) {
      _asking = false;
      return 0;
    }
    final Set<String> placed;
    try {
      placed = await gallery.makeAlbums(albums);
    } finally {
      _asking = false;
    }
    if (placed.isNotEmpty) {
      var made = 0;
      for (final a in albums) {
        // 도중에 취소했거나 옮기지 못한 사진은 '더할 사진'에 계속 남는다.
        final ids = a.ids.where(placed.contains).toList();
        if (ids.isEmpty) continue;
        made++;
        if (moves) {
          for (final others in _book.phone.values) {
            others.removeAll(ids);
          }
        }
        (_book.phone[a.name] ??= {}).addAll(ids);
      }
      await _saveBook();
      await _log(HistoryEntry(at: _now(), deed: Deed.albums, photos: placed.length, albums: made));
      notifyListeners();
    }
    return placed.length;
  }

  /// 용량이 큰 순서. 남기기로 한 것은 뺀다.
  List<String> large({required bool video}) => [
    for (final p in items)
      if (p.isVideo == video &&
          !_isKept(p.id) &&
          bytesOf(p.id) >= (video ? largeVideo : largePhoto))
        p.id,
  ]..sort((a, b) => bytesOf(b).compareTo(bytesOf(a)));

  static const largePhoto = 10 << 20;
  static const largeVideo = 50 << 20;

  List<String> inCategory(PhotoCategory c, {SubKind? kind}) {
    final ids = [
      for (final p in items)
        if (categoryOf(p.id) == c && (kind == null || kindOf(p.id) == kind)) p.id,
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
                if (_byId.containsKey(e.key) && !_isKept(e.key)) e.key: e.value,
            }
            case final extras when extras.isNotEmpty)
          DuplicateGroup(keep: g.keep, extras: extras),
  ];

  Map<JunkReason, List<String>> get junk {
    final out = <JunkReason, List<String>>{};
    for (final p in items) {
      final reason = _analyses[p.id]?.junk;
      if (reason == null || p.isFavorite || _isKept(p.id)) continue;
      if (!isJunkDue(p, reason, _now())) continue;
      (out[reason] ??= []).add(p.id);
    }
    return out;
  }

  // ---- 앨범 고치기 ----

  /// 새 이름을 쓸 수 없으면 이유를, 쓸 수 있으면 null을 돌려준다.
  String? nameProblem(String name, {required String now}) {
    if (name.isEmpty) return tr('이름을 적어 주세요');
    if (name == now) return null;
    final used = {for (final a in albums) a.name, for (final c in PhotoCategory.values) labelOf(c)};
    return used.contains(name) ? tr('이미 있는 이름이에요') : null;
  }

  Future<void> renameCategory(PhotoCategory c, SubKind? kind, String name) {
    final key = kind == null ? c.name : _key(kind);
    name == (kind?.label ?? c.label) ? _book.names.remove(key) : _book.names[key] = name;
    notifyListeners();
    return _saveBook();
  }

  Trip _trip(String name) => trips.firstWhere((t) => t.name == name);

  /// [ids]를 가진 여행들을 내가 정한 [parts]로 바꾼다.
  Future<void> _pin(Iterable<String> ids, List<TripEdit> parts) {
    final taken = ids.toSet();
    _book.trips
      ..removeWhere((e) => e.ids.any(taken.contains))
      ..addAll(parts);
    _applyEdits();
    notifyListeners();
    return _saveBook();
  }

  Future<void> renameTrip(String now, String name) {
    final ids = _trip(now).ids;
    return _pin(ids, [TripEdit(name, ids.toSet())]);
  }

  /// [other]를 [into]에 합친다. 이름은 [into]를 따른다.
  Future<void> mergeTrips(String into, String other) {
    final ids = {..._trip(into).ids, ..._trip(other).ids};
    return _pin(ids, [TripEdit(into, ids)]);
  }

  /// [day]부터 다른 여행으로 나눈다. 새로 생긴 뒤쪽 여행의 이름을 돌려준다.
  Future<String> splitTrip(String now, DateTime day) async {
    final t = _trip(now);
    bool early(String id) => _byId[id]!.createdAt.isBefore(day);
    final parts = [t.ids.where(early).toSet(), t.ids.where((id) => !early(id)).toSet()];
    final used = {for (final a in albums) a.name}..remove(now);
    final names = <String>[];
    for (final (i, ids) in parts.indexed) {
      final spots = [for (final id in ids) ?_spots[id]];
      // 내가 붙인 이름은 앞쪽 여행이 이어받는다.
      var name = (i == 0 && t.edited) || spots.isEmpty ? now : tripName(spots, _cities!);
      if (used.contains(name)) {
        final from = ids.map((id) => _byId[id]!.createdAt).reduce((a, b) => a.isBefore(b) ? a : b);
        name = '$name ${monthDay(from)}';
      }
      for (var n = 2; used.contains(name); n++) {
        name = '$name ($n)';
      }
      used.add(name);
      names.add(name);
    }
    await _pin(t.ids, [for (final (i, ids) in parts.indexed) TripEdit(names[i], ids)]);
    return names.last;
  }

  /// 자동으로 묶었던 이름과 묶음으로 되돌린다. 함께 나눴던 다른 쪽도 같이 돌아온다.
  Future<void> resetTrip(String name) {
    final ids = {..._trip(name).ids};
    for (var before = -1; before != ids.length;) {
      before = ids.length;
      for (final t in _autoTrips) {
        if (t.ids.any(ids.contains)) ids.addAll(t.ids);
      }
      for (final e in _book.trips) {
        if (e.ids.any(ids.contains)) ids.addAll(e.ids);
      }
    }
    return _pin(ids, const []);
  }

  List<NotTrip> get notTrips => _book.notTrips;

  /// 찍은 곳을 아는 여행인지. 고친 여행은 사진을 다시 분석하기 전까지 모를 수 있다.
  bool isPlaced(Trip t) => t.ids.any(_spots.containsKey);

  /// 회사나 본가처럼 여행이 아닌 곳으로 적어 두고, 앞으로도 그 근처는 여행으로 묶지 않는다.
  Future<NotTrip> markNotTrip(String name) async {
    final t = _trip(name);
    final spots = [for (final id in t.ids) ?_spots[id]];
    // 가운데 값이라 오가며 찍은 몇 장에 끌려가지 않는다.
    double middle(double Function(Spot) of) => (spots.map(of).toList()..sort())[spots.length ~/ 2];
    final lat = middle((s) => s.lat), lng = middle((s) => s.lng);
    final place = (name: _cities!.near(lat, lng)?.name ?? name, lat: lat, lng: lng);
    _book.trips.removeWhere((e) => e.ids.any(t.ids.contains));
    _book.notTrips.add(place);
    await _regroup();
    notifyListeners();
    await _saveBook();
    return place;
  }

  Future<void> allowTrip(NotTrip place) async {
    _book.notTrips.remove(place);
    await _regroup();
    notifyListeners();
    await _saveBook();
  }

  // ---- 검색 ----

  static String _plain(String s) => s.toLowerCase().replaceAll(RegExp(r'\s'), '');

  /// 사진 속 글자, 앨범 이름, 여행 이름에서 찾는다. 낱말이 여럿이면 모두 들어 있는 사진만.
  List<String> search(String query) {
    final words = [
      for (final w in query.toLowerCase().split(RegExp(r'\s+')))
        // 한글을 치는 중인 낱자(ㅈ)는 아직 글자가 아니다.
        if (w.replaceAll(RegExp('[ㄱ-ㅣ]+\$'), '') case final word when word.isNotEmpty) word,
    ];
    if (words.isEmpty) return const [];
    final trip = {
      for (final t in trips)
        for (final id in t.ids) id: _plain(t.name),
    };
    return [
      for (final p in items)
        if ([
              _texts[p.id] ?? '',
              trip[p.id] ?? '',
              if (categoryOf(p.id) case final c?) _plain(labelOf(c)),
              if (kindOf(p.id) case final k?) _plain(kindLabel(k)),
            ]
            case final places when words.every((w) => places.any((s) => s.contains(w))))
          p.id,
    ];
  }

  // ---- 한 장씩 정리 ----

  /// [ids]를 이미 본 것(본 순서대로)과 아직 안 본 것(받은 순서대로)으로 나눈다.
  /// 지우려고 모아 둔 사진은 그 목록에 따로 있으므로 뺀다.
  (List<String> seen, List<String> fresh) bySeen(Iterable<String> ids) {
    final all = ids.toSet();
    return (
      [
        for (final MapEntry(key: id, value: v) in _verdicts.entries)
          if (v != Verdict.toss && all.contains(id)) id,
      ],
      [
        for (final id in all)
          if (!_verdicts.containsKey(id)) id,
      ],
    );
  }

  Verdict? verdictOf(String id) => _verdicts[id];

  bool _isKept(String id) => _kept.contains(id) || _verdicts[id] == Verdict.keep;

  /// 아직 한 장씩 보지 않은 사진. 최신순.
  List<String> get unseen => [
    for (final p in items)
      if (!_verdicts.containsKey(p.id)) p.id,
  ];

  /// 한 장씩 보며 지우기로 한 사진. 아직 갤러리에 있다.
  List<String> get tossed => [
    for (final p in items)
      if (_verdicts[p.id] == Verdict.toss) p.id,
  ];

  Future<void> judge(String id, Verdict v) async {
    // 그냥 넘겼다고 앞서 내린 결정을 지우지는 않는다.
    if (v == Verdict.seen && _verdicts.containsKey(id)) return;
    _verdicts[id] = v;
    _tidied.add(id);
    notifyListeners();
    await _save(() => store.addVerdicts([id], v));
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

  /// 끌어서 고르는 동안 선택 전체를 바꾼다.
  void remark(Set<String> ids) {
    marked
      ..clear()
      ..addAll(ids);
    notifyListeners();
  }

  void unmark(Iterable<String> ids) {
    marked.removeAll(ids.toList());
    notifyListeners();
  }

  Future<void> move(String id, PhotoCategory to) async {
    _moved[id] = to;
    notifyListeners();
    await _save(() => store.saveChoices(_moved, _kept));
  }

  /// 앞으로 중복·삭제 후보로 내지 않는다.
  Future<void> keep(Iterable<String> ids) async {
    _kept.addAll(ids);
    marked.removeAll(ids.toList());
    notifyListeners();
    await _save(() => store.saveChoices(_moved, _kept));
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
      _tidied.addAll(gone);
      for (final id in gone) {
        if (_analyses[id] case final a?) _trashed[id] = (a, _texts[id]);
      }
      items = [
        for (final p in items)
          if (!gone.contains(p.id)) p,
      ];
      gone.forEach(_byId.remove);
      marked.removeAll(gone);
      // 휴대폰 휴지통에서 되살리면 같은 사진으로 돌아온다. 그때 또 '지울 사진'에 들어가지 않게 한다.
      final done = gone.where((id) => _verdicts[id] == Verdict.toss).toList();
      if (done.isNotEmpty) {
        for (final id in done) {
          _verdicts[id] = Verdict.keep;
        }
        await _save(() => store.addVerdicts(done, Verdict.keep));
      }
      await _log(
        HistoryEntry(at: _now(), deed: Deed.trash, photos: gone.length, bytes: result.bytes),
      );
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
      final known = [for (final id in back) ?_trashed.remove(id)];
      final texts = <String, String>{};
      for (final (a, text) in known) {
        _analyses[a.id] = a;
        if (text != null) _texts[a.id] = texts[a.id] = text;
      }
      await _save(() async {
        await store.append([for (final (a, _) in known) a]);
        if (texts.isNotEmpty) await store.appendTexts(texts);
      });
      await _log(HistoryEntry(at: _now(), deed: Deed.restore, photos: back.length));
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
