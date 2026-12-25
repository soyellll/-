import 'dart:typed_data';

/// 사진이 들어갈 폴더.
enum PhotoCategory {
  food('음식사진'),
  selfie('셀카'),
  people('인물'),
  pet('반려동물'),
  travel('여행·풍경'),
  shopping('물건·위시리스트'),
  document('문서·영수증'),
  screenshot('스크린샷'),
  video('동영상'),
  unsure('애매한 것');

  const PhotoCategory(this.label);
  final String label;
}

/// 스크린샷 하위 폴더.
enum ShotKind {
  chat('대화'),
  place('맛집·장소'),
  shopping('쇼핑'),
  code('인증번호'),
  delivery('배송 알림'),
  other('기타');

  const ShotKind(this.label);
  final String label;
}

/// "지워도 될 것"으로 고른 이유.
enum JunkReason {
  blurry('심하게 흔들린 사진'),
  dark('거의 까맣게 나온 사진'),
  blank('거의 빈 화면'),
  code('지난 인증번호 캡처'),
  delivery('지난 배송 알림 캡처');

  const JunkReason(this.label);
  final String label;
}

/// 갤러리에 있는 항목 하나. 내용은 담지 않고 목록 정보만 담는다.
class PhotoItem {
  const PhotoItem({
    required this.id,
    required this.createdAt,
    required this.modifiedAt,
    required this.width,
    required this.height,
    this.isVideo = false,
    this.isScreenshot = false,
    this.isFavorite = false,
    this.duration = Duration.zero,
  });

  final String id;
  final DateTime createdAt;
  final DateTime modifiedAt;
  final int width;
  final int height;
  final bool isVideo;
  final bool isScreenshot;
  final bool isFavorite;
  final Duration duration;

  int get pixels => width * height;
}

/// 픽셀에서 계산한 수치.
class ImageMetrics {
  const ImageMetrics({
    required this.hash,
    required this.color,
    required this.sharpness,
    required this.contrast,
    required this.highlight,
  });

  /// 256비트 dHash (32비트 정수 8개).
  final Uint32List hash;

  /// 평균 색 0xRRGGBB.
  final int color;

  /// 가장 선명한 구역의 라플라시안 분산. 클수록 선명하다.
  final double sharpness;

  /// 밝기 표준편차.
  final double contrast;

  /// 밝기 상위 2% 지점의 값(0~255).
  final double highlight;
}

/// 휴대폰 안의 AI가 읽어낸 원본 신호. 저장하지 않고 분류에만 쓴다.
class Signals {
  const Signals({
    this.labels = const {},
    this.faceCount = 0,
    this.largestFace = 0,
    this.text = '',
    this.metrics,
  });

  final Map<String, double> labels;
  final int faceCount;

  /// 가장 큰 얼굴이 사진에서 차지하는 넓이 비율(0~1).
  final double largestFace;
  final String text;
  final ImageMetrics? metrics;
}

/// 기기에 저장하는 분석 결과. 읽은 글자 원문은 저장하지 않는다.
class Analysis {
  const Analysis({
    required this.id,
    required this.modifiedAt,
    required this.category,
    required this.bytes,
    this.shotKind,
    this.junk,
    this.hasFace = false,
    this.textHash = 0,
    this.metrics,
  });

  /// 분류 규칙이 바뀌면 올린다. 이전 버전 결과는 다시 분석한다.
  static const version = 1;

  final String id;
  final DateTime modifiedAt;
  final PhotoCategory category;
  final int bytes;
  final ShotKind? shotKind;
  final JunkReason? junk;
  final bool hasFace;
  final int textHash;
  final ImageMetrics? metrics;

  bool isFreshFor(PhotoItem p) =>
      p.modifiedAt.millisecondsSinceEpoch == modifiedAt.millisecondsSinceEpoch;

  Map<String, Object?> toJson() => {
    'v': version,
    'id': id,
    'm': modifiedAt.millisecondsSinceEpoch,
    'c': category.name,
    'b': bytes,
    if (shotKind != null) 's': shotKind!.name,
    if (junk != null) 'j': junk!.name,
    if (hasFace) 'f': 1,
    if (textHash != 0) 't': textHash,
    if (metrics case final x?) ...{
      'h': x.hash.toList(),
      'rgb': x.color,
      'sh': x.sharpness,
      'ct': x.contrast,
      'hl': x.highlight,
    },
  };

  /// 버전이 다르거나 깨진 줄이면 null.
  static Analysis? tryParse(Object? json) {
    try {
      final j = json! as Map<String, Object?>;
      if (j['v'] != version) return null;
      final hash = (j['h'] as List?)?.cast<int>();
      return Analysis(
        id: j['id']! as String,
        modifiedAt: DateTime.fromMillisecondsSinceEpoch(j['m']! as int),
        category: PhotoCategory.values.byName(j['c']! as String),
        bytes: j['b']! as int,
        shotKind: j['s'] == null ? null : ShotKind.values.byName(j['s']! as String),
        junk: j['j'] == null ? null : JunkReason.values.byName(j['j']! as String),
        hasFace: j['f'] == 1,
        textHash: (j['t'] as int?) ?? 0,
        metrics: hash == null
            ? null
            : ImageMetrics(
                hash: Uint32List.fromList(hash),
                color: j['rgb']! as int,
                sharpness: (j['sh']! as num).toDouble(),
                contrast: (j['ct']! as num).toDouble(),
                highlight: (j['hl']! as num).toDouble(),
              ),
      );
    } catch (_) {
      return null;
    }
  }
}

/// 거의 같은 사진 묶음. [keep]은 남기기를 추천하는 한 장.
class DuplicateGroup {
  const DuplicateGroup({required this.keep, required this.extras});

  final String keep;

  /// 나머지 사진 id → [keep]과의 일치율(0~1).
  final Map<String, double> extras;

  List<String> get ids => [keep, ...extras.keys];
}
