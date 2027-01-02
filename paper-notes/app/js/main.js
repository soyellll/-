'use strict';
const App = (() => {
  const TOOLS = [['hand', $t('넘기기')], ['pen', $t('펜'), 1], ['marker', $t('형광펜')], ['eraser', $t('지우개')], ['lasso', $t('올가미')], ['grade', $t('채점')], ['music', $t('음표'), 1], ['text', $t('글자')], ['put', $t('넣기'), 1], ['more', $t('도구')]];
  // 늘 쓰는 도구만 밖에 두고, 가끔 쓰는 것은 두 묶음에 담는다. 고른 도구가 있으면 묶음 단추가 그 도구로 바뀐다
  const GROUP = { put: [['note', $t('메모')]], more: [['link', $t('연결')], ['tape', $t('테이프')], ['fold', $t('접기')]] };
  const HINT = { note: $t('메모를 놓을 자리를 누르세요'), link: $t('시작할 자리와 갈 곳을 차례로 누르세요'), fold: $t('접을 부분을 위아래로 끄세요'), hand: '' };
  const savePens = () => pref.set('pens', V.pen);
  function setTool(t) { V.binding = null; Exam.small(); Metro.small(); if (innerWidth <= 1000) Panel.toggle(false); if (V.tool !== t) V.hidePop(); V.tool = t; pref.set('tool', t); V.cancelLink(); bar(); if (t === 'music' && !pref.get('tipMus')) { pref.set('tipMus', 1); toast($t('오선을 누르면 놓이고, 놓은 것은 끌어서 옮깁니다. 누르면 고칠 수 있습니다.')); } if (t === 'text' && !V.canPick() && !pref.get('tipText')) { pref.set('tipText', 1); toast(V.canPick() ? $t('낱말은 누르고, 문장은 끌어서 고르세요') : $t('쓸 자리를 누르세요')); } }
  // 애플펜슬 몸통을 두 번 톡톡: 지우개로, 다시 하면 쓰던 도구로. 아이패드 앱이 부른다(사파리는 이 동작을 웹에 알려 주지 않는다)
  let before = 'pen'; function flip() { if (!V.it || $('#reader').hidden || $('dialog[open]')) return; if (V.tool === 'eraser') return setTool(hidden(before) || before === 'hand' ? 'pen' : before); before = V.tool; setTool('eraser'); }
  window.__pencil = flip;
  const tint = c => V.dark(V.cur) ? V.shade(c) : c, sw = (t, cur, f) => h('div', { class: 'sw' }, V.colors(t).map(c => h('button', { type: 'button', 'aria-label': $t('색 {0}', c), 'aria-pressed': c === cur, style: '--c:' + (t === 'pen' ? tint(c) : c), onclick: () => { f(c); savePens(); bar(); } })), (full => h('button', { type: 'button', id: 'cadd', class: 'cadd', 'aria-label': full ? $t('색 바꾸기') : $t('색 넣기'), onclick: e => colorBox(e.currentTarget, t, cur, f) }, icon(full ? 'swap' : 'plus')))(V.colors(t).length >= SLOTS));
  // 색 여섯 자리. 자리를 누르고 색 코드(#RRGGBB)를 적거나 색판에서 골라 바꾼다. 빈 자리를 누르면 새로 넣는다
  const hex = s => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim()); return m ? '#' + (m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]).toLowerCase() : null; };
  function colorBox(at, t, cur, f) {
    const pal = () => V.colors(t), keep = l => { const q = Store.settings(); Store.putItem({ ...q, pal: { ...q.pal, [t]: l } }); }, old = () => [...new Set([...V.base(t), ...(Store.settings().colors?.[t] || [])])].filter(c => !pal().includes(c)), box = h('div', { class: 'mset cbox' });
    let at1 = pal().length < SLOTS ? pal().length : Math.max(0, pal().indexOf(cur)); const look = c => t === 'pen' ? tint(c) : c, use = c => { f(c); savePens(); bar(); };
    const code = h('input', { id: 'chex', value: cur, maxLength: 7, spellcheck: false, autocapitalize: 'off', 'aria-label': $t('색 코드'), placeholder: '#FFB3C7', oninput: () => { const c = hex(code.value); if (c) pick.value = c; }, onkeydown: e => { if (e.key === 'Enter') put(); } }), pick = h('input', { type: 'color', value: cur, 'aria-label': $t('색판'), oninput: () => { code.value = pick.value; } });
    const go = i => { at1 = i; if (pal()[i]) code.value = pick.value = pal()[i]; draw(); }, set1 = c => { const l = [...pal()], k = l.indexOf(c); if (k >= 0) { use(c); return closeMenu(); } l[at1] = c; keep(l); use(c); closeMenu(); };
    const put = () => { const c = hex(code.value); if (!c) { toast($t('색 코드는 #FFB3C7처럼 적어 주세요')); return code.focus(); } set1(c); };
    const drop = () => { const l = pal(), c = l[at1], n = l.filter((_, k) => k !== at1); keep(n); if (c === cur || c === (t === 'marker' ? V.pen.marker.c : V.pen.pen.c)) use(n[0]); else bar(); go(n.length); };
    const draw = () => { const l = pal(), has = at1 < l.length, o = old(); fill(box, h('small', {}, $t('{0} 색', t === 'marker' ? $t('형광펜') : $t('펜'))), h('div', { class: 'sw slots' }, Array.from({ length: SLOTS }, (_, i) => l[i] ? h('button', { type: 'button', 'aria-label': $t('{0}번 자리 {1}', i + 1, l[i]), 'aria-pressed': i === at1, style: '--c:' + look(l[i]), onclick: () => go(i) }) : h('button', { type: 'button', class: 'none', 'aria-label': $t('빈 자리'), 'aria-pressed': i === at1, disabled: i > l.length, onclick: () => go(l.length) }, icon('plus')))),
      h('div', { class: 'inline' }, pick, code, btn(has ? $t('바꾸기') : $t('넣기'), put, 'primary')), o.length > 0 && [h('small', {}, $t('전에 쓰던 색')), h('div', { class: 'sw was' }, o.slice(-12).map(c => h('button', { type: 'button', 'aria-label': $t('{0} 넣기', c), style: '--c:' + look(c), onclick: () => set1(c) })))],
      h('div', { class: 'acts' }, has && l.length > 1 && h('button', { type: 'button', onclick: drop }, $t('이 색 빼기')), JSON.stringify(l) !== JSON.stringify(V.base(t)) && h('button', { type: 'button', onclick: () => { keep([...V.base(t)]); use(V.base(t)[0]); go(V.base(t).length); } }, $t('기본색으로')))); }; draw(); popover(at, box);
  }
  // 두께. 점을 누르면 그 두께로 쓰고, 끝의 단추에서 점마다 두께를 정한다. 정한 값은 V.pen.ws에 남는다
  const WID = { pen: [[.7, 1.1, 1.8, 3], .3, 8, .1, $t('펜')], marker: [[8, 12, 18], 3, 40, 1, $t('형광펜')], eraser: [[5, 8, 16], 2, 40, 1, $t('지우개')] }, wset = k => V.pen.ws?.[k] || WID[k][0];
  const dot = (k, w) => { const a = k ? WID[k][0] : null; return a ? clamp(4 + 4 * (a.length - 1) * Math.pow(Math.max(0, w - a[0]) / (a.at(-1) - a[0]), .6), 3, 22) : 0; };
  const ws = (k, cur, f, again = bar) => { const own = Array.isArray(k), a = own ? k : wset(k), use = w => { f(w); savePens(); again(); }; return h('div', { class: 'ws' }, a.map((w, i) => h('button', { type: 'button', 'aria-label': $t('굵기 {0}', i + 1), 'aria-pressed': w === cur, onclick: () => use(w) }, h('i', { style: `--w:${own ? 4 + i * 4 : dot(k, w)}px` }))), !own && h('button', { type: 'button', class: 'wadd', 'aria-label': $t('두께 정하기'), onclick: e => widthBox(e.currentTarget, k, cur, use) }, icon('width'))); };
  function widthBox(at, k, cur, use) {
    const [base, lo, hi, st, n] = WID[k], box = h('div', { class: 'mset wbox' }); let i = Math.max(0, wset(k).indexOf(cur)); const c = k === 'pen' ? tint(V.pen.pen.c) : k === 'marker' ? V.pen.marker.c : 'currentColor', say = w => String(+w.toFixed(1));
    const line = h('i', { class: 'wln' }), num = h('b'), sl = h('input', { type: 'range', min: lo, max: hi, step: st, 'aria-label': $t('두께'), oninput: () => put(+sl.value) }), dots = h('div', { class: 'ws' }), face = w => { line.style.cssText = `height:${Math.max(1, w * (k === 'pen' ? 1.6 : 1))}px;background:${c}`; num.textContent = say(w); sl.value = w; };
    const put = w => { const l = [...wset(k)]; l[i] = w; V.pen.ws = { ...V.pen.ws, [k]: l }; savePens(); face(w); paint(); }, go = j => { i = j; face(wset(k)[j]); paint(); };
    const paint = () => fill(dots, wset(k).map((w, j) => h('button', { type: 'button', 'aria-label': $t('굵기 {0}', j + 1), 'aria-pressed': j === i, onclick: () => go(j) }, h('i', { style: `--w:${dot(k, w)}px` }))));
    fill(box, h('small', {}, $t('{0} 두께', n)), dots, h('div', { class: 'wpv' }, line), h('div', { class: 'inline' }, sl, num), h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => { V.pen.ws = { ...V.pen.ws }; delete V.pen.ws[k]; go(i); } }, $t('기본 두께로')))); face(wset(k)[i]); paint(); const p = popover(at, box); if (p) p.done = () => use(wset(k)[i]);
  }
  const seg = (a, cur, f) => segs(a, cur, v => { f(v); savePens(); bar(); });
  const hidden = t => !!V.it && (!!TYPES[V.it.kind].hide?.includes(t) || t === 'music' && V.it.kind !== 'score' || t === 'grade' && V.it.kind !== 'exam' || t === 'tape' && ['exam', 'score'].includes(V.it.kind)); // 이 자료에 필요 없는 도구
  // 쓰다가 바로 지울 수 있게 펜과 형광펜 줄에 지우개를 둔다. 되돌리기와 다시는 제목 옆에 늘 있다
  const quick = () => [V.tool !== 'eraser' && h('div', { class: 'oa' }, h('button', { type: 'button', data: { q: 'eraser' }, onclick: () => setTool('eraser') }, icon('eraser'), $t('지우개'))), inkSw()];
  const undoState = () => { for (const [k, l] of [['undo', V.undoS], ['redo', V.redoS]]) $('#b' + k).disabled = !l.length; };
  const textOpts = () => [sw('pen', Sheet.pen().c, c => Sheet.style({ c })), seg(Sheet.SIZE, Sheet.pen().s, s => Sheet.style({ s })), h('div', { class: 'oa' }, h('button', { type: 'button', onclick: e => Sym.open(e.currentTarget, Sheet.input() || undefined) }, icon('sym'), $t('기호')), Sheet.on && h('button', { type: 'button', data: { t: 'toc' }, 'aria-pressed': !!Toc.at(), onclick: () => Toc.press() }, icon('toc'), $t('목차')))];
  // 악보 그리기 창의 펜 줄
  const penOpts = again => { const q = V.pen.pen, put = o => { Object.assign(q, o); savePens(); again(); }; return [segs([['p', $t('만년필')], ['b', $t('볼펜')]], q.k, k => put({ k }), $t('펜 종류')), h('div', { class: 'sw' }, V.colors('pen').map(c => h('button', { type: 'button', 'aria-label': $t('색 {0}', c), 'aria-pressed': c === q.c, style: '--c:' + c, onclick: () => put({ c }) }))), ws('pen', q.w, w => { q.w = w; }, again)]; };
  function opts() {
    const p = V.pen; if (V.dock || Sheet.on) return null; // 쓰는 동안에는 단추가 쓰는 줄 옆에 있다
    // 글자 도구는 PDF의 글을 고르는 것이 먼저다. 글 상자는 '글 쓰기'로 바꿔서 쓴다
    if (V.tool === 'text') return V.canPick() ? [seg([[false, $t('고르기')], [true, $t('글 쓰기')]], !!p.text.w, v => { p.text.w = v; }), ...(p.text.w ? textOpts() : [h('span', { class: 'hint' }, $t('낱말은 누르고, 문장은 끌어서 고르세요'))])] : textOpts();
    // 순서는 어느 도구나 같다: 종류 → 색 → 두께 → 되돌리기
    if (V.tool === 'pen') return [seg([['p', $t('만년필')], ['b', $t('볼펜')]], p.pen.k, k => { p.pen.k = k; }), sw('pen', p.pen.c, c => { p.pen.c = c; }), ws('pen', p.pen.w, w => { p.pen.w = w; }), quick()];
    if (V.tool === 'marker') return [seg([[false, $t('자유선')], [true, $t('직선')]], !!p.marker.line, v => { p.marker.line = v; }), sw('marker', p.marker.c, c => { p.marker.c = c; }), ws('marker', p.marker.w, w => { p.marker.w = w; }), quick()];
    if (V.tool === 'eraser') return [seg([[false, $t('획 전체')], [true, $t('지나간 곳만')]], p.eraser.part, v => { p.eraser.part = v; }), ws('eraser', p.eraser.r, r => { p.eraser.r = r; }), quick()];
    if (V.tool === 'music') return [Music.opts(() => { savePens(); bar(); }), quick()];
    if (V.tool === 'tape') return [...Tape.opts(seg, ws), quick()]; if (V.tool === 'grade') return [Mark.opts(), quick()];
    if (V.tool === 'lasso') return [seg([['free', $t('자유형')], ['rect', $t('사각형')]], p.lasso.k, k => { p.lasso.k = k; }), quick()];
    return HINT[V.tool] ? h('span', { class: 'hint' }, HINT[V.tool]) : null;
  }
  // 끄면 손가락은 화면을 넘기기만 하고 애플펜슬로만 써진다. 도구는 그대로 있다
  const byHand = () => V.finger ?? !V.penSeen, inkSw = () => h('button', { type: 'button', class: 'inks', role: 'switch', 'aria-checked': byHand(), 'aria-label': $t('손가락으로 쓰기'), onclick: () => { V.finger = !byHand(); pref.set('finger', V.finger); bar(); toast(V.finger ? $t('손가락으로도 씁니다. 두 손가락으로 넘깁니다.') : $t('애플펜슬로만 써집니다. 손가락은 화면을 넘깁니다.')); } }, h('i'), h('span', {}, $t('손가락')));
  function bar() {
    if (hidden(V.tool)) V.tool = 'hand';
    fill($('#tools'), TOOLS.map(([t, n, gap]) => {
      const l = GROUP[t]?.filter(([k]) => !hidden(k)); if (l ? !l.length : hidden(t)) return null; const one = t === 'more' && l.length === 1, on = l?.find(([k]) => one || k === V.tool), k = on ? on[0] : t; // 하나만 남은 묶음은 그 도구를 바로 보여 준다
      return [gap && h('i', { class: 'tgap' }), h('button', { type: 'button', class: 'tool', id: l ? 'g' + t : undefined, data: { t: k }, ...(l && !on ? { 'aria-haspopup': 'true' } : {}), 'aria-pressed': V.tool === k, onclick: l && !on ? e => group(e, t, l) : () => setTool(k === V.tool ? 'hand' : k) }, icon({ put: 'plus', more: 'tools' }[k] || k), h('span', {}, on ? on[1] : n))];
    }));
    const O = $('#opts'), left = O.dataset.t === V.tool ? O.scrollLeft : 0; O.dataset.t = V.tool; fill(O, opts()); Sheet.show(V.dock || Sheet.on && textOpts()); O.scrollLeft = left; undoState(); $('#opts').classList.toggle('tip', !!$('#opts>.hint:only-child')); $('#sc').dataset.tool = V.tool; zoomInfo(); Exam.sync(); Metro.sync();
  }
  // 맞춤에서 벗어나면 배율을 보여 주고, 누르면 언제든 제자리로 돌아온다
  function zoomInfo() {
    if (!V.it || !V.pages.length) return; const s = V.fitState(), b = $('#bfit');
    b.textContent = s.off ? (innerWidth <= 640 ? $t('화면에 맞추기') : s.pct + '%') : s.both ? (s.mode === 'page' ? $t('노트까지 보기') : $t('본문만 보기')) : $t('맞춤');
    $('#zoombar').hidden = innerWidth <= 640 && !s.off && !s.both; b.dataset.do = !s.off && s.both ? 'mode' : 'fit';
  }
  const title = () => { $('#rtitle').textContent = V.it ? titleOf(V.it) : ''; };
  function page() { const p = V.cur; if (!V.it || !p) return; const n = V.pdf?.numPages || V.pages.length; $('#bpage').textContent = p.n ? `${V.it.first ? $t('{0}쪽 (', V.label(p.key)) : ''}${p.n}/${n}${V.it.first ? ')' : ''}` : p.rec ? V.name(p) : V.it.hasPdf ? $t('추가한 쪽') : `${p.i + 1}/${V.pages.length}`; Panel.page(); Trans.page(); Song.bar(); }

  let opening;
  async function open(it, to) {
    while (V.lent) await V.lent.catch(() => {}); // 콘티를 만드는 중이면 끝나기를 기다린다
    if (!it) return toast($t('그 자료는 서재에 없습니다')); if (V.it) leave();
    it.op = Date.now(); if (!it.op1) { it.op1 = it.op; if (it.hasPdf && it.st === TYPES[it.kind].st[0] && it.kind !== 'exam') it.st = TYPES[it.kind].st[1]; } adopt(it); Store.putItem(it);
    closeMenu(); $('#library').hidden = true; $('#reader').hidden = false; $('#reader').classList.toggle('nopanel', innerWidth <= 1000 || Cite.split || !pref.get('panel', true)); V.sel = null; const my = opening = {}; pref.set('at', { i: it.id, ...(to || {}) });
    V.cur = null; $('#rtitle').textContent = titleOf(it); $('#bpage').textContent = ''; const p = V.open(it, to || (it.pos && { p: it.pos[0], y: it.pos[1] }));
    try { await p; } catch (e) { if (opening !== my) return; console.error(e); $('#vload').hidden = false; $('#vload').textContent = e?.name === 'PasswordException' ? $t('암호가 걸린 PDF라 열 수 없습니다.') : $t('PDF를 열지 못했습니다: {0}', e?.message || ''); }
    if (opening !== my || V.it !== it) return; V.cur = null; Wrong.enter(); Exam.enter(); Metro.enter(); Cal.enter(it); Panel.open(it); Song.bar(); V.layout(); page(); bar();
    if (!V.pdf && !it.blanks?.length && !Doc.on(it)) add($('#vload'), [h('br'), btn($t('PDF 넣기'), () => Lib.attach(it), 'primary')]);
    $('#goback').hidden = !V.back.length;
  }
  function leave() { Song.close(); Proto.close(); Trans.close(); const w = V.it && V.where(); if (V.it) { Exam.leave(); Metro.leave(); Panel.close(); if (w) { V.it.pos = [w.p, Math.round(w.y)]; Store.putItem(V.it); } } }
  async function shut() { closeMenu(); $('#toast').hidden = true; opening = null; document.activeElement?.blur?.(); Cite.end(); leave(); V.back = []; V.cancelLink(); await V.close(); pref.set('at', null); $('#reader').hidden = true; $('#library').hidden = false; Lib.render(); }

  function gotoDlg() {
    const i = h('input', { type: 'number', id: 'gp', inputMode: 'numeric', placeholder: V.pdf ? $t('PDF 쪽 번호') : $t('쪽 번호'), min: 1, max: V.pdf?.numPages || V.pages.length }), go = () => { const p = V.pdf ? V.page('p' + i.value) : V.pages[i.value - 1]; if (!p) return toast($t('없는 쪽입니다')); m.done(); V.goto({ p: p.key, y: 0 }, true); };
    const q = h('input', { type: 'search', id: 'fq', placeholder: $t('이 자료에서 글자 찾기') }), out = h('div', { class: 'found' }), find = async () => {
      const w = q.value.trim().toLowerCase(); if (w.length < 2 || !V.pdf) return; fill(out, h('p', { class: 'dim' }, $t('찾는 중'))); const hits = [], it = V.it;
      for (let n = 1; n <= V.pdf.numPages && hits.length < 200; n++) { if (V.page('p' + n)) for (const l of await V.lines(n)) { const k = l.s.toLowerCase().indexOf(w); if (k >= 0) hits.push([n, l, k]); } if (V.it !== it) return; }
      fill(out, !hits.length && h('p', { class: 'empty' }, $t('없습니다')), hits.map(([n, l, k]) => h('button', { type: 'button', onclick: () => { m.done(); V.jump('p' + n, l.y, l.x + 20); } }, h('small', {}, $t('{0}쪽', V.label('p' + n))), h('span', {}, l.s.slice(Math.max(0, k - 30), k), h('mark', {}, l.s.substr(k, w.length)), l.s.slice(k + w.length, k + 60)))));
    };
    i.onkeydown = e => { if (e.key === 'Enter') go(); }; q.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) find(); };
    const toc = Toc.rows(f => { m.done(); f(); });
    const m = modal($t('쪽 이동과 찾기'), [h('div', { class: 'inline' }, i, btn($t('이동'), go, 'primary')), V.pdf && h('div', { class: 'inline' }, q, btn($t('찾기'), find)), out, toc.length > 0 && [h('h3', {}, $t('목차')), toc]], [btn($t('쪽 편집'), () => { m.done(); Pages.open(); })]);
  }
  // 추가할 쪽의 종류. 글과 손글씨는 두 쪽 모두에 쓸 수 있고, 무엇이 먼저인지만 다르다
  const KINDS = [['ink', $t('필기 노트'), $t('펜으로 쓰기 편한 쪽'), 'pen'], ['text', $t('글 노트'), $t('글로 정리하기 편한 쪽'), 'text']];
  // 종이에 더하는 것(메모, 사진, 연결, 논문…)과 가리는 것(테이프, 접기)을 한 단추씩에 모은다
  function group(e, t, l) {
    Exam.small(); Metro.small(); if (innerWidth <= 1000) Panel.toggle(false); V.hidePop(); const L = (ic, n, f) => ({ label: h('span', { class: 'mk' }, icon(ic), h('span', {}, n)), do: f });
    menu(e.currentTarget, [...l.map(([k, n]) => L(k, n, () => setTool(k))), ...(t === 'put' ? ['-', L('photo', $t('사진·동영상'), () => Media.choose(l => Media.insert(l))), L('play', $t('유튜브·붙여넣기'), () => Media.dlg()), L('file', $t('PDF 쪽 추가'), () => Lib.pickPages()), !['paper', 'score'].includes(V.it.kind) && !flowOf(V.it.kind) && L('quote', $t('논문에서 가져오기'), () => Cite.choose()), V.it.kind === 'score' && L('score', $t('곡에 넣기'), () => Reper.send())] : !['exam', 'score', 'wrong'].includes(V.it.kind) && V.cur ? [L('recall', $t('백지학습'), Recall.start)] : [])]);
  }
  /** 쪽을 넣는 메뉴. via는 넣는 일을 받아 어디에 할지 정하고, before는 그 앞에 할 일이다(쪽 편집 창 닫기) */
  const pageItems = (after, via = f => f(after), before = () => {}) => { const L = (ic, n, d, f) => ({ label: h('span', { class: 'mk' }, icon(ic), h('span', {}, n, h('small', {}, d))), do: () => { before(); via(f); } }); return [...KINDS.map(([k, n, d, ic]) => L(ic, n, d, p => addPage(p, k))), '-', L('photo', $t('사진 불러오기'), $t('고르거나 붙여넣기, 한 장이 한 쪽'), p => new Promise(ok => Media.photos(l => Media.pages(l, p).then(ok)))), L('file', $t('PDF 불러오기'), $t('PDF의 모든 쪽'), p => new Promise(ok => Lib.pickPages(p, ok)))]; };
  function askPage(at, after) { menu(at, pageItems(after)); }
  function addPage(after, k) {
    V.addPage(after, k); if (k === 'text') { setTool('hand'); $('#sc').scrollTop -= 58; Sheet.type(V.pages[after ? after.i + 1 : V.pages.length - 1]); } // 첫 줄이 도구 줄에 가리지 않게 한다
    else if (['hand', 'text'].includes(V.tool)) setTool('pen');
  }
  const pageKind = (cur, f) => segs(KINDS.map(([k, n]) => [k, n]), cur, f, $t('노트 종류'));
  function more(e) {
    Exam.small(); Metro.small();
    if (innerWidth <= 1000) Panel.toggle(false);
    const it = V.it;
    menu(e.currentTarget, [Floats.NAR() && V.redoS.length > 0 && { label: $t('다시 하기'), do: () => V.redo() }, Floats.NAR() && { label: $t('최근 노트'), do: Quick.open }, !['exam', 'score'].includes(it.kind) && !flowOf(it.kind) && { label: $t('논문과 동시에 보기'), do: () => Cite.choose(true) }, V.canPick() && Trans.on() && { label: $t('번역 나란히 보기'), do: Trans.open }, '-',
      { label: $t('정리 페이지'), on: Doc.on(it), do: Doc.toggle }, { label: $t('제스처'), do: gestures }, { label: $t('내보내기'), do: Exp.share }, '-',
      V.pages.length > 0 ? { label: $t('쪽 편집'), do: () => Pages.open() } : { label: $t('PDF 넣기'), do: () => Lib.attach(it) },
      '-', { label: $t('사용법'), do: () => Tour.open() }]);
  }
  const GEST = [['undo', $t('두 손가락으로 톡'), $t('되돌리기')], ['redo', $t('세 손가락으로 톡'), $t('다시 하기')], ['dbl', $t('한 손가락으로 두 번 톡'), $t('크게 보기, 한 번 더 하면 화면에 맞추기')], ['hold', $t('한 손가락으로 길게 누르기'), $t('그 자리에 메모, 체크리스트, 캡처 붙여넣기')], ['scrib', $t('펜으로 글씨 위를 문지르기'), $t('그 글씨 지우기')], ['loop', $t('펜으로 둘러싸고 잠깐 멈추기'), $t('안의 글씨를 올가미로 고르기')]];
  function gestures() {
    const box = h('div'), draw = () => fill(box, GEST.map(([k, n, d]) => toggle(n, !!V.gest[k], () => { V.gest[k] = V.gest[k] ? 0 : 1; pref.set('gest', V.gest); draw(); }, d)), h('p', { class: 'dim' }, $t('한 손가락 제스처는 손가락으로 쓰지 않을 때 됩니다.'))); draw(); modal($t('제스처'), box);
  }
  // 노트: 종이 모양, 줄 간격, 좌우 너비
  const PC = [['auto', $t('자동')], ['white', $t('흰색')], ['gray', $t('진회색')], ['black', $t('검정')]], tones = (cur, f) => [h('h3', {}, $t('노트 색')), segs(PC, cur || 'auto', f, $t('노트 색')), (cur || 'auto') === 'auto' && h('p', { class: 'dim' }, $t('화면이 어두우면 노트도 어두워집니다.'))];
  const papers = (kind, cur, f, gap = 1, pc) => h('div', { class: 'papers' }, Object.entries(PAPERS).filter(([k]) => k !== 'staff' && kind !== 'score' || kind === 'score' && k !== 'grid').map(([k, n]) => h('button', { type: 'button', 'aria-pressed': k === cur, onclick: () => f(k) }, h('i', { style: 'background:' + V.paperCSS(k, .55, gap, V.night(pc)).replace('none', '') + ';background-color:' + (V.night(pc) || '#fff') }), n)));
  function noteBox(e) {
    const box = h('div', { class: 'nbox' }), pop = popover(e.currentTarget, box); if (!pop) return; Panel.toggle(false, true); Exam.small(); Metro.small(); // 창이 겹치지 않게 정리 칸은 닫는다
    const it = V.it, W = [.32, .5, .8, 1], pw = V.pages[0]?.w || 595, near = s => !V[s] ? 0 : W.reduce((a, r) => Math.abs(pw * r - V[s]) < Math.abs(pw * a - V[s]) ? r : a);
    const set = o => { Object.assign(it, o); Store.putItem(it); pref.set('paper.' + it.kind, { paper: it.paper, gap: it.gap, pc: it.pc }); V.layout(); bar(); draw(); };
    const draw = () => fill(box, h('div', { class: 'link' }, btn($t('이 쪽 뒤에 쪽 추가'), () => { closeMenu(); askPage($('#bnote'), V.cur); }), btn($t('쪽 편집'), () => { closeMenu(); Pages.open(); }), btn($t('표지'), () => { closeMenu(); Cover.edit(it); })), h('h3', {}, $t('번호 모양')), segs([[0, '1.  1)  (1)  ①'], [1, $t('1.  가.  1)  가)')]], Store.settings().num || 0, v => { Store.putItem({ ...Store.settings(), num: v }); V.pages.forEach(p => { const e = p.sheet && $('.tx', p.sheet); if (e) e.val = null; }); V.layout(); Doc.sync(); Panel.refresh(); draw(); }, $t('번호 모양')), V.pages.some(p => p.txt) && [h('h3', {}, $t('글 노트의 글 크기')), segs([[.85, $t('작게')], [1, $t('보통')], [1.2, $t('크게')], [1.48, $t('더 크게')]], it.ts || 1, v => { it.ts = v; Store.putItem(it); V.layout(); draw(); }, $t('글 노트의 글 크기'))], h('h3', {}, $t('노트 모양')), papers(it.kind, it.paper || 'line', k => set({ paper: k }), it.gap, it.pc),
      !['exam', 'wrong'].includes(it.kind) && V.pages.some(p => !p.n) && tones(it.pc, pc => set({ pc })),
      !['none', 'staff'].includes(it.paper) && [h('h3', {}, $t('간격')), segs([[.8, $t('좁게')], [1, $t('보통')], [1.3, $t('넓게')]], it.gap || 1, g => set({ gap: g }), $t('간격'))],
      [['ml', $t('왼쪽 노트')], ['mr', $t('오른쪽 노트')]].map(([s, n]) => [h('h3', {}, n), segs([[0, $t('없음')], [.32, $t('좁게')], [.5, $t('보통')], [.8, $t('넓게')], [1, $t('쪽만큼')]], near(s), r => { V.setMargin(s, !!r, Math.round(pw * r)); draw(); }, n)]));
    draw(); const r = e.currentTarget.getBoundingClientRect(); pop.style.left = clamp(r.right - pop.offsetWidth, 8, innerWidth - pop.offsetWidth - 8) + 'px';
  }
  // 사용법 찾기에 나오는 설명. 이름을 누르면 펼쳐진다
  const TIPS = () => [[$t('사진과 영상'), $t('열어 둔 자료에서 위의 ‘넣기’를 누르거나, 넣을 자리를 길게 누르거나, 끌어다 놓거나, 붙여넣습니다. 넘기기에서 누르면 옮기고 크기를 바꿉니다. 사진 위에는 펜으로 쓸 수 있습니다. 유튜브는 주소를 넣습니다. 홈의 추가에서 고른 사진은 여러 장이 한 자료가 됩니다.')], [$t('키와 송폼'), $t('악보나 악보 사진을 길게 눌러 ‘키와 송폼’을 누릅니다. 작은 창이 떠서 악보를 넘겨 보며 적습니다. 창은 머리를 잡아 옮기고, 동그라미로 접어 둡니다. 같은 구간을 이어 넣으면 x2가 됩니다. 악보 위에 적힌 표시는 끌어서 옮기고, 누르면 고칩니다.')], [$t('회의록과 업무일지'), $t('안건(업무)마다 이야기, 정한 것, 할 일을 한 흐름으로 이어 적습니다. 빈 줄에서 줄을 바꾸면 다음 칸으로 넘어갑니다. 업무일지는 앞 일지에서 남은 일을 가져올 수 있습니다.')], [$t('기한과 캘린더'), $t('글을 쓰면서 ‘기한’을 누르면 그 줄에 마감일이나 기간이 붙습니다. 홈이나 노트 위의 ‘캘린더’를 누르면 작은 달력이 뜨고, 적은 일을 누르면 그 자리로 갑니다.')], [$t('케이스'), $t('임상 기록에서 수술명이나 진단명을 고르면 같은 지난 케이스에서 배운 점이 위에 보입니다. 과정 아래의 ‘붙여넣어 단계로 나누기’에 글을 붙여넣으면 단계마다 번호가 붙습니다.')], [$t('노트 색'), $t('위의 ‘노트’에서 자동, 흰색, 진회색, 검정을 고릅니다. 어두운 노트에서는 펜과 글씨가 밝게 보이고, PDF로 내보내면 흰 종이에 원래 색으로 나옵니다.')], [$t('실험 진행'), $t('프로토콜에서 ‘실험 시작’을 누르면 단계마다 체크하고, 글에 적힌 시간을 재고, 시료 수에 맞춰 양을 늘립니다. 닫아도 이어서 할 수 있고, 마치면 다르게 한 점과 걸린 시간이 실험 기록에 들어갑니다.')], [$t('프로토콜'), $t('자주 하는 실험의 방법을 적어 둡니다. 실험 기록에서 고르면 재료와 방법 칸 옆에 나란히 보입니다. 이름을 누르면 작은 창으로도 띄웁니다. ‘새 버전’을 만들어도 전에 쓴 버전은 남습니다.')], [$t('손가락으로 쓰기'), $t('펜을 고르면 나오는 줄 끝의 ‘손가락’을 끄면 손이 닿아도 써지지 않고 애플펜슬로만 써집니다. 손가락은 화면을 넘깁니다.')], [$t('최근 노트'), $t('홈의 설정 옆이나 노트 위의 ‘최근’(휴대폰 노트에서는 더 보기)을 누르면 작은 창에 최근에 연 노트 네 개와 검색칸이 뜹니다. 카테고리를 고르면 그 안에서만 찾습니다. 동그라미로 접어 두고 쓸 수 있습니다.')], [$t('논문 동시에 보기'), $t('비교표나 여러 개 고르기에서 ‘동시에 보기’를 누르거나, 노트의 더 보기에서 ‘논문과 동시에 보기’를 누릅니다. 화면을 반으로 나눠 따로 넘깁니다. 세로 화면은 위아래, 가로 화면은 양옆으로 나뉩니다. 필기는 왼쪽(위쪽)에만 되고, ‘바꾸기’로 자리를 바꿉니다.')], [$t('비교표와 발췌'), $t('논문 카테고리 위에 있습니다. 논문에서 문장을 끌어 고르고 ‘비교표에 넣기’를 누르면 고른 칸에 쪽수와 함께 들어갑니다. 비교표의 ‘발췌’ 칸에는 그 논문에서 고른 문장이 모이고, 누르면 다른 칸에 넣습니다. 칸을 누르면 고치고, 표로 복사합니다. ‘EndNote용 복사’는 문장 뒤에 {Ahn, 2022}처럼 붙입니다. 그 문헌이 EndNote에 있으면 워드의 EndNote가 인용으로 바꿉니다.')], [$t('악보 그리기'), $t('악보 사진을 길게 눌러 ‘악보 그리기’를 누르면 큰 창에서 음표를 놓거나 펜으로 씁니다. 두 손가락으로 키우고 옮깁니다. ‘여러 개 고르기’로 다른 사진과 쪽을 이어서 고칩니다.')], [$t('곡'), $t('악보와 키, 송폼, 메트로놈을 한데 모아 둡니다. 홈의 악보에서 ‘새 곡’을 누르거나, 악보 노트의 ‘넣기’에서 ‘곡에 넣기’를 누릅니다. 악보가 여러 장이면 차례대로 고릅니다. 노트에서 넣은 악보는 노트에 더 쓰면 함께 바뀝니다.')], [$t('프로젝트·과로 나눠 보기'), $t('기록에 프로젝트나 과를 고르면 홈의 카테고리 위쪽에 나눠 보는 단추가 생깁니다. 하나를 골라 둔 채 새 기록을 만들면 그 값이 저절로 적힙니다.')], [$t('콘티'), $t('홈의 악보에서 ‘새 콘티’를 누르고 모아 둔 곡을 고릅니다. 손잡이를 끌어 순서를 바꾸고, 곡을 누르면 이번 콘티에서만 키와 송폼을 바꿉니다. 한 부의 PDF로 저장하거나 공유합니다.')], [$t('논문 가져오기'), $t('‘넣기 › 논문에서 가져오기’에서 논문을 고르면 작은 창이 뜹니다. 문장을 발췌하거나 그림을 캡처해 노트에 넣고, 넣은 것을 누르면 논문의 그 자리가 열립니다. 창은 두 편까지 띄우고, 옮기고 키우고 동그라미로 접어 둘 수 있습니다.')], [$t('실험 묶음'), $t('정리 페이지 맨 위의 ‘다시 시도’나 ‘다음 단계’를 누르면 1차, 2차로 묶입니다. 이미 있는 기록은 목록에서 길게 눌러 여러 개 고르고 ‘묶기’를 누릅니다.')], [$t('Tab과 기호'), $t('글을 쓸 때 나오는 줄에서 Tab을 누르면 하위로 내려가고 번호와 글머리 모양이 바뀝니다. 세 번 내린 뒤 한 번 더 누르면 맨 앞으로 돌아옵니다. 번호 모양은 ‘노트’에서 고릅니다. ‘기호’에는 단위, 수학, 그리스 문자, 화살표가 있습니다.')], [$t('채점'), $t('기출에서 풀이를 끝내고 정답을 넣으면 시험지의 문항 번호에 동그라미와 찍이 저절로 그려집니다. 번호를 읽지 못하는 시험지는 ‘채점’ 도구로 1번부터 차례로 누릅니다. 그린 것을 누르면 반대로 바뀌고, 한 번 더 누르면 지워집니다.')], [$t('오답노트'), $t('기출에서 틀린 문제를 올가미로 두르고 ‘오답노트로’를 누르면, 틀이 있는 쪽에 문제가 들어갑니다. 출처를 누르면 시험지의 그 문제가 열리고, ‘정답 보기’를 누르면 가려 둔 정답이 보입니다.')], [$t('테이프'), $t('외울 곳을 끌어서 가립니다. 누르면 열리고 다시 누르면 붙습니다. 레이어마다 색이 다르고, 따로 숨기거나 한꺼번에 지웁니다. 하나만 뗄 때는 지우개로 문지르거나 길게 누릅니다.')], [$t('백지학습'), $t('‘도구’의 ‘백지학습’을 누르면 외운 쪽이 접히고 백지가 생깁니다. 떠올려 쓴 뒤 ‘원본과 비교’를 누르면 둘이 나란히 보입니다.')], [$t('쓰기'), $t('펜이나 형광펜으로 긋고 떼지 않은 채 잠깐 멈추면 직선이 되고, 그대로 움직이면 끝점이 따라옵니다. 색 줄 끝의 단추에서 내 색을, 두께 끝의 단추에서 두께를 정합니다.')], [$t('정리 페이지'), $t('노트 맨 위에 정리 칸의 글과 메모, 캡처가 한 장으로 모입니다. 그 자리에서 바로 고칠 수 있고, 더 보기의 ‘정리 페이지’에서 켜고 끕니다.')], [$t('글쓰기'), $t('줄 앞에 [] 를 치면 체크리스트, - 는 글머리, 1. 은 번호, # ## ### 은 제목1·2·3, > 는 인용이 됩니다. 빈 줄에 / 를 치면 목록에서 고릅니다. 글을 쓰는 동안 나오는 단추로도 바꿉니다. ‘글씨’에서 제목 크기와 글씨 색을 고르고, 색은 줄마다 정해집니다.')], [$t('글자'), $t('글자 도구로 빈 곳을 누르면 그 자리에 글을 씁니다. 쓰는 동안 위의 손잡이로 옮기고 오른쪽 끝을 끌어 너비를 바꿉니다. PDF에서는 낱말을 누르거나 문장을 끌어서 고릅니다.')], [$t('제스처'), $t('두 손가락으로 톡 치면 되돌리기, 세 손가락은 다시 하기입니다. 펜으로 글씨 위를 문지르면 지워지고, 둘러싸고 잠깐 멈추면 골라집니다. 더 보기의 ‘제스처’에서 하나씩 끌 수 있습니다. 쓰던 도구를 다시 누르면 넘기기로 돌아갑니다.{0}', window.nativeNote ? $t(' 애플펜슬을 두 번 톡톡 치면 지우개, 다시 치면 쓰던 도구가 됩니다.') : '')], [$t('단어 세기'), $t('같은 단어를 또 담으면 활용형이 달라도, 다른 논문이어도 한 단어로 모아 몇 번 담았는지 셉니다. 이미 단어장에 보낸 단어도 다시 보낼 단어로 돌아옵니다.')], [$t('표지'), $t('위의 ‘노트’나 목록의 ⋯에서 ‘표지’를 누르면 사진, 글씨, 손글씨로 표지를 만듭니다.')], [$t('목차 만들기'), $t('올가미로 손글씨나 글 상자를 고르고 ‘목차’를 누릅니다. 글은 넣을 부분을 선택하고 나오는 줄에서 ‘목차’를 누릅니다. 글 노트의 제목1·2·3은 저절로 들어갑니다. 정리 칸의 ‘목차’와 쪽 번호를 눌러 나오는 창에서 그 자리로 갑니다.')], [$t('쪽 추가'), $t('맨 아래로 내리면 마지막 쪽 밑에 ‘쪽 추가’가 있습니다. 펜이 먼저인 필기 노트와 글이 먼저인 글 노트 중에 고르고, 두 쪽 모두 글과 손글씨를 쓸 수 있습니다. 사진과 PDF도 쪽으로 불러옵니다. 쪽 끝을 넘은 글·사진·필기는 다음 쪽에 이어지고, PDF로 내보내면 한 쪽씩 나뉩니다. 가운데에 끼우려면 위쪽 노트 단추에서 ‘이 쪽 뒤에 쪽 추가’를 누릅니다. 순서를 바꾸거나 복제하고 지우려면 더 보기의 ‘쪽 편집’을 누릅니다. 지운 쪽은 그 창의 ‘휴지통’에서 되살립니다.')], [$t('확대'), $t('두 손가락으로 벌리거나 오므립니다. 오른쪽 아래 단추를 누르면 화면에 다시 맞춥니다.')], [$t('접기'), $t('접기 도구에서 안 읽을 부분을 끌거나, 두 손가락으로 위아래를 짚고 꼬집습니다. 여러 쪽에 걸쳐도 됩니다. 접은 곳을 누르면 펴지고, 옆의 ‘접기’를 누르면 다시 접힙니다.')], [$t('노트'), $t('위쪽 노트 단추에서 줄·도트·모눈·민노트를 고르고, PDF 왼쪽과 오른쪽 너비를 정합니다. PDF와 이어진 한 장이라 선을 걸쳐 그을 수 있습니다.')], [$t('모르는 단어'), $t('글자 도구로 단어를 톡 누르고 ‘단어 담기’를 누르면 그 문장과 함께 정리 칸의 ‘단어’에 모입니다. ‘AI로 뜻·예문 채우기’에서 요청문을 복사해 쓰는 AI에 묻고, 받은 답을 붙여넣으면 뜻과 예문이 채워집니다. 그다음 ‘단어장으로 보내기’로 복사해 나의 단어장에 붙여넣습니다. 여러 자료의 단어는 설정의 ‘모은 단어’에서 월별이나 날짜별로 봅니다. 단어를 누르면 문장과 예문이 펼쳐집니다.')], [$t('나만의 카테고리'), $t('설정의 ‘카테고리 편집’에서 실험, 임상처럼 쓰임에 맞는 카테고리를 만들고, 정리 칸에 적을 항목과 과·교수처럼 골라 넣을 정보도 정합니다. 자주 쓰는 답을 미리 적어 두면 눌러서 고르고, 하나·여러 개·숫자 가운데 고르는 방법도 정합니다. 만든 뒤에는 그 정보나 달별로 묶어 봅니다.')], [$t('통계'), $t('직접 만든 카테고리에 기록이 두 개 이상 모이면 위에 통계가 보입니다. 과별, 실험 종류별로 세고, 막대를 누르면 그 기록만 모아 봅니다.')], [$t('음표'), $t('악보에서 음표 도구를 고르고 오선을 누르면 놓입니다. 놓은 것은 끌어서 옮기고, 누르면 높이와 꼬리를 고치거나 점을 붙입니다. 이어진 음표는 뒤 음을 끌면 그 음만 움직입니다. 이음줄은 음표를 누르면 다음 음표와 이어지고, 끌면 끈 데까지 그어집니다.')], [$t('여러 개를 한꺼번에'), $t('홈에서 자료를 길게 누르면 고르기가 켜집니다. 이어서 다른 자료를 누르면 함께 골라지고, 카테고리 옮기기, 주제 정하기, EndNote로 내보내기, 삭제를 한 번에 합니다. ‘해제’를 누르면 고르기가 끝납니다.')], [$t('기출문제'), $t('위쪽 OMR 단추나 작은 창을 누르면 답안지가 열립니다. 시험지를 누르면 다시 작은 창으로 줄고, 작은 창은 끌어 옮길 수 있습니다. 번호를 누르면 다시 볼 문제로 표시합니다. 답은 여러 개 고를 수 있고, 고른 번호를 다시 누르면 지워집니다. ‘문항 설정’에서 배점과 주관식 문항을 정합니다. 끝낸 뒤 정답을 넣으면 채점됩니다.')], [$t('PDF 캡처'), $t('올가미(자유형이나 사각형)로 PDF의 표나 그림을 두르고 ‘메모에 붙이기’를 누르면 옆 노트에 메모로 붙습니다. ‘캡처 복사’를 누르면 다른 메모의 ⋯에서 ‘캡처 붙여넣기’로 넣습니다. 다른 자료의 메모에도 됩니다.')], [$t('메모 글자 크기'), $t('메모의 ⋯를 누르면 색과 글자 크기를 정합니다. 글자 크기는 모든 메모에 함께 적용됩니다.')], [$t('연결'), $t('연결 도구로 두 곳을 차례로 누릅니다. 처음 자리를 누른 뒤 서재로 나가 다른 자료를 열어도 이어집니다. 표시는 끌어서 옮기고, 같은 자료 안에서는 이어진 곳까지 연한 선이 보입니다. 누른 표시만 움직이고, 바로 옆의 글 상자와 손글씨는 설명으로 보아 함께 움직입니다. 올가미로 골라 ‘연결에 묶기’를 누르면 직접 정할 수 있습니다. 표시를 길게 누르면 자리를 다시 고르거나 따로 움직이게 합니다.')], [$t('메모에 글씨 쓰기'), $t('메모 칸에 펜슬로 쓰면 아이패드의 손글씨 입력이 글자로 바꿔 줍니다(설정 ▸ Apple Pencil에서 켠 경우).')]];


  let begun; const ready = new Promise(r => { begun = r; }); // 켜져서 노트를 열 수 있게 된 때
  async function start() {
    V.init(); Lib.init(); Media.init(); Exam.init(); Metro.init(); Cal.init(); Quick.init(); Run.watch(); V.openItem = (id, to) => open(Store.items.get(id), to); V.showPanel = t => { if (!$('#reader').classList.contains('nopanel')) Panel.go(t); }; V.onpage = page; V.ontool = bar; V.askPage = askPage; V.askOrder = () => Pages.open();
    V.onchange = k => { undoState(); Exam.marked(); Panel.changed(k); if (k !== 'ink') Doc.changed(); }; V.onopen = undoState;
    $('#reader').classList.toggle('nopanel', innerWidth <= 1000 || !pref.get('panel', true));
    const on = (i, f) => { $('#' + i).onclick = f; }; on('bback', shut); on('bundo', () => V.undo()); on('bredo', () => V.redo()); on('bpanel', () => { Panel.flush(); Doc.settle(); Panel.toggle(); }); on('bmoreR', more); on('bpage', gotoDlg); on('goback', V.goBack); on('lcancel', V.cancelLink); on('bzin', () => V.zoom(1.25)); on('bzout', () => V.zoom(.8)); on('bfit', e => e.currentTarget.dataset.do === 'mode' ? V.fitMode() : V.fit()); on('bnote', noteBox); on('pclose', () => Panel.toggle(false)); V.onview = zoomInfo;
    addEventListener('keydown', e => {
      if ($('#reader').hidden || $('dialog[open]')) return; const typing = /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName), k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'z' && !typing) { e.preventDefault(); e.shiftKey ? V.redo() : V.undo(); return; } if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { V.cancelLink(); V.hidePop(); return; } if (V.it?.turn ? ['PageDown', 'ArrowRight', 'ArrowDown', ' '].includes(e.key) : e.key === 'ArrowRight') { e.preventDefault(); V.turn(1); } else if (V.it?.turn ? ['PageUp', 'ArrowLeft', 'ArrowUp'].includes(e.key) : e.key === 'ArrowLeft') { e.preventDefault(); V.turn(-1); }
    });
    addEventListener('pagehide', () => { Doc.flush(); Panel.flush(); });
    const at = pref.get('at', null); await Promise.race([Store.init(), sleep(400)]); Lib.render(); Store.init().then(() => setTimeout(Tour.sweep, 3000)); const it = at && Store.items.get(at.i); if (it && !it.del && shown().includes(spaceOf(it.kind))) open(it, at.p ? { p: at.p, y: at.y } : null); begun();
    await Promise.all([PM.init(), AI.init(), Exp.init(), Trans.init()]); if (V.it && !document.activeElement?.closest?.('#panel')) Panel.open(V.it); Lib.render();
  }
  return { start, ready, open, bar, savePens, tool: setTool, title, page, help: () => Tour.open(), tips: TIPS, papers, tones, pageKind, pageItems, penOpts };
})();
