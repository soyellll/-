'use strict';
// 글쓰기 칸(Blocks)과 첫 쪽의 정리 페이지(Doc).
// 글은 한 줄이 한 덩이인 마크다운 글자로 저장한다. '- [ ] 할 일', '- 글머리', '1. 번호', '# 제목1', '## 제목2', '### 제목3', '> 인용', '---'. 글씨 색은 줄마다 '{#c8281e}글'
if (typeof module !== 'undefined') globalThis.Due = require('./due.js');
const Blocks = (() => {
  const PIC = /^!\[\[([\w-]+)\]\]$/, MARK = { todo: '- [ ] ', li: '- ', num: '1. ', h: '# ', h2: '## ', h3: '### ', quote: '> ', dec: '=> ', ask: '=? ' }, LIST = ['todo', 'li', 'num'], isH = t => t[0] === 'h' && t !== 'hr', COL = /^\{(#[0-9a-f]{6})\}/i;
  function line(s) { const [t, d] = Due.cut(s), b = line1(t); if (d && b.t !== 'hr' && b.t !== 'pic') b.d = d; return b; }
  function line1(s) {
    const m = /^( *)(- \[[ xX]?\] ?|\[[ xX]?\] |[-*•] |\d{1,3}\. |#{1,3} |> |=[>?] )?(.*)$/.exec(s), k = m[2] || '', n = Math.min(m[1].length >> 1, 3); if (/^-{3,}$/.test(s.trim())) return { t: 'hr', n: 0, v: '' }; const pic = PIC.exec(s); if (pic) return { t: 'pic', n: 0, v: '', o: pic[1] };
    const v = k ? m[3] : s, c = COL.exec(v); return { ...(c && { c: c[1] }), t: !k ? 'p' : k.includes('[') ? 'todo' : /^\d/.test(k) ? 'num' : k[0] === '#' ? ['h', 'h2', 'h3'][k.trim().length - 1] : k[0] === '>' ? 'quote' : k[0] === '=' ? k[1] === '>' ? 'dec' : 'ask' : 'li', n: k && LIST.some(t => MARK[t][0] === k[0] || /^[\d[*•]/.test(k)) ? n : 0, v: c ? v.slice(c[0].length) : v, on: /[xX]/.test(k) };
  }
  // 흐름으로 적기: 제목 아래에 이야기, 정한 것, 할 일이 이어진다. 줄의 구실마다 [이름, 빈 줄에 보일 말, 아이콘]
  const FLOW = { meet: { h2: [$t('안건'), $t('안건'), 'flag'], p: [$t('이야기'), $t('어떤 이야기가 오갔는지'), 'chat'], dec: [$t('정한 것'), $t('그래서 정한 것'), 'check2'], todo: [$t('할 일'), $t('누가 무엇을'), 'check'] }, work: { h2: [$t('업무'), $t('업무'), 'case'], p: [$t('한 일'), $t('무엇을 했는지'), 'pen'], ask: [$t('문제'), $t('막힌 점'), 'help'], dec: [$t('해결'), $t('어떻게 풀었는지'), 'check2'], todo: [$t('할 일'), $t('이어서 할 일'), 'check'] } };
  const roleOf = (F, b) => F[b.t] ? b.t : 'p', bare = F => Object.keys(F).map(t => ({ t, n: 0, v: '' }));
  const parse = s => String(s || '').split('\n').map(line);
  function text(l) {
    if (!l.some(b => b.v.trim() || b.t === 'hr' || b.t === 'pic')) return ''; const c = []; const out = l.map(b => { if (b.t !== 'num') c.length = Math.min(c.length, b.t === 'p' || isH(b.t) ? 0 : b.n + 1); if (b.t === 'num') { c[b.n] = (c[b.n] || 0) + 1; c.length = b.n + 1; } return b.t === 'hr' ? '---' : b.t === 'pic' ? `![[${b.o}]]` : '  '.repeat(b.n) + (b.t === 'p' ? '' : b.t === 'todo' ? `- [${b.on ? 'x' : ' '}] ` : b.t === 'num' ? c[b.n] + '. ' : MARK[b.t]) + (b.c && b.v ? `{${b.c}}` : '') + b.v + (b.d && b.v.trim() ? ' @' + b.d : ''); });
    while (out.length && !out.at(-1).trim()) out.pop(); return out.join('\n');
  }
  /** 표시를 뺀 글. 목록의 한 줄 소개에 쓴다 */
  const plain = s => parse(s).map(b => b.v).filter(Boolean).join(' ');
  // 하위로 내릴 때마다 바뀌는 표시. 번호는 두 가지 중에 고른다: 1. 1) (1) ① 또는 공문서처럼 1. 가. 1) 가)
  const HAN = $t('가나다라마바사아자차카타파하'), han = k => HAN[(k - 1) % HAN.length] + (k > HAN.length ? Math.ceil(k / HAN.length) : ''), round = k => k <= 20 ? String.fromCharCode(0x245f + k) : `(${k})`;
  const NUMS = [[k => k + '.', k => k + ')', k => `(${k})`, round], [k => k + '.', k => han(k) + '.', k => k + ')', k => han(k) + ')']], DOTS = ['•', '-', '‧', '-'];
  const sign = (t, n, k, form) => t === 'dec' ? '→' : t === 'ask' ? '?' : t === 'num' ? NUMS[form ?? (Store.settings().num || 0)][n](k) : DOTS[n];
  /** 색 표시만 뺀 마크다운. 다른 앱으로 내보낼 때 쓴다 */
  const named = (s, F) => String(s || '').split('\n').filter(x => !F || !/^(=[>?]|- \[[ xX]?\]|##)? *$/.test(x)).join('\n').replace(/^=([>?]) /gm, (_, c) => F ? (c === '>' ? F.dec : F.ask || F.p)[0] + ': ' : c === '>' ? '→ ' : '? ');
  const clean = (s, start) => named(s, FLOW[start]).replace(/^( *(?:- \[[ xX]\] |[-*•] |\d{1,3}\. |#{1,3} |> )?)\{#[0-9a-f]{6}\}/gim, '$1').replace(/ @(\d{4}-\d\d-\d\d)(~\d{4}-\d\d-\d\d)?$/gm, (_, a, z) => ` (${z ? a + ' ~ ' + z.slice(1) : $t('{0}까지', a)})`);
  if (typeof module !== 'undefined') return { parse, text, plain, sign, clean, FLOW };

  /** 읽기만 하는 모습. 비교표와 프로토콜 창에 쓴다 */
  function view(s) {
    const c = [], box = h('div', { class: 'bkl bkv' }); add(box, parse(s).map(b => { if (b.t === 'num') { c[b.n] = (c[b.n] || 0) + 1; c.length = b.n + 1; } else c.length = b.t === 'p' || isH(b.t) ? 0 : Math.min(c.length, b.n + 1); if (b.t === 'pic') return null; if (b.t === 'hr') return h('hr');
      return h('div', { class: `bk ${b.t}${isH(b.t) ? ' hd' : ''}${b.on ? ' on' : ''}`, style: `--n:${b.n};color:${b.c || ''}` }, b.t === 'todo' ? h('span', { class: 'ck', role: 'checkbox', 'aria-checked': !!b.on, 'aria-disabled': true }) : ['li', 'num', 'dec', 'ask'].includes(b.t) ? h('i', {}, sign(b.t, b.n, c[b.n])) : null, h('p', {}, b.v, b.d && h('small', { class: 'due' }, Due.say(b.d, b.on)))); })); return box;
  }
  const solid = b => b?.t === 'hr' || b?.t === 'pic'; // 글을 쓸 수 없는 줄
  function edit({ value, on, ph = '', id, start, dock, pic, at, toc, due }) {
    const F = FLOW[start]; let l = parse(value); if (!value && F) l = bare(F); else if (!value && start) l = [{ t: start, n: 0, v: '' }]; if (l.at(-1).t === 'pic') l.push({ t: 'p', n: 0, v: '' });
    const box = h('div', { class: 'bks' + (F ? ' flow' : '') }), list = h('div', { class: 'bkl' }), bar = h('div', { class: 'btb', role: 'toolbar', 'aria-label': $t('글 모양') }, h('button', { type: 'button', data: { t: 'tab' }, tabIndex: -1, onclick: () => turn(cur, 'tab') }, icon('tab'), 'Tab'), h('i', { class: 'bsep' }), (F ? [...Object.entries(F).map(([t, x]) => [t, x[0], x[2]]), ...(due ? [['due', $t('기한'), 'cal']] : []), ['li', $t('글머리'), 'li']] : [['todo', $t('체크'), 'check'], ...(due ? [['due', $t('기한'), 'cal']] : []), ['li', $t('글머리'), 'li'], ['num', $t('번호'), 'num'], ['size', $t('글씨'), 'text'], ['quote', $t('인용'), 'quote'], ['hr', $t('선'), 'minus']]).map(([t, n, ic]) => h('button', { type: 'button', data: { t }, tabIndex: -1, onclick: e => t === 'size' ? look(e.currentTarget) : t === 'due' ? when(e.currentTarget) : turn(cur, t) }, icon(ic), n)), h('i', { class: 'bsep' }), h('button', { type: 'button', data: { t: 'sym' }, tabIndex: -1, onclick: e => Sym.open(e.currentTarget, ta(cur)) }, icon('sym'), $t('기호')), toc && h('button', { type: 'button', data: { t: 'toc' }, tabIndex: -1, onclick: () => { emit(); Toc.press(); } }, icon('toc'), $t('목차')));
    // 아이폰은 단추를 누르는 순간 글 칸에서 커서를 빼고, 그러면 이 줄이 먼저 사라져 누른 것이 취소된다. 그래서 커서를 붙잡아 두고 손을 뗄 때 바로 바꾼다
    let hit = null; const under = e => { const t = e.changedTouches[0]; return document.elementFromPoint(t.clientX, t.clientY)?.closest('.btb button'); };
    bar.addEventListener('mousedown', e => e.preventDefault()); bar.addEventListener('touchstart', e => { e.preventDefault(); hit = e.target.closest('button'); }, { passive: false }); bar.addEventListener('touchend', e => { e.preventDefault(); if (hit && under(e) === hit) ['sym', 'size', 'toc', 'due'].includes(hit.dataset.t) ? hit.click() : turn(cur, hit.dataset.t); hit = null; }, { passive: false }); bar.addEventListener('touchcancel', () => { hit = null; });
    let off, docked = false; box.addEventListener('focusin', () => { clearTimeout(off); box.classList.add('on'); if (!docked) { docked = true; dock?.(bar); } }); box.addEventListener('focusout', () => { clearTimeout(off); off = setTimeout(() => { if (!box.contains(document.activeElement)) { box.classList.remove('on'); docked = false; dock?.(null); } }, 300); });
    let cur = 0; const emit = () => on(text(l)), ta = i => list.children[i]?.querySelector('textarea');
    const focus = (i, at) => { const e = ta(i); if (!e) return; e.focus(); const p = at === 'end' ? e.value.length : at || 0; e.setSelectionRange(p, p); };
    const nums = () => { const c = []; return l.map(b => { if (b.t === 'num') { c[b.n] = (c[b.n] || 0) + 1; c.length = b.n + 1; } else c.length = b.t === 'p' || isH(b.t) ? 0 : Math.min(c.length, b.n + 1); return c[b.n]; }); };
    // 흐름: 같은 구실이 이어지면 이름은 첫 줄에만 적고, 제목에는 차례를 붙인다
    function lay() { if (!F) return; let was = '', k = 0; l.forEach((b, j) => { const r = list.children[j], t = roleOf(F, b), first = t !== was; was = t; if (!r) return; if (t === 'h2') r.dataset.r = ++k; else if (first) r.dataset.r = F[t][0]; else delete r.dataset.r; r.classList.add('r-' + t); r.classList.toggle('end', j === l.length - 1 || roleOf(F, l[j + 1]) === 'h2'); r.querySelector('textarea')?.setAttribute('aria-label', F[t][0]); }); }
    function next() { if (l.length === 1 && !l[0].v) l = []; const i = l.length; l.push(...bare(F)); draw(i, 0); emit(); }
    function draw(i, at) { const c = nums(); fill(list, l.map((b, j) => row(b, j, c[j]))); lay(); if (i != null) focus(i, at); $$('textarea', list).forEach(grow); mark(); }
    const mark = () => $$('button', bar).forEach(b => b.setAttribute('aria-pressed', b.dataset.t === 'toc' ? !!Toc.at() : b.dataset.t === 'size' ? !!l[cur] && (isH(l[cur].t) || !!l[cur].c) : b.dataset.t === 'due' ? !!l[cur]?.d : l[cur]?.t === b.dataset.t));
    // 기한: 쓰던 줄에 마감일이나 기간을 단다
    function when(at, b = l[cur]) { if (!b || solid(b)) return; const e = ta(l.indexOf(b)); Due.pick(at, b.d, d => { if (d) b.d = d; else delete b.d; const i = l.indexOf(b); if (i < 0) return; tag(list.children[i], b); mark(); emit(); }, at.closest('.btb') && e); }
    const tag = (r, b) => { r.querySelector('.due')?.remove(); if (b.d) r.append(h('button', { type: 'button', class: 'due' + (!b.on && Due.left(b.d) < 0 ? ' late' : ''), onclick: e => { e.stopPropagation(); when(e.currentTarget, b); } }, Due.say(b.d, b.on || b.t !== 'todo' && Due.left(b.d) < 0))); };
    // 글씨: 제목1~3과 본문, 그리고 색. 쓰던 줄에 바로 적용되고 창은 이어서 고를 수 있게 남는다
    function look(at) {
      const e = ta(cur); if (!e) return; const box = h('div', { class: 'lk' }), draw = () => fill(box, h('div', { class: 'lks', role: 'group', 'aria-label': $t('글씨 크기') }, [['h', $t('제목1')], ['h2', $t('제목2')], ['h3', $t('제목3')], ['p', $t('본문')]].map(([t, n]) => h('button', { type: 'button', class: 'lk-' + t, 'aria-pressed': t === 'p' ? !isH(l[cur].t) : l[cur].t === t, onclick: () => { if (t === 'p' ? isH(l[cur].t) : l[cur].t !== t) turn(cur, t === 'p' ? l[cur].t : t); draw(); } }, n))),
        h('div', { class: 'sw', role: 'group', 'aria-label': $t('글씨 색') }, ['#000000', ...V.colors('pen').filter(c => !/^#(000000|111111|1b1b1f|393939)$/i.test(c))].map((c, i) => h('button', { type: 'button', 'aria-label': i ? $t('글씨 색 {0}', c) : $t('글씨 색 기본'), 'aria-pressed': i ? l[cur].c === c : !l[cur].c, style: '--c:' + c, onclick: () => { if (i) l[cur].c = c; else delete l[cur].c; list.children[cur].style.color = i ? c : ''; list.children[cur].classList.toggle('co', !!i); mark(); emit(); draw(); } })))); draw(); Sym.pop(at, box, e);
    }
    // Tab: 한 단계 아래로. 더 내릴 데가 없으면 맨 앞으로 돌아온다. 보통 글은 바로 위 목록의 하위 글머리가 된다
    function indent(i) { const b = l[i], u = l[i - 1]; if (!b || solid(b)) return; if (LIST.includes(b.t)) b.n = b.n >= 3 ? 0 : b.n + 1; else { b.t = 'li'; b.n = u && LIST.includes(u.t) ? Math.min(3, u.n + 1) : 0; } }
    // 같은 단추를 다시 누르면 보통 글로 돌아간다
    function turn(i, t) { const b = l[i] || l.at(-1), at = ta(i)?.selectionStart; if (t === 'hr') { l.splice(i + 1, 0, { t: 'hr', n: 0, v: '' }, { t: 'p', n: 0, v: '' }); if (!b.v && b.t === 'p') { l.splice(i, 1); i--; } draw(i + 2, 0); return emit(); } if (t === 'tab') indent(i); else { b.t = b.t === t ? 'p' : t; if (!LIST.includes(b.t)) b.n = 0; }
      const c = nums(), e = ta(i); l.forEach((q, j) => { if (!solid(q)) dress(list.children[j], q, c[j]); }); lay(); if (!e) return draw(i, at); // 쓰던 칸은 그대로 두고 앞의 표시만 바꿔야 키보드와 한글 조합이 끊기지 않는다
      if (e.value !== b.v) e.value = b.v; if (document.activeElement !== e) focus(i, at ?? 'end'); e.refit?.(); grow(e); mark(); emit(); }
    const hint = b => F ? F[roleOf(F, b)][1] : l.length === 1 ? ph || (b.t === 'todo' ? $t('할 일') : $t('글을 쓰세요')) : b.t === 'todo' ? $t('할 일') : isH(b.t) ? { h: $t('제목1'), h2: $t('제목2'), h3: $t('제목3') }[b.t] : '';
    function dress(r, b, no) {
      r.className = `bk ${b.t}${isH(b.t) ? ' hd' : ''}${b.on ? ' on' : ''}${b.c ? ' co' : ''}`; r.style.color = b.c || ''; r.style.setProperty('--cd', b.c ? V.shade(b.c) : ''); r.style.setProperty('--n', b.n); const e = r.querySelector('textarea'); while (r.firstChild !== e) r.firstChild.remove(); e.placeholder = hint(b);
      const m = b.t === 'todo' ? h('button', { type: 'button', class: 'ck', role: 'checkbox', 'aria-checked': !!b.on, 'aria-label': b.v || $t('할 일'), onclick: ev => { b.on = !b.on; ev.currentTarget.setAttribute('aria-checked', b.on); r.classList.toggle('on', b.on); tag(r, b); emit(); } }) : b.t === 'li' ? h('i', {}, sign('li', b.n)) : b.t === 'num' ? h('i', {}, sign('num', b.n, no)) : !F && (b.t === 'dec' || b.t === 'ask') ? h('i', {}, sign(b.t)) : null; if (m) e.before(m); tag(r, b); return r;
    }
    function row(b, i, no) {
      if (b.t === 'pic') return h('div', { class: 'bk pic', data: { o: b.o }, style: `height:${pic?.(b.o) || 0}px` }); // 사진이 놓일 자리. 그림은 Media가 이 자리에 맞춰 그린다
      if (b.t === 'hr') return h('div', { class: 'bk hr' }, h('hr'), h('button', { type: 'button', 'aria-label': $t('선 지우기'), onclick: () => { l.splice(i, 1); if (!l.length) l = parse(''); draw(); emit(); } }, '×'));
      const e = h('textarea', { rows: 1, value: b.v, placeholder: '', id: i ? null : id, spellcheck: false, autocapitalize: 'off' });
      const put = () => { b.v = e.value; grow(e); emit(); };
      e.addEventListener('focus', () => { cur = i; at?.(i); mark(); grow(e); }); e.addEventListener('blur', () => grow(e));
      e.addEventListener('input', () => {
        if (e.value.includes('\n')) { // 줄을 바꾸면 새 덩이가 된다. 여러 줄을 붙여넣어도 같다
          const before = e.value.slice(0, e.selectionStart).split('\n'), parts = e.value.split('\n'), empty = parts.length === 2 && !parts.join('').trim() && b.t !== 'p';
          if (F && parts.length === 2 && !parts[1] && l[i + 1] && !solid(l[i + 1]) && (b.t === 'h2' ? !l[i + 1].v : !parts[0].trim())) { b.v = parts[0]; if (b.t === 'h2') draw(i + 1, 0); else { l.splice(i, 1); draw(i, 0); } return emit(); } // 빈 줄에서 줄을 바꾸면 다음 구실로 넘어간다
          if (F && b.t === 'p' && parts.length === 2 && !parts.join('').trim()) { b.v = ''; b.t = 'h2'; draw(i, 0); return emit(); } // 맨 끝의 빈 줄이면 다음 제목이 된다
          if (empty) { b.v = ''; if (b.n) b.n--; else b.t = 'p'; draw(i, 0); return emit(); } // 빈 목록 줄에서 줄을 바꾸면 목록이 끝난다
          const more = parts.slice(1).map(s => { const q = line(s); return q.t === 'p' && (LIST.includes(b.t) || F && (b.t === 'dec' || b.t === 'ask')) ? { t: b.t, n: b.n, v: s, c: b.c } : q.t === 'p' && b.t === 'p' && b.c ? { ...q, c: b.c } : q; }); b.v = parts[0]; l.splice(i + 1, 0, ...more);
          const k = i + before.length - 1; draw(k, Math.max(0, before.at(-1).length - ((parts[k - i]?.length || 0) - l[k].v.length))); return emit();
        }
        const list = !F && LIST.includes(b.t); if (b.t === 'p' || list) { const q = line(e.value); if (q.t !== 'p' && (!list || q.t !== b.t && e.selectionStart === e.value.length - q.v.length)) { Object.assign(b, q, { c: b.c || q.c, n: list && LIST.includes(q.t) ? b.n : q.n }); // 목록의 새 줄에서도 다른 모양으로 바꿀 수 있다
          if (q.t === 'hr') { l.splice(i + 1, 0, { t: 'p', n: 0, v: '' }); draw(i + 1, 0); } else draw(i, 0); return emit(); } }
        if (e.value === '/') menu(e, (F ? Object.entries(F).map(([t, x]) => [t, x[0]]) : [['todo', $t('체크리스트')], ['li', $t('글머리 목록')], ['num', $t('번호 목록')], ['h', $t('제목1')], ['h2', $t('제목2')], ['h3', $t('제목3')], ['quote', $t('인용')], ['hr', $t('구분선')]]).map(([t, n]) => ({ label: n, do: () => { b.v = ''; turn(i, t); } }))); else if (popAt === e) closeMenu();
        put();
      });
      e.addEventListener('keydown', k => {
        if (k.isComposing) return; const a = e.selectionStart, z = e.selectionEnd;
        if (k.key === 'Backspace' && !a && !z) { if (b.t !== 'p') { k.preventDefault(); b.n ? b.n-- : b.t = 'p'; draw(i, 0); emit(); } else if (i) { k.preventDefault(); const u = l[i - 1]; if (solid(u)) { l.splice(i - 1, 1); draw(i - 1, 0); } else { const n = u.v.length; u.v += b.v; u.d ||= b.d; l.splice(i, 1); draw(i - 1, n); } emit(); } }
        else if (k.key === 'Tab' && b.t === 'p' && !k.shiftKey) { k.preventDefault(); turn(i, 'tab'); }
        else if (k.key === 'Tab' && LIST.includes(b.t)) { k.preventDefault(); b.n = clamp(b.n + (k.shiftKey ? -1 : 1), 0, 3); draw(i, a); emit(); }
        else if (k.key === 'ArrowUp' && !a && i) { k.preventDefault(); focus(solid(l[i - 1]) ? i - 2 : i - 1, 'end'); } else if (k.key === 'ArrowDown' && a === e.value.length && l[i + 1]) { k.preventDefault(); focus(solid(l[i + 1]) ? i + 2 : i + 1, 0); }
      });
      return dress(h('div', {}, e), b, no);
    }
    add(box, [!dock && bar, list, F && h('button', { type: 'button', class: 'dlast fnext', onclick: next }, $t('다음 {0}', F.h2[0]))]); draw(); let w = 0; new ResizeObserver(() => { if (w !== list.clientWidth) { w = list.clientWidth; $$('textarea', list).forEach(grow); } }).observe(list);
    // 빈 자리를 누르면 마지막 줄에서 이어 쓴다
    box.addEventListener('click', e => { if (e.target === box || e.target === list) { if (solid(l.at(-1))) { l.push({ t: 'p', n: 0, v: '' }); draw(); } focus(l.length - 1, 'end'); } });
    return box;
  }
  return { parse, text, plain, sign, clean, FLOW, isH, view, edit, grow: r => $$('.bkl textarea', r).forEach(grow) };
})();

const Doc = (() => {
  let el = null, it = null, saveT, got = '';
  const later = () => { clearTimeout(saveT); saveT = setTimeout(flush, 450); }, flush = () => { if (!saveT) return; clearTimeout(saveT); saveT = 0; if (it) { Store.putItem(it); Panel.refresh(); } };
  // 직접 만든 카테고리와 학습노트는 처음부터 켜 둔다. 자료마다 더 보기에서 바꾼다
  const on = i => i.doc ?? (!!catOf(i.kind) || i.kind === 'note' || i.kind === 'sem');

  // ── 과·교수처럼 고르는 정보. 전에 쓴 값도 고를 수 있게 모은다
  const used = (kind, k) => [...new Set(Store.live().filter(i => i.kind === kind).flatMap(i => pvals(i, k)))];
  /** 고르는 창. 무엇을 고르든 모양이 같다: 이름과 닫기, 고를 값, 직접 적기. 여러 개(many)는 이어서 고르고, 하나는 고르면 닫힌다 */
  function choose(at, name, { all, cur, set, many, num, fixed, text = '' }, after) {
    let ch = 0; const put = l => { ch = 1; set(l); }, chips = h('div', { class: 'chips' }), draw = () => fill(chips, num ? null : all().map(([v, t]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': cur().includes(v), onclick: () => tap(v) }, t ?? v)));
    const tap = v => { const on = cur().includes(v); if (!many) { if (!fixed || !on) put(on ? [] : [v]); return closeMenu(); } put(on ? cur().filter(x => x !== v) : [...cur(), v]); draw(); };
    const inp = fixed ? null : h('input', { value: text, inputMode: num ? 'decimal' : 'text', placeholder: num ? $t('숫자') : $t('{0} 직접 적기', name), 'aria-label': $t('{0} 직접 적기', name), enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) go(); } });
    const go = () => { const v = inp.value.trim(); if (num) { const x = parseFloat(v.replace(/,/g, '')); if (v && !Number.isFinite(x)) return toast($t('숫자로 적어 주세요')); put(v ? [String(x)] : []); return closeMenu(); } if (!v) return; if (!many) { put([v]); return closeMenu(); } if (!cur().includes(v)) put([...cur(), v]); inp.value = ''; draw(); };
    draw(); const p = popover(at, h('div', { class: 'pick' }, h('header', {}, h('b', {}, name), ibtn($t('닫기'), 'x', closeMenu, 'tiny')), chips, inp && h('div', { class: 'inline' }, inp, btn($t('넣기'), go)))); if (p) p.done = () => ch && after();
  }
  // 전에 쓴 값과 방금 적은 값도 함께 보인다
  function pick(at, i, [k, n, opts = [], how], after) {
    const extra = new Set(pvals(i, k)); choose(at, n, { many: how === 'm', num: how === 'n', text: how === 'n' ? ptext(i, k) : '', all: () => [...new Set([...opts, ...used(i.kind, k), ...extra])].map(v => [v]), cur: () => pvals(i, k), set: l => { l.forEach(v => extra.add(v)); (i.p ||= {})[k] = how === 'm' ? l : l[0] || ''; Store.putItem(i); show(at, ptext(i, k)); } }, after);
  }
  const show = (at, v) => { if (at.isConnected) { at.textContent = v || $t('비어 있음'); at.classList.toggle('none', !v); } };
  const pickSt = (at, i, after) => choose(at, $t('상태'), { fixed: 1, all: () => TYPES[i.kind].st.map(s => [s, $t(s)]), cur: () => [i.st], set: ([s]) => { i.st = s; Store.putItem(i); show(at, $t(s)); } }, after);
  const pickTopic = (at, i, after) => choose(at, $t('주제'), { many: 1, all: () => [...new Set([...allTopics(), ...i.topics || []])].map(v => [v]), cur: () => i.topics || [], set: l => { setTopics(i, l); show(at, l.join(', ')); } }, after);
  const props = (i, after) => { const [l, n] = Case.props(i); return [l.map(p => h('div', { class: 'prow' }, h('span', {}, p[1]), h('button', { type: 'button', class: 'pval' + (ptext(i, p[0]) ? '' : ' none'), 'aria-label': p[1], onclick: e => pick(e.currentTarget, i, p, after) }, ptext(i, p[0]) || $t('비어 있음')))), Case.more(i, n, after), Proto.row(i, after)]; };

  // 빈 칸에는 같은 카테고리의 지난 기록에서 체크리스트를 가져올 수 있다. 과·교수가 같은 기록이 먼저다
  function last(k) { const same = o => propsOf(it).filter(([p]) => ptext(it, p) && ptext(it, p) === ptext(o, p)).length; return Store.live().filter(o => o !== it && o.id !== it.id && o.kind === it.kind && /^ *- \[/m.test(o.f?.[k] || '')).sort((a, b) => same(b) - same(a) || (b.op || b.at) - (a.op || a.at))[0]; }
  function field([k, n, ph, start]) {
    const sec = h('section', { class: 'dsec', data: { f: k } }), draw = () => { const work = start === 'todo' && flowOf(it.kind)?.[2] === 'work' && !isPt(it), left = work && !it.from && Due.undone(it), old = !work && !it.f?.[k] && start === 'todo' && last(k), side = Proto.beside(it, k), pt = isPt(it) && k === 'ps', cut = Case.cut(it, start); fill(sec, h('h2', {}, n), h('div', { class: side ? 'two' : '' }, side, Blocks.edit({ value: it.f?.[k], ph: side ? $t('이번에 다르게 한 점') : ph, start, due: Due.on(it.kind), on: v => { (it.f ||= {})[k] = v; later(); if (v && !work) $('.dlast.pv', sec)?.remove(); if (pt) $('.rsum', sec).textContent = Run.sum(v); } })), pt && h('p', { class: 'rsum' }, Run.sum(it.f?.ps)), (pt || cut && !side?.length) && h('button', { type: 'button', class: 'dlast', onclick: () => { flush(); Run.paste(it, () => { draw1(); Panel.refresh(); }, cut ? Case.cuts(it, k) : undefined); } }, $t('붙여넣어 단계로 나누기')), left && left.l.length > 0 && h('button', { type: 'button', class: 'dlast', onclick: () => { flush(); it.from = left.i.id; (it.f ||= {})[k] = [it.f[k], ...left.l.map(b => Blocks.text([{ ...b, n: 0 }]))].filter(Boolean).join('\n'); Store.putItem(it); draw(); Panel.refresh(); } }, $t('남은 일 {0}개 가져오기 · {1}', left.l.length, titleOf(left.i))), old && h('button', { type: 'button', class: 'dlast pv', onclick: () => { (it.f ||= {})[k] = old.f[k].replace(/^( *- \[)[xX]\]/gm, '$1 ]'); later(); draw(); } }, $t('지난 기록에서 가져오기 · {0}', titleOf(old)))); }; draw(); return sec;
  }
  // 종이에 붙인 메모·캡처와 옮길 문장을 아래에 모아 보여 준다
  function found() {
    const at = (p, y, x) => h('button', { type: 'button', class: 'at', onclick: () => V.jump(p.key, y, x) }, V.name(p)), q = V.all('q'), n = V.all('n').filter(x => x.o.v || x.o.q || x.o.im?.length);
    return [q.length > 0 && h('section', { class: 'dsec' }, h('h2', {}, $t('옮길 문장')), q.map(x => h('div', { class: 'dq' }, h('p', {}, x.o.x), x.o.v && h('small', {}, x.o.v), at(x.p, x.y, x.o.r[0][0])))),
      n.length > 0 && h('section', { class: 'dsec' }, h('h2', {}, $t('메모와 캡처')), h('div', { class: 'dgrid' }, n.map(x => h('div', { class: 'dcard' }, (x.o.im || []).map(([i, r]) => { const u = V.ann?.docs.get('im~' + i)?.v; return u && h('img', { src: u, alt: $t('PDF 캡처'), style: `aspect-ratio:1/${r}` }); }), x.o.q && h('small', {}, x.o.q), x.o.v && h('p', {}, x.o.v), at(x.p, x.o.y, x.o.x))))), cites()];
  }
  // 논문에서 가져온 것. 누르면 논문 창에서 그 자리가 열린다
  function cites() {
    const l = Cite.all(); const no = flowOf(it.kind) || it.kind === 'score'; if (it.kind === 'paper' || !l.length && (no || !catOf(it.kind))) return null;
    return h('section', { class: 'dsec' }, h('h2', {}, $t('참고 논문')), l.length > 0 && h('div', { class: 'dgrid' }, l.map(x => h('button', { type: 'button', class: 'dcard dref', onclick: () => Cite.open(x.o.src.i, x.o.src) }, x.o.im && h('img', { src: Media.src(x.o.im) || 'data:,', alt: $t('논문 캡처') }), x.o.q && h('p', {}, x.o.q), h('small', {}, x.o.v)))), !no && h('button', { type: 'button', class: 'dlast', onclick: () => Cite.choose() }, $t('논문에서 가져오기')));
  }
  const sign = () => JSON.stringify(Cite.all().map(x => [x.o.id, x.o.v, !!Media.src(x.o.im)])) + JSON.stringify(V.all('q', 'n').map(x => [x.o.id, x.o.v, x.o.im?.length, x.p.key, (x.o.im || []).map(([i]) => !!V.ann?.docs.get('im~' + i))]));
  const draw1 = () => draw();
  function draw() {
    const T = TYPES[it.kind], ti = h('textarea', { class: 'dtitle', rows: 1, value: it.bib?.title || '', placeholder: $t('제목'), 'aria-label': $t('제목'), oninput: () => { size(); ti.value = ti.value.replace(/\n/g, ' '); (it.bib ||= Bib.blank()).title = ti.value.trim(); App.title(); later(); } }), size = () => grow(ti);
    const again = () => { draw(); Panel.refresh(); }; got = sign();
    fill($('.dsheet', el), h('p', { class: 'dkind' }, icon(SPACES[spaceOf(it.kind)]?.ic || 'file'), T.name + (isPt(it) ? $t(' · 프로토콜') : '')), Grp.strip(it), ti,
      h('div', { class: 'dprops' }, props(it, again), T.bib.includes('date') && h('label', { class: 'prow' }, h('span', {}, $t('날짜')), h('input', { type: 'date', class: 'pval', value: it.bib?.date || '', 'aria-label': $t('날짜'), onchange: e => { (it.bib ||= Bib.blank()).date = e.target.value; later(); } })),
        !isPt(it) && h('div', { class: 'prow' }, h('span', {}, $t('상태')), h('button', { type: 'button', class: 'pval', 'aria-label': $t('진행 상태'), onclick: e => pickSt(e.currentTarget, it, again) }, $t(it.st))),
        it.kind === 'paper' && h('div', { class: 'prow' }, h('span', {}, $t('주제')), h('button', { type: 'button', class: 'pval' + (it.topics?.length ? '' : ' none'), 'aria-label': $t('주제'), onclick: e => pickTopic(e.currentTarget, it, again) }, it.topics?.length ? it.topics.join(', ') : $t('비어 있음')))),
      Case.past(it), fieldsOf(it).map(field), h('div', { class: 'dfound' }, found())); size(); Blocks.grow(el);
  }
  // ── PDF로 내보낼 그림. A4 한 장씩 그린다
  const dates = d => { const [a, z] = Due.ends(d); return a ? `${a} ~ ${z}` : $t('{0}까지', z); };
  async function paint() {
    const i = V.it, W = 595, H = 842, M = 52, K = 2.5, out = [], font = (s, b) => `${b || 400} ${s}px ${FONT}`; let g, y; await document.fonts?.ready;
    const page = () => { const c = document.createElement('canvas'); c.width = Math.round(W * K); c.height = Math.round(H * K); g = c.getContext('2d'); g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'top'; y = M; out.push(c); }, room = n => { if (y + n > H - M) page(); }; page();
    const wrap = (t, w) => t.split('\n').flatMap(s => { const r = []; let l = ''; for (const ch of s) { if (g.measureText(l + ch).width > w && l) { const k = l.lastIndexOf(' '); if (k > l.length * .5 && ch !== ' ') { r.push(l.slice(0, k)); l = l.slice(k + 1) + ch; } else { r.push(l); l = ch === ' ' ? '' : ch; } } else l += ch; } r.push(l); return r; });
    const put = (t, { s = 10.5, b = 400, x = 0, c = '#1b1b1f', strike } = {}) => { g.font = font(s, b); for (const l of wrap(t, W - M * 2 - x)) { room(s * 1.6); g.font = font(s, b); g.fillStyle = c; g.fillText(l, M + x, y + s * .2); if (strike && l) { g.fillRect(M + x, y + s * .78, g.measureText(l).width, .6); } y += s * 1.6; } };
    put(TYPES[i.kind].name + (isPt(i) ? $t(' · 프로토콜 {0}', Proto.vof(i)) : ''), { s: 9, c: '#6c6c70' }); put(titleOf(i), { s: 22, b: 700 }); y += 8;
    for (const [n, v] of [...propsOf(i).map(([k, n]) => [n, ptext(i, k)]), [$t('프로토콜'), (i.pr || []).map(x => { const p = Store.items.get(x.i); return p && `${titleOf(p)} ${x.v}`; }).filter(Boolean).join(', ')], [$t('날짜'), i.bib?.date], [$t('상태'), !isPt(i) && i.st && $t(i.st)], [$t('주제'), i.topics?.join(', ')]]) if (v) { room(17); g.font = font(9.5); g.fillStyle = '#6c6c70'; g.fillText(n, M, y + 2); put(v, { s: 9.5, x: 70 }); }
    y += 6; g.fillStyle = '#e5e5ea'; g.fillRect(M, y, W - M * 2, .8); y += 8; const head = n => { room(50); y += 10; put(n, { s: 13.5, b: 700 }); y += 2; };
    for (const [k, n, , start] of fieldsOf(i)) { const P = Proto.texts4(i, k), l = Blocks.parse(i.f?.[k]).filter(b => !Blocks.FLOW[start] || b.v.trim()), F = Blocks.FLOW[start]; if (P.length) { head(n); for (const [t, s] of P) { put(t, { s: 9, c: '#6c6c70' }); put(Blocks.clean(s), { x: 10 }); y += 4; } } if (!l.some(b => b.v.trim())) continue; if (!P.length) head(n); const c = []; let was = '', no = 0;
      for (const b of l) { if (b.t === 'num') { c[b.n] = (c[b.n] || 0) + 1; c.length = b.n + 1; } else c.length = b.t === 'p' || Blocks.isH(b.t) ? 0 : Math.min(c.length, b.n + 1); const x = b.n * 16 + (F ? 58 : 0); room(18);
        if (F) { const r = F[b.t] ? b.t : 'p'; if (r === 'h2') { y += 7; put(`${++no}. ${b.v}`, { s: 12, b: 700 }); if (b.d) put(dates(b.d), { s: 8.5, c: '#6c6c70' }); was = r; continue; } if (r !== was) { g.font = font(9); g.fillStyle = '#6c6c70'; g.fillText(F[r][0], M + 12, y + 2.8); } was = r; if (b.t === 'p' || b.t === 'dec' || b.t === 'ask') { put(b.v, { x, b: b.t === 'dec' ? 600 : 400, c: b.c }); if (b.d) put(dates(b.d), { x, s: 8.5, c: '#6c6c70' }); continue; } }
        if (b.t === 'hr') { g.fillStyle = '#c7c7cc'; g.fillRect(M, y + 7, W - M * 2, .7); y += 15; continue; } if (Blocks.isH(b.t)) { y += 4; put(b.v, { s: { h: 14, h2: 12.5, h3: 11.2 }[b.t], b: 700, c: b.c }); continue; }
        if (b.t === 'todo') { g.lineWidth = 1; g.strokeStyle = '#1b1b1f'; g.beginPath(); g.roundRect(M + x + .5, y + 3.5, 9, 9, 2); if (b.on) { g.fillStyle = '#1b1b1f'; g.fill(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(M + x + 2.6, y + 8); g.lineTo(M + x + 4.4, y + 10); g.lineTo(M + x + 7.6, y + 5.8); } g.stroke(); } else if (b.t !== 'p' && b.t !== 'quote') { g.font = font(10.5); g.fillStyle = '#1b1b1f'; g.fillText(Blocks.sign(b.t, b.n, c[b.n]), M + x, y + 2.1); } else if (b.t === 'quote') { g.fillStyle = '#1b1b1f'; g.fillRect(M, y + 1, 1.6, 15); }
        put(b.v, { x: b.t === 'p' ? 0 : x + 16, c: b.c || (b.on || b.t === 'quote' ? '#6c6c70' : undefined), strike: b.on }); if (b.d) put(dates(b.d), { x: b.t === 'p' ? 0 : x + 16, s: 8.5, c: '#6c6c70' }); } }
    const q = V.all('q'), n = V.all('n').filter(x => x.o.v || x.o.q || x.o.im?.length), pg = x => V.name(x.p); if (q.length) { head($t('옮길 문장')); for (const x of q) { put(x.o.x, { x: 10 }); if (x.o.v) put(x.o.v, { x: 10, s: 9.5, c: '#6c6c70' }); put(pg(x), { x: 10, s: 8.5, c: '#6c6c70' }); y += 5; } }
    if (n.length) { head($t('메모와 캡처')); for (const x of n) { for (const m of await V.images(x.o)) { let w = Math.min(W - M * 2, m.width / 2.2), t = w * m.height / m.width; if (t > 420) { w *= 420 / t; t = 420; } room(t + 24); g.drawImage(m, M, y, w, t); g.strokeStyle = '#e5e5ea'; g.lineWidth = .6; g.strokeRect(M, y, w, t); y += t + 5; } if (x.o.q) put(x.o.q, { s: 9, c: '#6c6c70' }); if (x.o.v) put(x.o.v); put(pg(x), { s: 8.5, c: '#6c6c70' }); y += 7; } }
    const R = Cite.all(); if (R.length) { head($t('참고 논문')); for (const x of R) { const m = x.o.im && await Media.load(Media.src(x.o.im)); if (m) { let w = Math.min(W - M * 2, m.width / 2.2), t = w * m.height / m.width; if (t > 420) { w *= 420 / t; t = 420; } room(t + 24); g.drawImage(m, M, y, w, t); y += t + 5; } if (x.o.q) put(x.o.q, { x: 10 }); put(x.o.v, { s: 8.5, c: '#6c6c70' }); y += 7; } }
    return out;
  }
  let ro;
  function open(i) { close(); it = i; if (!on(i)) return; el = h('section', { id: 'doc', 'aria-label': $t('정리 페이지') }, h('div', { class: 'dsheet' })); $('#sc').prepend(el); place(); draw();
    // 글이 늘거나 줄면 아래 쪽들을 밀고, 아래를 보던 중이면 보던 자리를 지킨다
    ro = new ResizeObserver(() => { const n = el?.offsetHeight || 0, H = V.docH || 0; if (!n || n === H || !V.it) return; const s = $('#sc'), below = s.scrollTop > H; V.layout(); if (below) s.scrollTop += n - H; }); ro.observe(el);
  }
  // 종이를 확대하거나 옆으로 밀어도 늘 화면 가운데에 둔다
  function place() { if (!el) return; const s = $('#sc'), w = Math.min(s.clientWidth - 16, 760), x = s.scrollLeft + (s.clientWidth - w) / 2; el.style.width = w + 'px'; el.style.left = x + 'px'; }
  function close() { flush(); ro?.disconnect(); el?.remove(); el = it = null; }
  const busy = () => !!el?.contains(document.activeElement) && document.activeElement.matches('textarea,input,select');
  let t = 0; const redo = () => { t = 0; if (el && it && !busy()) draw(); }, sync = () => { clearTimeout(t); t = setTimeout(redo, 500); }, settle = () => { flush(); if (t) { clearTimeout(t); redo(); } }; // settle: 미뤄 둔 저장과 그리기를 바로 한다
  /** 종이의 메모가 바뀌면 아래 모음만 다시 그린다 */
  const changed = now => { if (!el || !it) return; const f = () => { if (!el || !it || !V.ann || got === sign()) return; got = sign(); fill($('.dfound', el), found()); }; clearTimeout(changed.t); if (now) f(); else changed.t = setTimeout(f, 400); };
  function toggle() { const i = V.it, y = !on(i); i.doc = y ? 1 : 0; Store.putItem(i); open(i); V.layout(); $('#sc').scrollTop = 0; }
  return { on, open, close, toggle, sync, settle, changed, flush, props, paint, place, get height() { return el?.offsetHeight || 0; } };
})();
if (typeof module !== 'undefined') module.exports = Blocks;
