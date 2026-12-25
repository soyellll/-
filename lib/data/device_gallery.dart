import 'dart:io';
import 'dart:typed_data';

import 'package:photo_manager/photo_manager.dart';

import '../core/models.dart';
import 'gallery.dart';

/// 실제 갤러리. iOS는 PhotoKit, Android는 MediaStore를 쓴다.
class DeviceGallery implements Gallery {
  final _entities = <String, AssetEntity>{};

  // 휴지통으로 간 사진은 목록에서 빠지므로 되돌리기용으로 따로 들고 있는다.
  final _trashed = <String, AssetEntity>{};

  static const _permission = PermissionRequestOption(
    iosAccessLevel: IosAccessLevel.readWrite,
    androidPermission: AndroidPermission(type: RequestType.common, mediaLocation: false),
  );

  @override
  Future<GalleryAccess> requestAccess() async =>
      switch (await PhotoManager.requestPermissionExtend(requestOption: _permission)) {
        PermissionState.authorized => GalleryAccess.full,
        PermissionState.limited => GalleryAccess.limited,
        _ => GalleryAccess.denied,
      };

  @override
  Future<void> openSettings() => PhotoManager.openSetting();

  @override
  Future<List<PhotoItem>> load() async {
    final paths = await PhotoManager.getAssetPathList(
      onlyAll: true,
      type: RequestType.common,
      filterOption: FilterOptionGroup(
        orders: [const OrderOption(type: OrderOptionType.createDate, asc: false)],
      ),
    );
    final found = <String, AssetEntity>{};
    if (paths.isNotEmpty) {
      final all = paths.first;
      final total = await all.assetCountAsync;
      const page = 1000;
      for (var start = 0; start < total; start += page) {
        for (final e in await all.getAssetListRange(start: start, end: start + page)) {
          found[e.id] = e;
        }
      }
    }
    _entities
      ..clear()
      ..addAll(found);
    return [for (final e in found.values) _toItem(e)];
  }

  static PhotoItem _toItem(AssetEntity e) {
    // iOS는 PHAssetMediaSubtype.photoScreenshot(1 << 2), Android는 폴더 이름으로 안다.
    final path = (e.relativePath ?? '').toLowerCase();
    final screenshot =
        e.type == AssetType.image &&
        (Platform.isIOS
            ? e.subtype & 4 != 0
            : path.contains('screenshot') || path.contains('스크린샷'));
    return PhotoItem(
      id: e.id,
      createdAt: e.createDateTime,
      modifiedAt: e.modifiedDateTime,
      width: e.width,
      height: e.height,
      isVideo: e.type == AssetType.video,
      isScreenshot: screenshot,
      isFavorite: e.isFavorite,
      duration: e.videoDuration,
    );
  }

  @override
  Future<Uint8List?> thumbnail(String id, int size) async {
    try {
      return await _entities[id]?.thumbnailDataWithSize(ThumbnailSize.square(size), quality: 90);
    } catch (_) {
      return null; // 손상된 파일이나 iCloud에서 못 받은 사진
    }
  }

  @override
  Future<int> bytesOf(String id) async {
    try {
      return await _entities[id]?.fileSize ?? 0;
    } catch (_) {
      return 0;
    }
  }

  @override
  Future<Set<String>> trash(List<String> ids) async {
    // 그사이 다른 앱에서 지운 사진이 섞이면 요청 전체가 실패하므로 먼저 거른다.
    final alive = <String>[];
    final gone = <String>{};
    for (final id in ids) {
      final e = _entities[id];
      e != null && await e.exists ? alive.add(id) : gone.add(id);
    }

    final done = <String>{...gone};
    if (Platform.isIOS) {
      if (alive.isNotEmpty) done.addAll(await PhotoManager.editor.deleteWithIds(alive));
    } else {
      // deleteWithIds는 Android에서 영구 삭제라 쓰지 않는다.
      // MediaStore는 한 번에 2,000개까지만 받는다.
      const batch = 1000;
      for (var i = 0; i < alive.length; i += batch) {
        final part = alive.sublist(i, i + batch > alive.length ? alive.length : i + batch);
        final moved = await PhotoManager.editor.android.moveToTrash([
          for (final id in part) _entities[id]!,
        ]);
        for (final id in moved) {
          _trashed[id] = _entities[id]!;
        }
        done.addAll(moved);
        if (moved.isEmpty) break; // 취소
      }
    }
    done.forEach(_entities.remove);
    return done;
  }

  @override
  bool get canRestore => Platform.isAndroid;

  @override
  Future<Set<String>> restore(List<String> ids) async {
    final targets = [for (final id in ids) ?_trashed[id]];
    if (targets.isEmpty) return {};
    final back = (await PhotoManager.editor.android.restoreFromTrash(targets)).toSet();
    back.forEach(_trashed.remove);
    return back;
  }
}
