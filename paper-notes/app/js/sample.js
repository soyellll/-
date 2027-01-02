'use strict';
// 연습용 예시: 기기 안에서 PDF를 만들고, 접기·메모·연결을 미리 넣어 둔다.
const Sample = (() => {
  const T = {
    title: 'Reading with margins: a practice document', by: 'My Notes sample, not a published article',
    body: [['Abstract', 'This document is a practice sheet for the reading app. It is laid out like a two-column paper so that you can try highlighting, folding and margin notes before opening your own files. Nothing in it is a research result.'],
      ['1 Why margins matter', 'A printed page leaves little room for thinking. When notes sit far from the sentence that prompted them, the link between the two is soon lost. Keeping the notebook attached to the page lets a question stay beside its source, and lets a line run from one to the other.', 'Try this: choose the pen and draw a line that starts on this sentence and ends in the ruled space on the right. The page and the notebook are one sheet, so the stroke is not cut at the edge.'],
      ['2 Methods', 'Select a sentence with the text tool and choose where it goes. A highlight stays on the page, a note opens a card in the margin, and a quotation is collected with its page number.', 'The paragraph below is long on purpose. It holds details that a reader might skip on a second reading, such as buffer volumes, instrument settings and catalogue numbers. Choose the fold tool, drag from the top of this paragraph to its end, and it closes into a thin band.', 'A fold does not delete anything. Press the band to open it again, and press the small mark at its side to close it. Folding also works across pages, which is useful for long reference lists and appendices.'],
      ['3 Results', 'There are no results here. In a real paper this is where a table would be, and a link from the claim in the abstract to that table saves many page turns. Choose the link tool, press here, and then press the abstract on the first page.', 'After a jump, the button at the lower left returns to the place you came from. Links can also lead to another document in the library.'],
      ['4 Discussion', 'Write in your own words what the paper adds to your research while it is still open. The panel on the right keeps the summary, the methods and the connection to your own work in separate fields, and sends them to the reference manager with the citation.']],
    refs: ['Ahn SJ, Kim HJ, Lee A, Min SS, Kim E, Kim S. Discrimination of three Angelica herbs using LC-QTOF/MS combined with multivariate analysis. Food Addit Contam Part A. 2022;39(7):1195-1205. doi:10.1080/19440049.2022.2069291', 'Kim SS, Eun JW, Cho HJ, et al. Microbiome as a potential diagnostic and predictive biomarker in severe alcoholic hepatitis. Aliment Pharmacol Ther. 2021;53(4):540-551. doi:10.1111/apt.16200'],
  };
  // 예시로 쓰는 것들. 서지는 실제 논문의 것이고, 영상은 유튜브에 처음 올라온 영상이다
  const BIB = { type: 'JOUR', title: 'Discrimination of three Angelica herbs using LC-QTOF/MS combined with multivariate analysis', authors: ['Ahn, S. J.', 'Kim, H. J.', 'Lee, A.', 'Min, S. S.', 'Kim, E.', 'Kim, S.'], year: '2022', journal: 'Food Addit Contam Part A', volume: '39', issue: '7', pages: '1195-1205', doi: '10.1080/19440049.2022.2069291' }, TUBE = 'https://youtu.be/jNQXAC9IVRw';
  const RIS = ['TY  - JOUR', ...BIB.authors.map(a => 'AU  - ' + a), 'PY  - 2022', 'TI  - ' + BIB.title, 'JO  - ' + BIB.journal, 'VL  - 39', 'IS  - 7', 'SP  - 1195', 'EP  - 1205', 'DO  - ' + BIB.doi, 'ER  - ', '', 'TY  - JOUR', 'AU  - Kim, S. S.', 'AU  - Eun, J. W.', 'AU  - Cho, H. J.', 'PY  - 2021', 'TI  - Microbiome as a potential diagnostic and predictive biomarker in severe alcoholic hepatitis', 'JO  - Aliment Pharmacol Ther', 'VL  - 53', 'IS  - 4', 'SP  - 540', 'EP  - 551', 'DO  - 10.1111/apt.16200', 'ER  - ', ''].join('\r\n');
  /** front면 첫 쪽의 제목이 예시 서지의 논문과 같다. 불러오면 서지가 채워지는 것을 보여 준다 */
  async function make(front) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib, d = await PDFDocument.create(), R = await d.embedFont(StandardFonts.TimesRoman), B = await d.embedFont(StandardFonts.TimesRomanBold), ink = rgb(.1, .1, .12); let pg, x, y, col = 0, bot = 60;
    const page = () => { pg = d.addPage([595, 842]); col = 0; x = 52; y = 780; }, next = () => { if (col) page(); else { col = 1; x = 306; y = pg === first ? 660 : 780; } }; page(); const first = pg;
    const put = (t, f, s, w, lead, ind = 0) => { let l = ''; const out = () => { if (y < bot) next(); pg.drawText(l, { x: x + ind, y, size: s, font: f, color: ink }); y -= lead; l = ''; }; for (const q of t.split(' ')) { if (f.widthOfTextAtSize(l + q, s) > w - ind) out(); l += (l ? ' ' : '') + q; } if (l) out(); };
    put(front ? BIB.title : T.title, B, front ? 18 : 21, 490, front ? 23 : 26); y -= 4; put(front ? 'Practice copy made by the app. This is not the published article.' : T.by, R, 11, 490, 14); y = 660; for (const [hd, ...ps] of T.body) { if (y < 120) next(); y -= 6; put(hd, B, 12, 237, 17); for (const p of ps) { put(p, R, 10.5, 237, 14.2); y -= 7; } }
    if (y < 180) next(); y -= 6; put('References', B, 12, 237, 17); T.refs.forEach((r, i) => { pg.drawText(`${i + 1}.`, { x, y, size: 9, font: R }); put(r, R, 9, 237, 11.5, 14); y -= 4; }); d.setTitle(T.title); return (await d.save()).buffer;
  }
  async function open() {
    const old = Store.live().find(i => i.sample === 1); if (old) return App.open(old);
    const it = newItem('paper', { title: $t('{0} 연습 문서', APPNAME) }); it.sample = 1; it.first = ''; it.topics = [$t('연습')]; it.f = { motive: $t('앱에 익숙해지기 위한 연습 문서입니다. 자유롭게 써 보고 지워도 됩니다.') }; await Store.putPDF(it, await make()); await App.open(it);
    const p = V.pages[0], runs = await V.text(1), line = s => runs.filter(r => r.s.includes(s))[0], sel = (a, b) => { const i = runs.findIndex(r => r.s.includes(a)), j = runs.findIndex((r, k) => k >= i && r.s.includes(b)); const q = runs.slice(i, j + 1).filter(r => r.s.trim()); return { r: q.map(r => [r.x, r.y, r.w, r.h].map(v => +v.toFixed(1))), x: Bib.joinLines(q.map(r => r.s)) }; };
    const s1 = sel('notes sit far', 'soon lost'); if (s1.r.length) { V.add(p, { t: 'm', k: 'h', c: HILITES[0], ...s1 }, false); V.memoAt(p, 0, s1.r[0][1], { a: V.mid(s1), q: s1.x.slice(0, 90), v: $t('메모와 원문이 선으로 이어집니다. 위쪽 띠를 끌어 옮겨 보세요.') }, false); }
    const a = line('The paragraph below'), b = line('closes into'); if (a && b && b.y > a.y) V.add(p, { t: 'f', y0: a.y + 14, y1: b.y - 2, o: 1 }, false); V.undoS = [];
  }
  /** 사용법에서 쓰는 다섯 문항짜리 시험지 */
  async function exam() {
    const { PDFDocument, StandardFonts } = PDFLib, d = await PDFDocument.create(), R = await d.embedFont(StandardFonts.TimesRoman), B = await d.embedFont(StandardFonts.TimesRomanBold), pg = d.addPage([595, 842]); pg.drawText('Practice test', { x: 52, y: 776, size: 20, font: B });
    [['3 + 4 =', [5, 6, 7, 8, 9]], ['12 - 5 =', [4, 5, 6, 7, 8]], ['6 x 3 =', [12, 15, 18, 21, 24]], ['20 / 4 =', [2, 3, 4, 5, 6]], ['9 + 8 =', [15, 16, 17, 18, 19]]].forEach(([q, l], i) => { const y = 720 - i * 120; pg.drawText(`${i + 1}. ${q}`, { x: 52, y, size: 13, font: R }); l.forEach((v, k) => pg.drawText(`(${k + 1}) ${v}`, { x: 70 + k * 90, y: y - 28, size: 12, font: R })); }); return (await d.save()).buffer;
  }
  /** 악보 예시 두 쪽. 오래전에 저작권이 끝난 ‘반짝반짝 작은 별’의 가락이다 */
  async function score() {
    const { PDFDocument, StandardFonts, rgb } = PDFLib, d = await PDFDocument.create(), R = await d.embedFont(StandardFonts.TimesRoman), B = await d.embedFont(StandardFonts.TimesRomanBold), ink = rgb(.1, .1, .12), A = [[0, 0, 4, 4, 5, 5, 4], [3, 3, 2, 2, 1, 1, 0]], C = [[4, 4, 3, 3, 2, 2, 1], [4, 4, 3, 3, 2, 2, 1]];
    for (const [n, l] of [[1, [...A, ...C]], [2, [...A, ...A]]]) {
      const g = d.addPage([595, 842]); g.drawText('Twinkle, Twinkle, Little Star', { x: 52, y: 776, size: 20, font: B }); g.drawText(`Practice sheet  ${n}/2`, { x: 52, y: 756, size: 11, font: R });
      l.forEach((m, r) => { const y = 660 - r * 130, line = (x1, y1, x2, y2, t = .8) => g.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color: ink }); for (let i = 0; i < 5; i++) line(52, y + i * 9, 543, y + i * 9); line(52, y, 52, y + 36); line(298, y, 298, y + 36); line(543, y, 543, y + 36, 1.6);
        m.forEach((v, i) => { const x = 82 + i * 61 + (i > 3 ? 14 : 0), Y = y - 9 + v * 4.5, half = i === 6; if (!v) line(x - 9, Y, x + 9, Y); g.drawEllipse({ x, y: Y, xScale: 5.6, yScale: 4.2, color: half ? rgb(1, 1, 1) : ink, borderColor: ink, borderWidth: 1.3 }); line(x + 5.2, Y, x + 5.2, Y + 30, 1.1); }); });
    }
    d.setTitle('Twinkle, Twinkle, Little Star'); return (await d.save()).buffer;
  }
  /** PDF의 쪽들을 사진 파일로 */
  async function shots(buf, name) { const d = await V.loadPDF(buf), out = []; try { for (let i = 1; i <= d.numPages; i++) { const g = await d.getPage(i), v = g.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await g.render({ canvasContext: x, viewport: v }).promise; out.push(new File([await new Promise(r => c.toBlob(r, 'image/jpeg', .88))], `${name} ${i}.jpg`, { type: 'image/jpeg' })); c.width = 0; } } finally { d.destroy(); } return out; }
  /** 내 파일 대신 쓸 예시 파일. kind: pdf 논문, ref EndNote 파일, pic 사진 */
  async function files(kind) {
    if (kind === 'ref') return [new File([RIS], $t('예시 문헌') + '.ris', { type: 'text/plain' })]; if (kind === 'pic') return shots(await score(), $t('예시 악보'));
    const sp = V.it?.kind || Lib.space(), [f, n] = sp === 'score' ? [score, $t('예시 악보')] : sp === 'exam' ? [exam, $t('예시 시험지')] : [make, $t('예시 논문')], o = new File([await f(f === make)], n + '.pdf', { type: 'application/pdf' }); if (f === make) o.bib = Bib.parse(RIS)[0]; return [o];
  }
  /** 예시로 할지, 내 것으로 할지 고른다. 사용법을 따라 하는 동안 파일을 고를 때 먼저 뜬다 */
  function ask(kind, own, f) {
    const m = modal({ pdf: $t('PDF 불러오기'), pic: $t('사진 불러오기'), ref: $t('EndNote 파일 불러오기') }[kind], h('div', { class: 'exk' }, btn($t('예시로 하기'), async () => { m.done(); f(await files(kind)); }, 'primary ex'), btn($t('내 파일 고르기'), () => { m.done(); own(); }))); m.classList.add('mini');
  }

  // ───────── 카테고리마다 채워 둔 예시 노트. 지워도 되고, 다시 누르면 있던 것을 연다
  const page = (o = {}) => ({ id: uid(), after: '', w: 595, h: 842, ...o }), LAB = () => ({ pm: $t('- [ ] 완충액 10 mL'), ps: $t('1. 완충액 10 mL를 넣는다\n1. 5분 동안 둔다\n1. 상층액을 옮긴다') });
  async function of(k) {
    if (k === 'paper') return open(); const old = Store.live().find(i => i.sample === 3 && spaceOf(i.kind) === k && !i.pt); if (old) return App.open(old);
    const mk = (kind, title, o) => Object.assign(newItem(kind, { title }), { sample: 3, ...o });
    if (k === 'exam') { const i = mk('exam', $t('예시 시험지'), { ex: { c: 5, n: 5, min: 10 }, key: { 1: '3', 2: '4', 3: '3', 4: '4', 5: '3' } }); await Store.putPDF(i, await exam()); return App.open(i); }
    if (k === 'score') { const i = mk('score', $t('예시 악보'), { songs: [{ id: uid(), t: 'Twinkle, Twinkle, Little Star', key: 'C', f: Song.added(Song.added([], 'Verse'), 'Chorus') }] }); i.bib.key = 'C'; await Store.putPDF(i, await score()); return App.open(i); }
    if (k === 'study') {
      const i = mk('note', $t('예시 강의 노트'), { blanks: [page({ w: 440, h: 623, k: 'text' })], ml: 0, mr: 0, doc: 0 }); Store.putItem(i); await App.open(i); const p = V.pages[0]; if (V.it !== i || !p) return;
      V.apply([{ p, id: 'body', b: null, a: { id: 'body', t: 'b', v: $t('# 세포 호흡\n포도당을 분해해 ATP를 만드는 과정이다.\n## 세 단계\n1. 해당과정: 세포질에서 일어난다\n1. 시트르산 회로: 미토콘드리아 기질\n1. 산화적 인산화: 미토콘드리아 내막\n## 복습할 것\n- [ ] 단계마다 생기는 ATP 수 외우기\n- [ ] 교과서 그림 다시 보기') } }], false); V.layout(); return;
    }
    const c = TYPES[k], f = {}, say = { todo: $t('- [ ] 준비물 확인하기'), num: $t('1. 첫 단계를 적는다\n1. 다음 단계를 적는다'), li: $t('- 기억할 점'), meet: $t('## 다음 학회 준비\n발표 순서와 맡을 사람을 정했다.\n=> 초록은 10일까지 낸다\n- [ ] 포스터 초안 만들기'), work: $t('## 자료 정리\n폴더를 연도별로 나눴다.\n- [ ] 남은 파일 옮기기') };
    c.f.forEach(([id, , , s]) => { f[id] = say[s] || $t('예시로 적은 글입니다. 지우고 써 보세요.'); }); let pr; if (labOf(k)) { const m = Proto.into(k), L = LAB(); for (const x of ['pm', 'ps']) if (m[x]) f[m[x]] = L[x]; pr = Proto.make(k, null, $t('예시 프로토콜')); pr.f = L; pr.sample = 3; Store.putItem(pr); }
    const i = mk(k, $t('예시 {0}', c.name), { f, doc: 1, ml: 0, mr: 0, blanks: [page()] }); i.bib.date = today(); for (const [id, , l, w] of c.p || []) if (l?.[0] && w !== 'n') (i.p ||= {})[id] = w === 'm' ? [l[0]] : l[0]; Store.putItem(i); if (pr) Proto.link(i, pr); return App.open(i);
  }
  /** 보고 있는 카테고리의 예시를 연다. ‘전체’에서는 어느 것인지 고른다 */
  function choose(at) { const s = Lib.space(); if (s !== 'all') return of(s); menu(at, shown().map(k => ({ label: h('span', { class: 'mk' }, icon(SPACES[k].ic), h('span', {}, SPACES[k].name)), do: () => of(k) }))); }
  return { open, make, exam, files, ask, of, choose, BIB, TUBE };
})();
