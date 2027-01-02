'use strict';
// 악보마다의 키와 송폼(Verse 1 → Chorus → Verse 2 → Bridge). 한 자료에 악보가 여러 개면 악보마다 따로 적는다.
// 자료의 songs = [{ id, t 곡 이름, key, f: [{ id, n, r 되풀이(2부터), t 메모, p, y }], p 시작 쪽, at: [[쪽, 사진]], x, y 표시 자리 }]
// 적은 것은 악보의 첫 쪽(사진 악보는 사진 바로 위)에 표시되고, PDF로 내보낼 때도 그대로 들어간다.
const Song = (() => {
  const PARTS = ['Intro', 'Verse', 'Pre-Chorus', 'Chorus', 'Interlude', 'Bridge', 'Tag', 'Outro'], KEYS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap(k => [k, k + 'm']);
  const OLD = { 인트로: 'Intro', 벌스: 'Verse', 프리코러스: 'Pre-Chorus', 코러스: 'Chorus', 간주: 'Interlude', 브릿지: 'Bridge', 태그: 'Tag', 아웃트로: 'Outro' }, bare = n => n.replace(/\s*\d+$/, ''), en = n => OLD[bare(n)] ? OLD[bare(n)] + n.slice(bare(n).length) : n;
  /** 같은 구간이 바로 이어지면 하나로 합쳐 x2로 센다 */
  const fold = f => f.reduce((l, x) => { const u = l.at(-1); if (u && u.n === x.n && !u.t && !x.t) l[l.length - 1] = { ...u, r: (u.r || 1) + (x.r || 1) }; else l.push(x); return l; }, []), nm = x => x.n + (x.r > 1 ? ` x${x.r}` : '');
  /** 자료의 악보들. 예전에 자료 하나에 적어 둔 키와 송폼은 첫 악보의 것으로 읽는다 */
  const list = it => it.songs ? it.songs.map(s => ({ ...s, f: fold(s.f || []) })) : (it.form?.length || it.bib?.key ? [{ id: 'first', key: it.bib?.key || '', f: (it.form || []).map(x => ({ ...x, n: en(x.n) })) }] : []);
  const save = (it, l) => { it.songs = l; delete it.form; (it.bib ||= Bib.blank()).key = [...new Set(l.map(s => s.key).filter(Boolean))].join(', '); Store.putItem(it); if (V.it === it) { if (V.pages.some(p => !p.all && p.hd !== head(p))) V.layout(); V.pages.forEach(p => p.over && draw(p)); bar(); Panel.show2('toc'); } };
  /** Verse를 두 번째 넣으면 Verse 1, Verse 2가 된다. Chorus를 바로 이어 넣으면 Chorus x2가 된다 */
  function added(l, n) {
    l = l.map(x => ({ ...x })); const u = l.at(-1); if (n !== 'Verse' && u?.n === n && !u.t) { u.r = (u.r || 1) + 1; return l; } if (n !== 'Verse') { const old = l.find(x => x.n === n && x.p); return [...l, { id: uid(), n, ...(old && { p: old.p, y: old.y }) }]; }
    const same = l.filter(x => bare(x.n) === n); if (same.length === 1 && same[0].n === n) same[0].n = n + ' 1'; const k = Math.max(0, ...same.map(x => +(/\d+$/.exec(x.n)?.[0] || 1))); return [...l, { id: uid(), n: same.length ? `${n} ${k + 1}` : n }];
  }
  const flow = f => fold(f || []).map(x => nm(x) + (x.t ? ` (${x.t})` : '')).join(' → ');
  const text = it => list(it).map(s => [s.t, s.key, flow(s.f)].filter(Boolean).join(' · ')).join('\n  - ');
  if (typeof module !== 'undefined') return { added, flow, text, list, en, fold };

  // ───────── 악보가 놓인 자리
  const home = s => { const k = s.at?.[0]?.[0] || s.p, p = k && V.page(k), o = p && s.at?.[0]?.[1] && p.objs.get(s.at[0][1]); return { p: p || V.pages[0], o, lost: !!k && !p || !!s.at?.[0]?.[1] && !o }; };
  const sorted = it => list(it).map(s => ({ s, ...home(s) })).filter(q => q.p).sort((a, b) => a.p.i - b.p.i || (a.o?.y || 0) - (b.o?.y || 0) || (a.o?.x || 0) - (b.o?.x || 0));
  /** 지금 보는 쪽의 악보. 보고 있는 자리보다 앞에서 시작한 것 가운데 마지막 */
  function now(it) { const w = V.where(), p = w && V.page(w.p); if (!p) return null; let r = null; for (const q of sorted(it)) if (q.p.i < p.i || q.p === p && (!q.o || q.o.y <= Math.max(0, w.y) + 160 || !r)) r = q.s; return r; }
  /** 악보 하나가 차지하는 쪽: 고른 사진이나 쪽이 있으면 그것, 없으면 시작 쪽부터 다음 악보 앞까지 */
  function pages(it, s) {
    if (s.at?.length) return s.at.map(([k, o]) => { const p = V.page(k), q = p && o && p.objs.get(o); return p && (!o || q) && { p, o: q || null }; }).filter(Boolean);
    const l = sorted(it), a = l.find(q => q.s.id === s.id)?.p.i ?? 0, z = l.find(q => q.p.i > a)?.p.i ?? V.pages.length; return V.pages.slice(a, z).map(p => ({ p, o: null }));
  }
  const name = (it, s) => s.t || (list(it).length > 1 ? V.it === it && home(s).p ? $t('{0} 악보', V.name(home(s).p)) : `${titleOf(it)} ${list(it).indexOf(s) + 1}` : titleOf(it));

  /** 목차: 키와 송폼을 적을 때 쓴 곡 이름 */
  const rows = leave => sorted(V.it).map(({ s, p, o }) => h('div', { class: 'tr', style: '--l:0' }, h('button', { type: 'button', class: 'tl', onclick: () => leave(() => V.goto({ p: p.key, y: o ? Math.max(0, o.y - 40) : 0 }, true)) }, h('span', {}, name(V.it, s), s.key && h('i', { class: 'kp' }, s.key)), h('small', {}, V.name(p)))));

  // ───────── 악보 위의 표시. 화면과 PDF가 같은 그림을 쓴다
  const arts = new Map();
  function art(s, W) {
    if (!s.key && !s.f?.length) return null; const id = JSON.stringify([s.key, s.f?.map(x => [x.n, x.r, x.t]), Math.round(W)]); if (arts.has(id)) return arts.get(id);
    const K = 3, c = document.createElement('canvas'), g = c.getContext('2d'), F = (z, b) => `${b} ${z}px ${FONT}`, w = (t, f) => { g.font = f; return g.measureText(t).width; }, KF = F(17, 800); let A, B, L, D, out, x, y, R, x0, n1;
    // 한 줄에 다 들어가도록 글씨를 조금씩 줄여 보고, 그래도 길면 줄 수가 가장 적은 가장 큰 글씨로 줄을 바꾼다. 둘째 줄은 키 칸 옆에서 시작한다
    const lay = z => { A = F(15 * z, 700); B = F(11 * z, 500); L = 26; D = 20 * z; out = []; x0 = x = 9; y = R = 0; n1 = 1;
    if (s.key) { const n = w(s.key, KF) + 22; out.push(['key', s.key, 0, 0, n]); x0 = x = R = n + 9; }
    (s.f || []).forEach((q, i) => { const c = q.r > 1 ? w(` x${q.r}`, A) : 0, n = w(q.n, A) + c, m = q.t ? w(q.t, B) + 5 : 0, a = i ? D : 0; if (x + a + n + m > W - 9 && x > x0) { x = x0; y += 22 * z; n1++; } else if (a) { out.push(['arr', '→', x + 2, y]); x += a; } out.push(['n', nm(q), x, y]); if (q.t) out.push(['t', q.t, x + n + 5, y]); x += n + m; R = Math.max(R, x + 10); x += 2; }); return n1; };
    const Z = [1, .95, .9, .85, .8, .75], N = Z.map(lay), best = Math.min(...N); lay(Z[N.indexOf(best)]);
    const H = y + L; W = Math.min(W, R); c.width = Math.ceil(W * K); c.height = Math.ceil(H * K); g.scale(K, K); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(.8, .8, W - 1.6, H - 1.6, 9); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.6; g.stroke(); g.save(); g.clip(); g.textBaseline = 'middle';
    for (const [k, t, X, Y, n] of out) { if (k === 'key') { g.fillStyle = '#000'; g.beginPath(); g.rect(X, Y, n, H); g.fill(); g.fillStyle = '#fff'; g.font = KF; g.fillText(t, X + 11, H / 2 + 1); } else { g.fillStyle = k === 'n' ? '#000' : k === 't' ? '#48484a' : '#6c6c70'; g.font = k === 't' ? B : k === 'n' ? A : F(13 * D / 20, 500); g.fillText(t, X, Y + L / 2 + .8); } } g.restore();
    const r = { url: c.toDataURL('image/png'), w: W, h: H }; if (document.fonts?.status === 'loaded') arts.set(id, r); return r;
  }
  /** 이 쪽에서 시작하는 악보들의 표시: [{ s, x, y, w, h, url }] */
  const tags = p => V.it?.kind !== 'score' ? [] : list(V.it).map(s => { const q = home(s); if (q.p !== p) return null; const a = art(s, (q.o ? Math.max(120, q.o.w) : p.w - 16)); if (!a) return null; const x = q.o ? q.o.x + (s.x ?? 0) : s.x ?? 8, y = q.o ? q.o.y + (s.y ?? -a.h - 4) : s.y ?? -a.h - 4; return { s, ...a, x: clamp(x, 0, Math.max(0, p.w - 24)), y: clamp(y, -a.h - 6, p.h - a.h) }; }).filter(Boolean);
  /** 쪽 위에 덧붙일 띠의 높이. 표시가 쪽 맨 위의 악보를 가리지 않게, 자리가 없으면 쪽 위에 흰 띠를 두고 거기에 적는다 */
  const head = p => { const t = tags(p).map(t => -t.y).filter(y => y > 0); return t.length ? Math.ceil(Math.max(...t) + 4) : 0; };
  function draw(p) {
    $$('.stag', p.over).forEach(e => e.remove());
    for (const t of tags(p)) {
      const e = h('button', { type: 'button', class: 'stag', 'aria-label': $t('키와 송폼: {0}', [t.s.key, flow(t.s.f)].filter(Boolean).join(', ')), style: `left:${(V.ml + t.x) * V.z}px;top:${V.mapY(p, t.y)}px;width:${t.w * V.z}px;height:${t.h * V.z}px` }, h('img', { src: t.url, alt: '' })); let d = null; p.over.append(e);
      e.addEventListener('touchstart', q => q.preventDefault(), { passive: false });
      e.addEventListener('pointerdown', q => { q.preventDefault(); q.stopPropagation(); e.setPointerCapture(q.pointerId); d = { x: q.clientX, y: q.clientY }; });
      e.addEventListener('pointermove', q => { if (!d) return; const X = q.clientX - d.x, Y = q.clientY - d.y; if (d.go || Math.hypot(X, Y) > 6) { d.go = [X / V.z, Y / V.z]; e.style.transform = `translate(${X}px,${Y}px)`; } });
      e.addEventListener('pointerup', () => { const g = d; d = null; if (!g) return; if (!g.go) return edit(V.it, t.s.id); const o = home(t.s).o, nx = clamp(t.x + g.go[0], 0, p.w - 24), ny = clamp(t.y + g.go[1], -t.h - 6, p.h - t.h); save(V.it, list(V.it).map(s => s.id === t.s.id ? { ...s, x: +(nx - (o?.x || 0)).toFixed(1), y: +(ny - (o?.y || 0)).toFixed(1) } : s)); });
      e.addEventListener('pointercancel', () => { d = null; e.style.transform = ''; });
    }
  }
  async function paint(g, p) { for (const t of tags(p)) { const m = await Media.load(t.url); if (m) g.drawImage(m, t.x, t.y, t.w, t.h); } }

  // ───────── 적는 칸. s는 악보 하나, set은 바뀐 것을 받는다. 콘티에서도 같은 칸을 쓴다
  // 키는 긴 목록 대신 한눈에 보이는 표에서 고른다. 고른 값은 단추 안의 칸(select)에 넣어 알린다
  const keyMenu = b => { const s = $('select', b), k = (v, n = v) => h('button', { type: 'button', role: 'menuitem', 'aria-pressed': !!v && s.value === v, onclick: () => { closeMenu(); if (s.value === v && v !== '+') return; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } }, n); popover(b, h('div', { class: 'kbox' }, [[$t('장조'), ''], [$t('단조'), 'm']].map(([n, m]) => [h('small', {}, n), h('div', { class: 'kgrid' }, KEYS.filter(x => x.endsWith('m') === !!m).map(x => k(x)))]), h('div', { class: 'kend' }, k('', $t('없음')), k('+', $t('직접 적기')))), 'menu'); };
  const here = x => { const w = V.where(); return { ...x, p: w.p, y: Math.max(0, Math.round(w.y)) }; }, spot = x => x.p && V.it && V.page(x.p) ? V.name(V.page(x.p)) : '';
  function editor(s, set, { place, name: ph, more } = {}) {
    s = { ...s, f: fold(s.f || []) }; let typing = false; const box = h('div', { class: 'song' }), put = ch => { s = { ...s, ...ch }; set(s); }, go = ch => { put(ch); draw(); };
    const draw = () => {
      const l = s.f, keys = typing ? h('input', { class: 'skey', value: s.key || '', placeholder: $t('키'), 'aria-label': $t('키'), autocapitalize: 'characters', spellcheck: false, onchange: e => { typing = false; go({ key: e.target.value.trim() }); } }) : h('button', { type: 'button', class: 'skb', 'aria-label': $t('키'), 'aria-haspopup': 'true', onclick: e => keyMenu(e.currentTarget) }, h('select', { class: 'skey' + (s.key ? '' : ' none'), tabIndex: -1, data: { own: 1 }, 'aria-label': $t('키'), onchange: e => { if (e.target.value === '+') { typing = true; draw(); $('.skey', box).focus(); } else { e.target.classList.toggle('none', !e.target.value); put({ key: e.target.value }); } } }, h('option', { value: '' }, $t('키')), s.key && !KEYS.includes(s.key) && h('option', { value: s.key, selected: true }, s.key), [[$t('장조'), ''], [$t('단조'), 'm']].map(([n, m]) => h('optgroup', { label: n }, KEYS.filter(k => k.endsWith('m') === !!m).map(k => h('option', { value: k, selected: k === s.key }, k)))), h('option', { value: '+' }, $t('직접 적기')))), own = h('input', { placeholder: $t('직접 적기 (예: Ending)'), 'aria-label': $t('직접 적기'), enterKeyHint: 'done', class: 'sown', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) mine(); } }), mine = () => { if (own.value.trim()) go({ f: added(l, own.value.trim()) }); else own.focus(); }, edit = (x, ch) => put({ f: s.f.map(q => q.id === x.id ? { ...q, ...ch } : q) }), times = (x, r) => go({ f: r < 1 ? l.filter(q => q.id !== x.id) : l.map(q => q.id === x.id ? { ...q, r: r > 1 ? r : undefined } : q) }), swap = (i, j) => go({ f: fold(l.map((q, k) => k === i ? l[j] : k === j ? l[i] : q)) });
      fill(box, h('div', { class: 'sh' }, keys, h('input', { class: 'stt', value: s.t || '', placeholder: ph || $t('곡 이름'), 'aria-label': $t('곡 이름'), onchange: e => put({ t: e.target.value.trim() }) })),
        h('div', { class: 'chips' }, PARTS.map(n => h('button', { type: 'button', class: 'chip', onclick: () => { go({ f: added(l, n) }); const e = box.closest('.fbody,.mbody'), o = $('.form', box)?.lastChild; if (e && o) o.scrollIntoView({ block: 'nearest' }); } }, n))),
        l.length > 0 && h('ol', { class: 'form' }, l.map((x, i) => h('li', {}, h('b', {}, i + 1), h('div', {}, h('input', { value: x.n, 'aria-label': $t('{0}번째 이름', i + 1), onchange: e => { e.target.value.trim() ? edit(x, { n: e.target.value.trim() }) : e.target.value = x.n; } }), h('input', { class: 'sn', value: x.t || '', placeholder: $t('메모'), 'aria-label': $t('{0} 메모', x.n), onchange: e => edit(x, { t: e.target.value.trim() }) })),
          h('div', { class: 'sx' }, h('button', { type: 'button', 'aria-label': $t('{0} 한 번 덜', x.n), onclick: () => times(x, (x.r || 1) - 1) }, icon(x.r > 1 ? 'minus' : 'x')), h('b', {}, 'x' + (x.r || 1)), h('button', { type: 'button', 'aria-label': $t('{0} 한 번 더', x.n), onclick: () => times(x, (x.r || 1) + 1) }, icon('plus'))),
          h('button', { type: 'button', class: 'ib tiny', 'aria-label': $t('{0} 더 보기', x.n), onclick: e => menu(e.currentTarget, [i > 0 && { label: $t('위로'), do: () => swap(i, i - 1) }, i < l.length - 1 && { label: $t('아래로'), do: () => swap(i, i + 1) }, ...(place ? ['-', ...place1(x, f => go({ f: f(s.f) }))] : []), '-', { label: $t('빼기'), do: () => go({ f: l.filter(q => q !== x) }) }]) }, icon('more'))))),
        h('div', { class: 'inline' }, own, btn($t('넣기'), mine)), more?.(s));
    }; draw(); return box;
  }
  // 이름이 같은 구간은 자리도 같다
  const place1 = (x, put) => { const f = q => put(l => l.map(o => o.id === x.id ? q : o.n === x.n && !o.p && q.p ? { ...o, p: q.p, y: q.y } : o)); return [spot(x) && { label: $t('악보에서 보기 ({0})', spot(x)), do: () => go(x) }, { label: spot(x) ? $t('지금 보는 곳으로 바꾸기') : $t('지금 보는 곳과 잇기'), do: () => { f(here(x)); toast($t('{0}: {1}의 지금 보는 곳', x.n, V.name(V.page(V.where().p)))); } }, x.p && { label: $t('이은 자리 빼기'), do: () => { const { p, y, ...r } = x; f(r); } }].filter(Boolean); }, spots = (at, x, put) => menu(at, place1(x, put));
  const change = (it, s) => save(it, list(it).map(q => q.id === s.id ? { ...q, ...s } : q));
  async function drop(it, id, after) { if (!await ask($t('키와 송폼을 지울까요?'), $t('악보와 필기는 그대로 있습니다.'), $t('지우기'), true)) return; save(it, list(it).filter(s => s.id !== id)); after?.(); }
  // 적는 창은 떠 있는 작은 창이라, 악보를 넘기고 키우면서 적을 수 있다
  let win = null, wid = '';
  const close = () => { document.activeElement?.blur?.(); win?.close(); };
  function edit(it, id) {
    const s = list(it).find(s => s.id === id); if (!s) return; closeMenu(); V.hidePop(); if (innerWidth <= 1000) Panel.toggle(false);
    if (!win) win = Floats.open({ id: 'songw', key: 'songw', label: $t('키와 송폼'), min: [270, 200], size: () => Floats.NAR() ? [innerWidth - 24, Math.round(innerHeight * .44)] : [350, Math.min(560, innerHeight - 150)], body: h('div', { class: 'fbody' }), onclose: () => { win = null; wid = ''; if (V.it) Panel.refresh(); } });
    wid = id; const face = () => { const s = list(it).find(s => s.id === id); if (s && win) win.title(name(it, s), [h('b', {}, s.key || $t('키')), h('small', {}, $t('송폼'))]); }; fill($('.fbody', win.el), editor(s, q => { change(it, q); face(); }, { place: true, name: titleOf(it), more: () => h('div', { class: 'link' }, btn($t('곡에 넣기'), () => { document.activeElement?.blur?.(); Reper.send(id); }), btn($t('키와 송폼 지우기'), () => drop(it, id, close))) })); face(); win.min(false);
  }
  /** 악보를 하나 정하고 적는 창을 연다. at은 사진이나 쪽의 목록 */
  function start(p, at) {
    const it = V.it, o = at?.[0]?.[1], old = list(it).find(s => { const q = home(s); return q.p === p && (q.o?.id || '') === (o || '') && (!at || at.length < 2 || JSON.stringify(s.at) === JSON.stringify(at)); }); if (old) return edit(it, old.id);
    const s = { id: uid(), key: '', f: [], p: p.key, ...(at && (at.length > 1 || o) && { at }) }; save(it, [...list(it), s]); edit(it, s.id);
  }
  let box = null, shown = '';
  // 정리 칸: 악보마다 한 줄. 누르면 그 악보로 가고 적는 창이 뜬다
  function panel(it) {
    const l = sorted(it), cur = now(it), p = V.cur || V.pages[0], free = p && !l.some(q => q.p === p); shown = [it.id, cur?.id, p?.key, JSON.stringify(it.songs)].join();
    return box = h('section', { class: 'sgs' }, h('h3', {}, $t('키와 송폼')), l.length > 0 && h('div', { class: 'sgl' }, l.map(({ s, p, o }) => h('button', { type: 'button', class: 'sg', 'aria-current': s.id === cur?.id ? 'true' : null, onclick: () => { V.goto({ p: p.key, y: o ? Math.max(0, o.y - 40) : 0 }); edit(it, s.id); } }, h('b', { class: 'sgk' + (s.key ? '' : ' none') }, s.key || $t('키')), h('span', {}, h('b', {}, name(it, s)), h('small', {}, flow(s.f) || $t('송폼을 적으려면 누르세요')))))),
      (free || !l.length) && p && h('button', { type: 'button', class: 'sg add', onclick: () => start(p) }, h('b', { class: 'sgk none' }, icon('plus')), h('span', {}, h('b', {}, l.length ? $t('{0}에 새로 적기', V.name(p)) : $t('키와 송폼 적기')))),
      l.length > 0 && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!it.flow, onchange: e => { it.flow = e.target.checked ? 1 : 0; Store.putItem(it); bar(); } }), $t('화면 위에 흐름 보이기')));
  }
  let at = '';
  function go(x) { at = x.id; if (innerWidth <= 1000) Panel.toggle(false); $$('dialog[open]').forEach(d => d.done?.()); V.goto({ p: x.p, y: Math.max(0, x.y - 4) }, true); bar(); }
  // 쪽을 넘기면 정리 칸도 그 악보의 것으로 바꾼다. 적는 중이면 그대로 둔다
  const follow = () => { const it = V.it; if (it?.kind !== 'score' || !box?.isConnected || box.contains(document.activeElement) && document.activeElement.matches('input[type=checkbox]')) return; if (shown !== [it.id, now(it)?.id, (V.cur || V.pages[0])?.key, JSON.stringify(it.songs)].join()) box.replaceWith(panel(it)); };
  // 화면 위의 흐름 줄. 지금 보는 악보의 것을 보여 주고, 누르면 그 구간으로 간다
  function bar() {
    follow();
    const e = $('#flow'), it = V.it, s = it?.kind === 'score' && it.flow && now(it), show = !!s && !!(s.key || s.f?.length), was = e.hidden; e.hidden = !show; if (was !== e.hidden && it) requestAnimationFrame(() => V.it && V.layout()); if (!show) return;
    const put = f => change(it, { ...s, f: f(s.f) }); fill(e, s.key && h('b', {}, s.key), (s.f || []).map((x, i) => [i > 0 && h('i', { 'aria-hidden': 'true' }, '→'), h('button', { type: 'button', 'aria-current': x.id === at ? 'true' : null, onclick: ev => spot(x) ? go(x) : spots(ev.currentTarget, x, put) }, nm(x), x.t && h('small', {}, x.t))]));
    const c = $('[aria-current]', e); if (c) e.scrollLeft = c.offsetLeft - e.clientWidth / 2 + c.offsetWidth / 2;
  }
  return { panel, rows, bar, text, flow, added, list, save, pages, now, home, art, name, tags, head, draw, paint, editor, edit, start, close };
})();
if (typeof module !== 'undefined') module.exports = Song;
