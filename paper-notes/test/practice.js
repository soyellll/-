/* global Store, App, V, Bib, Sample, APPNAME, LOC, HILITES, newItem */
// 검사용 논문: 형광, 메모, 접기가 들어 있는 노트를 만들어 연다. 앱에는 들어가지 않는다. 쓰는 법: await practice(page)
async function practice() {
    const old = Store.live().find(i => i.sample === 1); if (old) return App.open(old);
    const it = newItem('paper', { title: LOC === 'ko' ? APPNAME + ' 연습 문서' : 'Practice document' }); it.sample = 1; it.first = ''; it.topics = [LOC === 'ko' ? '연습' : 'Practice']; it.f = { motive: LOC === 'ko' ? '앱에 익숙해지기 위한 연습 문서입니다. 자유롭게 써 보고 지워도 됩니다.' : 'Practice note' }; await Store.putPDF(it, await Sample.make()); await App.open(it);
    const p = V.pages[0], runs = await V.text(1), line = s => runs.filter(r => r.s.includes(s))[0], sel = (a, b) => { const i = runs.findIndex(r => r.s.includes(a)), j = runs.findIndex((r, k) => k >= i && r.s.includes(b)); const q = runs.slice(i, j + 1).filter(r => r.s.trim()); return { r: q.map(r => [r.x, r.y, r.w, r.h].map(v => +v.toFixed(1))), x: Bib.joinLines(q.map(r => r.s)) }; };
    const s1 = sel('notes sit far', 'soon lost'); if (s1.r.length) { V.add(p, { t: 'm', k: 'h', c: HILITES[0], ...s1 }, false); V.memoAt(p, 0, s1.r[0][1], { a: V.mid(s1), q: s1.x.slice(0, 90), v: LOC === 'ko' ? '메모와 원문이 선으로 이어집니다. 위쪽 띠를 끌어 옮겨 보세요.' : 'Practice note' }, false); }
    const a = line('The paragraph below'), b = line('closes into'); if (a && b && b.y > a.y) V.add(p, { t: 'f', y0: a.y + 14, y1: b.y - 2, o: 1 }, false); V.undoS = [];
  }
module.exports = p => p.evaluate(practice);
module.exports.src = `window.practice = ${practice}`;
