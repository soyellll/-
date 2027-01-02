'use strict';
// 읽기 화면: PDF·좌우 여백·필기·접기·메모·링크. 좌표는 모두 '쪽 왼쪽 위가 0,0인 PDF 포인트'다.
// 왼쪽 여백은 음수 x, 오른쪽 여백은 쪽 너비보다 큰 x에 있다.
const PENS = ['#393939', '#ff6969', '#54a3ff', '#4c9f50', '#2e3459'], SLOTS = 6; // 색은 여섯 자리까지. 기본은 다섯이고 마지막 자리는 비어 있다
// 어두운 노트에서는 기본색을 이 색으로 보여 준다. 393939는 어두운 종이에서 보이지 않아 밝은 회색이 된다(shade)
const NPENS = { '#ff6969': '#ff5370', '#54a3ff': '#82aaff', '#4c9f50': '#48a446', '#2e3459': '#426693' };
const HILITES = ['#ffe45c', '#bdf2a6', '#aedcff', '#ffc4dd', '#ffd3a3'];
const CREASE = 28, GAP = 14;
const PAPERS = { line: $t('줄노트'), dot: $t('도트노트'), grid: $t('모눈노트'), none: $t('민노트'), staff: $t('오선지') };

const V = {
  it: null, pdf: null, pages: [], z: 1, ml: 0, mr: 0, h: 0, ann: null, back: [], undoS: [], redoS: [], pending: null,
  tool: pref.get('tool', 'hand'), finger: pref.get('finger', null), penSeen: pref.get('penSeen', false),
  pen: { pen: { k: 'p', c: PENS[0], w: 1.1 }, marker: { c: HILITES[0], w: 12, line: false }, eraser: { r: 8, part: false }, lasso: { k: 'free' }, text: { c: PENS[0], s: 16 }, grade: { k: 'o', by: 1 }, tape: { k: 'line', w: 20 }, ...pref.get('pens', {}) },
  gest: { undo: 1, redo: 1, dbl: 1, hold: 1, scrib: 1, loop: 1, ...pref.get('gest', {}) },
};
// 고른 여섯 색(pal)은 설정에 두어 모든 기기에서 같다. 고치기 전에는 기본 다섯과, 예전에 넣은 색 가운데 마지막 것을 보여 준다
V.base = t => t === 'marker' ? HILITES : PENS;
V.colors = t => { const s = Store.settings(); return s.pal?.[t] || [...V.base(t), ...(s.colors?.[t] || []).slice(-1)]; };
// 예전 기본색으로 쓰던 펜은 가장 가까운 새 기본색으로 바꿔 둔다
for (const k of ['pen', 'text']) { const o = V.pen[k], n = { '#1b1b1f': 0, '#c8281e': 1, '#d96400': 1, '#2340b8': 2, '#1d7a4a': 3, '#8a3fb0': 4 }[o?.c]; if (n != null) o.c = PENS[n]; }
const VM = new Map(); // 메모 요소

(() => {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
  // 글꼴이 들어 있지 않은 PDF의 글자표. 한국어에 없으면 일본어, 중국어 순으로 그때 불러온다
  const cmaps = {}, cmapOf = k => cmaps[k] ||= fetch(`vendor/cmaps-${k}.json`).then(r => r.json()).catch(e => { delete cmaps[k]; throw e; });
  class CMaps { async fetch({ name }) { for (const k of ['ko', 'ja', 'zh']) { const b = (await cmapOf(k))[name]; if (b) return { cMapData: Uint8Array.from(atob(b), c => c.charCodeAt(0)), compressionType: 1 }; } throw new Error('CMap ' + name); } }
  V.loadPDF = buf => pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false, CMapReaderFactory: CMaps, cMapUrl: 'ko', useWorkerFetch: false }).promise;

  const sc = () => $('#sc'), DPR = () => Math.min(devicePixelRatio || 1, 2.5);

  // ───────── 열기·닫기
  V.open = async (it, to) => {
    await V.close();
    V.it = it; V.pages = []; V.undoS = []; V.redoS = []; V.pdf = null;
    const my = V.token = {};
    fill($('#content')); Doc.open(it); $('#vload').hidden = false; $('#vload').textContent = $t('여는 중');
    const ann = await Store.openAnn(it.id, remote); if (V.token !== my) return ann.stop();
    V.ann = ann;
    let sizes = [];
    if (it.hasPdf) {
      const buf = await Store.getPDF(it).catch(e => { toast(e.message); return null; }); if (V.token !== my) return;
      if (buf) {
        const pdf = await V.loadPDF(buf); if (V.token !== my) { pdf.destroy(); return; } V.pdf = pdf; // 여는 사이에 다른 노트로 갔으면 이 PDF는 버린다
        sizes = await Store.misc.get('misc', 'sizes|' + it.id).catch(() => null) || []; if (V.token !== my) return;
        if (sizes.length !== pdf.numPages) {
          sizes = [];
          for (let i = 1; i <= pdf.numPages; i += 40) {
            const g = await Promise.all(Array.from({ length: Math.min(40, pdf.numPages - i + 1) }, (_, j) => pdf.getPage(i + j)));
            g.forEach(p => { const v = p.getViewport({ scale: 1 }); sizes.push([v.width, v.height]); }); if (V.token !== my) return;
            $('#vload').textContent = $t('쪽 읽는 중 {0}/{1}', sizes.length, pdf.numPages);
          }
          Store.misc.set('misc', 'sizes|' + it.id, sizes).catch(() => {});
        }
        if (it.n !== pdf.numPages) { it.n = pdf.numPages; Store.putItem(it); }
      } else {
        $('#vload').textContent = it.local ? $t('이 자료의 원본 PDF는 불러온 기기에만 있습니다. 같은 PDF를 다시 넣으면 필기가 그 위에 나타납니다.') : $t('원본 PDF가 없습니다. 더 보기에서 PDF를 넣을 수 있습니다.');
        sizes = Array.from({ length: it.n || 1 }, () => [595, 842]);
      }
    } else if (!it.blanks?.length) { $('#vload').textContent = $t('PDF가 아직 없습니다. 위의 더 보기에서 PDF 넣기를 누르세요.'); }
    buildPages(sizes);
    for (const [k, d] of ann.docs) absorb(k, d);
    V.ml = it.ml || 0; V.mr = it.mr || 0;
    if (V.pdf || !it.hasPdf && (it.blanks?.length || Doc.on(it))) $('#vload').hidden = true;
    const pos = to || it.pos && { p: it.pos[0], y: it.pos[1] };
    Doc.changed(true); V.mode = null; refit(); layout(); goHome(); if (pos) V.goto(pos, false, true); else sc().scrollTop = 0;
    V.onopen?.();
    if (V.pdf) thumb(it);
  };
  // 화면에 열지 않고 자료의 쪽과 필기를 잠깐 빌려 쓴다(콘티 PDF). 읽기 화면이 닫혀 있을 때만 된다
  V.lend = (it, f) => {
    const run = async () => {
      if (V.it) throw new Error($t('열린 노트를 닫고 다시 해 주세요')); const src = it.hasPdf ? await Store.getPDF(it).catch(() => null) : null, docs = await Store.readAnn(it.id), d = src && await V.loadPDF(src), sizes = []; if (d) for (let n = 1; n <= d.numPages; n++) { const q = (await d.getPage(n)).getViewport({ scale: 1 }); sizes.push([q.width, q.height]); }
      if (V.it) { d?.destroy(); throw new Error($t('열린 노트를 닫고 다시 해 주세요')); } V.it = it; V.pages = []; V.pdf = d; V.ml = it.ml || 0; V.mr = it.mr || 0; V.ann = { docs, put() {}, stop() {} };
      try { buildPages(sizes); for (const [k, q] of docs) absorb(k, q); return await f(src); } finally { d?.destroy(); Object.assign(V, { it: null, pages: [], pdf: null, ann: null, ml: 0, mr: 0, sizes: null }); }
    };
    const p = (V.lent || Promise.resolve()).catch(() => {}).then(run); V.lent = p; p.catch(() => {}).then(() => { if (V.lent === p) V.lent = null; }); return p;
  };
  V.close = async () => { Media.close(); Recall.leave();
    V.token = null; Doc.close(); flush(); V.ann?.stop(); V.ann = null; V.pages.forEach(unmount); V.pages = []; VM.clear(); hidePop(); V.pdf?.destroy(); V.pdf = null; V.sel = null; V.dock = null; V.kb = 0; V.it = null;
  };
  const kindsOf2 = out => { for (const b of V.it.blanks || []) { const p = b.k && out.find(q => q.key === 'b' + b.id); if (!p) continue; p.txt = b.k === 'text' ? 1 : 0; p.q = b.q || null; p.rec = b.k === 'rec' ? b : null; } };
  function buildPages(sizes) {
    const old = new Map(V.pages.map(p => [p.key, p])), out = [];
    const mk = (key, w, h, n) => { const p = old.get(key) || { key, objs: new Map(), dead: new Map(), dirty: new Set(), big: 0 }; Object.assign(p, { w, h, n, txt: 0 }); out.push(p); for (const b of V.it.blanks || []) if (b.after === key && !out.some(q => q.key === 'b' + b.id)) mk('b' + b.id, b.w, b.h, 0); };
    (V.it.blanks || []).filter(b => !b.after).forEach(b => mk('b' + b.id, b.w, b.h, 0));
    V.sizes = sizes; sizes.forEach((s, i) => mk('p' + (i + 1), s[0], s[1], i + 1));
    kindsOf2(out); const cut = new Set(V.it.cut || []); V.gone = out.filter(p => cut.has(p.key)); if (V.gone.length === out.length) V.gone = []; V.gone.forEach(p => { p.i = -1; out.splice(out.indexOf(p), 1); }); // 지운 쪽은 뺀다. 필기는 남아 있다
    V.pages.filter(p => !out.includes(p)).forEach(unmount); V.natural = out.map(p => p.key);
    if (V.it.order?.length) { // 바꾼 순서. 거기 없는 쪽은 원래 앞에 있던 쪽 바로 뒤에 둔다
      const by = new Map(out.map(p => [p.key, p])), l = V.it.order.filter(k => by.has(k)), has = new Set(l); V.natural.forEach((k, i) => { if (!has.has(k)) { l.splice(i ? l.indexOf(V.natural[i - 1]) + 1 : 0, 0, k); has.add(k); } }); out.splice(0, out.length, ...l.map(k => by.get(k)));
    }
    V.pages = out; out.forEach((p, i) => { p.i = i; });
    for (const [k, d] of V.ann.docs) if (!old.size) break; else if (!old.has(k.split('~')[1])) absorb(k, d);
  }
  V.page = key => V.pages.find(p => p.key === key);
  // PDF가 없는 노트는 순서대로 1쪽, 2쪽. PDF 사이에 끼운 쪽은 PDF 쪽 번호를 흔들지 않게 따로 부른다
  V.name = p => p.rec ? $t('백지 {0}차', p.rec.no) : p.n ? $t('{0}쪽', V.label(p.key)) : V.it?.hasPdf ? $t('추가한 쪽') : $t('{0}쪽', V.pages.filter(q => !q.rec && q.i < p.i).length + 1); // 백지는 쪽 번호에 세지 않는다
  // 쪽 이름: 논문은 실제 인쇄된 쪽 번호를 함께 보여 준다
  V.label = key => { const n = +String(key).slice(1); if (key[0] === 'b') return $t('빈 쪽'); const f = +(V.it?.first || 0); return f ? String(f + n - 1) : String(n); };

  // ───────── 물건(획·표시·메모·링크·접기) 저장과 되돌리기
  function absorb(key, d) {
    const [t, pk] = key.split('~'); if (t !== 'a') return null; const p = V.page(pk); if (!p) return null;
    const s = +key.split('~')[2] || 0; p.big = Math.max(p.big, s);
    let ch = false;
    for (const o of d.o || []) { const c = p.objs.get(o.id) || p.dead.get(o.id); if (c && c.u >= o.u) continue; ch = true; p.objs.delete(o.id); p.dead.delete(o.id); (o.x === 1 ? p.dead : p.objs).set(o.id, o); }
    return ch ? p : null;
  }
  function remote(key, d) { if (key.startsWith('im~')) V.pages.forEach(p => { if (p.el) overlay(p); }); if (key[0] !== 'a') { V.onchange?.('doc'); return; } const p = absorb(key, d); if (p) { layout(); redraw(p); V.onchange?.('obj'); } }
  const stamp = o => ({ ...o, u: Math.max(Date.now(), (o.u || 0) + 1) });
  V.make = (p, o) => ({ id: uid(), u: Date.now(), s: p.big, ...o });
  function put(p, id, o) {
    const c = p.objs.get(id) || p.dead.get(id), s = o?.s ?? c?.s ?? p.big;
    if (o) { p.dead.delete(id); p.objs.set(id, stamp({ ...o, s, u: Math.max(o.u || 0, c?.u || 0) })); }
    else { p.objs.delete(id); p.dead.set(id, { id, x: 1, s, u: Math.max(Date.now(), (c?.u || 0) + 1) }); }
    p.dirty.add(s);
  }
  // ───────── 이어지는 쪽. 쪽 아래로 넘친 사진·글·필기는 잘리지 않고 다음 쪽 위에 이어서 보인다. 물건은 그 맨 위가 있는 쪽의 것이다
  const n1 = x => { x = +x.toFixed(2); return x === 1 ? 1.1 : x; }; // x가 1인 물건은 저장 형식에서 '지운 것'을 뜻한다
  const inline = (p, o) => o.t === 'i' && p.txt && !!p.objs.get('body')?.v?.includes(`![[${o.id}]]`), ext = (p, o) => o.t === 's' ? Ink.pts(o).box : o.t === 'g' ? Music.box(o) : (o.t === 'i' || o.t === 't') && !inline(p, o) ? [o.x, o.y, o.x + o.w, o.y + (o.h || 24)] : null;
  const side = (p, d) => { const q = V.pages[p.i + d]; return q && V.pages[p.i] === p && !p.all && !q.all ? q : null; };
  V.next = p => side(p, 1); V.prev = p => side(p, -1);
  /** 끌어서 옮길 수 있는 위아래 끝. 이웃한 쪽이 있으면 그 쪽까지 간다 */
  V.reach = (p, y, lo, hi) => clamp(y, V.prev(p) ? lo - V.prev(p).h : lo, V.next(p) ? p.h + V.next(p).h - 12 : hi);
  const moved = new WeakMap(); function shifted(o, dx, dy) { const c = moved.get(o); if (c?.dx === dx && c.dy === dy) return c.v; const v = o.t === 's' ? { ...o, d: Ink.move(o, dx, dy) } : { ...o, x: n1(o.x + dx), y: +(o.y + dy).toFixed(2) }; moved.set(o, { dx, dy, v }); return v; }
  /** 이웃한 쪽에서 이 쪽으로 넘어온 것들. 이 쪽의 좌표로 바꿔 준다 */
  V.spill = q => {
    const out = []; let P = q, off = 0; for (let k = 0; k < 3 && (P = V.prev(P)); k++) { off += P.h; for (const o of P.objs.values()) { const b = ext(P, o); if (b && b[3] > off + .5) out.push(shifted(o, (q.w - P.w) / 2, -off)); } }
    if (P = V.next(q)) for (const o of P.objs.values()) { const b = ext(P, o); if (b && b[1] < -4) out.push(shifted(o, (q.w - P.w) / 2, q.h)); } return out;
  };
  V.full = p => { const l = V.spill(p); return l.length ? { ...p, objs: new Map([...l.map(o => [o.id + '~', o]), ...p.objs]) } : p; };
  // 누른 자리에 걸친 쪽들: 이 쪽과 위아래 이웃. [쪽, 그 쪽의 x, y]
  const around = (p, x, y) => { const u = V.prev(p), d = V.next(p); return [[p, x, y], u && [u, x + (u.w - p.w) / 2, y + u.h], d && [d, x + (d.w - p.w) / 2, y - p.h]].filter(Boolean); };
  const seek = (g, f) => { for (const [p, x, y] of around(g.p, g.x, g.y)) { const r = f(p, x, y); if (r) { Object.assign(g, { p, x, y }); return r; } } return null; };
  // 옮긴 것의 맨 위가 다른 쪽에 있으면 그 쪽의 것으로 바꾼다
  const settle = ops => ops.flatMap(op => {
    let { p, id, a } = op, q = p; if (!a || !V.pages.includes(p)) return [op]; for (let k = 0; k < 4; k++) { const b = ext(q, a); if (!b) break; const n = V.next(q), u = V.prev(q); if (n && b[1] >= q.h - 2) { a = shifted(a, (n.w - q.w) / 2, -q.h); q = n; } else if (u && b[1] < -4) { a = shifted(a, (u.w - q.w) / 2, u.h); q = u; } else break; }
    return q === p ? [op] : [...(op.b ? [{ p, id, b: op.b, a: null }] : []), { p: q, id, b: null, a: { ...a, s: q.big } }];
  });
  // 마지막 쪽에서 아래로 넘치면 이어 쓸 쪽을 만든다
  function grow1(ops) { const p = V.pages.at(-1); if (!p?.h || V.lent || !ops.some(({ p: q, a }) => q === p && a && 'it'.includes(a.t) && (b => b && b[3] > p.h + 4)(ext(p, p.objs.get(a.id) || a)))) return; queueMicrotask(() => { if (V.pages.at(-1) === p) insert1(p, { w: p.w, h: p.txt ? Sheet.basic(p) : p.h }); }); }
  // ops: [{p, id, b:전, a:후}]
  V.apply = (ops, keep = true) => {
    if (!ops.length) return; ops = settle(ops);
    for (const o of ops) put(o.p, o.id, o.a);
    if (keep) { V.undoS.push(ops); if (V.undoS.length > 200) V.undoS.shift(); V.redoS = []; }
    if (ops.some(o => (o.a || o.b)?.t === 'f')) layout();
    [...new Set(ops.map(o => o.p))].forEach(redraw); grow1(ops); save(); V.onchange?.('obj');
  };
  V.holds = id => V.pages.find(p => p.objs.has(id));
  V.add = (p, o, keep) => { const n = V.make(p, o); V.apply([{ p, id: n.id, b: null, a: n }], keep); return (V.holds(n.id) || p).objs.get(n.id); };
  V.edit = (p, o, ch, keep) => V.apply([{ p, id: o.id, b: o, a: { ...o, ...ch } }], keep);
  V.remove = (p, o) => V.apply([{ p, id: o.id, b: o, a: null }]);
  V.undo = (from = V.undoS, to = V.redoS, rev = true) => {
    const ops = from.pop(); if (!ops) return; const live = ops.filter(o => V.pages.includes(o.p));
    for (const o of rev ? [...live].reverse() : live) put(o.p, o.id, rev ? o.b : o.a);
    to.push(ops); layout(); [...new Set(live.map(o => o.p))].forEach(redraw); save(); V.onchange?.('obj');
  };
  V.redo = () => V.undo(V.redoS, V.undoS, false);
  let saveT;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(flush, 250); };
  function flush() {
    clearTimeout(saveT); if (!V.ann) return;
    const old = Date.now() - 45 * 864e5;
    for (const p of V.pages) {
      for (const s of p.dirty) {
        const o = [...p.objs.values(), ...[...p.dead.values()].filter(d => d.u > old)].filter(x => x.s === s);
        const doc = { u: Date.now(), o }; V.ann.put(`a~${p.key}~${s}`, doc);
        if (s === p.big && JSON.stringify(doc).length > 120000) p.big++; // 한 쪽에 필기가 많으면 문서를 나눈다
      }
      p.dirty.clear();
    }
  }
  V.flush = flush;

  // ───────── 배치
  const wide = () => Math.max(...V.pages.map(p => p.w), 1);
  // 맞춤은 두 가지다. page: 본문만 화면에 채움(휴대폰), all: 좌우 노트까지 한 화면에
  const narrow = () => sc().clientWidth < 600, mode = () => (V.ml || V.mr) ? V.mode || (narrow() ? 'page' : 'all') : 'all';
  const fitZ = () => clamp((sc().clientWidth - 16) / (mode() === 'page' ? wide() : V.ml + wide() + V.mr), .15, V.pages.length && V.pages.every(p => !p.n && p.w < 500) ? 1.6 : 5); // 글 노트만 있는 자료는 넓은 화면에서도 글이 지나치게 커지지 않게 한다
  const homeX = () => mode() === 'page' && Math.abs(V.z - fitZ()) < .02 ? Math.max(0, V.ml * V.z - 8) : 0;
  const goHome = () => { sc().scrollLeft = homeX(); };
  const refit = () => { V.it.turn ? fitPage() : V.z = fitZ(); };
  V.fitState = () => { const f = V.it.turn ? null : fitZ(), base = f ?? V.fitted ?? V.z; return { off: Math.abs(V.z - base) > .02 || Math.abs(sc().scrollLeft - (f ? homeX() : 0)) > 24, pct: Math.round(V.z / base * 100), mode: mode(), both: narrow() && !V.it.turn && !!(V.ml || V.mr) }; };
  function fitPage() { const p = V.pages[0]; if (p) V.z = clamp(Math.min((sc().clientWidth - 8) / (V.ml + wide() + V.mr), (sc().clientHeight - 8) / p.h), .15, 5); V.fitted = V.z; }
  V.fit = () => { const at = where(); refit(); layout(); goHome(); V.goto(at, false, true); };
  V.fitMode = () => { V.mode = mode() === 'page' ? 'all' : 'page'; V.fit(); };
  const closed = p => { const f = [...p.objs.values()].filter(o => o.t === 'f' && !o.o).sort((a, b) => a.y0 - b.y0), m = []; for (const o of f) { const l = m[m.length - 1]; if (l && o.y0 <= l.y1 + 2) { l.y1 = Math.max(l.y1, o.y1); l.ids.push(o.id); } else m.push({ y0: o.y0, y1: o.y1, ids: [o.id] }); } return m; };
  function layout() {
    if (!V.it) return;
    Doc.place(); V.docH = Doc.height; const z = V.z; let top = (V.solo && innerWidth <= 640 ? 104 : 58) + (V.docH ? V.docH + GAP : 0), prevAll = null; const W = V.pages.length ? V.ml + wide() + V.mr : 0; // 정리 페이지가 있으면 첫 쪽은 그 아래에서 시작한다
    for (const p of V.pages) {
      if (V.solo && p.key !== V.solo) { Object.assign(p, { all: true, segs: [{ y0: 0, y1: p.h, v: 0 }], creases: [], top, vh: 0, hd: 0, jn: false }); prevAll = null; continue; } // 백지학습은 한 쪽씩 본다(recall.js)
      const f = closed(p); p.all = f.length === 1 && f[0].y0 <= 1 && f[0].y1 >= p.h - 1; p.segs = []; p.creases = [];
      let v = 0, y = 0;
      for (const c of f) { if (c.y0 > y) { p.segs.push({ y0: y, y1: c.y0, v }); v += (c.y0 - y) * z; } p.creases.push({ ...c, v }); v += CREASE; y = c.y1; }
      if (y < p.h) { p.segs.push({ y0: y, y1: p.h, v }); v += (p.h - y) * z; }
      if (p.all && prevAll) { prevAll.run++; v = 0; p.top = top; p.vh = 0; }
      else { p.hd = p.all ? 0 : Song.head(p); top += p.hd * z; p.top = top; p.vh = v; const q = V.pages[p.i + 1]; p.jn = !!q && !V.it.turn && !p.all && !(p.n && q.n); top += v + (p.jn ? 0 : GAP); if (p.all) { prevAll = p; p.run = 1; } }
      if (!p.all) prevAll = null;
      p.left = (wide() - p.w) / 2 * z;
    }
    V.W = W * z; const c = $('#content'), more = V.pages.length > 0; V.H = top + (more ? innerWidth <= 640 ? 172 : 124 : 60) + (V.kb || 0);
    if (more) { const b = $('#pgend') || c.appendChild(h('div', { id: 'pgend' }, h('button', { type: 'button', id: 'addpg', onclick: e => V.askPage(e.currentTarget, V.pages.at(-1)) }, icon('plus'), $t('쪽 추가')), h('button', { type: 'button', id: 'ordpg', onclick: () => V.askOrder() }, icon('pages'), $t('쪽 편집')))); $('#ordpg').hidden = V.pages.length < 2; b.style.cssText = `top:${top + 4}px;left:${(V.ml + wide() / 2) * z}px`; } else $('#pgend')?.remove(); // 마지막 쪽 바로 아래
    c.style.width = V.W + 'px'; c.style.height = V.H + 'px'; V.x0 = Math.max(0, (sc().clientWidth - V.W) / 2); c.style.marginLeft = V.x0 + 'px';
    V.pages.forEach(p => { if (p.el) place(p); });
    view(); wires(); V.onview?.();
  }
  V.layout = layout;
  const mapY = (p, y) => { if (y < 0) return y * V.z; if (y > p.h) return p.vh + (y - p.h) * V.z; for (const s of p.segs) if (y >= s.y0 - .01 && y <= s.y1) return s.v + (y - s.y0) * V.z; const c = p.creases.find(k => y >= k.y0 && y <= k.y1); return c ? c.v + CREASE / 2 : p.vh; };
  V.mapY = mapY;
  const isHidden = (p, y) => p.creases.some(c => y > c.y0 && y < c.y1);
  const invY = (p, v) => { for (const s of p.segs) if (v < s.v + (s.y1 - s.y0) * V.z + CREASE / 2) return clamp(s.y0 + (v - s.v) / V.z, s.y0, s.y1); return p.h; };
  // 화면 좌표 → 쪽 좌표
  function locate(cx, cy, fixed) {
    const r = $('#content').getBoundingClientRect(), Y = cy - r.top;
    let q = V.pages.find(o => o.vh) || V.pages[0]; for (const o of V.pages) if (o.vh && Y >= o.top - (o.hd || 0) * V.z - (V.pages[o.i - 1]?.jn ? 0 : GAP / 2)) q = o; const p = fixed || q; if (!p) return null; let y = invY(q, Y - q.top);
    if (p !== q) { if (Math.abs(q.i - p.i) > 2 || !(q.i > p.i ? V.next(p) : V.prev(p))) y = invY(p, Y - p.top); else for (let i = p.i; i !== q.i; i += Math.sign(q.i - p.i)) y += i < q.i ? V.pages[i].h : -V.pages[i - 1].h; } // 쪽을 넘어가며 그으면 다음 쪽으로 이어진다
    return { p, x: (cx - r.left - p.left) / V.z - V.ml, y };
  }
  V.locate = locate;
  const screen = (p, x, y) => { const r = $('#content').getBoundingClientRect(); return [r.left + p.left + (V.ml + x) * V.z, r.top + p.top + mapY(p, y)]; };

  // ───────── 보이는 쪽만 그리기
  function view() {
    Doc.place();
    const a = sc().scrollTop - 700, b = sc().scrollTop + sc().clientHeight + 700;
    for (const p of V.pages) { const on = p.vh && p.top + p.vh > a && p.top < b; if (on && !p.el) mount(p); else if (!on && p.el) unmount(p); }
    const w = where(); if (w && w.p !== V.cur?.key) { V.cur = V.page(w.p); V.onpage?.(); }
  }
  // 정리 페이지를 보고 있으면 y를 음수로 적어 둔다
  const where = () => { if (V.docH && V.pages[0] && sc().scrollTop < V.docH - 40) return { p: V.pages[0].key, y: -(Math.round(sc().scrollTop) + 1) }; const t = sc().scrollTop + Math.min(120, sc().clientHeight / 4); let p = V.pages.find(q => q.vh) || V.pages[0]; for (const q of V.pages) if (q.vh && q.top <= t) p = q; return p ? { p: p.key, y: invY(p, Math.max(0, sc().scrollTop + 8 - p.top)) } : null; };
  V.where = where;
  function mount(p) {
    p.el = h('div', { class: 'pg' + (p.n ? '' : ' blank') }, p.mgL = h('div', { class: 'mg' }), p.sheet = h('div', { class: 'sheet' }), p.mgR = h('div', { class: 'mg' }), p.pics = h('div', { class: 'pics' }), p.hdr = h('div', { class: 'phd' }), p.ink = h('canvas', { class: 'ink' }), p.over = h('div', { class: 'over' }));
    $('#content').append(p.el); place(p);
  }
  function unmount(p) { if (!p.el) return; p.task?.cancel?.(); p.job = null; $$('canvas', p.el).forEach(c => { c.width = c.height = 0; }); p.objs.forEach((o, id) => { VM.delete(id); Sheet.forget(id); Media.forget(id); }); p.el.remove(); p.el = p.ink = p.over = p.sheet = p.pics = null; p.sig = ''; }
  // ───────── 어두운 종이. 저장하는 색은 그대로 두고 화면에 보이는 색만 밝게 바꾼다. 내보내기와 인쇄는 늘 흰 종이다
  // 자료의 pc: 자동(없음, 'auto') | white | gray | black. PDF 쪽과 시험지, 오답노트 틀은 흰색 그대로 둔다
  const NIGHT = { gray: '#1c1c1e', black: '#000000' }, dim = matchMedia('(prefers-color-scheme: dark)'), theme = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : dim.matches; };
  V.night = pc => NIGHT[pc] || (pc === 'white' || !theme() ? '' : NIGHT.gray);
  V.dark = p => p && !p.n && !p.q && (!p.rec || V.page(p.rec.of?.[0]) && V.dark(V.page(p.rec.of[0]))) && V.it && !['exam', 'wrong'].includes(V.it.kind) ? V.night(V.it.pc) : '';
  const shades = new Map();
  /** 흰 종이에 맞춘 펜 색을 어두운 종이에서 읽히는 같은 계열의 밝은 색으로 바꾼다 */
  function shade(c) {
    if (NPENS[c?.toLowerCase?.()]) return NPENS[c.toLowerCase()]; if (shades.has(c)) return shades.get(c); const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c || ''); if (!m) return c; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255), a = Math.max(r, g, b), z = Math.min(r, g, b), l = (a + z) / 2, d = a - z, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, H = !d ? 0 : a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const L = Math.max(l, .97 - .58 * l), C = (1 - Math.abs(2 * L - 1)) * s, X = C * (1 - Math.abs(H % 2 - 1)), k = L - C / 2, o = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][Math.floor(H) % 6].map(v => Math.round((v + k) * 255).toString(16).padStart(2, '0')).join(''); shades.set(c, '#' + o); return '#' + o;
  }
  V.shade = shade; const fg = p => V.dark(p) ? '#f2f2f7' : '#000';
  // 사진 위에 쓴 것은 원래 색으로 둔다. 형광펜은 어두운 종이에서 옅게 비치게 칠한다
  const toned = (p, f) => { if (!V.dark(p)) return f(); const pics = [...p.objs.values()].filter(o => o.t === 'i'); Ink.tone = (c, k, x, y) => { const on = pics.some(o => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h); return k === 'h' ? c + '66' : on ? c : shade(c); }; try { f(); } finally { Ink.tone = null; } };
  const relook = () => { if (!V.it) return; layout(); V.ontool?.(); }; dim.addEventListener('change', relook); new MutationObserver(relook).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  function paperCSS(kind, z, gap = 1, dk) {
    const g = 22 * z * gap, c = dk ? '#38383b' : '#dcdce0';
    return kind === 'line' ? `linear-gradient(${c} 1px,transparent 1px) 0 ${g * 1.5}px/100% ${g}px` : kind === 'grid' ? `linear-gradient(${c} 1px,transparent 1px) 0 0/${g * .75}px ${g * .75}px,linear-gradient(90deg,${c} 1px,transparent 1px) 0 0/${g * .75}px ${g * .75}px` :
      kind === 'dot' ? `radial-gradient(circle,${dk ? '#59595e' : '#b9b9bf'} ${Math.max(.8, z * .8)}px,transparent ${Math.max(1.200, z)}px) 0 0/${g * .75}px ${g * .75}px` :
      kind === 'staff' ? [0, 1, 2, 3, 4].map(i => `linear-gradient(#8e8e93 1px,transparent 1px) 0 ${(30 + i * 7) * z}px/100% ${74 * z}px`).join(',') : 'none';
  }
  V.paperCSS = paperCSS;
  function place(p) {
    const z = V.z, s = p.el.style; s.top = p.top + 'px'; s.left = p.left + 'px'; s.width = (V.ml + p.w + V.mr) * z + 'px'; s.height = p.vh + 'px'; s.display = p.vh ? '' : 'none'; s.zIndex = 1000 - p.i; p.el.classList.toggle('jn', !!p.jn); p.el.classList.toggle('dk', !!V.dark(p)); s.setProperty('--pp', V.dark(p) || '#fff'); p.hdr.hidden = !p.hd; p.hdr.style.cssText = `top:${-(p.hd || 0) * z}px;height:${(p.hd || 0) * z + 1}px`;
    const dk = V.dark(p), bg = paperCSS(V.it.paper || 'line', z, V.it.gap, dk), S = (e, l, w) => { e.style.left = l * z + 'px'; e.style.width = w * z + 'px'; };
    p.mgL.hidden = !V.ml; p.mgR.hidden = !V.mr; S(p.mgL, 0, V.ml); S(p.sheet, V.ml, p.w); S(p.mgR, V.ml + p.w, V.mr); p.mgL.style.background = p.mgR.style.background = bg; if (!p.n) p.sheet.style.background = p.txt || p.q ? 'none' : bg;
    const sig = [z, V.ml, V.mr, p.vh, JSON.stringify(p.creases.map(c => [c.y0, c.y1]))].join();
    if (sig !== p.sig) { const base = [z, JSON.stringify(p.creases.map(c => [c.y0, c.y1]))].join(); if (base !== p.bsig) { p.bsig = base; p.stale = true; } p.sig = sig; }
    if (p.n && V.pdf && (p.stale || !$('.base', p.sheet))) { p.stale = false; renderBase(p); }
    redraw(p);
  }
  const chain = { run: Promise.resolve() };
  function renderBase(p) {
    const job = p.job = {}; p.task?.cancel?.();
    chain.run = chain.run.then(async () => {
      if (p.job !== job || !p.el || !V.pdf) return;
      const z = V.z, k = Math.min(DPR(), Math.sqrt(9e6 / (p.w * z * p.h * z))), page = await V.pdf.getPage(p.n), vp = page.getViewport({ scale: z * k });
      const c = document.createElement('canvas'); c.width = Math.round(p.w * z * k); c.height = Math.round(p.h * z * k);
      p.task = page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp });
      try { await p.task.promise; } catch { c.width = 0; return; }
      if (p.job !== job || !p.el) { c.width = 0; return; }
      let out = c;
      if (p.creases.length) {
        out = document.createElement('canvas'); out.width = c.width; out.height = Math.max(1, Math.round(p.vh * k)); const g = out.getContext('2d');
        for (const s of p.segs) { const sy = s.y0 * z * k, sh = (s.y1 - s.y0) * z * k; g.drawImage(c, 0, sy, c.width, sh, 0, s.v * k, c.width, sh); }
        c.width = c.height = 0;
      }
      out.className = 'base'; const old = $('.base', p.sheet); p.sheet.prepend(out); p.staves = null; if (old) { old.remove(); old.width = old.height = 0; }
      if (!p.finep && Words.any(p)) V.fine(p);
    }).catch(e => { if (p.job === job) console.warn(e); });
  }

  function marks(g, p, cap, fg = '#000') {
    // 그은 순서대로 쌓는다. 형광펜은 비치는 색이라 겹친 곳이 짙어지고, 글씨 위에 칠하면 글씨가 비쳐 보이고, 형광펜 위에 쓴 글씨는 제 색 그대로다
    for (const o of p.objs.values()) {
      over2(g, o);
      if (o.t === 'm' && o.k === 'h') { g.fillStyle = Ink.tone ? Ink.tone(o.c, 'h') : o.c; g.beginPath(); for (const r of o.r) g.rect(r[0], r[1], r[2], r[3]); g.fill(); }
      else if (o.t === 's') Ink.draw(g, o); else if (o.t === 'g') { if (o.id !== V.hide) Music.draw(g, o); }
      else if (o.t === 'm' && o.k === 'u') { g.fillStyle = Ink.tone ? Ink.tone(o.c, 'u') : o.c; for (const r of o.r) g.fillRect(r[0], r[1] + r[3] - .4, r[2], 1.3); }
      else if (o.t === 'q') { g.strokeStyle = fg; g.lineWidth = 1.1; const a = o.r[0], b = o.r[o.r.length - 1]; g.beginPath(); g.moveTo(a[0] + 4, a[1] - 1); g.lineTo(a[0] - 1.5, a[1] - 1); g.lineTo(a[0] - 1.5, a[1] + 7); g.moveTo(b[0] + b[2] - 4, b[1] + b[3] + 1); g.lineTo(b[0] + b[2] + 1.5, b[1] + b[3] + 1); g.lineTo(b[0] + b[2] + 1.5, b[1] + b[3] - 7); g.stroke(); }
      else if (o.t === 'n' && o.a && !cap) { g.strokeStyle = '#b0b0b5'; g.lineWidth = .7; g.lineCap = 'round'; const ex = o.x > o.a[0] ? o.x : o.x + o.w; g.beginPath(); g.moveTo(o.a[0], o.a[1]); g.lineTo(ex, o.y + 9); g.stroke(); g.fillStyle = fg; g.beginPath(); g.arc(o.a[0], o.a[1], 1.5, 0, 7); g.fill(); }
    }
    g.globalCompositeOperation = 'source-over';
  }
  const over2 = (g, o) => { g.globalCompositeOperation = o.k === 'h' && !Ink.tone && (o.t === 's' || o.t === 'm') ? 'multiply' : 'source-over'; };
  V.marks = marks;
  function eachSeg(p, g, k, f) { for (const s of p.segs) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(0, s.v * k, p.ink.width, (s.y1 - s.y0) * V.z * k); g.clip(); const q = V.z * k; g.setTransform(q, 0, 0, q, V.ml * q, (s.v - s.y0 * V.z) * k); f(g); g.restore(); } }
  const over1 = p => [...p.objs.values()].some(o => { const b = ext(p, o); return b && (b[3] > p.h + .5 || b[1] < -4); });
  function redraw(p) { // 넘친 것이 있으면 이웃한 쪽도 다시 그린다
    paint1(p); const s = over1(p); if (s || p.sp) { p.sp = s; let q = p; for (let k = 0; k < 3 && (q = V.next(q)); k++) paint1(q); if (q = V.prev(p)) paint1(q); }
  }
  function paint1(p) {
    if (!p.el) return;
    const w = (V.ml + p.w + V.mr) * V.z, k = p.k = Math.min(DPR(), Math.sqrt(1.1e7 / Math.max(1, w * p.vh)));
    const cw = Math.round(w * k), ch = Math.round(p.vh * k); if (p.ink.width !== cw || p.ink.height !== ch) { p.ink.width = cw; p.ink.height = ch; }
    const g = p.ink.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
    const all = V.full(p); toned(p, () => eachSeg(p, g, k, x => { marks(x, all, false, fg(p)); Words.mark(x, p); })); overlay(p);
  }
  V.redraw = redraw;

  function overlay(p) {
    const keep = new Set();
    for (const o of p.objs.values()) if (o.t === 'n' && !isHidden(p, o.y)) { keep.add(o.id); memo(p, o); }
    $$('.memo', p.over).forEach(e => { if (!keep.has(e.dataset.id)) { VM.delete(e.dataset.id); e.remove(); } });
    Sheet.draw(p); Media.draw(p); Song.draw(p); Wrong.draw(p); Recall.draw(p); Tape.draw(p); $$('.pin,.crease,.refold', p.over).forEach(e => e.remove());
    for (const o of p.objs.values()) if (o.t === 'k' && !isHidden(p, o.y)) p.over.append(h('button', { type: 'button', class: 'pin' + (o.ret ? ' ret' : ''), data: { id: o.id }, title: o.v || $t('연결된 곳으로'), style: `left:${(V.ml + o.x) * V.z}px;top:${mapY(p, o.y)}px`, onpointerdown: e => pinDrag(e, p, o), onclick: e => { if (e.currentTarget.went) { e.currentTarget.went = false; return; } pinMenu(e, p, o); } }, icon(o.ret ? 'back' : 'link'), h('span', {}, o.v || '')));
    wires();
    for (const c of p.creases) p.over.append(h('button', { type: 'button', class: 'crease', style: `top:${c.v}px;height:${CREASE}px;--l:${V.ml + p.w / 2};--r:${V.mr + p.w / 2}`, onclick: () => unfold(p, c.ids, p.all && p.run > 1 ? p.run : 1), 'aria-label': $t('접은 곳 펴기') }, h('span', {}, icon('open'), p.all ? $t('{0}쪽 접음', p.run) : $t('접은 곳'))));
    for (const o of p.objs.values()) if (o.t === 'f' && o.o && !isHidden(p, o.y0)) { const a = mapY(p, o.y0), b = mapY(p, o.y1); p.over.append(h('div', { class: 'refold', style: `top:${a}px;height:${Math.max(24, b - a)}px` }, h('button', { type: 'button', 'aria-label': $t('다시 접기'), onclick: () => V.edit(p, o, { o: 0 }) }, icon('fold'), h('span', {}, $t('접기'))), h('button', { type: 'button', 'aria-label': $t('접기 없애기'), onclick: () => V.remove(p, o) }, icon('x'), $t('없애기')))); }
  }
  function unfold(p, ids, run) { const ops = []; for (let i = p.i; i < p.i + run; i++) { const q = V.pages[i]; for (const o of q.objs.values()) if (o.t === 'f' && !o.o && (run > 1 || ids.includes(o.id))) ops.push({ p: q, id: o.id, b: o, a: { ...o, o: 1 } }); } V.apply(ops); }
  // 글줄 가운데가 잘리지 않게 줄 경계로 맞춘다
  const edge = (p, y, end) => { const r = (p.text || []).find(q => !q.rot && q.s.trim() && y > q.y + 1.5 && y < q.y + q.h - 1.5); return r ? (end ? r.y + r.h + .5 : r.y - .5) : y; };
  V.fold = (p0, y0, p1, y1) => {
    if (p0.i > p1.i || (p0 === p1 && y0 > y1)) [p0, y0, p1, y1] = [p1, y1, p0, y0];
    const ops = [];
    for (let i = p0.i; i <= p1.i; i++) { const p = V.pages[i]; let a = p === p0 ? y0 : 0, b = p === p1 ? y1 : p.h; if (p.txt) { a = 0; b = p.h; } if (p === p0) a = edge(p, a, 0); if (p === p1) b = edge(p, b, 1); if (a < 14) a = 0; if (b > p.h - 14) b = p.h; if (b - a < 8) continue; for (const q of p.objs.values()) if (q.t === 'f' && q.o && q.y0 < b && q.y1 > a) ops.push({ p, id: q.id, b: q, a: null }); const o = V.make(p, { t: 'f', y0: +a.toFixed(1), y1: +b.toFixed(1), o: 0 }); ops.push({ p, id: o.id, b: null, a: o }); }
    if (!ops.length) return; const first = ops[0].p; V.apply(ops); toast($t('접었습니다'), [$t('되돌리기'), () => V.undo()]);
    if (first.top + first.vh < sc().scrollTop) sc().scrollTop = first.top - 40;
  };

  // ───────── 메모 카드
  function memo(p, o) {
    let e = VM.get(o.id);
    if (!e || !e.isConnected || e.parentNode !== p.over) {
      const ta = h('textarea', { rows: 1, placeholder: $t('메모'), 'aria-label': $t('메모'), autocapitalize: 'off', spellcheck: false });
      let t; const wrap = h('div', { class: 'tawrap' }, ta), grow = () => { const k = e.k || 1; ta.style.width = 100 / k + '%'; ta.style.transform = `scale(${k})`; ta.style.height = 'auto'; const H = ta.scrollHeight; ta.style.height = H + 'px'; wrap.style.height = H * k + 'px'; };
      const store = () => { clearTimeout(t); const c = p.objs.get(o.id); if (c && c.v !== ta.value) V.edit(p, c, { v: ta.value }, false); };
      ta.addEventListener('paste', async ev => { const f = [...ev.clipboardData?.files || []].find(f => /^image\//.test(f.type)); if (!f) return; ev.preventDefault(); store(); const m = await createImageBitmap(f).catch(() => null); if (!m) return toast($t('이 그림은 넣을 수 없습니다')); const k = Math.min(1, 1400 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0, c.width, c.height); addImage(p, o.id, { u: shrink(c), r: c.height / c.width, w: 178 }); });
      ta.addEventListener('input', ev => { boxes(ta, ev); grow(); clearTimeout(t); t = setTimeout(store, 500); }); ta.addEventListener('blur', () => { store(); const c = p.objs.get(o.id); if (c && p.over) memo(p, c); }); ta.addEventListener('focus', () => { const c = p.objs.get(o.id); if (c) memo(p, c); });
      const grip = h('div', { class: 'grip' });
      e = h('div', { class: 'memo', data: { id: o.id } }, h('div', { class: 'mhead' }, grip, h('button', { type: 'button', class: 'mgo', title: $t('원문 위치'), 'aria-label': $t('원문 위치'), onclick: () => { const c = p.objs.get(o.id); if (c.a) V.jump(p.key, c.a[1], c.a[0]); } }, icon('go')), h('button', { type: 'button', title: $t('메모 메뉴'), 'aria-label': $t('메모 메뉴'), onclick: ev => memoMenu(ev.currentTarget, p, p.objs.get(o.id), store) }, icon('more'))), h('blockquote'), h('div', { class: 'mims' }), wrap, h('div', { class: 'mview' }), h('i', { class: 'rs' }));
      drag(grip, p, o.id, (c, dx, dy) => ({ x: clamp(c.x + dx, -V.ml, p.w + V.mr - 30), y: clamp(c.y + dy, 0, p.h - 12) })); drag($('.rs', e), p, o.id, (c, dx) => ({ w: clamp(c.w + dx, 70, 420) }));
      e.grow = grow; e.write = () => { wrap.hidden = false; $('.mview', e).hidden = true; ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }; p.over.append(e); VM.set(o.id, e);
    }
    const ta = $('textarea', e), q = $('blockquote', e), ed = document.activeElement === ta; // 글자는 종이와 같은 비율로 줄고 커진다. 쓰는 동안만 읽을 수 있는 크기로 펼친다
    const fs = ed ? Math.max(14, memoPt() * V.z) : memoPt() * V.z, W = ed ? Math.max(Math.min(240, sc().clientWidth - 24), o.w * V.z) : o.w * V.z, L = (V.ml + o.x) * V.z, u = ed ? 1 : clamp(V.z, .2, 1);
    e.classList.toggle('edit', ed); e.classList.toggle('tiny', !ed && V.z < .6); e.style.cssText = `left:${ed ? Math.max(sc().scrollLeft - V.x0 - p.left + 6, Math.min(L, sc().scrollLeft + sc().clientWidth - V.x0 - p.left - W - 16)) : L}px;top:${mapY(p, o.y)}px;width:${W}px;--c:${o.c};--u:${u};font-size:${fs}px`; e.k = fs / 16;
    q.textContent = o.q || ''; q.hidden = !o.q; $('.mgo', e).hidden = !o.a;
    const ims = (o.im || []).map(([i, r]) => [i, r, V.ann.docs.get('im~' + i)?.v]), key = ims.map(m => m[0] + !!m[2]).join(), box = $('.mims', e); if (e.imk !== key) { e.imk = key; fill(box, ims.map(([, r, u]) => h('img', { alt: $t('PDF 캡처'), src: u || 'data:,', style: `aspect-ratio:1/${r}` }))); box.hidden = !ims.length; }
    if (document.activeElement !== ta && ta.value !== o.v) ta.value = o.v || '';
    // 체크리스트가 든 메모는 쓰지 않는 동안 칸을 바로 누를 수 있게 줄마다 나눠 보여 준다
    const view = $('.mview', e), list = !ed && /^[☐☑]/m.test(o.v || ''); $('.tawrap', e).hidden = list; view.hidden = !list; if (list) fill(view, o.v.split('\n').map((l, i) => { const m = /^([☐☑]) ?(.*)$/.exec(l); return h('div', { class: m?.[1] === '☑' ? 'on' : '' }, m && h('button', { type: 'button', class: 'ck', role: 'checkbox', 'aria-checked': m[1] === '☑', 'aria-label': m[2] || $t('할 일'), onclick: () => { const c = p.objs.get(o.id), a = c.v.split('\n'); a[i] = (m[1] === '☑' ? '☐' : '☑') + a[i].slice(1); V.edit(p, c, { v: a.join('\n') }); } }), h('span', { onclick: () => e.write() }, m ? m[2] : l)); }));
    e.grow();
  }
  // 메모의 체크리스트: '[] '를 치거나 메모 메뉴에서 켠다. 줄을 바꾸면 다음 칸이 이어지고, 빈 칸에서 바꾸면 끝난다
  function boxes(ta, ev) {
    const s = ta.selectionStart, b = ta.value.slice(0, s), m = /(^|\n)(\[ ?\] ?)$/.exec(b); if (m && /[\] ]$/.test(b) && ev.data === ' ') return ta.setRangeText('☐ ', s - m[2].length, s, 'end');
    if (!/^insert(LineBreak|Paragraph)/.test(ev.inputType || '') || b.at(-1) !== '\n') return; const l = b.slice(0, -1).split('\n').at(-1); if (/^[☐☑] ?$/.test(l)) ta.setRangeText('', s - l.length - 1, s, 'end'); else if (/^[☐☑]/.test(l)) ta.setRangeText('☐ ', s, s, 'end');
  }
  function drag(el, p, id, f, more, live) {
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); const c = p.objs.get(id), x = e.clientX, y = e.clientY; let n = null;
      const mv = q => { n = { ...c, ...f(c, (q.clientX - x) / V.z, (q.clientY - y) / V.z) }; p.objs.set(id, n); redraw(p); live?.(c, n); };
      const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); if (live) unshadow(); if (n) { p.objs.set(id, c); V.apply([{ p, id, b: c, a: n }, ...(more?.(c, n) || [])]); } };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }
  V.drag = drag;
  function memoMenu(at, p, o, store) {
    store(); o = p.objs.get(o.id);
    const cur = () => p.objs.get(o.id), box = h('div', { class: 'mset' }), draw = () => fill(box, h('div', { class: 'sw', role: 'group', 'aria-label': $t('메모 색') }, [['#ffffff', $t('하양')], ['#f2f2f7', $t('회색')], ['#fff3a8', $t('노랑')], ['#d9f5cb', $t('연두')], ['#d6ecff', $t('하늘')], ['#ffe0ec', $t('분홍')]].map(([c, n]) => h('button', { type: 'button', 'aria-label': n, 'aria-pressed': cur()?.c === c, style: '--c:' + c, onclick: () => { V.edit(p, cur(), { c }); draw(); } }))),
      h('small', {}, $t('글자 크기 (모든 메모)')), segs([['s', $t('작게')], ['m', $t('보통')], ['l', $t('크게')]], Store.settings().memo || 'm', v => { Store.putItem({ ...Store.settings(), memo: v }); draw(); layout(); }, $t('메모 글자 크기'))); draw();
    const lines = (o.v || '').split('\n'), listed = lines.every(l => /^[☐☑]/.test(l) || !l) && /[☐☑]/.test(o.v || '');
    menu(at, [box, '-', { label: listed ? $t('체크리스트 풀기') : $t('체크리스트로'), do: () => { V.edit(p, cur(), { v: listed ? lines.map(l => l.replace(/^[☐☑] ?/, '')).join('\n') : lines.map(l => !l && lines.length > 1 || /^[☐☑]/.test(l) ? l : '☐ ' + l).join('\n') }); if (!o.v) VM.get(o.id)?.write(); } }, { label: $t('캡처 붙여넣기'), do: () => V.clip ? addImage(p, o.id, V.clip) : toast($t('먼저 올가미로 PDF를 둘러 ‘캡처 복사’를 누르세요')) }, o.im?.length && { label: $t('캡처 빼기'), do: () => V.edit(p, cur(), { im: cur().im.slice(0, -1) }) }, { label: $t('다른 곳과 연결하기'), do: () => startLink(p, o.x + 4, o.y - 6, o.v?.slice(0, 20)) }, { label: $t('글 복사'), do: () => copyText(o.v || '') }, { label: $t('메모 지우기'), danger: true, do: () => V.remove(p, o) }]);
  }
  // ───────── PDF 캡처. 그림은 필기와 따로 'im~이름' 문서에 두고, 메모에는 이름과 세로 비율만 적는다
  const IMG = 170000; // 계정 저장소의 문서 하나는 256KB까지다
  function shrink(c) {
    let u = c.toDataURL('image/png'); if (u.length <= IMG) return u;
    for (let k = 1; ; k *= .8) { const d = document.createElement('canvas'); d.width = Math.max(1, Math.round(c.width * k)); d.height = Math.max(1, Math.round(c.height * k)); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); for (const q of [.92, .8, .65]) { u = d.toDataURL('image/jpeg', q); if (u.length <= IMG) return u; } }
  }
  async function capture(p, [x0, y0, x1, y1], clean) {
    const w = x1 - x0, H = y1 - y0, k = Math.min(3, 1400 / Math.max(w, H)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(w * k); c.height = Math.round(H * k); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (p.n && V.pdf) await (await V.pdf.getPage(p.n)).render({ canvasContext: g, viewport: (await V.pdf.getPage(p.n)).getViewport({ scale: k, offsetX: -x0 * k, offsetY: -y0 * k }) }).promise;
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); g.globalCompositeOperation = 'multiply'; if (!clean) marks(g, V.full(p), true); return c;
  }
  V.capture = capture;
  const clipOf = (c, b) => ({ u: shrink(c), r: c.height / c.width, w: b[2] - b[0] }), putImage = m => { const id = uid(); V.ann.put('im~' + id, { u: Date.now(), v: m.u }); return [id, +m.r.toFixed(4)]; };
  function addImage(p, id, m) { const c = p.objs.get(id); if (c && V.ann) V.edit(p, c, { im: [...c.im || [], putImage(m)], w: Math.max(c.w, Math.min(190, m.w + 12)) }); }
  async function captureMemo(p, b) {
    const it = V.it, c = await capture(p, b).catch(() => null); if (V.it !== it) return; if (!c) return toast($t('캡처하지 못했습니다'));
    if (!V.ml && !V.mr) V.setMargin('mr', true); V.memoAt(p, 0, b[1], { a: [V.mr || !V.ml ? b[2] + 1 : b[0] - 1, (b[1] + b[3]) / 2], im: [putImage(clipOf(c, b))] }, false); toast($t('메모에 붙였습니다'));
  }
  function captureCopy(p, b) {
    const c = capture(p, b); c.then(c => { V.clip = clipOf(c, b); toast($t('캡처를 복사했습니다. 메모의 ⋯에서 ‘캡처 붙여넣기’를 누르세요.')); }, () => toast($t('캡처하지 못했습니다')));
    try { navigator.clipboard.write([new ClipboardItem({ 'image/png': c.then(c => new Promise(ok => c.toBlob(ok, 'image/png'))) })]).catch(() => {}); } catch { /* 다른 앱에는 못 붙여도 이 앱의 메모에는 붙는다 */ }
  }
  V.images = async o => (await Promise.all((o.im || []).map(([i]) => { const u = V.ann?.docs.get('im~' + i)?.v; return u && new Promise(ok => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = u; }); }))).filter(Boolean);
  V.memoAt = (p, x, y, extra = {}, focus = true) => {
    if (extra.a) { // 원문에서 만든 메모는 여백에 놓는다
      if (!V.ml && !V.mr) V.setMargin('mr', true);
      const right = V.mr > 0, room = right ? V.mr : V.ml; extra.w = Math.min(190, room - 16); x = right ? p.w + 10 : -room + 6;
      const all = [...p.objs.values()].filter(o => o.t === 'n' && (o.x > p.w - 5) === right).sort((a, b) => a.y - b.y); y = Math.max(4, y - 8); const need = 46 + (extra.im || []).reduce((a, m) => a + extra.w * m[1], 0);
      for (const o of all) { const e = VM.get(o.id), hh = e ? e.offsetHeight / V.z : 50; if (y < o.y + hh + 4 && y + need > o.y) y = o.y + hh + 6; } y = Math.min(y, p.h - 30);
    }
    const o = V.add(p, { t: 'n', x, y, w: 170, c: '#ffffff', v: '', ...extra }); if (focus) VM.get(o.id)?.write();
    return o;
  };

  // ───────── 이동과 링크
  V.goto = (to, push, instant) => {
    if (!to) return;
    if (to.i && to.i !== V.it.id) { V.back.push({ i: V.it.id, ...where() }); $('#goback').hidden = false; V.openItem?.(to.i, { p: to.p, y: to.y }); return; }
    const p = V.page(to.p); if (!p) { toast($t('연결된 쪽을 찾지 못했습니다')); return; } if (V.solo && p.key !== V.solo) Recall.see(p.key);
    if (push) { V.back.push({ i: V.it.id, ...where() }); if (V.back.length > 30) V.back.shift(); $('#goback').hidden = false; }
    if (to.y < 0) { sc().scrollTop = -to.y - 1; return view(); }
    const inFold = p.creases.find(c => to.y > c.y0 && to.y < c.y1); if (inFold && push) unfold(p, inFold.ids, 1);
    sc().scrollTo({ top: Math.max(0, p.top + mapY(p, to.y || 0) - (to.y > 4 || p.i && !p.q && !p.rec ? 8 : V.solo ? 104 : 58) - (to.y > 4 ? 0 : (p.hd || 0) * V.z)), behavior: 'auto' }); if (to.x != null) { const x = (V.ml + to.x) * V.z + p.left, l = sc().scrollLeft; if (x < l + 20 || x > l + sc().clientWidth - 60) sc().scrollLeft = x - sc().clientWidth / 3; } view();
  };
  // 옮겨 간 줄을 잠깐 옅게 칠한다
  V.goBack = () => { const b = V.back.pop(); $('#goback').hidden = !V.back.length; if (!b) return; if (b.i !== V.it.id) V.openItem(b.i, b); else V.goto(b); };
  function flash(p, a) { if (!a || !p.over) return; const m = [...p.objs.values()].find(o => o.t === 'n' && Math.abs(o.x - a[0]) < 1), me = m && VM.get(m.id); if (me) { me.classList.add('hit'); setTimeout(() => me.classList.remove('hit'), 1400); return; } const near = (p.text || []).filter(r => !r.rot && r.s.trim() && a[1] > r.y - 3 && a[1] < r.y + r.h + 3 && Math.abs(r.x + r.w / 2 - a[0]) < p.w * .32), x0 = near.length ? Math.min(...near.map(r => r.x)) : a[0] - 60, x1 = near.length ? Math.max(...near.map(r => r.x + r.w)) : a[0] + 60, y = near.length ? near[0].y : a[1] - 8, H = near.length ? near[0].h : 18, e = h('div', { class: 'flash', style: `left:${(V.ml + x0 - 3) * V.z}px;top:${mapY(p, y) - 2 * V.z}px;width:${(x1 - x0 + 6) * V.z}px;height:${(H + 4) * V.z}px` }); p.over.append(e); setTimeout(() => e.remove(), 1400); }
  V.jump = (key, y, x) => { V.goto({ p: key, y: Math.max(0, y - 90), x }, true); const p = V.page(key); if (p) Promise.resolve(p.n ? V.text(p.n) : 0).catch(() => 0).then(() => flash(p, [x ?? p.w / 2, y])); };
  function startLink(p, x, y, name = '') { V.pending = { i: V.it.id, p: p.key, x, y, name }; bar2(); }
  const LB = $t('연결할 자리를 누르세요'); function bar2(t) { const e = $('#linkbar'); $('span', e).textContent = t || LB; e.hidden = false; }
  V.startLink = startLink;
  V.cancelLink = () => { V.pending = null; $('#linkbar').hidden = true; };
  async function endLink(p, x, y) {
    const s = V.pending; if (s.move) { V.cancelLink(); const q = V.holds(s.move); if (q) pinTo(q, q.objs.get(s.move), { p, x, y }); else toast($t('이 자료 안에서만 옮길 수 있습니다')); return; }
    const here = { i: V.it.id, p: p.key, y: +y.toFixed(1), x: +x.toFixed(1) }; V.cancelLink();
    const other = s.i !== V.it.id, src = Store.items.get(s.i), name = i => (i?.bib?.title || i?.title || '').slice(0, 22);
    const a = { t: 'k', x: s.x, y: s.y, to: here, v: (other ? name(V.it) + ' ' : '') + pl(p.key) }, b = V.make(p, { t: 'k', ret: 1, x, y, to: { i: s.i, p: s.p, y: s.y, x: s.x }, v: (other ? name(src) + ' ' : '') + pl(s.p) });
    if (!other) { const q = V.page(s.p), m = V.make(q, a); V.apply([{ p: q, id: m.id, b: null, a: m }, { p, id: b.id, b: null, a: b }]); }
    else { V.apply([{ p, id: b.id, b: null, a: b }]); await Store.writeAnn(s.i, `a~${s.p}~0`, { u: Date.now(), o: [{ id: uid(), u: Date.now(), s: 0, ...a }] }); }
    toast($t('연결했습니다. 표시를 누르면 서로 오갑니다.'));
  }
  // 짝: 서로를 가리키는 두 표시. 전에 만든 것은 이름표가 없어서 자리로 찾는다
  const pl = k => k[0] === 'b' ? $t('빈 쪽') : $t('{0}쪽', k.slice(1)), twin = (p, o, i = V.it.id) => m => m.t === 'k' && m.to.i === i && m.to.p === p.key && Math.abs(m.to.x - o.x) < .3 && Math.abs(m.to.y - o.y) < .3;
  const mate = (p, o) => { if (o.to.i !== V.it.id) return null; const q = V.page(o.to.p), f = twin(p, o), l = q ? [...q.objs.values()].filter(m => m !== o && f(m)) : []; const m = l.find(m => Math.abs(m.x - o.to.x) < .3 && Math.abs(m.y - o.to.y) < .3) || l[0]; return m ? { q, m } : null; };
  // ───────── 연결 표시와 그 설명. 표시 하나에 글 상자·손글씨가 묶여 함께 움직인다. 시작과 끝은 서로 묶이지 않는다
  // 묶음은 손으로 정한 것(g)이 먼저고, 없으면 바로 옆의 것을 저절로 고른다. 따로 움직이게 한 표시(fr)는 묶음이 없다
  const bx = o => o.t === 's' ? Ink.pts(o).box : o.t === 'g' ? Music.box(o) : [o.x, o.y, o.x + (o.w || 30), o.y + (o.h || 24)], gapTo = (k, b) => Math.hypot(Math.max(b[0] - k.x - 46, 0, k.x - b[2]), Math.max(b[1] - k.y - 24, 0, k.y - b[3])), GLUE = 26, ties = o => 'stgin'.includes(o.t) && !(o.t === 'i' && V.holds(o.id)?.txt);
  // 겹쳐 있으면 더 가까운 것, 거리가 같으면 왼쪽 위 모서리가 가까운 것
  const rank = (k, b) => gapTo(k, b) + Math.hypot(b[0] - k.x, b[1] - k.y) / 1e3;
  function members(p, k, any) {
    if (k.fr && !any) return []; if (k.g) return k.g.map(id => { const q = V.holds(id); return q && { p: q, o: q.objs.get(id) }; }).filter(Boolean);
    const all = [...p.objs.values()], pins = all.filter(o => o.t === 'k' && (!o.fr || o === k) && !o.g), took = new Set(all.filter(o => o.t === 'k' && o.g).flatMap(o => o.g)), mine = b => { const d = rank(k, b); return gapTo(k, b) <= GLUE && !pins.some(o => o !== k && o.id !== k.id && rank(o, b) < d); };
    const out = [], box = all.filter(o => o.t === 't' && !took.has(o.id) && gapTo(k, bx(o)) <= GLUE).sort((a, b) => rank(k, bx(a)) - rank(k, bx(b)))[0]; if (box && mine(bx(box))) out.push(box);
    // 손글씨: 표시 옆에서 시작해 이어진 획까지. PDF 본문에 한 표시와, 너무 큰 덩어리(쪽 전체의 필기)는 저절로 묶지 않는다
    const ink = all.filter(o => o.t === 's' && o.k !== 'h' && !took.has(o.id)).map(o => [o, bx(o)]).filter(([, b]) => !p.n || (b[0] + b[2]) / 2 < 0 || (b[0] + b[2]) / 2 > p.w), got = new Set(ink.filter(([, b]) => mine(b))), todo = [...got];
    while (todo.length) { const [, a] = todo.pop(); for (const e of ink) if (!got.has(e) && Math.max(e[1][0] - a[2], a[0] - e[1][2]) < 22 && Math.max(e[1][1] - a[3], a[1] - e[1][3]) < 12) { got.add(e); todo.push(e); } }
    if (got.size) { const l = [...got].map(e => e[1]), H = Math.max(...l.map(b => b[3])) - Math.min(...l.map(b => b[1])); if (H < 180) out.push(...[...got].map(e => e[0])); } return out.map(o => ({ p, o }));
  }
  /** 이것이 묶인 표시 */
  function tiedTo(p, id) { for (const q of V.pages) for (const k of q.objs.values()) if (k.t === 'k' && (q === p || k.g)) { const l = members(q, k); if (l.some(m => m.o.id === id)) return { q, k, l }; } return null; }
  const slide = (p, o, dx, dy) => o.t === 's' ? { ...o, d: Ink.move(o, dx, dy) } : o.t === 'g' ? Music.shift(p, o, dx, dy) : { ...o, x: n1(o.x + dx), y: +(o.y + dy).toFixed(2) };
  /** 표시와 묶인 것들을 옮기는 일. 표시는 묶음의 맨 위 것을 따라 쪽을 넘는다. skip은 이미 옮기고 있는 것 [{p, b, a}] */
  function haul(q, k, l, dx, dy, skip) {
    const ops = l.filter(m => m.o.id !== skip?.id).map(({ p, o }) => ({ p, id: o.id, b: o, a: slide(p, o, dx, dy) })), top = [...ops, ...(skip ? [skip] : [])].filter(m => m.p === q).sort((a, b) => bx(a.b)[1] - bx(b.b)[1])[0];
    if (!top) return [...ops, ...pinOps([{ p: q, o: k, q, x: k.x + dx, y: clamp(k.y + dy, 2, q.h - 2) }])]; const s = settle([top]).find(x => x.a), a = bx(top.b), z = bx(s.a); return [...ops, ...pinOps([{ p: q, o: k, q: s.p, x: z[0] + k.x - a[0], y: clamp(z[1] + k.y - a[1], 2, s.p.h - 2) }])];
  }
  // 글 상자를 끌 때 같은 묶음도 옮긴다
  V.carry = (p, b, a) => { const t = tiedTo(p, b.id); return t && (a.x !== b.x || a.y !== b.y) ? haul(t.q, t.k, t.l, a.x - b.x, a.y - b.y, { p, id: b.id, b, a }) : []; };
  let foll = null; V.follow = (p, b, n) => { if (foll?.b !== b) { p.objs.set(b.id, b); const t = tiedTo(p, b.id); p.objs.set(b.id, n); foll = { b, t: t && { ...t, l: t.l.filter(m => m.o.id !== b.id) } }; } const t = foll.t; if (t) shadow(t.q, t.k, t.l, (n.x - b.x) * V.z, (n.y - b.y) * V.z); };
  // 끄는 동안 묶음이 따라오는 모습
  function shadow(q, k, l, dx, dy) {
    ride(q, [k], dx, dy); for (const { p, o } of l) { const e = p.el && $(`.tbox[data-id="${o.id}"],.memo[data-id="${o.id}"],.pbox[data-pic="${o.id}"],.pic[data-pic="${o.id}"]`, p.el); if (e) e.style.translate = `${dx}px ${dy}px`; }
    const ink = l.filter(m => m.p === q && 'sg'.includes(m.o.t)); if (ink.length) liveIn(q, bx(ink[0].o)[1], g => { g.globalAlpha = .6; g.translate(dx / V.z, dy / V.z); ink.forEach(m => m.o.t === 's' ? Ink.draw(g, m.o) : Music.draw(g, m.o)); g.globalAlpha = 1; });
  }
  function unshadow() { live1 = null; foll = null; clearLive(); $$('#content .tbox,#content .memo,#content .pin,#content [data-pic]').forEach(e => { if (e.style.translate) e.style.translate = ''; }); }
  /** 고른 것을 표시에 묶거나 푼다 */
  function tie(q, k, ids, on) { const cur = members(q, k).map(m => m.o.id), g = on ? [...new Set([...cur, ...ids])] : cur.filter(i => !ids.includes(i)), ops = [{ p: q, id: k.id, b: k, a: { ...k, g, fr: 0 } }]; if (on) for (const p of V.pages) for (const o of p.objs.values()) if (o.t === 'k' && o.id !== k.id && o.g?.some(i => ids.includes(i))) ops.push({ p, id: o.id, b: o, a: { ...o, g: o.g.filter(i => !ids.includes(i)) } }); V.apply(ops); toast(on ? $t('묶었습니다. 연결 표시와 함께 움직입니다') : $t('묶음에서 뺐습니다'), [$t('되돌리기'), () => V.undo()]); }
  // 고른 것 옆의(또는 함께 고른) 표시
  const pinFor = (p, os) => { const l = os.filter(ties); if (!l.length) return null; const b = boxOf(l), ks = [...p.objs.values()].filter(o => o.t === 'k'), sel = ks.filter(k => os.includes(k)); return (sel.length ? sel : ks.filter(k => gapTo(k, b) < 120)).sort((a, c) => rank(a, b) - rank(c, b))[0] || null; };
  function ride(p, l, dx, dy) { live1 = new Map(l.map(o => [o.id, [p.left + (V.ml + o.x) * V.z + dx, p.top + mapY(p, o.y) + dy]])); for (const o of l) { const e = $(`.pin[data-id="${o.id}"]`, p.over); if (e) e.style.translate = `${dx}px ${dy}px`; } wires(); }
  /** 이 자료 안에서 이어진 두 곳을 연한 선으로 잇는다. live는 끄는 동안의 자리 */
  let live1 = null, wireT = 0;
  function wires() { if (!wireT) wireT = requestAnimationFrame(() => { wireT = 0; wires1(); }); }
  function wires1() {
    const c = $('#content'), d = [], done = new Set(); if (!V.it) return; const at = (p, x, y) => [p.left + (V.ml + x) * V.z, p.top + mapY(p, y)];
    for (const p of V.pages) for (const o of p.objs.values()) {
      if (o.t !== 'k' || done.has(o.id) || o.to.i !== V.it.id) continue; const r = mate(p, o), q = r?.q || V.page(o.to.p); if (!q || p.all || q.all) continue; if (r) done.add(r.m.id);
      let a = at(p, o.x, o.y), b = r ? at(q, r.m.x, r.m.y) : at(q, o.to.x ?? q.w / 2, o.to.y); a = live1?.get(o.id) || a; if (r) b = live1?.get(r.m.id) || b;
      const v = Math.abs(a[1] - b[1]) > Math.abs(a[0] - b[0]), pin = q => v ? [q[0], q[1] + 12] : [q[0] + 18, q[1] + 24]; a = pin(a); if (r) b = pin(b);
      const X = Math.abs(a[0] - b[0]), Y = Math.abs(a[1] - b[1]), k = clamp(Math.max(X, Y) / 4, 14, 90), f = n => n.toFixed(1); d.push(v ? `M${f(a[0])} ${f(a[1])}C${f(a[0] - k)} ${f(a[1])} ${f(b[0] - k)} ${f(b[1])} ${f(b[0])} ${f(b[1])}` : `M${f(a[0])} ${f(a[1])}C${f(a[0])} ${f(a[1] + k)} ${f(b[0])} ${f(b[1] + k)} ${f(b[0])} ${f(b[1])}`);
    }
    let s = $('#wires'); if (!d.length) return s?.remove(); if (!s) { s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.id = 'wires'; s.setAttribute('aria-hidden', 'true'); c.append(s); } const n = s.children; while (n.length > d.length) n[n.length - 1].remove(); d.forEach((v, i) => { const e = n[i] || s.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')); if (e.getAttribute('d') !== v) e.setAttribute('d', v); });
  }
  // 연결 표시를 끌어서 옮긴다. 누른 표시와 거기 묶인 것만 움직이고, 짝은 가리키는 자리만 바뀐다. 길게 누르면 메뉴
  function pinDrag(e, p, o) {
    if (e.button > 0) return; e.stopPropagation(); const b = e.currentTarget, x = e.clientX, y = e.clientY, s = screen(p, o.x, o.y), l = members(p, o); let on = false, held = false; b.setPointerCapture(e.pointerId); b.went = false;
    const eat = () => { b.went = true; setTimeout(() => { b.went = false; }, 60); }, hold = setTimeout(() => { if (on) return; held = true; pinMore(b, p, o); }, 550);
    const mv = q => { const dx = q.clientX - x, dy = q.clientY - y; if (!on && Math.hypot(dx, dy) < (held ? 14 : 7)) return; if (!on) { on = true; if (held) { held = false; closeMenu(); } clearTimeout(hold); hidePop(); b.classList.add('go'); } shadow(p, o, l, dx, dy); };
    const up = q => {
      clearTimeout(hold); for (const n of ['pointermove', 'pointerup', 'pointercancel']) b.removeEventListener(n, n === 'pointermove' ? mv : up); if (held) return eat(); if (!on) return; eat(); unshadow(); b.classList.remove('go'); if (q.type === 'pointercancel') return wires();
      let dx = (q.clientX - x) / V.z, dy = (q.clientY - y) / V.z; const here = l.filter(m => m.p === p);
      if (here.length) { const B = here.map(m => bx(m.o)), L = Math.min(...B.map(a => a[0])), T = Math.min(...B.map(a => a[1])); dx = clamp(L + dx, Math.min(L, -V.ml), Math.max(L, p.w + V.mr - 30)) - L; dy = V.reach(p, T + dy, Math.min(0, T), Math.max(T, p.h - 12)) - T; V.apply(haul(p, o, l, dx, dy)); if (!o.g && (pref.get('tipPin') || 0) < 3) { pref.set('tipPin', (pref.get('tipPin') || 0) + 1); toast($t('옆의 설명도 함께 옮겼습니다'), [$t('따로 옮기기'), () => { V.undo(); apart(o.id, 1); }]); } return; }
      const t = locate(s[0] + q.clientX - x, s[1] + q.clientY - y); if (t) pinTo(p, o, t); else redraw(p);
    };
    b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  }
  const pinTo = (p, o, t) => V.apply(pinOps([{ p, o, q: t.p, x: clamp(t.x, -V.ml + 2, t.p.w + V.mr - 12), y: clamp(t.y, 2, t.p.h - 2) }]));
  const apart = (id, fr) => { const p = V.holds(id), o = p?.objs.get(id); if (o) V.edit(p, o, { fr }); };
  /** 표시들을 새 자리로 옮기는 일. 짝이 가리키는 자리도 고친다. 둘 다 옮겨도 맞는다 */
  function pinOps(l) {
    const m = new Map(l.map(({ p, o, q, x, y }) => [o.id, { p, q, o, a: { ...o, to: { ...o.to }, x: n1(x), y: +y.toFixed(1), s: q === p ? o.s : q.big } }]));
    for (const e of [...m.values()]) { const to = { p: e.q.key, x: e.a.x, y: e.a.y }, name = v => (v || '').replace(/(빈 쪽|\d+쪽|Blank page|p\. \d+|空白ページ|\d+ページ|空白页|空白頁|第\d+[页頁])$/, pl(e.q.key)); if (e.o.to.i !== V.it.id) { faraway(e.p, e.o, to, name); continue; } const r = mate(e.p, e.o); if (!r) continue; let t = m.get(r.m.id); if (!t) m.set(r.m.id, t = { p: r.q, q: r.q, o: r.m, a: { ...r.m, to: { ...r.m.to } } }); Object.assign(t.a.to, to); t.a.v = name(t.a.v); }
    return [...m.values()].flatMap(({ p, q, o, a }) => q === p ? [{ p, id: o.id, b: o, a }] : [{ p, id: o.id, b: o, a: null }, { p: q, id: o.id, b: null, a }]);
  }
  // 다른 자료에 있는 짝
  async function faraway(p, o, to, name) {
    const f = twin(p, o), id = o.to.i; for (const [k, d] of await Store.readAnn(id)) if (k.startsWith(`a~${o.to.p}~`)) { const m = (d.o || []).find(f); if (m) return Store.writeAnn(id, k, { u: Date.now(), o: [{ ...m, to: { ...m.to, ...to }, v: name(m.v), u: Date.now() }] }); }
  }
  const jumpPin = o => o.to.i === V.it.id ? V.jump(o.to.p, o.to.y, o.to.x) : V.goto({ ...o.to, y: Math.max(0, o.to.y - 60) }, true);
  function pinMore(b, p, o) {
    const l = members(p, o, true), here = l.filter(m => m.p === p).map(m => m.o); if (here.length && !o.fr) { const q = boxOf(here); liveIn(p, q[1], g => { g.strokeStyle = fg(p); g.lineWidth = 1.2 / V.z; g.setLineDash([5 / V.z, 4 / V.z]); g.strokeRect(q[0] - 4, q[1] - 4, q[2] - q[0] + 8, q[3] - q[1] + 8); }); setTimeout(() => { if (!V.sel) clearLive(); }, 2500); } // 함께 움직이는 것을 잠깐 보여 준다
    menu(b, [{ label: $t('이동하기'), do: () => jumpPin(o) }, { label: $t('새 자리 누르기'), do: () => { V.pending = { move: o.id }; bar2($t('이 표시를 옮길 자리를 누르세요')); } }, '-', l.length > 0 && { label: $t('설명과 함께 움직이기'), on: !o.fr, do: () => apart(o.id, o.fr ? 0 : 1) }, { label: $t('함께 움직일 것 고르기'), do: () => { V.tool = 'lasso'; V.binding = o.id; V.ontool?.(); toast($t('글 상자나 손글씨를 둘러싸세요')); } }, '-', { label: $t('연결 표시 지우기'), danger: true, do: () => V.remove(p, o) }]);
  }
  function pinMenu(e, p, o) { if (V.tool === 'eraser' || V.tool === 'lasso') return pinMore(e.currentTarget, p, o); jumpPin(o); }

  // ───────── 글자 읽기·고르기
  const mctx = document.createElement('canvas').getContext('2d');
  V.text = async n => {
    const p = V.page('p' + n); if (p?.text) return p.text; if (!V.pdf) return [];
    const runs = await V.runs(await V.pdf.getPage(n)); if (p) p.text = runs; return runs;
  };
  V.runs = async page => {
    const vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent(), runs = [];
    for (const i of tc.items) {
      if (i.str == null) continue; const m = pdfjsLib.Util.transform(vp.transform, i.transform), hh = Math.hypot(m[2], m[3]) || i.height;
      runs.push({ s: i.str, x: m[4], y: m[5] - hh * .82, w: i.width, h: hh * 1.08, by: m[5], rot: Math.abs(m[1]) > .1 * Math.abs(m[0]), eol: i.hasEOL });
    }
    return runs;
  };
  V.lines = async n => {
    const out = []; let c = null; const w = V.page('p' + n)?.w || 600;
    for (const r of await V.text(n)) { if (r.rot) continue; if (c && (Math.abs(r.y + r.h - c.b) > c.h * .6 && r.s.trim() || r.x < c.x - 5)) { out.push(c); c = null; } if (r.s.trim() || c) { c ||= { p: n, x: r.x, y: r.y, h: r.h, b: r.y + r.h, s: '', w }; if (r.h > c.h) { c.h = r.h; c.b = r.y + r.h; } c.s += r.s; } if (r.eol && c) { out.push(c); c = null; } }
    if (c) out.push(c); return out;
  };
  V.pageText = async n => Bib.joinLines((await V.lines(n)).map(l => l.s));
  // 글자마다 실제 놓인 자리. PDF를 그리는 명령을 따라가며 읽는다. 기본 글꼴로 어림하면 양쪽 맞춤이나 폭이 다른 글꼴에서 어긋난다
  async function glyphs(page) {
    const { fnArray: F, argsArray: A } = await page.getOperatorList(), O = pdfjsLib.OPS, X = pdfjsLib.Util.transform, out = [], st = [];
    let g = { m: page.getViewport({ scale: 1 }).transform, fs: 1, tc: 0, tw: 0, hz: 1, ld: 0, rise: 0, u: .001 }, tm = [1, 0, 0, 1, 0, 0], x = 0, y = 0, lx = 0, ly = 0;
    const unit = {}, need = new Set(); F.forEach((f, i) => { if (f === O.setFont) need.add(A[i][0]); else if (f === O.setGState) for (const [k, v] of A[i][0]) if (k === 'Font') need.add(v[0]); });
    await Promise.all([...need].map(id => Promise.race([new Promise(ok => (String(id).startsWith('g_') ? page.commonObjs : page.objs).get(id, o => { unit[id] = o?.fontMatrix?.[0]; ok(); })), sleep(1200)]))); // 글꼴마다 폭의 단위가 다르다(1/1000, 1/2048 …)
    const move = (a, b) => { x = lx += a; y = ly += b; };
    for (let i = 0; i < F.length; i++) {
      const a = A[i]; switch (F[i]) {
        case O.save: st.push({ ...g }); break; case O.restore: if (st.length) g = st.pop(); break; case O.transform: g.m = X(g.m, a); break;
        case O.paintFormXObjectBegin: st.push({ ...g }); if (a[0]) g.m = X(g.m, a[0]); break; case O.paintFormXObjectEnd: if (st.length) g = st.pop(); break;
        case O.setGState: for (const [k, v] of a[0]) if (k === 'Font') { g.fs = v[1]; g.u = unit[v[0]] || .001; } break; case O.setFont: g.fs = a[1]; g.u = unit[a[0]] || .001; break;
        case O.setCharSpacing: g.tc = a[0]; break; case O.setWordSpacing: g.tw = a[0]; break; case O.setHScale: g.hz = a[0] / 100; break; case O.setLeading: g.ld = -a[0]; break; case O.setTextRise: g.rise = a[0]; break;
        case O.beginText: tm = [1, 0, 0, 1, 0, 0]; x = y = lx = ly = 0; break; case O.setTextMatrix: tm = a.length === 1 ? a[0] : a; x = y = lx = ly = 0; break;
        case O.moveText: move(a[0], a[1]); break; case O.setLeadingMoveText: g.ld = a[1]; move(a[0], a[1]); break; case O.nextLine: move(0, g.ld); break;
        case O.showText: { const t = X(g.m, tm); for (const q of a[0]) { if (typeof q === 'number') { x -= q * g.fs / 1000 * g.hz; continue; } if (!q) continue; const w = q.width * g.fs * g.u * g.hz, u = String(q.unicode || '').normalize('NFKC'), Y = y + g.rise; if (u.trim()) out.push({ u, x: t[0] * x + t[2] * Y + t[4], y: t[1] * x + t[3] * Y + t[5], e: t[0] * (x + w) + t[2] * Y + t[4] }); x += w + (g.tc + (q.isSpace ? g.tw : 0)) * Math.sign(g.fs || 1) * g.hz; } }
      }
    }
    return out;
  }
  // 줄 조각의 글자와 하나씩 짝지어 cx(글자 경계)를 만든다. 짝이 안 맞으면 예전처럼 어림한다
  function edges(r, G) {
    const L = G.filter(q => Math.abs(q.y - r.by) < r.h * .2 && q.x > r.x - r.h * .15 && q.x < r.x + r.w + .5).sort((a, b) => a.x - b.x).filter((q, i, a) => !i || q.u !== a[i - 1].u || q.x - a[i - 1].x > .15 * (q.e - q.x)), cx = []; let k = 0, end = r.x;
    for (let i = 0; i < r.s.length;) {
      if (!r.s[i].trim()) { cx[i++] = end; continue; }
      const q = L[k++]; if (!q) return null; let n = 1; while (i + n <= r.s.length && r.s.slice(i, i + n).normalize('NFKC').length < q.u.length) n++; if (r.s.slice(i, i + n).normalize('NFKC') !== q.u) return null;
      for (let j = 0; j < n; j++) cx[i + j] = q.x + (q.e - q.x) * j / n; end = q.e; i += n;
    }
    cx.push(end); return cx;
  }
  V.fine = p => p.finep ||= (async () => {
    if (!p.n || !V.pdf) return; const it = V.it, R = await V.text(p.n), G = await glyphs(await V.pdf.getPage(p.n)); if (V.it !== it) return;
    for (const r of R) if (!r.rot && r.s.trim()) { const c = edges(r, G); if (c) r.cx = c; } Words.refit(p, R);
  })().catch(e => console.warn(e));
  V.exact = async (page, R) => { const G = await glyphs(page); for (const r of R) if (!r.rot && r.s.trim()) { const c = edges(r, G); if (c) r.cx = c; } };
  V.span = (R, a, b) => { const s = nearest(R, ...a), e = nearest(R, ...b); return s && e ? select(R, s, e) : null; };
  const offs = (r, x) => { if (r.cx) { let i = 0; while (i < r.s.length && (r.cx[i] + r.cx[i + 1]) / 2 < x) i++; return i; } mctx.font = '10px serif'; const full = mctx.measureText(r.s).width || 1, t = clamp((x - r.x) / r.w, 0, 1) * full; let i = 0; while (i < r.s.length && mctx.measureText(r.s.slice(0, i + 1)).width - mctx.measureText(r.s[i]).width / 2 < t) i++; return i; };
  const xat = (r, i) => { if (r.cx) return r.cx[i]; mctx.font = '10px serif'; return r.x + r.w * (mctx.measureText(r.s.slice(0, i)).width / (mctx.measureText(r.s).width || 1)); };
  function nearest(runs, x, y, strict) { let b = null, bd = 1e9; runs.forEach((r, i) => { if (r.rot || !r.s.trim()) return; const dy = y < r.y ? r.y - y : y > r.y + r.h ? y - r.y - r.h : 0, dx = x < r.x ? r.x - x : x > r.x + r.w ? x - r.x - r.w : 0, d = dy * 3 + dx; if (d < bd) { bd = d; b = i; } }); return b == null || (strict && bd > 6) ? null : { i: b, c: offs(runs[b], x) }; }
  function select(runs, a, b) {
    if (a.i > b.i || (a.i === b.i && a.c > b.c)) [a, b] = [b, a];
    const rects = [], ls = []; let line = '';
    for (let i = a.i; i <= b.i; i++) {
      const r = runs[i], s = i === a.i ? a.c : 0, e = i === b.i ? b.c : r.s.length; if (!r.rot) { line += r.s.slice(s, e); if (e > s && r.s.slice(s, e).trim()) { const x = xat(r, s), w = xat(r, e) - x, l = rects[rects.length - 1]; if (l && Math.abs(l[1] + l[3] - r.y - r.h) < r.h * .5 && x - l[0] - l[2] < r.h && x >= l[0]) { l[2] = x + w - l[0]; const t = Math.min(l[1], r.y); l[3] = Math.max(l[1] + l[3], r.y + r.h) - t; l[1] = t; } else rects.push([x, r.y, w, r.h]); } }
      const nx = runs[i + 1]; if (r.eol || (nx && Math.abs(nx.y - r.y) > r.h * .8)) { ls.push(line); line = ''; }
    }
    ls.push(line); return { r: rects.map(q => q.map(v => +v.toFixed(1))), x: Bib.joinLines(ls) };
  }

  // ───────── 손·펜 입력
  let G = null, touches = new Map(), pinch = null, raf;
  const live = () => $('#live'), lctx = () => live().getContext('2d');
  function sizeLive() { const r = sc().getBoundingClientRect(), k = DPR(), c = live(); if (c.width !== Math.round(r.width * k) || c.height !== Math.round(r.height * k)) { c.width = Math.round(r.width * k); c.height = Math.round(r.height * k); } }
  const clearLive = () => { const g = lctx(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, live().width, live().height); };
  function liveIn(p, y, f, mul) { live().classList.toggle('mul', !!mul && !V.dark(p)); const r = sc().getBoundingClientRect(), k = DPR(), z = V.z * k, s = p.segs.find(q => y >= q.y0 && y <= q.y1) || p.segs[0], [sx] = screen(p, 0, 0), c = $('#content').getBoundingClientRect(); clearLive(); const g = lctx(); g.setTransform(z, 0, 0, z, (sx - r.left) * k, (c.top + p.top + s.v - s.y0 * V.z - r.top) * k); toned(p, () => f(g)); }
  const fingerActs = () => V.finger ?? !V.penSeen;
  const acts = e => V.tool !== 'hand' && (e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0) || (e.pointerType === 'touch' && fingerActs()));

  function down(e) {
    if (e.target.closest('.memo,.pin,.crease,.refold,button,#doc,.tbox,#tbar,.pbox,.play,.pvid') && !(e.target.closest('.tape') && ['eraser', 'lasso'].includes(V.tool)) || !V.pending && e.target.closest('.tx') && !e.target.closest('.bk.pic')) return; // 글 사이에 놓인 사진과 카드는 글이 아니라 물건으로 다룬다
    if (e.pointerType === 'pen' && !V.penSeen) { V.penSeen = true; pref.set('penSeen', true); V.ontool?.(); if (V.finger == null) toast($t('펜슬이 확인되어, 이제 손가락은 화면을 넘기는 데 씁니다')); }
    if (e.pointerType === 'touch') { if (G?.pen) return; touches.set(e.pointerId, e); if (touches.size > 1) { cancel(); return; } }
    if (G) return;
    const was = !!document.activeElement?.closest?.('.tbox'); document.activeElement?.blur?.(); hidePop(); Media.off();
    const at = locate(e.clientX, e.clientY); if (!at) return;
    const act = acts(e) || (V.pending && e.button <= 0);
    G = { was, id: e.pointerId, pen: e.pointerType === 'pen', type: e.pointerType, act, p: at.p, x: at.x, y: at.y, cx: e.clientX, cy: e.clientY, moved: false, t: performance.now(), tool: act ? V.tool : 'hand', sx: sc().scrollLeft, sy: sc().scrollTop, erased: new Map() };
    if (V.pending) { G.tool = 'linkend'; }
    if (act || e.pointerType === 'mouse') { try { sc().setPointerCapture(e.pointerId); } catch { /* 이미 끝난 입력 */ } }
    if (!act) { if (V.gest.hold && V.tool === 'hand' && !V.pending) G.hold = setTimeout(longPress, 550, G); return; }
    sizeLive(); const t = G.tool;
    if (t === 'pen') { G.st = new Ink.Stroke(V.pen.pen.k, V.pen.pen.c, V.pen.pen.w); G.st.add(at.x, at.y, press(e)); drawSt(); }
    else if (t === 'marker' || t === 'text') { G.runs = at.p.text; const g = G; if (t === 'marker') G.free = !V.pen.marker.line; if (at.p.n) V.fine(at.p); if (at.p.n && !G.runs) V.text(at.p.n).then(() => { if (G === g) g.runs = at.p.text; }); if (t === 'marker') { G.st = new Ink.Stroke('h', V.pen.marker.c, V.pen.marker.w); G.st.add(at.x, at.y, .5); if (G.free) drawSt(); } }
    else if (t === 'fold') { for (const q of V.pages) if (q.el && q.n) V.text(q.n); }
    else if (t === 'eraser') erase(at);
    else if (t === 'tape' && at.p.n) V.text(at.p.n);
    else if (t === 'music') { G.mo = seek(G, Music.find); if (!G.mo) ghost(G, at); }
    else if (t === 'lasso') { const s = V.sel; if (s?.ids.length && s.p === at.p && at.x > s.box[0] - 6 && at.x < s.box[2] + 6 && at.y > s.box[1] - 6 && at.y < s.box[3] + 6) G.move = true; else { V.sel = null; clearLive(); G.poly = [[at.x, at.y]]; } }
  }
  // 음표: 누르는 동안 놓일 자리를 보여 주고, 떼면 놓는다. 이미 놓은 것은 끌면 옮겨진다
  function ghost(g, a) { g.to = g.mo ? Music.shift(g.p, g.mo.o, a.x - g.x, a.y - g.y, g.mo.i) : Music.fresh(g.p, a.x, a.y, [g.x, g.y]); liveIn(g.p, a.y, c => { c.globalAlpha = g.mo ? 1 : .5; Music.draw(c, g.to); }); }
  function musicPop(p, o, i, cx, cy) {
    pop(cx, cy, h('div', { class: 'acts' }, Music.edits(p, o, i).map(([n, a]) => h('button', { type: 'button', onclick: () => { V.apply([{ p, id: o.id, b: o, a }]); musicPop(p, p.objs.get(o.id), i, cx, cy); } }, n)), act($t('지우기'), () => V.remove(p, o))));
  }
  const press = e => e.pointerType === 'pen' ? (e.pressure || .3) : .42;
  const drawSt = extra => liveIn(G.p, G.y, g => { G.st.draw(g, extra); }, G.st.k === 'h');

  function move(e) {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) touches.set(e.pointerId, e);
    if (!G || e.pointerId !== G.id) return;
    if (!G.moved && Math.hypot(e.clientX - G.cx, e.clientY - G.cy) > 5) G.moved = true;
    if (!G.act) { if (G.type === 'mouse' && G.moved) { sc().scrollLeft = G.sx - e.clientX + G.cx; sc().scrollTop = G.sy - e.clientY + G.cy; } return; }
    const t = G.tool, co = e.getCoalescedEvents?.(), ev = co?.length ? co : [e];
    if (G.loop) return;
    if (t === 'pen' || (t === 'marker' && G.free)) {
      if (G.line) { // 직선이 된 뒤에는 떨림은 넘기고, 옮기면 끝점만 따라온다
        if (Math.hypot(e.clientX - G.hx, e.clientY - G.hy) > 6) G.follow = true; if (G.follow) { G.st.p = ends(G, locate(e.clientX, e.clientY, G.p), G.st.p[0][2]); drawSt(); } return;
      }
      for (const q of ev) { const a = locate(q.clientX, q.clientY, G.p); G.st.add(a.x, a.y, press(q)); }
      if (Math.hypot(e.clientX - (G.hx ?? 1e9), e.clientY - (G.hy ?? 1e9)) > (G.type === 'touch' ? 10 : 7)) { G.hx = e.clientX; G.hy = e.clientY; G.hn = G.st.p.length; clearTimeout(G.hold); G.hold = setTimeout(straight, 500, G); } // 멈춘 손의 떨림은 움직임으로 보지 않는다
      const pr = e.getPredictedEvents?.().slice(0, 2).map(q => { const a = locate(q.clientX, q.clientY, G.p); return [a.x, a.y, press(q)]; });
      drawSt(pr || undefined);
    } else if (t === 'marker') {
      if (!G.moved) return; G.line = true; G.st.raw = null; G.st.p = ends(G, locate(e.clientX, e.clientY, G.p), .5); drawSt();
    } else if (t === 'text') {
      if (V.canPick() && V.pen.text.w) return; const a = locate(e.clientX, e.clientY, G.p); if (G.runs && !G.a) G.a = nearest(G.runs, G.x, G.y);
      if (G.a) { G.s = select(G.runs, G.a, nearest(G.runs, a.x, a.y)); showSel(G.p, G.s, '#d9d9de'); }
    } else if (t === 'tape') { if (!G.moved) return; const a = locate(e.clientX, e.clientY, G.p), r = Tape.shape(G, a); liveIn(G.p, G.y, g => { g.globalAlpha = .75; g.fillStyle = Tape.color(); g.fillRect(...r); g.globalAlpha = 1; });
    } else if (t === 'eraser') { for (const q of ev) erase(locate(q.clientX, q.clientY)); }
    else if (t === 'music') { if (!G.moved) return; if (G.mo && V.hide !== G.mo.o.id) { V.hide = G.mo.o.id; redraw(G.p); } ghost(G, locate(e.clientX, e.clientY, G.p)); }
    else if (t === 'lasso') {
      const a = locate(e.clientX, e.clientY, G.p);
      if (G.move) { G.dx = a.x - G.x; G.dy = a.y - G.y; drawSel(G.dx, G.dy); }
      else { if (V.pen.lasso.k === 'rect') G.poly = [[G.x, G.y], [a.x, G.y], [a.x, a.y], [G.x, a.y], [G.x, G.y]]; else G.poly.push([a.x, a.y]); liveIn(G.p, G.y, g => { g.strokeStyle = fg(G.p); g.lineWidth = 1.2 / V.z; g.setLineDash([5 / V.z, 4 / V.z]); g.beginPath(); G.poly.forEach(q => g.lineTo(q[0], q[1])); g.stroke(); }); }
    } else if (t === 'fold') {
      const a = locate(e.clientX, e.clientY), r = sc().getBoundingClientRect(), k = DPR(), g = lctx(); clearLive(); const y0 = Math.min(G.cy, e.clientY) - r.top, y1 = Math.max(G.cy, e.clientY) - r.top; g.scale(k, k); const pr = G.p.el.getBoundingClientRect(), xl = pr.left - r.left, xw = pr.width; g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(xl, y0, xw, y1 - y0); g.strokeStyle = '#000'; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(xl, y0); g.lineTo(xl + xw, y0); g.moveTo(xl, y1); g.lineTo(xl + xw, y1); g.stroke(); G.b = a;
    }
  }
  // 손가락으로 길게 누르면 그 자리에서 할 일을 고른다
  function longPress(g) {
    if (G !== g || g.moved) return; G = null; const im = g.x > -V.ml && seek(g, Media.at); if (im) return Media.pick(g.p, im.id); const score = V.it.kind === 'score', at = [clamp(g.x - 6, -V.ml, g.p.w + V.mr - 60), clamp(g.y - 8, 0, g.p.h - 30)];
    pop(g.cx, g.cy, h('div', { class: 'acts' }, score && [act($t('악보 그리기'), () => Pad.open([{ p: g.p, o: null }])), act($t('여러 개 고르기'), () => Pad.choose({ p: g.p, o: null })), act($t('키와 송폼'), () => Song.start(g.p))], act($t('메모'), () => V.memoAt(g.p, ...at)), act($t('체크리스트'), () => V.memoAt(g.p, ...at, { v: '☐ ' })), act($t('사진·영상'), () => Media.dlg({ p: g.p, x: g.x, y: g.y })), V.clip && act($t('캡처 붙여넣기'), () => { const o = V.memoAt(g.p, ...at, {}, false); addImage(g.p, o.id, V.clip); })));
  }
  // 획을 겹쳐 문지른 모양인지 본다. 여러 번 꺾이고, 지나간 길이가 크기보다 훨씬 길고, 그 아래에 이미 쓴 획이 있을 때만 지운다
  function scribbled(p, s) {
    const q = [s.p[0]]; for (const a of s.p) if (Math.hypot(a[0] - q.at(-1)[0], a[1] - q.at(-1)[1]) > 4) q.push(a); if (q.length < 12) return [];
    let L = 0, turns = 0, dir = null; const X = q.map(a => a[0]), Y = q.map(a => a[1]), b = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], D = Math.hypot(b[2] - b[0], b[3] - b[1]);
    for (let i = 1; i < q.length; i++) { const u = [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]], n = Math.hypot(...u); L += n; u[0] /= n; u[1] /= n; if (dir && u[0] * dir[0] + u[1] * dir[1] < -.3) { turns++; dir = u; } else dir = dir ? [dir[0] * .5 + u[0] * .5, dir[1] * .5 + u[1] * .5] : u; }
    if (turns < 4 || D < 16 || L < D * 3.4) return [];
    return [...p.objs.values()].filter(o => o.t === 's' && (() => { const r = Ink.pts(o).p, n = r.filter(a => a[0] > b[0] - 3 && a[0] < b[2] + 3 && a[1] > b[1] - 3 && a[1] < b[3] + 3).length; return n >= r.length * .6 && q.some(a => Ink.hit(o, a[0], a[1], 2)); })());
  }
  function straight(g) {
    if (G !== g || !g.st) return; if (g.tool === 'pen' && V.gest.loop) { // 둘러싸고 멈추면 안의 필기를 고른다
      const q = g.st.p.map(a => [a[0], a[1]]), X = q.map(a => a[0]), Y = q.map(a => a[1]), w = Math.max(...X) - Math.min(...X), H = Math.max(...Y) - Math.min(...Y);
      if (q.length > 12 && Math.min(w, H) > 14 && Math.hypot(q[0][0] - q.at(-1)[0], q[0][1] - q.at(-1)[1]) < Math.max(w, H) * .3 && [...g.p.objs.values()].some(o => o.t === 's' && Ink.lassoed(o, q))) { g.loop = q; liveIn(g.p, g.y, c => { c.strokeStyle = fg(g.p); c.lineWidth = 1.2 / V.z; c.setLineDash([5 / V.z, 4 / V.z]); c.beginPath(); q.forEach(a => c.lineTo(...a)); c.closePath(); c.stroke(); }); return; }
    }
    // 멈추기 전까지 그은 길만 본다. 시작과 끝을 이은 선에서 많이 벗어나지 않았으면(형광펜은 더 너그럽게) 직선으로 바꾼다
    const p = g.st.p.slice(0, Math.max(2, g.hn)), a = p[0], b = p.at(-1), ch = Math.hypot(b[0] - a[0], b[1] - a[1]); if (ch * V.z < 24) return; let L = 0, D = 0;
    p.forEach((q, i) => { if (i) L += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); D = Math.max(D, Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / ch); });
    if (L > ch * 1.6 || D > Math.max(7 / V.z, ch * (g.tool === 'marker' ? .3 : .16))) return;
    g.line = true; g.st.raw = null; g.st.p = ends(g, locate(g.hx, g.hy, g.p), p.reduce((s, q) => s + q[2], 0) / p.length); drawSt();
  }
  // 직선의 두 끝. 거의 가로나 세로면 똑바로 맞추고, 형광펜은 글줄 위에서 줄 가운데에 놓는다
  function ends(g, a, pr) {
    const dx = Math.abs(a.x - g.x), dy = Math.abs(a.y - g.y), m = g.tool === 'marker'; let x = a.x, y = a.y, y0 = g.y;
    if (dy < (m ? Math.max(dx * .12, 3) : dx * .06)) { const r = m && (g.runs || []).find(r => !r.rot && r.s.trim() && y0 > r.y - 1 && y0 < r.y + r.h + 1 && g.x > r.x - 30 && g.x < r.x + r.w + 30); y = y0 = r ? r.y + r.h / 2 : y0; } else if (dx < dy * .07) x = g.x;
    return [[g.x, y0, pr], [x, y, pr]];
  }
  function showSel(p, s, c) { liveIn(p, s.r[0]?.[1] ?? 0, g => { g.fillStyle = c; for (const q of s.r) g.fillRect(...q); }, true); }
  function erase(a) {
    const r = V.pen.eraser.r / V.z * 1.2, hits = new Set(), at0 = a;
    for (const [p, x, y] of around(a.p, a.x, a.y)) for (const o of [...p.objs.values()]) { const a = { x, y };
      if (o.t === 's' ? !Ink.hit(o, a.x, a.y, r) : o.t === 'm' || o.t === 'q' ? !o.r.some(q => a.x > q[0] && a.x < q[0] + q[2] && a.y > q[1] && a.y < q[1] + q[3]) : o.t === 'g' ? Music.hit(o, a.x, a.y, r, true) < 0 : o.t === 'c' ? Tape.at(p, a.x, a.y) !== o : true) continue;
      hits.add(p); if (!G.erased.has(o.id)) G.erased.set(o.id, { p, b: G.fresh?.has(o.id) ? null : o });
      p.objs.delete(o.id);
      if (o.t === 's' && V.pen.eraser.part) for (const n of Ink.split(o, a.x, a.y, r)) { const m = V.make(p, n); p.objs.set(m.id, m); (G.fresh ||= new Map()).set(m.id, { p, o: m }); }
    }
    if (hits.size) { hits.forEach(p => erase.p.add(p)); raf ||= requestAnimationFrame(() => { raf = 0; const l = [...erase.p]; erase.p.clear(); l.forEach(redraw); }); }
    const [sx, sy] = screen(at0.p, at0.x, at0.y), q = sc().getBoundingClientRect(), g = lctx(), k = DPR(); clearLive(); g.scale(k, k); g.strokeStyle = '#666'; g.beginPath(); g.arc(sx - q.left, sy - q.top, r * V.z, 0, 7); g.stroke();
  }
  erase.p = new Set();
  function up(e) {
    touches.delete(e.pointerId);
    if (!G || e.pointerId !== G.id) return;
    const g = G; G = null; clearTimeout(g.hold); if (e.type === 'pointercancel' && g.type !== 'pen') { restoreErase(g); shown(g); clearLive(); return; }
    if (!g.act) { if (!g.moved && performance.now() - g.t < 500) { if (g.type === 'touch' && V.gest.dbl && !V.it.turn && up.t && performance.now() - up.t < 320 && Math.hypot(g.cx - up.x, g.cy - up.y) < 34) { up.t = 0; hidePop(); V.fitState().off ? V.fit() : zoomAt(V.z * 1.8, g.cx, g.cy); return; } Object.assign(up, { t: performance.now(), x: g.cx, y: g.cy }); tap(g, e); } return; }
    const p = g.p, t = g.tool;
    if (t === 'linkend') { if (!g.moved) endLink(p, g.x, g.y); }
    else if (g.loop) { V.tool = 'lasso'; V.ontool?.(); pickSel(p, g.loop); }
    else if (t === 'pen' || t === 'marker') {
      g.st.end(); clearLive(); if (t === 'marker' && !g.moved) return tap(g, e); const cf = t === 'pen' && !g.moved && performance.now() - g.t < 400 && seek({ ...g }, Media.at); if (cf?.k === 'r' && (g.type !== 'pen' || !cf.im && !cf.q)) return Cite.open(cf.src.i, cf.src); const gone = t === 'pen' && V.gest.scrib && !g.line ? scribbled(p, g.st) : [];
      if (gone.length) { V.apply(gone.map(o => ({ p, id: o.id, b: o, a: null }))); return toast($t('문질러 지웠습니다'), [$t('되돌리기'), () => V.undo()]); }
      const n = V.make(p, g.st.toObj()); fastAdd(p, n); }
    else if (t === 'text') { if (g.s?.r.length) textPop(p, g.s, e.clientX, e.clientY); else { clearLive(); if (!g.moved) { tap(g, e); } else if (p.n && !(p.text || []).some(r => r.s.trim())) toast($t('이 쪽에는 고를 수 있는 글자가 없습니다(스캔한 쪽). 형광펜으로 칠할 수 있습니다.')); } }
    else if (t === 'eraser') {
      clearLive(); const ops = []; for (const [id, q] of g.erased) if (q.b) ops.push({ p: q.p, id, b: q.b, a: null }); if (g.fresh) for (const [id, q] of g.fresh) if (q.p.objs.has(id)) ops.push({ p: q.p, id, b: null, a: q.o }); if (ops.length) V.apply(ops);
    } else if (t === 'music') { clearLive(); shown(g); if (g.mo && !g.moved) musicPop(p, g.mo.o, g.mo.i, e.clientX, e.clientY); else if (g.to) V.apply([g.mo ? { p, id: g.mo.o.id, b: g.mo.o, a: g.to } : (o => ({ p, id: o.id, b: null, a: o }))(V.make(p, g.to))]); }
    else if (t === 'lasso') { if (g.move) moveSel(g.dx || 0, g.dy || 0); else pickSel(p, g.poly); }
    else if (t === 'tape') { clearLive(); if (g.moved) Tape.put(g, locate(e.clientX, e.clientY, p)); }
    else if (t === 'grade') { if (!g.moved) Mark.tap(p, g.x, g.y); }
    else if (t === 'fold') { clearLive(); if (g.b && g.moved) V.fold(p, g.y, g.b.p, g.b.y); }
    else if (t === 'note' && !g.moved) { V.memoAt(p, clamp(g.x - 6, -V.ml, p.w + V.mr - 60), clamp(g.y - 8, 0, p.h - 30)); }
    else if (t === 'link' && !g.moved) { startLink(p, g.x, g.y); }
  }
  // 방금 쓴 획만 덧그려, 필기가 많은 쪽에서도 느려지지 않게 한다
  function fastAdd(p, n) {
    const q = Ink.pts(n).box; if (q[3] > p.h || q[1] < -4) return V.apply([{ p, id: n.id, b: null, a: n }]);
    p.dead.delete(n.id); p.objs.set(n.id, n); p.dirty.add(n.s); V.undoS.push([{ p, id: n.id, b: null, a: n }]); if (V.undoS.length > 200) V.undoS.shift(); V.redoS = [];
    if (p.ink) toned(p, () => eachSeg(p, p.ink.getContext('2d'), p.k, g => { over2(g, n); Ink.draw(g, n); }));
    save(); V.onchange?.('ink');
  }
  function restoreErase(g) { if (!g.erased.size) return; g.fresh?.forEach((q, id) => q.p.objs.delete(id)); g.erased.forEach((q, id) => { if (q.b) q.p.objs.set(id, q.b); }); [...new Set([...g.erased.values()].map(q => q.p))].forEach(redraw); }
  const shown = g => { if (V.hide) { V.hide = null; redraw(g.p); } };
  function cancel() { if (G) { clearTimeout(G.hold); restoreErase(G); shown(G); G = null; clearLive(); } }
  // 글자 도구로 톡 누르면 그 낱말을 고른다
  async function wordTap(g, e, mark) {
    const p = g.p; if (!p.n) return mark?.(); const it = V.it, R = await V.text(p.n).catch(() => []); await Promise.race([V.fine(p), sleep(1500)]); const s = wordAt(R, g.x, g.y); if (V.it !== it || G) return; if (!s) return mark?.();
    showSel(p, s, '#d9d9de'); textPop(p, s, e.clientX, e.clientY, mark);
  }
  function wordAt(R, x, y) {
    const n = nearest(R, x, y, true), W = c => !!c && /[\p{L}\p{N}'’\-‐]/u.test(c); if (!n) return null; let a = { ...n }, b = { ...n }; if (!W(R[n.i].s[n.c])) { if (!W(R[n.i].s[n.c - 1])) return null; b.c = a.c = n.c - 1; }
    const next = i => { const q = R[i], r = R[i + 1]; return r && !r.rot && !q.eol && Math.abs(r.y + r.h - q.y - q.h) < q.h * .3 && r.x - q.x - q.w < q.h * .12 && r.x > q.x; }; // 자간 때문에 한 낱말이 나뉜 PDF
    for (;;) { while (W(R[a.i].s[a.c - 1])) a.c--; if (a.c === 0 && a.i > 0 && next(a.i - 1) && W(R[a.i - 1].s.at(-1))) a = { i: a.i - 1, c: R[a.i - 1].s.length }; else break; }
    for (;;) { while (W(R[b.i].s[b.c])) b.c++; if (b.c === R[b.i].s.length && next(b.i) && W(R[b.i + 1].s[0])) b = { i: b.i + 1, c: 0 }; else break; }
    // 줄 끝에서 하이픈으로 잘린 낱말은 이어서 고른다
    const brk = i => { const q = R[i]; let j = i + 1; if (!q || !/[a-z][-‐]$/.test(q.s)) return -1; while (R[j] && !R[j].s.trim()) j++; return R[j] && /^[a-z]/.test(R[j].s) && R[j].y > q.y + q.h * .5 && R[j].y < q.y + q.h * 2.5 ? j : -1; };
    if (b.c === R[b.i].s.length) { const j = brk(b.i); if (j > 0) { b = { i: j, c: 0 }; while (W(R[j].s[b.c])) b.c++; } } else if (a.c === 0) { let j = a.i - 1; while (j > 0 && !R[j].s.trim()) j--; if (j >= 0 && brk(j) === a.i) { a = { i: j, c: R[j].s.length }; while (W(R[j].s[a.c - 1])) a.c--; } }
    const s = select(R, a, b); return s.r.length && /\p{L}/u.test(s.x) ? s : null;
  }
  V.wordAt = wordAt;
  // 담아 둔 자리(r)에 걸친 낱말들. 한 낱말이면 가운데, 여럿이면 양 끝에서 찾는다
  V.wordSpan = (R, r) => { const y = r[1] + r[3] / 2, one = wordAt(R, r[0] + r[2] / 2, y); if (one && one.r.length === 1 && one.r[0][2] > r[2] * .75) return one; const a = wordAt(R, r[0] + r[3] * .4, y), z = wordAt(R, r[0] + r[2] - r[3] * .4, y); if (!a || !z || a.r.length > 1 || z.r.length > 1) return null; const n = nearest(R, a.r[0][0] + .1, y, true), m = nearest(R, z.r[0][0] + z.r[0][2] - .1, y, true); return n && m ? select(R, n, m) : null; };
  function tap(g, e) {
    const texting = V.tool === 'text'; if (g.was) return; if (V.tool === 'grade') return Mark.tap(g.p, g.x, g.y); const im = V.tool !== 'music' && g.x > -V.ml && (g.act ? (o => o?.k === 'r' && o)(seek({ ...g }, Media.at)) : texting ? (o => o?.k === 'r' && o)(seek({ ...g }, Media.at)) : seek(g, Media.at)); if (im) return im.k === 'r' ? Cite.open(im.src.i, im.src) : Media.pick(g.p, im.id);
    const { p, x, y } = g; if (V.tool === 'music') { const m = seek(g, Music.find); return m ? musicPop(g.p, m.o, m.i, e.clientX, e.clientY) : Music.place(p, x, y); } // 쓰던 글 상자를 닫으려고 누른 것이다
    const w = Words.at(p, x, y), saved = m => { const s = { r: w.r, x: w.x }; showSel(p, s, '#d9d9de'); textPop(p, s, e.clientX, e.clientY, m, w); }; // 담은 단어도 처음과 같은 창을 연다
    const pick = texting && p.n && hasWords() && !V.pen.text.w; // 형광펜을 칠한 문장 안의 낱말도 고를 수 있게, 글자 도구에서는 낱말이 먼저다
    for (const o of [...p.objs.values()].reverse()) if ((o.t === 'm' || o.t === 'q') && o.r.some(q => x > q[0] - 2 && x < q[0] + q[2] + 2 && y > q[1] - 2 && y < q[1] + q[3] + 2)) { const m = () => markPop(p, o, e.clientX, e.clientY); return w ? saved(m) : pick && !Words.can(o.x) ? wordTap(g, e, m) : m(); }
    if (w) return saved();
    if (pick && (!p.text || nearest(p.text, x, y, true))) return wordTap(g, e);
    if (texting && p.n && hasWords() && !V.pen.text.w && x > 0 && x < p.w) return; // 고르는 동안에는 본문에 글 상자를 만들지 않는다
    if (p.txt && !g.act && x > 0 && x < p.w) { V.typed = true; return Sheet.type(p, e.clientY); }
    if (!g.act && V.tool === 'note') return V.memoAt(p, clamp(x - 6, -V.ml, p.w + V.mr - 60), clamp(y - 8, 0, p.h - 30)); if (!g.act && V.tool === 'link') return startLink(p, x, y); // 손가락으로 쓰기를 꺼도 메모와 연결은 놓을 수 있다
    if (texting) { V.typed = true; return Sheet.write(p, x, y); } // 펜슬을 쓰는 동안에도 글자 도구는 손가락으로 누를 수 있다
    if (V.it.turn) { const r = sc().getBoundingClientRect(), f = (e.clientX - r.left) / r.width; if (f > .7) V.turn(1); else if (f < .3) V.turn(-1); }
  }
  V.drawing = () => !!G?.act;
  V.turn = d => { if (!V.pages.length) return; if (V.solo) return Recall.turn(d); const w = V.page(where().p); let i = w.i + d; while (V.pages[i] && !V.pages[i].vh) i += d; const p = V.pages[i]; if (p) sc().scrollTop = Math.max(0, p.top - (p.hd || 0) * V.z - 4); };

  // 고른 글자에 할 일
  function pop(cx, cy, ...kids) { const e = $('#pop'); fill(e, kids); e.hidden = false; $('#toast').hidden = true; const r = $('#vwrap').getBoundingClientRect(), q = $('#panel').getBoundingClientRect(), W = q.width && q.left < r.right - 1 && q.left > r.left + 200 ? q.left - r.left : r.width; e.style.maxWidth = Math.min(440, W - 16) + 'px'; e.style.left = clamp(cx - r.left - e.offsetWidth / 2, 8, Math.max(8, W - e.offsetWidth - 8)) + 'px'; const y = cy - r.top; e.style.top = clamp(y + 22 + e.offsetHeight > r.height ? y - e.offsetHeight - 30 : y + 22, 8, r.height - e.offsetHeight - 8) + 'px'; }
  function hidePop() { const e = $('#pop'); if (e && !e.hidden) { e.hidden = true; clearLive(); } }
  V.hidePop = hidePop; V.pop = pop;
  const act = (label, f) => h('button', { type: 'button', onclick: () => { hidePop(); f(); } }, label);
  const mid = s => { const q = s.r[0]; return [V.mr || !V.ml ? q[0] + q[2] + 2 : q[0] - 2, q[1] + q[3] / 2]; };
  const hasWords = () => TYPES[V.it.kind].tabs.includes('word');
  /** 글을 고를 수 있는 PDF인지 */
  V.canPick = () => !!V.it?.hasPdf && hasWords();
  /** 고른 문장을 비교표의 어느 칸에 넣을지 고른다 */
  const toTable = (p, x, cx, cy) => V.it.kind === 'paper' && act($t('비교표에 넣기'), () => pop(cx, cy, h('p', { class: 'trout' }, h('b', {}, $t('어느 칸에 넣을까요?'))), h('div', { class: 'acts' }, Papers.fields().map(([k, n]) => act(n, () => Papers.put(V.it, k, x, p.key))))));
  // 밑줄은 볼펜의 빨강, 파랑, 초록
  const ULINES = [[PENS[1], $t('빨간색')], [PENS[2], $t('파란색')], [PENS[3], $t('초록색')]], uline = (c, n, on, f) => h('button', { type: 'button', class: 'uln', 'aria-label': n, 'aria-pressed': on, style: '--c:' + c, onclick: () => { hidePop(); f(); } }, $t('가'));
  function textPop(p, s, cx, cy, mark, w) {
    w ||= hasWords() && Words.at(p, s.r[0][0] + s.r[0][2] / 2, s.r[0][1] + s.r[0][3] / 2); if (w && w.x !== s.x) w = null; const know = hasWords() && Words.can(s.x) && Words.have(s.x), k = know || w;
    pop(cx, cy, k && (k.b || k.n > 1) && h('p', { class: 'trout' }, h('b', {}, k.f), k.b ? ' ' + k.b : '', k.n > 1 && h('i', { class: 'wn' }, $t('{0}번', k.n))), h('div', { class: 'sw' }, V.colors('marker').map(c => h('button', { type: 'button', 'aria-label': $t('형광 칠하기'), style: '--c:' + c, onclick: () => { hidePop(); V.add(p, { t: 'm', k: 'h', c, r: s.r, x: s.x }); } })), h('i', { class: 'ulg' }), ULINES.map(([c, n]) => uline(c, $t('{0} 밑줄 긋기', n), false, () => V.add(p, { t: 'm', k: 'u', c, r: s.r, x: s.x })))),
      actsOf(p, s, cx, cy, { mark, word: w ? [act($t('단어 보기'), () => Words.show()), act($t('또 모름'), () => Words.again(w.id)), act($t('단어 빼기'), () => Words.drop(w.id))] : null }));
  }
  /** 고른 글에 할 일. 차례는 어디서나 같다: 복사, 메모, 단어, 비교표, 연결, 목차, 번역, 사전 */
  function actsOf(p, s, cx, cy, { mark, word, del }) {
    const z = s.r.at(-1); return h('div', { class: 'acts' }, act($t('복사'), () => copyText(s.x)), act($t('메모'), () => V.memoAt(p, 0, s.r[0][1], { a: mid(s), q: s.x.slice(0, 220) })),
      word || hasWords() && Words.can(s.x) && act($t('단어 담기'), () => Words.add(p, s)), toTable(p, s.x, cx, cy), act($t('연결'), () => startLink(p, z[0] + z[2] + 2, z[1], s.x.slice(0, 20))), act($t('목차'), () => Toc.text(p, s)),
      Trans.on() && act($t('번역'), () => Trans.pop(p, s, cx, cy)), hasWords() && Words.can(s.x) && Words.dict(s.x), h('a', { href: Trans.google(s.x), target: '_blank', rel: 'noopener' }, $t('구글 번역')), mark && h('button', { type: 'button', onclick: mark }, $t('표시 고치기')), del);
  }
  V.pop = pop; V.mid = mid;
  function markPop(p, o, cx, cy) {
    pop(cx, cy, o.t === 'm' && o.k === 'h' ? h('div', { class: 'sw' }, V.colors('marker').map(c => h('button', { type: 'button', 'aria-label': $t('색 바꾸기'), style: '--c:' + c, onclick: () => { hidePop(); V.edit(p, o, { c }); } }))) : o.t === 'm' && o.k === 'u' ? h('div', { class: 'sw' }, ULINES.map(([c, n]) => uline(c, $t('{0} 밑줄로', n), c === o.c, () => V.edit(p, o, { c })))) : null,
      actsOf(p, o, cx, cy, { del: act($t('지우기'), () => V.remove(p, o)) }));
  }

  // 올가미
  function boxOf(os) { let b = [1e9, 1e9, -1e9, -1e9]; for (const o of os) { const q = o.t === 's' ? Ink.pts(o).box : o.t === 'g' ? Music.box(o) : 'nti'.includes(o.t) ? [o.x, o.y, o.x + o.w, o.y + (o.h || 30)] : [o.x, o.y, o.x + 14, o.y + 14]; b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; } return b; }
  function pickSel(p, poly) {
    clearLive(); if (!poly || poly.length < 4) return; const inn = (p, poly) => [...p.objs.values()].filter(o => o.t === 's' ? Ink.lassoed(o, poly) : o.t === 'g' ? (b => Ink.inside((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, poly))(Music.box(o)) : o.t === 'i' ? !p.txt && !o.lk && Ink.inside(o.x + o.w / 2, o.y + o.h / 2, poly) : o.t === 'n' ? Ink.inside(o.x + o.w / 2, o.y + 12, poly) : o.t === 't' ? Ink.inside(o.x + Math.min(o.w / 2, 40), o.y + (o.h || 24) / 2, poly) : o.t === 'k' && Ink.inside(o.x, o.y, poly)); let os = inn(p, poly); if (!os.length) for (const [q, x, y] of around(p, 0, 0).slice(1)) { const l = poly.map(a => [a[0] + x, a[1] + y]), r = inn(q, l); if (r.length) { p = q; poly = l; os = r; break; } } // 앞 쪽에서 넘어온 것
    const X = poly.map(q => q[0]), Y = poly.map(q => q[1]), b = [Math.max(-V.ml, Math.min(...X)), Math.max(0, Math.min(...Y)), Math.min(p.w + V.mr, Math.max(...X)), Math.min(p.h, Math.max(...Y))].map(v => +v.toFixed(1)), cap = p.n && V.pdf && b[2] - b[0] > 10 && b[3] - b[1] > 10 && b[2] > 0 && b[0] < p.w ? b : null; // 두른 네모를 캡처한다
    if (V.binding) { const id = V.binding, q = V.holds(id), l = os.filter(ties); V.binding = null; if (q && l.length) { V.tool = 'hand'; V.ontool?.(); return tie(q, q.objs.get(id), l.map(o => o.id), true); } return toast($t('묶을 글 상자나 손글씨가 없습니다')); }
    if (!os.length && !cap) return; V.sel = { p, ids: os.map(o => o.id), box: b, cap, poly }; drawSel(0, 0); selPop(); // 두른 모양은 그대로 둔다
  }
  const selObjs = () => V.sel.ids.map(i => V.sel.p.objs.get(i)).filter(Boolean);
  function drawSel(dx, dy) { const s = V.sel; hideOnly(); liveIn(s.p, s.box[1], g => { g.translate(dx, dy); if (dx || dy) { g.globalAlpha = .6; selObjs().forEach(o => o.t === 's' ? Ink.draw(g, o) : o.t === 'g' && Music.draw(g, o)); } g.globalAlpha = 1; g.strokeStyle = fg(s.p); g.lineWidth = 1.2 / V.z; g.setLineDash([5 / V.z, 4 / V.z]); if (s.poly) { g.beginPath(); s.poly.forEach(q => g.lineTo(q[0], q[1])); g.closePath(); g.stroke(); } else g.strokeRect(s.box[0], s.box[1], s.box[2] - s.box[0], s.box[3] - s.box[1]); }); }
  const hideOnly = () => { $('#pop').hidden = true; };
  function moveSel(dx, dy) { const p = V.sel.p; if (Math.hypot(dx, dy) > .5) { const os = selObjs(), ks = os.filter(o => o.t === 'k'), rest = os.filter(o => o.t !== 'k'), go = rest.map(o => ({ p, id: o.id, b: o, a: o.t === 's' ? { ...o, d: Ink.move(o, dx, dy) } : o.t === 'g' ? Music.shift(p, o, dx, dy) : { ...o, x: o.x + dx, y: V.reach(p, o.y + dy, 0, p.h - 5) } })), pins = ks.map(o => ({ p, o, q: p, x: o.x + dx, y: clamp(o.y + dy, 2, p.h - 2) })), ids = new Set(V.sel.ids), more = [...p.objs.values()].filter(o => o.t === 'k' && !ids.has(o.id)).map(k => [k, members(p, k)]).filter(([, l]) => l.length && l.every(m => ids.has(m.o.id))).flatMap(([k, l]) => haul(p, k, l, dx, dy).filter(x => !ids.has(x.id))); V.apply([...go, ...pinOps(pins), ...more]); const q = V.holds(V.sel.ids[0]); if (q) V.sel.p = q; V.sel.poly = null; V.sel.cap = null; V.sel.box = boxOf(selObjs()); } if (!selObjs().length) { V.sel = null; return clearLive(); } drawSel(0, 0); selPop(); }
  // 고른 것을 옆의 연결 표시에 묶는 단추. 이미 묶였으면 푼다
  function tieBtn(p, end) { const os = selObjs(), k = pinFor(p, os); if (!k) return null; const ids = os.filter(ties).map(o => o.id), cur = members(p, k).map(m => m.o.id), on = !ids.every(i => cur.includes(i)); return h('button', { type: 'button', onclick: end(() => tie(p, k, ids, on)) }, on ? $t('연결에 묶기') : $t('연결에서 풀기')); }
  function selPop() {
    const s = V.sel, p = s.p, [x, y] = screen(p, (s.box[0] + s.box[2]) / 2, clamp(s.box[3], 0, p.h)), end = f => () => { hideOnly(); f(); V.sel = null; clearLive(); };
    const cut = s.cap && [V.it.kind === 'exam' && h('button', { type: 'button', onclick: end(() => Wrong.send(p, s.cap)) }, $t('오답노트로')), h('button', { type: 'button', onclick: end(() => captureMemo(p, s.cap)) }, $t('메모에 붙이기')), h('button', { type: 'button', onclick: end(() => captureCopy(p, s.cap)) }, $t('캡처 복사'))]; if (!s.ids.length) return pop(x, y, h('div', { class: 'acts' }, cut));
    pop(x, y, h('div', { class: 'sw' }, V.colors('pen').map(c => h('button', { type: 'button', 'aria-label': $t('색 바꾸기'), style: '--c:' + c, onclick: end(() => V.apply(selObjs().filter(o => 'stg'.includes(o.t)).map(o => ({ p, id: o.id, b: o, a: { ...o, c } })))) }))),
      h('div', { class: 'acts' }, h('button', { type: 'button', onclick: end(() => V.apply(selObjs().map(o => { const n = V.make(p, { ...o, id: uid(), s: p.big, ...(o.t === 's' ? { d: Ink.move(o, 14, 14) } : o.t === 'g' ? { x: o.x + 14 } : { x: o.x + 14, y: o.y + 14 }) }); return { p, id: n.id, b: null, a: n }; }))) }, $t('복제')), cut, h('button', { type: 'button', onclick: end(() => startLink(p, s.box[2], s.box[1])) }, $t('연결')), tieBtn(p, end), Toc.can(selObjs()) && h('button', { type: 'button', onclick: () => { const os = selObjs(); end(() => Toc.pick(p, os))(); } }, $t('목차')), h('button', { type: 'button', onclick: end(() => V.apply(selObjs().map(o => ({ p, id: o.id, b: o, a: null })))) }, $t('지우기'))));
  }

  // ───────── 두 손가락: 확대·이동, 접기 도구에서는 꼬집어 접기, 톡 치면 되돌리기
  function tstart(e) {
    const mine = [...e.touches].filter(t => t.touchType !== 'stylus');
    if (e.target.closest('#doc')) return; if (mine.length < 2 && e.target.closest('textarea,.tx,.tbox,#tbar,.memo button,.pin,.crease,.refold,.pbox,.play,.pvid')) return;
    if (G?.pen || [...e.changedTouches].some(t => t.touchType === 'stylus')) { if (V.tool !== 'hand' || V.pending) e.preventDefault(); return; }
    if (mine.length === 2) { e.preventDefault(); cancel(); const [a, b] = mine; pinch = { d: gap(a, b), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, t: performance.now(), z: V.z, s: 1, sl: sc().scrollLeft, st: sc().scrollTop, a: locate(a.clientX, a.clientY), b: locate(b.clientX, b.clientY), fold: V.tool === 'fold' }; }
    else if (mine.length === 3 && pinch) { e.preventDefault(); pinch.three = true; }
    else if (mine.length === 1 && G?.act) e.preventDefault();
  }
  const gap = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  function tmove(e) {
    if (G?.act) e.preventDefault();
    if (!pinch || e.touches.length < 2) return; e.preventDefault(); const [a, b] = e.touches, d = gap(a, b), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2;
    if (Math.abs(d - pinch.d) > 16 || Math.hypot(x - pinch.x, y - pinch.y) > 14) pinch.moved = true;
    if (pinch.fold) { if (d < pinch.d * .6 && !pinch.done && pinch.d > 60) { pinch.done = true; V.fold(pinch.a.p, pinch.a.y, pinch.b.p, pinch.b.y); } return; }
    if (!pinch.moved) return;
    pinch.s = clamp(d / pinch.d, .15 / pinch.z, 5 / pinch.z); if (Math.abs(pinch.s - 1) < .04 && !pinch.zoomed) pinch.s = 1; else pinch.zoomed = true;
    const r = $('#content'), q = sc().getBoundingClientRect(); pinch.nx = x; pinch.ny = y; const ox = pinch.x - q.left + pinch.sl - V.x0, oy = pinch.y - q.top + pinch.st; r.style.transformOrigin = `${ox}px ${oy}px`; r.style.transform = `translate(${x - pinch.x}px,${y - pinch.y}px) scale(${pinch.s})`;
  }
  function tend(e) {
    if (V.typed) { V.typed = false; if (e.cancelable) e.preventDefault(); } // 막지 않으면 아이폰이 방금 놓은 커서를 도로 뺀다
    if (!pinch || e.touches.length) return; const p = pinch; pinch = null; touches.clear(); $('#content').style.transform = '';
    if (!p.moved) { if (performance.now() - p.t < 350) { const [on, s, f, m] = p.three ? [V.gest.redo, V.redoS, V.redo, $t('다시 했습니다')] : [V.gest.undo, V.undoS, V.undo, $t('되돌렸습니다')]; if (on) { const n = s.length; f(); toast(n ? m : p.three ? $t('다시 할 것이 없습니다') : $t('되돌릴 것이 없습니다')); } } return; }
    if (p.fold) return; const q = sc().getBoundingClientRect(); zoomAt(p.z * p.s, p.x, p.y, p.nx - q.left, p.ny - q.top, p);
  }
  function zoomAt(z, cx, cy, tx, ty, from) {
    if (!V.pages.length) return;
    const q = sc().getBoundingClientRect(); if (from) { sc().scrollLeft = from.sl; sc().scrollTop = from.st; }
    const at = locate(cx, cy), c = $('#content').getBoundingClientRect(), fx = (cx - c.left) / V.z; V.z = clamp(z, .15, 5); layout();
    sc().scrollLeft = V.x0 + fx * V.z - (tx ?? cx - q.left); sc().scrollTop = at.p.top + mapY(at.p, at.y) - (ty ?? cy - q.top); view();
  }
  V.zoom = f => { const q = sc().getBoundingClientRect(); zoomAt(V.z * f, q.left + q.width / 2, q.top + q.height / 3); };

  V.setMargin = (side, on, w) => { const at = where(), d = w || V.it[side + 'w'] || Math.round(wide() * .5); V[side] = V.it[side] = on ? d : 0; if (w) V.it[side + 'w'] = w; Store.putItem(V.it); refit(); layout(); goHome(); V.goto(at, false, true); V.ontool?.(); };
  // p 다음에 빈 쪽을 끼운다. 보던 자리는 그대로 둔다
  function insert1(p, o) {
    const id = uid(), b = { id, after: p.key, ...o }, i = (V.it.blanks ||= []).findIndex(x => x.after === p.key); i < 0 ? V.it.blanks.push(b) : V.it.blanks.splice(i, 0, b); if (V.it.order) V.it.order = V.pages.flatMap(q => q.key === p.key ? [q.key, 'b' + id] : [q.key]);
    Store.putItem(V.it); buildPages(V.sizes || []); layout(); V.onpage?.(); return V.page('b' + id);
  }
  V.insert = insert1;
  V.addBlank = (after, k) => {
    const ref = V.page(after) || V.pages[V.pages.length - 1] || { w: 595, h: 842, key: '' }, id = uid(); (V.it.blanks ||= []).push({ id, after: ref.key, w: ref.w, h: k === 'text' || ref.txt ? Sheet.basic(ref) : ref.h, ...(k === 'text' && { k }) }); // 같은 쪽 뒤에 여럿이면 최근 것이 바로 뒤에 오도록
    const b = V.it.blanks.pop(); const i = V.it.blanks.findIndex(x => x.after === ref.key); i < 0 ? V.it.blanks.push(b) : V.it.blanks.splice(i, 0, b);
    if (V.it.order) V.it.order = V.pages.flatMap(p => p.key === ref.key ? [p.key, 'b' + id] : [p.key]);
    Store.putItem(V.it); buildPages(V.sizes || []); layout(); V.goto({ p: 'b' + id, y: 0 }, false);
  };
  // 쪽 지우기: 이름만 적어 두고 화면과 PDF에서 뺀다. uncut으로 그대로 되살린다
  const recut = l => { const at = where(), i = at ? V.page(at.p)?.i || 0 : 0; flush(); if (l.length) V.it.cut = l; else delete V.it.cut; V.undoS = []; V.redoS = []; Store.putItem(V.it); buildPages(V.sizes || []); V.cur = V.page(V.cur?.key) || null; layout(); V.goto(at && V.page(at.p) ? at : { p: V.pages[Math.min(i, V.pages.length - 1)].key, y: 0 }, false, true); V.onpage?.(); V.onchange?.('obj'); Doc.changed(); };
  V.cut = keys => recut([...new Set([...V.it.cut || [], ...keys])]);
  V.uncut = keys => recut((V.it.cut || []).filter(k => !keys.includes(k)));
  /** 지운 쪽의 필기를 작은 그림에 쓰려고 읽어 온다 */
  V.fill = p => { if (!p.objs.size) for (const [k, d] of V.ann.docs) if (k.startsWith(`a~${p.key}~`)) for (const o of d.o || []) if (o.x !== 1) p.objs.set(o.id, o); };
  V.addPage = (p, k) => V.addBlank(p?.key || '', k);
  V.delBlank = key => { const p = V.page(key), b = V.it.blanks.find(x => 'b' + x.id === key), w = V.it.blanks.filter(x => x.after === key); w.forEach(x => { x.after = b.after; }); V.apply([...p.objs.values()].map(o => ({ p, id: o.id, b: o, a: null })), false); flush(); V.undoS = []; V.redoS = []; V.it.blanks = V.it.blanks.filter(x => x !== b); if (V.it.order) V.it.order = V.it.order.filter(k => k !== key); Store.putItem(V.it); buildPages(V.sizes || []); layout(); };

  async function thumb(it) {
    try { if (await Store.misc.get('misc', 'thumb|' + it.id)) return; await sleep(900); if (V.it !== it || !V.pdf) return; const pg = await V.pdf.getPage(1), v = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 460 / v.width }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; await Store.misc.set('misc', 'thumb|' + it.id, c.toDataURL('image/jpeg', .8)); } catch { /* 표지는 없어도 된다 */ }
  }
  V.reorder = keys => { const at = where(); if (keys.join() === V.natural.join()) delete V.it.order; else V.it.order = keys; Store.putItem(V.it); buildPages(V.sizes || []); layout(); if (at) V.goto(at, false, true); V.onpage?.(); Doc.changed(); };
  // 필기를 뺀 바탕: PDF, 오선, 쓴 글, 사진. (x, y)가 왼쪽 위에 오게 k배로 그린다
  V.ground = async (g, p, k, x = 0, y = 0) => {
    p = V.full(p);
    if (p.n && V.pdf) { const pg = await V.pdf.getPage(p.n); await pg.render({ canvasContext: g, viewport: pg.getViewport({ scale: k, offsetX: -x * k, offsetY: -y * k }) }).promise; }
    g.setTransform(k, 0, 0, k, -x * k, -y * k); if (!p.n && !p.txt && V.it.paper === 'staff') { g.fillStyle = '#8e8e93'; for (let q = 30; q + 28 < p.h; q += 74) for (let i = 0; i < 5; i++) g.fillRect(0, q + i * 7, p.w, .7); } if (p.q) Wrong.paint(g, p.q); Sheet.paint(g, p); await Media.paint(g, p);
  };
  // 쪽 순서 창의 작은 그림: 본문과 필기
  V.mini = async (p, w) => {
    const c = document.createElement('canvas'), k = w / p.w, hd = Song.head(p); p = V.full(p); c.width = w; c.height = Math.round((p.h + hd) * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await V.ground(g, V.page(p.key) || p, k, 0, -hd); for (const o of p.objs.values()) if (o.t === 's') { g.globalCompositeOperation = o.k === 'h' ? 'multiply' : 'source-over'; Ink.draw(g, o); } else if (o.t === 'g') { g.globalCompositeOperation = 'source-over'; Music.draw(g, o); } else if (o.t === 'n') { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#e5e5ea'; g.fillRect(o.x, o.y, o.w, 30); } g.globalCompositeOperation = 'source-over'; await Song.paint(g, p); return c;
  };
  // 견주어 볼 때의 쪽 그림: 형광펜, 메모, 여백에 쓴 것까지 모두. 접혀 있어도 다 나온다
  V.picture = async (p, w) => {
    const f = V.full(p), l = [...f.objs.values()], b = o => o.t === 's' ? Ink.pts(o).box : o.t === 'n' ? [o.x, o.y, o.x + o.w, o.y + 30] : o.x != null && o.w ? [o.x, o.y ?? 0, o.x + o.w, 0] : null, bs = l.map(b).filter(Boolean), x0 = Math.max(-V.ml, Math.min(0, ...bs.map(q => q[0] - 6))), x1 = Math.min(p.w + V.mr, Math.max(p.w, ...bs.map(q => q[2] + 6)));
    const c = document.createElement('canvas'), k = w / (x1 - x0), g = c.getContext('2d'); c.width = w; c.height = Math.round(p.h * k); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await V.ground(g, p, k, x0, 0);
    g.globalCompositeOperation = 'multiply'; marks(g, f); g.globalCompositeOperation = 'source-over'; await Song.paint(g, p); g.textBaseline = 'top'; g.textAlign = 'left';
    for (const o of l) if (o.t === 'n') { // 메모: 글을 폭에 맞춰 나눠 적는다
      g.font = `500 10px ${FONT}`; const W = o.w - 14, t = []; for (const ln of String(o.v || '').split('\n')) { let q = ''; for (const ch of ln) { if (g.measureText(q + ch).width > W) { t.push(q); q = ''; } q += ch; } t.push(q); }
      const im = await V.images(o), hs = im.map(m => W * m.height / m.width + 5), H = 12 + t.length * 14 + hs.reduce((a, v) => a + v, 0); g.fillStyle = '#fff'; g.fillRect(o.x, o.y, o.w, H); g.strokeStyle = '#c7c7cc'; g.lineWidth = .8; g.strokeRect(o.x, o.y, o.w, H); let y = o.y + 7; im.forEach((m, i) => { g.drawImage(m, o.x + 7, y, W, hs[i] - 5); y += hs[i]; }); g.fillStyle = '#000'; for (const q of t) { g.fillText(q, o.x + 7, y); y += 14; }
    }
    return c;
  };
  V.pageImage = async n => { const pg = await V.pdf.getPage(n), v = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 1500 / Math.max(v.width, v.height) }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); c.width = 0; return b; };
  V.all = (...t) => V.pages.flatMap(p => [...p.objs.values()].filter(o => t.includes(o.t)).map(o => ({ p, o, y: o.r ? o.r[0][1] : o.a ? o.a[1] : o.y ?? o.y0 }))).sort((a, b) => a.p.i - b.p.i || a.y - b.y);

  V.init = () => {
    const s = sc(); s.addEventListener('pointerdown', down); s.addEventListener('pointermove', move); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
    s.addEventListener('touchstart', tstart, { passive: false }); s.addEventListener('touchmove', tmove, { passive: false }); s.addEventListener('touchend', tend); s.addEventListener('touchcancel', tend);
    ['gesturestart', 'gesturechange'].forEach(n => s.addEventListener(n, e => e.preventDefault())); s.addEventListener('contextmenu', e => { if (!e.target.closest('textarea')) e.preventDefault(); }); s.addEventListener('dragstart', e => e.preventDefault());
    s.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(V.z * Math.exp(-e.deltaY / 220), e.clientX, e.clientY); } }, { passive: false });
    let posT; s.addEventListener('scroll', () => { view(); V.onview?.(); hidePop(); if (V.sel) { V.sel = null; clearLive(); } clearTimeout(posT); posT = setTimeout(() => { const w = where(); if (V.it && w) pref.set('at', { i: V.it.id, ...w }); }, 400); }, { passive: true });
    let sw = 0; new ResizeObserver(() => { if (!V.it || !s.clientWidth || sw === s.clientWidth) return; sw = s.clientWidth; clearTimeout(V.rt); V.rt = setTimeout(() => V.it && V.fit(), 120); }).observe(s);
    ['pagehide', 'visibilitychange'].forEach(n => (n === 'pagehide' ? window : document).addEventListener(n, () => { document.activeElement?.blur?.(); flush(); }));
  };
})();
