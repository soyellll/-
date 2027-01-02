'use strict';
// 프로토콜: 자주 하는 실험의 방법. 실험 기록과 같은 카테고리의 자료이고 pt: 1이 붙는다.
// 지금 버전은 ver, 지난 버전의 글은 vs: [{ v, d 날짜, f }]에 남는다. 실험 기록에는 어느 버전으로 했는지를 pr: [{ i, v }]로 적는다.
const Proto = (() => {
  const is = i => isPt(i), all = k => Store.live().filter(i => i.kind === k && is(i)).sort((a, b) => titleOf(a).localeCompare(titleOf(b), LOC)), KEYS = PROTO_F.map(x => x[0]), vof = i => i.ver || 'v1';
  // 실험 기록의 어느 칸이 재료이고 어느 칸이 방법인지 이름으로 찾는다
  const into = k => { const f = TYPES[k].f, g = r => f.find(x => r.test(canon(x[1])))?.[0]; return { pm: g(/재료|시약|준비|material|reagent|prepar|材料|試薬|準備|试剂|准备|試劑/i), ps: g(/방법|과정|순서|계획|method|procedure|step|protocol|plan|方法|手順|過程|过程|步骤|步驟|计划|計畫/i) }; };
  const texts = (i, v) => (!v || v === vof(i) ? i.f : i.vs?.find(x => x.v === v)?.f) || i.f || {}, untick = s => String(s || '').replace(/^( *- \[)[xX]\]/gm, '$1 ]');
  /** 새 프로토콜. from이 있으면 그 기록의 재료와 방법을 가져온다 */
  function make(kind, from, title) {
    const n = newItem(kind, { title: title || (from ? titleOf(from) : '') }), m = into(kind); Object.assign(n, { pt: 1, ver: 'v1', doc: 1, ml: 0, mr: 0, blanks: [{ id: uid(), after: '', w: 595, h: 842 }] });
    if (from) { for (const k of ['pm', 'ps']) if (m[k] && from.f?.[m[k]]) n.f[k] = untick(from.f[m[k]]); n.topics = [...from.topics || []]; } Store.putItem(n); if (from) link(from, n); return n;
  }
  /** 있던 기록을 프로토콜로, 프로토콜을 기록으로 바꾼다. 재료와 방법은 맞는 칸으로 옮긴다 */
  function turn(i) { const m = into(i.kind), on = !is(i), f = { ...i.f }; for (const k of ['pm', 'ps']) { const [a, z] = on ? [m[k], k] : [k, m[k]]; if (a && z && f[a] && !f[z]) { f[z] = f[a]; delete f[a]; } } i.f = f; i.pt = on ? 1 : 0; if (on) i.ver ||= 'v1'; Store.putItem(i); Lib.render(); toast(on ? $t('프로토콜로 옮겼습니다') : $t('실험 기록으로 옮겼습니다')); }
  function link(it, p) { it.pr = [...(it.pr || []).filter(x => x.i !== p.id), { i: p.id, v: vof(p) }]; Store.putItem(it); }
  /** 비어 있는 칸에만 넣는다. force면 있던 글 뒤에 이어 붙인다 */
  function copy(it, p, v, force) { const m = into(it.kind), f = texts(p, v), n = []; for (const k of ['pm', 'ps']) if (m[k] && f[k] && (force || !it.f?.[m[k]])) { (it.f ||= {})[m[k]] = (it.f[m[k]] ? it.f[m[k]] + '\n' : '') + untick(f[k]); n.push(TYPES[it.kind].f.find(x => x[0] === m[k])[1]); } if (n.length) Store.putItem(it); return n; }

  // 떠 있는 창. 실험을 적으면서 옆에 띄워 두고 본다
  let win = null, wid = ''; const close = () => win?.close();
  function view(p, v = vof(p)) {
    const id = p.id + '|' + v, f = texts(p, v), fs = PROTO_F.filter(([k]) => f[k]); if (win && wid === id) return win.min(false);
    if (!win) win = Floats.open({ id: 'protow', key: 'protow', label: $t('프로토콜'), min: [260, 200], size: () => Floats.NAR() ? [innerWidth - 24, Math.round(innerHeight * .44)] : [360, Math.min(560, innerHeight - 150)], body: h('div', { class: 'fbody pview' }), onclose: () => { win = null; wid = ''; } });
    wid = id; win.title(`${titleOf(p)} ${v}`, [h('b', {}, v), h('small', {}, $t('방법'))]); fill($('.fbody', win.el), !fs.length && h('p', { class: 'empty' }, $t('아직 적은 내용이 없습니다.')), fs.map(([k, n]) => h('section', {}, h('h3', {}, n), Blocks.view(f[k]))), h('div', { class: 'link' }, btn($t('프로토콜 열기'), () => { close(); App.open(p); }))); $('.fbody', win.el).scrollTop = 0; win.min(false);
  }
  function choose(it, after) {
    const l = all(it.kind), done = p => { m.done(); link(it, p); after(); }, m0 = into(it.kind), has = m0.ps && it.f?.[m0.ps];
    const m = modal($t('프로토콜 고르기'), [!l.length && h('p', { class: 'empty' }, $t('아직 프로토콜이 없습니다. 되풀이해서 쓰는 방법을 한 번 적어 두면 실험마다 불러 쓸 수 있습니다.')), h('div', { class: 'clist' }, l.map(p => h('button', { type: 'button', class: 'orow', onclick: () => done(p) }, h('span', {}, h('b', {}, titleOf(p)), h('small', {}, [vof(p), Blocks.plain(p.f?.ps).slice(0, 60)].filter(Boolean).join(' · '))), icon('chev'))))],
      [has && btn($t('이 기록으로 만들기'), () => { m.done(); const p = make(it.kind, it); after(); toast($t('프로토콜을 만들었습니다'), [$t('열기'), () => App.open(p)]); }), btn($t('새 프로토콜'), () => { m.done(); App.open(make(it.kind)); }, 'primary')].filter(Boolean));
  }
  function bump(it, after) {
    const v = vof(it), n = +(/\d+$/.exec(v)?.[0] || 1) + 1, i = h('input', { id: 'pver', value: v.replace(/\d*$/, '') + n, maxLength: 12, 'aria-label': $t('새 버전 이름') }), m = modal($t('새 버전'), [h('p', { class: 'dim' }, $t('지금 글은 {0}로 남겨 두고, 이어서 고치는 글이 새 버전이 됩니다.', v)), i], [btn($t('만들기'), () => { const x = i.value.trim(); if (!x) return i.focus(); if (x === v || it.vs?.some(q => q.v === x)) return toast($t('이미 있는 버전입니다')); it.vs = [...it.vs || [], { v, d: today(), f: Object.fromEntries(KEYS.filter(k => it.f?.[k]).map(k => [k, it.f[k]])) }]; it.ver = x; it.f = { ...it.f, ps: untick(it.f?.ps), pv: '' }; Store.putItem(it); m.done(); after(); toast($t('{0}입니다. 바뀐 점을 적어 두세요.', x)); }, 'primary')]);
  }
  // 실험 기록의 재료와 방법 칸 옆에 고른 프로토콜을 나란히 보여 준다. 맞는 칸이 없으면 첫 칸에 모두 놓는다
  const used = it => is(it) || !labOf(it.kind) ? [] : (it.pr || []).map(x => ({ x, p: Store.items.get(x.i) })).filter(q => q.p && !q.p.del);
  function parts(it, k) { const m = into(it.kind), F = TYPES[it.kind].f, at = { pm: m.pm || m.ps || F[0]?.[0], ps: m.ps || m.pm || F[0]?.[0] }; return ['pm', 'ps', 'pc'].filter(q => (q === 'pm' ? at.pm : at.ps) === k); }
  function texts4(it, k) { const ks = used(it).length ? parts(it, k) : []; return ks.length ? used(it).flatMap(({ x, p }) => { const f = texts(p, x.v); return ks.filter(q => f[q]).map(q => [$t('프로토콜 {0} {1}{2}', titleOf(p), x.v, q === 'pc' ? $t(' · 주의할 점') : ''), f[q]]); }) : []; }
  function beside(it, k) {
    const l = used(it), ks = l.length ? parts(it, k) : [], cards = ks.length ? l.map(({ x, p }) => { const f = texts(p, x.v), a = ks.filter(q => f[q]); return a.length > 0 && h('div', { class: 'pside' }, h('button', { type: 'button', class: 'pt', onclick: () => App.open(p) }, titleOf(p), h('small', {}, x.v)), a.map(q => [a.length > 1 && q !== a[0] && h('h4', {}, PROTO_F.find(y => y[0] === q)[1]), Blocks.view(f[q].replace(/^( *)- \[[ xX]?\] /gm, '$1- '))])); }).filter(Boolean) : []; return cards.length ? h('div', { class: 'psides' }, cards) : null;
  }
  /** 홈의 실험: 기록 위에 프로토콜을 작은 카드로 함께 보여 준다 */
  const strip = (sp, topic, more) => h('section', { class: 'pstrip' }, h('h2', { class: 'gh' }, $t('프로토콜'), h('small', {}, all(sp).length || '')), h('div', { class: 'pcards' }, all(sp).filter(p => !topic || p.topics?.includes(topic)).map(p => h('article', { data: { pt: p.id } }, h('button', { type: 'button', class: 'pcard', onclick: () => App.open(p) }, h('b', {}, titleOf(p)), h('small', {}, [vof(p), Blocks.plain(p.f?.ps || p.f?.pm).slice(0, 40)].filter(Boolean).join(' · '))), ibtn($t('{0} 더 보기', titleOf(p)), 'more', e => more(e.currentTarget, p), 'tiny'))), h('button', { type: 'button', class: 'chip plus', onclick: () => App.open(make(sp)) }, icon('plus'), $t('새 프로토콜'))));
  /** 정리 페이지와 정리 칸의 한 줄: 프로토콜이면 버전, 실험 기록이면 쓴 프로토콜 */
  function row(it, after) {
    if (!labOf(it.kind)) return null; const chip = (n, f, cls = '') => h('button', { type: 'button', class: 'chip ' + cls, onclick: f }, n);
    if (is(it)) return [h('div', { class: 'prow' }, h('span', {}, $t('실험')), h('div', { class: 'chips pch' }, chip([icon('play'), $t('실험 시작')], () => { Doc.settle(); Panel.flush(); Run.start(it); }, 'rgo'))), h('div', { class: 'prow' }, h('span', {}, $t('버전')), h('div', { class: 'chips pch' }, h('b', { class: 'ptag' }, vof(it)), [...it.vs || []].reverse().map(x => chip(x.v, () => view(it, x.v))), chip([icon('plus'), $t('새 버전')], () => { Doc.settle(); Panel.flush(); bump(it, after); }, 'plus')))];
    const l = (it.pr || []).map(x => ({ x, p: Store.items.get(x.i) })).filter(q => q.p && !q.p.del);
    return h('div', { class: 'prow' }, h('span', {}, $t('프로토콜')), h('div', { class: 'chips pch' }, it.run && Run.of(it) && chip([icon('play'), $t('이어서 하기')], () => { Doc.settle(); Panel.flush(); Run.open(it); }, 'rgo'), l.map(({ x, p }) => h('span', { class: 'chip' }, h('button', { type: 'button', class: 'pn', onclick: () => view(p, x.v) }, titleOf(p), h('small', {}, x.v)), ibtn($t('{0} 더 보기', titleOf(p)), 'more', e => menu(e.currentTarget, [!it.run && { label: $t('실험 시작'), do: () => { Doc.settle(); Panel.flush(); Run.begin(it, p, x.v); after(); } }, { label: $t('재료와 방법 넣기'), do: () => { const n = copy(it, p, x.v, true); after(); toast(n.length ? $t('{0}에 이어 넣었습니다', n.join(', ')) : $t('넣을 내용이 없습니다')); } }, vof(p) !== x.v && { label: $t('지금 버전({0})으로 바꾸기', vof(p)), do: () => { link(it, p); after(); } }, { label: $t('프로토콜 열기'), do: () => App.open(p) }, '-', { label: $t('빼기'), do: () => { it.pr = it.pr.filter(q => q !== x); Store.putItem(it); after(); } }]), 'tiny'))), chip([icon('plus'), l.length ? $t('더 고르기') : $t('고르기')], () => { Doc.settle(); Panel.flush(); choose(it, after); }, 'plus')));
  }
  return { is, all, into, link, make, turn, view, row, copy, close, vof, beside, texts4, strip };
})();
