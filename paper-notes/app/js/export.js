'use strict';
// 내보내기: 필기가 들어간 PDF, EndNote(RIS), BibTeX, 정리 노트, 전체 백업
const Zip = (() => {
  const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = u => { let c = ~0; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const rec = (...a) => { const b = new Uint8Array(a.reduce((s, [w]) => s + w, 0)), d = new DataView(b.buffer); let p = 0; for (const [w, v] of a) { w === 4 ? d.setUint32(p, v, true) : d.setUint16(p, v, true); p += w; } return b; };
  async function pack(files) {
    const out = [], dir = []; let at = 0, dl = 0;
    for (const [name, blob] of files) {
      const n = new TextEncoder().encode(name), c = crc(new Uint8Array(await blob.arrayBuffer())), z = blob.size, m = [[2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, z], [4, z], [2, n.length], [2, 0]];
      dir.push(rec([4, 0x02014b50], [2, 20], [2, 20], ...m, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), n); dl += 46 + n.length;
      out.push(rec([4, 0x04034b50], [2, 20], ...m), n, blob); at += 30 + n.length + z; if (at > 4e9) throw Object.assign(new Error($t('PDF가 모두 4GB를 넘어 한 파일에 담을 수 없습니다.')), { code: 'zip' });
    }
    return new Blob([...out, ...dir, rec([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dl], [4, at], [2, 0])], { type: 'application/zip' });
  }
  // 이름 → 그 파일을 꺼내는 함수. 큰 파일을 한꺼번에 읽지 않는다
  async function open(f) {
    const bad = () => new Error($t('파일이 깨졌거나 {0}에서 만든 백업이 아닙니다.', APPNAME)), view = async (a, b) => new DataView(await f.slice(a, b).arrayBuffer()), base = Math.max(0, f.size - 65557), e = await view(base, f.size); let p = e.byteLength - 22; while (p >= 0 && e.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) throw bad();
    const n = e.getUint16(p + 10, true), at = e.getUint32(p + 16, true), d = await view(at, at + e.getUint32(p + 12, true)), m = new Map(); let q = 0;
    for (let i = 0; i < n; i++) {
      if (d.getUint32(q, true) !== 0x02014b50 || d.getUint16(q + 10, true)) throw bad(); const z = d.getUint32(q + 20, true), k = d.getUint16(q + 28, true), h0 = d.getUint32(q + 42, true), name = new TextDecoder().decode(new Uint8Array(d.buffer, q + 46, k)), l = await view(h0, h0 + 30), s = h0 + 30 + l.getUint16(26, true) + l.getUint16(28, true);
      m.set(name, () => f.slice(s, s + z)); q += 46 + k + d.getUint16(q + 30, true) + d.getUint16(q + 32, true);
    }
    return m;
  }
  return { pack, open, crc };
})();
const Exp = (() => {
  let dl = null;
  const safe = s => s.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 80) || APPNAME;
  async function save(filename, data) {
    if (!dl) { if (typeof data === 'string') return copyText(data); return toast($t('이 화면에서는 파일로 저장할 수 없습니다')); }
    try { await dl.save({ filename, data }); } catch (e) { if (e?.code !== 'declined') toast(e?.code === 'host_unavailable' ? $t('이 앱에서는 파일을 저장할 수 없습니다. 브라우저에서 열어 주세요.') : $t('저장하지 못했습니다: {0}', e?.message || e?.code || '')); throw e; }
  }
  // 정리 칸에 적은 내용을 EndNote의 노트 칸으로 함께 보낸다
  async function withNotes(i) {
    const L = fieldsOf(i).filter(([k]) => i.f?.[k]).map(([k, n]) => `[${n}] ${Blocks.clean(i.f[k]).replace(/\n+/g, ' / ')}`); L.unshift(...propsOf(i).filter(([k]) => ptext(i, k)).map(([k, n]) => `[${n}] ${ptext(i, k)}`)); if (i.st) L.unshift($t('[상태] {0}', $t(i.st)));
    for (const [k, d] of [...await Store.readAnn(i.id)].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))) if (k.startsWith('a~') && !isCut(i, k)) for (const o of d.o) if (o.t === 'q' && !o.x1 && o.r) L.push($t('[옮길 문장, {0}쪽] {1}{2}', i.first ? +i.first + +k.split('~')[1].slice(1) - 1 : k.split('~')[1].slice(1), o.x, o.v ? ' → ' + o.v : ''));
    return { ...i.bib, title: titleOf(i), keywords: [...new Set([...(i.bib?.keywords || []), ...(i.topics || [])])], notes: L.join('\n') };
  }
  async function refs(list, name) {
    const fmt = f => async () => { try { if (f === 'ris') await save(safe(name) + '.txt', '\uFEFF' + Bib.toRIS(list)); else await save(safe(name) + ' bibtex.txt', Bib.toBibTeX(list)); m.done(); } catch { /* 안내는 위에서 했다 */ } };
    const m = modal($t('문헌 {0}개 내보내기', list.length), h('div', { class: 'steps' }, h('p', {}, $t('EndNote에서 여는 법')), h('ol', {}, h('li', {}, $t('저장한 .txt 파일을 EndNote가 있는 컴퓨터로 옮깁니다.')), h('li', {}, $t('File ▸ Import ▸ File을 엽니다.')), h('li', {}, $t('Import Option은 Reference Manager (RIS), Text Translation은 Unicode (UTF-8)로 고릅니다.'))), h('p', { class: 'dim' }, $t('정리 칸의 내용은 Notes에, 주제는 Keywords에 들어갑니다.'))), [btn($t('RIS 글 복사'), () => copyText(Bib.toRIS(list))), btn('BibTeX', fmt('bib')), btn($t('EndNote용 RIS 저장'), fmt('ris'), 'primary')]);
  }
  async function library(items) { if (!items.length) return toast($t('내보낼 문헌이 없습니다')); refs(await Promise.all(items.map(withNotes)), items.length === 1 ? titleOf(items[0]) : $t('{0} 문헌 {1}', APPNAME, today())); }

  function notesText(i, quotes, memos, rf, wrote = []) {
    const b = i.bib || {}, T = TYPES[i.kind]; const L = ['# ' + titleOf(i), '', [(b.authors || []).join('; '), b.year, b.journal, b.volume && b.volume + (b.issue ? `(${b.issue})` : ''), b.pages].filter(Boolean).join(', '), b.doi ? 'https://doi.org/' + b.doi : '', '', $t('- 종류: {0}', T.name), $t('- 상태: {0}', $t(i.st)), ...propsOf(i).filter(([k]) => ptext(i, k)).map(([k, n]) => `- ${n}: ${ptext(i, k)}`), i.topics?.length ? $t('- 주제: {0}', i.topics.join(', ')) : '', i.kind === 'score' && Song.text(i) ? $t('- 키와 송폼:\n  - {0}', Song.text(i)) : '', ''];
    if (i.kind === 'exam') L.push(...Exam.text(i));
    for (const [k, n, , start] of fieldsOf(i)) L.push('## ' + n, '', ...Proto.texts4(i, k).flatMap(([t, s]) => [`(${t})`, '', Blocks.clean(s), '']), Blocks.clean(i.f?.[k], start) || $t('(비어 있음)'), '');
    if (wrote.length) L.push($t('## 노트에 쓴 글'), '', ...wrote.flatMap(([n, t]) => [`(${n})`, '', t, '']));
    if (quotes.length) L.push($t('## 옮길 문장'), '', ...quotes.map(q => $t('> {0}\n>\n> {1}쪽{2}\n', q.o.x, V.label(q.p.key), q.o.v ? '\n\n' + q.o.v : '')));
    const ws = Words.cards().filter(c => c.all.some(w => w.i === i.id)).reverse(); if (ws.length) L.push($t('## 단어'), '', ...ws.map(w => `- ${w.f}${w.n > 1 ? $t(' ({0}번)', w.n) : ''}${w.b ? ': ' + w.b : ''}${w.s ? `\n  - ${w.s}` : ''}`), '');
    if (memos.length) L.push($t('## 메모'), '', ...memos.map(q => `- (${V.label(q.p.key)}${q.p.n ? $t('쪽') : ''}) ${q.o.q ? `“${q.o.q}” ` : ''}${q.o.im ? $t('[캡처] ') : ''}${(q.o.v || '').replace(/\n/g, ' ')}`), '');
    if (rf.length) L.push($t('## 참고문헌'), '', ...rf.map(r => `${r.n}. ${r.x}`), '');
    return L.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
  }
  const notes = () => save($t('{0} 정리.md', safe(titleOf(V.it))), notesText(V.it, V.all('q'), V.all('n'), V.ann.docs.get('refs')?.v || [], V.pages.map(p => [V.name(p), Sheet.text(p)]).filter(x => x[1]))).catch(() => {});

  // ── 필기한 PDF
  function card(text, quote, w, bg, bold, ims = []) {
    const S = bold ? 10.5 : memoPt(), Q = S * .8, LS = S * 1.42, LQ = Q * 1.35, K = ims.length ? 6 : 3, IH = m => (w - 12) * m.height / m.width, c = document.createElement('canvas'), g = c.getContext('2d'), F = s => `${s}px ${FONT}`, wrap = (t, f, W) => { g.font = f; const out = []; for (const para of t.split('\n')) { let l = ''; for (const ch of para) { if (g.measureText(l + ch).width > W) { const sp = l.lastIndexOf(' '); if (sp > l.length * .5 && ch !== ' ') { out.push(l.slice(0, sp)); l = l.slice(sp + 1) + ch; } else { out.push(l); l = ch === ' ' ? '' : ch; } } else l += ch; } out.push(l); } return out; };
    const q = quote ? wrap(quote, F(Q), w - 18) : [], t = text ? wrap(text, F(S), w - 12) : [], H = 8 + q.length * LQ + (q.length ? 4 : 0) + ims.reduce((a, m) => a + IH(m) + 4, 0) + t.length * LS + 4; c.width = w * K; c.height = Math.ceil(H * K); g.scale(K, K); g.fillStyle = bg; g.fillRect(0, 0, w, H); g.textBaseline = 'top'; let y = 6;
    if (bg === '#ffffff') { g.strokeStyle = '#c7c7cc'; g.lineWidth = .6; g.strokeRect(.3, .3, w - .6, H - .6); } if (q.length) { g.fillStyle = '#000'; g.fillRect(6, y, 1.5, q.length * LQ); g.font = F(Q); g.fillStyle = '#555'; q.forEach(l => { g.fillText(l, 12, y + 1); y += LQ; }); y += 4; } for (const m of ims) { g.drawImage(m, 6, y, w - 12, IH(m)); y += IH(m) + 4; } g.font = F(S); g.fillStyle = bold ? '#fff' : '#1b1b1f'; t.forEach(l => { g.fillText(l, 6, y + 1); y += LS; });
    return { url: c.toDataURL('image/png'), w, h: H };
  }
  const inv = m => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  async function annotated(src, pages, it, part, docs = !part && Doc.on(it)) {
    const P = PDFLib, doc = src ? await P.PDFDocument.load(src.slice(0), { updateMetadata: false }) : await P.PDFDocument.create(), pj = src ? await V.loadPDF(src) : null;
    if (src) {
      const orig = doc.getPages(); pages.forEach(p => { p._pg = p.n ? orig[p.n - 1] : null; });
      if (it.order || part || it.cut?.length) { // 쪽 순서를 바꿨으면 원본 쪽을 모두 떼어 새 순서로 붙인다. 묶음에서 물려받던 값은 쪽에 직접 적어 둔다
        for (const g of orig) for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) { const n = P.PDFName.of(k), v = g.node.getInheritableAttribute(n); if (v) g.node.set(n, v); }
        while (doc.getPageCount()) doc.removePage(doc.getPageCount() - 1); pages.filter(p => p.n).forEach(p => doc.addPage(p._pg));
      }
    }
    pages.forEach((p, i) => { if (!p.n) p._pg = doc.insertPage(i, [p.w, p.h]); });
    const N = P.PDFNumber.of, op = (n, ...a) => P.PDFOperator.of(n, a.map(v => typeof v === 'number' ? N(+v.toFixed(3)) : v)), O = P.PDFOperatorNames;
    const mul = doc.context.register(doc.context.obj({ Type: 'ExtGState', BM: 'Multiply' })), tm = new Map(), box = new Map();
    const kept = new Map(), each = pages.flatMap(p => { const l = Sheet.cuts(p); return l.map(([y0, y1], i) => ({ p, y0, y1, i, n: l.length })); });
    for (const { p: p0, y0, y1, i: part1, n: parts } of each) { // 길어진 글 노트는 보통 쪽 크기로 나누고, 다음 쪽으로 넘어간 것은 양쪽에 이어 그린다
      const p = V.full(p0), os = [...p.objs.values()], pg = part1 ? doc.insertPage(doc.getPages().indexOf(p0._pg) + part1, [p.w, p.h]) : p._pg, cut = parts > 1, hd = cut ? 0 : Song.head(p0); let a = V.ml, b = V.mr;
      for (const o of os) { const q = o.t === 's' ? Ink.pts(o).box : o.t === 'g' ? Music.box(o) : 'nti'.includes(o.t) ? [o.x, 0, o.x + o.w] : null; if (q) { if (q[0] < 0) a = Math.max(a, -q[0] + 8); if (q[2] > p.w) b = Math.max(b, q[2] - p.w + 8); } }
      const t = p.n ? (await pj.getPage(p.n)).getViewport({ scale: 1 }).transform : [1, 0, 0, -1, 0, p.h], m = inv(t), pt = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; if (!part1) tm.set(p.key, { pg, pt }); const T = cut ? y0 - (part1 ? 30 : 0) : -hd, B = cut ? T + Sheet.basic(p) : p.h;
      const c1 = pt(-a, T), c2 = pt(p.w + b, B), X = Math.min(c1[0], c2[0]), Y = Math.min(c1[1], c2[1]), W = Math.abs(c1[0] - c2[0]), H = Math.abs(c1[1] - c2[1]); pg.setMediaBox(X, Y, W, H); pg.setCropBox(X, Y, W, H);
      const L = [op('q'), op('cm', ...m), ...(cut ? [op('re', -a, y0, a + p.w + b, y1 - y0), op('W'), op('n')] : [])], fillC = c => op('rg', ...rgb(c)), rect = (x, y, w, h) => { L.push(op('re', x, y, w, h), op('f')); };
      const ruled = (x, w) => { if (w <= 0) return; L.push(op('rg', 1, 1, 1)); rect(x, 0, w, p.h); const k = it.paper || 'line'; if (k === 'none') return; L.push(op('RG', .84, .84, .86), op('w', .5)); const gp = it.gap || 1, sq = 16.5 * gp, ln = (x1, y1, x2, y2) => L.push(op('m', x1, y1), op('l', x2, y2), op('S')); if (k === 'line') for (let y = 33 * gp; y < p.h; y += 22 * gp) ln(x, y, x + w, y); else if (k === 'staff') for (let y = 30; y + 28 < p.h; y += 74) for (let i = 0; i < 5; i++) ln(x, y + i * 7, x + w, y + i * 7); else if (k === 'grid') { for (let y = 0; y < p.h; y += sq) ln(x, y, x + w, y); for (let q = x; q <= x + w; q += sq) ln(q, 0, q, p.h); } else { L.push(op('rg', .7, .7, .73)); for (let y = sq / 2; y < p.h; y += sq) for (let q = x + sq / 2; q < x + w; q += sq) rect(q, y, .9, .9); } };
      ruled(-a, a); ruled(p.w, b); if (!p.n && !p.txt && !p.q) ruled(0, p.w); if (p.txt || p.q) { L.push(op('rg', 1, 1, 1)); rect(0, 0, p.w, p.h); }
      const img = async (cd, x, y) => { let e = kept.get(cd.url); if (!e) kept.set(cd.url, e = await (cd.url.startsWith('data:image/jpeg') ? doc.embedJpg(cd.url) : doc.embedPng(cd.url))); const name = pg.node.newXObject('YBI', e.ref); L.push(op('q'), op('cm', cd.w, 0, 0, -cd.h, x, y + cd.h), op('Do', name), op('Q')); };
      if (p.q) await img(Wrong.image(p.q), 0, 0);
      if (Sheet.has(p, 'b')) await img(await Sheet.image(p, 0, 0, 'b'), 0, 0);
      for (const o of os) if (o.t === 'i') { const u = await Media.card(o); if (!u) continue; await img({ url: u, w: o.w, h: o.h }, o.x, o.y); if (o.k === 'y') { const A = pt(o.x, o.y), B = pt(o.x + o.w, o.y + o.h); pg.node.addAnnot(doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1])], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: P.PDFString.of(Media.link(o)) } }))); } }
      const gs = os.some(o => o.k === 'h') && pg.node.newExtGState('YB', mul); // 화면처럼 그은 순서대로 쌓는다
      function stroke(o) {
        const q = Ink.pts(o).p; L.push(op('RG', ...rgb(o.c)), op('J', 1), op('j', 1)); if (q.length === 1) { L.push(op('w', Ink.width(o.k, o.w, q[0][2])), op('m', q[0][0], q[0][1]), op('l', q[0][0] + .01, q[0][1]), op('S')); return; }
        const W = i => +(Math.round(Ink.width(o.k, o.w, (q[i - 1][2] + q[i][2]) / 2) * 8) / 8 || .12).toFixed(3); let cw = W(1), mx = q[0][0], my = q[0][1]; L.push(op('w', cw), op('m', mx, my));
        for (let i = 1; i < q.length; i++) { const w = W(i), A = q[i - 1], B = q[i], end = i === q.length - 1, nx = end ? B[0] : (A[0] + B[0]) / 2, ny = end ? B[1] : (A[1] + B[1]) / 2; if (w !== cw) { L.push(op('S'), op('w', w), op('m', mx, my)); cw = w; } L.push(op('c', mx + (A[0] - mx) * 2 / 3, my + (A[1] - my) * 2 / 3, nx + (A[0] - nx) * 2 / 3, ny + (A[1] - ny) * 2 / 3, nx, ny)); mx = nx; my = ny; } L.push(op('S'));
      }
      for (const o of os) { if (o.t === 'm' && o.k === 'h') L.push(op('q'), op('gs', gs), fillC(o.c), ...o.r.map(r => op('re', ...r)), op('f'), op('Q')); else if (o.t === 's' && o.k === 'h') { L.push(op('q'), op('gs', gs)); stroke(o); L.push(op('Q')); } else if (o.t === 'm' && o.k === 'u') { L.push(fillC(o.c)); o.r.forEach(r => rect(r[0], r[1] + r[3] - .4, r[2], 1.3)); } else if (o.t === 'q') { L.push(fillC('#000000')); const s = o.r[0], e = o.r[o.r.length - 1]; rect(s[0] - 2, s[1] - 1.5, 1.3, 9); rect(s[0] - 2, s[1] - 1.5, 6, 1.3); rect(e[0] + e[2] + 1, e[1] + e[3] - 7, 1.3, 9); rect(e[0] + e[2] - 4, e[1] + e[3] + .8, 6, 1.3); } else if (o.t === 's' && o.k !== 'h') stroke(o); else if (o.t === 'g') { L.push(fillC(o.c)); Music.trace(o, (c, ...n) => L.push(op(c, ...n))); } else if (o.t === 'n' && o.a) L.push(op('RG', .69, .69, .71), op('w', .7), op('m', ...o.a), op('l', o.x > o.a[0] ? o.x : o.x + o.w, o.y + 9), op('S')); }
      if (Sheet.has(p, 't')) await img(await Sheet.image(p, a, b, 't'), -a, 0);
      for (const o of os) if (o.t === 'n') await img(card(o.v || '', o.q, o.w, o.c, false, await V.images(o)), o.x, o.y); else if (o.t === 'k') { const cd = card((o.ret ? '← ' : '→ ') + (o.v || ''), '', Math.min(150, 26 + (o.v || '').length * 9), '#000000', true); await img(cd, o.x, o.y); box.set(o, [pg, pt(o.x, o.y), pt(o.x + cd.w, o.y + cd.h)]); }
      for (const t of cut && part1 ? [] : Song.tags(p0)) await img(t, t.x, t.y);
      L.push(op('Q')); pg.pushOperators(...L);
    }
    for (const [o, [pg, u, v]] of box) { const d = o.to.i === it.id && tm.get(o.to.p); if (!d) continue; pg.node.addAnnot(doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [Math.min(u[0], v[0]), Math.min(u[1], v[1]), Math.max(u[0], v[0]), Math.max(u[1], v[1])], Border: [0, 0, 0], Dest: [d.pg.ref, 'XYZ', null, d.pt(0, Math.max(0, o.to.y - 40))[1], null] }))); }
    pj?.destroy(); pages.forEach(p => delete p._pg); if (docs) await docPages(doc); return doc.save();
  }
  // 정리 페이지를 PDF의 맨 앞에 넣는다
  async function docPages(doc) { let n = 0; for (const c of await Doc.paint()) { const im = await doc.embedPng(c.toDataURL('image/png')); doc.insertPage(n++, [595, 842]).drawImage(im, { x: 0, y: 0, width: 595, height: 842 }); c.width = 0; } }
  const PDF = b => new Blob([b], { type: 'application/pdf' });
  /** 고른 페이지를 내보낸다. page: 'cur' 지금 페이지, 'all' 모두, 없으면 노트는 빼고. doc: 정리 페이지. fmt: 'pdf' | 'jpg' */
  async function out({ page = 'all', doc = Doc.on(V.it), fmt = 'pdf' } = {}) {
    const it = V.it, t = safe(titleOf(it)), some = Array.isArray(page), one = page === 'cur', name = !page ? $t('{0} 정리', t) : one || some && page.length === 1 ? t + ' ' + safe(V.name(one ? V.cur : page[0])) : $t('{0} 필기', t); toast(fmt === 'jpg' ? $t('JPG를 만드는 중') : $t('PDF를 만드는 중')); V.flush();
    try {
      let b; if (!page) { const d = await PDFLib.PDFDocument.create(); await docPages(d); b = await d.save(); }
      else { const src = it.hasPdf ? await Store.getPDF(it) : null; if (it.hasPdf && !src) return toast($t('원본 PDF가 이 기기에 없습니다')); b = await annotated(src, some ? page : one ? [V.cur] : V.pages, it, one || some, doc); }
      if (fmt !== 'jpg') return await save(name + '.pdf', PDF(b));
      const l = await jpgs(b, name); if (l.length === 1) await save(l[0][0], l[0][1]); else if (dl?.saveAll) await dl.saveAll(l.map(([filename, data]) => ({ filename, data }))); else await save(name + '.zip', await Zip.pack(l));
    } catch (e) { if (/encrypt/i.test(e?.message || '')) toast($t('암호로 보호된 PDF라 필기를 넣어 내보낼 수 없습니다')); else if (!e?.code) { console.error(e); toast($t('내보내지 못했습니다: {0}', e?.message || '')); } }
  }
  // 만든 PDF를 한 쪽씩 그림으로 바꾼다. 아이폰의 캔버스 한도(1,600만 화소) 안에서 또렷하게
  async function jpgs(b, name) {
    const d = await V.loadPDF(b), n = d.numPages, out = [];
    try {
      for (let i = 1; i <= n; i++) {
        if (n > 1) toast($t('JPG를 만드는 중 ({0}/{1})', i, n)); const g = await d.getPage(i), u = g.getViewport({ scale: 1 }), c = document.createElement('canvas'), v = g.getViewport({ scale: Math.min(3, 4000 / Math.max(u.width, u.height), Math.sqrt(12e6 / (u.width * u.height))) });
        c.width = Math.round(v.width); c.height = Math.round(v.height); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await g.render({ canvasContext: x, viewport: v }).promise;
        const j = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)); c.width = c.height = 0; g.cleanup(); if (!j) throw new Error($t('그림이 너무 큽니다')); out.push([n > 1 ? `${name} ${String(i).padStart(String(n).length, '0')}.jpg` : name + '.jpg', j]);
      }
    } finally { d.destroy(); }
    return out;
  }
  const pdf = () => out();
  async function original() { const b = await Store.getPDF(V.it).catch(() => null); b ? save(safe(titleOf(V.it)) + '.pdf', new Blob([b], { type: 'application/pdf' })).catch(() => {}) : toast($t('원본 PDF가 이 기기에 없습니다')); }

  // ── 백업: 서지·정리·필기는 json 하나. PDF까지 담으면 그 json과 원본을 zip으로 묶는다(이미 압축된 파일이라 그대로 담는다)
  // 확장자는 이 앱의 것(.mynotes)이다. 아이폰과 아이패드에서는 파일을 누르면 이 앱이 열린다
  const EXT = window.nativeNote ? '.mynotes' : '.zip'; // 브라우저에서는 정해진 확장자만 저장할 수 있다. 안은 같아서 서로 불러온다
  /** only가 있으면 그 노트만 담는다. 함께 쓰는 단어, 묶음, 카테고리도 들어간다 */
  async function backup(full, only) {
    const ids = only && new Set(only.map(i => i.id)), mine = i => !ids || ids.has(i.id) || i.kind === 'word' && ids.has(i.i) || i.kind === 'cat' && only.some(o => o.kind === i.id);
    const o = { app: 'yeobaek', v: 1, at: today(), items: [...Store.items.values()].filter(i => !i.del && mine(i)), ann: {} }; for (const i of o.items) if (i.kind === 'song' || !Store.SIDE.includes(i.kind)) o.ann[i.id] = Object.fromEntries(await Store.readAnn(i.id));
    const name = only ? safe(titleOf(only[0])) : $t('{0} 백업 {1}', APPNAME, today()), text = JSON.stringify(o); if (!full) return Zip.pack([['backup.json', new Blob([text])]]).then(b => save(name + EXT, b)).catch(e => { if (e?.code === 'zip') toast(e.message); });
    const list = o.items.filter(i => i.hasPdf), files = [['backup.json', new Blob([text])]]; let miss = 0;
    for (const [n, i] of list.entries()) { toast($t('PDF를 모으는 중 ({0}/{1})', n + 1, list.length)); const b = await Store.getPDF(i).catch(() => null); if (b) files.push([`pdf/${i.id}.pdf`, new Blob([b])]); else miss++; }
    $('#toast').hidden = true; for (const i of o.items) for (const m of i.media || []) { const b = await Store.getMedia(i, m.f).catch(() => null); if (b) files.push([`media/${m.f}`, b]); else miss++; }
    try { await save(name + EXT, await Zip.pack(files)); if (miss) modal($t('파일 일부가 빠졌습니다'), h('p', {}, $t('원본이 이 기기에 없는 PDF와 동영상 {0}개는 담지 못했습니다. 그 자료의 필기와 정리는 들어 있습니다.', miss))); } catch (e) { if (e?.code === 'zip') toast(e.message); }
  }
  async function restoreZip(f) {
    const m = await Zip.open(f), j = m.get('backup.json'); if (!j) throw new Error($t('{0}에서 만든 백업이 아닙니다.', APPNAME));
    await restore(JSON.parse(await j().text())); const list = [...m.keys()].filter(k => k.startsWith('pdf/')); let n = 0;
    for (const k of list) { const it = Store.items.get(k.slice(4, -4)); if (!it || it.del || await Store.getPDF(it).catch(() => null)) continue; toast($t('PDF를 넣는 중 ({0}/{1})', ++n, list.length)); await Store.putPDF(it, await m.get(k)().arrayBuffer()); }
    for (const it of Store.live()) for (const q of it.media || []) { const f = m.get('media/' + q.f); if (f && !await Store.misc.get('blobs', q.f).catch(() => null)) await Store.putMedia(it, q.f, await f(), q.m); }
    toast($t('백업을 불러왔습니다{0}', n ? $t('. PDF {0}개도 넣었습니다', n) : ''));
  }
  // 설정의 '백업' 하나에 저장과 불러오기를 함께 둔다
  function backupDlg(pick, papers) {
    const m = modal($t('백업'), h('div', { class: 'steps' }, Cloud.view(() => m.done()), h('h3', {}, $t('파일로 저장')), h('p', { class: 'dim' }, $t('모든 노트를 {0} 파일 하나로 저장합니다. 앱을 지웠다 다시 깔아도 이 파일을 불러오면 필기, 정리 페이지, 단어까지 그대로 이어서 고칠 수 있습니다.', EXT)), h('div', { class: 'link' }, btn($t('PDF·동영상까지 담아 저장'), () => { m.done(); backup(true); }, 'primary'), btn($t('PDF 없이 저장'), () => { m.done(); backup(); })),
      h('h3', {}, $t('불러오기')), h('p', { class: 'dim' }, $t('저장해 둔 백업 파일을 고르면 지금 자료와 합칩니다. 같은 자료는 더 최근 것이 남습니다.')), btn($t('백업 불러오기'), () => { m.done(); pick(); }),
      papers && [h('h3', {}, $t('EndNote로 보내기')), h('p', { class: 'dim' }, $t('지금 목록에 보이는 논문의 서지를 EndNote용 파일로 저장합니다. 주제를 골라 두면 그 논문만 들어갑니다.')), btn($t('EndNote로 보내기'), () => { m.done(); papers(); })]));
  }
  // 읽기 화면의 내보내기: 어떤 페이지를, 어떤 형식으로. 글·원본·서지는 아래에 따로 둔다
  let fmt = 'pdf';
  function share(list) {
    const it = V.it, D = !!Doc.on(it), box = h('div', { class: 'steps' }); let page = list || (V.pages.length ? 'all' : ''), doc = list ? false : D;
    const chip = (n, sub, on, f) => h('button', { type: 'button', class: 'chip', 'aria-pressed': on, onclick: () => { f(); draw(); } }, n, sub && h('small', {}, ' ' + sub));
    const go = btn($t('내보내기'), async () => { go.disabled = true; if (fmt === 'pdf') await Pro.ad('show'); if (!m.isConnected) return; m.done(); out({ page, doc, fmt }); }, 'primary');
    const draw = () => {
      go.disabled = !page && !doc; fill(box, h('h3', {}, $t('페이지')), h('div', { class: 'chips' }, list && chip(list.length === 1 ? V.name(list[0]) : $t('고른 쪽'), list.length > 1 ? $t('{0}쪽 고름', list.length) : '', page === list, () => { page = page === list ? '' : list; }), !list && V.cur && chip($t('현재 페이지'), V.name(V.cur), page === 'cur', () => { page = page === 'cur' ? '' : 'cur'; }), V.pages.length > 0 && chip($t('전체 페이지'), $t('{0}쪽', V.pages.length), page === 'all', () => { page = page === 'all' ? '' : 'all'; }), D && chip($t('정리 페이지'), '', doc, () => { doc = !doc; })),
        h('h3', {}, $t('형식')), segs([['pdf', 'PDF'], ['jpg', 'JPG']], fmt, v => { fmt = v; draw(); }, $t('형식')), !list && [h('h3', {}, $t('다른 파일')), h('div', { class: 'opts' }, rest)]);
    };
    const rest = [[$t('나의 노트 파일 저장'), $t('다시 불러와 필기까지 이어서 고칠 수 있는 {0} 파일입니다', EXT), () => { Doc.flush(); Panel.flush(); backup(true, [it]); }], [$t('정리 노트 저장 (글)'), $t('정리 칸, 단어, 메모를 글로 모읍니다'), notes], it.hasPdf && [$t('원본 PDF 저장'), $t('필기가 없는 처음 파일입니다'), original], TYPES[it.kind].cite && [$t('EndNote로 내보내기'), $t('서지와 정리 내용을 EndNote용 파일로 만듭니다'), () => library([it])]].filter(Boolean).map(([t, d, f]) => h('button', { type: 'button', class: 'orow', onclick: () => { m.done(); f(); } }, h('span', {}, h('b', {}, t), h('small', {}, d)), icon('chev')));
    draw(); const m = modal($t('내보내기'), box, [go]); Pro.ad('load').then(r => { if (r?.set && m.isConnected) go.before(btn($t('광고 설정'), () => Pro.ad('set'))); }); // 유럽처럼 광고 동의를 다시 고를 수 있어야 하는 곳에서만
  }
  async function restore(o, quiet) { let n = 0; for (const i of o.items || []) { const c = Store.items.get(i.id); if (!c || c.del || (i.u || 0) > (c.u || 0)) { const { asset, ...r } = i; Store.putItem(c && !c.del ? { ...i, u: c.u } : { ...r, ...(asset ? { asset } : {}) }); if (!Store.SIDE.includes(i.kind)) n++; } for (const [k, v] of Object.entries(o.ann?.[i.id] || {})) await Store.writeAnn(i.id, k, v); } if (!quiet) toast($t('백업에서 자료 {0}개를 되살렸습니다', n)); return n; }
  return { init: async () => { dl = await window.claude?.use?.('downloads').catch(() => null) ?? null; }, save, safe, refs, library, notes, pdf, out, original, annotated, backup, backupDlg, share, restore, restoreZip, notesText, withNotes };
})();

// 아이폰 앱의 iCloud 자동 백업. 쓰는 일은 앱(Cloud.swift)이 앱을 나갈 때마다 하고, 여기서는 보여 주고 되살린다
const Cloud = (() => {
  const ask = (act, v) => window.nativeNote?.cloud?.(act, v), nap = t => new Promise(r => setTimeout(r, t));
  const when = t => new Date(t).toLocaleString(document.documentElement.lang || undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const word = s => s.busy ? $t('백업하는 중') : s.why === 'account' ? $t('설정 앱에서 iCloud Drive를 켜 주세요') : s.up === 'full' ? $t('iCloud 저장 공간이 부족합니다') : s.why ? $t('백업하지 못했습니다: {0}', s.why) : !s.at ? $t('앱을 나갈 때 저절로 백업합니다') : s.up === 'wait' ? $t('{0} · iCloud로 올리는 중', when(s.at)) : $t('마지막 백업 {0}', when(s.at));
  let working = 0;
  function view(close) {
    if (!window.nativeNote?.cloud) return null; const box = h('div', { class: 'cloud' }); let was = '', last = {};
    const draw = s => {
      s = last = s.busy ? { ...last, ...s } : s;
      const k = JSON.stringify(s); if (k === was) return; was = k; if (s.none) return fill(box);
      const act = async (a, v) => { try { draw(await ask(a, v)); } catch (e) { toast($t('백업하지 못했습니다: {0}', e?.message || e)); } };
      fill(box, toggle($t('iCloud 자동 백업'), s.on, () => act('on', { on: !s.on }), s.on ? word(s) : $t('꺼져 있습니다')), s.on && s.why !== 'account' && h('div', { class: 'link' }, btn($t('지금 백업'), () => act('save'))),
        (s.list?.length || s.more) && h('h3', {}, $t('iCloud에 있는 백업')), s.more && h('p', { class: 'dim' }, $t('iCloud에서 찾는 중')), (s.list || []).map(b => h('div', { class: 'cbk' }, h('span', {}, h('b', {}, when(b.at)), h('small', {}, [b.own ? $t('이 기기') : b.name, $t('자료 {0}개', b.n)].join(' · '))), btn($t('되살리기'), () => { close(); back(b); }), (!b.own || !s.on) && ibtn($t('백업 지우기'), 'x', () => { const q = modal($t('이 백업을 지울까요?'), h('p', {}, $t('{0}의 백업이 iCloud에서 지워지고 되돌릴 수 없습니다. 이 기기의 자료는 그대로입니다.', when(b.at))), [btn($t('취소'), () => q.done()), btn($t('지우기'), () => { q.done(); act('drop', { id: b.id }); }, 'primary')]); }))));
    };
    (async () => { for (let i = 0; i === 0 || box.isConnected; i++) { try { draw(await ask('state')); } catch { return fill(box); } await nap(i < 20 ? 1000 : 4000); } })(); return box;
  }
  // iCloud에만 있는 파일은 먼저 내려받는다. 3분 동안 아무것도 오지 않으면 그만둔다
  async function get(act, v) { for (let k = 0; k < 180; k++) { const r = await ask(act, v); if (!r?.wait) return r; await nap(1000); } return { none: 1 }; }
  async function back(b) {
    if (working) return; working = 1;
    try {
      toast($t('iCloud에서 받는 중')); const r = await get('open', { id: b.id }); if (!r.data) throw new Error($t('iCloud에서 받지 못했습니다. 인터넷을 확인하고 다시 해 주세요.')); const raw = JSON.parse(r.data), o = { items: Object.values(raw.items).map(x => JSON.parse(x)).filter(i => !i.del), ann: {} };
      for (const [k, v] of Object.entries(raw.ann)) { const [i, ...q] = k.split('|'); (o.ann[i] ||= {})[q.join('|')] = JSON.parse(v); } const n = await Exp.restore(o, 1);
      const want = o.items.flatMap(i => [i.hasPdf && i.id, ...(i.media || []).map(m => m.f)]).filter(Boolean); let miss = 0, d = 0;
      for (const k of want) { toast($t('PDF와 동영상을 받는 중 ({0}/{1})', ++d, want.length)); if (!(await get('file', { id: b.id, key: k })).ok) miss++; }
      Lib.render?.(); if (miss) modal($t('파일 일부를 받지 못했습니다'), h('p', {}, $t('PDF와 동영상 {0}개가 아직 iCloud에서 오지 않았습니다. 잠시 뒤 되살리기를 다시 누르면 빠진 것만 받습니다.', miss))); else toast($t('백업에서 자료 {0}개를 되살렸습니다', n));
    } catch (e) { modal($t('되살리지 못했습니다'), h('p', {}, e?.message || String(e))); } finally { working = 0; }
  }
  return { view, back };
})();
