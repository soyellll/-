'use strict';
// 악보에 놓는 음표와 기호. 물건 하나는 {t:'g', k:종류, x, y, z:오선 한 칸의 크기, c} 이고, 오선 위에 있으면 l(가운뎃줄에서 몇 음 위인지)이 있다.
// 음표는 v(음마다 높이 차이), f(꼬리 방향), d(점)를 더 갖는다. 화면과 PDF가 같은 윤곽(parts)을 쓴다.
const Music = (() => {
  const U = 250, NOTE = { w: ['w', 0, 1], h: ['h', 0, 1], q: ['q', 0, 1], n8: ['q', 1, 1], n16: ['q', 2, 1], n32: ['q', 3, 1], n8b: ['q', 1, 2], n16b: ['q', 2, 2], n8t: ['q', 1, 3], n16q: ['q', 2, 4], n8q: ['q', 1, 4], n881: ['q', [2, 2, 1], 3], n188: ['q', [1, 2, 2], 3], n818: ['q', [2, 1, 2], 3], n8d: ['q', [1, 2], 2, [1, 0]], n6d: ['q', [2, 1], 2, [0, 1]] }; // 머리, 꼬리 수(이어진 음마다 다르면 목록), 음의 수, 점이 붙는 음
  const gapOf = N => N[2] > 2 ? 2.2 : 2.7, tailsAt = (N, i) => Array.isArray(N[1]) ? N[1][i] : N[1]
  const SHARP = [4, 1, 5, 2, -1, 3, 0], FLAT = [0, 3, -1, 2, -2, 1, -3], SW = .13;
  const CATS = [
    ['note', $t('음표'), [['w', $t('온음표')], ['h', $t('2분음표')], ['q', $t('4분음표')], ['n8', $t('8분음표')], ['n16', $t('16분음표')], ['n32', $t('32분음표')], ['n8b', $t('8분음표 두 개')], ['n16b', $t('16분음표 두 개')], ['n8t', $t('셋잇단음표')], ['n16q', $t('16분음표 네 개')], ['n8q', $t('8분음표 네 개')], ['n881', $t('16분 두 개와 8분')], ['n188', $t('8분과 16분 두 개')], ['n818', $t('16분·8분·16분')], ['n8d', $t('점8분과 16분')], ['n6d', $t('16분과 점8분')], ['tie', $t('이음줄·붙임줄')]]],
    ['rest', $t('쉼표'), [['rw', $t('온쉼표')], ['rh', $t('2분쉼표')], ['rq', $t('4분쉼표')], ['r8', $t('8분쉼표')], ['r16', $t('16분쉼표')], ['r32', $t('32분쉼표')]]],
    ['clef', $t('음자리표'), [['G', $t('높은음자리표')], ['F', $t('낮은음자리표')], ['C', $t('가온음자리표')], ['G8', $t('한 옥타브 낮은 높은음자리표')]]],
    ['time', $t('박자'), ['4/4', '3/4', '2/4', '6/8', '3/8', '9/8', '12/8', '5/4', '2/2'].map(t => ['T' + t, $t('{1}분의 {0}박자', ...t.split('/'))]).concat([['tc', $t('보통 박자표')], ['tC', $t('알라 브레베')]])],
    ['key', $t('조표'), [1, 2, 3, 4, 5, 6, 7].map(n => ['K' + n, $t('올림표 {0}개', n)]).concat([1, 2, 3, 4, 5, 6, 7].map(n => ['K-' + n, $t('내림표 {0}개', n)]))],
    ['acc', $t('임시표'), [['sh', $t('올림표')], ['fl', $t('내림표')], ['na', $t('제자리표')], ['xx', $t('겹올림표')], ['bb', $t('겹내림표')]]],
    ['bar', $t('마디줄'), [['b1', $t('마디줄')], ['b2', $t('겹세로줄')], ['bf', $t('끝세로줄')], ['bl', $t('도돌이표 시작')], ['br', $t('도돌이표 끝')]]],
    ['dyn', $t('셈여림'), [['pp', $t('피아니시모')], ['p', $t('피아노')], ['mp', $t('메조피아노')], ['mf', $t('메조포르테')], ['f', $t('포르테')], ['ff', $t('포르티시모')], ['sfz', $t('스포르찬도')]]],
    ['sign', $t('연주 기호'), [['st', $t('스타카토')], ['te', $t('테누토')], ['ac', $t('악센트')], ['ma', $t('마르카토')], ['fe', $t('늘임표')], ['tr', $t('트릴')], ['bc', $t('숨표')], ['pd', $t('페달')], ['pu', $t('페달 떼기')], ['se', $t('세뇨')], ['co', $t('코다')]]],
  ], CAT = {}, NAME = {}; CATS.forEach(([c, , l]) => l.forEach(([k, n]) => { CAT[k] = c; NAME[k] = n; })); CAT.tie = 'tie';
  const HOME = { G: -2, G8: -2, F: 2, C: 0, rw: 2 }, pen = () => (V.pen.music ||= { cat: 'note', k: 'q', z: 7 });
  const at = x => { x = +x.toFixed(1); return x === 1 ? 1.1 : x; }; // x가 1인 물건은 저장 형식에서 '지운 것'을 뜻한다

  // ───────── 윤곽. [기호, x, y] 또는 { q: 네 점 }. 단위는 오선 한 칸, 원점은 물건의 자리
  function parts(o) {
    const k = o.k, out = [], put = (g, x = 0, y = 0) => out.push([g, x, y]), w = g => GLYPHS[g][3] / U, N = NOTE[k];
    if (k === 'tie') { // 가운데가 도톰한 활. w 너비, e 끝의 높이 차이, f가 'u'면 위로 굽는다
      const W = o.w || 3, e = o.e || 0, d = (o.f === 'u' ? -1 : 1) * clamp(W * .2, .55, 1.7), P = (t, b) => [W * t, e * t + 4 * t * (1 - t) * b], S = 16, a = []; for (let i = 0; i <= S; i++) a.push(P(i / S, d)); for (let i = S; i >= 0; i--) a.push(P(i / S, d - Math.sign(d) * .24)); out.push({ q: a }); return out;
    }
    if (!N) {
      if (k[0] === 'T') { const [a, b] = k.slice(1).split('/'), W = s => [...s].reduce((n, c) => n + w('d' + c), 0), m = Math.max(W(a), W(b)); [[a, -1], [b, 1]].forEach(([s, y]) => { let x = (m - W(s)) / 2; for (const c of s) { put('d' + c, x, y); x += w('d' + c); } }); }
      else if (k[0] === 'K') { const n = +k.slice(1), g = n > 0 ? 'sh' : 'fl'; (n > 0 ? SHARP : FLAT).slice(0, Math.abs(n)).forEach((s, i) => put(g, i * (n > 0 ? 1 : .92), -(s + (o.v || 0)) / 2)); }
      else put(k); return out;
    }
    const [head, tails, n] = N, v = n > 1 ? o.v || Array(n).fill(0) : [0], gap = gapOf(N), H = w(head), dots = N[3], lv = o.l == null ? null : v.map(s => o.l + s), up = o.f ? o.f === 'u' : lv ? Math.max(...lv) + Math.min(...lv) < 0 : true;
    const hx = i => i * gap, hy = i => -v[i] / 2, sx = i => hx(i) + (up ? H - SW : 0), quad = (x1, a, x2, b, t) => out.push({ q: [[x1, a], [x2, b], [x2, b + t], [x1, a + t]] });
    v.forEach((s, i) => {
      put(head, hx(i), hy(i)); if (dots ? dots[i] : o.d) put('dot', hx(i) + H + .35, hy(i) - (lv && lv[i] % 2 === 0 ? .5 : 0));
      if (lv) for (let l = 6; l <= Math.abs(lv[i]); l += 2) { const y = hy(i) + (lv[i] - Math.sign(lv[i]) * l) / 2; quad(hx(i) - .4, y - .08, hx(i) + H + .4, y - .08, .16); } // 오선을 벗어난 음의 덧줄
    });
    if (k === 'w') return out;
    if (n === 1) { const len = Math.max(tails > 2 ? 4.2 : 3.5, lv ? Math.abs(lv[0]) / 2 * (up === lv[0] < 0) : 0), e = up ? -len : len; quad(sx(0), Math.min(e, up ? -.17 : .17), sx(0) + SW, Math.min(e, up ? -.17 : .17), len - .17); if (tails) put(`f${tails}${up ? 'u' : 'd'}`, sx(0), e); return out; }
    const D = up ? -1 : 1, a = hy(0), b = hy(n - 1), span = sx(n - 1) - sx(0), m = clamp((b - a) / span, -1 / span, 1 / span), T = i => m * (sx(i) - sx(0)); let base = up ? Infinity : -Infinity;
    v.forEach((s, i) => { const y = hy(i) + D * (tailsAt(N, i) > 1 ? 3.6 : 3.2) - T(i); base = up ? Math.min(base, y) : Math.max(base, y); });
    v.forEach((s, i) => { const y0 = hy(i) + D * .17, y1 = base + T(i); quad(sx(i), Math.min(y0, y1), sx(i) + SW, Math.min(y0, y1), Math.abs(y1 - y0)); });
    for (let j = 0; j < 3; j++) { // 꼬리가 이웃한 음끼리 잇고, 혼자면 짧은 토막을 이웃 쪽으로 낸다
      const y = base - D * j * .75 - (up ? 0 : .5), bar = (a, b) => quad(a, y + m * (a - sx(0)), b, y + m * (b - sx(0)), .5); for (let i = 0; i < n; i++) { if (tailsAt(N, i) <= j) continue; let e = i; while (e + 1 < n && tailsAt(N, e + 1) > j) e++; if (e > i) bar(sx(i), sx(e) + SW); else if (i) bar(sx(i) - .95, sx(i) + SW); else bar(sx(i), sx(i) + SW + .95); i = e; }
    }
    if (k === 'n8t') put('t3', sx(1) - w('t3') / 2, base + T(1) + (up ? -.5 : 1.9)); return out;
  }
  const paths = new Map(), path = g => paths.get(g) || paths.set(g, new Path2D(GLYPHS[g][0])).get(g);
  function draw(g, o) {
    g.save(); g.translate(o.x, o.y); g.scale(o.z, o.z); g.fillStyle = Ink.tone ? Ink.tone(o.c || '#000000', 'g', o.x, o.y) : o.c || '#000';
    for (const a of parts(o)) if (a.q) { g.beginPath(); a.q.forEach(q => g.lineTo(...q)); g.closePath(); g.fill(); } else { g.save(); g.translate(a[1], a[2]); g.scale(1 / U, 1 / U); g.fill(path(a[0])); g.restore(); } g.restore();
  }
  // PDF에 넣을 선. f(명령, 숫자들)로 하나씩 넘긴다
  function trace(o, f) {
    const P = (x, y) => [o.x + x * o.z, o.y + y * o.z];
    for (const a of parts(o)) {
      if (a.q) { a.q.forEach((q, i) => f(i ? 'l' : 'm', ...P(...q))); f('h'); }
      else for (const [, c, s] of GLYPHS[a[0]][0].matchAll(/([MLCZ])([^MLCZ]*)/g)) { const n = s.trim() ? s.trim().split(' ').map(Number) : []; f({ M: 'm', L: 'l', C: 'c', Z: 'h' }[c], ...n.flatMap((q, i) => i % 2 ? [] : P(a[1] + q / U, a[2] + n[i + 1] / U))); } f('f');
    }
  }
  function box(o) {
    let b = [1e9, 1e9, -1e9, -1e9]; const G = (x0, y0, x1, y1) => { b = [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)]; };
    for (const a of parts(o)) if (a.q) a.q.forEach(q => G(...q, ...q)); else { const g = GLYPHS[a[0]]; G(a[1] + g[1] / U, a[2] + g[2] / U, a[1] + g[3] / U, a[2] + g[4] / U); }
    return [o.x + b[0] * o.z, o.y + b[1] * o.z, o.x + b[2] * o.z, o.y + b[3] * o.z];
  }
  // 누른 자리의 음 번호(음표가 아니면 0). 음표는 머리만 본다. 그래야 기둥 옆이나 같은 자리의 다른 높이에 화음을 쌓을 수 있다
  function hit(o, x, y, r = 0, whole) {
    const N = NOTE[o.k]; if (N && !whole) { const gap = gapOf(N), v = o.v || [0]; for (let i = 0; i < N[2]; i++) if (Math.abs(x - o.x - (i * gap + .6) * o.z) < o.z + r && Math.abs(y - o.y + (N[2] > 1 ? v[i] || 0 : 0) * o.z / 2) < o.z * .42 + r) return i; return -1; }
    const b = box(o), e = CAT[o.k] === 'bar' ? .5 * o.z : .1 * o.z; return x > b[0] - e - r && x < b[2] + e + r && y > b[1] - r && y < b[3] + r ? 0 : -1;
  }
  // 붙임줄을 고른 동안에는 음표 위에서 시작할 수 있게 음표를 잡지 않는다
  function find(p, x, y) { for (const o of [...p.objs.values()].reverse()) if (o.t === 'g' && (pen().k !== 'tie' || o.k === 'tie')) { const i = hit(o, x, y); if (i >= 0) return { o, i }; } return null; }

  // ───────── 오선. 오선지는 자리가 정해져 있고, PDF는 그려진 쪽에서 같은 간격의 가로줄 다섯 개를 찾는다
  function staves(p) {
    if (!p.n) { const l = []; if (V.it.paper === 'staff' && !p.txt) for (let y = 30; y + 28 < p.h; y += 74) l.push({ y, s: 7 }); return l; }
    const c = p.sheet && $('.base', p.sheet); if (p.staves || !c?.width || p.creases.length) return p.staves || []; return p.staves = scan(c, p.w);
  }
  // 가로로 길게 이어진 어두운 줄 다섯 개를 찾는다. 사진은 밝기가 고르지 않고 조금 기울어 있으므로, 둘레보다 어두운지를 보고 기울기를 먼저 맞춘다
  function scan(c, w, photo) {
    try {
      const W = Math.min(1400, c.width), H = Math.round(c.height * W / c.width), t = document.createElement('canvas'); t.width = W; t.height = H; const g = t.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(c, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data; t.width = 0;
      const dark = new Uint8Array(W * H); if (!photo) for (let i = 0; i < dark.length; i++) dark[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] < 600; else {
        const S = 24, bw = Math.ceil(W / S), bh = Math.ceil(H / S), sum = new Float64Array(bw * bh), n = new Uint32Array(bw * bh), L = i => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = (y / S | 0) * bw + (x / S | 0); sum[b] += L(y * W + x); n[b]++; }
        const avg = sum.map((v, b) => { const x = b % bw, y = b / bw | 0; let s = 0, m = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (x + i >= 0 && x + i < bw && y + j >= 0 && y + j < bh) { s += sum[(y + j) * bw + x + i]; m += n[(y + j) * bw + x + i]; } return s / m; }); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dark[y * W + x] = L(y * W + x) < avg[(y / S | 0) * bw + (x / S | 0)] * .86;
      }
      const find = a => {
        const rows = [], out = [], k = w / W; for (let y = 0; y < H; y++) { let run = 0, best = 0, miss = 0; for (let x = 0; x < W; x++) { const q = Math.round(y + a * x), i = q * W + x; if (q >= 0 && q < H && (dark[i] || photo && (q > 0 && dark[i - W] || q < H - 1 && dark[i + W]))) { run++; miss = 0; } else if (++miss > (photo ? 6 : 3)) { best = Math.max(best, run); run = 0; } } if (Math.max(best, run) > W * .3) { const l = rows.at(-1); if (l && y - l[1] <= 1) l[1] = y; else rows.push([y, y]); } }
        const Y = rows.map(r => (r[0] + r[1] + 1) / 2); for (let i = 0; i + 4 < Y.length;) { const s = (Y[i + 4] - Y[i]) / 4, ok = s / W > .0042 && s / W < .0336 && [1, 2, 3].every(j => Math.abs(Y[i + j] - Y[i] - j * s) < Math.max(1.2, s * (photo ? .22 : .15))); if (ok) { out.push({ y: Y[i] * k, s: s * k, k: a }); i += 5; } else i++; } return out;
      };
      if (!photo) return find(0);
      // 기울기: 기울여 센 줄마다의 어두운 점이 가장 뚜렷하게 모이는 각도
      let a = 0, top = -1; const step = 3, score = a => { const n = new Float64Array(H); let v = 0; for (let x = 0; x < W; x += step) for (let y = 0; y < H; y++) if (dark[y * W + x]) { const q = Math.round(y - a * x); if (q >= 0 && q < H) n[q]++; } for (const c of n) v += c * c; return v; }; for (let q = -.07; q <= .0701; q += .005) { const v = score(q); if (v > top) { top = v; a = q; } } const mid = a; for (let q = mid - .004; q <= mid + .0041; q += .001) { const v = score(q); if (v > top) { top = v; a = q; } }
      const l = find(+a.toFixed(4)); return l.length ? l : find(0);
    } catch { return []; }
  }
  // 사진에서 찾은 오선. 사진 너비를 1로 본 값으로 기억해 두어, 사진을 옮기거나 키워도 다시 찾지 않는다
  const PH = new Map(), scale = (o, l) => l.map(s => ({ y: o.y + s.y * o.w, s: s.s * o.w, k: s.k, x0: o.x }));
  function photo(o) {
    if (!o.im) return Promise.resolve([]); const c = PH.get(o.im); if (c) return c.then(l => scale(o, l)); const f = (async () => { const m = await Media.load(Media.src(o.im)); if (!m) { PH.delete(o.im); return []; } const l = scan(m, 1, true); f.list = l; return l; })(); PH.set(o.im, f); return f.then(l => scale(o, l));
  }
  const onPhoto = (p, x, y) => [...V.full(p).objs.values()].reverse().find(o => o.t === 'i' && !o.k && x > o.x - 4 && x < o.x + o.w + 4 && y > o.y - 4 && y < o.y + o.h + 4);
  /** 화면에 떠 있지 않은 쪽도 오선을 찾아 둔다 */
  const ready = (p, c) => { if (p.n && !p.staves && c) p.staves = scan(c, p.w); return staves(p); };
  const yAt = (s, x) => s.y + (s.k || 0) * (x - (s.x0 || 0));
  const near = (p, y, x) => { const o = onPhoto(p, x, y); if (o) photo(o); const own = o && PH.get(o.im)?.list; let b = null, bd = 1e9; for (const s of o ? scale(o, own || []) : staves(p)) { const d = Math.abs(y - yAt(s, x) - 2 * s.s); if (d < bd) { bd = d; b = s; } } return b && bd < b.s * 6.2 ? b : null; };
  const mid = (s, x) => yAt(s, x) + 2 * s.s, step = (s, y, x) => Math.round((mid(s, x) - y) / s.s * 2);
  const clefShift = (p, s, x) => { const c = [...p.objs.values()].filter(o => o.t === 'g' && CAT[o.k] === 'clef' && o.x < x && Math.abs(o.y - mid(s, o.x)) < s.s * 3).sort((a, b) => b.x - a.x)[0]; return c?.k === 'F' ? -2 : c?.k === 'C' ? -1 : 0; };
  // 놓을 자리를 종류에 맞게 맞춘다: 음표와 임시표는 줄과 칸, 음자리표·박자·쉼표·마디줄은 정해진 높이, 나머지는 누른 자리
  function seat(p, o, x, y) {
    const c = CAT[o.k], s = near(p, y, x), a = { ...o, x: at(x), y: +y.toFixed(2) }; delete a.l; if (!s) return a; a.z = +s.s.toFixed(2);
    if (c === 'note' || c === 'acc') { const l = clamp(step(s, y, x), -12, 12); if (c === 'note') a.l = l; a.y = +(mid(s, x) - l * s.s / 2).toFixed(2); }
    else if (['clef', 'time', 'key', 'rest', 'bar'].includes(c)) { a.y = +(mid(s, x) - (c === 'bar' ? -4 : HOME[o.k] || 0) * s.s / 2).toFixed(2); if (c === 'key') a.v = clefShift(p, s, x); } return a;
  }
  // 새로 놓기. 손끝이 음표 머리(기호는 가운데)에 오게 한다. 같은 자리의 다른 높이는 화음으로 줄을 맞춘다
  // 붙임줄이 닿을 음표 머리들: 이어진 음표는 하나씩 센다
  const heads = p => [...V.full(p).objs.values()].filter(o => o.t === 'g' && NOTE[o.k]).flatMap(o => { const N = NOTE[o.k]; return (o.v || [0]).map((s, i) => ({ x: o.x + (i * gapOf(N) + .6) * o.z, y: o.y - (N[2] > 1 ? s : 0) * o.z / 2, z: o.z, up: isUp(o) })); });
  // 누르면 그 음과 다음 음을 잇고, 끌면 누른 곳에서 뗀 곳까지 잇는다. 음표가 없는 곳(찍은 악보)에서는 그은 대로 놓인다
  function tie(p, x, y, from) {
    const { z: Z, c } = pen(), s = near(p, y, x), z = s?.s || Z, hs = heads(p), at1 = (x, y) => hs.filter(q => Math.hypot(q.x - x, (q.y - y) * .8) < z * 2).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0], drag = from && Math.hypot(x - from[0], y - from[1]) > z; let a = at1(...(drag ? from : [x, y])), b = drag ? at1(x, y) : a && hs.filter(q => q.x > a.x + z && Math.abs(q.y - a.y) < z * 3).sort((m, n) => m.x - n.x)[0]; if (b === a) b = null; if (a && b && b.x < a.x) [a, b] = [b, a];
    const up = (a || b)?.up ?? true, d = up ? 1 : -1, A = a ? [a.x + z * .15, a.y + d * z * .85] : drag ? from : [x - z * 1.5, y], B = b ? [b.x - z * .15, b.y + d * z * .85] : drag ? [x, y] : [A[0] + z * 3, A[1]], [l, r] = A[0] <= B[0] ? [A, B] : [B, A];
    return { t: 'g', k: 'tie', z: +z.toFixed(2), c: c || '#000000', x: at(l[0]), y: +l[1].toFixed(2), w: +Math.max(.9, (r[0] - l[0]) / z).toFixed(2), e: +((r[1] - l[1]) / z).toFixed(2), f: up ? 'd' : 'u' };
  }
  function fresh(p, x, y, from) {
    if (pen().k === 'tie') return tie(p, x, y, from); const { k, z, c } = pen(), N = NOTE[k], s = near(p, y, x), q = s?.s || z, o = { t: 'g', k, z: q, c: c || '#000000', x: 0, y: 0 }; if (N?.[2] > 1) o.v = Array(N[2]).fill(0);
    const b = box(o), a = seat(p, o, x - (N ? .6 * q : (b[0] + b[2]) / 2), N || s && !['dyn', 'sign'].includes(CAT[k]) ? y : y - (b[1] + b[3]) / 2);
    if (N?.[2] === 1) for (const e of p.objs.values()) if (e.t === 'g' && NOTE[e.k]?.[2] === 1 && Math.abs(e.x - a.x) < q * .7 && Math.abs(e.y - a.y) < q * 5) { a.x = e.x; if (e.k !== 'w') a.f = isUp(e) ? 'u' : 'd'; break; } return a;
  }
  const place = (p, x, y) => { V.add(p, fresh(p, x, y)); };
  // 끌어서 옮기기. 이어진 음표의 둘째부터는 그 음의 높이만 바뀐다
  function shift(p, o, dx, dy, i = 0) {
    if (i) { const v = [...o.v]; v[i] = clamp(v[i] - Math.round(dy / o.z * 2), -9, 9); return { ...o, v }; }
    const c = CAT[o.k]; if (c === 'tie') return { ...o, x: at(o.x + dx), y: +V.reach(p, o.y + dy, 0, p.h).toFixed(2) }; if (o.l == null && c === 'note' && !near(p, o.y + dy, o.x + dx)) return { ...o, x: at(o.x + dx), y: +(o.y + dy).toFixed(2) }; return seat(p, o, o.x + dx, V.reach(p, o.y + dy, 0, p.h));
  }
  const nudge = (p, o, i, n) => i ? shift(p, o, 0, -n * o.z / 2, i) : { ...o, y: +(o.y - n * o.z / 2).toFixed(2), ...(o.l == null ? {} : { l: o.l + n }) };
  const isUp = o => { const v = o.v || [0]; return o.f ? o.f === 'u' : o.l == null ? true : 2 * o.l + Math.max(...v) + Math.min(...v) < 0; };
  // 놓은 음표를 눌렀을 때 고칠 수 있는 것: [이름, 바뀐 물건]
  function edits(p, o, i) {
    if (o.k === 'tie') return [[$t('위로'), nudge(p, o, 0, 1)], [$t('아래로'), nudge(p, o, 0, -1)], [$t('뒤집기'), { ...o, f: o.f === 'u' ? 'd' : 'u' }], [$t('길게'), { ...o, w: +(o.w * 1.15).toFixed(2) }], [$t('짧게'), { ...o, w: +Math.max(.8, o.w / 1.15).toFixed(2) }]];
    const N = NOTE[o.k], c = CAT[o.k]; return [[$t('위로'), nudge(p, o, i, 1)], [$t('아래로'), nudge(p, o, i, -1)], N && o.k !== 'w' && [$t('꼬리 뒤집기'), { ...o, f: isUp(o) ? 'd' : 'u' }], N && !N[3] && [o.d ? $t('점 빼기') : $t('점 붙이기'), { ...o, d: o.d ? 0 : 1 }]].filter(e => e && (N || c !== 'bar'));
  }

  // ───────── 도구 줄
  function glyph(k, H = 26) {
    const o = { k, x: 0, y: 0, z: 1, c: '', v: NOTE[k]?.[2] > 1 ? Array(NOTE[k][2]).fill(0) : undefined }, b = box(o), w = b[2] - b[0], h1 = b[3] - b[1], z = Math.min(H / Math.max(h1, 3.6), 34 / w), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), e = document.createElementNS(s.namespaceURI, 'path'); let d = ''; const F = v => +v.toFixed(2);
    trace(o, (c, ...n) => { if (c !== 'f') d += { m: 'M', l: 'L', c: 'C', h: 'Z' }[c] + n.map(F).join(' '); }); s.setAttribute('viewBox', [b[0], b[1], w, h1].map(F).join(' ')); s.setAttribute('width', F(w * z)); s.setAttribute('height', F(h1 * z)); s.setAttribute('aria-hidden', 'true'); s.classList.add('gly'); e.setAttribute('d', d); s.append(e); return s;
  }
  function opts(again, pad, none) {
    const P = pen(), C = CATS.find(c => c[0] === P.cat) || CATS[0], free = pad ? none : V.pages.length > 0 && V.cur && !staves(V.cur).length;
    return [h('button', { type: 'button', class: 'mcat', 'aria-haspopup': 'true', onclick: e => menu(e.currentTarget, CATS.map(([c, n, l]) => ({ label: n, on: c === C[0], do: () => { P.cat = c; P.k = l[c === 'note' ? 2 : 0][0]; again(); } }))) }, C[1], icon('down')),
      h('div', { class: 'mus', role: 'group', 'aria-label': C[1] }, C[2].map(([k, n]) => h('button', { type: 'button', title: n, 'aria-label': n, 'aria-pressed': k === P.k, onclick: () => { P.k = k; again(); } }, glyph(k)))),
      free && segs([[5, $t('작게')], [7, $t('보통')], [9, $t('크게')]], P.z, z => { P.z = z; again(); }, $t('크기'))];
  }
  return { draw, trace, box, hit, find, fresh, place, shift, seat, edits, staves, photo, ready, opts, parts, NAME, CATS, isNote: k => !!NOTE[k] };
})();
