'use strict';
// 사용법: 글로 읽지 않고 연습 노트에서 하나씩 눌러 보며 익힌다. 누를 곳에 테두리를 두르고, 해내면 다음으로 넘어간다.
// 묶음(카테고리)마다 짧은 수업이 여러 개 있다. 수업 { k, t 이름, make 연습 노트, steps, home 홈에서 시작, any 다른 노트로 옮겨 가도 됨, pro 유료 기능 }
// 걸음 { t 할 말, at 누를 곳(없으면 종이), b 시작할 때 할 일과 그 값, ok 해냈는지, if 이 걸음이 필요한지 }. ok가 없으면 읽고 ‘다음’을 누른다. 카테고리 하나의 수업은 차례로 이어진다. 마친 것은 설정의 tour에 남아 여러 기기에서 같다.
const Tour = (() => {
  let now = null;
  const n = (...t) => V.all(...t).length, ink = k => V.all('s').filter(x => (x.o.k === 'h') === (k === 'h')).length, tool = t => `#tools [data-t=${t}]`, sgl = () => Song.list(V.it)[0], recs = () => Blocks.parse(V.it.f?.[flowOf(V.it.kind)[0]]).filter(b => b.v.trim()), pop = t => !$('#pop').hidden && $$('#pop .acts button').find(b => !t || b.textContent === t);
  const kid = f => [...now.own].map(k => Store.items.get(k)).find(i => i && !i.del && f(i)), top = () => $$('dialog[open]').at(-1), item = t => () => $$('.menu button').find(b => b.textContent.trim().startsWith(t)), press = t => () => $$('button', top()).find(b => b.textContent.trim() === t), first = (...f) => () => { for (const x of f) { const e = typeof x === 'string' ? $(x) : x(); if (e) return e; } return null; };
  const put = i => { i.sample = 2; Store.putItem(i); return i; }, blank = (o = {}) => ({ id: uid(), after: '', w: 595, h: 842, ...o }), sheet = (kind, o, title) => put(Object.assign(newItem(kind, { title }), { blanks: [blank()], ml: 0, mr: 0, doc: 0, ...o })), two = () => { const a = blank(); return [a, blank({ after: 'b' + a.id })]; };
  const pdf = async (kind, title, src, o) => { const i = Object.assign(newItem(kind, { title }), { sample: 2, ...o }); await Store.putPDF(i, await src()); V.pen.text.w = false; return i; }, paper = (t = $t('연습 논문')) => pdf('paper', t, Sample.make), test = o => pdf('exam', $t('연습 시험지'), Sample.exam, { ex: { c: 5, n: 5, min: 10, ...o?.ex }, ...o?.it });
  const body = () => Blocks.parse(V.pages[0]?.objs.get('body')?.v), has = t => body().some(b => (Array.isArray(t) ? t : [t]).includes(b.t) && b.v.trim());

  // 여러 수업에 함께 나오는 걸음
  const go = t => ({ pen: $t('‘펜’을 누르세요.'), text: $t('‘글자’를 누르세요.'), lasso: $t('‘올가미’를 누르세요.') })[t], use = t => ({ t: go(t), at: () => $(tool(t)), ok: () => V.tool === t });
  const open = (g, name, k, say) => ({ t: say, at: first(item(name), tool(k), '#g' + g), b: () => { App.tool('hand'); }, ok: () => V.tool === k }), back = () => ({ t: $t('왼쪽 위의 화살표를 눌러 홈으로 가세요.'), at: '#bback', ok: () => !V.it });
  const line = () => ({ t: $t('문장을 끌어서 고르세요.'), ok: () => !!pop() }), side = say => ({ t: say, at: '#bpanel', b: () => Panel.toggle(false), ok: () => !$('#reader').classList.contains('nopanel') });
  const add = say => ({ t: say || $t('‘추가’를 누르세요.'), at: '#badd', ok: () => !!item($t('PDF 불러오기'))() });
  const ex = () => $('dialog[open] .ex'), eg = ok => ({ t: $t('‘예시로 하기’를 누르세요. 가지고 있는 파일을 골라도 됩니다.'), at: ex, ok }); // 파일을 고르는 걸음
  // 실험과 임상에서 논문을 잇는 수업
  const refs = name => ({ k: 'ref', t: $t('논문 넣고 연결하기'), any: 1, make: async k => { await paper(); return sheet(k, { doc: 1 }, name); }, steps: [
    { t: $t('정리 페이지 아래쪽의 ‘논문에서 가져오기’를 누르세요.'), at: () => $$('#doc .dlast').find(b => b.textContent === $t('논문에서 가져오기')), b: () => setTimeout(() => $$('#doc .dlast').at(-1)?.scrollIntoView({ block: 'center' }), 200), ok: () => !!top()?.querySelector('#cq') || !!$('.cite .cp') },
    { t: $t('‘연습 논문’을 고르세요.'), at: () => $$('.clist .orow', top()).find(b => b.textContent.startsWith($t('연습 논문'))), ok: () => !!$('.cite .cp') },
    { t: $t('‘발췌’를 누르세요. 그림이나 표는 ‘캡처’로 가져옵니다.'), at: '.cite footer [data-k="' + $t('발췌') + '"]', ok: () => !!$('.cite .pick') },
    { t: $t('논문 창에서 필요한 문장을 끌어서 고르세요.'), at: '.cite .cv', ok: () => !!$('.cite footer .primary') },
    { t: $t('‘노트에 넣기’를 누르세요.'), at: '.cite footer .primary', b: () => Cite.all().length, ok: b => Cite.all().length > b },
    { t: $t('문장이 출처와 함께 노트에 들어갔습니다. 정리 페이지의 ‘참고 논문’에도 모입니다. 누르면 논문의 그 자리가 열립니다.') },
    { t: $t('노트의 한 곳과 논문의 한 곳을 이을 수도 있습니다. ‘도구’의 ‘연결’로 노트를 누르고, 홈에서 논문을 열어 갈 곳을 누르세요.'), at: '#gmore' }] });

  const LIST = [
    { k: 'paper', ic: 'paper', on: 'paper', l: [
      { k: 'in', t: $t('논문 불러오기와 서지'), home: 'paper', any: 1, steps: [
        add(), { t: $t('‘PDF 불러오기’를 누르세요.'), at: item($t('PDF 불러오기')), ok: () => !!ex() || !!$('.klist') }, eg(() => !!$('.klist')),
        { t: $t('논문인지 확인하고 ‘불러오기’를 누르세요.'), at: press($t('불러오기')), ok: () => !!V.it }, side($t('‘정리’를 누르세요.')),
        { t: $t('저자, 제목, 학술지, 연도가 채워졌습니다. 찾지 못한 논문은 여기의 ‘PubMed에서 서지 채우기’를 누르세요.'), at: '#pbody' }] },
      { k: 'ref', t: $t('EndNote와 PubMed에서 가져오기'), home: 'paper', any: 1, steps: [
        add(), { t: $t('‘EndNote 파일 불러오기’를 누르세요.'), at: item($t('EndNote 파일 불러오기')), ok: () => !!ex() || !!$('#reft') }, eg(() => !!$('#reft')),
        { t: $t('‘넣기’를 누르세요. 논문 여러 편의 서지가 한 번에 들어옵니다.'), at: () => $('footer .primary', top()), ok: () => !!kid(i => i.kind === 'paper' && !i.hasPdf) },
        { ...add(), if: () => PM.on() }, { t: $t('‘PubMed에서 논문 찾기’를 누르세요.'), at: item($t('PubMed에서 논문 찾기')), ok: () => !!$('#pmq'), if: () => PM.on() }, { t: $t('제목, 저자, DOI로 찾습니다. 예시가 적혀 있으니 ‘찾기’를 눌러 보고, 나온 논문에서 ‘서재에 담기’를 누르세요.'), at: press($t('찾기')), if: () => PM.on() },
        { t: $t('서지만 담아 둔 논문의 PDF를 나중에 넣으면 저절로 붙습니다.') }] },
      { k: 'mark', t: $t('형광펜, 밑줄, 메모'), make: () => paper(), steps: [
        use('text'), line(), { t: $t('색을 누르면 형광펜이 칠해집니다.'), at: () => pop() && $('#pop .sw'), b: () => V.all('m').filter(x => x.o.k === 'h').length, ok: b => V.all('m').filter(x => x.o.k === 'h').length > b },
        { t: $t('다른 문장을 고르고, 색 옆의 밑줄을 누르세요.'), at: () => pop() && $('#pop .uln'), b: () => V.all('m').filter(x => x.o.k === 'u').length, ok: b => V.all('m').filter(x => x.o.k === 'u').length > b },
        { t: $t('다른 문장을 고르고 ‘메모’를 누르세요. 옆 노트에 메모가 이어집니다.'), at: () => pop($t('메모')), b: () => n('n'), ok: b => n('n') > b },
        side($t('‘정리’를 누르세요. 요약과 서지를 여기에 적습니다.'))] },
      { k: 'word', t: $t('모르는 단어 모으기'), any: 1, make: () => paper(), steps: [
        use('text'), { t: $t('모르는 낱말을 누르세요.'), ok: () => !!pop($t('단어 담기')) }, { t: $t('‘단어 담기’를 누르세요.'), at: () => pop($t('단어 담기')), ok: () => !!kid(i => i.kind === 'word') }, back(),
        { t: $t('‘설정’에서 ‘모은 단어’를 누르세요.'), at: first(item($t('모은 단어')), '#bmore'), ok: () => !!top()?.querySelector('.words') || top()?.querySelector('h2')?.textContent === $t('모은 단어') },
        { t: $t('모든 논문의 단어가 여기에 모입니다. ‘단어장으로 보내기’를 누르면 나의 단어장에 붙여넣을 표가 복사됩니다.'), at: press($t('단어장으로 보내기')) }] },
      { k: 'table', t: $t('비교표에 넣기'), any: 1, make: () => paper(), steps: [
        use('text'), line(), { t: $t('‘비교표에 넣기’를 누르세요.'), at: () => pop($t('비교표에 넣기')), b: () => now.it.u, ok: () => !!$('#pop .trout') && !pop($t('복사')) || Object.values(now.it.f || {}).some(Boolean) },
        { t: $t('어느 칸에 넣을지 고르세요. 쪽수도 함께 들어갑니다.'), at: '#pop .acts', ok: () => Object.values(now.it.f || {}).some(Boolean) }, back(),
        { t: $t('‘비교표’를 누르세요.'), at: () => $$('.hbar button').find(b => b.textContent.includes($t('비교표'))), b: () => Lib.select('paper'), ok: () => !!top()?.querySelector('.cmp') },
        { t: $t('논문 한 편이 한 줄입니다. 칸을 누르면 그 자리에서 고치고, ‘표 복사’를 누르면 워드나 엑셀에 표로 붙습니다.'), at: '.cmpw' }] },
      { k: 'fold', t: $t('접기와 연결'), make: () => paper(), steps: [
        open('more', $t('접기'), 'fold', $t('‘도구’에서 ‘접기’를 고르세요.')), { t: $t('안 읽는 부분을 위에서 아래로 끄세요.'), b: () => n('f'), ok: b => n('f') > b }, { t: $t('접힌 띠를 누르면 다시 펴집니다. 눌러 보세요.'), at: '#content .crease', ok: () => V.all('f').some(x => x.o.o) },
        open('more', $t('연결'), 'link', $t('‘도구’에서 ‘연결’을 고르세요.')), { t: $t('시작할 자리를 누르고, 이어서 갈 곳을 누르세요. 다른 쪽이나 다른 논문도 됩니다.'), b: () => n('k'), ok: b => n('k') > b },
        { t: $t('놓인 표시를 누르면 이어진 곳으로 갑니다.'), at: '#content .pin', b: () => { App.tool('hand'); V.back = []; }, ok: () => V.back.length > 0 }, { t: $t('왼쪽 아래의 단추를 누르면 보던 곳으로 돌아옵니다.'), at: '#goback', ok: () => !V.back.length }] },
      { k: 'two', t: $t('논문 두 편 동시에 보기'), make: async () => { await paper($t('연습 논문 2')); return paper(); }, steps: [
        { t: $t('‘더 보기’에서 ‘논문과 동시에 보기’를 누르세요.'), at: first(item($t('논문과 동시에 보기')), '#bmoreR'), ok: () => !!top()?.querySelector('#cq') || Cite.split }, { t: $t('옆에 놓을 논문을 고르세요.'), at: () => $('.clist .orow:not([disabled])', top()), ok: () => Cite.split },
        { t: $t('두 편을 따로 넘길 수 있습니다. 필기는 왼쪽(세로 화면은 위쪽)에 되고, ‘바꾸기’를 누르면 자리가 바뀝니다.'), at: '.cite [data-k="' + $t('바꾸기') + '"]' }] }] },

    { k: 'study', ic: 'book', on: 'study', l: [
      { k: 'new', t: $t('노트 만들기'), home: 'study', any: 1, steps: [
        add(), { t: $t('‘빈 노트 만들기’를 누르세요.'), at: item($t('빈 노트 만들기')), ok: () => !!top()?.querySelector('#nbt') },
        { t: $t('필기 노트는 펜으로 쓰는 쪽, 글 노트는 자판으로 적는 쪽입니다. 하나를 고르세요.'), at: () => $$('.seg', top()).find(e => e.textContent.includes($t('필기 노트'))) },
        { t: $t('‘만들기’를 누르세요.'), at: press($t('만들기')), ok: () => !!V.it }, { t: $t('한 노트 안에서 두 가지를 섞어 쓸 수 있습니다. ‘노트’를 누르고 ‘이 쪽 뒤에 쪽 추가’에서 고르세요.'), at: '#bnote' }] },
      { k: 'text', t: $t('글 노트: 단축키와 목차'), make: () => sheet('note', { blanks: [blank({ w: 440, h: 623, k: 'text' })] }, $t('연습 글 노트')), steps: [
        { t: $t('# 을 치고 한 칸 띄운 뒤 제목을 적으세요. ## 과 ### 은 더 작은 제목입니다.'), at: '#content .tx', b: () => { Sheet.type(V.pages[0]); }, ok: () => has(['h', 'h2', 'h3']) },
        { t: $t('줄을 바꾸고 1. 을 친 뒤 한 칸 띄우면 번호가 붙습니다. 이어서 적어 보세요.'), ok: () => has('num') }, { t: $t('줄을 바꾸고 Tab을 누르면 한 단계 안으로 들어갑니다. 글 쓰는 줄의 ‘Tab’을 눌러도 됩니다.'), ok: () => body().some(b => b.n > 0) },
        { t: $t('새 줄에서 [] 을 치고 한 칸 띄우면 체크리스트가 됩니다.'), ok: () => body().some(b => b.t === 'todo') }, { t: $t('새 줄에서 - 을 치고 한 칸 띄우면 글머리가 됩니다.'), ok: () => body().some(b => b.t === 'li') }, { t: $t('새 줄에서 --- 을 치면 나누는 선이 그어집니다.'), ok: () => body().some(b => b.t === 'hr') },
        { t: $t('빈 줄에서 / 를 치면 이 모양들을 목록에서 고를 수 있습니다.') }, { t: $t('위의 쪽 번호를 누르세요. 제목은 저절로 목차가 됩니다.'), at: '#bpage', ok: () => !!top()?.querySelector('.tr') }, { t: $t('목차를 누르면 그 자리로 갑니다. ‘정리’의 ‘목차’에서도 볼 수 있습니다.'), at: '.tr' }] },
      { k: 'inktoc', t: $t('필기 노트: 손글씨로 목차 만들기'), make: () => sheet('note', {}, $t('연습 필기 노트')), steps: [
        use('pen'), { t: $t('빈 곳에 제목을 써 보세요.'), b: () => ink(), ok: b => ink() > b }, use('lasso'), { t: $t('쓴 글씨를 둘러싸세요.'), ok: () => !!pop($t('목차')) }, { t: $t('‘목차’를 누르세요.'), at: () => pop($t('목차')), ok: () => !!top() || Toc.list().length > 0 },
        { t: $t('이름을 적고 ‘저장’을 누르세요. 비워 두면 손글씨 그대로 목차에 나옵니다.'), at: () => $('footer .primary', top()), ok: () => Toc.list().length > 0 }, { t: $t('위의 쪽 번호를 누르면 목차가 나옵니다.'), at: '#bpage', ok: () => !!top()?.querySelector('.tr') }] },
      { k: 'pdftoc', t: $t('PDF에 목차 만들기'), make: () => pdf('book', $t('연습 교재'), Sample.make), steps: [
        use('text'), { t: $t('목차로 만들 제목을 끌어서 고르세요.'), ok: () => !!pop($t('목차')) }, { t: $t('‘목차’를 누르세요.'), at: () => pop($t('목차')), ok: () => Toc.list().length > 0 }, { t: $t('위의 쪽 번호를 누르면 목차가 나옵니다.'), at: '#bpage', ok: () => !!top()?.querySelector('.tr') },
        { t: $t('PDF에 처음부터 들어 있는 목차는 ‘정리’의 ‘목차’에 저절로 나옵니다.') }] },
      { k: 'tape', t: $t('테이프와 레이어'), pro: 'tape', text: $t('세포 호흡\n미토콘드리아에서 ATP를 만든다.'), make: () => sheet('note', {}, $t('연습 노트')), steps: [
        open('more', $t('테이프'), 'tape', $t('‘도구’에서 ‘테이프’를 고르세요.')), { t: $t('외울 곳 위를 옆으로 그어 가리세요.'), b: () => n('c'), ok: b => n('c') > b }, { t: $t('테이프를 누르면 열립니다. 눌러 보세요.'), at: '.tape', ok: () => V.all('c').some(x => x.o.o) },
        { t: $t('레이어는 테이프 묶음입니다. 과목이나 회차마다 색을 나눠 붙입니다. 레이어 단추를 누르세요.'), at: '#tlb', ok: () => !!$('.tlay') }, { t: $t('‘새 레이어’를 누르세요. 이제 붙이는 테이프는 새 레이어에 들어갑니다.'), at: '.tlnew', b: () => Tape.list().length, ok: b => Tape.list().length > b },
        { t: $t('눈 모양을 누르면 그 레이어만 숨기고, ⋯에서 이름과 색을 바꾸거나 한꺼번에 떼어 냅니다.'), at: '.tlay' }] },
      { k: 'recall', t: $t('백지학습'), text: $t('세포 호흡\n미토콘드리아에서 ATP를 만든다.'), make: () => sheet('note', {}, $t('연습 노트')), steps: [
        { t: $t('외운 쪽에서 ‘도구’의 ‘백지학습’을 누르세요.'), at: first(item($t('백지학습')), '#gmore'), ok: () => !!top() || V.pages.some(p => p.rec) }, { t: $t('‘시작’을 누르세요. 외운 쪽은 접히고 빈 쪽이 생깁니다.'), at: press($t('시작')), ok: () => V.pages.some(p => p.rec) },
        { t: $t('떠오르는 대로 써 보세요.'), b: () => ink(), ok: b => ink() > b }, { t: $t('‘원본과 비교’를 누르세요.'), at: '.rcb button', ok: () => !!$('.rcmp') }, { t: $t('왼쪽이 원본, 오른쪽이 내가 쓴 것입니다. 쓴 백지는 노트에 남아 다음에 쓴 것과 견줄 수 있습니다.'), at: '.rcmp' }] },
      { k: 'pages', t: $t('쪽 추가, 순서, 지우기'), make: () => sheet('note', { blanks: two() }, $t('연습 노트')), steps: [
        { t: $t('‘더 보기’에서 ‘쪽 편집’을 누르세요.'), at: first(item($t('쪽 편집')), '#bmoreR'), ok: () => Pages.on }, { t: $t('1쪽을 길게 눌러 잡고 2쪽 뒤로 끌어 놓으세요.'), at: '.pgw', b: () => V.pages.map(p => p.key).join(), ok: b => V.pages.map(p => p.key).join() !== b },
        { t: $t('쪽 번호를 누르고 ‘복제’를 누르세요. 앞뒤에 쪽 추가, 즐겨찾기, 내보내기도 여기에 있습니다.'), at: first(item($t('복제')), '.pgc .pgn'), b: () => V.pages.length, ok: b => V.pages.length > b }, { t: $t('같은 메뉴에서 ‘지우기’를 누르세요.'), at: first(item($t('지우기')), '.pgc .pgn'), ok: () => V.gone.length > 0 },
        { t: $t('지운 쪽은 ‘지운 쪽’에서 되살립니다. 쪽 그림을 누르면 그 쪽으로 갑니다.'), at: () => $('.pgo .btn') }] },
      { k: 'cover', t: $t('표지 꾸미기'), make: () => sheet('note', { blanks: two() }, $t('연습 노트')), steps: [
        { t: $t('‘노트’에서 ‘표지’를 누르세요.'), at: first(() => $$('.nbox .btn').find(b => b.textContent === $t('표지')), '#bnote'), ok: () => !!$('.cvw') }, { t: $t('사진, 글씨, 손글씨로 꾸미고 ‘저장’을 누르세요.'), at: '.cvw', ok: () => !!now.it.cv }, { t: $t('X를 눌러 창을 닫으세요.'), at: () => $('header .ib', top()), ok: () => !top() }] },
      { k: 'move', t: $t('노트를 다른 카테고리로 옮기기'), home: 'study', make: () => sheet('note', {}, $t('연습 노트')), steps: [
        { t: $t('‘연습 노트’의 ⋯를 누르고 ‘카테고리 옮기기’를 누르세요.'), at: first(item($t('카테고리 옮기기')), () => $(`.it[data-it="${now.it.id}"] .ib`)), ok: () => !!top() }, { t: $t('옮길 곳을 고르고 ‘옮기기’를 누르세요.'), at: () => $('.chips', top()), b: () => now.it.kind, ok: b => now.it.kind !== b },
        { t: $t('여러 개를 옮기려면 목록에서 노트를 길게 누르고, 함께 옮길 것을 골라 위의 ‘옮기기’를 누르세요.') }] }] },

    { k: 'exam', ic: 'omr', on: 'exam', l: [
      { k: 'omr', t: $t('시간 재며 풀고 채점하기'), make: () => test(), steps: [
        { t: $t('‘OMR’을 누르면 답안지가 열립니다.'), at: '#bomr', ok: () => !$('#omr').hidden }, { t: $t('▶를 누르면 시간을 잽니다.'), at: '#omr .xp', ok: () => !!V.it.run?.at }, { t: $t('1번부터 5번까지 답을 고르세요.'), at: '#omr .olist', ok: () => Object.values(V.it.run?.a || {}).filter(Boolean).length > 4 },
        { t: $t('‘끝내기’를 누르세요.'), at: first('dialog .primary', '#omr .ofoot .btn'), ok: () => !!V.it.run?.end }, { t: $t('‘정답 넣기’에서 정답을 고르세요. 넣는 대로 채점됩니다.'), at: '#omr .olist', ok: () => Object.values(V.it.key || {}).filter(Boolean).length > 4 },
        { t: $t('‘내 답’을 누르면 맞고 틀린 문항이 보입니다.'), at: '#omr .seg', ok: () => $('#omr .seg [aria-pressed=true]')?.textContent === $t('내 답') }] },
      { k: 'day', t: $t('시험 날짜와 디데이'), any: 1, make: () => test(), steps: [
        side($t('‘정리’를 누르세요.')), { t: $t('‘시험 볼 날’에 날짜를 넣으세요.'), at: () => $('#pbody input[type=date]'), ok: () => !!now.it.ex?.date }, back(), { t: $t('남은 날이 D-day로 보이고, 가까운 시험부터 놓입니다. 시험 이름이 같은 기출에는 날짜가 함께 들어갑니다.'), b: () => Lib.select('exam'), at: '#items .dd' }] },
      { k: 'wrong', t: $t('오답노트에 담고 복습하기'), pro: 'wrong', any: 1, make: () => test({ ex: { name: $t('연습 시험') }, it: { key: { 1: '3', 2: '4', 3: '3', 4: '4', 5: '3' }, run: { a: { 1: '3', 2: '1', 3: '3', 4: '4', 5: '3' }, q: {}, ms: 0, end: Date.now() }, tries: [{ d: today(), ms: 0 }] } }), steps: [
        { t: $t('채점한 시험지의 ‘OMR’을 누르세요.'), at: '#bomr', ok: () => !$('#omr').hidden }, { t: $t('‘오답노트에 담기’를 누르세요. 올가미 도구를 바로 골라도 됩니다.'), at: '#omr .oact .btn', ok: () => V.tool === 'lasso' },
        { t: $t('틀린 2번 문제를 네모로 두르세요.'), ok: () => !!pop($t('오답노트로')) }, { t: $t('‘오답노트로’를 누르세요.'), at: () => pop($t('오답노트로')), ok: () => !!top()?.querySelector('#wqn') }, { t: $t('문항 번호를 확인하고 ‘보내기’를 누르세요.'), at: press($t('보내기')), ok: () => !!kid(i => i.kind === 'wrong') },
        { t: $t('오답노트에 문제가 들어왔습니다. ‘다시 풀기’ 칸에 풀어 보고 ‘정답 보기’를 누르세요.'), at: '.wans', b: () => { App.open(kid(i => i.kind === 'wrong')); }, ok: () => !!$('.wans.on') }, { t: $t('복습했으면 동그라미를 누르세요. 세 번까지 복습한 날이 남습니다.'), at: '.wrv', ok: () => !!$('.wrv[aria-checked=true]') },
        { t: $t('위의 출처를 누르면 시험지의 그 문제가 열립니다.'), at: '.wsrc' }] }] },

    { k: 'score', ic: 'score', on: 'score', l: [
      { k: 'key', t: $t('키, 송폼, 메트로놈'), make: () => sheet('score', { paper: 'staff' }, $t('연습 악보')), steps: [
        side($t('‘정리’를 누르세요.')), { t: $t('‘키와 송폼 적기’를 누르세요.'), at: '.sg.add', ok: () => !!$('#songw') }, { t: $t('곡의 키를 고르세요.'), at: first('.menu', '#songw .skey'), ok: () => !!sgl()?.key }, { t: $t('Verse와 Chorus를 차례로 누르세요. 악보 위에 적힙니다.'), at: '#songw .chips', ok: () => sgl()?.f.length > 1 },
        { t: $t('X를 눌러 창을 닫으세요.'), at: () => $$('#songw header button').at(-1), ok: () => !$('#songw') }, { t: $t('메트로놈의 ▶를 누르세요.'), at: first('#metro .xp', '#bmet'), ok: () => Metro.running }, { t: $t('‘음표’를 누르고 오선 위를 누르세요.'), at: () => V.tool !== 'music' && $(tool('music')), b: () => n('g'), ok: b => n('g') > b }] },
      { k: 'song', t: $t('악보를 곡에 넣기'), make: () => sheet('score', { paper: 'staff', blanks: two() }, $t('연습 악보')), steps: [
        { t: $t('‘넣기’에서 ‘곡에 넣기’를 누르세요.'), at: first(item($t('곡에 넣기')), '#gput'), ok: () => !!$('.shl.big') }, { t: $t('악보가 두 장입니다. 1쪽과 2쪽을 차례로 누르세요.'), at: '.shl.big', ok: () => $$('.shl.big [aria-pressed=true]').length > 1 },
        { t: $t('‘2장 넣기’를 누르세요.'), at: () => $('footer .primary', top()), ok: () => !!top() && !$('.shl.big') }, { t: $t('‘새 곡’을 누르세요. 있던 곡에 더할 수도 있습니다.'), at: press($t('새 곡')), ok: () => !!$('.sgl2') },
        { t: $t('키와 송폼을 적고 ‘저장’을 누르세요. 사진첩의 악보는 ‘사진 넣기’로 여러 장을 넣습니다.'), at: press($t('저장')), ok: () => !!kid(i => i.kind === 'song') }] },
      { k: 'photo', t: $t('사진 악보 넣기'), home: 'score', any: 1, steps: [
        add(), { t: $t('‘사진 불러오기’를 누르세요.'), at: item($t('사진 불러오기')), ok: () => !!ex() || !!$('.klist') }, { ...eg(() => !!$('.klist')), t: $t('‘예시 사진으로 하기’를 누르세요. 사진첩에서 악보 사진을 여러 장 골라도 됩니다.') }, { t: $t('악보인지 확인하고 ‘불러오기’를 누르세요.'), at: press($t('불러오기')), ok: () => !!V.it }, { t: $t('사진 두 장이 악보 한 부가 되었습니다. 한 장이 한 쪽입니다.') }] },
      { k: 'conti', t: $t('콘티 만들고 PDF로 내보내기'), home: 'score', make: () => { [['G', 1], ['D', 2]].forEach(([key, i]) => Store.putItem({ id: uid(), kind: 'song', at: Date.now() + i, t: $t('연습 곡 {0}', i), key, f: Song.added(Song.added([], 'Verse'), 'Chorus'), bpm: 72, beat: 4, l: [] })); }, steps: [
        { t: $t('‘새 콘티’를 누르세요.'), at: () => $$('.ctn.new').find(b => b.textContent.includes($t('새 콘티'))), ok: () => !!kid(i => i.kind === 'conti') }, { t: $t('부를 차례대로 곡을 두 개 고르고 ‘곡 넣기’를 누르세요.'), at: () => $('.clist', top()), ok: () => kid(i => i.kind === 'conti')?.l.length > 1 },
        { t: $t('손잡이를 끌면 순서가 바뀝니다. 곡을 누르면 이 콘티에서만 키와 송폼을 바꿉니다.'), at: '.conti .olist2' }, { t: $t('이 단추를 누르면 모든 곡의 악보가 차례대로 이어진 PDF 한 부가 됩니다. 첫 장 위에 키와 송폼이 적힙니다.'), at: () => $('.conti footer .primary') }] }] },

    { k: 'flow', ic: 'people', on: k => flowOf(k), l: [
      { k: 'rec', t: $t('기록하고 할 일에 기한 넣기'), make: k => sheet(k, { doc: 1, blanks: [] }, $t('연습 기록')), steps: [
        { t: $t('첫 줄에 안건이나 업무의 이름을 적으세요.'), at: () => $('#doc .bkl textarea'), ok: () => recs().length > 0 && !$('#doc .bkl textarea')?.matches(':focus') || recs().length > 1 }, { t: $t('줄을 바꾸면 다음 칸입니다. 이야기한 내용을 적으세요.'), at: '#doc .bkl', ok: () => recs().some(b => b.t === 'p') },
        { t: $t('빈 줄에서 줄을 바꾸며 ‘할 일’ 칸까지 가서 할 일을 적으세요.'), at: '#doc .bkl', ok: () => recs().some(b => b.t === 'todo') }, { t: $t('할 일 줄에서 ‘기한’을 누르고 날짜를 고르세요.'), at: first('.duebox', () => $$('.btb button').find(b => b.textContent.includes($t('기한')))), ok: () => recs().some(b => b.d) },
        { t: $t('‘캘린더’를 누르면 기한을 정한 일이 모여 있습니다.'), at: '#bdue', ok: () => !!$('#calw') }] }] },

    { k: 'lab', ic: 'flask', on: k => labOf(k), l: [
      { k: 'run', t: $t('프로토콜로 실험하기'), any: 1, make: k => { const p = Proto.make(k, null, $t('연습 프로토콜')); p.blanks = []; p.f = { pm: $t('- [ ] 완충액 10 mL'), ps: $t('1. 완충액 10 mL를 넣는다\n1. 5분 동안 둔다\n1. 상층액을 옮긴다') }; return put(p); }, steps: [
        { t: $t('프로토콜은 요리의 레시피처럼, 자주 하는 실험의 방법을 한 번 적어 두는 곳입니다.'), at: () => $('#doc .dsec') }, { t: $t('‘실험 시작’을 누르세요. 이 방법대로 할 오늘의 실험 기록이 새로 생깁니다.'), at: '.rgo', ok: () => !!$('.runw') },
        { t: $t('실험을 하면서 마친 단계를 체크하세요.'), at: () => $('.runw .rstep .ck'), ok: () => Object.values(V.it.run?.s || {}).some(s => s.d) }, { t: $t('‘5분’을 누르면 시간을 잽니다.'), at: () => $('.runw .rtm'), ok: () => Object.values(V.it.run?.s || {}).some(s => Object.keys(s.e || {}).length) },
        { t: $t('나머지 단계도 모두 체크하세요.'), at: () => $('.runw .rstep:not(.on) .ck'), ok: () => !$('.runw .rstep:not(.on)') }, { t: $t('실험이 끝났습니다. ‘마치고 기록에 넣기’를 누르세요.'), at: () => $$('dialog[open] footer .primary').at(-1), ok: () => !V.it.run && !$('.runw') },
        { t: $t('오늘의 실험 기록입니다. 시작하고 끝낸 시각이 적혔습니다. 결과를 이어서 적으면 됩니다.'), at: () => $$('#doc .dsec').find(e => e.textContent.includes($t('방법'))), b: () => setTimeout(() => $$('#doc .dsec').find(e => e.textContent.includes($t('방법')))?.scrollIntoView({ block: 'center' }), 200) }, { t: $t('프로토콜 이름을 누르면 방법을 다시 볼 수 있습니다.'), at: '#doc .pn' }] }, refs($t('연습 실험'))] },

    { k: 'case', ic: 'scope', on: k => clinOf(k) && !flowOf(k) && !labOf(k), l: [
      { k: 'rec', t: $t('케이스 적기'), make: k => sheet(k, { doc: 1, blanks: [] }, ''), steps: [
        { t: $t('제목을 적으세요.'), at: '.dtitle', ok: () => !!V.it.bib?.title && !$('.dtitle').matches(':focus') }, { t: $t('정보 한 가지를 눌러 고르거나 새로 적으세요. 같은 것끼리 나중에 모아 봅니다.'), at: first('.pick', '#doc .dprops .pval'), ok: () => propsOf(V.it).some(([k]) => ptext(V.it, k)) },
        { t: $t('아래 칸에 배운 점이나 과정을 적으세요.'), at: '#doc .dsec .bkl', ok: () => Object.values(V.it.f || {}).some(v => Blocks.plain(v).trim()) }] }, refs($t('연습 케이스')),
      { k: 'tube', t: $t('유튜브 수술 영상 넣기'), make: k => sheet(k, {}, $t('연습 케이스')), steps: [
        { t: $t('‘넣기’에서 ‘유튜브·붙여넣기’를 누르세요.'), at: first(item($t('유튜브·붙여넣기')), '#gput'), ok: () => !!$('#pbx') }, { t: $t('‘예시 영상으로 하기’를 누르세요. 유튜브의 ‘공유’에서 복사한 주소를 붙여넣어도 됩니다.'), at: ex, ok: () => V.all('i').some(x => x.o.k === 'y') },
        { t: $t('▶를 누르면 노트 안에서 재생됩니다. 옆에 과정을 적으면서 볼 수 있습니다.') }] }] },

    { k: 'cat', ic: 'folder', on: () => true, name: $t('나만의 카테고리'), l: [
      { k: 'new', t: $t('카테고리 만들기'), home: 'all', any: 1, steps: [
        { t: $t('‘설정’에서 ‘카테고리 편집’을 누르세요.'), at: first(item($t('카테고리 편집')), '#bmore'), ok: () => !!top()?.querySelector('.crow') }, { t: $t('‘새 카테고리 만들기’를 누르세요.'), at: press($t('새 카테고리 만들기')), ok: () => !!top()?.querySelector('#catname') },
        { t: $t('비슷한 틀을 고르고 이름을 적으세요. 칸은 나중에 바꿀 수 있습니다.'), at: '#catname', ok: () => !!$('#catname')?.value.trim() && !$('#catname').matches(':focus') },
        { t: $t('이 정보에 프로젝트나 과를 두면, 홈 위에서 그것별로 나눠 볼 수 있습니다.'), b: () => $('.cpn', top())?.scrollIntoView({ block: 'center' }), at: () => $('.cpn', top()) }, { t: $t('‘만들기’를 누르세요. 아래 메뉴에 새 카테고리가 생깁니다.'), at: press($t('만들기')), ok: () => !!kid(i => i.kind === 'cat') }] }] },
  ];
  const kindOf = G => typeof G.on === 'string' ? shown().includes(G.on) && G.on : G.k === 'cat' ? 'all' : shown().find(G.on), name = G => G.name || (G.k === 'flow' ? shown().filter(flowOf).map(k => TYPES[k].name).join(' · ') : SPACES[kindOf(G)].name);
  const id = (G, T) => G.k + '.' + T.k, did = k => Store.settings().tour?.[k], done = k => { const s = Store.settings(); Store.putItem({ ...s, tour: { ...s.tour, [k]: today() } }); };

  // ───────── 사용법 창: 카테고리 하나를 누르면 바로 따라 하기가 시작된다. 수업을 늘어놓지 않고, 안 해 본 것부터 차례로 이어진다. 바로 찾으려면 찾기에 적는다
  function show() {
    stop(); const Gs = LIST.filter(kindOf), out = h('div', { class: 'tfind' }), go = k => { m.done(); start(k); };
    const q = h('input', { type: 'search', placeholder: $t('사용법 찾기 (예: 목차)'), 'aria-label': $t('사용법 찾기 (예: 목차)'), oninput: () => draw() });
    const draw = () => {
      const v = q.value.trim().toLowerCase(), hit = (...t) => t.join(' ').toLowerCase().includes(v);
      if (!v) return fill(out, h('div', { class: 'tgrid' }, Gs.map(G => { const n = G.l.filter(T => did(id(G, T))).length, all = n === G.l.length; return h('button', { type: 'button', class: 'tgo' + (all ? ' did' : ''), onclick: () => go(id(G, G.l.find(T => !did(id(G, T))) || G.l[0])) }, icon(G.k === 'cat' ? G.ic : SPACES[kindOf(G)].ic), h('b', {}, name(G)), h('small', {}, all ? $t('완료') : n ? `${n}/${G.l.length}` : '')); })));
      const A = Gs.flatMap(G => G.l.filter(T => hit(name(G), T.t, ...T.steps.map(s => s.t))).map(T => h('button', { type: 'button', class: 'orow', onclick: () => go(id(G, T)) }, h('span', {}, h('b', {}, T.t), h('small', {}, name(G))), icon('chev')))), B = App.tips().filter(t => hit(...t)).map(([a, b]) => h('details', { class: 'tip1' }, h('summary', {}, a), h('p', {}, b)));
      fill(out, A, B, !A.length && !B.length && h('p', { class: 'dim' }, $t('맞는 사용법이 없습니다.')));
    };
    draw(); const m = modal($t('사용법'), h('div', { class: 'tours' }, q, out));
  }

  async function start(key, keep) {
    stop(); const G = LIST.find(G => key.startsWith(G.k + '.')), T = G.l.find(T => id(G, T) === key), k = kindOf(G), me = { G, T, i: -1, own: new Set(keep), steps: T.steps.filter(s => !s.if || s.if()) }; Floats.closeAll(); closeMenu();
    if (T.home && V.it) { $('#bback').click(); for (let i = 0; V.it && i < 40; i++) await sleep(50); } now = me; const it = await T.make?.(k); if (now !== me) return;
    if (T.home) Lib.select(T.home === 'all' ? shown().length > 1 ? 'all' : shown()[0] : k); else { await App.open(it); if (now !== me || V.it !== it) return stop(); }
    me.it = it; if (!T.home) { if (T.text && V.pages[0]) V.add(V.pages[0], { t: 't', x: 60, y: 60, w: 380, h: 60, v: T.text, c: PENS[0], s: 16 }, false); if (V.tool !== 'hand') App.tool('hand'); if (V.pages[0] && !it.doc) V.goto({ p: V.pages[0].key, y: 0 }, false, true); V.undoS = []; V.redoS = []; }
    me.ring = h('div', { class: 'tring', hidden: true }); me.card = h('section', { class: 'tcard', role: 'status', 'aria-label': $t('사용법') }); step(); me.t = setInterval(beat, 160);
  }
  function step() {
    const me = now, S = me.steps; if (++me.i >= S.length) return finish(); const s = S[me.i]; me.good = 0; try { me.b = s.b?.(); } catch (e) { console.warn(e); }
    fill(me.card, me.T.pro && h('button', { type: 'button', class: 'tpro', onclick: () => Pro.open(me.T.pro) }, $t('유료 기능')), h('div', { class: 'tch' }, me.G.l.length > 1 && h('button', { type: 'button', class: 'ib tiny tpv', 'aria-label': $t('이전 사용법'), disabled: !near(-1), onclick: () => turn(-1) }, icon('chev')), h('b', {}, me.T.t), me.G.l.length > 1 && h('button', { type: 'button', class: 'ib tiny', 'aria-label': $t('다음 사용법'), disabled: !near(1), onclick: () => turn(1) }, icon('chev')), ibtn($t('그만하기'), 'x', quit, 'tiny')), h('div', { class: 'tbar' }, h('small', {}, `${me.i + 1}/${S.length}`), h('i', {}, h('i', { style: `width:${me.i / S.length * 100}%` }))), h('p', {}, s.t), s.ok ? h('button', { type: 'button', class: 'txt', onclick: step }, $t('건너뛰기')) : btn($t('다음'), step, 'primary small tnx')); beat();
  }
  function beat() {
    const me = now; if (!me?.card) return; if (!me.T.any && (me.T.home ? !!V.it : V.it !== me.it)) return stop(); const host = top() || document.body; if (me.card.parentNode !== host) host.append(me.ring, me.card);
    const s = me.steps[me.i]; let e = null, ok = false; if (s) { try { const q = typeof s.at === 'function' ? s.at() : s.at && $(s.at); e = q && q.isConnected && q.getClientRects().length ? q : null; ok = s.ok?.(me.b); } catch { /* 화면이 바뀌는 중 */ } }
    const r = e?.getBoundingClientRect(); me.ring.hidden = !r || me.good; if (r) Object.assign(me.ring.style, { left: r.left - 5 + 'px', top: r.top - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px' });
    me.card.classList.toggle('up', !!r && r.top + r.height / 2 > innerHeight * .55 && r.height < innerHeight * .5); if (ok && !me.good) { me.good = 1; me.card.classList.add('good'); setTimeout(() => { if (now === me) { me.card.classList.remove('good'); step(); } }, 650); }
  }
  const near = d => { const l = now.G.l; return l[l.indexOf(now.T) + d]; }, left = me => [...me.own].filter(k => Store.items.get(k) && !Store.items.get(k).del);
  function finish() { const me = now, T = near(1); done(id(me.G, me.T)); if (!T) { me.full = 1; return end($t('완료')); } me.i = me.steps.length; fill(me.card, h('p', {}, h('b', {}, $t('완료'))), h('small', { class: 'tnext' }, $t('다음: {0}', T.t)), h('div', { class: 'link' }, btn($t('그만하기'), quit), btn($t('다음'), () => turn(1), 'primary'))); }
  const quit = () => left(now).length ? end($t('여기까지 할까요?')) : stop();
  function end(t) { const me = now; me.i = me.steps.length; fill(me.card, h('p', {}, h('b', {}, t)), h('div', { class: 'link' }, left(me).length ? [btn($t('연습한 것 지우기'), () => leave(true)), btn($t('남겨 두기'), () => leave(), 'primary')] : btn($t('닫기'), () => leave(true), 'primary'))); }
  const stop = () => { const me = now; now = null; if (me) { clearInterval(me.t); me.ring?.remove(); me.card?.remove(); Cal.draw(); } };
  const tidy = async l => { closeMenu(); Floats.closeAll(); $$('dialog').reverse().forEach(d => d.done?.()); if (V.it) { $('#bback').click(); for (let i = 0; V.it && i < 40; i++) await sleep(50); } for (const k of l) await Store.removeItem(k); Lib.render(); };
  /** 앞뒤 수업으로 넘어간다. 앱이 만든 연습 노트는 치우고, 스스로 만든 것은 끝에서 지울지 묻는다 */
  async function turn(d) { const me = now, T = near(d), l = left(me), mine = k => !Store.items.get(k).sample; stop(); const keep = l.filter(mine); await tidy(l.filter(k => !mine(k))); await start(id(me.G, T), keep); }
  /** 연습하면서 새로 생긴 것(노트, 기록, 단어, 곡, 콘티)을 지운다. 끝까지 했으면 사용법 창으로 돌아간다 */
  async function leave(wipe) { const me = now; stop(); if (!wipe) return; await tidy(left(me)); if (me.full) show(); }
  /** 연습하는 동안 처음 저장되는 것을 저장소가 알려 준다 */
  const own = it => { if (now && it.kind && it.kind !== 'settings' && !it.del) now.own.add(it.id); };
  return { open: () => show(), start, own, list: () => LIST.filter(kindOf).flatMap(G => G.l.map(T => id(G, T))), stop, get on() { return !!now; }, get step() { return now?.i ?? -1; } };
})();
