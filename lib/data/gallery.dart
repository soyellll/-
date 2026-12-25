import 'dart:typed_data';

import '../core/models.dart';

enum GalleryAccess { full, limited, denied }

/// 휴대폰 갤러리. 테스트에서는 가짜로 바꿔 끼운다.
abstract interface class Gallery {
  Future<GalleryAccess> requestAccess();
  Future<void> openSettings();

  /// 최신순 전체 목록.
  Future<List<PhotoItem>> load();

  /// 긴 변이 [size] 정도인 JPEG. 못 읽으면 null.
  Future<Uint8List?> thumbnail(String id, int size);
  Future<int> bytesOf(String id);

  /// 시스템 확인 창을 띄우고 휴지통(최근 삭제된 항목)으로 보낸다.
  /// 실제로 갤러리에서 사라진 id만 돌려준다. 사용자가 취소하면 빈 목록.
  Future<Set<String>> trash(List<String> ids);

  /// 앱 안에서 되돌릴 수 있는지(Android만 가능).
  bool get canRestore;
  Future<Set<String>> restore(List<String> ids);
}

/// 사진 한 장에서 신호를 읽는다. 사진은 기기 밖으로 나가지 않는다.
abstract interface class Analyzer {
  Future<Signals> read(PhotoItem item);
  Future<void> close();
}
