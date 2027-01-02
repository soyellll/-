'use strict';
// 악보 그리기 창: 사진이나 쪽 하나를 크게 띄우고 음표를 놓거나 펜으로 쓴다. 그린 것은 원래 쪽의 같은 자리에 남는다.
const Pad = (() => {
  const key = t => t.p.key + '|' + (t.o || ''), rect = t => { const o = t.o && t.p.objs.get(t.o); return o ? [o.x, o.y, o.w, o.h] : [0, 0, t.p.w, t.p.h]; };
  /** 이 자료의 쪽과 사진 모두 */
  const all = () => V.pages.flatMap(p => { const f = [...p.objs.values()].filter(o => o.t === 'i' && !o.k).sort((a, b) => a.y - b.y || a.x - b.x); return [...(p.n || !f.length ? [{ p, o: null }] : []), ...f.map(o => ({ p, o: o.id }))]; });
  /** 쪽의 한 부분을 k배로 그린다. 필기와 음표는 빼고 바탕만 */
  async function base(t, k) { const [x, y, w, H] = rect(t), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(H * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await V.ground(g, t.p, k, x, y); return c; }

  // ───────── 여러 개 고르기
  function choose(first) {
    const it = V.it, l = all(), on = [], box = h('div', { class: 'pgrid' }), start = first && l.find(t => key(t) === key(first)); if (start) on.push(start);
    const draw = () => { $$('button', box).forEach((b, i) => { const n = on.indexOf(l[i]); b.setAttribute('aria-pressed', n >= 0); $('b', b).textContent = n >= 0 ? n + 1 : ''; }); $$('footer .btn', m).forEach(b => { b.disabled = !on.length; }); };
    add(box, l.map(t => { const b = h('button', { type: 'button', 'aria-label': V.name(t.p) + (t.o ? $t(' 사진') : ''), onclick: () => { const i = on.indexOf(t); i < 0 ? on.push(t) : on.splice(i, 1); draw(); } }, h('span', {}), h('b'), h('small', {}, V.name(t.p) + (t.o ? $t(' 사진') : ''))); return b; }));
    const io = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; io.unobserve(e.target); const t = l[[...box.children].indexOf(e.target)], c = await base(t, 150 / rect(t)[2]).catch(() => null); if (c && V.it === it) $('span', e.target).replaceChildren(c); }), { rootMargin: '200px' }); $$('button', box).forEach(b => io.observe(b));
    const m = modal($t('악보 고르기'), [h('p', { class: 'dim' }, $t('누른 순서대로 이어집니다.')), box], [btn($t('한 곡으로 키·송폼 적기'), () => { m.done(); Song.start(on[0].p, on.map(t => [t.p.key, t.o || ''])); }), btn($t('악보 그리기'), () => { m.done(); open(on); }, 'primary')], () => io.disconnect()); m.classList.add('tall'); draw(); const b = $('[aria-pressed=true]', box); b?.scrollIntoView({ block: 'center' });
  }

  // ───────── 그리는 창
  function open(ts) {
    const it = V.it; let i = 0, tool = 'music', img = null, s = 1, ox = 0, oy = 0, fit = 1, sel = null, G = null, pinch = null, job, raf = 0, mine = 0; const P = new Map(), DPR = Math.min(devicePixelRatio || 1, 2.5);
    const cv = h('canvas', { class: 'padc' }), tabs = h('div', { class: 'padt' }), bar = h('div', { class: 'padb' }), T = () => ts[i], cur = () => sel && T().p.objs.get(sel.id);
    const view = () => { const r = rect(T()); return { r, W: cv.clientWidth, H: cv.clientHeight }; };
    const clampView = () => { const { r, W, H } = view(), w = r[2] * s, q = r[3] * s; ox = w <= W ? (W - w) / 2 : clamp(ox, W - w - 20, 20); oy = q <= H ? Math.max(8, (H - q) / 2) : clamp(oy, H - q - 20, 20); };
    const loc = e => { const c = cv.getBoundingClientRect(), r = rect(T()); return { x: r[0] + (e.clientX - c.left - ox) / s, y: r[1] + (e.clientY - c.top - oy) / s }; };
    function paint() {
      raf = 0; if (!cv.isConnected) return; const { r, W, H } = view(); if (cv.width !== Math.round(W * DPR) || cv.height !== Math.round(H * DPR)) { cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); } const g = cv.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(ox, oy, r[2] * s, r[3] * s); if (img) g.drawImage(img, ox, oy, r[2] * s, r[3] * s);
      g.save(); g.beginPath(); g.rect(ox, oy, r[2] * s, r[3] * s); g.clip(); g.translate(ox - r[0] * s, oy - r[1] * s); g.scale(s, s); const old = V.hide; V.hide = G?.mo && G.to ? G.mo.o.id : null; V.marks(g, T().p); V.hide = old;
      if (G?.to) { g.globalAlpha = G.mo ? 1 : .5; Music.draw(g, G.to); g.globalAlpha = 1; } if (G?.st) G.st.draw(g); const o = cur(); if (o) { const b = Music.box(o); g.strokeStyle = '#000'; g.lineWidth = 1.2 / s; g.setLineDash([4 / s, 3 / s]); g.strokeRect(b[0] - 3, b[1] - 3, b[2] - b[0] + 6, b[3] - b[1] + 6); } g.restore();
    }
    const draw = () => { raf ||= requestAnimationFrame(paint); };
    async function show(k) {
      i = k; sel = null; img = null; const my = job = {}; tools(); const { r, W, H } = view(); fit = s = Math.min((W - 16) / r[2], Math.max((H - 16) / r[3], Math.min(1.1, (W - 16) / r[2]))); ox = 8; oy = 8; clampView(); draw(); const t = T(), o = t.o && t.p.objs.get(t.o);
      const c = await base(t, Math.min(4, 2600 / Math.max(r[2], r[3]))).catch(() => null); if (job !== my || !cv.isConnected) return; img = c; draw(); const n = await (o ? Music.photo(o) : Music.ready(t.p, c)); if (job === my && !n?.length && !none.has(key(t))) { none.add(key(t)); tools(); toast($t('이 악보에서는 오선을 찾지 못했습니다. 음표는 누른 자리에 그대로 놓입니다.')); } if (o) tools();
    }
    const none = open.none ||= new Set();
    const act = (ic, n, f, on, off) => h('button', { type: 'button', class: 'tool', 'aria-pressed': on, disabled: off, onclick: f }, icon(ic), h('span', {}, n));
    function tools() {
      const o = cur(), set = t => { tool = t; sel = null; tools(); draw(); }, z = f => () => { const { W, H } = view(), n = clamp(s * f, fit * .8, fit * 8); ox = W / 2 - (W / 2 - ox) * n / s; oy = H / 2 - (H / 2 - oy) * n / s; s = n; clampView(); draw(); };
      tabs.hidden = ts.length < 2; fill(tabs, ts.map((t, k) => h('button', { type: 'button', class: 'chip', 'aria-pressed': k === i, onclick: () => show(k) }, `${k + 1}`)));
      const y = $('.mus', bar)?.scrollLeft; fill(bar, h('div', { class: 'pado' }, o ? h('div', { class: 'acts' }, Music.edits(T().p, o, sel.i).map(([n, a]) => h('button', { type: 'button', onclick: () => { ap([{ p: T().p, id: o.id, b: o, a }]); tools(); } }, n)), h('button', { type: 'button', onclick: () => { ap([{ p: T().p, id: o.id, b: o, a: null }]); sel = null; tools(); } }, $t('지우기')), h('button', { type: 'button', onclick: () => { sel = null; tools(); draw(); } }, $t('닫기'))) : tool === 'music' ? Music.opts(tools, true, none.has(key(T()))) : tool === 'pen' ? App.penOpts(tools) : h('span', { class: 'hint' }, $t('지울 음표나 필기를 문지르세요'))),
        h('div', { class: 'padk' }, act('music', $t('음표'), () => set('music'), tool === 'music'), act('pen', $t('펜'), () => set('pen'), tool === 'pen'), act('eraser', $t('지우개'), () => set('eraser'), tool === 'eraser'), h('i', { class: 'tgap' }), act('undo', $t('되돌리기'), () => { if (mine > 0) { mine--; V.undo(); sel = null; tools(); draw(); } }, null, mine < 1), act('minus', $t('작게'), z(1 / 1.4)), act('plus', $t('크게'), z(1.4)))); if (y && $('.mus', bar)) $('.mus', bar).scrollLeft = y;
    }
    const ap = ops => { V.apply(ops); mine++; draw(); };
    function wipe(a) { const p = T().p, r = 9 / s; for (const o of [...p.objs.values()]) if (o.t === 's' ? Ink.hit(o, a.x, a.y, r) : o.t === 'g' && Music.hit(o, a.x, a.y, r, true) >= 0) G.gone.set(o.id, o); if (G.gone.size > G.n) { G.n = G.gone.size; G.gone.forEach((o, id) => p.objs.delete(id)); draw(); } }
    const undoWipe = () => G?.gone?.forEach((o, id) => T().p.objs.set(id, o));
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); if (e.button > 0) return; cv.setPointerCapture(e.pointerId); P.set(e.pointerId, e);
      if (P.size === 2) { undoWipe(); G = null; const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, s, ox, oy }; return draw(); } if (P.size > 1 || pinch) return;
      const a = loc(e), p = T().p; G = { id: e.pointerId, a, x: e.clientX, y: e.clientY }; if (tool === 'music') { G.mo = Music.find(p, a.x, a.y); if (!G.mo) G.to = Music.fresh(p, a.x, a.y); } else if (tool === 'pen') { const q = V.pen.pen; G.st = new Ink.Stroke(q.k, q.c, q.w); G.st.add(a.x, a.y, e.pointerType === 'pen' ? e.pressure || .3 : .42); } else { G.gone = new Map(); G.n = 0; wipe(a); } draw();
    });
    cv.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) return; P.set(e.pointerId, e); if (pinch) { if (P.size < 2) return; const [a, b] = [...P.values()], c = cv.getBoundingClientRect(), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2, n = clamp(pinch.s * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, fit * .8, fit * 8); ox = x - c.left - (pinch.x - c.left - pinch.ox) * n / pinch.s; oy = y - c.top - (pinch.y - c.top - pinch.oy) * n / pinch.s; s = n; clampView(); return draw(); }
      if (!G || e.pointerId !== G.id) return; const a = loc(e), p = T().p; if (Math.hypot(e.clientX - G.x, e.clientY - G.y) > 5) G.moved = true;
      if (tool === 'music') { if (!G.moved) return; sel = null; G.to = G.mo ? Music.shift(p, G.mo.o, a.x - G.a.x, a.y - G.a.y, G.mo.i) : Music.fresh(p, a.x, a.y, [G.a.x, G.a.y]); } else if (tool === 'pen') for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const b = loc(q); G.st.add(b.x, b.y, q.pointerType === 'pen' ? q.pressure || .3 : .42); } else wipe(a); draw();
    });
    const up = e => {
      if (!P.delete(e.pointerId)) return; if (pinch) { if (!P.size) pinch = null; return; } const g = G, p = T().p; if (!g || g.id !== e.pointerId) return; if (e.type === 'pointercancel') { undoWipe(); G = null; return draw(); } G = null;
      if (g.st) { const n = V.make(p, g.st.end().toObj()); ap([{ p, id: n.id, b: null, a: n }]); } else if (g.gone) { g.gone.forEach((o, id) => p.objs.set(id, o)); if (g.gone.size) ap([...g.gone.values()].map(o => ({ p, id: o.id, b: o, a: null }))); }
      else if (g.mo && !g.moved) sel = { id: g.mo.o.id, i: g.mo.i }; else if (sel && !g.moved) sel = null; else if (g.mo) ap([{ p, id: g.mo.o.id, b: g.mo.o, a: g.to }]); else { const n = V.make(p, g.to); ap([{ p, id: n.id, b: null, a: n }]); } tools(); draw();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); for (const n of ['touchstart', 'touchmove']) cv.addEventListener(n, e => e.preventDefault(), { passive: false });
    cv.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) { const c = cv.getBoundingClientRect(), n = clamp(s * Math.exp(-e.deltaY / 220), fit * .8, fit * 8), x = e.clientX - c.left, y = e.clientY - c.top; ox = x - (x - ox) * n / s; oy = y - (y - oy) * n / s; s = n; } else { ox -= e.deltaX; oy -= e.deltaY; } clampView(); draw(); }, { passive: false });
    const m = modal($t('악보 그리기'), [tabs, cv, bar], [], () => { ro.disconnect(); job = null; if (V.it === it) { V.flush(); V.redraw(ts[i].p); App.bar(); } }); m.classList.add('pad'); let w0 = 0; const ro = new ResizeObserver(() => { if (Math.abs(cv.clientWidth - w0) > 2) { w0 = cv.clientWidth; show(i); } else { clampView(); draw(); } }); ro.observe(cv);
    if (!pref.get('tipPad')) { pref.set('tipPad', 1); toast($t('오선을 누르면 음표가 놓입니다. 두 손가락으로 키우고 옮깁니다.')); }
  }
  return { open, choose, base };
})();
