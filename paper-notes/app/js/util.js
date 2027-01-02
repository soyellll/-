'use strict';
// 화면을 만드는 도우미. 값은 모두 글자로만 넣는다(HTML로 해석하지 않음).
const $ = (s, r = document) => r ? r.querySelector(s) : null;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 사용법을 따라 하는 동안 누를 곳만 눌리게 지키는 자리(tour.js). 다른 것보다 먼저 받아야 해서 여기서 건다
let guard = null; for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu', 'keydown']) addEventListener(n, e => guard?.(e), { capture: true, passive: /^touch|move/.test(n) });
/** 화면 맨 위에서 안내가 차지한 높이 */
const inset = () => parseFloat(document.documentElement.style.getPropertyValue('--tour')) || 0;

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('aria-') && v != null) { e.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'data') Object.assign(e.dataset, v);
    else if (k in e && !['list', 'type', 'form'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids);
  return e;
}
function add(e, kids) {
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
function fill(e, ...kids) { e.textContent = ''; return add(e, kids); }

const ICONS = {
  tick: 'M5.500 12.500l4.500 4.500 9-10', pages: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  tools: 'M3.500 8.500h17v11h-17zM8.500 8.500V5h7v3.500M3.500 13.500h17M12 12v3', timer: 'M12 7.500a6.800 6.800 0 100 13.600 6.800 6.800 0 000-13.600zM12 11v3.500l2.300 1.500M9.500 3.500h5M12 3.500v4', tape: 'M3.500 8.500h17v7h-17zM7.500 8.500v7M16.500 8.500v7', eye: 'M2.500 12c2.500-4 5.700-6 9.500-6s7 2 9.500 6c-2.500 4-5.700 6-9.500 6s-7-2-9.500-6zM12 9.300a2.700 2.700 0 100 5.400 2.700 2.700 0 000-5.400z', eyeoff: 'M4 4l16 16M9.500 6.300A10 10 0 0112 6c3.800 0 7 2 9.500 6a17 17 0 01-2.800 3.300M6.200 7.600A16 16 0 002.500 12c2.500 4 5.700 6 9.500 6 1.600 0 3-.3 4.300-1', grade: 'M10.500 19.500c-4-.3-7-3-7-7 0-4.500 3.500-8 8-8s8 3.200 8 7.300c0 2.700-1.300 5-3.300 6.700M8.500 12l3 3 5-6',
  recent: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM12 7.500V12l3 2', split: 'M4 5h16v14H4zM12 5v14', swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  check2: 'M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17M8.300 12.200l2.600 2.600 4.800-5.300', help: 'M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17M9.600 9.800a2.400 2.400 0 1 1 3.600 2.100c-.8.5-1.200.9-1.200 1.800M12 16.300v.2',
  back: 'M15 5l-7 7 7 7', hand: 'M8 12V6a1.5 1.5 0 013 0v5V4.5a1.5 1.5 0 013 0V11V6a1.5 1.5 0 013 0v8c0 4-2.5 6.500-6 6.500-3 0-4.500-1.500-6-4l-2-3.500c-.8-1.500 1-2.500 2-1.500z',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', marker: 'M9 14l-3 3v2h5l1.500-1.500M9 14l3.500 3.500L20 10l-3.500-3.500zM4 21h16',
  eraser: 'M8 19h12M4.500 14.500l9-9 6 6-7.500 7.500H8.500z M9 10l6 6', lasso: 'M12 5c5 0 8 2.200 8 5s-3 5-8 5-8-2.200-8-5 3-5 8-5zM8 14.500c-2 1-2 4 .5 4s2 2 0 2.500',
  text: 'M5 7V5h14v2M12 5v14M9 19h6', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 8h8M8 12h5', link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1',
  width: 'M4 5.500h16M4 10.500h16v2H4zM4 17h16v3.500H4z', recall: 'M4 4.500h7v15H4zM13 4.500h7v15h-7zM6 8.500h3M6 11.500h3M6 14.500h2',
  fold: 'M4 12h16M8.500 4.500L12 8l3.500-3.500M8.500 19.500L12 16l3.500 3.500', undo: 'M8.500 5l-4.500 4.500L8.500 14M4.500 9.500H15a5 5 0 010 10h-5', redo: 'M15.500 5l4.500 4.500L15.500 14M19.500 9.500H9a5 5 0 000 10h5',
  panel: 'M4 5h16v14H4zM14 5v14', more: 'M5.500 11.500a.5.5 0 100 1 .5.5 0 000-1zM12 11.500a.5.5 0 100 1 .5.5 0 000-1zM18.500 11.500a.5.5 0 100 1 .5.5 0 000-1z', plus: 'M12 5v14M5 12h14', lock: 'M6 10.500h12v9H6zM8.500 10.500V8a3.500 3.500 0 017 0v2.500M12 14v2', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4 4',
  left: 'M9 4h11v16H9zM9 4H4v16h5M4 9h5M4 13h5', right: 'M15 4H4v16h11zM15 4h5v16h-5M15 9h5M15 13h5', finger: 'M9 12V5a1.500 1.500 0 013 0v6l5 1.500c1.500.5 2 1.500 1.700 3L18 20H10l-4-5c-1-1.500.5-2.500 1.500-1.700z',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4', gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 100 4 2 2 0 000-4zM9 14a2 2 0 100 4 2 2 0 000-4z',
  notes: 'M4 4h16v16H4zM9 4v16M9 8.500h11M9 12h11M9 15.500h11', home: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v5H4zM14 15h6v5h-6z', book: 'M4 4h4.500v16H4zM8.500 4H13v16H8.500zM14.500 5.300l3.900-.9 3.100 14.300-3.900.9z', music: 'M9 18V5l10-2v13M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z', open: 'M8 9l4-4 4 4M8 15l4 4 4-4',
  metro: 'M9.500 3.500h5L19 20.500H5zM7 15.500h10M12 15.500l5.500-9', omr: 'M5 3.500h14v17H5zM9 8h.01M12 8h.01M15 8h.01M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', pipin: 'M4 5h16v14H4zM12.500 12.500H20V19h-7.500zM7 8l3 3M10 8v3H7',
  play: 'M8 5.500v13l11-6.500z', photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01',
  bars: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  sum: 'M9 5H6v16h12V5h-3M9 3.500h6v3.500H9zM9 11.500h6M9 15h6M9 18h3',
  flask: 'M9.500 3.500h5M10.500 3.500v6L5 19a1 1 0 00.9 1.500h12.200A1 1 0 0019 19l-5.500-9.500v-6M7.500 15h9', clip: 'M9 5H6v16h12V5h-3M9 3.500h6v3.500H9zM12 10.500v6M9 13.500h6', heart: 'M12 20l-7.500-7.500a4.500 4.500 0 016.400-6.400L12 7.200l1.100-1.100a4.500 4.500 0 016.400 6.400z', star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z', case: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', folder: 'M4 6h6l2 2.500h8V19H4z', cal: 'M4 6h16v14H4zM4 10.500h16M8.500 3.500V8M15.500 3.500V8',
  words: 'M5 8h14v12H5zM8 4.500h8M9 12h6M9 15.500h4', dot: 'M12 4.500a7.500 7.500 0 100 15 7.500 7.500 0 000-15zM8.500 12h7', chev: 'M9 5l7 7-7 7', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', grip: 'M5 8h14M5 12h14M5 16h14',
  check: 'M5 5h14v14H5zM8.500 12l2.500 2.500 4.500-5', li: 'M5 7h.01M5 12h.01M5 17h.01M9 7h11M9 12h11M9 17h11', num: 'M4 6l1.500-1V10M4 14.500c.5-1.200 2.500-1 2.500.3 0 1-2.500 1.700-2.500 3.200h2.700M10 7.500h10M10 16.500h10', quote: 'M5 5v14M9.500 8H20M9.500 12H20M9.500 16h6',
  toc: 'M4 6h12M7 11h13M7 16h9M4 11h.01M4 16h.01', tab: 'M4 6v12M8 12h12M15.500 7.500L20 12l-4.500 4.500', sym: 'M17.500 19l.5-3M6 6h12M9.500 6c0 6-.5 10-2.500 13M15 6v10c0 2 1 3 2.500 3', media: 'M4 7h12v12H4zM8 7V4h12v12h-4M8.500 10.500v5l4-2.500z', order: 'M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3', cite: 'M6 3h8l4 4v14H6zM14 3v4h4M9.500 12.500v3h2v-3zM13.500 12.500v3h2v-3z', big: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5', crop: 'M7 3v14h14M3 7h14v14', group: 'M4 8h13v12H4zM7.500 8V4.500H20.500V16H17', list: 'M4 6h.01M4 12h.01M4 18h.01M8 6h12M8 12h12M8 18h7',
  dna: 'M7 3c0 6 10 6 10 12v6M17 3c0 6-10 6-10 12v6M8 5.500h8M8 18.500h8M9.500 9h5M9.500 15h5', scope: 'M6 20h13M9 20a7 7 0 008-9M8 4l5 9M6.500 5L10 3l4 8-3.500 2zM6 16h6', pill: 'M5.500 13L13 5.500a3.900 3.900 0 015.500 5.500L11 18.500A3.900 3.900 0 015.500 13zM9.200 9.300l5.500 5.500', syringe: 'M15 4l5 5M17.500 6.500L15 9M10 7l7 7-6 6-7-7zM4 20l3-3M9.500 11.500l2 2', steth: 'M6 4v5a4 4 0 008 0V4M10 13v2.500a4.500 4.500 0 009 0V13M19 9a2 2 0 100 4 2 2 0 000-4z', pulse: 'M3 12h4l2.500-6 4 12 2.500-6h5', drop: 'M12 3.500c4 5 6 7.500 6 10.500a6 6 0 01-12 0c0-3 2-5.500 6-10.500z', tooth: 'M8 4c2 0 2.500 1 4 1s2-1 4-1c5 0 4 6 2.500 9-.8 2-.8 7-2.500 7-2 0-1.500-5-4-5s-2 5-4 5c-1.700 0-1.700-5-2.500-7C4 10 3 4 8 4z', leaf: 'M5 19C4 9 10 5 20 4c0 10-5 16-13 13M5 20c2-5 5-8 9-10', paw: 'M12 12c3 0 5 3 5 5s-1.500 3-3 2.500-2.500-.5-4 0S7 19 7 17s2-5 5-5zM6 9v1.500M10 5v2M14 5v2M18 9v1.500',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.500 11c.7.5 1 1.200 1 2h5c0-.8.3-1.500 1-2A6 6 0 0012 3z', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', calc: 'M6 3h12v18H6zM9 6.500h6M9 11h.01M12 11h.01M15 11h.01M9 14.500h.01M12 14.500h.01M15 14.500h.01M9 18h.01M12 18h.01M15 18h.01', mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4M9 21h6', camera: 'M4 8h4l1.500-3h5L16 8h4v11H4zM12 10a3.300 3.300 0 100 6.600 3.300 3.300 0 000-6.600z', globe: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM3.500 12h17M12 3.500c3 2.500 3 14.500 0 17M12 3.500c-3 2.500-3 14.500 0 17', chat: 'M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12.500h5', people: 'M9 5a3 3 0 100 6 3 3 0 000-6zM3.500 20c0-4 2-6.500 5.500-6.500s5.500 2.500 5.500 6.500M15.500 5.500a3 3 0 010 5.500M17 14c2.500.5 3.500 3 3.500 6',
  church: 'M12 2.500V9M9.500 5h5M5 21V13l7-4 7 4v8zM10 21v-4.500a2 2 0 014 0V21', plane: 'M21 3L3 10.500l6.500 3L13 20zM21 3L9.500 13.500', pin: 'M12 21c5-5.500 7-8.500 7-11.500a7 7 0 00-14 0C5 12.500 7 15.500 12 21zM12 7a2.500 2.500 0 100 5 2.500 2.500 0 000-5z', cup: 'M5 8h12v7a5 5 0 01-5 5h-2a5 5 0 01-5-5zM17 10h1.500a2.500 2.500 0 010 5H17M9 2.500V5M13 2.500V5', cook: 'M6 3v7a2.500 2.500 0 005 0V3M8.500 3v18M17 21v-8h-2.500C14.500 8 15 5 17 3z', cart: 'M3 4h2.500L8 15h10l2-8H6.500M9 18.500a1 1 0 100 2 1 1 0 000-2zM17 18.500a1 1 0 100 2 1 1 0 000-2z', coin: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM8 9l2 6 2-5 2 5 2-6M7.500 12h9', gym: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', trophy: 'M8 4h8v6a4 4 0 01-8 0zM8 6H4.500c0 3 1 5 3.700 5.300M16 6h3.500c0 3-1 5-3.700 5.300M12 14v4M8.500 20h7M10 18h4', mark: 'M7 4h10v16l-5-4-5 4z', flag: 'M6 21V4M6 5h12l-2.500 4L18 13H6', key: 'M8 11a4 4 0 100 8 4 4 0 000-8zM11 12l8-8M16 7l3 3', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400', palette: 'M12 4a8.500 8 0 100 16c1.800 0 1.800-1.500 1.200-2.500-.8-1.500.3-2.500 1.800-2.500H17c2 0 3.500-1.200 3.500-3.500C20.500 7 16.800 4 12 4zM8 11h.01M11 7.500h.01M15.500 8.500h.01', build: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3', law: 'M12 4v16M8 20h8M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z',
  table: 'M4 5h16v14H4zM4 10h16M10 5v14',
  menu: 'M4 7h16M4 12h16M4 17h16', go: 'M7 17L17 7M9 7h8v8', trash: 'M4.500 7h15M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10.500 10.500v6M13.500 10.500v6', page: 'M6 3h12v18H6zM12 9v6M9 12h6',
};
function icon(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICONS[n] || ''); s.append(p);
  return s;
}
const btn = (label, onclick, cls = '', ic) => h('button', { type: 'button', class: 'btn ' + cls, onclick }, ic && icon(ic), h('span', {}, label));
const ibtn = (label, ic, onclick, cls = '') => h('button', { type: 'button', class: 'ib ' + cls, onclick, title: label, 'aria-label': label }, icon(ic));

let toastT;
function toast(msg, action) {
  const t = $('#toast'), top = action && $$('dialog[open]').at(-1) || document.body; if (t.parentNode !== top) top.append(t); // 창이 열려 있으면 그 안에 있어야 단추가 눌린다
  fill(t, h('span', {}, msg), action && btn(action[0], () => { t.hidden = true; action[1](); }, 'small'));
  t.hidden = false; clearTimeout(toastT); if (t.showPopover) { t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } // 열려 있는 창 위에도 보이게 한다
  toastT = setTimeout(() => { t.hidden = true; }, action ? 9000 : 4200);
}

// 창(대화상자). 닫히면 onclose를 부른다.
function modal(title, body, actions = [], onclose) {
  const d = h('dialog', { class: 'modal', 'aria-label': title });
  const close = () => { const t = $('#toast', d); if (t) { document.body.append(t); if (!t.hidden && t.showPopover) t.showPopover(); } if (d.open) d.close(); d.remove(); onclose?.(); };
  const shut = async () => { if (!d.guard || await d.guard()) close(); };
  const head = h('h2', { tabindex: -1 }, title); add(d, [h('header', {}, head, ibtn($t('닫기'), 'x', shut)), h('div', { class: 'mbody' }, body),
    actions.length ? h('footer', {}, actions) : null]);
  d.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  document.body.append(d); d.showModal(); head.focus(); // 열자마자 X에 테두리가 생기지 않게
  d.done = close;
  return d;
}
/** 고치는 창. ‘저장’을 누르면 저장되고 창은 남으며, X로 닫는다. 저장하지 않은 것이 있으면 닫기 전에 묻는다. save가 false를 주면 저장하지 않은 것이다 */
function editDlg(title, body, save, onclose) {
  let dirty = false; const go = () => { document.activeElement?.blur?.(); if (save() === false) return false; dirty = false; toast($t('저장했습니다')); return true; };
  const d = modal(title, body, [btn($t('저장'), go, 'primary')], onclose); d.touch = () => { dirty = true; }; d.addEventListener('input', d.touch);
  d.guard = () => { document.activeElement?.blur?.(); return !dirty || new Promise(res => { let r = false; const m = modal($t('저장하지 않은 내용이 있습니다'), h('p', {}, $t('저장하고 닫을까요?')), [btn($t('저장 안 함'), () => { r = true; m.done(); }), btn($t('저장하고 닫기'), () => { r = go(); m.done(); }, 'primary')], () => res(r)); }); };
  return d;
}
function ask(title, msg, yes, danger) {
  return new Promise(res => {
    let ok = false;
    const m = modal(title, msg && h('p', {}, msg), [btn($t('취소'), () => m.done()), btn(yes, () => { ok = true; m.done(); }, danger ? 'danger' : 'primary')], () => res(ok)); m.classList.add('mini');
  });
}
// 단추에 붙는 작은 창. 같은 단추를 다시 누르거나 바깥을 누르면 닫힌다.
let popAt = null, popEl = null, subEl = null;
function closeMenu() { const done = popEl?.done; subEl?.remove(); subEl = null; popEl?.remove(); popAt?.setAttribute('aria-expanded', 'false'); popEl = popAt = null; done?.(); }
// 목록이 새로 그려져 단추가 바뀌어도 이름(id)이 같으면 같은 단추로 본다
const isAt = e => popAt === e || popAt.contains(e) || !!popAt.id && !!e.closest?.('#' + popAt.id);
function popover(at, kids, role) {
  const same = popAt && isAt(at); closeMenu(); if (same) return null;
  popEl = h('div', { class: 'menu', role }, kids); popAt = at; at.setAttribute('aria-expanded', 'true'); (at.closest('dialog') || document.body).append(popEl);
  const r = at.getBoundingClientRect(), H = popEl.offsetHeight, low = r.bottom + 6 + H > innerHeight - 8;
  popEl.style.left = clamp(r.left > innerWidth / 2 ? r.right - popEl.offsetWidth : r.left, 8, Math.max(8, innerWidth - popEl.offsetWidth - 8)) + 'px';
  popEl.style.top = Math.max(8 + inset(), low && r.top - H - 8 > inset() ? r.top - H - 8 : Math.min(r.bottom + 6, innerHeight - H - 8)) + 'px';
  return popEl;
}
addEventListener('pointerdown', e => {
  if (!popEl || popEl.contains(e.target) || subEl?.contains(e.target) || isAt(e.target) || e.target.closest?.('.tcard') || popAt.tagName === 'SELECT' && over(popAt, e)) return;
  e.shut = true; closeMenu(); if (e.target.closest?.('#sc')) e.stopPropagation(); // 창을 닫으려고 누른 자리에 점이 찍히지 않게
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && popEl) { closeMenu(); e.stopPropagation(); } }, true);
addEventListener('resize', closeMenu);
// 굴리면 닫는다. 목록이 길어 그 안에서 굴릴 것이 있을 때만 그대로 둔다
addEventListener('wheel', e => { if (!popEl) return; const m = e.target.closest?.('.menu'); if (!m || m.scrollHeight <= m.clientHeight + 1) closeMenu(); }, { capture: true, passive: true });
const rows = items => items.filter(Boolean).filter((i, k) => k || i !== '-').map(i => i === '-' ? h('hr') : i instanceof Node ? i : i.sub ?
  h('button', { type: 'button', role: 'menuitem', class: 'more', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: e => submenu(e.currentTarget, i.sub) }, h('span', {}, i.label), icon('chev')) :
  h('button', { type: 'button', role: 'menuitem', onclick: () => { closeMenu(); i.do(); } }, i.on != null ? h('b', { class: 'tick' }, i.on ? '✓' : '') : null, i.label));
const menu = (at, items) => popover(at, rows(items), 'menu');
// 목록의 '>' 줄을 누르면 옆에 한 번 더 펼친다. 자리가 없으면 왼쪽으로 편다
function submenu(at, items) {
  const same = subEl?.at === at; subEl?.remove(); subEl = null; $$('.more', popEl).forEach(b => b.setAttribute('aria-expanded', 'false')); if (same) return;
  subEl = h('div', { class: 'menu', role: 'menu' }, rows(items)); subEl.at = at; at.setAttribute('aria-expanded', 'true'); popEl.after(subEl); const p = popEl.getBoundingClientRect(), r = at.getBoundingClientRect(), w = subEl.offsetWidth;
  subEl.style.left = (p.right + 6 + w <= innerWidth - 8 ? p.right + 6 : Math.max(8, p.left - w - 6)) + 'px'; subEl.style.top = clamp(r.top - 8, 8 + inset(), Math.max(8 + inset(), innerHeight - subEl.offsetHeight - 8)) + 'px';
}
// 고르는 칸(select)도 기기의 메뉴 대신 이 앱의 목록으로 연다. 기기의 메뉴가 뜨지 않게 칸은 손길을 받지 않고(style.css), 그 자리를 누른 것을 여기서 받는다
const over = (s, e) => { const r = s.getBoundingClientRect(); return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
function openSelect(s) {
  const row = o => ({ label: o.textContent, on: o.value === s.value, do: () => { if (o.value === s.value) return; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); } });
  const l = [...s.children].flatMap(o => o.tagName === 'OPTGROUP' ? [h('small', { class: 'mgh' }, o.label), ...[...o.children].map(row)] : [row(o)]); s.closest('.menu') ? submenu(s, l) : menu(s, l); const t = [...(subEl || popEl)?.querySelectorAll('.tick') || []].find(x => x.textContent); t?.parentNode.scrollIntoView({ block: 'nearest' });
}
addEventListener('click', e => { const t = e.target, s = t.tagName === 'SELECT' ? t : t.querySelectorAll && e.detail ? [...t.querySelectorAll('select')].find(s => !s.dataset.own && over(s, e)) : null; if (!s || s.dataset.own) return; e.preventDefault(); e.stopPropagation(); if (!s.disabled) openSelect(s); }, true);
addEventListener('keydown', e => { if (e.target.tagName === 'SELECT' && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openSelect(e.target); } }, true);
const toggle = (label, on, f, sub, off) => h('button', { type: 'button', class: 'swrow', role: 'switch', 'aria-checked': on, disabled: off, onclick: f }, h('span', {}, label, sub && h('small', {}, sub)), h('i', { class: 'switch' }));
/** 홈의 작은 단추: 아이콘, 이름, 개수 */
const hchip = (ic, name, n, f, on) => h('button', { type: 'button', class: 'chip wbar', 'aria-pressed': on, onclick: f }, icon(ic), h('span', {}, name), n ? h('small', {}, n) : null);
const segs = (a, cur, f, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, a.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': v === cur, onclick: () => f(v) }, n)));

// 브라우저가 화면 전체를 확대하거나 밀어 올려 도구바가 사라지는 일을 막는다
for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
const settle = () => { if (scrollX || scrollY) scrollTo(0, 0); for (const e of [document.documentElement, document.body, $('#vwrap'), $('#reader')]) if (e && (e.scrollTop || e.scrollLeft)) e.scrollTop = e.scrollLeft = 0; };
document.addEventListener('focusout', () => setTimeout(() => { if (!/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName)) settle(); }, 60));

// 글을 쓰다가 빈 바탕을 톡 누르면 자판만 내려간다. 이때 누른 것은 다른 일을 하지 않는다
{
  let t = null, eat = 0, hand = 0, mine = null; const KEEP = 'button,a,input,select,textarea,label,summary,[contenteditable],[role=button],.menu,.btb,#tbar,#pop,.grip,.memo,.tbox';
  const typing = e => e?.matches?.('textarea,[contenteditable=true],input:not([type=checkbox],[type=radio],[type=range],[type=date],[type=color],[type=file])');
  // 앱이 스스로 글 칸을 연 것이면 아이폰은 자판을 올리지 않는다. 사람이 눌러서 열었거나 글자를 친 칸만 본다
  for (const n of ['pointerup', 'keydown', 'touchend']) addEventListener(n, () => { hand = performance.now(); if (n === 'keydown') mine = document.activeElement; }, { capture: true, passive: true }); addEventListener('focusin', e => { mine = performance.now() - hand < 700 ? e.target : null; }, true);
  addEventListener('pointerdown', e => { const a = document.activeElement; t = e.isPrimary && e.button <= 0 && a === mine && typing(a) && !e.target.closest?.(KEEP) && !(e.target.closest?.('#sc') && !['hand', 'text'].includes(V.tool)) ? { a, x: e.clientX, y: e.clientY, id: e.pointerId, sc: e.target.closest?.('#sc') } : null; }, true);
  addEventListener('pointerup', e => { const d = t; t = null; if (!d || e.pointerId !== d.id || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return; d.a.blur(); eat = performance.now(); if (d.sc) { e.stopPropagation(); d.sc.dispatchEvent(new PointerEvent('pointercancel', { pointerId: d.id, pointerType: e.pointerType, isPrimary: true, bubbles: true, clientX: d.x, clientY: d.y })); } }, true);
  addEventListener('click', e => { if (eat && performance.now() - eat < 400) { e.stopPropagation(); e.preventDefault(); } eat = 0; }, true);
}

// 글에 맞춰 칸 높이를 늘인다
function grow(e) { if (!e) return; const k = +e.dataset.k || 1; e.style.height = 'auto'; if (e.scrollHeight) { e.style.height = e.scrollHeight + 'px'; if (k < 1) e.style.marginBottom = e.offsetHeight * (k - 1) + 'px'; } }
// 아이폰은 16px보다 작은 칸을 누르면 화면을 확대한다. 쓰는 동안 16px로 두되 그만큼 줄여 그려, 보이는 크기와 자리는 그대로다
document.addEventListener('focusin', e => fit16(e.target));
function fit16(e) {
  const R = document.documentElement; if (!R.classList.contains('ios') || !e.matches('input,textarea') || e.dataset.k || e.closest('.memo,.tx,.tbox')) return;
  const old = e.style.cssText, tall = e.tagName === 'TEXTAREA' && e.style.height; R.classList.remove('ios'); if (tall) grow(e); const c = getComputedStyle(e), k = parseFloat(c.fontSize) / 16, W = e.offsetWidth, H = e.offsetHeight, px = n => parseFloat(c[n]) || 0, s = { fontSize: '16px', transform: `scale(${k})`, transformOrigin: '0 0', maxWidth: 'none', width: W / k + 'px', height: H / k + 'px', marginRight: px('marginRight') + W - W / k + 'px', marginBottom: px('marginBottom') + H - H / k + 'px' };
  for (const n of ['minHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']) s[n] = px(n) / k + 'px';
  if (W) { Object.assign(e.style, k < 1 ? s : { fontSize: k * 16 + 'px' }); e.dataset.k = Math.min(k, 1); if (tall) grow(e); const un = () => { e.removeEventListener('focusout', un); delete e.refit; e.style.cssText = old; delete e.dataset.k; if (tall) grow(e); }; e.addEventListener('focusout', un); e.refit = () => { un(); fit16(e); }; } R.classList.add('ios');
}

if (self !== top && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) document.documentElement.classList.add('ios');

// 손잡이(.grip)를 끌어 줄의 순서를 바꾼다. done(몇 번째를, 몇 번째로)
function dragSort(box, done) {
  let d = null; const items = () => [...box.children], at = e => { const y = e.clientY - d.y + d.sc.scrollTop - d.s; d.to = clamp(d.i + Math.round(y / d.h), 0, d.l.length - 1); d.l.forEach((q, j) => { q.style.transform = j === d.i ? `translateY(${y}px)` : j > d.i && j <= d.to ? `translateY(${-d.h}px)` : j < d.i && j >= d.to ? `translateY(${d.h}px)` : ''; }); };
  box.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (!g || d || e.button > 0) return; e.preventDefault(); const l = items(), i = l.findIndex(q => q.contains(g)); g.setPointerCapture(e.pointerId); const sc = box.closest('.mbody') || box; d = { i, to: i, l, y: e.clientY, h: l[i].offsetHeight, id: e.pointerId, sc, s: sc.scrollTop }; l[i].classList.add('lift'); });
  box.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; const r = d.sc.getBoundingClientRect(); if (e.clientY < r.top + 40) d.sc.scrollTop -= 8; else if (e.clientY > r.bottom - 40) d.sc.scrollTop += 8; at(e); });
  const end = ok => e => { if (!d || e.pointerId !== d.id) return; const { i, to, l } = d; d = null; l.forEach(q => { q.style.transform = ''; q.classList.remove('lift'); }); if (ok && i !== to) done(i, to); }; box.addEventListener('pointerup', end(true)); box.addEventListener('pointercancel', end(false));
}

const pref = {
  get(k, d) { try { const v = localStorage.getItem('yb.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('yb.' + k, JSON.stringify(v)); } catch { /* 저장소가 막힌 브라우저 */ } },
};
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast($t('복사했습니다')); }
  catch { modal($t('직접 복사하기'), h('textarea', { class: 'full', readOnly: true, rows: 10, value: t, onfocus: e => e.target.select() })); }
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
