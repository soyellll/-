'use strict';
// 캘린더: 회의록과 업무일지 등에 단 기한을 한 달치 작은 창으로 띄운다. 홈에서도, 노트를 쓰면서도 같은 창을 쓴다.
// 날짜 아래에는 적은 일이 먼저 보이고, 그 아래에 어디에 적은 것인지가 작게 보인다. 누르면 그 줄로 간다.
const Cal = (() => {
  let win = null, box, sp = '', month = '', day = '', pages = new Map(), t, old = false; const pad = n => String(n).padStart(2, '0'), iso = (y, m, d) => { const x = new Date(y, m, d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const covers = (r, d) => { const [a, z] = Due.ends(r.b.d); return a ? a <= d && d <= z : z === d; }, done = r => r.b.t === 'todo' && !!r.b.on;
  const rows = () => { const own = Store.live().filter(i => Due.on(i.kind)), l = [...own.flatMap(i => Due.of(i)), ...own.flatMap(i => pages.get(i.id) || [])]; return Due.fresh(l).sort((x, y) => Due.left(x.b.d) - Due.left(y.b.d)); };

  /** 적은 자리로 간다. 다른 자료면 그 자료를 열고 간다 */
  async function go(r) {
    if (Floats.NAR()) win?.min(true); if ($('#reader').hidden || V.it?.id !== r.i.id) await App.open(r.i, r.p ? { p: r.p, y: 0 } : { p: 'doc', y: 0 }); if (V.it?.id !== r.i.id) return;
    if (r.p) V.goto({ p: r.p, y: 0 }, false, true); else if (!Doc.on(r.i)) Panel.go('info'); const root = () => r.p ? $('.tx', V.page(r.p)?.sheet || h('i')) : $(`${Doc.on(r.i) ? '#doc' : '#pbody'} [data-f="${r.k}"]`);
    for (let k = 0; k < 40; k++) { const e = $('.bkl', root() || h('i'))?.children[r.n]; if (e?.offsetHeight) { const s = e.closest('#pbody') || $('#sc'), a = e.getBoundingClientRect(), q = s.getBoundingClientRect(); s.scrollTop += a.top - q.top - q.height * .35; e.classList.add('hit'); setTimeout(() => e.classList.remove('hit'), 1800); return; } await sleep(60); }
  }
  function tick(r) {
    if (V.it?.id === r.i.id) { document.activeElement?.blur?.(); Doc.flush(); Panel.flush(); } const put = on => { const l = Blocks.parse(r.i.f[r.k]), b = l[r.n]; if (b?.v !== r.b.v) return false; b.on = on; r.i.f[r.k] = Blocks.text(l); Store.putItem(r.i); if (V.it?.id === r.i.id) { Doc.sync(); Doc.settle(); Panel.refresh(); } draw(); return true; }, was = done(r);
    if (put(!was) && !was) toast($t('끝낸 일로 표시했습니다'), [$t('되돌리기'), () => put(false)]);
  }
  const line = r => h('div', { class: 'duer' + (done(r) ? ' on' : '') }, r.b.t === 'todo' && !r.p ? h('button', { type: 'button', class: 'ck', role: 'checkbox', 'aria-checked': done(r), 'aria-label': $t('{0} 끝냄', r.b.v), onclick: () => tick(r) }) : h('i', {}),
    h('button', { type: 'button', onclick: () => go(r) }, h('b', {}, r.b.v), h('small', { class: 'dw' }, Due.say(r.b.d, done(r) || r.b.t !== 'todo' && Due.left(r.b.d) < 0)), h('small', {}, [TYPES[r.i.kind].name, titleOf(r.i), r.a].filter(Boolean).join(' · '))));
  function draw() {
    if (!win) return; const all = rows(), has = new Set(all.map(r => spaceOf(r.i.kind))), used = parts().filter(s => s === sp || has.has(s) || flowOf(s) && shown().includes(s)); const l = all.filter(r => !sp || spaceOf(r.i.kind) === sp), [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate(), now = today(), late = r => !done(r) && r.b.t === 'todo';
    const cell = k => { const d = iso(y, m - 1, k), a = l.filter(r => covers(r, d)), dots = a.filter(r => !Due.ends(r.b.d)[0]), bar = a.filter(r => Due.ends(r.b.d)[0]); return h('div', { class: 'cd' + (d === now ? ' now' : '') + (d === day ? ' on' : '') },
      h('button', { type: 'button', 'aria-label': dayName(d) + (a.length ? $t(', {0}개', a.length) : ''), 'aria-pressed': d === day, onclick: () => { day = d === day ? '' : d; draw(); } }, h('span', {}, k), h('i', { class: 'dts' }, dots.slice(0, 3).map(r => h('u', { class: done(r) ? 'off' : '' }))), bar.length > 0 && h('i', { class: 'brs' + (bar.every(done) ? ' off' : '') + (bar.some(r => Due.ends(r.b.d)[0] === d) ? ' s' : '') + (bar.some(r => Due.ends(r.b.d)[1] === d) ? ' e' : '') })),
      h('div', { class: 'cts' }, a.slice(0, 3).map(r => { const [s, z] = Due.ends(r.b.d), top = !s || s === d || k === 1 || !new Date(y, m - 1, k).getDay(); return h('button', { type: 'button', class: (done(r) ? 'off' : '') + (s && s !== d ? ' l' : '') + (s && z !== d ? ' r' : ''), 'aria-label': r.b.v, onclick: () => go(r) }, top ? r.b.v : '\u00a0'); }), a.length > 3 && h('small', {}, `+${a.length - 3}`))); };
    const G = day ? [[r => covers(r, day), dayName(day)]] : [[r => late(r) && Due.left(r.b.d) < 0, $t('지난 것')], [r => !done(r) && Due.left(r.b.d) === 0, $t('오늘')], [r => !done(r) && Due.left(r.b.d) > 0 && Due.left(r.b.d) <= 7, $t('일주일 안')], [r => !done(r) && Due.left(r.b.d) > 7, $t('그 뒤')]], got = G.map(([f, name]) => [name, l.filter(f)]).filter(x => x[1].length);
    const fin = day ? [] : l.filter(r => done(r)).reverse(), months = [...new Set(fin.map(r => Due.ends(r.b.d)[1].slice(0, 7)))]; // 끝낸 일은 접어 두고, 펴면 기한이 가까운 달부터
    const top = box.scrollTop, step = k => { month = iso(y, m - 1 + k, 1).slice(0, 7); day = ''; draw(); };
    fill(box, used.length > 1 && h('div', { class: 'chips' }, [['', $t('모두')], ...used.map(s => [s, SPACES[s].name])].map(([v, name]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': v === sp, onclick: () => { sp = v; draw(); } }, name))),
      h('div', { class: 'cmn' }, h('b', {}, dayName(new Date(y, m - 1), MONTH)), month !== now.slice(0, 7) && h('button', { type: 'button', class: 'dlast', onclick: () => { month = now.slice(0, 7); day = ''; draw(); } }, $t('이번 달')), h('button', { type: 'button', class: 'ib tiny', 'aria-label': $t('지난달'), onclick: () => step(-1) }, icon('back')), h('button', { type: 'button', class: 'ib tiny', 'aria-label': $t('다음 달'), onclick: () => step(1) }, icon('chev'))),
      h('div', { class: 'cgr' }, [1, 2, 3, 4, 5, 6, 7].map(d => h('small', {}, dayName(new Date(2023, 0, d), { weekday: 'narrow' }))), Array.from({ length: first }, () => h('div')), Array.from({ length: n }, (_, k) => cell(k + 1))),
      h('div', { class: 'duel' }, !got.length && h('p', { class: 'empty' }, day ? $t('이 날의 기한이 없습니다.') : $t('남은 기한이 없습니다.')), got.map(([name, a]) => h('section', {}, h('h3', {}, name), a.map(line))),
        fin.length > 0 && [h('button', { type: 'button', class: 'cdone', 'aria-expanded': old, onclick: () => { old = !old; draw(); if (old) box.scrollTop += $('.cdone', box).getBoundingClientRect().top - box.getBoundingClientRect().top; } }, $t('끝낸 일'), h('span', {}, fin.length), icon('chev')), old && months.map(k => h('section', {}, h('h3', {}, dayName(new Date(+k.slice(0, 4), k.slice(5) - 1), MONTH)), fin.filter(r => Due.ends(r.b.d)[1].startsWith(k)).map(line)))])); box.scrollTop = top;
    win.title($t('캘린더'), [h('b', {}, l.filter(r => !done(r) && (late(r) || Due.left(r.b.d) >= 0)).length || '0'), h('small', {}, $t('기한'))]);
    lock();
  }
  const typed = () => Store.live().filter(i => Due.on(i.kind) && i.blanks?.some(b => b.k === 'text'));
  /** 글 쪽 하나하나에 적은 기한 */
  async function sheet(i) {
    const add = []; if (V.it?.id === i.id && V.pages.length) for (const p of V.pages) { const o = p.objs.get('body'); if (o?.v) add.push(...Due.rowsOf(i, '', o.v).map(r => ({ ...r, p: p.key }))); }
    else for (const [k, d] of await Store.readAnn(i.id)) if (k.startsWith('a~') && !isCut(i, k)) for (const o of d.o || []) if (o.t === 'b' && !o.x1 && o.v) add.push(...Due.rowsOf(i, '', o.v).map(r => ({ ...r, p: k.split('~')[1] }))); return add;
  }
  /** 무료에서는 흐리게 비치고, 자물쇠를 누르면 평생 이용권 창이 뜬다. 노트에 적은 기한은 그대로 쓸 수 있다 */
  function lock() {
    const on = !Pro.ok('cal', 0); box.classList.toggle('lock', on); if (!on) return; box.scrollTop = 0; for (const e of box.children) e.inert = true;
    box.append(h('button', { type: 'button', class: 'lockb', onclick: () => Pro.open('cal') }, icon('lock'), h('span', {}, $t('평생 이용권으로 열기'))));
  }
  // 글 노트에 적은 기한은 필기와 함께 저장되어 있어, 창을 연 뒤에 읽어 온다
  async function more() {
    for (const i of typed()) { const add = await sheet(i); if (!win) return; if (add.length || pages.has(i.id)) { pages.set(i.id, add); draw(); } }
  }
  function close() { win?.close(); }
  /** 홈 화면 위젯에서 날짜를 눌렀을 때 */
  function at(d) { if (!win) open(''); else if (win.small) win.min(false); if (d) { sp = ''; month = d.slice(0, 7); day = d; } draw(); }
  /** 같은 단추를 다시 누르면 닫힌다 */
  function open(space = '') {
    if (win) { if (win.small) return win.min(false); return close(); } sp = space; month = today().slice(0, 7); day = ''; old = false; pages = new Map(); box = h('div', { class: 'fbody calb' });
    win = Floats.open({ id: 'calw', key: 'calw', label: $t('캘린더'), wide: true, home: true, min: [264, 260], size: () => Floats.NAR() ? [innerWidth - 24, Math.round(innerHeight * .62)] : [320, Math.min(560, innerHeight - 310)], body: box, onclose: () => { win = null; mark(); } }); draw(); mark(); more();
  }
  const mark = () => { $('#bdue')?.classList.toggle('on', !!win); $$('.hbar [data-cal]').forEach(b => b.setAttribute('aria-pressed', !!win)); };
  function init() { $('#bdue').onclick = () => open(''); addEventListener('pro', draw); Store.onchange(() => { if (!win) return; clearTimeout(t); t = setTimeout(() => { draw(); if (V.it && V.pages.some(p => p.txt)) more(); }, 250); }); }
  /** 노트를 열 때: 회의록과 업무일지에만 단추가 있다 */
  const enter = i => { $('#bdue').hidden = !flowOf(i.kind); mark(); };
  const chip = s => { if (!catOf(s)) return null; const n = Due.all(s).length, b = (n > 0 || flowOf(s)) && hchip('cal', $t('캘린더'), n, () => open(s), !!win); if (b) b.dataset.cal = 1; return b; };
  return { open, draw, at, rows, typed, sheet, close, init, enter, chip, go };
})();
