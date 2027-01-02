'use strict';
// 사진, 동영상, 유튜브. 쪽 위의 물건 하나(t:'i')이고 k가 ''면 사진, 'v'면 동영상, 'y'면 유튜브다.
// 그림은 필기와 따로 'im~이름' 문서에 나누어 두고, 동영상 원본은 PDF처럼 파일로 둔다. 그림 층은 필기 아래에 있어 사진 위에 쓸 수 있다.
const Media = (() => {
  const PART = 200000, MAX = 4, els = new Map(), LIMIT = 200 * 1048576; let sel = null, on = null; // sel 고른 것, on 재생 중인 동영상
  const phone = () => window.nativeNote, isPic = f => /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|heif|avif|bmp)$/i.test(f.name || ''), isMov = f => /^video\//.test(f.type) || /\.(mp4|m4v|mov|webm)$/i.test(f.name || '');
  const link = o => `https://www.youtube.com/watch?v=${o.yt}${o.at ? `&t=${o.at}s` : ''}`;

  /** 글에서 유튜브 주소 하나를 찾는다 → { yt, at } */
  function tube(s) {
    const m = /(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])([^\s]*)/i.exec(String(s || '').trim()); if (!m) return null;
    const t = /[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/.exec(m[0]) || []; return { yt: m[1], at: (+t[1] || 0) * 3600 + (+t[2] || 0) * 60 + (+t[3] || 0) };
  }
  if (typeof module !== 'undefined') return { tube };

  // ───────── 그림 읽고 쓰기
  async function decode(f, max) {
    let m = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => null);
    if (!m) { const u = URL.createObjectURL(f); m = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error($t('열 수 없는 사진입니다'))); i.src = u; }).finally(() => setTimeout(() => URL.revokeObjectURL(u), 1000)); }
    return shrink(m, m.width, m.height, max);
  }
  function shrink(m, w, H, max) { const k = Math.min(1, max / Math.max(w, H)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(H * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0, c.width, c.height); return c; }
  // 계정 저장소의 문서 하나는 256KB까지라, 큰 사진은 몇 조각으로 나누어 둔다
  function keep(c, put = (k, v) => V.ann.put(k, v)) {
    let u; for (let d = c, k = 1; ; k *= .8) { u = d.toDataURL('image/jpeg', .85); if (u.length <= PART * MAX) break; d = shrink(c, c.width, c.height, Math.max(c.width, c.height) * k * .8); }
    const id = uid(), n = Math.ceil(u.length / PART); for (let i = n - 1; i >= 0; i--) put('im~' + id + (i ? '~' + i : ''), { u: Date.now(), v: u.slice(i * PART, (i + 1) * PART), ...(i ? {} : { n }) }); return id;
  }
  function src(id, docs = V.ann?.docs) { const d = id && docs?.get('im~' + id); if (!d) return ''; let u = d.v; for (let i = 1; i < (d.n || 1); i++) { const q = docs.get(`im~${id}~${i}`); if (!q) return ''; u += q.v; } return u; }
  const load = u => u ? new Promise(ok => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = u; }) : null;
  // 동영상의 첫 장면. 못 읽어도 넣을 수는 있다
  async function first(blob) {
    const u = URL.createObjectURL(blob), v = h('video', { muted: true, playsInline: true, preload: 'auto' }), ev = n => new Promise((ok, no) => { v.addEventListener(n, ok, { once: true }); v.addEventListener('error', no, { once: true }); }), late = sleep(5000).then(() => { throw 0; });
    try { v.muted = true; const a = ev('loadeddata'); v.src = u; v.load(); await Promise.race([a, late]); const s = ev('seeked'); v.currentTime = Math.min(.3, (v.duration || 1) / 3); await Promise.race([s, late]); return shrink(v, v.videoWidth, v.videoHeight, 960); }
    catch { return v.videoWidth ? { width: v.videoWidth, height: v.videoHeight, none: 1 } : null; } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); }
  }

  // ───────── 쪽에 놓기
  const n1 = x => { x = +x.toFixed(1); return x === 1 ? 1.1 : x; }; // x가 1인 물건은 저장 형식에서 '지운 것'을 뜻한다
  function spot() { const r = $('#vwrap').getBoundingClientRect(), a = V.locate(r.left + r.width / 2, r.top + r.height * .4); return a || { p: V.pages[0], x: 0, y: 60 }; }
  function put(at, o, ratio) {
    const p = at.p, R = o.k === 'r'; if (!V.pages.includes(p)) return null; const T = p.txt, W = Math.min(p.w - 68, R && o.im && !T ? Math.max(200, o.src.r[2] * 1.1) : T || o.k && !R ? p.w : p.w * (R ? .72 : .6)), w = n1(R && o.q ? W : Math.min(W, p.h * (T ? .5 : .7) / ratio)), H = n1(R && !o.im ? Cite.tall(o, w) : w * ratio + (R ? Cite.CAP : 0));
    const n = V.make(p, { t: 'i', ...o, w, h: H, x: T ? 34 : n1(clamp(at.x - w / 2, 8, p.w - w - 8)), y: T ? 40 : n1(clamp(at.y - (at.mid ? H / 2 : 0), 6, Math.max(6, p.h - H - 6))) }), ops = [{ p, id: n.id, b: null, a: n }];
    if (!T && !at.mid) for (let i = 0; i < 40; i++) { const u = [...p.objs.values()].find(o => o.t === 'i' && n.x < o.x + o.w && n.x + w > o.x && n.y < o.y + o.h && n.y + H > o.y); if (!u) break; if (u.y + u.h + 10 + H <= p.h) n.y = n1(u.y + u.h + 10); else { if (u.y - H - 10 >= 0) n.y = n1(u.y - H - 10); break; } } // 있던 사진과 겹치면 그 아래에, 자리가 없으면 위에
    if (T) { // 글 노트에서는 쓰던 줄 다음에 한 줄처럼 들어간다
      const b = p.objs.get('body'), l = (b?.v || '').split('\n'), i = p.row != null && l.length ? Math.min(p.row, l.length - 1) : l.length - 1; if (l[i]?.trim()) l.splice(i + 1, 0, `![[${n.id}]]`); else l.splice(i, 1, `![[${n.id}]]`); if (l.at(-1).startsWith('![[')) l.push(''); p.row = l.indexOf(`![[${n.id}]]`); p.moved = 1;
      document.activeElement?.blur?.(); ops.push({ p, id: 'body', b: b || null, a: { id: 'body', s: b?.s ?? p.big, t: 'b', v: l.join('\n') } });
    }
    V.apply(ops); return n;
  }
  // 여러 개면 아래로 이어 놓는다
  const next = (at, n) => { if (!n || at.p.txt) return; at.mid = false; at.y = n.y + n.h + 10; if (at.y + n.h > at.p.h) { at.y = 30; at.x += 24; } };
  /** 파일을 지금 쪽에 넣는다. 사진과 동영상이 아닌 것은 돌려준다 */
  async function insert(files, at = spot()) {
    const it = V.it, rest = []; let last = null; at = { ...at };
    for (const f of files) {
      if (!isPic(f) && !isMov(f)) { rest.push(f); continue; }
      try {
        if (isPic(f)) { const c = await decode(f, 2000); if (V.it !== it) return rest; last = put(at, { im: keep(c) }, c.height / c.width); }
        else {
          if (f.size > LIMIT) { toast($t('동영상은 200MB까지 넣을 수 있습니다. 유튜브 주소로도 넣을 수 있습니다.')); continue; }
          toast($t('동영상을 넣는 중')); const c = await first(f), id = uid(); if (V.it !== it) return rest; const where = await Store.putMedia(it, id, f); if (V.it !== it) return rest;
          last = put(at, { k: 'v', f: id, v: (f.name || '').replace(/\.\w+$/, ''), ...(c && !c.none && { im: keep(c) }) }, c ? c.height / c.width : 9 / 16); toast(where === 'big' ? $t('32MB가 넘어 동영상은 이 기기에만 저장됩니다') : where === 'fail' ? $t('동영상을 계정에 올리지 못해 이 기기에만 저장됩니다') : $t('동영상을 넣었습니다'));
        }
        next(at, last);
      } catch (e) { console.warn(e); toast(e?.name === 'QuotaExceededError' ? $t('이 기기의 저장 공간이 모자랍니다') : $t('{0}: 열 수 없습니다', f.name || $t('파일'))); }
    }
    if (last) pick(at.p, last.id); return rest;
  }
  async function video(t, at = spot()) {
    const n = put(at, { k: 'y', yt: t.yt, ...(t.at && { at: t.at }) }, 9 / 16); if (!n) return; pick(at.p, n.id);
    thumb(at.p, n);
  }
  // 유튜브의 제목과 썸네일. 인터넷이 없을 때 넣었거나 다른 데서 옮겨 온 카드는 다음에 볼 때 채운다
  const asked = new Map();
  async function thumb(p, n) {
    const it = V.it; if (!phone()?.peek || V.lent || Date.now() - (asked.get(n.id) || 0) < 60000) return; asked.set(n.id, Date.now());
    const m = await phone().peek(n.yt).catch(() => null), c = m?.image && await load(m.image), o = V.it === it && V.pages.includes(p) && p.objs.get(n.id); if (!o || !m) return; const e = { ...(m.title && !o.v && { v: m.title }), ...(c && !o.im && { im: keep(shrink(c, c.width, c.height, 960)) }) }; if (Object.keys(e).length) V.edit(p, o, e, false);
  }
  /** 썸네일을 직접 고른다. 밖의 그림을 불러올 수 없는 곳에서 쓴다 */
  function cover(p, id) { const f = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const it = V.it, c = f.files[0] && await decode(f.files[0], 960).catch(() => null), o = V.it === it && p.objs.get(id); f.remove(); if (c && o) V.edit(p, o, { im: keep(c) }); } }); document.body.append(f); f.click(); }
  const words = (s, at) => { const t = tube(s); if (t) video(t, at); return !!t; };

  // ───────── 그리기
  const txt = p => p.txt && p.sheet && $('.tx', p.sheet), row = (p, id) => { const e = txt(p); return e && $(`[data-o="${id}"]`, e); };
  function draw(p) {
    if (!p.pics) return; const seen = new Set(), late = [];
    for (const o of p.objs.values()) if (o.t === 'i') {
      seen.add(o.id); if (o.k === 'y' && !o.im) thumb(p, o); if (V.it.kind === 'score' && !o.k) Music.photo(o); let e, y = o.y; const r = row(p, o.id);
      if (r) { const t = txt(p), k = +t.style.getPropertyValue('--k') || 1; r.style.height = o.h * k + 'px'; const a = r.getBoundingClientRect(), b = p.sheet.getBoundingClientRect(); y = (a.top - b.top) / V.z; if (p.moved && Math.abs(y - o.y) > 1.5) late.push([o, n1(y)]); }
      if (r) r.classList.toggle('to', o.k === 'r');
      e = look(p, o, o.id, y); knob(p, o, e.st, e.hidden);
    }
    for (const o of V.spill(p)) if (o.t === 'i') { const k = o.id + '~' + p.key; seen.add(k); look(p, o, k, o.y); } // 앞 쪽에서 넘어온 부분
    for (const e of [...p.pics.children]) if (![...seen].some(i => els.get(i) === e)) e.remove();
    $$('[data-pic]', p.over).forEach(e => { if (!seen.has(e.dataset.pic)) { e.remove(); if (on?.id === e.dataset.pic) stop(); } });
    if (p.moved && p.txt) { p.moved = 0; if (late.length) queueMicrotask(() => { const ops = late.map(([o, y]) => [p.objs.get(o.id), y]).filter(x => x[0]).map(([c, y]) => ({ p, id: c.id, b: c, a: { ...c, y } })); if (V.pages.includes(p)) V.apply(ops, false); }); setTimeout(() => V.pages.includes(p) && p.sheet && Sheet.fit(p, true), 0); }
  }
  function look(p, o, id, y) {
      let e = els.get(id); if (!e || e.parentNode !== p.pics) { e = h('div', { class: 'pic' }); p.pics.append(e); els.set(id, e); }
      const u = src(o.im), key = [o.im, !!u, o.v, o.k, o.k === 'r' && o.q && Math.round(o.w)].join(); if (e.key !== key) { e.key = key; e.classList.toggle('mov', !!o.k && o.k !== 'r'); e.classList.toggle('cref', o.k === 'r'); if (o.k === 'r') Cite.fill(e, o, u); else fill(e, u ? h('img', { src: u, alt: o.v || $t('사진') }) : !o.k && h('span', {}, $t('사진을 받는 중')), o.k && h('b', {}, o.v || (o.k === 'y' ? $t('유튜브 영상') : $t('동영상')))); }
      if (o.k === 'r') e.style.cssText = ''; const st = `${o.k === 'r' ? `--cap:${Cite.CAP * V.z}px;` : ''}left:${(V.ml + o.x) * V.z}px;top:${V.mapY(p, y)}px;width:${o.w * V.z}px;height:${o.h * V.z}px`; e.style.cssText = st; e.st = st; e.hidden = p.creases.some(c => y > c.y0 && y < c.y1); return e;
  }
  // 재생 단추, 재생 중인 동영상, 고른 것의 테두리
  function knob(p, o, st, hide) {
    const get = c => $(`.${c}[data-pic="${o.id}"]`, p.over); let b = get('play'), f = get('pbox'), v = get('pvid');
    if (o.k && o.k !== 'r' && !b) {
      const a = { class: 'play', data: { pic: o.id }, 'aria-label': $t('{0} 재생', o.v || $t('영상')) }; b = o.k === 'y' && !phone()?.video ? h('a', { ...a, href: link(o), target: '_blank', rel: 'noopener' }, icon('play'), h('span', {}, $t('유튜브에서 열기'))) : h('button', { type: 'button', ...a, onclick: () => play(p, p.objs.get(o.id)) }, icon('play')); p.over.append(b);
    }
    if (b) { b.style.cssText = `left:${(V.ml + o.x + o.w / 2) * V.z}px;top:calc(${/top:([^;]+)/.exec(st)[1]} + ${o.h * V.z / 2}px)`; b.hidden = hide || !!v; }
    if (v) { v.style.cssText = st; v.hidden = hide; }
    if (sel?.id !== o.id) return f?.remove();
    if (!f) {
      f = h('div', { class: 'pbox', data: { pic: o.id } }, h('i', { class: 'psz', 'aria-label': $t('크기 바꾸기') })); const inl = !!row(p, o.id);
      f.addEventListener('pointerdown', () => V.hidePop(), true); f.addEventListener('pointerup', () => setTimeout(acts, 0));
      if (inl) f.addEventListener('pointerdown', e => e.stopPropagation()); else V.drag(f, p, o.id, (c, dx, dy) => ({ x: n1(clamp(c.x + dx, 20 - c.w - V.ml, p.w + V.mr - 20)), y: n1(V.reach(p, c.y + dy, 20 - c.h, p.h - 20)) }), (b, a) => ride(p, b, a));
      V.drag(f.firstChild, p, o.id, (c, dx, dy) => { const r = c.h / c.w, w = n1(clamp(c.w + (Math.abs(dx) > Math.abs(dy / r) ? dx : dy / r), 40, inl ? p.w - 68 : p.w + V.mr + V.ml)); p.moved = 1; return { w, h: n1(o.k === 'r' && o.q ? Cite.tall(o, w) : w * r) }; }, (b, a) => ride(p, b, a)); p.over.append(f);
    }
    f.style.cssText = st; f.hidden = hide; f.classList.toggle('lk', !!o.lk); // 잠근 사진(lk)은 움직이거나 크기를 바꿀 수 없고, 그 위를 끌면 쪽이 넘어간다
  }

  // 사진 위에 쓴 필기와 음표는 사진을 옮기거나 키울 때 함께 움직인다
  function ride(p, b, a) {
    const k = a.w / b.w, X = x => a.x + (x - b.x) * k, Y = y => a.y + (y - b.y) * k; if (p.txt || b.x === a.x && b.y === a.y && k === 1) return []; const q = V.next(p), low = q && b.y + b.h > p.h ? ride(q, { ...b, y: b.y - p.h, x: b.x + (q.w - p.w) / 2 }, { ...a, y: a.y - p.h, x: a.x + (q.w - p.w) / 2 }) : []; return [...low, ...[...p.objs.values()].flatMap(o => {
      if (o.t !== 's' && o.t !== 'g') return []; const q = o.t === 's' ? Ink.pts(o).box : Music.box(o), x = (q[0] + q[2]) / 2, y = (q[1] + q[3]) / 2; if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) return [];
      return [{ p, id: o.id, b: o, a: o.t === 'g' ? { ...o, x: n1(X(o.x)), y: +Y(o.y).toFixed(2), z: +(o.z * k).toFixed(3) } : { ...o, w: +(o.w * k).toFixed(2), d: Ink.encode(Ink.pts(o).p.map(v => [X(v[0]), Y(v[1]), v[2]])) } }]; })];
  }

  // ───────── 고르기
  const at = (p, x, y) => [...p.objs.values()].reverse().find(o => o.t === 'i' && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h);
  function off() { if (!sel) return; const p = sel.p; sel = null; if (p.over) draw(p); }
  function pick(p, id) { off(); sel = { p, id }; draw(p); acts(); }
  function shift(d) { // 글 노트의 사진을 윗줄, 아랫줄과 바꾼다
    const { p, id } = sel, b = p.objs.get('body'), l = b.v.split('\n'), i = l.indexOf(`![[${id}]]`), j = i + d; if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; if (l.at(-1).startsWith('![[')) l.push(''); p.moved = 1; V.apply([{ p, id: 'body', b, a: { ...b, v: l.join('\n') } }]); acts();
  }
  async function drop() {
    const { p, id } = sel, o = p.objs.get(id), it = V.it; if (o.k === 'v' && !await ask($t('동영상 지우기'), $t('쪽에서 빼고, 저장된 동영상 파일도 함께 지웁니다. 되돌릴 수 없습니다.'), $t('지우기'), true)) return; if (V.it !== it) return;
    const b = p.objs.get('body'), had = b?.v?.includes(`![[${id}]]`); sel = null; p.moved = 1; stop(id); V.apply([{ p, id, b: o, a: null }, ...(had ? [{ p, id: 'body', b, a: { ...b, v: b.v.split('\n').filter(s => s !== `![[${id}]]`).join('\n') } }] : [])], o.k !== 'v');
    if (o.k === 'v' && !V.all('i').some(x => x.o.f === o.f)) Store.dropMedia(it, o.f);
  }
  function acts() {
    if (sel && !sel.p.objs.has(sel.id)) { const q = V.holds(sel.id); if (!q) return; sel = { p: q, id: sel.id }; draw(q); } // 끌어서 다른 쪽으로 옮긴 뒤
    const p = sel?.p, o = p?.objs.get(sel.id), f = o && $(`.pbox[data-pic="${o.id}"]`, p.over); if (!f) return; const r = f.getBoundingClientRect(), a = (n, g) => h('button', { type: 'button', onclick: () => { V.hidePop(); g(); } }, n), inl = !!row(p, o.id), W = inl ? p.w - 68 : p.w - 24;
    V.pop((r.left + r.right) / 2, r.bottom, h('div', { class: 'acts' }, V.it.kind === 'score' && !o.k && [a($t('악보 그리기'), () => Pad.open([{ p, o: o.id }])), a($t('여러 개 고르기'), () => Pad.choose({ p, o: o.id })), a($t('키와 송폼'), () => Song.start(p, [[p.key, o.id]]))], o.k === 'r' && a($t('논문 보기'), () => Cite.open(o.src.i, o.src)), o.k && o.k !== 'r' && a($t('이름'), () => name(p, o)), o.k === 'y' && !phone()?.peek && a($t('썸네일 넣기'), () => cover(p, o.id)), o.k === 'y' && phone()?.video && h('a', { href: link(o), target: '_blank', rel: 'noopener' }, $t('유튜브에서 열기')), a(o.lk ? $t('잠금 풀기') : $t('잠금'), () => { V.edit(p, p.objs.get(o.id), { lk: o.lk ? 0 : 1 }); draw(p); acts(); }), inl && !o.lk && [a($t('위로'), () => shift(-1)), a($t('아래로'), () => shift(1))], !o.lk && Math.abs(o.w - W) > 2 && a($t('쪽 너비로'), () => { p.moved = 1; const b = p.objs.get(o.id), H = n1(o.k === 'r' && o.q ? Cite.tall(o, W) : W * o.h / o.w), a = { ...b, x: inl ? 34 : 12, w: W, h: H, ...(!inl && { y: n1(clamp(o.y, 0, Math.max(0, p.h - H))) }) }; V.apply([{ p, id: o.id, b, a }, ...ride(p, b, a)]); acts(); }), !o.lk && a($t('지우기'), drop)));
  }
  function name(p, o) { const i = h('input', { id: 'pname', value: o.v || '', placeholder: $t('이름'), enterKeyHint: 'done' }), go = () => { m.done(); const c = p.objs.get(o.id); if (c) V.edit(p, c, { v: i.value.trim() }); }, m = modal($t('영상 이름'), i, [btn($t('저장'), go, 'primary')]); i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) go(); }; i.focus(); }

  // ───────── 재생
  function stop(id) { if (!on || id && on.id !== id) return; const { el, u, p } = on; on = null; el.pause(); el.remove(); if (u) URL.revokeObjectURL(u); if (p.over) draw(p); }
  async function play(p, o) {
    off(); V.hidePop(); if (o.k === 'y') { const r = els.get(o.id).getBoundingClientRect(); return phone().video({ id: o.yt, at: o.at || 0, x: r.left, y: r.top, w: r.width }); }
    stop(); const it = V.it, el = h('video', { class: 'pvid', data: { pic: o.id }, controls: true, playsInline: true }); on = { id: o.id, el, p }; p.over.append(el); draw(p);
    try { const b = await Store.getMedia(it, o.f); if (on?.el !== el) return; if (!b) { stop(); return toast($t('동영상 원본이 이 기기에 없습니다. 넣은 기기에서 볼 수 있습니다.')); } on.u = URL.createObjectURL(b); el.onerror = () => { if (on?.el === el) { stop(); toast($t('이 기기에서 재생할 수 없는 형식입니다')); } }; el.src = on.u; el.play().catch(() => {}); }
    catch (e) { stop(); toast(e?.message || $t('동영상을 불러오지 못했습니다')); }
  }

  // ───────── 내보내기
  async function card(o) { // 한 장의 그림으로
    if (o.k === 'r') return Cite.card(o);
    const u = src(o.im); if (!o.k) return u || null; const m = await load(u), c = document.createElement('canvas'), k = Math.min(3, 1200 / o.w), g = c.getContext('2d'); c.width = Math.round(o.w * k); c.height = Math.round(o.h * k); g.scale(k, k); g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, o.w, o.h); if (m) g.drawImage(m, 0, 0, o.w, o.h);
    const x = o.w / 2, y = o.h / 2, r = Math.min(24, o.h / 5); g.fillStyle = '#000000a0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - r * .3, y - r * .45); g.lineTo(x + r * .5, y); g.lineTo(x - r * .3, y + r * .45); g.fill(); g.font = `600 11px ${FONT}`; g.fillStyle = '#fff'; g.shadowBlur = 4; g.shadowColor = '#000'; g.fillText(o.v || (o.k === 'y' ? $t('유튜브 영상') : $t('동영상')), 10, o.h - 10, o.w - 20); return c.toDataURL('image/jpeg', .85);
  }
  async function paint(g, p) { for (const o of p.objs.values()) if (o.t === 'i') { const m = await load(await card(o)); if (m) g.drawImage(m, o.x, o.y, o.w, o.h); } }
  /** 사진마다 새 쪽을 만들어 after 다음에 넣는다. 쪽은 사진 크기에 맞춘다 */
  async function pages(files, after) {
    const it = V.it, l = files.filter(isPic), ref = after || V.pages.at(-1), w = ref?.w || 595; let at = after || V.pages.at(-1), first = null; if (!l.length) return toast($t('사진이 없습니다'));
    for (const [i, f] of l.entries()) { if (l.length > 1) toast($t('사진을 넣는 중 ({0}/{1})', i + 1, l.length)); try { const c = await decode(f, 2000), H = Math.round(w * c.height / c.width); if (V.it !== it) return; at = V.insert(at || { key: '' }, { w, h: H }); first ||= at; V.add(at, { t: 'i', im: keep(c), x: 0, y: 0, w, h: H }, false); } catch (e) { console.warn(e); toast($t('{0}: 열 수 없습니다', f.name || $t('사진'))); } }
    if (first) { V.goto({ p: first.key, y: 0 }); toast($t('사진 {0}장을 쪽으로 넣었습니다', l.length)); }
  }
  /** 사진 여러 장을 한 자료(PDF)로 묶는다. 한 장이 한 쪽이다 */
  async function pdf(files) {
    const d = await PDFLib.PDFDocument.create(), bad = []; let n = 0;
    for (const f of files) { toast($t('사진을 읽는 중 ({0}/{1})', ++n, files.length)); try { const c = await decode(f, 2400), im = await d.embedJpg(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .88))).arrayBuffer()), k = 595 / Math.min(c.width, c.height), w = c.width * k, H = c.height * k; d.addPage([w, H]).drawImage(im, { x: 0, y: 0, width: w, height: H }); c.width = 0; } catch { bad.push(f.name); } }
    $('#toast').hidden = true; if (bad.length) toast($t('열 수 없는 사진 {0}장은 뺐습니다', bad.length)); if (!d.getPageCount()) return null;
    const t = (files[0].name || '').replace(/\.\w+$/, ''), f = new File([await d.save()], (files.length > 1 || !t || /^(image|img[_-]?\d*|\d+|[\da-f-]{20,})$/i.test(t) ? $t('사진 {0}', today()) : t) + '.pdf', { type: 'application/pdf' }); f.photo = 1; return f;
  }

  // ───────── 넣는 창, 끌어다 놓기, 붙여넣기
  function choose(f, accept = 'image/*,video/*', own) { if (Tour.on && !own) return Sample.ask(/pdf/.test(accept) ? 'pdf' : 'pic', () => choose(f, accept, true), f); const i = $('#media'); i.accept = accept; i.value = ''; i.onchange = () => { const l = [...i.files]; if (l.length) f(l); }; i.click(); } // 사용법을 따라 하는 동안에는 예시로도 할 수 있다
  function dlg(where) {
    const at = where || spot(), box = h('div', { class: 'paste', id: 'pbx', contentEditable: 'true', role: 'textbox', 'aria-label': $t('유튜브 주소나 사진 붙여넣기'), data: { ph: $t('유튜브 주소, 또는 복사한 사진을 붙여넣기') } }), go = () => { const s = box.textContent; if (!s.trim()) return box.focus(); if (!tube(s)) return toast($t('유튜브 주소를 찾지 못했습니다')); m.done(); words(s, at); };
    box.addEventListener('paste', e => { e.preventDefault(); e.stopPropagation(); const f = [...e.clipboardData.files].filter(f => isPic(f) || isMov(f)), s = e.clipboardData.getData('text/plain'); if (f.length) { m.done(); insert(f, at); } else if (tube(s)) { m.done(); words(s, at); } else if (s) box.textContent = s; else toast($t('붙여넣을 사진이나 주소가 없습니다')); }); box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    const read = async () => { const r = await phone().paste().catch(() => null); if (r?.image) { m.done(); insert([new File([await (await fetch(r.image)).blob()], $t('사진.jpg'), { type: 'image/jpeg' })], at); } else if (r?.text && tube(r.text)) { m.done(); words(r.text, at); } else toast($t('복사해 둔 사진이나 유튜브 주소가 없습니다')); };
    const m = modal(where ? $t('사진·영상 넣기') : $t('유튜브·붙여넣기'), h('div', { class: 'steps' }, where && [btn($t('사진·동영상 고르기'), () => choose(l => { m.done(); insert(l, at); }), 'primary'), h('h3', {}, $t('유튜브 주소나 복사한 사진'))], Tour.on && btn($t('예시 영상으로 하기'), () => { m.done(); words(Sample.TUBE, at); }, 'primary ex'), box), [phone()?.paste && btn($t('붙여넣기'), read), btn($t('넣기'), go, where || Tour.on ? '' : 'primary')]); if (!where && !Tour.on) box.focus();
  }
  /** 사진 불러오기: 고르거나, 복사해 둔 사진을 붙여넣는다. f는 사진 파일들을 받는다 */
  function photos(f) {
    const got = l => { l = l.filter(isPic); if (!l.length) return toast($t('복사해 둔 사진이 없습니다')); m.done(); f(l); }, box = h('div', { class: 'paste', id: 'ppx', contentEditable: 'true', role: 'textbox', 'aria-label': $t('복사한 사진 붙여넣기'), data: { ph: $t('여기를 길게 눌러 붙여넣기') } });
    const read = async () => {
      if (phone()?.paste) { const r = await phone().paste().catch(() => null); return got(r?.image ? [new File([await (await fetch(r.image)).blob()], $t('사진.jpg'), { type: 'image/jpeg' })] : []); }
      try { const l = []; for (const c of await navigator.clipboard.read()) { const t = c.types.find(t => t.startsWith('image/')); if (t) l.push(new File([await c.getType(t)], $t('사진.{0}', t.split('/')[1]), { type: t })); } got(l); } catch { box.focus(); toast($t('이 화면에서는 칸을 길게 누르거나 Ctrl+V로 붙여넣으세요')); }
    };
    const m = modal($t('사진 불러오기'), h('div', { class: 'steps' }, Tour.on && btn($t('예시 사진으로 하기'), async () => { m.done(); f(await Sample.files('pic')); }, 'primary ex'), btn($t('사진 고르기'), () => choose(l => { m.done(); f(l); }, 'image/*', true), Tour.on ? '' : 'primary'), h('h3', {}, $t('복사한 사진')), box, btn($t('붙여넣기'), read)));
    m.addEventListener('paste', e => { e.preventDefault(); e.stopPropagation(); got([...e.clipboardData.files]); }); box.addEventListener('input', () => { box.textContent = ''; });
  }
  function init() {
    const R = $('#reader'), L = $('#library'), over = e => { if ([...e.dataTransfer?.types || []].some(t => t === 'Files' || t === 'text/uri-list')) { e.preventDefault(); document.body.classList.add('dropping'); } }, out = () => document.body.classList.remove('dropping');
    for (const w of [R, L]) { w.addEventListener('dragover', over); w.addEventListener('dragleave', e => { if (!w.contains(e.relatedTarget)) out(); }); }
    L.addEventListener('drop', e => { e.preventDefault(); out(); if (e.dataTransfer.files.length) Lib.take([...e.dataTransfer.files]); });
    R.addEventListener('drop', async e => { e.preventDefault(); out(); const f = [...e.dataTransfer.files], s = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'), q = V.locate(e.clientX, e.clientY), at = q ? { ...q, mid: true } : spot(); if (!f.length) return words(s, at) || toast($t('사진, 동영상, PDF 파일이나 유튜브 주소를 놓을 수 있습니다')); const rest = await insert(f, at); if (rest.length) Lib.drop(rest); });
    document.addEventListener('paste', async e => {
      if (e.defaultPrevented || $('dialog[open]')) return; const t = e.target, typing = t.closest?.('input,textarea,[contenteditable]'), f = [...e.clipboardData?.files || []], open = !R.hidden && V.it; if (typing && !t.closest('.tx,.tbox')) return;
      if (f.length) { e.preventDefault(); if (!open) return Lib.take(f); const p = t.closest('.tx,.tbox') && V.pages.find(p => p.el?.contains(t)), rest = await insert(f, p?.txt ? { p, x: 0, y: 0 } : undefined); if (rest.length) Lib.drop(rest); }
      else if (open && !typing && words(e.clipboardData.getData('text/plain'))) e.preventDefault();
    });
  }
  async function cite(o, c, at = spot()) { const n = put(at, { k: 'r', ...o, ...(c && { im: keep(c) }) }, c ? c.height / c.width : 1); if (n) { V.goto({ p: at.p.key, y: Math.max(0, n.y - 60) }); toast($t('노트에 넣었습니다. 누르면 논문의 그 자리가 열리고, 길게 누르면 옮기거나 지웁니다.'), [$t('되돌리기'), () => V.undo()]); } return n; }
  return { cite, pages, decode, keep, load, src, tube, isPic, isMov, insert, words, draw, at, pick, off, paint, card, link, pdf, choose, photos, dlg, init, close: () => { stop(); sel = null; els.clear(); phone()?.video?.(null); }, forget: id => { els.delete(id); if (on?.id === id) stop(); } };
})();
if (typeof module !== 'undefined') module.exports = Media;
