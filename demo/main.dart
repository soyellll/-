import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/album_book.dart';
import 'package:photo_tidy/core/history.dart';
import 'package:photo_tidy/core/lang.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/core/trips.dart';
import 'package:photo_tidy/core/words.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/ads.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/style.dart';

/// 브라우저에서 앱을 만져보는 체험판. 화면·분류 규칙·중복 판정은 앱과 같은 코드이고,
/// 갤러리와 AI가 읽은 라벨만 미리 준비한 예시다. 빌드: tool/build_demo.sh
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final list = jsonDecode(await rootBundle.loadString('demo/photos.json')) as List;
  final samples = {
    for (final j in list.cast<Map<String, Object?>>()) j['id']! as String: _Sample(j),
  };

  final cities = await rootBundle.loadString('assets/cities.tsv');

  final navigator = GlobalKey<NavigatorState>();
  final model = TidyModel(
    gallery: _DemoGallery(samples, navigator),
    analyzer: _DemoAnalyzer(samples),
    store: _MemoryStore(),
    cities: () async => Cities.parse(cities),
  );
  words.addAll(_demoWords);
  // 중국어 한자는 브라우저 글꼴을 쓸 수 없어 화면에 나오는 글자만 담은 글꼴을 따로 읽는다.
  final chinese = FontLoader('Chinese');
  for (final w in ['Regular', 'Bold']) {
    chinese.addFont(rootBundle.load('demo/Chinese-$w.otf'));
  }
  await chinese.load();
  // 옆의 언어 버튼을 누르면 바뀐다. 처음에는 브라우저의 언어를 따른다.
  final speaks = ValueNotifier(TidyApp.phoneLang);
  globalContext['demoLang'] = speaks.value.name.toJS;
  globalContext['setDemoLang'] = ((JSString name) {
    speaks.value = Lang.values.byName(name.toDart);
  }).toJS;
  globalContext.callMethod<JSAny?>('demoReady'.toJS);
  // 스토어 화면 사진을 찍을 때는 광고 견본을 뺀다(store/shots.js).
  if (globalContext['noDemoAds'] == null) ads = _SampleAds();
  runApp(
    _Phone(
      child: ValueListenableBuilder(
        valueListenable: speaks,
        builder: (_, to, _) => TidyApp(model: model, navigatorKey: navigator, speaks: to),
      ),
    ),
  );
  await model.start();
}

/// 휴대폰 틀 안에서 볼 때 상태 표시줄, 다이내믹 아일랜드, 홈 막대 자리를 실제처럼 비워 둔다.
/// 휴대폰 브라우저에서 열면 진짜 상태 표시줄이 있으므로 그리지 않는다.
class _Phone extends StatelessWidget {
  const _Phone({required this.child});

  final Widget child;

  static bool get _framed =>
      globalContext.callMethod<JSBoolean?>('inPhoneFrame'.toJS)?.toDart ?? false;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    if (!_framed) return child;
    const inset = EdgeInsets.only(top: 59, bottom: 34);
    final ink = media.platformBrightness == Brightness.dark ? Colors.white : Colors.black;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Stack(
        children: [
          MediaQuery(
            data: media.copyWith(padding: inset, viewPadding: inset),
            child: child,
          ),
          Positioned.fill(
            child: IgnorePointer(
              child: ExcludeSemantics(
                child: Stack(
                  alignment: Alignment.topCenter,
                  children: [
                    Positioned(
                      top: 11,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: Colors.black,
                          borderRadius: BorderRadius.circular(19),
                          border: Border.all(color: const Color(0xFF1C1C1E)),
                        ),
                        child: const SizedBox(width: 122, height: 36),
                      ),
                    ),
                    Positioned(
                      left: 46,
                      top: 18,
                      child: Text(
                        '12:00',
                        style: TextStyle(
                          fontFamily: 'Pretendard',
                          fontSize: 17,
                          height: 1.3,
                          fontWeight: FontWeight.w600,
                          color: ink,
                        ),
                      ),
                    ),
                    Positioned(
                      right: 40,
                      top: 21,
                      child: LineIcon(
                        'M1.5 8h18.5v8H1.5zM22.5 11v2M5 11h11.5M5 13h11.5',
                        size: 27,
                        color: ink,
                      ),
                    ),
                    Positioned(
                      bottom: 8,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: ink,
                          borderRadius: BorderRadius.circular(3),
                        ),
                        child: const SizedBox(width: 139, height: 5),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// 광고가 들어갈 자리와 순서를 보여주는 견본. 진짜 광고는 아니다.
class _SampleAds implements Ads {
  @override
  Widget banner(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: context.card,
      borderRadius: BorderRadius.circular(8),
      border: Border.all(color: context.line),
    ),
    child: Center(
      child: Text(
        '${tr('광고 자리')} 320 × 50',
        textScaler: TextScaler.noScaling,
        style: context.note.copyWith(color: context.dim),
      ),
    ),
  );

  @override
  bool get rewardReady => true;

  @override
  Future<bool> reward(BuildContext context) => _show(context, tr('보상형 광고 견본'));

  @override
  Future<void> full(BuildContext context) => _show(context, tr('전체 화면 광고 견본'));

  Future<bool> _show(BuildContext context, String title) async =>
      await Navigator.of(
        context,
        rootNavigator: true,
      ).push(MaterialPageRoute<bool>(fullscreenDialog: true, builder: (_) => _SampleFull(title))) ??
      false;
}

/// 5초 뒤에 닫을 수 있는 전체 화면 견본.
class _SampleFull extends StatelessWidget {
  const _SampleFull(this.title);

  final String title;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder(
    tween: Tween(begin: 5.0, end: 0.0),
    duration: const Duration(seconds: 5),
    builder: (context, left, _) => PopScope(
      canPop: left == 0,
      child: Scaffold(
        backgroundColor: context.card,
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              children: [
                Align(
                  alignment: Alignment.centerRight,
                  child: left == 0
                      ? SoftButton(
                          onPressed: () => Navigator.pop(context, true),
                          child: Text(tr('닫기')),
                        )
                      : SizedBox(
                          height: 44,
                          child: Center(
                            widthFactor: 1,
                            child: Text('${left.ceil()}', style: context.heading),
                          ),
                        ),
                ),
                Expanded(
                  child: Center(child: Text(title, style: context.heading)),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class _Sample {
  _Sample(Map<String, Object?> j)
    : data = base64Decode(j['data']! as String),
      bytes = j['bytes']! as int,
      signals = Signals(
        labels: (j['labels'] as Map<String, Object?>? ?? {}).map(
          (k, v) => MapEntry(k, (v! as num).toDouble()),
        ),
        faceCount: j['faces'] as int? ?? 0,
        largestFace: (j['face'] as num? ?? 0).toDouble(),
        text: j['text'] as String? ?? '',
        metrics: _metrics(j['m']! as Map<String, Object?>),
      ),
      place = switch (j['at']) {
        [final num lat, final num lng] => (lat.toDouble(), lng.toDouble()),
        _ => null,
      },
      item = _item(j);

  static ImageMetrics _metrics(Map<String, Object?> j) => ImageMetrics(
    hash: Uint32List.fromList((j['h']! as List).cast<int>()),
    color: j['rgb']! as int,
    sharpness: (j['sh']! as num).toDouble(),
    contrast: (j['ct']! as num).toDouble(),
    highlight: (j['hl']! as num).toDouble(),
  );

  static PhotoItem _item(Map<String, Object?> j) {
    final at = DateTime.now().subtract(Duration(minutes: j['ago']! as int));
    return PhotoItem(
      id: j['id']! as String,
      createdAt: at,
      modifiedAt: at,
      width: j['w']! as int,
      height: j['h']! as int,
      isVideo: j['video'] == true,
      isScreenshot: j['shot'] == true,
      duration: Duration(seconds: j['seconds'] as int? ?? 0),
    );
  }

  final Uint8List data;
  final int bytes;
  final Signals signals;
  final (double, double)? place;
  final PhotoItem item;
}

class _DemoGallery implements Gallery {
  _DemoGallery(this._samples, this._navigator) : _present = {..._samples.keys};

  final Map<String, _Sample> _samples;
  final GlobalKey<NavigatorState> _navigator;
  final Set<String> _present;

  @override
  Future<GalleryAccess> requestAccess() async => GalleryAccess.full;
  @override
  Future<GalleryAccess> checkAccess() async => GalleryAccess.full;
  @override
  Future<void> openSettings() async {}
  @override
  Future<List<PhotoItem>> load() async =>
      [for (final id in _present) _samples[id]!.item]
        ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  @override
  Future<Uint8List?> thumbnail(String id, int size) async => _samples[id]?.data;
  @override
  Future<Uri?> openVideo(String id, {bool copy = false}) async =>
      Uri.base.resolve('assets/demo/$id.mp4');
  @override
  Future<void> closeVideo() async {}
  @override
  Future<int> bytesOf(String id) async => _samples[id]?.bytes ?? 0;
  @override
  Future<(double, double)?> placeOf(String id) async => _samples[id]?.place;

  @override
  bool get albumsMoveFiles => false;

  @override
  Future<Set<String>> makeAlbums(List<Album> albums) async {
    final ids = {for (final a in albums) ...a.ids};
    return await _ask(
          tr('사진 앱에 앨범 {0}개를 만들까요?', [albums.length]),
          yes: tr('만들기'),
          note: tr('체험판이라 실제로 만들지는 않아요.'),
        )
        ? ids
        : {};
  }

  @override
  Future<Set<String>> trash(List<String> ids) async {
    if (!await _ask(tr('사진 {0}장을 휴지통으로\n이동하도록 허용할까요?', [ids.length]))) return {};
    _present.removeAll(ids);
    return ids.toSet();
  }

  @override
  bool get canRestore => true;

  @override
  Future<Set<String>> restore(List<String> ids) async {
    if (!await _ask(tr('사진 {0}장을 휴지통에서\n꺼내도록 허용할까요?', [ids.length]))) return {};
    _present.addAll(ids);
    return ids.toSet();
  }

  /// 실제 앱에서는 이 자리에 휴대폰의 시스템 확인 창이 뜬다.
  Future<bool> _ask(String text, {String? yes, String? note}) async =>
      await showDialog<bool>(
        context: _navigator.currentContext!,
        builder: (context) => AskWindow(
          title: text,
          actions: [
            SoftButton(
              inWindow: true,
              onPressed: () => Navigator.pop(context, false),
              child: Text(tr('취소')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text(yes ?? tr('허용')),
            ),
          ],
          child: Text(note ?? tr('실제 앱에서는 휴대폰이 띄우는 확인 창이에요.')),
        ),
      ) ??
      false;
}

const _demoWords = {
  '보상형 광고 견본': ['Sample rewarded ad', 'リワード広告の見本', '激励广告示例', '獎勵廣告範例'],
  '전체 화면 광고 견본': ['Sample full-screen ad', '全画面広告の見本', '全屏广告示例', '全螢幕廣告範例'],
  '광고 자리': ['Ad space', '広告スペース', '广告位', '廣告位'],
  '허용': ['Allow', '許可', '允许', '允許'],
  '실제 앱에서는 휴대폰이 띄우는 확인 창이에요.': [
    'In the real app, this is your phone’s own confirmation dialog.',
    '実際のアプリでは、端末が表示する確認画面です。',
    '在正式 App 中，这是手机系统弹出的确认窗口。',
    '在正式 App 中，這是手機系統彈出的確認視窗。',
  ],
  '체험판이라 실제로 만들지는 않아요.': [
    'This is a demo, so nothing is actually created.',
    '体験版のため、実際には作成されません。',
    '这是体验版，不会真的创建。',
    '這是體驗版，不會真的建立。',
  ],
  '사진 앱에 앨범 {0}개를 만들까요?': [
    'Create {0} album{s0} in the Photos app?',
    '写真アプリにアルバムを{0}個作成しますか？',
    '要在“照片”App 中创建 {0} 个相簿吗？',
    '要在「照片」App 中建立 {0} 個相簿嗎？',
  ],
  '사진 {0}장을 휴지통으로\n이동하도록 허용할까요?': [
    'Allow {0} photo{s0} to be moved to the trash?',
    '写真{0}枚をゴミ箱に移動することを許可しますか？',
    '允许将 {0} 张照片移到回收站吗？',
    '允許將 {0} 張照片移到垃圾桶嗎？',
  ],
  '사진 {0}장을 휴지통에서\n꺼내도록 허용할까요?': [
    'Allow {0} photo{s0} to be restored from the trash?',
    '写真{0}枚をゴミ箱から戻すことを許可しますか？',
    '允许从回收站恢复 {0} 张照片吗？',
    '允許從垃圾桶復原 {0} 張照片嗎？',
  ],
};

class _DemoAnalyzer implements Analyzer {
  _DemoAnalyzer(this._samples);

  final Map<String, _Sample> _samples;

  @override
  Future<Signals> read(PhotoItem item) async {
    // 휴대폰에서 한 장을 읽는 데 걸리는 시간을 흉내 낸다.
    await Future<void>.delayed(const Duration(milliseconds: 40));
    return _samples[item.id]!.signals;
  }

  @override
  Future<void> close() async {}
}

class _MemoryStore implements Store {
  @override
  Future<Map<String, Analysis>> loadAnalyses() async => {};
  @override
  Future<List<HistoryEntry>> loadHistory() async => [];
  @override
  Future<void> addHistory(HistoryEntry e) async {}
  @override
  Future<void> append(List<Analysis> items) async {}
  @override
  Future<void> rewrite(Iterable<Analysis> items) async {}
  @override
  Future<(Map<String, PhotoCategory>, Set<String>)> loadChoices() async =>
      (<String, PhotoCategory>{}, <String>{});
  @override
  Future<Map<String, String>> loadTexts() async => {};
  @override
  Future<void> appendTexts(Map<String, String> texts) async {}
  @override
  Future<void> rewriteTexts(Map<String, String> texts) async {}
  @override
  Future<Map<String, Verdict>> loadVerdicts() async => {};
  @override
  Future<void> addVerdicts(Iterable<String> ids, Verdict v) async {}
  @override
  Future<AlbumBook> loadBook() async => AlbumBook();
  @override
  Future<void> saveBook(AlbumBook book) async {}
  @override
  Future<void> saveChoices(Map<String, PhotoCategory> moved, Set<String> kept) async {}
}
