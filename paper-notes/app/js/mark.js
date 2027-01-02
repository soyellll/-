'use strict';
// 채점 표시: 시험지의 문항을 누르면 빨간 동그라미(맞음)나 찍 그은 줄(틀림)이 그려진다.
// 표시는 펜으로 그은 획과 같은 물건(t:'s')이고 mk('o'|'x')와 n(문항 번호)이 붙는다. 그래서 지우개, 올가미, 되돌리기, PDF가 그대로 된다.
const Mark = (() => {
  const RED = '#d92638';
  // 손으로 그린 모양. 0~1 네모 안의 점들이다
  const O = [[.44, .9], [.26, .885], [.12, .82], [.035, .68], [.01, .5], [.04, .32], [.14, .17], [.3, .07], [.5, .025], [.7, .05], [.87, .14], [.97, .28], [1, .44], [.965, .6], [.88, .76], [.77, .89], [.66, .985]], X = [[.97, .02], [.8, .19], [.58, .43], [.36, .67], [.17, .86], [.03, 1]];
  const shape = k => k === 'o' ? O : X, ptsOf = (k, x, y, s) => shape(k).map(([a, b]) => [x + (a - .5) * s, y + (b - .5) * s, .5]);
  const stroke = (k, n, x, y, s) => ({ t: 's', k: 'b', c: RED, w: +(s * .062).toFixed(2), d: Ink.encode(ptsOf(k, x, y, s)), mk: k, ...(n && { n }) });
  /** 단추 안의 아이콘 */
  function pic(k) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '-3 -3 30 30'); s.setAttribute('class', 'mkic'); s.setAttribute('aria-hidden', 'true'); const q = shape(k).map(([a, b]) => [a * 24, b * 24]); let d = `M${q[0]}`; for (let i = 1; i < q.length - 1; i++) d += `Q${q[i]} ${(q[i][0] + q[i + 1][0]) / 2} ${(q[i][1] + q[i + 1][1]) / 2}`; p.setAttribute('d', d + `L${q.at(-1)}`); s.append(p); return s; }

  // ───────── 시험지에서 문항 번호 찾기. '1.'이나 '1)'로 시작하는 줄 가운데, 1씩 커지며 가장 길게 이어지는 것을 문항으로 본다
  /** l: [{ v 번호, k 모양, p 쪽 차례, x, y }] → 문항만. max: 문항 수 */
  function chain(l, max) {
    let top = []; for (const k of ['.', ')', '']) {
      const a = l.filter(c => c.k === k && (!max || c.v <= max)).sort((a, b) => a.v - b.v || a.p - b.p || a.x - b.x || a.y - b.y), by = new Map(); a.forEach(c => { by.has(c.v) || by.set(c.v, []); by.get(c.v).push(c); });
      const B = new Map(); let end = null; for (const c of a) { let s = 1, f = null; for (const q of by.get(c.v - 1) || []) { if (q.p > c.p || q.p === c.p && !(c.x > q.x + 60 || Math.abs(c.x - q.x) <= 60 && c.y > q.y)) continue; const t = B.get(q).s + 1 + (Math.abs(q.x - c.x) < 4 || Math.abs(q.x - c.x) > 120 ? .3 : 0) - (c.p - q.p) * .02; if (t > s) { s = t; f = q; } } B.set(c, { s, f }); if (!end || s > B.get(end).s) end = c; }
      const o = []; for (let c = end; c; c = B.get(c).f) o.unshift(c); if (o.length > top.length) top = o;
    }
    return top;
  }
  if (typeof module !== 'undefined') return { chain };
  let made = null; // { it, pdf, max, r }
  /** 문항 번호 → { p 쪽 이름, x, y, w, h }. 스캔한 시험지처럼 글자가 없으면 비어 있다 */
  function where() {
    const it = V.it, pdf = V.pdf, max = parseInt(it?.ex?.n, 10) || 0; if (!pdf) return Promise.resolve(new Map()); if (made?.pdf === pdf && made.max === max) return made.r; const m = made = { pdf, max };
    return m.r = (async () => {
      const l = []; for (let n = 1; n <= pdf.numPages; n++) { if (V.pdf !== pdf) return new Map(); for (const q of await V.lines(n)) { const f = /^\s*(?:문제\s*|문\s*|Q\s*|問\s*|第\s*)?(\d{1,3})\s*([.．)）]|(?=\s|$))(?!\d)/i.exec(q.s); if (f && +f[1]) l.push({ v: +f[1], k: '.．'.includes(f[2] || '~') ? '.' : f[2] ? ')' : '', p: n, x: q.x, y: q.y, h: q.h, w: q.h * .55 * f[1].length }); } }
      const c = chain(l, max); return new Map((c.length > 1 || max === 1 ? c : []).map(q => [q.v, { p: 'p' + q.p, x: q.x, y: q.y, w: q.w, h: q.h }]));
    })().catch(() => new Map());
  }
  /** 누른 자리의 문항: 같은 단에서 바로 위에 있는 번호 */
  function near(m, key, x, y) { const l = [...m].filter(([, q]) => q.p === key && q.x - 16 <= x && q.y - 10 <= y); if (!l.length) return 0; const X = Math.max(...l.map(([, q]) => q.x)); return l.filter(([, q]) => q.x > X - 60).sort((a, b) => b[1].y - a[1].y)[0][0]; }

  // ───────── 놓기와 지우기
  const all = () => V.pages.flatMap(p => [...p.objs.values()].filter(o => o.mk).map(o => ({ p, o }))), of = n => all().filter(m => m.o.n === n);
  /** 시험지에 표시한 것: { 문항: 1 맞음 | 0 틀림 } */
  const hand = () => Object.fromEntries(all().filter(m => m.o.n).map(m => [m.o.n, m.o.mk === 'o' ? 1 : 0]));
  const drop = l => l.map(({ p, o }) => ({ p, id: o.id, b: o, a: null })), add = (p, o) => { const a = V.make(p, o); return { p, id: a.id, b: null, a }; };
  const at = (k, n, q) => { const p = V.page(q.p), s = clamp(q.h * 3.2, 30, 46); return p && add(p, stroke(k, n, q.x + q.w / 2, q.y + q.h / 2, s)); };
  // 정답대로: 누르면 그 문항의 결과가 맞음이면 동그라미, 틀림이면 찍이 그려진다. 번호를 못 읽는 시험지는 누르는 차례대로 1번부터다
  const byKey = () => V.pen.grade.by !== 0 && Exam.truth();
  async function follow(p, x, y) {
    const it = V.it, old = all().find(m => hit(m, p, x, y)), m = await where(); if (V.it !== it) return; const R = Exam.truth() || {}, have = hand(), away = q => Math.hypot(q.x + q.w / 2 - x, q.y + q.h / 2 - y); let n = old?.o.n;
    if (!old) { const c = [...m].filter(([, q]) => q.p === p.key && away(q) < 24).sort((a, b) => away(a[1]) - away(b[1]))[0]; n = c ? c[0] : near(m, p.key, x, y); if (!n || !c && have[n] != null) { n = 0; for (let i = 1; i <= Exam.total(); i++) if (have[i] == null) { n = i; break; } if (!n || m.has(n)) return n ? toast($t('문항 번호를 눌러 주세요')) : undefined; } }
    if (!old && R[n] == null) return toast($t('{0}번은 정답이 없습니다. 맞음이나 틀림을 골라 표시하세요', n));
    // 이미 그린 것을 누르면 반대로 바꾸고, 한 번 더 누르면 지운다
    const was = old && n ? of(n) : old ? [old] : of(n), cur = was[0]?.o.mk, right = R[n] == null ? null : R[n] ? 'o' : 'x', k = !cur ? right : cur === (right || 'o') ? cur === 'o' ? 'x' : 'o' : null, ops = drop(was); if (k) { if (m.get(n)) ops.push(at(k, n, m.get(n))); else ops.push(add(p, old ? again(old, k) : stroke(k, n, x, y, 38))); } Exam.unhand(n); V.apply(ops.filter(Boolean));
  }
  const hit = (m, p, x, y) => { if (m.p !== p) return false; const b = Ink.pts(m.o).box; return x > b[0] - 4 && x < b[2] + 4 && y > b[1] - 4 && y < b[3] + 4; }, again = ({ o }, k) => { const b = Ink.pts(o).box; return stroke(k, o.n, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.max(b[2] - b[0], b[3] - b[1]) - o.w * 2); };
  async function tap(p, x, y) {
    const it = V.it, k = V.pen.grade.k; if (!Exam.may(() => tap(p, x, y))) return; if (byKey()) return follow(p, x, y); const old = all().find(m => hit(m, p, x, y));
    const m = await where(); if (V.it !== it) return; const n = old ? old.o.n : near(m, p.key, x, y), was = old ? [old] : n ? of(n) : [], same = was.some(q => q.o.mk === k), ops = drop(was);
    if (!same) { if (n && m.get(n) && !old) ops.push(at(k, n, m.get(n))); else if (old) ops.push(add(p, again(old, k))); else ops.push(add(p, stroke(k, 0, x, y, 38))); }
    if (n) Exam.unhand(n); V.apply(ops.filter(Boolean));
  }
  /** OMR에서 바꾼 것을 시험지에도 그린다. v: 1, 0, null(지움). 시험지에 놓을 자리가 있으면 true */
  async function put(n, v) { const it = V.it, m = await where(); if (V.it !== it) return false; const was = of(n), q = m.get(n); if (!q && !was.length) return false; const ops = drop(was); if (v != null) { if (q) ops.push(at(v ? 'o' : 'x', n, q)); else { const { p, o } = was[0], b = Ink.pts(o).box; ops.push(add(p, stroke(v ? 'o' : 'x', n, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b[2] - b[0] - o.w * 2))); } } V.apply(ops.filter(Boolean)); return true; }
  /** 채점한 결과를 시험지에 그리고, 결과가 달라진 것은 바꾼다. r: { 문항: 1 | 0 }, was: 지난번에 저절로 그린 것. 바뀐 것이 없으면 null */
  async function sync(r, was) {
    const it = V.it, m = await where(); if (V.it !== it) return null; const have = hand(), am = { ...was }, ops = [];
    for (const n of m.keys()) { const v = r[n], a = was[n]; if (v === a) continue; if (a == null ? have[n] == null : have[n] === a) { ops.push(...drop(of(n))); if (v != null) ops.push(at(v ? 'o' : 'x', n, m.get(n))); } if (v == null) delete am[n]; else am[n] = v; }
    if (JSON.stringify(am) === JSON.stringify(was)) return null; const l = ops.filter(Boolean); if (l.length) V.apply(l, false); return am;
  }
  const clear = () => { const l = drop(all()); if (l.length) V.apply(l, false); };
  function opts() {
    const l = all(), c = k => l.filter(m => m.o.mk === k).length, auto = !!byKey(), k = auto ? '' : V.pen.grade.k, b = (q, n) => h('button', { type: 'button', 'aria-pressed': k === q, 'aria-label': n, onclick: () => { V.pen.grade.k = q; V.pen.grade.by = 0; App.savePens(); App.bar(); } }, pic(q), h('span', {}, c(q)));
    return h('div', { class: 'seg mkseg', role: 'group', 'aria-label': $t('채점 표시') }, Exam.truth() && h('button', { type: 'button', 'aria-pressed': auto, onclick: () => { V.pen.grade.by = 1; App.savePens(); App.bar(); } }, $t('정답대로')), b('o', $t('맞음')), b('x', $t('틀림')));
  }
  return { where, near, hand, tap, put, sync, clear, opts, pic, get any() { return all().length > 0; } };
})();
if (typeof module !== 'undefined') module.exports = Mark;
