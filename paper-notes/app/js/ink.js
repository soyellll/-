'use strict';
// 필기: 점 압축, 손떨림 보정, 필압에 따른 굵기, 그리기, 지우기·올가미 판정.
const Ink = (() => {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', R = Object.fromEntries([...A].map((c, i) => [c, i])), Q = 20;
  const vlq = n => { n = n < 0 ? (-n << 1) | 1 : n << 1; let s = ''; do { let d = n & 31; n >>>= 5; if (n) d |= 32; s += A[d]; } while (n); return s; };
  // pts: [x,y,필압(0~1)] 배열 → 짧은 문자열
  function encode(pts) { let a = 0, b = 0, c = 0, s = ''; for (const p of pts) { const x = Math.round(p[0] * Q), y = Math.round(p[1] * Q), w = Math.round(p[2] * 31); s += vlq(x - a) + vlq(y - b) + vlq(w - c); a = x; b = y; c = w; } return s; }
  function decode(s) { const v = []; let n = 0, k = 0; for (const ch of s) { const d = R[ch]; n |= (d & 31) << k; if (d & 32) k += 5; else { v.push(n & 1 ? -(n >>> 1) : n >>> 1); n = k = 0; } } const o = []; let a = 0, b = 0, c = 0; for (let i = 0; i + 2 < v.length; i += 3) o.push([(a += v[i]) / Q, (b += v[i + 1]) / Q, (c += v[i + 2]) / 31]); return o; }
  const cache = new WeakMap();
  function pts(o) { let c = cache.get(o); if (!c) { const p = decode(o.d); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } const m = o.w; c = { p, box: [x0 - m, y0 - m, x1 + m, y1 + m] }; cache.set(o, c); } return c; }
  const width = (k, w, pr) => k === 'p' ? w * (.35 + 1.3 * Math.pow(pr, .75)) : w;

  function path(ctx, p, k, w) {
    if (!p.length) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], width(k, w, p[0][2]) / 2, 0, 7); ctx.fill(); return; }
    if (k !== 'p') {
      ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); ctx.stroke(); return;
    }
    let mx = p[0][0], my = p[0][1];
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], end = i === p.length - 1, nx = end ? b[0] : (a[0] + b[0]) / 2, ny = end ? b[1] : (a[1] + b[1]) / 2;
      ctx.lineWidth = width(k, w, (a[2] + b[2]) / 2); ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo(a[0], a[1], nx, ny); ctx.stroke(); mx = nx; my = ny;
    }
  }
  // 어두운 종이에 그리는 동안에만 색을 바꾸는 함수가 걸린다(viewer.js의 toned)
  let tone = null; const col = (c, k, b) => tone ? tone(c, k, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2) : c;
  function draw(ctx, o) { ctx.strokeStyle = ctx.fillStyle = col(o.c, o.k, pts(o).box); path(ctx, pts(o).p, o.k, o.w); }

  // 들어오는 점을 부드럽게 이어 붙인다
  class Stroke {
    constructor(k, c, w) { this.k = k; this.c = c; this.w = w; this.p = []; this.raw = null; }
    add(x, y, pr) {
      const l = this.p[this.p.length - 1]; this.raw = [x, y, pr];
      if (!l) { this.p.push([x, y, pr]); return; }
      const d = Math.hypot(x - l[0], y - l[1]); if (d < .25) return;
      const s = clampN(.45 + d * .06, .45, .85); // 느릴 때 더 보정하고, 빠를 때는 바로 따라간다
      this.p.push([l[0] + (x - l[0]) * s, l[1] + (y - l[1]) * s, l[2] + (pr - l[2]) * .35]);
    }
    end() { const l = this.p[this.p.length - 1], r = this.raw; if (r && l && Math.hypot(r[0] - l[0], r[1] - l[1]) > .1) this.p.push([r[0], r[1], l[2]]); return this; }
    draw(ctx, extra) { const q = this.p[0] || [0, 0]; ctx.strokeStyle = ctx.fillStyle = col(this.c, this.k, [q[0], q[1], q[0], q[1]]); path(ctx, extra?.length ? this.p.concat(extra) : this.raw && this.p.length ? this.p.concat([[this.raw[0], this.raw[1], this.p[this.p.length - 1][2]]]) : this.p, this.k, this.w); }
    toObj() { return { t: 's', k: this.k, c: this.c, w: this.w, d: encode(this.p) }; }
  }
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
  const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clampN(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
  function hit(o, x, y, r) {
    const { p, box: b } = pts(o); if (x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r) return false;
    if (p.length === 1) return Math.hypot(x - p[0][0], y - p[0][1]) < r + o.w;
    for (let i = 1; i < p.length; i++) if (seg(x, y, p[i - 1], p[i]) < r + o.w / 2) return true;
    return false;
  }
  // 지나간 자리만 지우기: 남은 토막들을 돌려준다
  function split(o, x, y, r) {
    const src = pts(o).p, dense = [];
    src.forEach((q, i) => { if (i) { const a = src[i - 1], n = Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / Math.max(1, r / 2)); for (let j = 1; j < n; j++) dense.push(a.map((v, z) => v + (q[z] - v) * j / n)); } dense.push(q); });
    const out = []; let cur = [];
    for (const q of dense) if (Math.hypot(q[0] - x, q[1] - y) < r + o.w / 2) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push(q);
    if (cur.length > 1) out.push(cur);
    return out.map(p => ({ t: 's', k: o.k, c: o.c, w: o.w, d: encode(p) }));
  }
  const inside = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const lassoed = (o, poly) => { const p = pts(o).p; return p.filter(q => inside(q[0], q[1], poly)).length > p.length / 2; };
  const move = (o, dx, dy) => encode(pts(o).p.map(q => [q[0] + dx, q[1] + dy, q[2]]));
  return { encode, decode, pts, draw, Stroke, hit, split, inside, lassoed, move, width, get tone() { return tone; }, set tone(f) { tone = f; } };
})();
if (typeof module !== 'undefined') module.exports = Ink;
