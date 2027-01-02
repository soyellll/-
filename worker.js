// 나의 책장: 화면을 보여 주고, 책 검색을 예스24 공식 API로 대신 물어봅니다.
// 영화 검색은 영화진흥위원회 KOBIS 공식 API로 대신 물어봅니다. 포스터는 가져오지 않고 화면에서 직접 넣습니다.
// 인증키는 이 파일에 적지 말고 Cloudflare 설정의 비밀 값에 넣으세요. 책: YES24_API_KEY, 영화: KOBIS_API_KEY
// 한국어가 아닌 화면의 책 검색: GOOGLE_BOOKS_API_KEY (없으면 예스24로 검색합니다)
const PAGE = 'https://raw.githubusercontent.com/leyloslog/myseries/claude/awesome-cray-xw9wqj/index.html';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// 소개 글에서 꾸밈 기호를 빼고 글자만 남깁니다
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–' };
const plain = t => String(t || '').replace(/<\s*(br|\/p|\/div|\/li)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
  .replace(/&(#x?[\da-f]+|\w+);/gi, (m, k) => { if (k[0] !== '#') return ENT[k.toLowerCase()] ?? m; const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ''; })
  .replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500);

const toBook = b => ({
  id: String(b.itemId),
  title: b.title || '',
  author: (b.author || '').split('/')[0].replace(/\s*(저|지음|글)\s*$/, '').trim(),
  publisher: b.publisher || '',
  year: (String(b.publishDate || '').match(/\d{4}/) || [''])[0],
  pages: b.pages > 0 ? b.pages : 0,
  tall: b.length > 0 ? b.length : 0, // 책 세로 길이(mm)
  price: b.shopPrice > 0 ? Math.round(b.shopPrice) : 0, // 정가(원)
  genre: (b.goodsSortNm || '').split('-').slice(1, 2).join('').trim(),
  intro: plain(b.contentDetail?.bookIntroduction), // 책 소개
  plot: plain(b.contentDetail?.bookSummary), // 줄거리
});

// 예스24에 한 번 묻고, 책 목록이나 오류 응답을 돌려줍니다
async function ask(path, key) {
  const res = await fetch('https://apis.yes24.com' + path, {
    headers: { 'X-Api-Key': key },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '300-599': 0 } }, // 같은 책은 하루 동안 다시 묻지 않습니다
  });
  if (res.status === 401 || res.status === 403) return json({ error: '예스24 인증키를 확인해 주세요' }, 502);
  if (res.status === 429) return json({ error: '검색 한도를 넘었습니다. 잠시 뒤 다시 시도해 주세요' }, 429);
  const body = await res.json().catch(() => null);
  if (res.status === 404 || /^(SEARCH_001|GOODS_00\d)$/.test(body?.errorCode || '')) return [];
  if (!res.ok || !body?.success) return json({ error: '예스24가 응답하지 않습니다' }, 502);
  const d = body.data || {};
  const list = d.items || (Array.isArray(d.data) ? d.data : d.data ? [d.data] : d.itemId ? [d] : []);
  return list.filter(b => b.itemId).map(toBook);
}

async function books(q, id, key) {
  if (!q && !/^\d{1,12}$/.test(id)) return json({ items: [] });
  if (!key) return json({ error: '예스24 인증키가 아직 등록되지 않았습니다' }, 503);
  const isbn = q.replace(/[-\s]/g, '');
  const detail = (searchType, query) => '/v1/goods/itemDetail?' + new URLSearchParams({ searchType, query, detail: 'Y' });
  const search = category => ask('/v1/goods/itemList?' + new URLSearchParams({ query: q.slice(0, 80), category, pageSize: '12', detail: 'Y' }), key);
  const one = id ? detail('ItemId', id) : /^97[89]\d{10}$/.test(isbn) ? detail('ISBN13', isbn) : '';
  if (one) { const r = await ask(one, key); return Array.isArray(r) ? json({ items: r }) : r; }
  // 한글이 없는 검색어는 국내도서와 외국도서를 함께 찾아 번갈아 보여 주고, 한글 검색어는 국내도서에 없을 때만 외국도서를 찾습니다
  let home, away = [];
  if (/[가-힣]/.test(q)) {
    home = await search('BOOK');
    if (Array.isArray(home) && !home.length) away = await search('FOREIGN').catch(() => []);
  } else [home, away] = await Promise.all([search('BOOK'), search('FOREIGN').catch(() => [])]);
  if (!Array.isArray(away)) away = [];
  if (!Array.isArray(home)) { if (!away.length) return home; home = []; }
  const items = [], seen = new Set();
  for (let i = 0; i < Math.max(home.length, away.length); i++) for (const b of [home[i], away[i]]) if (b && !seen.has(b.id)) { seen.add(b.id); items.push(b); }
  return json({ items: items.slice(0, 20).map(({ intro, plot, ...b }) => b) }); // 소개 글은 한 권을 열 때만 보냅니다
}

// 구글 북스 분류를 책장에서 쓰는 장르 이름으로 바꿉니다
const TOPIC = {
  fiction: '소설', 'juvenile fiction': '어린이', 'juvenile nonfiction': '어린이', 'young adult fiction': '청소년', 'young adult nonfiction': '청소년',
  poetry: '시', drama: '희곡', 'literary collections': '에세이', 'literary criticism': '인문', philosophy: '인문', psychology: '심리',
  'biography & autobiography': '인물', history: '역사', religion: '종교', 'body, mind & spirit': '종교', 'social science': '사회', 'political science': '사회 정치', law: '사회 정치',
  science: '과학', nature: '자연과학', mathematics: '과학', medical: '과학', technology: '과학', 'technology & engineering': '과학', computers: 'IT 모바일',
  'business & economics': '경제경영', 'self-help': '자기계발', art: '예술', photography: '예술', design: '예술', architecture: '예술', 'performing arts': '예술', music: '음악',
  cooking: '요리', travel: '여행', 'health & fitness': '건강 취미', 'sports & recreation': '건강 취미', 'crafts & hobbies': '건강 취미', 'house & home': '가정 살림', 'family & relationships': '가정 살림',
  'comics & graphic novels': '만화', 'foreign language study': '국어 외국어 사전', 'language arts & disciplines': '국어 외국어 사전',
};
const toGoogle = (v, one) => {
  const i = v.volumeInfo || {};
  const topic = String(i.categories?.[0] || '').split(' / ')[0].trim();
  return {
    id: 'g:' + v.id,
    title: i.title || '',
    author: (i.authors || []).slice(0, 5).join(', '),
    publisher: i.publisher || '',
    year: (String(i.publishedDate || '').match(/\d{4}/) || [''])[0],
    pages: i.pageCount > 0 ? i.pageCount : 0,
    tall: Math.round(parseFloat(i.dimensions?.height) * 10) || 0, // 센티미터를 밀리미터로
    price: 0,
    genre: TOPIC[topic.toLowerCase()] || topic.slice(0, 20),
    cover: !!i.imageLinks,
    ...(one ? { intro: plain(i.description) } : {}),
  };
};

async function google(q, id, key, country) {
  const isbn = q.replace(/[-\s]/g, '');
  const path = id ? '/' + id.slice(2) + '?' : '?' + new URLSearchParams({ q: /^(97[89]\d{10}|\d{9}[\dXx])$/.test(isbn) ? 'isbn:' + isbn : q.slice(0, 80), maxResults: '12', printType: 'books' });
  let res, body;
  for (const more of ['', /^[A-Z]{2}$/.test(country || '') ? '&country=' + country : '&country=US']) {
    res = await fetch('https://www.googleapis.com/books/v1/volumes' + path + more, { headers: { 'X-Goog-Api-Key': key }, signal: AbortSignal.timeout(8000) });
    body = await res.json().catch(() => null);
    // 구글이 서버 위치를 모르거나 잠깐 응답하지 못하면 나라를 적어 한 번 더 묻습니다
    if (!(res.status >= 500 || res.status === 403 && /location/i.test(body?.error?.message || ''))) break;
  }
  if (res.status === 429) return json({ error: '검색 한도를 넘었습니다. 잠시 뒤 다시 시도해 주세요' }, 429);
  if (id && res.status === 404) return json({ items: [] });
  if (res.status === 401 || res.status === 403 || res.status === 400 && /key/i.test(body?.error?.message || '')) return json({ error: '구글 북스 인증키를 확인해 주세요' }, 502);
  if (!res.ok || !body) return json({ error: '구글 북스가 응답하지 않습니다' }, 502);
  return json({ items: (id ? [body] : body.items || []).filter(v => /^[\w-]{12}$/.test(v.id || '') && v.volumeInfo?.title).map(v => toGoogle(v, !!id)) });
}

async function cover(id, part) {
  if (/^g:[\w-]{12}$/.test(id || '')) {
    if (part === 'side') return new Response('', { status: 404 }); // 구글 북스에는 책등 사진이 없습니다
    const res = await fetch(`https://books.google.com/books/publisher/content/images/frontcover/${id.slice(2)}?fife=w600-h900`);
    const type = res.headers.get('Content-Type') || '';
    const data = await res.arrayBuffer();
    // 표지가 없으면 구글이 작은 PNG 안내 그림을 보냅니다
    if (!res.ok || !type.startsWith('image/') || type.startsWith('image/png') && data.byteLength < 2000) return new Response('', { status: 404 });
    return new Response(data, { headers: { 'Content-Type': type, 'Cache-Control': res.headers.get('Cache-Control') || 'private, max-age=86400' } });
  }
  if (!/^\d{1,12}$/.test(id || '')) return new Response('', { status: 400 });
  const res = await fetch(`https://image.yes24.com/goods/${id}/${part === 'side' ? 'SIDE' : 'XL'}`, { cf: { cacheTtl: 86400, cacheEverything: true } });
  const type = res.headers.get('Content-Type') || '';
  const data = await res.arrayBuffer();
  // 사진이 없는 책에는 예스24가 대체 그림(표지 4,975바이트, 책등 1,291바이트)을 보냅니다
  if (!res.ok || !type.startsWith('image/') || data.byteLength === (part === 'side' ? 1291 : 4975)) return new Response('', { status: 404 });
  return new Response(data, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' } });
}

const GENRE = { '멜로/로맨스': '로맨스', '공포(호러)': '공포', 사극: '역사', 뮤지컬: '음악', 공연: '음악' };
const toFilm = m => {
  const day = String(m.openDt || '');
  const date = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;
  const real = /^\d{8}$/.test(day) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
  const genre = m.repGenreNm || m.genres?.[0]?.genreNm || '';
  const names = (list, key) => (list || []).map(x => String(x[key] || '').trim()).filter(Boolean).slice(0, 5).join(', ');
  return {
    id: String(m.movieCd || ''),
    title: String(m.movieNm || m.movieNmEn || '').trim(),
    author: names(m.directors, 'peopleNm'),
    maker: names((m.companys || []).filter(c => !c.companyPartNm || c.companyPartNm.includes('제작')), 'companyNm'),
    open: real ? date : '', // 한국 개봉일
    year: /^\d{4}$/.test(m.prdtYear || '') ? m.prdtYear : real ? date.slice(0, 4) : '',
    pages: parseInt(m.showTm, 10) || 0, // 상영 시간(분)
    genre: GENRE[genre] || genre,
  };
};

async function films(q, id, key) {
  if (!q && !/^[0-9A-Z]{6,12}$/.test(id)) return json({ items: [] });
  if (!key) return json({ error: '영화 검색 인증키가 아직 등록되지 않았습니다' }, 503);
  const path = id ? `searchMovieInfo.json?movieCd=${id}` : `searchMovieList.json?itemPerPage=50&movieNm=${encodeURIComponent(q.slice(0, 80))}`;
  // 공식 문서의 주소가 http라서, https가 응답하지 않으면 문서대로 한 번 더 요청합니다
  let res, body = null;
  for (const scheme of ['https', 'http']) {
    res = await fetch(`${scheme}://www.kobis.or.kr/kobisopenapi/webservice/rest/movie/${path}&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(8000), cf: { cacheTtl: 0 } }).catch(() => null); // 약관에 따라 결과를 보관하지 않습니다
    body = await res?.json().catch(() => null);
    if (body) break;
  }
  if (body?.faultInfo) return json({ error: '영화 검색 인증키나 하루 사용량을 확인해 주세요' }, 502);
  const list = id ? body?.movieInfoResult && [body.movieInfoResult.movieInfo] : body?.movieListResult?.movieList;
  if (!res?.ok || !Array.isArray(list)) return json({ error: '영화 검색이 응답하지 않습니다' }, 502);
  // 제목이 똑같은 영화를 먼저, 그다음은 최근 영화부터 보여 줍니다
  const flat = t => t.replace(/\s/g, '').toLowerCase();
  const items = list.filter(m => m?.movieCd && !/성인물/.test(m.repGenreNm || '')).map(toFilm).filter(m => m.title && /^[0-9A-Z]{6,12}$/.test(m.id));
  if (q) items.sort((a, b) => (flat(b.title) === flat(q)) - (flat(a.title) === flat(q)) || (b.open || b.year).localeCompare(a.open || a.year));
  return json({ items: items.slice(0, 15) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        const from = request.headers.get('Sec-Fetch-Site');
        if (from && from !== 'same-origin') return json({ error: '이 책장에서만 검색할 수 있습니다' }, 403);
        if (url.pathname === '/api/books') {
          const q = (url.searchParams.get('q') || '').trim(), id = url.searchParams.get('id') || '', key = env.GOOGLE_BOOKS_API_KEY;
          if (/^g:[\w-]{12}$/.test(id)) return key ? await google('', id, key, request.cf?.country) : json({ error: '구글 북스 인증키가 아직 등록되지 않았습니다' }, 503);
          if (q && !id && key && url.searchParams.get('src') === 'google') return await google(q, '', key, request.cf?.country);
          return await books(q, id, env.YES24_API_KEY);
        }
        if (url.pathname === '/api/films') return await films((url.searchParams.get('q') || '').trim(), url.searchParams.get('id') || '', env.KOBIS_API_KEY);
        if (url.pathname === '/api/cover') return await cover(url.searchParams.get('id'), url.searchParams.get('part'));
      }
      const policy = url.pathname === '/privacy'; // 스토어에 적을 개인정보 처리방침 주소
      if (url.pathname !== '/' && !policy) return new Response('없는 주소입니다', { status: 404 });
      const page = await fetch(policy ? PAGE.replace('index.html', 'docs/privacy.html') : PAGE, { cf: { cacheTtl: 300, cacheEverything: true } });
      if (!page.ok) return new Response('책장 화면을 불러오지 못했습니다', { status: 502 });
      const html = (await page.text()).replace('<html lang="ko">', '<html lang="ko" data-api="1">');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
    } catch {
      return json({ error: '연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요' }, 502);
    }
  },
};
