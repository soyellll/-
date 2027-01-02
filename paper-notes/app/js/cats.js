'use strict';
// 카테고리: 켜고 끄기, 새로 만들기, 고치기, 지우기, 자료 옮기기.
// 만든 카테고리 하나가 저장소의 물건 하나(kind: 'cat')다. 자료의 kind에는 그 id가 들어간다.
const Cats = (() => {
  const FORMS = [[$t('내용'), $t('직접 만들기'), 'folder', [[$t('내용')]], []],
    [$t('실험'), $t('실험'), 'flask', [[$t('목적')], [$t('재료·시약'), 'todo'], [$t('방법'), 'num'], [$t('결과')], [$t('고찰과 다음 할 일')]], [[$t('실험 종류'), $t('DNA 추출, PCR, qPCR, 전기영동, 시퀀싱, NGS 라이브러리, 세포 배양, 단백질 분석, 데이터 분석'), 'm'], [$t('프로젝트')], [$t('시료'), '', 'm'], [$t('결과 판정'), $t('성공, 부분 성공, 실패, 다시 할 것')], [$t('걸린 시간(분)'), '', 'n']]],
    [$t('임상'), $t('임상'), 'clip', [[$t('개요'), '', $t('수술·시술명')], [$t('준비'), 'todo'], [$t('과정'), 'num'], [$t('소견·결과'), '', $t('소견')], [$t('배운 점')], [$t('다음에 주의할 점'), 'li']], [[$t('종류'), $t('수술·시술, 진료, 병동·간호, 검사, 실습·참관, 컨퍼런스')], [$t('과'), $t('간담췌외과, 위장관외과, 대장항문외과, 유방·갑상선외과, 흉부외과, 혈관외과, 신경외과, 정형외과, 성형외과, 산부인과, 비뇨의학과, 이비인후과, 안과, 내과, 신경과, 소아청소년과, 응급의학과, 마취통증의학과')], [$t('수술·검사명'), '', 'm'], [$t('진단명'), '', 'm'], [$t('내 역할'), $t('집도, 제1조수, 제2조수, 스크럽, 순회, 주치의, 담당 간호, 참관')], [$t('나이대·성별'), $t('소아, 10대, 20대, 30대, 40대, 50대, 60대, 70대, 80대 이상, 남, 여'), 'm'], [$t('교수')], [$t('걸린 시간(분)'), '', 'n']]],
    [$t('업무일지'), $t('업무일지'), 'case', [[$t('오늘 할 일'), 'todo'], [$t('업무 흐름'), 'work']], [[$t('프로젝트')], [$t('일 종류'), $t('회의, 문서, 분석, 연락, 교육'), 'm']]],
    [$t('회의록'), $t('회의록'), 'people', [[$t('회의 흐름'), 'meet'], [$t('다음 회의')]], [[$t('참석자'), '', 'm'], [$t('회의 종류')], [$t('프로젝트')]]]];
  const HOW = [['', $t('하나')], ['m', $t('여러 개')], ['n', $t('숫자')]], IS = [null, /실험|연구|experiment|research|\blab\b|実験|研究|实验|實驗/i, CLIN, /업무|work ?log|業務|日報|工作/i, /회의|meeting|minutes|会議|議事|会议|會議/i], is = (a, b) => canon(a) === canon(b);
  // 이미 만든 카테고리에 틀의 고르는 칸이 빠져 있으면 알려 준다: [틀 번호, 빠진 칸 이름들]
  const lack = c => { if (!c || c.nop) return null; const i = FORMS.findIndex((x, i) => i && (IS[i].test(canon(c.name)) || x[3].length > 2 && x[3].filter(([n, , was]) => catF(c).some(y => is(y[1], n) || was && is(y[1], was))).length > x[3].length / 2)); if (i < 1) return null; const l = FORMS[i][4].map(x => x[0]).filter(n => !(c.p || []).some(x => is(x[1], n))); return l.length ? [i, l] : null; };
  const START = [['', $t('글')], ['todo', $t('체크리스트')], ['num', $t('번호')], ['li', $t('글머리')], ['meet', $t('회의 흐름')], ['work', $t('업무 흐름')]], split = s => [...new Set(String(s || '').split(/[,、，\n]/).map(x => x.trim()).filter(Boolean))];
  const PICK = 'folder flask dna scope pill syringe steth pulse drop tooth clip case cal pen book bulb code calc mic camera globe chat people church music leaf paw plane pin cup cook cart coin gym trophy mark flag key sun palette build law heart star'.split(' ');
  // 예전 이름(실험노트, 임상노트)으로 만든 카테고리는 지금 이름으로 한 번만 바꾼다. 그 뒤에 스스로 지은 이름은 건드리지 않는다
  const OLD = new Map([['실험노트', '실험'], ['임상노트', '임상']].flatMap(([a, b]) => [[a, b], ...SAY[a].map((v, i) => [v, SAY[b][i]])]));
  const tidy = () => cats().forEach(c => { const n = !c.nn && OLD.get(c.name); if (n && !cats().some(x => x !== c && x.name === n)) Store.putItem({ ...c, name: n, nn: 1 }); });
  const count = s => Store.live().filter(i => spaceOf(i.kind) === s).length;
  const chips = (a, cur, f, label) => h('div', { class: 'chips', role: 'group', 'aria-label': label }, a.map(([v, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': v === cur, onclick: () => f(v) }, n)));
  // 고를 것이 많으면 한 줄에 넣지 않고 여러 줄로 놓는다
  const choose = (a, cur, f, label) => a.length > 4 ? chips(a, cur, f, label) : segs(a, cur, f, label);

  function settings() {
    const box = h('div', { class: 'cats' }), draw = () => { const on = shown(); fill(box,
      h('p', { class: 'dim' }, $t('켜 둔 것만 홈 화면에 보입니다. 꺼도 자료와 필기는 지워지지 않습니다.')),
      parts().map(s => { const y = on.includes(s), n = count(s); return h('div', { class: 'crow' }, toggle(SPACES[s].name, y, () => { if (!y && !Pro.ok('home', on.length)) return Pro.open('home', draw); Store.putItem({ ...Store.settings(), hide: parts().filter(x => x === s ? y : !on.includes(x)) }); draw(); Lib.render(); }, $t('자료 {0}개{1}', n, y ? '' : $t(' · 숨김')), y && on.length === 1), BASE_S[s] ? h('i') : ibtn($t('{0} 고치기', SPACES[s].name), 'pen', () => edit(Store.items.get(s), draw), 'tiny')); }),
      h('div', { class: 'link' }, btn($t('새 카테고리 만들기'), () => edit(null, () => m.done()), 'primary'))); };
    const m = modal($t('카테고리 편집'), box); draw();
  }

  function edit(c, after, start) {
    if (!c && !Pro.ok('cat', cats().length)) return Pro.open('cat', () => edit(null, after, start));
    let name = c?.name || '', ic = c?.ic || 'folder', f = c ? catF(c).map(x => [...x]) : [[uid(), $t('내용'), '']], ps = (c?.p || []).map(([k, n, o, w]) => [k, n, (o || []).join(', '), w || '']), form = c ? -1 : 0; const box = h('div', { class: 'cats' });
    const row = x => h('div', { class: 'inline' }, h('input', { class: 'cf', value: x[1], maxLength: LANG === 'en' ? 30 : 20, placeholder: $t('칸 이름'), 'aria-label': $t('칸 이름'), oninput: e => { x[1] = e.target.value; } }), h('select', { 'aria-label': $t('쓰는 모양'), onchange: e => { x[2] = e.target.value; } }, START.map(([v, n]) => h('option', { value: v, selected: v === (x[2] || '') }, n))), ibtn($t('칸 빼기'), 'x', () => { f = f.filter(y => y !== x); draw(); }, 'tiny'));
    const prow = x => h('div', { class: 'inline' }, h('input', { class: 'cpn', value: x[1], maxLength: LANG === 'en' ? 24 : 12, placeholder: $t('예: 교수'), 'aria-label': $t('정보 이름'), oninput: e => { x[1] = e.target.value; } }), h('input', { class: 'co', value: x[2], disabled: x[3] === 'n', placeholder: x[3] === 'n' ? $t('숫자를 적습니다') : $t('고를 값 (쉼표로 구분, 비워도 됩니다)'), 'aria-label': $t('{0}에서 고를 값', x[1] || $t('정보')), oninput: e => { x[2] = e.target.value; } }), h('select', { 'aria-label': $t('{0} 고르는 방법', x[1] || $t('정보')), onchange: e => { x[3] = e.target.value; draw(); } }, HOW.map(([v, n]) => h('option', { value: v, selected: v === (x[3] || '') }, n))), ibtn($t('정보 빼기'), 'x', () => { ps = ps.filter(y => y !== x); draw(); }, 'tiny'));
    // 틀을 입힌다. 고칠 때는 이름이 같은 칸을 이어 써서 적어 둔 글이 그대로 남는다
    const wear = i => { const [n, , icn, fs, pp] = FORMS[i], old = c ? catF(c) : [], hit = new Set(); form = i; f = fs.map(([t, s, was]) => { const o = old.find(x => is(x[1], t) || was && is(x[1], was)); if (o) hit.add(o[0]); return [o ? o[0] : uid(), t, s || '']; }); if (c) f.push(...old.filter(x => !hit.has(x[0])).map(x => [...x])); const own = ps.filter(x => x[1].trim() && !pp.some(y => is(y[0], x[1]))); ps = pp.map(([t, o, how]) => { const w = (c?.p || []).find(x => is(x[1], t)); return [w ? w[0] : uid(), t, split([...(w?.[2] || []), o].join(',')).join(', '), w ? w[3] || '' : how || '']; }); if (c) ps.push(...own); if (!c || IS[2].test(name) && i === 2) nm.value = name = i ? n : ''; ic = icn; draw(); };
    const nm = h('input', { id: 'catname', value: name, maxLength: LANG === 'en' ? 18 : 10, placeholder: $t('예: 실험'), 'aria-label': $t('이름'), oninput: e => { name = e.target.value; } });
    const draw = () => fill(box, [h('h3', {}, c ? $t('틀 바꾸기') : $t('어떤 기록인가요?')), chips(FORMS.map((x, i) => [i, x[1]]).slice(c ? 1 : 0), form, wear, $t('틀'))],
      h('h3', { class: 'lab' }, $t('이름')), nm, h('h3', { class: 'lab' }, $t('아이콘')), h('div', { class: 'icons', role: 'group', 'aria-label': $t('아이콘') }, PICK.map((k, i) => h('button', { type: 'button', 'aria-label': $t('아이콘 {0}', i + 1), 'aria-pressed': k === ic, onclick: () => { ic = k; draw(); } }, icon(k)))),
      h('h3', { class: 'lab' }, $t('정리 칸에 적을 것')), f.map(row), btn($t('칸 더하기'), () => { f.push([uid(), '', '']); draw(); $$('.cf', box).at(-1).focus(); }), h('h3', { class: 'lab' }, $t('골라 넣을 정보. 자주 쓰는 답을 미리 적어 두고 고릅니다')), ps.map(prow), btn($t('정보 더하기'), () => { ps.push([uid(), '', '', '']); draw(); $$('.cpn', box).at(-1).focus(); }), form === 2 && h('p', { class: 'dim' }, $t('환자 이름, 등록번호처럼 누구인지 알 수 있는 내용은 적지 마세요.')), h('p', { class: 'dim' }, $t('이름은 언제든 바꿀 수 있고, 칸을 빼도 이미 적은 글은 자료에 남습니다.'))); draw(); if (start) wear(start);
    const save = () => {
      name = name.trim(); f = f.map(([k, n, s]) => [k, n.trim(), s || '']).filter(x => x[1]); const p = ps.map(([k, n, o, w]) => [k, n.trim(), w === 'n' ? [] : split(o), ...(w ? [w] : [])]).filter(x => x[1]); if (!name) { toast($t('이름을 적어 주세요')); return nm.focus(); }
      if (parts().some(s => s !== c?.id && SPACES[s].name === name) || name === $t('전체')) { toast($t('같은 이름의 카테고리가 있습니다')); return nm.focus(); } if (!f.length) f = [[uid(), $t('내용'), '']];
      const id = c?.id || 'cat' + uid(), over = !c && !Pro.ok('home', shown().length); if (over) Store.putItem({ ...Store.settings(), hide: [...(Store.settings().hide || []), id] }); Store.putItem({ ...(c || { id, kind: 'cat', at: Date.now() }), name, ic, f, p, nn: 1, fn: { ...c?.fn, ...Object.fromEntries(c ? c.f : []), ...Object.fromEntries(f) } }); m.done(); after?.(); if (over) { Lib.render(); settings(); toast($t('‘{0}’ 카테고리를 만들었습니다. 홈 화면에 보이려면 다른 것을 끄고 켜세요.', name)); } else if (!c) { Lib.select(id); toast($t('‘{0}’ 카테고리를 만들었습니다', name)); } else Lib.render();
    };
    const m = modal(c ? $t('카테고리 고치기') : $t('새 카테고리'), box, [c && btn($t('지우기'), () => remove(c, () => { m.done(); after?.(); })), btn(c ? $t('저장') : $t('만들기'), save, 'primary')].filter(Boolean));
  }

  // 지워도 자료는 남긴다. 적은 글은 옮겨 간 곳의 정리 칸 아래에 그대로 보인다
  function remove(c, after) {
    const l = Store.live().filter(i => i.kind === c.id), to = kinds().filter(k => k !== c.id && shown().includes(spaceOf(k))); let k = to.includes('etc') ? 'etc' : to[0]; if (!k) k = 'etc'; const box = h('div');
    const draw = () => fill(box, h('p', {}, l.length ? $t('자료 {0}개는 지워지지 않습니다. 옮길 곳을 고르세요.', l.length) : $t('이 카테고리에는 자료가 없습니다.')), l.length > 0 && chips(to.map(x => [x, TYPES[x].name]), k, v => { k = v; draw(); }, $t('옮길 곳'))); draw();
    const m = modal($t('‘{0}’ 지우기', c.name), box, [btn($t('취소'), () => m.done()), btn($t('지우기'), () => { l.forEach(i => setKind(i, k)); Store.putItem({ ...c, off: 1 }); m.done(); after(); Lib.render(); toast($t('카테고리를 지웠습니다')); }, 'danger')]);
  }

  function move(a, after) {
    let k = a.every(i => i.kind === a[0].kind) ? a[0].kind : ''; const box = h('div'), draw = () => fill(box, chips(kinds().map(x => [x, TYPES[x].name]), k, v => { k = v; draw(); }, $t('카테고리'))); draw();
    const m = modal($t('카테고리 옮기기'), [box, h('p', { class: 'dim' }, $t('PDF, 필기, 적은 글은 그대로 옮겨집니다.'))], [btn($t('옮기기'), () => { if (!k) return; a.forEach(i => i.kind !== k && setKind(i, k)); m.done(); after?.(); toast($t('옮겼습니다')); }, 'primary')]);
  }
  return { tidy, settings, edit, lack, move, choose, chips };
})();
