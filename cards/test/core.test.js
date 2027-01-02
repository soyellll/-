const test = require('node:test'), eq = require('node:assert').deepStrictEqual, ok = require('node:assert').ok;
const C = require('../core.js'), fflate = require('../vendor/fflate.js');

test('CSV: 따옴표, 쉼표, 줄바꿈, 다른 칸 이름', () => {
  const c = C.toCards(C.readText('\uFEFFWord,Meaning,예문\n"a, b","뜻 ""하나""\n둘",Hi there\n'));
  eq(c, [{ f: 'a, b', b: '뜻 "하나"\n둘', e: 'Hi there' }]);
});
test('첫 줄 이름이 없는 표는 내용으로 짐작', () => {
  const t = C.readText('食べる\tたべる\t먹다\n飲む\tのむ\t마시다');
  eq(t.head, null); eq(t.rows.length, 2); eq(t.roles[0], 'f');
  eq(C.readText('apple,사과,/ˈæpl/,An apple a day.,하루에 사과 하나').roles, ['f', 'b', 'p', 'e', 'x']);
});
test('AI 답변: 코드 블록, 마크다운 표, 목록, JSON', () => {
  eq(C.toCards(C.readText('여기 있습니다!\n```csv\n단어,뜻\nrun,달리다\n```\n도움이 되길!')), [{ f: 'run', b: '달리다' }]);
  eq(C.toCards(C.readText('표입니다\n| 단어 | 뜻 |\n|---|:--|\n| run | 달리다 |\n끝')), [{ f: 'run', b: '달리다' }]);
  eq(C.toCards(C.readText('1. run - 달리다\n2. well-being: 안녕')), [{ f: 'run', b: '달리다' }, { f: 'well-being', b: '안녕' }]);
  eq(C.toCards(C.readText('[{"단어":"run","뜻":"달리다","태그":["동사","기본"]}]')), [{ f: 'run', b: '달리다', t: '동사 기본' }]);
  eq(C.toCards(C.readText('{"cards":[{"front":"run","back":"달리다"}]}')), [{ f: 'run', b: '달리다' }]);
});
test('안키가 내보낸 글 파일', () => eq(C.toCards(C.readText('#separator:tab\n#html:true\nrun\t달리다\nwalk\t걷다')).length, 2));
test('한글 윈도(EUC-KR) 파일', () => eq(C.decode(Uint8Array.from([0xb4, 0xdc, 0xbe, 0xee])), '단어'));
test('엑셀: 공유 문자열, 빈칸, 일본어 읽기 표시', () => {
  const s = fflate.strToU8;
  const files = { 'xl/sharedStrings.xml': s('<sst><si><t>단어</t></si><si><t>메모</t></si><si><r><t>食</t></r><r><t>べる</t></r><rPh sb="0" eb="1"><t>た</t></rPh></si></sst>'),
    'xl/worksheets/sheet1.xml': s('<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>뜻</t></is></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" s="1"/><c r="C2"><v>3</v></c></row></sheetData>') };
  eq(C.toCards(C.readXlsx(files)), [{ f: '食べる', n: '3' }]);
});
test('내보낸 CSV를 다시 읽으면 같다', () => {
  const c = { f: 'a,"b"', b: '줄\n둘', p: '', e: 'e', x: '', n: '', t: ['x', 'y'] };
  eq(C.toCards(C.readText(C.toCsv([c], () => '영어'))), [{ f: 'a,"b"', b: '줄\n둘', e: 'e', t: 'x y', g: '영어' }]);
});
test('안키 파일(옛 형식과 새 형식)', async () => {
  const SQL = await require('../vendor/sql-asm.js')();
  const a = new SQL.Database();
  a.run('create table col(models,decks); create table notes(id,mid,flds,tags); create table cards(nid,did)');
  a.run('insert into col values(?,?)', [JSON.stringify({ 5: { flds: [{ ord: 0, name: 'Front' }, { ord: 1, name: 'Back' }, { ord: 2, name: 'Etc' }] } }), JSON.stringify({ 9: { name: '토익::1' } })]);
  a.run('insert into notes values(1,5,?,?)', ['<b>run</b>[sound:a.mp3]\x1f달리다<br>뛰다&amp;\x1f참고', ' v ']);
  a.run('insert into cards values(1,9)');
  eq(C.readAnki(a), { cards: [{ t: 'v', g: '토익::1', a: 'a.mp3', f: 'run', b: '달리다\n뛰다&', n: '참고' }] });
  const b = new SQL.Database();
  b.run('create table fields(ntid,ord,name); create table decks(id,name); create table col(models,decks); create table notes(id,mid,flds,tags); create table cards(nid,did)');
  b.run('insert into fields values(1700000000001,0,"Text"),(1700000000001,1,"Back Extra")'); b.run('insert into decks values(1700000000002,?)', ['가\x1f나']);
  b.run('insert into notes values(1,1700000000001,?,"")', ['수도는 {{c1::서울}}\x1f']); b.run('insert into cards values(1,1700000000002)');
  eq(C.readAnki(b).cards, [{ t: '', g: '가::나', f: '수도는 {{c1::서울}}' }]);
});
test('복습 간격: 다시 < 어려움 < 알맞음 < 쉬움, 오래될수록 길어짐', () => {
  let now = Date.UTC(2026, 0, 1), s;
  const first = C.preview(null, .9, now);
  ok(first[1].d <= first[2].d && first[2].d <= first[3].d && first[3].d < first[4].d);
  eq(first[1].d - now, 6e4);
  const gaps = [];
  for (let i = 0; i < 7; i++) { s = C.preview(s, .9, now)[3]; gaps.push((s.d - now) / C.DAY); now = s.d; }
  ok(gaps.at(-1) > 60 && gaps[3] > gaps[2], gaps.join());
  const miss = C.preview(s, .9, now)[1];
  eq([miss.st, miss.l], [3, 1]); ok(miss.d - now <= 10 * 6e4);
});
test('하루 새 카드 수, 쉬는 카드, 양쪽 묻기', () => {
  const now = Date.now(), deck = { id: 'd', day: 3, rev: true }, L = Array.from({ length: 10 }, (_, i) => ({ id: i, d: 'd', f: 'w' + i, b: 'm' }));
  eq(C.plan(L, () => deck, now).fresh.map(x => x.u), ['f', 'f', 'f']);
  L[0].s = { f: C.preview(null, .9, now)[4] }; L[1].z = 1;
  const p = C.plan(L, () => deck, now);
  eq(p.fresh.map(x => x.c.id), [2, 3]);
  const next = C.plan([L[0]], () => deck, now + C.DAY);
  eq(next.fresh.map(x => x.u), ['r']);
});
test('쓴 답 맞히기', () => {
  const c = { f: 'to give up (on)', b: '포기하다', p: '' };
  ok(C.same('Give up', c, 'f')); ok(!C.same('give', c, 'f')); ok(!C.same('', c, 'f'));
  const T = (t, f, o, u = 'f', x = {}) => C.typo(t, { f, ...x }, u, o);
  ok(T('aple', 'apple') && T('appel', 'apple') && T('applee', 'apple') && T('to apologise', 'apologize'), '한 글자 오타');
  ok(!T('pineapple', 'apple') && !T('apple', 'apple') && !T('appla', 'apples') && !T('ct', 'cat') && !T('', 'apple'));
  ok(!T('form', 'from', [{ f: 'form' }]) && T('form', 'from', []), '단어장에 있는 다른 단어는 오타가 아니다');
  ok(!T('電話', '電車') && !T('서울역에', '서울역은') && !T('writen', 'write', [], 'v0', { v: '과거분사: written' }));
  ok(C.same('たべる', { f: '食べる', p: 'たべる' }, 'f'));
  ok(C.same('서울', { f: '수도는 {{c1::서울::도시}}' }, 'c1'));
});
test('두 기기의 기록은 카드마다 나중 것', () => {
  const m = C.merge('k-1', { cards: { a: { m: 1, f: 'old' }, b: { m: 5, f: 'keep' } } }, { cards: { a: { m: 2, del: 1 }, b: { m: 4 }, c: { m: 1 } } });
  eq(m, { cards: { a: { m: 2, del: 1 }, b: { m: 5, f: 'keep' }, c: { m: 1 } } });
});
test('새 카드는 복습 사이에 고르게', () => eq(C.weave(['r', 'r', 'r', 'r'], ['n', 'n']).join(''), 'rnrrnr'));
test('안키의 그림과 소리', async () => {
  const SQL = await require('../vendor/sql-asm.js')(), d = new SQL.Database();
  d.run('create table fields(ntid,ord,name); create table decks(id,name); create table col(models,decks); create table notes(id,mid,flds,tags); create table cards(nid,did)');
  d.run('insert into fields values(1,0,"Front"),(1,1,"Back")'); d.run("insert into notes values(1,1,?,'')", ['<img class=x src="a%20b.png">\x1f고양이[sound:c.mp3]']);
  eq(C.readAnki(d).cards, [{ t: '', g: '', b: '고양이', i: 'a b.png', front: 1, a: 'c.mp3', f: '그림을 보고 답하세요' }]);
  eq(C.ankiMedia(Buffer.from('{"0":"a.png"}')), { 0: 'a.png' });
  eq(C.ankiMedia(Buffer.concat([Buffer.from([10, 9, 10, 5]), Buffer.from('a.png'), Buffer.from([16, 5, 10, 7, 10, 5]), Buffer.from('b.mp3')])), { 0: 'a.png', 1: 'b.mp3' });
});
test('AI가 채운 자세한 칸과 목적 짐작', () => {
  eq(C.toCards(C.readText('단어,뜻,품사,함께 쓰는 말,유의어,반의어,도움말,그림,분류\nhire,고용하다,동사,hire staff,employ,fire,fire와 짝,🤝,인사')), [{ f: 'hire', b: '고용하다', o: '동사', k: 'hire staff', y: 'employ\nfire', h: 'fire와 짝', i: '🤝', t: '인사' }]);
  eq(['토익 빈출 동사', '공항에서 쓰는 영어', '통계 용어', '아무거나'].map(C.guessUse), ['exam', 'travel', 'study', '']);
  ok(C.isEmoji('🤝') && C.isEmoji('🇰🇷') && C.isEmoji('ℹ️') && !C.isEmoji('a.png') && !C.isEmoji('고양이'));
});
test('나의 노트에서 보낸 단어: 같은 단어, 표 가리기, 담은 횟수', () => {
  const same = (a, b) => { const q = C.bases(b); return [...C.bases(a)].some(x => q.has(x)); };
  for (const [a, b] of [['analyzed', 'analyzing'], ['loci', 'locus'], ['Analyses', 'analysis'], ['carried', 'carry'], ['SNPs', 'SNP'], ['base pairs', 'base pair'], ['analysed', 'analyze'], ['running', 'run'], ['alleles', 'allele']]) ok(same(a, b), a + ' = ' + b);
  for (const [a, b] of [['evening', 'even'], ['news', 'new'], ['hoping', 'hop'], ['bias', 'bia'], ['seed', 'see'], ['locus', 'focus'], ['string', 'str'], ['number', 'numb']]) ok(!same(a, b), a + ' ≠ ' + b);
  const T = s => C.isNote(C.readText(s));
  ok(T('단어,뜻,예문,메모,단어장\na,,A b.,출처: K,논문 단어') && T('단어,뜻,단어장\na,가,논문 단어::Kim 2024') && T('단어,뜻,메모,단어장\na,가,모르는 단어로 2번 담음,내 것'));
  ok(!T('단어,뜻,메모\na,가,출처: 교과서') && !T('단어,뜻,문장,출처,단어장\na,,A.,Kim,논문: SNP') && !T('단어,뜻,메모,단어장\na,가,그냥,영어') && !T('뜻,단어,메모,단어장\n가,a,출처: K,논문 단어'));
  ok(!C.isNote(C.readText(C.toCsv([{ f: 'a', b: '가', n: '출처: K' }], () => '논문 단어'))), '내 백업 표는 아니다');
  eq(C.noteOf('모르는 단어로 3번 담음 · 출처: K, 3쪽'), { q: 3, told: true, n: '출처: K, 3쪽' }); eq(C.noteOf('출처: K'), { q: 0, told: true, n: '출처: K' }); eq(C.noteOf('내 메모'), { q: 0, told: false, n: '내 메모' }); eq(C.noteOf('모르는 단어로 12번 담음').n, '');
  const back = C.toCards(C.readText(C.toCsv([{ f: 'a', b: '가', n: '출처: K', q: 4 }], () => 'x')))[0]; eq(C.noteOf(back.n), { q: 4, told: true, n: '출처: K' });
});
test('일부만 외워도 하루 새 카드 수를 넘기지 않음', () => {
  const now = Date.now(), L = [1, 2, 3].map(id => ({ id, d: 'd', f: 'w' + id })); L[0].s = { f: C.preview(null, .9, now)[4] };
  eq(C.plan(L.slice(1), () => ({ day: 1 }), now, L).fresh, []);
});
test('예문 여러 개, 쓰는 상황, 활용형', () => {
  const [c] = C.toCards(C.readText('단어,뜻,예문1,예문뜻1,예문2,예문뜻2,예문3,예문뜻3,쓰는 상황,활용형\nhire,고용하다,He hires.,그가 고용한다.,I hired her.,,,,회사에서,과거형: hired | 명사: hiring(채용)'));
  eq(c, { f: 'hire', b: '고용하다', w: '회사에서', v: '과거형: hired | 명사: hiring(채용)', e: 'He hires.\nI hired her.', x: '그가 고용한다.\n' });
  eq(C.examples(c), [['He hires.', '그가 고용한다.', ''], ['I hired her.', '', '']]);
  eq(C.forms(c), [['과거형', 'hired'], ['명사', 'hiring(채용)']]);
  ok(C.same('Hired', c, 'v0') && C.same('hiring', c, 'v1') && !C.same('hire', c, 'v0'));
  eq(C.examples({ e: '한 줄\n두 줄', x: '뜻 하나' }), [['한 줄\n두 줄', '뜻 하나', '']]);
  const back = C.toCards(C.readText(C.toCsv([c, { f: 'a', b: 'b', e: 'one', x: '하나' }], () => '')));
  eq([C.examples(back[0]), C.forms(back[0]), C.examples(back[1])], [C.examples(c), C.forms(c), [['one', '하나', '']]]);
});

test('예문 발음과 시기를 읽고, 내보낸 표를 다시 읽는다', () => {
  const [c] = C.toCards(C.readText('단어,뜻,예문1,예문뜻1,예문발음1,예문2,예문뜻2,예문발음2,시기\n駅,역,駅はどこですか。,역은 어디예요?,えきは どこですか。,駅で会う。,역에서 만난다.,えきで あう。,1900년'));
  eq(C.examples(c), [['駅はどこですか。', '역은 어디예요?', 'えきは どこですか。'], ['駅で会う。', '역에서 만난다.', 'えきで あう。']]); eq(c.j, '1900년');
  eq(C.examples(C.toCards(C.readText(C.toCsv([c], () => '')))[0]), C.examples(c));
});
test('가나와 병음을 한글과 로마자로', () => {
  eq(['これは いくらですか。', 'とうきょう', 'せんせい', 'きっぷ', 'がっこう', 'コーヒー'].map(k => C.kana(k, 'ko')), ['코레와 이쿠라데스카.', '토-쿄-', '센세-', '킷푸', '갓코-', '코-히-']);
  eq(C.kana('きっぷは どこですか。', 'en').toLowerCase(), 'kippuwa dokodesuka.');
  eq(['Zhège duōshǎo qián?', 'Nǐ hǎo', 'Běijīng', 'Zài nǎr?'].map(C.pinyin), ['저거 둬사오 첸?', '니 하오', '베이징', '짜이 날?']);
});
test('예문에서 외우는 단어를 바뀐 꼴까지 찾는다', () => {
  const on = (e, c, l) => C.marks(e, c, l).filter(x => x[1]).map(x => x[0]).join('+');
  eq(on('He ran home.', { f: 'run', v: '과거형: ran' }, 'en-US'), 'ran'); eq(on('We are running out of milk.', { f: 'run out of' }, 'en-US'), 'running out of'); eq(on('The runway is long.', { f: 'run' }, 'en-US'), '');
  eq(on('漢字が読めません。', { f: '読む', p: 'よむ', v: 'ます형: 読みます' }, 'ja-JP'), '読めません'); eq(on('我买了票。', { f: '票' }, 'zh-CN'), '票');
  eq(C.marks('a < b run', { f: 'run' }, 'en-US').map(x => x[0]).join(''), 'a < b run');
});

test('한자만 있는 말은 예문과 읽기로 일본어와 중국어를 가린다', () => {
  const g = c => C.guessLang([c.f], [c]);
  eq(g({ f: '学校', e: '学校に行きます。' }), 'ja-JP'); eq(g({ f: '学校', p: 'がっこう' }), 'ja-JP'); eq(g({ f: '学校', e: '我去学校。' }), 'zh-CN');
  eq(g({ f: '学校', p: 'xuéxiào' }), 'zh-CN'); eq(g({ f: '学校', p: 'シュエシャオ', e: '我去学校。' }), 'zh-CN'); eq(g({ f: '学校' }), 'zh-CN');
  eq(C.guessLang(['学校', '食べる'], []), 'ja-JP'); eq(g({ f: '학교', p: 'hakgyo' }), 'ko-KR');
});
test('AI가 나눠 준 답을 한꺼번에 붙여넣어도 다 읽는다', () => {
  const h = '단어,뜻,예문1,예문뜻1', a = '"run","달리다","I run, daily.","매일 달린다."', b = '"go","가다","I go.","간다."', f = t => C.toCards(C.readText(t)).map(c => c.f).join();
  eq(f('```csv\n' + h + '\n' + a + '\n```\n계속\n```csv\n' + h + '\n' + b + '\n```'), 'run,go');
  eq(f(h + '\n' + a + '\n' + h + '\n' + b), 'run,go');
  eq(f('```csv\n' + h + '\n' + a + '\n```\n쓰는 법:\n```\nnpm i\n```'), 'run');
});

test('듣기: 소리를 화면 언어의 글자로 적는다', () => {
  const s = (f, p, l, ui) => C.sound({ f, p }, l, ui);
  eq(['ko', 'ja', 'zh'].map(u => s('confirm', '/kənˈfɜrm/', 'en-US', u)), ['컨펌', 'カンファーム', '/kənˈfɜrm/']);
  eq([['passport', '/ˈpæsˌpɔrt/'], ['ticket', '/ˈtɪkɪt/'], ['check out', '/tʃek aʊt/'], ['cancel', '/ˈkænsəl/'], ['review', '/rɪˈvju/'], ['request', '/rɪˈkwest/']].map(x => s(...x, 'en-US', 'ko')), ['패스포트', '티킷', '첵 아웃', '캔슬', '리뷰', '리퀘스트']);
  eq([['stop', '/stɑp/'], ['reservation', '/ˌrezərˈveɪʃən/'], ['ticket', '/ˈtɪkɪt/'], ['cash', '/kæʃ/']].map(x => s(...x, 'en-US', 'ja')), ['ストップ', 'レザーベイション', 'ティキット', 'キャッシュ']);
  eq(['ko', 'ja', 'en'].map(u => s('bonjour', '봉주르 /bɔ̃ʒuʁ/', 'fr-FR', u)), ['봉주르', 'ボンジュール', 'bohn-zhoor']);
  eq(['ko', 'en'].map(u => s('空港', 'くうこう', 'ja-JP', u)), ['쿠-코-', 'kūkō']); eq(s('か', '', 'ja-JP', 'ko'), '카'); eq(s('が', '', 'ja-JP', 'ko'), '가'); eq(s('空港', '', 'ja-JP', 'ko'), '');
  eq(['ko', 'ja', 'en'].map(u => s('护照', 'hùzhào', 'zh-CN', u)), ['후자오', 'フージャオ', 'hùzhào']); eq(s('单人间', 'dānrénjiān', 'zh-CN', 'ja'), 'ダンレンジエン');
  eq(['ja', 'en', 'zh', 'ko'].map(u => s('감사합니다', '', 'ko-KR', u)), ['カムサハムニダ', 'gamsahamnida', 'gamsahamnida', '']);
  eq(s('water', '', 'en-US', 'ko'), '');
});
