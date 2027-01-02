'use strict';
// 논문 창: 노트를 보면서 서재의 논문을 작은 창으로 띄워 둔다. 글을 발췌하거나 그림을 캡처해 노트에 넣고,
// 넣은 것(물건 t:'i', k:'r')을 누르면 그 자리가 다시 열린다. src = { i 자료, p 쪽, x, y, r: [x, y, 너비, 높이] }
const Cite = (() => {
  const CAP = 17, K = 3, MAX = 2, NAR = Floats.NAR; // MAX 한꺼번에 띄우는 논문의 수
  const F = (s, b = 400) => `${b} ${s}px ${FONT}`;
  const label = (i, p) => { const b = i.bib || {}, n = +p.slice(1), f = +(i.first || 0); return [[Bib.byline(b) || titleOf(i).slice(0, 30), b.year].filter(Boolean).join(', '), $t('{0}쪽', f ? f + n - 1 : n)].join(' · '); };

  // ───────── 노트에 놓인 발췌 카드. 화면과 PDF가 같은 그림이다
  const mc = document.createElement('canvas').getContext('2d'), arts = new Map();
  function wrap(t, w) { mc.font = F(10.5); const out = []; let l = ''; for (const ch of t.replace(/\s+/g, ' ')) { if (mc.measureText(l + ch).width > w && l) { const k = l.lastIndexOf(' '); if (k > l.length * .5 && ch !== ' ') { out.push(l.slice(0, k)); l = l.slice(k + 1) + ch; } else { out.push(l); l = ch === ' ' ? '' : ch; } } else l += ch; } if (l) out.push(l); return out; }
  /** 너비를 넘는 글은 눌러 담지 않고 n줄까지 나눈 뒤 …로 줄인다 */
  function lines(g, t, w, n) { const out = []; let l = ''; for (const ch of t) { if (g.measureText(l + ch).width > w && l) { if (out.length === n - 1) { while (l && g.measureText(l + '…').width > w) l = l.slice(0, -1); return [...out, l.trimEnd() + '…']; } const k = l.lastIndexOf(' '); if (k > l.length * .5 && ch !== ' ') { out.push(l.slice(0, k)); l = l.slice(k + 1) + ch; } else { out.push(l); l = ch === ' ' ? '' : ch; } } else l += ch; } return l ? [...out, l] : out; }
  const tall = (o, w) => o.q ? Math.round(wrap(o.q, w - 24).length * 16 + CAP + 14) : 34;
  function paint(g, o, w, H, img) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, H); g.strokeStyle = '#c7c7cc'; g.lineWidth = .7; g.strokeRect(.35, .35, w - .7, H - .7); g.textBaseline = 'middle';
    if (img) g.drawImage(img, 1, 1, w - 2, H - CAP - 1); else if (o.q) { g.fillStyle = '#000'; g.fillRect(9, 9, 1.6, H - CAP - 14); g.font = F(10.5); g.fillStyle = '#1b1b1f'; wrap(o.q, w - 24).forEach((l, i) => g.fillText(l, 16, 9 + i * 16 + 8)); }
    if (o.q || img) { g.font = F(8.5, 500); g.fillStyle = '#6c6c70'; g.fillText(lines(g, o.v, w - 18, 1)[0] || '', 9, H - CAP / 2 - 1); } // 논문만 연결한 카드는 두 줄까지
    else { g.font = F(11, 600); g.fillStyle = '#000'; const l = lines(g, $t('논문  {0}', o.v), w - 18, H >= 32 ? 2 : 1); l.forEach((t, i) => g.fillText(t, 9, H / 2 + (i - (l.length - 1) / 2) * 14)); }
  }
  const draw = (o, img) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(o.w * K); c.height = Math.round(o.h * K); g.scale(K, K); paint(g, o, o.w, o.h, img); return c.toDataURL(img ? 'image/jpeg' : 'image/png', .9); };
  const card = async o => draw(o, o.im ? await Media.load(Media.src(o.im)) : null);
  function fillCard(e, o, u) {
    if (o.im) return fill(e, u ? h('img', { src: u, alt: $t('논문 캡처') }) : h('span', {}, $t('캡처를 받는 중')), h('small', {}, o.v)); const k = [o.q, o.v, Math.round(o.w)].join('|'); let a = arts.get(k); if (!a) { a = draw(o); if (document.fonts?.status === 'loaded') arts.set(k, a); } fill(e, h('img', { src: a, alt: o.q || o.v }));
  }

  // ───────── 논문 고르기
  function choose(beside) {
    const q = h('input', { type: 'search', id: 'cq', placeholder: $t('제목, 저자로 찾기') }), box = h('div', { class: 'clist' }), l = Store.live().filter(i => ['paper', 'book'].includes(i.kind) && !(beside && i.id === V.it?.id)).sort((a, b) => (b.op || b.at) - (a.op || a.at));
    const draw = () => { const w = q.value.trim().toLowerCase().split(/\s+/), a = l.filter(i => w.every(x => [titleOf(i), ...(i.bib?.authors || []), i.bib?.year].join(' ').toLowerCase().includes(x))); fill(box, !a.length && h('p', { class: 'empty' }, l.length ? $t('맞는 논문이 없습니다') : $t('서재에 논문이 없습니다. 홈의 추가에서 PDF를 먼저 넣어 주세요.')), a.slice(0, 60).map(i => h('button', { type: 'button', class: 'orow', disabled: !i.hasPdf, onclick: () => { m.done(); beside ? half(i.id) : open(i.id); } }, h('span', {}, h('b', {}, titleOf(i)), h('small', {}, [Bib.byline(i.bib), i.bib?.year, i.bib?.journal, !i.hasPdf && $t('PDF 없음')].filter(Boolean).join(' · '))), icon('chev')))); };
    q.oninput = draw; const m = modal(beside ? $t('어느 논문과 같이 볼까요?') : $t('어느 논문에서 가져올까요?'), [q, box]); m.classList.add('tall'); draw();
  }

  // ───────── 창. 두 편까지 함께 띄운다
  const tb = (ic, n, f, id) => h('button', { type: 'button', class: 'tool', data: { k: id || n }, onclick: f }, icon(ic), h('span', {}, n));
  function win(n) {
  let f = null, el = null, it = null, pdf = null, pages = [], z = 1, mode = '', got = null, hit = null, tok = null, pinch = null; const me = { at: 0, close: () => f?.close(), get item() { return it; }, get on() { return !!el; }, get small() { return !!f?.small; }, half: () => f?.toHalf(), unwide: () => { if (f) { f.half = false; f.unwide(); f.place(); } }, get split() { return !!f && !f.small && (f.half || f.big && !NAR()); } }, $c = s => $(s, el), body = () => $c('.cv');
  function shell() {
    if (el) return; f = Floats.open({ id: n ? 'cite2' : 'cite', key: n ? 'cite2' : 'cite', cls: 'cite', label: $t('논문 창'), wide: true, size: () => NAR() ? [Math.min(innerWidth - 24, 330), Math.round(innerHeight * .46)] : [420, Math.min(520, innerHeight - 160)], body: [h('div', { class: 'cv' }, h('div', { class: 'cpp' })), h('footer', {})], onplace: () => sync(me), onsmall: () => sync(me), onclose: () => { tok = null; drop(); el = f = it = null; mode = ''; sync(me); } }); el = f.el;
    const b = body(); b.addEventListener('scroll', () => { view(); foot(true); }, { passive: true }); b.addEventListener('pointerdown', down); b.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, up);
    b.addEventListener('touchstart', e => { if (e.touches.length === 2) { G = null; const [p, q] = e.touches; pinch = { d: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY), z }; } if (mode || pinch) e.preventDefault(); }, { passive: false }); b.addEventListener('touchmove', e => { if (mode || pinch) e.preventDefault(); if (pinch && e.touches.length > 1) { const [p, q] = e.touches; pinch.n = clamp(pinch.z * Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) / pinch.d, 1, 5); $c('.cpp').style.transform = `scale(${pinch.n / pinch.z})`; } }, { passive: false }); b.addEventListener('touchend', e => { if (pinch && !e.touches.length) { const n = pinch.n; pinch = null; $c('.cpp').style.transform = ''; if (n) zoom(n); } });
    let w = 0, t; new ResizeObserver(() => { if (!b.clientWidth) return; if (Math.abs(b.clientWidth - w) < 2) return view(); w = b.clientWidth; clearTimeout(t); t = setTimeout(() => el && layout(true), 120); }).observe(b);
  }
  async function show(i, to) {
    const id = i.id; me.at = Date.now(); shell(); f.min(false); set(''); if (it?.id === id && pdf) return to ? go(to) : 0;
    const my = tok = {}; drop(); it = i; f.title(titleOf(i), tag(i)); fill($c('.cpp'), h('p', { class: 'dim' }, $t('여는 중'))); foot();
    try { const buf = await Store.getPDF(i); if (tok !== my) return; if (!buf) throw new Error($t('원본 PDF가 이 기기에 없습니다')); const d = await V.loadPDF(buf), a = await Store.readAnn(id); if (tok !== my) return d.destroy(); pdf = d; const l = []; for (let n = 1; n <= d.numPages; n++) { const v = (await d.getPage(n)).getViewport({ scale: 1 }); if (tok !== my) return; l.push({ n, key: 'p' + n, w: v.width, h: v.height, objs: new Map() }); }
      for (const [k, q] of a) { const [t, p] = k.split('~'), g = t === 'a' && l.find(x => x.key === p); if (g) for (const o of q.o || []) o.x === 1 ? g.objs.delete(o.id) : g.objs.set(o.id, o); }
      fill($c('.cpp'), l.map(p => p.el = h('div', { class: 'cp', data: { n: p.n } }))); pages = l; z = 1; layout(); if (to) go(to); foot(); } catch (e) { if (tok === my) { fill($c('.cpp'), h('p', { class: 'dim' }, e?.message || $t('열지 못했습니다'))); it = null; } }
  }
  const drop = () => { pdf?.destroy(); pdf = null; pages = []; hit = got = null; };
  const S = () => (body().clientWidth - 12) / Math.max(...pages.map(p => p.w), 1) * z;
  function layout(stay) {
    if (!pages.length) return; const b = body(), at = stay && spot(), s = S(); let y = 6; for (const p of pages) { p.top = y; Object.assign(p.el.style, { top: y + 'px', left: '6px', width: p.w * s + 'px', height: p.h * s + 'px' }); y += p.h * s + 8; if (p.s !== s) p.s = 0; } Object.assign($c('.cpp').style, { height: y + 'px', width: Math.max(...pages.map(p => p.w)) * s + 12 + 'px' }); if (at) { b.scrollTop = at.p.top + at.y * s; b.scrollLeft = at.x * s; } marks(); view();
  }
  const spot = () => { const b = body(), p = [...pages].reverse().find(p => p.top <= b.scrollTop + 8) || pages[0], w = p.el.offsetWidth / p.w || 1; return { p, y: Math.max(0, (b.scrollTop - p.top) / w), x: b.scrollLeft / w }; };
  const zoom = n => { z = clamp(n, 1, 5); layout(true); };
  let vt; function view() { clearTimeout(vt); vt = setTimeout(() => { if (!el || !pdf) return; const b = body(), a = b.scrollTop - 300, c = b.scrollTop + b.clientHeight + 300; for (const p of pages) { const on = p.top + p.h * S() > a && p.top < c; if (on && !p.s) render(p); else if (!on && p.cv) { p.cv.width = 0; p.cv.remove(); p.cv = null; p.s = 0; } } }, 30); }
  async function render(p) {
    const s = p.s = S(), d = pdf, k = Math.min(s * clamp(devicePixelRatio || 1, 2, 3), Math.sqrt(9e6 / (p.w * p.h))), c = document.createElement('canvas'); c.width = Math.round(p.w * k); c.height = Math.round(p.h * k); const g = c.getContext('2d'); try { const pg = await d.getPage(p.n); await pg.render({ canvasContext: g, viewport: pg.getViewport({ scale: k }) }).promise; } catch { return; } if (pdf !== d || p.s !== s) { c.width = 0; return; }
    g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = 'multiply'; V.marks(g, p, true); p.cv?.remove(); p.cv = c; p.el.prepend(c);
  }
  /** 연결해 둔 자리로 간다. 좁은 창에서는 그 부분의 너비에 맞춰 키운다 */
  function go(to) {
    const p = pages.find(x => x.key === to.p); if (!p) return; const r = to.r; hit = r ? { p: p.key, r } : null; const W = body().clientWidth - 12, base = W / Math.max(...pages.map(q => q.w)); z = r ? clamp((W - 16) / (r[2] * base), 1, NAR() && !f.big ? 2.4 : 1.8) : 1; layout(); const s = S(), b = body(); b.scrollTop = p.top + (r ? Math.max(0, r[1] - 26) : to.y || 0) * s; b.scrollLeft = r ? (r[0] - 6) * s : 0; view(); foot();
  }
  function marks() {
    $$('.cmk', el).forEach(e => e.remove()); const put = (k, rs, c) => { const p = pages.find(q => q.key === k), s = S(); rs.forEach(r => p?.el.append(h('i', { class: 'cmk ' + c, style: `left:${r[0] * s}px;top:${r[1] * s}px;width:${r[2] * s}px;height:${r[3] * s}px` }))); };
    if (hit) put(hit.p, [hit.r], 'src'); if (got) put(got.p.key, got.rs || [got.r], got.q ? 'txt' : 'box');
  }

  // ───────── 발췌와 캡처
  let G = null; function set(m) { mode = m; got = null; if (el) { body().classList.toggle('pick', !!m); marks(); foot(); } }
  const loc = (e, p) => { const r = p.el.getBoundingClientRect(), s = r.width / p.w; return [clamp((e.clientX - r.left) / s, 0, p.w), clamp((e.clientY - r.top) / s, 0, p.h)]; };
  function down(e) {
    const t = e.target.closest('.cp'); if (!mode || !t || e.button > 0 || pinch) return; e.preventDefault(); const p = pages[t.dataset.n - 1]; body().setPointerCapture(e.pointerId); G = { p, a: loc(e, p), id: e.pointerId }; got = null; hit = null; marks();
    if (mode === 'text' && !p.runs) { const my = pdf; my.getPage(p.n).then(async pg => { const R = await V.runs(pg); if (pdf === my) p.runs = R; await V.exact(pg, R).catch(() => {}); }).catch(() => {}); }
  }
  function move(e) {
    if (!G || e.pointerId !== G.id) return; const { p, a } = G, b = loc(e, p); G.b = b;
    if (mode === 'text') { const s = p.runs && V.span(p.runs, a, b); if (s?.r.length) { const x0 = Math.min(...s.r.map(q => q[0])), y0 = Math.min(...s.r.map(q => q[1])); got = { p, q: s.x, rs: s.r, r: [x0, y0, Math.max(...s.r.map(q => q[0] + q[2])) - x0, Math.max(...s.r.map(q => q[1] + q[3])) - y0] }; } }
    else got = { p, r: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])] }; marks();
  }
  function up(e) { if (!G || e.pointerId !== G.id) return; const g = G; G = null; if (mode === 'text' && g.b) { G = g; move(e); G = null; } if (got && (got.q ? !got.q.trim() : got.r[2] < 12 || got.r[3] < 12)) got = null; if (mode === 'text' && g.b && !got && g.p.runs && !g.p.runs.some(r => r.s.trim())) toast($t('이 쪽에는 고를 수 있는 글자가 없습니다. 캡처로 가져와 주세요.')); marks(); foot(); }
  async function take() {
    const g = got, i = it, d = pdf; if (!g || !V.it) return; if (V.it.id === i.id) return toast($t('다른 노트를 열고 넣어 주세요')); const n = V.it, src = { i: i.id, p: g.p.key, x: +g.r[0].toFixed(1), y: +g.r[1].toFixed(1), r: g.r.map(v => +v.toFixed(1)) }, v = label(i, g.p.key); let c = null;
    if (!g.q) { const k = Math.min(3, 1800 / Math.max(g.r[2], g.r[3])), pg = await d.getPage(g.p.n); c = document.createElement('canvas'); c.width = Math.round(g.r[2] * k); c.height = Math.round(g.r[3] * k); const x = c.getContext('2d'); await pg.render({ canvasContext: x, viewport: pg.getViewport({ scale: k, offsetX: -g.r[0] * k, offsetY: -g.r[1] * k }) }).promise; x.setTransform(k, 0, 0, k, -g.r[0] * k, -g.r[1] * k); x.globalCompositeOperation = 'multiply'; V.marks(x, g.p, true); }
    if (V.it !== n) return; set(''); if (NAR()) f?.unwide(); Media.cite({ src, v, ...(g.q && { q: g.q.slice(0, 1500) }) }, c);
  }
  const whole = () => { if (!V.it || V.it.id === it.id) return toast($t('다른 노트를 열고 넣어 주세요')); const p = spot().p; Media.cite({ src: { i: it.id, p: p.key, x: 0, y: 0 }, v: label(it, p.key) + (it.bib?.authors?.length ? ' · ' + titleOf(it) : '') }); };
  function foot(num) {
    const f = $c('footer'); if (!f) return; if (num) { const n = $('.cn', f); if (n && pages.length) n.textContent = `${spot().p.n}/${pages.length}`; return; }
    if (!pages.length) return fill(f); if (got) return fill(f, btn($t('취소'), () => set(mode)), got.q && it.kind === 'paper' && h('button', { type: 'button', class: 'btn', 'aria-haspopup': 'true', onclick: e => { const g = got, i = it; menu(e.currentTarget, Papers.fields().map(([k, n]) => ({ label: n, do: () => { Papers.put(i, k, g.q, g.p.key); set(''); } }))); } }, $t('비교표')), btn($t('노트에 넣기'), take, 'primary')); if (mode) return fill(f, h('span', { class: 'dim' }, mode === 'text' ? $t('가져올 문장을 끌어서 고르세요') : $t('가져올 부분을 네모로 끄세요')), btn($t('취소'), () => set('')));
    fill(f, tb('quote', $t('발췌'), () => set('text')), tb('crop', $t('캡처'), () => set('cap')), tb('link', $t('쪽 연결'), whole), me.split && V.it?.hasPdf && tb('swap', $t('바꾸기'), swap), h('i', { class: 'tgap' }), tb('minus', $t('작게'), () => zoom(z / 1.35), 'out'), tb('plus', $t('크게'), () => zoom(z * 1.35), 'in'), h('small', { class: 'cn' }, pages.length ? `${spot().p.n}/${pages.length}` : ''));
  }
  /** 큰 화면(쓸 수 있는 쪽)과 옆 창의 논문을 서로 바꾼다 */
  async function swap() { const a = V.it, b = it, w = V.where(), s = pages.length ? spot() : null; if (!a || !b || a === b || !s) return; await App.open(b, { p: s.p.key, y: s.y }); if (V.it === b && el) await show(a, w && { p: w.p, y: w.y }); }
  /** 사용법에서 ‘건너뛰기’를 누르면 첫 문장을 대신 골라 준다 */
  me.demo = async () => { const p = pages[0]; if (!p) return; p.runs ||= await V.runs(await pdf.getPage(p.n)); const t = p.runs.find(r => r.s.trim().length > 30); if (!t || !el) return; const r = [t.x, t.y, t.w, t.h]; got = { p, q: t.s.trim(), rs: [r], r }; marks(); foot(); };
  me.show = show; me.foot = () => el && foot(); return me;
  }
  const wins = [win(0), win(1)].slice(0, MAX), up = () => wins.filter(w => w.on).sort((a, b) => b.at - a.at);
  // 반쪽으로 펴면 노트도 나머지 반쪽에 맞춘다. 반쪽 창은 하나만 둔다
  const rest = []; let was = false; function sync(w) { const l = [...wins, ...rest]; if (w.split) l.forEach(q => q !== w && q.split && q.unwide()); const on = l.some(q => q.split); $('#reader').classList.toggle('ud', on && Floats.TALL()); if (!on) Floats.unsplit(); if (on === was) return; was = on; $('#reader').classList.toggle('split', on); if (on) Panel.toggle(false, true); wins.forEach(q => q.foot()); }
  /** 지금 연 자료의 옆에 논문을 반쪽으로 편다 */
  function half(id, to) { wins.slice(1).forEach(w => w.close()); const r = open(id, to); if (r) { const i = Store.items.get(id); i.op = Date.now(); Store.putItem(i); wins[0].half(); } return r; }
  /** 두 편을 같이 연다 */
  async function pair(a, b) { await App.open(a); if (V.it?.id === a.id) return half(b.id); }
  const end = () => [...wins, ...rest].forEach(w => w.split && w.close()), join = w => { if (!rest.includes(w)) rest.push(w); }; // 번역 창도 반쪽으로 편다
  // 접어 둔 동그라미에는 첫 저자와 연도를 적는다
  const tag = i => { const a = (i.bib?.authors?.[0] || '').split(',')[0].trim() || titleOf(i); return [h('b', {}, a.length > 7 ? a.slice(0, 6) + '…' : a), i.bib?.year && h('small', {}, i.bib.year)]; };
  /** 논문을 연다. 이미 떠 있으면 그 창에서 자리만 옮기고, 두 편이 다 떠 있으면 오래전에 본 창을 바꾼다 */
  function open(id, to) {
    const i = Store.items.get(id); if (!i || i.del) return toast($t('이 논문은 서재에서 지워졌습니다')); if (!i.hasPdf) return toast($t('이 문헌에는 PDF가 없습니다'));
    const w = wins.find(w => w.on && w.item?.id === id) || wins.find(w => !w.on) || up().at(-1); return w.show(i, to);
  }
  /** 이 노트에 가져온 것들. 정리 페이지에 모아 보여 준다 */
  const all = () => V.all('i').filter(x => x.o.k === 'r');
  return { CAP, ratio: Floats.ratio, demo: () => up()[0]?.demo(), choose, open, half, pair, end, sync, join, get split() { return was; }, close: () => wins.forEach(w => w.close()), tall, card, fill: fillCard, all, label, get on() { return up().length; }, get item() { return up()[0]?.item || null; } };
})();
