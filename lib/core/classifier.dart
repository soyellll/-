import 'models.dart';

/// ML Kit 기본 모델의 라벨 → 폴더. 모델에 있는 이름인지 테스트에서 확인한다.
const labelRules = <PhotoCategory, Set<String>>{
  PhotoCategory.food: {
    'Food',
    'Fast food',
    'Cuisine',
    'Meal',
    'Lunch',
    'Supper',
    'Eating',
    'Bento',
    'Cheeseburger',
    'Hot dog',
    'Pizza',
    'Sushi',
    'Cake',
    'Icing',
    'Cookie',
    'Bread',
    'Pho',
    'Couscous',
    'Pie',
    'Pasteles',
    'Gelato',
    'Fruit',
    'Vegetable',
    'Juice',
    'Coffee',
    'Cappuccino',
    'Wine',
    'Alcohol',
    'Cola',
    'Cup',
    'Cutlery',
    'Tableware',
  },
  PhotoCategory.pet: {
    'Animal',
    'Dog',
    'Cat',
    'Pet',
    'Bird',
    'Basset hound',
    'Cairn terrier',
    'Cavalier',
    'Dalmatian',
    'Shetland sheepdog',
    'Shikoku',
    'Himalayan',
    'Ragdoll',
    'Pixie-bob',
    'Sphynx',
    'Gerbil',
    'Bear',
    'Horse',
    'Duck',
    'Waterfowl',
    'Butterfly',
    'Turtle',
    'Penguin',
    'Bull',
    'Cattle',
    'Monkey',
    'Primate',
  },
  PhotoCategory.travel: {
    'Sky',
    'Mountain',
    'Beach',
    'Sand',
    'Lake',
    'River',
    'Waterfall',
    'Reef',
    'Sunset',
    'Moon',
    'Forest',
    'Jungle',
    'Desert',
    'Dune',
    'Canyon',
    'Cave',
    'Glacier',
    'Volcano',
    'Cliff',
    'Iceberg',
    'Field',
    'Park',
    'Garden',
    'Flower',
    'Plant',
    'Prairie',
    'Farm',
    'Castle',
    'Palace',
    'Temple',
    'Church',
    'Cathedral',
    'Mosque',
    'Museum',
    'Tower',
    'Lighthouse',
    'Skyscraper',
    'Skyline',
    'Building',
    'Bridge',
    'Road',
    'Boat',
    'Sailboat',
    'Ferris wheel',
    'Fireworks',
    'Rainbow',
    'Aurora',
    'Vacation',
    'Camping',
    'Aquarium',
    'Zoo',
    'Ruins',
    'Monument',
    'Pier',
    'Airplane',
    'Airliner',
    'Aircraft',
  },
  PhotoCategory.shopping: {
    'Shoe',
    'Sneakers',
    'Bag',
    'Handbag',
    'Dress',
    'Gown',
    'Jacket',
    'Blazer',
    'Outerwear',
    'Jeans',
    'Denim',
    'Leather',
    'Hat',
    'Beanie',
    'Cap',
    'Scarf',
    'Jewellery',
    'Ring',
    'Bracelet',
    'Bangle',
    'Necklace',
    'Sunglasses',
    'Glasses',
    'Couch',
    'Loveseat',
    'Chair',
    'Desk',
    'Shelf',
    'Lampshade',
    'Curtain',
    'Cushion',
    'Pillow',
    'Clock',
    'Toy',
    'Lego',
    'Plush',
    'Doll',
    'Stuffed toy',
    'Lipstick',
    'Mobile phone',
    'Computer',
    'Television',
    'Swimwear',
    'Porcelain',
    'Product',
  },
  PhotoCategory.document: {'Paper', 'Receipt', 'Passport', 'Newspaper', 'Whiteboard', 'Blackboard'},
};

final _receipt = RegExp(
  r'영수증|합\s*계|부가세|승인번호|사업자\s*등록|계약서|계약\s*(번호|기간|금액)|임대차|견적서|세금계산서|receipt|invoice|contract',
  caseSensitive: false,
);
final _code = RegExp(
  r'인증\s*(번호|코드)|verification code|one[- ]time (pass|code)|\bOTP\b',
  caseSensitive: false,
);
final _delivery = RegExp(
  r'배송\s*(완료|출발|예정|중)|배달\s*(완료|출발)|택배|운송장|상품이 도착|out for delivery',
  caseSensitive: false,
);
final _shopping = RegExp(
  r'장바구니|구매하기|바로\s*구매|무료\s*배송|할인|쿠폰|[0-9,]{4,}\s*원|품절|옵션\s*선택|add to cart',
  caseSensitive: false,
);
final _place = RegExp(
  r'맛집|카페|식당|영업\s*(중|시간|종료)|방문자\s*리뷰|길찾기|예약하기|메뉴판|라스트\s*오더|브레이크\s*타임',
  caseSensitive: false,
);
final _chatTime = RegExp(r'(오전|오후)\s*\d{1,2}:\d{2}|\d{1,2}:\d{2}\s*(AM|PM)', caseSensitive: false);

final _anyTime = RegExp(r'\d{1,2}:\d{2}');

/// 흔들림 판정 기준. test/metrics_test.dart 에서 실제 사진으로 확인한다.
const blurryBelow = 25.0;

/// 이만큼 지난 인증번호·배송 캡처만 "쓸모가 끝났다"고 본다.
const codeExpiry = Duration(days: 1);
const deliveryExpiry = Duration(days: 14);

/// 분석은 한 번만 하므로, 기한이 지났는지는 저장하지 않고 보여줄 때마다 따진다.
bool isJunkDue(PhotoItem p, JunkReason reason, DateTime now) {
  final age = now.difference(p.createdAt);
  return switch (reason) {
    JunkReason.code => age > codeExpiry,
    JunkReason.delivery => age > deliveryExpiry,
    _ => true,
  };
}

ShotKind classifyShot(String text) {
  if (_code.hasMatch(text)) return ShotKind.code;
  // 상품 화면의 "무료 배송" 같은 문구와 섞이지 않도록 쇼핑을 먼저 걸러낸다.
  final shopping = _shopping.hasMatch(text);
  if (_delivery.hasMatch(text) && !shopping) return ShotKind.delivery;
  if (_place.hasMatch(text)) return ShotKind.place;
  if (shopping) return ShotKind.shopping;
  // 글자 인식이 '오후'를 놓치기도 해서, 하나만 온전하면 나머지는 시각만 본다.
  if (_chatTime.hasMatch(text) && _anyTime.allMatches(text).length >= 2) return ShotKind.chat;
  return ShotKind.other;
}

/// 글자를 읽어야 분류를 정할 수 있는 사진인지. 글자 인식은 느려서 필요한 때만 한다.
bool needsText(PhotoItem p, Signals s) {
  if (p.isScreenshot) return true;
  final c = _categoryOf(p, s);
  return c == PhotoCategory.unsure || c == PhotoCategory.document;
}

PhotoCategory _categoryOf(PhotoItem p, Signals s) {
  if (p.isVideo) return PhotoCategory.video;
  if (p.isScreenshot) return PhotoCategory.screenshot;

  double score(PhotoCategory c) => s.labels.entries
      .where((e) => labelRules[c]!.contains(e.key))
      .fold(0.0, (best, e) => e.value > best ? e.value : best);

  if (_receipt.hasMatch(s.text) || score(PhotoCategory.document) >= 0.7) {
    return PhotoCategory.document;
  }
  // 얼굴이 어느 정도 크게 나오면 음식·풍경이 같이 있어도 사람 사진으로 본다.
  if (s.faceCount > 0) {
    final selfie = s.faceCount <= 3 && ((s.labels['Selfie'] ?? 0) >= 0.6 || s.largestFace >= 0.12);
    if (selfie) return PhotoCategory.selfie;
    if (s.largestFace >= 0.01) return PhotoCategory.people;
  }

  // 배경에 하늘·나무가 걸리는 일이 많아 풍경은 다른 후보가 없을 때 고른다.
  for (final c in [PhotoCategory.food, PhotoCategory.pet]) {
    if (score(c) >= 0.65) return c;
  }
  final travel = score(PhotoCategory.travel), shopping = score(PhotoCategory.shopping);
  if (travel >= 0.65 && travel >= shopping) return PhotoCategory.travel;
  if (shopping >= 0.7) return PhotoCategory.shopping;
  if (s.text.replaceAll(RegExp(r'\s'), '').length >= 80) return PhotoCategory.document;
  return PhotoCategory.unsure;
}

/// 얼굴·영수증·계약·즐겨찾기는 후보에서 항상 뺀다.
JunkReason? _junkOf(PhotoItem p, Signals s, PhotoCategory c, ShotKind? shot) {
  if (p.isVideo || p.isFavorite || s.faceCount > 0) return null;
  if (c == PhotoCategory.document || _receipt.hasMatch(s.text)) return null;

  if (shot == ShotKind.code) return JunkReason.code;
  if (shot == ShotKind.delivery) return JunkReason.delivery;

  final m = s.metrics;
  if (m == null || s.text.trim().length >= 10) return null;
  if (m.highlight < 40) return JunkReason.dark;
  if (m.contrast < 4) return JunkReason.blank;
  // 하늘·안개처럼 원래 윤곽이 없는 풍경은 흔들린 사진이 아니다.
  final smooth = (s.labels['Sky'] ?? 0) >= 0.5;
  if (!p.isScreenshot && !smooth && m.sharpness < blurryBelow) return JunkReason.blurry;
  return null;
}

Analysis classify(PhotoItem p, Signals s, {required int bytes}) {
  final category = _categoryOf(p, s);
  final shot = category == PhotoCategory.screenshot ? classifyShot(s.text) : null;
  return Analysis(
    id: p.id,
    modifiedAt: p.modifiedAt,
    category: category,
    bytes: bytes,
    shotKind: shot,
    junk: _junkOf(p, s, category, shot),
    hasFace: s.faceCount > 0,
    textHash: _fnv1a(s.text.replaceAll(RegExp(r'\s'), '')),
    metrics: s.metrics,
  );
}

/// 앱을 다시 켜도 같은 값이 나오는 해시(String.hashCode는 보장되지 않는다).
int _fnv1a(String s) {
  if (s.isEmpty) return 0;
  var h = 0x811c9dc5;
  for (final u in s.codeUnits) {
    h = ((h ^ u) * 0x01000193) & 0xffffffff;
  }
  return h;
}
