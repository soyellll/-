// 아이콘 512, 구글 대표 그림 1024×500을 만들고 모두 JPG로 바꿔 스토어에 올릴 폴더로 정리한다. 개인정보 처리방침도 함께 넣는다.
//   node store/pack.js <shots.js 출력> <글꼴 폴더> <listing.json> <결과 폴더>
// 안드로이드 앱은 아직 없어 구글 화면 사진은 만들지 않는다. 글과 그림만 미리 준비한다.
const {chromium} = require('playwright'), fs = require('fs'), path = require('path'), {pathToFileURL} = require('url');
const [shots, data, listing, out] = process.argv.slice(2), root = path.join(__dirname, '..');
const NAME = {ko: '한국어', en: '영어', ja: '일본어', hans: '중국어_간체', hant: '중국어_번체'}, TAG = {hans: 'zh-Hans', hant: 'zh-Hant'};
const SIZES = {iphone: [['애플_아이폰_큰화면', 1320, 2868], ['애플_아이폰_중간화면', 1206, 2622]], ipad: [['애플_아이패드', 2064, 2752]]};
const text = JSON.parse(fs.readFileSync(listing)), policy = path.join(root, 'docs/privacy.html');
const url = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString('base64')}`;
const icon = url(path.join(root, 'native/ios/MyNotes/Assets.xcassets/AppIcon.appiconset/icon.png'), 'image/png');
const LABEL = {name: '이름', subtitle: '부제', promo: '홍보 문구', keywords: '검색어', short: '짧은 설명', description: '설명', new: '새로운 기능', item: '앱내 구입 이름', itemtext: '앱내 구입 설명'};
(async () => {
  const b = await chromium.launch();
  const draw = async (w, h, html, file, type) => {
    fs.mkdirSync(path.dirname(file), {recursive: true});
    const p = await b.newPage({viewport: {width: w, height: h}});
    await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden;background:#fff}img{display:block;width:100%;height:100%}</style>${html}`);
    await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
    const wide = await p.evaluate(() => [...document.querySelectorAll('h1,p')].some(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth - 24)); if (wide) throw new Error('글이 넘침 ' + file);
    await p.screenshot({path: file, ...(type === 'png' ? {} : {type: 'jpeg', quality: 93})}); await p.close();
  };
  await draw(512, 512, `<img src="${icon}">`, path.join(out, '구글_아이콘_512.png'), 'png');
  await Promise.all(Object.entries(NAME).map(async ([l, name]) => {
    for (const [d, sizes] of Object.entries(SIZES)) for (const f of fs.readdirSync(path.join(shots, l, d))) for (const [folder, w, h] of sizes)
      await draw(w, h, `<img src="${url(path.join(shots, l, d, f), 'image/png')}">`, path.join(out, name, folder, f.replace('.png', '.jpg')));
    const cjk = l.startsWith('han'), font = w => url(cjk ? path.join(data, `${l}-${w}.otf`) : path.join(root, `../assets/fonts/Pretendard${l === 'ja' ? 'JP' : ''}-${w}.otf`), 'font/otf');
    await draw(1024, 500, `<style>@font-face{font-family:S;font-weight:700;src:url(${font('Bold')})}@font-face{font-family:S;font-weight:500;src:url(${font('Regular')})}
body{background:#F2F2F7!important;font-family:S;display:flex;align-items:center;justify-content:center;gap:52px;color:#000;white-space:nowrap}img{width:208px!important;height:208px!important;border-radius:47px;box-shadow:0 10px 34px rgba(0,0,0,.12)}
h1{font-size:76px;letter-spacing:-.04em;line-height:1.15}p{font-size:29px;font-weight:500;color:#6c6c70;margin-top:14px}</style><img src="${icon}"><div><h1>${text[l].app}</h1><p>${text[l].apple.subtitle}</p></div>`, path.join(out, name, '구글_대표그림_1024x500.jpg'));
    for (const [s, label] of [['apple', '애플'], ['google', '구글']])
      fs.writeFileSync(path.join(out, name, `소개글_${label}.txt`), Object.entries(text[l][s]).map(([k, v]) => `── ${LABEL[k]} ──\n${v}\n`).join('\n'));
    const p = await b.newPage(); await p.goto(pathToFileURL(policy) + '?lang=' + (TAG[l] || l));
    fs.writeFileSync(path.join(out, name, '개인정보_처리방침.txt'), await p.evaluate(() => [...document.querySelector('article:not([hidden])').children].flatMap(e => e.tagName === 'UL' ? [...e.children].map(x => '• ' + x.innerText) : [(e.tagName === 'H2' ? '\n' : '') + e.innerText]).join('\n') + '\n')); await p.close();
    console.log(name);
  }));
  fs.copyFileSync(path.join(__dirname, '개인정보_신고.md'), path.join(out, '개인정보_신고.md'));
  fs.cpSync(path.join(root, 'docs'), path.join(out, '개인정보_처리방침_웹페이지'), {recursive: true});
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
