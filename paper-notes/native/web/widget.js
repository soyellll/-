/* 홈 화면 위젯. 위젯은 앱의 자료를 직접 읽지 못하므로, 여기서 보일 것만 추려 휴대폰에 맡긴다(op: widget).
   위젯에서 누르면 휴대폰이 __go(주소)를 부른다. 주소는 이 파일이 만든 것이고, 휴대폰은 그대로 돌려주기만 한다. */
(() => {
  const ask = m => webkit.messageHandlers.note.postMessage(m), url = (what, o = {}) => `mynotes://${what}?${new URLSearchParams(o)}`;
  const N = 4, pages = new Map(), pics = new Map(); let last = '', open = '', timer, busy, again;

  const load = u => new Promise(ok => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = u; });
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  /** 표지나 첫 쪽을 위젯에 맞게 줄인다. 큰 그림을 그대로 주면 위젯이 꺼진다 */
  async function cover(i) {
    const u = i.cv?.u || await Store.misc.get('misc', 'thumb|' + i.id).catch(() => null); if (!u) return ''; const key = i.id + u.length + u.slice(-24); if (pics.has(key)) return pics.get(key);
    const m = await load(u); if (!m) return ''; const W = 240, H = 300, k = Math.max(W / m.width, H / m.height), [c, g] = canvas(W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(m, (W - m.width * k) / 2, i.cv?.u ? (H - m.height * k) / 2 : 0, m.width * k, m.height * k);
    const out = c.toDataURL('image/jpeg', .7).split(',')[1]; pics.set(key, out); return out;
  }
  /** 앱의 아이콘을 위젯에서 색을 입힐 수 있는 그림으로 */
  function glyph(n) {
    const key = 'ic ' + n; if (!pics.has(key)) { const [c, g] = canvas(96, 96); g.scale(4, 4); g.lineWidth = 1.7; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICONS[n] || ICONS.file)); pics.set(key, c.toDataURL('image/png').split(',')[1]); } return pics.get(key);
  }

  const mine = i => TYPES[i.kind] && shown().includes(spaceOf(i.kind));
  /** 바로 쓰기에 놓을 종류: 새 노트, 회의록, 업무일지를 먼저 두고, 자리가 남으면 다른 카테고리로 채운다 */
  function makes() {
    const on = shown(), own = on.filter(s => catOf(s)), flow = m => own.filter(s => flowOf(s)?.[2] === m), first = [...flow('meet'), ...flow('work')];
    return [on.includes('study') && 'note', ...first, ...own.filter(s => !first.includes(s)), on.includes('study') && 'sem', on.includes('score') && 'score'].filter(Boolean).slice(0, N)
      .map(k => ({ n: k === 'note' ? $t('새 노트') : TYPES[k].name, ic: glyph(k === 'note' ? 'page' : SPACES[spaceOf(k)].ic), u: url('new', { k }) }));
  }
  async function dues() {
    const now = V.it?.id || '', typed = Cal.typed(), ids = new Set(typed.map(i => i.id)); for (const k of pages.keys()) if (!ids.has(k)) pages.delete(k);
    for (const i of typed) if (!pages.has(i.id) || i.id === now || i.id === open) pages.set(i.id, await Cal.sheet(i)); open = now;
    const l = [...Cal.rows().filter(r => !r.p), ...Due.fresh([...pages.values()].flat())].filter(r => mine(r.i)), done = r => r.b.t === 'todo' && !!r.b.on, left = r => Due.left(r.b.d);
    return l.filter(r => r.b.t === 'todo' && !r.b.on || Math.abs(left(r)) < 100).sort((a, b) => Math.abs(left(a)) - Math.abs(left(b))).slice(0, 200).sort((a, b) => left(a) - left(b)).map(r => {
      const [s, e] = Due.ends(r.b.d); return { t: r.b.v.slice(0, 80), s, e, todo: r.b.t === 'todo', done: done(r), w: [TYPES[r.i.kind].name, titleOf(r.i)].join(' · ').slice(0, 60), u: url('due', { i: r.i.id, k: r.k, n: r.n, p: r.p || '', v: r.b.v.slice(0, 80) }) };
    });
  }
  const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  async function recent() {
    const l = Store.live().filter(i => i.op && mine(i)).sort((a, b) => b.op - a.op).slice(0, N);
    return Promise.all(l.map(async i => ({ t: titleOf(i).slice(0, 80), w: [SPACES[spaceOf(i.kind)].name, Bib.byline(i.bib)].filter(Boolean).join(' · ').slice(0, 60), ic: glyph(SPACES[spaceOf(i.kind)].ic), pic: await cover(i), d: day(i.op), u: url('open', { i: i.id }) })));
  }
  async function send() {
    clearTimeout(timer); if (busy) { again = true; return; } busy = true;
    try { await Pro.ready; const v = JSON.stringify({ v: 1, lang: LOC, lock: !Pro.ok('cal', 0), due: await dues(), recent: await recent(), make: makes() }); if (v !== last) { await ask({ op: 'widget', value: v }); last = v; } }
    catch (e) { console.warn('위젯', e); } finally { busy = false; if (again) { again = false; send(); } }
  }

  // ───────── 위젯에서 눌러 들어왔을 때
  /** 열려 있는 창을 치운다. 저장하지 않은 것이 있으면 먼저 묻고, 그만두면 그대로 둔다 */
  async function clear() { closeMenu(); for (const d of $$('dialog[open]').reverse()) { if (d.guard && !await d.guard()) return false; d.done?.(); } return true; }
  const empty = async i => !Object.values(i.f || {}).some(v => String(v).trim()) && ![...await Store.readAnn(i.id)].some(([, d]) => d.o?.length);
  async function make(k) {
    if (!TYPES[k] || typeof k !== 'string' || !kinds().includes(k)) return toast($t('그 카테고리는 이제 없습니다'));
    const now = today(), same = Store.live().filter(i => i.kind === k && i.bib?.date === now).sort((a, b) => b.at - a.at); if (flowOf(k)?.[2] === 'work' && same[0]) return App.open(same[0]); // 업무일지는 하루에 하나
    const was = Store.items.get(pref.get('wnew.' + k, '')); if (was && !was.del && new Date(was.at).toDateString() === new Date().toDateString() && await empty(was)) return App.open(was); // 만들고 아무것도 쓰지 않은 노트는 다시 쓴다
    const it = Lib.fresh(k, pref.get('pk', 'ink')); pref.set('wnew.' + k, it.id); return App.open(it);
  }
  window.__go = async u => {
    await App.ready; const [, what, q] = /^mynotes:\/\/(\w+)\/?(?:\?(.*))?$/.exec(u) || [], o = Object.fromEntries(new URLSearchParams(q || '')), i = o.i && Store.items.get(o.i);
    if (!what || !await clear()) return; document.activeElement?.blur?.();
    if (what === 'pro') return Pro.ok('cal', 0) ? Cal.at('') : Pro.open('cal'); // 잠긴 위젯의 자물쇠
    if (what === 'cal') return Cal.at(/^\d{4}-\d\d-\d\d$/.test(o.d) ? o.d : '');
    if (what === 'new') return make(o.k);
    if (!i || i.del) return toast($t('그 노트는 지워졌습니다'));
    if (what === 'open') return V.it?.id === i.id && !$('#reader').hidden ? undefined : App.open(i);
    if (what === 'due') { const l = [...Due.of(i), ...await Cal.sheet(i)].filter(r => (r.p || '') === o.p && r.k === o.k), r = l.find(r => r.n === +o.n && r.b.v.startsWith(o.v)) || l.find(r => r.b.v.startsWith(o.v)); return r ? Cal.go(r) : App.open(i); }
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(send, 1500); }, leave = window.__leave;
  window.__leave = () => { leave(); send(); };
  document.addEventListener('DOMContentLoaded', () => App.ready.then(() => { Store.onchange(later); addEventListener('pro', later); send(); }));
})();
