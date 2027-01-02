/* 화면과 상관없는 부분: 표 읽기, 카드 나누기, 복습 날짜 계산, 두 기기의 기록 합치기 */
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const FS = node ? require('./vendor/ts-fsrs.js') : root.FSRS;

  /* ---------- 표 읽기 ---------- */
  const NAMES = {
    f: '단어 术语 앞면 앞 표현 용어 질문 문제 어휘 word front term expression question vocabulary vocab text 単語 漢字 한자 单词 单字 生词 词汇 短语 表达 用语 用語 表現 問題 问题 正面 單字 單詞 生字 術語 詞彙 片語',
    b: '뜻 핵심 핵심내용 keypoints 要点 ポイント 뒷면 뒤 의미 답 정답 해석 설명 번역 한국어 meaning back definition answer translation korean 意味 释义 意思 含义 解释 中文 中文意思 日本語 訳 和訳 定義 定义 答案 答え 背面 釋義 解釋',
    p: '발음 발음기호 읽기 읽는법 병음 요미가나 히라가나 후리가나 pronunciation reading ipa phonetic pinyin kana furigana 発音 読み 読み方 发音 音标 拼音 读音 發音 音標 讀音',
    e: '예문 예시 문장 원문 원문문장 읽은문장 나온문장 논문문장 문맥 context example examplesentence sentence 例文 例句 上下文 文脈',
    x: '예문뜻 예문해석 예문번역 예문의미 examplemeaning exampletranslation sentencemeaning sentencetranslation 例句释义 例句翻译 例句意思 例文訳 例文の訳 例文意味 例文の意味 例句釋義 例句翻譯',
    n: '메모 비고 노트 참고 출처 논문 논문제목 자료 source paper reference note notes memo extra backextra 备注 笔记 出处 メモ 備考 出典 備註 筆記 出處',
    o: '품사 pos partofspeech wordclass 词性 品詞 詞性',
    k: '함께쓰는말 함께알아둘것 관련용어 relatedterms 相关术语 関連用語 어울리는말 자주쓰는표현 연어 collocation collocations phrase phrases 常用搭配 搭配 よく使う組み合わせ コロケーション 相關術語',
    y: '비슷한말 반대말 비슷한말반대말 유의어 동의어 반의어 synonym synonyms antonym antonyms synonymsopposites 近义词 反义词 近反义词 同义词 類義語 対義語 類義語・対義語 同義語 近義詞 反義詞 近反義詞 同義詞',
    h: '도움말 헷갈리는말 commonconfusions 易混淆点 混同しやすい点 외우는법 암기법 암기팁 팁 어원 헷갈리는점 주의 tip tips mnemonic hint etymology 提示 记忆方法 ヒント 覚え方 語源 易混淆點 記憶方法',
    w: '쓰는상황 주로쓰는상황 상황 쓰임 용법 뉘앙스 situation usage context when 使用场景 用法 場面 使う場面 使い方 使用場景 使用情境',
    v: '활용형 활용 변화형 변화 어형변화 시제 forms wordforms conjugation inflection conjugations inflections 词形变化 词形 活用形 活用 詞形變化 詞形',
    r: '예문발음 예문읽기 예문읽는법 예문병음 예문가나 examplepronunciation examplereading 例句拼音 例句发音 例句读音 例文読み 例文の読み 例文読み方 例文発音 例句發音 例句讀音',
    j: '시기 연도 연대 때 year date period era 时间 年份 年代 時期 年 年号 時間',
    i: '그림 이미지 사진 그림문자 이모지 image picture photo img emoji 图片 表情符号 画像 絵文字 圖片 表情符號',
    a: '소리 음성 녹음 audio sound voice pronunciationaudio 声音 音频 音声 聲音 音訊',
    t: '태그 분류 주제 카테고리 tag category topic tags categories 分类 标签 主题 分類 タグ カテゴリ 標籤',
    g: '단어장 덱 deck deckname 单词本 牌组 単語帳 デッキ 單字本 單詞本 牌組',
  };
  const MANY = 'nkyhtwv'; // 칸이 여럿이어도 이어 붙이는 것
  const ROLE = {};
  for (const r in NAMES) for (const w of NAMES[r].split(' ')) ROLE[w] = r;
  const roleOf = s => {
    s = String(s).toLowerCase().replace(/[\s_\-()·.:*]/g, '');
    const k = ROLE[s.replace(/\d$/, '')]; // 예문1, 예문2처럼 번호가 붙은 칸
    return ROLE[s] || (k && (MANY + 'exr').includes(k) ? k : '');
  };
  /** [칸 종류, 내용]들을 카드 하나로. 예문이 여럿이면 e와 x를 줄마다 짝지어 둔다. */
  function gather(pairs, c = {}) {
    const E = [], X = [], R = [];
    for (const [k, v] of pairs) {
      if (k === 'e') E.push(v); else if (k === 'x') X.push(v); else if (k === 'r') R.push(v);
      else if (k && v && (!c[k] || MANY.includes(k))) c[k] = c[k] ? c[k] + '\n' + v : v;
    }
    // 예문 발음은 예문과 줄을 맞춘다. 빈 예문 자리는 함께 뺀다.
    if (R.some(Boolean)) c.r = E.length > 1 ? E.map((e, i) => [e, line(R[i])]).filter(p => p[0]).map(p => p[1]).join('\n') : R.filter(Boolean).join('\n');
    return Object.assign(c, joinEx(E.length > 1 ? E.map((e, i) => [e, X[i]]) : E.length || X.length ? [[E[0], X.filter(Boolean).join('\n')]] : []));
  }
  const line = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
  function joinEx(list) {
    list = list.filter(p => p[0] || p[1] && list.length === 1);
    if (!list.length) return {};
    if (list.length === 1) return { ...(list[0][0] ? { e: list[0][0] } : {}), ...(list[0][1] ? { x: list[0][1] } : {}) };
    return { e: list.map(p => line(p[0])).join('\n'), x: list.map(p => line(p[1])).join('\n') };
  }
  /** 카드의 예문들: [[예문, 뜻, 발음], …]. 줄 수가 맞을 때만 나눈다(긴 글 하나를 쪼개지 않게). */
  function examples(c) {
    const e = String(c.e || '').split('\n'), x = String(c.x || '').split('\n');
    const r = String(c.r || '').split('\n'), at = i => r.length === e.length ? r[i].trim() : '';
    return e.length > 1 && e.length === x.length ? e.map((v, i) => [v.trim(), x[i].trim(), at(i)]).filter(p => p[0]) : c.e ? [[c.e, c.x || '', c.r || '']] : [];
  }
  /** '과거: ran | 과거분사: run' → [['과거', 'ran'], ['과거분사', 'run']] */
  const forms = c => String(c.v || '').split(/\s*[|\n;]\s*/).map(s => s.match(/^([^:：]+?)\s*[:：]\s*(.+)$/)).filter(Boolean).map(m => [m[1].trim(), m[2].trim()]);

  function parseCsv(text, sep) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c !== '"') cur += c;
        else if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else if (c === '"' && cur === '') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); rows.push(row); row = []; cur = '';
      } else cur += c;
    }
    row.push(cur); rows.push(row);
    return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
  }

  function guessSep(text) {
    let best = null, top = 0;
    for (const s of ['\t', ',', ';']) {
      const rows = parseCsv(text.slice(0, 20000), s).slice(0, 30);
      const wide = rows.filter(r => r.length > 1);
      if (wide.length < Math.max(1, rows.length * 0.7)) continue;
      const n = wide[0].length, same = wide.filter(r => r.length === n).length / rows.length;
      const score = same * 10 + (s === '\t' ? 3 : 0);
      if (score > top) { top = score; best = s; }
    }
    return best;
  }

  /** 글을 칸으로 나눈 표로 바꾼다. AI 답변에 섞인 설명 줄과 코드 표시는 걷어 낸다. */
  function readText(raw) {
    let text = String(raw).replace(/^\uFEFF/, '').trim();
    // AI가 길어서 나눠 준 답은 코드 블록이 여럿이고 저마다 첫 줄이 다시 온다. 이어 붙이고 되풀이된 첫 줄은 뺀다.
    const fence = [...text.matchAll(/```[\w-]*\s*\n([\s\S]*?)```/g)].map(m => m[1].trim());
    if (fence.length) { const top = fence[0].split(/\r?\n/)[0]; text = fence.length > 1 && !/^[\[{]/.test(top) ? [fence[0], ...fence.slice(1).filter(f => f.split(/\r?\n/)[0] === top)].join('\n') : fence[0]; }
    const first = text.split(/\r?\n/)[0];
    if (first.split(',').length > 3 && first.length > 12) text = [first, ...text.split(/\r?\n/).slice(1).filter(l => l !== first)].join('\n');
    if (/^[\[{]/.test(text)) { try { return readJson(JSON.parse(text)); } catch (e) { /* 표로 읽어 본다 */ } }
    let sep = null, head = null;
    // 안키가 내보낸 글 파일은 첫머리에 #separator:tab 같은 줄이 있다.
    while (/^#[\w ]+:/.test(text)) {
      const end = text.search(/\r?\n/), line = end < 0 ? text : text.slice(0, end);
      const [, k, v] = line.match(/^#([\w ]+):(.*)$/);
      if (k === 'separator') sep = { tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ' }[v.trim().toLowerCase()] || v.trim();
      if (k === 'columns') head = v;
      text = end < 0 ? '' : text.slice(end).trimStart();
    }
    const lines = text.split(/\r?\n/);
    const bars = lines.filter(l => /^\s*\|.*\|\s*$/.test(l));
    if (!sep && bars.length > 1) {
      return table(bars.map(l => l.trim().slice(1, -1).split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/g, '\n')))
        .filter(r => !r.every(c => /^:?-+:?$/.test(c))));
    }
    sep = sep || guessSep(text);
    if (sep) return table(parseCsv(head ? head + '\n' + text : text, sep));
    // "apple - 사과" 처럼 적은 목록
    const pairs = lines.map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').match(/^(.+?)\s*(?:\s[-–—=]\s|\s?[:：]\s)\s*(.+)$/)).filter(Boolean);
    if (pairs.length) return table(pairs.map(m => [m[1].trim(), m[2].trim()]));
    return table(lines.map(l => [l.trim()]).filter(r => r[0]));
  }

  function readJson(v) {
    if (!Array.isArray(v)) v = Object.values(v || {}).find(Array.isArray) || [];
    if (Array.isArray(v[0])) return table(v.map(r => r.map(c => String(c ?? ''))));
    v = v.filter(o => o && typeof o === 'object');
    const keys = [...new Set(v.flatMap(Object.keys))];
    const one = c => Array.isArray(c) ? c.join(' ') : c == null ? '' : String(c);
    return table([keys, ...v.map(o => keys.map(k => one(o[k])))], true);
  }

  const KANA = /[\u3040-\u30ff]/, HANGUL = /[\uac00-\ud7a3]/, HAN = /[\u3400-\u9fff]/;

  /** {head, rows, roles}: 칸마다 어떤 내용인지(roles)까지 짐작한다. */
  function table(all, hasHead) {
    const width = Math.max(0, ...all.map(r => r.length));
    all = all.map(r => Array.from({ length: width }, (_, i) => r[i] ?? ''));
    let roles = (all[0] || []).map(roleOf);
    const known = hasHead || roles.includes('f') || roles.filter(Boolean).length >= 2;
    const head = known ? all[0] : null, rows = known ? all.slice(1) : all;
    if (!known) roles = roles.map(() => '');
    roles = roles.map((r, i) => r && !(MANY + 'exr').includes(r) && roles.indexOf(r) !== i ? '' : r);
    const col = i => rows.slice(0, 40).map(r => r[i]).filter(Boolean);
    const free = () => roles.findIndex((r, i) => !r && col(i).length);
    if (!roles.includes('f') && free() >= 0) roles[free()] = 'f';
    if (!roles.includes('b') && free() >= 0) roles[free()] = 'b';
    if (!known) for (let i; (i = free()) >= 0;) {
      const c = col(i), most = t => c.filter(t).length > c.length * 0.6;
      const kind = most(s => /^[\[/].*[\]/]$/.test(s) || (KANA.test(s) && !HAN.test(s) && s.length < 16)) ? 'p'
        : !roles.includes('e') ? 'e' : HANGUL.test(c.join('')) ? 'x' : 'n';
      if (roles.includes(kind)) break;
      roles[i] = kind;
    }
    return { head, rows, roles };
  }

  const toCards = t => t.rows.map(r => gather(t.roles.map((k, i) => [k, r[i]]))).filter(c => c.f);

  function decode(bytes) {
    const D = (n, o) => new TextDecoder(n, o);
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return D('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return D('utf-16be').decode(bytes);
    try { return D('utf-8', { fatal: true }).decode(bytes); } catch (e) { return D('euc-kr').decode(bytes); }
  }

  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const unent = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  });

  /** 엑셀 파일의 첫 시트. files는 압축을 푼 {이름: 바이트}. */
  function readXlsx(files) {
    const get = n => files[n] ? new TextDecoder().decode(files[n]) : '';
    const inner = s => unent([...s.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''));
    const shared = [...get('xl/sharedStrings.xml').matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(m => inner(m[1]));
    const name = Object.keys(files).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0];
    if (!name) throw Object.assign(new Error(Core.say.sheet), { say: 1 });
    const rows = [...get(name).matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)].map(m => {
      const out = [];
      for (const [, at, body] of m[1].matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (at.match(/\sr="([A-Z]+)/) || [])[1];
        const i = ref ? [...ref].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : out.length;
        const v = ((body || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1] ?? '';
        const type = (at.match(/\st="(\w+)"/) || [])[1];
        out[i] = (type === 's' ? shared[+v] : type === 'inlineStr' ? inner(body || '') : unent(v)) || '';
      }
      return Array.from(out, c => (c || '').trim());
    }).filter(r => r.some(Boolean));
    return table(rows);
  }

  const plain = h => unent(String(h).replace(/\[sound:[^\]]*\]/g, '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(div|p|li|tr)>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  /** 안키의 그림·소리 목록: {zip 안의 이름: 원래 이름}. 옛 형식은 JSON, 새 형식은 protobuf. */
  function ankiMedia(bytes) {
    if (bytes[0] === 0x7b) return JSON.parse(new TextDecoder().decode(bytes));
    const out = {}; let at = 0, n = 0;
    const int = () => { let v = 0, k = 1, b; do { b = bytes[at++]; v += (b & 127) * k; k *= 128; } while (b & 128); return v; };
    while (at < bytes.length) {
      int(); const end = int() + at;
      while (at < end) { const t = int(); if (t % 8 === 2) { const l = int(); if (t >> 3 === 1) out[n] = new TextDecoder().decode(bytes.subarray(at, at + l)); at += l; } else int(); }
      n++;
    }
    return out;
  }

  /** 안키 파일(sql.js로 연 데이터베이스) → 카드. 그림(i)과 소리(a)는 파일 이름으로 적어 둔다. */
  function readAnki(db) {
    const q = s => { const r = db.exec(s)[0]; return r ? r.values : []; };
    const tables = q("select name from sqlite_master where type='table'").map(r => r[0]);
    const fields = {}, decks = {};
    if (tables.includes('fields')) {
      for (const [nt, ord, name] of q('select ntid, ord, name from fields')) (fields[nt] = fields[nt] || [])[ord] = name;
      for (const [id, name] of q('select id, name from decks')) decks[id] = String(name).split('\x1f').join('::');
    } else {
      const [models, ds] = q('select models, decks from col')[0].map(JSON.parse);
      for (const id in models) fields[id] = models[id].flds.sort((a, b) => a.ord - b.ord).map(f => f.name);
      for (const id in ds) decks[id] = ds[id].name;
    }
    const home = {};
    for (const [nid, did] of q('select nid, did from cards')) home[nid] = home[nid] || did;
    const cards = q('select id, cast(mid as text), flds, tags from notes').map(([id, mid, flds, tags]) => {
      const raw = flds.split('\x1f'), img = flds.match(/<img[^>]*?\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i), snd = flds.match(/\[sound:([^\]]+)\]/);
      const vals = raw.map(plain), names = fields[mid] || [], c = { t: tags.trim(), g: decks[home[id]] || '' };
      const roles = vals.map((v, i) => roleOf(names[i] || ''));
      gather(vals.map((v, i) => [/[ia]/.test(roles[i]) ? '' : roles[i], v]), c);
      const rest = vals.filter((v, i) => v && !roles[i]);
      const face = Math.max(0, roles.indexOf('f'));
      if (img) { c.i = unent(img[1] || img[2] || img[3]); try { c.i = decodeURIComponent(c.i); } catch (e) { /* 적힌 그대로 */ } if (/<img/i.test(raw[face])) c.front = 1; }
      if (snd) c.a = unent(snd[1]);
      if (!c.f && c.front) c.f = Core.say.look;
      if (!c.f) c.f = rest.shift();
      if (!c.b && !/\{\{c\d+::/.test(c.f || '')) c.b = rest.shift();
      if (rest.length) c.n = [c.n, ...rest].filter(Boolean).join('\n');
      return c;
    }).filter(c => c.f);
    return { cards };
  }

  function toCsv(cards, deckName, names) {
    const cell = s => /[",\n\r]/.test(s = String(s ?? '')) ? '"' + s.replace(/"/g, '""') + '"' : s;
    const ex = cards.map(examples), no = Array.from({ length: Math.max(1, ...ex.map(e => e.length)) }, (_, i) => i);
    // 칸 이름: 단어 뜻 품사 발음 / 예문 예문뜻 / 나머지. 어느 언어로 내보내도 다시 읽을 수 있다(NAMES).
    const [one, two, rest] = names || [['단어', '뜻', '품사', '발음'], ['예문', '예문뜻', '예문발음'], ['시기', '쓰는 상황', '활용형', '함께 쓰는 말', '비슷한 말', '도움말', '그림', '분류', '메모', '단어장']];
    const head = [...one, ...no.flatMap(i => two.map(t => (t + (i ? i + 1 : '')).trim())), ...rest];
    return '\uFEFF' + [head, ...cards.map((c, n) => [c.f, c.b, c.o, c.p, ...no.flatMap(i => ex[n][i] || ['', '', '']), c.j, c.w, c.v, c.k, c.y, c.h, c.em, (c.t || []).join(' '), c.q ? [`모르는 단어로 ${c.q}번 담음`, c.n].filter(Boolean).join(' · ') : c.n, deckName(c)])]
      .map(r => r.map(cell).join(',')).join('\r\n');
  }

  /* ---------- 말의 종류 ---------- */
  /** 한자만 있는 말은 예문과 읽기를 보고 일본어인지 중국어인지 가린다. near: 카드들. 알 수 없으면 '' */
  function hanLang(near) {
    for (const c of near) { if (KANA.test(c.e || '')) return 'ja-JP'; if (HAN.test(c.e || '')) return 'zh-CN'; if (/[\u3041-\u309f]/.test(c.p || '')) return 'ja-JP'; if (/[a-zā-ǜ]/i.test(c.p || '')) return 'zh-CN'; }
    return near.some(c => KANA.test(c.f || '')) ? 'ja-JP' : '';
  }
  function guessLang(texts, near = []) {
    const s = texts.join(' ');
    if (KANA.test(s)) return 'ja-JP';
    if (HANGUL.test(s)) return 'ko-KR';
    if (HAN.test(s)) return hanLang(near) || 'zh-CN';
    return /[a-z]/i.test(s) ? 'en-US' : 'ko-KR';
  }

  /** 이름만 보고 외우는 목적을 짐작한다. */
  const guessUse = s => /토익|토플|텝스|오픽|아이엘츠|jlpt|jpt|hsk|toeic|toefl|ielts|수능|내신|시험|자격증|기출|고시|공무원|\bexam|考试|考研|四级|六级|雅思|托福|試験|英検|受験/i.test(s) ? 'exam'
    : /여행|공항|호텔|관광|travel|trip|airport|hotel|旅行|旅游|机场|酒店|空港|ホテル|観光/i.test(s) ? 'travel' : /회화|일상|대화|인사|speaking|conversation|口语|会话|日常|会話|挨拶/i.test(s) ? 'talk'
    : /업무|비즈니스|회사|회의|이메일|면접|business|meeting|interview|商务|工作|会议|邮件|面试|ビジネス|仕事|会議|メール|面接/i.test(s) ? 'work' : /논문|전공|학교|수업|강의|통계|의학|법학|생물|화학|물리|경제|역사|한국사|용어|statistics|biology|chemistry|physics|history|medical|论文|专业|统计|医学|法学|生物|化学|物理|经济|历史|术语|用語|論文|専門|統計|経済|歴史/i.test(s) ? 'study' : '';
  const isEmoji = s => !!s && s.length <= 16 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s) && !/\p{L}/u.test(s.replace(/ℹ/g, ''));   // ℹ 는 글자로도 분류된다

  /* ---------- 카드에서 나오는 질문 ----------
     f: 단어→뜻, r: 뜻→단어, c1 c2…: 빈칸 */
  const clozes = s => [...new Set([...String(s).matchAll(/\{\{c(\d+)::/g)].map(m => 'c' + m[1]))].sort();
  const unitsOf = (card, deck) => {
    const c = clozes(card.f);
    return c.length ? c : deck && deck.rev && card.b ? ['f', 'r'] : ['f'];
  };

  /* ---------- 복습 날짜 (FSRS) ---------- */
  const DAY = 864e5;
  const dayStart = (t = Date.now()) => { const d = new Date(t - 4 * 36e5); d.setHours(4, 0, 0, 0); return +d; };
  const dayKey = t => { const d = new Date(t - 4 * 36e5), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
  const engines = {};
  const engine = keep => engines[keep] = engines[keep] || FS.fsrs(FS.generatorParameters({ request_retention: keep, enable_fuzz: true, maximum_interval: 3650 }));
  const open = (s, now) => s ? {
    due: new Date(s.d), stability: s.s, difficulty: s.i, elapsed_days: 0, scheduled_days: s.sd, learning_steps: s.ls,
    reps: s.r, lapses: s.l, state: s.st, last_review: new Date(s.lr),
  } : FS.createEmptyCard(new Date(now));
  /** 네 가지 답을 골랐을 때 각각의 다음 상태. s가 없으면 새 카드. */
  function preview(s, keep, now) {
    const all = engine(keep).repeat(open(s, now), new Date(now)), out = {};
    for (const g of [1, 2, 3, 4]) {
      const c = all[g].card, r = n => Math.round(n * 1e4) / 1e4;
      out[g] = { d: +c.due, s: r(c.stability), i: r(c.difficulty), sd: c.scheduled_days, ls: c.learning_steps, r: c.reps, l: c.lapses, st: c.state, lr: now, f: s ? s.f : now };
    }
    return out;
  }
  function gap(ms) {
    const m = Math.max(1, Math.round(ms / 6e4));
    if (m < 60) return m + Core.say.units[0];
    if (m < 1440) return Math.round(m / 60) + Core.say.units[1];
    const d = Math.round(m / 1440);
    if (d < 31) return d + Core.say.units[2];
    if (d < 365) return Math.round(d / 30.4) + Core.say.units[3];
    return (d / 365).toFixed(1).replace('.0', '') + Core.say.units[4];
  }

  /** 오늘 볼 것. 새 카드는 단어장마다 하루 개수까지만, 같은 카드의 다른 질문은 다음 날로 미룬다. */
  function plan(cards, deckOf, now, all = cards) {
    const start = dayStart(now), end = start + DAY, learn = [], review = [], fresh = [], used = {};
    for (const c of all) for (const k in c.s || {}) if (c.s[k].f >= start) used[c.d] = (used[c.d] || 0) + 1;
    for (const c of cards) {
      if (c.z) continue;
      const deck = deckOf(c.d);
      if (!deck || deck.off || deck.arc) continue; // 일시정지하거나 보관한 단어장
      const units = unitsOf(c, deck), s = c.s || {};
      let busy = units.some(u => s[u] && s[u].lr >= start);
      for (const u of units) {
        const x = s[u];
        if (!x) continue;
        if (x.st === 1 || x.st === 3) { learn.push({ c, u, d: x.d }); busy = true; }
        else if (x.d < end) { review.push({ c, u, d: x.d }); busy = true; }
      }
      const u = units.find(k => !s[k]);
      if (u && !busy) {
        const cap = deck.day ?? 20;
        if ((used[c.d] || 0) < cap) { used[c.d] = (used[c.d] || 0) + 1; fresh.push({ c, u }); }
      }
    }
    learn.sort((a, b) => a.d - b.d); review.sort((a, b) => a.d - b.d);
    return { learn, review, fresh };
  }
  /** 복습 사이에 새 카드를 고르게 끼운다. */
  function weave(a, b) {
    const out = [], n = a.length + b.length;
    for (let i = 0, x = 0, y = 0; i < n; i++) out.push(y < b.length && (x >= a.length || (y + 1) / (b.length + 1) <= (x + 1) / (a.length + 1)) ? b[y++] : a[x++]);
    return out;
  }

  /* ---------- 써서 맞히기 ---------- */
  const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?。、！？~"“”]/g, '').replace(/\s+/g, ' ').trim();
  function same(typed, card, u) {
    const t = norm(typed);
    if (!t) return false;
    return answersOf(card, u).some(a => norm(a) === t || core(a) && core(a) === core(typed));
  }
  const answersOf = (card, u) => u[0] === 'v' ? ((forms(card)[u.slice(1)] || [])[1] || '').replace(/\([^)]*\)/g, '').split(/[,/]/).flatMap((a, i, l) => i ? [a] : [a, l.join(',')]) : u[0] === 'c' ? [clozeText(card.f, u)] : [card.f, ...card.f.split(/[,/;\n]/), ...(card.p && KANA.test(card.p) ? [card.p] : [])];
  const core = a => norm(a.replace(/\([^)]*\)|\[[^\]]*\]/g, '')).replace(/^(to|a|an|the) /, '');
  /** 한 글자만 다르거나 이웃한 두 글자가 바뀌었는가 */
  function oneOff(a, b) {
    a = [...a]; b = [...b];
    let i = 0, x = a.length - 1, y = b.length - 1;
    while (i <= x && i <= y && a[i] === b[i]) i++;
    while (x >= i && y >= i && a[x] === b[y]) x--, y--;
    const m = x - i + 1, n = y - i + 1;
    return m + n > 0 && m <= 1 && n <= 1 || m === 2 && n === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
  }
  /** 틀렸지만 오타로 보이는 답. 로마자처럼 글자를 이어 쓰는 말만 본다(한자나 가나는 한 글자가 다르면 다른 말이다).
      활용형은 한 글자가 바로 외울 것이라 봐주지 않고, 단어장에 있는 다른 단어(others)를 쓴 것도 오타가 아니다. */
  function typo(typed, card, u, others = []) {
    const t = core(String(typed));
    if (u[0] === 'v' || [...t].length < 4 || !/^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{M}\s'-]+$/u.test(t)) return false;
    if (!answersOf(card, u).some(a => { const c = core(a); return [...c].length >= 4 && oneOff(t, c); })) return false;
    return ![...others.map(c => c.f), ...forms(card).flatMap(f => f[1].split(/[,/]/))].some(f => core(bare(f)) === t);
  }
  const CLOZE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;
  const clozeText = (s, u) => [...s.matchAll(CLOZE)].filter(m => 'c' + m[1] === u).map(m => m[2]).join(', ');
  const bare = s => String(s || '').replace(CLOZE, '$2').replace(/\*\*(.+?)\*\*/g, '$1');

  /* ---------- 읽는 법: 가나와 병음을 한글이나 로마자로 ---------- */
  const KN = {};
  'あ아a い이i う우u え에e お오o か카ka き키ki く쿠ku け케ke こ코ko が가ga ぎ기gi ぐ구gu げ게ge ご고go さ사sa し시shi す스su せ세se そ소so ざ자za じ지ji ず즈zu ぜ제ze ぞ조zo た타ta ち치chi つ츠tsu て테te と토to だ다da ぢ지ji づ즈zu で데de ど도do な나na に니ni ぬ누nu ね네ne の노no は하ha ひ히hi ふ후fu へ헤he ほ호ho ば바ba び비bi ぶ부bu べ베be ぼ보bo ぱ파pa ぴ피pi ぷ푸pu ぺ페pe ぽ포po ま마ma み미mi む무mu め메me も모mo や야ya ゆ유yu よ요yo ら라ra り리ri る루ru れ레re ろ로ro わ와wa を오o ゔ부vu ぁ아a ぃ이i ぅ우u ぇ에e ぉ오o てぃ티ti でぃ디di とぅ투tu どぅ두du ふぁ파fa ふぃ피fi ふぇ페fe ふぉ포fo うぃ위wi うぇ웨we うぉ워wo ちぇ체che しぇ셰she じぇ제je つぁ차tsa てゅ튜tyu でゅ듀dyu'.split(' ').forEach(t => { const m = t.match(/^([ぁ-ゖ]+)([가-힣])(\w+)$/); KN[m[1]] = [m[2], m[3]]; });
  for (const [k, h, r] of [['き', '캬큐쿄', 'ky'], ['ぎ', '갸규교', 'gy'], ['し', '샤슈쇼', 'sh'], ['じ', '자주조', 'j'], ['ぢ', '자주조', 'j'], ['ち', '차추초', 'ch'], ['に', '냐뉴뇨', 'ny'], ['ひ', '햐휴효', 'hy'], ['び', '뱌뷰뵤', 'by'], ['ぴ', '퍄퓨표', 'py'], ['み', '먀뮤묘', 'my'], ['り', '랴류료', 'ry']]) [...'ゃゅょ'].forEach((y, i) => { KN[k + y] = [h[i], r + 'auo'[i]]; });
  const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  const jong = (h, n) => { const c = h.charCodeAt(h.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 0 ? h.slice(0, -1) + String.fromCharCode(c + n) : h; };
  /** 가나로 적은 글을 소리 나는 대로 옮긴다. to: 'ko' 한글, 'en' 로마자 */
  function kana(text, to = 'ko') {
    return hira(String(text)).replace(/[ぁ-ゖー]+/g, (w, at, all) => {
      // 조사 は, へ는 와, 에로 읽는다. 마디를 띄어 적었을 때 마디 끝에서만 안다.
      const end = /^[\s、。？！?!.,」)…]|^$/.test(all.slice(at + w.length));
      if (end && w.length > 1 && !/^(はは|ごはん)$/.test(w)) w = w.replace(/は$/, 'わ').replace(/へ$/, 'え'); else if (end && /[一-鿿々」\w]$/.test(all.slice(0, at))) w = w.replace(/^は$/, 'わ').replace(/^へ$/, 'え');
      w = w.replace(/^こんにちは/, 'こんにちわ').replace(/^いう/, 'ゆう').replace(/([でに])は(?=あり|な[いくか])/, '$1わ');
      let out = '', v = '', k = to === 'ko' ? 0 : 1, tsu = false;
      const say = /^おも[うわいっえ]/.test(w); // 思う는 길게 이어 읽지 않는다
      for (let i = 0; i < w.length;) {
        const c = w[i], two = i + 1 < w.length && KN[w.slice(i, i + 2)], u = two || KN[c], n = w.slice(i + (two ? 2 : 1));
        const long = c === 'ー' || !two && v && (c === 'う' && (v === 'u' || v === 'o' && !(say && i === 2)) || c === 'い' && (v === 'i' || v === 'e' && !(w[i - 1] === 'て' && /^[るまたてな]/.test(n) && !/^(ねい|な[いか]?$)/.test(n))) || c === 'あ' && v === 'a' || c === 'え' && v === 'e' || c === 'お' && v === 'o');
        if (long && out) { if (!k) { if (!out.endsWith('-')) out += '-'; } else out = out.replace(/([aiueo])$/, (_, x) => x === 'e' && c === 'い' ? 'ei' : x === 'i' && c === 'い' ? 'ii' : 'āīūēō'['aiueo'.indexOf(x)]); v = ''; i++; continue; }
        if (c === 'っ') { tsu = true; if (!k) out = jong(out, 19); i++; continue; }
        if (c === 'ん') { const nx = (KN[w[i + 1]] || ['', ''])[1]; out = k ? out + 'n' + (/^[aiueoy]/.test(nx) ? "'" : '') : jong(out.replace(/-$/, ''), /^[bmp]/.test(nx) ? 16 : /^[kg]/.test(nx) ? 21 : 4); v = ''; i++; continue; }
        if (!u) { out += c; i++; continue; }
        out += k && tsu ? (u[1].startsWith('ch') ? 't' : u[1][0]) + u[1] : u[k];
        tsu = false; v = u[1].slice(-1); i += two ? 2 : 1;
      }
      return out;
    }).replace(/[。、！？]\s*/g, m => ({ '。': '. ', '、': ', ', '！': '! ', '？': '? ' })[m[0]]).trim();
  }
  const PY = 'āáǎà ēéěè īíǐì ōóǒò ūúǔù ǖǘǚǜ'.split(' '), flat = s => s.replace(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/g, c => 'aeiouü'[PY.findIndex(p => p.includes(c))]);
  const PI = { b: 'ㅂ', p: 'ㅍ', m: 'ㅁ', f: 'ㅍ', d: 'ㄷ', t: 'ㅌ', n: 'ㄴ', l: 'ㄹ', g: 'ㄱ', k: 'ㅋ', h: 'ㅎ', j: 'ㅈ', q: 'ㅊ', x: 'ㅅ', zh: 'ㅈ', ch: 'ㅊ', sh: 'ㅅ', r: 'ㄹ', z: 'ㅉ', c: 'ㅊ', s: 'ㅆ', '': 'ㅇ' };
  const PF = { a: '아', o: '오', e: '어', ai: '아이', ei: '에이', ao: '아오', ou: '어우', an: '안', en: '언', ang: '앙', eng: '엉', ong: '웅', er: '얼', i: '이', ia: '야', ie: '예', iao: '야오', iu: '유', ian: '옌', in: '인', iang: '양', ing: '잉', iong: '융', u: '우', ua: '와', uo: '워', uai: '와이', ui: '우이', uan: '완', un: '운', uang: '왕', ü: '위', üe: '웨', üan: '위안', ün: '윈' };
  const ONE = { yi: 'i', ya: 'ia', ye: 'ie', yao: 'iao', you: 'iu', yan: 'ian', yin: 'in', yang: 'iang', ying: 'ing', yong: 'iong', wu: 'u', wa: 'ua', wo: 'uo', wai: 'uai', wei: '웨이', wan: 'uan', wen: '원', wang: 'uang', weng: '웡', yu: 'ü', yue: 'üe', yuan: 'üan', yun: 'ün' };
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', SOFT = { 2: 0, 6: 4, 7: 5, 12: 8, 17: 13, 3: 1 }; // 자, 저, 제, 조, 주: ㅈㅊ 뒤의 이중모음은 홑모음으로
  function pinOne(p) {
    p = flat(p.toLowerCase());
    if (ONE[p]) return PF[ONE[p]] || ONE[p];
    const m = p.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs]?)(.+)$/); if (!m) return p;
    let [, a, f] = m, erhua = '';
    if (/r$/.test(f) && f !== 'er') { f = f.slice(0, -1); erhua = 1; }
    if (/^[jqx]$/.test(a)) f = f.replace(/^u/, 'ü');
    if (f === 'i' && /^(zh|ch|sh|r|z|c|s)$/.test(a)) f = '으';
    const h = f === '으' ? '으' : PF[f]; if (!h) return p;
    const s = h.charCodeAt(0) - 0xac00, cho = CHO.indexOf(PI[a]); let jung = Math.floor(s % 588 / 28), out;
    if (/^[jq]$/.test(a) && SOFT[jung] != null) jung = SOFT[jung];
    out = String.fromCharCode(0xac00 + cho * 588 + jung * 28 + s % 28) + h.slice(1);
    return erhua ? (out.charCodeAt(out.length - 1) - 0xac00) % 28 === 4 ? out.slice(0, -1) + String.fromCharCode(out.charCodeAt(out.length - 1) + 4) : jong(out, 8) : out;
  }
  const SYL = /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcswy])?(?:iang|iong|uang|üan|uan|uai|iao|ian|ang|eng|ing|ong|ai|ei|ao|ou|an|en|er|ia|ie|iu|in|ua|uo|ue|ui|un|üe|ün|a|o|e|i|u|ü)(?:r(?![aeiouü]))?/y;
  /** 병음을 한글로 (외래어 표기법) */
  const pinyin = text => String(text).replace(/[a-zA-ZāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÀ-ǜ]+/g, w => {
    const f = flat(w.toLowerCase()).normalize('NFC'); let i = 0, out = '';
    while (i < f.length) {
      SYL.lastIndex = i; let m = SYL.exec(f); if (!m) return w;
      let y = m[0];
      // nǐ'er 처럼 n, g, r 뒤에 모음이 오면 그 소리는 뒤 글자의 첫소리이다
      if (/[ngr]$/.test(y) && y.length > 2 && /[aeiouü]/.test(f[i + y.length] || '')) y = y.slice(0, -1);
      out += pinOne(y); i += y.length;
    }
    return out;
  }).replace(/'/g, '');
  /** 읽는 법 한 줄. ui: 화면 언어. 글자를 바꿀 수 없으면 '' */
  function reading(text, lang, ui) {
    const l = String(lang).slice(0, 2);
    if (!text || !['ja', 'zh'].includes(l) || ui === l) return '';
    if (l === 'ja') return !KANA.test(text) || HAN.test(text) ? '' : kana(text, ui === 'ko' ? 'ko' : 'en');
    return ui === 'ko' && /[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(text) ? pinyin(text) : '';
  }

  /* ---------- 소리를 화면 언어의 글자로 (듣기 문제에서 스피커 위에 보인다) ---------- */
  const sound = (() => {
  const uni = (c, v, j = 0) => String.fromCharCode(0xac00 + (c * 21 + v) * 28 + j);
  const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  const IPA_V = 'aɪ aʊ eɪ ɔɪ oʊ ɛ̃ ɑ̃ ɔ̃ œ̃ æ ʌ ɑ ɔ ə ɜ e ɛ i ɪ u ʊ o a y ø œ ɐ'.split(' '), IPA_C = 'tʃ dʒ p b t d k g f v θ ð s z ʃ ʒ h m n ŋ l r ʁ j w ɥ ɲ x β ɣ ɾ ʎ ɕ ʝ'.split(' ');
  const IPA_T = new RegExp([...IPA_V, ...IPA_C].sort((a, b) => b.length - a.length).join('|'), 'g'), SHORT = /^[æʌəeɛɪʊɑ]$/;
  /** 발음 기호를 낱말마다 소리 조각으로 나눈다. 기호가 아니면 null */
  function ipa(text) {
    const m = String(text || '').match(/[\/\[]([^\/\]]+)[\/\]]/), raw = m ? m[1] : /[ˈˌəɪʊæʌɑɔɛʃʒθðŋɡʁ]/.test(text) && !/[가-힣ぁ-ヿ一-鿿]/.test(text) ? text : '';
    if (!raw) return null;
    const s = raw.split(/[,;~]/)[0].normalize('NFD').replace(/[()ˈˌ'.ːˑ‿\u0329\u032f\u0361]/g, '').replace(/ɡ/g, 'g').replace(/[ɹɻ]/g, 'r').replace(/ɚ/g, 'ər').replace(/ɝ/g, 'ɜr').replace(/əʊ/g, 'oʊ').replace(/ɒ/g, 'ɔ').replace(/ʤ/g, 'dʒ').replace(/ʧ/g, 'tʃ').replace(/ɫ/g, 'l').replace(/ʀ/g, 'ʁ');
    const out = s.trim().split(/[\s-]+/).map(w => w.match(IPA_T)).filter(Boolean); return out.length ? out : null;
  }
  /** handle, cancel의 끝은 모음이 거의 들리지 않는다. */
  const faint = (c, v, n, nn) => v === 'ə' && n === 'l' && !nn && /^[ptkbdgsz]$/.test(c);
  const isV = t => !!t && IPA_V.includes(t);
  /** 모음 앞에 붙는 것(첫소리, 반모음)과 받침 자리를 갈라 차례로 알려 준다. */
  function walk(w, open, close) {
    for (let i = 0; i < w.length; i++) {
      const t = w[i], n = w[i + 1], glide = x => x === 'w' || x === 'j' || x === 'ɥ';
      if (isV(t)) open('', '', t, w[i - 1], n, w[i + 2]);
      else if (glide(t) && isV(n)) { open('', t, n, w[i - 1], w[i + 2]); i++; }
      else if (glide(n) && isV(w[i + 2])) { open(t, n, w[i + 2], w[i - 1], w[i + 3]); i += 2; }
      else if (isV(n) && t !== 'ŋ') { open(t, '', n, w[i - 1], w[i + 2], w[i + 3]); i++; }
      else close(t, w[i - 1], n, w[i + 2]);
    }
  }
  const K_C = { p: 'ㅍ', b: 'ㅂ', t: 'ㅌ', d: 'ㄷ', k: 'ㅋ', g: 'ㄱ', f: 'ㅍ', v: 'ㅂ', θ: 'ㅅ', ð: 'ㄷ', s: 'ㅅ', z: 'ㅈ', ʃ: 'ㅅ', ʒ: 'ㅈ', tʃ: 'ㅊ', dʒ: 'ㅈ', h: 'ㅎ', m: 'ㅁ', n: 'ㄴ', l: 'ㄹ', r: 'ㄹ', ʁ: 'ㄹ', ɾ: 'ㄹ', ɲ: 'ㄴ', x: 'ㅎ', β: 'ㅂ', ɣ: 'ㄱ', ʎ: 'ㅇ', ʝ: 'ㅇ', ɕ: 'ㅅ', '': 'ㅇ' };
  const K_V = { aɪ: 'ㅏㅣ', aʊ: 'ㅏㅜ', eɪ: 'ㅔㅣ', ɔɪ: 'ㅗㅣ', oʊ: 'ㅗ', 'ɛ̃': 'ㅐㅇ', 'ɑ̃': 'ㅏㅇ', 'ɔ̃': 'ㅗㅇ', 'œ̃': 'ㅚㅇ', æ: 'ㅐ', ʌ: 'ㅓ', ɑ: 'ㅏ', ɔ: 'ㅗ', ə: 'ㅓ', ɜ: 'ㅓ', e: 'ㅔ', ɛ: 'ㅔ', i: 'ㅣ', ɪ: 'ㅣ', u: 'ㅜ', ʊ: 'ㅜ', o: 'ㅗ', a: 'ㅏ', y: 'ㅟ', ø: 'ㅚ', œ: 'ㅚ', ɐ: 'ㅏ' };
  const K_Y = { ㅏ: 'ㅑ', ㅐ: 'ㅒ', ㅓ: 'ㅕ', ㅔ: 'ㅖ', ㅗ: 'ㅛ', ㅜ: 'ㅠ' }, K_W = { ㅏ: 'ㅘ', ㅐ: 'ㅙ', ㅓ: 'ㅝ', ㅔ: 'ㅞ', ㅗ: 'ㅝ', ㅣ: 'ㅟ' };
  function toHangul(words, fr) {
    return words.map(w => {
      const out = [], put = (c, v, j = 0) => out.push([CHO.indexOf(c), JUNG.indexOf(v), j]), last = () => out[out.length - 1], coda = (c, j) => { if (last() && !last()[2]) last()[2] = j; else put(c, 'ㅡ', j === 21 ? 21 : 0); };
      walk(w, (c, g, v, p, n, nn) => {
        let [a, b] = !fr && faint(c, v, n, nn) ? 'ㅡ' : fr && v === 'ə' ? 'ㅡ' : K_V[v], k = K_C[c];
        if ((c === 'l' || c === 'ʎ' && fr) && last() && !last()[2]) last()[2] = 8;
        if (['ʃ', 'ɲ', 'ʎ', 'ʝ', 'ɕ'].includes(c) || g === 'j') a = K_Y[a] || a;
        if (fr && g === 'j' && c) { a = K_V[v][0]; put(k, 'ㅣ'); k = 'ㅇ'; g = ''; } if (fr && g === 'w' && !c && a === 'ㅣ') { a = 'ㅟ'; g = ''; }
        if (g === 'w' || g === 'ɥ') { const m = fr ? '' : K_W[a]; if (c && !(m && 'kgh'.includes(c)) || fr) { put(k, g === 'ɥ' ? 'ㅟ' : fr || a === 'ㅜ' ? 'ㅜ' : 'ㅡ'); k = 'ㅇ'; } if (m) a = m; }
        put(k, a); if (b === 'ㅇ') last()[2] = 21; else if (b) put('ㅇ', b);
      }, (c, p, n) => {
        if (!n && c === 's' && p === 't') return void last().splice(0, 3, 14, 18, 0); // wʌts → 워츠
        if (!n && c === 'z' && p === 'd') return void last().splice(0, 3, 12, 18, 0);
        if (c === 't' && n === 's') return put('ㅌ', 'ㅡ'); if (fr && c === 'k' && n === 's' && last()) return coda('', 1);
        if (c === 't' && p === 'aʊ' && !n) return coda('', 19); // out → 아웃
        if (c === 'm') coda('ㅁ', 16); else if (c === 'n') coda('ㄴ', 4); else if (c === 'ŋ') coda('ㅇ', 21); else if (c === 'l') coda('ㄹ', 8);
        else if (c === 'r' && !fr) { if (['ɪ', 'i', 'e', 'ɛ', 'ʊ', 'u', 'aɪ', 'aʊ'].includes(p)) put('ㅇ', 'ㅓ'); else if (!isV(p)) put('ㄹ', 'ㅡ'); }
        else if ('ptk'.includes(c) && !fr && SHORT.test(p || '') && last() && !last()[2] && !(n && 'lrmn'.includes(n))) coda('', { p: 17, t: 19, k: 1 }[c]);
        else if (c === 'ʃ') put('ㅅ', n || fr ? 'ㅠ' : 'ㅣ'); else if (['tʃ', 'dʒ', 'ʒ'].includes(c)) put(K_C[c], fr && c === 'ʒ' ? 'ㅜ' : 'ㅣ');
        else if (c === 'j') put('ㅇ', 'ㅣ'); else if (c === 'w') put('ㅇ', 'ㅜ'); else if (c === 'ɲ') put('ㄴ', 'ㅠ'); else if (c !== 'h') put(K_C[c] || 'ㅇ', 'ㅡ');
      });
      return out.map(x => uni(...x)).join('');
    }).join(' ');
  }
  /* 가타카나. 줄마다 아 이 우 에 오 */
  const row = s => s.split(' '), J = { '': row('ア イ ウ エ オ'), k: row('カ キ ク ケ コ'), g: row('ガ ギ グ ゲ ゴ'), s: row('サ シ ス セ ソ'), z: row('ザ ジ ズ ゼ ゾ'), t: row('タ ティ トゥ テ ト'), d: row('ダ ディ ドゥ デ ド'), n: row('ナ ニ ヌ ネ ノ'), h: row('ハ ヒ フ ヘ ホ'), b: row('バ ビ ブ ベ ボ'), p: row('パ ピ プ ペ ポ'), m: row('マ ミ ム メ モ'), r: row('ラ リ ル レ ロ'), f: row('ファ フィ フ フェ フォ'), y: row('ヤ イ ユ イェ ヨ'), w: row('ワ ウィ ウ ウェ ウォ'), ʃ: row('シャ シ シュ シェ ショ'), tʃ: row('チャ チ チュ チェ チョ'), dʒ: row('ジャ ジ ジュ ジェ ジョ'), ny: row('ニャ ニ ニュ ニェ ニョ'), ts: row('ツァ ツィ ツ ツェ ツォ') };
  const J_C = { v: 'b', θ: 's', ð: 'z', ʒ: 'dʒ', l: 'r', ʁ: 'r', ɾ: 'r', ɲ: 'ny', x: 'h', β: 'b', ɣ: 'g', ʎ: 'y', ʝ: 'y', ɕ: 'ʃ' }, AT = 'aiueo';
  const J_V = { aɪ: 'aイ', aʊ: 'aウ', eɪ: 'eイ', ɔɪ: 'oイ', oʊ: 'oー', 'ɛ̃': 'aン', 'ɑ̃': 'aン', 'ɔ̃': 'oン', 'œ̃': 'aン', æ: 'a', ʌ: 'a', ɑ: 'a', ɔ: 'oー', ə: 'a', ɜ: 'aー', e: 'e', ɛ: 'e', i: 'iー', ɪ: 'i', u: 'uー', ʊ: 'u', o: 'o', a: 'a', y: 'u', ø: 'u', œ: 'u', ɐ: 'a' };
  const jRow = c => J[J_C[c] ?? c] || J[''], SMALL = { a: 'ャ', u: 'ュ', o: 'ョ', e: 'ェ', i: '' };
  function toKatakana(words, fr, spell = '') {
    return words.map(w => {
      let out = '';
      walk(w, (c, g, v, p, n, nn) => {
        let k = J_V[v]; if (!fr && faint(c, v, n, nn)) { out += { t: 'ト', d: 'ド' }[c] || jRow(c)[2]; return; } if (v === 'ə' && c === 'ʃ' && n === 'n') k = 'o'; if (fr) k = k.replace('ー', ''); if (fr && v === 'ə') k = 'u';
        if (v === 'ɑ' && n !== 'r' && (/o/.test(spell) || g === 'w')) k = 'o'; // stop은 ストップ
        if (v === 'ə' && n === 'r' && isV(p)) k = 'a';
        const a = k[0], i = AT.indexOf(a), R = jRow(c);
        if (v === 'y' && !g) { out += (c ? (['ʃ', 'tʃ', 'dʒ', 'ʒ'].includes(c) ? R[2] : (c === 't' ? 'テ' : c === 'd' ? 'デ' : R[1]) + 'ュ') : 'ユ') + k.slice(1); return; }
        if (g === 'j') out += c ? ['ʃ', 'tʃ', 'dʒ', 'ʒ'].includes(c) ? R[i] : (c === 't' ? 'テ' : c === 'd' ? 'デ' : R[1]) + SMALL[a] : J.y[i];
        else if (g) out += c ? (c === 't' ? 'ト' : c === 'd' ? 'ド' : R[2]) + (a === 'a' ? 'ワ' : 'kg'.includes(c) ? J[''][i] : J.w[i]) : J.w[i];
        else out += (v === 'æ' && 'kg'.includes(c) && c ? R[1] + 'ャ' : R[i]);
        out += k.slice(1);
      }, (c, p, n, nn) => {
        const stop = !n && !fr && SHORT.test(p || '') && p !== 'ə' && ['p', 't', 'k', 'd', 'g', 'tʃ', 'dʒ', 'ʃ'].includes(c) ? 'ッ' : '';
        if (fr && !n && /^[ʁzʒv]$/.test(c) && isV(p) && !/̃/.test(p)) out += 'ー';
        if (c === 'n' || c === 'm' && /^[pb]$/.test(n || '')) out += 'ン'; else if (c === 'ŋ') out += n === 'k' || n === 'g' ? 'ン' : 'ング';
        else if (c === 'r' && !fr) out = ['ə', 'ɑ'].includes(p) ? out + 'ー' : ['ɔ', 'ɜ'].includes(p) ? out : isV(p) ? out.replace(/ー$/, '') + 'ア' : out + 'ル';
        else if (c === 'j') out += 'イ'; else if (c === 'w') out += 'ウ'; else if (c === 'h') out += '';
        else out += stop + ({ t: n === 's' && !nn ? '' : 'ト', d: 'ド', tʃ: 'チ', dʒ: 'ジ', ʃ: 'シュ', ʒ: 'ジュ', ɲ: 'ニュ', s: p === 't' ? 'ツ' : 'ス' }[c] ?? jRow(c)[2]);
      });
      return out.replace(/ー+/g, 'ー');
    }).join(' ');
  }
  /* 영어를 쓰는 사람에게: bonjour → bohn-zhoor */
  const E_V = { aɪ: 'eye', aʊ: 'ow', eɪ: 'ay', ɔɪ: 'oy', oʊ: 'oh', 'ɛ̃': 'an', 'ɑ̃': 'ahn', 'ɔ̃': 'ohn', 'œ̃': 'uhn', æ: 'a', ʌ: 'uh', ɑ: 'ah', ɔ: 'aw', ə: 'uh', ɜ: 'uh', e: 'ay', ɛ: 'eh', i: 'ee', ɪ: 'ih', u: 'oo', ʊ: 'oo', o: 'oh', a: 'ah', y: 'ew', ø: 'uh', œ: 'uh', ɐ: 'ah' };
  const E_C = { θ: 'th', ð: 'th', ʃ: 'sh', ʒ: 'zh', tʃ: 'ch', dʒ: 'j', ŋ: 'ng', ʁ: 'r', ɾ: 'r', j: 'y', ɥ: 'w', ɲ: 'ny', x: 'kh', β: 'b', ɣ: 'g', ʎ: 'y', ʝ: 'y', ɕ: 'sh' };
  const toEnglish = words => words.map(w => {
    const syl = []; let on = '';
    w.forEach((t, i) => { if (isV(t)) { syl.push(on + E_V[t]); on = ''; return; }
      let j = i; while (j < w.length && !isV(w[j])) j++; // 다음 모음까지
      const left = j - i, x = E_C[t] || t, pair = /^[lrʁwjɥɾ]$/.test(w[j - 1]) && !/^[lrʁnmŋjw]$/.test(t);
      if (syl.length && (j === w.length || left > 2 || left === 2 && !pair)) syl[syl.length - 1] += x; else on += x; });
    return syl.join('-').replace(/ahy(?=-|$)/g, 'eye') || on;
  }).join(' ');
  /* 한어 병음을 가타카나로 */
  const Z_I = { b: 'b', p: 'p', m: 'm', f: 'f', d: 'd', t: 't', n: 'n', l: 'r', g: 'g', k: 'k', h: 'h', j: 'dʒ', q: 'tʃ', x: 'ʃ', zh: 'dʒ', ch: 'tʃ', sh: 'ʃ', r: 'r', z: 'z', c: 'ts', s: 's', '': '' };
  const Z_F = { a: 'aー', o: 'oー', ai: 'aイ', ei: 'eイ', ao: 'aオ', ou: 'oウ', an: 'aン', en: 'eン', ang: 'aン', eng: 'oン', ong: 'oン', i: 'iー', ia: 'iア', ie: 'iエ', iao: 'iアオ', iu: 'iウ', ian: 'iエン', in: 'iン', iang: 'iアン', ing: 'iン', iong: 'iオン', u: 'uー', ua: 'uア', uo: 'uオ', uai: 'uアイ', ui: 'uイ', uan: 'uアン', un: 'uン', uang: 'uアン', ü: 'yー', üe: 'yエ', üan: 'yエン', ün: 'yン', er: 'aル' };
  const Z_E = { g: 'グー', k: 'クー', h: 'ホー', d: 'ダ', t: 'トー', l: 'ラ', n: 'ナ', m: 'マ', z: 'ズー', c: 'ツー', s: 'スー', zh: 'ジョー', ch: 'チョー', sh: 'ショー', r: 'ルー', '': 'ウー' };
  const Z_0 = { zhi: 'ジー', chi: 'チー', shi: 'シー', ri: 'リー', zi: 'ズー', ci: 'ツー', si: 'スー', yi: 'イー', ya: 'ヤー', ye: 'イエ', yao: 'ヤオ', you: 'ヨウ', yan: 'イエン', yin: 'イン', yang: 'ヤン', ying: 'イン', yong: 'ヨン', wu: 'ウー', wa: 'ワー', wo: 'ウオ', wai: 'ワイ', wei: 'ウェイ', wan: 'ワン', wen: 'ウェン', wang: 'ワン', weng: 'ウォン', yu: 'ユー', yue: 'ユエ', yuan: 'ユエン', yun: 'ユン' };
  function pinyinKana(text) {
    const SYL = /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|uai|uan|iao|ian|ang|eng|ong|ing|üan|üe|ün|ai|ei|ao|ou|an|en|er|ia|ie|iu|in|ua|uo|ue|ui|un|a|o|e|i|u|ü)(?![aeiouü])(?:(?=[^a-zü]|$)|(?=(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])[aeiouü])|(?=r(?:$|[^a-zü])))(?:r(?![a-zü]))?/g;
    return flat(String(text).normalize('NFC').toLowerCase()).replace(/[a-zü']+/g, w => w.split("'").map(p => p.replace(SYL, s => {
      const er = s.length > 2 && /[^e]r$/.test(s); if (er) s = s.slice(0, -1);
      if (Z_0[s]) return Z_0[s] + (er ? 'ル' : '');
      const m = s.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])?(.+)$/), i = m[1] || ''; let f = m[2]; if (/^[jqx]$/.test(i)) f = f.replace(/^u/, 'ü'); if (/^[nl]$/.test(i) && f === 'ue') f = 'üe';
      let o; if (f === 'e') o = Z_E[i] || 'ウー'; else { const k = Z_F[f]; if (!k) return s; o = (k[0] === 'y' ? /^[jqx]$/.test(i) ? J[Z_I[i]][2] : J[Z_I[i]][1] + 'ュ' : J[Z_I[i]][AT.indexOf(k[0])]) + k.slice(1); }
      return (i === 'd' || i === 't') && f[0] === 'u' ? o.replace(/^ドゥ/, 'ドゥ') : o;
    })).join(''));
  }
  /** 한글을 소리 나는 대로 바꾼 [첫소리, 가운뎃소리, 받침] 줄. 이어 읽기와 비음, ㅎ만 다룬다. */
  const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'], SPLIT = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
  const REP = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㄵ: 'ㄴ', ㄶ: 'ㄴ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ', ㄻ: 'ㅁ', ㅄ: 'ㅂ', ㅍ: 'ㅂ', ㄿ: 'ㅂ' }, HARD = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' }, TENSE = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };
  function spoken(word) {
    const s = [...word].map(c => { const n = c.charCodeAt(0) - 0xac00; return [CHO[Math.floor(n / 588)], JUNG[Math.floor(n % 588 / 28)], JONG[n % 28]]; });
    for (let i = 0; i < s.length; i++) {
      const a = s[i], b = s[i + 1]; let j = a[2]; if (!b) { a[2] = REP[j] || j; break; } if (!j) continue;
      if (/[ㅎㄶㅀ]/.test(j)) { const rest = { ㄶ: 'ㄴ', ㅀ: 'ㄹ' }[j] || ''; if (HARD[b[0]]) { b[0] = HARD[b[0]]; a[2] = rest; continue; } if (b[0] === 'ㅇ') { a[2] = rest; j = rest; if (!j) continue; } else if (b[0] === 'ㅅ') { b[0] = 'ㅆ'; a[2] = rest; continue; } }
      if (b[0] === 'ㅇ') { if (j === 'ㅇ') continue; const two = SPLIT[j]; if (two) { a[2] = two[0]; b[0] = two[1] === 'ㅅ' ? 'ㅆ' : two[1]; } else { a[2] = ''; b[0] = b[1] === 'ㅣ' && j === 'ㅌ' ? 'ㅊ' : b[1] === 'ㅣ' && j === 'ㄷ' ? 'ㅈ' : j; } continue; }
      j = REP[j] || j;
      if (b[0] === 'ㅎ' && HARD[j]) { b[0] = a[2] === 'ㅈ' ? 'ㅊ' : HARD[j]; a[2] = ''; continue; }
      if (/[ㄴㅁ]/.test(b[0])) j = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' }[j] || j; if (j === 'ㄹ' && b[0] === 'ㄴ') b[0] = 'ㄹ'; if (j === 'ㄴ' && b[0] === 'ㄹ') j = 'ㄹ';
      if (b[0] === 'ㄹ' && /[ㄱㄷㅂㅁㅇ]/.test(j)) { b[0] = 'ㄴ'; j = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' }[j] || j; }
      if (/[ㄱㄷㅂ]/.test(j) && TENSE[b[0]]) b[0] = TENSE[b[0]];
      a[2] = j;
    }
    return s;
  }
  const H_V = { ㅏ: 'a', ㅑ: 'ya', ㅓ: 'o', ㅕ: 'yo', ㅗ: 'o', ㅛ: 'yo', ㅜ: 'u', ㅠ: 'yu', ㅡ: 'u', ㅣ: 'i', ㅐ: 'e', ㅔ: 'e', ㅒ: 'ye', ㅖ: 'ye', ㅘ: 'wa', ㅙ: 'we', ㅚ: 'we', ㅝ: 'wo', ㅞ: 'we', ㅟ: 'wi', ㅢ: 'wi' };
  const H_C = { ㄱ: 'k', ㄲ: 'k', ㅋ: 'k', ㄴ: 'n', ㄷ: 't', ㄸ: 't', ㅌ: 't', ㄹ: 'r', ㅁ: 'm', ㅂ: 'p', ㅃ: 'p', ㅍ: 'p', ㅅ: 's', ㅆ: 's', ㅇ: '', ㅈ: 'tʃ', ㅉ: 'tʃ', ㅊ: 'tʃ', ㅎ: 'h' }, H_G = { ㄱ: 'g', ㄷ: 'd', ㅂ: 'b', ㅈ: 'dʒ' };
  const H_R = { ...J, t: row('タ ティ トゥ テ ト'), d: row('ダ ディ ドゥ デ ド') };
  const hangulKana = text => String(text).replace(/[가-힣]+/g, w => spoken(w).map(([c, v, j], i, all) => {
    const p = all[i - 1], n = all[i + 1], k = H_G[c] && p && (!p[2] || /[ㄴㄹㅁㅇ]/.test(p[2])) ? H_G[c] : H_C[c], y = H_V[v], a = y[y.length - 1], x = AT.indexOf(a), R = H_R[k], palatal = k === 'tʃ' || k === 'dʒ';
    let o = y.length === 1 ? R[x] : y[0] === 'y' ? (!k ? J.y[x] : palatal ? R[x] : k === 's' ? J.ʃ[x] : a === 'e' ? R[x] : R[1] + SMALL[a]) : !k ? J.w[x] : palatal ? R[x] : v === 'ㅢ' ? R[1] : R[2] + { a: 'ァ', i: 'ィ', e: 'ェ', o: 'ォ' }[a];
    if (j) o += { ㄴ: 'ン', ㅇ: 'ン', ㅁ: 'ム', ㄹ: 'ル', ㄱ: n && /[ㄲㅋ]/.test(n[0]) ? 'ッ' : 'ク', ㅂ: n && /[ㅃㅍ]/.test(n[0]) ? 'ッ' : 'プ', ㄷ: n ? 'ッ' : 'ッ' }[j] || '';
    return o;
  }).join(''));
  const RR_C = { ㄱ: 'g', ㄲ: 'kk', ㅋ: 'k', ㄴ: 'n', ㄷ: 'd', ㄸ: 'tt', ㅌ: 't', ㄹ: 'r', ㅁ: 'm', ㅂ: 'b', ㅃ: 'pp', ㅍ: 'p', ㅅ: 's', ㅆ: 'ss', ㅇ: '', ㅈ: 'j', ㅉ: 'jj', ㅊ: 'ch', ㅎ: 'h' }, RR_V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'], RR_J = { ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng' };
  const hangulRoman = text => String(text).replace(/[가-힣]+/g, w => spoken(w).map(([c, v, j], i, all) => { const p = all[i - 1]; return (p && p[2] === 'ㄹ' && c === 'ㄹ' ? 'l' : p && /[ㄱㄷㅂ]/.test(p[2]) && /[ㄲㄸㅃㅆㅉ]/.test(c) ? RR_C[c][0] === 'k' ? 'g' : { ㄸ: 'd', ㅃ: 'b', ㅆ: 's', ㅉ: 'j' }[c] : RR_C[c]) + RR_V[JUNG.indexOf(v)] + (RR_J[j] || ''); }).join(''));
  /** 단어의 소리를 화면 언어의 글자로. 한국어는 한글, 일본어는 가타카나, 영어는 알파벳, 중국어는 로마자나 발음 기호. 알 수 없으면 '' */
  function sound(c, lang, ui) {
    const l = String(lang).slice(0, 2), f = bare(c.f || ''), p = String(c.p || '').trim(); if (l === ui) return '';
    if (l === 'ja') return reading(KANA.test(p) && !HAN.test(p) ? p : f, l, ui);
    if (l === 'ko') return !HANGUL.test(f) ? '' : ui === 'ja' ? hangulKana(f) : p && !HANGUL.test(p) ? p : hangulRoman(f);
    if (l === 'zh') return !/[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(p) ? '' : ui === 'ko' ? pinyin(p) : ui === 'ja' ? pinyinKana(p) : p;
    const mine = { ko: /[가-힣][가-힣\s-]*/, ja: /[ァ-ヶー][ァ-ヶー\s・]*/ }[ui], own = mine && p.match(mine); if (own) return own[0].trim(); // 발음 칸에 이미 적혀 있다
    const w = ipa(p), fr = l !== 'en'; if (!w) return p;
    return ui === 'ko' ? toHangul(w, fr) : ui === 'ja' ? toKatakana(w, fr, f) : ui === 'en' ? toEnglish(w) : p;
  }

  return sound;
  })();

  /* ---------- 한자에 읽는 법 맞추기 ---------- */
  const RUN = /[㐀-鿿々〆ヶ0-9０-９]+/g, RUBY = /[㐀-鿿々]/;
  /** 글과 읽는 법(띄어 적은 가나)을 맞춰 [글, 읽는 법, 읽는 법에서의 자리 처음, 끝]으로 나눈다. 한자가 아닌 마디는 읽는 법이 빈칸이다. 맞지 않으면 null.
      외우는 단어(f)의 읽는 법(p)을 알면 그 자리를 먼저 고정한다. */
  function ruby(text, read, f, p) {
    text = String(text || ''); read = String(read || ''); if (!text || !read || RUBY.test(read)) return null;
    const at = [], r = [...read].map((c, i) => (/\s/.test(c) ? '' : (at.push(i), hira(c)))).join(''), parts = [];
    const cut = s => { let i = 0; for (const m of s.matchAll(RUN)) { if (m.index > i) parts.push([s.slice(i, m.index)]); parts.push([m[0], '(.+?)']); i = m.index + m[0].length; } if (i < s.length) parts.push([s.slice(i)]); };
    // 遅れる가 遅れて로 바뀌어 나오면 앞의 한자(遅 おく)만 고정한다. 来る는 소리가 바뀌어 뺀다.
    if (f && p && f !== text && !text.includes(f)) { const h = ruby(f, p); if (h && h.length === 2 && h[0][1] && f[0] !== '来' && text.includes(h[0][0])) [f, p] = h[0]; }
    const own = f && p && RUBY.test(f) && text.includes(f) && f !== text && ruby(f, p);
    if (own) text.split(f).forEach((s, i) => { if (i) for (const x of own) parts.push(x[1] ? [x[0], `(${rx(hira(x[1]))})`] : [x[0]]); cut(s); }); else cut(text);
    const m = r.match(new RegExp('^' + parts.map(([t, g]) => g || `(${rx(hira(t.replace(/\s/g, '')))})`).join('') + '$'));
    if (!m) return own ? ruby(text, read) : null;
    let n = 0; return parts.map(([t, g], i) => { const a = n; n += m[i + 1].length; const from = at[a], to = n > a ? at[n - 1] + 1 : from; return [t, g ? read.slice(from, to).replace(/\s/g, '') : '', from, to]; });
  }
  /** 활용형을 읽는 법. 한자 자리만 단어의 읽는 법으로 바꾼다. 来る는 꼴마다 소리가 달라 따로 둔다. */
  function formKana(c, form) {
    const s = ruby(bare(c.f), c.p); if (!s) return '';
    let t = String(form); if (/^来/.test(c.f)) t = t.replace(/^来(?=る)/, 'く').replace(/^来(?=な|ら|よ)/, 'こ').replace(/^来/, 'き');
    for (const [k, r] of s) if (r) t = t.split(k).join(r);
    return RUBY.test(t) ? '' : t;
  }

  /* ---------- 예문에서 외우는 단어 찾기 ---------- */
  const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const IRR = { be: 'am|is|are|was|were|been', have: 'has|had', do: 'does|did|done', get: 'got|gotten', go: 'went|gone', take: 'took|taken', give: 'gave|given', make: 'made', run: 'ran', put: 'put', find: 'found', fall: 'fell|fallen', wake: 'woke|woken', hang: 'hung', show: 'shown', bring: 'brought', keep: 'kept', leave: 'left', come: 'came', see: 'saw|seen', break: 'broke|broken', hold: 'held', set: 'set', turn: 'turned', think: 'thought', say: 'said', tell: 'told', feel: 'felt', pay: 'paid', stand: 'stood', write: 'wrote|written', speak: 'spoke|spoken', drive: 'drove|driven' };
  const enForms = w => { const e = w.replace(/e$/, ''), y = w.replace(/y$/, 'i'); return `(?:${[w + "(?:s|es|d|ed|ing|r|er|st|est|ly|'s)?", e !== w && e + '(?:ing|ed|er|est)', y !== w && y + '(?:es|ed|er|est|ly)', /[aeiou][bdgklmnprt]$/.test(w) && w + w.slice(-1) + '(?:ed|ing|er|est)', IRR[w.toLowerCase()]].filter(Boolean).join('|')})`; };
  const JA_AFTER = '(?:ませんでした|ません|ましょう|ました|ます|たくない|たくて|たい|たく|なかった|なくて|ない|なく|られます|られる|そう|すぎました|すぎる|て|た|ば|ろ|よう)?';
  /** 예문을 [글, 외우는 단어인가]로 나눈다. 과거형 같은 바뀐 꼴도 찾는다. */
  function marks(e, c, lang) {
    e = String(e || ''); const l = String(lang).slice(0, 2), alt = [];
    const f = bare(c.f).replace(/\([^)]*\)|\[[^\]]*\]|…|\.{2,}/g, ' ').replace(/[?？!！.。]+\s*$/, '').trim(), vs = forms(c).flatMap(x => x[1].replace(/\([^)]*\)/g, '').split(/[,/]/)).map(x => x.trim()).filter(Boolean);
    if (!f || /\*\*|\\\(|\$\$/.test(e)) return [[e, false]];
    if (l === 'ko') {
      // 내려요에서 요를 떼면 내려 주세요, 내려도까지 찾는다
      alt.push(rx(f), ...vs.flatMap(v => [rx(v), rx(v.replace(/요$/, ''))])); if (/.다$/.test(f) && vs.length) alt.push(rx(f.slice(0, -1)));
    } else if (l === 'ja' || l === 'zh') {
      alt.push(...vs.map(rx), rx(f));
      if (l === 'ja') {
        const kj = f.match(/^(.*[㐀-鿿々])([ぁ-ん]+)$/);
        const masu = vs.map(v => v.match(/^(.+)ます$/)).find(Boolean);
        if (masu) alt.unshift(rx(masu[1]) + JA_AFTER);
        if (/い$/.test(f) && f.length > 1) alt.unshift(rx(f.slice(0, -1)) + '(?:くなかった|くない|くなく|くなり|くて|かった|ければ|くないです|く|そう)');
        if (kj && masu) alt.push(rx(kj[1]) + '[えけげせてねべめれ](?:ば|ませんでした|ません|ました|ます|る|ない|た|て)?');
        if (kj && kj[2].length === 1 && !masu && !/い$/.test(f)) alt.push(rx(kj[1]) + '[ぁ-ん]');
      } else if (f.length === 2 && !e.includes(f)) alt.push(rx(f[0]) + '[一-鿿]{1,2}' + rx(f[1])); // 打八折 처럼 사이가 벌어지는 말
    } else {
      const words = f.split(/\s+/), latin = /^[\p{Script=Latin}\s'’-]+$/u.test(f), one = w => l === 'en' && /^[a-z]+$/i.test(w) && w.length > 1 ? enForms(w) : rx(w);
      if (latin) {
        for (const t of [...vs, f]) alt.push(rx(t).replace(/\s+/g, '\\s+'));
        // turn it on 처럼 사이에 말이 끼는 것까지 찾는다
        alt.push(words.map((w, i) => i ? w === 'a' ? 'a(?:\\s+\\w+)?' : rx(w) : one(w)).join(words.length > 1 ? "\\s+(?:(?:it|them|me|you|him|her|us|the \\w+|my \\w+|your \\w+)\\s+)?" : ''));
        if (words.length > 1) alt.push(words.slice(0, -1).map(rx).concat(one(words[words.length - 1])).join('\\s+'));
      } else alt.push(rx(f));
    }
    const src = alt.filter(Boolean).sort((a, b) => b.length - a.length).join('|'), edge = /^[\p{Script=Latin}\p{Script=Cyrillic}]/u.test(f);
    let re; try { re = new RegExp(edge ? `(?<![\\p{L}\\p{N}])(?:${src})(?![\\p{L}\\p{N}])` : src, 'giu'); } catch (x) { return [[e, false]]; }
    const out = []; let at = 0;
    for (const m of e.matchAll(re)) { if (!m[0]) continue; if (m.index > at) out.push([e.slice(at, m.index), false]); out.push([m[0], true]); at = m.index + m[0].length; }
    if (at < e.length) out.push([e.slice(at), false]);
    return out;
  }

  /* ---------- 나의 노트에서 보낸 단어 ---------- */
  // 같은 단어인지 가리는 규칙은 나의 노트(js/words.js의 bases)와 똑같아야 두 앱이 같은 단어를 하나로 센다. 다만 여기서는 seed와 see를 다른 말로 본다.
  const BASE = new Map(`be am is are was were been being|have has had having|do does did done|go goes went gone|say said|get got gotten|make made|know knew known|think thought|take took taken|see seen|come came|give gave given|find found|tell told|become became|show shown|feel felt|bring brought|begin began begun|keep kept|hold held|write wrote written|stand stood|hear heard|mean meant|meet met|run ran|pay paid|sit sat|speak spoke spoken|lead led|grow grew grown|lose lost|fall fell fallen|send sent|build built|understand understood|draw drew drawn|break broke broken|spend spent|rise rose risen|drive drove driven|buy bought|wear wore worn|choose chose chosen|seek sought|throw threw thrown|catch caught|deal dealt|win won|forget forgot forgotten|lay laid|lie lain lying|die died dies dying|tie tied ties tying|teach taught|fight fought|sell sold|fly flew flown flies|bind bound|bear bore borne|arise arose arisen|undergo underwent undergone undergoes|overcome overcame|withdraw withdrew withdrawn|undertake undertook undertaken|underlie underlay underlain underlying|shrink shrank shrunk|sink sank sunk|freeze froze frozen|hide hid hidden|strike struck|swell swollen|weave wove woven|spin spun|stick stuck|sweep swept|breed bred|feed fed|bleed bled|bend bent|lend lent|shoot shot|slide slid|foresee foresaw foreseen|child children|man men|woman women|foot feet|tooth teeth|mouse mice|person people|datum data|criterion criteria|phenomenon phenomena|medium media|bacterium bacteria|index indices indexes|matrix matrices|vertex vertices|appendix appendices|axis axes|hypothesis hypotheses|analysis analyses|basis bases|crisis crises|thesis theses|synthesis syntheses|diagnosis diagnoses|stimulus stimuli|nucleus nuclei|locus loci|focus foci|genus genera|half halves|life lives|leaf leaves`.split('|').flatMap(l => { const [a, ...r] = l.split(' '); return r.map(x => [x, a]); }));
  const KEEP = new Set('news lens gas bias alias canvas atlas this thus perhaps always series species mathematics physics genetics statistics forensics evening morning during nothing something anything everything ceiling sibling string spring king ring wing thing hundred sacred indeed'.split(' '));
  const tidy = s => String(s || '').replace(/\s+/g, ' ').trim().replace(/^[\s"'“”‘’([{.,;:!?·]+|[\s"'“”‘’\]}.,;:!?·]+$/g, '').replace(/^([^(]*)\)+$/, '$1').trim();
  /** 기본형 후보. 후보가 하나라도 겹치면 같은 단어로 본다: analyzed와 analyzing, loci와 locus */
  function bases(s) {
    const t = tidy(bare(s)), k = t.toLowerCase().replace(/[‐‑–]/g, '-'), i = k.lastIndexOf(' ') + 1, head = k.slice(0, i), w = k.slice(i), out = new Set();
    const us = x => x.replace(/yse$/, 'yze').replace(/(.{3})ise$/, '$1ize').replace(/(.{2})our$/, '$1or'), put = x => { if (x) out.add(head + us(x)); };
    if (!/^[a-z][a-z'-]*$/.test(w)) return new Set([k]);
    if (BASE.has(w)) return new Set([head + us(BASE.get(w))]);
    put(w);
    if (w.length < 4 && !/[A-Z]s$/.test(t) || KEEP.has(w) || /[A-Z]$/.test(t) && t.slice(i).length > 1) return out;
    const end = x => { // -ed, -ing를 뗀 나머지
      if (!/[aeiouy]/.test(x) || x.length < 2) return;
      if (/([^aeiou])\1$/.test(x)) { put(x); if (x.length > 3 && !/(ss|zz|ff)$/.test(x)) put(x.slice(0, -1)); return; }
      if (!/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(x)) put(x);
      put(x + 'e');
    };
    if (/[^aeiou]ies$/.test(w)) put(w.slice(0, -3) + 'y'); else if (/(s|x|z|ch|sh|o)es$/.test(w)) { put(w.slice(0, -2)); put(w.slice(0, -1)); } else if (/[^sui]s$/.test(w) || /[A-Z]s$/.test(t)) put(w.slice(0, -1));
    if (/[^aeiou]ied$/.test(w)) put(w.slice(0, -3) + 'y'); else if (/eed$/.test(w)) { if (w.length > 4) put(w.slice(0, -1)); } else if (/ed$/.test(w)) end(w.slice(0, -2)); else if (/ing$/.test(w)) end(w.slice(0, -3));
    return out;
  }
  const NOTE = ['단어', '뜻', '품사', '발음', '예문', '예문뜻', '예문2', '예문뜻2', '함께 쓰는 말', '도움말', '분류', '메모', '단어장'], TIMES = /모르는 단어로\s*(?:(\d+)\s*번)?(?:\s*담음)?/;
  /** 나의 노트가 내보낸 표인가. 칸의 이름과 차례가 그 앱의 것이고, 단어장 이름이나 메모가 그 앱이 적은 꼴일 때만 그렇다고 본다. */
  function isNote(t) {
    const h = t && !t.cards && t.head; if (!h || h.some((x, i) => !NOTE.includes(x) || i && NOTE.indexOf(x) <= NOTE.indexOf(h[i - 1])) || !['단어', '뜻', '단어장'].every(x => h.includes(x))) return false;
    const n = h.indexOf('메모'), g = h.indexOf('단어장'); return t.rows.some(r => /^논문 단어(::|$)/.test(r[g]) || n >= 0 && (TIMES.test(r[n]) || /(^|· )출처: /.test(r[n])));
  }
  /** 메모에서 몇 번 담았는지 읽는다. told: 읽다가 모른다고 담은 단어인가 */
  function noteOf(n) {
    n = String(n || ''); const m = n.match(TIMES);
    return { q: m ? Math.max(1, +m[1] || 1) : 0, told: !!m || /(^|\n|· )출처: /.test(n), n: m ? n.replace(TIMES, '').split('\n').map(l => l.replace(/^\s*·\s*|\s*·\s*$/g, '').replace(/·\s*·/g, '·').trim()).filter(Boolean).join('\n') : n };
  }

  /* ---------- 두 기기의 기록 합치기: 카드마다 나중에 고친 쪽 ---------- */
  const newer = (a, b) => !a ? b : !b ? a : (b.m || 0) > (a.m || 0) ? b : a;
  function merge(key, a, b) {
    if (!a || !b) return a || b;
    if (key[0] === 'k') {
      const cards = { ...a.cards };
      for (const id in b.cards) cards[id] = newer(cards[id], b.cards[id]);
      return { cards };
    }
    return newer(a, b);
  }

  const Core = { say: { units: ['분', '시간', '일', '달', '년'], sheet: '시트가 없습니다', look: '그림을 보고 답하세요' }, examples, joinEx, forms, ankiMedia, guessUse, isEmoji, roleOf, parseCsv, readText, readJson, table, toCards, decode, readXlsx, readAnki, plain, toCsv, guessLang, hanLang, clozes, unitsOf, DAY, dayStart, dayKey, preview, gap, plan, weave, norm, same, typo, CLOZE, clozeText, bare, merge, kana, pinyin, reading, sound, ruby, formKana, marks, bases, isNote, noteOf };
  if (node) module.exports = Core; else root.Core = Core;
})(typeof self !== 'undefined' ? self : this);
