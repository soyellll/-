'use strict';
// 케이스: 임상 카테고리의 기록 하나. 적는 칸은 어느 케이스나 같다(cats.js).
// 한때 케이스마다 칸을 고르던 때에 적은 글의 칸 이름. 적은 글이 있으면 정리 끝에 그대로 보인다
const CASE_F = [['cop', $t('수술 전 상태')], ['cpo', $t('수술 후 경과')], ['ccc', $t('주호소')], ['chx', $t('병력')], ['cex', $t('진찰·검사 소견')], ['cdx', $t('진단과 감별진단')], ['ctx', $t('치료와 경과')], ['cds', $t('고찰')], ['cas', $t('간호사정')], ['cnd', $t('간호진단')], ['cnp', $t('간호계획')], ['cnd2', $t('간호수행')], ['cne', $t('간호평가')], ['cpr', $t('준비')], ['cps', $t('과정')], ['cfi', $t('소견·결과')], ['cle', $t('배운 점')], ['cwa', $t('다음에 주의할 점')]];
const CLIN = /수술|시술|진료|간호|의료|임상|병원|케이스|증례|clinic|surg|medical|nurs|hospital|\bcases?\b|臨床|手術|診療|看護|医療|病院|症例|临床|手术|诊疗|护理|医疗|医院|病例|醫院|護理|醫療/i, clinOf = k => { const c = catOf(k); return !!c && !labOf(k) && !flowOf(k) && CLIN.test(canon(c.name)); };
const Case = (() => {
  // 가끔 쓰는 정보는 ‘정보 더 적기’ 안에 둔다. 적어 둔 것은 늘 보인다
  const REST = ['종류', '나이대·성별', '교수', '걸린 시간(분)'], wide = new Set();
  function props(i) { const l = propsOf(i); if (!clinOf(i.kind)) return [l, -1]; const a = l.filter(x => !REST.includes(canon(x[1])) || ptext(i, x[0])); return a.length === l.length ? [l, -1] : wide.has(i.id) ? [l, 0] : [a, l.length - a.length]; }
  const more = (i, n, after) => n < 0 ? null : h('div', { class: 'prow' }, h('span'), h('button', { type: 'button', class: 'pval none pmore', onclick: () => { n ? wide.add(i.id) : wide.delete(i.id); after(); } }, n ? $t('정보 더 적기 {0}개', n) : $t('줄여 보기')));
  /** 번호로 적는 칸(임상의 과정, 실험의 방법)에는 글을 붙여넣어 단계로 나누는 단추를 단다. 할 일 칸(준비, 재료·시약)에도 넣을 수 있다 */
  const cut = (i, start) => start === 'num' && !isPt(i) && (clinOf(i.kind) || labOf(i.kind)), cuts = (i, k) => { const l = TYPES[i.kind].f; return [...l.filter(x => x[0] === k), ...l.filter(x => x[3] === 'todo')]; };
  // 수술명이나 진단명이 같은 지난 케이스. 새로 시작하기 전에 그때 배운 점과 주의할 점을 먼저 본다
  function before(i) {
    if (!clinOf(i.kind)) return []; const ks = (TYPES[i.kind].p || []).filter(x => ['수술·검사명', '진단명'].includes(canon(x[1]))).map(x => x[0]), mine = ks.map(k => pvals(i, k).map(v => v.toLowerCase())), day = o => o.bib?.date || ''; if (!mine.flat().length) return [];
    return Store.live().filter(o => o.id !== i.id && o.kind === i.kind && ks.some((k, n) => pvals(o, k).some(v => mine[n].includes(v.toLowerCase())))).sort((a, b) => day(b).localeCompare(day(a)) || b.at - a.at).map(o => ({ o, l: fieldsOf(o).filter(([k, n]) => ['배운 점', '다음에 주의할 점'].includes(canon(n)) && o.f?.[k]).map(([k]) => o.f[k]) })).filter(x => x.l.length);
  }
  function past(i) {
    const l = before(i); return l.length ? h('section', { class: 'dsec cpast' }, h('h2', {}, $t('지난 케이스에서 배운 점')), h('div', { class: 'psides' }, l.slice(0, 3).map(({ o, l }) => h('div', { class: 'pside' }, h('button', { type: 'button', class: 'pt', onclick: () => App.open(o) }, titleOf(o), h('small', {}, o.bib?.date || '')), l.map(t => Blocks.view(t.replace(/^( *)- \[[ xX]?\] /gm, '$1- '))))))) : null;
  }
  return { props, more, cut, cuts, past, before };
})();
