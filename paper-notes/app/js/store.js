'use strict';
// 저장: 이 기기(IndexedDB)에 먼저 쓰고, 로그인된 계정 저장소에 맞춘다.
// 필기는 물건(획·메모) 하나하나에 시각(u)이 있어, 두 기기에서 쓴 것을 합칠 수 있다.
const Store = (() => {
  let idb = null, db = null, root = '', assets = null;
  const native = window.nativeNote?.store; // 휴대폰 앱(native/)에서는 파일에 저장한다. 브라우저 저장소는 기기가 비울 수 있다
  const mem = { items: new Map(), ann: new Map(), blobs: new Map(), misc: new Map() };
  const items = new Map(), subs = new Set(), state = { remote: 'wait', pending: 0, error: '' };
  const emit = () => subs.forEach(f => f());

  function openIDB() {
    return new Promise(res => {
      try {
        const r = indexedDB.open('yeobaek', 1);
        r.onupgradeneeded = () => ['items', 'ann', 'blobs', 'misc'].forEach(n => r.result.createObjectStore(n));
        r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null);
      } catch { res(null); }
    });
  }
  // 아이폰은 앱이 뒤에 있는 동안 저장소 연결을 끊는다. 끊겼으면 다시 잇고 한 번 더 한다
  let fix = null; const reopen = () => fix ||= openIDB().then(d => { if (d) idb = d; fix = null; });
  const tx = (s, mode, f) => once(s, mode, f).catch(async e => { if (e?.name === 'QuotaExceededError' || e?.name === 'DataCloneError') throw e; await reopen(); return once(s, mode, f); });
  const once = (s, mode, f) => new Promise((res, rej) => { const t = idb.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error); if (mode === 'readwrite') t.commit?.(); }); // 쓰기는 바로 확정한다. 그러지 않으면 쓰자마자 닫을 때 마지막 필기가 사라진다
  const L = native || {
    get: (s, k) => idb ? tx(s, 'readonly', o => o.get(k)) : Promise.resolve(mem[s].get(k)),
    set: (s, k, v) => idb ? tx(s, 'readwrite', o => o.put(v, k)) : Promise.resolve(void mem[s].set(k, v)),
    del: (s, k) => idb ? tx(s, 'readwrite', o => o.delete(k)) : Promise.resolve(void mem[s].delete(k)),
    async pre(s, pre) {
      if (!idb) return [...mem[s]].filter(([k]) => k.startsWith(pre));
      const r = IDBKeyRange.bound(pre, pre + '\uffff');
      const [k, v] = await Promise.all([tx(s, 'readonly', o => o.getAllKeys(r)), tx(s, 'readonly', o => o.getAll(r))]);
      return k.map((x, i) => [x, v[i]]);
    },
  };

  // ── 계정 저장소로 보내기: 문서 하나에 한 번에 하나씩
  const queue = new Map(), busy = new Set();
  const ref = path => { const [i, k] = path.split('|'); return db.doc(k == null ? `${root}/lists/items/${i}` : `${root}/ann/${i}/${k}`); };
  // 주의: 컬렉션 경로는 홀수 마디여야 한다 (data/users/<id>/lists/items, data/users/<id>/ann/<자료>)
  async function readLocal(path) { return path.includes('|') ? L.get('ann', path) : items.get(path); }
  function push(path, wait = 1200) {
    if (native) return; // 맞출 계정이 없다
    L.set('misc', 'dirty|' + path, 1).catch(() => {});
    clearTimeout(queue.get(path)); queue.set(path, setTimeout(() => send(path), wait));
    state.pending = queue.size; emit();
  }
  async function send(path, tries = 0) {
    if (!db) { queue.delete(path); state.pending = queue.size; emit(); return; } // 'dirty' 표시는 남아, 연결되면 다시 보낸다
    if (busy.has(path)) { queue.set(path, setTimeout(() => send(path), 600)); return; }
    queue.delete(path); busy.add(path);
    try {
      const v = await readLocal(path);
      if (v) await ref(path).set(JSON.parse(JSON.stringify(v))); 
      if (!queue.has(path)) await L.del('misc', 'dirty|' + path);
      state.error = '';
    } catch (e) {
      const c = e?.code;
      if (c === 'unavailable' || c === 'resource_exhausted') queue.set(path, setTimeout(() => send(path, tries + 1), Math.min(60000, 3000 * 2 ** tries)));
      else state.error = c === 'quota_exceeded' ? $t('계정 저장 공간이 가득 찼습니다. 새 필기는 이 기기에만 저장됩니다.') : c === 'invalid_argument' ? $t('일부 내용을 계정에 저장하지 못했습니다. 이 기기에는 남아 있습니다.') : $t('계정 저장이 끊겼습니다. 이 기기에는 저장됩니다.');
    } finally { busy.delete(path); state.pending = queue.size + busy.size; emit(); }
  }

  // ── 합치기
  function mergeAnn(a, b) {
    if (!a) return b; if (!b) return a;
    if (!a.o || !b.o) return (b.u || 0) > (a.u || 0) ? b : a;
    const m = new Map(a.o.map(o => [o.id, o])); let ch = false;
    for (const o of b.o) { const c = m.get(o.id); if (!c || o.u > c.u) { m.set(o.id, o); ch = true; } }
    return ch ? { ...a, u: Math.max(a.u || 0, b.u || 0), o: [...m.values()] } : a;
  }
  const sameAnn = (a, b) => a === b || (a.o && b.o ? a.o.length === b.o.length && (() => { const m = new Map(b.o.map(o => [o.id, o.u])); return a.o.every(o => m.get(o.id) === o.u); })() : a.u === b.u);

  async function init() {
    if (!native) idb = await openIDB();
    try { for (const [k, v] of await L.pre('items', '')) items.set(k, v); } catch { idb = null; }
    emit();
    const use = async n => { try { return await window.claude?.use?.(n) ?? null; } catch { return null; } };
    const [d, u, a] = await Promise.all([use('db'), use('user'), use('assets')]);
    assets = a;
    const id = d && u ? await u.id().catch(() => null) : null;
    if (!id) { state.remote = 'off'; emit(); return; }
    db = d; root = 'data/users/' + id;
    const timer = setTimeout(() => { if (state.remote === 'wait') { state.remote = 'slow'; emit(); } }, 10000);
    db.collection(root + '/lists/items').onSnapshot(async s => {
      const seen = new Set();
      for (const doc of s.docs) {
        const r = doc.data(), l = items.get(doc.id); seen.add(doc.id);
        if (!l || (r.u || 0) > (l.u || 0)) { const c = structuredClone(r); if (answers(l, c)) push(doc.id); items.set(doc.id, c); L.set('items', doc.id, items.get(doc.id)).catch(() => {}); }
        else if ((l.u || 0) > (r.u || 0) && !s.metadata.fromCache && !busy.has(doc.id) && !queue.has(doc.id)) push(doc.id);
      }
      if (!s.metadata.fromCache) {
        clearTimeout(timer);
        if (state.remote !== 'on') { state.remote = 'on'; for (const k of items.keys()) if (!seen.has(k)) push(k, 300); for (const [k] of await L.pre('misc', 'dirty|').catch(() => [])) push(k.slice(6), 500); }
      }
      emit();
    }, () => { clearTimeout(timer); state.remote = 'off'; state.error = $t('계정 저장소에 연결하지 못했습니다. 이 기기에만 저장됩니다.'); emit(); });
  }

  // ── 자료
  // 기출의 정답은 여러 기기에서 열어 두어도 지워지지 않게 한다. 열어 둔 것(l)은 새 정답을 이어받고, 정답이 통째로 빠진 것(r)이 오면 가진 것을 돌려준다
  function answers(l, r) { if (l?.kind !== 'exam' || r.kind !== 'exam') return false; const n = o => Object.keys(o || {}).length; if (n(r.key)) { l.key = structuredClone(r.key); return false; } if (!n(l.key)) return false; r.key = structuredClone(l.key); r.u = (r.u || 0) + 1; return true; }
  function putItem(it) { if (!items.has(it.id) && typeof Tour !== 'undefined') Tour.own(it); it.u = Math.max(Date.now(), (it.u || 0) + 1); items.set(it.id, it); L.set('items', it.id, it).catch(() => { state.error = $t('이 기기에 저장하지 못했습니다.'); }); push(it.id); emit(); }
  async function removeItem(id) {
    const it = items.get(id); if (!it) return;
    if (it.asset && assets) await assets.delete(it.asset).catch(() => {});
    for (const [k] of await L.pre('ann', id + '|')) { await L.del('ann', k); await L.del('misc', 'dirty|' + k); clearTimeout(queue.get(k)); queue.delete(k); }
    for (const m of it.media || []) await dropFile(m);
    await L.del('blobs', id); await L.del('misc', 'thumb|' + id);
    putItem({ id, del: 1, u: it.u });
    if (db) db.collection(`${root}/ann/${id}`).get().then(async s => { for (const d of s.docs) await db.doc(`${root}/ann/${id}/${d.id}`).delete(); }).catch(() => {});
  }

  // ── 필기: open은 지금 있는 것을 돌려주고, 다른 기기에서 바뀌면 on(key,data)를 부른다
  async function openAnn(id, on) {
    const docs = new Map((await L.pre('ann', id + '|')).map(([k, v]) => [k.slice(id.length + 1), v]));
    let stop = () => {}, first = true;
    if (db) stop = db.collection(`${root}/ann/${id}`).onSnapshot(async s => {
      const seen = new Set();
      for (const d of s.docs) {
        const key = d.id, r = d.data(), path = id + '|' + key; seen.add(key);
        const l = docs.get(key), m = mergeAnn(l, r);
        if (m !== l) { const c = m === r ? structuredClone(r) : m; docs.set(key, c); await L.set('ann', path, c).catch(() => {}); on(key, c); }
        if (!s.metadata.fromCache && !sameAnn(m, r) && !queue.has(path) && !busy.has(path)) push(path);
      }
      if (first && !s.metadata.fromCache) { first = false; for (const k of docs.keys()) if (!seen.has(k)) push(id + '|' + k, 400); }
    }, () => {});
    return { docs, stop, put(key, data) { docs.set(key, data); L.set('ann', id + '|' + key, data).catch(() => { state.error = $t('이 기기에 저장하지 못했습니다.'); emit(); }); push(id + '|' + key); } };
  }
  const readAnn = async id => {
    const m = new Map((await L.pre('ann', id + '|')).map(([k, v]) => [k.slice(id.length + 1), v]));
    if (db) { try { for (const d of (await db.collection(`${root}/ann/${id}`).get()).docs) m.set(d.id, mergeAnn(m.get(d.id), d.data())); } catch { /* 기기 것만 */ } }
    return m;
  };
  const writeAnn = async (id, key, v) => { const k = id + '|' + key; const m = mergeAnn(await L.get('ann', k), v); await L.set('ann', k, m); push(k); };

  // ── PDF 원본
  const LIMIT = 32 * 1024 * 1024;
  async function putPDF(it, buf) {
    await L.set('blobs', it.id, buf); it.size = buf.byteLength; it.hasPdf = 1; putItem(it);
    if (native) return;
    if (!assets) { it.local = 1; putItem(it); return; }
    if (buf.byteLength > LIMIT) { it.local = 2; putItem(it); return; }
    try { const r = await assets.upload(new Blob([buf], { type: 'application/pdf' }), { type: 'application/pdf' }); const was = it.asset; it.asset = r.id; if (was) it.av = r.id; delete it.local; L.set('misc', 'ver|' + it.id, r.id).catch(() => {}); putItem(it); if (was) assets.delete(was).catch(() => {}); }
    catch (e) { it.local = 1; putItem(it); toast($t('원본 PDF를 계정에 올리지 못했습니다({0}). 이 기기에만 저장됩니다.', e?.message || e?.code || $t('오류'))); }
  }
  async function getPDF(it) {
    const b = await L.get('blobs', it.id).catch(() => null), old = b && it.av && !it.local && !native && await L.get('misc', 'ver|' + it.id).catch(() => it.av) !== it.av; if (b && !old) return b;
    if (!it.asset || native) return null;
    const r = await fetch('/_blob/' + it.asset).catch(e => { if (b) return null; throw e; }); if (!r?.ok) { if (b) return b; throw new Error($t('원본을 불러오지 못했습니다 ({0})', r.status)); }
    const buf = await r.arrayBuffer(); if (old) for (const k of ['sizes|', 'thumb|']) await L.del('misc', k + it.id).catch(() => {}); L.set('blobs', it.id, buf).then(() => it.av && L.set('misc', 'ver|' + it.id, it.av)).catch(() => {}); return buf;
  }
  // ── 동영상 원본. 자료의 media에 { f 이름, m 형식, as 계정에 올린 이름 }을 적어 둔다
  async function putMedia(it, f, blob, type = blob.type || 'video/mp4') {
    const buf = await blob.arrayBuffer(); await L.set('blobs', f, buf); const m = { f, m: type }, keep = () => { it.media = [...(it.media || []).filter(x => x.f !== f), m]; putItem(it); }; keep(); if (native) return '';
    if (buf.byteLength > LIMIT) return 'big'; if (!assets) return 'fail';
    try { m.as = (await assets.upload(new Blob([buf], { type }), { type })).id; keep(); return ''; } catch (e) { console.warn('동영상을 올리지 못함', e?.code || e?.message); return 'fail'; }
  }
  async function getMedia(it, f) {
    const m = (it.media || []).find(x => x.f === f), b = await L.get('blobs', f).catch(() => null), type = m?.m === 'video/quicktime' ? 'video/mp4' : m?.m || 'video/mp4'; if (b) return new Blob([b], { type }); // 크롬은 mov라는 이름만 보고 거절한다
    if (!m?.as || native) return null; const r = await fetch('/_blob/' + m.as); if (!r.ok) throw new Error($t('동영상을 불러오지 못했습니다 ({0})', r.status)); const buf = await r.arrayBuffer(); L.set('blobs', f, buf).catch(() => {}); return new Blob([buf], { type });
  }
  const dropFile = async m => { await L.del('blobs', m.f).catch(() => {}); if (m.as && assets) await assets.delete(m.as).catch(() => {}); };
  async function dropMedia(it, f) { const m = (it.media || []).find(x => x.f === f); if (!m) return; it.media = it.media.filter(x => x !== m); putItem(it); await dropFile(m); }
  const SIDE = ['settings', 'word', 'cat', 'grp', 'conti', 'song'], live = () => [...items.values()].filter(i => !i.del && !SIDE.includes(i.kind)); // SIDE: 노트가 아닌 물건
  const settings = () => items.get('settings') || { id: 'settings', kind: 'settings', topics: [], research: '' };
  return { init, items, live, SIDE, settings, putItem, removeItem, openAnn, readAnn, writeAnn, putPDF, getPDF, putMedia, getMedia, dropMedia, state, onchange: f => subs.add(f), misc: L, mergeAnn };
})();
