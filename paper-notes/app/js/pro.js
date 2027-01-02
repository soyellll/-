'use strict';
// 평생 이용권: 무료로 쓸 수 있는 수를 넘으면 살지 묻는다. 결제와 확인은 앱스토어가 한다(native/ios/MyNotes/Shop.swift).
// 앱스토어가 없는 곳(브라우저)에서는 제한이 없다. 이미 만든 자료는 잠그지 않고, 새로 더할 때만 묻는다.
const Pro = (() => {
  const FREE = { cmp: 3, cat: 2, home: 4, conti: 5, mark: 3, tape: 1, cal: 0, wrong: 0 }, shop = window.nativeNote?.shop;
  // [무엇, 아이콘, 이름, 무료에서 되는 만큼, 막혔을 때 하는 말, 이용권에서 되는 만큼]
  const WHAT = [['cal', 'cal', $t('캘린더'), '', $t('캘린더는 평생 이용권에 들어 있습니다. 노트에 적은 기한은 그대로 보입니다.')], ['wrong', 'redo', $t('오답노트'), '', $t('오답노트는 평생 이용권에 들어 있습니다.')],
    ['cmp', 'table', $t('논문 비교'), $t('{0}편'), $t('무료로는 논문을 {0}편까지 비교할 수 있습니다.')], ['mark', 'grade', $t('기출 채점'), $t('시험지 {0}개'), $t('무료로는 시험지를 {0}개까지 채점할 수 있습니다. 이미 채점한 시험지는 계속 쓸 수 있습니다.')],
    ['tape', 'tape', $t('테이프 레이어'), $t('{0}개'), $t('무료로는 노트마다 테이프 레이어를 {0}개까지 만들 수 있습니다.')], ['conti', 'order', $t('콘티'), $t('{0}개'), $t('무료로는 콘티를 {0}개까지 만들 수 있습니다.')],
    ['cat', 'folder', $t('새 카테고리'), $t('{0}개'), $t('무료로는 새 카테고리를 {0}개까지 만들 수 있습니다.')], ['home', 'home', $t('홈에 켜는 카테고리'), $t('{0}개'), $t('무료로는 홈 화면에 카테고리를 {0}개까지 켤 수 있습니다. 다른 것을 끄면 바꿔 켤 수 있습니다.')],
    ['ad', 'file', $t('내보내기'), $t('광고 있음'), '', $t('광고 없음')]];
  let own = !shop, sells = !!shop, sheet = null; // sheet: 열려 있는 구매 창 { m, draw, go }
  // 산 것이 확인되거나 환불되면 앱이 알려 준다
  function set(v) { if (!shop || own === !!v) return; own = !!v; dispatchEvent(new Event('pro')); if (sheet) { const { m, go } = sheet; if (own) { m.done(); toast($t('이제 제한 없이 쓸 수 있습니다')); go?.(); } else sheet.draw(); } }
  window.__shop = set;
  const ready = (async () => { if (shop) own = true, set((await shop('state').catch(() => { sells = false; return null; }))?.own ?? true); })(); // 답을 듣기 전에는 막지 않는다
  const full = () => own, practice = k => ['conti', 'tape', 'cal'].includes(k) ? Tour.on : k === 'wrong' && V.it?.sample === 2, ok = (k, n) => own || n < FREE[k] || practice(k); // 사용법을 따라 하는 동안에는 무료로도 해 볼 수 있다

  /** 광고. 무료로 쓰는 앱에서 PDF나 JPG로 내보낼 때만 나온다(native/ios/MyNotes/Ads.swift). act: 'load' 미리 받기, 'show' 보여 주고 닫을 때까지 기다리기, 'set' 광고 설정 */
  const ad = async act => own || Tour.on ? null : window.nativeNote?.ad?.(act).catch(() => null);

  /** 구매 창. k: 무엇에서 막혔는지, go: 사고 나서 이어서 할 일 */
  function open(k, go) {
    const box = h('div', { class: 'pro' }), why = WHAT.find(w => w[0] === k); let price = null, busy = false;
    const say = t => t.replace('{0}', FREE[k]), rows = t => (t.match(/[^.。]+[.。]?/g) || []).map(x => h('span', {}, x.trim())); // 한 문장에 한 줄
    const run = async act => {
      if (busy) return; busy = true; draw(); const r = await shop(act).catch(() => ({ fail: 1 })); busy = false; if (!m.isConnected) return set(r.own); draw();
      if (r.own) return set(true); if (r.stop) return; if (r.wait) return toast($t('승인을 기다리고 있습니다. 승인되면 바로 열립니다.')); if (r.fail) return toast($t('앱스토어에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요.')); if (act === 'restore') toast($t('이 Apple 계정으로 산 기록이 없습니다'));
    };
    const buy = btn('', () => run('buy'), 'primary'), back = h('button', { type: 'button', class: 'txt', onclick: () => run('restore') }, $t('구매 복원'));
    const draw = () => {
      fill(box, h('div', { class: 'phero' }, h('p', {}, rows(own ? $t('평생 이용권을 쓰고 있습니다.') : why?.[4] ? say(why[4]) : $t('한 번 사면 모든 기능을 계속 씁니다.'))), !own && h('div', { class: 'pcost' }, h('b', {}, price || ' '), h('small', {}, $t('한 번만 결제')))),
        h('div', { class: 'pwhat' }, WHAT.map(([q, ic, n, u, , all]) => h('div', { class: q === k ? 'now' : '' }, icon(ic), h('b', {}, n), h('span', {}, all || (u ? $t('제한 없음') : $t('모두 사용'))), h('small', {}, $t('무료: {0}', u ? u.replace('{0}', FREE[q]) : $t('없음')))))),
        !own && h('p', { class: 'pnote' }, rows($t('구독이 아닙니다. 이미 만든 자료는 사지 않아도 그대로 쓸 수 있습니다.'))));
      buy.hidden = back.hidden = own; buy.disabled = back.disabled = busy; fill(buy, h('span', {}, price ? $t('{0}에 구매', price) : $t('구매')));
    };
    const m = modal($t('평생 이용권'), box, [buy, back], () => { sheet = null; }); m.classList.add('prod'); sheet = { m, draw, go }; draw(); if (!own) shop('price').then(r => { price = r?.price || null; draw(); }, () => {});
  }
  return { FREE, ready, ok, open, full, ad, get sells() { return sells; } };
})();
