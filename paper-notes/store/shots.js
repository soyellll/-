// 스토어 화면 사진을 만든다. 휴대폰 앱과 같은 방식(native/web의 다리)으로 app 폴더를 띄우고 예시 자료를 넣어 찍은 뒤 설명을 얹는다.
// 메뉴는 앱의 번역표(app/js/say.js), 예시 글은 demo.json에서 그 언어의 것을 쓴다.
//   VEROVIO=<verovio 패키지> node store/shots.js <글꼴 폴더> <출력 폴더> <언어,...> <iphone,ipad>
const {chromium} = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), demo = require('./demo.js');
const [data, out, langs, devices] = process.argv.slice(2), root = path.join(__dirname, '..'), web = path.join(root, 'native/web');
const captions = JSON.parse(fs.readFileSync(path.join(__dirname, 'captions.json')));
// 완성 크기(w, h)와 앱 화면 크기(app), 기기 그림의 위치(top)·폭(wide), 화면 위쪽에 비워 두는 높이(inset)
const DEVICE = {
  iphone: {w: 1320, h: 2868, app: [402, 874], top: 640, wide: 980, inset: 59, low: 34, round: 55, edge: 22, title: 112, sub: 50, pad: 150},
  ipad: {w: 2064, h: 2752, app: [820, 1180], top: 600, wide: 1440, inset: 24, low: 20, round: 24, edge: 34, title: 124, sub: 56, pad: 130},
};
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2'};
const LANG = {hans: 'zh-Hans', hant: 'zh-Hant'}, FONT = {ko: 'Pretendard', en: 'Pretendard', ja: 'PretendardJP'}, PHONE = {ja: 'Hiragino Sans', hans: 'PingFang SC', hant: 'PingFang TC'};
// 일본어와 중국어는 휴대폰에 든 글꼴을 쓰는데 여기에는 없으므로, 비슷한 글꼴에 그 이름을 붙여 찍는다. 중국어는 쓰는 글자만 담은 <글꼴 폴더>/<언어>-Bold.otf (store/cjk.py가 만든다)
const file = (l, w) => FONT[l] ? path.join(root, `../assets/fonts/${FONT[l]}-${w}.otf`) : path.join(data, `${l}-${w}.otf`);
const face = (l, name = 'P') => [['Regular', '100 500'], ['Bold', '600 900']].map(([w, n]) => `@font-face{font-family:"${name}";font-weight:${n};src:url(data:font/otf;base64,${fs.readFileSync(file(l, w)).toString('base64')})}`).join('');

async function shoot(browser, pdfs, lang, name) {
  const d = DEVICE[name], [W, H] = d.app, box = new Map(), part = new Map(), shots = {}, pad = name === 'ipad';
  const site = http.createServer((q, r) => { // App.swift의 NoteFiles와 같은 주소 규칙
    const u = decodeURIComponent(q.url.split('?')[0]), blob = u.startsWith('/_file/blobs/') && box.get('blobs|' + u.slice(13)), f = u.startsWith('/_native/') ? path.join(web, u.slice(9)) : path.join(root, 'app', u);
    if (!blob && !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    let b = blob || fs.readFileSync(f); if (u === '/index.html') b = String(b).replace(/https:\/\/cdn\.jsdelivr\.net\S+?\.css/, '_native/fonts/pretendard.css'); r.writeHead(200, {'content-type': MIME[path.extname(f)] || 'application/pdf'}); r.end(b);
  });
  await new Promise(r => site.listen(0, r));
  const ctx = await browser.newContext({viewport: {width: W, height: H}, deviceScaleFactor: Math.min(3, d.wide / W * 1.05), hasTouch: true, isMobile: !pad, locale: {ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', hans: 'zh-CN', hant: 'zh-TW'}[lang], timezoneId: 'Asia/Seoul', colorScheme: 'light'}), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(e.message));
  await p.route(u => u.hostname !== 'localhost', r => { errors.push('밖으로 나간 요청 ' + r.request().url()); return r.abort(); });
  await (await ctx.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', {insets: {top: d.inset, topMax: d.inset, bottom: d.low, bottomMax: d.low}});
  await p.exposeFunction('__phone', m => {
    const k = m.store + '|' + m.key;
    switch (m.op) {
      case 'list': return Object.fromEntries([...box].filter(([x]) => x.startsWith(m.store + '|' + m.prefix)).map(([x, v]) => [x.slice(m.store.length + 1), v]));
      case 'get': return box.get(k) ?? null; case 'has': return box.has(k); case 'set': box.set(k, m.value); return true; case 'del': box.delete(k); return true;
      case 'chunk': part.set(m.id, Buffer.concat([m.first ? Buffer.alloc(0) : part.get(m.id), Buffer.from(m.data, 'base64')])); return true;
      case 'keep': box.set(k, part.get(m.id)); part.delete(m.id); return true; default: return true;
    }
  });
  await p.addInitScript(l => { window.appLang = l; window.webkit = {messageHandlers: {note: {postMessage: m => window.__phone(m)}}}; }, LANG[lang] || lang);
  for (const f of ['pubmed', 'bridge', 'widget']) await p.addInitScript(fs.readFileSync(path.join(web, f + '.js'), 'utf8'));
  await p.goto(`http://localhost:${site.address().port}/index.html`); await p.waitForFunction(() => Store.state.remote === 'off');
  if (PHONE[lang]) { await p.addStyleTag({content: face(lang, PHONE[lang])}); await p.evaluate(n => Promise.all([400, 700].map(w => document.fonts.load(`${w} 16px "${n}"`))), PHONE[lang]); }
  const say = k => p.evaluate(k => $t(k), k);
  const wait = t => p.waitForTimeout(t), snap = async k => { await p.evaluate(() => { document.querySelector('#toast').hidden = true; }); await wait(500); shots[k] = (await p.screenshot()).toString('base64'); };
  const open = async (id) => { await p.evaluate(id => App.open(Store.items.get(id)), id); await p.waitForFunction(id => V.it?.id === id && (V.pages[0]?.el || document.querySelector('#doc textarea')), id); await wait(900); };
  const ids = await p.evaluate(demo.seed, pdfs); await wait(700);
  await p.evaluate(demo.PEN); await p.evaluate(demo.mark, [ids.paper, pad]); await wait(500);
  const both = p.locator(`text="${await say('노트까지 보기')}"`); if (pad && await both.isVisible()) await both.click(); await wait(600);
  if (!pad) await p.evaluate(() => { document.querySelector('#sc').scrollLeft += 268 * V.z; }); // 휴대폰은 본문 오른쪽과 여백이 함께 보이게
  await snap('paper');
  await open(ids.clin); await snap('clinical');
  await open(ids.score); await p.evaluate(demo.play, pad);
  const m = await p.locator('#metro').boundingBox(); await p.mouse.move(m.x + 40, m.y + 16); await p.mouse.down(); await p.mouse.move(m.x + 40, H - 190, {steps: 8}); await p.mouse.up(); await snap('score'); // 메트로놈 창을 아래로 옮긴다
  await open(ids.meet); await snap('meeting');
  await open(ids.lab); await p.evaluate(demo.gel); await p.evaluate(() => { const t = [...document.querySelectorAll('#doc h2')].find(e => e.textContent === $t(innerWidth < 640 ? '결과' : '방법')), s = document.querySelector('#sc'); s.scrollTop += t.getBoundingClientRect().top - s.getBoundingClientRect().top - 24; }); await snap('lab');
  await open(ids.exam); await p.click('#pip .xp'); await p.click('.pm'); for (const [i, v] of [[1, 1], [2, 4], [3, 2], [4, 3], [5, 1]]) await p.click(`.or[data-i="${i}"] [data-c="${v}"]`); await snap('exam');
  await p.click('#bback'); await wait(900); await snap('home');
  await ctx.close(); site.close(); if (errors.length) throw new Error(errors.join('\n'));
  return shots;
}

async function compose(browser, lang, name, shots) {
  const d = DEVICE[name], k = d.wide / d.app[0], dir = path.join(out, lang, name), pad = name === 'ipad';
  fs.mkdirSync(dir, {recursive: true});
  const p = await browser.newPage({viewport: {width: d.w, height: d.h}});
  const [bold, regular] = ['Bold', 'Regular'].map(w => 'data:font/otf;base64,' + fs.readFileSync(file(lang, w)).toString('base64'));
  let n = 1, bad = 0; const r = d.round * k, y = pad ? 7 : 24, f = pad ? 12 : 17;
  for (const [key, [title, sub]] of Object.entries(captions[lang])) {
    await p.setContent(`<style>
@font-face{font-family:S;font-weight:700;src:url(${bold})}@font-face{font-family:S;font-weight:500;src:url(${regular})}
*{margin:0;box-sizing:border-box}body{width:${d.w}px;height:${d.h}px;overflow:hidden;background:#F2F2F7;font-family:S;text-align:center;color:#000;word-break:keep-all}
h1{position:absolute;top:${d.pad}px;width:100%;font-size:${d.title}px;line-height:1.22;letter-spacing:-.03em;white-space:pre-line}
p{position:absolute;top:${d.pad + d.title * 2.44 + d.sub * .75}px;width:100%;font-size:${d.sub}px;line-height:1.3;font-weight:500;letter-spacing:-.01em;color:#6c6c70}
div.f{position:absolute;top:${d.top}px;left:${(d.w - d.wide) / 2 - d.edge}px;width:${d.wide + d.edge * 2}px;border:${d.edge}px solid #000;border-radius:${r + d.edge}px;background:#fff;overflow:hidden;box-shadow:0 ${d.w * .02}px ${d.w * .06}px rgba(0,0,0,.14)}
.f span{position:absolute;left:${(pad ? 20 : 52) * k}px;top:${y * k}px;font-size:${f * k}px;line-height:1;font-weight:700}
.f i{position:absolute;right:${(pad ? 20 : 44) * k}px;top:${(y + f * .12) * k}px;width:${f * 1.5 * k}px;height:${f * .75 * k}px;border:${1.2 * k}px solid #000;border-radius:${3.5 * k}px;padding:${1.4 * k}px}.f i:after{content:"";display:block;height:100%;background:#000;border-radius:${1.5 * k}px}
.f u{position:absolute;left:50%;top:${11 * k}px;width:${124 * k}px;height:${36 * k}px;margin-left:${-62 * k}px;border-radius:${18 * k}px;background:#000}
img{display:block;width:100%}</style><h1>${title}</h1><p>${sub}</p><div class="f"><img src="data:image/png;base64,${shots[key]}"><span>12:00</span>${pad ? '' : '<u></u>'}<i></i></div>`);
    await p.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
    const over = await p.evaluate(() => [...document.querySelectorAll('h1,p')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > innerWidth * .92; }).map(e => e.textContent));
    const lines = await p.evaluate(() => Math.round(document.querySelector('h1').offsetHeight / parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)));
    if (over.length || lines !== 2) { bad++; console.log('설명이 넘침', lang, name, key, over, lines); }
    await p.screenshot({path: path.join(dir, `${n++}_${key}.png`)});
  }
  await p.close(); return bad;
}

(async () => {
  const L = langs.split(','), first = await chromium.launch(), pdfs = await demo.docs(first, L, face); await first.close(); let bad = 0;
  await Promise.all(L.map(async lang => { // 날짜 칸은 브라우저를 띄운 언어의 모양으로 나온다
    const l = {ko: 'ko_KR', en: 'en_US', ja: 'ja_JP', hans: 'zh_CN', hant: 'zh_TW'}[lang], browser = await chromium.launch({args: ['--lang=' + l.replace('_', '-')], env: {...process.env, LANGUAGE: l, LC_ALL: l + '.UTF-8'}});
    for (const name of devices.split(',')) { bad += await compose(browser, lang, name, await shoot(browser, pdfs[lang], lang, name)); console.log(lang, name); }
    await browser.close();
  }));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
