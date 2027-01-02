'use strict';
// 쪽 편집: 쪽을 작은 그림으로 늘어놓고 추가, 복제, 옮기기, 내보내기, 지우기를 한다.
// 지운 쪽은 it.cut에 이름만 적어 두고 필기는 남긴다. ‘지운 쪽’에서 되살린다. 즐겨찾기는 it.fav에 적는다.
const Pages = (() => {
  let d = null, tab = 'all', pick = null, art = new Map(), io = null, box, bar, foot, drag = null, moved = false;
  const live = k => V.page(k), favs = () => (V.it.fav || []).filter(live), shown = () => tab === 'fav' ? V.pages.filter(p => favs().includes(p.key)) : tab === 'cut' ? V.gone : V.pages;
  const close = () => d?.done(), folded = p => [...p.objs.values()].filter(o => o.t === 'f' && !o.o && o.y0 <= 1 && o.y1 >= p.h - 1);

  /** 쪽을 넣는 일을 하고, 앞에 넣는 것이면 새 쪽들을 그 쪽 앞으로 옮긴다 */
  async function put(p, front, f) {
    if (!front) return f(p); if (p.i) return f(V.pages[p.i - 1]); const it = V.it, had = new Set(V.pages.map(q => q.key)); await f(p); if (V.it !== it) return;
    const now = V.pages.map(q => q.key), add = now.filter(k => !had.has(k)); if (!add.length) return; V.reorder([...add, ...now.filter(k => had.has(k))]); V.goto({ p: add[0], y: 0 }, false, true);
  }
  const addMenu = (at, p, front) => menu(at, App.pageItems(p, f => put(p, front, f), close));

  /** 똑같은 쪽을 바로 뒤에 만든다. 필기, 글, 사진도 옮겨 적는다 */
  async function copy(p) {
    const it = V.it, ids = new Map(), os = [...p.objs.values()].filter(o => o.t !== 'o' && o.t !== 'k'); os.forEach(o => { if (o.id !== 'body') ids.set(o.id, uid()); });
    const text = JSON.stringify(os), made = JSON.parse(text.replace(/"([^"\\]+)"/g, (m, k) => ids.has(k) ? JSON.stringify(ids.get(k)) : m).replace(/!\[\[([\w-]+)\]\]/g, (m, k) => ids.has(k) ? `![[${ids.get(k)}]]` : m));
    let key; if (p.n) { const l = await Lib.copyPage(p); key = l?.[0]; } else key = V.insert(p, { w: p.w, h: p.h, ...(p.txt && { k: 'text' }) }).key;
    const q = key && V.it === it && V.page(key); if (!q) return; q.big = p.big; V.apply(made.map(o => ({ p: q, id: o.id, b: null, a: { ...o, u: Date.now() } })), false); V.flush(); return q;
  }
  const star = l => { const it = V.it, on = !l.every(p => it.fav?.includes(p.key)), ks = l.map(p => p.key); it.fav = (it.fav || []).filter(k => !ks.includes(k)); if (on) it.fav.push(...ks); if (!it.fav.length) delete it.fav; Store.putItem(it); draw(); };
  async function del(l) {
    if (l.length >= V.pages.length) return toast($t('한 쪽은 남아 있어야 합니다')); const wr = l.filter(p => p.q);
    if (wr.length) { if (!await ask($t('이 쪽을 지울까요?'), $t('여기에 쓴 글과 필기도 지워지고 되돌릴 수 없습니다.'), $t('지우기'), true)) return; wr.forEach(p => V.delBlank(p.key)); }
    const ks = l.filter(p => !p.q).map(p => p.key); if (ks.length) V.cut(ks); pick = null; draw(); if (ks.length) toast($t('{0}쪽을 지웠습니다', ks.length), [$t('되돌리기'), () => { V.uncut(ks); draw(); }]);
  }
  function more(at, p) {
    const n = (t, f, c) => ({ label: c ? h('span', { class: c }, t) : t, do: f });
    if (tab === 'cut') return menu(at, [n($t('되살리기'), () => { V.uncut([p.key]); if (!V.gone.length) tab = 'all'; draw(); }), !p.n && n($t('완전히 지우기'), async () => { if (!await ask($t('이 쪽을 지울까요?'), $t('여기에 쓴 글과 필기도 지워지고 되돌릴 수 없습니다.'), $t('지우기'), true)) return; V.uncut([p.key]); V.delBlank(p.key); if (!V.gone.length) tab = 'all'; draw(); }, 'warn')]);
    const f = folded(p); menu(at, [n($t('앞에 쪽 추가'), () => addMenu(at, p, true)), n($t('뒤에 쪽 추가'), () => addMenu(at, p)), !p.q && n($t('복제'), async () => { const q = await copy(p).catch(e => { console.warn(e); toast($t('복제하지 못했습니다')); }); if (q && d) { draw(); see(q.key); } }), '-',
      n(favs().includes(p.key) ? $t('즐겨찾기에서 빼기') : $t('즐겨찾기'), () => star([p])), n($t('목차에 넣기'), () => Toc.page(p, draw)), n($t('내보내기'), () => { close(); Exp.share([p]); }), !TYPES[V.it.kind].hide?.includes('fold') && n(f.length ? $t('이 쪽 펴기') : $t('이 쪽 접기'), () => { f.length ? V.apply(f.map(o => ({ p, id: o.id, b: o, a: null }))) : V.fold(p, 0, p, p.h); draw(); }), '-', n($t('지우기'), () => del([p]), 'warn')]);
  }

  function thumb(e) { const k = e.dataset.k, p = [...V.pages, ...V.gone].find(p => p.key === k), it = V.it; if (!p || art.has(k)) return; art.set(k, null); if (tab === 'cut') V.fill(p); V.mini(p, 260).catch(() => null).then(c => { if (!c || V.it !== it || !d) return art.delete(k); art.set(k, c); $$(`.pgt[data-k="${k}"] .pgi`, box).forEach(e => e.replaceChildren(c)); }); }
  const see = k => { const e = $(`.pgc[data-k="${k}"]`, box); e?.scrollIntoView({ block: 'nearest' }); $('.pgt', e)?.focus({ preventScroll: true }); };
  function tap(p) {
    if (moved) { moved = false; return; } if (pick) { pick.has(p.key) ? pick.delete(p.key) : pick.add(p.key); return draw(); }
    if (tab === 'cut') return; close(); V.goto({ p: p.key, y: 0 }, true);
  }
  function draw() {
    if (!d || !V.it) return; const l = shown(), all = tab === 'all', F = favs(); if (pick) pick = new Set([...pick].filter(live)); io?.disconnect(); io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); thumb(e.target); } }), { root: d.querySelector('.mbody'), rootMargin: '300px' });
    fill(bar, tab === 'cut' ? h('b', {}, $t('지운 쪽')) : segs([['all', $t('축소판')], ['fav', $t('즐겨찾기')], ['toc', $t('목차')]], tab, v => { tab = v; pick = null; draw(); }, $t('보기')), tab === 'cut' ? h('button', { type: 'button', class: 'txt', onclick: () => { tab = 'all'; draw(); } }, $t('모든 쪽')) : tab !== 'toc' && l.length > 0 && h('button', { type: 'button', class: 'txt', onclick: () => { pick = pick ? null : new Set(); draw(); } }, pick ? $t('취소') : $t('선택')));
    if (tab === 'toc') { const r = Toc.rows(f => { close(); f(); }); fill(box, r.length ? r : h('p', { class: 'empty' }, $t('목차가 없습니다. 쪽의 메뉴에서 ‘목차에 넣기’를 누르세요.'))); box.className = ''; }
    else {
      box.className = 'pgw'; fill(box, l.map(p => h('div', { class: 'pgc' + (V.cur === p ? ' on' : ''), data: { k: p.key } },
        h('button', { type: 'button', class: 'pgt', data: { k: p.key }, 'aria-label': V.name(p), 'aria-pressed': pick ? pick.has(p.key) : null, onclick: () => tap(p), onpointerdown: e => grab(e, p), onkeydown: e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s && e.altKey && all) { e.preventDefault(); shift(p.i, p.i + s); } }, oncontextmenu: e => e.preventDefault() }, h('span', { class: 'pgi' }, art.get(p.key)), F.includes(p.key) && h('i', { class: 'pgs' }, icon('star')), folded(p).length > 0 && h('small', { class: 'pgf' }, $t('접음')), pick && h('i', { class: 'pgk' }, pick.has(p.key) && icon('tick'))),
        pick ? h('span', { class: 'pgn' }, V.name(p)) : h('button', { type: 'button', class: 'pgn', 'aria-label': $t('{0} 메뉴', V.name(p)), 'aria-haspopup': 'true', onclick: e => more(e.currentTarget, p) }, h('span', {}, V.name(p)), icon('down')))),
        all && !pick && h('div', { class: 'pgc' }, h('button', { type: 'button', class: 'pgt new', onclick: e => addMenu(e.currentTarget, V.pages.at(-1)) }, icon('plus'), h('span', {}, $t('쪽 추가')))), !l.length && !all && h('p', { class: 'empty' }, $t('즐겨찾기한 쪽이 없습니다.')));
      $$('.pgt[data-k]', box).forEach(e => { if (!$('canvas', e)) io.observe(e); });
    }
    const P = pick && V.pages.filter(p => pick.has(p.key)), n = V.gone.length;
    fill(foot, pick ? [h('b', {}, $t('{0}쪽 고름', P.length)), btn($t('내보내기'), () => { close(); Exp.share(P); }), btn($t('지우기'), () => del(P))] : tab === 'all' && [V.pages.length > 1 && h('small', {}, $t('길게 눌러 끌면 순서가 바뀝니다')), n > 0 && btn($t('지운 쪽 {0}', n), () => { tab = 'cut'; draw(); }, 'small'), V.it.hasPdf && btn($t('PDF 바꾸기'), swap, 'small')]); $$('.btn', foot).forEach(b => { b.disabled = !!pick && !P.length; }); foot.hidden = !foot.childNodes.length;
  }
  async function swap() { const it = V.it; if (!await ask($t('PDF를 바꿀까요?'), $t('필기는 같은 쪽 번호의 같은 자리에 남습니다. 쪽 구성이 다르면 어긋날 수 있습니다.'), $t('PDF 고르기'))) return; close(); Lib.attach(it); }
  function shift(a, b) { const l = V.pages.map(p => p.key); if (b < 0 || b >= l.length || a === b) return; const [k] = l.splice(a, 1); l.splice(b, 0, k); V.reorder(l); draw(); see(k); }

  // ───────── 끌어서 옮기기. 손가락은 길게 눌러 집고, 마우스는 바로 끈다. 집지 않았으면 목록이 굴러간다
  function grab(e, p) {
    moved = false; if (drag || e.button > 0 || tab !== 'all' || pick || V.pages.length < 2) return; const t = e.currentTarget, me = drag = { p, i: p.i, to: p.i, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, sc: d.querySelector('.mbody'), on: false };
    const lift = () => { if (drag !== me) return; me.on = moved = true; me.c = $$('.pgc[data-k]', box); me.r = me.c.map(c => [c.offsetLeft, c.offsetTop]); me.w = me.c[0].offsetWidth; me.h = me.c[0].offsetHeight; me.s0 = me.sc.scrollTop; me.c[me.i].classList.add('lift'); box.classList.add('go'); try { t.setPointerCapture(me.id); } catch { /* 손을 뗀 뒤 */ } roll(); };
    const place = () => { const dx = me.x - me.x0, dy = me.y - me.y0 + me.sc.scrollTop - me.s0, [X, Y] = me.r[me.i], cx = X + dx, cy = Y + dy; let b = 1e9; me.r.forEach(([x, y], j) => { const q = Math.hypot(x - cx, y - cy); if (q < b) { b = q; me.to = j; } }); me.c.forEach((c, j) => { const at = j === me.i ? null : j > me.i && j <= me.to ? j - 1 : j < me.i && j >= me.to ? j + 1 : j; c.style.transform = at === null ? `translate(${dx}px,${dy}px) scale(1.04)` : at === j ? '' : `translate(${me.r[at][0] - me.r[j][0]}px,${me.r[at][1] - me.r[j][1]}px)`; }); };
    const roll = () => { if (drag !== me || !me.on) return; const r = me.sc.getBoundingClientRect(), v = me.y < r.top + 50 ? me.y - r.top - 50 : me.y > r.bottom - 50 ? me.y - r.bottom + 50 : 0; if (v) { me.sc.scrollTop += clamp(v / 4, -14, 14); place(); } requestAnimationFrame(roll); };
    const move = e => { if (e.pointerId !== me.id) return; me.x = e.clientX; me.y = e.clientY; if (me.on) return place(); if (Math.hypot(me.x - me.x0, me.y - me.y0) > 7) { if (e.pointerType === 'mouse') { lift(); place(); } else end(); } };
    const still = e => { if (me.on && e.cancelable) e.preventDefault(); }, end = e => { if (e && e.pointerId !== me.id) return; clearTimeout(me.t); removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); document.removeEventListener('touchmove', still); if (drag === me) drag = null; if (!me.on) return; box.classList.remove('go'); setTimeout(() => { moved = false; }, 60); if (e?.type === 'pointerup' && me.to !== me.i && d) shift(me.i, me.to); else draw(); };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); document.addEventListener('touchmove', still, { passive: false }); if (e.pointerType !== 'mouse') me.t = setTimeout(lift, 320);
  }

  function open(t = 'all') {
    if (!V.it || !V.pages.length || d) return; tab = t; pick = null; art = new Map(); V.flush(); bar = h('div', { class: 'pgb' }); box = h('div'); foot = h('div', { class: 'pgo' });
    d = modal($t('쪽 편집'), [bar, box], [foot], () => { io?.disconnect(); drag = null; d = null; art = new Map(); }); d.classList.add('tall', 'wide', 'pages'); draw(); $('.pgc.on', box)?.scrollIntoView({ block: 'center' });
  }
  return { open, copy, get on() { return !!d; }, draw };
})();
