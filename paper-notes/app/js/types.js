'use strict';
// 쓰임새(SPACES)로 화면을 나누고, 자료 종류(TYPES)마다 칸과 도구를 정한다.
// 기본 종류는 여기에 있고, 사용자가 만든 카테고리(cats.js)는 저장소에서 읽어 같은 모양으로 보여 준다.
const RD = ['안 읽음', '읽는 중', '다 읽음', '다시 볼 것'];
const BASE_T = {
  paper: { name: $t('논문'), st: RD, ml: 0, mr: 300, paper: 'line', cite: 1, tabs: ['info', 'memo', 'word', 'toc', 'ref', 'ai'], bib: ['title', 'authors', 'year', 'journal', 'volume', 'issue', 'pages', 'doi', 'pmid'],
    f: [['motive', $t('학습동기'), $t('이 논문을 읽는 이유, 이 연구가 시작된 까닭')], ['summary', $t('핵심 요약'), $t('무엇을 물었고 무엇을 알아냈는지')], ['method', $t('연구방법'), $t('시료, 설계, 분석 방법')], ['mine', $t('내 연구와 이어지는 점'), $t('가져다 쓸 방법, 비교할 결과, 반박할 점')]] },
  book: { name: $t('전공서적'), st: RD, ml: 0, mr: 260, paper: 'line', cite: 1, tabs: ['info', 'memo', 'word', 'toc', 'ai'], bib: ['title', 'authors', 'year', 'edition', 'publisher'],
    f: [['unit', $t('단원 정리'), $t('단원마다 핵심 내용')], ['terms', $t('중요 개념'), $t('용어와 뜻')], ['unsure', $t('아직 모르는 것'), $t('다시 찾아볼 내용')]] },
  note: { name: $t('학습노트'), st: ['정리 전', '정리 중', '정리 끝', '복습할 것'], ml: 0, mr: 200, paper: 'line', tabs: ['info', 'memo', 'word', 'toc', 'ai'], bib: ['title', 'subject', 'date'],
    f: [['summary', $t('핵심 정리'), ''], ['body', $t('본문'), ''], ['question', $t('질문'), $t('수업이나 공부 중 생긴 질문')]] },
  sem: { name: $t('세미나·학회'), st: ['정리 전', '정리 중', '정리 끝', '다시 볼 것'], ml: 0, mr: 200, paper: 'line', tabs: ['info', 'memo', 'word', 'toc', 'ai'], bib: ['title', 'date'], p: [['spk', $t('발표자'), []], ['host', $t('학회·모임'), []]],
    f: [['core', $t('핵심 내용'), '', 'li'], ['question', $t('질문'), $t('물어볼 것, 나온 질문과 답')], ['mine', $t('내 연구에 쓸 점'), ''], ['find', $t('찾아볼 논문'), '', 'todo']] },
  etc: { name: $t('기타 자료'), st: RD, ml: 0, mr: 220, paper: 'line', tabs: ['info', 'memo', 'word', 'toc', 'ai'], bib: ['title', 'authors', 'date'], f: [['summary', $t('메모'), '']] },
  exam: { name: $t('기출문제'), st: ['안 풂', '푸는 중', '다 풂', '다시 풀 것'], ml: 0, mr: 0, paper: 'line', tabs: ['info', 'memo', 'word'], bib: ['title'],
    f: [['wrong', $t('오답 정리'), $t('틀린 까닭과 다시 볼 개념')]] },
  wrong: { name: $t('오답노트'), st: ['정리 전', '정리 중', '정리 끝', '복습할 것'], ml: 0, mr: 0, paper: 'none', tabs: ['info', 'memo', 'toc'], bib: ['title'], f: [['summary', $t('핵심 정리'), '']] },
  score: { name: $t('악보'), st: ['연습 전', '연습 중', '완성'], ml: 0, mr: 0, paper: 'staff', turn: 1, hide: ['text', 'fold'], tabs: ['info', 'memo'], bib: ['title', 'authors'],
    f: [['spots', $t('연습할 곳'), $t('마디 번호와 주의할 점')]] },
};
const BASE_S = {
  all: { name: $t('전체'), ic: 'home' },
  paper: { name: $t('논문'), ic: 'file', kinds: ['paper'] },
  study: { name: $t('공부'), ic: 'book', kinds: ['book', 'note', 'sem', 'etc'] },
  exam: { name: $t('기출'), ic: 'omr', kinds: ['exam', 'wrong'] },
  score: { name: $t('악보'), ic: 'music', kinds: ['score'] },
};
// 홈 화면에서 숨긴 쓰임새. 자료는 그대로 있고 서재에서만 보이지 않는다
const catOf = k => { const c = typeof k === 'string' ? Store.items.get(k) : null; return c?.kind === 'cat' ? c : null; }, made = new WeakMap();
const cats = () => [...Store.items.values()].filter(c => c.kind === 'cat' && !c.del && !c.off).sort((a, b) => a.at - b.at);
// 회의록과 업무일지는 칸을 나누지 않고 한 흐름으로 적는다(doc.js의 FLOW). 예전 틀의 칸이 다 있으면 흐름 칸 하나로 바꿔 보여 준다
const OLDF = { meet: ['안건', '나눈 이야기', '정한 것', '할 일'], work: ['한 일', '문제와 해결', '다음 할 일'] }, isFlow = s => s === 'meet' || s === 'work';
function catF(c) { const f = c?.f || []; if (f.some(x => isFlow(x[2]))) return f; for (const [m, l] of Object.entries(OLDF)) if (l.every(n => f.some(x => x[1] === n))) return [...(m === 'work' ? [['wtd', $t('오늘 할 일'), 'todo']] : []), ['flow', m === 'meet' ? $t('회의 흐름') : $t('업무 흐름'), m], ...f.filter(x => !l.includes(x[1]))]; return f; }
const flowOf = k => { const c = catOf(k); return c ? catF(c).find(x => isFlow(x[2])) : undefined; };
/** 예전 칸에 적어 둔 글을 흐름 칸으로 옮긴다. 원래 글은 f0에 남겨 둔다 */
function adopt(i) {
  const c = catOf(i.kind), t = !i.pt && flowOf(i.kind); if (!t || !i.f || i.f[t[0]]) return false; const nm = { ...c.fn, ...Object.fromEntries(c.f.map(x => [x[0], x[1]])) }, was = {}, get = n => { const k = Object.keys(i.f).find(k => nm[k] === n && i.f[k]); if (!k) return []; was[k] = i.f[k]; return Blocks.parse(i.f[k]).filter(b => b.v.trim() || b.t === 'pic'); }, as = (l, t) => l.map(b => ({ ...b, t: b.t === 'pic' ? 'pic' : t, n: 0 })), l = OLDF[t[2]].map(get); if (!l.some(x => x.length)) return false;
  const body = t[2] === 'meet' ? [...l[1], ...as(l[2], 'dec'), ...as(l[3], 'todo')] : [...l[0], ...as(l[1], 'ask'), ...as(l[2], 'todo')], flat = body.map(b => b.t === 'h' || b.t === 'h2' || b.t === 'h3' ? { ...b, t: 'p' } : b), head = v => ({ t: 'h2', n: 0, v });
  const ag = t[2] === 'meet' ? l[0] : []; i.f = { ...Object.fromEntries(Object.entries(i.f).filter(([k]) => !(k in was))), [t[0]]: Blocks.text(ag.length > 1 ? [...ag.map(b => ({ ...head(b.v), ...(b.d && { d: b.d }) })), ...(flat.length ? [head($t('나눈 이야기')), ...flat] : [])] : [{ ...head(ag[0]?.v || ''), ...(ag[0]?.d && { d: ag[0].d }) }, ...flat]) }; i.f0 = { ...i.f0, ...was }; Store.putItem(i); return true;
}
function catType(k) { const c = catOf(k); if (!c) return BASE_T.etc; if (!made.has(c)) made.set(c, { name: c.name, st: ['시작 전', '하는 중', '끝남'], ml: 0, mr: 220, paper: 'line', tabs: BASE_T.etc.tabs, bib: ['title', 'date'], p: c.p || [], f: catF(c).map(([k, n, s]) => [k, n, '', s]) }); return made.get(c); }
// 모르는 종류(아직 덜 받아 온 카테고리 등)는 기타 자료로 보여 준다
const TYPES = new Proxy(BASE_T, { get: (o, k) => Object.hasOwn(o, k) ? o[k] : catType(k) });
const SPACES = new Proxy(BASE_S, { get: (o, k) => { if (Object.hasOwn(o, k)) return o[k]; const c = catOf(k); return c && !c.off && !c.del ? { name: c.name, ic: c.ic, kinds: [k] } : undefined; } });
const parts = () => [...Object.keys(BASE_S).filter(s => s !== 'all'), ...cats().map(c => c.id)], kinds = () => [...Object.keys(BASE_T).filter(k => k !== 'wrong'), ...cats().map(c => c.id)];
const shown = () => { const off = Store.settings().hide || [], all = parts(), on = all.filter(s => !off.includes(s)); return on.length ? on : all; };
const kindsOf = s => s === 'all' ? shown().flatMap(x => SPACES[x].kinds) : SPACES[s].kinds;
// 메모 글자 크기(종이 위 포인트). 논문 본문이 보통 9~10.5pt라 그보다 조금 작게 둔다
const MEMO = { s: 6.5, m: 8, l: 10 }, memoPt = () => MEMO[Store.settings().memo] || MEMO.m;
const spaceOf = k => Object.keys(BASE_S).find(s => s !== 'all' && BASE_S[s].kinds.includes(k)) || (SPACES[k] ? k : 'study');
function setKind(it, k) { it.kind = k; if (!TYPES[k].st.includes(it.st)) it.st = TYPES[k].st[0]; it.turn = TYPES[k].turn || 0; if (k === 'exam') it.ex ||= { c: 5 }; Store.putItem(it); }
// 정리 칸: 지금 종류의 칸에, 다른 종류일 때 적어 둔 글이 있으면 뒤에 붙인다
// 실험에는 자주 쓰는 방법(프로토콜)을 함께 둔다. 같은 카테고리의 자료이고 pt가 붙는다. proto.js 참고
const PROTO_F = [['pm', $t('재료·시약'), '', 'todo'], ['ps', $t('방법'), '', 'num'], ['pc', $t('주의할 점'), '', 'li'], ['pv', $t('이번 버전에서 바뀐 점'), '']];
const labOf = k => { const c = catOf(k); return !!c && (/실험|연구|experiment|research|\blab\b|実験|研究|实验|實驗/i.test([c.name, ...(c.f || []).map(x => x[1])].map(canon).join()) || c.ic === 'flask'); }, isPt = i => !!i?.pt && labOf(i.kind);
const fieldName = k => [...Object.values(BASE_T).flatMap(t => t.f), ...PROTO_F, ...CASE_F].find(x => x[0] === k)?.[1] || [...Store.items.values()].find(c => c.kind === 'cat' && c.fn?.[k])?.fn[k] || { flow: $t('흐름'), wtd: $t('오늘 할 일') }[k] || $t('메모');
const fieldsOf = i => { const f = isPt(i) ? PROTO_F : TYPES[i.kind].f; return [...f, ...Object.keys(i.f || {}).filter(k => i.f[k] && !f.some(x => x[0] === k)).map(k => [k, fieldName(k), ''])]; };
// 과·교수처럼 값을 골라 넣는 정보. 자료의 p에 들어간다
// 모양은 세 가지다: 하나 고르기(''), 여러 개 고르기('m'), 숫자('n')
const propsOf = i => { const p = TYPES[i.kind].p || []; return isPt(i) ? p.filter(x => /종류|프로젝트|type|project|種類|プロジェクト|类型|類型|项目|專案/i.test(canon(x[1]))) : p; };
const pvals = (i, k) => [i.p?.[k] ?? ''].flat().filter(v => v !== ''), ptext = (i, k) => pvals(i, k).join(', ');
const TABS = { info: $t('정리'), quote: $t('옮길 문장'), word: $t('단어'), ref: $t('참고문헌'), memo: $t('메모'), ai: $t('번역·요약'), toc: $t('목차') };
const BIBN = { title: $t('제목'), authors: $t('저자'), year: $t('연도'), journal: $t('학술지'), volume: $t('권'), issue: $t('호'), pages: $t('쪽'), doi: 'DOI', pmid: 'PMID', edition: $t('판'), publisher: $t('출판사'), key: $t('조성'), subject: $t('과목'), date: $t('날짜') };
/** 쪽 편집에서 지운 쪽의 필기인지. k는 저장소의 이름 'a~쪽~번호'다 */
const isCut = (i, k) => !!i.cut?.includes(k.split('~')[1]);
const titleOf = i => i.bib?.title || i.title || $t('제목 없음');
const byOf = i => i.kind === 'paper' || i.kind === 'book' ? Bib.byline(i.bib) : (i.bib?.authors || []).join(', ');
function newItem(kind, bib = {}) {
  const T = TYPES[kind], my = pref.get('paper.' + kind, {}); // 마지막에 고른 노트 모양을 새 자료에도 쓴다
  return { id: uid(), kind, at: Date.now(), st: T.st[0], topics: [], f: {}, bib: { ...Bib.blank(), ...bib }, ml: T.ml, mr: T.mr, paper: my.paper || T.paper, gap: my.gap || 1, ...(my.pc && { pc: my.pc }), turn: T.turn || 0, first: kind === 'paper' ? firstPage(bib.pages) : '' };
}
const firstPage = p => (String(p || '').match(/^(\d{1,6})\s*[-–]/) || ['', ''])[1];
function setTopics(it, list) { it.topics = [...new Set(list.map(s => s.trim()).filter(Boolean))]; Store.putItem(it); }
const allTopics = () => [...new Set([...Store.settings().topics || [], ...Store.live().flatMap(i => i.topics || [])])].sort((a, b) => a.localeCompare(b, LOC));
