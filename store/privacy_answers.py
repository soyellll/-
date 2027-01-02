"""스토어 개인정보 신고서. 도구들의 신고 파일을 합쳐 답안 페이지를 만든다.

python3 store/privacy_answers.py 답안.html
AdMob·UMP는 GoogleMobileAdsSdkiOS 13.13.0 안의 PrivacyInfo.xcprivacy, ML Kit은 CI의 '신고' 줄에서 옮겼다.
"""
import sys

AD, MINE, STAT, WORK = '타사 광고', '개발자의 광고 또는 마케팅', '분석', '앱 기능'
EN = {AD: 'Third-Party Advertising', MINE: 'Developer’s Advertising or Marketing', STAT: 'Analytics', WORK: 'App Functionality'}
NAMES = {
    'CoarseLocation': ('대략적인 위치', 'Coarse Location', '위치'),
    'DeviceID': ('기기 ID', 'Device ID', '식별자'),
    'ProductInteraction': ('제품 상호작용', 'Product Interaction', '사용 데이터'),
    'AdvertisingData': ('광고 데이터', 'Advertising Data', '사용 데이터'),
    'CrashData': ('충돌 데이터', 'Crash Data', '진단'),
    'PerformanceData': ('성능 데이터', 'Performance Data', '진단'),
    'OtherDiagnosticData': ('기타 진단 데이터', 'Other Diagnostic Data', '진단'),
    'OtherUserContent': ('기타 사용자 콘텐츠', 'Other User Content', '사용자 콘텐츠'),
    'OtherDataTypes': ('기타 데이터 유형', 'Other Data Types', '기타 데이터'),
}
# 도구 → 항목 → (나와 연결, 추적, 용도)
TOOLS = {
    'AdMob': {
        'CoarseLocation': (1, 0, [AD, MINE, STAT]), 'DeviceID': (1, 1, [AD, MINE, STAT]),
        'ProductInteraction': (1, 0, [AD, MINE, STAT]), 'AdvertisingData': (1, 0, [AD, MINE, STAT]),
        'CrashData': (0, 0, [STAT]), 'PerformanceData': (0, 0, [AD, MINE, STAT]),
        'OtherDiagnosticData': (0, 0, [AD, MINE, STAT]),
    },
    '동의 창(UMP)': {k: (0, 0, [WORK]) for k in ('CoarseLocation', 'PerformanceData', 'ProductInteraction')},
    'ML Kit': {
        **{k: (0, 0, [STAT, WORK]) for k in ('DeviceID', 'OtherDataTypes', 'OtherUserContent', 'PerformanceData', 'ProductInteraction')},
        'OtherDiagnosticData': (0, 0, [STAT]),
    },
}


def apple():
    for key, (ko, en, group) in NAMES.items():
        who = {t: d[key] for t, d in TOOLS.items() if key in d}
        why = [w for w in (AD, MINE, STAT, WORK) if any(w in x[2] for x in who.values())]
        yield ko, en, group, why, any(x[0] for x in who.values()), any(x[1] for x in who.values()), list(who)


def yes(v):
    return '<b>예</b>' if v else '아니요'


def table(heads, rows):
    return ('<table class="stack"><thead><tr>' + ''.join(f'<th>{h}</th>' for h in heads) + '</tr></thead><tbody>'
            + ''.join('<tr>' + ''.join(f'<td data-l="{h}"><div>{c}</div></td>' for h, c in zip(heads, r)) + '</tr>' for r in rows)
            + '</tbody></table>')


APPLE = table(['항목', '목적 (모두)', '나와 연결', '추적'],
              [(f'<b>{ko}</b><small>{en} · {group}</small>', '<br>'.join(f'{w} <small class="in">{EN[w]}</small>' for w in why), yes(link), yes(track))
               for ko, en, group, why, link, track, _ in apple()])

PLAY_WHY = '분석<br>광고 또는 마케팅<br>사기 예방, 보안, 규정 준수'
PLAY = table(['항목', '수집', '공유', '목적 (모두)'], [
    ('<b>대략적인 위치</b><small>위치 · IP 주소로 짐작하는 지역</small>', yes(1), yes(1), PLAY_WHY),
    ('<b>앱 상호작용</b><small>앱 활동</small>', yes(1), yes(1), PLAY_WHY),
    ('<b>진단</b><small>앱 정보 및 성능</small>', yes(1), yes(1), PLAY_WHY),
    ('<b>기기 또는 기타 ID</b><small>기기 또는 기타 ID</small>', yes(1), yes(1), PLAY_WHY),
])


def qa(rows):
    return '<dl>' + ''.join(f'<div><dt>{q}</dt><dd>{a}</dd></div>' for q, a in rows) + '</dl>'


PHOTO = ('휴대폰 갤러리 전체를 종류와 여행별로 나누고, 비슷하거나 흐린 사진을 찾아 지우는 것이 이 앱의 핵심 기능입니다. '
         '모든 사진을 서로 비교해야 하고, 새 사진이 생길 때마다 이어서 정리하므로 한 번만 고르는 사진 선택 도구로는 기능을 제공할 수 없습니다. '
         '사진은 기기 안에서만 분석하며 밖으로 보내지 않습니다.')

PAGE = f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>나의 사진 개인정보 신고서</title>
<meta name="claude:search" content="나의 사진 앱의 앱스토어와 구글 플레이 개인정보 신고 답안. 스토어 화면에서 골라야 할 항목과 목적을 표로 보여주고, 사진 권한 설명 글을 복사할 수 있다. 흑백의 단순한 화면이다.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
:root{{color-scheme:light dark;--bg:light-dark(#fff,#000);--ink:light-dark(#000,#fff);--dim:light-dark(#6c6c70,#98989f);--card:light-dark(#f2f2f7,#1c1c1e);--line:light-dark(#e5e5ea,#2c2c2e)}}
:root[data-theme=light]{{color-scheme:light}}:root[data-theme=dark]{{color-scheme:dark}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 "Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif;letter-spacing:-.01em;word-break:keep-all;overflow-wrap:anywhere}}
main{{max-width:880px;margin:auto;padding:40px 20px 72px}}
h1{{font-size:clamp(30px,5vw,44px);line-height:1.1;letter-spacing:-.04em;margin:0 0 10px}}
h2{{font-size:24px;letter-spacing:-.03em;margin:52px 0 4px}}h3{{font-size:17px;margin:28px 0 4px}}p{{margin:0 0 8px}}.dim,small{{color:var(--dim)}}
.note{{background:var(--card);border-radius:16px;padding:14px 18px;margin:20px 0 0}}
table{{width:100%;border-collapse:collapse}}th{{text-align:left;font-size:13px;font-weight:500;color:var(--dim)}}
th,td{{padding:12px 16px 12px 0;border-bottom:1px solid var(--line);vertical-align:top}}td:nth-child(n+3),th:nth-child(n+3){{white-space:nowrap}}.play td:last-child{{white-space:normal}}
small{{font-size:13px;display:block}}small.in{{display:inline}}
dl{{margin:0}}dl div{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;padding:12px 0;border-bottom:1px solid var(--line)}}dd{{margin:0;font-weight:600}}dt{{color:var(--dim)}}
button{{font:inherit;min-height:44px;padding:0 18px;border:0;border-radius:99px;background:var(--ink);color:var(--bg);cursor:pointer;font-weight:600}}:focus-visible{{outline:2px solid var(--ink);outline-offset:2px}}
@media(max-width:600px){{.stack thead{{display:none}}.stack tr{{display:block;padding:12px 0;border-bottom:1px solid var(--line)}}.stack td{{display:grid;grid-template-columns:84px minmax(0,1fr);border:0;padding:3px 0;white-space:normal!important}}.stack td::before{{content:attr(data-l);font-size:13px;color:var(--dim)}}.stack td:first-child{{display:block}}.stack td:first-child::before{{display:none}}}}
</style></head><body><main>
<h1>개인정보 신고서</h1>
<p class="dim">나의 사진 · 광고를 넣은 출시판 기준</p>
<p class="note"><b>광고가 실제로 들어간 앱을 제출할 때 쓰세요.</b> 지금 앱에는 아직 광고가 없고, 아이폰 추적 허용 창도 광고와 함께 들어가요. 추적에 ‘예’라고 적고 허용 창이 없는 앱을 내면 거절될 수 있어요.</p>

<h2>애플 앱스토어</h2>
<p class="dim">App Store Connect > 앱 > 앱이 수집하는 개인정보(App Privacy)</p>
<h3>먼저 묻는 것</h3>
{qa([('데이터를 수집하나요?', '예'), ('개인정보 처리방침 주소', '공개 주소를 정한 뒤 입력'), ('연령 등급 질문의 ‘광고’', '예')])}
<h3>고를 항목 {len(NAMES)}개</h3>
{APPLE}
<p class="note">‘사진 또는 비디오’는 <b>고르지 않아요.</b> 애플이 말하는 수집은 기기 밖으로 보내는 것인데, 이 앱은 사진을 보내지 않아요. 이메일, 이름, 정확한 위치도 고르지 않아요.</p>

<h2>구글 플레이</h2>
<p class="dim">Play Console > 정책 및 프로그램 > 앱 콘텐츠</p>
<h3>데이터 보안</h3>
{qa([('필수 사용자 데이터를 수집하거나 공유하나요?', '예'), ('전송 중에 암호화되나요?', '예'), ('앱에서 계정을 만들 수 있나요?', '아니요'), ('데이터 삭제를 요청할 방법을 제공하나요?', '아니요')])}
<h3>고를 항목 4개</h3>
<div class="play">{PLAY}</div>
<p class="note">항목마다 이어서 묻는 질문에는 <b>‘일시적으로 처리’는 아니요, ‘필수인가요’는 수집 필수</b>로 답해요. ‘사진 및 동영상’은 휴대폰 안에서만 쓰므로 고르지 않아요.</p>
<h3>다른 신고</h3>
{qa([('광고가 있나요?', '예'), ('광고 ID를 쓰나요?', '예. 용도는 광고 또는 마케팅, 분석, 사기 예방'), ('타겟층', '16~17세, 18세 이상'), ('어린이의 관심을 끌 수 있나요?', '아니요')])}
<h3>사진 및 동영상 권한을 쓰는 까닭</h3>
<p id="why">{PHOTO}</p>
<button id="copy">복사</button>

<h2>근거</h2>
<p>애플 항목은 도구 안에 들어 있는 신고 파일을 그대로 합쳤어요. 서로 답이 다르면 더 넓은 쪽을 골랐어요.</p>
{table(['항목', '신고한 도구'], [(f'<b>{r[0]}</b>', ', '.join(r[6])) for r in apple()])}
<p class="note">구글 항목은 구글이 공개한 광고 도구와 ML Kit 안내를 바탕으로 했어요. 원문은 직접 열어 보지 못했으니, 제출 전에 <a href="https://developers.google.com/admob/android/privacy/play-data-disclosure" style="color:inherit">광고 도구 안내</a>와 <a href="https://developers.google.com/ml-kit/android-data-disclosure" style="color:inherit">ML Kit 안내</a>를 한 번 비교해 주세요. 스토어 화면의 한국어 이름은 조금 다를 수 있어요.</p>
</main><script>{{const b=document.getElementById('copy');b.onclick=async()=>{{try{{await navigator.clipboard.writeText(document.getElementById('why').textContent);b.textContent='복사했어요'}}catch{{b.textContent='글을 길게 눌러 복사해 주세요'}}}}}}</script></body></html>
'''
open(sys.argv[1], 'w').write(PAGE)
