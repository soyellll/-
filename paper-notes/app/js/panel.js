'use strict';
// 오른쪽 정리 칸. 자료 종류에 따라 보이는 탭과 칸이 달라진다.
const Panel = (() => {
  let tab = 'info', it = null; const body = () => $('#pbody');
  let chat = [], draft = null, saveT;
  const later = () => { clearTimeout(saveT); saveT = setTimeout(flush, 450); };
  const flush = () => { clearTimeout(saveT); if (saveT && it) { Store.putItem(it); Doc.sync(); } saveT = 0; };
  function area(val, ph, on, id) { const t = h('textarea', { rows: 2, placeholder: ph, value: val || '', id, oninput: () => { grow(t); on(t.value); }, onfocus: () => grow(t), onblur: () => { flush(); grow(t); } }); requestAnimationFrame(() => t.isConnected && grow(t)); return t; }
  const where = (p, y, x) => h('button', { type: 'button', class: 'at', onclick: () => leaveFor(() => V.jump(p.key, y, x)) }, V.name(p));

  const over = () => innerWidth <= 1000;
  // 휴대폰에서는 정리 칸이 종이를 덮으므로, 자리로 옮겨 갈 때 닫는다
  const leaveFor = f => { if (over()) toggle(false); f(); };

  function open(item) { flush(); it = item; chat = []; draft = null; if (!hasTab(tab)) tab = 'info'; tabs(); show(); }
  // PDF가 없는 노트와, 목차를 직접 만든 자료에는 목차 탭이 있다
  const hasTab = t => t === 'toc' ? (it.kind === 'score' || !it.hasPdf || V.it === it && V.pages.some(p => [...p.objs.values()].some(o => o.t === 'o'))) : TYPES[it.kind].tabs.includes(t) || t === 'quote' && V.it === it && V.all('q').length > 0;
  const tabList = () => { const a = TYPES[it.kind].tabs.filter(hasTab); if (!a.includes('toc') && hasTab('toc')) a.push('toc'); if (hasTab('quote')) a.push('quote'); return a; }; // 옮길 문장은 예전에 담아 둔 것이 있을 때만 보인다
  function tabs() { fill($('#ptabs'), tabList().filter(t => t !== 'ai' || AI.on() || !!window.nativeNote && V.canPick()).map(t => h('button', { type: 'button', role: 'tab', 'aria-selected': t === tab, onclick: () => { if (!it) return; flush(); tab = t; tabs(); show(); } }, t === 'ai' && !AI.on() && !Trans.on() ? $t('요약') : TABS[t]))); $('#ptabs [aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  function go(t) { if (!hasTab(t)) return; tab = t; tabs(); show(); if ($('#reader').classList.contains('nopanel')) toggle(true); }
  function toggle(on, keep) { const r = $('#reader'); r.classList.toggle('nopanel', on == null ? undefined : !on); if (!over() && !keep) pref.set('panel', !r.classList.contains('nopanel')); if (!r.classList.contains('nopanel')) { Exam.small(); if (it?.kind === 'exam' && tab === 'info') show(); } // 점수는 OMR에서 바뀐다
    $$('#pbody textarea').forEach(grow); }
  const show = () => { if (it) ({ info, quote, word, ref, memo, ai, toc })[tab](); };

  // 정리
  function info() {
    const T = TYPES[it.kind], ti = h('input', { id: 'topicin', placeholder: $t('주제 더하기'), list: 'topics', enterKeyHint: 'done' }), addT = () => { if (ti.value.trim()) { setTopics(it, [...it.topics || [], ti.value]); info(); } };
    ti.addEventListener('change', addT);
    fill(body(),
      h('section', { class: 'row2' }, h('label', {}, $t('상태'), h('select', { onchange: e => { it.st = e.target.value; Store.putItem(it); Doc.sync(); } }, T.st.map(s => h('option', { value: s, selected: s === it.st }, $t(s))))),
        it.kind !== 'wrong' && h('label', {}, $t('카테고리'), h('select', { onchange: e => { flush(); setKind(it, e.target.value); open(it); App.bar(); Doc.open(it); V.fit(); } }, kinds().map(k => h('option', { value: k, selected: k === it.kind }, TYPES[k].name))))),
      (propsOf(it).length > 0 || labOf(it.kind) || clinOf(it.kind)) && h('section', { class: 'dprops' }, Doc.props(it, () => { info(); Doc.sync(); })),
      it.kind === 'paper' && h('section', {}, h('h3', {}, $t('주제')), h('div', { class: 'chips' }, (it.topics || []).map(t => h('span', { class: 'chip' }, t, h('button', { type: 'button', 'aria-label': $t('{0} 빼기', t), onclick: () => { setTopics(it, it.topics.filter(x => x !== t)); info(); } }, '×'))), ti)),
      it.kind === 'score' && scoreTools(), it.kind === 'exam' && Exam.panel(it, later), it.kind === 'wrong' && Wrong.panel(it),
      fieldsOf(it).map(([k, n, ph, start]) => h('section', { data: { f: k } }, h('h3', {}, n), !Doc.on(it) && Proto.beside(it, k), Blocks.edit({ value: it.f?.[k], ph, start, due: Due.on(it.kind), id: 'f-' + k, on: v => { (it.f ||= {})[k] = v; later(); } }), !Doc.on(it) && Case.cut(it, start) && h('button', { type: 'button', class: 'dlast', onclick: () => { flush(); Run.paste(it, info, Case.cuts(it, k)); } }, $t('붙여넣어 단계로 나누기')))),
      T.tabs.includes('ref') && h('section', { class: 'link' }, btn($t('참고문헌'), () => go('ref'))),
      h('section', { class: 'bib' }, h('h3', {}, it.kind === 'paper' ? $t('서지 정보') : $t('자료 정보')), T.bib.map(k => {
        const v = k === 'authors' ? (it.bib?.authors || []).join('\n') : it.bib?.[k] || '', set = x => { it.bib ||= Bib.blank(); it.bib[k] = k === 'authors' ? x.split('\n').map(s => s.trim()).filter(Boolean) : x.trim(); if (k === 'pages' && it.kind === 'paper' && !it.first) it.first = firstPage(x); later(); if (k === 'title') App.title(); };
        const n = k === 'authors' && it.kind === 'score' ? $t('작곡가') : BIBN[k]; return h('label', { class: 'bl' }, h('span', {}, n), k === 'authors' || k === 'title' ? area(v, k === 'authors' ? $t('한 줄에 한 명') : '', set, 'b-' + k) : h('input', { id: 'b-' + k, type: k === 'date' ? 'date' : 'text', value: v, oninput: e => set(e.target.value), onblur: flush }));
      }), !['score', 'exam', 'wrong'].includes(it.kind) && h('label', { class: 'bl' }, h('span', {}, $t('1쪽의 번호')), h('input', { id: 'b-first', inputMode: 'numeric', value: it.first || '', placeholder: $t('예: 1195'), oninput: e => { it.first = e.target.value.replace(/\D/g, ''); later(); App.page(); } }))),
      it.kind === 'paper' && h('section', { class: 'link' }, PM.on() && btn($t('PubMed에서 서지 채우기'), () => Lib.pubmed(it), 'primary'), it.bib?.doi && h('a', { class: 'btn', href: 'https://doi.org/' + encodeURI(it.bib.doi), target: '_blank', rel: 'noopener' }, $t('DOI 열기')), it.bib?.pmid && h('a', { class: 'btn', href: 'https://pubmed.ncbi.nlm.nih.gov/' + encodeURIComponent(it.bib.pmid) + '/', target: '_blank', rel: 'noopener' }, $t('PubMed 열기'))),
      it.bib?.pmid && h('p', { class: 'dim' }, $t('서지 출처: PubMed')),
      it.bib?.abstract && h('details', {}, h('summary', {}, $t('초록')), h('p', { class: 'abs' }, it.bib.abstract)));
    fill($('#topics'), allTopics().map(t => h('option', { value: t })));
  }

  // 악보: 키·송폼과 연습 기록. 메트로놈은 종이 위의 작은 창(metro.js)
  function scoreTools() {
    const min = h('input', { id: 'pmin', type: 'number', min: 1, max: 600, placeholder: $t('분'), inputMode: 'numeric' }), txt = h('input', { id: 'ptxt', placeholder: $t('무엇을 연습했는지') });
    const log = it.log || [], sum = log.filter(l => l.d >= new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10)).reduce((s, l) => s + l.m, 0);
    return [Song.panel(it, info), h('section', {}, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!it.turn, onchange: e => { it.turn = e.target.checked ? 1 : 0; Store.putItem(it); V.fit(); } }), $t('한 쪽씩 넘기기 (화면 좌우를 톡, 페달·방향키)'))),
      h('section', {}, h('h3', {}, $t('연습 기록'), sum ? h('small', {}, $t(' 최근 7일 {0}분', sum)) : null), h('div', { class: 'plog' }, min, txt, btn($t('적기'), () => { if (!+min.value) return min.focus(); (it.log ||= []).unshift({ d: today(), m: +min.value, t: txt.value.trim() }); Store.putItem(it); info(); })), log.slice(0, 20).map((l, i) => h('div', { class: 'logl' }, h('span', {}, l.d.slice(5).replace('-', '/')), h('b', {}, $t('{0}분', l.m)), h('span', {}, l.t), ibtn($t('기록 지우기'), 'x', () => { it.log.splice(i, 1); Store.putItem(it); info(); }, 'tiny'))))];
  }

  // 옮길 문장
  function quote() {
    const q = V.all('q'); const cite = o => $t('"{0}" ({1}{2}{3}쪽)', o.o.x, [Bib.byline(it.bib), it.bib?.year].filter(Boolean).join(', '), it.bib?.year ? ', ' : '', V.label(o.p.key));
    fill(body(), !q.length && h('p', { class: 'empty' }, $t('없습니다')),
      q.map(o => h('article', { class: 'q' }, h('div', { class: 'qh' }, where(o.p, o.y, o.o.r[0][0]), ibtn($t('빼기'), 'x', () => { V.remove(o.p, o.o); quote(); }, 'tiny')), h('blockquote', {}, o.o.x), Papers.acts(o.o.x, it.bib, cite(o)), area(o.o.v, $t('이 문장을 어디에 쓸지'), debounceEdit(o)))),
      q.length > 1 && h('section', { class: 'link' }, btn($t('모두 복사'), () => copyText(q.map(cite).join('\n\n')))));
  }
  function debounceEdit(o) { let t; return v => { clearTimeout(t); t = setTimeout(() => { const c = o.p.objs.get(o.o.id); if (c) V.edit(o.p, c, { v }, false); }, 500); }; }

  // 단어
  function word() { const my = it, box = h('div', { class: 'words' }); fill(body(), box); Words.view(box, my, w => leaveFor(() => V.jump(w.p, w.y, w.cx))); }

  // 메모
  function memo() {
    const l = V.all('n', 't', 'k', 'm', 'f').filter(o => !(o.o.t === 'k' && o.o.ret)); const nm = { n: $t('메모'), k: $t('연결'), f: $t('접은 곳') };
    fill(body(), !l.length && h('p', { class: 'empty' }, $t('메모, 형광펜, 연결, 접은 곳이 쪽 순서로 모입니다. 누르면 그 자리로 갑니다.')),
      l.map(({ p, o, y }) => h('button', { type: 'button', class: 'ml', style: '--c:' + ('nmt'.includes(o.t) ? o.c : 'var(--ink)'), onclick: () => leaveFor(() => V.jump(p.key, o.t === 'n' || o.t === 't' ? o.y : y, o.r ? o.r[0][0] + o.r[0][2] / 2 : o.x)) }, h('i'), h('span', {}, o.t === 'n' ? (o.v || o.q || (o.im ? $t('PDF 캡처') : $t('빈 메모'))) : o.t === 't' ? o.v : o.t === 'm' ? o.x : o.t === 'k' ? '→ ' + (o.v || '') : `${nm.f}${o.o ? $t(' (펴 둠)') : ''}`), h('small', {}, V.name(p)))));
  }

  // 목차
  async function toc() {
    const my = it, pdf = V.pdf, mine = Toc.rows(leaveFor, true), how = h('p', { class: 'empty' }, it.kind === 'score' ? $t('악보를 길게 눌러 ‘키와 송폼’에 곡 이름을 적으면 목차가 됩니다.') : $t('목차가 없습니다. 올가미로 글씨를 고르거나 글을 쓰면서 ‘목차’를 누르세요.')); fill(body(), mine, pdf && toc.of !== pdf && h('p', { class: 'dim' }, $t('목차 읽는 중')), !pdf && !mine.length && how);
    if (!pdf) return; if (toc.of !== pdf) { const o = await pdf.getOutline().catch(() => null); if (my !== it || V.pdf !== pdf) return; toc.of = pdf; toc.v = o || []; if (tab !== 'toc') return; } const o = toc.v;
    const list = (a, d) => a.map(e => [h('button', { type: 'button', class: 'tl', style: `padding-left:${12 + d * 16}px`, onclick: () => leaveFor(async () => { try { const t = typeof e.dest === 'string' ? await V.pdf.getDestination(e.dest) : e.dest, i = typeof t[0] === 'object' ? await V.pdf.getPageIndex(t[0]) : t[0]; const p = V.page('p' + (i + 1)); V.goto({ p: p.key, y: t[1]?.name === 'XYZ' && t[3] ? clamp(p.h - t[3], 0, p.h) : 0 }, true); } catch { toast($t('이 목차 항목은 위치를 알 수 없습니다')); } }) }, e.title), e.items?.length && d < 3 ? list(e.items, d + 1) : null]);
    const now = Toc.rows(leaveFor, true); fill(body(), now, now.length > 0 && o.length > 0 && h('h3', { class: 'tph' }, $t('PDF의 목차')), list(o, 0), !now.length && !o.length && how);
  }

  // 참고문헌
  const refsDoc = () => V.ann?.docs.get('refs')?.v || [];
  const putRefs = v => V.ann.put('refs', { u: Date.now(), v });
  const refBib = r => r.b ? { ...Bib.blank(), ...r.b, pmid: r.b.pmid || r.pmid } : { ...Bib.blank(), title: r.x, year: Bib.year(r.x), doi: r.doi, pmid: r.pmid };
  function ref() {
    const l = refsDoc(), q = h('input', { type: 'search', id: 'refq', placeholder: $t('{0}개에서 찾기', l.length), oninput: () => rows(q.value) }), box = h('div');
    const rows = f => fill(box, l.filter(r => !f || (r.x + ' ' + r.n).toLowerCase().includes(f.toLowerCase())).map(r => {
      const b = r.b, have = Store.live().find(i => i.bib && Bib.same(i.bib, b || { doi: r.doi, pmid: r.pmid }));
      return h('article', { class: 'ref' }, h('b', {}, r.n), h('div', {}, b?.title ? [h('strong', {}, b.title), h('p', {}, [Bib.byline(b), b.year, b.journal].filter(Boolean).join(' · '))] : h('p', {}, r.x),
        h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => leaveFor(() => { const t = (V.page('p' + r.p)?.text || []).find(t => Math.abs(t.y - r.y) < 6 && t.s.trim().length > 5 && r.x.includes(t.s.trim())); V.jump('p' + r.p, r.y + 4, t && t.x + t.w / 2); }) }, $t('원문 위치')), have ? h('button', { type: 'button', onclick: () => App.open(have) }, $t('서재에서 열기')) : PM.on() ? h('button', { type: 'button', onclick: e => addRef(r, e.currentTarget) }, $t('PubMed에서 담기')) : h('button', { type: 'button', onclick: () => { const n = newItem('paper', refBib(r)); n.from = it.id; Store.putItem(n); ref(); } }, $t('서재에 담기')), (b?.doi || r.doi) && h('a', { href: 'https://doi.org/' + encodeURI(b?.doi || r.doi), target: '_blank', rel: 'noopener' }, 'DOI'), h('button', { type: 'button', onclick: () => copyText(b ? Bib.cite(b) : r.x) }, $t('복사')))));
    }));
    fill(body(), h('section', { class: 'link' }, btn(l.length ? $t('다시 뽑기') : $t('참고문헌 뽑기'), extract, l.length ? '' : 'primary'), l.length && AI.on() && btn($t('AI로 저자·제목 나누기'), split), l.length && btn($t('EndNote로 내보내기'), () => Exp.refs(l.map(refBib), $t('{0} 참고문헌', titleOf(it))))),
      l.length ? q : h('p', { class: 'empty' }, $t('PDF 끝의 참고문헌 목록을 찾아 하나씩 나눕니다. 담은 문헌은 서재에 ‘안 읽음’으로 들어갑니다.')), box); rows('');
  }
  async function extract() {
    if (!V.pdf) return toast($t('PDF가 있어야 뽑을 수 있습니다')); const n = V.pdf.numPages, lines = []; fill(body(), h('p', { class: 'dim', id: 'exst' }, $t('글자 읽는 중')));
    for (let i = 1; i <= n; i++) { lines.push(...await V.lines(i)); const s = $('#exst'); if (s) s.textContent = $t('글자 읽는 중 {0}/{1}쪽', i, n); }
    const r = Bib.extractRefs(lines); if (r.length) putRefs(r); if (tab === 'ref') ref(); toast(r.length ? $t('참고문헌 {0}개를 뽑았습니다', r.length) : $t('참고문헌 목록을 찾지 못했습니다. 스캔한 PDF이거나 제목이 다를 수 있습니다.'));
  }
  async function split(e) {
    const b = e.currentTarget; b.disabled = true; const l = structuredClone(refsDoc()), todo = l.filter(r => !r.b);
    try { for (let i = 0; i < todo.length; i += 25) { b.lastChild.textContent = $t('나누는 중 {0}/{1}', i, todo.length); const part = todo.slice(i, i + 25); for (const x of await AI.refs(part)) { const r = part.find(q => q.n === +x.n); if (!r || !x.title) continue; const g = k => typeof x[k] === 'string' || typeof x[k] === 'number' ? String(x[k]) : ''; r.b = { type: 'JOUR', title: g('title'), authors: Array.isArray(x.authors) ? x.authors.map(String) : [], journal: g('journal'), year: Bib.year(g('year')), volume: g('volume'), issue: g('issue'), pages: g('pages'), doi: r.doi || (Bib.norm(r.x).includes(Bib.norm(g('doi'))) ? g('doi') : ''), pmid: r.pmid }; } putRefs(l); } }
    catch (x) { toast(AI.why(x)); } if (tab === 'ref') ref();
  }
  async function addRef(r, b) {
    b.disabled = true; b.textContent = $t('찾는 중');
    try {
      let f = null; if (r.doi || r.pmid) [f] = await PM.search(r.doi || r.pmid, 1);
      if (!f) { const t = r.b?.title || (r.x.match(/(?:\(\d{4}[a-z]?\)\.?|\.)\s*([^.]{25,})\./) || [])[1]; if (t) { const c = await PM.search(t.replace(/[^\p{L}\p{N}\s-]/gu, ' ') + '[Title]', 4); f = c.find(x => Bib.norm(r.x).includes(Bib.norm(x.title))) || null; } }
      if (!f) { b.textContent = $t('PubMed에 없음'); if (await ask($t('PubMed에서 찾지 못했습니다'), $t('뽑은 글 그대로 서재에 담을까요? 서지는 나중에 고칠 수 있습니다.'), $t('그대로 담기'))) { const n = newItem('paper', refBib(r)); Store.putItem(n); ref(); } return; }
      const l = structuredClone(refsDoc()), q = l.find(x => x.n === r.n && x.x === r.x); q.b = { ...f, abstract: '', keywords: [] }; putRefs(l); const n = newItem('paper', f); Store.putItem(n); toast($t('서재에 담았습니다'), [$t('열기'), () => App.open(n)]); ref();
    } catch (e) { b.disabled = false; b.textContent = $t('PubMed에서 담기'); toast(PM.why(e)); }
  }

  // 번역·요약
  function ai() {
    const n = V.pdf?.numPages || 0, cur = +(V.cur?.n || 1); if (!n) return fill(body(), h('p', { class: 'empty' }, $t('PDF를 넣으면 번역하고 요약할 수 있습니다.')));
    const to = pref.get('to', MINE), out = h('div', { class: 'tr' }), key = () => 'tr~p' + cur + (to === '한국어' ? '' : '~' + Object.keys(LANGS).find(k => LANGS[k][2] === to)), had = V.ann.docs.get(key())?.v;
    if (had) out.textContent = had;
    const run = async e => { const b = e.currentTarget; if (b.dataset.on) return AI.stop(); b.dataset.on = 1; b.lastChild.textContent = $t('멈추기'); out.textContent = $t('번역하는 중'); try { const k = key(), ann = V.ann, t = await AI.page(cur, to, q => { out.textContent = q.text; }); ann.put(k, { u: Date.now(), v: t.slice(0, 60000) }); if (it && tab === 'ai' && out.isConnected) ai(); } catch (x) { out.textContent = x.text || (x.code === 'scan' ? $t('스캔한 쪽이라 글자를 읽을 수 없습니다.') : AI.why(x)); delete b.dataset.on; b.lastChild.textContent = $t('이 쪽 번역'); } };
    const a = h('input', { type: 'number', id: 'ra', min: 1, max: n, value: n > 60 ? cur : 1 }), z = h('input', { type: 'number', id: 'rz', min: 1, max: n, value: n > 60 ? Math.min(n, cur + 29) : n }), rg = () => [clamp(+a.value || 1, 1, n), clamp(+z.value || n, 1, n)].sort((x, y) => x - y);
    const st = Store.settings(), sum = async e => { const b = e.currentTarget; if (b.dataset.on) return AI.stop(); b.dataset.on = 1; b.lastChild.textContent = $t('멈추기'); try { const r = await AI.summary(it.kind, ...rg(), Store.settings().research, p => { msg.textContent = $t('{0}쪽까지 읽는 중', p); }); draft = r; } catch (x) { msg.textContent = x.code === 'scan' ? $t('스캔한 PDF라 글자를 읽을 수 없습니다.') : AI.why(x); delete b.dataset.on; b.lastChild.textContent = $t('요약하기'); return; } if (tab === 'ai') ai(); };
    const msg = h('p', { class: 'dim' }), DN = { motive: $t('학습동기'), summary: $t('핵심 요약'), method: $t('연구방법'), mine: $t('내 연구와 이어지는 점'), limit: $t('한계'), terms: $t('중요 개념'), question: $t('확인 질문') }, slot = { limit: 'summary', ...(it.kind === 'book' ? { summary: 'unit', question: 'unsure' } : it.kind === 'etc' ? { terms: 'summary', question: 'summary' } : { terms: 'summary' }) };
    const q = h('textarea', { rows: 2, id: 'askq', placeholder: $t('이 자료에 대해 물어보기') }), log = h('div', { class: 'chat' }, chat.map(c => h('p', { class: c.role }, c.content)));
    const send = async e => { const t = q.value.trim(); if (!t) return; const b = e.currentTarget; b.disabled = true; q.value = ''; const p = h('p', { class: 'assistant' }, $t('읽는 중')); log.append(h('p', { class: 'user' }, t), p); try { const r = await AI.ask(t, chat.slice(-6), ...rg(), x => { p.textContent = x.text; }); chat.push({ role: 'user', content: t }, { role: 'assistant', content: r }); } catch (x) { p.textContent = x.text || AI.why(x); } b.disabled = false; };
    const beside = Trans.on() && btn($t('나란히 보기'), Trans.open), brief = async e => { const b = e.currentTarget; b.disabled = true; try { const t = await Trans.brief(it.kind, ...rg()); await copyText(t); toast($t('복사했습니다. 쓰시는 AI에 붙여넣으세요.')); } catch (x) { toast(x.code === 'scan' ? $t('스캔한 PDF라 글자를 읽을 수 없습니다.') : String(x?.message || $t('복사하지 못했습니다'))); } b.disabled = false; };
    // 앱에서는 기기의 번역을 쓰고, 요약은 쓰는 AI에 붙여넣을 글을 만들어 준다
    if (!AI.on()) return fill(body(), beside && h('section', {}, h('h3', {}, $t('번역')), h('div', { class: 'link' }, beside)), h('section', {}, h('h3', {}, $t('요약')), h('div', { class: 'range' }, 'PDF ', a, ' ~ ', z, LANG === 'en' ? '' : $t('쪽')), h('div', { class: 'link' }, btn($t('AI에 물어볼 글 복사'), brief)), h('p', { class: 'dim' }, $t('정리해 달라는 말과 논문의 글을 함께 복사합니다.'))));
    fill(body(),
      h('section', {}, h('h3', {}, $t('{0}쪽 번역', V.label('p' + cur))), h('div', { class: 'link' }, btn(had ? $t('다시 번역') : $t('이 쪽 번역'), run, had ? '' : 'primary'), h('select', { 'aria-label': $t('번역할 언어'), onchange: e => { pref.set('to', e.target.value); ai(); } }, [...new Set([MINE, LANG === 'en' ? '한국어' : '영어', '한국어'])].map(x => h('option', { value: x, selected: x === to }, $t('{0}로', $t(x))))), had && btn($t('복사'), () => copyText(had)), beside), out),
      h('section', {}, h('h3', {}, $t('요약과 정리 초안')), h('div', { class: 'range' }, 'PDF ', a, ' ~ ', z, LANG === 'en' ? '' : $t('쪽')), it.kind === 'paper' && h('details', { open: !st.research }, h('summary', {}, $t('내 연구 소개')), area(st.research, $t('한두 문장으로 적어 두면 이어지는 점도 제안합니다'), v => { clearTimeout(ai.t); ai.t = setTimeout(() => Store.putItem({ ...Store.settings(), research: v }), 600); }, 'research')), h('div', { class: 'link' }, btn(draft ? $t('다시 요약') : $t('요약하기'), sum, draft ? '' : 'primary')), msg,
        draft && [h('p', { class: 'dim' }, $t('AI가 쓴 초안입니다. 원문과 대조한 뒤 넣으세요.{0}', draft.full ? '' : $t(' 길어서 {0}쪽까지만 읽었습니다.', draft.used))), Object.entries(draft.r).filter(([k]) => DN[k]).map(([k, v]) => { v = Array.isArray(v) ? v.join('\n') : String(v); const fk = TYPES[it.kind].f.some(x => x[0] === k) ? k : TYPES[it.kind].f.some(x => x[0] === (slot[k] || 'summary')) ? slot[k] || 'summary' : TYPES[it.kind].f[0][0]; return h('article', { class: 'q' }, h('div', { class: 'qh' }, h('b', {}, DN[k]), btn($t('‘{0}’에 넣기', TYPES[it.kind].f.find(x => x[0] === fk)?.[1]), () => { const o = it.f?.[fk]; (it.f ||= {})[fk] = (o ? o + '\n' : '') + (fk === k ? '' : DN[k] + '\n') + v; Store.putItem(it); toast($t('정리 칸에 넣었습니다'), [$t('보기'), () => go('info')]); }, 'small')), h('div', { class: 'pagetext' }, pageLinks(v))); })]),
      h('section', {}, h('h3', {}, $t('물어보기')), log, q, h('div', { class: 'link' }, btn($t('묻기'), send, 'primary'))));
  }
  // '(PDF 3쪽)'을 누르면 그 쪽으로
  const PDFP = /(\(PDF (?:p\. ?|第 ?)?\d+(?: ?(?:쪽|ページ|页|頁))?\))/, MINE = LANGS[LANG][2];
  function pageLinks(t) { return t.split(PDFP).map(s => { const m = PDFP.test(s) && /\d+/.exec(s); return m && V.page('p' + m[0]) ? h('button', { type: 'button', class: 'at', onclick: () => V.goto({ p: 'p' + m[0], y: 0 }, true) }, $t('{0}쪽', m[0])) : s; }); }

  return {
    open, go, toggle, show, show2: t => { if (it && tab === t) show(); }, close: () => { flush(); it = null; fill($('#ptabs')); fill(body()); },
    toc() { if (!it) return; if (!hasTab(tab)) tab = 'info'; tabs(); if (tab === 'toc') toc(); },
    changed(k) { if (!it || body().contains(document.activeElement)) return; if (k === 'obj' && ['memo', 'quote', 'toc'].includes(tab) || k === 'doc' && ['ref', 'ai'].includes(tab)) show(); },
    page() { if (it && tab === 'ai' && !$('#pbody [data-on]') && !body().contains(document.activeElement)) ai(); },
    flush, refresh() { if (it && tab === 'info' && !body().contains(document.activeElement)) show(); },
  };
})();
