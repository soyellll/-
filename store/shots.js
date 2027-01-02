// 스토어 화면 사진을 만든다. 체험판(build/web)에 언어별 예시 보관함을 넣고 실제 앱 화면을 찍은 뒤 설명을 얹는다.
//   node store/shots.js <예시 보관함 폴더> <출력 폴더> <언어,...> <iphone,ipad,android>
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
const [data, out, langs, devices] = process.argv.slice(2), root = path.join(__dirname, '..');
const captions = JSON.parse(fs.readFileSync(path.join(__dirname, 'captions.json')));
const LOCALE = {ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', hans: 'zh-CN', hant: 'zh-TW'};
const QUERY = {ko: '카페', en: 'Food', ja: 'カフェ', hans: '咖啡', hant: '咖啡'};
// 완성 크기(w, h)와 앱 화면 크기(app), 기기 그림의 위치(top)·폭(wide), 상태 표시줄 높이(bar)
const DEVICE = {
  iphone: {w: 1320, h: 2868, app: [402, 874], top: 640, wide: 980, bar: 0, inset: 59, round: 55, edge: 22, title: 112, sub: 50, pad: 150},
  ipad: {w: 2064, h: 2752, app: [820, 1156], top: 600, wide: 1440, bar: 24, inset: 0, round: 24, edge: 34, title: 124, sub: 56, pad: 130},
  android: {w: 1080, h: 1920, app: [412, 887], top: 415, wide: 640, bar: 28, inset: 0, round: 32, edge: 14, title: 78, sub: 34, pad: 92},
};
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.otf': 'font/otf'};

async function shoot(browser, lang, name) {
  const d = DEVICE[name], [W, H] = d.app, T = d.inset, shots = {};
  const ctx = await browser.newContext({viewport: {width: W, height: H}, deviceScaleFactor: Math.min(3, d.wide / W * 1.05), locale: LOCALE[lang], colorScheme: 'light'});
  await ctx.addInitScript(v => Object.defineProperty(navigator, 'platform', {get: () => v}), name === 'android' ? 'Linux armv8l' : 'iPhone');
  await ctx.addInitScript(() => { window.noDemoAds = true; });
  const p = await ctx.newPage();
  p.on('pageerror', e => { throw e; });
  await p.route('**/*', r => {
    let f = decodeURIComponent(new URL(r.request().url()).pathname);
    if (f.endsWith('demo/photos.json')) return r.fulfill({path: path.join(data, lang + '.json'), contentType: MIME['.json']});
    f = path.join(root, 'build/web', f);
    if (!fs.existsSync(f)) return r.abort();
    if (!f.endsWith('index.html')) return r.fulfill({path: f, contentType: MIME[path.extname(f)] || 'application/octet-stream'});
    r.fulfill({contentType: 'text/html', body: fs.readFileSync(f, 'utf8')
      .replace('matchMedia("(min-width:821px)").matches', String(T > 0))
      .replace('</style>', '.about{display:none!important}.phone{position:fixed;inset:0;width:100vw!important;height:100vh!important;max-height:none;margin:0!important}#app{border:0!important}</style>')});
  });
  const wait = t => p.waitForTimeout(t), hit = async (x, y, t = 900) => { await p.mouse.click(x, y); await wait(t); };
  const snap = async k => { await p.mouse.move(W / 2, H - 2); await wait(350); shots[k] = (await p.screenshot()).toString('base64'); };
  const back = () => hit(26, T + 24), tidy = () => hit(W / 2 + 40, H - T / 2 - 32), library = () => hit(W / 2 - 40, H - T / 2 - 32);
  await p.goto('http://demo.local/index.html');
  await p.waitForFunction(() => !document.getElementById('wait') || window.demoLang, null, {timeout: 30000});
  await wait(3500);
  // 태블릿은 글자와 줄 간격이 커서 누를 자리가 다르다.
  const at = name === 'ipad' ? {start: 284, trip: 460, one: 106, similar: 160, food: [500, 865], del: [W / 2 + 130, H - 44]}
    : {start: T + 229, trip: T + 361, one: T + 83, similar: T + 127, food: [120, T + 966], del: [W / 2 + W * .29, H - T / 2 - 46]};
  await tidy();
  await hit(W / 2, at.start);
  await wait(9500);
  await snap('home');
  await hit(120, at.trip); await snap('trip'); await back();
  // 아래쪽 앨범은 화면을 잠깐 길게 늘려서 누른다.
  await p.setViewportSize({width: W, height: 1500}); await wait(900);
  await hit(...at.food); await p.setViewportSize({width: W, height: H}); await wait(700); await snap('food'); await back();
  // 밀다가 멈춘 모습을 찍고, 도로 내려서 지우지 않는다.
  await hit(200, at.one);
  await p.mouse.move(W / 2, H * .55); await p.mouse.down();
  for (let i = 1; i <= 9; i++) { await p.mouse.move(W / 2, H * .55 - i * H * .032); await wait(16); }
  await wait(200); shots.swipe = (await p.screenshot()).toString('base64');
  await p.mouse.move(W / 2, H * .55, {steps: 9}); await wait(200); await p.mouse.up(); await wait(800);
  await back();
  await hit(200, at.similar); await hit(W - 34, T + 24, 600); await snap('similar');
  await hit(...at.del, 1400); await snap('review');
  await back(); await hit(W - 34, T + 24, 600); await back(); await library();
  await (name === 'ipad' ? hit(W - (lang === 'en' ? 93 : 80), 54) : hit(W - 68, T + 36)); await hit(Math.min(W / 2, 250), T + 20, 500);
  await p.keyboard.type(QUERY[lang]); await wait(1500); await snap('search');
  await ctx.close();
  return shots;
}

const FONT = {ko: 'Pretendard', en: 'Pretendard', ja: 'PretendardJP'};
async function compose(browser, lang, name, shots) {
  const d = DEVICE[name], k = d.wide / d.app[0], dir = path.join(out, lang, name);
  fs.mkdirSync(dir, {recursive: true});
  const p = await browser.newPage({viewport: {width: d.w, height: d.h}});
  const font = f => `data:font/otf;base64,${fs.readFileSync(f).toString('base64')}`;
  const face = w => FONT[lang] ? font(path.join(root, `assets/fonts/${FONT[lang]}-${w}.otf`)) : null;
  // 중국어는 캡션 글자만 담아 둔 글꼴을 쓴다: <예시 보관함 폴더>/<언어>-Bold.otf
  const [bold, regular] = FONT[lang] ? [face('Bold'), face('Medium')] : [font(path.join(data, `${lang}-Bold.otf`)), font(path.join(data, `${lang}-Regular.otf`))];
  let n = 1;
  for (const [key, [title, sub]] of Object.entries(captions[lang])) {
    const bar = d.bar * k, r = d.round * k;
    await p.setContent(`<style>
@font-face{font-family:S;font-weight:700;src:url(${bold})}@font-face{font-family:S;font-weight:500;src:url(${regular})}
*{margin:0;box-sizing:border-box}body{width:${d.w}px;height:${d.h}px;overflow:hidden;background:#F2F2F7;font-family:S;text-align:center;color:#000;word-break:keep-all}
h1{position:absolute;top:${d.pad}px;width:100%;font-size:${d.title}px;line-height:1.22;letter-spacing:-.03em;white-space:pre-line}
p{position:absolute;top:${d.pad + d.title * 2.44 + d.sub * .75}px;width:100%;font-size:${d.sub}px;line-height:1.3;font-weight:500;letter-spacing:-.01em;color:#6c6c70}
div.f{position:absolute;top:${d.top}px;left:${(d.w - d.wide) / 2 - d.edge}px;width:${d.wide + d.edge * 2}px;border:${d.edge}px solid #000;border-radius:${r + d.edge}px;background:#fff;overflow:hidden;box-shadow:0 ${d.w * .02}px ${d.w * .06}px rgba(0,0,0,.14)}
.b{height:${bar}px;position:relative}.b span{position:absolute;left:${20 * k}px;top:${bar * .3}px;font-size:${13 * k}px;line-height:1;font-weight:700}
.b i{position:absolute;right:${20 * k}px;top:${bar * .36}px;width:${20 * k}px;height:${10 * k}px;border:${1.2 * k}px solid #000;border-radius:${3 * k}px;padding:${1.3 * k}px}.b i:after{content:"";display:block;height:100%;background:#000;border-radius:${k}px}
.b u{position:absolute;left:50%;top:${bar * .28}px;width:${13 * k}px;height:${13 * k}px;margin-left:${-6.5 * k}px;border-radius:50%;background:#000}
img{display:block;width:100%}</style><h1>${title}</h1><p>${sub}</p>
<div class="f">${bar ? `<div class="b"><span>12:00</span>${name === 'android' ? '<u></u>' : ''}<i></i></div>` : ''}<img src="data:image/png;base64,${shots[key]}"></div>`);
    await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll('h1,p')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > innerWidth * .92; }).map(e => e.textContent));
    const lines = await p.evaluate(() => Math.round(document.querySelector('h1').offsetHeight / parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)));
    if (over.length || lines !== 2) console.log('설명이 넘침', lang, name, key, over, lines);
    await p.screenshot({path: path.join(dir, `${n++}_${key}.png`)});
  }
  await p.close();
}

(async () => {
  const browser = await chromium.launch();
  await Promise.all(devices.split(',').map(async name => {
    for (const lang of langs.split(',')) { await compose(browser, lang, name, await shoot(browser, lang, name)); console.log(lang, name); }
  }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
