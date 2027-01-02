# 나의 노트

PDF를 읽으며 필기하고 정리하는 앱. 굿노트(필기)와 리퀴드텍스트(여백·접기·연결)를 한 화면에 두고, 논문에는 서지와 참고문헌을 붙였다. 저장소 바깥쪽의 사진정리 앱과는 상관이 없다.

Claude 아티팩트로 올려 쓴다. 빌드 과정은 없고 `app/`이 그대로 올라간다.

| 파일 | 내용 |
|---|---|
| `app/js/types.js` | 기본 카테고리(논문·공부·기출·악보)와, 자료 종류마다 다른 칸·탭·도구 |
| `app/style.css` | 흑백, Pretendard. 나의 책장·나의 단어장과 같은 색 이름과 알약 메뉴 |
| `app/js/say.js` `i18n.js` | 다섯 언어(한국어·영어·일본어·중국어 간체·번체) 번역표와 언어 고르기. 코드에는 한국어로 적고 `$t('…')`로 감싼다 |
| `app/js/cats.js` | 사용자가 만드는 카테고리: 켜고 끄기, 만들기, 고치기, 지우기, 자료 옮기기 |
| `app/js/viewer.js` | PDF 그리기, 좌우 여백, 접기, 메모, 연결, 펜·손가락 입력 |
| `app/js/ink.js` | 획 압축, 보정, 필압, 지우개·올가미 계산 |
| `app/js/bib.js` | RIS·ENW·NBIB·EndNote XML·BibTeX 읽기, RIS·BibTeX 쓰기, 참고문헌 뽑기 |
| `app/js/exam.js` | 기출문제: 시험 정보, 디데이, 타이머, OMR(큰 창·작은 창), 채점 |
| `app/js/mark.js` | 채점 표시: 시험지에서 문항 번호를 찾고, 동그라미·찍을 획(`t:'s'`, `mk`, `n`)으로 그린다 |
| `app/js/wrong.js` | 오답노트: 한 문제가 한 쪽(`blanks`의 `k:'wr'`, `q`). 정답은 시험지의 정답을 그때그때 읽는다 |
| `app/js/tape.js` | 테이프: 자료의 `tl`(레이어)과 쪽의 물건 `t:'c'` |
| `app/js/pages.js` | 쪽 편집: 축소판, 즐겨찾기(`it.fav`), 추가·복제·옮기기·지우기. 지운 쪽은 `it.cut`에 이름만 적고 필기는 남긴다 |
| `app/js/recall.js` | 백지학습: `blanks`의 `k:'rec'`. 외운 쪽을 접고 백지를 넣고 견준다 |
| `app/js/toc.js` | 손글씨, 글 상자, 글 노트의 줄로 만드는 목차 |
| `app/js/cover.js` | 노트 표지(사진, 글씨, 손글씨) |
| `app/js/metro.js` | 악보 위에 떠 있는 메트로놈 |
| `app/js/due.js` | 글 한 줄에 다는 마감일·기간(`@2026-12-30`, `@시작~끝`)과 모아 보기 |
| `app/js/cal.js` | 캘린더 창: 적은 일과 출처를 보여 주고 그 줄로 간다 |
| `app/js/quick.js` | 최근 노트 창: 최근에 연 노트 네 개와 검색칸 |
| `app/js/case.js` | 임상의 케이스: 가끔 쓰는 정보 접어 두기, 과정에 붙여넣기, 지난 케이스에서 배운 점 |
| `app/js/steps.js` | 프로토콜 글 읽기: 걸리는 시간 찾기, 시료 수만큼 양 늘리기, 붙여넣은 글을 단계로 나누기 |
| `app/js/run.js` | 실험 진행 창: 단계 체크, 타이머, 다르게 한 점(기록의 `run`에 남아 이어서 한다) |
| `app/js/proto.js` | 실험의 프로토콜: 고르기, 옆에 띄우기, 버전 |
| `app/js/papers.js` | 논문 비교표와 발췌, EndNote용 인용 복사 |
| `app/js/trans.js` | 고른 문장 번역, 논문 옆에 쪽 번역 나란히 보기, 다른 AI에 붙여넣을 요청문 |
| `app/js/reper.js` | 곡: 악보(사진, 악보 노트의 쪽)와 키·송폼·메트로놈을 모아 콘티에서 쓰기 |
| `app/js/tour.js` | 사용법: 연습 노트에서 하나씩 눌러 보며 따라 하기 |
| `app/js/words.js` | 모르는 단어 담기, 같은 단어 묶어 세기, 아무 AI에나 붙여넣을 요청문과 답 읽기, 나의 단어장(별개 아티팩트)에 붙여넣을 CSV |
| `app/js/store.js` | 이 기기(IndexedDB)와 계정 저장소를 맞추기, 두 기기 필기 합치기 |
| `app/js/media.js` | 사진·동영상·유튜브: 넣기, 끌어다 놓기, 붙여넣기, 그리기, 재생, 사진 묶음 PDF |
| `app/js/float.js` | 떠 있는 작은 창: 옮기기, 크기, 동그라미로 접기. 논문 창과 키·송폼 창이 쓴다 |
| `app/js/song.js` | 악보의 키, 송폼, 흐름 줄 |
| `app/js/services.js` | PubMed 커넥터, Claude 번역·요약 |
| `app/js/panel.js` `library.js` `export.js` `sample.js` `main.js` | 정리 칸, 서재, 내보내기, 연습 문서, 화면 틀 |
| `app/vendor` | pdf.js 3.11.174, pdf-lib 1.17.1, 한국어·일본어·중국어 CMap |

아티팩트 권한 선언: `db`, `user`, `assets`, `downloads`, `mcp`(PubMed의 `search_articles`, `get_article_metadata`), `sample`(images), `ui`(claims all).

저장소: https://github.com/leyloslog/myseries

## 언어

- 처음에는 시스템 언어를 따르고, 다섯 언어가 아니면 영어다. 설정 › 언어에서 바꾸면 `yb.lang`에 남는다.
- 새 문구를 쓰면 `say.js`에 네 언어를 함께 적는다. 빠지면 `test/lang.js`가 찾는다.
- 진행 상태처럼 저장하는 값은 늘 한국어이고, 보여 줄 때만 바꾼다. 사용자가 적은 글과 만든 카테고리 이름은 바꾸지 않는다.

## 저장

- 서지·정리·필기는 `data/users/<내 id>/` 아래에 있어 다른 사람은 읽지 못한다. PDF 원본은 아티팩트 파일 보관함에 있다(편집 권한자는 목록을 볼 수 있다).
- 원본은 32MB까지만 계정에 올라간다. 더 크면 불러온 기기에만 남고, 필기는 똑같이 맞춰진다.
- 필기는 획·메모마다 시각이 있어, 두 기기에서 같은 쪽에 써도 합쳐진다.

## 검증

```
node test/unit.js     # 서지·참고문헌·필기 계산
node test/exam.js     # 기출: OMR, 작은 창, 타이머, 채점
node test/study.js    # 공부 도구: 동그라미·찍, 오답노트, 테이프, 백지학습
node test/toc.js      # 목차 만들기, 연결 표시와 글 상자 함께 움직이기
node test/case.js     # 케이스, 실험 진행, 도구 묶음, 어두운 노트 색
node test/link.js     # 연결선, 도구 다시 누르기, 펜슬 두 번 톡, 표지
node test/words.js    # 단어: 담기, 채우기, 보내기
node test/fresh.js    # 여섯 색, 형광펜, 번역, 나의 노트 파일
node test/songs.js    # 곡과 콘티, 밑줄, 펜 두께, 프로젝트별 보기, 실험 마치기
node test/tours.js 1  # 사용법의 모든 수업 따라 하기 (1, 2, 3, 4로 나눠 돌린다)
node test/look.js ja  # 새 창들이 언어와 화면 크기마다 넘치지 않는지
node test/plan.js     # 기한, 프로토콜, 비교표, 사진 붙여넣기, 곡 목차
node test/design.js   # 디자인: 디자인-지침.md의 크기·자리·색을 다섯 화면에서 잰다
node test/media.js    # 사진, 동영상, 유튜브, 송폼
node test/join.js     # 이어지는 쪽, 글씨 크기·색, 논문 창 두 개, 송폼 창, 이어진 음표
node test/native.js   # 휴대폰 앱: 저장, 백업 옮기기, PubMed, 복사 (아이폰 쪽은 폴더로 흉내)
node test/ios.js      # 아이폰: 칸을 눌러도 글씨·자리가 그대로인지, 끊긴 저장소를 다시 잇는지
node test/pair.js     # 논문 동시에 보기, 손가락 켜기/끄기, 최근 노트 창, 비교표의 발췌
node test/lang.js     # 언어: 빠진 번역, 설정에서 바꾸기, 일본어·중국어 PDF
node test/design.js en   # 디자인 검사를 다른 언어로 (en ja hans hant)
node test/e2e.js      # 실제 브라우저에서 펜·손가락 입력까지 (playwright 필요)
```

`test/mock.js`는 계정 저장소·PubMed·Claude의 대역이다.

## 정리 페이지와 글쓰기 (`app/js/doc.js`)

- `Blocks`: 한 줄이 한 덩이인 글쓰기 칸. 자료의 `f`에 마크다운 글자(`- [ ] `, `- `, `1. `, `# `, `> `, `---`)로 저장한다. 정리 칸과 정리 페이지가 함께 쓴다.
- `Doc`: 노트 맨 위의 정리 페이지. 만든 카테고리와 학습노트는 켜져 있고, 자료의 `doc`(1/0)으로 바꾼다. 내보낸 PDF의 맨 앞에도 들어간다.
- 과·교수처럼 고르는 정보: 카테고리의 `p`(`[id, 이름, 고를 값[]]`)와 자료의 `p`.
- 검사: `node test/notes.js`

## 휴대폰 앱 (`native/`)

- 웹 화면(`app/`)을 고치지 않고 그대로 쓴다. `native/web/bridge.js`가 저장·파일 내보내기·복사를 휴대폰 기능으로, `pubmed.js`가 PubMed 커넥터를 NCBI 공개 주소로 잇는다. 이 둘은 안드로이드에서도 그대로 쓴다: 새로 만들 것은 `op`(`list get has set del chunk keep share copy copyImage`)에 답하는 쪽뿐이다.
- `native/ios`: Xcode 프로젝트. `app/`과 `native/web`을 폴더째 참조하므로 화면을 고치면 ▶만 다시 누르면 된다. 설치 방법은 `native/ios/설치하기.md`.
- 자료는 앱 안의 파일(`Application Support/notes`)에 한 항목씩 저장한다. Claude의 계정 저장소와는 이어지지 않고, 백업 파일로 옮긴다.
- 기기 번역(`Translate.swift`): iOS 18부터 애플 번역으로 기기 안에서 옮긴다. 시뮬레이터에는 없다.
- `.mynotes` 파일(`MyNotes-Info.plist`): 백업과 노트 하나 저장에 쓰는 이 앱의 확장자. 속은 zip이고, 브라우저에서는 `.zip`으로 저장한다.
- iCloud 자동 백업(`Cloud.swift`): 앱을 나갈 때 바뀐 것만 사용자의 iCloud에 맞춘다. 기기마다 폴더가 따로라 서로 덮어쓰지 않는다. iCloud 권한은 `MyNotes-iCloud.entitlements`로 Release에만 넣는다. 무료 계정으로는 이 권한에 서명할 수 없기 때문이다.
- 번역·요약(AI 탭)은 Claude 안에서만 되므로 앱에서는 보이지 않는다.
- GitHub의 맥에서 빌드하고 시뮬레이터로 써 본다: `.github/workflows/notes-ios.yml`, `native/ios/check.sh`.

## 평생 이용권 (앱내 결제)

- 한 번 사는 상품 하나(`com.leylos.mynotes.lifetime`, 9,900원)다. 무료 한도는 `app/js/pro.js`의 `FREE`: 논문 비교 3편, 새 카테고리 2개, 홈 화면 카테고리 4개, 콘티 5개, 기출 채점은 시험지 3개, 테이프 레이어는 노트마다 1개. 오답노트는 이용권이 있어야 만든다(이미 만든 것은 그대로 쓴다). 캘린더(앱의 창과 홈 화면 위젯)는 흐리게 비치고 자물쇠가 보이며, 노트에 적은 기한은 그대로 쓴다. 백지학습은 무료다.
- 광고(`Ads.swift`, 구글 애드몹)는 무료에서 PDF나 JPG로 내보낼 때만 나온다. 이용권이 있으면 광고 도구를 켜지 않는다. 맞춤형 광고와 추적 권한은 쓰지 않는다. 광고 번호는 Xcode의 `NOTES_AD_APP`, `NOTES_AD_UNIT`이고, 시험용 번호로 올린 앱에는 광고가 나오지 않는다. 개인정보 신고 답안은 `store/개인정보_신고.md`에 있다.
- 한도는 새로 더할 때만 본다. 이미 있는 자료, 백업, 내보내기는 막지 않는다. 앱스토어가 없는 곳(브라우저)에는 한도도 메뉴도 없다.
- 사고, 되살리고, 환불을 아는 일은 `native/ios/MyNotes/Shop.swift`가 하고, `native/ios/MyNotesTests`가 `MyNotes.storekit`으로 시험한다. 한도와 창은 `test/native.js`가 본다.

## 이름과 스토어 자료 (`store/`, `docs/`)

| 언어 | 앱 이름 | 스토어 이름 |
|---|---|---|
| 한국어 | 나의 노트 | 나의 노트 - 공부와 연구 |
| 영어 | My Notes | My Notes - Study & Research |
| 일본어 | マイノート | マイノート - 勉強と研究 |
| 중국어 간체 | 我的笔记 | 我的笔记 - 学习与研究 |
| 중국어 번체 | 我的筆記 | 我的筆記 - 學習與研究 |

앱 이름은 `app/js/i18n.js`의 `NAMES`와 `native/ios/InfoPlist.xcstrings`에 있고, 둘이 같은지 `test/native.js`가 확인한다. 소개 글은 `store/listing.py`, 화면 사진 설명은 `store/captions.json`, 예시 자료는 `store/demo.js`, 그 번역은 `store/demo.json`에 있다. 고친 뒤 다시 만든다. `sc`, `tc`, `verovio`는 npm의 `@expo-google-fonts/noto-sans-sc`, `@expo-google-fonts/noto-sans-tc`, `verovio`를 푼 폴더다.

```bash
python3 store/listing.py out/listing.json    # 글자 수도 검사한다
python3 store/cjk.py sc tc out/fonts         # 중국어 화면과 설명에 쓰는 글꼴
VEROVIO=verovio node store/shots.js out/fonts out/shots ko,en,ja,hans,hant iphone,ipad
node store/pack.js out/shots out/fonts out/listing.json out/올릴것
```

개인정보 처리방침은 `docs/privacy.html` 한 장에 다섯 언어가 있다. 글을 고치면 `docs/fonts`의 글꼴도 다시 줄인다: `python3 -m fontTools.subset ../assets/fonts/Pretendard-Regular.otf --text-file=docs/privacy.html --flavor=woff2 --output-file=docs/fonts/regular.woff2` (bold, jp-regular, jp-bold도 같다). 새로 밖으로 보내는 정보가 생기면 셋째 항목을, 광고가 바뀌면 둘째 항목과 `store/개인정보_신고.md`를 고친다.

안드로이드 앱은 아직 없어 구글 화면 사진은 없다. 소개 글과 그림만 있다.
