'use strict';
// 목차: 올가미로 고른 손글씨, 글 상자, 글 노트의 줄을 목차로 넣는다. 물건 하나(t: 'o')가 가리키는 것(ref 글 상자 또는 body, ids 손글씨들)을 따라가므로 옮겨도 맞는다.
// 글 노트의 제목1·2·3은 넣지 않아도 저절로 들어간다.
const Toc = (() => {
  const LV = { h: 0, h2: 1, h3: 2 }, first = s => String(s || '').split('\n').map(x => x.trim()).find(Boolean) || '', parse = p => Blocks.parse(p.objs.get('body')?.v);
  // 표시해 둔 줄 찾기: 글이 같은 줄, 없으면 같은 차례의 줄이 앞부분이라도 닮았을 때
  const find = (o, bs) => { let i = bs.findIndex((b, j) => b.v === o.x0 && j === o.n); if (i < 0) i = bs.findIndex(b => b.v === o.x0); if (i < 0 && bs[o.n]?.v && [...bs[o.n].v].slice(0, 3).join('') === [...o.x0].slice(0, 3).join('')) i = o.n; if (i < 0 && o.q) i = bs.findIndex(b => b.v.includes(o.q)); return i; };
  const lineY = (p, i, n) => { const e = p.sheet && $('.tx', p.sheet), r = e && $$('.bkl>*', e)[i]; return r ? (r.getBoundingClientRect().top - p.sheet.getBoundingClientRect().top) / V.z : p.h * i / Math.max(n, 12); };
  /** 이 노트의 목차. 보이는 차례대로 */
  function list() {
    const out = []; if (!V.it) return out;
    for (const p of V.pages) {
      if (p.txt) { const bs = parse(p); bs.forEach((b, i) => { if (b.t in LV && b.v.trim()) out.push({ v: b.v, l: LV[b.t], p, y: lineY(p, i, bs.length), i }); }); }
      for (const o of p.objs.values()) {
        if (o.t !== 'o') continue;
        if (o.ref === 'body') { const bs = parse(p), i = find(o, bs); if (i >= 0 && !(bs[i].t in LV)) out.push({ v: o.v || o.q || bs[i].v, l: o.l || 0, p, y: lineY(p, i, bs.length), i, o, op: p }); continue; }
        if (o.at) { out.push({ v: o.v, l: o.l || 0, p, y: o.y, x: o.x, o, op: p }); continue; }
        if (o.ref) { const q = V.holds(o.ref), c = q?.objs.get(o.ref); if (c) out.push({ v: o.v || o.q || first(c.v), l: o.l || 0, p: q, y: c.y + Math.max(0, c.v.slice(0, o.q ? Math.max(0, c.v.indexOf(o.q0 || o.q)) : 0).split('\n').length - 1) * c.s * 1.5, x: c.x, o, op: p }); continue; }
        const q = V.pages.find(q => o.ids.some(k => q.objs.has(k))), ss = q ? o.ids.map(k => q.objs.get(k)).filter(Boolean) : []; if (!ss.length) continue; const bx = ss.map(s => s.t === 's' ? Ink.pts(s).box : [s.x, s.y, s.x + 20, s.y + 20]); out.push({ v: o.v, l: o.l || 0, p: q, y: Math.min(...bx.map(b => b[1])), x: Math.min(...bx.map(b => b[0])), o, op: p, ss, w: Math.max(...bx.map(b => b[2])), h: Math.max(...bx.map(b => b[3])) });
      }
    }
    return out.sort((a, b) => a.p.i - b.p.i || a.y - b.y);
  }
  // 이름을 적지 않은 손글씨는 쓴 그대로 작게 보여 준다
  function mini(e) { const w = e.w - e.x + 6, hh = e.h - e.y + 6, k = Math.min(26 / hh, 190 / w, 1.4), c = h('canvas', { class: 'tink', width: Math.ceil(w * k * 3), height: Math.ceil(hh * k * 3), style: `width:${w * k}px;height:${hh * k}px`, role: 'img', 'aria-label': $t('손글씨') }), g = c.getContext('2d'); g.scale(k * 3, k * 3); g.translate(3 - e.x, 3 - e.y); e.ss.forEach(s => s.t === 's' ? Ink.draw(g, s) : s.t === 'g' && Music.draw(g, s)); return c; }
  const done = (msg, undo) => { Panel.toc(); toast(msg, undo && [$t('되돌리기'), () => { V.undo(); Panel.toc(); }]); };
  function dlg(title, cur, save) {
    let l = cur.l || 0; const i = h('input', { id: 'tocn', value: cur.v || '', placeholder: cur.ink ? $t('비워 두면 손글씨가 그대로 보입니다') : $t('목차에 보일 이름'), enterKeyHint: 'done' }), lv = h('div'), draw = () => fill(lv, segs([[0, $t('큰 제목')], [1, $t('중간')], [2, $t('작은 제목')]], l, v => { l = v; draw(); }, $t('단계'))), go = () => { m.done(); save(i.value.trim(), l); };
    draw(); i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) go(); }; const m = modal(title, h('div', { class: 'tocd' }, i, lv), [btn($t('저장'), go, 'primary')]); i.focus();
  }
  /** 올가미로 고른 것 */
  function pick(p, os) {
    const t = os.find(o => o.t === 't' && o.v?.trim()), ink = os.filter(o => o.t === 's' || o.t === 'g'), o = t ? { ref: t.id } : { ids: ink.map(s => s.id) };
    dlg($t('목차에 넣기'), { v: t && first(t.v), ink: !t }, (v, l) => { V.add(p, { t: 'o', x: 0, y: 0, ...o, l, v: t && v === first(t.v) ? '' : v }); done($t('목차에 넣었습니다'), true); });
  }
  const can = os => os.some(o => o.t === 's' || o.t === 'g' || o.t === 't' && o.v?.trim());
  const has = f => V.pages.flatMap(p => [...p.objs.values()].filter(o => o.t === 'o' && f(o, p)).map(o => ({ p, o })))[0];
  /** 글 노트의 글이 바뀔 때, 넣어 둔 줄이 어느 줄이 되었는지 따라간다 */
  function track(p, was, now) {
    const ms = [...p.objs.values()].filter(o => o.t === 'o' && o.ref === 'body'); if (!ms.length) return []; const a = Blocks.parse(was), b = Blocks.parse(now), eq = (x, y) => x && y && x.v === y.v; let s = 0, e = 0; while (s < a.length && s < b.length && eq(a[s], b[s])) s++; while (e < a.length - s && e < b.length - s && eq(a.at(-1 - e), b.at(-1 - e))) e++;
    return ms.map(o => { const i = find(o, a); if (i < 0) return null; let j = i < s ? i : i >= a.length - e ? b.length - a.length + i : a.length === b.length ? i : Math.min(i, b.length - e - 1); if (i >= s && i < a.length - e) { for (let k = s; k < b.length - e; k++) if (b[k].v === a[i].v) { j = k; break; } if (!b[j]?.v && b[j + 1]?.v && j + 1 < b.length - e) j++; } return b[j]?.v && (j !== o.n || b[j].v !== o.x0) ? { p, id: o.id, b: o, a: { ...o, n: j, x0: b[j].v } } : null; }).filter(Boolean);
  }
  // 쓰고 있는 글 칸과 거기서 선택한 글
  function here() {
    const e = document.activeElement; if (e?.tagName !== 'TEXTAREA') return null; const box = e.closest('.tbox'), tx = e.closest('.tx'), p = V.pages.find(p => p.el?.contains(e)); if (!p || !box && !tx) return null; const a = e.selectionStart, z = e.selectionEnd, raw = e.value.slice(a, z), o = { p, a, z, raw, q: raw.replace(/\s+/g, ' ').trim() };
    if (box) return { ...o, ref: box.dataset.id, val: e.value }; const i = [...$('.bkl', tx).children].findIndex(r => r.contains(e)); return { ...o, ref: 'body', i, val: e.value, b: parse(p)[i] };
  }
  /** 선택한 글(없으면 커서)이 걸친, 이미 넣은 항목 */
  function at(c = here()) { if (!c) return null; if (c.b && c.b.t in LV) return { auto: 1 }; return has((o, p) => { if (o.ref !== c.ref || c.ref === 'body' && (p !== c.p || find(o, parse(p)) !== c.i)) return false; const k = o.q0 || o.q, i = k ? c.val.indexOf(k) : 0, e = k ? i + k.length : c.val.length; return i >= 0 && (c.a === c.z ? c.a >= i && c.a <= e : c.a < e && c.z > i); }); }
  /** 선택한 글만 목차에 넣는다. 이미 넣은 곳에서 누르면 뺀다 */
  function press() {
    const c = here(); if (!c) return; const r = at(c); if (r?.auto) return toast($t('제목은 목차에 저절로 들어갑니다')); if (r) { V.remove(r.p, r.o); show(); return done($t('목차에서 뺐습니다'), true); } if (!c.q) return toast($t('목차에 넣을 글을 먼저 선택하세요'));
    V.add(c.p, { t: 'o', x: 0, y: 0, ref: c.ref, q: c.q.slice(0, 200), ...(c.raw.trim() !== c.q && { q0: c.raw.trim() }), ...(c.ref === 'body' && { n: c.i, x0: c.val }), l: 0, v: '' }); show(); done($t('목차에 넣었습니다'), true);
  }
  const show = () => $$('#tbar [data-t=toc]').forEach(b => b.setAttribute('aria-pressed', !!at()));
  if (typeof document !== 'undefined') document.addEventListener('selectionchange', () => { if (!$('#tbar')?.hidden) show(); });
  /** PDF에서 고른 글 */
  function text(p, s) { V.add(p, { t: 'o', at: 1, x: s.r[0][0], y: s.r[0][1], l: 0, v: s.x.replace(/\s+/g, ' ').trim().slice(0, 200) }); done($t('목차에 넣었습니다'), true); }
  /** 쪽 편집에서 고른 쪽을 목차에 넣는다 */
  const page = (p, after) => dlg($t('목차에 넣기'), { v: '' }, (v, l) => { V.add(p, { t: 'o', at: 1, x: 0, y: 0, l, v: v || V.name(p) }); done($t('목차에 넣었습니다')); after?.(); });
  const go = e => { V.jump(e.p.key, e.y, e.x); if (e.i != null) setTimeout(() => { if (V.pages.includes(e.p)) V.goto({ p: e.p.key, y: Math.max(0, lineY(e.p, e.i, 1) - 90) }); }, 350); };
  function rows(leave, edit) {
    return (V.it?.kind === 'score' ? Song.rows(leave) : []).concat(list().map(e => h('div', { class: 'tr', style: `--l:${e.l}` }, h('button', { type: 'button', class: 'tl', onclick: () => leave(() => go(e)) }, e.v ? h('span', {}, e.v) : mini(e), h('small', {}, V.name(e.p))), edit && e.o && ibtn($t('목차 항목 고치기'), 'more', q => menu(q.currentTarget, [{ label: $t('이름과 단계'), do: () => dlg($t('목차 고치기'), { ...e, ink: !!e.ss }, (v, l) => { V.edit(e.op, e.o, { v, l }); Panel.toc(); }) }, { label: $t('목차에서 빼기'), do: () => { V.remove(e.op, e.o); done($t('목차에서 뺐습니다'), true); } }]), 'tiny'))));
  }
  return { list, rows, track, pick, can, at, press, text, page };
})();
