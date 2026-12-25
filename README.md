# 사진정리

휴대폰 안에서 사진을 종류별로 나누고, 고른 사진을 실제 갤러리에서 지우는 앱 (Android 11 이상 · iOS 16 이상).

## 하는 일

1. **분석** – 최근 300장 / 올해 / 전체 중에서 고른다. 두 번째부터는 새 사진만 분석한다.
2. **폴더 분류** – 음식사진, 셀카, 인물, 동물, 여행·풍경, 물건·위시리스트, 문서·영수증, 스크린샷, 동영상, 애매한 것.
   스크린샷은 글자를 읽어 대화, 맛집·장소, 쇼핑, 인증번호, 배송 알림으로 다시 나눈다.
3. **비슷한 사진** – 묶음마다 가장 크고 선명한 한 장을 남길 사진으로 추천한다.
4. **지워도 될 것** – 심하게 흔들림, 까맣게 나옴, 빈 화면, 지난 인증번호·배송 캡처.
   얼굴, 영수증·계약서, 즐겨찾기는 후보에 넣지 않는다.
5. **삭제** – 지울 목록 → 마지막 확인 → 시스템 확인 창을 거쳐 갤러리 휴지통(iOS는 "최근 삭제된 항목")으로 보낸다.

폴더 분류는 앱 안에서만 보인다. 원본 파일의 위치와 이름은 바꾸지 않는다.

## 개인정보

사진 분석은 기기 안에서 끝난다(ML Kit 온디바이스 모델, iOS 글자 인식은 Apple Vision).
읽은 글자 원문은 저장하지 않는다. 다만 ML Kit은 사진과 무관한 성능·사용 통계를 Google에 보낼 수 있어
스토어의 데이터 안전 항목에 적어야 한다.

## 실행

```
flutter pub get
flutter run --release
```

아이폰은 맥에서 `open ios/Runner.xcworkspace` → Signing & Capabilities 에서 본인 팀을 고른 뒤 실행한다.

## 검증

```
flutter test                 # 분류·중복·삭제 흐름
./tool/e2e_android.sh        # 에뮬레이터의 실제 갤러리에서 분석·삭제·복구 (실기기에서는 멈춘다)
```

## 구조

| 위치 | 내용 |
|---|---|
| `lib/core` | 분류 규칙, 픽셀 수치, 중복 판정 (화면·기기와 무관) |
| `lib/data` | 갤러리 접근·삭제, ML Kit, 저장, 앱 상태 |
| `lib/ui` | 화면 |
| `ios/Runner/AppDelegate.swift` | iOS 한글 글자 인식 |

`test/fixtures`의 사진은 scikit-image 예제 데이터에서 만들었고, 캡처·영수증은 가짜로 그린 것이다.

## 웹 체험판

예시 사진으로 앱 화면을 브라우저에서 눌러볼 수 있다. 결과는 `build/web`에 생기고, 예시 사진은 휴대폰 앱에 들어가지 않는다.

```bash
pip download --no-deps -d wheels scikit-image scikit-learn
tool/build_demo.sh wheels/scikit_image-*.whl wheels/scikit_learn-*.whl
```

정리 중에 보이는 그림은 `lib/ui/scan_art.dart`의 `artStyle` 기본값으로 정한다(`dots`, `shelves`, `album`, `wall`).
글꼴은 Pretendard(SIL OFL 1.1, `assets/fonts/LICENSE.txt`).
