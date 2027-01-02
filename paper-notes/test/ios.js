// 아이폰 검사: node test/ios.js. 누를 때 글씨·자리가 흔들리지 않는지, 저장소 연결이 끊겨도 이어지는지 본다.
const { chromium } = require('playwright'), assert = require('assert'), { server, attach } = require('./mock.js'), OUT = process.env.OUT || ''; let n = 0, bad = 0;
const step = async (t, f) => { try { await f(); n++; console.log('✓ ' + t); } catch (e) { bad++; console.log('✗ ' + t + '\n   ' + String(e.message).slice(0, 1200)); } };
(async () => {
  await new Promise(r => server.listen(8161, r)); const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: 'dark' }), p = await attach(ctx); p.setDefaultTimeout(4000);
  await p.addInitScript(() => { const o = IDBFactory.prototype.open; window.__dbs = []; IDBFactory.prototype.open = function (...a) { const r = o.apply(this, a); r.addEventListener('success', () => __dbs.push(r.result)); return r; }; });
  const until = async (f, a) => { for (let k = 0; ; k++) { const r = await p.evaluate(f, a); if (r) return r; assert(k < 50, '기다리다 끝남: ' + f); await p.waitForTimeout(80); } };
  await p.goto('http://localhost:8161/'); await until(() => Store.state.remote === 'on'); await p.evaluate(() => document.documentElement.classList.add('ios'));
  // 보이는 칸을 하나씩 눌러 본다. 누르기 전후로 칸과 그 둘레가 1px도 움직이지 않고, 아이폰이 보는 글자 크기는 16px이어야 한다
  const still = (where, min) => step(where + ': 눌러도 크기와 자리가 그대로다', async () => {
    const r = await p.evaluate(root => {
      const box = $(root), all = [...box.querySelectorAll('*')].filter(e => e.offsetParent && !e.closest('.btb')), look = () => all.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), out = []; let count = 0;
      for (const e of box.querySelectorAll('input:not([type=checkbox],[type=file],[type=color]),textarea')) {
        if (!e.offsetParent || e.readOnly) continue; count++; const f0 = parseFloat(getComputedStyle(e).fontSize), a = look(); const at = $('#pbody').scrollTop; e.focus({ preventScroll: true }); $('#pbody').scrollTop = at; /* 크롬은 화면 밖 날짜 칸을 스스로 끌어온다 */ const c = getComputedStyle(e), k = +(c.transform.match(/matrix\(([\d.]+)/)?.[1] || 1), z = look();
        if (parseFloat(c.fontSize) < 16) out.push(e.id + ' 글자 ' + c.fontSize); if (Math.abs(parseFloat(c.fontSize) * k - f0) > .1) out.push(e.id + ' 보이는 글자 ' + f0 + '→' + parseFloat(c.fontSize) * k);
        a.forEach((q, i) => { const d = Math.max(...q.map((v, j) => Math.abs(v - z[i][j]))); if (d > 1) out.push([e.id || e.placeholder, all[i].tagName + '.' + all[i].className, d.toFixed(1)].join(' ')); }); e.blur();
        const w = look(); if (a.some((q, i) => q.some((v, j) => Math.abs(v - w[i][j]) > .1))) out.push(e.id + ' 떠난 뒤 다름');
      } return { count, out };
    }, where); assert(r.count >= min, '칸 ' + r.count); assert.deepEqual(r.out.slice(0, 8), []);
  });
  await p.click('.welcome >> text=빈 노트 만들기'); await still('dialog', 1); await p.fill('#nbt', '수술 기록'); await p.click('text="만들기"'); await until(() => V.pages[0] && document.querySelector('.dtitle')); await p.waitForTimeout(400);
  await still('#doc', 4);
  await step('쓰는 동안 줄이 늘어도 아래 칸을 덮지 않는다', async () => {
    const t = p.locator('.dsec textarea').first(); await t.tap(); await p.keyboard.type('포셉을 준비하고 순서를 확인한다. '.repeat(6)); await p.keyboard.press('Enter'); await p.keyboard.type('둘째 줄');
    const r = await p.evaluate(() => { const l = [...document.querySelectorAll('.dsec')[0].querySelectorAll('textarea')].map(e => e.getBoundingClientRect()), h = document.querySelectorAll('.dsec h2')[1].getBoundingClientRect(); return [l[0].bottom - l[1].top, l[1].bottom - h.top, l[0].height]; }); assert(r[0] < 1 && r[1] < 1 && r[2] > 30, r.join()); if (OUT) await p.screenshot({ path: OUT + 'ios-doc.png' });
  });
  // 아이폰처럼, 단추에 손이 닿으면 글 칸에서 커서가 빠지게 만든다. 단추가 그것을 막아야 한다
  await p.evaluate(() => { window.__blur = 0; for (const n of ['touchstart', 'mousedown']) addEventListener(n, e => { if (!e.defaultPrevented && !e.target.closest('textarea')) { __blur++; document.activeElement.blur(); } }); });
  const shapes = async (name, sec, get, pic) => step(name + ': 체크·글머리·번호·글씨·인용·선이 바로 바뀌고 이어 쓸 수 있다', async () => {
    const t = sec.locator('textarea').last(), hit = n => sec.locator('.btb >> text=' + n).tap(), v = () => p.evaluate(get), same = () => p.evaluate(() => document.activeElement === window.__ta); await t.tap(); await p.keyboard.type('준비한다'); await p.evaluate(() => { window.__ta = document.activeElement; window.__blur = 0; });
    for (const [n, w] of [['체크', '- [ ] 준비한다'], ['글머리', '- 준비한다'], ['번호', '1. 준비한다'], ['인용', '> 준비한다'],  ['번호', '1. 준비한다']]) { await hit(n); assert.equal(await v(), w); assert(await same(), n + ': 쓰던 칸이 바뀌어 키보드가 닫힌다'); assert.equal(await sec.locator('.btb [aria-pressed=true]').count(), w === '준비한다' ? 0 : 1); }
    await p.keyboard.type(' 가'); await p.keyboard.press('Enter'); await p.keyboard.type('둘째'); assert.equal(await v(), '1. 준비한다 가\n2. 둘째'); if (OUT) await p.screenshot({ path: OUT + pic }); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await hit('선'); await p.keyboard.type('끝'); assert.equal(await v(), '1. 준비한다 가\n2. 둘째\n---\n끝'); assert.equal(await p.evaluate(() => __blur), 0);
  });
  await shapes('종이의 정리 페이지', p.locator('#doc .dsec').nth(1), () => V.it.f[fieldsOf(V.it)[1][0]], 'ios-bar1.png');
  await p.click('#bpanel'); await p.waitForSelector('#pbody textarea'); await p.waitForTimeout(300); await still('#panel', 5);
  await shapes('정리 창', p.locator('#pbody .bks').nth(2), () => V.it.f[fieldsOf(V.it)[2][0]], 'ios-bar2.png');
  await p.locator('#pbody textarea').nth(1).tap(); if (OUT) await p.screenshot({ path: OUT + 'ios-panel.png' }); await p.click('#bpanel');
  const cut = () => p.evaluate(() => { __dbs.forEach(d => d.close()); __dbs.length = 0; });
  await step('쓰자마자 정리 창을 여닫아도 양쪽 글이 같다', async () => {
    await p.evaluate(() => { V.goto({ p: V.pages[0].key, y: -1 }, false); }); const f = () => p.evaluate(() => [$('#doc .dsec textarea').value, $('#pbody .bks textarea').value]); await p.locator('#doc .dsec textarea').first().focus(); await p.keyboard.type('가나'); await p.click('#bpanel'); let r = await f(); assert(r[0].includes('가나') && r[0] === r[1], r.join(' / '));
    await p.locator('#pbody .bks textarea').first().focus(); await p.keyboard.type('다라'); await p.click('#bpanel'); r = await f(); assert(r[1].includes('다라') && r[0] === r[1], r.join(' / '));
  });
  await step('저장소 연결이 끊겨도 자료를 열고, 쓴 것도 남는다', async () => {
    await p.click('#bback'); await p.waitForSelector('.it'); await cut(); await p.click('.it .cover'); await until(() => V.pages[0]); assert.doesNotMatch(await p.textContent('#vload'), /못했습니다/);
    await cut(); await p.evaluate(() => { V.memoAt(V.pages[0], 0, 60, { v: '끊긴 뒤 메모' }, false); V.it.f = { ...V.it.f, z: '끊긴 뒤 글' }; return Store.putItem(V.it); }); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => Store.state.error), '');
    await p.reload(); await until(() => V.pages[0] && V.all('n').some(x => x.o.v === '끊긴 뒤 메모') && V.it.f.z === '끊긴 뒤 글');
  });
  await step('화면 오류 없음', () => assert.deepEqual(p.errors, []));
  await b.close(); server.close(); console.log(`\n아이폰 검사 ${n}개 통과, ${bad}개 실패`); process.exit(bad ? 1 : 0);
})();
