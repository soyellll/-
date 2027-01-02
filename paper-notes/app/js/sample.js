'use strict';
// 사용법을 따라 할 때 쓰는 예시 파일. 기기 안에서 만들고, 사용법 밖에서는 나오지 않는다.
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
  return { make, exam, files, ask, BIB, TUBE };
})();
