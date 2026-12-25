// 나의 책장: 화면을 보여 주고, 책 검색을 예스24 공식 API로 대신 물어봅니다.
// 인증키는 이 파일에 적지 말고 Cloudflare 설정의 비밀 값 YES24_API_KEY 에 넣으세요.
const PAGE = 'https://raw.githubusercontent.com/soyellll/-/claude/awesome-cray-xw9wqj/index.html';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const toBook = b => ({
  id: String(b.itemId),
  title: b.title || '',
  author: (b.author || '').split('/')[0].replace(/\s*(저|지음|글)\s*$/, '').trim(),
  publisher: b.publisher || '',
  year: (String(b.publishDate || '').match(/\d{4}/) || [''])[0],
  pages: b.pages > 0 ? b.pages : 0,
  tall: b.length > 0 ? b.length : 0, // 책 세로 길이(mm)
  genre: (b.goodsSortNm || '').split('-').slice(1, 2).join('').trim(),
});

async function books(q, id, key) {
  if (!q && !/^\d{1,12}$/.test(id)) return json({ items: [] });
  if (!key) return json({ error: '예스24 인증키가 아직 등록되지 않았습니다' }, 503);
  const isbn = q.replace(/[-\s]/g, '');
  const path = id
    ? '/v1/goods/itemDetail?' + new URLSearchParams({ searchType: 'ItemId', query: id, detail: 'Y' })
    : /^97[89]\d{10}$/.test(isbn)
    ? '/v1/goods/itemDetail?' + new URLSearchParams({ searchType: 'ISBN13', query: isbn, detail: 'Y' })
    : '/v1/goods/itemList?' + new URLSearchParams({ query: q.slice(0, 80), category: 'BOOK', pageSize: '12', detail: 'Y' });
  const res = await fetch('https://apis.yes24.com' + path, {
    headers: { 'X-Api-Key': key },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '300-599': 0 } }, // 같은 책은 하루 동안 다시 묻지 않습니다
  });
  if (res.status === 401 || res.status === 403) return json({ error: '예스24 인증키를 확인해 주세요' }, 502);
  if (res.status === 429) return json({ error: '검색 한도를 넘었습니다. 잠시 뒤 다시 시도해 주세요' }, 429);
  const body = await res.json().catch(() => null);
  if (res.status === 404 || /^(SEARCH_001|GOODS_00\d)$/.test(body?.errorCode || '')) return json({ items: [] });
  if (!res.ok || !body?.success) return json({ error: '예스24가 응답하지 않습니다' }, 502);
  const d = body.data || {};
  const list = d.items || (Array.isArray(d.data) ? d.data : d.data ? [d.data] : d.itemId ? [d] : []);
  return json({ items: list.filter(b => b.itemId).map(toBook) });
}

async function cover(id, part) {
  if (!/^\d{1,12}$/.test(id || '')) return new Response('', { status: 400 });
  const res = await fetch(`https://image.yes24.com/goods/${id}/${part === 'side' ? 'SIDE' : 'XL'}`, { cf: { cacheTtl: 86400, cacheEverything: true } });
  const type = res.headers.get('Content-Type') || '';
  const data = await res.arrayBuffer();
  // 사진이 없는 책에는 예스24가 대체 그림(표지 4,975바이트, 책등 1,291바이트)을 보냅니다
  if (!res.ok || !type.startsWith('image/') || data.byteLength === (part === 'side' ? 1291 : 4975)) return new Response('', { status: 404 });
  return new Response(data, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        const from = request.headers.get('Sec-Fetch-Site');
        if (from && from !== 'same-origin') return json({ error: '이 책장에서만 검색할 수 있습니다' }, 403);
        if (url.pathname === '/api/books') return await books((url.searchParams.get('q') || '').trim(), url.searchParams.get('id') || '', env.YES24_API_KEY);
        if (url.pathname === '/api/cover') return await cover(url.searchParams.get('id'), url.searchParams.get('part'));
      }
      if (url.pathname !== '/') return new Response('없는 주소입니다', { status: 404 });
      const page = await fetch(PAGE, { cf: { cacheTtl: 300, cacheEverything: true } });
      if (!page.ok) return new Response('책장 화면을 불러오지 못했습니다', { status: 502 });
      const html = (await page.text()).replace('<html lang="ko">', '<html lang="ko" data-api="1">');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
    } catch {
      return json({ error: '연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요' }, 502);
    }
  },
};
