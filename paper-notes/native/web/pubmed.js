/* PubMed 찾기. Claude의 커넥터 대신 NCBI가 누구에게나 여는 주소(E-utilities)를 쓴다. 키도 계정도 필요 없다.
   돌려주는 모양은 커넥터와 같아서 웹 화면 코드는 그대로다. */
(() => {
  const BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  let last = Promise.resolve();
  // 키 없이는 1초에 세 번까지라 간격을 둔다.
  function get(path, q) {
    const run = last.then(async () => { const r = await fetch(BASE + path + '?' + new URLSearchParams({ db: 'pubmed', tool: 'my-notes', ...q })); if (!r.ok) throw new Error('PubMed ' + r.status); return r.text(); });
    last = run.catch(() => {}).then(() => new Promise(ok => setTimeout(ok, 360))); return run;
  }
  const text = (n, s) => n?.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() || '';
  function article(n) {
    const a = n.querySelector('Article'), j = a.querySelector('Journal'), ids = [...n.querySelectorAll('PubmedData > ArticleIdList > ArticleId')], id = t => ids.find(x => x.getAttribute('IdType') === t)?.textContent.trim() || '';
    const y = d => text(d, 'Year') || text(d, 'MedlineDate').match(/\d{4}/)?.[0] || '';
    return {
      identifiers: { pmid: text(n, 'MedlineCitation > PMID'), doi: id('doi') || text(a, 'ELocationID[EIdType=doi]'), pmc: id('pmc') },
      title: text(a, 'ArticleTitle') || text(a, 'VernacularTitle'),
      abstract: [...a.querySelectorAll('Abstract > AbstractText')].map(x => (x.getAttribute('Label') ? x.getAttribute('Label') + ': ' : '') + x.textContent.replace(/\s+/g, ' ').trim()).join('\n'),
      journal: { title: text(j, 'Title'), iso_abbreviation: text(j, 'ISOAbbreviation') },
      authors: [...a.querySelectorAll('AuthorList > Author')].map(x => ({ last_name: text(x, 'LastName'), fore_name: text(x, 'ForeName'), initials: text(x, 'Initials'), collective_name: text(x, 'CollectiveName') })),
      publication_date: { year: y(j.querySelector('PubDate')) }, electronic_publication_date: { year: y(a.querySelector('ArticleDate')) },
      citation: { volume: text(j, 'Volume'), issue: text(j, 'Issue'), pages: text(a, 'MedlinePgn') },
      keywords: [...n.querySelectorAll('KeywordList > Keyword')].map(x => x.textContent.trim()),
    };
  }
  window.pubmed = {
    async search_articles({ query, max_results = 12 }) { return { pmids: JSON.parse(await get('esearch.fcgi', { retmode: 'json', sort: 'relevance', term: query, retmax: max_results })).esearchresult?.idlist || [] }; },
    async get_article_metadata({ pmids }) {
      const d = new DOMParser().parseFromString(await get('efetch.fcgi', { retmode: 'xml', id: pmids.join(',') }), 'text/xml');
      return { articles: [...d.querySelectorAll('PubmedArticle')].map(article) };
    },
  };
})();
