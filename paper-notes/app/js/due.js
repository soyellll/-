'use strict';
// 기한: 글 한 줄의 끝에 붙는 마감일이나 기간. '@2026-12-30' 또는 '@2026-12-28~2026-12-30'으로 저장한다.
// 회의에서 정한 것, 업무일지의 할 일처럼 언제까지인지가 중요한 줄에 단다.
const Due = (() => {
  const RE = /(?:^| )@(\d{4}-\d\d-\d\d)(?:~(\d{4}-\d\d-\d\d))?\s*$/, day = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; }, now = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  /** 줄 끝의 기한을 떼어 낸다: [글, 기한] */
  const cut = s => { const m = RE.exec(s); return m ? [s.slice(0, m.index), m[1] + (m[2] ? '~' + m[2] : '')] : [s, '']; };
  const ends = d => { const [a, z] = d.split('~'); return z ? [a, z] : ['', a]; }, left = (d, t = now()) => day(ends(d)[1]) - t, md = (s, y) => (s.slice(0, 4) !== y ? s.slice(0, 4) + '/' : '') + `${+s.slice(5, 7)}/${+s.slice(8)}`, year = () => String(new Date().getFullYear());
  /** 화면에 적는 말: 12/30까지 · D-1, 12/28 ~ 1/4 · D-6. 끝낸 일이면 남은 날을 뺀다 */
  function say(d, done, t = now(), y = year()) { const [a, z] = ends(d), n = left(d, t); return (a ? `${md(a, y)} ~ ${md(z, y)}` : $t('{0}까지', md(z, y))) + (done ? '' : ' · ' + (a && day(a) > t ? $t('{0}일 뒤 시작', day(a) - t) : n > 0 ? 'D-' + n : n === 0 ? $t('오늘') : $t('{0}일 지남', -n))); }
  if (typeof module !== 'undefined') return { cut, say, left, ends };

  const on = k => !!catOf(k) || k === 'note' || k === 'sem';
  const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** 기한을 고르는 작은 창. set은 바뀔 때마다 받는다 */
  function pick(at, cur, set, near) {
    let [a, z] = cur ? ends(cur) : ['', ''], span = !!a; const box = h('div', { class: 'duebox' }), out = () => set(z ? (span && a && a < z ? a + '~' + z : z) : ''), fri = (5 - new Date().getDay() + 7) % 7;
    const date = (label, v, f) => h('label', {}, h('span', {}, label), h('input', { type: 'date', value: v, 'aria-label': label, onchange: e => { f(e.target.value); out(); draw(); } }));
    const draw = () => fill(box, segs([[false, $t('마감일')], [true, $t('기간')]], span, v => { span = v; if (v && !a) a = today(); if (!v) a = ''; out(); draw(); }, $t('기한 종류')),
      span ? h('div', { class: 'dd2' }, date($t('시작'), a, v => { a = v; if (z && z < v) z = v; }), date($t('끝'), z, v => { z = v; if (a && v && v < a) a = v; })) : [h('div', { class: 'chips' }, [[$t('오늘'), 0], [$t('내일'), 1], ...(fri > 1 ? [[$t('금요일'), fri]] : []), [$t('일주일 뒤'), 7]].map(([n, k]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': z === plus(k), onclick: () => { z = plus(k); out(); draw(); } }, n))), date($t('날짜'), z, v => { z = v; })],
      z && h('button', { type: 'button', class: 'dlast', onclick: () => { a = z = ''; span = false; out(); closeMenu(); } }, $t('기한 빼기')));
    draw(); near ? Sym.pop(at, box, near) : popover(at, box);
  }

  // ───────── 모아 보기. 끝낸 할 일과, 날짜가 지난 '정한 것'은 빼고 센다
  const rowsOf = (i, k, text) => { let a = ''; return Blocks.parse(text).map((b, n) => { if (b.t === 'h2') a = b.v; return { i, k, n, b, a: b.t === 'h2' ? '' : a }; }).filter(({ b }) => b.d && b.v.trim()); }, open = r => r.b.t === 'todo' ? !r.b.on : left(r.b.d) >= 0;
  const of = i => fieldsOf(i).flatMap(([k]) => rowsOf(i, k, i.f?.[k])), sort = l => l.sort((x, y) => left(x.b.d) - left(y.b.d));
  const todos = i => fieldsOf(i).flatMap(([k]) => Blocks.parse(i.f?.[k]).filter(b => b.t === 'todo' && b.v.trim()));
  /** 다음 일지로 넘긴 할 일은 넘겨받은 쪽만 남긴다 */
  function fresh(l) { const to = new Map(); for (const i of Store.live()) if (i.from) { const s = to.get(i.from) || new Set(); todos(i).forEach(b => s.add(b.v)); to.set(i.from, s); } return l.filter(r => r.b.t !== 'todo' || r.b.on || !to.get(r.i.id)?.has(r.b.v)); }
  const all = sp => sort(fresh(Store.live().filter(i => spaceOf(i.kind) === sp).flatMap(of)).filter(open));
  /** 목록의 한 줄 소개에 적는 가장 가까운 기한 */
  const next = i => { const r = sort(fresh(of(i)).filter(open))[0], n = r && left(r.b.d); return !r ? '' : n < 0 ? $t('기한 {0}일 지남', -n) : n ? $t('기한 D-{0}', n) : $t('기한 오늘'); };
  /** 바로 앞 일지에서 끝내지 못한 할 일 */
  function undone(it) { const d = i => i.bib?.date || '', i = Store.live().filter(o => o.id !== it.id && o.kind === it.kind && (d(o) < d(it) || d(o) === d(it) && o.at < it.at)).sort((a, b) => d(b).localeCompare(d(a)) || b.at - a.at)[0]; return i && { i, l: todos(i).filter(b => !b.on) }; }
  return { cut, say, left, ends, on, pick, next, all, of, rowsOf, fresh, undone };
})();
if (typeof module !== 'undefined') module.exports = Due;
