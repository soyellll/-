// 언어 검사: node test/lang.js. 번역표에 빠진 문구가 없는지, 설정에서 언어를 바꾸면 바로 바뀌고 적은 내용은 그대로인지 본다.
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path'), { server, attach } = require('./mock.js'), URL = 'http://localhost:8159/'; let n = 0, bad = 0;
const step = async (s, f) => { try { await f(); n++; console.log('✓ ' + s); } catch (e) { bad++; console.log(`✗ ${s}\n   ${String(e.stack).slice(0, 900)}`); } }, K = /[가-힣]/, J = path.join(__dirname, '..');
require('../app/js/say.js');
(async () => {
  await step('번역이 빠지거나 자리 표시가 다른 문구가 없다', async () => {
    const need = new Map(), add = (k, f) => need.set(k, f);
    for (const f of [...fs.readdirSync(J + '/app/js').filter(f => !['say.js', 'i18n.js'].includes(f)).map(f => 'app/js/' + f), 'native/web/widget.js']) for (const m of fs.readFileSync(path.join(J, f), 'utf8').matchAll(/\$t\((?:'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`)/g)) { const k = Function('return `' + (m[1] ?? m[2]).replace(/`|\$\{/g, '\\$&') + '`')(); if (K.test(k)) add(k, f); }
    for (const m of fs.readFileSync(J + '/app/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>|<title>.*?<\/title>/g, '').matchAll(/>([^<>]+)<|(?:aria-label|placeholder|title)="([^"]+)"/g)) { const k = (m[1] || m[2]).trim(); if (K.test(k)) add(k, 'index.html'); }
    assert(need.size > 1200, need.size + '개만 찾음'); assert.deepEqual([...need].filter(([k]) => !Object.hasOwn(SAY, k)), []);
    const ph = s => [...new Set(s.replace(/\{\ds\}/g, '').match(/\{\d\}/g) || [])].sort().join(); assert.deepEqual(Object.entries(SAY).filter(([k, v]) => v.length !== 4 || v.some(x => !x || K.test(x) || ph(x) !== ph(k))).map(x => x[0]), []);
    assert.deepEqual(Object.entries(SAY).filter(([, v]) => /['"`]\$|undefined|⏎/.test(v.join())).map(x => x[0]), []);
  });
  await new Promise(r => server.listen(8159, r)); const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 820, height: 1180 } }), p = await attach(ctx, { lang: 'ja' }); p.setDefaultTimeout(6000);
  const title = () => p.textContent('#ltitle'), pick = async v => { await p.click('#bmore'); await Promise.all([p.waitForEvent('load'), p.selectOption('#lang', v)]); await p.waitForSelector('#bmore'); };
  await p.goto(URL); await p.waitForSelector('.welcome');
  await step('처음에는 시스템 언어를 따른다', async () => { assert.equal(await title(), 'マイノート'); assert.equal(await p.evaluate(() => document.documentElement.lang), 'ja'); await p.click('#bmore'); assert.deepEqual(await p.$$eval('#lang option', a => a.map(x => x.textContent)), ['システムに合わせる', '한국어', 'English', '日本語', '简体中文', '繁體中文']); assert.equal(await p.inputValue('#lang'), ''); assert.match(await p.textContent('.menu'), /バックアップ使い方言語/); await p.keyboard.press('Escape'); await p.mouse.click(5, 600); });
  await step('설정에서 한국어로 바꾸면 바로 바뀌고, 다시 열어도 남는다', async () => { await pick('ko'); await p.waitForFunction(() => LANG === 'ko'); assert.equal(await title(), '나의 노트'); await p.reload(); await p.waitForSelector('#bmore'); assert.equal(await title(), '나의 노트'); });
  await step('한국어에서 만든 카테고리와 기록은 영어로 바꿔도 그대로다', async () => {
    const id = await p.evaluate(() => { const it = newItem('note', { title: '면역학 수업' }); it.st = '정리 중'; Store.putItem(it); return it.id; }); await p.waitForFunction(() => Store.state.remote === 'on' ? !Store.state.pending : true);
    await pick('en'); await p.waitForFunction(() => LANG === 'en'); assert.equal(await title(), 'My Notes'); assert.equal(await p.textContent('#bmore'), 'Settings');
    const t = await p.textContent('.it'); assert.match(t, /면역학 수업/); assert.match(t, /In progress/); assert.equal(await p.evaluate(id => Store.items.get(id).st, id), '정리 중');
  });
  await step('시스템 언어로 돌리면 다시 일본어다', async () => { await pick(''); await p.waitForFunction(() => LANG === 'ja'); assert.equal(await title(), 'マイノート'); });
  await step('글꼴이 들어 있지 않은 일본어·중국어·한국어 PDF도 글자를 읽는다', async () => {
    const pdf = (cmap, order, hex) => { const o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>', `<</Length ${hex.length + 31}>>stream\nBT /F 24 Tf 40 100 Td <${hex}> Tj ET\nendstream`, `<</Type/Font/Subtype/Type0/BaseFont/X/Encoding/${cmap}/DescendantFonts[6 0 R]>>`, `<</Type/Font/Subtype/CIDFontType0/BaseFont/X/CIDSystemInfo<</Registry(Adobe)/Ordering(${order})/Supplement 2>>/FontDescriptor 7 0 R/DW 1000>>`, '<</Type/FontDescriptor/FontName/X/Flags 4/FontBBox[0 -200 1000 900]/ItalicAngle 0/Ascent 880/Descent -120/CapHeight 700/StemV 80>>']; let s = '%PDF-1.4\n'; const at = o.map((x, i) => { const n = s.length; s += `${i + 1} 0 obj${x}endobj\n`; return n; }), x = s.length; return s + `xref\n0 8\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 8/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`; };
    for (const [c, o, hex, want] of [['90ms-RKSJ-H', 'Japan1', '93FA967B', '日本'], ['GBK-EUC-H', 'GB1', 'D6D0CEC4', '中文'], ['ETen-B5-H', 'CNS1', 'A4A4A4E5', '中文'], ['KSCms-UHC-H', 'Korea1', 'C7D1B1DB', '한글']]) assert.equal(await p.evaluate(async s => { const d = await V.loadPDF(Uint8Array.from(s, c => c.charCodeAt(0)).buffer); return (await (await d.getPage(1)).getTextContent()).items.map(x => x.str).join(''); }, pdf(c, o, hex)), want, c);
  });
  await step('화면 오류 없음', async () => assert.deepEqual(p.errors, []));
  console.log(`\n언어 검사 ${n}개 통과, ${bad}개 실패`); await b.close(); server.close(); process.exit(bad ? 1 : 0);
})();
