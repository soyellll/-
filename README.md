# 나의 사진

휴대폰 안에서 사진을 종류별로 나누고, 고른 사진을 실제 갤러리에서 지우는 앱 (Android 11 이상 · iOS 16 이상).

## 하는 일

1. **분석** – 최근 300장 / 올해 / 전체 중에서 고른다. 두 번째부터는 새 사진만 분석한다.
2. **앨범 분류** – 음식·카페, 셀카, 인물, 동물, 풍경, 물건, 문서·영수증, 스크린샷, 동영상, 기타.
   음식은 음식/카페로, 스크린샷은 글자를 읽어 대화, 쇼핑 상품, 사이즈표, 문서·영수증, 맛집·장소, 인증번호, 배송 알림으로 다시 나눈다.
3. **여행** – 집에서 50km 넘게 떨어지고 자주 가는 곳도 아닌 데서 이어 찍은 사진(5장 이상)을 한 여행으로 묶어 `27나고야`처럼 이름을 붙인다.
   집은 앞뒤 여섯 달 동안 가장 여러 날 사진을 찍은 도시로 짐작하고, 짐작할 수 없으면 해외 사진만 묶는다(`lib/core/trips.dart`).
   회사나 본가처럼 같은 곳을 띄엄띄엄 반복해서 간 흔적이 있으면(앞뒤 여섯 달에 5주 이상, 또는 앞뒤 2년에 10주 이상) 둘레 20km까지 여행에서 뺀다.
   앱이 틀리면 여행 화면의 더 보기에서 '여행이 아니에요'를 눌러 뺄 수 있다.
   이름을 바꾸고, 두 여행을 합치거나 날짜로 나눌 수 있다. 고친 여행은 다시 묶어도 그대로 남는다(`lib/core/album_book.dart`).
4. **한 장씩 정리** – 위로 밀면 삭제, 옆으로 넘기면 남기기. 모아 두었다가 확인 화면에서 한꺼번에 지우고, 다음에는 하던 곳부터 이어진다.
   넘긴 사진은 그대로 남아 되돌아가 지울 수 있고, 모아 둔 사진은 '지우려고 모아 둔 사진'에만 있다.
   앨범이나 보관함에서 사진을 눌러 크게 볼 때도 위로 밀거나 휴지통을 누르면 같은 곳에 모인다.
5. **지울 사진** – 비슷한 사진(가장 크고 선명한 한 장을 남김), 지워도 될 사진(흔들림, 까만 사진, 빈 화면, 지난 인증번호·배송 캡처),
   용량이 큰 항목(동영상 50MB, 사진 10MB 이상). 지워도 될 사진에는 얼굴, 영수증·계약서, 즐겨찾기를 넣지 않는다.
6. **고르기** – 모든 분류에 '모두 선택'이 있고, 옆으로 끌면 지나간 사진이 이어서 선택된다(`lib/ui/drag_select.dart`).
7. **삭제** – 지울 목록 → 마지막 확인 → 시스템 확인 창을 거쳐 갤러리 휴지통(iOS는 "최근 삭제된 항목")으로 보낸다.
8. **휴대폰에 앨범 만들기** – 여행과 종류별 앨범을 원할 때만 만든다. iOS는 사진 앱의 '나의 사진' 폴더 안에 앨범을 만들고 사진은 제자리에 둔다.
   Android는 앨범이 곧 폴더라서 파일을 `Pictures/나의 사진/앨범 이름`으로 옮긴다(한 장은 한 앨범에만, 여행 먼저).
9. **새 사진** – 마지막 정리 뒤에 찍은 사진만 이어서 정리하고, 이미 만든 휴대폰 앨범에 더한다. 50장이 쌓이면 알림을 보낸다.
10. **크기** – 두 손가락을 벌리거나 오므리면 사진 칸(2~9칸, 보관함과 그 밖을 따로)과 앨범(네 단계)의 크기가 바뀐다. '설정'에도 있다(`lib/ui/pinch.dart`).
   Android는 하루에 한 번 세고, iOS는 시스템이 허락할 때 센다.
10. **검색** – 캡처·문서·분류가 애매한 사진에서 읽은 글자, 앨범 이름, 여행 이름으로 찾는다.
11. **정리 기록** – 언제 몇 장을 정리하고, 지우고, 되돌리고, 앨범으로 만들었는지 남긴다.

앱을 나가 있을 때: Android는 알림을 띄운 채 계속 정리한다(하루 6시간까지). iOS 26부터는 진행 상황을 띄운 채 이어지고,
그 전 버전은 나간 직후 잠깐과 시스템이 허락하는 때에만 돈다. 앱을 밀어서 끄면 멈추고, 그때까지 한 것은 남는다.

## 언어

휴대폰의 언어를 따라 한국어, 영어, 일본어, 중국어 간체·번체로 나오고, 다른 언어면 영어로 나온다. 휴대폰 설정에서 이 앱의 언어만 따로 바꿀 수도 있다(Android 13 이상, iOS).

- 화면 문구는 한국어로 쓰고 `tr('…')`로 감싼다. 번역은 `lib/core/words.dart`에 있고, 빠지면 `test/lang_test.dart`가 실패한다.
- 알림과 앱 이름은 `ios/Runner/*.xcstrings`, `android/app/src/main/res/values*/strings.xml`에 있다.
- 도시 이름(`assets/cities.tsv`), 글자 인식, 영수증·인증번호를 알아보는 규칙(`lib/core/classifier.dart`)도 언어마다 맞춘다.

## 개인정보

사진 분석은 기기 안에서 끝난다(ML Kit 온디바이스 모델, iOS 글자 인식은 Apple Vision).
읽은 글자는 검색에, 사진에 적힌 위치는 여행을 묶는 데만 쓴다. 둘 다 앱 안 `private` 폴더에만 저장하고 iCloud·구글 백업에서도 뺀다.
사진을 지우면 그 사진의 글자와 위치도 지워지고,
도시 이름도 앱에 담은 표(`assets/cities.tsv`)에서 찾아 인터넷에 묻지 않는다. 다만 ML Kit은 사진과 무관한 성능·사용 통계를 Google에 보낼 수 있어
스토어의 데이터 안전 항목에 적어야 한다.

## 실행

```
flutter pub get
flutter run --release
```

아이폰은 Xcode가 있는 맥의 터미널에서 아래 한 줄이면 된다. 다시 실행하면 최신 버전으로 바꾼다.

```
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/leyloslog/myseries/claude/eloquent-johnson-5i1g7f/tool/install_iphone.sh)"
```

구글 플레이에 올릴 파일은 맥의 터미널에서 아래 한 줄로 만든다. 열쇠는 `~/photo-tidy-key`에 한 번만 만들어지고, 저장소에는 올리지 않는다.
올릴 때마다 `pubspec.yaml`의 `version` 끝 숫자(+1)를 올려야 한다.

```
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/leyloslog/myseries/claude/eloquent-johnson-5i1g7f/tool/android_release.sh)"
```

## 검증

```
flutter test                 # 분류·중복·삭제 흐름
./tool/e2e_android.sh        # 에뮬레이터의 실제 갤러리에서 분석·삭제·복구 (실기기에서는 멈춘다)
./tool/ios_albums_check.sh    # 맥: 시뮬레이터 사진 앱에 앨범이 만들어지고 동영상이 열리는지
```

## 구조

| 위치 | 내용 |
|---|---|
| `lib/core` | 분류 규칙, 픽셀 수치, 중복 판정 (화면·기기와 무관) |
| `lib/data` | 갤러리 접근·삭제, ML Kit, 저장, 앱 상태 |
| `lib/ui` | 화면 |
| `ios/Runner/AppDelegate.swift` | iOS 한글 글자 인식 |
| `ios/Runner/AlbumWriter.swift`, `BackgroundScan.swift` | iOS 앨범 만들기, 백그라운드 |
| `android/.../MainActivity.kt`, `ScanService.kt`, `NewPhotosJob.kt` | Android 앨범 만들기, 백그라운드, 새 사진 알림 |

`test/fixtures`의 사진은 scikit-image 예제 데이터에서 만들었고, 캡처·영수증은 가짜로 그린 것이다.

## 웹 체험판

예시 사진으로 앱 화면을 브라우저에서 눌러볼 수 있다. 결과는 `build/web`에 생기고, 예시 사진은 휴대폰 앱에 들어가지 않는다.

```bash
pip download --no-deps -d wheels scikit-image scikit-learn
tool/build_demo.sh wheels/scikit_image-*.whl wheels/scikit_learn-*.whl fonts/
```

크기, 색, 글꼴, 하단 바, 아이콘은 같이 만드는 앱들(여백, 나의 책장, 단어장)과 같은 값을 쓰고, 기준은 '나의 책장'이다. 폭 640을 넘으면 한 단계 커진다. 값은 `lib/ui/style.dart`, 아이콘은 `lib/ui/line_icon.dart` 한 곳에만 있다.
화면은 `보관함`(전체 사진)과 `정리`(앨범·지울 후보) 두 탭이고, 흑백만 쓰며 휴대폰의 라이트·다크 설정을 따른다.
글꼴은 Pretendard(SIL OFL 1.1, `assets/fonts/LICENSE.txt`).
도시 이름과 위치는 GeoNames(CC BY 4.0), 다른 언어 이름은 Natural Earth(공개 자료)에서 왔고, `tool/make_cities.py`로 만든다.

정리 과정을 보여주던 전체 화면 애니메이션 버전은 커밋 `98882bb`에 남아 있다.

## 아이콘과 개인정보 처리방침

- 앱 아이콘 원본은 `tool/icon.svg`. `python3 tool/make_icons.py`로 크기별 파일을 다시 만든다.
- 개인정보 처리방침은 `docs/privacy.html`(5개 언어). 읽거나 저장하는 정보가 바뀌면 함께 고친다. 광고가 들어간 출시판 기준으로 적었다.

## 광고

`lib/ui/ads.dart`의 `ads`가 null이면 광고도 자리도 없다. 체험판만 견본을 넣어 두었고, 휴대폰 앱에는 아직 광고 SDK가 없다.

- 정리 화면 아래: 띠(320×50).
- 100장 넘게 정리를 시작할 때: 보상형을 볼지 묻는다. 끝까지 보면 24시간 동안 전체 화면 광고가 없다(띠는 남는다). 묻지 않고 바로 띄우면 애드몹 정책 위반이다.
- 30장을 남기거나 지우고 마칠 때: 전체 화면 한 번.

진짜 광고를 붙일 때 처리방침과 맞춰야 하는 것:

- iOS 추적 허용 창(ATT). 거절하면 맞춤이 아닌 광고만 요청한다.
- 유럽 경제 지역·영국·스위스 동의 창(UMP)과, 앱 설정에서 다시 고르는 항목.
- 광고를 보는 동안에도 정리가 이어지는지 실제 기기에서 확인.

## 스토어 자료

소개 글(`store/listing.py`), 화면 사진 설명(`store/captions.json`), 쓰인 사진 번호(`store/photos.json`)를 고친 뒤 다시 만든다. 체험판(`build/web`)이 먼저 있어야 한다.

```bash
python3 store/listing.py out/listing.json                       # 글자 수도 검사한다
python3 store/photos.py out/원본 wheels/scikit_image-*.whl fonts/ out/data
for l in ko en ja hans hant; do dart run tool/demo_metrics.dart out/data/$l.json; done
for x in hans:2 hant:3; do for w in Regular Bold; do python3 -m fontTools.subset fonts/NotoSansCJK-$w.ttc \
  --font-number=${x#*:} --text-file=store/captions.json --output-file=out/data/${x%:*}-$w.otf; done; done
node store/shots.js out/data out/shots ko,en,ja,hans,hant iphone,ipad,android
node store/pack.js out/shots out/data out/listing.json out/올릴것
```

화면 속 사진은 PD12M(퍼블릭 도메인·CC0)과 scikit-image의 CC0 사진이다.
스토어 개인정보 신고 답안은 `python3 store/privacy_answers.py 답안.html`로 만든다. 광고 도구나 ML Kit 버전을 바꾸면 CI의 '신고' 줄과 다시 맞춘다.
