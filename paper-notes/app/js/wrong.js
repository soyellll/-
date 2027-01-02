'use strict';
// 오답노트: 시험지에서 올가미로 두른 문제를 틀이 있는 쪽(blanks의 k:'wr')에 넣는다. 한 문제가 한 쪽이다.
// 쪽의 q = { i 시험지, p 쪽, r [x, y, 너비, 높이], n 문항, t 출처, a 정답, h 문제 칸 높이, rv [복습한 날 셋] }. 정답은 시험지의 정답을 그때그때 읽는다.
const Wrong = (() => {
  const W = 595, H = 842, M = 28, LW = 158, X2 = M + LW + 12, RW = W - M - X2, TOP = 84, END = 748, INK = '#000', DIM = '#6c6c70', RULE = '#c7c7cc'; const open = new Set(); // 정답을 열어 둔 쪽. 노트를 다시 열면 모두 가려진다
  const notes = () => Store.live().filter(i => i.kind === 'wrong').sort((a, b) => (b.op || b.at) - (a.op || a.at)), qs = it => (it.blanks || []).filter(b => b.q);
  const src = q => { const e = Store.items.get(q.i); return e && !e.del ? e : null; };
  const name = q => { const e = src(q), x = e?.ex; return [e ? [x?.name || titleOf(e), x?.round, x?.subj].filter(Boolean).join(' ') : q.t, q.n && $t('{0}번', q.n)].filter(Boolean).join(' · '); };
  const answer = q => String(src(q)?.key?.[q.n] ?? q.a ?? '').trim(), mine = q => String(src(q)?.run?.end ? src(q).run.a?.[q.n] ?? '' : q.m ?? '').trim();
  const say = (q, v) => src(q)?.ex && Exam.numbers(src(q).ex.w).has(q.n) ? v : v.split(',').map(s => /^\s*[1-9]\s*$/.test(s) ? '①②③④⑤⑥⑦⑧⑨'[+s - 1] : s).join(' ');
  /** 이 시험지에서 이미 담은 문항들 */
  const sent = id => new Set(notes().flatMap(qs).filter(b => b.q.i === id && b.q.n).map(b => b.q.n));

  // ───────── 틀. 화면, 쪽 그림, PDF가 같은 그림이다
  const box = q => ({ prob: [X2, TOP + 24, RW, q.h || 240], redo: TOP + 24 + (q.h || 240) + 16 });
  function paint(g, q, screen) {
    const T = (s, x, y, z = 10.5, b = 600, c = INK, al = 'left') => { g.font = `${b} ${z}px ${FONT}`; g.fillStyle = c; g.textAlign = al; g.fillText(s, x, y); g.textAlign = 'left'; }, L = (a, b, c, d, w = .7, s = RULE) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }, fit = (s, w, z, b) => { g.font = `${b} ${z}px ${FONT}`; if (g.measureText(s).width <= w) return s; while (s && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
    g.save(); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; const { redo } = box(q);
    T($t('문제 출처'), M, 36, 9, 500, DIM); if (!screen) T(fit(name(q), 380, 14, 700), M, 55, 14, 700); T($t('복습'), W - M - 92, 36, 9, 500, DIM);
    if (!screen) for (let i = 0; i < 3; i++) { const x = W - M - 81 + i * 33; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.arc(x, 55, 10, 0, 7); if (q.rv?.[i]) { g.fillStyle = INK; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - 4.5, 55); g.lineTo(x - 1, 58.5); g.lineTo(x + 5, 51.5); } g.stroke(); }
    L(M, 74, W - M, 74, 1.4, INK); L(X2 - 6, 74, X2 - 6, END); T($t('틀린 이유'), M, TOP + 9); T($t('관련 개념'), M, 420); L(M, 404, X2 - 6, 404); T($t('틀린 문제'), X2 + 4, TOP + 9); L(X2 - 6, redo - 8, W - M, redo - 8); T($t('다시 풀기'), X2 + 4, redo + 9);
    if (!screen) T($t('정답'), W - M - 96, END - 20, 10.5, 600, DIM); L(M, END, W - M, END, 1.4, INK); T($t('기억할 한 줄'), M, END + 16); g.restore();
  }
  function image(q) { const c = document.createElement('canvas'), g = c.getContext('2d'), k = 3; c.width = W * k; c.height = H * k; g.scale(k, k); paint(g, q); const url = c.toDataURL('image/png'); c.width = 0; return { url, w: W, h: H }; }

  // 화면의 틀과 누를 수 있는 것들: 출처, 복습 세 번, 정답 보기
  function draw(p) {
    if (!p.q || !p.sheet) return; const q = p.q, z = V.z, k = Math.min(devicePixelRatio || 1, 2.5) * z, sig = [k.toFixed(3), q.h].join(); let c = $('.wrart', p.sheet);
    if (!c) { c = h('canvas', { class: 'wrart' }); p.sheet.prepend(c); } if (c.sig !== sig) { c.sig = sig; c.width = Math.round(W * k); c.height = Math.round(H * k); const g = c.getContext('2d'); g.scale(k, k); paint(g, q, true); }
    $$('.wro', p.over).forEach(e => e.remove()); if (p.all) return; const put = (e, x, y) => { e.classList.add('wro'); e.style.cssText += `;left:${(V.ml + x) * z}px;top:${V.mapY(p, y)}px;--z:${z}`; p.over.append(e); };
    put(h('button', { type: 'button', class: 'wsrc', 'aria-label': $t('시험지에서 보기: {0}', name(q)), onclick: () => go(q) }, h('span', {}, name(q)), icon('go')), M, 44);
    [0, 1, 2].forEach(i => put(h('button', { type: 'button', class: 'wrv', role: 'checkbox', 'aria-checked': !!q.rv?.[i], 'aria-label': $t('{0}번째 복습', i + 1), title: q.rv?.[i] || '', onclick: () => { const r = [0, 1, 2].map(j => q.rv?.[j] || ''); r[i] = r[i] ? '' : today(); q.rv = r; Store.putItem(V.it); draw(p); if (r[i]) toast($t('{0}번째 복습을 했습니다', i + 1)); } }), W - M - 92 + i * 33, 44));
    const v = answer(q), on = open.has(p.key), my = mine(q); put(h('button', { type: 'button', class: 'wans' + (on ? ' on' : ''), 'aria-pressed': on, onclick: () => { if (!v) return toast(src(q) ? $t('시험지의 OMR에서 ‘정답 넣기’에 정답을 적으면 여기에 나옵니다') : $t('시험지가 서재에 없어 정답을 불러올 수 없습니다')); on ? open.delete(p.key) : open.add(p.key); draw(p); } }, on ? [h('small', {}, $t('정답')), h('b', {}, say(q, v)), my && h('small', {}, $t('내 답 {0}', say(q, my)))] : h('span', {}, v ? $t('정답 보기') : $t('정답 없음'))), W - M - 4, END - 34);
  }
  const go = q => src(q) ? V.goto({ i: q.i, p: q.p, y: Math.max(0, q.r[1] - 30), x: q.r[0] }, true) : toast($t('시험지가 서재에 없습니다'));

  // ───────── 시험지에서 보내기
  async function send(p, b) {
    if (!Pro.ok('wrong', 0)) return Pro.open('wrong', () => V.it && send(p, b)); const it = V.it, ex = it.ex || {}, m = await Mark.where(); if (V.it !== it) return;
    const inn = [...m].filter(([, q]) => q.p === p.key && q.x > b[0] - 14 && q.x < b[2] && q.y > b[1] - 10 && q.y < b[3] - 4).sort((a, c) => a[0] - c[0]).map(e => e[0]), bad = it.tries?.[0]?.wrong || [], was = sent(it.id); let n = inn.find(i => bad.includes(i)) || inn[0] || Mark.near(m, p.key, (b[0] + b[2]) / 2, b[1] + 12) || 0, ink = false, cv = null, run = 0;
    const list = notes(); let to = (list.find(i => ex.name && i.ex?.name === ex.name) || list.find(i => qs(i).at(-1)?.q.i === it.id))?.id || '';
    const pre = h('div', { class: 'wpre' }), num = h('input', { id: 'wqn', inputMode: 'numeric', autocomplete: 'off', value: n || '', placeholder: $t('예: 7'), 'aria-label': $t('문항 번호'), oninput: () => { n = Math.min(300, parseInt(num.value, 10) || 0); marks(); } }), chips = h('div', { class: 'chips' }), marks = () => fill(chips, bad.slice(0, 60).map(i => h('button', { type: 'button', class: 'chip', 'aria-pressed': i === n, onclick: () => { n = i; num.value = i; marks(); } }, i, was.has(i) && h('small', {}, $t(' 담음')))));
    const look = async () => { const my = ++run, c = await V.capture(p, b, !ink).catch(() => null); if (my !== run) return; if (!c) return fill(pre, h('p', { class: 'dim' }, $t('캡처하지 못했습니다'))); cv = c; fill(pre, c); }; const tw = h('div'), sw = () => fill(tw, toggle($t('내 필기도 함께 담기'), ink, () => { ink = !ink; sw(); look(); }, $t('끄면 문제만 깨끗하게 담습니다')));
    const go1 = async () => {
      if (!cv) return; const btn1 = $('footer .primary', d); btn1.disabled = true; const c = cv, t = Store.items.get(to), note = t && !t.del ? t : make(ex.name || titleOf(it)), id = uid(), q = { i: it.id, p: p.key, r: [b[0], b[1], +(b[2] - b[0]).toFixed(1), +(b[3] - b[1]).toFixed(1)], n, t: [ex.name || titleOf(it), ex.round, ex.subj].filter(Boolean).join(' '), a: it.key?.[n] || '', m: it.run?.a?.[n] || '', rv: ['', '', ''] };
      const w0 = Math.min(RW - 14, (b[2] - b[0]) * 1.35), k = Math.min(w0 / c.width, 400 / c.height), w = +(c.width * k).toFixed(1), hh = +(c.height * k).toFixed(1); q.h = Math.round(clamp(hh + 12, 150, 412));
      const last = (note.blanks || []).at(-1); (note.blanks ||= []).push({ id, after: last ? 'b' + last.id : note.hasPdf ? 'p' + note.n : '', w: W, h: H, k: 'wr', q }); if (note.order) note.order.push('b' + id);
      try { const docs = []; const im = Media.keep(c, (k, v) => docs.push([k, v])); for (const [k, v] of docs) await Store.writeAnn(note.id, k, v); await Store.writeAnn(note.id, `a~b${id}~0`, { u: Date.now(), o: [{ id: uid(), u: Date.now(), s: 0, t: 'i', im, x: X2 + 7, y: TOP + 26, w, h: hh }] }); } catch (e) { console.warn(e); btn1.disabled = false; note.blanks.pop(); return toast($t('이 기기에 저장하지 못했습니다.')); }
      note.pos = ['b' + id, 0]; Store.putItem(note); d.done(); toast(n ? $t('{0}번을 오답노트에 담았습니다', n) : $t('오답노트에 담았습니다'), [$t('보기'), () => V.goto({ i: note.id, p: 'b' + id, y: 0 }, true)]);
    };
    const d = modal($t('오답노트로 보내기'), [pre, h('h3', {}, $t('몇 번 문제인가요?')), num, chips, tw, list.length > 0 && [h('h3', {}, $t('담을 오답노트')), h('select', { id: 'wto', 'aria-label': $t('담을 오답노트'), onchange: e => { to = e.target.value; } }, list.map(i => h('option', { value: i.id, selected: i.id === to }, titleOf(i))), h('option', { value: '', selected: !to }, $t('새 오답노트')))]], [btn($t('취소'), () => d.done()), btn($t('보내기'), go1, 'primary')], () => { run = -1e9; }); marks(); sw(); look();
  }
  function make(t) { const i = newItem('wrong', { title: $t('{0} 오답노트', t) }); i.ex = { name: t }; i.paper = 'none'; i.ml = i.mr = 0; i.blanks = []; return i; }
  /** 채점한 뒤 OMR에서: 틀린 문제를 두르도록 올가미로 바꾼다 */
  function begin() { if (!Pro.ok('wrong', 0)) return Pro.open('wrong', begin); Exam.small(); V.pen.lasso.k = 'rect'; App.tool('lasso'); toast($t('틀린 문제를 네모로 두르고 ‘오답노트로’를 누르세요')); }

  // ───────── 정리 칸의 목록
  const line = i => { const l = qs(i); return l.length ? $t('문제 {0}개 · 세 번 복습한 것 {1}개', l.length, l.filter(b => b.q.rv?.every(Boolean)).length) : ''; };
  const panel = it => { const l = qs(it); return h('section', {}, h('h3', {}, $t('모은 문제'), l.length > 0 && h('small', {}, ' ' + l.length)), !l.length && h('p', { class: 'dim' }, $t('시험지에서 틀린 문제를 올가미로 두르고 ‘오답노트로’를 누르면 여기에 모입니다.')), l.map(b => h('button', { type: 'button', class: 'wrow', onclick: () => { if (innerWidth <= 1000) Panel.toggle(false); V.goto({ p: 'b' + b.id, y: 0 }, true); } }, h('span', {}, name(b.q)), h('small', {}, $t('복습 {0}/3', (b.q.rv || []).filter(Boolean).length))))); };
  return { draw, paint, image, send, begin, panel, line, sent, notes, answer, name, enter: () => open.clear(), W, H };
})();
