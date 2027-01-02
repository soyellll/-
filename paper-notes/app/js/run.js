'use strict';
// 실험 진행: 프로토콜을 보면서 단계마다 체크하고, 시간을 재고, 다르게 한 점을 적는다.
// 진행 중인 것은 실험 기록의 run: { p 프로토콜, v 버전, at 시작, n 시료 수, x 여유 10%, m: [챙긴 재료], s: { 줄: { d 끝낸 때, w 다르게 한 점, e: { 시간 순서: 끝나는 때 } } } }에 남아서, 창을 닫거나 앱을 껐다 켜도 이어진다.
const Run = (() => {
  let win = null, tick = 0; const of = it => it?.run && Store.items.get(it.run.p), rows = t => Blocks.parse(t).filter(b => b.v.trim() && b.t !== 'hr'), step = b => !b.n && !Blocks.isH(b.t);
  const text = (it, k) => { const p = of(it), r = it.run; return p && ((r.v === Proto.vof(p) ? p.f : p.vs?.find(x => x.v === r.v)?.f) || p.f || {})[k] || ''; };
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), H = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return (H ? H + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); }, hm = t => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit', hour12: false });
  const span = s => { const H = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return [H && $t('{0}시간', H), (m || !H) && $t('{0}분', Math.max(1, m))].filter(Boolean).join(' '); };
  /** 프로토콜의 단계 수와 적힌 시간. 방법 칸 아래에 보인다 */
  const sum = t => { const l = rows(t).filter(step), s = rows(t).flatMap(b => Steps.times(b.v)).reduce((a, x) => a + x.s, 0); return l.length ? [$t('{0}단계', l.length), s && $t('적힌 시간 {0}', span(s))].filter(Boolean).join(' · ') : ''; };

  /** 프로토콜에서 새 실험 기록을 만들어 바로 시작한다 */
  let busy = false; // 두 번 눌러도 기록은 하나만 만든다
  async function start(p) {
    if (busy) return; busy = true; try { const k = newItem(p.kind, { title: titleOf(p), date: today() }); Object.assign(k, { doc: 1, ml: 0, mr: 0, topics: [...p.topics || []], blanks: [{ id: uid(), after: '', w: 595, h: 842 }] }); Store.putItem(k); await App.open(k); begin(k, p, Proto.vof(p)); } finally { busy = false; }
  }
  function begin(it, p, v) { if (!rows(p.f?.ps).length && !rows(p.vs?.find(x => x.v === v)?.f?.ps).length) return toast($t('방법 칸에 단계를 먼저 적어 주세요')); it.run = { p: p.id, v, at: Date.now(), n: 1, x: 0, m: [], s: {} }; it.pr = [...(it.pr || []).filter(x => x.i !== p.id), { i: p.id, v }]; if (it.st === TYPES[it.kind].st[0]) it.st = TYPES[it.kind].st[1]; save(it); open(it); }
  const save = it => { Store.putItem(it); Doc.sync(); watch(); };

  // 창이 닫혀 있어도 시간이 끝나면 화면에 알린다. 소리는 내지 않는다
  const going = () => Store.live().filter(i => i.run?.s).flatMap(i => Object.entries(i.run.s).flatMap(([k, s]) => Object.entries(s.e || {}).map(([n, e]) => ({ i, k, n, e })))).filter(x => x.e > 0);
  function watch() { clearInterval(tick); if (going().length || win) tick = setInterval(beat, 500); }
  function beat() {
    const now = Date.now(); for (const x of going()) if (x.e <= now) { x.i.run.s[x.k].e[x.n] = -1; Store.putItem(x.i); const b = rows(text(x.i, 'ps'))[x.k]; toast($t('시간이 끝났습니다: {0}', (b?.v || titleOf(x.i)).slice(0, 40)), win?.it === x.i ? undefined : [$t('열기'), async () => { if (V.it !== x.i) await App.open(x.i); open(x.i); }]); if (win?.it === x.i) win.draw(); }
    if (win) $$('[data-end]', win).forEach(e => { e.textContent = clock(e.dataset.end - now); }); else if (!going().length) clearInterval(tick);
  }

  function open(it) {
    const p = of(it), r = it.run; if (!p) return toast($t('프로토콜을 찾지 못했습니다')); if (win?.isConnected) { if (win.it === it) return; win.done(); } const S = rows(text(it, 'ps')), M = rows(text(it, 'pm')), C = rows(text(it, 'pc')), box = h('div', { class: 'run' }), st = i => r.s[i] ||= {}; let memo = -1;
    const total = S.filter(step).length, times = () => r.n * (r.x ? 1.1 : 1), tickBox = (on, label, f) => h('button', { type: 'button', class: 'ck', role: 'checkbox', 'aria-checked': !!on, 'aria-label': label, onclick: f });
    const timer = (i, t, n) => { const e = r.s[i]?.e?.[n]; return e > 0 ? h('button', { type: 'button', class: 'rtm go', 'aria-label': $t('{0} 멈추기', t.t), onclick: () => { delete st(i).e[n]; save(it); draw(); } }, icon('timer'), h('b', { data: { end: e } }, clock(e - Date.now()))) : h('button', { type: 'button', class: 'rtm' + (e === -1 ? ' end' : ''), 'aria-label': $t('{0} 재기', t.t), onclick: () => { (st(i).e ||= {})[n] = Date.now() + t.s * 1000; save(it); draw(); } }, icon(e === -1 ? 'check2' : 'timer'), t.t); };
    function draw() {
      const M0 = win && $('.mbody', win), at = M0?.scrollTop, k = times(), done = S.filter((b, i) => step(b) && r.s[i]?.d).length, next = S.findIndex((b, i) => step(b) && !r.s[i]?.d); let no = 0;
      fill(box, h('p', { class: 'rhead' }, h('b', {}, $t('{0}/{1}단계', done, total)), h('span', {}, $t('{0} 시작', hm(r.at)))), h('div', { class: 'rbar' }, h('i', { style: `width:${total ? done / total * 100 : 0}%` })),
        M.length > 0 && h('section', {}, h('h3', {}, $t('재료·시약')), M.some(b => Steps.scales(b.v)) && h('div', { class: 'rscale' }, h('span', {}, $t('시료 수')), h('div', { class: 'sx' }, h('button', { type: 'button', 'aria-label': $t('줄이기'), disabled: r.n < 2, onclick: () => { r.n--; save(it); draw(); } }, icon('minus')), h('b', {}, r.n), h('button', { type: 'button', 'aria-label': $t('늘리기'), onclick: () => { r.n++; save(it); draw(); } }, icon('plus'))), h('button', { type: 'button', class: 'chip', 'aria-pressed': !!r.x, onclick: () => { r.x = r.x ? 0 : 1; save(it); draw(); } }, $t('여유 10%'))),
          M.map((b, i) => Blocks.isH(b.t) ? h('h4', {}, b.v) : h('div', { class: 'rm' + (r.m.includes(i) ? ' on' : ''), style: `--n:${b.n}` }, tickBox(r.m.includes(i), b.v, () => { r.m = r.m.includes(i) ? r.m.filter(x => x !== i) : [...r.m, i]; save(it); draw(); }), h('span', {}, Steps.scale(b.v, k), k !== 1 && Steps.scales(b.v) && h('small', {}, b.v))))),
        C.length > 0 && h('section', { class: 'rc' }, h('h3', {}, $t('주의할 점')), C.map(b => h('p', {}, b.v))),
        h('section', {}, h('h3', {}, $t('방법')), S.map((b, i) => { if (Blocks.isH(b.t)) return h('h4', {}, b.v); const s = r.s[i] || {}, T = Steps.times(b.v), main = step(b); if (main) no++;
          return h('div', { class: 'rstep' + (s.d ? ' on' : '') + (i === next ? ' now' : '') + (main ? '' : ' sub'), style: `--n:${b.n}`, data: { s: i } }, main ? tickBox(s.d, b.v, () => { if (s.d) delete st(i).d; else { st(i).d = Date.now(); memo = -1; } save(it); draw(); }) : h('i', {}, '·'),
            h('div', {}, h('p', {}, main && h('b', {}, no + '. '), b.v), (T.length > 0 || main) && h('div', { class: 'ract' }, T.map((t, n) => timer(i, t, n)), main && memo !== i && !s.w && h('button', { type: 'button', class: 'rw', onclick: () => { memo = i; draw(); $('.rstep input', box)?.focus(); } }, $t('다르게 한 점')), s.d && h('small', {}, hm(s.d))),
              main && (memo === i || s.w) && h('input', { value: s.w || '', placeholder: $t('예: 10분으로 늘림'), 'aria-label': $t('{0}단계 다르게 한 점', no), oninput: e => { st(i).w = e.target.value.trim(); Store.putItem(it); } }))); })));
      if (at) M0.scrollTop = at;
    }
    const d = modal(titleOf(p) + ' ' + r.v, box, [btn($t('나중에 이어서'), () => d.done()), btn($t('마치고 기록에 넣기'), () => finish(it, d), 'primary')], () => { win = null; Doc.sync(); watch(); }); d.classList.add('tall', 'runw'); win = d; d.it = it; d.draw = draw; draw(); watch();
  }
  /** 마치면 늘린 재료와 다르게 한 점, 걸린 시간을 실험 기록에 적는다. 방법 전체는 연결된 프로토콜이 보여 준다 */
  async function finish(it, d) {
    const r = it.run; if (!r) return d.done(); const S = rows(text(it, 'ps')), left = S.filter((b, i) => step(b) && !r.s[i]?.d).length; if (left && !await ask($t('아직 {0}단계가 남았습니다', left), $t('여기까지만 기록에 넣고 마칠까요?'), $t('마치기'))) return; if (it.run !== r) return;
    const F = TYPES[it.kind].f, m = Proto.into(it.kind), put = (k, t) => { k ||= F[0]?.[0]; if (k && t) (it.f ||= {})[k] = [it.f[k], t].filter(Boolean).join('\n'); }, k = r.n * (r.x ? 1.1 : 1), now = Date.now(), last = Math.max(0, ...Object.values(r.s).map(s => s.d || 0)) || now; let no = 0;
    if (k !== 1) put(m.pm, [$t('시료 {0}개 기준', r.n) + (r.x ? $t(', 여유 10%') : ''), ...rows(text(it, 'pm')).map((b, i) => Blocks.isH(b.t) ? b.v : `- [${r.m.includes(i) ? 'x' : ' '}] ` + Steps.scale(b.v, k))].join('\n'));
    const mins = Math.max(1, Math.round((last - r.at) / 6e4)), diff = S.flatMap((b, i) => { if (!step(b)) return []; no++; return r.s[i]?.w ? [`- ${$t('{0}단계', no)}: ${r.s[i].w}`] : []; });
    put(m.ps, [$t('{0} 시작, {1} 끝 ({2})', hm(r.at), hm(last), span(mins * 60)), ...diff].join('\n')); const q = (TYPES[it.kind].p || []).find(x => x[3] === 'n' && canon(x[1]) === '걸린 시간(분)'); if (q && !ptext(it, q[0])) (it.p ||= {})[q[0]] = String(mins);
    delete it.run; save(it); d.done(); Panel.open(it); Doc.open(it); V.layout(); toast($t('실험 기록에 넣었습니다'));
  }

  // ───────── 붙여넣어 단계로 나누기: 설명서, 논문, 교과서의 글을 그대로 붙인다. F: 넣을 수 있는 칸들
  function paste(p, after, F) {
    const lab = labOf(p.kind); F ||= [['ps', $t('방법'), '', 'num'], ['pm', $t('재료·시약'), '', 'todo']]; let to = F[0][0], l = []; const num = () => F.find(x => x[0] === to)[3] === 'num'; const out = h('div', { class: 'rprev' }), ta = h('textarea', { id: 'rpaste', rows: 6, placeholder: lab ? $t('설명서나 논문의 방법을 붙여넣으세요') : $t('교과서나 강의 자료의 글을 붙여넣으세요'), 'aria-label': $t('붙여넣을 글'), oninput: () => draw() }), kind = h('div');
    const draw = () => { l = Steps.tree(ta.value); const c = [], k = l.filter(x => !x.n).length; fill(kind, F.length > 1 && segs(F.map(x => [x[0], x[1]]), to, v => { to = v; draw(); }, $t('넣을 칸'))); fill(out, l.length > 0 && [h('h3', {}, num() ? $t('{0}단계로 나눴습니다', k) : $t('{0}줄로 나눴습니다', l.length)), h(num() ? 'ol' : 'ul', {}, l.map(x => { c[x.n] = (c[x.n] || 0) + 1; c.length = x.n + 1; return h('li', { class: x.n ? 'sub' : '', style: `--n:${x.n}` }, h('i', {}, Blocks.sign(num() ? 'num' : 'li', x.n, c[x.n])), h('span', {}, x.v, lab && Steps.times(x.v).map(t => h('small', {}, icon('timer'), t.t)))); }))]); }; draw();
    const m = modal($t('붙여넣어 단계로 나누기'), [kind, ta, out], [btn($t('넣기'), () => { if (!l.length) return ta.focus(); (p.f ||= {})[to] = [p.f[to], ...l.map(x => '  '.repeat(x.n) + (num() ? '1. ' : '- [ ] ') + x.v)].filter(Boolean).join('\n'); if (num()) p.f[to] = Blocks.text(Blocks.parse(p.f[to])); Store.putItem(p); m.done(); after(); toast($t('{0}개를 넣었습니다', l.length)); }, 'primary')]); m.classList.add('tall'); ta.focus();
  }
  return { start, begin, open, paste, sum, watch, of };
})();
