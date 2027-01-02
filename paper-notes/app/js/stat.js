'use strict';
// 직접 만든 카테고리(임상, 실험…)의 통계. 골라 넣은 정보로 세고, 막대를 누르면 그 기록만 모아 본다
const Stat = (() => {
  const PER = { all: '', year: $t('올해'), m3: $t('최근 3달'), month: $t('이번 달') }, ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const ym = i => (i.bib?.date || ymd(new Date(i.at))).slice(0, 7), month = ym, say = (k, v) => k === 'month' ? dayName(v + '-01', MONTH) : k === 'st' ? $t(v) : v; // 날짜를 적지 않은 기록은 만든 날로 센다
  const within = (i, per) => { if (!per || per === 'all') return true; const d = new Date(), at = n => ymd(new Date(d.getFullYear(), d.getMonth() - n, 1)), D = ym(i); return per === 'year' ? D.startsWith(d.getFullYear() + '-') : per === 'month' ? D === at(0) : D >= at(2) && D <= at(0); };
  // 묶는 기준 k: 'month', 'st', 'topic' 또는 고르는 칸의 id
  const vals = (i, k) => k === 'month' ? [month(i)] : k === 'st' ? [i.st] : k === 'topic' ? i.topics || [] : pvals(i, k);
  function count(l, k) {
    const m = new Map(); let none = 0; for (const i of l) { const v = [...new Set(vals(i, k))]; if (!v.length) none++; v.forEach(x => { m.has(x) || m.set(x, []); m.get(x).push(i); }); }
    return { none, a: [...m].sort((a, b) => k === 'month' ? b[0].localeCompare(a[0]) : b[1].length - a[1].length || a[0].localeCompare(b[0], LOC)) };
  }
  const fmt = n => (Math.round(n * 10) / 10).toLocaleString(LOC), sum = a => a.reduce((x, y) => x + y, 0), avg = a => sum(a) / a.length, unit = n => /\((.+)\)$/.exec(n)?.[1] || '', bare = n => n.replace(/\(.+\)$/, '');
  const nums = (l, k) => l.flatMap(i => pvals(i, k)).map(Number).filter(Number.isFinite);

  function bar(sp, l) {
    const c = catOf(sp); if (!c) return null; const miss = Cats.lack(c);
    return [miss && h('div', { class: 'offer' }, h('p', {}, h('b', {}, $t('고르는 칸을 더할까요?')), h('small', {}, miss[1].join(', '))), btn($t('보기'), () => Cats.edit(c, () => Lib.render(), miss[0])), ibtn($t('다시 보지 않기'), 'x', () => { Store.putItem({ ...c, nop: 1 }); Lib.render(); }, 'tiny')),
      ];
  }
  const chip = (sp, l) => !!catOf(sp) && l.length > 1 && hchip('bars', $t('통계'), 0, () => open(sp));
  function open(sp) {
    const P = TYPES[sp].p || [], N = P.filter(p => p[3] === 'n'), dims = [...P.filter(p => p[3] !== 'n').map(p => [p[0], p[1]]), ['month', $t('달')], ['st', $t('상태')]], all = Store.live().filter(i => i.kind === sp && !isPt(i)), key = 'stat.' + sp, S = { per: 'all', k: '', by: '', ...pref.get(key, {}) }, box = h('div', { class: 'stat' });
    const ok = k => dims.some(d => d[0] === k); if (!ok(S.k)) S.k = dims.find(d => count(all, d[0]).a.length)?.[0] || dims[0][0]; if (!ok(S.by) || S.by === S.k) S.by = '';
    const pickd = (v, f, id, extra = []) => h('select', { id, onchange: e => f(e.target.value) }, [...extra, ...dims].map(([k, n]) => h('option', { value: k, selected: k === v }, n)));
    const to = o => { Object.assign(S, o); if (S.by === S.k) S.by = ''; pref.set(key, S); draw(); };
    const tile = ([k, n]) => { const v = nums(all.filter(i => within(i, S.per)), k), u = unit(n); return v.length > 0 && h('div', {}, h('small', {}, $t('{0} 평균', bare(n))), h('b', {}, fmt(avg(v)) + u), h('small', {}, $t('모두 {0}{1} · 기록 {2}개', fmt(sum(v)), u, v.length))); };
    const under = x => [S.by && count(x, S.by).a.map(([q, y]) => `${say(S.by, q)} ${y.length}`).join(', '), ...N.map(([k, n]) => { const w = nums(x, k); return w.length > 0 && $t('{0} 평균 {1}{2}', bare(n), fmt(avg(w)), unit(n)); })].filter(Boolean).join(' · ');
    function draw() {
      const l = all.filter(i => within(i, S.per)), { a, none } = count(l, S.k), max = Math.max(1, ...a.map(x => x[1].length)), name = dims.find(d => d[0] === S.k)[1], twice = sum(a.map(x => x[1].length)) + none > l.length;
      fill(box, segs([['all', $t('전체')], ['year', $t('올해')], ['m3', $t('최근 3달')], ['month', $t('이번 달')]], S.per, per => to({ per }), $t('기간')),
        h('div', { class: 'row2' }, h('label', {}, $t('세는 기준'), pickd(S.k, k => to({ k }), 'stk')), h('label', {}, $t('나눠 보기'), pickd(S.by, by => to({ by }), 'stb', [['', $t('나누지 않음')]]))),
        h('div', { class: 'tiles' }, h('div', {}, h('small', {}, $t('기록')), h('b', {}, $t('{0}개', l.length))), N.map(tile)),
        !l.length ? h('p', { class: 'empty' }, $t('이 기간에는 기록이 없습니다.')) : !a.length ? h('p', { class: 'empty' }, $t('‘{0}’ 칸을 고른 기록이 없습니다. 기록의 정리 페이지에서 고르면 여기에 모입니다.', name)) :
          h('div', { class: 'sbars' }, a.map(([v, x]) => h('button', { type: 'button', 'aria-label': $t('{0} {1}개, 모아 보기', say(S.k, v), x.length), onclick: () => { m.done(); Lib.only({ k: S.k, v, n: name, per: S.per }); } }, h('span', {}, say(S.k, v)), h('b', {}, x.length), h('i', { style: `--w:${x.length / max * 100}%` }), h('small', {}, under(x))))),
        a.length > 0 && h('p', { class: 'dim' }, [none && $t('고르지 않은 기록 {0}개는 빠졌습니다.', none), twice && $t('여러 개를 고른 기록은 각각에 셉니다.'), $t('막대를 누르면 그 기록만 모아 봅니다.')].filter(Boolean).join(' ')));
    }
    draw(); const m = modal($t('{0} 통계', TYPES[sp].name), box); m.classList.add('tall');
  }
  return { bar, chip, open, vals, within, month, say, count, PER };
})();
