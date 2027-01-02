'use strict';
// 논문 비교표와, 주제별로 모은 옮길 문장
const Papers = (() => {
  const topics = l => [...new Set(l.flatMap(i => i.topics || []))].sort((a, b) => a.localeCompare(b, LOC)), src = i => [Bib.byline(i.bib), i.bib?.year].filter(Boolean).join(', ') || titleOf(i);
  const pickT = (l, cur, f) => { const T = topics(l); return T.length > 0 && h('div', { class: 'chips ptop' }, [['', $t('모두')], ...T.map(t => [t, t])].map(([v, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': v === cur, onclick: () => f(v) }, n))); };

  // ───────── 비교표: 논문이 줄, 정리 칸이 열이다. 칸을 누르면 그 자리에서 고친다
  function table(list, topic = '') {
    const Q = '_q', F = [[Q, $t('발췌')], ...fields().map(([k, n]) => [k, n])], ex = new Map(); let busy = true, tell = null; let off = pref.get('cmpoff', []), out = new Set(), few = null; const box = h('div', { class: 'cmp' });
    const cols = () => F.filter(([k]) => !off.includes(k)), pool = () => list.filter(i => !topic || i.topics?.includes(topic)), show = () => pool().filter(i => Pro.full() ? !out.has(i.id) : (few ||= new Set(pool().slice(0, Pro.FREE.cmp).map(i => i.id))).has(i.id));
    // 무료로는 세 편까지: 어느 논문을 비교할지 고른다
    function choose() {
      const l = pool(), on = new Set(show().map(i => i.id)), box = h('div', { class: 'clist' }), draw2 = () => fill(box, l.map(i => h('button', { type: 'button', class: 'orow', 'aria-pressed': on.has(i.id), onclick: () => { if (on.has(i.id)) on.delete(i.id); else if (Pro.ok('cmp', on.size)) on.add(i.id); else return Pro.open('cmp', () => { d.done(); draw(); }); draw2(); } }, h('span', {}, h('b', {}, titleOf(i)), h('small', {}, src(i))), icon(on.has(i.id) ? 'check2' : 'plus'))));
      draw2(); const d = modal($t('비교할 논문'), box, [btn($t('비교하기'), () => { few = on; d.done(); draw(); }, 'primary')]); d.classList.add('tall');
    }
    function edit(i, [k, n]) {
      let v = i.f?.[k] || ''; const host = h('div', { class: 'cmpe' }), write = () => fill(host, Blocks.edit({ value: v, ph: $t('글을 쓰세요'), on: x => { v = x; d.touch(); } })), list = h('div', { class: 'exl' });
      const paint = tell = () => { const a = ex.get(i.id) || []; fill(list, KIND.map((n, g) => { const l = a.filter(q => q.g === g); return l.length > 0 && h('section', {}, h('h3', {}, n), l.map(q => { const on = v.includes(said(i, q)); return h('button', { type: 'button', class: 'orow', 'aria-pressed': on, onclick: () => { if (on) return; document.activeElement?.blur?.(); v = v.trim() ? v + '\n' + said(i, q) : said(i, q); write(); d.touch(); paint(); } }, h('span', {}, h('b', {}, q.x), h('small', {}, [$t('{0}쪽', label(i, q.p)), q.v].filter(Boolean).join(' · '))), icon(on ? 'check2' : 'plus')); })); }), !a.length && h('p', { class: 'empty' }, busy ? $t('발췌를 찾는 중') : $t('이 논문에서 고른 문장이 없습니다. 논문에서 글자 도구로 문장을 끌어 고르면 여기에 나옵니다.'))); };
      write(); const d = editDlg(n, [h('p', { class: 'dim' }, titleOf(i)), host, h('h3', { class: 'exh' }, $t('발췌에서 넣기')), list], () => { (i.f ||= {})[k] = v; Store.putItem(i); draw(); }, () => { tell = null; }); paint();
    }
    const text = (i, k) => k === Q ? (ex.get(i.id) || []).map(q => said(i, q)).join('\n') : Blocks.clean(i.f?.[k] || '');
    // 발췌 칸: 문장을 누르면 어느 칸에 넣을지 고른다
    const cellQ = i => { const a = ex.get(i.id) || []; return h('div', { class: 'cmpq' }, a.map(q => h('button', { type: 'button', 'aria-haspopup': 'true', onclick: e => menu(e.currentTarget, [...fields().map(([k, n]) => ({ label: $t('‘{0}’에 넣기', n), do: () => { if (put(i, k, q.x, q.p)) draw(); } })), '-', { label: $t('인용으로 복사'), do: () => copyText(cited({ i, p: q.p, x: q.x })) }, { label: $t('EndNote용 복사'), do: () => endnote(q.x, i.bib) }, { label: $t('논문에서 보기'), do: () => { m.done(); App.open(i, { p: q.p, y: Math.max(0, q.y - 60) }); } }]) }, h('span', {}, q.x), h('small', {}, $t('{0}쪽', label(i, q.p))))), !a.length && h('p', { class: 'dim' }, busy ? $t('찾는 중') : $t('없음'))); };
    const draw = () => { const l = show(), C = cols(), at = $('.cmpw', box)?.scrollLeft || 0, tops = $$('.cmpq', box).map(e => e.scrollTop); fill(box, pickT(list, topic, t => { topic = t; few = null; draw(); }), !Pro.full() && pool().length > Pro.FREE.cmp && h('div', { class: 'link cmpn' }, btn($t('비교할 논문 고르기 ({0}/{1})', l.length, pool().length), choose, 'small')), h('div', { class: 'chips ccol', role: 'group', 'aria-label': $t('보일 칸') }, F.map(([k, n]) => h('button', { type: 'button', class: 'chip ck2', 'aria-pressed': !off.includes(k), onclick: () => { off = off.includes(k) ? off.filter(x => x !== k) : off.length < F.length - 1 ? [...off, k] : off; pref.set('cmpoff', off); draw(); } }, n))),
      !l.length ? h('p', { class: 'empty' }, $t('비교할 논문이 없습니다.')) : h('div', { class: 'cmpw' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, $t('논문')), C.map(([, n]) => h('th', {}, n)))), h('tbody', {}, l.map(i => h('tr', {}, h('th', {}, h('button', { type: 'button', class: 'cmpt', onclick: () => { m.done(); App.open(i); } }, h('b', {}, titleOf(i)), h('small', {}, [Bib.byline(i.bib), i.bib?.year].filter(Boolean).join(', '))), ibtn($t('표에서 빼기'), 'x', () => { out.add(i.id); few?.delete(i.id); draw(); }, 'tiny')), C.map(c => h('td', {}, c[0] === Q ? cellQ(i) : h('button', { type: 'button', 'aria-label': $t('{0} {1} 고치기', titleOf(i), c[1]), onclick: () => edit(i, c) }, i.f?.[c[0]] ? Blocks.view(i.f[c[0]]) : h('span', { class: 'dim' }, $t('비어 있음'))))))))))); const w = $('.cmpw', box); if (w) w.scrollLeft = at; $$('.cmpq', box).forEach((e, k) => { e.scrollTop = tops[k] || 0; }); };
    // 워드에 붙이면 표로 들어가도록, 화면 밖에 보통 표를 만들어 복사한다
    function copy() {
      const l = show(), C = cols(), S = 'border:1px solid #000;padding:6px;vertical-align:top;font-size:10pt', cell = s => s.split('\n').map((x, k) => [k > 0 && h('br'), x]), T = h('table', { style: 'border-collapse:collapse;color:#000;background:#fff' }, h('tr', {}, [$t('논문'), ...C.map(c => c[1])].map(n => h('th', { style: S }, n))), l.map(i => h('tr', {}, h('td', { style: S }, h('b', {}, src(i)), h('br'), titleOf(i)), C.map(([k]) => h('td', { style: S }, cell(text(i, k)))))));
      const q = s => '"' + s.replace(/"/g, '""') + '"', plain = [[$t('논문'), ...C.map(c => c[1])], ...l.map(i => [`${src(i)}\n${titleOf(i)}`, ...C.map(([k]) => text(i, k))])].map(r => r.map(q).join('\t')).join('\n'); let ok = false;
      const on = e => { e.preventDefault(); e.clipboardData.setData('text/html', T.outerHTML); e.clipboardData.setData('text/plain', plain); ok = true; }; document.addEventListener('copy', on, true); try { document.execCommand('copy'); } catch { /* 아래에서 글로 복사 */ } document.removeEventListener('copy', on, true); ok ? toast($t('표를 복사했습니다. 워드나 엑셀에 붙여넣으세요.')) : copyText(plain);
    }
    const m = modal($t('논문 비교표'), box, [btn($t('동시에 보기'), () => two(show(), () => m.done())), btn($t('표 복사'), copy, 'primary')], () => Lib.render()); m.classList.add('tall', 'wide'); draw(); const live = () => box.isConnected; gather(list, ex, () => { draw(); tell?.(); }, live).finally(() => { busy = false; if (live()) { draw(); tell?.(); } });
  }

  // 두 편 고르기. 두 편뿐이면 바로 연다
  function two(l, go) {
    const ok = l.filter(i => i.hasPdf), run = a => { go(); Cite.pair(...a); }; if (ok.length < 2) return toast($t('PDF가 있는 논문이 두 편 있어야 합니다')); if (ok.length === 2) return run(ok);
    let on = []; const box = h('div', { class: 'clist' }), draw = () => fill(box, ok.map(i => { const k = on.indexOf(i); return h('button', { type: 'button', class: 'orow', 'aria-pressed': k >= 0, onclick: () => { on = k >= 0 ? on.filter(x => x !== i) : [...on.slice(-1), i]; draw(); } }, h('small', { class: 'num' }, k >= 0 ? k + 1 : ''), h('span', {}, h('b', {}, titleOf(i)), h('small', {}, src(i)))); }));
    draw(); const m = modal($t('같이 볼 논문 두 편'), box, [btn($t('동시에 보기'), () => { if (on.length < 2) return toast($t('두 편을 골라 주세요')); m.done(); run(on); }, 'primary')]); m.classList.add('tall');
  }

  // ───────── 논문마다 모은 발췌: 옮길 문장, 형광펜과 밑줄을 그은 글, 다른 노트에 발췌해 둔 문장
  const KIND = [$t('담아 둔 문장'), $t('표시한 문장'), $t('노트에 발췌한 문장')], one = s => s.replace(/\s+/g, ' ').trim(), said = (i, q) => $t('"{0}" ({1}쪽)', one(q.x), label(i, q.p));
  async function gather(list, ex, tell, alive) {
    const objs = async (n, f) => { const l = []; for (const [k, d] of await Store.readAnn(n.id).catch(() => [])) if (k.startsWith('a~') && !isCut(n, k)) for (const o of d.o || []) { const r = o.x !== 1 && f(o, k.split('~')[1]); if (r) l.push(r); } return l; }, by = new Map(list.map(i => [i.id, i]));
    const push = (id, l) => { const a = ex.get(id) || []; for (const q of l.sort((a, b) => a.g - b.g || +a.p.slice(1) - +b.p.slice(1) || a.y - b.y)) { q.x = one(q.x); if (q.x && !a.some(z => z.x === q.x)) a.push(q); } ex.set(id, a); }, each = async (l, f) => { for (let k = 0; k < l.length && alive(); k += 8) { await Promise.all(l.slice(k, k + 8).map(f)); if (alive()) tell(); } };
    await each(list, async i => push(i.id, await objs(i, (o, p) => 'qm'.includes(o.t) && o.r?.length && typeof o.x === 'string' && { g: o.t === 'q' ? 0 : 1, p, y: o.r[0][1], x: o.x, v: o.t === 'q' ? o.v : '' })));
    await each(Store.live().filter(n => n.op || n.hasPdf), async n => { const l = await objs(n, o => o.t === 'i' && o.k === 'r' && o.q && by.has(o.src?.i) && { g: 2, i: o.src.i, p: o.src.p, y: o.src.y || 0, x: o.q, v: titleOf(n) }); for (const id of new Set(l.map(q => q.i))) push(id, l.filter(q => q.i === id)); });
  }
  const fields = () => TYPES.paper.f;
  /** 문장을 비교표의 칸에 쪽수와 함께 이어 넣는다. 열어 둔 논문이면 정리 칸에도 바로 보인다 */
  function put(i, k, x, p) {
    const open = V.it?.id === i.id; if (open) { document.activeElement?.blur?.(); Doc.flush(); Panel.flush(); } const was = i.f?.[k] || '', s = said(i, { x, p }), set = v => { (i.f ||= {})[k] = v; Store.putItem(i); if (open && V.it?.id === i.id) { Doc.sync(); Doc.settle(); Panel.refresh(); } };
    if (was.includes(s)) return toast($t('이미 들어 있는 문장입니다')); set(was.trim() ? was + '\n' + s : s); toast($t('‘{0}’에 넣었습니다', fields().find(f => f[0] === k)[1])); return true;
  }

  // ───────── 옮길 문장. 필기와 함께 저장되어 있어 논문마다 읽어 온다
  const label = (i, key) => i.first ? +i.first + +key.slice(1) - 1 : key.slice(1), cited = q => `"${q.x}" (${[Bib.byline(q.i.bib), q.i.bib?.year, $t('{0}쪽', label(q.i, q.p))].filter(Boolean).join(', ')})`;
  /** 문장 뒤에 EndNote의 인용 표시를 붙여 복사한다 */
  function endnote(x, bib) { const t = Bib.temp(bib); if (!t) return toast($t('저자와 연도가 있어야 합니다. 정리 칸에서 채워 주세요.')); copyText(`${x} ${t}`); }
  const acts = (x, bib, plain) => h('div', { class: 'acts qa' }, h('button', { type: 'button', onclick: () => copyText(plain) }, $t('인용으로 복사')), h('button', { type: 'button', onclick: () => endnote(x, bib) }, $t('EndNote용 복사')));
  async function read(i) { const l = []; for (const [k, d] of await Store.readAnn(i.id)) if (k.startsWith('a~') && !isCut(i, k)) for (const o of d.o || []) if (o.t === 'q' && !o.x1 && o.r) l.push({ i, p: k.split('~')[1], y: o.r[0][1], x: o.x, v: o.v || '', id: o.id }); return l.sort((a, b) => +a.p.slice(1) - +b.p.slice(1) || a.y - b.y); }
  return { table, two, put, fields, acts, cited };
})();
