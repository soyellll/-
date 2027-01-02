'use strict';
// 테이프: 외울 곳을 불투명한 띠로 가린다. 누르면 열리고, 다시 누르면 붙는다.
// 레이어마다 색이 다르고 따로 켜고 끈다. 레이어는 자료의 tl [{ id, n 이름, c 색, off }]에, 테이프는 쪽의 물건 { t:'c', l 레이어, r:[x, y, 너비, 높이], o 열림 }으로 둔다.
const Tape = (() => {
  const COLORS = [['#ff9dba', $t('분홍')], ['#ffd54a', $t('노랑')], ['#86c5ff', $t('하늘')], ['#96da84', $t('연두')], ['#c4a7f5', $t('보라')], ['#ffb066', $t('주황')], ['#b9b9bf', $t('회색')]];
  let cur = ''; const list = () => V.it?.tl || [], get = id => list().find(l => l.id === id), all = id => V.all('c').filter(m => !id || m.o.l === id), save = () => { Store.putItem(V.it); show(); };
  const show = () => { V.pages.forEach(p => p.over && draw(p)); };
  const next = () => (COLORS.find(([c]) => !list().some(l => l.c === c)) || COLORS[list().length % COLORS.length])[0];
  function fresh() { const l = { id: uid(), n: $t('레이어 {0}', Math.max(0, ...list().map(l => +(/(\d+)\s*$/.exec(l.n)?.[1] || 0))) + 1), c: next() }; (V.it.tl ||= []).push(l); cur = l.id; save(); return l; }
  // 지금 붙이는 레이어. 꺼 둔 레이어에 붙이면 보이지 않으므로 켠다
  const now = () => get(cur) || list().at(-1);

  // ───────── 붙이기. 띠는 글줄에 맞춰 놓고, 네모는 끈 대로 놓는다
  function shape(g, a) {
    const q = V.pen.tape, x0 = Math.min(g.x, a.x), x1 = Math.max(g.x, a.x), y0 = Math.min(g.y, a.y), y1 = Math.max(g.y, a.y), p = g.p, lim = (x, y, w, H) => { const X = clamp(x, -V.ml, p.w + V.mr), Y = clamp(y, 0, p.h); return [X, Y, clamp(x + w, -V.ml, p.w + V.mr) - X, clamp(y + H, 0, p.h) - Y].map(v => +v.toFixed(1)); };
    if (q.k === 'box') return lim(x0, y0, x1 - x0, y1 - y0); if (y1 - y0 > (x1 - x0) * 1.5) return lim(g.x - q.w / 2, y0, q.w, y1 - y0);
    const r = (p.text || []).find(r => !r.rot && r.s.trim() && g.y > r.y - 2 && g.y < r.y + r.h + 2 && x1 > r.x && x0 < r.x + r.w), y = r ? r.y + r.h / 2 : g.y, H = r ? Math.max(r.h * 1.2, Math.min(q.w, r.h * 1.35)) : q.w; return lim(x0, y - H / 2, x1 - x0, H);
  }
  const color = () => now()?.c || next();
  function put(g, a) { const r = shape(g, a); if (r[2] < 5 || r[3] < 5) return; const l = now() || fresh(); if (l.off) { l.off = 0; save(); } V.add(g.p, { t: 'c', l: l.id, r }); }
  const at = (p, x, y) => [...p.objs.values()].reverse().find(o => o.t === 'c' && !get(o.l)?.off && x >= o.r[0] && x <= o.r[0] + o.r[2] && y >= o.r[1] && y <= o.r[1] + o.r[3]);

  // ───────── 그리기: 필기와 글 위에 덮는 단추
  function draw(p) {
    $$('.tape', p.over).forEach(e => e.remove()); for (const o of p.objs.values()) {
      if (o.t !== 'c') continue; const l = get(o.l), [x, y, w, H] = o.r; if (l?.off || p.creases.some(c => y > c.y0 && y < c.y1)) continue; let held = 0;
      const e = h('button', { type: 'button', class: 'tape' + (o.o ? ' open' : ''), 'aria-pressed': !!o.o, 'aria-label': o.o ? $t('테이프 붙이기') : $t('테이프 열기'), style: `left:${(V.ml + x) * V.z}px;top:${V.mapY(p, y)}px;width:${w * V.z}px;height:${H * V.z}px;--c:${l?.c || COLORS[0][0]}`, onclick: () => { if (held) return void (held = 0); const c = p.objs.get(o.id); if (c) V.edit(p, c, { o: c.o ? 0 : 1 }, false); } });
      let t; const stop = () => clearTimeout(t), hold = () => { held = 1; const b = e.getBoundingClientRect(); V.pop(b.left + b.width / 2, b.bottom, h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => { V.hidePop(); V.remove(p, p.objs.get(o.id)); } }, $t('테이프 떼기')), list().filter(q => q.id !== o.l).map(q => h('button', { type: 'button', onclick: () => { V.hidePop(); V.edit(p, p.objs.get(o.id), { l: q.id }); } }, h('i', { class: 'tdot', style: '--c:' + q.c }), $t('{0}로 옮기기', q.n))))); };
      e.addEventListener('pointerdown', q => { held = 0; const x = q.clientX, y = q.clientY; stop(); t = setTimeout(hold, 550); const mv = r => { if (Math.hypot(r.clientX - x, r.clientY - y) > 8) stop(); }; e.addEventListener('pointermove', mv); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, stop); p.over.append(e);
    }
  }
  function turn(o, id) { const ops = all(id).filter(m => !!m.o.o !== o).map(({ p, o: c }) => ({ p, id: c.id, b: c, a: { ...c, o: o ? 1 : 0 } })); if (ops.length) V.apply(ops, false); }

  // ───────── 레이어 창
  async function drop(l) { const n = all(l.id).length; if (n && !await ask($t('레이어를 지울까요?'), $t('‘{0}’에 붙인 테이프 {1}개가 모두 떼어집니다. 필기는 그대로 있습니다.', l.n, n), $t('지우기'), true)) return; if (!V.it) return; V.apply(all(l.id).map(({ p, o }) => ({ p, id: o.id, b: o, a: null })), false); V.it.tl = list().filter(q => q !== l); V.undoS = []; V.redoS = []; if (cur === l.id) cur = ''; save(); App.bar(); }
  function layers(e) {
    const box = h('div', { class: 'tlay' }), redo = () => { save(); App.bar(); draw1(); };
    const row = l => { const open = box.open === l.id, on = now() === l; return [h('div', { class: 'tlr' + (on ? ' on' : '') + (l.off ? ' off' : '') }, h('button', { type: 'button', class: 'tln', 'aria-pressed': on, onclick: () => { cur = l.id; App.bar(); draw1(); } }, h('i', { class: 'tdot', style: '--c:' + l.c }), h('span', {}, l.n), h('small', {}, all(l.id).length)),
      ibtn(l.off ? $t('{0} 보이기', l.n) : $t('{0} 숨기기', l.n), l.off ? 'eyeoff' : 'eye', () => { l.off = l.off ? 0 : 1; redo(); }, 'tiny'), ibtn($t('{0} 고치기', l.n), 'more', () => { box.open = open ? '' : l.id; draw1(); }, 'tiny')),
      open && h('div', { class: 'tle' }, h('input', { value: l.n, 'aria-label': $t('레이어 이름'), enterKeyHint: 'done', onchange: x => { l.n = x.target.value.trim() || l.n; redo(); } }), h('div', { class: 'sw' }, COLORS.map(([c, n]) => h('button', { type: 'button', 'aria-label': n, 'aria-pressed': l.c === c, style: '--c:' + c, onclick: () => { l.c = c; redo(); } }))),
        h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => turn(true, l.id) }, $t('모두 열기')), h('button', { type: 'button', onclick: () => turn(false, l.id) }, $t('모두 붙이기')), h('button', { type: 'button', onclick: () => { closeMenu(); drop(l); } }, $t('레이어 지우기'))))]; };
    const draw1 = () => fill(box, !list().length && h('p', { class: 'dim' }, $t('레이어마다 색이 다르고, 따로 숨기거나 한꺼번에 뗄 수 있습니다.')), list().map(row), h('button', { type: 'button', class: 'tlnew', onclick: () => { if (!Pro.ok('tape', list().length)) { closeMenu(); return Pro.open('tape', () => { if (V.it) { fresh(); App.bar(); } }); } fresh(); App.bar(); draw1(); } }, icon('plus'), $t('새 레이어'))); draw1(); popover(e.currentTarget, box);
  }
  function opts(seg, ws) {
    const l = now(), open = all().some(m => !m.o.o && !get(m.o.l)?.off);
    return [seg([['line', $t('띠')], ['box', $t('네모')]], V.pen.tape.k, k => { V.pen.tape.k = k; }), V.pen.tape.k === 'line' && ws([14, 20, 30], V.pen.tape.w, w => { V.pen.tape.w = w; }), h('button', { type: 'button', id: 'tlb', class: 'tlb', 'aria-haspopup': 'true', onclick: layers }, h('i', { class: 'tdot', style: '--c:' + color() }), h('span', {}, l ? l.n : $t('레이어')), icon('down')),
      h('div', { class: 'oa' }, h('button', { type: 'button', disabled: !all().length, onclick: () => { turn(open); App.bar(); } }, icon(open ? 'eye' : 'tape'), open ? $t('모두 열기') : $t('모두 붙이기')))].filter(Boolean);
  }
  return { draw, shape, put, at, color, opts, list, fresh, turn, all };
})();
