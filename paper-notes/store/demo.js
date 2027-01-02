// 화면 사진에 넣을 예시 자료. 논문, 임상, 실험, 회의 내용은 모두 지어낸 것이고, 악보는 저작권이 끝난 베토벤 교향곡 9번의 가락이다.
// 자료(PDF)는 크로미움으로 만든다. 악보는 verovio로 그린다: VEROVIO=<verovio 패키지 폴더>
const path = require('path'), fs = require('fs'), {pathToFileURL} = require('url');
// 한국어로 적고 demo.json에서 그 언어의 말로 바꾼다. 빠진 말이 있으면 멈춘다
const WORDS = JSON.parse(fs.readFileSync(path.join(__dirname, 'demo.json'))), IDX = {en: 0, ja: 1, hans: 2, hant: 3}, words = l => l === 'ko' ? {} : Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, v[IDX[l]]]));
const sayIn = l => { const w = words(l); return k => { if (l !== 'ko' && !w[k]) throw new Error('예시 번역 없음 ' + k); return w[k] || k; }; };

const fig = `<svg viewBox="0 0 300 170" width="100%"><g stroke="#000" fill="none"><path d="M34 8V140H290"/>${[0, 1, 2, 3].map(i => `<path d="M30 ${140 - i * 40}H34"/>`).join('')}</g>
<g font-size="9" font-family="Liberation Sans">${['0', '20', '40', '60'].map((t, i) => `<text x="26" y="${143 - i * 40}" text-anchor="end">${t}</text>`).join('')}${['Quiet', 'Margin notes', 'Reread'].map((t, i) => `<text x="${78 + i * 84}" y="155" text-anchor="middle">${t}</text>`).join('')}</g>
${[[52, '#bbb'], [108, '#222'], [70, '#777']].map(([h, c], i) => `<rect x="${54 + i * 84}" y="${140 - h}" width="48" height="${h}" fill="${c}"/><path d="M${78 + i * 84} ${128 - h}V${150 - h}M${72 + i * 84} ${128 - h}h12M${72 + i * 84} ${150 - h}h12" stroke="${i === 1 ? '#888' : '#000'}"/>`).join('')}</svg>`;
const PAPER = `<style>@page{size:595px 842px;margin:0}body{margin:0;font-family:"Liberation Serif";font-size:12.4px;line-height:1.42;color:#111}section{width:595px;height:841px;padding:44px 48px;box-sizing:border-box;overflow:hidden}section+section{break-before:page}
h1{font-size:24px;line-height:1.18;margin:14px 0 10px}.c{column-count:2;column-gap:22px;text-align:justify;hyphens:auto}h2{font:700 13px "Liberation Sans";margin:11px 0 3px}p{margin:0 0 5px}.j{font:9px "Liberation Sans";color:#555;border-bottom:1px solid #000;padding-bottom:5px}.a{font-size:11.5px;margin:0 0 10px}.ab{border-top:.8px solid #999;border-bottom:.8px solid #999;padding:7px 0;margin:0 0 9px}figure{margin:6px 0;break-inside:avoid}figcaption{font-size:9.2px;line-height:1.25}</style>
<section lang="en"><div class="j">Example document for My Notes. Written for the screenshots, not a published article.</div><h1>Notes in the margin help readers recall what they read a week later</h1><p class="a">A. Reader, B. Writer and C. Margin</p>
<div class="ab"><b>Abstract.</b> Readers often forget where an idea came from. In this example study, readers who wrote a short note beside the text recalled more main ideas after seven days than readers who only read or read twice. Notes that restated a sentence in the reader’s own words were the most useful.</div>
<div class="c"><h2>1. Introduction</h2><p>A page read once leaves a weak trace. Reading again feels easier, but that ease is a poor sign of what will be remembered later. Writing a note asks for a decision: which sentence matters, and why.</p><p>Notes kept in a separate book tend to lose their source. We therefore asked readers to write in the margin, next to the sentence that prompted the note.</p>
<h2>2. Methods</h2><p>Sixty readers were divided into three equal groups. The first group read a four page text once. The second wrote margin notes while reading. The third read the text twice.</p><p>Each group had twenty minutes. Seven days later every reader listed the main ideas they could remember, without seeing the text again.</p><p>Two raters scored each list against a key that had been agreed on before the study began.</p>
<h2>3. Results</h2><p>Readers who wrote margin notes recalled about twice as many ideas as those who read once.</p><figure>${fig}<figcaption><b>Figure 1.</b> Main ideas recalled after seven days (%). Thin lines show the range within each group.</figcaption></figure><p>Rereading helped a little, and only for ideas on the first page.</p>
<h2>4. Discussion</h2><p>The benefit did not depend on the length of a note. Short notes in plain words worked as well as long ones.</p></div></section>
<section lang="en"><div class="c"><h2>5. How to use margin notes</h2><p>Read a paragraph to the end before writing anything. Then look away from the page and write the main idea in one line.</p><p>Link the line to the sentence it came from. A note without its source is hard to trust later.</p><p>Leave space under each note. A question that comes up on the second reading belongs next to the first answer.</p><h2>6. Limits</h2><p>This text is an example made for screenshots. The groups, numbers and figure are invented and should not be cited.</p><h2>7. Conclusion</h2><p>Writing a short note in the margin keeps an idea next to the sentence it came from. When the page is opened again, both are found together.</p></div></section>`;
const EXAM = T => `<style>@page{size:595px 842px;margin:0}@@FACE
body{margin:0;font:11.5px/1.6 P;color:#111;word-break:keep-all}section{width:595px;height:841px;overflow:hidden;box-sizing:border-box;padding:40px 44px}h1{font-size:19px;text-align:center;margin:0 0 4px}.s{text-align:center;border-bottom:1.5px solid #000;padding-bottom:9px;margin-bottom:14px}.c{column-count:2;column-gap:28px;column-rule:.7px solid #999}.q{break-inside:avoid;margin:0 0 17px}.q b{font-size:12.5px}ol{list-style:none;margin:4px 0 0;padding:0}</style>
<section><h1>${T('생명과학 연습 문제')}</h1><div class="s">${T('예시로 만든 문제입니다')}</div><div class="c">${[
  ['세포에서 단백질이 만들어지는 곳은?', '리보솜,리소좀,중심체,액포,세포벽'], ['DNA의 염기가 아닌 것은?', '아데닌,구아닌,사이토신,유라실,타이민'], ['광합성이 일어나는 세포 소기관은?', '핵,엽록체,골지체,리보솜,미토콘드리아'], ['사람의 체세포에 들어 있는 염색체 수는?', '23개,44개,46개,48개,92개'],
  ['혈액에서 산소를 나르는 세포는?', '적혈구,백혈구,혈소판,상피세포,신경세포'], ['삼투가 일어날 때 막을 지나 움직이는 것은?', '단백질,녹말,물,지방,핵산'], ['생물 분류 단계 가운데 가장 작은 것은?', '계,문,목,과,종'], ['효소의 주된 성분은?', '녹말,지방,단백질,무기염류,물'],
].map(([q, a], i) => `<div class="q"><b>${i + 1}.</b> ${T(q)}<ol>${T(a).split(',').map((x, k) => `<li>${'①②③④⑤'[k]} ${x}</li>`).join('')}</ol></div>`).join('')}</div></section>`;

// 환희의 송가: 가락에 쉬운 왼손 화음을 붙였다
function mei() {
  const N = s => s.split(' ').map(t => { const [, p, o, d, dot] = /^([a-g])(\d)(\d)(\.?)$/.exec(t); return `<note pname="${p}" oct="${o}" dur="${d}"${dot ? ' dots="1"' : ''}${p === 'f' ? ' accid.ges="s"' : ''}/>`; }).join('');
  const A = ['b44 b44 c54 d54', 'd54 c54 b44 a44', 'g44 g44 a44 b44'], Z = ['b44. a48 a42', 'a44. g48 g42'], B = ['a44 a44 b44 g44', 'a44 b48 c58 b44 g44', 'a44 b48 c58 b44 a44', 'g44 a44 d42'], R = [...A, Z[0], ...A, Z[1], ...B, ...A, Z[1]];
  const G = 'g b d4', D = 'f a d4', C = 'g c4 e4', ch = (c, d) => `<chord dur="${d}">${c.split(' ').map(x => `<note pname="${x[0]}" oct="${x[1] || 3}"${x[0] === 'f' ? ' accid.ges="s"' : ''}/>`).join('')}</chord>`;
  const L = [[G], [D], [G, C], [G, D], [G], [D], [G, C], [D, G], [D, G], [D, G], [D, G], [G, D], [G], [D], [G, C], [D, G]];
  return `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><meiHead><fileDesc><titleStmt><title>환희의 송가</title></titleStmt><pubStmt/></fileDesc></meiHead><music><body><mdiv><score><scoreDef keysig="1s" meter.count="4" meter.unit="4"><staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/><staffDef n="2" lines="5" clef.shape="F" clef.line="4"/></staffGrp></scoreDef><section>${R.map((r, i) => `${i && i % 4 === 0 ? '<sb/>' : ''}<measure n="${i + 1}"${i === R.length - 1 ? ' right="end"' : ''}><staff n="1"><layer n="1">${N(r).replace(/(<note[^>]*dur="8"[^>]*\/>)(<note[^>]*dur="8"[^>]*\/>)/g, '<beam>$1$2</beam>')}</layer></staff><staff n="2"><layer n="1">${L[i].map(c => ch(c, L[i].length > 1 ? 2 : 1)).join('')}</layer></staff></measure>`).join('')}</section></score></mdiv></body></music></mei>`;
}
/** face: 언어 → 본문 글꼴의 CSS */
async function docs(browser, langs, face) {
  const V = process.env.VEROVIO; if (!V) throw new Error('VEROVIO=<verovio 패키지 폴더>를 적어 주세요');
  const u = f => pathToFileURL(path.join(V, 'dist', f)).href, [{default: load}, {VerovioToolkit}] = await Promise.all([import(u('verovio-module.mjs')), import(u('verovio.mjs'))]), tk = new VerovioToolkit(await load());
  tk.setOptions({breaks: 'encoded', pageWidth: 2100, pageHeight: 2300, scale: 40, adjustPageHeight: true, header: 'none', footer: 'none', spacingSystem: 20, spacingStaff: 9, minLastJustification: 0}); tk.loadData(mei());
  const SCORE = T => `<style>@page{size:595px 842px;margin:0}@@FACEbody{margin:0;font-family:P}section{width:595px;height:841px;overflow:hidden;padding:58px 34px;box-sizing:border-box}h1{font-size:25px;text-align:center;margin:0 0 6px}p{font-size:11px;text-align:right;margin:0 8px 16px}svg{width:100%;height:auto}</style><section><h1>${T('환희의 송가')}</h1><p>L. v. Beethoven</p>${tk.renderToSVG(1).replace(/width="[\d.]+px" height="[\d.]+px"/, m => { const [w, h] = m.match(/[\d.]+/g); return `viewBox="0 0 ${w} ${h}"`; })}</section>`;
  const p = await browser.newPage(), pdf = async (html, css = '') => { await p.setContent(html.replace(/(\d)px/g, '$1pt').replace('@@FACE', () => css)); /* 글꼴 자료는 단위를 바꾼 뒤에 넣는다 */ await p.evaluate(() => Promise.all([...document.fonts].map(f => f.load()))); return (await p.pdf({preferCSSPageSize: true})).toString('base64'); };
  const out = {}, paper = await pdf(PAPER); for (const l of langs) { const T = sayIn(l); out[l] = {paper, exam: await pdf(EXAM(T), face(l)), score: await pdf(SCORE(T), face(l)), words: words(l)}; } await p.close(); return out;
}

/** 앱 안에서 돈다: 카테고리와 노트를 넣고 id를 돌려준다. 날짜는 찍는 날에 맞춘다 */
async function seed(d) {
  // 예시의 말은 demo.json, 카테고리와 칸의 이름은 앱의 번역표에서 찾는다
  window.say = k => { const s = LANG === 'ko' ? k : d.words[k] || SAY[k]?.[SAYI]; if (!s) throw new Error('예시 번역 없음 ' + k); return s; };
  const day = n => { const t = new Date(); t.setDate(t.getDate() + n); return t.toLocaleDateString('sv'); }, buf = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, wait = ms => new Promise(r => setTimeout(r, ms)), I = {};
  const cat = (id, name, ic, at, f, p) => Store.putItem({id, kind: 'cat', at, name, ic, f, p, fn: Object.fromEntries(f)});
  cat('clin', say('임상'), 'clip', 1, [['c1', say('개요'), ''], ['c2', say('준비'), 'todo'], ['c3', say('과정'), 'num'], ['c4', say('소견·결과'), ''], ['c5', say('배운 점'), ''], ['c6', say('다음에 주의할 점'), 'li']], [['k1', say('종류'), [say('수술·시술'), say('진료'), say('병동·간호'), say('검사'), say('실습·참관'), say('컨퍼런스')]], ['k2', say('과'), [say('간담췌외과'), say('위장관외과'), say('정형외과'), say('내과'), say('응급의학과')]], ['k3', say('진단명'), [], 'm'], ['k4', say('내 역할'), [say('집도'), say('제1조수'), say('스크럽'), say('참관')]], ['k5', say('걸린 시간(분)'), [], 'n']]);
  cat('meet', say('회의록'), 'people', 2, [['m1', say('회의 흐름'), 'meet'], ['m2', say('다음 회의'), '']], [['q1', say('참석자'), [], 'm'], ['q2', say('회의 종류'), []]]);
  cat('labn', say('실험'), 'flask', 3, [['l1', say('목적'), ''], ['l2', say('재료·시약'), 'todo'], ['l3', say('방법'), 'num'], ['l4', say('결과'), ''], ['l5', say('고찰과 다음 할 일'), '']], [['r1', say('실험 종류'), [say('DNA 추출'), 'PCR', say('전기영동')], 'm'], ['r4', say('결과 판정'), [say('성공'), say('부분 성공'), say('실패'), say('다시 할 것')]], ['r5', say('걸린 시간(분)'), [], 'n']]);
  const add = (key, kind, title, o = {}, days = 0) => { const it = newItem(kind, {title, ...o.bib}); delete o.bib; Object.assign(it, o, {at: Date.now() - days * 864e5}); I[key] = it.id; Store.putItem(it); return it; };
  add('book', 'book', say('세포생물학 정리'), {topics: [say('생명과학')], st: '읽는 중', f: {unit: say('3장 세포막과 물질 이동')}}, 6);
  const paper = add('paper', 'paper', 'Notes in the margin help readers recall what they read a week later', {st: '읽는 중', topics: [say('읽기')], bib: {authors: ['Reader, A', 'Writer, B', 'Margin, C'], year: '2026', journal: 'Example document'}, f: {summary: say('여백에 메모한 사람이 일주일 뒤 두 배쯤 더 기억했다.'), method: say('60명을 셋으로 나눠 비교')}}, 5); await Store.putPDF(paper, buf(d.paper));
  const exam = add('exam', 'exam', say('생명과학 연습 문제'), {st: '푸는 중', ex: {c: 5, name: say('생명과학 연습 문제'), min: 20, n: 8, date: day(12)}}, 4); await Store.putPDF(exam, buf(d.exam));
  const score = add('score', 'score', say('환희의 송가'), {st: '연습 중', met: {bpm: 96, beat: 4}, bib: {authors: ['Beethoven, L. v.']}, f: {spots: say('9마디부터 왼손을 작게')}}, 3); await Store.putPDF(score, buf(d.score));
  add('clin', 'clin', say('복강경 담낭절제술 참관'), {st: '끝남', bib: {date: day(-2)}, p: {k1: say('수술·시술'), k2: say('간담췌외과'), k3: say('담석증'), k4: say('참관'), k5: '70'}, f: {
    c1: say('담석으로 통증이 되풀이되어 수술을 하기로 했다.'), c2: say('- [x] 해부 그림 다시 보기\n- [x] 기구 이름 외우기\n- [ ] 봉합 순서 확인'), c3: say('1. 투관침을 넣고 시야를 확보\n2. 담낭관과 담낭동맥 주변을 박리\n3. 구조를 확인한 뒤 클립하고 자르기\n4. 담낭을 꺼내고 지혈 확인'),
    c4: say('박리 전에 구조물 두 개만 남는지 여러 번 확인했다.'), c5: say('자르기 전에 멈추고 다시 확인하는 까닭을 알게 되었다.'), c6: say('- 카메라가 흐려지면 바로 말하기\n- 기구를 건네는 순서 미리 익히기')}}, 2);
  add('meet', 'meet', say('12월 연구실 회의'), {st: '하는 중', bib: {date: day(0)}, p: {q1: [say('지도교수'), say('연구원 3명')], q2: say('정기 회의')}, f: {
    m1: `## ${say('설문 문항 정하기')}\n${say('문항이 길어서 답하는 데 15분이 걸린다')}\n${say('비슷한 문항이 네 개 있다')}\n=> ${say('문항을 20개로 줄인다')}\n- [ ] ${say('고친 설문지 돌리기')} @${day(2)}\n## ${say('장비 예약')}\n${say('다음 달은 원심분리기를 쓰는 팀이 많다')}\n=> ${say('화요일 오전에 쓴다')}\n- [x] ${say('예약표에 적기')}\n- [ ] ${say('시약 주문')} @${day(5)}`, m2: say('새 설문지로 받은 답 다섯 개 가져오기')}}, 1);
  const lab = add('lab', 'labn', say('PCR 어닐링 온도 찾기'), {paper: 'dot', blanks: [{id: uid(), after: '', w: 595, h: 842}], st: '하는 중', bib: {date: day(0)}, p: {r1: ['PCR', say('전기영동')], r4: say('부분 성공'), r5: '150'}, f: {
    l1: say('밴드가 하나만 나오는 온도를 찾는다.'), l2: say('- [x] 주형 DNA 1 μL\n- [x] 프라이머 0.5 μL씩\n- [x] 2X 프리믹스 10 μL'), l3: say('1. 어닐링 58, 60, 62, 64 ℃로 나눠 돌리기\n2. 35번 반복\n3. 2% 겔에 20분'), l4: say('62 ℃에서 밴드가 하나만 나왔다. 58 ℃는 아래에 옅은 밴드가 하나 더 있다.'), l5: say('- [ ] 62 ℃로 세 번 더 해 보기')}}, 0);
  Store.putItem({...Store.settings(), topics: [], memo: 'l'}); await wait(200); Lib.render();
  return {...I, lab: lab.id};
}

/** 손으로 쓴 듯한 획: 점을 부드럽게 잇는다 */
const PEN = `window.stroke = (p, pts, o = {}) => { const q = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)]; for (let t = 0; t < 1; t += .1) q.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3)).concat(.45 + .2 * Math.sin(q.length / 7))); } q.push([...pts.at(-1), .4]); V.add(p, { t: 's', k: 'p', c: '#c8281e', w: 1.4, d: Ink.encode(q), ...o }, false); };`;
async function mark([id, pad]) {
  await App.open(Store.items.get(id)); await new Promise(r => setTimeout(r, 700)); const p = V.pages[0], runs = await V.text(1);
  // 글자 조각은 줄 단위라, 줄 안의 자리는 글자 폭으로 잰다
  const g = document.createElement('canvas').getContext('2d'); g.font = '40px Liberation Serif'; const W = t => g.measureText(t).width;
  const sel = (...keys) => { const q = keys.map(k => { const r = runs.find(r => r.s.includes(k)); if (!r) throw new Error('글 없음 ' + k); const i = r.s.indexOf(k); return [r.x + r.w * W(r.s.slice(0, i)) / W(r.s), r.y, r.w * W(k) / W(r.s), r.h].map(v => +v.toFixed(1)); }); return { r: q, x: keys.join(' ') }; };
  const hi = (c, ...k) => { const s = sel(...k); V.add(p, { t: 'm', k: 'h', c, ...s }, false); return s; }, memo = (s, y, v, o = {}) => V.add(p, { t: 'n', x: 595 + 20, y, w: 250, c: '#ffffff', v, a: V.mid(s), q: s.x, ...o }, false);
  V.setMargin && !V.mr && V.setMargin('mr', true);
  const a = hi(HILITES[0], 'recalled more main ideas after seven days'), b = hi(HILITES[1], 'which sentence matters, and'), c = hi(HILITES[2], 'about');
  memo(a, 150, say('일주일 뒤 기억을 비교한 점이 핵심. 내 발표 자료에 인용하기')); memo(b, 330, say('메모할 때 고르는 과정이 기억을 돕는다')); memo(c, 505, say('그림 1: 메모한 쪽이 두 배 가까이 높다'));
  V.undoS = [];
}
/** 악보에 연습 표시를 하고 키와 송폼을 넣는다 */
async function play(pad) {
  const p = V.pages[0], id = V.it.id; Song.save(V.it, [{ id: 's1', t: say('환희의 송가'), key: 'G', p: p.key, f: ['Verse 1', 'Verse 2', 'Interlude', 'Verse 3'].map((n, i) => ({ id: 'f' + i, n })) }]);
  await new Promise(r => setTimeout(r, 400)); stroke(p, [[330, 392], [360, 380], [410, 378], [446, 390], [452, 430], [434, 458], [370, 462], [334, 448], [326, 412], [338, 386]]); stroke(p, [[72, 264], [130, 252], [190, 252], [246, 264]], { c: '#2340b8' });
  V.memoAt(p, 400, 474, { v: say('여기부터 왼손은 작게') }, false); V.undoS = [];
}
/** 결과 아래쪽에 전기영동 사진(그린 것)과 손글씨 표시 */
async function gel() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 560; const g = c.getContext('2d'); g.fillStyle = '#e9e9ec'; g.fillRect(0, 0, 900, 560); g.textAlign = 'center'; g.font = '600 30px Pretendard Variable'; g.fillStyle = '#111'; ['M', '58℃', '60℃', '62℃', '64℃'].forEach((t, i) => g.fillText(t, 110 + i * 170, 54));
  const band = (i, y, a, w = 104) => { g.save(); g.shadowColor = `rgba(20,20,26,${a})`; g.shadowBlur = 16; g.fillStyle = `rgba(20,20,26,${a})`; g.beginPath(); g.roundRect(110 + i * 170 - w / 2, y, w, 13, 6); g.fill(); g.restore(); };
  [110, 160, 205, 250, 300, 350, 410, 470].forEach((y, k) => band(0, y, .45 + (k % 3) * .15, 84)); band(1, 262, .8); band(1, 402, .34); band(2, 262, .9); band(2, 402, .16); band(3, 262, 1); band(4, 262, .4);
  const f = new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'gel.png', { type: 'image/png' }), p = V.pages[0]; await Media.insert([f], { p, x: 0, y: 0 }); const o = V.all('i')[0].o; V.edit(p, o, { x: 60, y: 40, w: 475, h: 296 }); Media.off(); V.hidePop();
  stroke(p, [[352, 160], [392, 150], [428, 164], [430, 196], [396, 208], [356, 198], [346, 172], [358, 156]]); V.undoS = []; Media.off(); V.hidePop();
}
module.exports = {docs, seed, mark, play, gel, PEN};
