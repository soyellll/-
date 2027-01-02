// 브라우저 검사용 대역: 계정 저장소·원본 보관·PubMed·Claude·파일 저장. 두 '기기'가 같은 저장소를 본다.
const fs = require('fs'), path = require('path'), http = require('http');
const APP = path.join(__dirname, '../app'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const cloud = { docs: new Map(), blobs: new Map(), log: [] };
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u.startsWith('/_blob/')) { const b = cloud.blobs.get(u.slice(7)); r.writeHead(b ? 200 : 404); return r.end(b); } const f = path.join(APP, u === '/' ? 'index.html' : u); if (!f.startsWith(APP) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const PUB = [{ identifiers: { pmid: '35486828', doi: '10.1080/19440049.2022.2069291' }, title: 'Discrimination of three Angelica herbs using LC-QTOF/MS combined with multivariate analysis.', abstract: 'Angelica gigas...', journal: { title: 'Food additives & contaminants. Part A', iso_abbreviation: 'Food Addit Contam' }, authors: [{ last_name: 'Ahn', fore_name: 'Su-Jin' }, { last_name: 'Kim', fore_name: 'Hyung Joo' }, { last_name: 'Lee', fore_name: 'Ayoung' }], publication_date: { year: '2022', month: 'Jul' }, citation: { volume: '39', issue: '7', pages: '1195-1205' }, keywords: ['Angelica herbs'] }];
async function attach(ctx, o = {}) {
  const page = await ctx.newPage(); page.errors = []; await page.addInitScript(l => { window.appLang = l; }, o.lang || 'ko'); /* 검사는 한국어 휴대폰으로 */ page.on('pageerror', e => page.errors.push(e.message)); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|404|willReadFrequently/.test(m.text())) page.errors.push(m.text()); });
  const F = path.join(__dirname, '../../assets/fonts/Pretendard-'); // 배포본은 CDN 글꼴을 쓰고, 검사에서는 저장소의 같은 글꼴로 대신한다
  await page.route(/cdn\.jsdelivr\.net/, r => { const m = r.request().url().match(/x-(\w+)\.otf/); return m ? r.fulfill({ body: fs.readFileSync(F + m[1] + '.otf'), contentType: 'font/otf', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ contentType: 'text/css', body: [['Regular', '100 500'], ['SemiBold', '600'], ['Bold', '700']].map(([n, w]) => `@font-face{font-family:"Pretendard Variable";font-weight:${w};src:url(https://cdn.jsdelivr.net/x-${n}.otf)}`).join('') }); }); page.saved = [];
  await page.exposeFunction('__c', async (op, ...a) => {
    if (op === 'set') { const s = JSON.stringify(a[1]); if (a[0].split('/').length % 2) throw new Error('bad path ' + a[0]); if (s.length > 262144) throw new Error('too big'); if (!/^[\w\-.~:@+/]+$/.test(a[0])) throw new Error('grammar ' + a[0]); cloud.docs.set(a[0], s); cloud.log.push(a[0]); return; }
    if (op === 'del') return void cloud.docs.delete(a[0]); if (op === 'list') { const p = a[0] + '/'; if (a[0].split('/').length % 2 === 0) throw new Error('bad coll'); return [...cloud.docs].filter(([k]) => k.startsWith(p) && !k.slice(p.length).includes('/')).map(([k, v]) => [k.slice(p.length), v]); }
    if (op === 'up') { const id = 'a' + String(cloud.blobs.size).padStart(31, '0'); cloud.blobs.set(id, Buffer.from(a[0], 'base64')); return id; } if (op === 'rmblob') return cloud.blobs.delete(a[0]);
    if (op === 'mcp') { cloud.log.push(['mcp', ...a]); if (a[1] === 'search_articles') return { pmids: /2069291|Angelica/i.test(a[2].query) ? ['35486828'] : [] }; return { articles: PUB.filter(p => a[2].pmids.includes(p.identifiers.pmid)) }; }
    if (op === 'save') { if (!/\.(gif|png|jpe?g|webp|mp4|webm|txt|json|md|docx|csv|html|svg|pdf|xlsx|zip)$/.test(a[0])) throw new Error('rejected_extension ' + a[0]); page.saved.push({ name: a[0], data: Buffer.from(a[1], 'base64') }); }
  });
  await page.addInitScript(({ none }) => {
    if (none) { window.claude = { use: async () => null }; return; } const b64 = async b => { const u = new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b.buffer || b); let s = ''; for (let i = 0; i < u.length; i += 30000) s += String.fromCharCode(...u.subarray(i, i + 30000)); return btoa(s); };
    const snap = l => ({ docs: l.map(([id, v]) => ({ id, exists: true, data: () => JSON.parse(v) })), metadata: { fromCache: false } });
    const coll = p => ({ get: async () => snap(await __c('list', p)), onSnapshot(f) { let last, dead; (async () => { while (!dead) { const l = await __c('list', p), k = JSON.stringify(l); if (k !== last && !dead) { last = k; f(snap(l)); } await new Promise(r => setTimeout(r, 150)); } })(); return () => { dead = true; }; } });
    const answer = async (input, o) => { const s = typeof input === 'string' ? input : input.map(m => m.content).join('\n'); window.__asked = s; const t = '번역 결과입니다. ' + s.length; await new Promise(r => setTimeout(r, 30)); o?.onText?.({ text: '번역', delta: '번역' }); await new Promise(r => setTimeout(r, 30)); o?.onText?.({ text: t, delta: '' }); return { text: t, truncated: false }; };
    const sample = Object.assign(answer, { limits: async () => ({ maxPromptBytes: 262144, images: { maxCount: 4 } }), json: async s => { window.__asked = s; if (s.includes('문자열의 JSON 배열')) return Array.from({ length: (s.match(/","/g) || []).length + 1 }, (_, i) => '옮긴 문단 ' + (i + 1)); return s.includes('참고문헌 목록') ? [{ n: 1, authors: ['Ahn, SJ'], title: 'Discrimination of three Angelica herbs using LC-QTOF/MS combined with multivariate analysis', journal: 'Food Addit Contam Part A', year: '2022', volume: '39', issue: '7', pages: '1195-1205', doi: '10.9999/made-up' }] : { summary: '- 핵심 하나 (PDF 1쪽)', method: '- 방법 (PDF 1쪽)', motive: '배경', limit: '자료에 없음' }; } });
    const caps = { db: { doc: p => ({ set: d => __c('set', p, d), delete: () => __c('del', p) }), collection: coll }, user: { id: async () => 'u1' }, assets: { upload: async b => ({ id: await __c('up', await b64(b)) }), delete: async id => { await __c('rmblob', id); return { deleted: true }; } }, mcp: { callTool: async (s, t, i) => ({ payload: await __c('mcp', s, t, i) }) }, sample, downloads: { save: async ({ filename, data }) => { await __c('save', filename, await b64(typeof data === 'string' ? new TextEncoder().encode(data) : data)); return { status: 'saved' }; } } };
    window.claude = { use: async n => caps[n] || null };
  }, { none: o.none });
  return page;
}
/** 도구 고르기. 묶음 안의 도구는 ‘넣기’나 ‘도구’를 열어서 고른다. 이미 고른 도구면 그대로 둔다 */
async function pickTool(p, t) {
  const g = { 메모: ['put', 'note'], 연결: ['more', 'link'], 테이프: ['more', 'tape'], 접기: ['more', 'fold'] }[t], b = p.locator(`#tools .tool:has-text("${t}")`).first();
  if (g) { if (await p.evaluate(() => V.tool) === g[1]) return; await p.evaluate(() => App.tool('hand')); await p.click('#g' + g[0]); if (await p.evaluate(() => V.tool) !== g[1]) await p.click(`.menu >> text="${t}"`); return; }
  if (await b.getAttribute('aria-pressed') !== 'true') await b.click();
}
module.exports = { cloud, server, attach, pickTool };
