'use strict';
// 언어. 문구는 코드에 한국어로 적고 $t()가 say.js의 표에서 지금 언어의 말로 바꾼다. 표에 없으면 한국어 그대로 나온다.
// 저장하는 값(진행 상태, 단어장 칸 이름 등)은 어느 언어에서나 한국어로 두고 보여 줄 때만 바꾼다. 사용자가 적은 글은 바꾸지 않는다.
//   {0} 자리에 값이 들어가고, {0s}는 그 수가 1이 아닐 때 붙는 영어의 s다.
const LANGS = { ko: ['한국어', 'ko', '한국어', 'ko'], en: ['English', 'en', '영어', 'en'], ja: ['日本語', 'ja', '일본어', 'ja'], hans: ['简体中文', 'zh-Hans', '중국어 간체', 'zh-CN'], hant: ['繁體中文', 'zh-Hant', '중국어 번체', 'zh-TW'] }; // [그 언어로 쓴 이름, 표준 부호, 한국어 이름, 구글 번역 부호]
const NAMES = { ko: '나의 노트', en: 'My Notes', ja: 'マイノート', hans: '我的笔记', hant: '我的筆記' };
/** 고른 언어들에서 처음으로 쓸 수 있는 것. 하나도 없으면 영어 */
const langFor = l => l.map(x => (x = String(x).toLowerCase(), x.startsWith('zh') ? (/hant|-tw|-hk|-mo/.test(x) ? 'hant' : 'hans') : x.slice(0, 2))).find(x => Object.hasOwn(LANGS, x)) || 'en';
/** 시스템 언어. 아이폰 앱에서는 홈 화면 이름을 고른 언어(appLang)를 그대로 쓴다 */
const SYSLANG = langFor(globalThis.appLang ? [globalThis.appLang] : globalThis.document && navigator.languages?.length ? navigator.languages : [globalThis.document ? navigator.language || 'ko' : 'ko']);
// 설정에서 고른 언어. 비어 있으면 시스템 언어를 따른다
const MYLANG = (() => { try { const v = JSON.parse(localStorage.getItem('yb.lang')); return Object.hasOwn(LANGS, v) ? v : ''; } catch { return ''; } })();
const LANG = MYLANG || SYSLANG, LOC = LANGS[LANG][1], APPNAME = NAMES[LANG];
const SAYI = ['en', 'ja', 'hans', 'hant'].indexOf(LANG);
function $t(k, ...a) {
  const s = SAYI >= 0 && Object.hasOwn(SAY, k) ? SAY[k][SAYI] : k;
  return a.length ? s.replace(/\{(\d)(s?)\}/g, (m, i, many) => many ? (+a[i] === 1 ? '' : 's') : a[i]) : s;
}
/** 날짜를 그 언어의 모양으로. d는 Date나 'YYYY-MM-DD' */
const dayName = (d, o = { month: 'long', day: 'numeric' }) => new Intl.DateTimeFormat(LOC, o).format(typeof d === 'string' ? new Date(...d.split('-').map((x, i) => +x - (i === 1))) : d);
/** 그림(PDF, 캡처)에 쓰는 글꼴. style.css의 body와 같은 차례 */
const FONT = { ja: '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI",sans-serif', hans: '-apple-system,"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif', hant: '-apple-system,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif' }[LANG] || '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
const MONTH = { year: 'numeric', month: 'long' };
/** 틀로 만든 칸의 이름을 어느 언어에서 만들었든 한국어 이름으로 되돌린다. 언어를 바꿔도 같은 칸인지 알아보는 데 쓴다 */
let same; const canon = n => { if (!same) { same = new Map(); for (const k of CANON) (SAY[k] || []).forEach(v => same.set(v, k)); } return same.get(n) || n; };
const CANON = ['실험노트', '목적', '재료·시약', '방법', '결과', '고찰과 다음 할 일', '실험 종류', '프로젝트', '시료', '결과 판정', '걸린 시간(분)', '실험', '임상', '임상노트', '개요', '수술·시술명', '준비', '과정', '소견·결과', '소견', '배운 점', '다음에 주의할 점', '종류', '과', '수술·검사명', '진단명', '내 역할', '나이대·성별', '교수', '업무일지', '오늘 할 일', '업무 흐름', '일 종류', '회의록', '회의 흐름', '다음 회의', '참석자', '회의 종류'];
if (globalThis.document) {
  document.title = APPNAME; document.documentElement.lang = LOC;
  if (LANG !== 'ko') { // index.html에 적힌 글
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, k = n.data.trim(); if (k && n.parentNode.tagName !== 'SCRIPT') n.data = n.data.replace(k, () => $t(k)); }
    for (const a of ['aria-label', 'placeholder', 'title']) for (const e of document.querySelectorAll(`[${a}]`)) e.setAttribute(a, $t(e.getAttribute(a)));
  }
}
if (typeof module !== 'undefined') { const g = { LANGS, NAMES, LANG, LOC, APPNAME, MONTH, FONT, $t, dayName, canon, langFor }; Object.assign(globalThis, g); module.exports = g; }
