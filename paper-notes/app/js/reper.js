'use strict';
// 곡: 악보와 키, 송폼, 메트로놈을 한데 모아 두고 콘티에서 불러 쓴다. 실험의 프로토콜과 같은 자리다.
// 곡 하나가 저장소의 물건 하나다: { kind: 'song', t 제목, key 키, f 송폼, bpm 빠르기, beat 박자, l: [악보] }
// 악보 한 장은 둘 가운데 하나다. 사진: { id, im 그림, w, h, u 작은 그림 } (그림은 곡의 필기 칸에 둔다). 악보 노트의 쪽이나 그 안의 사진: { id, i 노트, p 쪽, o 사진, u, n 이름 }. 노트의 것은 가리키기만 해서, 노트에 더 쓰면 콘티에도 그대로 나온다.
const Reper = (() => {
  const all = () => [...Store.items.values()].filter(s => s.kind === 'song' && !s.del).sort((a, b) => (a.t || '').localeCompare(b.t || '', LOC)), get = id => { const s = id && Store.items.get(id); return s && !s.del ? s : null; };
  const name = s => s.t || $t('제목 없는 곡'), tempo = s => s.bpm ? `♩=${s.bpm} · ${$t('{0}박', s.beat || 4)}` : '', bare = f => (f || []).map(({ p, y, ...x }) => ({ ...x, id: uid() }));
  const pagesOf = s => s.l || [], of = it => all().filter(s => pagesOf(s).some(x => x.i === it.id)); // of: 이 악보 노트가 들어간 곡들
  const tiny = (c, x = 0, y = 0, w = c.width, H = c.height) => { const k = Math.min(1, 150 / w, 210 / H), t = document.createElement('canvas'); t.width = Math.max(1, Math.round(w * k)); t.height = Math.max(1, Math.round(H * k)); const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, t.width, t.height); g.drawImage(c, x, y, w, H, 0, 0, t.width, t.height); return t.toDataURL('image/jpeg', .6); };

  // ───────── 홈의 악보: 콘티 아래에 곡을 카드로 보여 준다
  const card = s => h('button', { type: 'button', class: 'ctn sgc', data: { sg: s.id }, onclick: () => edit(s) }, h('b', {}, name(s), s.key && h('i', { class: 'kp' }, s.key)), h('small', {}, [pagesOf(s).length ? $t('악보 {0}장', pagesOf(s).length) : $t('악보 없음'), tempo(s)].filter(Boolean).join(' · ')), h('small', {}, Song.flow(s.f) || $t('송폼 없음')));
  const bar = () => { const l = all(); return h('section', { class: 'ctbar' }, h('h2', { class: 'gh' }, $t('곡'), l.length > 0 && h('small', {}, l.length), l.length > 6 && h('button', { type: 'button', class: 'txt', onclick: () => pick(s => edit(s), $t('곡')) }, $t('모두 보기'))), h('div', { class: 'ctl' }, h('button', { type: 'button', class: 'ctn new', onclick: () => edit() }, icon('plus'), h('b', {}, $t('새 곡'))), l.slice(0, 30).map(card))); };

  /** 곡 적기. s0은 있던 곡, base는 새 곡에 미리 채울 것 */
  function edit(s0, after, base) {
    let s = structuredClone(s0 || { id: uid(), kind: 'song', at: Date.now(), t: '', key: '', f: [], bpm: 0, beat: 4, l: [], ...base }), taps = [], hold = []; const met = h('div', { class: 'sgm' }), pics = h('section', { class: 'sgl2' }); // hold: 저장을 눌러야 적는 사진
    const tick = ch => { Object.assign(s, ch); m.touch(); draw(); }, bpm = v => tick({ bpm: v ? clamp(Math.round(v), 30, 260) : 0 }), put = l => { s.l = l; m.touch(); show(); };
    const draw = () => fill(met, h('h3', {}, $t('메트로놈')), h('div', { class: 'inline' }, ibtn($t('1 느리게'), 'minus', () => bpm((s.bpm || 80) - 1)), h('input', { class: 'sgb', type: 'text', inputMode: 'numeric', value: s.bpm || '', placeholder: $t('빠르기'), 'aria-label': $t('빠르기'), onchange: e => bpm(+e.target.value.replace(/\D/g, '')) }), ibtn($t('1 빠르게'), 'plus', () => bpm((s.bpm || 80) + 1)), btn($t('두드려서 맞추기'), () => { taps = [...taps, performance.now()].slice(-8); const v = Metro.tapped(taps); if (v) bpm(v); }, 'small')), segs([2, 3, 4, 6].map(b => [b, $t('{0}박', b)]), s.beat || 4, b => tick({ beat: b }), $t('박자')));
    const swap = (i, j) => { const l = [...pagesOf(s)]; l.splice(j, 0, ...l.splice(i, 1)); put(l); }, gone = x => x.i && !Store.live().some(i => i.id === x.i);
    const show = () => { const l = pagesOf(s); fill(pics, h('h3', {}, $t('악보'), l.length > 0 && h('small', {}, l.length)), l.length > 0 && h('div', { class: 'shl' }, l.map((x, i) => h('button', { type: 'button', class: 'sht', 'aria-label': $t('{0}번째 악보', i + 1), onclick: e => menu(e.currentTarget, [x.i && !gone(x) && { label: $t('노트에서 보기'), do: async () => { if (await m.guard()) { m.done(); App.open(Store.items.get(x.i), { p: x.p, y: 0 }); } } }, i > 0 && { label: $t('앞으로'), do: () => swap(i, i - 1) }, i < l.length - 1 && { label: $t('뒤로'), do: () => swap(i, i + 1) }, '-', { label: $t('빼기'), do: () => put(l.filter(y => y !== x)) }]) }, h('img', { src: x.u || 'data:,', alt: '' }), h('b', {}, i + 1), gone(x) && h('small', {}, $t('노트가 지워짐'))))),
      h('div', { class: 'link' }, btn($t('사진 넣기'), () => Media.photos(add), '', 'photo'), btn($t('악보 노트에서 고르기'), from))); };
    async function add(files) {
      const l = files.filter(Media.isPic), out = []; for (const [i, f] of l.entries()) { if (l.length > 1) toast($t('사진을 넣는 중 ({0}/{1})', i + 1, l.length)); try { const c = await Media.decode(f, 2000); out.push({ id: uid(), im: Media.keep(c, (k, v) => hold.push([k, v])), w: c.width, h: c.height, u: tiny(c) }); } catch (e) { console.warn(e); toast($t('{0}: 열 수 없습니다', f.name || $t('사진'))); } } if (!m.isConnected) return; if (out.length > 1) $('#toast').hidden = true; if (out.length) put([...pagesOf(s), ...out]);
    }
    const from = () => notes(it => tiles(it, l => put([...pagesOf(s), ...l])));
    const m = editDlg(s0 ? name(s0) : $t('새 곡'), [Song.editor(s, n => { s = { ...s, t: n.t, key: n.key, f: n.f }; m.touch(); }, { name: $t('제목') }), pics, met,
      s0 && h('div', { class: 'link' }, btn($t('곡 지우기'), async () => { if (!await ask($t('곡을 지울까요?'), $t('악보 노트는 그대로 있고, 콘티에서는 이 곡이 빠집니다.'), $t('지우기'), true)) return; await Store.removeItem(s.id); m.done(); }))], () => { if (!s.t?.trim()) { toast($t('제목을 적어 주세요')); $('.stt', m)?.focus(); return false; } for (const [k, v] of hold.splice(0)) Store.writeAnn(s.id, k, v); const old = Store.items.get(s.id); s.u = old?.u || s.u; Store.putItem(structuredClone(s)); after?.(s); if (!s0) setTimeout(() => m.done()); }, () => Lib.render());
    m.classList.add('tall'); draw(); show(); if (base) m.touch(); if (!s0 && !base) $('.stt', m)?.focus();
  }

  // ───────── 악보 노트에서 쪽이나 사진 고르기. 두 장이 넘는 악보도 차례로 누르면 한 곡이 된다
  /** 어느 노트에서 고를지. 노트를 열어 둔 동안에는 그 노트에서만 고른다 */
  function notes(done) {
    if (V.it) return V.it.kind === 'score' ? done(V.it) : toast($t('악보 노트에서 고를 수 있습니다')); const l = Store.live().filter(i => i.kind === 'score').sort((a, b) => (b.op || b.at) - (a.op || a.at)), q = h('input', { type: 'search', placeholder: $t('제목, 저자로 찾기') }), box = h('div', { class: 'clist' });
    const draw = () => { const w = q.value.trim().toLowerCase(); fill(box, !l.length && h('p', { class: 'empty' }, $t('아직 악보 노트가 없습니다.')), l.filter(i => titleOf(i).toLowerCase().includes(w)).map(i => h('button', { type: 'button', class: 'orow', onclick: () => { m.done(); done(i); } }, h('span', {}, h('b', {}, titleOf(i)), h('small', {}, Song.text(i).replace(/\n  - /g, ', ') || $t('악보'))), icon('chev')))); };
    q.oninput = draw; const m = modal($t('악보 노트 고르기'), [l.length > 6 && q, box]); m.classList.add('tall'); draw();
  }
  /** 노트의 쪽과, 쪽에 놓인 사진을 작은 그림으로 만든다. 열려 있지 않으면 잠깐 빌려 온다 */
  const look = (it, each) => { const run = async () => { for (const p of V.pages) { if (!each.on()) return; const c = await V.mini(p, 150).catch(() => null); each({ i: it.id, p: p.key, o: '', n: V.name(p), u: c ? tiny(c) : '' }); let k = 0; for (const o of [...p.objs.values()].filter(o => o.t === 'i' && o.im && !o.k).sort((a, b) => a.y - b.y)) { const g = await Media.load(Media.src(o.im)); k++; each({ i: it.id, p: p.key, o: o.id, n: $t('{0} 사진 {1}', V.name(p), k), u: g ? tiny(g) : '' }); } } }; return V.it === it ? run() : V.lend(it, run); };
  /** 고르는 창. pre는 처음부터 골라 둘 것 [[쪽, 사진]], done에 고른 차례대로 준다 */
  function tiles(it, done, pre = []) {
    const l = [], on = pre.map(([p, o]) => p + '|' + (o || '')), box = h('div', { class: 'shl big' }), id = x => x.p + '|' + x.o; let ready = false;
    const draw = () => { fill(box, l.map(x => { const n = on.indexOf(id(x)); return h('button', { type: 'button', class: 'sht', 'aria-pressed': n >= 0, onclick: () => { n < 0 ? on.push(id(x)) : on.splice(n, 1); draw(); } }, h('img', { src: x.u || 'data:,', alt: '' }), n >= 0 && h('b', {}, n + 1), h('small', {}, x.n)); }), !ready && h('p', { class: 'dim' }, $t('쪽을 불러오는 중'))); const b = $('footer .primary', m), n = l.filter(x => on.includes(id(x))).length; b.disabled = !n; b.lastChild.textContent = n ? $t('{0}장 넣기', n) : $t('넣기'); };
    const m = modal($t('악보 고르기'), [h('p', { class: 'dim' }, $t('악보가 여러 장이면 차례대로 누르세요.')), box], [btn($t('넣기'), () => { const r = on.map(k => l.find(x => id(x) === k)).filter(Boolean).map(x => ({ id: uid(), ...x })); m.done(); done(r); }, 'primary')]); m.classList.add('tall'); draw();
    const each = x => { l.push(x); draw(); }; each.on = () => m.isConnected; look(it, each).catch(e => { console.warn(e); toast(e?.message || $t('쪽을 불러오지 못했습니다')); }).finally(() => { ready = true; if (m.isConnected) draw(); });
  }
  /** 열어 둔 악보 노트에서 곡으로 보낸다. id는 키와 송폼을 적은 악보 */
  function send(id, it = V.it) {
    const here = V.it === it, s = here ? Song.list(it).find(x => x.id === id) || Song.now(it) : Song.list(it)[0], cur = V.cur || V.pages[0], pre = !here ? [] : s ? Song.pages(it, s).map(x => [x.p.key, x.o?.id]) : cur ? [[cur.key, '']] : [];
    tiles(it, l => pick(g => { if (!g) return edit(null, after, { t: s?.t || (Song.list(it).length > 1 ? '' : titleOf(it)), key: s?.key || '', f: bare(s?.f), bpm: it.met?.bpm || 0, beat: it.met?.beat || 4, l }); const q = { ...structuredClone(g), l: [...pagesOf(g), ...l] }; Store.putItem(q); after(q); }, $t('어느 곡에 넣을까요?')), pre);
    const after = g => setTimeout(() => toast($t('‘{0}’에 넣었습니다', name(g)), [$t('보기'), () => edit(Store.items.get(g.id))]), 30);
  }
  /** 악보 노트에서 곡을 저절로 만든다. 이미 그 노트로 만든 곡이 있으면 그것을 준다 */
  async function auto(it) {
    const have = of(it); if (have.length) return have; const shots = [], at = []; const each = x => { shots.push(x); }; each.on = () => true; const ss = Song.list(it);
    const read = async () => { for (const s of ss.length ? ss : [null]) at.push([s, s ? Song.pages(it, s).map(x => x.p.key + '|' + (x.o?.id || '')) : V.pages.map(p => p.key + '|')]); }; if (V.it === it) { await look(it, each); await read(); } else { await look(it, each); await V.lend(it, read); }
    return at.map(([s, ks], n) => { const g = { id: uid(), kind: 'song', at: Date.now() + n, t: s?.t || (at.length > 1 ? `${titleOf(it)} ${n + 1}` : titleOf(it)), key: s?.key || '', f: bare(s?.f), bpm: it.met?.bpm || 0, beat: it.met?.beat || 4, l: ks.map(k => shots.find(x => x.p + '|' + x.o === k)).filter(Boolean).map(x => ({ id: uid(), ...x })) }; Store.putItem(g); return g; });
  }
  /** 곡 고르기. done에 고른 곡을, 새 곡이면 아무것도 주지 않는다 */
  function pick(done, title) {
    const q = h('input', { type: 'search', id: 'sgq', placeholder: $t('곡 이름으로 찾기') }), box = h('div', { class: 'clist' }), l = all();
    const draw = () => { const w = q.value.trim().toLowerCase(), a = l.filter(s => [s.t, s.key].join(' ').toLowerCase().includes(w)); fill(box, !a.length && h('p', { class: 'empty' }, l.length ? $t('맞는 곡이 없습니다') : $t('아직 저장한 곡이 없습니다.')), a.map(s => h('button', { type: 'button', class: 'orow', onclick: () => { m.done(); done(s); } }, h('span', {}, h('b', {}, name(s), s.key && h('i', { class: 'kp' }, s.key)), h('small', {}, [pagesOf(s).length && $t('악보 {0}장', pagesOf(s).length), tempo(s), Song.flow(s.f)].filter(Boolean).join(' · ') || $t('송폼 없음'))), icon('chev')))); };
    q.oninput = draw; const m = modal(title, [l.length > 6 && q, box], [btn($t('새 곡'), () => { m.done(); done(); }, l.length ? '' : 'primary')]); m.classList.add('tall'); draw();
  }
  /** 콘티의 한 쪽: 악보 없이 곡만 넣었을 때. 제목, 키, 빠르기, 송폼을 크게 적는다 */
  function sheet(s) {
    const K = 2.5, c = document.createElement('canvas'), g = c.getContext('2d'), F = (z, b) => `${b} ${z}px ${FONT}`; c.width = 595 * K; c.height = 842 * K; g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, 595, 842); g.fillStyle = '#000'; g.textBaseline = 'alphabetic'; let y = 92, x = 52;
    if (s.key) { g.font = F(24, 800); const w = g.measureText(s.key).width + 26; g.beginPath(); g.roundRect(x, y - 27, w, 38, 9); g.fill(); g.fillStyle = '#fff'; g.fillText(s.key, x + 13, y); g.fillStyle = '#000'; x += w + 14; } g.font = F(27, 700); g.fillText(name(s), x, y, 543 - x);
    if (tempo(s)) { y += 34; g.font = F(14, 500); g.fillStyle = '#6c6c70'; g.fillText(tempo(s), 52, y); } y += 50; const l = s.f || [], H = Math.min(40, (790 - y) / Math.max(1, l.length)); l.forEach((q, i) => { g.fillStyle = '#6c6c70'; g.font = F(H * .32, 500); g.fillText(i + 1, 52, y); g.fillStyle = '#000'; g.font = F(H * .5, 700); const t = q.n + (q.r > 1 ? `  x${q.r}` : ''); g.fillText(t, 82, y); if (q.t) { const w = g.measureText(t).width; g.font = F(H * .36, 500); g.fillStyle = '#48484a'; g.fillText(q.t, 94 + w, y, 449 - w); } y += H; }); return c;
  }
  return { all, get, name, tempo, bar, edit, pick, send, auto, of, sheet };
})();
