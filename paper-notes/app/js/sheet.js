'use strict';
// 종이에 직접 쓰는 글. 글 상자(t:'t')는 아무 자리에나 놓고, 글 노트의 본문(t:'b', 쪽마다 하나)은 쪽 전체에 쓴다.
// 둘 다 필기와 같은 쪽 좌표에 놓이므로, 화면 크기가 달라도 글과 손글씨의 자리가 어긋나지 않는다.
const Sheet = (() => {
  const SIZE = [[12, $t('작게')], [16, $t('보통')], [22, $t('크게')]], PAD = [30, 34]; // 본문의 위아래, 좌우 여백
  const is = p => !!p?.txt, basic = p => Math.round(p.w * 842 / 595), fs = p => (p.w < 500 ? 13 : 11.5) * (V.it.ts || 1);
  const up = f => f < 16 ? 16 / f : 1; // 아이폰은 16px보다 작은 칸을 누르면 화면을 확대한다. 안에서는 16px 이상으로 두고 그만큼 줄여 그린다
  const boxes = new Map(); let sel = null, last = null; // 지금 쓰고 있는 글 상자

  // 한 번 쓰기 시작해서 떠날 때까지를 되돌리기 한 번으로 묶는다
  function step(p, id, b, a) { if (!V.it || !V.pages.includes(p) || JSON.stringify([b?.v, b?.c, b?.s]) === JSON.stringify([a?.v, a?.c, a?.s])) return; V.undoS.push([{ p, id, b, a }]); V.redoS = []; V.onchange?.('obj'); }
  // 휴대폰에서는 자판이 화면 아래를 가린다. 쓰는 줄이 위쪽 절반에 오게 하고, 끝까지 내릴 수 있게 아래를 늘린다
  let roomT; const touch = () => matchMedia('(pointer:coarse)').matches;
  function room(e) {
    if (!touch()) return; clearTimeout(roomT); const s = $('#sc'); if (!V.kb) { V.kb = Math.round(s.clientHeight * .55); V.layout(); }
    requestAnimationFrame(() => { if (!e.isConnected) return; const r = e.getBoundingClientRect(), q = s.getBoundingClientRect(), low = q.top + q.height * .42, end = e.selectionEnd >= e.value.length; if (end && r.bottom > low) s.scrollTop += r.bottom - low; else if (r.top < q.top + 60 && r.bottom < low) s.scrollTop -= q.top + 60 - r.top; });
  }
  const unroom = () => { clearTimeout(roomT); roomT = setTimeout(() => { if (!V.kb || document.activeElement?.closest?.('.tx,.tbox')) return; V.kb = 0; if (V.it) V.layout(); }, 350); };

  // 쓰는 동안의 단추. 아이폰은 자판이 올라오면 화면 전체를 밀어 올려 위쪽 도구 줄이 가려지므로, 늘 보이는 '쓰고 있는 줄' 바로 아래에 붙인다
  function show(kids) {
    let e = $('#tbar'); if (!kids) return e?.remove(); if (!e) { e = h('div', { id: 'tbar', role: 'toolbar', 'aria-label': $t('글 도구') }); hold(e); $('#sc').append(e); }
    if (kids !== e.kids) { e.kids = kids; fill(e, kids); } stick();
  }
  function stick() {
    const e = $('#tbar'), t = document.activeElement; if (!e || !t?.closest?.('.tx,.tbox')) return; const r = t.getBoundingClientRect(), w = $('#sc'), s = w.getBoundingClientRect(); // 노트가 화면보다 좁아도 단추는 잘리지 않고 옆으로 넘어간다
    e.style.left = clamp(r.left - 8, s.left + 8, Math.max(s.left + 8, s.right - e.offsetWidth - 8)) - s.left + w.scrollLeft + 'px'; e.style.top = r.bottom - s.top + w.scrollTop + 10 + 'px';
  }

  // ───────── 글 노트의 본문
  const pic = (p, k) => id => (p.objs.get(id)?.h || 0) * k;
  const frame = (p, w, f) => { const k = up(f); return { k, css: `--k:${k};${p.w < 500 ? '--h1:1.66em;--h2:1.34em;--h3:1.14em;' : ''}width:${w * k}px;padding:${PAD[0] * k}px ${PAD[1] * k}px;font-size:${f * k}px;` }; };
  function body(p) {
    if (!p.sheet) return; const o = p.objs.get('body'), v = o?.v || '', f = fs(p); let e = $('.tx', p.sheet);
    if (!e || e.val !== v && !e.contains(document.activeElement)) {
      e?.remove(); let before, bar; e = h('div', { class: 'tx', onclick: q => { if (q.target === q.currentTarget) type(p, q.clientY); } }); e.val = v; // 글 둘레의 빈 자리를 눌러도 쓸 수 있다
      const ed = e.ed = Blocks.edit({ value: v, toc: true, due: Due.on(V.it.kind), pic: id => pic(p, up(fs(p)))(id), at: i => { p.row = i; }, ph: $t('글을 쓰세요'), dock: b => { V.dock = b; V.ontool?.(); }, on: t => {
        e.val = t; const c = p.objs.get('body'); if ((c?.v || '') === t) return; p.moved = 1; const gone = (c?.v?.match(/!\[\[[\w-]+\]\]/g) || []).filter(x => !t.includes(x)).map(x => p.objs.get(x.slice(3, -2))).filter(o => o && o.k !== 'v'); V.apply([{ p, id: 'body', b: c || null, a: { id: 'body', s: c?.s ?? p.big, t: 'b', v: t } }, ...Toc.track(p, c?.v, t), ...gone.map(o => ({ p, id: o.id, b: o, a: null }))], gone.length > 0); fit(p, true); if (e.contains(document.activeElement)) { stick(); room(document.activeElement); }
      } });
      e.addEventListener('focusin', ev => { if (before === undefined) before = p.objs.get('body') || null; if (ev.target.matches('textarea')) { stick(); room(ev.target); } });
      e.addEventListener('focusout', () => setTimeout(() => { if (e.contains(document.activeElement) || before === undefined) return; const b = before; before = undefined; step(p, 'body', b, p.objs.get('body') || null); unroom(); }, 0));
      e.append(ed); p.sheet.append(e); e.fresh = true;
    }
    const { k, css } = frame(p, p.w, f), min = `min-height:${p.h * k}px`; e.style.cssText = `${css}${min};transform:scale(${V.z / k})`; e.hidden = p.creases.length > 0;
    if (e.sig !== css) { e.sig = css; Blocks.grow(e); } if (e.fresh) { e.fresh = false; fit(p, false); }
  }
  // 글이 길어지면 쪽도 길어진다. 줄어들 때는 손글씨가 있는 곳까지만 줄인다
  function fit(p, less) {
    const e = $('.tx', p.sheet), l = e && $('.bkl', e), b = V.it.blanks.find(x => 'b' + x.id === p.key); if (!l?.offsetHeight || !b) return; const need = l.offsetHeight / up(fs(p)) + PAD[0] * 2;
    let H = need <= basic(p) ? basic(p) : Math.ceil(need / 60) * 60 + 60; for (const o of p.objs.values()) if (o.t !== 'b') { const y = o.t === 's' ? Ink.pts(o).box[3] : (o.y ?? 0) + (o.h || 30); if (y > H - 10) H = Math.ceil(y + 20); }
    if (H === p.h || H < p.h && !less || !less && need <= p.h) return; p.h = b.h = H; Store.putItem(V.it); V.layout();
  }
  // 손가락으로 톡 누른 자리에서 이어 쓴다. 도구가 펜이어도 된다
  function type(p, cy) {
    const e = p.sheet && $('.tx', p.sheet); if (!e) return; const a = $$('textarea', e); let t = a.at(-1); if (cy != null) for (const x of a) if (cy < x.getBoundingClientRect().bottom) { t = x; break; }
    t?.focus({ preventScroll: true }); t?.setSelectionRange(t.value.length, t.value.length);
  }

  // ───────── 글 상자
  const pen = () => (V.pen.text ||= { c: PENS[0], s: 16 });
  function box(p, o) {
    let e = boxes.get(o.id);
    if (!e || e.parentNode !== p.over) {
      const ta = h('textarea', { rows: 1, 'aria-label': $t('글 상자'), placeholder: $t('글을 쓰세요'), autocapitalize: 'off', spellcheck: false }), cur = () => p.objs.get(o.id); let before;
      const grip = h('div', { class: 'tgrip', 'aria-label': $t('글 상자 옮기기') }), side = h('div', { class: 'tside', 'aria-label': $t('글 상자 너비') });
      const del = h('button', { type: 'button', class: 'tdel', 'aria-label': $t('글 상자 지우기'), onclick: () => drop(), onmousedown: ev => ev.preventDefault() }, icon('x')); del.addEventListener('touchend', ev => { ev.preventDefault(); drop(); }, { passive: false });
      e = h('div', { class: 'tbox', data: { id: o.id } }, grip, del, ta, side); e.ta = ta;
      ta.addEventListener('input', () => { const c = cur(); if (!c) return; size(e); V.apply([{ p, id: o.id, b: c, a: { ...c, v: ta.value, h: e.H } }], false); room(ta); });
      ta.addEventListener('focus', () => { const c = cur(); if (!c) return; before = c.v ? c : null; sel = last = { p, id: o.id }; e.classList.add('on'); Object.assign(pen(), { c: c.c, s: c.s }); V.ontool?.(); room(ta); });
      ta.addEventListener('blur', () => { const c = cur(); e.classList.remove('on'); if (sel?.id === o.id) sel = null; if (c) { if (c.v.trim()) step(p, o.id, before, c); else { V.apply([{ p, id: o.id, b: c, a: null }], false); if (before) step(p, o.id, before, null); } } if (V.it) V.ontool?.(); unroom(); });
      V.drag(grip, p, o.id, (c, dx, dy) => ({ x: at(clamp(c.x + dx, -V.ml, p.w + V.mr - 30)), y: V.reach(p, c.y + dy, 0, p.h - 12) }), (c, n) => V.carry(p, c, n), (c, n) => V.follow(p, c, n)); V.drag(side, p, o.id, (c, dx) => ({ w: clamp(c.w + dx, 50, 900) }));
      p.over.append(e); boxes.set(o.id, e);
    }
    const k = up(o.s); if (e.ta.value !== o.v && document.activeElement !== e.ta) e.ta.value = o.v; e.k = k;
    e.style.cssText = `left:${(V.ml + o.x) * V.z}px;top:${V.mapY(p, o.y)}px;width:${o.w * k}px;font-size:${o.s * k}px;color:${V.dark(p) ? V.shade(o.c) : o.c};transform:scale(${V.z / k});--iz:${k / V.z}`; size(e);
  }
  const at = x => { x = +x.toFixed(1); return x === 1 ? 1.1 : x; }; // x가 1인 물건은 저장 형식에서 '지운 것'을 뜻한다
  const size = e => { e.ta.style.height = 'auto'; e.ta.style.height = e.ta.scrollHeight + 'px'; e.H = Math.round(e.ta.scrollHeight / e.k); };
  function draw(p) {
    if (is(p)) body(p); const keep = new Set(); for (const o of p.objs.values()) if (o.t === 't' && !p.creases.some(c => o.y > c.y0 && o.y < c.y1)) { keep.add(o.id); box(p, o); }
    $$('.tbox', p.over).forEach(e => { if (!keep.has(e.dataset.id)) { boxes.delete(e.dataset.id); e.remove(); } }); stick();
  }
  function write(p, x, y) {
    const { c, s } = pen(), R = x > p.w ? p.w + V.mr : x < 0 ? 0 : p.w, L = x < 0 ? -V.ml : x > p.w ? p.w : 0; let w = Math.min(320, R - x - 10); if (w < 120) { w = Math.min(120, R - L - 12); x = R - w - 6; }
    const o = V.add(p, { t: 't', x: at(x), y: +clamp(y - s * .75, 0, p.h - s * 1.5).toFixed(1), w: Math.round(w), h: Math.round(s * 1.5), v: '', c, s }, false); boxes.get(o.id)?.ta.focus({ preventScroll: true });
  }
  const style = ch => { Object.assign(pen(), ch); const t = sel || $('.cbox') && last, o = t && V.pages.includes(t.p) && t.p.objs.get(t.id); if (!o) return; V.apply([{ p: t.p, id: o.id, b: o, a: { ...o, ...ch } }], false); };
  const drop = () => { const s = sel, o = s?.p.objs.get(s.id); if (!o) return; document.activeElement?.blur?.(); if (s.p.objs.has(s.id)) V.remove(s.p, s.p.objs.get(s.id)); };
  // 글 상자를 쓰다가 도구 줄을 눌러도 커서와 자판이 남게 한다
  function hold(bar) {
    let x, y; const on = () => document.activeElement?.closest?.('.tbox,.tx'); bar.addEventListener('mousedown', e => { if (on()) e.preventDefault(); });
    bar.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    bar.addEventListener('touchend', e => { const t = e.changedTouches[0], b = e.target.closest('button'); if (e.defaultPrevented || !b || !on() || Math.hypot(t.clientX - x, t.clientY - y) > 10) return; e.preventDefault(); b.click(); }, { passive: false });
  }

  // ───────── 그림으로 그리기(PDF 내보내기, 작은 그림). 화면과 같은 요소를 보이지 않게 놓고 줄이 바뀐 자리를 읽는다
  function geo(make) {
    const stage = h('div', { class: 'stage' }), root = make(), out = []; stage.append(root); document.body.append(stage);
    try {
      $$('textarea', root).forEach(t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }); const O = root.getBoundingClientRect(), pos = e => { const r = e.getBoundingClientRect(); return { x: r.left - O.left, y: r.top - O.top, w: r.width, h: r.height }; };
      for (const t of $$('textarea', root)) {
        const c = getComputedStyle(t), r = pos(t), font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, m = h('div', { class: 'mir', style: `left:${r.x}px;top:${r.y}px;width:${r.w}px;font:${c.fontWeight} ${c.fontSize}/${c.lineHeight} ${c.fontFamily};padding:${c.padding};border-left:${c.borderLeft}` }, t.value + '\u200b'); root.append(m);
        const n = m.firstChild, g = document.createRange(), row = t.closest('.bk'), ls = []; let i = 0; for (const ch of t.value) { g.setStart(n, i); g.setEnd(n, i += ch.length); if (ch === '\n') { ls.push(null); continue; } const q = [...g.getClientRects()].at(-1); if (!q) continue; const y = q.top - O.top, l = ls.at(-1); if (l && Math.abs(l.y - y) < 3) l.s += ch; else ls.push({ s: ch, x: q.left - O.left, y, h: q.height }); }
        out.push(...ls.filter(l => l?.s.trim()).map(l => ({ ...l, t: 'text', font, c: c.color, cut: !!row?.matches('.todo.on') }))); if (row?.matches('.quote')) out.push({ t: 'rect', x: r.x, y: r.y, w: 2, h: r.h }); m.remove();
      }
      for (const i of $$('.bk>i', root)) { const c = getComputedStyle(i), r = pos(i), f = parseFloat(c.fontSize), lh = parseFloat(c.lineHeight) || f * 1.55; out.push({ t: 'text', s: i.textContent, x: r.x + parseFloat(c.paddingLeft), y: r.y + parseFloat(c.paddingTop) + (lh - f * 1.2) / 2, h: f * 1.2, font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, c: c.color }); }
      for (const i of $$('.due', root)) { const c = getComputedStyle(i), r = pos(i); out.push({ t: 'text', s: i.textContent.replace(/ · [^·]*$/, ''), x: r.x, y: r.y, h: r.h, font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, c: '#6c6c70' }); }
      for (const i of $$('.ck', root)) { const r = pos(i); out.push({ t: 'box', x: r.x, y: r.y, w: r.w, on: i.getAttribute('aria-checked') === 'true' }); }
      for (const i of $$('.bk hr', root)) { const r = pos(i); out.push({ t: 'rect', x: r.x, y: r.y, w: r.w, h: 1, c: '#c7c7cc' }); }
    } finally { stage.remove(); } return out;
  }
  function ink(g, ops) {
    g.textBaseline = 'alphabetic'; for (const o of ops) { g.fillStyle = o.c || '#000';
      if (o.t === 'text') { g.font = o.font; const m = g.measureText('가g'), A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent; g.fillText(o.s, o.x, o.y + (o.h - A - D) / 2 + A); if (o.cut) g.fillRect(o.x, o.y + o.h * .55, g.measureText(o.s).width, 1); }
      else if (o.t === 'rect') g.fillRect(o.x, o.y, o.w, o.h);
      else { g.lineWidth = 1.4; g.strokeStyle = '#000'; g.beginPath(); g.roundRect(o.x + .7, o.y + .7, o.w - 1.4, o.w - 1.4, o.w * .25); o.on ? (g.fillStyle = '#000', g.fill()) : g.stroke(); if (o.on) { const w = o.w; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(o.x + w * .27, o.y + w * .52); g.lineTo(o.x + w * .44, o.y + w * .68); g.lineTo(o.x + w * .74, o.y + w * .34); g.stroke(); } }
    }
  }
  // 쪽 좌표로 맞춰진 캔버스에 본문과 글 상자를 그린다
  function paint(g, p, what = 'bt') {
    const b = is(p) && p.objs.get('body'), run = (k, x, y, f) => { g.save(); g.translate(x, y); g.scale(1 / k, 1 / k); ink(g, geo(f)); g.restore(); };
    if (b?.v && what.includes('b')) { const { k, css } = frame(p, p.w, fs(p)); run(k, 0, 0, () => h('div', { class: 'tx', style: css }, Blocks.edit({ value: b.v, pic: pic(p, k), on() {} }))); }
    if (what.includes('t')) for (const o of p.objs.values()) if (o.t === 't' && o.v) { const k = up(o.s); run(k, o.x, o.y, () => h('div', { class: 'tbox', style: `width:${o.w * k}px;font-size:${o.s * k}px;color:${o.c}` }, h('textarea', { rows: 1, value: o.v }))); }
  }
  // PDF에 넣을 그림. 쪽의 왼쪽 여백까지 함께 담는다
  async function image(p, a, b, what) {
    await document.fonts?.ready; const w = a + p.w + b, k = Math.min(3, Math.sqrt(12e6 / (w * p.h))), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(p.h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, a * k, 0); paint(g, p, what); const url = c.toDataURL('image/png'); c.width = 0; return { url, w, h: p.h };
  }
  /** 내보낼 때 한 쪽씩 나눌 자리: [[위, 아래]]. 글줄이나 사진 가운데에서 자르지 않는다 */
  function cuts(p) {
    const H = basic(p), R = 60; if (!is(p) || p.h <= H + 8) return [[0, p.h]]; const b = p.objs.get('body'), l = []; if (b?.v) { const { k, css } = frame(p, p.w, fs(p)); for (const o of geo(() => h('div', { class: 'tx', style: css }, Blocks.edit({ value: b.v, pic: pic(p, k), on() {} })))) if (o.y != null) l.push([o.y / k, (o.y + (o.h || o.w || 0)) / k]); }
    for (const o of V.full(p).objs.values()) if ('sgit'.includes(o.t)) { const q = o.t === 's' ? Ink.pts(o).box : o.t === 'g' ? Music.box(o) : [0, o.y, 0, o.y + (o.h || 20)]; l.push([q[1], q[3]]); } else if (o.t === 'n') l.push([o.y, o.y + 40]);
    const end = Math.min(p.h, Math.max(0, ...l.map(q => q[1]))), out = []; let y = 0; for (;;) { const max = y + H - (out.length ? R : R / 2); if (end <= max || out.length > 60) { out.push([y, Math.max(end + 4, y + 1)]); break; } let c = max; for (let i = 0; i < 40; i++) { const u = l.filter(q => q[0] < c - .5 && q[1] > c + .5 && q[1] - q[0] < H * .7); if (!u.length) break; c = Math.min(...u.map(q => q[0])) - .5; } if (c < y + H * .25) c = max; out.push([y, c]); y = c; } return out;
  }
  const has = (p, t) => t === 'b' ? is(p) && !!p.objs.get('body')?.v : [...p.objs.values()].some(o => o.t === 't' && o.v);
  const cited = o => o.q ? `> ${o.q}\n> (${o.v})` : $t('[논문{0}] {1}', o.im ? $t(' 캡처') : '', o.v);
  // 정리.md에 넣을 글
  const text = p => [is(p) && Blocks.clean(p.objs.get('body')?.v).replace(/^!\[\[([\w-]+)\]\]$/gm, (_, i) => { const o = p.objs.get(i); return o?.k === 'r' ? cited(o) : o?.k === 'y' ? `[${o.v || $t('유튜브 영상')}](${Media.link(o)})` : o?.k ? $t('[동영상] {0}', o.v || '') : $t('[사진]'); }), ...[...p.objs.values()].filter(o => o.t === 't' && o.v || o.k === 'r' && !is(p)).sort((a, b) => a.y - b.y).map(o => o.k === 'r' ? cited(o) : o.v)].filter(Boolean).join('\n\n');
  return { SIZE, is, basic, cuts, draw, type, write, style, drop, hold, show, paint, image, has, text, pen, fit, get on() { return !!sel; }, get cur() { return sel; }, input: () => boxes.get(sel?.id)?.ta, forget: id => boxes.delete(id) };
})();
