import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:photo_tidy/core/classifier.dart';
import 'package:photo_tidy/core/duplicates.dart';
import 'package:photo_tidy/core/metrics.dart';
import 'package:photo_tidy/core/models.dart';

import 'fakes.dart';

Analysis run(PhotoItem p, Signals s) => classify(p, s, bytes: 1000);

(PhotoItem, Analysis) entry(PhotoItem p, String file, {String text = '', int faces = 0}) =>
    (p, run(p, Signals(text: text, faceCount: faces, metrics: computeMetrics(fixture(file)))));

void main() {
  group('폴더 분류', () {
    test('규칙의 라벨은 모두 ML Kit 모델에 실제로 있다', () {
      final real = File('test/fixtures/mlkit_labels.txt').readAsLinesSync().toSet();
      expect(labelRules.values.expand((e) => e).toSet().difference(real), isEmpty);
    });

    test('라벨과 얼굴로 폴더를 정한다', () {
      final p = photo('a');
      PhotoCategory c(Signals s) => run(p, s).category;
      expect(c(const Signals(labels: {'Food': 0.9})), PhotoCategory.food);
      expect(c(const Signals(labels: {'Dog': 0.9, 'Sky': 0.95})), PhotoCategory.pet);
      expect(c(const Signals(labels: {'Mountain': 0.8})), PhotoCategory.travel);
      expect(c(const Signals(labels: {'Shoe': 0.8})), PhotoCategory.shopping);
      expect(
        c(const Signals(labels: {'Food': 0.9}, faceCount: 1, largestFace: 0.2)),
        PhotoCategory.selfie,
      );
      expect(c(const Signals(faceCount: 5, largestFace: 0.03)), PhotoCategory.people);
      expect(c(const Signals(text: '합계 9,000원 승인번호 1')), PhotoCategory.document);
    });

    test('확신이 없으면 억지로 넣지 않고 애매한 것으로 보낸다', () {
      expect(run(photo('a'), const Signals(labels: {'Food': 0.55})).category, PhotoCategory.unsure);
      expect(run(photo('a'), const Signals()).category, PhotoCategory.unsure);
    });

    test('동영상과 스크린샷은 내용과 상관없이 자기 폴더로 간다', () {
      expect(run(photo('a', video: true), const Signals()).category, PhotoCategory.video);
      expect(
        run(photo('a', shot: true), const Signals(labels: {'Food': 0.99})).category,
        PhotoCategory.screenshot,
      );
    });

    test('스크린샷을 글자로 다시 나눈다', () {
      expect(classifyShot('인증번호는 123456'), ShotKind.code);
      expect(classifyShot('고객님의 택배가 배송 완료되었습니다'), ShotKind.delivery);
      expect(classifyShot('오늘의 특가 무료 배송 장바구니 32,000원'), ShotKind.shopping);
      expect(classifyShot('연남동 맛집 영업 중 방문자 리뷰 312'), ShotKind.place);
      expect(classifyShot('오후 3:20 안녕 오후 3:25 응'), ShotKind.chat);
      expect(classifyShot('좋아 2¢3:20 f 오후 3:25 출발할게'), ShotKind.chat);
      expect(classifyShot('9:41 아무 글자'), ShotKind.other);
    });
  });

  group('지워도 될 것', () {
    JunkReason? junk(String file, {PhotoItem? p, Signals s = const Signals()}) => run(
      p ?? photo('a'),
      Signals(
        labels: s.labels,
        faceCount: s.faceCount,
        largestFace: s.largestFace,
        text: s.text,
        metrics: computeMetrics(fixture(file)),
      ),
    ).junk;

    test('실제 사진에서 흔들림·어두움·빈 화면을 골라낸다', () {
      for (final f in ['cat', 'coffee', 'portrait', 'rocket', 'bike']) {
        expect(junk(f), isNull, reason: f);
        expect(junk('${f}_blurry'), JunkReason.blurry, reason: '${f}_blurry');
      }
      expect(junk('dark'), JunkReason.dark);
      expect(junk('blank'), JunkReason.blank);
    });

    test('얼굴·즐겨찾기·영수증·계약은 절대 후보로 내지 않는다', () {
      expect(junk('portrait_blurry', s: const Signals(faceCount: 1, largestFace: 0.05)), isNull);
      expect(junk('cat_blurry', p: photo('a', favorite: true)), isNull);
      expect(junk('cat_blurry', s: const Signals(text: '임대차 계약서')), isNull);
      final shot = photo('a', shot: true);
      expect(
        junk(
          'otp',
          p: shot,
          s: const Signals(text: '인증번호 1234 계약 번호 77'),
        ),
        isNull,
      );
    });

    test('인증번호·배송 캡처는 기한이 지나야 후보가 된다', () {
      PhotoItem at(int days) => photo('a', shot: true, at: now.subtract(Duration(days: days)));
      const code = Signals(text: '인증번호 482913');
      const box = Signals(text: '택배 배송 완료');
      bool due(PhotoItem p, Signals s) => isJunkDue(p, run(p, s).junk!, now);
      expect(due(at(0), code), isFalse);
      expect(due(at(2), code), isTrue);
      expect(due(at(5), box), isFalse);
      expect(due(at(20), box), isTrue);
    });
  });

  group('비슷한 사진', () {
    test('축소·재압축본을 묶고 해상도가 높은 원본을 남긴다', () {
      final g = findDuplicates([
        entry(photo('small', width: 1000, height: 750, minute: 5000), 'cat_small'),
        entry(photo('original'), 'cat'),
        entry(photo('coffee', minute: 1), 'coffee'),
      ]);
      expect(g, hasLength(1));
      expect(g.single.keep, 'original');
      expect(g.single.extras.keys, ['small']);
    });

    test('즐겨찾기를 남기고, 즐겨찾기만 있는 묶음은 내지 않는다', () {
      final small = photo('small', width: 1000, height: 750, favorite: true);
      expect(
        findDuplicates([entry(small, 'cat_small'), entry(photo('o'), 'cat')]).single.keep,
        'small',
      );
      expect(
        findDuplicates([entry(small, 'cat_small'), entry(photo('o', favorite: true), 'cat')]),
        isEmpty,
      );
    });

    test('구도가 다른 사진은 묶지 않는다', () {
      expect(
        findDuplicates([entry(photo('a'), 'bike'), entry(photo('b'), 'bike_shifted')]),
        isEmpty,
      );
    });

    test('배치가 같아도 글자가 다른 캡처는 묶지 않는다', () {
      (PhotoItem, Analysis) shot(String id, String file, String text) =>
          entry(photo(id, shot: true), file, text: text);
      expect(findDuplicates([shot('a', 'chat_a', '내일 봐'), shot('b', 'chat_b', '어제 회의')]), isEmpty);
      expect(
        findDuplicates([shot('a', 'chat_a', '내일 봐'), shot('b', 'chat_a', '내일 봐')]),
        hasLength(1),
      );
      expect(findDuplicates([shot('a', 'blank', ''), shot('b', 'blank', '')]), isEmpty);
    });

    test('1만 장도 짧은 시간에 끝난다', () {
      var seed = 7;
      int next() => seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      final many = [
        for (var i = 0; i < 10000; i++)
          () {
            final p = photo('p$i', minute: i);
            return (
              p,
              Analysis(
                id: p.id,
                modifiedAt: p.modifiedAt,
                category: PhotoCategory.unsure,
                bytes: 1,
                metrics: ImageMetrics(
                  hash: Uint32List.fromList([for (var k = 0; k < 8; k++) next() ^ next() << 1]),
                  color: 0x808080,
                  sharpness: 500,
                  contrast: 50,
                  highlight: 200,
                ),
              ),
            );
          }(),
      ];
      final watch = Stopwatch()..start();
      expect(findDuplicates(many), isEmpty);
      expect(watch.elapsed, lessThan(const Duration(seconds: 20)));
      // ignore: avoid_print
      print('1만 장 비교: ${watch.elapsedMilliseconds}ms');
    });
  });

  test('분석 결과는 저장했다 읽어도 같고, 글자 원문은 남기지 않는다', () {
    final (_, a) = entry(photo('a', shot: true), 'otp', text: '인증번호 482913');
    final json = a.toJson();
    expect(json.toString(), isNot(contains('482913')));
    expect(Analysis.tryParse(json)!.toJson().toString(), json.toString());
    expect(Analysis.tryParse({...json, 'v': 0}), isNull);
    expect(Analysis.tryParse('깨진 값'), isNull);
  });
}
