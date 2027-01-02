'use strict';
// 표지: 사진을 깔고, 그 위에 글씨를 넣거나 손으로 쓴다. 목록에 보일 작은 그림은 자료에(cv.u), 다시 고칠 때 쓸 재료는 필기 문서(im~cover)에 둔다.
const Cover = (() => {
  const W = 800, H = 600, BG = ['#ffffff', '#000000', '#e9eef6', '#f6ebe9', '#eaf3ec', '#f6f1e3'], KEY = 'im~cover';
  const blank = () => ({ bg: '#ffffff', ph: '', px: .5, py: .5, k: 1, v: '', tc: '#000000', ts: 72, ty: .5, ink: [] });
  const img = u => new Promise(ok => { if (!u) return ok(null); const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = u; });
  const box = (m, c) => { const s = Math.max(W / m.width, H / m.height) * c.k, w = m.width * s, q = m.height * s; return [(W - w) * c.px, (H - q) * c.py, w, q]; };
  function lines(g, t, w) { const out = []; for (const l of t.split('\n')) { let s = ''; for (const c of l) { if (s && g.measureText(s + c).width > w) { const i = s.lastIndexOf(' '); if (i > 0 && c !== ' ') { out.push(s.slice(0, i)); s = s.slice(i + 1) + c; } else { out.push(s); s = c.trim(); } } else s += c; } out.push(s); } return out; }
  function paint(g, c, m, st) {
    g.fillStyle = c.bg; g.fillRect(0, 0, W, H); if (m) g.drawImage(m, ...box(m, c));
    if (c.v.trim()) { g.font = `700 ${c.ts}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.tc; const l = lines(g, c.v, W - 80), q = c.ts * 1.3, T = q * l.length, y = T > H - 40 ? 20 : clamp(H * c.ty - T / 2, 20, H - 20 - T); l.forEach((s, i) => g.fillText(s, W / 2, y + q * (i + .5))); }
    for (const s of c.ink) Ink.draw(g, s); st?.draw(g);
  }
  async function edit(it) {
    let c = blank(); if (it.cv) { const v = V.it?.id === it.id ? V.ann?.docs.get(KEY) : await Store.misc.get('ann', it.id + '|' + KEY).catch(() => null) || (await Store.readAnn(it.id)).get(KEY); try { c = { ...c, ...JSON.parse(v.v) }; } catch { c.ph = it.cv.u; } }
    let m = await img(c.ph), tab = c.ink.length && !c.ph && !c.v ? 'ink' : c.v && !c.ph ? 'text' : 'photo', pen = { c: '#000000', w: 6 }, st = null, G = null, clear = false; const P = new Map();
    const cv = h('canvas', { class: 'cvc', width: W, height: H, 'aria-label': $t('표지 미리 보기') }), g = cv.getContext('2d'), opt = h('div', { class: 'cvo' }), draw = () => paint(g, c, m, st), put = o => { c = { ...c, ...o }; clear = false; d.touch(); draw(); };
    const sw = (l, cur, f, n) => h('div', { class: 'sw', role: 'group', 'aria-label': n }, l.map(x => h('button', { type: 'button', 'aria-label': `${n} ${x}`, 'aria-pressed': x === cur, style: '--c:' + x, onclick: () => { f(x); tools(); } }))), C = ['#000000', '#ffffff', ...V.colors('pen').filter(x => !/^#(000000|ffffff|1b1b1f|393939)$/i.test(x))];
    const load = async l => { const f = l.find(f => /^image\//.test(f.type) || /\.(heic|jpe?g|png|webp)$/i.test(f.name)); if (!f) return; try { const k = await Media.decode(f, 1100), u = k.toDataURL('image/jpeg', .8); m = await img(u); put({ ph: u, px: .5, py: .5, k: 1 }); tools(); } catch { toast($t('이 사진은 열 수 없습니다')); } };
    function tools() {
      fill(opt, tab === 'photo' ? [btn(c.ph ? $t('다른 사진 고르기') : $t('사진 고르기'), () => Media.choose(load, 'image/*'), c.ph ? '' : 'primary'), c.ph ? [ibtn($t('사진 작게'), 'minus', () => { put({ k: clamp(c.k / 1.15, 1, 4) }); }), ibtn($t('사진 크게'), 'plus', () => { put({ k: clamp(c.k * 1.15, 1, 4) }); }), btn($t('사진 빼기'), () => { m = null; put({ ph: '' }); tools(); })] : sw(BG, c.bg, x => put({ bg: x }), $t('바탕색'))]
        : tab === 'text' ? [h('textarea', { rows: 2, class: 'full', value: c.v, placeholder: $t('표지에 넣을 글'), 'aria-label': $t('표지에 넣을 글'), oninput: e => put({ v: e.target.value }) }), sw(C, c.tc, x => put({ tc: x }), $t('글씨 색')), segs([[48, $t('작게')], [72, $t('보통')], [104, $t('크게')]], c.ts, v => { put({ ts: v }); tools(); }, $t('글씨 크기'))]
          : [sw(C, pen.c, x => { pen.c = x; }, $t('펜 색')), h('div', { class: 'ws' }, [3, 6, 12].map((w, i) => h('button', { type: 'button', 'aria-label': $t('굵기 {0}', i + 1), 'aria-pressed': w === pen.w, onclick: () => { pen.w = w; tools(); } }, h('i', { style: `--w:${5 + i * 5}px` })))), ibtn($t('되돌리기'), 'undo', () => { put({ ink: c.ink.slice(0, -1) }); }), btn($t('모두 지우기'), () => put({ ink: [] }))]);
    }
    const loc = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }, pr = e => e.pointerType === 'pen' ? e.pressure || .3 : .42;
    cv.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); document.activeElement?.blur?.(); cv.setPointerCapture(e.pointerId); if (G) return; const a = loc(e); G = { id: e.pointerId, a, c }; if (tab === 'ink') { st = new Ink.Stroke('p', pen.c, pen.w); st.add(...a, pr(e)); draw(); } });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== G?.id) return; const a = loc(e), x = a[0] - G.a[0], y = a[1] - G.a[1]; if (st) { for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) st.add(...loc(q), pr(q)); return draw(); }
      if (tab === 'text' && c.v) return put({ ty: clamp(G.c.ty + y / H, .05, .95) }); if (tab === 'photo' && m) { const b = box(m, G.c), f = (d, o, s) => Math.abs(s) < 1 ? o : clamp(o + d / s, 0, 1); put({ px: f(x, G.c.px, W - b[2]), py: f(y, G.c.py, H - b[3]) }); }
    });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (e.pointerId !== G?.id) return; G = null; if (!st) return; const s = st.end().toObj(); st = null; if (n === 'pointerup') put({ ink: [...c.ink, s] }); else draw(); });
    const save = () => {
      const had = c.ph || c.v.trim() || c.ink.length || c.bg !== '#ffffff', cur = Store.items.get(it.id); if (!cur || cur.del) return false; if (clear || !had) { delete cur.cv; Store.putItem(cur); Lib.render(); return; }
      paint(g, c, m); const s = document.createElement('canvas'); s.width = 480; s.height = 360; const q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(cv, 0, 0, 480, 360); let u; for (const k of [.85, .7, .5]) { u = s.toDataURL('image/jpeg', k); if (u.length < 70000) break; }
      let v = JSON.stringify(c); for (let k = .7; v.length > 230000 && c.ph && k > .2; k -= .15) { const a = document.createElement('canvas'); a.width = m.width * k; a.height = m.height * k; a.getContext('2d').drawImage(m, 0, 0, a.width, a.height); v = JSON.stringify({ ...c, ph: a.toDataURL('image/jpeg', .75) }); } if (v.length > 230000) { toast($t('손글씨가 너무 많아 저장할 수 없습니다. 조금 지워 주세요.')); return false; }
      const o = { u: Date.now(), v }; if (V.it?.id === it.id && V.ann) V.ann.put(KEY, o); else Store.writeAnn(it.id, KEY, o); cur.cv = { u, at: Date.now() }; Store.putItem(cur); Lib.render();
    };
    const top = h('div'), seg = () => fill(top, segs([['photo', $t('사진')], ['text', $t('글씨')], ['ink', $t('손글씨')]], tab, t => { tab = t; seg(); tools(); }, $t('표지에 넣을 것')));
    const d = editDlg($t('표지'), h('div', { class: 'cvw' }, top, cv, opt), save); if (it.cv) $('footer', d).prepend(btn($t('표지 없애기'), () => { c = blank(); m = null; put({}); clear = true; tools(); })); seg(); tools(); draw(); document.fonts?.load?.('700 72px Pretendard', $t('가')).then(draw).catch(() => {});
  }
  return { edit };
})();
