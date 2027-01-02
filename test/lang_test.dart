import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:photo_tidy/core/classifier.dart';
import 'package:photo_tidy/core/lang.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/core/trips.dart';
import 'package:photo_tidy/core/words.dart';

import 'fakes.dart';

void main() {
  tearDown(() => lang = Lang.ko);

  test('휴대폰에서 고른 순서대로 쓸 수 있는 언어를 찾고, 없으면 영어', () {
    expect(Lang.pick([('ko', null, 'KR')]), Lang.ko);
    expect(Lang.pick([('fr', null, 'FR'), ('ja', null, 'JP')]), Lang.ja);
    expect(Lang.pick([('fr', null, 'FR')]), Lang.en);
    expect(Lang.pick([]), Lang.en);
    expect(Lang.pick([('zh', 'Hans', 'CN')]), Lang.hans);
    expect(Lang.pick([('zh', 'Hant', 'HK')]), Lang.hant);
    expect(Lang.pick([('zh', null, 'TW')]), Lang.hant);
    expect(Lang.pick([('zh', 'Hans', 'HK')]), Lang.hans);
  });

  test('앱에서 쓰는 한국어 문구는 모두 네 언어로 번역되어 있다', () {
    final hangul = RegExp('[가-힣]');
    final blank = RegExp(r'\{\d\}');
    Set<String> blanks(String s) => {for (final m in blank.allMatches(s)) m[0]!};
    for (final MapEntry(key: ko, value: list) in words.entries) {
      expect(list, hasLength(4), reason: ko);
      for (final to in list) {
        expect(to.trim(), isNotEmpty, reason: ko);
        expect(hangul.hasMatch(to), isFalse, reason: to);
        expect(blanks(to), blanks(ko), reason: to);
      }
    }
    final used = <String>{};
    for (final f in Directory('lib').listSync(recursive: true).whereType<File>()) {
      if (!f.path.endsWith('.dart') || f.path.endsWith('/words.dart')) continue;
      final code = f.readAsStringSync();
      for (final m in RegExp(r"tr\(\s*'((?:[^'\\]|\\.)*)'").allMatches(code)) {
        used.add(m[1]!.replaceAll(r'\n', '\n'));
      }
    }
    for (final e in [...PhotoCategory.values, ...SubKind.values, ...JunkReason.values]) {
      used.add((e as dynamic).label as String);
    }
    used.addAll(['최근 300장', '올해 사진', '전체']);
    expect(used.difference(words.keys.toSet()), isEmpty, reason: '번역이 없는 문구');
    expect(words.keys.toSet().difference(used), isEmpty, reason: '쓰지 않는 번역');
  });

  test('영어의 복수형과 날짜', () {
    final a = DateTime(2026, 3, 1, 15, 5), b = DateTime(2026, 3, 4);
    lang = Lang.en;
    expect(tr('사진 {0}장', ['1']), '1 photo');
    expect(tr('사진 {0}장', ['1,204']), '1,204 photos');
    expect(tr('앨범 {0}개에 사진 {1}장을 넣었어요', ['1', '3']), 'Added 3 photos to 1 album');
    expect((fullDate(a), period(a, b), clock(a)), ('Mar 1, 2026', 'Mar 1 – 4', '3:05 PM'));
    lang = Lang.ja;
    expect((fullDate(a), period(a, b), clock(a)), ('2026年3月1日', '3月1日–4日', '15:05'));
    lang = Lang.ko;
    expect((fullDate(a), period(a, b), clock(a)), ('2026년 3월 1일', '3월 1일 – 4일', '오후 3:05'));
  });

  test('여행 이름의 도시도 그 언어로, 모르면 영어로', () {
    final tsv = File('assets/cities.tsv').readAsStringSync();
    String name(Lang l, double lat, double lng) {
      lang = l;
      return tripName([(id: 'a', at: DateTime(2026, 5), lat: lat, lng: lng)], Cities.parse(tsv));
    }

    expect(
      [for (final l in Lang.values) name(l, 48.857, 2.352)],
      ['26파리', '2026 Paris', '26パリ', '26巴黎', '26巴黎'],
    );
    expect(
      [for (final l in Lang.values) name(l, 35.18, 129.08)],
      ['26부산', '2026 Busan', '26釜山', '26釜山', '26釜山'],
    );
    for (final l in Lang.values) {
      lang = l;
      expect(Cities.parse(tsv).all.where((c) => c.name.isEmpty), isEmpty);
    }
  });

  group('다른 언어의 캡처와 문서', () {
    for (final (text, kind) in [
      ('【LINE】認証番号は 482913 です。', SubKind.code),
      ('Your verification code is 482913', SubKind.code),
      ('【淘宝】验证码 482913，请勿泄露', SubKind.code),
      ('您的驗證碼為 482913', SubKind.code),
      ('既読 15:20\n了解\n既読 15:22\nありがとう\n午後 3:30', SubKind.chat),
      ('下午 3:20 好的\n下午 3:21 几点见\n晚上 8:10 到了', SubKind.chat),
      ('サイズ表 着丈 68 身幅 52', SubKind.sizes),
      ('Shoulder width 45  Chest 52  Sleeve length 60', SubKind.sizes),
      ('衣长 68 胸围 104 肩宽 45', SubKind.sizes),
      ('お荷物のお届け予定 12月3日', SubKind.delivery),
      ('您的包裹已签收', SubKind.delivery),
      ('Your package is out for delivery', SubKind.delivery),
      ('カートに入れる ￥3,980 送料無料', SubKind.shopping),
      ('Add to cart  Free shipping', SubKind.shopping),
      ('加入购物车 立即购买', SubKind.shopping),
      ('営業時間 11:00 定休日 月曜', SubKind.place),
      ('Directions  Open now', SubKind.place),
      ('領収書 株式会社', SubKind.document),
      ('电子发票', SubKind.document),
      // 예약 번호는 지난 인증번호로 보고 지우라고 하면 안 된다. 치마는 장바구니가 아니다.
      ('ご予約 確認番号 AB12CD', SubKind.other),
      ('Booking confirmation code: AB12CD', SubKind.other),
      ('スカートの着こなし', SubKind.other),
    ]) {
      test('$text → ${kind.name}', () => expect(classifyShot(text), kind));
    }

    test('다른 언어 영수증도 문서로 두고 지울 후보에 넣지 않는다', () {
      for (final text in ['レシート 合計 1,200円', '收据 合计 ¥38', 'Subtotal 12.00\nAmount due 13.20']) {
        final a = classify(photo('a'), Signals(text: text), bytes: 1);
        expect(a.category, PhotoCategory.document, reason: text);
        expect(a.junk, isNull, reason: text);
      }
    });
  });

  test('번체 도시 이름에 간체가 섞이지 않는다', () {
    final simplified = RegExp('[济东门广兰岛华龙马乌罗维纳圣贝尔湾宁达亚萨鲁顿兹苏图伦阳]');
    for (final line in File('assets/cities.tsv').readAsLinesSync()) {
      expect(line.split('\t').last, isNot(contains(simplified)), reason: line);
    }
  });
}
