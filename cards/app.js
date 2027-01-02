(function () {
'use strict';
const C = Core, $ = s => document.querySelector(s), app = $('#app'), nav = $('#nav'), sheet = $('#sheet'), toastEl = $('#toast'), fileEl = $('#file');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString(LOCALE[T.ui]);
/** 안내로 보여 줄 오류 */
onLang(() => { C.say = { units: { ko: ['분', '시간', '일', '달', '년'], en: ['m', 'h', 'd', 'mo', 'y'], zh: ['分钟', '小时', '天', '个月', '年'], hant: ['分鐘', '小時', '天', '個月', '年'], ja: ['分', '時間', '日', 'か月', '年'] }[T.ui], sheet: T`시트가 없습니다`, look: T`그림을 보고 답하세요` }; });
const oops = t => Object.assign(new Error(t), { say: 1 });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
let LANGS; onLang(() => { LANGS = { 'en-US': T`영어 (미국)`, 'en-GB': T`영어 (영국)`, 'ja-JP': T`일본어`, 'zh-CN': T`중국어 (간체)`, 'zh-TW': T`중국어 (번체)`, 'es-ES': T`스페인어`, 'fr-FR': T`프랑스어`, 'de-DE': T`독일어`, 'it-IT': T`이탈리아어`, 'pt-BR': T`포르투갈어`, 'ru-RU': T`러시아어`, 'vi-VN': T`베트남어`, 'th-TH': T`태국어`, 'id-ID': T`인도네시아어`, 'ko-KR': T`한국어` }; });
let USES; onLang(() => { USES = { abc: T`첫걸음`, exam: T`시험`, travel: T`여행`, talk: T`회화`, work: T`업무`, study: T`학교·전공`, hobby: T`취미·교양` }; });
const P = {
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01',
  mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 10l5 5M21 10l-5 5',
  cards: 'M5 8h14v12H5zM8 4.500h8', find: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4 4', stats: 'M6 20v-7M12 20V4M18 20v-10', plus: 'M12 5v14M5 12h14',
  lock: 'M7 11h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 100 4 2 2 0 000-4zM9 14a2 2 0 100 4 2 2 0 000-4z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6 6 18', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H8',
  say: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', more: 'M5 11.500a.500.500 0 100 1 .500.500 0 000-1zM12 11.500a.500.500 0 100 1 .500.500 0 000-1zM19 11.500a.500.500 0 100 1 .500.500 0 000-1z', check: 'M5 12.500l4.500 4.500L19 7.500', spark: 'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM18.500 16v4M16.500 18h4',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01', file: 'M7 3.500h7l4 4v13H7zM14 3.500v4h4', paste: 'M8 5H6v15.500h12V5h-2M9 3.500h6v3H9zM9 11h6M9 15h4', pen: 'M4.500 19.500l1-4L16 5l3 3L8.500 18.500z', flag: 'M12 4l2.500 5.200 5.700.700-4.200 3.900 1.100 5.600L12 16.600l-5.100 2.800 1.100-5.600L3.800 9.900l5.700-.700z', trash: 'M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13', pause: 'M9 6v12M15 6v12', play: 'M8 5.500v13l10.500-6.500z', box: 'M4 5h16v4H4zM5.500 9v10.500h13V9M10 13h4', move: 'M4 7h6l2 2h8v10H4zM10 14h5M13 12l2 2-2 2', copy: 'M9 9h11v11H9zM5 15V4h11',
};
const ic = n => `<svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ================= 저장 =================
   문서 단위로 이 기기(IndexedDB)에 먼저 쓰고, claude.ai에서 열었으면 내 계정에도 올린다.
   d-…: 단어장, k-…: 카드 묶음(60장), s-…: 기기별 하루 기록, set: 설정 */
const docs = new Map(), cards = new Map(), decks = new Map(), local = {};
/** 아이폰 앱(ios/)에서는 앱이 파일로 저장해 준다. IndexedDB는 휴대폰 용량이 모자라면 지워질 수 있다. */
const native = window.nativeCards || null;
let idb = null, cloud = null, cloudOk = false, cloudSay = '', dev = '';
const dirty = new Set(), pending = new Set();
const asked = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function openLocal() {
  if (native) for (const [k, v] of Object.entries(await native.load())) k[0] === '_' ? local[k] = v : absorb(k, v);
  else try {
    const r = indexedDB.open('cards', 2);
    r.onupgradeneeded = () => { for (const n of ['docs', 'media']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
    idb = await Promise.race([asked(r), new Promise((_, no) => setTimeout(no, 4000))]);
    const st = idb.transaction('docs').objectStore('docs'), [keys, vals] = await Promise.all([asked(st.getAllKeys()), asked(st.getAll())]);
    keys.forEach((k, i) => k[0] === '_' ? local[k] = vals[i] : absorb(k, vals[i]));
  } catch (e) { idb = null; }
  dev = local._dev || uid().slice(-6);
  putLocal('_dev', dev);
}
function putLocal(k, v) {
  local[k] = v;
  putRows('docs', { [k]: v });
}
function putRows(store, rows) {
  if (native) native.put(store, rows).catch(() => toast(T`휴대폰에 저장하지 못했습니다. 남은 용량을 확인해 주세요`));
  else if (idb) try { const st = idb.transaction(store, 'readwrite').objectStore(store); for (const k in rows) st.put(rows[k], k); } catch (e) { /* 메모리에는 남는다 */ }
}
function absorb(key, doc) {
  const old = docs.get(key), now = C.merge(key, old, doc);
  docs.set(key, now);
  if (key[0] === 'k') for (const id in now.cards) now.cards[id].del ? cards.delete(id) : cards.set(id, now.cards[id]);
  if (key[0] === 'd') now.del ? decks.delete(now.id) : decks.set(now.id, now);
  return now;
}
let flushing = null;
function save(key, doc) {
  if (doc) docs.set(key, doc);
  pending.add(key); dirty.add(key); shutNow = null;
  flushing = flushing || Promise.resolve().then(flush);
}
function flush() {
  flushing = null;
  putRows('docs', Object.fromEntries([...pending].map(k => [k, docs.get(k)])));
  pending.clear();
  push(); widget();
}
let pushing = false, pushTimer = 0, wait = 1500;
function push() { if (cloudOk && !pushing && !pushTimer && dirty.size) pushTimer = setTimeout(pushNow, wait); }
async function pushNow() {
  pushTimer = 0; pushing = true;
  const keys = [...dirty];
  const work = async () => {
    for (let k; (k = keys.shift());) {
      dirty.delete(k);
      try { await cloud.doc(k).set(JSON.parse(JSON.stringify(docs.get(k)))); wait = 1500; cloudSay = ''; } catch (e) {
        if (['unavailable', 'resource_exhausted'].includes(e && e.code)) { dirty.add(k); wait = Math.min(6e4, wait * 2); keys.length = 0; } else {
          cloudSay = e && e.code === 'quota_exceeded' ? T`저장 공간이 가득 차 새 카드는 이 기기에만 있습니다` : T`계정에 저장할 수 없어 이 기기에만 저장합니다`;
          if (!e || e.code !== 'quota_exceeded') { cloudOk = false; keys.length = 0; }
        }
      }
    }
  };
  await Promise.all([work(), work(), work()]);
  pushing = false; push();
  if (V.n === 'settings') render();
}
async function openCloud() {
  if (!window.claude || !claude.use) return;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const me = db && user && await user.id();
  if (!me) { cloudSay = T`로그인한 계정을 확인할 수 없어 이 기기에만 저장합니다`; return; }
  if (local._me && local._me !== me) {
    // 이 브라우저를 다른 계정이 썼다. 그 기록을 섞지 않는다.
    docs.clear(); cards.clear(); decks.clear(); dirty.clear(); pending.clear(); media.clear(); putLocal('_send', []);
    if (idb) try { idb.transaction('docs', 'readwrite').objectStore('docs').clear(); idb.transaction('media', 'readwrite').objectStore('media').clear(); } catch (e) { /* 그대로 둔다 */ }
    putLocal('_dev', dev = uid().slice(-6));
  }
  putLocal('_me', me);
  cloud = db.collection('data/users/' + me); cloudMedia = db.collection('data/users/' + me + '/lists/media');
  sendMedia();
  const seen = new Map();
  let first = true;
  cloud.onSnapshot(snap => {
    let changed = false;
    for (const d of snap.docs) {
      if (seen.get(d.id) === d) continue;
      seen.set(d.id, d);
      const got = structuredClone(d.data()), before = JSON.stringify(docs.get(d.id)), now = JSON.stringify(absorb(d.id, got));
      if (now !== before) { changed = true; pending.add(d.id); }
      if (first && !snap.metadata.fromCache) { if (now !== JSON.stringify(got)) dirty.add(d.id); else dirty.delete(d.id); }
    }
    if (pending.size) flush();
    if (first && !snap.metadata.fromCache) {
      first = false; cloudOk = true;
      for (const k of docs.keys()) if (!seen.has(k)) dirty.add(k);
      push(); renameLetters(); // 다른 기기에서 바꾼 것을 받은 뒤에 고쳐야 옛 내용이 덮어쓰지 않는다
    }
    // 외우는 중이거나 글을 쓰는 중에는 화면을 건드리지 않는다.
    if (changed && ['home', 'find', 'stats', 'deck', 'group', 'settings'].includes(V.n) && !sheet.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render();
    if (changed && V.n === 'study' && S && S.cur && !cards.has(S.cur.c)) render();
  }, () => { cloudOk = false; cloudSay = T`계정과 연결이 끊겨 이 기기에만 저장합니다`; });
}

/* 그림과 소리. claude.ai에서 그림은 파일 저장소(assets)에, 소리와 다른 곳에서 넣은 그림은 'm:번호'로 따로 둔다. */
let cloudMedia = null;
const media = new Map();
const dataUrl = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); });
async function getMedia(ref) {
  if (media.has(ref)) return media.get(ref);
  let v = null;
  if (native) v = await native.media(ref).catch(() => null);
  else if (idb) try { v = await asked(idb.transaction('media').objectStore('media').get(ref)); } catch (e) { /* 계정에서 찾는다 */ }
  if (!v && cloudMedia) try { const d = await cloudMedia.doc(ref.slice(2)).get(); if (d.exists) { v = d.data().d; keepMedia(ref, v); } } catch (e) { /* 다음에 다시 */ }
  if (v) media.set(ref, v);
  return v;
}
function keepMedia(ref, v) { media.set(ref, v); putRows('media', { [ref]: v }); }
/** 백업에 넣을 그림과 소리: {번호: data 주소} */
async function allMedia() {
  const out = {};
  for (const ref of new Set([...cards.values()].flatMap(c => [c.img, c.snd]).filter(r => r && !/^(data|p):/.test(r)))) {
    let v = null;
    if (/^m:/.test(ref)) v = await getMedia(ref);
    else try { v = await dataUrl(await shrink(await (await fetch('/_blob/' + encodeURIComponent(ref))).blob())); } catch (e) { /* 이 그림은 빼고 저장한다 */ }
    if (v) out[ref] = v;
  }
  return out;
}
/** 백업의 그림과 소리를 넣는다. claude.ai의 파일 번호는 다른 곳에서 못 쓰므로 새 번호로 바꾼다. */
function takeMedia(j) {
  const to = {};
  for (const [ref, v] of Object.entries(j.media || {})) if (/^data:(image|audio|application\/octet)/.test(v)) {
    if (!/^m:/.test(ref) && assets) continue;
    const key = to[ref] = /^m:/.test(ref) ? ref : 'm:b' + ref.replace(/\W/g, '');
    keepMedia(key, v); if (!(local._send || []).includes(key)) putLocal('_send', [...(local._send || []), key]);
  }
  for (const k in j.docs) if (k[0] === 'k') for (const c of Object.values(j.docs[k].cards)) if (to[c.img]) c.img = to[c.img];
  sendMedia();
}
async function putMedia(blob) {
  const d = await dataUrl(blob);
  if (d.length > 24e4) throw oops(T`소리 파일이 너무 큽니다. 180KB보다 작은 파일을 넣어 주세요.`);
  const ref = 'm:' + dev + uid();
  keepMedia(ref, d); putLocal('_send', [...(local._send || []), ref]); await sendMedia();
  return ref;
}
let sending = null;
const sendMedia = () => sending = sending || (async () => {
  try { while (cloudMedia && (local._send || []).length) { const ref = local._send[0], d = await getMedia(ref); if (d) await cloudMedia.doc(ref.slice(2)).set({ d }); putLocal('_send', local._send.filter(x => x !== ref)); } } catch (e) { /* 다음에 열 때 다시 올린다 */ }
  sending = null;
})();
async function shrink(blob, max = 1000) {
  const img = new Image(), url = URL.createObjectURL(blob);
  try {
    img.src = url; await img.decode();
    const w = img.naturalWidth || 600, h = img.naturalHeight || 600, cv = document.createElement('canvas');
    for (let m = max, q = .82; ; m *= .75, q -= .06) {
      const k = Math.min(1, m / Math.max(w, h)), c = cv.getContext('2d');
      cv.width = Math.max(1, w * k); cv.height = Math.max(1, h * k); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
      const out = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', q));
      if (out.size < 17e4 || m < 300) return out;
    }
  } finally { URL.revokeObjectURL(url); }
}
const putImage = async blob => { const small = await shrink(blob); return assets ? (await assets.upload(small)).id : putMedia(small); };
/** p:파일|출처 는 기본 제공 단어장의 사진(pics/), m: 은 직접 넣은 그림 */
const imgTag = (ref, cls = 'pic') => !ref ? '' : /^p:/.test(ref) ? `<img class="${cls}" alt="${T`카드 그림`}" src="pics/${esc(ref.slice(2).split('|')[0])}"><small class="credit">${esc(ref.split('|')[1] || '')}</small>` : /^m:/.test(ref) ? `<img class="${cls}" alt="${T`카드 그림`}" data-mid="${esc(ref)}"${media.has(ref) ? ` src="${esc(media.get(ref))}"` : ''}>` : `<img class="${cls}" alt="${T`카드 그림`}" src="${esc(/^data:image\//.test(ref) ? ref : '/_blob/' + encodeURIComponent(ref))}">`;
const fillPics = () => app.querySelectorAll('[data-mid]:not([src])').forEach(async e => { const v = await getMedia(e.dataset.mid); if (v) e.src = v; });

const DEF = { keep: .9, day: 20, speed: 1, view: 'all', mode: 'auto', voices: {} };
const conf = () => ({ ...DEF, ...docs.get('set') });
/** 발음을 들려줄 때. now: 단어가 나오자마자, answer: 답을 볼 때, tap: 누를 때만 */
const when = () => { const c = conf(); return c.voice || (c.auto === false ? 'tap' : 'now'); };
const setConf = o => save('set', { ...docs.get('set'), ...o, m: Date.now() });
const saveDeck = d => { d.m = Date.now(); decks.set(d.id, d); save('d-' + d.id, d); return d; };
const chunkOf = id => 'k-' + id.split('.')[0];
let chunk = null;
function addCard(c) {
  const full = k => { const d = docs.get(k); return !d || Object.keys(d.cards).length >= 60 || JSON.stringify(d).length > 9e4; };
  if (!chunk || full(chunk)) {
    chunk = [...docs.keys()].find(k => k.startsWith('k-' + dev) && !full(k)) || 'k-' + dev + uid();
    if (!docs.has(chunk)) docs.set(chunk, { cards: {} });
  }
  // 한꺼번에 넣으면 같은 순간에 만든 번호가 드물게 겹쳐 앞 카드를 덮어쓴다. 겹치면 다시 뽑는다.
  do c.id = chunk.slice(2) + '.' + uid(); while (cards.has(c.id));
  c.c = c.c || Date.now();
  return saveCard(c);
}
function saveCard(c) {
  c.m = Date.now();
  const k = chunkOf(c.id), d = docs.get(k) || { cards: {} };
  d.cards[c.id] = c;
  c.del ? cards.delete(c.id) : cards.set(c.id, c);
  save(k, d);
  return c;
}
/** 지우고, 되돌릴 수 있는 함수를 돌려준다. */
function removeCards(list) {
  const old = list.map(c => structuredClone(c));
  for (const c of list) saveCard({ id: c.id, del: 1 });
  return () => old.forEach(saveCard);
}

/* 하루 기록 */
function log(change, t = Date.now()) {
  const day = C.dayKey(t), key = 's-' + dev + '-' + day.slice(0, 7), d = docs.get(key) || { days: {} };
  const o = d.days[day] = d.days[day] || {};
  for (const k in change) o[k] = (o[k] || 0) + change[k];
  d.m = Date.now();
  save(key, d);
}
function days() {
  const out = {};
  for (const [k, d] of docs) if (k[0] === 's' && k !== 'set') for (const day in d.days) {
    const o = out[day] = out[day] || {};
    for (const f in d.days[day]) o[f] = (o[f] || 0) + d.days[day][f];
  }
  return out;
}

/* ================= 단어장 셈 ================= */
const deckOf = id => decks.get(id);
const sorted = () => [...decks.values()].sort((a, b) => a.name.localeCompare(b.name, T.lang, { numeric: true }));
/** '토익::1일차'는 '토익'에 딸린다. */
/** 내 단어장 화면의 순서. 고르는 칸에서는 언제나 이름순이다. 단어장 번호의 앞 여덟 자가 만든 시각이다. */
const made = d => parseInt(String(d.id).slice(0, 8), 36) || 0;
function shelf() {
  const by = conf().sort, at = local._open || {}, ds = sorted();
  return by === 'made' ? ds.sort((a, b) => made(b) - made(a)) : by === 'recent' ? ds.sort((a, b) => (at[b.id] || 0) - (at[a.id] || 0)) : ds;
}
/** 단어장에 off(일시정지)나 arc(보관)가 적혀 있으면 오늘 볼 카드, 묶음 학습, 위젯에서 모두 빠진다. 보관한 것은 보관함에서만 보인다. 외운 기록은 그대로 둔다. */
const filed = d => !!(d && d.arc), rests = d => !!(d && (d.off || d.arc)), idle = c => rests(decks.get(c.d));
const family = d => new Set([...decks.values()].filter(x => x === d || x.name.startsWith(d.name + '::')).map(x => x.id));
const inDeck = d => { const f = family(d); return [...cards.values()].filter(c => f.has(c.d)); };
const mainLang = l => (l || '').split('-')[0];
/** 외울 말이 아닌 단어장(용어 등)에 적어 두는 언어: 뜻을 쓰는 말 */
const HOME = LOCALE;
const terms = l => T.lang !== 'en' && l === HOME[T.ui];
const LNAME = l => l === T.lang && l !== 'en' ? T`${LANGS[HOME[T.ui]].replace(/ ?[(（].*/, '')}·용어` : l ? (LANGS[Object.keys(LANGS).find(k => mainLang(k) === l)] || l).replace(/ ?[(（].*/, '') : T`정하지 않음`;
const useOf = d => d.use || (LETTERS.test(d.pk || '') ? 'abc' : C.guessUse(d.name));
/** 화면(V)이 보여 주는 카드: 단어장 하나, 또는 언어·목적·분류로 모은 것 */
function pool(v = V) {
  if (v.n === 'deck') { const d = decks.get(v.id); return inDeck(d).filter(c => !shut().has(c.id) && (filed(d) || !filed(decks.get(c.d)))); }
  const home = v.id && decks.has(v.id) ? family(decks.get(v.id)) : null, by = v.by;
  if (!by) return live();
  return live().filter(c => { const d = decks.get(c.d); return d && (!home || home.has(c.d)) && (by === 'lang' ? mainLang(d.lang) === v.v : by === 'use' ? useOf(d) === v.v : v.v ? (c.t || []).includes(v.v) : !(c.t || []).length); });
}
const groupName = (by, v) => by === 'lang' ? LNAME(v) : by === 'use' ? USES[v] || T`정하지 않음` : v || T`분류 없음`;
function tagCount(list) { const o = {}; for (const c of list) for (const t of c.t || []) o[t] = (o[t] || 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], T.lang)); }
function tally(list = live()) {
  const p = C.plan(list, deckOf, Date.now(), [...cards.values()]), by = {};
  for (const k of ['learn', 'review', 'fresh']) for (const { c } of p[k]) { const o = by[c.d] = by[c.d] || { learn: 0, review: 0, fresh: 0 }; o[k]++; }
  return { p, by };
}
const sum = p => p.learn.length + p.review.length + p.fresh.length;

/* ================= 발음 ================= */
const synth = window.speechSynthesis;
let claudeTts = null, voices = [];
if (synth) { const load = () => { voices = synth.getVoices() || []; }; load(); synth.addEventListener ? synth.addEventListener('voiceschanged', load) : synth.onvoiceschanged = load; }
const tag = l => l.replace('_', '-').toLowerCase();
/** 아이폰은 같은 목소리를 두 번 알려 줄 때가 있다. 이름과 지역이 같으면 기기가 먼저 준 하나만 목록에 보인다. */
const sameVoice = (a, b) => a.name === b.name && tag(a.lang) === tag(b.lang);
const voicesFor = lang => voices.filter(v => tag(v.lang).split('-')[0] === tag(lang).split('-')[0])
  .sort((a, b) => score(b, lang) - score(a, lang)).filter((v, i, a) => a.findIndex(x => sameVoice(x, v)) === i);
/** 설정에 적힌 목소리를 지금 목록에서 찾는다. 겹쳐서 뺀 쪽을 골라 두었으면 남긴 쪽으로 잇는다. */
const pickedVoice = (list, id) => { const v = id && voices.find(x => x.voiceURI === id); return v && list.find(x => sameVoice(x, v)); };
const CLAUDE_VOICES = ['airy', 'buttery', 'glassy', 'rounded'];
const score = (v, lang) => (tag(v.lang) === tag(lang) ? 4 : 0) + (/premium|enhanced|natural|neural|고품질|프리미엄|향상/i.test(v.name) ? 3 : 0) + (/google|siri/i.test(v.name) ? 1 : 0) - (/eloquence|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i.test(v.name) ? 5 : 0);
const canSay = () => !!(synth || claudeTts);
let utter = null;
const player = new Audio();
/** 카드에 넣은 소리가 있으면 그것을, 없으면 글을 읽는다. */
const LETTERS = /^(kana|hangul|fr-abc)/;
/** 소리 내어 읽을 글. 글자 하나만 읽히면 이름(기역, 악상 에귀)을 말하는 것은 소리가 드러나는 말로 바꾼다. */
/** 글자 묶음과 소리가 같은 프랑스어 낱말. 묶음만 읽히면 기기가 글자 이름을 부르므로, 그 소리 하나로 된 말을 읽힌다. */
const FR_AS = { an: 'an', in: 'hein', on: 'on', ou: 'ou', oi: 'oie', ai: 'haie', au: 'au', eau: 'eau', eu: 'eux', é: 'et', è: 'haie', ê: 'haie', ç: 'ça', qu: 'que' };
function voiced(pk, f, e) {
  if (pk === 'fr-abc' && !/^[A-Z]$/.test(f)) return FR_AS[f] || e || f;
  const i = pk === 'hangul' ? 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.indexOf(f) : -1, j = pk === 'hangul' ? 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.indexOf(f) : -1;
  return i >= 0 ? String.fromCharCode(0xac00 + i * 588) : j >= 0 ? String.fromCharCode(0xac00 + 11 * 588 + j * 28) : f;
}
const twice = c => (decks.get(c.d) || {}).pk === 'fr-abc' && !!FR_AS[c.f];
const spoken = c => voiced((decks.get(c.d) || {}).pk, c.f, (C.examples(c)[0] || [''])[0]);
function sayCard(c) {
  if (!c.snd) return say(spoken(c), langOf(c), '', twice(c));
  hush();
  const mine = utter = {};
  const play = v => {
    if (utter !== mine) return;
    if (!v) return say(spoken(c), langOf(c), '', twice(c));
    player.src = v; player.playbackRate = conf().speed;
    player.play().catch(() => { if (utter === mine) say(spoken(c), langOf(c), '', twice(c)); });
  };
  media.has(c.snd) ? play(media.get(c.snd)) : getMedia(c.snd).then(play);
}
const readable = s => C.bare(s).replace(/\\\(.*?\\\)|\$\$.*?\$\$/g, '').replace(/\([^)]*\)/g, ' ').replace(/[~*_/]/g, ' ').trim();
const TINY = /^(.|.[ゃゅょャュョ])$/u;
/** then: 한 글자를 읽은 뒤 이어서 읽을 예시 단어. two: 길이와 상관없이 두 번 읽는다 */
function say(text, lang, then, two) {
  text = readable(text || '');
  if (!text) return;
  const cf = conf(), list = voicesFor(lang), pick = cf.voices[lang];
  // 한 글자는 소리가 짧아 기기가 앞을 잘라 먹으면 들리지 않는다. 조금 느리게 두 번 읽는다.
  let rate = cf.speed;
  if (two || TINY.test(text)) { const gap = /[ぁ-ヿ㐀-鿿]/.test(text) ? '。' : /[가-힣]/.test(text) ? '. ' : ', '; text = [text, text, ...(then && readable(then) !== text ? [readable(then)] : [])].join(gap); rate = Math.max(.6, rate * .8); }
  const claude = () => claudeTts && claudeTts.speak(text.slice(0, 1900), { ...(/^claude:/.test(pick) ? { voice: pick.slice(7) } : {}), rate: Math.min(1.5, Math.max(.7, rate)), language: lang.split('-')[0] }).catch(() => {});
  if (/^claude/.test(pick) && claudeTts || !synth) return claude();
  // 고른 목소리 그대로 읽고, 소리가 시작되지 않으면 이름이 같은 것, 다른 목소리, 기기 기본, Claude 순으로 넘어간다.
  const mine = voices.find(v => v.voiceURI === pick), all = voices.filter(v => tag(v.lang) === tag(lang));
  const order = [...new Set([mine, ...(mine ? all.filter(v => sameVoice(v, mine)) : []), ...list, ...all])].filter(v => v && !mute.has(v.voiceURI)).slice(0, 3);
  const job = utter = {}; let n = 0;
  const next = () => {
    if (utter !== job) return;
    if (n > order.length) { stopTalk(); utter = null; if (claudeTts) return claude(); if (Date.now() - toldAt > 30000) { toldAt = Date.now(); toast(T`소리가 나지 않습니다. 무음 모드와 음량을 확인해 주세요.`); } return; }
    const v = order[n++], u = job.u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = rate; if (v) u.voice = v;
    let begun = false;
    const fail = () => { if (utter !== job || job.u !== u || begun) return; begun = true; if (v) mute.add(v.voiceURI); stopTalk(); next(); };
    u.onstart = () => { begun = true; if (v) mute.delete(v.voiceURI); };
    u.onerror = e => { const why = e && e.error; if (why === 'not-allowed') { if (utter === job) utter = null; } else if (!/interrupted|canceled/.test(why)) fail(); };
    setTimeout(fail, 1800);
    // 멈추자마자 다시 읽히면 소리가 잘리거나 시작되지 않는 기기가 있어 조금 띄운다.
    const go = () => { if (utter !== job || job.u !== u) return; if (synth.paused) synth.resume(); synth.speak(u); }, wait = 80 - (Date.now() - cutAt);
    wait > 0 ? setTimeout(go, wait) : go();
  };
  // 휴대폰이 무음 모드여도 발음은 들리게 한다 (지원하는 기기만).
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 지원하지 않음 */ }
  stopTalk(); next();
}
/** 소리가 시작되지 않은 목소리. 다음부터 건너뛴다 */
const mute = new Set();
let cutAt = 0, toldAt = 0;
const stopTalk = () => { if (synth && (synth.speaking || synth.pending)) { synth.cancel(); cutAt = Date.now(); } };
const hush = () => { utter = null; player.pause(); stopTalk(); if (claudeTts) try { claudeTts.stop(); } catch (e) { /* 이미 멈춤 */ } };
const langOf = (c, text) => { const d = decks.get(c.d); if (d && d.lang) return d.lang; const l = C.guessLang([text || c.f], [c]); return l === 'zh-CN' && !C.hanLang([c]) ? C.hanLang(d ? inDeck(d) : []) || l : l; };

/** 외국어가 아니라 용어나 시험 내용을 외우는 카드인가 */
/** 한국어를 외국어로 배우는 단어장인가. 한국어 화면에서도 용어가 아니라 말로 다룬다. */
const abroad = d => /^(hangul|ko-)/.test((d || {}).pk || '');
const isTerm = c => !!c.j || terms(langOf(c)) && !abroad(decks.get(c.d));
/** 핵심 내용을 보고 이름을 맞힐 수 있는 카드인가. 질문을 적은 카드는 빼고, 이름이 내용보다 짧아야 한다. */
const nameable = c => { const f = C.bare(c.f); return isTerm(c) && f.length <= 25 && !/[?？]\s*$/.test(f) && C.bare(c.b || '').length > f.length * 1.5; };
const KEYED = /\*\*.+?\*\*/;

/* ================= 글 그리기 ================= */
const MATH = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$/g;
const rich = s => {
  let out = '', at = 0;
  const text = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  s = String(s || '');
  for (const m of s.matchAll(MATH)) { out += text(s.slice(at, m.index)) + `<span data-m="${esc(m[1] || m[2] || m[3])}">${esc(m[0])}</span>`; at = m.index + m[0].length; }
  return out + text(s.slice(at));
};
function clozeHtml(s, u, show) {
  let out = '', at = 0;
  for (const m of s.matchAll(C.CLOZE)) {
    out += rich(s.slice(at, m.index)); at = m.index + m[0].length;
    out += 'c' + m[1] !== u ? rich(m[2]) : show ? `<span class="gapb">${rich(m[2])}</span>` : `<span class="blank">${esc(m[3] || ' ')}&nbsp;</span>`;
  }
  return out + rich(s.slice(at));
}
/** 예문 한 줄. 외우는 단어는 굵은 파란 글자로 */
const lineOf = (e, c, l) => C.marks(e, c, l).map(([t, on]) => on ? `<b class="hit">${esc(t)}</b>` : rich(t)).join('');
/** 읽는 법: 가나와 병음을 한글이나 로마자로. 설정에 따라 원래 표기를 보이거나 숨긴다. */
/** 일본어 한자를 보이는 방법: kana 히라가나로, ruby 한자 위에 히라가나, kanji 한자만. 알아서(auto)는 외운 정도에 따라 차례로 바뀐다. */
const kjSet = () => conf().kj || (T.lang === 'zh' ? 'ruby' : 'auto'), isJa = c => T.lang !== 'ja' && String(langOf(c)).slice(0, 2) === 'ja';
function kjOf(c, u) {
  if (!isJa(c)) return ''; const m = kjSet(); if (m !== 'auto') return m;
  const s = (c.s || {})[u[0] === 'v' ? 'f' : u]; return !s || s.st !== 2 ? 'kana' : s.s < 21 ? 'ruby' : 'kanji';
}
/** 맞춘 마디를 그린다. on(글자 자리)이 참인 마디는 외우는 단어라 굵게 */
const rubyHtml = (segs, on = () => false) => { let at = 0; return segs.map(([t, r]) => { const h = r ? `<ruby>${esc(t)}<rt>${esc(r)}</rt></ruby>` : esc(t), o = on(at, at + t.length); at += t.length; return o ? `<b class="hit">${h}</b>` : h; }).join(''); };
/** 예문 한 줄. 읽는 법과 맞지 않는 예문은 적힌 그대로 둔다. */
function exLine(e, rd, c, l, m) {
  const mk = m && m !== 'kanji' && C.ruby(e, rd, C.bare(c.f), c.p); if (!mk) return lineOf(e, c, l);
  const hits = []; let n = 0; for (const [t, on] of C.marks(e, c, l)) { if (on) hits.push([n, n + t.length]); n += t.length; }
  // 가나 마디 안에서 강조가 끝나면 거기서 자른다
  const segs = []; n = 0;
  for (const [t, r, a, b] of mk) {
    const cuts = r || read0(rd, a, b).length !== t.length ? [] : [...new Set(hits.flat())].filter(x => x > n && x < n + t.length).sort((x, y) => x - y); let i = 0;
    for (const x of [...cuts.map(x => x - n), t.length]) { segs.push([t.slice(i, x), r, r || !cuts.length ? a : read0(rd, a, b)[i], r || !cuts.length ? b : read0(rd, a, b)[x - 1] + 1]); i = x; }
    n += t.length;
  }
  const on = (a, b) => hits.some(([x, y]) => x < b && y > a); if (m === 'ruby') return rubyHtml(segs, on);
  let out = '', last = 0, at = 0; for (const [t, , a, b] of segs) { const h = on(at, at + t.length); out += esc(rd.slice(last, a)) + (h ? `<b class="hit">${esc(rd.slice(a, b))}</b>` : esc(rd.slice(a, b))); last = b; at += t.length; }
  return out + esc(rd.slice(last));
}
/** 읽는 법의 a~b에서 띄어쓰기를 뺀 글자들의 자리 */
const read0 = (rd, a, b) => Array.from({ length: b - a }, (_, i) => a + i).filter(i => /\S/.test(rd[i]));
/** 함께 쓰는 말과 도움말 속 일본어에 읽는 법을 단다. 뜻이 섞인 글이라 packs/yomi.txt에 있는 말만 단다. */
let yomiRx = null;
function yomi(v, c) {
  if (!isJa(c) || kjSet() === 'kanji' || !(decks.get(c.d) || {}).pk) return rich(v);
  yomiRx = yomiRx || new RegExp('(' + Object.keys(YOMI).sort((a, b) => b.length - a.length).join('|') + ')(?![（(][ぁ-ん])');
  return String(v).split(yomiRx).map((t, i) => i % 2 ? rubyHtml(C.ruby(t, YOMI[t].replace(/\|/g, '')) || [[t, '']]) : rich(t)).join('');
}
const formHtml = (c, f) => { const k = isJa(c) && kjSet() !== 'kanji' && C.formKana(c, f), s = k && C.ruby(f, k); return s ? rubyHtml(s) : esc(f); };
/** 답에 보이는 한자 풀이: 한자마다 뜻과 이 단어에서 나는 소리. 한 글자씩 나눌 수 없는 말은 묶어서 보인다. */
function kanjiBox(c) {
  const segs = isJa(c) && C.ruby(C.bare(c.f), c.p); if (!segs) return '';
  const say = k => T.lang === 'zh' ? '' : (KANJI[k] || [])[T.lang === 'ko' ? 0 : 1] || '';
  const chip = (k, r) => `<span><small lang="ja">${esc(r)}</small><b lang="ja">${esc(k)}</b><small>${[...k].map(say).filter(Boolean).map(esc).join(' · ')}</small></span>`;
  const out = segs.filter(s => /[㐀-鿿]/.test(s[0]) && s[1]).map(([t, r]) => { const w = (YOMI[t] || '').split('|'); return w.length > 1 && w.length === t.length ? [...t].map((k, i) => chip(k, w[i])).join('') : chip(t, r); }).join('');
  return out && `<div><dt>${T`한자`}</dt><dd class="forms kj">${out}</dd></div>`;
}
/** 듣기 문제에서 스피커 위에 보이는 소리. 화면 언어의 글자로 적는다. 글자 카드는 이름과 소리가 뜻 칸에 있다. */
const heard = c => conf().hear === 'off' ? '' : (!isKana(c) || String(langOf(c)).startsWith('ja')) && C.sound(c, langOf(c), T.lang) || (isKana(c) ? C.bare(c.b || '').split('\n')[0].slice(0, 40) : '');
const hearRow = () => setSel(T`듣기 문제에 읽는 법`, 'data-s="hear" id="k-hear"', [['on', T`보이기`], ['off', T`숨기기`]], conf().hear || 'on');
const readAs = (t, l) => { const m = conf().read || 'own'; return !t || m === 'none' ? '' : m === 'org' ? t : C.reading(t, l, T.lang) || t; };
/** 용어 카드의 핵심 내용. hide: 이름을 가림, gap: 굵은 말을 빈칸으로 */
function points(c, hide, gap) {
  let b = c.b || '';
  if (hide) for (const n of [C.bare(c.f), ...C.bare(c.f).split(/\s+/).filter(w => w.length > 2)]) b = b.split(n).join('○○');
  const one = t => gap ? rich(t).replace(/<b>(.+?)<\/b>/g, (_, w) => `<button class="peek" data-a="peek">${w}</button>`) : rich(t), L = b.split('\n').filter(Boolean);
  return L.length > 1 ? `<ul class="pts">${L.map(t => `<li>${one(t)}</li>`).join('')}</ul>` : `<div class="mean${C.bare(b).length > 60 ? ' long' : ''}">${one(b)}</div>`;
}
const scripts = {};
const loadJs = src => scripts[src] = scripts[src] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; no(oops(T`필요한 파일을 받지 못했습니다. 인터넷 연결을 확인해 주세요.`)); }; document.head.append(s); });
async function math() {
  const list = app.querySelectorAll('[data-m]');
  if (!list.length) return;
  const at = native ? 'offline/katex/katex.min.' : 'https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.';
  if (!$('#katex')) document.head.insertAdjacentHTML('beforeend', `<link id="katex" rel="stylesheet" href="${at}css">`);
  try { await loadJs(at + 'js'); list.forEach(e => e.isConnected && katex.render(e.dataset.m, e, { throwOnError: false })); } catch (e) { /* 적은 그대로 보인다 */ }
}
const lang2 = l => `lang="${esc(l.split('-')[0])}"`;

/* ================= 화면 ================= */
let V = { n: 'home' };
const stack = [];
let TABS; onLang(() => { TABS = [['home', 'cards', T`단어장`], ['find', 'find', T`찾기`], ['stats', 'stats', T`통계`], ['add', 'plus', T`추가`]]; });
const screens = {};
/** 고른 언어, 없으면 휴대폰(시스템) 언어 */
const uiLang = () => { const u = conf().ui; if (T.langs[u]) return u; for (const l of navigator.languages || [navigator.language || '']) { const s = l.toLowerCase(), k = /^zh.*(hant|tw|hk|mo)/.test(s) ? 'hant' : s.split('-')[0]; if (T.langs[k]) return k; } return 'en'; };
function useLang() { const l = uiLang(); if (l === T.ui && document.documentElement.lang === LOCALE[l]) return; T.set(l); document.documentElement.lang = LOCALE[l]; document.title = T`나의 단어장`; }
const calm = () => { if (!onUndo) toastEl.hidden = true; };
function go(n, o) { calm(); if (sheet.open) sheet.close(); stack.push(V); V = { n, ...o }; render(true); if (n === 'deck') { putLocal('_open', { ...local._open, [o.id]: Date.now() }); hello(o.id); } }
function back() { leave(); V = stack.pop() || { n: 'home' }; if (V.id && V.n === 'deck' && !decks.has(V.id)) return back(); render(true, V.y); }
function tab(n) { calm(); leave(1); stack.length = 0; V = { n }; render(true); }
function render(fresh, y) {
  useLang();
  const keep = fresh ? 0 : scrollY;
  app.innerHTML = screens[V.n]();
  const inside = V.n === 'deck' || V.n === 'group';
  nav.hidden = V.n === 'deck' && filed(decks.get(V.id)) || !inside && !TABS.some(t => t[0] === V.n) || !!V.sel;
  const tabs = TABS.map(([n, i, l]) => `<button type="button" data-a="tab" data-v="${n}" aria-pressed="${V.n === n}"${n === 'add' ? ' class="add"' : ''}>${ic(i)}${l}</button>`);
  // 단어장 안에서는 같은 크기의 학습과 추가를 가운데에 나란히 둔다. 묶음은 여러 단어장에 걸칠 수 있어 학습만 둔다.
  nav.innerHTML = inside ? `<div class="ui-pill learn"><button type="button" data-a="learnMenu"${pool().some(c => !idle(c)) ? '' : ' disabled'}>${ic('cards')}${T`학습`}</button></div>${V.n === 'deck' && !shut().has(V.id) ? `<div class="ui-pill"><button type="button" class="add" data-a="addMenu">${ic('plus')}${T`추가`}</button></div>` : ''}` : `<div class="ui-pill">${tabs.slice(0, -1).join('')}</div><div class="ui-pill">${tabs[tabs.length - 1]}</div>`; nav.setAttribute('aria-label', T`메뉴`);
  scrollTo(0, y || keep);
  math(); fillPics(); adSpot();
}
addEventListener('scroll', () => { V.y = scrollY; }, { passive: true });
const head = (t, right = '') => `<div class="bar"><span><button class="ico" data-a="back" aria-label="${T`뒤로`}">${ic('back')}</button></span><b>${esc(t)}</b><span>${right}</span></div>`;
const row = (a, t, o = {}) => `<li><button class="row ${o.cls || ''}${o.sw != null || o.icon && V.n !== 'add' ? ' cmd' : ''}" data-a="${a}" ${o.data || ''}${o.off ? ' disabled' : ''}${o.sw != null ? ` role="switch" aria-checked="${!!o.sw}"` : ''}>${o.lead || (o.icon ? ic(o.icon) : '')}<span class="in"><span class="t"><b>${t}</b>${o.note ? `<small>${o.note}</small>` : ''}</span>${o.sw != null ? '<i class="sw"></i>' : `<span class="v num">${o.v ?? ''}${o.next === false ? '' : ic('next')}</span>`}</span></button></li>`;
const list = rows => `<ul class="list">${rows.filter(Boolean).join('')}</ul>`;
const seg = (a, cur, opts, label) => `<div class="ui-seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v == cur}">${l}</button>`).join('')}</div>`;
const field = (k, label, o = {}) => `<label class="ui-label">${label}${o.area ? `<textarea class="ui-input" data-k="${k}" id="k-${k}" rows="${o.area}" placeholder="${esc(o.ph || '')}">${esc(V[k])}</textarea>` : `<input class="ui-input" data-k="${k}" id="k-${k}" value="${esc(V[k])}" placeholder="${esc(o.ph || '')}" ${o.at || ''}>`}</label>`;
const choose = (k, label, opts, at = '') => `<label class="ui-label">${label}<select class="ui-input" data-k="${k}" id="k-${k}" ${at}>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(V[k]) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
const useOpts = first => [['', first], ...Object.entries(USES).filter(u => u[0] !== 'abc')];
const langOpts = first => [['', first], ...Object.entries(LANGS)];

const homeTop = () => `<div class="ui-top"><h1 class="ui-title">${T`단어장`}</h1><button type="button" class="ui-set" id="ui-set" data-a="settings">${ic('gear')}${T`설정`}</button></div>`;
const SORTS = () => [['recent', T`최근 누른 순`], ['name', T`이름순`], ['made', T`저장순`]];
screens.home = () => {
  if (!decks.size) return `${homeTop()}
  <div class="empty"><svg class="pic" viewBox="0 0 190 150" aria-hidden="true"><rect x="52" y="14" width="108" height="78" rx="12" transform="rotate(9 106 53)"/><rect x="36" y="30" width="116" height="84" rx="12" transform="rotate(-5 94 72)" fill="var(--bg)"/><path d="M66 66l56-5M74 82l38-3.400"/></svg>
  <h2>${T`첫 단어장을 만들어 보세요`}</h2><p>${T`외운 카드는 잊을 때쯤 다시 보여 드립니다.`}</p><div class="acts"><button class="ui-main" data-a="ai">${ic('spark')}${T`AI로 만들기`}</button><button class="ui-soft" data-a="packs">${ic('cards')}${T`기본 제공 단어장`}</button><button class="ui-soft" data-a="pickFile">${ic('file')}${T`파일 가져오기`}</button><button class="ui-link" data-a="sample">${T`예시 단어장 넣어 보기`}</button></div></div>`;
  const { p } = tally(), n = sum(p), ds = days(), today = ds[C.dayKey(Date.now())] || {}, cf = conf();
  return `${homeTop()}
  <section class="today">${n ? `<p>${T`모든 단어장에서 오늘 볼 카드`}</p><strong class="num">${num(n)}</strong><p>${T`새 카드 ${num(p.fresh.length)} · 복습 ${num(p.review.length + p.learn.length)}`}${today.n ? ` · ${T`오늘 ${num(today.n)}번 외움`}` : ''}</p>${seg('mode', cf.mode, MODES, T`외우는 방법`)}<div class="acts"><button class="ui-main" data-a="study">${ic('cards')}${T`학습하기`}</button></div>`
    : `<p>${cards.size ? T`오늘 볼 카드를 다 봤어요` : T`아직 카드가 없어요`}</p><p>${today.n ? `${T`오늘 ${num(today.n)}번 외웠습니다.`} ` : ''}${cards.size ? nextDue() : T`아래 추가에서 카드를 넣어 주세요.`}</p>`}</section>
  <div class="h2row"><h2>${T`내 단어장`}</h2>${cf.view === 'tag' ? '' : `<label class="sorter"><span class="pickv">${SORTS().find(x => x[0] === (cf.sort || 'name'))[1]}</span><select data-s="sort" id="k-sort" aria-label="${T`정렬`}">${SORTS().map(([v, l]) => `<option value="${v}"${v === (cf.sort || 'name') ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`}</div>${seg('view', cf.view, [['all', T`전체`], ['lang', T`언어별`], ['use', T`목적별`], ['tag', T`분류별`]], T`나눠 보기`)}<div class="view ${cf.view}">${sections()}</div>${away().length ? '<div style="height:20px"></div>' + list([row('arch', T`보관함`, { icon: 'box', v: num(away().length) })]) : ''}`;
};
const away = () => shelf().filter(filed);
screens.arch = () => head('') + `<h1 class="ui-title">${T`보관함`}</h1><p class="ui-sub">${T`학습을 멈춰 둔 단어장입니다. 외운 기록은 그대로 있습니다.`}</p>${deckRows(away(), true)}`;
/** 단어장에 작게 적는 마지막 학습날 */
function lastDay(t) {
  if (!t) return T`학습 기록 없음`; const s = C.dayStart(); if (t >= s) return T`오늘 학습함`; if (t >= shift(s, -1)) return T`어제 학습함`;
  const d = new Date(t); return T`마지막 학습 ${d.toLocaleDateString(LOCALE[T.ui], s - t < 330 * C.DAY ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'numeric', day: 'numeric' })}`;
}
/** 단어장마다 {t: 모두, a: 새 카드, w: 복습}. 딸린 단어장까지 더한다. */
function counts() {
  const { by } = tally(), all = {};
  for (const c of cards.values()) { const x = all[c.d] = all[c.d] || { t: 0, m: 0, l: 0 }; x.t++; for (const k in c.s || {}) x.l = Math.max(x.l, c.s[k].lr || 0); if (Object.keys(c.s || {}).length) x.m++; }
  return d => { const o = { t: 0, a: 0, w: 0, m: 0, l: 0 }; for (const id of family(d)) { if (!filed(d) && filed(decks.get(id))) continue; const x = by[id] || { fresh: 0, review: 0, learn: 0 }; o.a += x.fresh; o.w += x.review + x.learn; if (all[id]) { o.t += all[id].t; o.m += all[id].m; o.l = Math.max(o.l, all[id].l); } } return o; };
}
const amount = o => `${T`${num(o.t)}장`}${o.a ? ` · ${T`오늘 새 카드 ${num(o.a)}`}` : ''}${o.w ? ` · ${T`복습 ${num(o.w)}`}` : ''}`;
function deckRows(ds, tree) {
  const of = counts();
  return `<ul class="decks">${ds.map(d => {
    const o = of(d), path = d.name.split('::'), full = path.pop(), top = path.join(' › ') || tree && d.lang && (abroad(d) ? LANGS[d.lang] : LNAME(mainLang(d.lang))) || '';
    // 위에 언어를 적었으면 '일본어 히라가나'에서 앞말을 되풀이하지 않는다. 괄호 안은 한 덩어리로 줄을 바꾼다.
    const name = LETTERS.test(d.pk || '') && top && full.startsWith(top + ' ') ? full.slice(top.length + 1) : full;
    return `<li><button data-a="deck" data-v="${d.id}"${rests(d) ? ' class="off"' : ''} aria-label="${esc(d.name.replace(/::/g, ' › '))}, ${amount(o)}, ${d.off ? T`일시정지` + ', ' : ''}${lastDay(o.l)}">${top ? `<small>${esc(top)}</small>` : ''}<b>${esc(name).replace(/[(（][^)）]{1,14}[)）]/g, '<i>$&</i>')}</b><span class="meter"><i style="width:${o.t ? o.m / o.t * 100 : 0}%"></i></span><span class="num"><i>${T`${num(o.t)}장`}</i>${shut().has(d.id) ? `<em>${ic('lock')}${T`잠김`}</em>` : d.off && !d.arc ? `<em>${ic('pause')}${T`일시정지`}</em>` : o.a + o.w ? `<em>${T`오늘 ${num(o.a + o.w)}`}</em>` : ''}</span><span class="last num">${lastDay(o.l)}</span></button></li>`;
  }).join('')}</ul>`;
}
function sections() {
  const by = conf().view, ds = shelf().filter(d => !filed(d));
  if (by === 'all') return deckRows(ds, true);
  if (by === 'tag') {
    const tags = tagCount(live()), none = live().filter(c => !(c.t || []).length).length;
    return list([...tags.map(([t, n]) => row('group', esc(t), { data: `data-by="tag" data-v="${esc(t)}"`, v: T`${num(n)}장` })), none ? row('group', T`분류 없음`, { data: 'data-by="tag" data-v=""', v: T`${num(none)}장` }) : '']);
  }
  const key = d => by === 'lang' ? mainLang(d.lang) : useOf(d), order = by === 'use' ? Object.keys(USES) : [...new Set(ds.map(key))].filter(Boolean).sort((a, b) => LNAME(a).localeCompare(LNAME(b), T.lang));
  return [...order, ''].map(k => {
    const mine = ds.filter(d => key(d) === k);
    return mine.length ? `<button class="sec" data-a="group" data-by="${by}" data-v="${k}"><h3>${groupName(by, k)}</h3><span class="num">${T`${num(pool({ by, v: k }).length)}장 모아 보기`}${ic('next')}</span></button>${deckRows(mine)}` : '';
  }).join('');
}
function nextDue() {
  let d = Infinity;
  for (const c of live()) if (!c.z && !idle(c)) for (const k in c.s || {}) d = Math.min(d, c.s[k].d);
  return d === Infinity ? '' : T`다음 복습은 ${d - Date.now() < 6e4 ? T`곧` : T`${C.gap(d - Date.now())} 뒤`}입니다.`;
}

let MODES; onLang(() => { MODES = [['auto', T`자동`], ['flip', T`뒤집기`], ['type', T`쓰기`], ['choice', T`고르기`], ['listen', T`듣기`], ['pron', T`읽기`]]; });
/** 용어·시험 단어장에는 듣기와 읽기 대신 빈칸이 있다. */
let MODES_T; onLang(() => { MODES_T = [['auto', T`자동`], ['flip', T`뒤집기`], ['choice', T`고르기`], ['gap', T`빈칸`], ['type', T`쓰기`]]; });
let SAY_T; onLang(() => { SAY_T = { auto: T`외운 정도에 맞는 문제를 냅니다. 처음은 뒤집기, 외우는 중은 고르기와 빈칸, 복습은 쓰기까지 섞습니다.`, flip: T`이름을 보고 내용을 떠올린 뒤 답을 확인합니다.`, choice: T`내용을 읽고 무엇에 대한 설명인지 네 개에서 고릅니다.`, gap: T`굵게 적은 핵심어를 가립니다. 떠올린 뒤 빈칸을 누르면 하나씩 보입니다.`, type: T`내용을 읽고 이름을 직접 씁니다.` }; });
const allTerm = list => list.length > 0 && list.every(isTerm);
const modeSeg = mine => { const t = allTerm(mine), cf = conf(), m = t ? cf.modeT || 'auto' : cf.mode; return [t ? seg('modeT', m, MODES_T, T`외우는 방법`) : seg('mode', m, MODES, T`외우는 방법`), (t ? SAY_T : MODE_SAY)[m]]; };
let MODE_SAY; onLang(() => { MODE_SAY = { auto: T`외운 정도에 맞는 문제를 냅니다. 처음은 뒤집기, 외우는 중은 고르기, 복습은 쓰기로 묻습니다.`, flip: T`단어를 보고 뜻을 떠올린 뒤 답을 확인합니다.`, type: T`뜻을 보고 단어를 직접 씁니다.`, choice: T`보기 네 개에서 답을 고릅니다.`, listen: T`발음만 듣고 단어와 뜻을 떠올립니다.`, pron: T`단어의 발음이나 발음에 맞는 단어를 고릅니다. 발음을 적은 카드만 묻습니다.` }; });
let WHEN; onLang(() => { WHEN = [['now', T`나오자마자`], ['answer', T`답 볼 때`], ['tap', T`누를 때만`]]; });
function studyBox(mine) {
  const { p } = tally(mine), rest = mine.filter(c => !c.z && !Object.keys(c.s || {}).length).length;
  return `<div class="three num"><div><b>${num(p.fresh.length)}</b><span>${T`오늘 새 카드`}</span></div><div><b>${num(p.learn.length)}</b><span>${T`외우는 중`}</span></div><div><b>${num(p.review.length)}</b><span>${T`오늘 복습`}</span></div></div>${rest > p.fresh.length ? `<p class="note" style="margin-block:-6px 18px">${T`아직 안 본 카드 ${num(rest)}장 가운데 오늘은 ${num(p.fresh.length)}장이 나옵니다. 하루 새 카드 수는 설정에서 바꿉니다.`.replace(/\. (?=\S)|。(?=\S)/, m => m.trim() + '<br>')}</p>` : ''}
  ${modeSeg(mine)[0]}<p class="note" style="margin-top:6px">${modeSeg(mine)[1].replace(/\. (?=\S)|。(?=\S)/, m => m.trim() + '<br>')}</p>
  ${V.n === 'deck' && mine.some(noMean) ? `<div class="acts"><button class="ui-main" data-a="fill" data-v="${V.id}">${ic('spark')}${T`뜻 없는 ${num(mine.filter(noMean).length)}장 AI로 채우기`}</button></div>` : ''}`;
}
const restBox = d => `<div class="ui-box upd"><p>${d.arc ? T`보관함에 있는 단어장입니다.` : T`학습을 일시정지했습니다.`}</p><p class="note">${T`오늘 볼 카드와 위젯에 나오지 않습니다. 외운 기록은 그대로입니다.`}</p><button class="ui-main" data-a="${d.arc ? 'keep' : 'rest'}" data-v="${d.id}">${d.arc ? T`보관함에서 꺼내기` : T`다시 학습하기`}</button></div>`;
screens.deck = () => {
  const d = decks.get(V.id), mine = pool(), tags = tagCount(mine), top = head('', `<button class="ui-set" data-a="deckMenu" aria-label="${T`단어장 설정`}">${ic('gear')}${T`설정`}</button>`) + `<h1 class="ui-title">${esc(d.name.split('::').pop())}</h1>`, off = inDeck(d).length - mine.length;
  if (shut().has(d.id) && !mine.length) return top + `<p class="ui-sub num">${T`${num(off)}장`}</p>` + wall(T`이 단어장은 잠겨 있습니다.`, d.pk ? T`카드와 외운 기록은 지워지지 않았습니다. 구매하면 그대로 열립니다.` : T`무료로는 먼저 만든 단어장 ${FREE.decks}개까지 열립니다. 카드와 외운 기록은 지워지지 않았고, 구매하면 그대로 열립니다.`, d.pk ? 'pack' : 'shop', d.pk || '');
  return top + `<p class="ui-sub num">${[T`${num(mine.length)}장`, LANGS[d.lang], USES[useOf(d)], d.rev ? T`뜻→단어도 묻기` : ''].filter(Boolean).join(' · ')}</p>${rests(d) ? restBox(d) : studyBox(mine)}
  ${tags.length && !filed(d) ? `<h2>${T`분류`}</h2><div class="chips wrap">${tags.slice(0, 24).map(([t, n]) => `<button data-a="group" data-by="tag" data-v="${esc(t)}" data-id="${d.id}">${esc(t)} <span class="num">${num(n)}</span></button>`).join('')}</div>` : ''}
  ${off ? wall(T`카드 ${num(off)}장이 잠겨 있습니다.`, T`무료로는 한 단어장에 ${FREE.cards}장까지 볼 수 있습니다. 나머지도 지워지지 않았고, 구매하면 그대로 열립니다.`) : ''}
  ${oldPack(d) && !filed(d) ? `<div class="ui-box upd"><p>${T`이 단어장에 새 내용이 있습니다.`}</p><p class="note">${T`예문, 쓰는 상황, 도움말을 더합니다. 외운 기록은 그대로입니다.`}</p><button class="ui-main" data-a="packUp" data-v="${d.id}">${T`새 내용 받기`}</button></div>` : ''}
  ${LETTERS.test(d.pk || '') ? '<div style="height:14px"></div>' + list([row('chart', T`글자표로 보기`, { icon: 'cards', data: `data-v="${d.id}"`, note: T`한눈에 보고, 누르면 소리가 납니다` }), row('intro', T`처음 배우는 분께`, { icon: 'info', data: `data-v="${d.pk}"`, note: T`어떤 글자이고 왜 필요한지` })]) : ''}
  ${mine.filter(c => c.j).length > 4 ? '<div style="height:14px"></div>' + list([row('years', T`연표로 보기`, { icon: 'stats', data: `data-v="${d.id}"`, note: T`시대와 연도 순서로 훑어봅니다` })]) : ''}
  <h2>${T`카드`}</h2>${mine.length ? list([...mine.sort((a, b) => b.c - a.c).slice(0, filed(d) ? V.show || 50 : 8).map(cardRow), filed(d) ? '' : row('findIn', T`카드 모두 보기`, { icon: 'find', data: `data-v="${d.id}"`, v: num(mine.length) })]) + (filed(d) && mine.length > (V.show || 50) ? `<button class="ui-soft" data-a="showMore">${T`더 보기`}</button>` : '') : `<p class="note">${T`아래 추가를 눌러 카드를 넣어 보세요.`}</p>`}`;
};
screens.group = () => {
  const mine = pool().sort((a, b) => b.c - a.c), d = V.id && decks.get(V.id), n = V.show || 50;
  const where = V.by === 'tag' && !d ? [...new Set(mine.map(c => c.d))].map(id => decks.get(id).name.split('::').pop()).slice(0, 4).join(', ') : d ? d.name.split('::').pop() : '';
  return head('') + `<h1 class="ui-title">${esc(groupName(V.by, V.v))}</h1><p class="ui-sub num">${T`${num(mine.length)}장`}${where ? ' · ' + esc(where) : ''}</p>${studyBox(mine)}<h2>${T`카드`}</h2>${list(mine.slice(0, n).map(cardRow))}${mine.length > n ? `<button class="ui-soft" data-a="showMore">${T`더 보기`}</button>` : ''}`;
};
function state(c) {
  if (c.z) return T`쉬는 중`;
  const s = Object.values(c.s || {});
  if (!s.length) return T`새 카드`;
  const d = Math.min(...s.map(x => x.d)) - Date.now();
  return d <= 0 ? T`볼 차례` : T`${C.gap(d)} 뒤`;
}
const cardRow = (c, why) => row(V.sel ? 'pick' : 'card', `<span ${lang2(langOf(c))}>${esc(C.bare(c.f).slice(0, 90))}${isJa(c) && kanaOnly(c) ? ` <small class="yo">${esc(c.p)}</small>` : ''}</span>`, { cls: c.z ? 'off' : '', data: `data-v="${c.id}"${V.sel ? ` aria-pressed="${V.sel.includes(c.id)}"` : ''}`, lead: V.sel ? `<span class="chk">${ic('check')}</span>` : '', note: esc([C.bare(isTerm(c) ? c.b.replace(/\n/g, ' · ') : c.b).slice(0, 90), times(c)].filter(Boolean).join(' · ')) + (typeof why === 'string' && why ? `<span class="why">${why}</span>` : ''), v: (c.fl ? '★ ' : '') + state(c), next: false });

/* ---------- 찾기 ---------- */
let FILTERS; onLang(() => { FILTERS = [['', T`전체`], ['due', T`오늘 볼 것`], ['new', T`새 카드`], ['hard', T`자주 틀림`], ['fl', T`별표`], ['z', T`쉬는 중`]]; });
/** 찾는 말이 단어, 발음, 활용형, 뜻, 분류에 있으면 0, 예문이나 메모처럼 딸린 글에만 있으면 1, 없으면 -1.
    메모에는 논문 제목이 들어 있어, 섞어 보여 주면 그 논문의 카드가 모두 나온다. */
const near = (c, q) => C.norm([c.f, c.p, c.v, c.b, ...(c.t || [])].join(' ')).includes(q) ? 0 : C.norm([c.e, c.x, c.k, c.y, c.h, c.w, c.n].join(' ')).includes(q) ? 1 : -1;
/** 딸린 글 가운데 찾는 말이 나온 곳. 이름과 앞뒤 글을 돌려준다. */
function whereIn(c, q) {
  for (const [name, text] of [[T`예문`, c.e], [T`예문`, c.x], [T`함께 쓰는 말`, c.k], [T`비슷한 말·반대말`, c.y], [T`도움말`, c.h], [T`쓰는 상황`, c.w], [T`메모`, c.n]]) for (const line of String(text || '').split('\n')) {
    if (!C.norm(line).includes(q)) continue;
    const s = C.bare(line), i = s.toLowerCase().indexOf(q); if (i < 0) return `${name}: ${esc(s.slice(0, 80))}`;
    const a = Math.max(0, i - 24), z = i + q.length;
    return `${name}: ${a ? '…' : ''}${esc(s.slice(a, i))}<b>${esc(s.slice(i, z))}</b>${esc(s.slice(z, z + 40))}${s.length > z + 40 ? '…' : ''}`;
  }
  return '';
}
function found() {
  const q = C.norm(V.q || ''), d = V.d && decks.get(V.d), f = d && family(d), end = C.dayStart() + C.DAY;
  return live().filter(c => {
    if (f && !f.has(c.d)) return false;
    if (V.tag && !(c.t || []).includes(V.tag)) return false;
    if (V.lang && mainLang(decks.get(c.d)?.lang) !== V.lang || V.use && useOf(decks.get(c.d) || { name: '' }) !== V.use) return false;
    const s = Object.values(c.s || {});
    if (V.f === 'due' && (c.z || !s.some(x => x.d < end))) return false;
    if (V.f === 'new' && (c.z || s.length)) return false;
    if (V.f === 'hard' && !s.some(x => x.l >= 3)) return false;
    if (V.f === 'fl' && !c.fl) return false;
    if (V.f === 'z' && !c.z) return false;
    return !q || near(c, q) >= 0;
  }).sort((a, b) => q && near(a, q) - near(b, q) || (V.f === 'hard' ? laps(b) - laps(a) : b.c - a.c));
}
const laps = c => Math.max(0, ...Object.values(c.s || {}).map(s => s.l));
screens.find = () => {
  const top = tagCount(live()).slice(0, 200).map(t => t[0]), langs = [...new Set([...decks.values()].map(d => mainLang(d.lang)).filter(Boolean))];
  V.d = V.d && decks.has(V.d) ? V.d : '';
  return `<div class="ui-top"><h1 class="ui-title">${T`찾기`}</h1><button class="text" data-a="select">${V.sel ? T`완료` : T`선택`}</button></div>
  <input class="ui-input" type="search" data-k="q" id="k-q" value="${esc(V.q)}" placeholder="${T`단어, 뜻, 예문, 분류`}" aria-label="${T`카드 찾기`}" enterkeyhint="search">
  <div class="tabs" role="group" aria-label="${T`걸러 보기`}">${FILTERS.map(([v, l]) => `<button data-a="filter" data-v="${v}" aria-pressed="${(V.f || '') === v}">${l}</button>`).join('')}</div>
  <div class="two">${choose('d', T.lang === 'en' ? 'Deck' : T`단어장`, [['', T`모든 단어장`], ...usable().map(d => [d.id, d.name.replace(/::/g, ' › ')])], 'data-r')}${choose('tag', T`분류`, [['', T`모든 분류`], ...top.map(t => [t, t])], 'data-r')}${choose('lang', T`언어`, [['', T`모든 언어`], ...langs.map(l => [l, LNAME(l)])], 'data-r')}${choose('use', T`목적`, useOpts(T`모든 목적`), 'data-r')}</div>
  <div id="hits">${hits()}</div>${V.sel ? `<div class="pick"><button class="ico" data-a="bulk" data-v="all" aria-label="${T`모두 선택`}">${ic('check')}</button><button class="ico" data-a="bulk" data-v="move" aria-label="${T`다른 단어장으로 옮기기`}">${ic('move')}</button><button class="ico" data-a="bulk" data-v="fl" aria-label="${T`별표`}">${ic('flag')}</button><button class="ico" data-a="bulk" data-v="z" aria-label="${T`쉬게 하기 또는 다시 외우기`}">${ic('pause')}</button><button class="ico" data-a="bulk" data-v="del" aria-label="${T`지우기`}">${ic('trash')}</button></div>` : ''}`;
};
function hits() {
  const all = found(), n = V.show || 100, q = C.norm(V.q || ''), main = q ? all.filter(c => !near(c, q)) : all, side = q ? all.slice(main.length) : [];
  return `<p class="note" style="margin:14px 0 4px">${V.sel ? `${T`${num(V.sel.length)}장 선택함`} · ` : ''}${T`${num(main.length)}장`}</p>${V.f === 'hard' && !all.length ? `<p class=\"note\">${T`외운 카드를 다음 복습 때 모두 세 번 ‘몰라요’로 답하면 여기에 모입니다. 처음 외우는 중에 누른 것은 세지 않습니다.`}</p>` : ''}${main.length ? list(main.slice(0, n).map(c => cardRow(c))) : ''}${side.length && n > main.length ? `<h2>${T`예문이나 메모에 나온 카드`} <span class="num">${num(side.length)}</span></h2>${list(side.slice(0, n - main.length).map(c => cardRow(c, whereIn(c, q))))}` : ''}${all.length > n ? `<button class="ui-soft" data-a="showMore">${T`더 보기`}</button>` : ''}`;
}

/* ---------- 카드 쓰기 ---------- */
/** 연도를 숫자로. '기원전 108년' → -108, '19세기' → 1800, 모르면 null */
const yearOf = j => {
  j = String(j || ''); const old = j.match(/(\d+)만\s*년 전/); if (old) return -old[1] * 1e4; if (/기원 전후/.test(j)) return 0;
  const m = j.match(/(기원전|BC|前)?\s*(\d+)\s*(세기|世紀|世纪|th)?/i); return m ? (m[3] ? (m[2] - 1) * 100 : +m[2]) * (m[1] ? -1 : 1) : null;
};
screens.years = () => {
  const d = decks.get(V.id); let at = -1e9;
  const all = inDeck(d).sort((a, b) => a.c - b.c).map(c => { const y = yearOf(c.j); at = y == null ? at : y; return [y == null ? at : y, c]; }), eras = [];
  for (const [y, c] of all) { const t = (c.t || [])[0] || T`분류 없음`; let g = eras.find(e => e.t === t); if (!g) eras.push(g = { t, list: [] }); g.list.push([y, c]); }
  return head(T`연표`) + eras.map(g => `<h2>${esc(g.t)}</h2><ol class="years">${g.list.sort((a, b) => a[0] - b[0]).map(([, c]) => `<li><button data-a="card" data-v="${c.id}"><span class="num">${esc((c.j || '').replace(/ 재위$/, ''))}</span><b>${esc(C.bare(c.f))}</b><small>${esc(C.bare(c.b).split('\n')[0])}</small></button></li>`).join('')}</ol>`).join('');
};
const deckPick = () => choose('d', T.lang === 'en' ? 'Deck' : T`단어장`, usable().map(d => [d.id, d.name.replace(/::/g, ' › ')]), 'data-r');
/** 용어·시험 카드: 외국어에만 쓰는 칸(발음, 예문, 활용형)은 빼고 묻는다. */
const editTerm = () => head(V.id ? T`카드 고치기` : T`새 카드`, `<button class="ui-main" data-a="saveCard">${T`저장`}</button>`) + deckPick()
  + field('f', T`이름 (사건, 인물, 용어)`) + field('j', T`때 (선택)`, { ph: T`1894년` }) + field('b', T`핵심 내용 (한 줄에 하나씩)`, { area: 5, ph: T`**전봉준**이 이끔` }) + `<p class="note" style="margin-top:6px">${T`외울 말의 앞뒤에 별표를 두 개씩 붙이면 굵게 보이고, 빈칸 문제로도 나옵니다.`}</p>`
  + field('h', T`헷갈리는 점`, { area: 2 }) + field('k', T`함께 알아 둘 것`, { area: 2 }) + field('t', T`분류 (띄어쓰기로 구분)`, { ph: T`개항기` }) + field('memo', T`메모`, { area: 2 }) + editBottom();
function editBottom() {
  const image = V.img ? `${imgTag(V.img)}<div class="two"><button class="ui-soft" data-a="photo">${T`그림 바꾸기`}</button><button class="ui-soft" data-a="noPhoto">${T`그림 빼기`}</button></div>` : `<button class="ui-soft" data-a="photo">${ic('image')}${T`그림 넣기`}</button>`;
  return `<h2>${T`그림과 소리`}</h2>${canPic() ? image : ''}${V.img ? `<ul class="list" style="margin-top:8px">${row('imgFront', T`앞면에도 보이기`, { sw: V.imf, note: T`끄면 답을 볼 때만 나옵니다` })}</ul>` : ''}
  <div style="height:10px"></div>${V.snd ? `<div class="two"><button class="ui-soft" data-a="playSnd">${ic('say')}${T`들어 보기`}</button><button class="ui-soft" data-a="noSound">${T`소리 빼기`}</button></div>` : `<button class="ui-soft" data-a="sound">${ic('say')}${T`소리 파일 넣기`}</button>`}${field('em', T`그림문자`, { ph: '✈️', at: 'maxlength="16"' })}
  <p class="note" style="margin-top:12px">${T`복사한 그림을 이 화면에 붙여넣어도 됩니다. 소리 파일이 없으면 휴대폰 목소리로 읽습니다.`}</p><p class="note" style="margin-top:12px">${T`앞면에 ${`<b>{{c1::${T`답`}}}</b>`}을 넣으면 그 자리가 빈칸이 됩니다. 수식은 ${'<b>\\( x^2 \\)</b>'}처럼 적습니다.`}</p>`
  + (V.id ? `<h2>${T`기록`}</h2><p class="note">${history(cards.get(V.id))}</p>${list([row('oneFlag', T`별표`, { sw: V.fl }), row('oneRest', T`쉬게 하기`, { sw: V.z, note: T`켜 두면 외울 때 나오지 않습니다` }), row('oneReset', T`처음부터 다시 외우기`, { icon: 'undo' }), row('oneDel', T`카드 지우기`, { icon: 'trash' })])}` : '');
}
screens.edit = () => {
  if (terms((decks.get(V.d) || {}).lang) && !abroad(decks.get(V.d)) || V.j) return editTerm();
  const more = V.more || ['o', 'wh', 'fm', 'k', 'syn', 'h', 'memo'].some(k => V[k]);
  return head(V.id ? T`카드 고치기` : T`새 카드`, `<button class="ui-main" data-a="saveCard">${T`저장`}</button>`) + deckPick()
  + field('f', T`단어 (앞면)`, { area: 2 }) + field('b', T`뜻 (뒷면)`, { area: 2 }) + field('p', T`발음`) + field('e', T`예문 (한 줄에 하나씩)`, { area: 3 }) + field('x', T`예문 뜻 (예문과 같은 순서로)`, { area: 3 }) + (readable2((decks.get(V.d) || {}).lang) || V.r ? field('r', T`예문 발음 (가나나 병음, 예문과 같은 순서로)`, { area: 3 }) : '') + field('t', T`분류 (띄어쓰기로 구분)`, { ph: T`동사 회의` })
  + (more ? field('o', T`품사`) + field('wh', T`쓰는 상황`, { area: 2 }) + field('fm', T`활용형`, { area: 2, ph: T`과거형: ran | 과거분사: run | 진행형: running` }) + field('k', T`함께 쓰는 말`, { area: 2 }) + field('syn', T`비슷한 말·반대말`, { area: 2 }) + field('h', T`도움말 (외우는 법, 헷갈리는 점)`, { area: 2 }) + field('memo', T`메모`, { area: 2 }) : `<button class="ui-link" data-a="moreFields" style="margin-top:8px">${T`품사, 쓰는 상황, 활용형, 도움말도 적기`}</button>`)
  + editBottom();
};
const canPic = () => window.claude && claude.use ? !!assets : true;
function history(c) {
  const s = Object.entries(c && c.s || {});
  return s.length ? s.map(([u, x]) => `${u === 'f' ? T`단어→뜻` : u === 'r' ? T`뜻→단어` : T`빈칸 ${u.slice(1)}`}${T`: ${num(x.r)}번 봄, ${num(x.l)}번 잊음`} · ${x.d <= Date.now() ? T`지금 볼 차례` : T`${C.gap(x.d - Date.now())} 뒤 다시 봄`}`).join('<br>') : T`아직 외우지 않은 카드입니다.`;
}

/* ---------- 이용권 ----------
   평생 이용권(기능 제한을 푼다)과, 유료 기본 제공 단어장마다 하나씩. 이용권이 있어도 단어장은 따로 산다. 모두 한 번 사면 계속 쓴다. 아이폰 앱에서만 묻고 웹에서는 모두 열려 있다.
   pro: null은 모름(잠그지 않는다), false는 무료, true는 평생 이용권. own에는 산 것('full', 단어장 번호)이 모두 있다.
   지우는 것은 없다. 환불하거나 백업을 되살려 한도를 넘으면 넘은 만큼 잠그고, 다시 사면 그대로 열린다. */
const FREE = { decks: 3, cards: 50, packs: ['kana-hira', 'fr-abc', 'hangul', 'en-travel'] };
let pro = null, own = new Set(), shutNow = null; const price = {}, NONE = new Set();
const locked = () => pro === false;
const hasPack = id => pro === null || FREE.packs.includes(id) || own.has(id);
/** 무료 한도로 세는 단어장: 기본 제공과 예시는 빼고, 먼저 만든 순서로 */
const mineDecks = () => [...decks.values()].filter(d => !d.pk && !d.eg).sort((a, b) => made(a) - made(b) || (a.id < b.id ? -1 : 1));
const room = () => locked() ? Math.max(0, FREE.decks - mineDecks().length) : Infinity;
/** 한 단어장에 둘 수 있는 장수. 기본 제공 단어장은 처음부터 든 카드(가장 많은 것이 121장)를 빼고 센다. */
const cap = d => FREE.cards + (d.pk ? d.n || 121 : 0);
/** 지금 잠긴 단어장과 카드의 번호. 카드를 바꾸면(save) 다시 센다. */
function shut() {
  if (pro === null) return NONE;
  if (shutNow) return shutNow;
  const out = shutNow = new Set([...(pro ? [] : mineDecks().slice(FREE.decks)), ...[...decks.values()].filter(d => d.pk && !hasPack(d.pk))].map(d => d.id)), by = new Map();
  for (const c of cards.values()) by.has(c.d) ? by.get(c.d).push(c) : by.set(c.d, [c]);
  for (const [id, L] of by) {
    const d = decks.get(id), n = !d || out.has(id) ? 0 : pro ? Infinity : cap(d);
    if (L.length > n) for (const c of L.sort((a, b) => a.c - b.c || (a.id < b.id ? -1 : 1)).slice(n)) out.add(c.id);
  }
  queueMicrotask(() => { shutNow = null; });
  return out;
}
const live = () => { const x = shut(); return [...cards.values()].filter(c => !x.has(c.id) && !filed(decks.get(c.d))); };
const usable = () => sorted().filter(d => !shut().has(d.id) && !filed(d));
/** 그 단어장에 더 넣을 수 있는 장수. d가 없으면 새 단어장 */
const space = d => d && shut().has(d.id) ? 0 : !locked() ? Infinity : !d ? FREE.cards : Math.max(0, cap(d) - [...cards.values()].filter(c => c.d === d.id).length);
/** 넣을 카드 가운데 들어갈 자리가 있는 것만 */
function fit(list) {
  if (!locked() || V.pk || V.eg) return list;
  const byName = new Map([...decks.values()].map(d => [d.name, d])), left = new Map();
  return list.filter(c => { const k = V.to === '*' ? (c.g || V.name).trim() : V.to; if (!left.has(k)) left.set(k, space(V.to === '*' ? byName.get(k) : decks.get(k))); const n = left.get(k); left.set(k, n - 1); return n > 0; });
}
const wall = (t, note, a = 'shop', v = '') => `<div class="ui-box upd"><p>${t}</p>${note ? `<p class="note">${note}</p>` : ''}<button class="ui-main" data-a="${a}" data-v="${v}">${T`구매 화면 보기`}</button></div>`;
const cutBox = n => n > 0 ? wall(T`무료로는 한 단어장에 카드를 ${FREE.cards}장까지 넣을 수 있습니다.`, T`넘치는 ${num(n)}장은 빼고 넣습니다.`) : '';
const full = () => shopSheet(T`무료로는 직접 만든 단어장을 ${FREE.decks}개까지 둘 수 있습니다.`);
const crowded = () => shopSheet(T`무료로는 한 단어장에 카드를 ${FREE.cards}장까지 넣을 수 있습니다.`);
const buyBtn = id => `<button class="ui-main num" data-a="buy" data-v="${id}"${price[id] ? '' : ' disabled'}>${price[id] ? T`${esc(price[id])}에 구매` : T`가격 확인 중`}</button>`;
const buyActs = id => `<div class="ui-acts">${id ? buyBtn(id) : ''}<button class="ui-soft" data-a="close">${T`닫기`}</button>${id ? `<button class="text" data-a="rebuy">${T`구매 복원`}</button>` : ''}</div>`;
/** 모르는 가격을 애플에 묻는다. */
async function askPrice(ids) {
  ids = ids.filter(id => !price[id]); if (ids.length) Object.assign(price, await native.price(ids).catch(() => ({})));
  const b = sheet.open && sheet.querySelector('[data-a=buy]'), v = b && price[b.dataset.v]; if (!b) return;
  if (v) { b.disabled = false; b.textContent = T`${v}에 구매`; } else if (ids.includes(b.dataset.v)) b.textContent = T`가격을 불러오지 못했습니다`;
}
function shopSheet(why = '') {
  openSheet(`<div class="shop"><h2>${T`평생 이용권`}</h2>${why ? `<p class="note">${why}</p>` : ''}<dl class="facts">${[[T`직접 만든 단어장`, T`개수 제한 없음`], [T`단어장마다 넣는 카드`, T`장수 제한 없음`], [T`통계`, T`달, 해, 지난 기록까지`], [T`광고`, T`나오지 않음`], [T`기본 제공 단어장`, T`하나씩 따로 구매`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
  <p class="note">${pro ? T`평생 이용권을 쓰고 있습니다.` : T`한 번만 결제하면 계속 쓸 수 있습니다. 환불하면 무료 범위를 넘는 단어장과 카드는 잠깁니다.`}</p>${buyActs(pro ? '' : 'full')}</div>`);
  if (!pro) askPrice(['full']);
}
/** 유료 단어장 하나: 무엇이 들었는지 단어 다섯 개만 보여 주고, 나머지가 몇 장인지 적는다. */
function packSheet(p) {
  const [name, note] = packName(p), L = lang2(p.lang), all = packCards(p), step = Math.floor(all.length / 5);
  openSheet(`<div class="shop"><h2>${name}</h2><p class="note">${T`${num(p.cards.length)}장`} · ${note}</p><ul class="prev">${[0, 1, 2, 3, 4].map(i => all[i * step]).map(c => `<li><b ${L}>${esc(C.bare(c.f))}${p.lang === 'ja-JP' && /[㐀-鿿]/.test(c.f) ? ` <small class="yo">${esc(c.p)}</small>` : ''}</b><small>${esc(C.bare(c.b).split('\n')[0]).slice(0, 80)}</small></li>`).join('')}</ul>
  <p class="note more">${T`나머지 ${num(all.length - 5)}장은 구매하면 볼 수 있습니다.`}</p>${buyActs(p.id)}</div>`);
  askPrice([p.id]);
}
/** 산 것의 목록이 바뀌었을 때: 처음 켤 때, 샀을 때, 복원, 환불 */
function setPro(ids) {
  const was = (pro + [...own].sort().join()), now = new Set(ids); if (was === now.has('full') + [...now].sort().join()) return;
  own = now; pro = own.has('full'); shutNow = null; widget();
  if (S && [S.cur, ...S.main, ...S.learn].some(x => x && shut().has(x.c))) { S = null; if (V.n === 'study') { hush(); stack.length = 0; V = { n: 'home' }; return render(true); } }
  if (['home', 'deck', 'group', 'find', 'stats', 'settings', 'packs'].includes(V.n) && !sheet.open) render();
}
window.__shop = setPro;

/* ---------- 광고 ----------
   아이폰 앱의 단어장, 찾기, 추가, 설정 화면 아래에만 띄운다. 외우는 중이거나 창이 떠 있거나 글을 쓸 때는 감추고, 평생 이용권이 있으면 나오지 않는다.
   그리는 것은 앱(ios/MyCards/Ads.swift)이고, 여기서는 아랫변의 높이만 알려 준다. 광고가 실제로 왔을 때만 자리를 비운다. */
const AD_ON = ['home', 'find', 'add', 'settings'];
let adAsk = false, adLoaded = false, adAt = null;
function adSpot() {
  if (!native || !native.ad || !adAsk) return;
  const typing = /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName), on = AD_ON.includes(V.n) && pro !== true && cards.size > 0 && !V.sel && !sheet.open && !typing;
  const at = !on ? null : nav.hidden ? 8 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bot')) || 0) : Math.round(innerHeight - nav.getBoundingClientRect().top + 10), root = document.documentElement;
  root.classList.toggle('ad', on && adLoaded); if (on) root.style.setProperty('--adh', at + 50 + 10 + 'px');
  if (at !== adAt) native.ad(adAt = at).catch(() => 0);
}
window.__ad = on => { adLoaded = on; adSpot(); };
new MutationObserver(adSpot).observe(sheet, { attributes: true, attributeFilter: ['open'] });
for (const e of ['focusin', 'focusout', 'resize']) addEventListener(e, () => setTimeout(adSpot, 0));

/* ---------- 추가 ---------- */
screens.add = () => `<div class="ui-top"><h1 class="ui-title">${T`추가`}</h1></div>${list([
  row('ai', T`AI로 만들기`, { icon: 'spark', note: T`뜻, 발음, 예문까지 채웁니다. 나의 노트에서 모은 단어를 붙여넣을 수도 있습니다.` }),
  row('packs', T`기본 제공 단어장`, { icon: 'cards', note: T.lang === 'ko' ? T`외국어 글자와 여행 회화, 토익, 한국사. 고르면 바로 외울 수 있습니다` : T`외국어 글자, 여행 회화, 자주 쓰는 말. 고르면 바로 외울 수 있습니다` }),
  row('pickFile', T`파일 가져오기`, { icon: 'file', note: T`엑셀, CSV, JSON, zip, 안키 덱(apkg)` }),
  row('newCard', T`직접 쓰기`, { icon: 'pen' }), row('newDeck', T`빈 단어장 만들기`, { icon: 'plus' })])}
  <h2>${T`파일은 이렇게 만들면 됩니다`}</h2><div class="ui-box"><p class="note">${T`첫 줄에 ${`<b>${T`단어, 뜻, 발음, 예문, 예문뜻, 분류`}</b>`}를 적고 한 줄에 한 단어씩 넣습니다. 단어와 뜻만 있어도 됩니다. 칸 이름이 달라도 넣기 전에 맞출 수 있습니다.`}</p>
  <p class="note" style="margin-top:6px">${T`그림과 소리도 넣으려면 ${`<b>${T`그림`}</b>, <b>${T`소리`}</b>`} 칸에 파일 이름(cat.jpg, cat.mp3)을 적고, 표와 그 파일들을 한꺼번에 고르거나 zip 하나로 묶어 넣으세요.`}</p></div>`;
/* ---------- 기본 제공 단어장 ---------- */
const PACKV = 3; // packs/build.py 의 VERSION 과 같게
const oldPack = d => d && d.pk && (d.pv || 1) < PACKV;
/** 글자 단어장을 처음 열면 무엇이고 왜 배우는지 한 번 알려 준다. */
/** 기본 제공 단어장의 중국어 글을 번체 화면에서는 번체로 */
const han = x => T.ui !== 'hant' || !x ? x : typeof x === 'string' ? HANT.packs[x] || x : Array.isArray(x) ? x.map(han) : typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, han(v)])) : x;
const introOf = p => p && p.intro && han(p.intro[T.lang] || p.intro.en || p.intro.ko);
async function hello(id) {
  const pk = (decks.get(id) || {}).pk || ''; if (!LETTERS.test(pk) || (conf().seen || {})[pk]) return;
  try { await loadJs('packs.js'); } catch (e) { return; }
  if (V.n !== 'deck' || V.id !== id || sheet.open) return;
  setConf({ seen: { ...conf().seen, [pk]: 1 } }); showIntro(pk);
}
function showIntro(pk) {
  const it = introOf(window.PACKS.find(p => p.id === pk)); if (!it) return;
  openSheet(`<h2>${esc(it[0])}</h2><dl class="intro">${it[1].map(([t, s]) => `<div><dt>${esc(t)}</dt><dd>${esc(s).replace(/\n/g, '<br>')}</dd></div>`).join('')}</dl><div class="ui-acts"><button class="ui-main" data-a="close">${T`시작하기`}</button></div>`);
}
const tr = x => typeof x === 'string' ? x : han(x[T.lang] || x.en);
screens.chart = () => {
  const d = decks.get(V.id), p = window.PACKS.find(x => x.id === d.pk), by = new Map(inDeck(d).map(c => [c.f, c])), c = by.get(V.at), ex = c && C.examples(c)[0], cell = V.at && p.chart.flatMap(g => g.c).find(x => x && x[0] === V.at), L = lang2(d.lang);
  return head(T`글자표`) + `<p class="note">${T`누르면 소리가 납니다. 굵은 글자는 이미 외운 글자입니다.`}</p>` + p.chart.map(g => `<h2>${esc(tr(g.t))}</h2>${g.s ? `<p class="note">${esc(tr(g.s))}</p>` : ''}<div class="chart" style="--n:${g.n}" ${L}>${g.c.map(x => !x ? '<i></i>' : `<button data-a="cell" data-v="${esc(x[0])}" aria-pressed="${x[0] === V.at}" class="${by.has(x[0]) && !learning(by.get(x[0]), 'f') ? 'done' : ''}"><b>${esc(x[0])}</b><small>${esc(tr(x[1]))}</small></button>`).join('')}</div>`).join('')
  + (cell ? `<div class="chart-now" role="status"><b ${L}>${esc(V.at)}</b><div><p>${esc(c ? c.b : tr(cell[1]))}</p>${ex ? `<p class="note"><span ${L}>${lineOf(ex[0], c, d.lang)}</span>${readAs(ex[2], d.lang) ? ` ${esc(readAs(ex[2], d.lang))}` : ''} · ${esc(ex[1])}</p>` : ''}</div>${c ? `<button class="text" data-a="card" data-v="${c.id}">${T`카드`}</button>` : ''}</div>` : '');
};
/** 화면 언어에 맞는 뜻을 꺼낸다. 카드 겉에는 한국어 뜻이, L에는 다른 언어가 있다(한국어 단어장은 L에만 있다). */
const packCards = p => p.cards.map(({ L, ...c }) => {
  const t = L && (L[T.lang] || !c.b && L.en); if (!t) return c;
  return { ...(c.b ? { f: c.f, e: c.e, i: c.i, img: c.img } : c), ...han(t) };
});
/** 화면 언어와 같은 말의 단어장은 보이지 않는다. 한국사는 한국어 화면에만 있다. */
const packHere = p => T.lang === 'ko' ? p.lang !== 'ko-KR' || !p.names : !!(p.names || {})[T.lang];
const packName = p => han((p.names || {})[T.lang] || [p.name, p.note]);
const packDeck = id => [...decks.values()].find(d => d.pk === id);
/** 글자, 언어, 시험 차례로 묶는다. */
const packKind = p => LETTERS.test(p.id) ? 'abc' : p.id === 'history' ? 'exam' : p.lang;
screens.packs = () => head(T`기본 제공 단어장`) + (window.PACKS.some(p => packHere(p) && !hasPack(p.id)) ? `<p class="note">${T`자물쇠가 있는 단어장은 하나씩 구매합니다. 한 번 사면 계속 쓸 수 있습니다.`}</p>` : '') + [...new Set(['abc', ...window.PACKS.map(packKind)])].map(k => [k, window.PACKS.filter(p => packHere(p) && packKind(p) === k)]).filter(g => g[1].length).map(([k, ps]) => `<h2>${USES[k] || esc(LANGS[k].replace(/ ?[(（].*/, ''))}</h2>` + list(ps.map(p => { const d = packDeck(p.id), [name, note] = packName(p); return row(d ? 'deck' : 'pack', name, { data: `data-v="${d ? d.id : p.id}"`, note, next: hasPack(p.id), v: hasPack(p.id) ? d ? T`추가됨` : T`${num(p.cards.length)}장` : (price[p.id] ? esc(price[p.id]) : T`${num(p.cards.length)}장`) + ic('lock') }); }))).join('')
  + `<p class="tail" style="margin-top:14px">${T.lang !== 'en' ? T`영어, 일본어, 중국어는 공개된 단어 목록(토익 TSL, NGSL, JLPT, HSK)과 맞춰 보고 골랐습니다. 단어와 예문은 AI가 썼으니 틀린 곳이 보이면 카드에서 고치세요. 시험 주관 기관의 자료가 아닙니다.` : T`단어와 예문은 AI가 썼으니 틀린 곳이 보이면 카드에서 고치세요.`}</p>`;
/** AI에게 받을 칸. 용어는 칸이 다르고, 일본어와 중국어는 예문마다 읽는 법이 붙는다. */
const cols = () => { const X = TEXTS[T.ui]; return V.lang === 'none' ? X.colsT : !readable2(V.lang) ? X.cols : X.cols.flatMap((c, i) => i > 4 && i < 10 && i % 2 ? [c, X.exRead + (T.lang === 'en' ? ' ' : '') + (i - 3) / 2] : [c]); }, topics = () => TEXTS[T.ui].topics;
const useFor = v => v.use || C.guessUse(v.topic || '');
/** 쓰던 단어장에 더 넣을 때는 이미 있는 단어를 알려 겹치지 않게 한다. */
const had = v => v.d && !v.fill && decks.has(v.d) ? inDeck(decks.get(v.d)).slice(-150).map(c => ({ f: C.bare(c.f), t: c.t })) : [];
const wish = (v = V, old = had(v)) => TEXTS[T.ui].wish({ count: v.count || 20, had: old, v, use: useFor(v), goal: USES[useFor(v)], cats: [...new Set(old.map(c => c.t).filter(Boolean))], name: (LANGS[v.lang] || '') });
/** 예시 단어장과 같은 말을 외울 때만 그 한 줄을 본보기로 넣는다. 다른 말이면 예시의 말이 답에 섞일 수 있다. */
const promptOut = () => {
  const X = TEXTS[T.ui], line = String(V.lang).slice(0, 2) === X.sampleLang.slice(0, 2) && C.parseCsv(X.sample.trim(), ',')[4];
  return wish() + X.asCsv + (line && line.length === cols().length ? X.asEx[0] + line.map(x => `"${x.replace(/"/g, '""')}"`).join(',') + '\n' : '') + X.asEx[1] + cols().join(',');
};
screens.paste = () => head(T`붙여넣기`) + field('text', T`나의 노트에서 모은 단어, 표, 목록, AI 답변`, { area: 12, ph: TEXTS[T.ui].paste }) + `<div class="acts"><button class="ui-main" data-a="readPaste">${T`다음`}</button></div>${V.err ? `<p class="err" role="alert">${esc(V.err)}</p>` : ''}`;

/* ---------- AI ---------- */
let assets = null, downloads = null;
screens.ai = () => head(V.fill ? T`빠진 내용 채우기` : T`AI로 만들기`) + field('topic', V.fill ? T`채울 카드` : T`무엇을 외울까요?`, { area: V.fill ? 8 : 4, ph: T`주제를 적거나, 공부하는 글이나 단어 목록을 붙여넣으세요` }) + (V.fill ? '' : `<p class="note under">${T`나의 노트에서 모은 단어를 여기에 붙여넣어도 됩니다. 목록에 있는 단어를 모두 카드로 만듭니다.`}</p>`)
  + (V.fill ? '' : `<div class="chips">${topics().map(([t]) => `<button data-a="topic" data-v="${t}">${t}</button>`).join('')}</div>`) + field('want', T`어떤 상황에서 쓸 건가요? 바라는 점도 좋아요 (선택)`, { area: 2, ph: T`회사 메일과 회의에서 쓸 말 위주로, 예문은 짧고 격식 있게` })
  + `<div class="two">${choose('lang', T`외울 말`, [...Object.entries(LANGS).filter(l => !terms(l[0])), ['none', T`언어 아님 (용어 등)`]])}${choose('use', T`목적`, useOpts(T`알아서`))}${choose('count', T`카드 수`, [...new Set([10, 20, 30, 50, +V.count])].sort((a, b) => a - b).map(n => [n, T`${n}장`]))}${field('level', T`수준 (선택)`, { ph: T`토익 800, 초급…` })}</div><p class="note" style="margin-top:12px">${V.lang === 'none' ? T`위에 적은 대로 요청문을 만듭니다. 핵심 내용, 시기, 헷갈리는 점, 함께 알아 둘 것을 받고, 굵게 표시된 핵심어는 빈칸 문제로도 나옵니다.` : T`위에 적은 대로 요청문을 만듭니다. 예문 3개, 쓰는 상황, 활용형(과거형·명사형 등), 함께 쓰는 말, 비슷한 말, 도움말은 언제나 함께 받고, 무엇을 보여 줄지는 설정에서 고릅니다.`}</p>`
  + `<div class="acts"><button class="ui-main" data-a="copyPrompt">${ic('copy')}${T`요청문 복사하고 AI 열기`}</button><button class="ui-soft" data-a="paste">${T`받은 답 붙여넣기`}</button></div>`
  + (V.err ? `<p class="err" role="alert">${esc(V.err)}</p>` : '') + `<p class="tail" style="margin-top:14px">${T`AI가 만든 뜻과 발음에는 틀린 것이 섞일 수 있습니다. 넣기 전에 훑어보세요.`}</p>`;
/** AI 앱에 다녀오는 사이 화면이 새로 열려도 적던 것이 남게 한다. 이 화면에서 나가거나 받은 답을 붙여넣으면 비운다. */
const kept = () => { const w = local._wish || {}; return Date.now() - (w.at || 0) < 36e5 ? w : { ...w, topic: '', want: '', level: '' }; };
function leave(o) {
  const v = V.n === 'ai' ? V : stack.find(x => x.n === 'ai'); if (!v || v.fill || V.n !== 'ai' && !o) return;
  if (o) v.topic = v.want = v.level = '';
  if (local._wish) putLocal('_wish', { ...local._wish, topic: '', want: '', level: '' });
}
const draft = () => { if (V.n !== 'ai' || V.fill) return; putLocal('_wish', { at: Date.now(), topic: V.topic, want: V.want, level: V.level, use: V.use, count: +V.count }); putLocal('_ai', V.lang); };
const noTopic = () => { if ((V.topic || '').trim()) { return false; } toast(T`무엇을 외울지 맨 위 칸에 먼저 적어 주세요`); $('#k-topic').focus(); return true; };
/* ---------- 가져오기 ---------- */
let PARTS; onLang(() => { PARTS = [['', T`쓰지 않음`], ['f', T`단어 (앞면)`], ['b', T`뜻 (뒷면)`], ['p', T`발음`], ['e', T`예문`], ['x', T`예문 뜻`], ['r', T`예문 발음`], ['o', T`품사`], ['j', T`때`], ['k', T`함께 쓰는 말`], ['y', T`비슷한 말·반대말`], ['h', T`도움말`], ['w', T`쓰는 상황`], ['v', T`활용형`], ['i', T`그림`], ['a', T`소리`], ['n', T`메모`], ['t', T`분류`], ['g', T`단어장 이름`]]; });
/** 이번에 고른 파일에 든 그림과 소리: 이름 → 바이트 */
let bag = new Map();
const base = n => String(n).split(/[\\/]/).pop().normalize('NFC').toLowerCase();
const PIC = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', heic: 'image/heic' }, SND = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg' };
const ext = n => base(n).split('.').pop(), inBag = n => !!n && bag.has(base(n));
function toImport(t, o = {}) {
  if (!o.bag) bag = new Map();
  const got = t.cards || C.toCards(t);
  if (!got.length) { const say = T`넣을 카드를 찾지 못했습니다. 한 줄에 단어와 뜻이 있는지 확인해 주세요.`; if (V.n !== 'paste') return toast(say); V.err = say; return render(); }
  const d = o.to && decks.get(o.to), sum = got.slice(0, 80).flatMap(c => [c.f, c.p || '']);
  const next = { t, pk: o.pk, eg: o.eg, topic: o.topic, fill: d && o.fill, to: d ? d.id : got.some(c => c.g) ? '*' : '+', name: freeName(o.name || T`새 단어장`), lang: d ? d.lang || '' : o.lang || C.guessLang(sum, got), use: d ? '' : o.use || C.guessUse(o.name || '') };
  V.err = ''; leave(1); go('import', next);
}
const freeName = n => { n = n.replace(/\s+/g, ' ').trim() || T`새 단어장`; const has = new Set([...decks.values()].map(d => d.name)); let k = n; for (let i = 2; has.has(k); i++) k = `${n} ${i}`; return k; };
const incoming = () => V.t.cards || C.toCards(V.t);
function fresh() {
  const have = {};
  for (const c of cards.values()) { const h = have[c.d] = have[c.d] || new Set(), f = C.norm(C.bare(c.f)); h.add(f + '|' + C.norm(c.b || '')).add(f + '|'); }
  const byName = new Map([...decks.values()].map(d => [d.name, d.id])), seen = new Set(), un = blanks();
  return incoming().filter(c => {
    const to = V.to === '*' ? c.g || V.name : V.to, k = C.norm(C.bare(c.f)) + '|' + C.norm(c.b || ''), id = V.to === '*' ? byName.get(to) : to;
    if (seen.has(to + k) || have[id] && have[id].has(k) || un.has(id + '|' + C.norm(C.bare(c.f))) && c.b) return false;
    seen.add(to + k).add(to + C.norm(C.bare(c.f)) + '|'); return true;
  });
}
/** 새 내용이 하나라도 빠진 카드 */
const noMean = c => !c.b && !c.img && !/\{\{c\d+::/.test(c.f);
const lacking = list => list.filter(c => !isKana(c) && (!c.w && !(decks.get(c.d) || {}).pk || noMean(c)) && !/\{\{c\d+::/.test(c.f)).sort((a, b) => noMean(b) - noMean(a));
/** 뜻 없이 넣어 둔 카드. 같은 단어가 뜻과 함께 들어오면 새로 만들지 않고 이 카드를 채운다. */
const blanks = () => new Map([...cards.values()].filter(noMean).map(c => [c.d + '|' + C.norm(C.bare(c.f)), c]));
function mends() {
  if (V.fill || V.to === '+') return [];
  const byName = new Map([...decks.values()].map(d => [d.name, d.id])), un = blanks(), out = new Map();
  for (const n of incoming()) { const c = un.get((V.to === '*' ? byName.get(n.g || V.name) : V.to) + '|' + C.norm(C.bare(n.f))); if (c && n.b && !out.has(c.id)) out.set(c.id, [c, n, patch(c, n)]); }
  return [...out.values()];
}
/** 이미 있는 카드의 빈 칸에 넣을 것: [카드, 들어온 것, 바뀔 칸] */
function fills() {
  const d = V.fill && decks.get(V.to);
  if (!d) return [];
  const by = new Map(incoming().map(c => [C.norm(C.bare(c.f)), c])), out = [];
  for (const c of inDeck(d)) {
    const n = by.get(C.norm(C.bare(c.f))), p = n && patch(c, n);
    if (p && Object.keys(p).length) out.push([c, n, p]);
  }
  return out;
}
/** 예문에 맞는 발음 줄 */
const readings = (all, ...from) => { const r = all.map(e => (from.flat().find(x => x[2] && C.norm(x[0]) === C.norm(e[0])) || [])[2] || ''); return r.some(Boolean) ? r.join('\n') : ''; };
function patch(c, n, max = 3) {
  const p = {};
  for (const k of 'bopkyhwvj') if (!c[k] && n[k]) p[k] = n[k];
  if (!c.em && C.isEmoji(n.i)) p.em = n.i;
  const its = C.examples(n), old = C.examples(c), had = old.map(h => [h[0], h[1] || (its.find(e => C.norm(e[0]) === C.norm(h[0])) || [])[1] || '']), more = its.filter(e => !had.some(h => C.norm(h[0]) === C.norm(e[0])));
  if (!c.r && n.r) { const r = readings(old, its); if (r) p.r = r; }
  const all = had.length < max ? [...had, ...more].slice(0, max) : had;
  if (all.length > old.length || had.some((h, i) => h[1] !== old[i][1])) { Object.assign(p, C.joinEx(all)); p.r = readings(all, its, old); }
  return p;
}
/** 나의 노트에서 보낸 단어인가 */
const fromNote = () => !V.fill && C.isNote(V.t);
/** 나의 노트에서 보낸 단어를 나눈다. made: 새로 만들 것, hits: 이미 있는 카드 {c, n, p: 바뀔 칸, told: 다시 외울 것인가} */
function sorting() {
  const exact = new Map(), by = new Map(), put = (m, k, v) => m.has(k) ? m.get(k).push(v) : m.set(k, [v]);
  for (const c of cards.values()) { put(exact, C.norm(C.bare(c.f)), c); if (['en', ''].includes(mainLang((decks.get(c.d) || {}).lang))) for (const k of C.bases(c.f)) put(by, k, c); }
  // 같은 단어의 카드가 여럿이면 적힌 꼴이 같은 것, 외운 적이 있는 것, 먼저 만든 것 차례로 고른다.
  const best = l => l.sort((a, b) => !Object.keys(a.s || {}).length - !Object.keys(b.s || {}).length || a.c - b.c)[0];
  const hits = new Map(), made = [], seen = new Map(), now = Date.now();
  for (const row of incoming()) {
    const { q, told, n } = C.noteOf(row.n), x = { ...row, n, q, told }, keys = [...C.bases(x.f)], same = exact.get(C.norm(C.bare(x.f))), near = keys.flatMap(k => by.get(k) || []), c = same ? best([...same]) : near.length ? best(near) : null;
    if (!c) {
      const old = keys.map(k => seen.get(k)).find(Boolean);
      if (old) { Object.assign(old, patch(old, x, 99)); old.q = Math.max(old.q, q); old.told = old.told || told; } else { made.push(x); for (const k of keys) seen.set(k, x); }
      continue;
    }
    const h = hits.get(c.id) || { c, now: structuredClone(c), told: false }, a = h.now, mine = C.noteOf(a.n);
    Object.assign(a, patch(a, x, 99)); if (mine.q) a.n = mine.n; if (!a.n && n) a.n = n; if (!(a.t || []).length && x.t) a.t = tagsOf(x.t);
    const most = Math.max(a.q || 0, mine.q, q); if (most) a.q = most;
    h.told = h.told || told; hits.set(c.id, h);
  }
  for (const h of hits.values()) if (h.told) {
    // '몰라요'를 누른 것과 같은 계산. 외운 기록은 이어지고, 쉬게 한 카드는 다시 나온다.
    const us = C.unitsOf(h.now, decks.get(h.now.d)), u = us.includes('f') ? 'f' : us[0];
    h.now.s = { ...h.now.s, [u]: C.preview((h.c.s || {})[u], conf().keep, now)[1] }; h.now.z = 0;
  }
  const all = [...hits.values()], more = all.filter(h => !h.told && JSON.stringify(h.now) !== JSON.stringify(h.c));
  return { made, again: all.filter(h => h.told), more };
}
const times = c => { const q = Math.max(c.q || 0, C.noteOf(c.n).q); return q ? T`${num(q)}번 담음` : ''; };
const prevRow = c => `<li><b>${C.isEmoji(c.i) ? esc(c.i) + ' ' : ''}${esc(C.bare(c.f)).slice(0, 200)}</b> ${c.p ? `<span class="note">${esc(c.p)}</span>` : ''}<small>${esc(c.b || '').slice(0, 200)}</small>${C.examples(c).slice(0, 1).map(e => `<small>${esc(e[0]).slice(0, 200)}${C.examples(c).length > 1 ? ` <span class="num">${T`외 예문 ${C.examples(c).length - 1}개`}</span>` : ''}</small>`).join('')}${C.forms(c).length ? `<small>${esc(C.forms(c).map(f => f[1]).join(', ')).slice(0, 200)}</small>` : ''}${c.t && !Array.isArray(c.t) ? `<small>#${esc(c.t)}</small>` : ''}${c.q ? `<small class="num">${times(c)}</small>` : ''}</li>`;
const notePage = () => {
  const { made: every, again, more } = sorting(), made = fit(every), n = made.length + again.length + more.length, bare = made.filter(c => !c.b).length;
  const say = [made.length && T`새 단어 ${num(made.length)}장`, again.length && T`다시 외울 단어 ${num(again.length)}장`].filter(Boolean).join(', ');
  return head(T`넣기 전에 확인`) + `<h1 class="ui-title num">${say || T`${num(n)}장`}</h1><p class="note" style="margin-top:4px">${[!n && T`모두 이미 있는 단어이고 더할 내용이 없습니다.`, again.length && T`다시 외울 단어는 ‘몰라요’를 누른 것처럼 다시 나옵니다. 고친 뜻과 예문은 그대로 둡니다.`, more.length && T`이미 있는 ${num(more.length)}장은 빈 칸만 채웁니다.`, bare && T`뜻이 없는 ${num(bare)}장은 넣은 다음 AI로 채울 수 있습니다.`].filter(Boolean).join(' ')}</p>` + cutBox(every.length - made.length)
  + (every.length ? choose('to', T`새 단어를 넣을 곳`, [['+', T`새 단어장`], ['*', T`파일에 적힌 단어장 이름대로`], ...usable().map(d => [d.id, d.name.replace(/::/g, ' › ')])], 'data-r') + (V.to === '+' ? field('name', T`단어장 이름`, { at: 'maxlength="80"' }) : '') + (V.to === '+' || V.to === '*' ? `<div class="two">${choose('lang', T`언어`, langOpts(T`카드마다 알아서`))}${choose('use', T`목적`, useOpts(T`정하지 않음`))}</div>` : '') : '')
  + (again.length ? `<details class="again"><summary>${T`다시 외울 단어 ${num(again.length)}장`}${ic('next')}</summary><ul class="prev">${again.map(({ c, now }) => `<li><b>${esc(C.bare(c.f)).slice(0, 200)}</b><small>${esc((c.b || now.b || T`뜻 없음`).split('\n')[0]).slice(0, 200)}</small><small class="num">${[esc((decks.get(c.d) || {}).name || '').replace(/::/g, ' › '), times(now)].filter(Boolean).join(' · ')}</small></li>`).join('')}</ul></details>` : '')
  + (made.length ? `<h2>${T`새 단어`}</h2><ul class="prev">${made.slice(0, 30).map(prevRow).join('')}</ul>${made.length > 30 ? `<p class="note" style="margin-top:10px">${T`나머지 ${num(made.length - 30)}장`}</p>` : ''}` : '')
  + `<div class="acts float"><button class="ui-main" data-a="doImport"${n ? '' : ' disabled'}>${T`${num(n)}장`} ${T`넣기`}</button></div>`;
};
screens.import = () => {
  if (fromNote()) return notePage();
  const got = incoming(), fl = fills(), fix = mends(), add = V.fill ? [] : fresh(), ok = V.fill ? fl.map(x => x[1]) : [...fix.map(x => x[1]), ...fit(add)], over = V.fill ? 0 : fix.length + add.length - ok.length, named = got.some(c => c.g);
  const map = !V.t.cards && V.t.roles.length > 1, clear = map && V.t.head && V.t.roles.every(Boolean);
  const boxes = map ? `<div class="two">${V.t.roles.map((r, i) => `<label class="ui-label">${esc((V.t.head && V.t.head[i]) || (V.t.rows.find(x => x[i]) || [])[i] || T`${i + 1}번째 칸`).slice(0, 40)}<select class="ui-input" data-role="${i}" id="k-role${i}">${PARTS.map(([v, l]) => `<option value="${v}"${v === r ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div>` : '';
  const pics = ok.filter(c => inBag(c.i)).length, snds = ok.filter(c => inBag(c.a)).length, lost = ok.filter(c => c.i && !inBag(c.i) && !C.isEmoji(c.i) || c.a && !inBag(c.a)).length;
  return head(T`넣기 전에 확인`) + `<h1 class="ui-title num">${T`${num(ok.length)}장`}</h1><p class="note" style="margin-top:4px">${V.fill ? T`이미 있는 카드의 빈 칸만 채웁니다. 적어 둔 내용과 외운 기록은 그대로 둡니다.` + ' ' : (fix.length ? `${T`뜻 없이 넣어 둔 ${num(fix.length)}장은 그 카드에 뜻을 채웁니다.`} ` : '') + (got.length - ok.length - over ? `${T`이미 있거나 겹치는 ${num(got.length - ok.length - over)}장은 뺐습니다.`} ` : '')}${pics || snds ? `${T`그림 ${num(pics)}개, 소리 ${num(snds)}개도 함께 넣습니다.`} ` : ''}${!V.fill && ok.some(c => !c.b && !/\{\{c\d+::/.test(c.f)) ? `${T`뜻이 없는 ${num(ok.filter(c => !c.b).length)}장은 넣은 다음 AI로 채울 수 있습니다.`} ` : ''}${lost ? T`${num(lost)}장은 그림이나 소리 파일이 없거나 너무 커서 빼고 넣습니다.` : ''}</p>` + cutBox(over)
  + (V.fill ? '' : choose('to', T`넣을 곳`, [['+', T`새 단어장`], ...(named ? [['*', T`파일에 적힌 단어장 이름대로`]] : []), ...usable().map(d => [d.id, d.name.replace(/::/g, ' › ')])], 'data-r'))
  + (V.to === '+' ? field('name', T`단어장 이름`, { at: 'maxlength="80"' }) : '') + (V.to === '+' || V.to === '*' ? `<div class="two">${choose('lang', T`언어`, langOpts(T`카드마다 알아서`))}${choose('use', T`목적`, useOpts(T`정하지 않음`))}</div>` : '')
  + (map && !clear ? `<h2>${T`칸 맞추기`}</h2>${boxes}` : '')
  + `<h2>${T`미리 보기`}</h2><ul class="prev">${ok.slice(0, 30).map(prevRow).join('')}</ul>${ok.length > 30 ? `<p class="note" style="margin-top:10px">${T`나머지 ${num(ok.length - 30)}장`}</p>` : ''}${clear ? `<details><summary>${T`칸이 잘못 맞춰졌으면 고치기`}</summary>${boxes}</details>` : ''}
  <div class="acts float"><button class="ui-main" data-a="doImport"${ok.length ? '' : ' disabled'}>${T`${num(ok.length)}장`} ${V.fill ? T`채우기` : T`넣기`}</button></div>`;
};
/** 받은 카드 한 장을 저장할 꼴로 바꾼다. */
function cardFrom(c, d, at) {
  const o = { d: d.id, f: c.f, t: V.pk && c.t ? [c.t] : tagsOf(c.t), c: at };
  for (const k of 'bpexrjnokyhwv') o[k] = c[k] || '';
  if ((terms(d.lang) || o.j) && !/\n/.test(o.b) && /\S \/ \S/.test(o.b)) o.b = o.b.split(/\s+\/\s+/).join('\n');
  if (/^p:/.test(c.img || '')) o.img = c.img;
  if (C.isEmoji(c.i)) o.em = c.i;
  if (c.front) o.imf = 1;
  return o;
}
/** 이번에 새로 생길 단어장 수 */
function newDecks() {
  if (V.fill || V.pk || V.eg || V.to !== '+' && V.to !== '*') return 0;
  const ok = fromNote() ? sorting().made : fresh(), has = new Set([...decks.values()].map(d => d.name));
  return V.to === '+' ? +!!ok.length : new Set(ok.map(c => (c.g || V.name).trim()).filter(n => !has.has(n))).size;
}
function doImport() {
  if (newDecks() > room()) return full();
  if (V.topic != null && !V.fill && local._wish) putLocal('_wish', { ...local._wish, topic: '', want: '', level: '' });
  if (V.fill) {
    const L = fills(), id = V.to, old = L.map(x => structuredClone(x[0]));
    for (const [c, , p] of L) saveCard({ ...c, ...p });
    stack.length = 0; V = { n: 'home' }; go('deck', { id });
    return toast(T`${num(L.length)}장을 채웠습니다`, () => old.forEach(saveCard));
  }
  const note = fromNote() && sorting(), hits = note ? [...note.again, ...note.more] : [], news = [];
  const fix = note ? [] : mends(), ok = fit(note ? note.made : fresh()), byName = new Map([...decks.values()].map(d => [d.name, d]));
  for (const [c, , p] of fix) saveCard({ ...c, ...p });
  const old = hits.map(h => structuredClone(h.c)); for (const h of hits) saveCard(h.now);
  const newDeck = o => { const d = saveDeck({ id: uid(), day: conf().day, lang: V.lang, use: V.use, ...o }); news.push(d.id); return d; };
  const deckFor = name => { let d = byName.get(name); if (!d) byName.set(name, d = newDeck({ name })); else if (d.arc) byName.set(name, d = saveDeck({ ...d, arc: 0 })); return d; };
  const solo = !ok.length ? null : V.to === '+' ? newDeck({ name: freeName(V.name), ...(V.pk ? { pk: V.pk, pv: PACKV, n: ok.length } : {}), ...(V.eg ? { eg: 1 } : {}) }) : V.to === '*' ? null : decks.get(V.to);
  let at = Date.now() - ok.length;
  let last = fix.length ? decks.get(fix[0][0].d) : hits.length ? decks.get(hits[0].c.d) : null;
  const work = [], ids = [], into = new Set([...fix.map(x => x[0].d), ...hits.map(h => h.c.d)]);
  for (const c of ok) {
    last = solo || deckFor((c.g || V.name).trim()); into.add(last.id);
    const o = cardFrom(c, last, at++);
    const cnt = C.noteOf(o.n); if (cnt.q) { o.q = cnt.q; o.n = cnt.n; } if (c.q) o.q = c.q;
    const id = addCard(o).id; ids.push(id);
    if (inBag(c.i) || inBag(c.a)) work.push([id, inBag(c.i) && base(c.i), inBag(c.a) && base(c.a)]);
  }
  const multi = into.size > 1;
  stack.length = 0; V = { n: 'home' };
  if (multi) render(true); else go('deck', { id: last.id });
  if (note) toast([ok.length && T`새 단어 ${num(ok.length)}장을 넣었습니다`, note.again.length && T`${num(note.again.length)}장은 다시 외웁니다`, !ok.length && !note.again.length && T`${num(note.more.length)}장을 채웠습니다`].filter(Boolean).join(', '), () => {
    removeCards(ids.map(i => cards.get(i)).filter(Boolean)); old.forEach(saveCard);
    for (const id of news) if (decks.has(id) && ![...cards.values()].some(c => c.d === id)) { save('d-' + id, { id, del: 1, m: Date.now() }); decks.delete(id); }
    if (V.id && !decks.has(V.id) && V.n === 'deck') { stack.length = 0; V = { n: 'home' }; }
    if (S) { S = null; stack.length = 0; V = { n: 'home' }; }
  });
  else toast([ok.length && T`${num(ok.length)}장을 넣었습니다`, fix.length && T`${num(fix.length)}장에 뜻을 채웠습니다`].filter(Boolean).join(', '));
  if (work.length) addMedia(work, bag);
}
/** 카드를 먼저 넣고, 그림과 소리는 뒤에서 이어 넣는다. */
async function addMedia(work, files) {
  const done = new Map(); let n = 0, bad = 0;
  const put = (name, f) => { if (!done.has(name)) done.set(name, f(new Blob([files.get(name)], { type: PIC[ext(name)] || SND[ext(name)] })).catch(() => '')); return done.get(name); };
  const run = async () => {
    for (let w; (w = work.shift());) {
      const img = w[1] && canPic() ? await put(w[1], putImage) : '', snd = w[2] ? await put(w[2], putMedia) : '', c = cards.get(w[0]);
      if (w[1] && !img || w[2] && !snd) bad++;
      if (c && (img || snd)) saveCard({ ...c, ...(img ? { img } : {}), ...(snd ? { snd } : {}) });
      if (++n % 10 === 0 && work.length) toast(T`그림과 소리를 넣고 있습니다. ${num(work.length)}장 남았습니다`);
    }
  };
  await Promise.all([run(), run(), run()]);
  toast(bad ? T`그림과 소리를 넣었습니다. ${num(bad)}장은 넣지 못했습니다` : T`그림과 소리를 모두 넣었습니다`);
  if (['deck', 'group'].includes(V.n)) render();
}
/** 기본 제공 단어장의 분류에는 띄어쓰기가 있을 수 있다(Useful phrases). 고치지 않았으면 그대로 둔다. */
const tagKeep = (id, t) => { const c = cards.get(id); return c && (c.t || []).join(' ') === t ? c.t : tagsOf(t); };
const tagsOf = t => [...new Set(String(t || '').split(/[\s,;#]+/).filter(Boolean))];
async function readFiles(list) {
  const isMedia = f => PIC[ext(f.name)] || SND[ext(f.name)], main = list.find(f => !isMedia(f));
  try {
    if (!main) throw oops(T`그림이나 소리만 고르셨습니다. 단어를 적은 표 파일도 함께 골라 주세요.`);
    toast(T`파일을 읽고 있습니다`);
    const extra = new Map();
    for (const f of list) if (isMedia(f)) extra.set(base(f.name), new Uint8Array(await f.arrayBuffer()));
    const bytes = new Uint8Array(await main.arrayBuffer()), name = main.name.replace(/\.[^.]+$/, '');
    const open = (t, more) => { bag = more || extra; toImport(t, { name, bag: true, ...(V.n === 'ai' ? { to: V.d, fill: V.fill, use: V.use } : {}) }); };
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      await loadJs('vendor/fflate.js');
      const names = [], pickOut = f => fflate.unzipSync(bytes, { filter: x => { names.push(x.name); return f(x.name); } });
      const files = pickOut(n => /^collection\.|^media$|^xl\/(sharedStrings|worksheets\/)/.test(n));
      const col = ['collection.anki21b', 'collection.anki21', 'collection.anki2'].find(n => files[n]);
      if (col) {
        await loadJs('vendor/sql-asm.js');
        let raw = files[col], un = x => x, list = {};
        if (col.endsWith('b')) { await loadJs('vendor/fzstd.js'); un = x => x[0] === 0x28 && x[1] === 0xb5 ? fzstd.decompress(x) : x; raw = un(raw); }
        const SQL = await initSqlJs(), db = new SQL.Database(raw), t = C.readAnki(db); db.close();
        try { list = C.ankiMedia(un(files.media)); } catch (e) { /* 그림과 소리 없이 */ }
        // 카드에 쓰인 것만, 그림 40MB, 소리 20MB까지 꺼낸다.
        const need = new Set(t.cards.flatMap(c => [c.i, c.a]).filter(Boolean).map(base)), take = {}, more = new Map();
        for (const k in list) if (need.has(base(list[k])) && isMedia({ name: list[k] })) take[k] = base(list[k]);
        let pics = 4e7, snds = 2e7; // 계정 저장 공간은 모두 100MB
        const got = fflate.unzipSync(bytes, { filter: x => take[x.name] && (PIC[ext(take[x.name])] ? (pics -= x.originalSize) : (snds -= x.originalSize)) > 0 });
        for (const k in got) more.set(take[k], un(got[k]));
        return open(t, more);
      }
      if (names.some(n => n.startsWith('xl/'))) return open(C.readXlsx(files));
      const ok = n => !/^__MACOSX|\/\./.test(n), csv = names.find(n => ok(n) && /\.(csv|tsv|txt|json)$/i.test(n)), book = names.find(n => ok(n) && /\.xlsx$/i.test(n));
      if (csv || book) {
        const all = pickOut(n => ok(n) && (n === csv || n === book || isMedia({ name: n }))), more = new Map(extra);
        for (const n in all) if (n !== csv && n !== book) more.set(base(n), all[n]);
        return open(csv ? C.readText(C.decode(all[csv])) : C.readXlsx(fflate.unzipSync(all[book], { filter: x => /^xl\/(sharedStrings|worksheets\/)/.test(x.name) })), more);
      }
      throw oops(T`이 압축 파일에는 읽을 수 있는 표가 없습니다.`);
    }
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw oops(T`옛 엑셀(xls) 파일입니다. xlsx나 CSV로 저장해서 넣어 주세요.`);
    const text = C.decode(bytes);
    if (/^\s*\{/.test(text)) { let j = null; try { j = JSON.parse(text); } catch (e) { /* 표로 읽는다 */ } if (j && j.app === 'my-cards') return askRestore(j); }
    open(C.readText(text));
  } catch (e) { toast(e.say ? e.message : T`이 파일은 읽을 수 없습니다. 엑셀, CSV, JSON, 안키 덱(apkg) 파일인지 확인해 주세요.`); }
}

/* ================= 외우기 ================= */
let S = null;
/** only: 이 카드들만, items: 이 문제들만(방금 틀린 것) */
function startStudy(cram, only, items) {
  const mine = pool().filter(c => !idle(c)), cf = conf();
  S = { cram, drill: cram === 'drill', mode: allTerm(mine) ? cf.modeT || 'auto' : cf.mode, undo: [], done: 0, ok: 0, all: 0, main: [], learn: [], miss: [], t0: Date.now() };
  if (items) S.main = shuffle(items);
  else if (S.drill) S.main = shuffle(mine.filter(c => !c.z && C.forms(c).length)).flatMap(c => shuffle(C.forms(c).map((f, i) => ({ c: c.id, u: 'v' + i }))).slice(0, 2)).slice(0, 30);
  else if (cram) S.main = shuffle(only || mine.filter(c => !c.z)).map(c => ({ c: c.id, u: C.unitsOf(c, decks.get(c.d))[0] }));
  else {
    const p = C.plan(mine, deckOf, Date.now(), [...cards.values()]), q = x => ({ c: x.c.id, u: x.u, d: x.d });
    S.learn = p.learn.map(q);
    S.main = C.weave(shuffle(p.review.map(q)), p.fresh.map(q));
  }
  S.all = S.main.length + S.learn.length;
  take();
  go('study');
  voiceIt();
}
function take() {
  S.shown = false; S.ex = Math.random(); S.exi = 0; S.typed = ''; S.choice = null; S.opts = null; S.right = null; S.near = false; S.t0 = Date.now();
  S.learn = S.learn.filter(x => cards.has(x.c)).sort((a, b) => a.d - b.d); S.main = S.main.filter(x => cards.has(x.c) && !cards.get(x.c).z);
  const now = Date.now();
  if (S.learn.length && S.learn[0].d <= now) S.cur = S.learn.shift();
  else if (S.main.length) S.cur = S.main.shift();
  else if (S.learn.length && S.learn[0].d <= now + 20 * 6e4) S.cur = S.learn.shift();
  else S.cur = null;
  if (S.cur) S.how = how(cards.get(S.cur.c), S.cur.u);
  // 다음에 나올 그림과 소리를 미리 꺼내 둔다.
  for (const x of [S.cur, S.main[0], S.learn[0]]) { const c = x && cards.get(x.c); if (c) for (const m of [c.snd, c.img]) if (/^m:/.test(m || '')) getMedia(m); }
}
const formOf = (c, u) => C.forms(c)[u.slice(1)] || ['', ''];
const noGloss = f => f.replace(/\s*\([^)]*\)/g, '') || f;
/** 고르기에서 맞는 답 */
const ASIAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const rightOf = (c, u) => u[0] === 'v' ? noGloss(formOf(c, u)[1]) : u === 'r' || S.clue ? c.f : c.b;
const answerOf = (c, u) => S.how === 'pron' ? c[S.ask] : rightOf(c, u);
/** 고르기에서 잘못 고른 말이 무엇인지: 단어를 골랐으면 그 뜻을, 뜻이나 발음을 골랐으면 그 단어를 알려 준다. */
function aboutPick(c, u, o) {
  const first = t => C.bare(t || '').split('\n')[0].slice(0, 60);
  if (u[0] === 'v') {
    const mine = C.forms(c).find(f => noGloss(f[1]) === o);
    if (mine || o === c.f) return mine ? mine[0] : first(c.b);
    const x = [...cards.values()].find(x => x.d === c.d && C.forms(x).some(f => f[1] === o)); return x ? first(x.f) : '';
  }
  const side = S.how === 'pron' ? S.ask : u === 'r' || S.clue ? 'f' : 'b', x = [...cards.values()].find(x => x.d === c.d && x.id !== c.id && x[side] === o);
  return !x ? '' : side === 'f' ? [x.o, first(x.b)].filter(Boolean).join(' · ') : first(x.f);
}
/** 히라가나로 보일 수 있는 단어인가: 한자가 있고 읽는 법과 맞는다 */
const kanaOnly = c => /[㐀-鿿]/.test(c.f) && !!C.ruby(C.bare(c.f), c.p);
/** 고르기의 보기 아래에 붙이는 도움말. 외우는 중에는 글자를 몰라도 고를 수 있게 뜻이나 읽는 법을 보이고, 익힌 카드는 답을 고른 뒤에만 보인다. */
const learning = (c, u) => ((c.s || {})[u] || {}).st !== 2;
function underPick(c, u, o, show) {
  const pron = S.how === 'pron', side = pron ? S.ask : 'f';
  if (u[0] === 'v' || S.clue || isTerm(c) || !pron && u !== 'r' || !show && !learning(c, u)) return '';
  const x = [c, ...cards.values()].find(x => x.d === c.d && x[side] === o); if (!x || !pron && !ASIAN.test(x.f)) return '';
  const own = (conf().read || 'own') === 'own' && C.reading(x.p, langOf(c), T.lang), mean = C.bare(x.b || '').split('\n')[0].slice(0, 60);
  return (!pron ? [kjOf(c, u) === 'kana' && kanaOnly(x) ? x.f : x.p, own, show && mean] : side === 'p' ? [own, show && mean] : [show && own, mean]).filter(Boolean).join(' · ');
}
/** 이 카드에 쓸 수 있는 방법. 재료가 모자라면 뒤집기로 바꾼다. */
function how(c, u) {
  S.clue = false;
  const term = u[0] !== 'c' && u[0] !== 'v' && isTerm(c);
  if (S.mode !== 'auto' && !(term && ['listen', 'pron'].includes(S.mode))) return ask(c, u, S.mode);
  if (u[0] === 'v') return ask(c, u, 'choice');
  // 자동: 처음은 뒤집기, 외우는 중이거나 이번에 틀렸으면 알아보기(고르기, 읽기), 복습은 떠올리기(쓰기, 듣기).
  const s = (c.s || {})[u];
  if (!s) return 'flip';
  if (term) { for (const m of s.st !== 2 ? shuffle(['choice', 'gap']) : shuffle(['gap', 'choice', 'type'])) { const h = ask(c, u, m); if (h !== 'flip') return h; } return 'flip'; }
  // 한자나 가나는 자판이 없을 수 있어 쓰게 하지 않고, 소리를 누를 때만 듣는 사람에게는 듣기를 내지 않는다.
  // 한자를 아직 히라가나로 보이는 동안에는 한자 읽기를 묻지 않는다.
  const easy = kjOf(c, u) === 'kana' ? ['choice'] : ['choice', 'pron'], write = u[0] === 'c' || c.f.length <= 30 && !ASIAN.test(c.f);
  const order = s.st !== 2 || S.miss.some(x => x.c === c.id && x.u === u) ? shuffle(easy) : [...shuffle([...(write ? ['type'] : []), ...(when() !== 'tap' && u === 'f' ? ['listen'] : [])]), ...shuffle(easy)];
  for (const m of order) { const h = ask(c, u, m); if (h !== 'flip') return h; }
  return 'flip';
}
function ask(c, u, m) {
  if (u[0] === 'v') {
    const F = C.forms(c), a = rightOf(c, u);
    if (m === 'type') return 'type';
    if (m !== 'choice') return 'flip';
    const near = [c.f, ...F.map(f => f[1])], far = shuffle([...cards.values()].filter(x => x.d === c.d && x.id !== c.id)).flatMap(x => C.forms(x).map(f => f[1])).slice(0, 20);
    const others = [...new Set([...shuffle(near), ...far].map(noGloss))].filter(x => C.norm(x) !== C.norm(a)).slice(0, 3);
    if (others.length < 3) return 'flip';
    S.opts = shuffle([a, ...others]);
    return 'choice';
  }
  const cz = u[0] === 'c';
  if (m === 'type') return cz || c.b && c.f.length <= 60 ? 'type' : 'flip';
  if (m === 'gap') return u === 'f' && KEYED.test(c.b || '') ? 'gap' : 'flip';
  if (m === 'listen') return canSay() && !cz ? 'listen' : 'flip';
  if (m === 'pron') {
    // 발음이 단어와 똑같으면(가나로만 적은 말) 답이 보이므로 묻지 않는다.
    const ok = x => x.p && !/\{\{c\d/.test(x.f) && C.norm(x.p) !== C.norm(x.f);
    if (cz || !ok(c)) return 'flip';
    const side = Math.random() < .5 ? 'p' : 'f', len = x => Math.abs(x.length - c[side].length);
    const others = [...new Set([...cards.values()].filter(x => x.d === c.d && x.id !== c.id && ok(x) && C.norm(x.p) !== C.norm(c.p) && C.norm(x.f) !== C.norm(c.f)).map(x => x[side]))];
    if (others.length < 3) return 'flip';
    S.ask = side; S.give = side === 'p' ? 'f' : 'p';
    // 길이가 비슷한 것끼리 섞어, 길이만 보고 고르지 못하게 한다.
    S.opts = shuffle([c[side], ...shuffle(shuffle(others).sort((a, b) => len(a) - len(b)).slice(0, 6)).slice(0, 3)]);
    return 'pron';
  }
  if (m === 'choice') {
    if (cz || !c.b) return 'flip';
    // 시험 내용은 긴 설명이 보기로 나오면 읽기 어려우므로, 설명을 문제로 주고 짧은 이름 넷에서 고르게 한다.
    S.clue = u === 'f' && nameable(c);
    const side = u === 'r' || S.clue ? 'f' : 'b', me = c[side];
    const kin = x => (String(x.t) === String(c.t) ? 2 : 0) + (/재위/.test(x.j || '') === /재위/.test(c.j || '') ? 1 : 0);
    if (S.clue) {
      const near = shuffle([...cards.values()].filter(x => x.d === c.d && x.id !== c.id && nameable(x) && C.norm(x.f) !== C.norm(c.f))).sort((a, b) => kin(b) - kin(a)).slice(0, 7).map(x => x.f);
      if (near.length > 2) { S.opts = shuffle([me, ...shuffle([...new Set(near)]).slice(0, 3)]); return 'choice'; }
      S.clue = false; return 'flip';
    }
    const others = [...new Set([...cards.values()].filter(x => x.d === c.d && x.id !== c.id && x[side] && C.norm(x[side]) !== C.norm(me) && C.norm(x.f) !== C.norm(c.f)).map(x => x[side]))];
    if (others.length < 3) return 'flip';
    S.opts = shuffle([me, ...shuffle(others).slice(0, 3)]);
    return 'choice';
  }
  return 'flip';
}
/** 글자를 익히는 카드. 소리가 곧 답이라 답하기 전에는 읽지 않고, 채울 내용도 묻지 않는다. */
const isKana = c => LETTERS.test((decks.get(c.d) || {}).pk || '');
/** 화면이 바뀔 때 저절로 읽어 준다. 사용자가 누른 순간에 불러야 아이폰에서 소리가 난다. */
function voiceIt(after) {
  if (!S || !S.cur) return;
  const c = cards.get(S.cur.c), u = S.cur.u;
  if (u[0] === 'v') { if (when() !== 'tap') after ? say(formOf(c, u)[1], langOf(c)) : when() === 'now' && sayCard(c); return; }
  if (S.how === 'listen' && !after) return sayCard(c);
  if (S.how === 'listen' || when() === 'tap') return;
  const asks = when() === 'now' && !isKana(c) && u === 'f' && S.how !== 'type' && S.how !== 'pron' && !S.clue;
  if (after ? !asks : asks) sayCard(c);
}
/** 고르기의 보기. 단어를 고를 때는 문제와 같은 방법(히라가나, 한자 위에 히라가나)으로 보인다. */
function pick(c, u, o) {
  const kj = kjOf(c, u), all = S.how === 'choice' && kj && kj !== 'kanji' && (u === 'r' || u[0] === 'v') ? [c, ...cards.values()].filter(x => x.d === c.d) : [];
  if (u[0] === 'v') { const x = all.find(x => x.f === o || C.forms(x).some(f => noGloss(f[1]) === o)); return x ? formHtml(x, o) : rich(o); }
  const x = all.find(x => x.f === o); if (x && kanaOnly(x)) return kj === 'kana' ? esc(x.p) : rubyHtml(C.ruby(C.bare(x.f), x.p));
  return rich(o.length > 80 ? o.slice(0, 80) + '…' : o);
}
const size = s => { const n = C.bare(s).length; return n > 90 ? ' long' : n > 28 ? ' mid' : ''; };
screens.study = () => {
  if (!S) { V = { n: 'home' }; return screens.home(); }
  if (S.cur && !cards.has(S.cur.c)) take(); // 고치기 화면이나 다른 기기에서 지운 카드는 건너뛴다
  if (!S.cur) {
    const later = S.learn.length;
    return `<div class="study"><div class="bar"><span><button class="ico" data-a="quit" aria-label="${T`닫기`}">${ic('x')}</button></span><b></b><span>${S.undo.length ? `<button class="ico" data-a="undo" aria-label="${T`되돌리기`}">${ic('undo')}</button>` : ''}</span></div><div class="done"><p>${S.cram ? T`다 봤어요` : T`오늘 볼 카드를 다 봤어요`}</p><strong class="num">${num(S.done)}</strong><p class="note">${T`번 외움`}${S.done ? ` · ${T`기억함 ${Math.round(S.ok / S.done * 100)}%`}` : ''}${later ? `<br>${T`${num(later)}장은 ${C.gap(S.learn[0].d - Date.now())} 뒤에 다시 볼 수 있어요`}` : ''}</p>${S.cram ? '' : goalBar()}</div><div class="foot">${S.miss.length ? `<button class="ui-soft pill answer" data-a="missed">${T`틀린 ${num(S.miss.length)}장 다시 보기`}</button>` : ''}<button class="ui-main answer" data-a="quit">${T`마치기`}</button></div></div>`;
  }
  const c = cards.get(S.cur.c), u = S.cur.u, cz = u[0] === 'c', lang = langOf(c), L = lang2(lang), h = S.how, show = S.shown;
  const spk = big => canSay() ? `<button class="say${big ? ' big' : ''}" data-a="say" aria-label="${T`발음 듣기`}">${ic('say')}</button>` : '';
  const term = isTerm(c) && !cz && u[0] !== 'v', own = C.reading(c.p, lang, T.lang), when0 = [c.j, term && !(c.j || '').includes((c.t || [])[0]) && (c.t || [])[0]].filter(Boolean).join(' · ');
  const kj = kjOf(c, u), kana = kj === 'kana' && !cz && kanaOnly(c), segs = kj === 'ruby' && !cz && kanaOnly(c) && C.ruby(C.bare(c.f), c.p);
  const big = kana ? `<div class="word${size(c.p)}${c.p.length > 7 ? ' kana' : ''}" ${L}>${esc(c.p)}</div>` : `<div class="word${size(c.f)}" ${L}>${segs ? rubyHtml(segs) : rich(c.f)}</div>`, front = big + (kana ? `<p class="pron" ${L}>${esc(C.bare(c.f))}</p>` : ''), under = kana ? C.bare(c.f) : segs && own && (conf().read || 'own') === 'own' ? '' : c.p;
  const word = `${cz ? `<div class="word${size(c.f)}" ${L}>${clozeHtml(c.f, u, true)}</div>` : big}${c.p ? `<p class="pron">${under ? `<span ${/[\u3040-\u30ff]/.test(c.p) ? 'lang="ja"' : ''}>${esc(under)}</span>` : ''}${own && (conf().read || 'own') === 'own' ? `${under ? ' · ' : ''}${esc(own)}` : ''}</p>` : ''}${h === 'listen' && !own && heard(c) && !LETTERS.test((decks.get(c.d) || {}).pk || '') && !(c.p || '').includes(heard(c)) ? `<p class="pron">${esc(heard(c))}</p>` : ''}${when0 ? `<p class="pron">${esc(when0)}</p>` : ''}`;
  const mean = c.b && term ? points(c, !show && (u === 'r' || S.clue || h === 'type')) : c.b ? `${c.em && !(conf().hide || {}).em ? `<div class="emo" aria-hidden="true">${esc(c.em)}</div>` : ''}<div class="mean${C.bare(c.b).length > 90 ? ' long' : ''}">${c.o || times(c) ? `<small class="pos num">${esc([c.o, times(c)].filter(Boolean).join(' · '))}</small>` : ''}${rich(c.b)}</div>` : times(c) ? `<p class="pron num">${times(c)}</p>` : '';
  const cf = conf(), hide = cf.hide || {}, EX = cf.ex === 'none' ? [] : C.examples(c), at = EX.length ? (Math.floor(S.ex * EX.length) + S.exi) % EX.length : 0;
  const exs = EX.map((e, i) => [e, i]).filter(x => cf.ex === 'all' || x[1] === at).map(([[e, x, rd], i]) => `<div class="ex"><span ${L}>${exLine(e, rd, c, lang, kj)}</span>${canSay() ? ` <button data-a="sayEx" data-v="${i}" aria-label="${T`예문 듣기`}">${ic('say')}</button>` : ''}${readAs(rd, lang) && !(kj && kj !== 'kanji' && conf().read === 'org' && C.ruby(e, rd)) ? `<small class="rd">${esc(readAs(rd, lang))}</small>` : ''}${x ? `<small>${rich(x)}</small>` : ''}</div>`).join('') + (cf.ex !== 'all' && EX.length > 1 ? `<button class="nextex num" data-a="nextEx">${T`다른 예문 ${at + 1}/${EX.length}`}</button>` : '');
  const F = hide.v ? [] : C.forms(c), table = F.length ? `<div><dt>${T`활용형`}</dt><dd class="forms">${F.map(([n, f], i) => `<span class="${u === 'v' + i ? 'on' : ''}"><small>${esc(n)}</small><b ${L}>${formHtml(c, f)}</b></span>`).join('')}</dd></div>` : '';
  const more = [['w', T`쓰는 상황`, c.w], ['v'], ...(term ? [['h', T`헷갈리는 점`, c.h], ['k', T`함께 알아 둘 것`, c.k], ['y', T`비슷한 말·반대말`, c.y]] : [['k', T`함께 쓰는 말`, c.k], ['y', T`비슷한 말·반대말`, c.y], ['h', T`도움말`, c.h]]), ['n', T`메모`, c.n]].map(([k, t, v]) => k === 'v' ? table || (c.v && !hide.v && !F.length ? `<div><dt>${T`활용형`}</dt><dd>${rich(c.v)}</dd></div>` : '') : v && !hide[k] ? `<div><dt>${t}</dt><dd>${k === 'n' ? rich(v) : yomi(v, c)}</dd></div>` : '').join('');
  const two = isKana(c) && window.SHAPES && SHAPES[C.bare(c.f)], shape = two ? `<div><dt>${T`같은 글자의 두 모양`}</dt><dd class="shapes">${[T`인쇄체`, T`손글씨`].map((t, i) => `<span><svg viewBox="0 0 1000 1000" aria-hidden="true"><path d="${two[i]}"/></svg><small>${t}</small></span>`).join('')}</dd></div>` : '';
  const box = cz || hide.kj ? '' : kanjiBox(c), extra = exs + (shape + box + more ? `<dl class="more">${shape + box + more}</dl>` : '');
  const vf = u[0] === 'v', askWord = u === 'r' || S.clue || h === 'type' && !cz && !vf;
  const pf = c.img && (c.imf || askWord || cz && !c.b) ? imgTag(c.img) : '', pb = show && c.img && !pf ? imgTag(c.img) : '';
  let face;
  if (h === 'listen' && !show) face = `${heard(c) ? `<p class="heard">${esc(heard(c))}</p>` : ''}${spk(true)}<p class="pron">${T`들리는 말을 떠올려 보세요`}</p>`;
  else if (h === 'pron' && !show) face = S.give === 'p' ? `<div class="word${size(c.p)}" ${/[\u3040-\u30ff]/.test(c.p) ? 'lang="ja"' : ''}>${esc(c.p)}</div>${own && (conf().read || 'own') === 'own' ? `<p class="pron">${esc(own)}</p>` : ''}${spk()}<p class="pron">${T`이 발음의 단어를 고르세요`}</p>` : `<div class="word${size(c.f)}" ${L}>${rich(c.f)}</div>${learning(c, u) && c.b ? `<p class="pron">${esc(C.bare(c.b).split('\n')[0])}</p>` : ''}<p class="pron">${T`이 단어의 발음을 고르세요`}</p>`;
  else if (vf) face = `${front}<p class="pron">${esc((c.b || '').split('\n')[0])}</p><div><p class="askf">${esc(formOf(c, u)[0])}</p></div>${show ? `<div class="ans"><div class="word" ${L}>${formHtml(c, rightOf(c, u))}</div>${(formOf(c, u)[1].match(/\(([^)]*)\)/) || [])[1] ? `<p class="pron">${esc(formOf(c, u)[1].match(/\(([^)]*)\)/)[1])}</p>` : ''}${spk()}${extra}</div>` : spk()}`;
  else if (h === 'gap' && !show) face = `${word}<div class="ans">${points(c, false, true)}</div>`;
  else if (askWord) face = pf + (term && !show ? `<p class="pron ask">${T`무엇에 대한 설명일까요?`}</p>` : '') + (mean || '') + (show ? `<div class="ans">${word}${spk()}${extra}</div>` : '');
  else if (cz) face = pf + `<div class="word${size(c.f)}" ${L}>${clozeHtml(c.f, u, show)}</div>` + (show ? `${spk()}${mean || extra || pb ? `<div class="ans">${pb}${mean}${extra}</div>` : ''}` : '');
  else face = pf + (show ? `${word}${spk()}<div class="ans">${pb}${mean}${extra}</div>` : `${front}${spk()}`);
  let foot;
  if (!show && h === 'type') foot = `<form data-f="type" style="display:grid;gap:8px"><input class="ui-input" id="k-typed" ${L} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${cz ? T`빈칸에 들어갈 말` : vf ? T`${esc(formOf(c, u)[0])} 쓰기` : T`단어 쓰기`}" aria-label="${T`답 쓰기`}" enterkeyhint="done"><button class="ui-main answer">${T`확인`}</button></form>`;
  else if (h === 'choice' || h === 'pron') foot = `<div class="opts">${S.opts.map((o, i) => { const a = answerOf(c, u), about = show && o !== a && i === S.choice ? aboutPick(c, u, o) : '', sub = underPick(c, u, o, show) || about, txt = pick(c, u, o); return `<button data-a="choose" data-v="${i}" class="${show ? o === a ? 'yes' : i === S.choice ? 'no' : '' : ''}"${show ? ' disabled' : ''}><span>${about ? `<s>${txt}</s>` : txt}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${show && o === a ? ic('check') : ''}</button>`; }).join('')}</div>${show ? '<div style="height:8px"></div>' + grades(c, u) : ''}`;
  else foot = show ? grades(c, u) : `<button class="ui-main answer" data-a="show">${T`답 보기`}</button>`;
  // 답이 길어도 바로 보이게 단추 바로 위에 둔다.
  if (show && h === 'type') foot = `<p class="wrote">${S.right ? T`맞았어요` : S.near ? `${T`오타인 것 같아요`} <s ${L}>${esc(S.typed)}</s>` : S.typed ? `${T`쓴 답`} <s ${L}>${esc(S.typed)}</s>` : T`쓰지 않고 넘김`}</p>` + foot;
  const r = k => S.main.concat(S.learn, [S.cur]).filter(x => { const s = (cards.get(x.c).s || {})[x.u]; return (s ? s.st === 2 ? 'r' : 'l' : 'n') === k; }).length;
  const s = (c.s || {})[u], now = s ? s.st === 2 ? 'r' : 'l' : 'n', lab = (k, t) => { const n = num(r(k)); return `<span class="num">${now === k ? `<b>${t} ${n}</b>` : `${t} ${n}`}</span>`; };
  const left = S.main.length + S.learn.length + 1;
  return `<div class="study"><div class="bar"><span><button class="ico" data-a="quit" aria-label="${T`그만하기`}">${ic('x')}</button><button class="ico" data-a="soundMenu" aria-label="${T`발음을 들려줄 때 고르기`}">${ic(when() === 'tap' ? 'mute' : 'say')}</button></span><b></b><span><button class="ico" data-a="undo" aria-label="${T`되돌리기`}"${S.undo.length ? '' : ' style="visibility:hidden"'}>${ic('undo')}</button><button class="ico" data-a="studyMenu" aria-label="${T`이 카드`}">${ic('more')}</button></span></div>
  <div class="prog"><i style="width:${Math.max(0, 100 - left / Math.max(S.all, left) * 100)}%"></i></div><div class="left">${S.cram ? `<span class="num">${S.drill ? T`${num(left)}문제 남음` : T`${num(left)}장 남음`}</span>` : lab('n', T`새 카드`) + lab('l', T`외우는 중`) + lab('r', T`복습`)}</div>
  <div class="deckbox${left > 1 ? ' two2' : ''}${left > 2 ? ' three3' : ''}"><div class="face${S.turn ? ' turn' : ''}" id="face"><div>${face}</div></div></div><div class="foot">${foot}</div></div>`;
};
let GRADES; onLang(() => { GRADES = [[1, T`몰라요`], [2, T`헷갈려요`], [3, T`알아요`], [4, T`쉬워요`]]; });
const missed = () => S.right === false && !S.near;
function grades(c, u) {
  if (S.cram) return `<div class="grades g2"><button data-a="grade" data-v="1" class="${missed() ? 'hot' : ''}">${T`몰라요`}</button><button data-a="grade" data-v="3" class="${missed() ? '' : 'hot'}">${T`알아요`}</button></div>`;
  const now = Date.now();
  // 고른 답과 단추에 적힌 날짜가 같도록 한 번만 계산한다.
  S.next = S.next && S.next.k === c.id + u + c.m ? S.next : { k: c.id + u + c.m, v: C.preview((c.s || {})[u], conf().keep, now) };
  const hot = missed() ? 1 : 3;
  return `<div class="grades">${GRADES.map(([g, l]) => `<button data-a="grade" data-v="${g}" class="${g === hot ? 'hot' : ''}">${l}<small>${C.gap(S.next.v[g].d - now)}</small></button>`).join('')}</div>`;
}
/** 아이폰 앱의 진동. hold 길게 누름, edge 밀어서 답이 정해지는 자리, ok 정답과 목표, no 오답, near 오타, tick 스위치. 자주 누르는 단추에는 넣지 않는다. */
const buzz = k => { if (native && native.buzz) native.buzz(k).catch(() => {}); };
const buzzAnswer = () => buzz(S.right ? 'ok' : S.near ? 'near' : 'no');
/** 오늘 목표를 막 채웠으면 한 번. 되돌렸다가 다시 눌러도 하루에 한 번만 */
function buzzGoal() { const day = C.dayKey(Date.now()); if (local._goal !== day && ((days()[day] || {}).n || 0) >= goalOf()) { putLocal('_goal', day); buzz('ok'); } }
function reveal() { S.shown = true; S.turn = true; render(); S.turn = false; voiceIt(true); }
function grade(g) {
  const cur = S.cur, c = cards.get(cur.c), u = cur.u, old = (c.s || {})[u], ms = Math.min(6e4, Date.now() - S.t0), t = Date.now();
  const snap = { cur, main: S.main.slice(), learn: S.learn.slice(), card: structuredClone(c), all: S.all, done: S.done, ok: S.ok, miss: S.miss.slice(), t };
  S.done++; if (g > 1) S.ok++; else if (!S.miss.some(x => x.c === cur.c && x.u === u)) S.miss.push({ c: cur.c, u });
  if (S.cram) { if (g === 1) S.main.splice(Math.min(S.main.length, 5), 0, cur); } else {
    const next = S.next.v[g];
    next.d += t - next.lr; next.lr = t; if (!old) next.f = t;
    saveCard({ ...c, s: { ...c.s, [u]: next } });
    if (next.st === 1 || next.st === 3) S.learn.push({ ...cur, d: next.d });
    snap.log = { n: 1, ms, [g > 1 ? 'ok' : 'no']: 1, ...(old ? {} : { fresh: 1 }), ...(old && old.st === 2 ? { rv: 1, rvok: g > 1 ? 1 : 0 } : {}) };
    log(snap.log); buzzGoal();
  }
  S.next = null;
  S.undo.push(snap); if (S.undo.length > 50) S.undo.shift();
  hush(); take(); render(true); voiceIt();
  const i = $('#k-typed'); if (i) i.focus();
}
function undo() {
  const o = S.undo.pop();
  if (!o) return;
  if (o.log) { saveCard(o.card); log(Object.fromEntries(Object.entries(o.log).map(([k, v]) => [k, -v])), o.t); }
  Object.assign(S, { main: o.main, learn: o.learn, all: o.all, done: o.done, ok: o.ok, miss: o.miss, next: null });
  S.main = o.main.slice(); S.learn = o.learn.slice(); S.main.unshift(o.cur);
  const learn = S.learn; S.learn = []; take(); S.learn = learn;
  render(true);
}
/* 뒤집은 뒤 옆으로 밀기: 왼쪽은 몰라요, 오른쪽은 알아요 */
let drag = null;
app.addEventListener('pointerdown', e => { const f = e.target.closest('#face'); if (f && !e.target.closest('button')) drag = { x: e.clientX, y: e.clientY, f, mouse: e.pointerType === 'mouse' }; });
app.addEventListener('pointermove', e => { if (!drag || drag.mouse || !S.shown) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > Math.abs(e.clientY - drag.y) && Math.abs(dx) > 12) { drag.on = true; drag.f.style.transform = `translateX(${dx * .6}px)`; drag.f.style.opacity = 1 - Math.min(.6, Math.abs(dx) / 400); } const far = !!drag.on && Math.abs(dx) > 90; if (far !== !!drag.far) { drag.far = far; buzz('edge'); } });
const drop = e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, on = drag.on, f = drag.f, still = Math.abs(dx) < 8 && Math.abs(e.clientY - drag.y) < 8;
  drag = null; f.classList.remove('turn'); f.style.transform = f.style.opacity = '';
  if (e.type === 'pointercancel') return;
  if (on && Math.abs(dx) > 90) grade(dx < 0 ? 1 : 3);
  else if (still && !S.shown && ['flip', 'listen'].includes(S.how)) reveal();
};
app.addEventListener('pointerup', drop); app.addEventListener('pointercancel', drop);
addEventListener('keydown', e => {
  if (V.n !== 'study' || !S || sheet.open || e.isComposing) return;
  const typing = e.target.tagName === 'INPUT';
  if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !typing) { e.preventDefault(); return undo(); }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || !S.cur) return;
  if (e.key === 'r') return act.say();
  if (!S.shown) {
    if (['choice', 'pron'].includes(S.how) && /^[1-4]$/.test(e.key)) act.choose(+e.key - 1);
    else if (['flip', 'listen'].includes(S.how) && [' ', 'Enter'].includes(e.key)) { e.preventDefault(); reveal(); }
  } else if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); grade(missed() ? 1 : 3); }
  else if (/^[1-4]$/.test(e.key)) grade(S.cram ? +e.key > 1 ? 3 : 1 : +e.key);
});

/* ================= 통계 ================= */
let WD; onLang(() => { WD = [T`일`, T`월`, T`화`, T`수`, T`목`, T`금`, T`토`]; });
const shift = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; };
const dayName = t => { const d = new Date(t); return T.lang === 'ko' ? T`${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}` : d.toLocaleDateString(LOCALE[T.ui], { month: 'short', day: 'numeric', weekday: 'short' }); };
const goalOf = () => conf().goal || 20;
/** 이어서 외운 날, 가장 길었던 기록, 하루 최고 */
function record(ds = days()) {
  const start = C.dayStart(), n = i => (ds[C.dayKey(shift(start, -i))] || {}).n || 0;
  let run = 0; for (let i = n(0) > 0 ? 0 : 1; n(i) > 0; i++) run++;
  const on = Object.keys(ds).filter(k => ds[k].n > 0).sort();
  let best = 0, len = 0, prev = '';
  for (const k of on) { len = prev && C.dayKey(shift(new Date(prev + 'T12:00').getTime(), 1)) === k ? len + 1 : 1; best = Math.max(best, len); prev = k; }
  return { run, best: Math.max(best, run), top: Math.max(0, ...on.map(k => ds[k].n)), today: n(0), n };
}
function goalBar(R = record()) {
  const g = goalOf(), left = g - R.today;
  const say = !R.today ? R.run ? T`오늘 외우면 ${R.run + 1}일째 이어집니다` : T`오늘 한 장부터 시작해 보세요` : left > 0 ? T`${left}번만 더 하면 오늘 목표를 채워요` : R.run > 1 ? T`목표를 채웠어요. ${R.run}일째 이어가는 중` : T`오늘 목표를 채웠어요`;
  return `<button class="goal num" data-a="goalMenu"><b>${say}</b><span class="meter"><i style="width:${Math.min(100, R.today / g * 100)}%"></i></span><span>${T`오늘 ${num(R.today)}번`} <em>${T`목표 ${num(g)}번`}</em></span></button>`;
}
/** 자주 잊은 카드. 잊은 횟수가 많고 어려운 것부터 */
const weakCards = () => live().filter(c => !c.z && !idle(c)).map(c => [c, Object.values(c.s || {}).reduce((a, s) => a + s.l * 10 + (s.r > 2 && s.i > 7 ? s.i : 0), 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
const STEP = { run: [3, 7, 14, 30, 50, 100, 200, 365], met: [10, 30, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 1e4], long: [5, 10, 30, 50, 100, 200, 500, 1000, 2000, 5000] };
const SPAN = () => [['w', T`주`], ['m', T`달`], ['y', T`년`]];
/** 한 기간의 기록. kind: w 주, m 달, y 년. off: 0은 지금, 1은 바로 앞. 앞 기간과는 같은 날수만큼 견준다. */
function span(kind, off, ds = days()) {
  const now = new Date(C.dayStart()), y = now.getFullYear(), m = now.getMonth(), at = (Y, M, D) => new Date(Y, M, D, 4);
  const range = o => kind === 'w' ? [0, 7].map(n => at(y, m, now.getDate() - now.getDay() - o * 7 + n)) : kind === 'm' ? [at(y, m - o, 1), at(y, m - o + 1, 1)] : [at(y - o, 0, 1), at(y - o + 1, 0, 1)];
  const read = (o, max = Infinity) => {
    const [from, to] = range(o), out = [];
    for (const d = new Date(from); d < to && out.length < max; d.setDate(d.getDate() + 1)) out.push({ t: +d, off: d > now, ...(ds[C.dayKey(+d + 36e5)] || {}) });
    return out;
  };
  const list = read(off), past = list.filter(d => !d.off), add = (a, k) => a.reduce((x, d) => x + (d[k] || 0), 0), [from, to] = range(off), loc = LOCALE[T.ui];
  const day = d => d.toLocaleDateString(loc, { month: 'short', day: 'numeric' });
  return { kind, off, list, from, n: add(past, 'n'), on: past.filter(d => d.n).length, ms: add(past, 'ms'), fresh: add(past, 'fresh'), rv: add(past, 'rv'), ok: add(past, 'rvok'), was: add(read(off + 1, past.length), 'n'), had: add(read(off + 1), 'n') > 0,
    top: past.reduce((a, d) => (d.n || 0) > (a.n || 0) ? d : a, {}), months: kind === 'y' ? Array.from({ length: 12 }, (_, i) => add(list.filter(d => new Date(d.t).getMonth() === i), 'n')) : [],
    name: kind === 'w' ? `${day(from)} – ${day(new Date(+to - 864e5))}` : from.toLocaleDateString(loc, kind === 'm' ? { year: 'numeric', month: 'long' } : { year: 'numeric' }) };
}
const took = ms => { const m = Math.round(ms / 6e4); return m < 60 ? T`${m}분` : m % 60 ? T`${Math.floor(m / 60)}시간 ${m % 60}분` : T`${m / 60}시간`; };
const mover = (a, P) => `<div class="mover"><button class="ico" data-a="${a}" data-v="1" aria-label="${T`이전 기간`}">${ic('back')}</button><b class="num">${P.name}</b><button class="ico" data-a="${a}" data-v="-1" aria-label="${T`다음 기간`}"${P.off ? '' : ' disabled'}>${ic('next')}</button></div>`;
function spanBox(ds) {
  const k = V.span || 'w', P = span(k, V.off || 0, ds), g = goalOf(), today = C.dayStart();
  if (locked() && (k !== 'w' || V.off > 1)) return `<h2>${T`기간별 기록`}</h2>${seg('span', k, SPAN(), T`기간`)}${mover('off', P)}<div class="ui-box upd"><p>${T`이번 주와 지난주는 무료로 볼 수 있습니다.`}</p><p class="note">${T`평생 이용권이 있으면 달과 해, 그 전 기록까지 볼 수 있습니다. 기록은 지금도 빠짐없이 쌓이고 있습니다.`}</p><button class="ui-main" data-a="shop">${T`구매 화면 보기`}</button></div>`;
  const bars = (a, name, label) => { const top = Math.max(1, ...a); return `<div class="bars still" style="--n:${a.length}" role="img" aria-label="${esc(P.name)}, ${T`${num(P.n)}번`}">${a.map((v, i) => `<span title="${name(i)} ${T`${num(v)}번`}"><i style="height:${v ? Math.max(3, v / top * 96) : 0}px"></i><em>${label(i)}</em></span>`).join('')}</div>`; };
  const plot = k === 'w' ? `<div class="week" role="img" aria-label="${esc(P.name)}, ${T`외운 날`} ${T`${num(P.on)}일`}">${P.list.map((d, i) => `<span class="${d.n >= g ? 'full' : d.n ? 'some' : ''}${C.dayKey(d.t + 36e5) === C.dayKey(today + 36e5) ? ' now' : ''}"><i>${d.n >= g ? ic('check') : d.n ? num(d.n) : ''}</i>${WD[i]}</span>`).join('')}</div>`
    : k === 'm' ? bars(P.list.map(d => d.n || 0), i => dayName(P.list[i].t), i => i % 7 ? '' : i + 1) : bars(P.months, i => T`${i + 1}월`, i => i + 1);
  const gap = P.n - P.was, facts = [[T`외운 횟수`, T`${num(P.n)}번`], [T`외운 날`, T`${num(P.on)}일`], [T`새로 만난 카드`, T`${num(P.fresh)}장`], P.ms >= 6e4 && [T`외운 시간`, took(P.ms)], P.rv && [T`기억률`, Math.round(P.ok / P.rv * 100) + '%'], P.top.n && k !== 'w' && [T`가장 많이 외운 날`, `${dayName(P.top.t)} · ${T`${num(P.top.n)}번`}`], P.had && [P.off ? T`그 전 기간보다` : { w: T`지난주 이맘때보다`, m: T`지난달 이맘때보다`, y: T`지난해 이맘때보다` }[k], gap ? (gap > 0 ? '+' : '−') + T`${num(Math.abs(gap))}번` : T`같음`]].filter(Boolean);
  return `<h2>${T`기간별 기록`}</h2>${seg('span', k, SPAN(), T`기간`)}${mover('off', P)}${plot}${P.n ? `<dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd class="num">${b}</dd></div>`).join('')}</dl>` : `<p class="note">${T`이 기간에는 외운 날이 없습니다.`}</p>`}`;
}
/** 단어장마다 만난 카드와 오래 기억하는 카드 */
function progress() {
  const by = new Map();
  for (const c of cards.values()) {
    if (!decks.has(c.d)) continue;
    const o = by.get(c.d) || { d: decks.get(c.d), t: 0, met: 0, long: 0, last: 0 }, s = Object.values(c.s || {}); by.set(c.d, o);
    o.t++; if (!s.length) continue; o.met++; if (Math.min(...s.map(x => x.st === 2 ? x.sd : 0)) >= 21) o.long++; o.last = Math.max(o.last, ...s.map(x => x.lr || 0));
  }
  return [...by.values()].filter(o => o.met).sort((a, b) => b.last - a.last);
}
function deckBox() {
  const all = progress(), some = V.allDecks ? all : all.slice(0, 5); if (!all.length) return '';
  return `<h2>${T`단어장별 진도`}</h2><ul class="next">${some.map(o => `<li><span><b>${esc(o.d.name.split('::').pop())}</b><em class="num">${num(o.met)} / ${T`${num(o.t)}장`}</em></span><span class="meter two"><i style="width:${o.met / o.t * 100}%"></i><i style="width:${o.long / o.t * 100}%"></i></span></li>`).join('')}</ul>
  <p class="legend"><span><i class="key met"></i>${T`만난 카드`}</span><span><i class="key"></i>${T`오래 기억하는 카드`}</span></p>${all.length > some.length ? `<button class="ui-soft" data-a="allDecks">${T`모두 보기`}</button>` : ''}`;
}
function nextBox(R, met, long) {
  return `<h2>${T`다음 기록까지`}</h2><ul class="next">${[['run', T`이어서 외우기`, R.run, n => T`${n}일`], ['met', T`만난 카드`, met, n => T`${n}장`], ['long', T`오래 기억하는 카드`, long, n => T`${n}장`]].map(([k, l, v, u]) => { const to = STEP[k].find(x => x > v) || v; return `<li><span><b>${l}</b><em class="num">${num(v)} / ${u(num(to))}</em></span><span class="meter"><i style="width:${v / (to || 1) * 100}%"></i></span></li>`; }).join('')}</ul>
  <p class="note num" style="margin-top:10px">${T`최고 기록: ${num(R.best)}일 연속, 하루 ${num(R.top)}번`}</p>`;
}
screens.stats = () => {
  const ds = days(), start = C.dayStart(), at = n => ds[C.dayKey(shift(start, n))] || {};
  const today = at(0), R = record(ds), run = R.run, weak = weakCards();
  let rv = 0, ok = 0;
  for (let i = 0; i < 30; i++) { rv += at(-i).rv || 0; ok += at(-i).rvok || 0; }
  const due = Array(14).fill(0), kinds = [0, 0, 0, 0, 0];
  for (const c of live()) {
    const s = Object.values(c.s || {});
    if (c.z) { kinds[4]++; continue; }
    if (!s.length) kinds[0]++; else { const w = Math.min(...s.map(x => x.st === 2 ? x.sd : 0)); kinds[w >= 21 ? 3 : w > 0 ? 2 : 1]++; }
    if (!idle(c)) for (const x of s) { const i = x.d < start + C.DAY ? 0 : Math.floor((x.d - start) / C.DAY); if (i < 14) due[i]++; }
  }
  const top = Math.max(1, ...due), pickB = V.b ?? 0, wd = new Date(start).getDay(), cells = 15 * 7 - (6 - wd);
  const heat = Array.from({ length: cells }, (_, i) => cells - 1 - i), best = Math.max(20, ...heat.map(n => at(-n).n || 0)), pickH = V.h ?? 0;
  const KIND = [[T`새 카드`, 'var(--card)'], [T`외우는 중`, 'color-mix(in srgb,var(--ink) 28%,var(--bg))'], [T`복습 중 (3주 안)`, 'color-mix(in srgb,var(--ink) 55%,var(--bg))'], [T`오래 기억 (3주 넘게)`, 'var(--ink)'], [T`쉬는 중`, 'var(--bg)']];
  const mins = Math.round((today.ms || 0) / 6e4);
  return `<div class="ui-top"><h1 class="ui-title">${T`통계`}</h1><button type="button" class="ui-set" data-a="story">${ic('image')}${T`이미지로 저장`}</button></div>
  ${goalBar(R)}
  <div class="three num"><div><b>${T`${num(run)}일`}</b><span>${T`이어서 외움`}</span></div><div><b>${T`${num(today.n || 0)}번`}</b><span>${T`오늘`}${mins ? ` · ${T`${mins}분`}` : ''}</span></div><div><b>${rv ? Math.round(ok / rv * 100) + '%' : '–'}</b><span>${T`30일 기억률`}</span></div></div>${today.n && !rv ? `<p class=\"note\">${T`기억률은 하루 넘게 지난 카드를 다시 볼 때부터 나옵니다.`}</p>` : ''}
  ${spanBox(ds)}
  <h2>${T`외운 날`}</h2><div class="heat" role="group" aria-label="${T`최근 15주 동안 외운 횟수`}">${heat.map(n => { const v = at(-n).n || 0; return `<button data-a="heat" data-v="${n}" class="${v ? 'l' + Math.max(1, Math.ceil(v / best * 4)) : ''}" aria-pressed="${n === pickH}" title="${T`${dayName(shift(start, -n))} ${v}번`}" aria-label="${T`${dayName(shift(start, -n))} ${v}번`}"></button>`; }).join('')}</div><p class="tellme num">${T`${dayName(shift(start, -pickH))} · ${num(at(-pickH).n || 0)}번 외움`}${at(-pickH).fresh ? T`, 새 카드 ${num(at(-pickH).fresh)}장` : ''}</p>
  ${deckBox()}
  ${nextBox(R, kinds[1] + kinds[2] + kinds[3], kinds[3])}
  ${weak.length ? `<h2>${T`자주 헷갈리는 카드`}</h2>${list(weak.slice(0, 5).map(cardRow))}<button class="ui-soft" data-a="weak" style="margin-top:10px">${T`이 카드들만 다시 보기`}</button>` : ''}
  <h2>${T`앞으로 볼 카드`}</h2><div class="bars" role="group" aria-label="${T`14일 동안 복습할 카드 수`}">${due.map((v, i) => `<button data-a="due" data-v="${i}" aria-pressed="${i === pickB}" title="${T`${dayName(shift(start, i))} ${v}장`}" aria-label="${T`${dayName(shift(start, i))} ${v}장`}"><i style="height:${v ? Math.max(3, v / top * 108) : 0}px"></i>${T.lang === 'en' ? WD[new Date(shift(start, i)).getDay()][0] : i ? WD[new Date(shift(start, i)).getDay()] : T`오늘`}</button>`).join('')}</div><p class="tellme num">${T`${dayName(shift(start, pickB))} · 복습 ${num(due[pickB])}장`}</p>
  <h2>${T`카드 상태`}</h2>${cards.size ? `<div class="stack" aria-hidden="true">${kinds.map((n, i) => n ? `<i style="flex:${n};background:${KIND[i][1]}${i === 4 || i === 0 ? ';box-shadow:inset 0 0 0 1px var(--faint)' : ''}"></i>` : '').join('')}</div>` : ''}<ul class="list">${KIND.map(([l, c], i) => `<li><div class="row"><i class="key" style="background:${c}"></i><span class="in"><span class="t"><b>${l}</b></span><span class="v num">${T`${num(kinds[i])}장`}</span></span></div></li>`).join('')}</ul>`;
};

/* ================= 저장용 이미지 =================
   1080x1920. 인스타그램 화면 요소가 겹치는 위 280px과 아래 330px은 비우고, 내용은 가운데에 모은다.
   여백과 글자 크기는 나의 책장의 저장용 이미지와 같다. */
const CW = 1080, CH = 1920, TOP = 280, BOT = 330, CL = 90, CR = 990, WIDE = CR - CL;
let ST = { k: 'day', off: 0, dark: 0, seed: 1 }, turn = 0;
const KINDS = () => [['day', T`오늘`], ['month', T`한 달`], ['year', T`한 해`], ['deck', T`단어장`], ['word', T`단어`]];
function storySheet() {
  const S1 = { month: 'm', word: 'm', year: 'y' }[ST.k], was = sheet.querySelector('.story');
  const top = `<h2>${T`이미지로 저장`}</h2>${seg('stKind', ST.k, KINDS(), T`이미지 종류`)}${S1 ? mover('stOff', span(S1, ST.off)) : `<div class="mover"><span class="ico"></span><b class="num">${dayName(C.dayStart())}</b><span class="ico"></span></div>`}`; // 종류를 바꿔도 창과 그림이 움직이지 않게 줄을 늘 둔다
  openSheet(`${top}<img class="story" alt="${T`저장할 이미지 미리보기`}"${was && was.src ? ` src="${was.src}"` : ''}><div class="storyopt">${seg('stTone', ST.dark, [[0, T`흰 배경`], [1, T`검은 배경`]], T`배경`)}${ST.k === 'word' ? `<button class="text" data-a="stMix">${T`다른 단어로`}</button>` : ''}</div><p class="note">${T`저장 단추가 듣지 않으면 그림을 길게 눌러 저장하세요.`}</p><div class="ui-acts"><button class="ui-main" data-a="stSave" disabled>${T`저장`}</button><button class="ui-soft" data-a="close">${T`닫기`}</button></div>`);
  drawStory().catch(() => toast(T`이미지를 만들지 못했습니다. 다시 시도해 주세요.`));
}
async function drawStory() {
  const me = ++turn, { k, dark } = ST, ink = dark ? '#f4f4f4' : '#111', sub = dark ? '#a3a3a3' : '#6b6b6b', rule = dark ? '#383838' : '#e2e2e2', paper = dark ? '#111' : '#fff';
  const ds = days(), start = C.dayStart(), R = record(ds), M = span({ year: 'y' }[k] || 'm', ST.off, ds), today = ds[C.dayKey(start + 36e5)] || {}, g0 = goalOf(), done = progress();
  const long = done.reduce((a, o) => a + o.long, 0), met = done.reduce((a, o) => a + o.met, 0), mix = id => { let h = 7 + ST.seed; for (const x of id) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0; return h; };
  const end = new Date(M.from); end.setMonth(end.getMonth() + 1);
  const learned = k === 'word' ? [...cards.values()].filter(c => { const f = Math.min(...Object.values(c.s || {}).map(x => x.f || x.lr || Infinity)); return f >= +M.from && f < +end && C.bare(c.f).length <= 40 && !LETTERS.test((decks.get(c.d) || {}).pk || ''); }).sort((a, b) => mix(a.id) - mix(b.id)) : [], words = learned.slice(0, 8);
  const face = getComputedStyle(document.body).fontFamily, all = words.map(c => C.bare(c.f + c.b)).join('') + done.slice(0, 7).map(o => o.d.name).join('') + document.body.innerText.slice(0, 4000) + sheet.innerText + T`나의 단어장` + M.name + dayName(start) + '0123456789%/–+·…';
  if (document.fonts) await Promise.race([Promise.all([400, 600, 700].map(w => document.fonts.load(`${w} 40px ${face}`, all))).catch(() => 0), new Promise(r => setTimeout(r, 4000))]);
  if (me !== turn) return;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH - TOP - BOT; const g = cv.getContext('2d'); let y = 0;
  const wide = (s, z, w) => { g.font = `${w} ${z}px ${face}`; return g.measureText(s).width; };
  const t = (s, X, Y, z, w = 400, col = ink, al = 'left', mw = 0) => { s = String(s); if (mw && wide(s, z, w) > mw) { while (s.length > 1 && wide(s + '…', z, w) > mw) s = s.slice(0, -1); s += '…'; } const W = wide(s, z, w); g.fillStyle = col; g.textAlign = al; g.fillText(s, X, Y); return W; };
  const line = (h = 2, col = rule) => { g.fillStyle = col; g.fillRect(CL, y, WIDE, h); };
  const box = (X, Y, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(X, Y, Math.max(w, h > 20 ? 0 : r * 2), h, r); g.fill(); };
  const title = (s, right = '') => { const w = right ? wide(right, 40, 600) + 40 : 0; let z = 84; while (z > 48 && wide(s, z, 700) > WIDE - w) z -= 4; t(s, CL, y + 76, z, 700, ink, 'left', WIDE - w); if (right) t(right, CR, y + 72, 40, 600, ink, 'right'); y += 116; line(3, ink); y += 44; };
  const nums = a => { a.forEach(([name, v], i) => { const X = CL + i * WIDE / a.length, w = WIDE / a.length - 24; t(name, X, y + 28, 28, 400, sub, 'left', w); let z = 56; while (z > 30 && wide(v, z, 600) > w) z -= 2; t(v, X, y + 92, z, 600); }); y += 132; };
  const mark = d => d.n ? `rgba(${dark ? '244,244,244' : '17,17,17'},${[.22, .42, .7, 1][Math.min(3, Math.ceil(d.n / Math.max(g0, 1) * 3) - 1)]})` : dark ? '#242424' : '#f1f1f3';
  const none = s => { t(s, CL, y + 40, 36, 400, sub, 'left', WIDE); y += 60; };
  let name = '';
  if (k === 'day') {
    name = C.dayKey(start + 36e5); title(dayName(start));
    t(T`오늘 외운 횟수`, CL, y + 30, 32, 400, sub); t(num(today.n || 0), CL - 8, y + 250, 260, 700); y += 300;
    box(CL, y, WIDE, 14, 7, rule); if (today.n) box(CL, y, WIDE * Math.min(1, today.n / g0), 14, 7, ink); y += 14;
    t(T`목표 ${num(g0)}번`, CL, y + 46, 30, 400, sub); t(Math.round((today.n || 0) / g0 * 100) + '%', CR, y + 46, 30, 600, ink, 'right'); y += 100;
    nums([[T`이어서 외움`, T`${num(R.run)}일`], [T`새 카드`, T`${num(today.fresh || 0)}장`], [T`외운 시간`, took(today.ms || 0)]]); line(); y += 40;
    const W = span('w', 0, ds), cw = WIDE / 7; W.list.forEach((d, i) => { const X = CL + cw * (i + .5), full = d.n >= g0; g.fillStyle = full ? ink : mark({ n: 0 }); g.beginPath(); g.arc(X, y + 48, 46, 0, 7); g.fill(); if (d.n) t(num(d.n), X, y + 60, 32, 600, full ? paper : ink, 'center'); t(WD[i], X, y + 144, 30, 400, sub, 'center'); }); y += 160;
  } else if (k === 'month') {
    name = M.name; title(M.name); nums([[T`외운 날`, T`${num(M.on)}일`], [T`외운 횟수`, T`${num(M.n)}번`], [T`새로 만난 카드`, T`${num(M.fresh)}장`]]);
    const cw = (WIDE + 12) / 7, first = M.from.getDay(), n = Math.ceil((first + M.list.length) / 7), ch = Math.min(cw, 660 / n); WD.forEach((w, i) => t(w, CL + cw * i + (cw - 12) / 2, y + 30, 28, 400, sub, 'center')); y += 52;
    M.list.forEach((d, i) => { const c = first + i, X = CL + c % 7 * cw, Y = y + Math.floor(c / 7) * ch, strong = d.n > g0 * .67; box(X, Y, cw - 12, ch - 12, 18, mark(d)); t(i + 1, X + (cw - 12) / 2, Y + ch / 2 + 4, 32, d.n ? 600 : 400, strong ? paper : d.n ? ink : sub, 'center'); }); y += n * ch + 6;
    if (M.top.n) { line(); y += 12; t(T`가장 많이 외운 날`, CL, y + 48, 30, 400, sub); t(`${dayName(M.top.t)} · ${T`${num(M.top.n)}번`}`, CR, y + 48, 34, 600, ink, 'right', 620); y += 66; }
  } else if (k === 'year') {
    name = M.name; title(M.name); nums([[T`외운 날`, T`${num(M.on)}일`], [T`외운 횟수`, T`${num(M.n)}번`], [T`새로 만난 카드`, T`${num(M.fresh)}장`]]); y += 20;
    const cw = WIDE / 12, H = 400, best = Math.max(1, ...M.months); M.months.forEach((v, i) => { const h = v ? Math.max(8, v / best * H) : 0, X = CL + cw * i; if (v) { box(X + 9, y + 40 + H - h, cw - 18, h, Math.min(8, h / 2), v === best ? ink : dark ? '#7d7d7d' : '#a9a9ae'); t(num(v), X + cw / 2, y + 28 + H - h, 24, 600, v === best ? ink : sub, 'center'); } t(i + 1, X + cw / 2, y + H + 84, 28, 400, sub, 'center'); }); y += H + 40; line(); y += 76; line();
    for (const [a, b] of [[T`오래 기억하는 카드`, T`${num(long)}장`], [T`가장 길게 이어 외운 날`, T`${num(R.best)}일`], M.top.n && [T`가장 많이 외운 날`, `${dayName(M.top.t)} · ${T`${num(M.top.n)}번`}`]].filter(Boolean)) { t(a, CL, y + 58, 30, 400, sub); t(b, CR, y + 58, 34, 600, ink, 'right', 560); y += 84; line(); }
  } else if (k === 'deck') {
    name = T`단어장`; title(T`단어장별 진도`); nums([[T`만난 카드`, T`${num(met)}장`], [T`오래 기억하는 카드`, T`${num(long)}장`]]); line(); y += 34;
    for (const o of done.slice(0, 7)) { const v = `${num(o.met)} / ${T`${num(o.t)}장`}`, w = t(v, CR, y + 40, 30, 400, sub, 'right'); t(o.d.name.split('::').pop(), CL, y + 40, 38, 600, ink, 'left', WIDE - w - 40); y += 64; box(CL, y, WIDE, 14, 7, rule); box(CL, y, WIDE * o.met / o.t, 14, 7, dark ? '#7d7d7d' : '#a9a9ae'); if (o.long) box(CL, y, WIDE * o.long / o.t, 14, 7, ink); y += 54; }
    if (!done.length) none(T`아직 외운 카드가 없습니다.`);
  } else {
    name = M.name + ' ' + T`단어`; title(T`새로 외운 단어`, T`${num(learned.length)}장`); t(M.name, CL, y + 8, 32, 400, sub); y += 44;
    for (const c of words) { t(C.bare(c.f).replace(/\s+/g, ' '), CL, y + 56, 46, 700, ink, 'left', WIDE); t(C.bare(String(c.b || '').split('\n')[0]).replace(/\s+/g, ' '), CL, y + 98, 30, 400, sub, 'left', WIDE); y += 118; line(); }
    if (!words.length) none(T`이 기간에는 외운 날이 없습니다.`);
  }
  const out = document.createElement('canvas'); out.width = CW; out.height = CH; const G = out.getContext('2d'); G.fillStyle = paper; G.fillRect(0, 0, CW, CH); G.drawImage(cv, 0, TOP + 80); // 어느 그림이나 제목이 같은 자리에서 시작한다
  G.font = `600 28px ${face}`; G.fillStyle = sub; G.textAlign = 'center'; G.fillText(T`나의 단어장`, CW / 2, CH - BOT - 14); // 앱 이름. 그 아래는 인스타그램 단추가 덮는 자리다
  // 크롬의 toBlob은 한가할 때까지 미뤄 6초 넘게 걸릴 때가 있어 바로 만드는 쪽을 쓴다.
  const raw = atob(out.toDataURL('image/png').split(',')[1]), png = new Blob([Uint8Array.from(raw, x => x.charCodeAt(0))], { type: 'image/png' }); if (me !== turn) return;
  ST.png = png; ST.file = `${T`나의 단어장`}-${name.replace(/[\\/:*?"<>|.]/g, ' ').trim()}.png`;
  const img = sheet.querySelector('.story'), b = sheet.querySelector('[data-a=stSave]'); if (!img || !b) return;
  if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(png); b.disabled = false;
}

/* ================= 설정 ================= */
const SHOWN = () => [['w', T`쓰는 상황`], ['v', T`활용형 (과거형, 명사형 등)`], ['k', T`함께 쓰는 말`], ['y', T`비슷한 말·반대말`], ['h', T`도움말`], ['kj', T`한자 풀이 (일본어)`], ['em', T`그림문자`]];
const EXS = () => [['one', T`하나씩 무작위`], ['all', T`모두`], ['none', T`안 보기`]];
/** 목소리 고르기 한 줄 */
const voiceRow = l => { const vs = voicesFor(l), cf = conf(); return setSel(T`${LANGS[l] || l} 목소리`, `data-voice="${l}" id="k-v-${l}"`, [['', vs.length ? T`알아서 고르기` : T`휴대폰 기본`], ...(claudeTts ? [['claude', T`Claude 목소리`], ...(mainLang(l) === 'en' ? CLAUDE_VOICES.map(v => ['claude:' + v, `Claude ${v[0].toUpperCase()}${v.slice(1)}`]) : [])] : []), ...vs.map(v => [v.voiceURI, v.name])], (pickedVoice(vs, cf.voices[l]) || {}).voiceURI || cf.voices[l] || '', `<button class="ico" data-a="tryVoice" data-v="${l}" aria-label="${T`들어 보기`}">${ic('say')}</button>`); };
const speedRow = () => setSel(T`빠르기`, 'data-s="speed" id="k-speed"', [[.7, T`느리게`], [.85, T`조금 느리게`], [1, T`보통`], [1.2, T`빠르게`]], conf().speed);
/** 예문 아래에 읽는 법을 적을 말이 있는가: 일본어와 중국어 */
const readable2 = l => ['ja', 'zh'].includes(String(l).slice(0, 2)) && String(l).slice(0, 2) !== T.lang;
const readRow = () => setSel(T`예문 읽는 법`, 'data-s="read" id="k-read"', [['own', T.lang === 'ko' ? T`한글로` : T`로마자로`], ['org', T`가나·병음으로`], ['none', T`안 보기`]], conf().read || 'own');
const kjRow = () => setSel(T`일본어 한자`, 'data-s="kj" id="k-kj"', [['auto', T`알아서 (히라가나부터)`], ['kana', T`히라가나로`], ['ruby', T`한자 위에 히라가나`], ['kanji', T`한자만`]], kjSet(), kjSet() === 'auto' ? `<p class="note">${T`새 단어는 히라가나로, 외운 뒤에는 한자 위에 히라가나를 달아, 오래 기억하면 한자만 보여 줍니다.`}</p>` : '');
const partBox = () => { const cf = conf(), h = cf.hide || {}; return `<p class="note" style="margin:10px 0 8px">${T`예문`}</p>${seg('exMode', cf.ex || 'one', EXS(), T`예문 보기`)}<div style="height:6px"></div>${list(SHOWN().map(([k, l]) => row('part', l, { sw: !h[k], data: `data-v="${k}"` })))}`; };
const again = () => { render(); if (sheet.open) act.partMenu(); };
/** 설정 한 줄: 왼쪽에 이름, 오른쪽에 지금 값 */
const setSel = (label, at, opts, cur, more = '') => `<li class="set"><label><span class="t">${label}</span><select class="pickv" ${at}>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>${more}</li>`;
const setGo = (a, label, v, note = '') => `<li class="set"><button data-a="${a}"><span class="t">${label}${note ? `<small>${note}</small>` : ''}</span><span class="v">${v}${ic('next')}</span></button></li>`;
const setBox = (title, rows, note = '') => `<h2>${title}</h2><ul class="setbox">${rows.join('')}</ul>${note ? `<p class="tail" style="margin:6px 14px 0">${note}</p>` : ''}`;
screens.settings = () => {
  const cf = conf(), h = cf.hide || {}, langs = [...new Set([...decks.values()].map(d => d.lang).filter(Boolean))], on = SHOWN().filter(p => !h[p[0]]).length;
  const where = cloudOk ? dirty.size ? T`계정에 저장하고 있습니다` : T`내 Claude 계정에 저장했습니다. 다른 기기에서 열어도 이어집니다.` : cloudSay || (window.claude && claude.use ? T`계정에 연결하고 있습니다. 지금은 이 기기에 저장합니다.` : native ? T`이 휴대폰에 저장합니다. 앱을 지우면 함께 사라지니 가끔 백업해 주세요.` : idb ? T`이 브라우저에만 저장합니다. 가끔 백업해 주세요.` : T`이 브라우저가 저장을 막고 있어 닫으면 사라집니다. 백업 파일을 저장해 주세요.`);
  return head(T`설정`) + (native && pro !== null ? setBox(T`이용권`, [setGo('shop', T`평생 이용권`, pro ? T`이용 중` : '')]) : '') + setBox(T`화면 언어`, [setSel(T`언어`, 'data-s="ui" id="k-ui"', [['', T`시스템 언어`], ...Object.entries(T.langs)], cf.ui || '')])
  + setBox(T`외우기`, [setSel(T`하루 새 카드`, 'data-s="day" id="k-day"', [5, 10, 15, 20, 30, 50, 100].map(n => [n, T`${n}장`]), cf.day), setSel(T`목표 기억률`, 'data-s="keep" id="k-keep"', [[.8, T`80% (적게 보기)`], [.85, '85%'], [.9, T`90% (보통)`], [.95, T`95% (자주 보기)`]], cf.keep), setSel(T`예문`, 'data-s="ex" id="k-ex"', EXS(), cf.ex || 'one'), setGo('partMenu', T`답에 보여 줄 것`, on === SHOWN().length ? T`모두` : T`${on}가지`)], T`하루 새 카드는 앞으로 만들 단어장에 쓰입니다. 이미 있는 단어장은 그 단어장의 설정에서 바꿉니다.`)
  + setBox(T`발음`, [setSel(T`들려줄 때`, 'data-s="voice" id="k-when"', WHEN, when()), speedRow(), ...(langs.some(readable2) ? [readRow()] : []), ...(langs.some(l => String(l).startsWith('ja')) && T.lang !== 'ja' ? [kjRow()] : []), hearRow(), ...(langs.length ? langs : [TEXTS[T.ui].sampleLang]).map(voiceRow)], T`듣기 방법으로 외울 때는 언제나 먼저 들려줍니다.`)
  + setBox(T`저장`, [setGo('backup', T`백업 파일 저장`, '', T`카드, 외운 기록, 그림, 소리를 모두 담습니다`), setGo('pickFile', T`백업 파일 불러오기`, ''), cards.size ? setGo('csv', T`카드를 CSV로 내보내기`, '', T`엑셀이나 안키에서 열 수 있습니다`) : ''], where)
  + `<ul class="setbox" style="margin-top:22px">${setGo('licenses', T`오픈소스 라이선스`, '')}</ul>`;
};
const VOICE_TRY = { en: 'Practice makes perfect.', ja: '毎日少しずつ覚えましょう。', zh: '每天学一点。', es: 'Poco a poco se llega lejos.', fr: 'Petit à petit, l’oiseau fait son nid.', de: 'Übung macht den Meister.', ko: '매일 조금씩 외워요.' };
const base64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
async function download(filename, data, type) {
  if (native) return toast(await (data instanceof Blob ? native.save(filename, '', await base64(data)) : native.save(filename, data)).catch(() => false) ? T`파일을 저장했습니다` : T`파일을 저장하지 않았습니다`);
  if (window.claude && claude.use) {
    if (!downloads) return toast(T`여기서는 파일을 저장할 수 없습니다`);
    try { await downloads.save({ filename, data }); toast(T`파일을 저장했습니다`); } catch (e) { toast(T`파일을 저장하지 않았습니다`); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
function askRestore(j) {
  const n = Object.entries(j.docs || {}).reduce((a, [k, d]) => a + (k[0] === 'k' ? Object.values(d.cards).filter(c => !c.del).length : 0), 0);
  confirmSheet(T`백업을 불러올까요?`, T`카드 ${num(n)}장이 들어 있습니다. 지금 있는 카드와 합치고, 같은 카드는 나중에 고친 쪽을 남깁니다.`, T`불러오기`, () => {
    takeMedia(j);
    // 새로 깐 앱이면 먼저 만진 설정이 있어도 백업의 설정을 쓴다.
    const mine = docs.get('set'), his = j.docs.set; if (mine && his) { const old = !cards.size || (his.m || 0) > (mine.m || 0); j.docs.set = { ...(old ? mine : his), ...(old ? his : mine), m: Date.now() }; }
    for (const k in j.docs) if (/^(d-|k-|s-|set$)/.test(k)) { absorb(k, j.docs[k]); save(k); }
    stack.length = 0; V = { n: 'home' }; render(true); toast(T`백업을 불러왔습니다`);
  });
}

/* ================= 아래에서 올라오는 창, 알림 ================= */
let onYes = null, toastTimer = 0, onUndo = null;
function openSheet(html) { unpop(); sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
/** 누른 단추 바로 위에 뜨는 작은 창. 왼쪽 단추면 왼쪽으로, 오른쪽 단추면 오른쪽으로 펼치고 화면 밖으로는 나가지 않는다. */
let popFrom = null;
function openPop(b, label, rows) {
  openSheet(list(rows)); popFrom = b; b.setAttribute('aria-expanded', 'true'); sheet.setAttribute('aria-label', label); sheet.classList.add('pop');
  const r = b.parentElement.getBoundingClientRect(), w = Math.ceil(sheet.getBoundingClientRect().width), W = document.documentElement.clientWidth, mid = r.left + r.width / 2;
  const side = Math.abs(mid - W / 2) >= 2 && mid < W / 2 ? 'right' : 'left', x = side === 'right' ? W - r.right : Math.abs(mid - W / 2) < 2 ? mid - w / 2 : r.left;
  sheet.style[side] = Math.max(16, Math.min(x, W - 16 - w)) + 'px'; sheet.style.bottom = innerHeight - r.top + 8 + 'px';
}
function unpop() { if (!popFrom) return; popFrom.removeAttribute('aria-expanded'); popFrom = null; sheet.classList.remove('pop'); sheet.removeAttribute('aria-label'); sheet.removeAttribute('style'); }
sheet.addEventListener('close', () => { if (!sheet.open) unpop(); });
addEventListener('resize', () => { if (popFrom) sheet.close(); });
function confirmSheet(t, say, yes, f) { onYes = f; openSheet(`<h2>${esc(t)}</h2><p class="note">${esc(say)}</p><div class="ui-acts"><button class="ui-main" data-a="yes">${esc(yes)}</button><button class="ui-soft" data-a="close">${T`취소`}</button></div>`); }
function toast(t, undoIt) {
  onUndo = undoIt; toastEl.innerHTML = `<span>${esc(t)}</span>${undoIt ? `<button data-a="toastUndo">${T`되돌리기`}</button>` : ''}`; toastEl.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, undoIt ? 7000 : 3500);
}
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
function deckSheet(d) {
  const mineToo = d ? family(d) : new Set(), up = d ? d.name.split('::').slice(0, -1).join('::') : '', ups = sorted().filter(x => !mineToo.has(x.id));
  const N = d || { name: '', lang: TEXTS[T.ui].sampleLang, day: conf().day };
  openSheet(`<form data-f="deck"><h2>${d ? T`단어장 설정` : T`새 단어장`}</h2><label class="ui-label">${T`이름`}<input class="ui-input" name="name" id="k-dname" required maxlength="80" value="${esc(N.name.split('::').pop())}" placeholder="${T`토익 단어`}"></label>
  <div class="two"><label class="ui-label">${T`언어`}<select class="ui-input" name="lang">${langOpts(T`카드마다 알아서`).map(([v, l]) => `<option value="${v}"${(N.lang || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label class="ui-label">${T`목적`}<select class="ui-input" name="use">${useOpts(T`정하지 않음`).map(([v, l]) => `<option value="${v}"${useOf(N) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
  ${ups.length ? `<label class="ui-label">${T`어느 단어장 안에 넣을까요?`}<select class="ui-input" name="up"><option value="">${T`따로 두기`}</option>${up && !ups.some(x => x.name === up) ? `<option selected>${esc(up)}</option>` : ''}${ups.map(x => `<option value="${esc(x.name)}"${x.name === up ? ' selected' : ''}>${esc(x.name.replace(/::/g, ' › '))}</option>`).join('')}</select></label>` : ''}
  <label class="ui-label">${T`하루 새 카드`}<select class="ui-input" name="day">${[...new Set([0, 5, 10, 15, 20, 30, 50, 100, 9999, N.day ?? 20])].sort((a, b) => a - b).map(n => `<option value="${n}"${(N.day ?? 20) === n ? ' selected' : ''}>${n === 9999 ? T`제한 없음` : T`${n}장`}</option>`).join('')}</select></label>
  <div style="margin-top:8px"><button type="button" class="row last cmd" style="padding:0" role="switch" aria-checked="${!!N.rev}" data-a="flip" id="d-rev"><span class="in" style="padding-right:0"><span class="t"><b>${T`뜻→단어도 묻기`}</b><small>${T`카드 하나를 양쪽으로 외웁니다`}</small></span><i class="sw"></i></span></button></div>
  ${d ? `<div class="texts">${d.pk && shut().has(d.id) ? '' : `<button type="button" class="text" data-a="deckCsv">${T`CSV로 내보내기`}</button>`}<button type="button" class="text" data-a="deckDel">${T`단어장 지우기`}</button></div>` : ''}<div class="ui-acts"><button class="ui-main">${T`저장`}</button><button type="button" class="ui-soft" data-a="close">${T`취소`}</button></div></form>`);
}

/** 단어장과 그 안에 든 단어장에 일시정지(off)나 보관(arc)을 적거나 지운다. */
function mark(id, k, on, offSay) {
  const d = decks.get(id), to = d[k] ? 0 : 1, ds = [...family(d)].map(i => structuredClone(decks.get(i)));
  if (sheet.open) sheet.close();
  ds.forEach(x => saveDeck({ ...x, [k]: to })); settle(); toast(to ? on : offSay, () => ds.forEach(saveDeck));
}
/** 보관함이 비면 내 단어장으로 돌아간다. */
function settle() { if (V.n === 'arch' && !away().length) { stack.length = 0; V = { n: 'home' }; } render(); }

/* ================= 누르기 ================= */
const act = {
  tab: v => tab(v), back, close: () => sheet.close(), yes: () => { sheet.close(); onYes(); }, flip: (v, b) => b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'),
  toastUndo: () => { toastEl.hidden = true; if (onUndo) onUndo(); render(); },
  settings: () => go('settings'), ui: v => { setConf({ ui: v }); render(); }, deck: v => go('deck', { id: v }), study: () => startStudy(), cram: () => startStudy(true), view: v => { setConf({ view: v }); render(); }, when: v => { setConf({ voice: v }); if (sheet.open) act.soundMenu(); render(); },
  group: (v, b) => go('group', { by: b.dataset.by, v, id: b.dataset.id }),
  soundMenu: () => {
    const l = S && S.cur ? langOf(cards.get(S.cur.c)) : '';
    openSheet(`<h2>${T`발음`}</h2><p class="note" style="margin:0 0 8px">${T`들려줄 때`}</p>${seg('when', when(), WHEN, T`발음을 들려줄 때`)}<ul class="setbox in" style="margin-top:14px">${(l ? voiceRow(l) : '') + speedRow() + (readable2(l) ? readRow() : '') + (String(l).startsWith('ja') && T.lang !== 'ja' ? kjRow() : '') + (l && !isTerm(cards.get(S.cur.c)) ? hearRow() : '')}</ul><div class="ui-acts"><button class="ui-main" data-a="close">${T`확인`}</button></div>`);
  }, mode: v => { setConf({ mode: v }); render(); }, modeT: v => { setConf({ modeT: v }); render(); },
  deckMenu: () => deckSheet(decks.get(V.id)), newDeck: () => room() ? deckSheet() : full(), shop: () => shopSheet(),
  buy: async v => {
    const b = sheet.querySelector('[data-a=buy]'); b.disabled = true;
    const r = await native.buy(v).catch(() => 'fail'); if (r === 'cancel') { b.disabled = false; return; }
    if (sheet.open) sheet.close();
    if (r === 'done') { setPro([...own, v]); if (v !== 'full' && !packDeck(v)) act.pack(v); }
    toast(r === 'done' ? v === 'full' ? T`평생 이용권을 쓸 수 있습니다` : T`단어장을 구매했습니다` : r === 'pending' ? T`승인을 기다리고 있습니다. 승인되면 자동으로 열립니다` : T`결제하지 못했습니다. 잠시 뒤 다시 시도해 주세요`);
  },
  rebuy: async () => {
    const r = await native.restore().catch(() => []); if (sheet.open) sheet.close(); if (r.length) setPro(r);
    toast(r.length ? T`구매를 복원했습니다` : T`구매 내역을 찾지 못했습니다. 구매한 애플 계정인지 확인해 주세요`);
  },
  deckCsv: () => { const d = decks.get(V.id); sheet.close(); download(d.name.replace(/[\\/:*?"<>|]+/g, '-') + '.csv', C.toCsv(inDeck(d).sort((a, b) => a.c - b.c), c => decks.get(c.d).name, TEXTS[T.ui].csv), 'text/csv'); },
  // 단어장을 길게 누르면 나오는 창
  hold: v => {
    const d = decks.get(v), o = { data: `data-v="${v}"`, next: false };
    openSheet(`<h2>${esc(d.name.split('::').pop())}</h2>${list([d.arc ? '' : row('rest', d.off ? T`다시 학습하기` : T`일시정지`, { ...o, icon: d.off ? 'play' : 'pause', note: d.off ? '' : T`다시 시작할 때까지 오늘 볼 카드에 나오지 않습니다` }),
      row('keep', d.arc ? T`보관함에서 꺼내기` : T`보관하기`, { ...o, icon: 'box', note: d.arc ? '' : T`학습을 멈추고 보관함으로 옮깁니다` }), row('deckDel', T`지우기`, { ...o, icon: 'trash', note: T`카드와 외운 기록까지 지웁니다` })])}<div class="ui-acts"><button class="ui-soft" data-a="close">${T`취소`}</button></div>`);
  },
  rest: v => mark(v, 'off', T`학습을 일시정지했습니다`, T`다시 학습합니다`), keep: v => mark(v, 'arc', T`보관함으로 옮겼습니다`, T`보관함에서 꺼냈습니다`), arch: () => go('arch'),
  deckDel: v => {
    const d = decks.get(v || V.id), mine = inDeck(d), ds = [...family(d)].map(i => structuredClone(decks.get(i)));
    confirmSheet(T`단어장을 지울까요?`, T`'${d.name}'의 카드 ${num(mine.length)}장과 외운 기록을 지웁니다.`, T`지우기`, () => {
      const undoCards = removeCards(mine);
      for (const x of ds) { save('d-' + x.id, { id: x.id, del: 1, m: Date.now() }); decks.delete(x.id); }
      if (V.n === 'deck') { stack.length = 0; V = { n: 'home' }; render(true); } else settle();
      toast(T`단어장을 지웠습니다`, () => { ds.forEach(saveDeck); undoCards(); });
    });
  },
  findIn: v => { stack.length = 0; V = { n: 'find', d: v }; render(true); },
  filter: v => { V.f = v; V.show = 0; render(); }, showMore: () => { V.show = (V.show || 100) + 200; render(); },
  select: () => { V.sel = V.sel ? null : []; render(); },
  pick: v => { V.sel = V.sel.includes(v) ? V.sel.filter(x => x !== v) : [...V.sel, v]; render(); },
  bulk: v => {
    if (v === 'all') { const all = found().map(c => c.id); V.sel = V.sel.length === all.length ? [] : all; return render(); }
    const L = V.sel.map(id => cards.get(id)).filter(Boolean);
    if (!L.length) return toast(T`카드를 먼저 골라 주세요`);
    const old = L.map(c => structuredClone(c)), undoAll = () => old.forEach(saveCard);
    if (v === 'move') return openSheet(`<h2>${T`어디로 옮길까요?`}</h2>${list(usable().map(d => row('moveTo', esc(d.name.replace(/::/g, ' › ')), { data: `data-v="${d.id}"`, next: false })))}`);
    if (v === 'del') { const u = removeCards(L); V.sel = null; render(); return toast(T`${num(L.length)}장을 지웠습니다`, u); }
    const on = !L.every(c => c[v]);
    for (const c of L) saveCard({ ...c, [v]: on ? 1 : 0 });
    V.sel = null; render();
    toast(v === 'fl' ? on ? T`${num(L.length)}장에 별표를 달았습니다` : T`${num(L.length)}장에서 별표를 뗐습니다` : on ? T`${num(L.length)}장을 쉬게 했습니다` : T`${num(L.length)}장을 다시 외웁니다`, undoAll);
  },
  moveTo: v => { const L = V.sel.map(id => cards.get(id)).filter(Boolean); if (L.filter(c => c.d !== v).length > space(decks.get(v))) return crowded(); const old = L.map(c => structuredClone(c)); for (const c of L) saveCard({ ...c, d: v }); sheet.close(); V.sel = null; render(); toast(T`${num(L.length)}장을 옮겼습니다`, () => old.forEach(saveCard)); },
  card: v => { const c = cards.get(v); go('edit', { ...EDIT(c), id: v }); },
  newCard: v => { const ds = usable(); if (!ds.length) return act.newDeck(); go('edit', { ...EDIT({ d: v || (ds.find(d => d.id === local._last) || ds[0]).id }) }); },
  saveCard: () => {
    if (!(V.f || '').trim()) return toast(T`단어를 적어 주세요`);
    if ((!V.id || (cards.get(V.id) || {}).d !== V.d) && space(decks.get(V.d)) < 1) return crowded();
    const c = { d: V.d, f: V.f.trim(), b: (V.b || '').trim(), p: (V.p || '').trim(), r: (V.r || '').trim(), j: (V.j || '').trim(), e: '', x: '', ...exIn(V.e || '', V.x || ''), w: (V.wh || '').trim(), v: (V.fm || '').trim(), n: (V.memo || '').trim(), t: tagKeep(V.id, V.t), img: V.img || '', imf: V.imf ? 1 : 0, snd: V.snd || '', em: (V.em || '').trim(), o: (V.o || '').trim(), k: (V.k || '').trim(), y: (V.syn || '').trim(), h: (V.h || '').trim(), fl: V.fl ? 1 : 0, z: V.z ? 1 : 0 };
    putLocal('_last', V.d);
    if (V.id) { saveCard({ ...(cards.get(V.id) || { id: V.id, c: Date.now(), s: {} }), ...c }); back(); toast(T`저장했습니다`); if (V.n === 'study') { S.next = null; render(); } } else { addCard(c); const d = V.d; V = { n: 'edit', ...EDIT({ d }) }; render(true); $('#k-f').focus(); toast(T`카드를 넣었습니다. 이어서 쓸 수 있습니다`); }
  },
  oneFlag: () => { V.fl = !V.fl; render(); }, oneRest: () => { V.z = !V.z; render(); },
  oneReset: () => { const c = structuredClone(cards.get(V.id)); saveCard({ ...c, s: {} }); render(); toast(T`처음부터 다시 외웁니다`, () => saveCard(c)); },
  oneDel: () => { const u = removeCards([cards.get(V.id)]); if (S) S.undo = []; back(); toast(T`카드를 지웠습니다`, u); },
  photo: () => pickFile('image/*', l => addPhoto(l[0])), noPhoto: () => { V.img = ''; render(); }, imgFront: () => { V.imf = !V.imf; render(); }, moreFields: () => { V.more = 1; render(); },
  sound: () => pickFile('audio/*,.mp3,.m4a,.wav', l => addSound(l[0])), noSound: () => { V.snd = ''; render(); }, playSnd: () => sayCard({ d: V.d, f: V.f, snd: V.snd }),
  ai: v => go('ai', { d: v, topic: '', lang: v && decks.get(v).lang || local._ai || TEXTS[T.ui].sampleLang, count: 20, level: '', want: '', use: '', ...(({ at, ...w }) => w)(kept()), ...(v ? { use: useOf(decks.get(v)).replace('abc', '') } : {}) }),
  fill: v => { const d = decks.get(v), L = lacking(inDeck(d)).slice(0, 30); go('ai', { d: v, fill: 1, topic: L.map(c => C.bare(c.f) + ': ' + (c.b ? c.b.replace(/\n/g, ', ') : T`뜻 없음` + (c.e ? ` ${T`/ 읽은 문장: ${C.examples(c)[0][0].replace(/\s+/g, ' ').slice(0, 400)}`}` : ''))).join('\n'), lang: !d.lang ? TEXTS[T.ui].sampleLang : terms(d.lang) && !abroad(d) ? 'none' : d.lang, level: (local._wish || {}).level || '', want: '', count: L.length, use: useOf(d) }); }, topic: v => { const t = topics().find(x => x[0] === v); V.topic = v; V.lang = t[1]; V.use = t[2]; draft(); render(); },
  copyPrompt: async () => {
    if (noTopic()) return;
    const text = promptOut();
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) { ok = false; }
    openSheet(`<h2>${ok ? T`요청문을 복사했습니다` : T`요청문을 길게 눌러 복사하세요`}</h2><p class="note">${T`AI를 열어 입력 칸에 붙여넣고 보내세요. 받은 답은 복사해서 여기로 가져옵니다.`}</p>
    <ul class="list ais">${[['Claude', 'claude.ai/new'], ['ChatGPT', 'chatgpt.com'], ['Gemini', 'gemini.google.com/app']].map(([n, u]) => `<li><a class="row cmd" href="https://${u}" target="_blank" rel="noopener"><span class="in"><span class="t"><b>${T`${n} 열기`}</b></span><span class="v">${ic('next')}</span></span></a></li>`).join('')}</ul>
    ${ok ? `<details><summary>${T`요청문 보기`}</summary><textarea class="ui-input" rows="8" readonly>${esc(text)}</textarea></details>` : `<textarea class="ui-input" rows="8" readonly>${esc(text)}</textarea>`}
    <div class="ui-acts"><button class="ui-main" data-a="paste">${T`받은 답 붙여넣기`}</button><button class="ui-soft" data-a="pickFile">${T`받은 파일 가져오기`}</button><button class="ui-soft" data-a="close">${T`닫기`}</button></div>`);
  },
  years: v => go('years', { id: v }),
  intro: async v => { try { await loadJs('packs.js'); showIntro(v); } catch (e) { toast(e.message); } }, chart: async v => { try { await loadJs('packs.js'); go('chart', { id: v }); } catch (e) { toast(e.message); } },
  cell: v => { V.at = v; render(); const d = decks.get(V.id), c = inDeck(d).find(x => x.f === v); c && !c.snd ? say(spoken(c), d.lang, (C.examples(c)[0] || [''])[0], twice(c)) : c ? sayCard(c) : say(v, d.lang); },
  packUp: async v => {
    try { await loadJs('packs.js'); } catch (e) { return toast(e.message); }
    const d = decks.get(v), p = window.PACKS.find(x => x.id === d.pk), mine = inDeck(d), by = new Map(mine.map(c => [C.norm(C.bare(c.f)), c])), was = structuredClone(d), old = mine.map(c => structuredClone(c)), made = [];
    let at = Date.now();
    for (const n of packCards(p)) {
      const c = by.get(C.norm(C.bare(n.f)));
      if (!c) { if (p.id === 'history') made.push(n); continue; }
      // 앞 판에서 틀렸던 칸: 사용자가 고치지 않았을 때만 바꾼다. 예문·뜻·읽기는 줄이 맞도록 함께 바꾼다.
      const fix = {}, wrong = (p.was || {})[n.f], src = p.cards.find(x => x.f === n.f);
      if (wrong) for (const l of src.L && !src.b ? Object.keys(src.L) : ['']) {
        const now = l ? { ...src, ...han(src.L[l]) } : n, was = { ...now, ...wrong, ...(l ? han((wrong.L || {})[l] || {}) : {}) };
        for (const g of [['e', 'x', 'r'], ...'bopkyhwv'].map(g => [].concat(g))) if (g.some(k => (was[k] || '') !== (now[k] || '')) && g.every(k => (c[k] || '') === (was[k] || ''))) for (const k of g) fix[k] = now[k] || '';
      }
      const q = { ...patch({ ...c, ...fix }, n), ...fix }, it = C.examples(c)[0], first = C.examples(n)[0];
      // 처음 받은 그대로인 예문은 통째로 새 것으로, 직접 고친 예문은 두고 모자란 것만 더한다.
      if (first && it && C.examples(c).length === 1 && it[0] === first[0]) Object.assign(q, { e: n.e, x: n.x, r: n.r || '' });
      if (n.v && c.v && c.v.split(' | ').every(f => n.v.includes(f))) q.v = n.v;
      if (p.id === 'history' && !/\n/.test(c.b)) Object.assign(q, { b: n.b, h: n.h || '', k: n.k || '', t: tagsOf(n.t) });
      if ((c.t || []).length > 1 && c.t.join('') === n.t) q.t = [n.t]; // '바로 쓰는 말'이 세 분류로 나뉘어 있던 것
      if (n.img && !c.img) q.img = n.img;
      if (Object.keys(q).length) saveCard({ ...c, ...q });
    }
    // 주제를 나누면서 없어진 옛 카드는 아직 외우지 않은 것만 뺀다.
    if (p.id === 'history') { const has = new Set(p.cards.map(n => C.norm(n.f))), out = mine.filter(c => !has.has(C.norm(C.bare(c.f))) && !/\n/.test(c.b) && !Object.keys(c.s || {}).length); if (out.length) removeCards(out); }
    const ids = made.map(n => addCard({ d: d.id, t: tagsOf(n.t), c: at++, ...Object.fromEntries([...'fbjhk'].map(k => [k, n[k] || ''])), ...(n.img ? { img: n.img } : {}) }));
    if (p.id === 'history') p.cards.forEach((n, i) => { const c = [...cards.values()].find(c => c.d === d.id && C.norm(C.bare(c.f)) === C.norm(n.f)); if (c) saveCard({ ...c, c: was.m - 1000 + i }); });
    saveDeck({ ...d, pv: PACKV, ...(d.n ? { n: d.n + made.length } : {}) }); render();
    toast(T`새 내용을 받았습니다`, () => { removeCards(ids.map(c => cards.get(c.id)).filter(Boolean)); old.forEach(saveCard); saveDeck(was); });
  },
  packs: async () => {
    try { await loadJs('packs.js'); } catch (e) { return toast(e.message); }
    go('packs'); const ids = window.PACKS.map(p => p.id).filter(id => !hasPack(id)); if (ids.length) askPrice(ids).then(() => { if (V.n === 'packs' && !sheet.open) render(); });
  },
  pack: async v => {
    try { await loadJs('packs.js'); } catch (e) { return toast(e.message); }
    const p = window.PACKS.find(x => x.id === v); if (!hasPack(v)) return packSheet(p);
    toImport({ cards: packCards(p) }, { pk: p.id, name: packName(p)[0], lang: p.lang, use: p.use });
  },
  paste: () => { if (sheet.open) sheet.close(); const set = V.d || (V.topic || '').trim(); go('paste', { text: '', d: V.d, topic: V.topic, use: set ? V.use : '', lang: set ? V.lang : '', fill: V.fill }); }, readPaste: () => { if (!(V.text || '').trim()) { V.err = T`먼저 내용을 붙여넣어 주세요.`; return render(); } toImport(C.readText(V.text), { to: V.d, fill: V.fill, lang: V.lang === 'none' ? HOME[T.ui] : V.lang, name: (V.topic || '').trim().split('\n')[0].slice(0, 24), use: V.use, topic: V.topic }); },
  pickFile: () => { if (sheet.open) sheet.close(); pickFile('', readFiles, true); }, doImport, sample: () => { toImport(C.readText(TEXTS[T.ui].sample), { name: TEXTS[T.ui].sampleName, lang: TEXTS[T.ui].sampleLang, use: 'travel', eg: 1 }); doImport(); },
  quit: () => { hush(); S = null; back(); }, show: reveal, grade: v => grade(+v), undo,
  choose: v => { if (S.shown) return; const c = cards.get(S.cur.c); S.choice = +v; S.right = S.opts[v] === answerOf(c, S.cur.u); buzzAnswer(); reveal(); },
  missed: () => { const list = S.miss.filter(x => cards.has(x.c)), kind = S.drill ? 'drill' : 'miss'; hush(); S = null; back(); startStudy(kind, null, list); },
  peek: (_, b) => b.classList.add('on'),
  say: () => { const c = cards.get(S.cur.c); if ((S.cur.u === 'r' || S.clue) && !S.shown || S.cur.u[0] === 'c' && !S.shown) return; if (S.cur.u[0] === 'v' && S.shown) return say(formOf(c, S.cur.u)[1], langOf(c)); sayCard(c); }, sayEx: v => { const c = cards.get(S.cur.c), e = (C.examples(c)[v] || [''])[0]; say(e, langOf(c, e)); }, nextEx: () => { S.exi++; const f = $('#face').scrollTop; render(); $('#face').scrollTop = f; },
  learnMenu: (v, b) => {
    const mine = pool(), { p } = tally(mine), n = sum(p);
    openPop(b, T`학습`, [
      row('study', T`학습하기`, { icon: 'cards', off: !n, next: false, note: n ? T`오늘 볼 카드 ${num(n)}장` : T`오늘은 다 봤어요` }),
      row('cram', T`일정과 상관없이 학습하기`, { icon: 'undo', next: false, note: T`전체를 다시 봅니다. 복습 날짜는 바뀌지 않습니다` }),
      mine.some(c => C.forms(c).length) ? row('drill', T`활용형 연습`, { icon: 'pen', next: false, note: T`과거형, 복수형 같은 꼴을 묻습니다` }) : '']);
  },
  addMenu: (_, b) => {
    const v = `data-v="${V.id}"`, mine = pool(), L = lacking(mine).length;
    openPop(b, T`카드 추가`, [row('newCard', T`직접 쓰기`, { icon: 'pen', data: v, next: false }), row('ai', T`AI로 더 만들기`, { icon: 'spark', data: v, next: false }),
      L && !mine.some(noMean) ? row('fill', T`빠진 내용 AI로 채우기`, { icon: 'check', data: v, next: false, note: T`${num(L)}장에 쓰는 상황, 활용형, 예문을 더합니다` }) : '']);
  },
  drill: () => startStudy('drill'), weak: () => startStudy('weak', weakCards().slice(0, 20)), goal: v => { setConf({ goal: +v }); sheet.close(); render(); },
  goalMenu: () => openSheet(`<h2>${T`하루 목표`}</h2><p class="note">${T`답을 누른 횟수로 셉니다.`}</p>${seg('goal', goalOf(), [10, 20, 30, 50, 100].map(n => [n, T`${n}번`]), T`하루 목표`)}<div class="ui-acts"><button class="ui-soft" data-a="close">${T`닫기`}</button></div>`),
  exMode: v => { setConf({ ex: v }); again(); }, part: v => { const h = { ...conf().hide }; h[v] = h[v] ? 0 : 1; setConf({ hide: h }); again(); }, partMenu: () => openSheet(`<h2>${T`답에 보여 줄 것`}</h2>${partBox()}<div class="ui-acts"><button class="ui-main" data-a="close">${T`확인`}</button></div>`),
  studyMenu: () => { const c = cards.get(S.cur.c); openSheet(`<h2>${T`이 카드`}</h2>${list([row('partMenu', T`답에 보여 줄 것 고르기`, { icon: 'gear' }), row('stEdit', T`고치기`, { icon: 'pen' }), row('stFlag', c.fl ? T`별표 떼기` : T`별표 달기`, { icon: 'flag', next: false }), row('stSkip', T`오늘은 넘기기`, { icon: 'next', next: false }), row('stRest', T`이제 그만 외우기`, { icon: 'pause', next: false, note: T`찾기의 쉬는 중에서 되살릴 수 있습니다` })])}`); },
  stEdit: () => { sheet.close(); hush(); const c = cards.get(S.cur.c); go('edit', { ...EDIT(c), id: c.id }); },
  stFlag: () => { sheet.close(); const c = cards.get(S.cur.c); saveCard({ ...c, fl: c.fl ? 0 : 1 }); S.next = null; render(); toast(c.fl ? T`별표를 뗐습니다` : T`별표를 달았습니다`); },
  stSkip: () => { sheet.close(); take(); render(true); voiceIt(); }, stRest: () => { sheet.close(); saveCard({ ...cards.get(S.cur.c), z: 1 }); S.undo = []; take(); render(true); voiceIt(); toast(T`이 카드를 쉬게 했습니다`); },
  span: v => { V.span = v; V.off = 0; render(); }, off: v => { V.off = Math.max(0, (V.off || 0) + +v); render(); }, allDecks: () => { V.allDecks = 1; render(); },
  story: () => { ST = { k: 'day', off: 0, dark: 0, seed: 1 }; storySheet(); }, stKind: v => { ST.k = v; ST.off = 0; storySheet(); }, stTone: v => { ST.dark = +v; storySheet(); }, stOff: v => { if (locked() && ST.off + +v > 0) return shopSheet(T`지난 기록의 이미지는 평생 이용권으로 만들 수 있습니다. 이번 달과 올해는 무료입니다.`); ST.off = Math.max(0, ST.off + +v); storySheet(); }, stMix: () => { ST.seed++; storySheet(); }, stSave: () => ST.png && download(ST.file, ST.png, 'image/png'),
  heat: v => { V.h = +v; render(); }, due: v => { V.b = +v; render(); },
  tryVoice: l => say(VOICE_TRY[l.split('-')[0]] || 'Hello', l),
  licenses: () => openSheet(`<h2>${T`오픈소스 라이선스`}</h2><pre class="lic">${esc(window.LICENSES)}</pre><div class="ui-acts"><button class="ui-main" data-a="close">${T`닫기`}</button></div>`),
  backup: async () => { const media = await allMedia(); download(T`단어장 백업 ${C.dayKey(Date.now())}.json`, JSON.stringify({ app: 'my-cards', v: 1, docs: Object.fromEntries(docs), media }), 'application/json'); },
  csv: () => download(T`단어장 ${C.dayKey(Date.now())}.csv`, C.toCsv([...cards.values()].filter(c => !(shut().has(c.id) && (decks.get(c.d) || {}).pk)).sort((a, b) => a.c - b.c), c => (decks.get(c.d) || { name: '' }).name, TEXTS[T.ui].csv), 'text/csv'),
};
/** 쓰기 화면의 예문 칸: 한 줄에 하나씩, 뜻은 같은 줄끼리 */
function exIn(e, x) {
  const E = e.trim().split('\n'), X = x.replace(/\s+$/, '').split('\n');
  return E.length < 2 || X.length > E.length ? { e: e.trim(), x: x.trim() } : C.joinEx(E.map((v, i) => [v.trim(), (X[i] || '').trim()]));
}
const EDIT = c => ({ wh: c.w || '', fm: c.v || '', d: c.d, f: c.f || '', b: c.b || '', p: c.p || '', r: c.r || '', j: c.j || '', e: c.e || '', x: c.x || '', memo: c.n || '', t: (c.t || []).join(' '), img: c.img || '', imf: !!c.imf, snd: c.snd || '', em: c.em || '', o: c.o || '', k: c.k || '', syn: c.y || '', h: c.h || '', fl: !!c.fl, z: !!c.z });
let onFile = null;
function pickFile(accept, f, many) { onFile = f; fileEl.multiple = !!many; fileEl.accept = accept; fileEl.value = ''; fileEl.click(); }
fileEl.addEventListener('change', () => { if (fileEl.files[0]) onFile([...fileEl.files]); });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0] && V.n !== 'study') readFiles([...e.dataTransfer.files]); });
async function addPhoto(f) {
  const view = V;
  try { view.img = await putImage(f); if (V === view) render(); } catch (e) { toast(T`이 그림은 넣을 수 없습니다`); }
}
async function addSound(f) {
  const view = V;
  try { view.snd = await putMedia(SND[ext(f.name)] && !/^audio/.test(f.type) ? new Blob([f], { type: SND[ext(f.name)] }) : f); if (V === view) render(); } catch (e) { toast(e.say ? e.message : T`이 소리는 넣을 수 없습니다`); }
}
addEventListener('paste', e => { const f = V.n === 'edit' && canPic() && [...(e.clipboardData ? e.clipboardData.files : [])].find(f => /^image/.test(f.type)); if (f) { e.preventDefault(); addPhoto(f); } });
/* 단어장을 길게 누르거나 오른쪽 단추로 누르면 일시정지, 보관, 지우기가 나온다. 손을 뗄 때 생기는 누름은 버린다. */
let press = null, pressed = false;
const unpress = () => { if (press) clearTimeout(press.t); press = null; };
app.addEventListener('pointerdown', e => { unpress(); const b = e.target.closest('.decks button'); if (b && !e.button) press = { x: e.clientX, y: e.clientY, t: setTimeout(() => { press = null; pressed = true; buzz('hold'); act.hold(b.dataset.v); }, 450) }; });
addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) unpress(); });
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, unpress);
app.addEventListener('contextmenu', e => { const b = e.target.closest('.decks button'); if (!b) return; e.preventDefault(); unpress(); if (!sheet.open) act.hold(b.dataset.v); });
addEventListener('pointerdown', () => { pressed = false; }, true);
addEventListener('click', e => { if (pressed && e.detail) { pressed = false; e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { if (b.getAttribute('role') === 'switch') buzz('tick'); act[b.dataset.a](b.dataset.v, b); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'k-typed') return void (S.typed = t.value);
  if (t.dataset.k && t.tagName !== 'SELECT') { V[t.dataset.k] = t.value; draft(); if (V.n === 'find') { V.show = 0; $('#hits').innerHTML = hits(); } }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.role != null) { const i = +t.dataset.role; V.t.roles = V.t.roles.map((r, j) => j === i ? t.value : r === t.value && 'fbpoigj'.includes(r) ? '' : r); return render(); }
  if (t.dataset.s) { const k = t.dataset.s; setConf({ [k]: ['ui', 'ex', 'voice', 'read', 'kj', 'hear', 'sort'].includes(k) ? t.value : +t.value }); if (sheet.open) act.soundMenu(); return render(); }
  if (t.dataset.voice) { setConf({ voices: { ...conf().voices, [t.dataset.voice]: t.value } }); if (sheet.open) act.soundMenu(); return act.tryVoice(t.dataset.voice); }
  if (!t.dataset.k || t.tagName !== 'SELECT') return;
  V[t.dataset.k] = t.value; draft();
  if (t.dataset.r != null) render();
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.f === 'type') { const c = cards.get(S.cur.c); S.typed = $('#k-typed').value.trim(); S.right = C.same(S.typed, c, S.cur.u); S.near = !S.right && C.typo(S.typed, c, S.cur.u, [...cards.values()].filter(x => x.d === c.d && x.id !== c.id)); buzzAnswer(); return reveal(); }
  if (f.dataset.f === 'deck') {
    const leaf = f.elements.name.value.trim().replace(/\s*::\s*/g, '::'), name = leaf && [f.elements.up && f.elements.up.value, leaf].filter(Boolean).join('::'), old = V.n === 'deck' && decks.get(V.id);
    if (!name) return;
    if ([...decks.values()].some(d => d.name === name && d !== old)) return toast(T`같은 이름의 단어장이 있습니다`);
    const o = { name, lang: f.elements.lang.value, use: f.elements.use.value, day: +f.elements.day.value, rev: $('#d-rev').getAttribute('aria-checked') === 'true' };
    if (old) { for (const id of family(old)) if (id !== old.id) { const k = decks.get(id); saveDeck({ ...k, name: name + k.name.slice(old.name.length) }); } }
    if (!old && !room()) return full();
    const d = saveDeck({ ...(old || { id: uid() }), ...o });
    sheet.close();
    if (old) render(); else go('deck', { id: d.id });
  }
});
addEventListener('visibilitychange', () => { if (document.hidden) { if (pushTimer) { clearTimeout(pushTimer); pushNow(); } hush(); widget(true); } else if (['home', 'stats', 'deck'].includes(V.n)) render(); });

/* ================= 아이폰 위젯 =================
   위젯은 이 요약만 읽는다. 날이 바뀌어도 맞도록 앞으로 이레치를 미리 셈해 둔다. */
const WIDGET_MAX = 2000;
function widgetData() {
  const start = C.dayStart(), R = record(), all = live().filter(c => !idle(c)), by = new Map(), key = C.dayKey(start), end = start + C.DAY;
  const days = Array.from({ length: 7 }, (_, i) => {
    const run = i === 0 || i === 1 && R.today ? R.run : 0, left = sum(C.plan(all, deckOf, i ? shift(start, i) : Date.now(), all));
    return { from: i ? shift(start, i) : 0, done: i ? 0 : R.today, goal: goalOf(), run: T`${run}일 연속`, left: left ? T`남은 카드 ${num(left)}장` : '' };
  });
  const cut = (t, n) => { const v = C.bare(t).replace(/\s+/g, ' ').trim(); return v.length > n ? v.slice(0, n - 1) + '…' : v; };
  const mark = id => { let h = 5381; for (const ch of id + key) h = (h * 33 ^ ch.charCodeAt(0)) >>> 0; return h; };
  for (const c of all) {
    if (c.z || !decks.has(c.d) || !c.b || !c.f.trim() || c.f.length > 200 || /\\\(|\\\[|\$\$/.test(c.f + c.b)) continue;
    const s = Object.values(c.s || {}), first = s.some(x => x.d < end || x.l > 0);
    by.has(c.d) || by.set(c.d, []); by.get(c.d).push({ c, first, h: mark(c.id) });
  }
  const each = Math.max(20, Math.floor(WIDGET_MAX / Math.max(1, by.size))), words = [];
  for (const list of by.values()) for (const { c, first } of list.sort((a, b) => b.first - a.first || a.h - b.h).slice(0, each)) {
    const [e, x] = C.examples(c)[0] || [];
    words.push({ i: c.id, d: c.d, f: cut(c.f, 80), b: cut(c.b, 120), p: cut(c.p || '', 60), e: cut(e || '', 140), x: cut(x || '', 140), l: langOf(c) || '', w: first ? 1 : 0 });
  }
  return { v: 1, days, words, decks: sorted().filter(d => !rests(d)).map(d => ({ id: d.id, name: d.name.split('::').join(' › '), in: [...family(d)] })), t: { all: T`전체`, goal: T`오늘 목표`, show: T`뜻 보기`, none: T`단어장에 카드를 넣으면 여기에 나옵니다` } };
}
let widgetTimer = 0, widgetSent = '';
function widget(now) {
  if (!native || !native.widget) return;
  clearTimeout(widgetTimer);
  widgetTimer = setTimeout(() => { const v = JSON.stringify(widgetData()); if (v !== widgetSent) { widgetSent = v; native.widget(v).catch(() => { widgetSent = ''; }); } }, now ? 0 : 1200);
}
/** 위젯에서 누른 카드를 연다. */
async function openAsked() {
  const id = native && native.opened && await native.opened().catch(() => null);
  if (!id || !cards.has(id) || shut().has(id) || V.n === 'edit' && V.id === id) return;
  if (sheet.open) sheet.close();
  if (V.n === 'study') act.quit();
  act.card(id);
}
window.__opened = openAsked;

/* ================= 시작 ================= */
// 입력 칸 글자가 16px보다 작으면 아이폰이 화면을 확대한다. 그것을 막는다.
if (/iPhone|iPad|iPod/.test(navigator.userAgent)) { const v = $('meta[name=viewport]'); if (v && !/maximum-scale/.test(v.content)) v.content += ',maximum-scale=1'; }
window.__cards = { docs, cards, decks, get V() { return V; }, get S() { return S; } };
/** 글자 단어장의 이름을 하나로 맞추기 전에 넣은 것도 새 이름으로 바꾼다. 직접 고친 이름은 그대로 둔다. */
const RENAMED = { 'kana-hira': ['일본어 히라가나', '히라가나', '일본어 글자 (히라가나)'], 'kana-kata': ['일본어 가타카나', '가타카나', '일본어 글자 (가타카나)'], hangul: ['한국어 한글', '한글', '한국어 글자 (한글)'], 'fr-abc': ['프랑스어 알파벳', '프랑스어 글자와 소리', '프랑스어 글자 (알파벳)'] };
function renameLetters() {
  const old = [...decks.values()].filter(d => (RENAMED[d.pk] || []).indexOf(d.name) > 0); if (!old.length) return;
  for (const d of old) saveDeck({ ...d, name: freeName(RENAMED[d.pk][0]) });
  if (['home', 'deck'].includes(V.n) && !sheet.open) render();
}
async function boot(old) {
  await openLocal();
  if (old && old.V && screens[old.V.n] && old.V.n !== 'study') { V = { ...old.V, busy: 0 }; stack.push(...(old.stack || []).filter(v => v.n !== 'study')); if (V.n === 'deck' && !decks.has(V.id)) { V = { n: 'home' }; stack.length = 0; } }
  render(true);
  widget(); openAsked();
  if (native && native.shop) native.shop().then(setPro, () => {}).finally(() => { adAsk = true; adSpot(); });
  openCloud().catch(() => { cloudSay = T`계정에 연결하지 못해 이 기기에만 저장합니다`; }).finally(() => { if (!cloud) renameLetters(); if (V.n === 'settings') render(); });
  if (window.claude && claude.use) {
    const use = (n, f) => claude.use(n).then(f, () => {});
    use('tts', x => { claudeTts = x; }); use('downloads', x => { downloads = x; }); use('assets', x => { assets = x; if (V.n === 'edit' && x && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render(); });
  }
}
const hot = window.claude && claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ V, stack }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
