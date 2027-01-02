"""개인정보 처리방침(4개 언어) 페이지를 만든다. 글꼴은 쓰인 글자만 담아 한 파일로 만든다.
   python3 store/privacy.py <PretendardJP-Regular.otf, -Bold.otf가 있는 폴더> [시행일] [문의 이메일]
시행일이나 문의 이메일이 바뀌면 값을 넣어 다시 만든다."""
import base64, io, os, sys
from fontTools import subset

fonts, date, mail = sys.argv[1], (sys.argv[2:] + ['2027-01-03'])[0], (sys.argv[3:] + ['leyloslog@gmail.com'])[0]
A = lambda u, t: f'<a href="{u}">{t}</a>'
CF, GG, WM, JD = 'https://www.cloudflare.com/privacypolicy/', 'https://policies.google.com/privacy', 'https://foundation.wikimedia.org/wiki/Policy:Privacy_policy', 'https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net'
# (언어, 버튼 이름, 제목, 앱 이름, 시행일, 요약, [(소제목, [문단 또는 목록])])
P = [
('ko', '한국어', '개인정보 처리방침', '나의 책장', '시행일',
 '책과 영화 기록, 메모, 사진은 기기 안에만 저장해요. 회원 가입, 광고, 추적이 없어요. 다만 책이나 영화를 검색하면 검색어를 서버로 보내고, 화면 글꼴 등을 받을 때 외부 서비스에 접속해요.', [
 ('1. 기기 안에만 저장하는 정보', ['아래 정보는 기기 안에 저장하고 개발자에게 보내지 않아요. 개발자는 이 정보를 볼 수 없어요.',
  ['책과 영화의 제목, 상태, 날짜, 별점, 한줄평, 독서 시간', '메모, 구절, 포스트잇, 컬렉션', '직접 넣은 표지와 사진, 사진에서 읽은 글자', '언어, 화면, 검색 서버 설정'],
  '홈 화면 위젯도 기기 안에 있는 기록으로 그려요. 기기 백업을 켜 두었다면 내 애플 또는 구글 계정의 백업에 이 정보가 들어갈 수 있어요.']),
 ('2. 검색할 때 보내는 정보', ['책이나 영화를 검색하거나 바코드를 찍거나 여러 제목을 한꺼번에 가져오면, 찾는 데 필요한 정보만 보내요. 별점, 메모, 사진은 보내지 않아요.',
  ['검색 서버(Cloudflare): 검색어, 바코드 번호, 고른 작품의 번호를 보내요. 인터넷에 접속할 때 전달되는 IP 주소와 기기 종류도 함께 전달돼요. 오류를 찾으려고 이런 요청 기록이 며칠 동안 남을 수 있어요. ' + A(CF, 'Cloudflare 개인정보처리방침'),
   '예스24, 영화진흥위원회, 구글 북스: 검색 서버가 대신 물어봐서 검색어나 작품 번호만 전달돼요. 구글 북스에는 접속한 나라도 전달돼요. 내 IP 주소는 전달하지 않아요. ' + A(GG, '구글 개인정보처리방침'),
   '위키데이터, 위키백과: 영화를 여기서 찾거나 영화 창을 열어 소개 글을 볼 때는 기기에서 바로 접속하므로 검색어나 영화 제목, IP 주소가 전달돼요. ' + A(WM, '위키미디어 개인정보 보호정책')]]),
 ('3. 글꼴과 도구를 받을 때', ['화면 글꼴과, 바코드나 사진 속 글자를 읽는 도구는 jsDelivr에서 받아요. 이때 IP 주소와 기기 종류가 전달돼요. 바코드와 글자는 기기 안에서 읽고, 사진은 보내지 않아요. ' + A(JD, 'jsDelivr 개인정보처리방침')]),
 ('4. 권한', [['카메라: 바코드를 읽고 표지나 문장을 찍을 때 써요. 거절해도 직접 적거나 사진을 골라 넣을 수 있어요.', '사진에 저장: 정산 이미지와 비디오, 구절 이미지를 사진 앱에 넣을 때만 써요.', '움직임 센서: 둘러보기 화면에서 기울기에 따라 책장을 움직일 때만 써요. 측정값은 저장하거나 보내지 않아요.'], '권한은 기기 설정에서 언제든 바꿀 수 있어요.']),
 ('5. 보관과 삭제', ['기록은 직접 지우기 전까지 기기에 남아요. 앱을 지우면 함께 지워지고 되살릴 수 없으니, 필요하면 설정의 백업에서 파일로 저장해 두세요. 백업 파일은 직접 고른 곳에만 저장돼요. 내 계정에 남은 기기 백업은 기기 설정에서 지울 수 있어요.']),
 ('6. 판매와 추적', ['개인정보를 팔지 않아요. 광고에 쓰지 않고, 다른 앱이나 웹사이트에서의 활동도 추적하지 않아요. 2번과 3번에 적은 곳 말고는 정보를 보내지 않아요.']),
 ('7. 내 권리와 문의', [f'기록은 앱에서 직접 보고 고치고 지울 수 있어요. 궁금한 점이나 서버에 남은 요청 기록에 관한 문의는 {mail}로 보내 주세요. 문의하실 때 적은 이메일 주소와 내용은 답변에만 쓰고, 처리가 끝나면 지워요.']),
 ('8. 바뀔 때', ['내용이 바뀌면 이 페이지에 새 시행일과 함께 올려요.'])]),
('en', 'English', 'Privacy Policy', 'My Bookshelf', 'Effective',
 'Your book and film records, notes, and photos are stored only on your device. There are no accounts, ads, or tracking. When you search for a book or film, however, your search is sent to a server, and the app connects to outside services to get things like its font.', [
 ('1. Information stored only on your device', ['The following is stored on your device and is not sent to the developer, who cannot see it.',
  ['Titles, status, dates, ratings, short reviews, and reading time for books and films', 'Notes, saved lines, sticky notes, and collections', 'Covers and photos you add, and text read from photos', 'Language, display, and search server settings'],
  'Home Screen widgets are also drawn from the records on your device. If device backup is on, this information may be included in the backup in your own Apple or Google account.']),
 ('2. Information sent when you search', ['When you search for a book or film, scan a barcode, or import a list of titles, only what is needed to find them is sent. Your ratings, notes, and photos are not.',
  ['Search server (Cloudflare): receives your search text, barcode number, and the ID of the title you pick. Your IP address and device type are also passed along, as with any internet connection. Records of these requests may be kept for several days to find errors. ' + A(CF, 'Cloudflare Privacy Policy'),
   'YES24, the Korean Film Council, and Google Books: the search server asks on your behalf, so they receive only the search text or title ID. Google Books also receives the country you are connecting from. Your IP address is not passed on. ' + A(GG, 'Google Privacy Policy'),
   'Wikidata, Wikipedia: when you look up films here, or open a film to read its introduction, your device connects directly, so your search text or the film title and your IP address are sent. ' + A(WM, 'Wikimedia Privacy Policy')]]),
 ('3. When the app gets fonts and tools', ['The display font and the tools that read barcodes and text in photos come from jsDelivr, which receives your IP address and device type. Barcodes and text are read on your device, and your photos are not sent. ' + A(JD, 'jsDelivr Privacy Policy')]),
 ('4. Permissions', [['Camera: used to read barcodes and to take pictures of covers or passages. If you decline, you can still type or choose a photo.', 'Add to Photos: used only to save report images and videos and quote images to your photo library.', 'Motion sensor: used only to move the shelf as you tilt your phone in Look around. Readings are never stored or sent.'], 'You can change permissions at any time in your device’s settings.']),
 ('5. Storage and deletion', ['Your records stay on your device until you delete them. Deleting the app deletes them too, and they cannot be recovered, so save a backup file from Settings if you want to keep them. Backup files are saved only where you choose. You can delete device backups in your account from your device’s settings.']),
 ('6. Selling and tracking', ['Your personal information is not sold or used for ads, and the app does not track your activity across other apps or websites. Information is not sent anywhere other than the places listed in sections 2 and 3.']),
 ('7. Your rights and contact', [f'You can view, change, and delete your records in the app. For questions, including about request records kept on the server, write to {mail}. Your email address and message are used only to reply, and are deleted once the matter is closed.']),
 ('8. Changes', ['If this policy changes, the new version will be posted on this page with a new effective date.'])]),
('ja', '日本語', 'プライバシーポリシー', 'わたしの本棚', '施行日',
 '本と映画の記録、メモ、写真は端末の中だけに保存します。会員登録、広告、トラッキングはありません。ただし、本や映画を検索すると検索語をサーバーに送信し、画面のフォントなどを受け取るときに外部サービスに接続します。', [
 ('1. 端末の中だけに保存する情報', ['次の情報は端末の中に保存し、開発者には送信しません。開発者が見ることはできません。',
  ['本と映画のタイトル、状態、日付、評価、ひとこと感想、読書時間', 'メモ、文章、付せん、コレクション', '自分で入れた表紙と写真、写真から読み取った文字', '言語、表示、検索サーバーの設定'],
  'ホーム画面のウィジェットも、端末の中の記録から表示します。端末のバックアップをオンにしている場合、ご自身のAppleまたはGoogleアカウントのバックアップに含まれることがあります。']),
 ('2. 検索するときに送信する情報', ['本や映画を検索したとき、バーコードを読み取ったとき、複数のタイトルをまとめて取り込んだときは、探すために必要な情報だけを送信します。評価、メモ、写真は送信しません。',
  ['検索サーバー（Cloudflare）：検索語、バーコード番号、選んだ作品の番号を送信します。インターネット接続時に伝わるIPアドレスと端末の種類も送信されます。不具合を調べるため、こうしたリクエストの記録が数日間残ることがあります。' + A(CF, 'Cloudflareのプライバシーポリシー'),
   'YES24、韓国映画振興委員会、Google Books：検索サーバーが代わりに問い合わせるため、検索語または作品番号だけが伝わります。Google Booksには接続元の国も伝わります。IPアドレスは伝えません。' + A(GG, 'Googleのプライバシーポリシー'),
   'ウィキデータ、ウィキペディア：映画をここで探すときや、映画を開いて紹介文を見るときは端末から直接接続するため、検索語または映画の題名とIPアドレスが伝わります。' + A(WM, 'ウィキメディアのプライバシーポリシー')]]),
 ('3. フォントとツールを受け取るとき', ['画面のフォントと、バーコードや写真の文字を読み取るツールはjsDelivrから受け取ります。このとき、IPアドレスと端末の種類が伝わります。バーコードと文字は端末の中で読み取り、写真は送信しません。' + A(JD, 'jsDelivrのプライバシーポリシー')]),
 ('4. 権限', [['カメラ：バーコードの読み取りと、表紙や文章の撮影に使います。許可しなくても、入力したり写真を選んだりできます。', '写真への追加：まとめの画像と動画、文章の画像を写真アプリに保存するときだけ使います。', 'モーションセンサー：「見てまわる」画面で、傾きに合わせて本棚を動かすときだけ使います。測定値は保存も送信もしません。'], '権限は端末の設定からいつでも変更できます。']),
 ('5. 保存と削除', ['記録は、ご自身で削除するまで端末に残ります。アプリを削除すると記録も削除され、元に戻せません。必要な場合は、設定のバックアップからファイルに保存してください。バックアップファイルは、ご自身で選んだ場所にだけ保存されます。アカウントに残った端末のバックアップは、端末の設定から削除できます。']),
 ('6. 販売とトラッキング', ['個人情報を販売したり、広告に使ったりしません。他のアプリやウェブサイトでの行動も追跡しません。2と3に記載した相手のほかに情報を送信することはありません。']),
 ('7. お客様の権利とお問い合わせ', [f'記録はアプリの中で確認、変更、削除できます。ご質問や、サーバーに残るリクエストの記録に関するお問い合わせは{mail}までお送りください。いただいたメールアドレスと内容は返信にのみ使い、対応が終わりしだい削除します。']),
 ('8. 変更するとき', ['内容を変更する場合は、新しい施行日とともにこのページに掲載します。'])]),
('zh-Hans', '简体中文', '隐私政策', '我的书架', '生效日期',
 '图书和电影记录、笔记和照片只保存在你的设备中。无需注册，没有广告，也不进行跟踪。但搜索图书或电影时，搜索词会发送到服务器；获取界面字体等内容时，也会连接外部服务。', [
 ('1. 只保存在设备中的信息', ['以下信息保存在设备中，不会发送给开发者，开发者也无法查看。',
  ['图书和电影的名称、状态、日期、评分、短评和阅读时间', '笔记、摘录、便利贴和收藏集', '你添加的封面和照片，以及从照片中识别的文字', '语言、显示和搜索服务器设置'],
  '主屏幕小组件也使用设备中的记录显示。如果开启了设备备份，这些信息可能会包含在你自己的 Apple 或 Google 账户备份中。']),
 ('2. 搜索时发送的信息', ['搜索图书或电影、扫描条形码或批量导入名称时，只发送查找所需的信息，不会发送评分、笔记和照片。',
  ['搜索服务器（Cloudflare）：接收搜索词、条形码编号和所选作品的编号。连接网络时，IP 地址和设备类型也会一并传送。为查找错误，这些请求记录可能会保留数天。' + A(CF, 'Cloudflare 隐私政策'),
   'YES24、韩国电影振兴委员会和 Google Books：由搜索服务器代为查询，因此只会收到搜索词或作品编号。Google Books 还会收到你连接网络时所在的国家或地区。不会转发你的 IP 地址。' + A(GG, 'Google 隐私权政策'),
   '维基数据、维基百科：在此查找电影，或打开电影查看简介时，设备会直接连接，因此会发送搜索词或电影名称以及 IP 地址。' + A(WM, '维基媒体隐私政策')]]),
 ('3. 获取字体和工具时', ['界面字体，以及识别条形码和照片文字的工具来自 jsDelivr，此时会传送 IP 地址和设备类型。条形码和文字识别在设备中完成，不会发送照片。' + A(JD, 'jsDelivr 隐私政策')]),
 ('4. 权限', [['相机：用于扫描条形码，以及拍摄封面或文字。拒绝后仍可手动输入或选择照片。', '添加到照片：仅用于将统计图片和视频、摘录图片保存到相册。', '运动传感器：仅用于在“浏览”画面中随倾斜移动书架。测量值不会保存或发送。'], '可以随时在设备设置中更改权限。']),
 ('5. 保存与删除', ['记录会一直保留在设备中，直到你自行删除。删除 App 时记录也会一并删除，且无法恢复，如需保留，请在设置的备份中保存为文件。备份文件只会保存到你选择的位置。账户中的设备备份可以在设备设置中删除。']),
 ('6. 出售与跟踪', ['不会出售个人信息或将其用于广告，也不会跟踪你在其他 App 或网站上的活动。除第 2 和第 3 条列出的服务外，不会向其他地方发送信息。']),
 ('7. 你的权利与联系方式', [f'你可以在 App 中查看、修改和删除记录。如有疑问，或想咨询服务器上保留的请求记录，请发送邮件至 {mail}。你的邮箱地址和内容仅用于回复，处理完毕后即删除。']),
 ('8. 变更', ['如内容有变更，会在本页面公布新版本和新的生效日期。'])]),
]
part = lambda x: '<ul>' + ''.join(f'<li>{i}</li>' for i in x) + '</ul>' if isinstance(x, list) else f'<p>{x}</p>'
arts = '\n'.join(f'<article lang="{l}"{"" if l == "ko" else " hidden"}>\n<h1>{t}</h1>\n<p class="date">{app} · {when} {date}</p>\n<p class="sum">{s}</p>\n' + '\n'.join(f'<h2>{h}</h2>\n' + '\n'.join(map(part, b)) for h, b in secs) + '\n</article>' for l, _, t, app, when, s, secs in P)
nav = ''.join(f'<button data-to="{l}" lang="{l}">{n}</button>' for l, n, *_ in P)


def font(w):
    o = subset.Options(flavor='woff2', layout_features=['kern', 'palt'], desubroutinize=True)
    f = subset.load_font(os.path.join(fonts, f'PretendardJP-{w}.otf'), o)
    s = subset.Subsetter(o); s.populate(text=arts + nav + '0123456789.@-_'); s.subset(f)
    b = io.BytesIO(); subset.save_font(f, b, o)
    return 'data:font/woff2;base64,' + base64.b64encode(b.getvalue()).decode()


html = f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>나의 책장 개인정보 처리방침</title>
<!-- 이 파일은 store/privacy.py가 만든다. 내용은 거기서 고친다. -->
<style>
@font-face{{font-family:Pretendard;font-weight:400;src:url({font('Regular')}) format("woff2")}}
@font-face{{font-family:Pretendard;font-weight:700;src:url({font('Bold')}) format("woff2")}}
:root{{--paper:#fff;--ink:#000;--soft:#f2f2f7;--dim:#6c6c70;color-scheme:light dark}}
@media (prefers-color-scheme:dark){{:root{{--paper:#000;--ink:#fff;--soft:#1c1c1e;--dim:#98989f}}}}
*{{box-sizing:border-box}}
html{{-webkit-text-size-adjust:100%}}
body{{margin:0;background:var(--paper);color:var(--ink);font:13px/1.6 Pretendard,-apple-system,"Noto Sans KR",sans-serif;letter-spacing:.01em;word-break:keep-all;overflow-wrap:anywhere}}
:lang(ja){{word-break:normal}}
:lang(zh-Hans){{font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif;word-break:normal}}
main{{max-width:720px;margin:auto;padding:20px 20px calc(48px + env(safe-area-inset-bottom))}}
nav{{display:flex;flex-wrap:wrap;gap:4px 16px;margin-bottom:22px}}
nav button{{height:32px;padding:0;border:0;background:none;color:var(--dim);font-size:13px;font-family:inherit;letter-spacing:0;cursor:pointer}}
nav button[aria-pressed=true]{{color:var(--ink);font-weight:700}}
nav button:focus-visible{{outline:2px solid var(--ink);outline-offset:2px;border-radius:4px}}
h1{{margin:0;font-size:28px;line-height:1.1;letter-spacing:-.02em}}
h2{{margin:22px 0 6px;font-size:15px;line-height:1.4}}
p,ul{{margin:0 0 6px}}ul{{padding-left:16px}}li{{margin-bottom:4px}}
.date{{margin-top:8px;color:var(--dim);font-size:12px}}
.sum{{margin:16px 0 0;padding:10px 14px;border-radius:16px;background:var(--soft)}}
a{{color:inherit;text-underline-offset:3px}}
article[hidden]{{display:none}}
@media (min-width:641px){{body{{font-size:16px;line-height:1.45;letter-spacing:-.018em}}main{{padding-top:48px}}h1{{font-size:48px;letter-spacing:-.04em}}h2{{margin-top:32px;font-size:20px}}.date{{font-size:15px}}.sum{{padding:14px 18px;border-radius:20px}}nav button{{height:44px;font-size:14px}}}}
</style>
</head>
<body>
<main>
<nav aria-label="Language">{nav}</nav>
{arts}
</main>
<script>
const all=[...document.querySelectorAll('article')],go=l=>{{all.forEach(a=>a.hidden=a.lang!==l);document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.to===l));document.documentElement.lang=l;document.title=all.find(a=>a.lang===l).querySelector('.date').textContent.split(' · ')[0]+' '+all.find(a=>a.lang===l).querySelector('h1').textContent}};
const fit=x=>({{ko:'ko',ja:'ja',zh:'zh-Hans'}})[(x||'').slice(0,2).toLowerCase()]||'en',pick=decodeURIComponent(location.hash.slice(1));
go(all.some(a=>a.lang===pick)?pick:fit(navigator.language));
document.querySelector('nav').onclick=e=>{{const l=e.target.dataset?.to;if(l){{go(l);history.replaceState(null,'','#'+l)}}}};
</script>
</body>
</html>
'''
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../docs/privacy.html'), 'w').write(html)
print('docs/privacy.html', len(html) // 1024, 'KB', '시행일', date, '문의', mail)
