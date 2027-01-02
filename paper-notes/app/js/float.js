'use strict';
// 떠 있는 작은 창: 머리를 잡아 옮기고, 모서리를 끌어 크기를 바꾸고, 동그라미로 접어 둔다.
// 논문 창과 키·송폼 창이 함께 쓴다. 자리와 크기는 창마다 기억한다.
const Floats = (() => {
  const TALL = () => innerHeight > innerWidth, all = [], NAR = () => innerWidth <= 640, M = 12;
  const over = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])) / (a[2] * a[3]);
  /** 다른 창을 가리지 않는 구석 */
  function corner(w, H, me) {
    const W = innerWidth, B = me.home && $('#reader').hidden ? 92 : M + 8, T = ($('#vwrap')?.getBoundingClientRect().top || 60) + M, rs = all.filter(f => f !== me && !f.small && f.el.isConnected).map(f => { const r = f.el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    const l = [[W - w - M, innerHeight - H - B], [M, innerHeight - H - B], [W - w - M, T], [M, T]].map(([x, y]) => [Math.max(4, x), Math.max(4, y), w, H]), sum = a => rs.reduce((s, r) => s + over(a, r), 0); return l.reduce((a, b) => sum(b) < sum(a) - .02 ? b : a);
  }
  // ───────── 화면을 둘로 나눈 자리. 가운데 손잡이를 끌어 넓이를 바꾸고, 바꾼 넓이를 기억한다
  let part = null; const sane = v => clamp(+v || .5, .22, .78), bar = h('div', { class: 'cdiv', role: 'separator', 'aria-label': $t('나눈 넓이 바꾸기') }, h('i'));
  /** 먼저 보던 쪽이 차지하는 몫. 값을 주면 바꾸고, null이면 기억해 둔 것으로 돌아간다 */
  function ratio(v) { if (v === undefined) return part ?? sane(Tour.on ? .5 : pref.get('split', .5)); part = v === null ? null : sane(v); $('#reader').style.setProperty('--sp', ratio() * 100 + '%'); all.forEach(f => f.place()); return ratio(); }
  function split(g) { $('#reader').style.setProperty('--sp', ratio() * 100 + '%'); if (!bar.isConnected) $('#reader').append(bar); const t = TALL(); bar.classList.toggle('ud', t); Object.assign(bar.style, t ? { left: 0, top: g[1] - 13 + 'px', width: '100%', height: '18px' } : { left: g[0] - 13 + 'px', top: g[1] + 'px', width: '18px', height: g[3] + 'px' }); }
  // 누른 뒤 6픽셀 넘게 움직이면 끄는 것으로 본다
  function grab(e, on, { skip, move, tap, end }) {
    e.addEventListener('touchstart', q => { if (!q.target.closest('button') || on === 'ball') q.preventDefault(); }, { passive: false });
    e.addEventListener('pointerdown', d => {
      if (d.button > 0 || on !== 'ball' && d.target.closest('button') || skip?.()) return; d.preventDefault(); d.stopPropagation(); const x = d.clientX, y = d.clientY; let go = false; e.setPointerCapture(d.pointerId); const st = move();
      const mv = q => { const X = q.clientX - x, Y = q.clientY - y; if (go ||= Math.hypot(X, Y) > (on === 'ball' ? 6 : 0)) st(X, Y); }, up = q => { e.removeEventListener('pointermove', mv); e.removeEventListener('pointerup', up); e.removeEventListener('pointercancel', up); if (go) end(); else if (q.type === 'pointerup') tap?.(); };
      e.addEventListener('pointermove', mv); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    });
  }
  /** size: () => [너비, 높이], ball: 접었을 때 동그라미에 적을 것. wide면 크게 보기가 있다 */
  function open({ id, key, cls = '', label, size, min = [250, 220], body, wide, home, onclose, onplace, onsmall }) {
    let geo = Tour.on ? null : pref.get(key, null), bg = Tour.on ? null : pref.get(key + '.b', null); // 연습하는 동안 옮긴 자리는 기억하지 않는다
    const f = { small: false, big: false, half: false, home }, full = () => f.big || f.half; // half: 화면의 반쪽. 세로 화면은 아래, 가로 화면은 오른쪽
    const bBig = wide && ibtn($t('크게'), 'big', () => { if (full()) f.big = f.half = false; else f.big = true; place(); }, 'tiny cbig'), title = h('b', {}), ball = h('button', { type: 'button', class: 'fball', hidden: true, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f.min(false); } } });
    const el = f.el = h('section', { id, class: 'fwin ' + cls, 'aria-label': label }, h('header', {}, title, ibtn($t('동그라미로 접기'), 'dot', () => f.min(true), 'tiny cmin'), bBig, ibtn($t('{0} 닫기', label), 'x', () => f.close(), 'tiny')), body, h('i', { class: 'crs', 'aria-label': $t('크기 바꾸기') }), h('i', { class: 'crs tl', 'aria-label': $t('크기 바꾸기') })); f.ball = ball;
    const front = () => { [...all.filter(q => q !== f).sort((a, b) => a.el.style.zIndex - b.el.style.zIndex), f].forEach((q, i) => { q.el.style.zIndex = 9 + i; q.ball.style.zIndex = 14; }); }, R = () => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, keep = () => Tour.on || pref.set(key, geo);
    el.addEventListener('pointerdown', front, true);
    grab($('header', el), 'head', { skip: full, move: () => { const r = R(); return (x, y) => { geo = [r[0] + x, r[1] + y, r[2], r[3]]; place(); }; }, end: keep }); grab($('.crs', el), 'size', { skip: full, move: () => { const r = R(); return (x, y) => { geo = [r[0], r[1], r[2] + x, r[3] + y]; place(); }; }, end: keep });
    grab($('.crs.tl', el), 'size', { skip: full, move: () => { const r = R(); return (x, y) => { x = clamp(x, 4 - r[0], Math.max(0, r[2] - min[0])); y = clamp(y, 4 - r[1], Math.max(0, r[3] - min[1])); geo = [r[0] + x, r[1] + y, r[2] - x, r[3] - y]; place(); }; }, end: keep }); // 오른쪽 아래는 그 자리에 둔다
    grab(ball, 'ball', { move: () => { const r = ball.getBoundingClientRect(); return (x, y) => { bg = [r.left + x, r.top + y]; place(); }; }, end: () => Tour.on || pref.set(key + '.b', bg), tap: () => f.min(false) });
    function place() {
      if (!el.isConnected) return; const W = innerWidth, H = innerHeight, T = $('#vwrap').getBoundingClientRect().top || 100;
      if (f.small) { const s = ball.offsetWidth || 58, n = all.filter(q => q !== f && q.small && !q.bg).length, [x, y] = bg || [W - s - M, NAR() ? T + 64 + n * (s + 10) : H - s - 90 - n * (s + 10)]; f.bg = bg; return Object.assign(ball.style, { left: clamp(x, 4, W - s - 4) + 'px', top: clamp(y, 4, H - s - 4) + 'px' }); }
      let g; if (full()) g = f.big && NAR() ? [0, T, W, H - T] : TALL() ? [0, T + Math.floor((H - T) * ratio()), W, H - T - Math.floor((H - T) * ratio())] : [Math.round(W * ratio()), T, W - Math.round(W * ratio()), H - T]; else { const [w, q] = geo ? geo.slice(2) : size(), cw = clamp(w, Math.min(min[0], W - 8), W - 8), ch = clamp(q, min[1], H - 8), [x, y] = geo || corner(cw, ch, f); if (!geo) geo = [x, y, cw, ch]; g = [home && NAR() ? clamp(x, 4, Math.max(4, W - cw - 4)) : clamp(x, 4 - cw + 90, W - 90), clamp(y, inset(), H - 60), cw, ch]; }
      if (full() && !(f.big && NAR())) split(g);
      el.classList.toggle('wide', full()); Object.assign(el.style, { left: g[0] + 'px', top: g[1] + 'px', width: g[2] + 'px', height: g[3] + 'px' }); if (bBig) { bBig.title = full() ? $t('작게') : $t('크게'); bBig.setAttribute('aria-label', bBig.title); } onplace?.();
    }
    f.place = place; f.front = front; f.title = (t, b = t) => { title.textContent = t; fill(ball, b); ball.setAttribute('aria-label', $t('{0} 열기: {1}', label, t)); };
    f.min = on => { if (on === f.small) return front(); document.activeElement?.blur?.(); f.small = on; el.hidden = on; ball.hidden = !on; front(); if (!on) { alone(f); if (geo) { const o = all.some(q => q !== f && !q.small && over(geo, (r => [r.left, r.top, r.width, r.height])(q.el.getBoundingClientRect())) > .6); if (o) geo = null; } } place(); onsmall?.(on); };
    f.unwide = () => { if (f.big) { f.big = false; place(); } };
    f.toHalf = () => { f.half = true; f.big = false; f.min(false); place(); };
    f.close = () => { const i = all.indexOf(f); if (i < 0) return; all.splice(i, 1); el.remove(); ball.remove(); onclose?.(); };
    (home ? document.body : $('#reader')).append(el, ball); alone(f); if (geo && all.some(q => !q.small && over(geo, (r => [r.left, r.top, r.width, r.height])(q.el.getBoundingClientRect())) > .6)) geo = null; all.push(f); front(); place(); return f;
  }
  // 휴대폰에서는 한 번에 하나만 펴 둔다. 나머지는 동그라미로 접힌다
  grab(bar, 'bar', { move: () => { const r = ratio(), t = TALL(), L = t ? innerHeight - ($('#vwrap').getBoundingClientRect().top || 0) : innerWidth; return (x, y) => ratio(r + (t ? y : x) / L); }, end: () => { if (!Tour.on) pref.set('split', ratio()); } });
  const alone = me => { if (NAR()) all.filter(q => q !== me && !q.small).forEach(q => q.min(true)); };
  addEventListener('resize', () => all.forEach(f => f.place()));
  // 창 밖을 톡 누르면 동그라미로 접는다. 넘기거나 펜슬로 쓰는 동안, 글 칸이나 단추를 누를 때, 화면을 반씩 나눠 볼 때는 그대로 둔다
  let tap = null; const open1 = () => all.filter(f => !f.small && !f.big && !f.half), BUSY = 'button,a,input,select,textarea,label,summary,[contenteditable],dialog,.menu,.fwin,.fball,#pop,#toast';
  addEventListener('pointerdown', e => {
    const t = e.target; if (tap || !e.isPrimary) return void (tap = null);
    if (e.shut || e.button > 0 || e.pointerType === 'pen' || V.pending || !open1().length || !t.closest || t.closest(BUSY) && !t.closest('#items .main')) return;
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), sc: t.closest('#sc') && V.tool !== 'hand' };
  }, true);
  addEventListener('pointercancel', () => { tap = null; }, true);
  addEventListener('pointerup', e => {
    const d = tap; tap = null; if (!d || e.pointerId !== d.id || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 500) return;
    if (d.sc) { e.stopPropagation(); $('#sc').dispatchEvent(new PointerEvent('pointercancel', { pointerId: d.id, pointerType: e.pointerType, isPrimary: true, bubbles: true, clientX: d.x, clientY: d.y })); } // 접으려고 누른 자리에 필기가 남지 않게
    open1().forEach(f => f.min(true));
  }, true);
  /** 종이 위의 작은 카드(기출 타이머, 메트로놈). 잡아서 옮기고 자리를 기억한다. skip에 맞는 단추를 누르면 끌지 않는다 */
  function card(e, key, skip) {
    let pos = pref.get(key, null), d = null; const w = $('#vwrap');
    const place = () => { if (e.hidden || !w.clientWidth) return; const x = pos ? pos[0] : 1, y = pos ? pos[1] : 0; e.style.left = 10 + clamp(x, 0, 1) * Math.max(0, w.clientWidth - e.offsetWidth - 20) + 'px'; e.style.top = 60 + clamp(y, 0, 1) * Math.max(0, w.clientHeight - e.offsetHeight - 130) + 'px'; };
    e.addEventListener('pointerdown', q => { e.dragged = false; if (q.target.closest(skip)) return; const r = e.getBoundingClientRect(); d = { x: q.clientX, y: q.clientY, l: r.left, t: r.top, id: q.pointerId }; });
    addEventListener('pointermove', q => { if (!d || q.pointerId !== d.id) return; const dx = q.clientX - d.x, dy = q.clientY - d.y; if (!e.dragged && Math.hypot(dx, dy) < 7) return; e.dragged = true; const r = w.getBoundingClientRect(); pos = [clamp((d.l + dx - r.left - 10) / Math.max(1, r.width - e.offsetWidth - 20), 0, 1), clamp((d.t + dy - r.top - 60) / Math.max(1, r.height - e.offsetHeight - 130), 0, 1)]; place(); });
    const end = q => { if (d && q.pointerId === d.id) { d = null; if (e.dragged) pref.set(key, pos); } }; addEventListener('pointerup', end); addEventListener('pointercancel', end); new ResizeObserver(place).observe(w); return place;
  }
  return { open, card, NAR, TALL, ratio, unsplit: () => bar.remove(), closeAll: () => [...all].forEach(f => f.close()) };
})();
