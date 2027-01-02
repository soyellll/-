// 스토어 화면 사진을 만든다. 아이폰 앱과 같은 다리(ios/MyCards/bridge.js)로 앱을 띄우고 언어별 예시 단어장(demo.json)을 넣어 찍은 뒤 설명을 얹는다.
//   node store/shots.js <출력 폴더> <ko,en,ja,hans,hant> <iphone,ipad>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [out, langs, devices] = process.argv.slice(2), root = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')), captions = read('captions.json'), demo = read('demo.json');
const LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', hans: 'zh-Hans-CN', hant: 'zh-Hant-TW' };
const FONT = { ko: 'Pretendard Variable', en: 'Pretendard Variable', ja: 'Noto Sans JP', hans: 'Noto Sans SC', hant: 'Noto Sans TC' };
// 완성 크기(w, h)와 앱 화면 크기(app), 기기 그림의 위치(top)·폭(wide), 상태 표시줄(inset)과 홈 막대 자리(foot)
const DEVICE = {
  iphone: { w: 1320, h: 2868, app: [402, 874], top: 640, wide: 980, inset: 59, foot: 34, round: 55, edge: 22, title: 112, sub: 50, pad: 150 },
  ipad: { w: 2064, h: 2752, app: [820, 1180], top: 600, wide: 1440, inset: 24, foot: 20, round: 24, edge: 34, title: 124, sub: 56, pad: 130 },
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let base;

async function shoot(browser, lang, name) {
  const d = DEVICE[name], [W, H] = d.app, D = demo[lang], shots = {};
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Math.min(3, d.wide / W * 1.1), locale: 'en-US', colorScheme: 'light', hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => { throw e; });
  await (await ctx.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: d.inset, bottom: d.foot } });
  const V = [['ko-KR', 'Yuna'], ['en-US', 'Ava'], ['ja-JP', 'Kyoko'], ['zh-CN', 'Tingting'], ['zh-TW', 'Meijia'], ['fr-FR', 'Thomas'], ['es-ES', 'Mónica']].map(([lang, name]) => ({ lang, name, voiceURI: name }));
  await p.exposeFunction('__ask', m => {
    if (m.op === 'shop') return ['full', 'toeic', 'en-daily', 'kana-kata', 'ja-travel', 'ja-daily', 'zh-travel', 'fr-travel', 'ko-travel', 'history']; // 모두 산 모습으로 찍는다
    if (m.op === 'speak') setTimeout(() => p.evaluate(id => { __spoke(id, 'start'); __spoke(id, 'end'); }, m.id).catch(() => 0), 30);
    return m.op === 'load' ? {} : m.op === 'voices' ? V : m.op === 'media' || m.op === 'opened' ? null : true;
  });
  await p.addInitScript(() => { window.webkit = { messageHandlers: { cards: { postMessage: m => window.__ask(m) } } }; });
  await p.addInitScript({ content: fs.readFileSync(path.join(root, 'ios/MyCards/bridge.js'), 'utf8').replace('__LANGS__', JSON.stringify([LOCALE[lang]])) });
  await p.route(/^https:/, r => r.abort());
  await p.clock.setSystemTime(new Date(2027, 0, 22, 12, 0)); // 달 초에 찍으면 한 달 기록이 비어 보인다
  await p.goto(base); await p.waitForSelector('h1');
  const t = async (a, v) => { await p.locator(`[data-a="${a}"]${v != null ? `[data-v="${v}"]` : ''}:visible`).first().click(); await p.waitForTimeout(120); };
  const snap = async k => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); shots[k] = (await p.screenshot()).toString('base64'); };
  const home = async () => { while (!await p.locator('#nav [data-a=tab]:visible').count()) await t('back'); await t('tab', 'home'); };
  const open = async n => { await home(); const id = await p.evaluate(n => [...__cards.decks.values()].find(d => d.pk === n || d.name === n).id, n); await t('deck', id); };
  if (D.sample) { await t('sample'); await p.evaluate(n => { const d = [...__cards.decks.values()][0]; d.name = n; for (const x of __cards.docs.values()) if (x.decks && x.decks[d.id]) x.decks[d.id].name = n; }, D.sample); await home(); }
  for (const [n, l, rows] of D.decks) {
    await t('tab', 'add'); await t('ai'); await t('paste'); await p.fill('#k-text', JSON.stringify(rows.map(([f, b, r, i]) => ({ 단어: f, 뜻: b, 발음: r, 이모지: i, 단어장: n })))); await t('readPaste'); await t('doImport'); await home();
    await p.evaluate(([n, l]) => { const d = [...__cards.decks.values()].find(d => d.name === n); d.lang = l; for (const x of __cards.docs.values()) if (x.decks && x.decks[d.id]) x.decks[d.id].lang = l; }, [n, l]);
  }
  for (const id of D.packs) {
    await t('tab', 'add'); await t('packs'); await t('pack', id); await t('doImport');
    if (/kana|abc|hangul/.test(id)) { await p.waitForSelector('.intro'); await t('close'); }
    await home();
  }
  // 몇 달 외운 것처럼 기록을 넣는다.
  await p.evaluate(() => {
    const D = 864e5, ds = {}; let r = 3; const q = () => (r = r * 16807 % 2147483647) / 2147483647;
    for (let i = 1; i < 200; i++) if (q() > .24 || i < 12) { const k = Math.round(q() * 34) + 8; ds[Core.dayKey(Date.now() - i * D)] = { n: k, ms: k * 9000, fresh: Math.round(k / 4), rv: k >> 1, rvok: Math.round(k * .45) }; }
    ds[Core.dayKey(Date.now())] = { n: 24, ms: 4e5, fresh: 6, rv: 18, rvok: 17 }; __cards.docs.set('s-x-1', { days: ds, m: 1 });
    const last = [0, 1, 0, 2, 5, 9, 1], at = [...__cards.decks.keys()]; // 단어장마다 마지막 학습날을 다르게
    let n = 0; const all = [...__cards.cards.values()], many = all.length > 200;
    for (const c of all) if (n++ % 100 < 60 && q() < .62) { const sd = Math.round(q() * 50) + 1, due = Date.now() + (q() < (many ? .1 : .3) ? -1 : Math.ceil(q() * 20)) * D; c.s = { f: { d: due, st: 2, sd, l: q() > .93 ? 3 : 0, r: 4, s: sd, i: 5, ls: 0, lr: Date.now() - last[at.indexOf(c.d) % last.length] * D, f: Date.now() - Math.round(q() * 40) * D } }; }
  });
  await t('tab', 'stats'); await home(); await p.evaluate(() => scrollTo(0, 0)); await snap('home');
  const put = f => p.evaluate(f => { const S = __cards.S, c = [...__cards.cards.values()].find(c => c.f === f); S.cur = { ...S.cur, c: c.id, u: 'r' }; S.ex = .99; }, f);
  const start = async () => { if (await p.locator('[data-a=study]:visible').count()) await t('study'); else { await t('learnMenu'); await t('study'); } await p.waitForSelector('.study'); };
  await open(D.card); await start(); await put(D.word); await t('show'); await snap('card'); await t('quit');
  await open(D.choice); await t('mode', 'choice'); await start();
  // 첫 카드에 답하고, 고른 낱말이 다음에 나오게 한다.
  const pick = () => p.evaluate(() => { const c = __cards.cards.get(__cards.S.cur.c), i = __cards.S.opts.findIndex(o => o === c.b || o === c.f); document.querySelector(`[data-a=choose][data-v="${i}"]`).click(); });
  await p.evaluate(f => { const S = __cards.S, c = [...__cards.cards.values()].find(c => c.f === f); S.main = [{ c: c.id, u: 'r' }, ...S.main.filter(x => x.c !== c.id)]; }, D.pick); await pick(); await t('grade', 3); await pick(); await p.waitForTimeout(200); await snap('choice'); await t('quit');
  await open(D.chart); await t('chart'); await t('cell', D.chart === 'hangul' ? 'ㅎ' : 'き'); await p.evaluate(() => scrollTo(0, 0)); await snap('chart');
  await home(); await t('tab', 'add'); await t('ai'); await p.fill('#k-topic', D.topic); await p.fill('#k-want', D.want); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await snap('ai');
  await home(); await t('tab', 'stats'); await p.evaluate(() => scrollTo(0, 0)); await snap('stats');
  await t('story'); await t('stKind', 'month'); await p.waitForSelector('[data-a=stSave]:not([disabled])'); await snap('story');
  await ctx.close(); return shots;
}

async function compose(browser, lang, name, shots) {
  const d = DEVICE[name], k = d.wide / d.app[0], dir = path.join(out, lang, name); fs.mkdirSync(dir, { recursive: true });
  const p = await browser.newPage({ viewport: { width: d.w, height: d.h } }); await p.goto(base + 'store/blank.html');
  let n = 1;
  for (const [key, [title, sub]] of Object.entries(captions[lang])) {
    const r = d.round * k, T = d.inset * k;
    await p.setContent(`<html lang="${LOCALE[lang]}"><style>
@font-face{font-family:"Pretendard Variable";font-weight:45 920;src:url(${base}ios/offline/PretendardVariable.woff2)}
*{margin:0;box-sizing:border-box}body{width:${d.w}px;height:${d.h}px;overflow:hidden;background:#F2F2F7;font-family:"${FONT[lang]}";text-align:center;color:#000;word-break:keep-all}
h1{position:absolute;top:${d.pad}px;width:100%;font-size:${d.title}px;line-height:1.22;letter-spacing:-.03em;white-space:pre-line}
p{position:absolute;top:${d.pad + d.title * 2.44 + d.sub * .75}px;width:100%;font-size:${d.sub}px;line-height:1.3;font-weight:500;letter-spacing:-.01em;color:#6c6c70}
.f{position:absolute;top:${d.top}px;left:${(d.w - d.wide) / 2 - d.edge}px;width:${d.wide + d.edge * 2}px;border:${d.edge}px solid #000;border-radius:${r + d.edge}px;background:#fff;overflow:hidden;box-shadow:0 ${d.w * .02}px ${d.w * .06}px rgba(0,0,0,.14)}
.t{position:absolute;left:${(name === 'ipad' ? 20 : 50) * k}px;top:${T * (name === 'ipad' ? .28 : .4)}px;font:600 ${(name === 'ipad' ? 12 : 16) * k}px/1 "Pretendard Variable"}
.t.dim{opacity:.35}img{display:block;width:100%}</style><h1>${title}</h1><p>${sub}</p><div class="f"><span class="t${key === 'story' ? ' dim' : ''}">12:00</span><img src="data:image/png;base64,${shots[key]}"></div></html>`);
    await p.evaluate(f => Promise.all([document.fonts.load('700 40px "Pretendard Variable"'), document.fonts.ready, ...[...document.images].map(i => i.decode())]), FONT[lang]);
    const bad = await p.evaluate(() => { const o = [...document.querySelectorAll('h1,p')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > innerWidth * .92; }).map(e => e.textContent), h = document.querySelector('h1'), s = document.querySelector('p'); if (Math.round(h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight)) !== 2) o.push('제목이 두 줄이 아님'); if (s.offsetHeight > parseFloat(getComputedStyle(s).lineHeight) * 1.5) o.push('설명이 두 줄'); return o; });
    if (bad.length) { console.log('설명이 넘침', lang, name, key, bad); process.exitCode = 1; }
    await p.screenshot({ path: path.join(dir, `${n++}_${key}.png`) });
  }
  await p.close();
}

(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/store/blank.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<p></p>'); }
    fs.readFile(path.join(root, u === '/' ? 'index.html' : u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(u) || '.html'] || 'application/octet-stream' }); r.end(u === '/' && b ? b.toString().replace(/https:\/\/cdn[^"]+pretendard[^"]*/, 'ios/offline/pretendard.css') : b); }); });
  await new Promise(r => srv.listen(0, r)); base = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();
  await Promise.all(devices.split(',').map(async name => { for (const l of langs.split(',')) { await compose(browser, l, name, await shoot(browser, l, name)); console.log(l, name); } }));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
