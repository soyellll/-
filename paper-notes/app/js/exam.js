'use strict';
// 기출문제: 시험 정보, 디데이, 제한 시간, OMR 답안지, 채점.
// OMR은 큰 창과 작은 창(PiP) 가운데 하나로만 보인다. 시험지를 누르면 작은 창이 된다.
const Exam = (() => {
  const int = v => Math.max(0, parseInt(v, 10) || 0), pad = n => String(n).padStart(2, '0');

  // ── 계산 (화면 없이 검사할 수 있다)
  function dleft(date, now = new Date()) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date || ''); return m ? Math.round((Date.UTC(m[1], m[2] - 1, m[3]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) : null; }
  const dday = (date, now) => { const n = dleft(date, now); return n == null ? '' : n > 0 ? 'D-' + n : n === 0 ? 'D-DAY' : 'D+' + -n; };
  const clock = ms => { const s = Math.floor(Math.abs(ms) / 1000), H = Math.floor(s / 3600); return (H ? H + ':' + pad(Math.floor(s / 60) % 60) : pad(Math.floor(s / 60))) + ':' + pad(s % 60); };
  // '16-22, 29'처럼 적은 문항 번호를 풀어 준다
  function numbers(s, max = 300) { const o = new Set(); for (const m of String(s || '').matchAll(/(\d+)(?:\s*[-~–]\s*(\d+))?/g)) for (let i = +m[1]; i <= Math.min(max, +(m[2] || m[1])); i++) if (i) o.add(i); return o; }
  const norm = v => String(v ?? '').replace(/\s+/g, '').toLowerCase();
  // 번호 묶음을 '16-22, 29'로 줄여 적는다
  function pack(set) { const l = [...set].sort((a, b) => a - b), o = []; for (let i = 0; i < l.length; i++) { let j = i; while (l[j + 1] === l[j] + 1) j++; o.push(j > i ? l[i] + '-' + l[j] : '' + l[i]); i = j; } return o.join(', '); }
  // 배점: 문항마다 적은 점수가 먼저고, 없으면 모든 문항 배점(pt)을 쓴다. 아무것도 없으면 null
  const dec = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return x >= 0 ? Math.round(x * 100) / 100 : null; }, r2 = x => Math.round(x * 100) / 100;
  const ptOf = (ex, i) => dec(ex?.pts?.[i]) ?? dec(ex?.pt);
  function total(ex, n) { const r = { sum: 0, none: 0 }; for (let i = 1; i <= n; i++) { const p = ptOf(ex, i); p == null ? r.none++ : r.sum += p; } r.sum = r2(r.sum); r.used = r.none < n; return r; }
  // 정답을 넣은 문항만 센다. 손으로 매긴 문항(hand: 1 맞음, 0 틀림)은 그것이 먼저다. 답이 여러 개면 고른 것이 정답과 모두 같아야 맞음. 배점이 있으면 점수의 합, 없으면 100점으로 바꾼 값
  function grade(n, a = {}, key = {}, ex, hand = {}) { const r = { ok: 0, of: 0, wrong: [] }, use = total(ex, n).used; let got = 0, tot = 0; for (let i = 1; i <= n; i++) { const m = hand[i]; if (m == null && !norm(key[i])) continue; const p = ptOf(ex, i) || 0; r.of++; tot += p; if (m ?? (norm(a[i]) === norm(key[i]))) { r.ok++; got += p; } else r.wrong.push(i); } r.pt = use ? r2(got) : r.of ? Math.round(r.ok / r.of * 100) : 0; if (use) r.tot = r2(tot); return r; }
  const ptText = t => t.tot != null && t.tot !== 100 ? $t('{0}/{1}점', t.pt, t.tot) : $t('{0}점', t.pt), picks = v => norm(v).split(',').filter(Boolean);
  const spent = (r, now = Date.now()) => r ? (r.el || 0) + (r.at ? Math.max(0, now - r.at) : 0) : 0;
  if (typeof module !== 'undefined') return { dleft, dday, clock, numbers, pack, total, grade, spent, ptText };

  // ── 시험 정보
  const day = d => dayName(d);
  const all = () => Store.live().filter(i => i.kind === 'exam'), names = () => [...new Set(all().map(i => i.ex?.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, LOC));
  const SAME = ['date', 'min', 'n', 'c', 'pass', 'w'];
  // 시험 날짜는 시험의 것이라, 같은 시험의 기출에는 함께 적용한다
  function share(ex, me) { if (!ex.name || !ex.date) return; const o = all().filter(i => i !== me && i.ex?.name === ex.name && i.ex.date !== ex.date); o.forEach(i => { i.ex.date = ex.date; Store.putItem(i); }); if (o.length) toast($t('‘{0}’ 기출 {1}개에도 시험일을 적용했습니다', ex.name, o.length)); }
  function form(ex, on, me) {
    const box = h('div', { class: 'exf' }), row = (n, el) => h('label', { class: 'bl' }, h('span', {}, n), el);
    const inp = (k, ph, o = {}) => h('input', { id: 'x-' + k, value: ex[k] || '', placeholder: ph, ...o, oninput: e => { ex[k] = o.inputMode ? int(e.target.value) || '' : e.target.value.trim(); on(); }, onchange: o.onchange });
    const draw = () => fill(box,
      row($t('시험 종류'), inp('name', $t('예: 정보처리기사 필기'), { list: 'exams', onchange: () => { const p = all().filter(i => i !== me && i.ex?.name === ex.name).sort((a, b) => b.at - a.at)[0]; if (!p) return; let ch = 0; for (const k of SAME) if (!ex[k] && p.ex[k]) { ex[k] = p.ex[k]; ch = 1; } if (ch) { on(); draw(); } } })),
      row($t('연도·회차'), inp('round', $t('예: 2025년 1회'))), row($t('과목'), inp('subj', $t('없으면 비워 두세요'))),
      row($t('시험 볼 날'), inp('date', '', { type: 'date', onchange: () => me && share(ex, me) })),
      row($t('제한 시간'), h('div', { class: 'unit' }, inp('min', $t('예: 150'), { inputMode: 'numeric' }), $t('분'))),
      row($t('문항 수'), h('div', { class: 'unit' }, inp('n', $t('예: 100'), { inputMode: 'numeric' }), $t('문항'))),
      row($t('보기 수'), segs([3, 4, 5].map(c => [c, $t('{0}개', c)]), ex.c || 5, c => { ex.c = c; on(); draw(); }, $t('보기 수'))),
      row($t('주관식'), inp('w', $t('예: 16-22, 29'))), row($t('합격 점수'), h('div', { class: 'unit' }, inp('pass', $t('예: 60'), { inputMode: 'numeric' }), $t('점'))));
    draw(); let dl = $('#exams'); if (!dl) document.body.append(dl = h('datalist', { id: 'exams' })); fill(dl, names().map(n => h('option', { value: n }))); return box;
  }
  const exOf = i => i.ex ||= { c: 5 }, count = i => Math.min(300, int(i.ex?.n));

  // ── 답안지와 시간
  let big = false, mode = 'me', tick = null, place = () => {}; const box = () => $('#omr'), pip = () => $('#pip');
  const on = () => V.it?.kind === 'exam', run = () => V.it.run ||= { a: {}, q: {}, el: 0 }, save = () => Store.putItem(V.it);
  const limit = () => int(V.it.ex?.min) * 6e4, left = () => { const m = limit(); return m ? m - spent(V.it.run) : null; };
  // 시간이 다 되면 소리 없이 색과 느린 깜빡임으로 알리고, 채점할지 계속할지 고르게 한다. 고를 때까지는 00:00이고, 계속하면(go) 넘긴 시간을 +로 센다
  let asked = false; const ending = () => { const r = V.it.run, l = left(); return !!r && !r.end && !r.go && l != null && l <= 0; };
  function paint() {
    if (!on()) return; const l = left(), r = V.it.run, over = l != null && l < 0, t = r?.end ? clock(spent(r)) : l == null ? clock(spent(r)) : (over ? '+' : '') + clock(over ? l : Math.ceil(l / 1000) * 1000), ask = ending(); if (ask !== asked) return draw(); // 단추가 나오거나 사라진다
    const soon = !r?.end && r?.at && l != null && l > 0 && l <= Math.min(3e5, limit() * .2), past = r?.end && limit() ? spent(r) - limit() : 0; for (const e of [box(), pip()]) { e.classList.toggle('soon', !!soon); e.classList.toggle('late', !r?.end && over && !ask); e.classList.toggle('ask', ask); }
    for (const e of $$('.xt')) { if (e.textContent !== (ask ? '00:00' : t)) e.textContent = ask ? '00:00' : t; e.classList.toggle('over', over && !r?.end && !ask); } const s = r?.end ? past > 999 ? $t('걸린 시간 (+{0})', clock(past)) : $t('걸린 시간') : ask ? $t('시간이 끝났습니다') : over ? $t('시간 초과') : l == null ? $t('걸린 시간') : $t('남은 시간'); for (const e of $$('.xl')) if (e.textContent !== s) e.textContent = s;
    if (!r?.at) return; pref.set('beat', { i: V.it.id, t: Date.now() });
  }
  function start() { const r = run(); if (r.end) return; r.at = Date.now(); if (V.it.st === TYPES.exam.st[0]) V.it.st = TYPES.exam.st[1]; save(); draw(); }
  function pause(quiet) { const r = V.it?.run; if (!r?.at) return; r.el = spent(r); r.at = 0; save(); if (!quiet) draw(); }
  const more = () => { run().go = 1; if (!V.it.run.at) V.it.run.at = Date.now(); save(); draw(); };
  const askRow = () => ending() && h('div', { class: 'pask' }, h('button', { type: 'button', class: 'btn primary small', onclick: finish }, $t('채점하기')), h('button', { type: 'button', class: 'btn small', onclick: more }, $t('계속하기')));
  async function finish() {
    const r = run(), n = count(V.it), miss = n - done(), late = ending(); if (!late && !await ask($t('풀이를 끝낼까요?'), miss ? $t('아직 답하지 않은 문항이 {0}개 있습니다.', miss) : '', $t('끝내기')) || !on()) return;
    pause(true); if (late) r.el = limit(); r.end = Date.now(); const ov = limit() ? (r.el || 0) - limit() : 0; (V.it.tries ||= []).unshift({ d: today(), ms: r.el || 0, ...(ov > 999 && { ov }) }); V.it.st = TYPES.exam.st[2]; score(); mode = Object.keys(V.it.key || {}).length || !free() ? 'me' : 'key'; save(); if (late && n) open(); else draw(); Panel.show();
  }
  // 정답을 넣지 않고 맞음으로 표시해 채점한 문항은, 그때 고른 답이 정답이다
  const keepKey = () => { const it = V.it, a = it.run?.a || {}; for (const [n, v] of Object.entries(hands())) if (v === 1 && norm(a[n]) && !norm(it.key?.[n])) (it.key ||= {})[n] = a[n]; }, saved = () => Object.values(V.it.key || {}).filter(norm).length;
  async function again() { if (!await ask($t('다시 풀까요?'), $t('표시한 답과 시간, 동그라미와 찍이 지워집니다. 정답과 지난 기록, 시험지의 필기는 남습니다.'), $t('다시 풀기'))) return; keepKey(); V.it.run = { a: {}, q: {}, el: 0 }; mode = 'me'; V.it.st = TYPES.exam.st[1]; Mark.clear(); save(); draw(); }
  function score() { const t = V.it.tries?.[0]; if (!V.it.run?.end || !t) return null; const g = grade(count(V.it), V.it.run.a, V.it.key, V.it.ex, hands()); delete t.tot; Object.assign(t, g); auto2(); return g; }
  const answered = (r, i) => norm(r?.a?.[i]) !== '', done = () => { let k = 0; for (let i = 1; i <= count(V.it); i++) k += answered(V.it.run, i); return k; };

  // ── 채점. 시험지에 그린 동그라미·찍(mark.js)과 OMR에서 누른 것(run.m)이 정답 비교보다 먼저다
  const hands = () => ({ ...V.it.run?.m, ...Object.fromEntries(Object.entries(Mark.hand()).filter(([n, v]) => V.it.run?.am?.[n] !== v)) }), // 저절로 그린 것은 정답을 따라가므로 뺀다
     marked1 = i => !!(i.mk || Object.keys(i.key || {}).length || Object.keys(i.run?.m || {}).length || i.tries?.some(t => t.of)), free = () => !!V.it.sample || marked1(V.it) || Pro.ok('mark', all().filter(i => i !== V.it && !i.sample && marked1(i)).length);
  /** 이 시험지를 채점해도 되는지. 안 되면 이용권을 묻고, 사면 go를 이어서 한다 */
  const may = go => free() || void Pro.open('mark', go);
  const auto = i => norm(V.it.key?.[i]) ? norm(V.it.run?.a?.[i]) === norm(V.it.key[i]) ? 1 : 0 : null;
  async function setHand(i, v) { const it = V.it; if (!may(() => setHand(i, v))) return; const on = await Mark.put(i, v); if (V.it !== it) return; const m = it.run.m ||= {}; if (v == null || on) delete m[i]; else m[i] = v; score(); save(); draw(); }
  const unhand = n => { if (V.it.run?.m) delete V.it.run.m[n]; };
  let sig = ''; const sigOf = () => JSON.stringify([Mark.hand(), Mark.any]);
  function marked() { if (!on() || V.lent) return; const s = sigOf(); if (s === sig) return; sig = s; if (Mark.any) V.it.mk = 1; score(); save(); draw(); App.bar(); }
  const results = () => { const o = {}; for (let i = 1; i <= count(V.it); i++) { const v = V.it.run?.m?.[i] ?? auto(i); if (v != null) o[i] = v; } return o; };
  const canAll = () => !!V.it.run?.end && Object.keys(results()).length > 0;
  // 문항 번호를 읽을 수 있는 시험지에는 채점 결과를 저절로 그린다. run.am은 저절로 그린 결과라서, 손으로 바꾸거나 지운 것은 다시 건드리지 않는다
  let wait = 0; const told = new Set();
  function auto2() { clearTimeout(wait); wait = setTimeout(async () => {
    const it = V.it, r = on() && it.run; if (!r?.end || V.lent || !V.pdf || !free() || !canAll() && !r.am) return; const n = (await Mark.where()).size; if (V.it !== it || it.run !== r || !r.end) return;
    if (!n) { if (mode !== 'key' && !Mark.any && canAll() && !told.has(it.id)) { told.add(it.id); toast($t('문항 번호를 읽지 못했습니다. 채점 도구로 1번부터 차례로 눌러 주세요')); } return; }
    const am = await Mark.sync(results(), r.am || {}); if (am && V.it === it && it.run === r) { r.am = am; save(); }
  }, 250); }

  // 객관식은 몇 개든 고를 수 있어서, 문항은 객관식(o)과 주관식(w)뿐이다
  const kinds = ex => { const w = numbers(ex.w); return i => w.has(i) ? 'w' : 'o'; };
  // 문항 설정: 배점과 객관식·주관식
  function setrow(i, kd) {
    const ex = V.it.ex, e = h('div', { class: 'or os', data: { i } }, h('b', { class: 'onum' }, i),
      h('input', { class: 'ow', inputMode: 'decimal', enterKeyHint: 'next', autocomplete: 'off', 'aria-label': $t('{0}번 배점', i), value: ex.pts?.[i] ?? '', placeholder: dec(ex.pt) ?? $t('배점'), oninput: x => { const v = dec(x.target.value); ex.pts ||= {}; if (v == null) delete ex.pts[i]; else ex.pts[i] = v; if (V.it.run?.end) score(); save(); foot(); }, onkeydown: x => { if (x.key === 'Enter') { const q = e.nextElementSibling?.querySelector('.ow'); q ? (q.focus(), q.select()) : x.target.blur(); } } }),
      segs([['o', $t('객관식')], ['w', $t('주관식')]], kd(i), k => { const w = numbers(ex.w); k === 'w' ? w.add(i) : w.delete(i); ex.w = pack(w); if (V.it.run?.end) score(); save(); e.replaceWith(setrow(i, kinds(ex))); }, $t('{0}번 답하는 방식', i)));
    return e;
  }
  const setall = ex => h('label', { class: 'oall' }, h('span', {}, $t('모든 문항 배점'), h('small', {}, $t('다른 문항만 아래에 따로 적으세요'))), h('input', { id: 'x-pt', inputMode: 'decimal', autocomplete: 'off', value: ex.pt ?? '', placeholder: $t('예: 2'), oninput: e => { const v = dec(e.target.value); if (v == null) delete ex.pt; else ex.pt = v; if (V.it.run?.end) score(); save(); foot(); for (const o of $$('.os .ow', box())) o.placeholder = v ?? $t('배점'); } }));

  function row(i, kd) {
    if (mode === 'set') return setrow(i, kd);
    const k = kd(i), pt = ptOf(V.it.ex, i), it = V.it, r = run(), key = it.key || {}, C = it.ex.c || 5, K = mode === 'key', src = K ? key : r.a, fin = !!r.end, byHand = hands()[i], now = fin && !K ? byHand ?? auto(i) : null, graded = now != null, ok = now === 1;
    const put = (v, re) => { const o = K ? it.key ||= {} : r.a; if (v === '') delete o[i]; else o[i] = v; if (fin) score(); save(); foot(); mini(); if (re) { const n = row(i, kd); e.replaceWith(n); n.querySelector(`[data-c="${re}"]`)?.focus({ preventScroll: true }); } };
    const mine = picks(src[i]), right = graded && norm(key[i]) ? picks(key[i]) : [], tap = c => { const s = new Set(mine); s.has(c) ? s.delete(c) : s.add(c); put([...s].sort().join(','), c); };
    const e = h('div', { class: 'or' + (r.q[i] && !K ? ' chk' : '') + (graded ? ok ? ' ok' : ' no' : ''), data: { i } },
      h('button', { type: 'button', class: 'onum', 'aria-label': $t('{0}번 다시 볼 문제', i), 'aria-pressed': !!r.q[i], disabled: K, onclick: () => { r.q[i] ? delete r.q[i] : r.q[i] = 1; save(); e.replaceWith(row(i, kd)); mini(); } }, i, (k === 'o' && mine.length > 1 || pt != null) && h('small', {}, [k === 'o' && mine.length > 1 && $t('{0}개', mine.length), pt != null && $t('{0}점', pt)].filter(Boolean).join('·'))),
      k === 'w' ? h('input', { class: 'ow', 'aria-label': $t('{0}번 답', i), value: src[i] || '', placeholder: K ? $t('정답') : $t('답'), disabled: fin && !K, autocomplete: 'off', oninput: x => put(x.target.value.trim()) })
        : h('div', { class: 'ob', role: 'group', 'aria-label': $t('{0}번 답', i) }, Array.from({ length: C }, (_, c) => String(c + 1)).map(c => h('button', { type: 'button', data: { c }, class: right.includes(c) ? 'key' : '', 'aria-pressed': mine.includes(c), disabled: fin && !K, onclick: () => tap(c) }, c))),
      graded && !ok && k === 'w' && key[i] ? h('small', {}, key[i]) : null,
      fin && !K && h('button', { type: 'button', class: 'omk', 'aria-label': $t('{0}번 {1}', i, now == null ? $t('채점 안 함') : ok ? $t('맞음') : $t('틀림')), onclick: () => setHand(i, now == null ? 1 : now === 1 ? 0 : byHand == null ? 1 : null) }, now == null ? h('i') : Mark.pic(ok ? 'o' : 'x')));
    return e;
  }
  const play = () => { const r = V.it.run; return r?.end || ending() ? null : ibtn(r?.at ? $t('시간 멈춤') : $t('시간 시작'), r?.at ? 'pause' : 'play', () => r?.at ? pause() : start(), 'xp'); };
  const badge = () => { const d = V.it.ex?.date; return d ? h('b', { class: 'dd' }, dday(d)) : null; };
  function foot() {
    const f = $('.ofoot', box()); if (!f || !big) return; const r = run(), n = count(V.it), g = r.end && score(), pass = int(V.it.ex.pass), T = total(V.it.ex, n);
    if (mode === 'set') return fill(f, h('div', { class: 'osc' }, T.used ? [h('b', {}, $t('합계 {0}점', T.sum)), T.none ? h('span', {}, $t('배점 없는 문항 {0}개는 0점으로 셉니다', T.none)) : null] : h('span', {}, $t('배점을 비워 두면 100점으로 환산합니다'))), btn($t('완료'), () => { mode = 'me'; draw(); }, 'primary small'));
    fill(f, r.end ? [h('div', { class: 'osc' }, g.of ? [h('b', {}, ptText(g)), h('span', {}, $t('{0}문항 중 {1}개 맞음{2}{3}', g.of, g.ok, pass && g.of === n ? g.pt >= pass ? $t(' · 합격 점수 이상') : $t(' · 합격까지 {0}점', r2(pass - g.pt)) : '', g.of < n ? $t(' · 정답 {0}개 미입력', n - g.of) : ''))] : h('span', {}, $t('정답을 넣으면 바로 채점됩니다'))), btn($t('다시 풀기'), again, 'small')]
      : [h('div', { class: 'osc' }, h('span', {}, $t('{0}문항 중 ', n), h('b', { class: 'cnt' }, done()), $t('개 답함'), saved() > 0 && $t(' · 정답 {0}개 저장됨', saved()))), btn($t('끝내기'), finish, 'primary small')]);
  }
  function acts2() { const w = score()?.wrong || [], s = Wrong.sent(V.it.id), k = w.filter(i => s.has(i)).length, l = [w.length > 0 && btn(k ? $t('오답노트에 담기 ({0}/{1})', k, w.length) : $t('오답노트에 담기'), Wrong.begin, 'small')].filter(Boolean); return l.length ? h('div', { class: 'oact' }, l) : null; }
  function draw() {
    const o = box(), p = pip(); if (!on()) { o.hidden = p.hidden = true; big = false; return; }
    asked = ending(); const it = V.it, ex = exOf(it), r = run(), n = count(it), kd = kinds(ex); o.hidden = !big; p.hidden = big; $('#vwrap').classList.toggle('omron', big); $('#bomr').classList.toggle('on', big);
    if (big) {
      const y = $('.olist', o)?.scrollTop || 0;
      fill(o, h('header', {}, h('div', { class: 'oh' }, badge(), h('span', {}, [ex.name || titleOf(it), ex.round].filter(Boolean).join(' ')), ibtn($t('작은 창으로'), 'pipin', small, 'tiny')), h('div', { class: 'ot' }, h('div', {}, h('small', { class: 'xl' }), h('b', { class: 'xt' })), play()),
        n ? segs(r.end ? [['me', $t('내 답')], ['key', $t('정답 넣기')], ['set', $t('문항 설정')]] : [['me', $t('답 표시')], ['set', $t('문항 설정')]], mode, function pick(m) { if (m === 'key' && !may(() => pick(m))) return; mode = m; draw(); }, $t('답안지')) : null, askRow()),
        n ? h('div', { class: 'olist' }, mode === 'set' && setall(ex), mode === 'me' && r.end && acts2(), Array.from({ length: n }, (_, i) => row(i + 1, kd))) : h('div', { class: 'olist' }, h('p', { class: 'dim' }, $t('문항 수를 적으면 답안지가 만들어집니다.')), form(ex, () => { save(); }, it), btn($t('답안지 만들기'), () => { if (!count(it)) return $('#omr #x-n').focus(); draw(); Panel.show(); }, 'primary')),
        n ? h('footer', { class: 'ofoot' }) : null); foot(); if (y && $('.olist', o)) $('.olist', o).scrollTop = y;
    } else {
      const m = h('button', { type: 'button', class: 'pm', 'aria-label': $t('OMR 열기') }, h('span', { class: 'ph1' }, badge(), h('small', { class: 'xl' })), h('b', { class: 'xt' }), h('span', { class: 'mini' })); fill(p, m, play(), askRow()); m.onclick = () => { if (!p.dragged) open(); }; mini(); place();
    }
    clearInterval(tick); tick = r.at ? setInterval(paint, 500) : null; paint();
  }
  // 작은 창 안의 작은 답안지: 답한 문항은 채워진 점
  function mini() { const m = $('.mini', pip()); if (!m || big) return; const r = run(), n = count(V.it), g = r.end && score(); fill(m, n ? [n > 60 ? h('i', { class: 'pbar' }, h('i', { style: `width:${done() / n * 100}%` })) : h('i', { class: 'dots' }, Array.from({ length: n }, (_, i) => h('i', { class: (answered(r, i + 1) ? 'f' : '') + (r.q[i + 1] ? ' chk' : '') }))), h('small', {}, g?.of ? `${ptText(g)} · ${g.ok}/${g.of}` : `${done()}/${n}`)] : h('small', {}, $t('눌러서 답안지 만들기'))); }
  function open() { if (!on()) return; closeMenu(); Panel.toggle(false, true); V.hidePop(); big = true; draw(); const n = count(V.it), r = run(); if (n && !r.end) { let i = 1; while (i < n && answered(r, i)) i++; if (i > 3) $(`.or[data-i="${i}"]`, box())?.scrollIntoView({ block: 'center' }); } }
  function small() { if (!big) return; if (box().contains(document.activeElement)) document.activeElement.blur(); big = false; if (mode === 'set') mode = 'me'; draw(); }
  // 자료를 열 때. 지난번에 앱이 꺼져 시간이 멈추지 않았으면, 마지막으로 켜져 있던 때까지만 센다
  function enter() { big = false; mode = 'me'; if (on()) sig = sigOf(); const r = on() && V.it.run; if (r?.at) { const b = pref.get('beat', null); r.el = (r.el || 0) + Math.max(0, (b?.i === V.it.id && b.t >= r.at ? b.t : Math.max(r.at, V.it.u || 0)) - r.at); r.at = 0; save(); } draw(); if (on() && V.it.run?.end) auto2(); }
  function sync() { $('#bomr').hidden = !on(); if (on()) return big || draw(); if (!pip().hidden || big) draw(); }
  const leave = () => { if (on()) pause(true); clearInterval(tick); tick = null; big = false; box().hidden = pip().hidden = true; $('#vwrap').classList.remove('omron'); };

  // ── 정리 칸
  function panel(it, later) {
    const ex = exOf(it), tr = it.tries || [], redo = () => { later(); if (V.it === it) draw(); };
    return [h('section', {}, h('h3', {}, $t('시험 정보'), ex.date ? h('small', {}, ` ${dday(ex.date)} · ${day(ex.date)}`) : null), form(ex, redo, it)),
      h('section', {}, h('h3', {}, $t('푼 기록')), tr.length ? tr.map((t, i) => h('div', { class: 'tryl' }, h('span', {}, t.d.slice(5).replace('-', '/')), h('b', {}, t.of ? ptText(t) : $t('채점 전')), h('span', {}, clock(t.ms) + (t.ov ? ` (+${clock(t.ov)})` : '') + (t.of ? ` · ${t.ok}/${t.of}` : '')), ibtn($t('기록 지우기'), 'x', () => { if (i === 0 && it.run?.end) return toast($t('지금 답안지의 기록입니다. 다시 풀기를 누르면 지울 수 있습니다.')); tr.splice(i, 1); Store.putItem(it); Panel.show(); }, 'tiny'), t.wrong?.length ? h('p', { class: 'dim' }, $t('틀린 문항 {0}', t.wrong.join(', '))) : null)) : h('p', { class: 'dim' }, $t('OMR에서 ‘끝내기’를 누르면 걸린 시간과 점수가 남습니다.')))];
  }
  function init() {
    place = Floats.card(pip(), 'pip', '.xp,.pask');
    // 시험지를 누르면 작은 창으로. 닫으려고 누른 자리에 필기가 남지 않게 한다
    $('#sc').addEventListener('pointerdown', e => { if (big && V.tool !== 'grade') { small(); e.stopImmediatePropagation(); } }, true);
    addEventListener('pagehide', () => { if (on()) pause(true); }); addEventListener('pageshow', e => { if (e.persisted) draw(); });
    $('#bomr').onclick = () => big ? small() : open();
  }
  const text = i => { const x = i.ex || {}, L = [[$t('시험'), [x.name, x.round, x.subj].filter(Boolean).join(' ')], [$t('시험일'), x.date && `${x.date} (${dday(x.date)})`], [$t('제한 시간'), x.min && $t('{0}분', x.min)], [$t('문항'), x.n && $t('{0}문항', x.n)], [$t('배점 합계'), total(x, int(x.n)).used && $t('{0}점', total(x, int(x.n)).sum)], [$t('합격 점수'), x.pass && $t('{0}점', x.pass)]].filter(l => l[1]).map(([a, b]) => `- ${a}: ${b}`); if (i.tries?.length) L.push('', $t('## 푼 기록'), '', ...i.tries.map(t => `- ${t.d} · ${clock(t.ms)}${t.ov ? ` (+${clock(t.ov)})` : ''}${t.of ? ` · ${ptText(t)} (${t.ok}/${t.of})${t.wrong?.length ? $t(' · 틀린 문항 {0}', t.wrong.join(', ')) : ''}` : ''}`)); return L.length ? [...L, ''] : []; };
  return { numbers, may, truth: () => canAll() ? results() : null, total: () => count(V.it), unhand, marked, dleft, dday, day, form, share, open, small, enter, leave, sync, panel, init, text, start, pause, ptText };
})();
if (typeof module !== 'undefined') module.exports = Exam;
