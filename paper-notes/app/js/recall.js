'use strict';
// 백지학습: 외운 쪽은 치워 두고 빈 쪽에 떠올려 쓴 다음, 원본과 나란히 놓고 견준다. 외운 쪽마다 빈 쪽이 하나씩 생긴다.
// 하는 동안에는 빈 쪽만 한 장씩 보인다. 옆으로 밀면 다음 쪽이고, 위아래로는 그 쪽 안에서만 움직인다.
// 백지는 blanks의 k:'rec'이고 of(외운 쪽), d(날짜), no(몇 번째), s(함께 만든 묶음)를 적어 둔다. 노트에 남아 있어 전에 쓴 것과 견줄 수 있다.
const Recall = (() => {
  let run = null, bar = null; // run: 지금 하는 것 { l 빈 쪽들의 이름, i 몇 번째 }
  const full = p => [...p.objs.values()].filter(o => o.t === 'f' && !o.o && o.y0 <= 1 && o.y1 >= p.h - 1), day = d => `${+d.slice(5, 7)}/${+d.slice(8)}`, same = (p, q) => q.rec && q.rec.of.join() === p.key;
  function start() {
    const c = V.cur?.rec ? V.page(V.cur.rec.of[0]) : V.cur, all = V.pages.filter(p => !p.rec); if (!c || !all.length) return; let k = 'one';
    const box = h('div'), draw = () => fill(box, all.length > 1 && segs([['one', $t('이 쪽만')], ['all', $t('노트 전체')]], k, v => { k = v; draw(); }, $t('외운 쪽')), h('p', { class: 'dim' }, $t('외운 쪽 대신 빈 쪽이 나옵니다. 떠올려 쓴 뒤 ‘원본과 비교’를 누르세요.'))); draw();
    const d = modal($t('백지학습'), box, [btn($t('취소'), () => d.done()), btn($t('시작'), () => { d.done(); begin(k === 'all' ? all : [c]); }, 'primary')]);
  }
  function begin(l) {
    const s = uid(), d = today(), made = l.map(p => { const old = V.pages.filter(q => same(p, q)), w = p.w > p.h ? 842 : 595; return V.insert(old.at(-1) || p, { w, h: w === 595 ? 842 : 595, k: 'rec', of: [p.key], d, no: 1 + Math.max(0, ...old.map(q => q.rec.no)), s }).key; });
    run = { l: made, i: 0 }; $('#reader').classList.add('solo'); App.tool('pen'); show(0);
  }
  function show(d) {
    V.solo = run.l[run.i]; V.layout(); V.goto({ p: V.solo, y: 0 }, false, true); $('#sc').scrollTop = 0; tools();
    if (d && !matchMedia('(prefers-reduced-motion:reduce)').matches) $('#content').animate?.([{ transform: `translateX(${d * 60}%)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }
  function tools() {
    bar?.remove(); const n = run.l.length, go = (d, t) => h('button', { type: 'button', class: 'ib' + (d < 0 ? ' pv' : ''), 'aria-label': t, disabled: !run.l[run.i + d], onclick: () => turn(d) }, icon('chev'));
    $('#vwrap').append(bar = h('div', { id: 'rcbar' }, n > 1 && [go(-1, $t('이전 쪽')), h('small', {}, `${run.i + 1}/${n}`), go(1, $t('다음 쪽'))], btn($t('원본과 비교'), () => compare(V.page(V.solo)), 'primary small'), ibtn($t('백지학습 끝내기'), 'x', () => end())));
  }
  const turn = d => { if (!run?.l[run.i + d]) return; V.hidePop(); run.i += d; show(d); };
  /** 다른 쪽으로 가려고 하면: 하던 빈 쪽이면 그 쪽을 펴고, 아니면 백지학습을 끝낸다 */
  function see(k) { const i = run ? run.l.indexOf(k) : -1; if (i < 0) return end(k); run.i = i; V.solo = k; V.layout(); tools(); }
  function leave() { run = null; V.solo = null; bar?.remove(); bar = null; $('#reader').classList.remove('solo'); }
  /** 마치면 외운 쪽으로 돌아간다. 쓴 백지는 그 쪽 바로 뒤에 남는다 */
  function end(to) { const p = V.page(V.solo), k = to || p?.rec.of[0]; leave(); App.tool('hand'); V.layout(); V.goto({ p: V.page(k) ? k : V.pages[0].key, y: 0 }, false, true); }

  /** 원본과 내가 쓴 것. 쪽마다 옆으로 넘기고, 길면 그 안에서 위아래로 굴린다. 좁은 화면에서는 원본 다음에 내가 쓴 것이 나온다 */
  function compare(p) {
    const it = V.it, l = (run?.l.includes(p.key) ? run.l.map(V.page) : p.rec.s ? V.pages.filter(q => q.rec?.s === p.rec.s) : [p]).filter(Boolean), duo = innerWidth > 700, W = Math.round(Math.min(1400, (duo ? innerWidth / 2 : innerWidth) * 2)), io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); } }), { rootMargin: '0px 100%' });
    async function paint(e) { for (const q of e.ps) { const c = await V.picture(q, W).catch(() => null); if (!e.isConnected || V.it !== it) return; if (c) e.append(c); } if (!e.ps.length) e.append(h('p', { class: 'dim' }, $t('원본 쪽이 지워졌습니다'))); }
    const col = (t, ps) => { const e = h('div', { class: 'rcol' }, h('h3', {}, t)); e.ps = ps; io.observe(e); return e; }, sides = q => { const of = q.rec.of.map(V.page).filter(Boolean), n = of[0] ? ' · ' + V.name(of[0]) : ''; return [col($t('원본') + n, of), col($t('내가 쓴 것') + n, [q])]; };
    const box = h('div', { class: 'rcs' }, l.flatMap(q => duo ? [h('div', { class: 'rcp' }, sides(q))] : sides(q).map(e => h('div', { class: 'rcp' }, e)))), N = box.children.length, per = duo ? 1 : 2, at = () => Math.round(box.scrollLeft / Math.max(1, box.clientWidth)), num = h('small'), nav = [-1, 1].map(d => h('button', { type: 'button', class: 'ib' + (d < 0 ? ' pv' : ''), 'aria-label': d < 0 ? $t('이전 쪽') : $t('다음 쪽'), onclick: () => box.scrollTo({ left: (at() + d) * box.clientWidth, behavior: 'smooth' }) }, icon('chev')));
    const tell = () => { num.textContent = `${at() + 1}/${N}`; nav[0].disabled = !at(); nav[1].disabled = at() >= N - 1; }; box.addEventListener('scroll', tell, { passive: true });
    const del = async () => { const q = l[Math.floor(at() / per)]; if (!q || !await ask($t('이 백지를 지울까요?'), $t('여기에 떠올려 쓴 것이 지워지고 되돌릴 수 없습니다.'), $t('지우기'), true) || V.it !== it) return; d.done(); drop(q); };
    const d = modal($t('원본과 비교'), box, [btn($t('이 백지 지우기'), del), N > 1 && h('span', { class: 'rcn' }, nav[0], num, nav[1])], () => io.disconnect()); d.classList.add('wide', 'tall', 'rcd'); box.scrollLeft = l.indexOf(p) * per * box.clientWidth; tell();
  }
  function drop(q) {
    const of = q.rec.of.map(V.page).filter(Boolean), old = of.flatMap(p => full(p).map(o => ({ p, id: o.id, b: o, a: null }))); if (run) { run.l = run.l.filter(k => k !== q.key); if (!run.l.length) { leave(); App.tool('hand'); } else { run.i = Math.min(run.i, run.l.length - 1); V.solo = run.l[run.i]; } }
    if (old.length) V.apply(old, false); V.delBlank(q.key); if (run) show(0); else if (of[0]) V.goto({ p: of[0].key, y: 0 }, false, true); // 예전에는 외운 쪽을 접어 두었다
  }
  function draw(p) {
    $$('.rcb', p.over).forEach(e => e.remove()); if (!p.rec || p.all || V.solo) return;
    p.over.append(h('div', { class: 'rcb', style: `top:${V.mapY(p, 0) + 8}px;left:${V.ml * V.z + 10}px;width:${p.w * V.z - 20}px` }, h('span', {}, $t('백지 {0}차', p.rec.no) + ' · ' + day(p.rec.d)), h('button', { type: 'button', onclick: () => compare(p) }, $t('원본과 비교'))));
  }
  // 옆으로 밀기. 손가락으로 쓰는 중이면 아래의 단추로 넘긴다
  let t0 = null; addEventListener('touchstart', e => { t0 = run && e.touches.length === 1 && e.target.closest?.('#sc') && !V.drawing() ? [e.touches[0].clientX, e.touches[0].clientY, performance.now()] : null; }, { passive: true });
  addEventListener('touchend', e => { const a = t0; t0 = null; if (!a || !run || e.touches.length) return; const c = e.changedTouches[0], x = c.clientX - a[0], y = c.clientY - a[1], s = $('#sc'); if (Math.abs(x) < 50 || Math.abs(x) < Math.abs(y) * 1.6 || performance.now() - a[2] > 800) return; const max = s.scrollWidth - s.clientWidth; if (max > 4 && (x < 0 ? s.scrollLeft < max - 4 : s.scrollLeft > 4)) return; turn(x < 0 ? 1 : -1); }, { passive: true });
  return { start, begin, compare, draw, turn, see, leave, end, get on() { return !!run; } };
})();
