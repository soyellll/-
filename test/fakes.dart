import 'dart:io';
import 'dart:typed_data';

import 'package:photo_tidy/core/metrics.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/data/gallery.dart';

final now = DateTime(2026, 12, 25, 12);
final _start = DateTime(2026, 11, 1, 9);

Uint8List fixture(String name) => File('test/fixtures/$name.jpg').readAsBytesSync();

PhotoItem photo(
  String id, {
  int minute = 0,
  DateTime? at,
  int width = 4000,
  int height = 3000,
  bool shot = false,
  bool video = false,
  bool favorite = false,
}) {
  final t = at ?? _start.add(Duration(minutes: minute));
  return PhotoItem(
    id: id,
    createdAt: t,
    modifiedAt: t,
    width: width,
    height: height,
    isScreenshot: shot,
    isVideo: video,
    isFavorite: favorite,
  );
}

/// 메모리 안의 갤러리. [files]는 사진 id → 픽스처 이름.
class FakeGallery implements Gallery {
  FakeGallery(this.photos, this.files);

  List<PhotoItem> photos;
  final Map<String, String> files;
  final trashBin = <PhotoItem>[];

  GalleryAccess access = GalleryAccess.full;

  /// 시스템 확인 창에서 "허용"을 눌렀는지.
  bool approve = true;
  final trashCalls = <List<String>>[];

  @override
  bool canRestore = true;

  @override
  Future<GalleryAccess> requestAccess() async => access;
  @override
  Future<void> openSettings() async {}
  @override
  Future<List<PhotoItem>> load() async =>
      [...photos]..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  @override
  Future<Uint8List?> thumbnail(String id, int size) async =>
      files[id] == null ? null : fixture(files[id]!);
  @override
  Future<int> bytesOf(String id) async => 2 << 20;

  @override
  Future<Set<String>> trash(List<String> ids) async {
    trashCalls.add(ids);
    if (!approve) return {};
    trashBin.addAll(photos.where((p) => ids.contains(p.id)));
    photos = photos.where((p) => !ids.contains(p.id)).toList();
    return ids.toSet();
  }

  @override
  Future<Set<String>> restore(List<String> ids) async {
    final back = trashBin.where((p) => ids.contains(p.id)).toList();
    photos = [...photos, ...back];
    trashBin.removeWhere(back.contains);
    return {for (final p in back) p.id};
  }
}

/// 픽셀 수치는 실제로 계산하고, ML Kit이 줄 라벨·얼굴·글자만 정해 둔다.
class FakeAnalyzer implements Analyzer {
  FakeAnalyzer(this.files);

  final Map<String, String> files;
  final read_ = <String>[];
  final failing = <String>{};

  static const _known = <String, Signals>{
    'cat': Signals(labels: {'Cat': 0.95, 'Pet': 0.9}),
    'coffee': Signals(labels: {'Coffee': 0.9, 'Tableware': 0.8}),
    'portrait': Signals(faceCount: 1, largestFace: 0.05),
    'rocket': Signals(labels: {'Sky': 0.9}),
    'bike': Signals(),
    'chat': Signals(text: '내일 봐 오후 3:20 좋아 오후 3:25'),
    'otp': Signals(text: '[테스트] 인증번호 482913 을 입력하세요'),
    'receipt': Signals(labels: {'Receipt': 0.8}, text: '영수증 합계 9,500원 승인번호 123'),
    'dark': Signals(),
    'blank': Signals(),
  };

  @override
  Future<Signals> read(PhotoItem item) async {
    read_.add(item.id);
    if (failing.contains(item.id)) throw StateError('일부러 실패');
    final file = files[item.id]!;
    final base = file.split('_').first;
    final k = _known[base]!;
    return Signals(
      labels: file.endsWith('_blurry') ? const {} : k.labels,
      faceCount: k.faceCount,
      largestFace: k.largestFace,
      text: base == 'chat' ? '${k.text} $file' : k.text,
      metrics: computeMetrics(fixture(file)),
    );
  }

  @override
  Future<void> close() async {}
}
