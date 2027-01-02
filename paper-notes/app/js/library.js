'use strict';
// 서재: 종류·주제·상태로 묶어 보기, 불러오기, PubMed 찾기
const Lib = (() => {
  const S = { by: 'none', byx: 'exam', sort: 'open', ...pref.get('lib2', {}), topic: '', pv: '', st: '', q: '', f: null }, picked = new Set(); let picking = false, thumbs = new Map();
  S.sp ||= 'all';
  const keep = () => pref.set('lib2', { sp: S.sp, by: S.by, byx: S.byx, sort: S.sort }), inSp = i => S.sp === 'all' ? shown().includes(spaceOf(i.kind)) : spaceOf(i.kind) === S.sp;
  const propBy = () => S.sp === 'all' ? [] : SPACES[S.sp].kinds.flatMap(k => TYPES[k].p || []).filter(p => p[3] !== 'n').map(([k, n]) => ['p:' + k, $t('{0}별', n), n]), by = () => S.sp === 'exam' ? S.byx : S.by.startsWith('p:') && !propBy().some(x => x[0] === S.by) || S.by === 'month' && !catOf(S.sp) || S.by === 'key' && S.sp !== 'score' || S.by === 'topic' && S.sp !== 'paper' ? 'none' : S.by; // 기출은 처음부터 시험별로 묶는다
  // 카테고리를 한 번 더 나누는 정보: 실험은 프로젝트, 임상은 과. 둘 다 없으면 처음으로 고르는 칸
  const mainOf = sp => { const l = (catOf(sp)?.p || []).filter(x => x[3] !== 'n'); return ['프로젝트', '과'].map(n => l.find(x => canon(x[1]) === n)).find(Boolean) || l[0]; };
  const hay = i => [titleOf(i), i.ex?.name, i.ex?.round, i.ex?.subj, ...(i.bib?.authors || []), i.bib?.journal, i.bib?.year, i.bib?.abstract, ...(i.topics || []), ...(i.kind === 'score' ? [Song.text(i)] : []), Grp.of(i.id)?.t, ...Object.values(i.f || {}), ...Object.values(i.p || {}).flat(), i.bib?.doi, i.bib?.pmid].join(' ').toLowerCase();
  const list = () => Store.live().filter(i => inSp(i) && (!labOf(S.sp) || S.q || picking || !isPt(i)) && (!S.topic || (i.topics || []).includes(S.topic)) && (!S.pv || pvals(i, mainOf(S.sp)?.[0]).includes(S.pv)) && (!S.st || i.st === S.st) && (!S.f || Stat.vals(i, S.f.k).includes(S.f.v) && Stat.within(i, S.f.per)) && (!S.q || S.q.toLowerCase().split(/\s+/).every(w => hay(i).includes(w))))
    .sort((a, b) => S.sort === 'title' ? titleOf(a).localeCompare(titleOf(b), LOC) : S.sort === 'year' ? (b.bib?.year || '').localeCompare(a.bib?.year || '') : S.sort === 'author' ? byOf(a).localeCompare(byOf(b), LOC) : S.sort === 'add' ? b.at - a.at : (b.op || b.at) - (a.op || a.at));
  function groups(l) {
    const B = by(); if (B === 'none') return [['', l]]; const m = new Map(), none = new Set(), no = t => (none.add(t), t), put = (k, i) => { m.has(k) || m.set(k, []); m.get(k).push(i); };
    for (const i of l) if (B.startsWith('p:')) { const v = pvals(i, B.slice(2)); (v.length ? v : [no($t('{0} 없음', propBy().find(x => x[0] === B)[2]))]).forEach(k => put(k, i)); } else if (B === 'key') { const k = i.kind === 'score' ? [...new Set(Song.list(i).map(s => s.key).filter(Boolean))] : []; (k.length ? k : [no($t('키 없음'))]).forEach(k => put(k, i)); } else if (B === 'month') put(Stat.month(i), i); else if (B === 'exam') put(i.ex?.name || $t('시험 이름 없음'), i); else if (B === 'topic') { const t = S.topic ? [S.topic] : i.topics?.length ? i.topics : [no($t('주제 없음'))]; t.forEach(k => put(k, i)); } else if (B === 'st') put(i.st || no($t('상태 없음')), i); else put(i.bib?.year || no($t('연도 없음')), i);
    if (B === 'exam') { const D = a => { const n = Exam.dleft(a[1].find(i => i.ex?.date)?.ex.date); return n == null ? 1e6 : n < 0 ? 1e5 - n : n; }; return [...m].sort((a, b) => D(a) - D(b) || a[0].localeCompare(b[0], LOC)); } // 가까운 시험부터
    const ord = B === 'st' ? [...new Set(kinds().flatMap(k => TYPES[k].st))] : null; return [...m].sort((a, b) => none.has(a[0]) - none.has(b[0]) || (B === 'month' ? b[0].localeCompare(a[0]) : ord ? ord.indexOf(a[0]) - ord.indexOf(b[0]) : B === 'year' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0], LOC))).map(([k, v]) => [none.has(k) ? k : Stat.say(B, k), v]);
  }
  const set = o => { Object.assign(S, o); keep(); render(); };

  let seen; function select(k) { if (picking) { picking = false; picked.clear(); } set({ sp: k, topic: '', pv: '', st: '', f: null }); $('.shelf').scrollTop = 0; }
  // 아래 메뉴는 쓰임새 하나만 고른다. 쓰임새를 바꾸면 주제와 상태는 처음으로 돌아간다.
  function side() {
    const vis = shown(), tabs = vis.length > 1 ? ['all', ...vis] : vis; if (!tabs.includes(S.sp)) { S.sp = tabs[0]; S.topic = S.pv = S.st = ''; } // 하나만 켜면 '전체'는 필요 없다
    const all = Store.live().filter(inSp), T = S.sp !== 'paper' ? [] : [...new Set(all.flatMap(i => i.topics || []))].sort((a, b) => a.localeCompare(b, LOC)); if (S.topic && !T.includes(S.topic)) S.topic = '';
    const nav = $('#kinds'), at = nav.scrollLeft; $('#dock').style.setProperty('--n', tabs.length);
    fill(nav, tabs.map(k => h('button', { type: 'button', 'aria-pressed': S.sp === k, onclick: () => select(k) }, icon(SPACES[k].ic), h('span', {}, SPACES[k].name)))); nav.scrollLeft = at; if (seen !== S.sp + tabs) { seen = S.sp + tabs; const e = $('[aria-pressed=true]', nav), l = e.offsetLeft - nav.offsetLeft; if (l < nav.scrollLeft || l + e.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = l - 40; }
    const M = mainOf(S.sp), vs = M ? [...new Set(all.flatMap(i => pvals(i, M[0])))].sort((a, b) => a.localeCompare(b, LOC)) : []; if (S.pv && !vs.includes(S.pv)) S.pv = '';
    const tabs2 = (e, l, cur, f, has, n) => { e.hidden = !l.length; e.setAttribute('aria-label', n); fill(e, l.length ? ['', ...l].map(v => h('button', { type: 'button', 'aria-pressed': cur === v, onclick: () => f(v) }, v || $t('모두'), h('sup', {}, v ? all.filter(i => has(i, v)).length : all.length))) : null); };
    tabs2($('#plist'), vs, S.pv, v => set({ pv: v }), (i, v) => pvals(i, M[0]).includes(v), M?.[1] || ''); tabs2($('#tlist'), T, S.topic, v => set({ topic: v }), (i, v) => i.topics?.includes(v), $t('주제'));
    if (!$('#bmore')) fill($('#tmenu'), h('button', { type: 'button', id: 'bqh', onclick: Quick.open }, icon('recent'), $t('최근')), h('button', { type: 'button', id: 'bmore', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: setMenu }, icon('gear'), $t('설정')));
  }
  // '추가'와 '설정'의 목록은 어느 카테고리에서 눌러도 같다. 논문을 꺼 두면 논문 전용 두 줄만 빠진다
  const paper = () => shown().includes('paper');
  const addMenu = e => menu(e.currentTarget, [{ label: $t('PDF 불러오기'), do: () => pick('application/pdf,.pdf') }, { label: $t('사진 불러오기'), do: () => Media.photos(take) }, { label: $t('빈 노트 만들기'), do: blankDlg }, paper() && '-', paper() && PM.on() && { label: $t('PubMed에서 논문 찾기'), do: () => pubmed() }, paper() && { label: $t('EndNote 파일 불러오기'), do: () => pick() }]);
  const setMenu = e => menu(e.currentTarget, [{ label: $t('카테고리 편집'), do: Cats.settings }, { label: $t('모은 단어'), do: Words.open }, '-', { label: $t('백업'), do: () => Exp.backupDlg(pick, paper() && papersOut) }, { label: $t('사용법'), do: App.help }, Pro.sells && { label: $t('평생 이용권'), do: () => Pro.open() }, '-', h('label', { class: 'mrow' }, h('span', {}, $t('언어')), h('select', { id: 'lang', onchange: e => speak(e.target.value) }, [['', $t('시스템 설정 따름')], ...Object.entries(LANGS).map(([k, v]) => [k, v[0]])].map(([k, n]) => h('option', { value: k, selected: k === MYLANG }, n))))]);
  // 문구는 화면을 만들 때 정해지므로, 언어를 바꾸면 저장을 마치고 화면을 다시 연다
  const speak = async k => { if (k === MYLANG) return; pref.set('lang', k); for (let i = 0; i < 50 && Store.state.pending; i++) await sleep(100); location.reload(); };
  // 논문이나 전체를 보고 있으면 지금 보이는 논문만, 다른 카테고리에서는 모든 논문
  const papersOut = () => Exp.library((['all', 'paper'].includes(S.sp) ? list() : Store.live()).filter(i => i.kind === 'paper'));
  function render() {
    if ($('#library').hidden) return; Cats.tidy(); side(); status();
    const l = list(), mine = Store.live().filter(inSp), log = mine.filter(i => !isPt(i)), lab = labOf(S.sp), sts = [...new Set(kindsOf(S.sp).flatMap(k => TYPES[k].st))].filter(s => S.st === s || mine.some(i => i.st === s));
    fill($('#stf'), ['', ...sts].map(s => h('option', { value: s, selected: S.st === s }, s ? $t(s) : $t('모든 상태'))));
    $('#ltitle').textContent = S.sp === 'all' ? APPNAME : SPACES[S.sp].name; fill($('#sby'), [S.sp === 'exam' && ['exam', $t('시험별')], ['none', $t('묶지 않기')], S.sp === 'paper' && ['topic', $t('주제별')], ['st', $t('상태별')], S.sp !== 'all' && catOf(S.sp) && ['month', $t('달별')], ['year', $t('연도별')], S.sp === 'score' && ['key', $t('키별')], ...propBy()].filter(Boolean).map(([v, n]) => h('option', { value: v }, n))); $('#sby').value = by(); $('#ssort').value = S.sort;
    const box = $('#items'), words = !picking && (S.sp === 'all' || shown().length === 1); $('.tools').hidden = !Store.live().length; $('#pickbar').hidden = !picking; if (picking) { $('#pickn').textContent = $t('{0}개 고름', picked.size); const ps = [...picked].map(k => Store.items.get(k)); $('#pgrp').hidden = ps.length < 2 || !ps.every(i => catOf(i?.kind)); $('#pconti').hidden = !ps.length || !ps.every(i => i?.kind === 'score'); $('#pcmp').hidden = ps.length < 2 || !ps.every(i => i?.kind === 'paper'); $('#ptwo').hidden = ps.length !== 2 || !ps.every(i => ['paper', 'book'].includes(i?.kind) && i.hasPdf); $('#ptopic').hidden = !ps.length || !ps.every(i => i?.kind === 'paper'); $('#pexp').hidden = ![...picked].some(i => TYPES[Store.items.get(i)?.kind]?.cite); }
    if (!mine.length) return fill(box, Store.state.remote === 'wait' ? h('p', { class: 'dim' }, $t('서재를 불러오는 중')) : [welcome(), S.sp === 'score' && [Conti.bar(), Reper.bar()]]);
    const top = !picking && !S.q && [S.sp === 'score' && [Conti.bar(), Reper.bar()], Stat.bar(S.sp, log), S.f && h('button', { type: 'button', class: 'chip fchip', 'aria-label': $t('골라 보기 끝내기'), onclick: () => set({ f: null }) }, `${S.f.n}: ${Stat.say(S.f.k, S.f.v)}${Stat.PER[S.f.per] ? ' · ' + Stat.PER[S.f.per] : ''}`, icon('x'))];
    const seen = mine.filter(i => i.kind === 'paper'), tools = !picking && !S.q && h('div', { class: 'hbar' }, words && Words.bar(), Stat.chip(S.sp, log), Cal.chip(S.sp), S.sp === 'paper' && seen.length > 0 && hchip('table', $t('비교표'), 0, () => Papers.table(seen, S.topic)));
    const protos = lab && !picking && !S.q && Proto.strip(S.sp, S.topic, rowMenu);
    if (!l.length) return fill(box, tools, top, protos, h('p', { class: 'empty' }, log.length ? $t('조건에 맞는 자료가 없습니다.') : $t('아직 실험 기록이 없습니다.')));
    fill(box, tools, top, protos, protos && by() === 'none' && h('h2', { class: 'gh' }, $t('실험 기록'), h('small', {}, l.length)), groups(l).map(([g, a]) => h('section', {}, g && h('h2', { class: 'gh' }, g, h('small', {}, a.length), by() === 'exam' && dates(a)), Grp.rows(a, row, picking || !!S.q)))); lazy();
  }
  const dates = a => { const d = a.find(i => i.ex?.date)?.ex.date; return d ? h('span', { class: 'gd' }, h('b', { class: 'dd' }, Exam.dday(d)), Exam.day(d)) : null; };
  // 준비물이나 재료의 체크 칸은 할 일이 아니다. 할 일은 회의록과 업무일지에서만 센다
  const todo = i => { if (!flowOf(i.kind)) return ''; const l = Object.values(i.f || {}).flatMap(v => Blocks.parse(v).filter(b => b.t === 'todo' && b.v.trim())); return l.length ? $t('할 일 {0}/{1}', l.filter(b => b.on).length, l.length) : ''; };
  function row(i, nth) {
    const T = TYPES[i.kind], b = i.bib || {}, open = () => picking ? (picked.has(i.id) ? picked.delete(i.id) : picked.add(i.id), render()) : App.open(i);
    const line = [(['all', 'study'].includes(S.sp) || i.kind === 'wrong') && T.name, isPt(i) && $t('프로토콜 {0}', Proto.vof(i)), ...exLine(i), ...propsOf(i).map(([k, n, , w]) => { const t = ptext(i, k), m = /\((.+)\)$/.exec(n); return t && w === 'n' ? t + (m ? m[1] : '') : t; }), byOf(i), b.year, catOf(i.kind) && b.date, i.kind === 'paper' ? b.journal : b.publisher || b.subject || b.key, i.kind === 'score' && Song.list(i).length > 1 && $t('악보 {0}개', Song.list(i).length), i.kind === 'score' && i.log?.[0] && $t('최근 연습 {0} {1}분', i.log[0].d.slice(5).replace('-', '/'), i.log[0].m), !i.hasPdf && !i.blanks?.length && $t('PDF 없음'), !isPt(i) && todo(i), Due.next(i), i.local && $t('이 기기에만')].filter(Boolean).join(' · ') || T.name;
    const fl = flowOf(i.kind), heads = fl && Blocks.parse(i.f?.[fl[0]]).filter(b => b.t === 'h2' && b.v.trim()).map(b => b.v.trim()).join(' · '), intro = fl ? heads : i.f?.summary || catOf(i.kind) && fieldsOf(i).filter(([, , , s]) => s !== 'todo').map(([k]) => i.f?.[k]).find(Boolean); // 회의록과 업무일지는 안건과 업무의 이름만
    return h('article', { class: 'it' + (picking && picked.has(i.id) ? ' on' : ''), data: { it: i.id } }, h('button', { type: 'button', class: 'cover', data: { id: i.id }, 'aria-label': $t('{0} 열기', titleOf(i)), onclick: open }, h('span', {}, T.name)),
      h('button', { type: 'button', class: 'main', onclick: open }, h('strong', {}, nth && h('i', { class: 'nth' }, nth), titleOf(i)), h('span', {}, line), intro ? h('em', {}, (fl ? intro : Blocks.plain(intro)).slice(0, 160)) : S.sp === 'paper' && i.topics?.length ? h('em', {}, i.topics.join(', ')) : null),
      isPt(i) ? null : h('select', { class: 'st s' + T.st.indexOf(i.st), 'aria-label': $t('상태'), onchange: e => { i.st = e.target.value; Store.putItem(i); render(); } }, T.st.map(s => h('option', { value: s, selected: s === i.st }, $t(s)))),
      ibtn($t('더 보기'), 'more', e => rowMenu(e.currentTarget, i), 'tiny'));
  }
  function rowMenu(at, i) {
    menu(at, [{ label: $t('열기'), do: () => App.open(i) }, isPt(i) && { label: $t('실험 시작'), do: () => Run.start(i) }, { label: $t('카테고리 옮기기'), do: () => Cats.move([i], stopPick) }, i.kind === 'paper' && { label: $t('주제 정하기'), do: () => topicDlg([i]) }, { label: $t('표지'), do: () => Cover.edit(i) }, labOf(i.kind) && { label: isPt(i) ? $t('실험 기록으로 옮기기') : $t('프로토콜로 옮기기'), do: () => Proto.turn(i) }, catOf(i.kind) && !isPt(i) && { label: $t('묶음'), sub: Grp.sub(i, () => { picking = true; picked.clear(); picked.add(i.id); render(); toast($t('함께 묶을 기록을 누르고 위의 ‘묶기’를 누르세요')); }) }, i.kind === 'score' && { label: $t('곡에 넣기'), do: () => Reper.send(null, i) }, i.kind === 'score' && { label: $t('콘티 만들기'), do: () => Conti.make([i]) }, '-', { label: $t('삭제'), do: () => del([i]) }]);
  }
  async function del(a) { if (!await ask($t('삭제할까요?'), $t('{0}의 PDF 원본, 필기, 정리 내용이 모든 기기에서 지워지고 되돌릴 수 없습니다.', a.length === 1 ? `‘${titleOf(a[0])}’` : $t('{0}개 자료', a.length)), $t('삭제'), true)) return; for (const i of a) await Store.removeItem(i.id); stopPick(); toast($t('삭제했습니다')); }
  function topicDlg(a, after) {
    const cur = new Set(a.flatMap(i => i.topics || [])), box = h('div', { class: 'chips' }), inp = h('input', { id: 'tnew', placeholder: $t('새 주제 이름'), enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) more(); } }), known = new Set(allTopics());
    const draw = () => fill(box, [...known].map(t => h('button', { type: 'button', class: 'chip', 'aria-pressed': cur.has(t), onclick: () => { cur.has(t) ? cur.delete(t) : cur.add(t); draw(); } }, t))), more = () => { const t = inp.value.trim(); if (t) { known.add(t); cur.add(t); inp.value = ''; draw(); } }; draw();
    const m = modal($t('주제 정하기'), [box, h('div', { class: 'inline' }, inp, btn($t('더하기'), more))], [btn($t('저장'), () => { more(); a.forEach(i => setTopics(i, [...cur])); m.done(); stopPick(); after?.(); }, 'primary')]);
  }
  function exLine(i) { if (i.kind === 'wrong') return [Wrong.line(i)]; if (i.kind !== 'exam') return []; const x = i.ex || {}, t = i.tries?.find(t => t.of); return [by() !== 'exam' && x.name, by() !== 'exam' && Exam.dday(x.date), x.round, x.subj, x.n && $t('{0}문항', x.n), x.min && $t('{0}분', x.min), t && $t('최근 {0}', Exam.ptText(t))]; }
  // 자료를 길게 누르면 고르기가 켜지고 그 자료가 골라진다. 손을 뗄 때 열리지 않게 이어지는 누르기는 한 번 막는다
  function holdPick() {
    const box = $('#items'); let t, at, held = false; const stop = () => clearTimeout(t);
    box.addEventListener('pointerdown', e => { held = false; stop(); const a = e.target.closest('.it'); if (!a || e.button || e.target.closest('.ib') || $$('select', a).some(s => over(s, e))) return; at = [e.clientX, e.clientY]; t = setTimeout(() => { held = true; if (!picking) { picking = true; picked.clear(); } picked.add(a.dataset.it); navigator.vibrate?.(12); render(); }, 480); });
    box.addEventListener('pointermove', e => { if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 9) stop(); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, stop); $('.shelf').addEventListener('scroll', stop, { passive: true });
    box.addEventListener('click', e => { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true); box.addEventListener('contextmenu', e => { if (e.target.closest('.it')) e.preventDefault(); });
  }
  const stopPick = () => { picking = false; picked.clear(); render(); };

  let io; function lazy() {
    io?.disconnect(); io = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; io.unobserve(e.target); const id = e.target.dataset.id, own = Store.items.get(id)?.cv?.u; if (own) return fill(e.target, h('img', { src: own, alt: '' })); if (!thumbs.has(id)) { const t = await Store.misc.get('misc', 'thumb|' + id).catch(() => null); if (t) thumbs.set(id, t); } const t = thumbs.get(id); if (t) fill(e.target, h('img', { src: t, alt: '' })); }), { rootMargin: '300px' }); $$('.cover').forEach(c => io.observe(c));
  }
  function status() { const s = Store.state, e = $('#sync'); e.textContent = s.error || (s.remote === 'on' ? (s.pending ? $t('저장 중') : $t('자료 {0}개 · 계정에 저장됨', Store.live().filter(inSp).length)) : s.remote === 'wait' ? $t('연결 중') : s.remote === 'slow' ? $t('계정 저장소가 응답하지 않아 이 기기에 저장 중') : $t('이 기기에 저장됨')); }

  const ART = { all: 'M30 18h62v112H30zM92 18h62v112H92zM42 36h38M42 48h38M42 60h26M42 84h38M42 96h38M42 108h20M104 40h38M104 58h38M104 76h38M104 94h38M104 112h38', study: 'M95 34C76 22 52 20 26 24v98c26-4 50-2 69 10 19-12 43-14 69-10V24c-26-4-50-2-69 10zM95 34v98M42 48c12-1 24 1 36 6M42 66c12-1 24 1 36 6M112 54c12-5 24-7 36-6M112 72c12-5 24-7 36-6', exam: 'M36 14h118v122H36zM52 34h14M52 56h14M52 78h14M52 100h14M84 27a5 7 0 100 14 5 7 0 000-14zM106 27a5 7 0 100 14 5 7 0 000-14zM128 27a5 7 0 100 14 5 7 0 000-14zM84 49a5 7 0 100 14 5 7 0 000-14zM106 49a5 7 0 100 14 5 7 0 000-14zM128 49a5 7 0 100 14 5 7 0 000-14zM84 71a5 7 0 100 14 5 7 0 000-14zM106 71a5 7 0 100 14 5 7 0 000-14zM128 71a5 7 0 100 14 5 7 0 000-14zM84 93a5 7 0 100 14 5 7 0 000-14zM106 93a5 7 0 100 14 5 7 0 000-14zM128 93a5 7 0 100 14 5 7 0 000-14z', score: 'M20 40h150M20 54h150M20 68h150M20 82h150M20 96h150M62 88a9 7 0 11-18 0 9 7 0 0118 0zM62 88V36l52-10v52M114 78a9 7 0 11-18 0 9 7 0 0118 0z' };
  function welcome() {
    const W = { all: [$t('읽을 자료를 넣어 보세요'), $t('논문은 서지와 참고문헌까지, 전공서적은 목차와 단원 정리, 악보는 메트로놈과 연습 기록이 함께 열립니다.')], paper: [$t('첫 논문을 넣어 보세요'), $t('PDF를 고르면 저자·연도·제목을 PubMed에서 채웁니다. EndNote에서 내보낸 파일도 넣을 수 있습니다.')], study: [$t('공부할 자료를 넣어 보세요'), $t('전공서적과 수업 자료를 넣거나, 빈 노트를 만들어 바로 쓸 수 있습니다.')], exam: [$t('첫 기출문제를 넣어 보세요'), $t('시험일과 제한 시간을 적어 두면 디데이와 남은 시간이 보이고, OMR에 답을 표시한 뒤 채점할 수 있습니다.')], score: [$t('첫 악보를 넣어 보세요'), $t('한 쪽씩 넘기며 보고, 메트로놈과 연습 기록을 함께 씁니다.')] }[S.sp] || (clinOf(S.sp) ? [$t('첫 케이스를 적어 보세요'), $t('준비, 과정, 소견, 배운 점을 적어 둡니다. 수술명이나 진단명이 같은 지난 케이스에서 배운 점도 함께 보입니다.')] : 0) || [$t('첫 {0} 자료를 넣어 보세요', SPACES[S.sp].name), $t('PDF를 넣거나 빈 노트를 만들어 바로 쓸 수 있습니다.')];
    const s = icon(''); s.setAttribute('viewBox', '0 0 190 150'); s.removeAttribute('class'); s.firstChild.setAttribute('d', ART[S.sp] || ART.all);
    return h('div', { class: 'welcome' }, s, h('h2', {}, W[0]), h('p', {}, W[1]), h('div', { class: 'link' }, clinOf(S.sp) ? btn($t('새 케이스'), blankDlg, 'primary') : null, btn($t('PDF 불러오기'), () => pick('application/pdf,.pdf'), clinOf(S.sp) ? '' : 'primary'), !clinOf(S.sp) && btn($t('빈 노트 만들기'), blankDlg)));
  }

  // ── 불러오기: PDF, EndNote/PubMed 파일, 백업을 내용으로 구분한다
  const pick = only => { const pdf = typeof only === 'string'; if (Tour.on) return Sample.files(pdf ? 'pdf' : 'ref').then(take); // 사용법을 따라 하는 동안에는 예시 파일이 들어온다
    const f = $('#file'); f.value = ''; f.accept = pdf ? only : ''; f.click(); };
  /** 백업 파일 하나를 지금 자료와 합친다 */
  async function restore(f) { if (!await ask($t('백업을 불러올까요?'), $t('지금 있는 자료는 그대로 두고 합칩니다.'), $t('불러오기'))) return; try { await Exp.restoreZip(f); } catch (e) { modal($t('읽지 못한 파일'), h('p', {}, `${f.name}: ${e.message}`)); } render(); }
  async function take(files) {
    const pdfs = [], pics = files.filter(Media.isPic); if (files.some(Media.isMov)) toast($t('동영상은 노트를 연 다음 넣을 수 있습니다')); files = files.filter(f => !Media.isPic(f) && !Media.isMov(f)); if (pics.length) { const f = await Media.pdf(pics); if (f) pdfs.push(f); }
    for (const f of files) {
      const head = new Uint8Array(await f.slice(0, 1024).arrayBuffer());
      if (head[0] === 80 && head[1] === 75 && head[2] < 8) { try { await Exp.restoreZip(f); } catch (e) { modal($t('읽지 못한 파일'), h('p', {}, `${f.name}: ${e.message}`)); } render(); continue; } // PDF보다 먼저 본다. 백업 안의 PDF 머리글이 앞에 보인다
      if (String.fromCharCode(...head).includes('%PDF-')) { pdfs.push(f); continue; }
      let t; const raw = await f.arrayBuffer(); try { t = new TextDecoder(head[0] === 255 && head[1] === 254 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(raw); } catch { t = new TextDecoder('euc-kr').decode(raw); }
      try { if (/^\s*\{/.test(t) && t.includes('"yeobaek"')) await Exp.restore(JSON.parse(t)); else await refsIn(Bib.parse(t), f.name); } catch (e) { modal($t('읽지 못한 파일'), h('p', {}, `${f.name}: ${e.message}`)); }
    }
    if (pdfs.length) kindDlg(pdfs);
  }
  // 먼저 쓰임새를 고르고, 공부 자료만 한 번 더 나눈다
  function kindDlg(files) {
    const pic = n => files.find(f => f.name === n)?.photo, guess = n => S.sp === 'exam' ? 'exam' : catOf(S.sp) ? S.sp : /기출|모의고사|모의평가|시험지|문제지|past.?paper|過去問|模試|真题|真題|试卷|試卷/i.test(n) ? 'exam' : /악보|score|sheet|piano|sonata|etude|楽譜|乐谱|樂譜/i.test(n) ? 'score' : /교재|textbook|edition|\bed\b|개론|전공|教科書|教材|课本|課本/i.test(n) ? 'book' : /노트|강의|lecture|note|수업|ノート|講義|授業|笔记|讲义|筆記/i.test(n) || pic(n) ? 'note' : S.sp === 'study' ? 'book' : S.sp === 'score' ? 'score' : 'paper', vis = shown(), ks = files.map(f => { const k = guess(f.name); return vis.includes(spaceOf(k)) ? k : SPACES[vis[0]].kinds[0]; }), box = h('div', { class: 'klist' });
    const say = k => TYPES[k].f.map(x => x[1]).join(', ') + (({ paper: $t(', 참고문헌, 서지'), score: $t(', 메트로놈, 연습 기록'), exam: $t(', OMR, 타이머, 디데이, 채점'), book: $t(', 목차'), note: $t(', 목차'), sem: $t(', 목차') })[k] || '');
    const draw = () => fill(box, files.map((f, n) => { const pickK = k => { ks[n] = k; draw(); topical(); }, sp = spaceOf(ks[n]); return h('fieldset', {}, h('legend', {}, f.name.replace(/\.pdf$/i, '')), vis.length > 1 && Cats.choose(vis.map(k => [k, SPACES[k].name]), sp, k => pickK(SPACES[k].kinds[0]), $t('카테고리')), sp === 'study' && segs(SPACES.study.kinds.map(k => [k, TYPES[k].name]), ks[n], pickK, $t('종류')), h('p', { class: 'dim' }, say(ks[n]))); }), ks.includes('exam') && h('fieldset', { class: 'exbox' }, h('legend', {}, files.length > 1 ? $t('시험 정보 (기출문제에 함께 적용)') : $t('시험 정보')), xf)); const ex = { c: 5 }, xf = Exam.form(ex, () => {}); draw();
    const tp = h('input', { id: 'imptopic', list: 'topics', placeholder: $t('주제 (없어도 됩니다)'), value: S.topic }), topical = () => { tp.hidden = !ks.includes('paper'); }; topical();
    const m = modal(files.length === 1 ? $t('어떤 자료인가요?') : $t('자료 {0}개의 종류', files.length), [box, tp], [btn($t('불러오기'), async () => { m.done(); const made = []; for (let i = 0; i < files.length; i++) made.push(await addPDF(files[i], ks[i], ks[i] === 'paper' ? tp.value : '', ex)); render(); if (made.length === 1 && made[0]) App.open(made[0]); }, 'primary')]);
  }
  async function addPDF(f, kind, topic, ex) {
    const it = newItem(kind, { title: f.name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ') }); it.title = it.bib.title; if (topic?.trim()) it.topics = [topic.trim()]; if (kind === 'exam') it.ex = { c: 5, ...ex }; mark(it);
    try {
      const buf = await f.arrayBuffer(); let use = it; await (await V.loadPDF(buf)).destroy(); // 깨졌거나 암호가 걸린 파일은 여기서 걸러진다
      if (kind === 'paper') { toast($t('서지 정보를 찾는 중')); const id = f.bib ? { sure: f.bib } : await probe(buf).catch(e => { if (e?.name === 'PasswordException') throw e; return null; }); if (id) { const have = !Tour.on && Store.live().find(i => i.kind === 'paper' && !i.hasPdf && Bib.same(i.bib, id.sure || { doi: id.doi, title: id.title })); if (have) { use = have; if (topic?.trim()) use.topics = [...new Set([...use.topics || [], topic.trim()])]; } else if (id.sure) { it.bib = { ...it.bib, ...id.sure }; it.first = firstPage(id.sure.pages); } else { if (id.title.length > 15) it.bib.title = id.title; it.bib.doi = id.doi; } toast(have ? $t('서재에 있던 문헌에 PDF를 붙였습니다') : f.bib ? $t('서지를 채웠습니다') : id.sure ? $t('PubMed에서 서지를 채웠습니다') : $t('PubMed에서 확실한 짝을 찾지 못했습니다. 정리 칸에서 찾아 넣을 수 있습니다.')); } }
      await Store.putPDF(use, buf); if (use.ex) Exam.share(use.ex, use); if (use.local === 2) toast($t('32MB가 넘어 원본은 이 기기에만 저장됩니다. 필기는 계정에 저장됩니다.')); return use;
    } catch (e) { modal($t('불러오지 못했습니다'), h('p', {}, `${f.name}: ${e?.name === 'PasswordException' ? $t('암호가 걸린 PDF입니다. 암호를 푼 파일로 다시 넣어 주세요.') : e?.name === 'InvalidPDFException' ? $t('파일이 깨져 있습니다. 다시 내려받아 주세요.') : e?.message || $t('오류')}`)); return null; }
  }
  async function probe(buf) { const d = await V.loadPDF(buf); try { const old = V.pdf, lines = []; const meta = (await d.getMetadata().catch(() => null))?.info?.Title; for (let n = 1; n <= Math.min(2, d.numPages); n++) lines.push(...await linesOf(d, n)); V.pdf = old; return await PM.identify(lines, meta); } finally { d.destroy(); } }
  async function linesOf(d, n) { const o = { pdf: V.pdf, pages: V.pages }; V.pdf = d; V.pages = []; try { return await V.lines(n); } finally { V.pdf = o.pdf; V.pages = o.pages; } }
  async function attach(it) { const f = $('#file1'); f.value = ''; f.onchange = async () => { if (!f.files[0]) return; const b = await f.files[0].arrayBuffer(); try { await (await V.loadPDF(b)).destroy(); } catch { return toast($t('열 수 없는 PDF입니다')); } await Store.misc.del('misc', 'sizes|' + it.id); await Store.misc.del('misc', 'thumb|' + it.id); thumbs.delete(it.id); if (it.cut) it.cut = it.cut.filter(k => k[0] === 'b'); await Store.putPDF(it, b); App.open(it); }; f.click(); }

  // 열어 둔 노트에 PDF의 쪽을 이어 넣는다. 있던 쪽의 번호와 필기는 그대로 두고, 자리는 지금 쪽 다음이다
  const pickPages = (after, then) => Media.choose(l => addPages(l, after).then(then), 'application/pdf,.pdf');
  /** 이 노트의 PDF 쪽 하나를 바로 뒤에 한 번 더 넣는다 */
  const copyPage = async p => { const b = await Store.getPDF(V.it).catch(() => null); return b ? addPages([new Blob([b])], p, [p.n - 1]) : toast($t('원본 PDF가 이 기기에 없어 쪽을 더할 수 없습니다')); };
  async function addPages(files, after, only) {
    const it = V.it, at = (after || V.cur)?.key; if (!it) return; const D = PDFLib.PDFDocument;
    try {
      toast($t('PDF를 넣는 중')); const old = it.hasPdf ? await Store.getPDF(it).catch(() => null) : null; if (it.hasPdf && !old) return toast($t('원본 PDF가 이 기기에 없어 쪽을 더할 수 없습니다')); const doc = old ? await D.load(old.slice(0), { updateMetadata: false }) : await D.create(), n0 = doc.getPageCount();
      for (const f of files) { const s = await D.load(await f.arrayBuffer()); for (const p of await doc.copyPages(s, only || s.getPageIndices())) doc.addPage(p); } const n = doc.getPageCount(), add = Array.from({ length: n - n0 }, (_, i) => 'p' + (n0 + i + 1)), buf = (await doc.save()).slice().buffer; if (V.it !== it) return; V.flush(); const keys = V.pages.map(p => p.key); keys.splice(keys.indexOf(at) + 1 || keys.length, 0, ...add); it.order = keys;
      await Store.misc.del('misc', 'sizes|' + it.id); if (!n0) await Store.misc.del('misc', 'thumb|' + it.id); await Store.putPDF(it, buf); if (V.it !== it) return; await App.open(it, { p: add[0], y: 0 }); if (only) return add; toast(it.local === 2 ? $t('{0}쪽을 넣었습니다. 32MB가 넘어 원본은 이 기기에만 저장됩니다.', add.length) : $t('{0}쪽을 넣었습니다', add.length));
    } catch (e) { console.warn(e); toast(/encrypt/i.test(e?.message || '') ? $t('암호가 걸린 PDF라 넣을 수 없습니다') : $t('PDF를 넣지 못했습니다. 파일이 깨졌을 수 있습니다.')); }
  }
  // 노트를 보는 중에 놓거나 붙여넣은 파일: PDF면 이 노트에 넣을지, 새 자료로 둘지 묻는다
  function drop(files) { const p = files.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)); if (!p.length) return take(files); const m = modal($t('PDF 넣기'), h('p', {}, p.map(f => f.name).join(', ')), [btn($t('새 자료로'), () => { m.done(); take(files); }), btn($t('이 노트에 쪽으로'), () => { m.done(); addPages(p); }, 'primary')]); }

  async function refsIn(list, name) {
    list = list.filter(b => b.title); if (!list.length) throw new Error($t('문헌을 찾지 못했습니다.')); const topic = h('input', { id: 'reft', list: 'topics', placeholder: $t('주제 (없어도 됩니다)') }), fresh = list.filter((b, i) => (Tour.on || !Store.live().some(x => Bib.same(x.bib || {}, b))) && !list.slice(0, i).some(x => Bib.same(x, b)));
    const m = modal($t('{0}: 문헌 {1}개', name, list.length), [h('p', {}, fresh.length === list.length ? $t('모두 새 문헌입니다.') : $t('이미 있는 {0}개는 빼고 {1}개를 넣습니다.', list.length - fresh.length, fresh.length)), h('ul', { class: 'prev' }, fresh.slice(0, 8).map(b => h('li', {}, h('strong', {}, b.title), h('br'), [Bib.byline(b), b.year, b.journal].filter(Boolean).join(' · ')))), topic],
      [btn($t('{0}개 넣기', fresh.length), () => { fresh.forEach(b => { const { notes, ...r } = b, it = newItem(b.type === 'BOOK' ? 'book' : 'paper', { ...r, notes: '' }); if (notes) it.f[it.kind === 'book' ? 'unit' : 'summary'] = notes; if (topic.value.trim()) it.topics = [topic.value.trim()]; Store.putItem(it); }); m.done(); render(); toast(shown().includes('paper') ? $t('{0}개를 넣었습니다. PDF를 넣으면 DOI나 제목이 같은 문헌에 붙습니다.', fresh.length) : $t('{0}개를 넣었습니다. 논문을 숨겨 두어 홈에는 보이지 않습니다. 설정에서 켤 수 있습니다.', fresh.length)); }, 'primary')]);
  }

  // ── PubMed: target이 있으면 그 자료의 서지를 채우고, 없으면 서재에 담는다
  function pubmed(target) {
    if (!PM.on()) return toast($t('PubMed 커넥터를 쓸 수 없는 화면입니다')); const q = h('input', { type: 'search', id: 'pmq', placeholder: $t('제목, 저자, DOI, PMID'), value: target ? target.bib?.doi || target.bib?.pmid || titleOf(target) : Tour.on ? Sample.BIB.doi : '', enterKeyHint: 'search' }), box = h('div', { class: 'pml' }), go = async () => {
      if (!q.value.trim()) return; fill(box, h('p', { class: 'dim' }, $t('찾는 중')));
      try { const r = await PM.search(q.value); fill(box, !r.length && h('p', { class: 'empty' }, $t('결과가 없습니다. 낱말을 줄이거나 DOI로 찾아 보세요.')), r.map(b => { const have = !Tour.on && Store.live().find(i => Bib.same(i.bib || {}, b)); return h('article', { class: 'ref' }, h('div', {}, h('strong', {}, b.title), h('p', {}, [Bib.byline(b), b.year, b.journal].filter(Boolean).join(' · ')), h('div', { class: 'acts' }, target ? h('button', { type: 'button', onclick: () => { target.bib = { ...target.bib, ...b }; target.first = firstPage(b.pages) || target.first; Store.putItem(target); m.done(); if (V.it === target) { Panel.show(); App.title(); App.page(); } render(); toast($t('서지를 채웠습니다')); } }, $t('이 서지로 채우기')) : have ? h('button', { type: 'button', onclick: () => { m.done(); App.open(have); } }, $t('서재에서 열기')) : h('button', { type: 'button', onclick: e => { const n = newItem('paper', b); if (S.topic && ['all', 'paper'].includes(S.sp)) n.topics = [S.topic]; Store.putItem(n); e.currentTarget.disabled = true; e.currentTarget.textContent = $t('담았습니다'); render(); } }, $t('서재에 담기')), b.doi && h('a', { href: 'https://doi.org/' + encodeURI(b.doi), target: '_blank', rel: 'noopener' }, 'DOI')), b.abstract && h('details', {}, h('summary', {}, $t('초록')), h('p', { class: 'abs' }, b.abstract)))); }), r.length ? h('p', { class: 'dim' }, $t('출처: PubMed. PDF 원문은 학술지나 도서관에서 받아 넣어 주세요.')) : null); }
      catch (e) { fill(box, h('p', { class: 'empty' }, PM.why(e))); }
    };
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go(); }); const m = modal(target ? $t('PubMed에서 서지 채우기') : $t('PubMed에서 찾기'), [h('div', { class: 'inline' }, q, btn($t('찾기'), go, 'primary')), box]); m.classList.add('tall'); if (target) go(); else q.focus();
  }
  /** 나눠 보던 프로젝트나 과를 새 기록에도 적어 둔다 */
  const mark = it => { const M = mainOf(it.kind); if (S.pv && it.kind === S.sp && M) (it.p ||= {})[M[0]] = M[3] === 'm' ? [S.pv] : S.pv; };
  /** 빈 노트를 만들어 저장한다. pk는 ink(필기 노트)나 text(글 노트) */
  function fresh(kind, pk, title, paper, topics = [], pc) {
    const it = newItem(kind, { title: title || (clinOf(kind) ? $t('케이스') : TYPES[kind].name) + ' ' + today() }); if (TYPES[kind].bib.includes('date')) it.bib.date = today(); it.topics = topics; if (paper) it.paper = paper; if (pc) it.pc = pc; it.ml = it.mr = 0; mark(it);
    it.blanks = [pk === 'text' ? { id: uid(), after: '', w: 440, h: 623, k: 'text' } : { id: uid(), after: '', w: 595, h: 842 }]; if (pk === 'text') { V.tool = 'hand'; if (kind === 'note' || kind === 'sem') it.doc = 0; } Store.putItem(it); return it;
  }
  function blankDlg() {
    const can = shown().filter(s => s !== 'exam'), first = s => s === 'study' ? 'note' : s; if (!can.length) can.push('study'); let kind = first(can.includes(S.sp) ? S.sp : can.find(s => s !== 'paper') || can[0]), paper = newItem(kind).paper, pc = newItem(kind).pc, pk = pref.get('pk', 'ink');
    const t = h('input', { id: 'nbt', placeholder: $t('이름 (없으면 날짜로)'), 'aria-label': $t('이름') }), box = h('div'), draw = () => fill(box, can.length > 1 && [h('h3', {}, $t('카테고리')), Cats.choose(can.map(s => [s, SPACES[s].name]), spaceOf(kind), s => { kind = first(s); paper = newItem(kind).paper; draw(); }, $t('카테고리'))], spaceOf(kind) === 'study' && [h('h3', {}, $t('공부 종류')), segs(['note', 'sem'].map(k => [k, TYPES[k].name]), kind, k => { kind = k; paper = newItem(k).paper; draw(); }, $t('공부 종류'))], clinOf(kind) && h('p', { class: 'dim' }, $t('환자 이름, 등록번호처럼 누구인지 알 수 있는 내용은 적지 마세요.')), h('h3', {}, $t('노트 종류')), App.pageKind(pk, k => { pk = k; draw(); }), h('p', { class: 'dim' }, pk === 'text' ? $t('글이 먼저인 쪽입니다. 펜으로도 쓸 수 있습니다.') : $t('펜이 먼저인 쪽입니다. 글도 쓸 수 있습니다.')), pk !== 'text' && [h('h3', {}, $t('노트 모양')), App.papers(kind, paper, k => { paper = k; draw(); }, 1, pc)], App.tones(pc, k => { pc = k; draw(); })); draw();
    const m = modal(clinOf(kind) ? $t('새 케이스') : $t('빈 노트 만들기'), [t, box], [btn($t('만들기'), () => { if (!Tour.on) pref.set('pk', pk); const it = fresh(kind, pk, t.value.trim(), paper, S.topic && spaceOf(kind) === S.sp ? [S.topic] : [], pc); m.done(); App.open(it); }, 'primary')]);
  }
  function init() {
    add($('#badd'), [icon('plus'), h('span', {}, $t('추가'))]); $('#badd').onclick = addMenu;
    $('#file').addEventListener('change', e => take([...e.target.files])); $('#q').addEventListener('input', e => { S.q = e.target.value; render(); });
    $('#sby').onchange = e => set({ [S.sp === 'exam' ? 'byx' : 'by']: e.target.value }); $('#ssort').onchange = e => set({ sort: e.target.value }); $('#stf').onchange = e => set({ st: e.target.value });
    const P = () => [...picked].map(i => Store.items.get(i)).filter(Boolean); $('#ptopic').onclick = () => picked.size && topicDlg(P()); $('#pexp').onclick = () => Exp.library(P().filter(i => TYPES[i.kind].cite)); $('#pmove').onclick = () => picked.size && Cats.move(P(), stopPick); $('#pdel').onclick = () => picked.size && del(P()); $('#pend').onclick = stopPick; $('#pgrp').onclick = () => Grp.make(P(), stopPick); $('#ptwo').onclick = () => { const a = P(); stopPick(); Cite.pair(...a); }; $('#pcmp').onclick = () => { const a = P(); stopPick(); Papers.table(a); }; $('#pconti').onclick = () => { const a = P(); stopPick(); Conti.make(a); };
    holdPick();
    let t; Store.onchange(() => { clearTimeout(t); t = setTimeout(() => { status(); if (!$('#library').contains(document.activeElement) || document.activeElement.tagName !== 'SELECT') render(); }, 80); });
  }
  const only = f => { S.topic = S.st = ''; set({ f }); $('.shelf').scrollTop = 0; };
  return { space: () => S.sp, hay, restore, fresh, pickPages, addPages, copyPage, drop, only, topics: topicDlg, init, render, select, take, addPDF, attach, pubmed, blankDlg, forget: id => thumbs.delete(id) };
})();
