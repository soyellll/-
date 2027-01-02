'use strict';
// 번역: 고른 문장을 그 자리에서, 또는 쪽 전체를 논문 옆 창에 나란히.
// 옮기는 일은 둘 중 하나가 한다. 아이폰·아이패드 앱은 기기에 들어 있는 애플 번역(iOS 18부터, 인터넷으로 글을 보내지 않는다), 그 밖에는 Claude(보는 사람의 계정).
// 옮긴 쪽은 필기와 함께 tp~쪽~언어에 { v: [[x, y, 원문의 첫머리, 번역]] }으로 남아서 다시 옮기지 않는다.
const Trans = (() => {
  const TO = { ko: 'ko', en: 'en', ja: 'ja', hans: 'zh-Hans', hant: 'zh-Hant' }, IS = { ko: /[가-힣]/g, ja: /[\u3040-\u30ff]/g, hans: /[\u4e00-\u9fff]/g, hant: /[\u4e00-\u9fff]/g };
  let nat = false; const on = () => nat || AI.on();
  const init = async () => { nat = !!(await window.nativeNote?.trans?.('state').catch(() => null))?.on; };
  /** 이미 내 언어로 된 글이면 영어로, 아니면 내 언어로 */
  const into = t => { const s = t.replace(/[^\p{L}]/gu, ''), n = (s.match(IS[LANG] || /$^/g) || []).length; return LANG !== 'en' && n > s.length * .4 ? 'en' : LANG; };
  const google = x => 'https://translate.google.com/?sl=auto&tl=' + LANGS[into(x)][3] + '&op=translate&text=' + encodeURIComponent(x.slice(0, 1800));
  async function run(list, to) { if (!nat) return AI.lines(list, LANGS[to][2]); const r = await window.nativeNote.trans('run', { list, to: TO[to] }); if (!r?.list) throw { code: r?.why || 'native' }; return r.list; }
  const why = e => ({ same: $t('이미 그 언어로 된 글입니다.'), lang: $t('이 기기의 번역이 지원하지 않는 언어입니다.'), native: $t('번역하지 못했습니다. 번역할 언어를 내려받았는지 확인해 주세요.'), scan: $t('스캔한 쪽이라 글자를 읽을 수 없습니다.') })[e?.code] || (nat ? $t('번역하지 못했습니다. 번역할 언어를 내려받았는지 확인해 주세요.') : AI.why(e));

  // ───────── 고른 문장
  async function pop(p, s, cx, cy) {
    const it = V.it, src = s.x.slice(0, 4000), show = (t, done) => V.pop(cx, cy, h('p', { class: 'trout', id: 'trpop' }, t), done && h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => { V.hidePop(); copyText(t); } }, $t('복사')), h('button', { type: 'button', onclick: () => { V.hidePop(); V.memoAt(p, 0, s.r[0][1], { a: V.mid(s), q: s.x.slice(0, 220), v: t }); } }, $t('메모로 붙이기')))); show($t('번역하는 중'));
    const e = $('#trpop'), live = () => V.it === it && e.isConnected && !$('#pop').hidden; try { const [t] = await run([src], into(src)); if (live()) show(t, true); } catch (x) { if (live()) show(why(x)); }
  }

  // ───────── 쪽을 문단으로 나눈다. 줄 사이가 벌어지거나, 글자 크기가 달라지거나, 들여쓰면 새 문단이다
  function paras(lines) {
    const out = []; let c = null, prev = null, gap = 0; const end = s => /[.!?:;。？！]["”’)\]]?\d{0,3}$/.test(s.trim());
    for (const l of lines) {
      if (!l.s.trim()) continue; const jump = prev && (l.y < prev.y - l.h || Math.abs(l.x - c.x) > l.w * .25), lead = prev ? l.b - prev.b : 0;
      const cut = !prev || Math.abs(l.h - prev.h) > prev.h * .16 || (jump ? end(prev.s) || c.L.length < 3 : lead > Math.max(l.h * 1.75, gap * 1.3) || l.x - c.x > 4 && end(prev.s));
      if (cut) { c = { x: l.x, y: l.y, L: [] }; out.push(c); gap = 0; } else if (jump) c.x = l.x; else { gap ||= lead; c.x = Math.min(c.x, l.x); } c.X ??= l.x; c.L.push(l.s); prev = l;
    }
    return out.map(q => ({ x: q.X, y: q.y, s: Bib.joinLines(q.L) })).filter(q => q.s.replace(/[^\p{L}]/gu, '').length > 2);
  }

  // ───────── 나란히 보기. 지금 보는 쪽의 번역이 옆에 있고, 쪽을 넘기면 따라 바뀐다. 문단을 누르면 원문의 그 자리로 간다
  let win = null, at = 0, busy = null; const me = { get on() { return !!win; }, get split() { return !!win && !win.small && (win.half || win.big && !Floats.NAR()); }, unwide: () => { if (win) { win.half = false; win.unwide(); win.place(); } }, close: () => win?.close(), foot() {} };
  const body = () => $('.trw', win.el), key = (n, to) => `tp~p${n}~${to}`, had = (n, to) => { try { return JSON.parse(V.ann?.docs.get(key(n, to))?.v || 'null'); } catch { return null; } };
  function open() {
    if (!win) { win = Floats.open({ id: 'transw', key: 'transw', label: $t('번역'), wide: true, size: () => Floats.NAR() ? [innerWidth - 24, Math.round(innerHeight * .46)] : [420, Math.min(560, innerHeight - 160)], body: [h('div', { class: 'fbody trw' })], onplace: () => Cite.sync(me), onsmall: () => Cite.sync(me), onclose: () => { win = null; at = 0; Cite.sync(me); } }); Cite.join(me); }
    win.toHalf(); at = 0; page();
  }
  async function page() {
    const n = +(V.cur?.n || 0); if (!win || !V.it?.hasPdf || !n || n === at) return; at = n; const it = V.it, b = body(), name = $t('{0}쪽', V.label('p' + n)); win.title($t('번역 · {0}', name), [h('b', {}, $t('번역')), h('small', {}, name)]); b.scrollTop = 0; fill(b, h('p', { class: 'dim' }, $t('읽는 중')));
    const same = () => win && at === n && V.it === it; let P; try { P = paras(await V.lines(n)); } catch { P = []; } if (!same()) return; if (!P.length) return fill(b, h('p', { class: 'empty' }, $t('스캔한 쪽이라 글자를 읽을 수 없습니다.')));
    const to = into(P.map(q => q.s).join(' ')), old = had(n, to); if (old) return draw(P, old, n, to); if (nat) return go(P, n, to); fill(b, btn($t('이 쪽 번역'), () => go(P, n, to), 'primary')); // Claude로 옮길 때는 쓰는 양이 있으므로 누를 때만 한다
  }
  async function go(P, n, to) {
    const it = V.it, ann = V.ann, tok = busy = {}, same = () => win && at === n && V.it === it && busy === tok, T = []; fill(body(), h('p', { class: 'dim' }, $t('번역하는 중')));
    try { for (let i = 0; i < P.length; i += 12) { const part = P.slice(i, i + 12), r = await run(part.map(q => q.s), to); part.forEach((q, k) => T.push([Math.round(q.x), Math.round(q.y), q.s.slice(0, 24), String(r[k] ?? '')])); if (same()) draw(P, T, n, to, T.length < P.length); } if (V.it === it) ann.put(key(n, to), { u: Date.now(), v: JSON.stringify(T) }); }
    catch (x) { if (same()) fill(body(), h('p', { class: 'empty' }, why(x)), h('div', { class: 'link' }, btn($t('다시 번역'), () => go(P, n, to)))); }
  }
  const draw = (P, T, n, to, more) => fill(body(), T.map(([x, y, q, t]) => h('button', { type: 'button', class: 'trp', onclick: () => { if (me.split && Floats.NAR()) win.unwide(); V.jump('p' + n, y, x + 4); } }, t)), more ? h('p', { class: 'dim' }, $t('번역하는 중')) : h('div', { class: 'link' }, btn($t('복사'), () => copyText(T.map(q => q[3]).join('\n\n')), 'small'), btn($t('다시 번역'), () => go(P, n, to), 'small')));

  /** 다른 AI에 붙여넣을 글: 정리해 달라는 말과 논문의 글 */
  async function brief(kind, a, b) {
    const { t, used, blank } = await AI.range(a, b); if (blank.length > (used - a + 1) * .7) throw { code: 'scan' };
    return (kind === 'paper' ? $t('아래 논문을 읽고 한국어로 정리해 줘. 연구를 시작한 까닭, 핵심 결과(수치 포함), 연구방법, 한계를 나누어 항목으로 쓰고, 항목마다 근거가 있는 쪽을 적어 줘. 논문에 없는 내용은 쓰지 마.') : $t('아래 자료를 읽고 한국어로 정리해 줘. 핵심 내용, 중요한 개념과 짧은 뜻, 이해했는지 확인할 질문을 나누어 항목으로 쓰고, 항목마다 근거가 있는 쪽을 적어 줘. 자료에 없는 내용은 쓰지 마.')) + '\n\n' + t.replace(/\[PDF (\d+)쪽\]/g, (_, n) => `[${$t('{0}쪽', n)}]`).trim();
  }
  return { init, on, google, pop, open, page, paras, into, brief, close: () => win?.close(), get native() { return nat; } };
})();
