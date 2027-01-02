'use strict';
// 사용법: 글로 읽지 않고 연습 노트에서 하나씩 눌러 보며 익힌다.
// 안내는 화면 맨 위에 붙고 앱은 그만큼 아래로 내려가서, 안내가 누를 곳을 가리는 일이 없다. 테두리는 언제나 ‘지금 누를 곳’ 하나이고, 그 밖의 곳은 눌리지 않는다.
// 묶음(카테고리)마다 짧은 수업이 여러 개 있다. 수업 { k, t 이름, make 연습 노트, steps, home 홈에서 시작, any 다른 노트로 옮겨 가도 됨, pro 유료 기능 }
// 걸음 { t 할 말, at 누를 곳, ok 해냈는지(없으면 누르면 된다), b 시작할 때 할 일과 그 값, when 이 걸음이 필요한지, slow 쓰기를 멈추면 넘어감, go ‘건너뛰기’를 눌렀을 때 대신 할 일 }
// at도 ok도 없으면 읽는 걸음이라 ‘다음’에 테두리가 간다. see는 읽는 동안 보일 곳이다. 마친 것은 설정의 tour에 남아 여러 기기에서 같다.
const Tour = (() => {
  let now = null, wiping = null;
  const n = (...t) => V.all(...t).length, ink = () => V.all('s').filter(x => x.o.k !== 'h').length, tool = t => `#tools [data-t=${t}]`, sgl = () => Song.list(V.it)[0], recs = () => Blocks.parse(V.it.f?.[flowOf(V.it.kind)[0]]).filter(b => b.v.trim()), pop = t => !$('#pop').hidden && $$('#pop .acts button').find(b => !t || b.textContent === t);
  const kid = f => [...now.own].map(k => Store.items.get(k)).find(i => i && !i.del && f(i)), top = () => $$('dialog[open]').at(-1), item = t => () => $$('.menu button').find(b => b.textContent.trim().startsWith(t)), press = t => () => $$('button', top()).find(b => b.textContent.trim() === t), main = () => $('footer .primary', top()), pick1 = q => typeof q === 'string' ? $(q) : q?.();
  /** 지금 글 칸에 떠 있는 도구 단추 */
  const bar = t => () => $$('.btb [data-t=' + t + ']').find(b => b.getClientRects().length);
  const first = (...f) => () => { for (const x of f) { const e = pick1(x); if (e && (!e.getClientRects || e.getClientRects().length)) return e; } return null; };
  const put = i => { i.sample = 2; Store.putItem(i); return i; }, blank = (o = {}) => ({ id: uid(), after: '', w: 595, h: 842, ...o }), sheet = (kind, o, title) => put(Object.assign(newItem(kind, { title }), { blanks: [blank()], ml: 0, mr: 0, doc: 0, ...o })), two = () => { const a = blank(); return [a, blank({ after: 'b' + a.id })]; };
  const pdf = async (kind, title, src, o) => { const i = Object.assign(newItem(kind, { title }), { sample: 2, ...o }); await Store.putPDF(i, await src()); V.pen.text.w = false; return i; }, paper = (t = $t('연습 논문')) => pdf('paper', t, Sample.make), test = o => pdf('exam', $t('연습 시험지'), Sample.exam, { ex: { c: 5, n: 5, min: 10, ...o?.ex }, ...o?.it });
  const body = () => Blocks.parse(V.pages[0]?.objs.get('body')?.v), has = (...t) => body().some(b => t.includes(b.t) && b.v.trim());

  // ───────── 종이 위의 누를 곳. 쪽 좌표의 네모를 화면 자리로 바꾼다
  const area = (x, y, w, H, p = V.pages[0]) => { if (!p?.el) return null; const r = $('#content').getBoundingClientRect(), t = V.mapY(p, y), b = V.mapY(p, y + H); return { el: $('#sc'), r: { left: r.left + p.left + (V.ml + x) * V.z, top: r.top + p.top + t, width: w * V.z, height: b - t } }; };
  const run = re => { const p = V.pages[0]; if (!p?.n) return null; V.fine(p); return p.text?.find(t => re.test(t.s)); };
  const text = (re, word) => () => { const t = run(re); if (!t) return null; let { x, w } = t; if (word) { const i = t.s.search(word), l = word.exec(t.s)[0].length; x += w * i / t.s.length; w *= l / t.s.length; } return area(x, t.y, w, t.h); };
  const inkBox = () => { const l = V.all('s').map(x => Ink.pts(x.o).box); if (!l.length) return null; const a = Math.min(...l.map(b => b[0])) - 18, c = Math.min(...l.map(b => b[1])) - 18; return area(a, c, Math.max(...l.map(b => b[2])) + 18 - a, Math.max(...l.map(b => b[3])) + 18 - c); };
  // ‘건너뛰기’를 누르면 앱이 대신 해 준다
  const sim = l => { const ev = (t, [x, y]) => $('#sc').dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, pressure: .5, clientX: x, clientY: y })); ev('pointerdown', l[0]); l.slice(1).forEach((q, i) => { for (let k = 1; k < 7; k++) ev('pointermove', [0, 1].map(d => l[i][d] + (q[d] - l[i][d]) * k / 6)); }); ev('pointerup', l.at(-1)); };
  const over1 = (f, k) => { const q = find(now.s); if (!q?.r) return; const { left: x, top: y, width: w, height: H } = q.r; sim(k === 'tap' ? [[x + w / 2, y + H / 2]] : k === 'loop' ? [[x + 4, y + 4], [x + w - 4, y + 4], [x + w - 4, y + H - 4], [x + 4, y + H - 4], [x + 4, y + 6]] : k === 'box' ? [[x + 2, y + 2], [x + w - 2, y + H - 2]] : k === 'down' ? [[x + w / 2, y + 4], [x + w / 2, y + H - 4]] : [[x + 3, y + H / 2], [x + w - 3, y + H / 2]]); };
  const by = k => () => over1(null, k), say = (...l) => () => { const p = V.pages[0], b = p.objs.get('body') || null, v = [b?.v, ...l].filter(Boolean).join('\n'); document.activeElement?.blur?.(); V.apply([{ p, id: 'body', b, a: { id: 'body', s: b?.s ?? p.big, t: 'b', v } }], false); }, type = (q, v) => () => { const e = pick1(q); if (!e) return; e.focus({ preventScroll: true }); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); e.blur(); };

  // ───────── 여러 수업에 함께 나오는 걸음
  const go = t => ({ pen: $t('‘펜’을 누르세요.'), text: $t('‘글자’를 누르세요.'), lasso: $t('‘올가미’를 누르세요.') })[t], use = t => ({ t: go(t), at: tool(t), ok: () => V.tool === t });
  const open = (g, name, k, t) => ({ t, at: first(item(name), tool(k), '#g' + g), b: () => { App.tool('hand'); }, ok: () => V.tool === k }), back = () => ({ t: $t('왼쪽 위의 화살표를 눌러 홈으로 가세요.'), at: '#bback', ok: () => !V.it });
  const line = (re, t) => ({ t: t || $t('테두리 안의 문장을 끌어서 고르세요.'), at: text(re), b: () => { V.hidePop(); }, ok: () => !!pop(), go: by('line') }), side = () => ({ t: $t('‘정리’를 누르세요.'), at: '#bpanel', b: () => Panel.toggle(false), ok: () => !$('#reader').classList.contains('nopanel') });
  const add = () => ({ t: $t('‘추가’를 누르세요.'), at: '#badd', ok: () => !!item($t('PDF 불러오기'))() }), toc = () => ({ t: $t('위의 쪽 번호를 누르세요.'), at: '#bpage', ok: () => !!top()?.querySelector('.tr') });
  // 실험과 임상에서 논문을 잇는 수업
  const dlast = t => () => $$('#doc .dlast').find(b => b.textContent === t), refs = name => ({ k: 'ref', t: $t('논문 넣고 연결하기'), any: 1, make: async k => { await paper(); return sheet(k, { doc: 1 }, name); }, steps: [
    { t: $t('‘논문에서 가져오기’를 누르세요.'), at: dlast($t('논문에서 가져오기')), ok: () => !!top()?.querySelector('#cq') || !!$('.cite .cp') },
    { t: $t('‘연습 논문’을 고르세요.'), at: () => $$('.clist .orow', top()).find(b => b.textContent.startsWith($t('연습 논문'))), ok: () => !!$('.cite .cp') },
    { t: $t('‘발췌’를 누르세요. 그림이나 표는 ‘캡처’로 가져옵니다.'), at: '.cite footer [data-k="' + $t('발췌') + '"]', ok: () => !!$('.cite .pick') },
    { t: $t('논문 창에서 필요한 문장을 끌어서 고르세요.'), at: '.cite .cv', ok: () => !!$('.cite footer .primary'), go: () => Cite.demo?.() },
    { t: $t('‘노트에 넣기’를 누르세요.'), at: '.cite footer .primary', b: () => Cite.all().length, ok: b => Cite.all().length > b },
    { t: $t('문장이 출처와 함께 들어갔습니다. 나중에 이 카드를 누르면 논문의 그 자리가 열립니다.') }] });

  const LIST = [
    { k: 'paper', ic: 'paper', on: 'paper', l: [
      { k: 'in', t: $t('논문 불러오기와 서지'), home: 'paper', any: 1, steps: [
        add(), { t: $t('‘PDF 불러오기’를 누르세요. 연습에서는 예시 논문이 들어옵니다.'), at: item($t('PDF 불러오기')), ok: () => !!$('.klist') },
        { t: $t('논문인지 확인하고 ‘불러오기’를 누르세요.'), at: press($t('불러오기')), ok: () => !!V.it }, side(),
        { t: $t('저자, 제목, 학술지, 연도가 저절로 채워졌습니다.'), see: '#pbody' }] },
      { k: 'ref', t: $t('EndNote 파일 가져오기'), home: 'paper', any: 1, steps: [
        add(), { t: $t('‘EndNote 파일 불러오기’를 누르세요. 연습에서는 예시 파일이 들어옵니다.'), at: item($t('EndNote 파일 불러오기')), ok: () => !!$('#reft') },
        { t: $t('아래의 ‘넣기’ 단추를 누르세요. 논문 여러 편의 서지가 한 번에 들어옵니다.'), at: main, ok: () => !!kid(i => i.kind === 'paper' && !i.hasPdf) },
        { t: $t('논문 두 편이 들어왔습니다. 나중에 PDF를 넣으면 같은 논문에 저절로 붙습니다.') }] },
      { k: 'pm', t: $t('PubMed에서 논문 찾기'), home: 'paper', any: 1, on: () => PM.on(), steps: [
        add(), { t: $t('‘PubMed에서 논문 찾기’를 누르세요.'), at: item($t('PubMed에서 논문 찾기')), ok: () => !!$('#pmq') },
        { t: $t('제목, 저자, DOI로 찾습니다. 예시가 적혀 있으니 ‘찾기’를 누르세요.'), at: press($t('찾기')), ok: () => !!$('.pml .ref, .pml .empty') },
        { t: $t('‘서재에 담기’를 누르세요.'), at: press($t('서재에 담기')), when: () => !!press($t('서재에 담기'))(), ok: () => !!kid(i => i.kind === 'paper') },
        { t: $t('담은 논문은 서재에 남습니다. 결과가 없을 때는 낱말을 줄이거나 DOI로 찾습니다.') }] },
      { k: 'mark', t: $t('형광펜, 밑줄, 메모'), make: () => paper(), steps: [
        use('text'), line(/Select a sentence/), { t: $t('색을 누르면 형광펜이 칠해집니다.'), at: '#pop .sw button', b: () => V.all('m').filter(x => x.o.k === 'h').length, ok: b => V.all('m').filter(x => x.o.k === 'h').length > b },
        line(/notebook/), { t: $t('밑줄을 누르세요.'), at: '#pop .uln', b: () => V.all('m').filter(x => x.o.k === 'u').length, ok: b => V.all('m').filter(x => x.o.k === 'u').length > b },
        line(/printed page/), { t: $t('‘메모’를 누르세요.'), at: () => pop($t('메모')), b: () => n('n'), ok: b => n('n') > b },
        { t: $t('옆 노트에 메모가 생기고 문장과 선으로 이어졌습니다.'), b: () => document.activeElement?.blur?.() }] },
      { k: 'word', t: $t('모르는 단어 모으기'), any: 1, make: () => paper(), steps: [
        use('text'), { t: $t('테두리 안의 낱말을 누르세요.'), at: text(/notebook/, /notebook/), b: () => { V.hidePop(); }, ok: () => !!pop($t('단어 담기')), go: by('tap') }, { t: $t('‘단어 담기’를 누르세요.'), at: () => pop($t('단어 담기')), ok: () => !!kid(i => i.kind === 'word') }, back(),
        { t: $t('‘설정’을 누르고 ‘모은 단어’를 누르세요.'), at: first(item($t('모은 단어')), '#bmore'), ok: () => !!top()?.querySelector('.words') },
        { t: $t('모든 논문의 단어가 여기에 모입니다. ‘단어장으로 보내기’를 누르세요.'), at: press($t('단어장으로 보내기')), ok: () => top()?.querySelector('h2')?.textContent === $t('단어장으로 보내기') },
        { t: $t('‘단어 복사하기’를 누르세요.'), at: press($t('단어 복사하기')), ok: () => !!top()?.querySelector('ol') }, { t: $t('이제 나의 단어장에 붙여넣으면 카드가 됩니다.') }] },
      { k: 'table', t: $t('비교표에 넣기'), any: 1, make: () => paper(), steps: [
        use('text'), line(/Select a sentence/), { t: $t('‘비교표에 넣기’를 누르세요.'), at: () => pop($t('비교표에 넣기')), ok: () => !!$('#pop .trout') },
        { t: $t('어느 칸에 넣을지 누르세요. 쪽수도 함께 들어갑니다.'), at: '#pop .acts', ok: () => Object.values(now.it.f || {}).some(Boolean), go: () => $$('#pop .acts button')[1]?.click() }, back(),
        { t: $t('‘비교표’를 누르세요.'), at: () => $$('.hbar button').find(b => b.textContent.includes($t('비교표'))), b: () => Lib.select('paper'), ok: () => !!top()?.querySelector('.cmp') },
        { t: $t('논문 한 편이 한 줄입니다. 아래의 ‘표 복사’로 워드나 엑셀에 옮깁니다.') }] },
      { k: 'fold', t: $t('접기'), make: () => paper(), steps: [
        open('more', $t('접기'), 'fold', $t('‘도구’를 누르고 ‘접기’를 누르세요.')), { t: $t('테두리 안을 위에서 아래로 끄세요. 안 읽을 부분입니다.'), at: () => area(40, 320, 515, 110), b: () => n('f'), ok: b => n('f') > b, go: by('down') }, { t: $t('접힌 띠를 누르면 다시 펴집니다.'), at: '#content .crease', ok: () => V.all('f').some(x => x.o.o) }] },
      { k: 'link', t: $t('두 곳을 연결하기'), make: () => paper(), steps: [
        open('more', $t('연결'), 'link', $t('‘도구’를 누르고 ‘연결’을 누르세요.')), { t: $t('테두리 안을 누르세요. 여기서 시작합니다.'), at: () => area(60, 210, 230, 50), ok: () => !!V.pending, go: by('tap') }, { t: $t('이번에는 이어질 곳입니다. 테두리 안을 누르세요.'), at: () => area(310, 300, 230, 50), b: () => n('k'), ok: b => n('k') > b && !V.pending, go: by('tap') },
        { t: $t('놓인 표시를 누르면 이어진 곳으로 갑니다.'), at: '#content .pin', b: () => { App.tool('hand'); V.back = []; }, ok: () => V.back.length > 0 }, { t: $t('‘보던 곳으로’를 누르면 돌아옵니다.'), at: '#goback', ok: () => !V.back.length }] },
      { k: 'two', t: $t('논문 두 편 동시에 보기'), make: async () => { await paper($t('연습 논문 2')); return paper(); }, steps: [
        { t: $t('‘더 보기’를 누르고 ‘논문과 동시에 보기’를 누르세요.'), at: first(item($t('논문과 동시에 보기')), '#bmoreR'), ok: () => !!top()?.querySelector('#cq') || Cite.split }, { t: $t('함께 볼 논문을 누르세요.'), at: () => $('.clist .orow:not([disabled])', top()), ok: () => Cite.split },
        { t: $t('가운데 손잡이를 끌어 넓이를 바꾸세요.'), at: '.cdiv', b: () => Cite.ratio(), ok: b => Math.abs(Cite.ratio() - b) > .03, slow: 1, go: () => Cite.ratio(.62) }, { t: $t('‘바꾸기’를 누르면 두 논문의 자리가 바뀝니다.'), at: '.cite [data-k="' + $t('바꾸기') + '"]', b: () => V.it.id, ok: b => V.it && V.it.id !== b }], any: 1 }] },

    { k: 'study', ic: 'book', on: 'study', l: [
      { k: 'new', t: $t('노트 만들기'), home: 'study', any: 1, steps: [
        add(), { t: $t('‘빈 노트 만들기’를 누르세요.'), at: item($t('빈 노트 만들기')), ok: () => !!top()?.querySelector('#nbt') },
        { t: $t('자판으로 적는 ‘글 노트’를 누르세요.'), at: press($t('글 노트')), ok: () => press($t('글 노트'))()?.getAttribute('aria-pressed') === 'true' },
        { t: $t('‘만들기’를 누르세요.'), at: press($t('만들기')), ok: () => !!V.it && V.pages.length > 0 },
        { t: $t('이번에는 펜으로 쓰는 쪽을 더합니다. ‘노트’를 누르세요.'), at: '#bnote', ok: () => !!$('.nbox') }, { t: $t('‘이 쪽 뒤에 쪽 추가’를 누르세요.'), at: () => $$('.nbox .btn').find(b => b.textContent === $t('이 쪽 뒤에 쪽 추가')), ok: () => !!item($t('필기 노트'))() },
        { t: $t('‘필기 노트’를 누르세요.'), at: item($t('필기 노트')), b: () => V.pages.length, ok: b => V.pages.length > b }, { t: $t('한 노트에 글 쓰는 쪽과 필기하는 쪽을 섞어 쓸 수 있습니다.') }] },
      { k: 'text', t: $t('글 노트: 단축키와 목차'), make: () => sheet('note', { blanks: [blank({ w: 440, h: 623, k: 'text' })] }, $t('연습 글 노트')), steps: [
        { t: $t('# 을 치고 한 칸 띄운 뒤 제목을 적으세요.'), at: '#content .tx', ok: () => has('h', 'h2', 'h3'), slow: 1, go: say($t('# 세포 호흡')) },
        { t: $t('줄을 바꾸고 1. 을 친 뒤 한 칸 띄우면 번호가 붙습니다. 이어서 적어 보세요.'), at: '#content .tx', ok: () => has('num'), slow: 1, go: say($t('1. 해당과정')) },
        { t: $t('줄을 바꾸고 ‘Tab’을 누르면 한 단계 안으로 들어갑니다.'), at: first(bar('tab'), '#content .tx'), also: '#content .tx', ok: () => body().some(b => b.n > 0), slow: 1, go: say('  1. ' + $t('세포질')) },
        { t: $t('새 줄에서 [] 을 치고 한 칸 띄우면 체크리스트가 됩니다.'), at: '#content .tx', ok: () => body().some(b => b.t === 'todo'), slow: 1, go: say('- [ ] ' + $t('복습')) }, { t: $t('새 줄에서 - 을 치고 한 칸 띄우면 글머리가 됩니다.'), at: '#content .tx', ok: () => body().some(b => b.t === 'li'), slow: 1, go: say('- ' + $t('미토콘드리아')) }, { t: $t('새 줄에서 --- 을 치면 나누는 선이 그어집니다.'), at: '#content .tx', ok: () => body().some(b => b.t === 'hr'), slow: 1, go: say('---') },
        { t: $t('빈 줄에서 / 를 치면 이 모양들을 목록에서 고를 수 있습니다.'), b: () => document.activeElement?.blur?.() }, toc(), { t: $t('제목은 저절로 목차가 됩니다. 목차를 누르면 그 자리로 갑니다.'), at: () => $('.tr', top()), ok: () => !top() }] },
      { k: 'inktoc', t: $t('필기 노트: 손글씨로 목차 만들기'), make: () => sheet('note', {}, $t('연습 필기 노트')), steps: [
        use('pen'), { t: $t('테두리 안에 제목을 써 보세요.'), at: () => area(60, 130, 330, 130), b: () => ink(), ok: b => ink() > b, slow: 1, go: () => stroke() }, use('lasso'), { t: $t('쓴 글씨를 펜으로 둘러싸세요.'), at: inkBox, ok: () => !!pop($t('목차')), go: by('loop') }, { t: $t('‘목차’를 누르세요.'), at: () => pop($t('목차')), ok: () => !!top() || Toc.list().length > 0 },
        { t: $t('이름을 적거나 비워 둔 채 ‘저장’을 누르세요.'), at: main, ok: () => Toc.list().length > 0, when: () => !!top() }, toc(), { t: $t('쓴 글씨가 그대로 목차가 되었습니다.') }] },
      { k: 'pdftoc', t: $t('PDF에 목차 만들기'), make: () => pdf('book', $t('연습 교재'), Sample.make), steps: [
        use('text'), line(/Why margins/, $t('목차로 만들 제목을 끌어서 고르세요.')), { t: $t('‘목차’를 누르세요.'), at: () => pop($t('목차')), ok: () => Toc.list().length > 0 }, toc(),
        { t: $t('고른 제목이 목차에 들어왔습니다. PDF에 원래 있던 목차도 여기에 나옵니다.') }] },
      { k: 'tape', t: $t('테이프와 레이어'), pro: 'tape', text: $t('세포 호흡\n미토콘드리아에서 ATP를 만든다.'), make: () => sheet('note', {}, $t('연습 노트')), steps: [
        open('more', $t('테이프'), 'tape', $t('‘도구’를 누르고 ‘테이프’를 누르세요.')), { t: $t('테두리 안을 옆으로 그어 가리세요.'), at: () => area(56, 82, 260, 24), b: () => n('c'), ok: b => n('c') > b, go: by('line') }, { t: $t('테이프를 누르면 열립니다.'), at: '.tape', ok: () => V.all('c').some(x => x.o.o) },
        { t: $t('레이어는 테이프 묶음입니다. 과목마다 색을 나눠 붙입니다. 레이어 단추를 누르세요.'), at: '#tlb', ok: () => !!$('.tlay') }, { t: $t('‘새 레이어’를 누르세요.'), at: '.tlnew', b: () => Tape.list().length, ok: b => Tape.list().length > b },
        { t: $t('이제 붙이는 테이프는 새 레이어에 들어갑니다. 눈 모양으로 레이어마다 숨길 수 있습니다.') }] },
      { k: 'recall', t: $t('백지학습'), text: $t('세포 호흡\n미토콘드리아에서 ATP를 만든다.'), make: () => sheet('note', {}, $t('연습 노트')), steps: [
        { t: $t('외운 쪽에서 ‘도구’를 누르고 ‘백지학습’을 누르세요.'), at: first(item($t('백지학습')), '#gmore'), ok: () => !!top() || Recall.on }, { t: $t('‘시작’을 누르세요. 외운 쪽 대신 빈 쪽이 나옵니다.'), at: press($t('시작')), ok: () => Recall.on },
        { t: $t('떠오르는 대로 써 보세요.'), at: () => area(50, 120, 495, 220, V.cur), b: () => ink(), ok: b => ink() > b, slow: 1, go: () => stroke(V.cur) }, { t: $t('‘원본과 비교’를 누르세요.'), at: '#rcbar .primary', ok: () => !!$('.rcs') }, { t: $t('원본과 내가 쓴 것을 견줘 봅니다. 옆으로 밀면 다음 쪽입니다.') }] },
      { k: 'pages', t: $t('쪽 추가, 순서, 지우기'), make: () => sheet('note', { blanks: two() }, $t('연습 노트')), steps: [
        { t: $t('‘더 보기’를 누르고 ‘쪽 편집’을 누르세요.'), at: first(item($t('쪽 편집')), '#bmoreR'), ok: () => Pages.on }, { t: $t('1쪽을 길게 눌러 잡고 2쪽 뒤로 끌어 놓으세요.'), at: '.pgt', b: () => V.pages.map(p => p.key).join(), ok: b => V.pages.map(p => p.key).join() !== b, go: () => { V.reorder(V.pages.map(p => p.key).reverse()); Pages.draw(); } },
        { t: $t('쪽 번호를 누르고 ‘복제’를 누르세요.'), at: first(item($t('복제')), '.pgc .pgn'), b: () => V.pages.length, ok: b => V.pages.length > b }, { t: $t('쪽 번호를 누르고 ‘지우기’를 누르세요.'), at: first(item($t('지우기')), '.pgc .pgn'), ok: () => V.gone.length > 0 },
        { t: $t('지운 쪽은 휴지통에 있습니다. ‘휴지통’을 누르세요.'), at: '.pgo .pgx', ok: () => !!$('.pgb>b') }, { t: $t('쪽 번호를 누르고 ‘되살리기’를 누르세요.'), at: first(item($t('되살리기')), '.pgc .pgn'), ok: () => !V.gone.length }] },
      { k: 'cover', t: $t('표지 꾸미기'), make: () => sheet('note', { blanks: two() }, $t('연습 노트')), steps: [
        { t: $t('‘노트’를 누르고 ‘표지’를 누르세요.'), at: first(() => $$('.nbox .btn').find(b => b.textContent === $t('표지')), '#bnote'), ok: () => !!$('.cvw') }, { t: $t('‘글씨’를 누르세요. 사진과 손글씨로도 꾸밉니다.'), at: () => $$('.cvw .seg button').find(b => b.textContent === $t('글씨')), ok: () => !!$('.cvo textarea') },
        { t: $t('표지에 적을 글을 쓰세요.'), at: '.cvo textarea', ok: () => !!$('.cvo textarea')?.value.trim(), slow: 1, go: type('.cvo textarea', $t('생화학')) }, { t: $t('‘저장’을 누르세요.'), at: press($t('저장')), ok: () => !!now.it.cv }, { t: $t('표지가 만들어졌습니다. 홈에서 노트의 그림으로 보입니다.') }] },
      { k: 'move', t: $t('노트를 다른 카테고리로 옮기기'), home: 'study', any: 1, make: () => sheet('note', {}, $t('연습 노트')), steps: [
        { t: $t('‘연습 노트’의 ⋯를 누르고 ‘카테고리 옮기기’를 누르세요.'), at: first(item($t('카테고리 옮기기')), () => $(`.it[data-it="${now.it.id}"] .ib`)), ok: () => !!top() }, { t: $t('옮길 곳을 누르세요.'), at: () => $('.chips [aria-pressed=false]', top()), ok: () => now.tap > 0 }, { t: $t('‘옮기기’를 누르세요.'), at: press($t('옮기기')), b: () => now.it.kind, ok: b => now.it.kind !== b },
        { t: $t('노트를 옮겼습니다. 여러 개를 옮길 때는 목록에서 길게 누르고 함께 고릅니다.') }] }] },

    { k: 'exam', ic: 'omr', on: 'exam', l: [
      { k: 'omr', t: $t('시간 재며 풀고 채점하기'), make: () => test(), steps: [
        { t: $t('‘OMR’을 누르면 답안지가 열립니다.'), at: '#bomr', ok: () => !$('#omr').hidden }, { t: $t('▶를 누르면 시간을 잽니다.'), at: '#omr .xp', ok: () => !!V.it.run?.at }, { t: $t('1번부터 5번까지 답을 하나씩 누르세요.'), at: () => answer(V.it.run?.a), ok: () => left5(V.it.run?.a) < 1, go: () => fillAll() },
        { t: $t('‘끝내기’를 누르세요.'), at: first('dialog .primary', '#omr .ofoot .btn'), ok: () => !!V.it.run?.end && !top() }, { t: $t('‘정답 넣기’를 누르세요.'), when: () => seg(1)?.getAttribute('aria-pressed') !== 'true', at: () => seg(1), ok: () => seg(1)?.getAttribute('aria-pressed') === 'true' }, { t: $t('문항마다 정답을 누르세요. 넣는 대로 채점됩니다.'), at: () => answer(V.it.key), ok: () => left5(V.it.key) < 1, go: () => fillAll() },
        { t: $t('‘내 답’을 누르세요.'), at: () => seg(0), ok: () => seg(0)?.getAttribute('aria-pressed') === 'true' }, { t: $t('맞고 틀린 문항과 점수가 보입니다.') }] },
      { k: 'day', t: $t('시험 날짜와 디데이'), any: 1, make: () => test(), steps: [
        side(), { t: $t('‘시험 볼 날’을 눌러 날짜를 고르세요.'), at: '#pbody input[type=date]', ok: () => !!now.it.ex?.date, slow: 1, go: type('#pbody input[type=date]', new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)) }, back(), { t: $t('남은 날이 D-day로 보이고, 가까운 시험부터 놓입니다.'), b: () => Lib.select('exam'), see: '#items .dd' }] },
      { k: 'wrong', t: $t('오답노트에 담고 복습하기'), pro: 'wrong', any: 1, make: () => test({ ex: { name: $t('연습 시험') }, it: { key: { 1: '3', 2: '4', 3: '3', 4: '4', 5: '3' }, run: { a: { 1: '3', 2: '1', 3: '3', 4: '4', 5: '3' }, q: {}, ms: 0, end: Date.now() }, tries: [{ d: today(), ms: 0 }] } }), steps: [
        { t: $t('채점한 시험지입니다. ‘OMR’을 누르세요.'), at: '#bomr', ok: () => !$('#omr').hidden }, { t: $t('‘오답노트에 담기’를 누르세요.'), at: '#omr .oact .btn', ok: () => V.tool === 'lasso' },
        { t: $t('틀린 2번 문제를 네모로 두르세요.'), at: () => area(44, 216, 490, 70), ok: () => !!pop($t('오답노트로')), go: by('box') }, { t: $t('‘오답노트로’를 누르세요.'), at: () => pop($t('오답노트로')), ok: () => !!top()?.querySelector('#wqn') }, { t: $t('문항 번호를 확인하고 ‘보내기’를 누르세요.'), at: press($t('보내기')), ok: () => !!kid(i => i.kind === 'wrong') },
        { t: $t('오답노트에 문제가 들어왔습니다. ‘정답 보기’를 누르세요.'), at: '.wans', b: () => { App.open(kid(i => i.kind === 'wrong')); }, ok: () => !!$('.wans.on') }, { t: $t('복습했으면 동그라미를 누르세요. 세 번까지 복습한 날이 남습니다.'), at: '.wrv', ok: () => !!$('.wrv[aria-checked=true]') },
        { t: $t('출처를 누르면 시험지의 그 문제가 열립니다.'), at: '.wsrc', ok: () => V.it?.kind === 'exam' }] }] },

    { k: 'score', ic: 'score', on: 'score', l: [
      { k: 'key', t: $t('키와 송폼'), make: () => sheet('score', { paper: 'staff' }, $t('연습 악보')), steps: [
        side(), { t: $t('‘키와 송폼 적기’를 누르세요.'), at: '.sg.add', ok: () => !!$('#songw') }, { t: $t('‘키’를 누르고 곡의 키를 고르세요.'), at: first('.menu .kbox', '#songw .skb'), ok: () => !!sgl()?.key, go: () => { const s = $('#songw .skey'); closeMenu(); s.value = 'G'; s.dispatchEvent(new Event('change', { bubbles: true })); } },
        { t: $t('‘Verse’를 누르세요.'), at: () => part('Verse'), ok: () => sgl()?.f.length > 0 }, { t: $t('‘Chorus’를 누르세요.'), at: () => part('Chorus'), ok: () => sgl()?.f.length > 1 }, { t: $t('X를 눌러 창을 닫으세요.'), at: () => $$('#songw header button').at(-1), ok: () => !$('#songw') }, { t: $t('적은 키와 송폼이 악보 위에 보입니다. 끌어서 옮길 수 있습니다.') }] },
      { k: 'met', t: $t('메트로놈과 음표'), make: () => sheet('score', { paper: 'staff' }, $t('연습 악보')), steps: [
        { t: $t('메트로놈의 ▶를 누르세요.'), at: first('#metro .xp', '#bmet'), ok: () => Metro.running }, { t: $t('한 번 더 눌러 멈추세요.'), at: first('#metro .xp', '#bmet'), ok: () => !Metro.running }, { t: $t('‘음표’를 누르세요.'), at: tool('music'), ok: () => V.tool === 'music' }, { t: $t('테두리 안의 오선을 누르세요.'), at: () => area(150, 90, 260, 90), b: () => n('g'), ok: b => n('g') > b, go: by('tap') }, { t: $t('음표가 놓였습니다. 누르면 길이와 높이를 바꿀 수 있습니다.') }] },
      { k: 'song', t: $t('악보를 곡에 넣기'), make: () => sheet('score', { paper: 'staff', blanks: two() }, $t('연습 악보')), steps: [
        { t: $t('‘넣기’를 누르고 ‘곡에 넣기’를 누르세요.'), at: first(item($t('곡에 넣기')), '#gput'), ok: () => !!$('.shl.big .sht:nth-child(2)') }, { t: $t('악보가 두 장입니다. 1쪽과 2쪽을 차례로 누르세요.'), at: () => $('.shl.big [aria-pressed=false]'), ok: () => $$('.shl.big [aria-pressed=true]').length > 1, go: () => { for (let e; (e = $('.shl.big [aria-pressed=false]'));) e.click(); } },
        { t: $t('‘2장 넣기’를 누르세요.'), at: main, ok: () => !!top() && !$('.shl.big') }, { t: $t('‘새 곡’을 누르세요.'), at: press($t('새 곡')), ok: () => !!$('.sgl2') },
        { t: $t('‘저장’을 누르세요.'), at: press($t('저장')), ok: () => !!kid(i => i.kind === 'song') }, { t: $t('곡이 저장되었습니다. 콘티를 만들 때 골라 씁니다.') }] },
      { k: 'photo', t: $t('사진 악보 넣기'), home: 'score', any: 1, steps: [
        add(), { t: $t('‘사진 불러오기’를 누르세요. 연습에서는 예시 사진 두 장이 들어옵니다.'), at: item($t('사진 불러오기')), ok: () => !!$('.klist') }, { t: $t('악보인지 확인하고 ‘불러오기’를 누르세요.'), at: press($t('불러오기')), ok: () => !!V.it }, { t: $t('사진 두 장이 악보 한 부가 되었습니다. 한 장이 한 쪽입니다.') }] },
      { k: 'conti', t: $t('콘티 만들고 PDF로 내보내기'), home: 'score', make: () => { [['G', 1], ['D', 2]].forEach(([key, i]) => Store.putItem({ id: uid(), kind: 'song', at: Date.now() + i, t: $t('연습 곡 {0}', i), key, f: Song.added(Song.added([], 'Verse'), 'Chorus'), bpm: 72, beat: 4, l: [] })); }, steps: [
        { t: $t('‘새 콘티’를 누르세요.'), at: () => $$('.ctn.new').find(b => b.textContent.includes($t('새 콘티'))), ok: () => !!kid(i => i.kind === 'conti') }, { t: $t('부를 차례대로 곡을 두 개 누르세요.'), at: () => songs().find(b => b.getAttribute('aria-pressed') === 'false'), ok: () => songs().filter(b => b.getAttribute('aria-pressed') === 'true').length > 1, go: () => { for (let e, k = 0; k < 2 && (e = songs().find(b => b.getAttribute('aria-pressed') === 'false')); k++) e.click(); } }, { t: $t('‘2곡 넣기’를 누르세요.'), at: main, ok: () => kid(i => i.kind === 'conti')?.l.length > 1 },
        { t: $t('손잡이를 끌면 순서가 바뀝니다. 아래 오른쪽 단추를 누르면 악보가 모두 이어진 PDF 한 부가 됩니다.') }] }] },

    { k: 'flow', ic: 'people', on: k => flowOf(k), l: [
      { k: 'rec', t: $t('기록하고 할 일에 기한 넣기'), make: k => sheet(k, { doc: 1, blanks: [] }, $t('연습 기록')), steps: [
        { t: $t('첫 줄에 안건이나 업무의 이름을 적으세요.'), at: '#doc .bkl', ok: () => recs().length > 0, slow: 1, go: () => rec(0) }, { t: $t('‘이야기’ 줄에 이야기한 내용을 적으세요.'), at: first('#doc .bkl .bk.p textarea', '#doc .bkl'), also: '#doc .bkl', ok: () => recs().some(b => b.t === 'p'), slow: 1, go: () => rec(1) },
        { t: $t('‘할 일’ 줄에 누가 무엇을 할지 적으세요.'), at: first('#doc .bkl .todo textarea', bar('todo'), '#doc .bkl'), also: '#doc .bkl', ok: () => recs().some(b => b.t === 'todo'), slow: 1, go: () => rec(2) }, { t: $t('할 일 줄에서 ‘기한’을 누르고 날짜를 고르세요.'), at: first('.duebox', bar('due'), '#doc .todo textarea'), ok: () => recs().some(b => b.d), go: () => rec(3) },
        { t: $t('‘캘린더’를 누르세요.'), at: '#bdue', ok: () => !!$('#calw') }, { t: $t('기한을 정한 일이 캘린더에 모입니다.') }] }] },

    { k: 'lab', ic: 'flask', on: k => labOf(k), l: [
      { k: 'run', t: $t('프로토콜로 실험하기'), any: 1, make: k => { const p = Proto.make(k, null, $t('연습 프로토콜')); p.blanks = []; p.f = { pm: $t('- [ ] 완충액 10 mL'), ps: $t('1. 완충액 10 mL를 넣는다\n1. 5분 동안 둔다\n1. 상층액을 옮긴다') }; return put(p); }, steps: [
        { t: $t('프로토콜은 요리의 레시피처럼, 자주 하는 실험의 방법을 적어 두는 곳입니다.') }, { t: $t('‘실험 시작’을 누르세요. 오늘의 실험 기록이 새로 생깁니다.'), at: '.rgo', ok: () => !!$('.runw') },
        { t: $t('마친 단계를 체크하세요.'), at: '.runw .rstep .ck', ok: () => Object.values(V.it.run?.s || {}).some(s => s.d) }, { t: $t('‘5분’을 누르면 시간을 잽니다.'), at: '.runw .rtm', ok: () => Object.values(V.it.run?.s || {}).some(s => Object.keys(s.e || {}).length) },
        { t: $t('나머지 단계도 모두 체크하세요.'), at: '.runw .rstep:not(.on) .ck', ok: () => !$('.runw .rstep:not(.on)'), go: () => { for (let e, k = 0; k < 9 && (e = $('.runw .rstep:not(.on) .ck')); k++) e.click(); } }, { t: $t('‘마치고 기록에 넣기’를 누르세요.'), at: () => $('.runw footer .primary') || $$('dialog[open] footer .primary').at(-1), ok: () => !V.it.run && !$('.runw') },
        { t: $t('실험 기록에 시작하고 끝낸 시각이 적혔습니다. 결과를 이어서 적으면 됩니다.'), see: () => $$('#doc .dsec').find(e => e.textContent.includes($t('방법'))) }] }, refs($t('연습 실험'))] },

    { k: 'case', ic: 'scope', on: k => clinOf(k) && !flowOf(k) && !labOf(k), l: [
      { k: 'rec', t: $t('케이스 적기'), make: k => sheet(k, { doc: 1, blanks: [] }, ''), steps: [
        { t: $t('제목을 적으세요.'), at: '.dtitle', ok: () => !!($('.dtitle')?.value || V.it.bib?.title)?.trim(), slow: 1, go: type('.dtitle', $t('연습 케이스')) }, { t: $t('정보 한 가지를 눌러 고르거나 새로 적으세요.'), at: first('.pick .chip', '.pick', '#doc .dprops .pval'), also: '.pick', ok: () => propsOf(V.it).some(([k]) => ptext(V.it, k)), slow: 1, go: () => $('.pick .chip') ? $('.pick .chip').click() : $('#doc .dprops .pval').click() },
        { t: $t('아래 칸에 배운 점이나 과정을 적으세요.'), at: '#doc .dsec .bkl', b: () => { closeMenu(); }, ok: () => Object.values(V.it.f || {}).some(v => Blocks.plain(v).trim()), slow: 1, go: () => type('#doc .dsec .bkl textarea', $t('배운 점'))() }, { t: $t('수술명이나 진단명이 같은 케이스를 적으면 지난번에 배운 점이 위에 보입니다.') }] }, refs($t('연습 케이스')),
      { k: 'tube', t: $t('유튜브 수술 영상 넣기'), make: k => sheet(k, {}, $t('연습 케이스')), steps: [
        { t: $t('‘넣기’를 누르고 ‘유튜브·붙여넣기’를 누르세요.'), at: first(item($t('유튜브·붙여넣기')), '#gput'), ok: () => !!$('#pbx') }, { t: $t('유튜브에서 복사한 주소를 넣는 칸입니다. 예시가 적혀 있으니 ‘넣기’를 누르세요.'), at: press($t('넣기')), ok: () => V.all('i').some(x => x.o.k === 'y') },
        { t: $t('영상이 노트에 들어갔습니다. ▶를 누르면 노트 안에서 재생됩니다.') }] }] },

    { k: 'cat', ic: 'folder', on: () => true, name: $t('나만의 카테고리'), l: [
      { k: 'new', t: $t('카테고리 만들기'), home: 'all', any: 1, steps: [
        { t: $t('‘설정’을 누르고 ‘카테고리 편집’을 누르세요.'), at: first(item($t('카테고리 편집')), '#bmore'), ok: () => !!top()?.querySelector('.crow') }, { t: $t('‘새 카테고리 만들기’를 누르세요.'), at: press($t('새 카테고리 만들기')), ok: () => !!top()?.querySelector('#catname') },
        { t: $t('카테고리 이름을 적으세요.'), at: '#catname', ok: () => !!$('#catname')?.value.trim(), slow: 1, go: type('#catname', $t('독서')) },
        { t: $t('‘만들기’를 누르세요.'), at: press($t('만들기')), ok: () => !!kid(i => i.kind === 'cat') }, { t: $t('홈의 아래 메뉴에 새 카테고리가 생겼습니다. 적을 칸은 카테고리 편집에서 바꿉니다.') }] }] },
  ];
  // 걸음에서 쓰는 작은 것들
  const seg = i => $$('#omr .seg button')[i], left5 = o => 5 - Object.values(o || {}).filter(Boolean).length, answer = o => $(`#omr .or[data-i="${[1, 2, 3, 4, 5].find(i => !o?.[i]) || 5}"] .ob`), fillAll = () => { for (let i = 1; i < 6; i++) { const b = $(`#omr .or[data-i="${i}"] .ob`); if (b && !$('[aria-pressed=true]', b)) $('[data-c="3"]', b).click(); } };
  const part = t => $$('#songw .chips .chip').find(b => b.textContent === t), songs = () => $$('.clist .orow', top()), stroke = p => V.apply([((q, s) => { [[90, 170], [150, 200], [200, 165], [260, 190]].forEach(a => s.add(...a, .5)); s.end(); const o = V.make(q, s.toObj()); return { p: q, id: o.id, b: null, a: o }; })(p || V.pages[0], new Ink.Stroke('p', PENS[0], 2))]);
  const rec = k => { const f = flowOf(V.it.kind)[0], l = [$t('## 예산'), $t('이야기한 내용'), '- [ ] ' + $t('보고서 보내기')]; document.activeElement?.blur?.(); V.it.f = { ...V.it.f, [f]: l.slice(0, Math.min(k + 1, 3)).join('\n') + (k > 2 ? ' @' + today() : '') }; Store.putItem(V.it); Doc.sync(); };
  const kindOf = G => typeof G.on === 'string' ? shown().includes(G.on) && G.on : G.k === 'cat' ? 'all' : shown().find(G.on), name = G => G.name || (G.k === 'flow' ? shown().filter(flowOf).map(k => TYPES[k].name).join(' · ') : SPACES[kindOf(G)].name), lessons = G => G.l.filter(T => !T.on || T.on());
  const id = (G, T) => G.k + '.' + T.k, did = k => Store.settings().tour?.[k], done = k => { const s = Store.settings(); Store.putItem({ ...s, tour: { ...s.tour, [k]: today() } }); };

  // ───────── 사용법 창: 카테고리 하나를 누르면 바로 따라 하기가 시작된다. 수업을 늘어놓지 않고, 안 해 본 것부터 차례로 이어진다. 바로 찾으려면 찾기에 적는다
  async function show() {
    await stop(); const Gs = LIST.filter(kindOf), out = h('div', { class: 'tfind' }), go = k => { m.done(); start(k); };
    const q = h('input', { type: 'search', placeholder: $t('사용법 찾기 (예: 목차)'), 'aria-label': $t('사용법 찾기 (예: 목차)'), oninput: () => draw() });
    const draw = () => {
      const v = q.value.trim().toLowerCase(), hit = (...t) => t.join(' ').toLowerCase().includes(v);
      if (!v) return fill(out, h('div', { class: 'tgrid' }, Gs.map(G => { const l = lessons(G), n = l.filter(T => did(id(G, T))).length, all = n === l.length; return h('button', { type: 'button', class: 'tgo' + (all ? ' did' : ''), onclick: () => go(id(G, l.find(T => !did(id(G, T))) || l[0])) }, icon(G.k === 'cat' ? G.ic : SPACES[kindOf(G)].ic), h('b', {}, name(G)), h('small', {}, all ? $t('완료') : n ? `${n}/${l.length}` : '')); })));
      const A = Gs.flatMap(G => lessons(G).filter(T => hit(name(G), T.t, ...T.steps.map(s => s.t))).map(T => h('button', { type: 'button', class: 'orow', onclick: () => go(id(G, T)) }, h('span', {}, h('b', {}, T.t), h('small', {}, name(G))), icon('chev')))), B = App.tips().filter(t => hit(...t)).map(([a, b]) => h('details', { class: 'tip1' }, h('summary', {}, a), h('p', {}, b)));
      fill(out, A, B, !A.length && !B.length && h('p', { class: 'dim' }, $t('맞는 사용법이 없습니다.')));
    };
    draw(); const m = modal($t('사용법'), h('div', { class: 'tours' }, q, out));
  }

  // ───────── 수업의 시작
  const home = async () => { if (!V.it) return; $('#bback').click(); for (let i = 0; V.it && i < 40; i++) await sleep(50); };
  async function start(key, upto = 0) {
    const cov = upto && h('div', { class: 'tcov', role: 'status' }, $t('앞 단계로 돌아가는 중')), R = document.documentElement; if (cov) { document.body.append(cov); R.classList.add('tback'); } try { await begin(key, upto); } finally { if (cov) { cov.remove(); R.classList.remove('tback'); } }
  }
  const met = me => { try { return !!me.s?.ok?.(me.b); } catch { return false; } };
  async function begin(key, upto) {
    await stop(); const G = LIST.find(G => key.startsWith(G.k + '.')), T = G.l.find(T => id(G, T) === key), k = kindOf(G), me = now = { key, G, T, i: -1, own: new Set(), went: new Set(), wait: 1, fast: upto > 0 }; Floats.closeAll(); closeMenu(); $$('dialog').reverse().forEach(d => d.done?.());
    if (T.home) await home(); const it = await T.make?.(k); if (now !== me) return it && Store.removeItem(it.id);
    if (T.home) Lib.select(T.home === 'all' ? shown().length > 1 ? 'all' : shown()[0] : k); else { await App.open(it); if (now !== me || V.it !== it) return stop(); }
    me.it = it; if (!T.home) { if (T.text && V.pages[0]) V.add(V.pages[0], { t: 't', x: 60, y: 60, w: 380, h: 60, v: T.text, c: PENS[0], s: 16 }, false); if (V.tool !== 'hand') App.tool('hand'); if (innerWidth <= 1000) Panel.toggle(false); if (V.pages[0] && !it.doc) V.goto({ p: V.pages[0].key, y: 0 }, false, true); V.undoS = []; V.redoS = []; }
    me.ring = h('div', { class: 'tring', hidden: true }); me.card = h('section', { class: 'tcard', role: 'status', 'aria-label': $t('사용법') }); document.documentElement.classList.add('touring'); dock(); guard = keep; me.wait = 0; await to(0); if (now !== me) return; me.t = setInterval(beat, 90);
    for (const t = Date.now(); now === me && me.i < upto && !me.end && Date.now() - t < 2e4;) { if (me.good) await sleep(20); else if (reads(me.s)) await to(me.i + 1); else { await skip(); for (let j = 0; j < 15 && now === me && !me.good && me.i < upto && met(me); j++) await sleep(30); } } me.fast = false; if (now === me) beat();
  }
  /** 안내의 높이는 한 수업 안에서 바뀌지 않는다. 가장 긴 말에 맞춰 두고, 앱을 그만큼 내린다 */
  function dock() {
    const me = now; if (!me?.card) return; document.body.append(me.card); let H = 0; for (const s of me.T.steps) { paint(s, 0); H = Math.max(H, $('p', me.card).offsetHeight); } me.H = H; const was = me.pad; $('p', me.card).style.minHeight = H + 'px'; me.pad = me.card.offsetHeight; me.w = innerWidth;
    document.documentElement.style.setProperty('--tour', me.pad + 'px'); if (was !== me.pad) dispatchEvent(new Event('resize'));
  }
  function paint(s, i, end) {
    const me = now, L = me.T.steps.length, T = end && near(1); fill(me.card, h('div', { class: 'tin' },
      h('div', { class: 'tch' }, me.G.l.length > 1 && h('button', { type: 'button', class: 'ib tiny tpv', 'aria-label': $t('이전 사용법'), disabled: !near(-1), onclick: () => turn(-1) }, icon('chev')), h('b', {}, me.T.t), me.G.l.length > 1 && h('button', { type: 'button', class: 'ib tiny', 'aria-label': $t('다음 사용법'), disabled: !near(1), onclick: () => turn(1) }, icon('chev')), me.T.pro && h('small', { class: 'tpro' }, $t('유료 기능')), ibtn($t('그만하기'), 'x', quit, 'tiny')),
      h('p', me.H ? { style: `min-height:${me.H}px` } : {}, end ? [h('b', {}, $t('완료')), T && h('small', { class: 'tnext' }, $t('다음: {0}', T.t))] : s.t),
      h('div', { class: 'tcf' }, h('button', { type: 'button', class: 'btn small tbk', disabled: !i, onclick: prev }, $t('이전')), h('small', {}, `${Math.min(i + 1, L)}/${L}`), h('span', { class: 'tnw' }))));
  }
  // 누를 것이 있는 걸음에서는 ‘건너뛰기’, 읽는 걸음이나 이미 해낸 걸음에서는 ‘다음’이 나온다
  function nextBtn(k) {
    const me = now, b = $('.tnw', me.card); if (b.dataset.k === k) return; b.dataset.k = k;
    fill(b, k === 'skip' ? h('button', { type: 'button', class: 'txt tsk', onclick: skip }, $t('건너뛰기')) : k === 'end' ? btn(near(1) ? $t('다음') : $t('끝내기'), () => near(1) ? turn(1) : quit(), 'primary small tnx') : btn($t('다음'), () => to(me.i + 1), 'primary small tnx'));
  }

  // ───────── 걸음
  const reads = s => !s.at && !s.ok;
  async function to(i) {
    const me = now, S = me.T.steps; while (S[i]?.when && !S[i].when()) i++; if (i >= S.length) return finish();
    const s = S[i]; me.went.add(i); Object.assign(me, { i, s, end: 0, good: 0, tap: 0, miss: 0, free: 0, look: 0, used: 0, moved: Date.now() }); me.b = undefined; try { me.b = s.b?.(); } catch (e) { console.warn(e); } paint(s, i);
    const see = pick1(s.see); if (see) setTimeout(() => see.isConnected && see.scrollIntoView({ block: 'center' }), 250); beat();
  }
  function finish() { const me = now; done(me.key); me.end = 1; me.s = null; me.good = 0; paint({ t: '' }, me.T.steps.length, true); beat(); }
  /** 걸음이 가리키는 곳. { el 누를 것, r 화면의 자리 } */
  function find(s) {
    let q = null; try { q = pick1(s?.at); } catch { /* 화면이 바뀌는 중 */ } if (!q) return null; if (q.r) return q.r.width > 0 ? q : null; if (!q.isConnected || !q.getClientRects().length) return null; return { el: q, r: q.getBoundingClientRect() };
  }
  /** 굴러가는 칸 안에서 실제로 보이는 만큼만 */
  function seen(q) { let { left: l, top: t } = q.r, r = l + q.r.width, b = t + q.r.height; for (let e = q.r instanceof DOMRect ? q.el.parentElement : q.el; e && e !== document.body && e.tagName !== 'DIALOG'; e = e.parentElement) { const c = getComputedStyle(e); if (/auto|scroll|hidden/.test(c.overflowX + c.overflowY)) { const o = e.getBoundingClientRect(); if (o.width && o.height) { l = Math.max(l, o.left); t = Math.max(t, o.top); r = Math.min(r, o.right); b = Math.min(b, o.bottom); } } if (c.position === 'fixed') break; } return { left: l, top: t, width: Math.max(0, r - l), height: Math.max(0, b - t) }; }
  const tcard = () => now.card.getBoundingClientRect();
  function beat() {
    const me = now; if (!me?.card || me.wait) return; if (!me.end && !me.T.any && (me.T.home ? !!V.it : V.it !== me.it)) return void quit(); if (me.w !== innerWidth) dock();
    const host = top() || document.body; if (me.card.parentNode !== host) host.append(me.ring, me.card); else if (me.ring.parentNode !== host) host.append(me.ring); me.card.style.top = (window.visualViewport?.offsetTop || 0) + 'px';
    const s = me.s; let ok = false; if (s?.ok) { try { ok = !!s.ok(me.b); } catch { /* 화면이 바뀌는 중 */ } } else if (s?.at) ok = me.tap > 0;
    if (ok && !me.good && (!s.slow || me.fast || Date.now() - me.moved > 1100)) { me.good = 1; me.card.classList.add('good'); me.ring.hidden = true; setTimeout(() => { if (now !== me) return; me.card.classList.remove('good'); if (me.s === s) to(me.i + 1); }, me.fast ? 20 : 420); return; }
    if (me.good) return; const own = me.end || reads(s); nextBtn(me.end ? 'end' : own ? 'next' : 'skip');
    let q = me.end || reads(s) ? { el: $('.tnx', me.card), r: $('.tnx', me.card).getBoundingClientRect(), mine: 1 } : find(s);
    if (!q) { me.ring.hidden = true; if (++me.miss > (me.tap ? 110 : 22)) lost(); return; } me.miss = 0; me.free = 0; me.at = q; if (!q.mine && shownAt(q)) { me.ring.hidden = true; return; }
    const r = q.mine ? q.r : seen(q), C = tcard(), x0 = Math.max(4, r.left - 4), y0 = Math.max(q.mine ? 2 : C.bottom + 3, r.top - 4), x1 = Math.min(innerWidth - 4, r.left + r.width + 4), y1 = Math.min(innerHeight - 4, r.top + r.height + 4); me.ring.hidden = x1 - x0 < 8 || y1 - y0 < 8;
    Object.assign(me.ring.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); me.ring.classList.toggle('big', !!q.r && !q.mine && r.height > 120);
  }
  // 누를 곳이 화면 밖에 있으면 보이게 굴린다. 작은 화면에서는 종이를 글이 읽히는 크기로 키운다
  function shownAt(q) {
    const me = now, r = q.r; if (me.used > 20 || me.drag != null) return false; const P = q.el.id === 'sc' && $('#sc').getBoundingClientRect(), go = f => { const t = Date.now(); if (t - me.look > 400) { me.look = t; me.used++; f(); } return true; };
    if (P) { const low = P.top + ($('#opts').childElementCount ? $('#opts').offsetHeight + 16 : 8); if (!me.zoom && innerWidth <= 640 && r.height < 15 && V.pages[0]?.n) return go(() => { me.zoom = 1; V.zoom(Math.min(1.7, (P.width - 30) / Math.max(200, r.width))); });
      const dy = r.top < low ? r.top - low - 20 : r.top + Math.min(r.height, P.height - 90) > P.bottom - 20 ? r.top - low - Math.max(20, (P.height - r.height) / 3) : 0, dx = r.width < P.width ? r.left < P.left + 6 ? r.left - P.left - 12 : r.left + r.width > P.right - 6 ? r.left + r.width - P.right + 12 : 0 : 0; return dy || dx ? go(() => $('#sc').scrollBy(dx, dy)) : false; }
    const v = seen(q), tall = r.height > innerHeight * .5, hit = e => e && (q.el.contains(e) || e.contains(q.el) && !e.matches('body,html')), e = (tall ? [.5, .3, .7, .15, .9] : [.5]).some(k => hit(document.elementFromPoint(v.left + v.width / 2, v.top + v.height * k))); return v.height > Math.min(r.height * .8, 40) && v.width > Math.min(r.width * .8, 40) && e && v.top >= tcard().bottom - 1 ? false : go(() => q.el.scrollIntoView({ block: tall ? 'start' : 'center', inline: 'center' }));
  }
  // 누를 곳이 사라졌으면(창이 저절로 닫힌 경우) 그것을 다시 열 수 있는 앞 걸음으로 간다. 그래도 없으면 잠그지 않는다
  function lost() { const me = now; me.miss = 0; for (let j = me.i - 1; j >= 0; j--) if (find(me.T.steps[j])) return to(j); me.free = 1; }

  /** 앞 걸음으로 돌아가기. 처음부터 그 걸음 앞까지 앱이 빠르게 다시 해 둔다 */
  function prev() { const me = now; if (!me || me.fast || me.wait) return; const l = [...me.went].filter(i => me.end || i < me.i); if (l.length) start(me.key, Math.max(...l)); }
  /** 못 하겠으면 앱이 대신 해 주고 다음으로 간다 */
  async function skip() {
    const me = now, s = me.s, i = me.i; if (me.good) return; for (let k = 0; k < 5; k++) { if (now !== me || me.i !== i || me.good) return; try { if (s.go) await s.go(); else find(s)?.el.click(); } catch (e) { console.warn(e); } me.tap++; me.moved = 0; for (let j = 0; j < 7; j++) { await sleep(90); let ok = me.good || now !== me || me.i !== i; try { ok ||= s.ok ? s.ok(me.b) : true; } catch { /* 바뀌는 중 */ } if (ok) return; } } if (now === me && me.i === i) to(i + 1);
  }
  const near = d => { const l = lessons(now.G); return l[l.indexOf(now.T) + d]; };

  // ───────── 누를 곳만 눌리게 한다. 안내와 지금 누를 곳(also는 함께 써도 되는 곳) 말고는 모두 막고, 막힌 곳을 누르면 테두리가 한 번 튄다
  function keep(e) {
    const me = now; if (!me?.card || !e.isTrusted || me.card.contains(e.target)) return; const t = e.type;
    if (t === 'keydown') { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); } me.moved = Date.now(); return; }
    if (t === 'pointerdown') { me.pass = may(e); me.drag = me.pass ? e.pointerId : null; } else if (t === 'pointerup' || t === 'pointercancel') { const ok = me.drag === e.pointerId || me.pass; setTimeout(() => { me.drag = null; }, 0); me.moved = Date.now() - (e.target.closest?.('#sc') ? 0 : 800); // 글씨를 다 쓸 때까지는 기다리고, 단추는 바로 넘어간다
      if (ok) return; } else if (t === 'click') { const ok = e.detail ? me.pass : may(e); if (ok) { if (may(e)) me.tap++; return; } } else if (t === 'pointermove') { if (me.drag === e.pointerId) me.moved = Date.now(); return; }
    if (me.pass) return; e.stopImmediatePropagation(); if (e.cancelable && t !== 'touchstart' && t !== 'touchend') e.preventDefault(); if (t === 'pointerdown' && !me.ring.hidden) me.ring.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], 260);
  }
  function may(e) {
    const me = now; if (me.fast || me.wait) return false; if (me.good || me.end || reads(me.s)) return false; if (me.free) return true; const l = [find(me.s), me.s.also && { el: pick1(me.s.also) }].filter(q => q?.el);
    return l.some(q => q.el.contains(e.target) || e.target.contains?.(q.el) && over(q.el, e)) || !!e.target.closest?.('#tbar,.btb,.symbox') && !!me.s.slow;
  }

  // ───────── 마치기. 연습하면서 생긴 것(노트, 기록, 단어, 곡, 콘티)은 묻지 않고 모두 지운다
  const quit = async () => { const end = now?.end && !near(1); await stop(); if (end) show(); };
  function stop() {
    const me = now; if (!me) return wiping || Promise.resolve(); now = null; guard = null; clearInterval(me.t); me.ring?.remove(); me.card?.remove(); const R = document.documentElement; R.classList.remove('touring'); R.style.removeProperty('--tour'); dispatchEvent(new Event('resize'));
    return wiping = wipe(me.own).finally(() => { wiping = null; Cal.draw(); });
  }
  async function wipe(l) { document.activeElement?.blur?.(); closeMenu(); V.hidePop(); V.cancelLink(); Floats.closeAll(); Floats.ratio(null); Metro.small(); $$('dialog').reverse().forEach(d => d.done?.()); if (V.it && l.has(V.it.id)) await home(); for (const k of l) if (Store.items.get(k) && !Store.items.get(k).del) await Store.removeItem(k); Lib.render(); }
  const turn = d => { const T = near(d); return T && start(id(now.G, T)); };
  /** 연습하는 동안 처음 저장되는 것을 저장소가 알려 준다 */
  const own = it => { if (now && it.kind && it.kind !== 'settings' && !it.del) { it.sample = 2; now.own.add(it.id); } };
  /** 연습하다가 앱이 꺼져 남은 것을 치운다 */
  const sweep = async () => { const l = [...Store.items.values()].filter(i => i.sample === 2 && !i.del && !now?.own.has(i.id) && Date.now() - i.at > 6e5); for (const i of l) if (V.it !== i) await Store.removeItem(i.id); };
  return { open: show, start, own, sweep, list: () => LIST.filter(kindOf).flatMap(G => lessons(G).map(T => id(G, T))), stop, get on() { return !!now; }, get step() { return !now || now.wait || now.fast || now.good ? -1 : now.end ? 99 : now.i; }, get target() { const q = now && find(now.s), r = q && seen(q); return r && { x: r.left, y: r.top, w: r.width, h: r.height }; }, get onPaper() { return !!now && find(now.s)?.el.id === 'sc'; }, help: () => now?.s?.go?.(), /** 검사용: 화면의 한 점을 누르면 지금 누를 곳에 닿는지 */ hits(x, y) { const q = now && find(now.s), e = document.elementFromPoint(x, y); return !!q && !!e && (q.el.contains(e) || e.contains(q.el) && over(q.el, { clientX: x, clientY: y })); }, get said() { return LIST.flatMap(G => G.l.flatMap(T => T.steps.map(s => [id(G, T), s.t, reads(s), !s.at && !!s.ok]))); } };
})();
