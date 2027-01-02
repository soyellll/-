/// 한 장씩 넘기며 내린 결정. [seen]은 그냥 넘긴 사진이다.
enum Verdict { seen, keep, toss }

/// 내가 이름을 바꾸거나 합치고 나눈 여행. 자동으로 다시 묶어도 그대로 둔다.
class TripEdit {
  const TripEdit(this.name, this.ids);
  final String name;
  final Set<String> ids;
}

/// 회사나 본가처럼 멀어도 여행이 아닌 곳.
typedef NotTrip = ({String name, double lat, double lng});

/// 앨범에 대해 내가 정한 것과, 휴대폰 갤러리에 이미 만든 앨범.
class AlbumBook {
  AlbumBook({
    Map<String, String>? names,
    List<TripEdit>? trips,
    Map<String, Set<String>>? phone,
    List<NotTrip>? notTrips,
    this.remind = true,
    this.libraryColumns = 5,
    this.photoColumns = 3,
    this.albumSize = 1,
    this.fullAdFreeUntil,
  }) : names = names ?? {},
       trips = trips ?? [],
       phone = phone ?? {},
       notTrips = notTrips ?? [];

  /// 앨범 열쇠(PhotoCategory·SubKind) → 내가 붙인 이름.
  final Map<String, String> names;
  final List<TripEdit> trips;

  /// 휴대폰에 만든 앨범 이름 → 넣은 사진.
  final Map<String, Set<String>> phone;

  /// 내가 여행이 아니라고 한 곳.
  final List<NotTrip> notTrips;

  /// 새 사진이 쌓이면 알릴지.
  bool remind;

  /// 휴대폰 폭에 놓는 사진 수. 보관함과 그 밖의 사진 화면을 따로 기억한다.
  static const columnSteps = [2, 3, 4, 5, 7, 9];
  int libraryColumns, photoColumns;

  /// 앨범 크기: 0 작은 줄, 1 줄, 2 두 칸, 3 한 칸.
  static const albumSizes = 4;
  int albumSize;

  /// 보상형 광고를 본 뒤 전체 화면 광고를 쉬는 때까지.
  DateTime? fullAdFreeUntil;

  Map<String, Object?> toJson() => {
    'names': names,
    'trips': [
      for (final t in trips) {'name': t.name, 'ids': t.ids.toList()},
    ],
    'phone': {for (final e in phone.entries) e.key: e.value.toList()},
    'notTrips': [
      for (final p in notTrips)
        {
          'name': p.name,
          'at': [p.lat, p.lng],
        },
    ],
    'remind': remind,
    'libraryColumns': libraryColumns,
    'photoColumns': photoColumns,
    'albumSize': albumSize,
    'fullAdFreeUntil': ?fullAdFreeUntil?.millisecondsSinceEpoch,
  };

  factory AlbumBook.fromJson(Object? json) {
    final j = json! as Map<String, Object?>;
    Set<String> ids(Object? list) => (list! as List).cast<String>().toSet();
    int columns(Object? n, int usual) => columnSteps.contains(n) ? n! as int : usual;
    return AlbumBook(
      names: (j['names']! as Map).cast<String, String>(),
      trips: [
        for (final t in (j['trips']! as List).cast<Map<String, Object?>>())
          TripEdit(t['name']! as String, ids(t['ids'])),
      ],
      phone: {for (final e in (j['phone']! as Map<String, Object?>).entries) e.key: ids(e.value)},
      notTrips: [
        for (final p in (j['notTrips'] as List? ?? const []))
          if (p case {'name': final String name, 'at': [final num lat, final num lng]})
            (name: name, lat: lat.toDouble(), lng: lng.toDouble()),
      ],
      remind: j['remind'] != false,
      libraryColumns: columns(j['libraryColumns'], 5),
      photoColumns: columns(j['photoColumns'], 3),
      albumSize: switch (j['albumSize']) {
        final int n when n >= 0 && n < albumSizes => n,
        _ => 1,
      },
      fullAdFreeUntil: switch (j['fullAdFreeUntil']) {
        final int ms => DateTime.fromMillisecondsSinceEpoch(ms),
        _ => null,
      },
    );
  }
}
