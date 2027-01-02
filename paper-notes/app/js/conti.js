'use strict';
// 콘티: 모아 둔 곡(reper.js)을 골라 순서를 정하고, 키와 송폼이 적힌 PDF 한 부로 만든다.
// 콘티 하나가 저장소의 물건 하나다: { kind: 'conti', t 이름, d 날짜, l: [{ id, g 곡, key?, f? }] }. key와 f는 이 콘티에서만 바꾼 것이다. 예전 콘티에는 g 대신 i 자료와 s 악보가 있다.
const Conti = (() => {
  const all = () => [...Store.items.values()].filter(c => c.kind === 'conti' && !c.del).sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.at - a.at), day = d => d ? `${+d.slice(5, 7)}/${+d.slice(8)}` : '';
  function see(e) { if (e.g) { const g = Reper.get(e.g); return g ? { g, s: { id: '' }, name: Reper.name(g), key: e.key ?? g.key ?? '', f: e.f || g.f || [], own: e.key != null || !!e.f } : { gone: 1, name: e.n || $t('지워진 곡'), key: '', f: [] }; } const it = Store.items.get(e.i); if (!it || it.del) return { gone: 1, name: e.n || $t('지워진 악보'), key: '', f: [] }; const s = Song.list(it).find(x => x.id === e.s) || Song.list(it)[0] || { id: '' }; return { it, s, name: s.id ? Song.name(it, s) : titleOf(it), key: e.key ?? s.key ?? '', f: e.f || s.f || [], own: e.key != null || !!e.f }; }
  const last = (g, but) => { const c = all().find(c => c.id !== but && c.l.some(e => e.g === g.id)); return c ? $t('최근 {0} {1}', day(c.d), see(c.l.find(e => e.g === g.id)).key).trim() : ''; };
  const text = c => [`${c.t || $t('콘티')}${c.d ? ` (${c.d})` : ''}`, '', ...c.l.map((e, i) => { const q = see(e); return `${i + 1}. ${q.name}${q.key ? ` (${q.key})` : ''}${q.f.length ? '\n   ' + Song.flow(q.f) : ''}`; })].join('\n');

  // 악보 화면 위쪽의 콘티 줄
  const bar = () => { const l = all(); return h('section', { class: 'ctbar' }, h('h2', { class: 'gh' }, $t('콘티'), l.length > 0 && h('small', {}, l.length)), h('div', { class: 'ctl' }, h('button', { type: 'button', class: 'ctn new', onclick: () => make([]) }, icon('plus'), h('b', {}, $t('새 콘티'))), l.slice(0, 30).map(c => h('button', { type: 'button', class: 'ctn', onclick: () => edit(c) }, h('small', {}, day(c.d) || $t('날짜 없음')), h('b', {}, c.t || $t('콘티')), h('small', {}, $t('{0}곡 {1}', c.l.length, [...new Set(c.l.map(e => see(e).key).filter(Boolean))].join(' '))))))); };
  const entry = g => ({ id: uid(), g: g.id, n: Reper.name(g) });
  const room = go => Pro.ok('conti', all().length) || void Pro.open('conti', go);
  /** 악보 노트에서 만들면 그 노트의 악보가 곡으로 담긴다 */
  async function make(items) {
    if (!room(() => make(items))) return; const l = []; try { for (const it of items) l.push(...(await Reper.auto(it)).map(entry)); } catch (e) { console.warn(e); return toast(e?.message || $t('쪽을 불러오지 못했습니다')); } const c = { id: uid(), kind: 'conti', at: Date.now(), t: '', d: today(), l }; Store.putItem(c); edit(c);
  }

  function edit(c0) {
    let c = structuredClone(c0); const save = ch => { c = { ...c, ...ch }; Store.putItem(c); }, box = h('div', { class: 'olist2' }), redo = ch => { save(ch); draw(); };
    const draw = () => { fill(box, !c.l.length && h('p', { class: 'empty' }, $t('아래 ‘곡 넣기’에서 모아 둔 곡을 고르세요.')), c.l.map((e, i) => { const q = see(e); return h('div', { class: 'cr2' }, h('button', { type: 'button', class: 'ib grip', 'aria-label': $t('{0} 끌어서 옮기기', q.name) }, icon('grip')), h('b', {}, i + 1), h('button', { type: 'button', class: 'crn', disabled: q.gone, onclick: () => only(e) }, h('span', {}, q.name, q.key && h('i', { class: 'kp' }, q.key), q.own && h('small', { class: 'own' }, $t('이 콘티만'))), h('small', {}, q.gone ? $t('서재에서 지워졌습니다') : Song.flow(q.f) || $t('송폼 없음'))),
        ibtn($t('{0} 더 보기', q.name), 'more', ev => menu(ev.currentTarget, [i > 0 && { label: $t('위로'), do: () => move(i, i - 1) }, i < c.l.length - 1 && { label: $t('아래로'), do: () => move(i, i + 1) }, !q.gone && { label: $t('키·송폼 바꾸기'), do: () => only(e) }, q.own && { label: $t('곡에 적힌 대로'), do: () => redo({ l: c.l.map(x => { if (x !== e) return x; const { key, f, ...r } = x; return r; }) }) }, !q.gone && (q.g ? { label: $t('곡 열기'), do: () => { m.done(); Reper.edit(q.g); } } : { label: $t('악보 열기'), do: () => { m.done(); App.open(q.it); } }), '-', { label: $t('콘티에서 빼기'), do: () => redo({ l: c.l.filter(x => x !== e) }) }]), 'tiny')); })); $$('footer .need', m).forEach(b => { b.disabled = !c.l.some(e => !see(e).gone); }); };
    const move = (a, b) => { const l = [...c.l]; l.splice(b, 0, ...l.splice(a, 1)); redo({ l }); };
    // 이번 콘티에서만 키와 송폼을 바꾼다. 원래 악보에 적힌 것은 그대로다
    function only(e) { const q = see(e); let s = { ...q.s, key: q.key, f: structuredClone(q.f) }; const d = editDlg(q.name, [h('p', { class: 'dim only' }, $t('여기서 바꾸면 이 콘티에만 적용됩니다.')), Song.editor(s, n => { s = n; d.touch(); }, { name: q.name })], () => redo({ l: c.l.map(x => x.id === e.id ? { ...x, key: s.key, f: s.f, ...(s.t && { n: s.t }) } : x) })); }
    const t = h('input', { id: 'ctt', value: c.t, placeholder: $t('이름 (예: 주일 2부)'), 'aria-label': $t('콘티 이름'), onchange: e => save({ t: e.target.value.trim() }) }), d = h('input', { type: 'date', id: 'ctd', value: c.d, 'aria-label': $t('날짜'), onchange: e => save({ d: e.target.value }) });
    const m = modal($t('콘티'), [h('div', { class: 'cth' }, t, d), box, h('div', { class: 'link' }, btn($t('곡 넣기'), () => pick(c, l => redo({ l: [...c.l, ...l] })), '', 'plus'))], [ibtn($t('콘티 더 보기'), 'more', e => menu(e.currentTarget, [{ label: $t('똑같이 하나 더 만들기'), do: function twin() { if (!room(twin)) return; m.done(); const n = { ...structuredClone(c), id: uid(), at: Date.now(), d: today(), t: c.t }; delete n.u; Store.putItem(n); edit(n); toast($t('복사했습니다. 날짜와 곡을 고치세요.')); } }, '-', { label: $t('콘티 지우기'), do: async () => { if (!await ask($t('콘티를 지울까요?'), $t('모아 둔 곡은 그대로 있습니다.'), $t('지우기'), true)) return; Store.putItem({ id: c.id, del: 1, u: c.u }); c = null; m.done(); } }]), 'cmo'), h('button', { type: 'button', class: 'btn need', onclick: () => copyText(text(c)) }, h('span', {}, $t('순서 복사'))), h('button', { type: 'button', class: 'btn primary need', onclick: e => out(c, e.currentTarget) }, h('span', {}, window.nativeNote ? $t('PDF 공유') : $t('PDF 저장')))], () => Lib.render());
    m.classList.add('tall', 'conti'); dragSort(box, move); draw(); if (!c.l.length) pick(c, l => redo({ l }));
  }
  // 모아 둔 곡에서 고르기. 키로 거르고, 언제 어떤 키로 했는지 함께 보인다
  function pick(c, done) {
    const on = [], q = h('input', { type: 'search', id: 'ctq', placeholder: $t('곡 이름으로 찾기') }), ks = h('div', { class: 'chips' }), box = h('div', { class: 'clist' }); let key = '';
    const draw = () => { const l = Reper.all(), keys = [...new Set(l.map(x => x.key).filter(Boolean))].sort(); q.hidden = !l.length; fill(ks, keys.length > 1 && [['', $t('모든 키')], ...keys.map(k => [k, k])].map(([k, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': k === key, onclick: () => { key = k; draw(); } }, n))); const w = q.value.trim().toLowerCase(), a = l.filter(x => (!key || x.key === key) && Reper.name(x).toLowerCase().includes(w));
      fill(box, !a.length && h('p', { class: 'empty' }, l.length ? $t('맞는 곡이 없습니다') : $t('아직 저장한 곡이 없습니다. 새 곡을 만들거나, 악보 노트의 ‘넣기’에서 ‘곡에 넣기’를 누르세요.')), a.map(x => { const n = on.indexOf(x.id); return h('button', { type: 'button', class: 'orow', 'aria-pressed': n >= 0, onclick: () => { n < 0 ? on.push(x.id) : on.splice(n, 1); draw(); } }, h('b', { class: 'num' }, n >= 0 ? n + 1 : ''), h('span', {}, h('b', {}, Reper.name(x), x.key && h('i', { class: 'kp' }, x.key)), h('small', {}, [x.l?.length ? $t('악보 {0}장', x.l.length) : $t('악보 없음'), Song.flow(x.f), last(x, c.id)].filter(Boolean).join(' · ')))); })); const b = $('footer .primary', m); b.disabled = !on.length; b.lastChild.textContent = on.length ? $t('{0}곡 넣기', on.length) : $t('곡 넣기'); };
    q.oninput = draw; const m = modal($t('곡 고르기'), [q, ks, box], [btn($t('새 곡'), () => Reper.edit(null, s => { on.push(s.id); draw(); })), btn($t('곡 넣기'), () => { m.done(); done(on.map(Reper.get).filter(Boolean).map(entry)); }, 'primary')]); m.classList.add('tall'); draw();
  }

  async function out(c, b) {
    b.disabled = true; try { const r = await pdf(c, (n, k) => toast($t('PDF를 만드는 중 ({0}/{1})', n, k))); $('#toast').hidden = true; await Exp.save(`${Exp.safe([c.d, c.t || $t('콘티')].filter(Boolean).join(' '))}.pdf`, new Blob([r.bytes], { type: 'application/pdf' })).then(() => { if (r.miss.length) toast($t('악보를 다 넣지 못한 곡: {0}', [...new Set(r.miss)].join(', '))); }, () => {}); }
    catch (e) { console.error(e); toast(/encrypt/i.test(e?.message || '') ? $t('암호로 보호된 악보가 있어 만들 수 없습니다') : $t('PDF를 만들지 못했습니다: {0}', e?.message || '')); } finally { b.disabled = false; }
  }
  /** 빌려 온 노트의 쪽들을 doc에 이어 붙인다. s는 키와 송폼을 적을 악보 */
  async function lay(doc, src, it, s, l) {
    const uniq = [...new Set(l.map(x => x.p))], one = await PDFLib.PDFDocument.load(await Exp.annotated(src, uniq, it, true));
    for (const { p, o } of l) { const i = uniq.indexOf(p); if (!o || p.n) { const [g] = await doc.copyPages(one, [i]); doc.addPage(g); continue; } // 사진 악보는 그 부분만 오려 A4에 가득 놓는다. 쪽 위의 띠에 적힌 키와 송폼도 함께 오린다
      const t = s && Song.tags(p).find(t => t.s.id === s.id && Song.home(t.s).o === o), x0 = Math.min(o.x, t ? t.x : o.x), y0 = Math.max(-Song.head(p), Math.min(o.y, t ? t.y - 2 : o.y)), x1 = Math.max(o.x + o.w, t ? t.x + t.w : 0), y1 = Math.max(o.y + o.h, t ? t.y + t.h : 0), g = one.getPage(i), em = await doc.embedPage(g, { left: x0, right: x1, bottom: p.h - y1, top: p.h - y0 }), w = x1 - x0, H = y1 - y0, land = w > H * 1.15, W = land ? 842 : 595, Q = land ? 595 : 842, z = Math.min((W - 28) / w, (Q - 28) / H); doc.addPage([W, Q]).drawPage(em, { x: (W - w * z) / 2, y: Q - 14 - H * z, width: w * z, height: H * z }); }
  }
  /** 곡 하나. 악보가 있으면 차례대로 넣고 첫 장 위에 키와 송폼을 적는다. 없으면 송폼을 크게 적은 한 쪽이 된다 */
  async function song(doc, q, miss) {
    await document.fonts?.ready; const l = q.g.l || [], n0 = doc.getPageCount(), runs = []; for (const x of l) { const u = runs.at(-1); if (u && x.i && u[0].i === x.i) u.push(x); else runs.push([x]); } let first = true, docs = null, bad = false;
    for (const r of runs) {
      if (r[0].im) { docs ||= await Store.readAnn(q.g.id); const u = Media.src(r[0].im, docs); if (!u) { bad = true; continue; } const im = await doc.embedJpg(u), land = im.width > im.height * 1.15, W = land ? 842 : 595, Q = land ? 595 : 842, t = first && Song.art({ key: q.key, f: q.f }, W - 28), top = t ? t.h + 8 : 0, z = Math.min((W - 28) / im.width, (Q - 28 - top) / im.height), g = doc.addPage([W, Q]); if (t) g.drawImage(await doc.embedPng(t.url), { x: 14, y: Q - 14 - t.h, width: t.w, height: t.h }); g.drawImage(im, { x: (W - im.width * z) / 2, y: Q - 14 - top - im.height * z, width: im.width * z, height: im.height * z }); first = false; continue; }
      const n = Store.items.get(r[0].i); if (!n || n.del) { bad = true; continue; } const it = { ...n };
      await V.lend(it, async src => {
        if (it.hasPdf && !src) { bad = true; return; } const at = r.map(x => ({ p: V.page(x.p), o: x.o })).map(x => ({ p: x.p, o: x.o && x.p?.objs.get(x.o) || null, id: x.o })).filter(x => x.p && (!x.id || x.o)); if (at.length < r.length) bad = true; if (!at.length) return;
        // 노트에 이미 적힌 키와 송폼은 이 콘티의 것으로 바꿔 적는다
        const here = Song.list(it).filter(x => { const u = Song.home(x); return at.some(a => a.p === u.p && (a.o || null) === (u.o || null)); }), own = first && (q.key || q.f.length) ? { ...(here.find(x => { const u = Song.home(x); return u.p === at[0].p && (u.o || null) === at[0].o; }) || {}), id: 'own', key: q.key, f: q.f, at: [[at[0].p.key, at[0].o?.id || '']] } : null; it.songs = [...Song.list(it).filter(x => !here.includes(x)), ...(own ? [own] : [])]; await lay(doc, src, it, own, at); first = false;
      });
    }
    if (bad) miss.push(q.name); if (doc.getPageCount() > n0) return; const c = Reper.sheet({ ...q.g, key: q.key, f: q.f }), im = await doc.embedPng(await (await new Promise(ok => c.toBlob(ok, 'image/png'))).arrayBuffer()); c.width = 0; doc.addPage([595, 842]).drawImage(im, { x: 0, y: 0, width: 595, height: 842 });
  }
  /** 곡 순서대로 이어 붙인 PDF. 필기와 음표, 키와 송폼이 들어간다 */
  async function pdf(c, say) {
    const doc = await PDFLib.PDFDocument.create(), miss = []; let k = 0; for (const e of c.l) {
      const q = see(e); say?.(++k, c.l.length); if (q.gone) { miss.push(q.name); continue; } if (q.g) { await song(doc, q, miss); continue; } const s = q.s.id ? { ...q.s, key: q.key, f: q.f } : q.key || q.f.length ? { id: 'own', key: q.key, f: q.f } : null, it = { ...q.it, songs: s ? [...Song.list(q.it).filter(x => x.id !== s.id), s] : [] };
      await V.lend(it, async src => { if (it.hasPdf && !src) return miss.push(q.name); const l = s ? Song.pages(it, s) : V.pages.map(p => ({ p, o: null })); if (!l.length) return miss.push(q.name); await lay(doc, src, it, s, l); });
    }
    if (!doc.getPageCount()) throw new Error($t('넣을 수 있는 쪽이 없습니다')); return { bytes: await doc.save(), miss, pages: doc.getPageCount() };
  }
  return { all, bar, make, edit, pdf, text, see };
})();
