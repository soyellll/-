'use strict';
// 서지 정보: EndNote(RIS·ENW·XML), PubMed(NBIB), BibTeX 읽기·쓰기와 참고문헌 뽑기.
const Bib = (() => {
  const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  const year = s => (String(s ?? '').match(/\b(1[6-9]|20)\d{2}\b/) || [''])[0];
  const doiOf = s => {
    const m = String(s ?? '').match(/10\.\d{4,9}\/[^\s"<>{}|\\^`]+/);
    if (!m) return '';
    let d = m[0].replace(/[.,;:'’”]+$/, '');
    while (/[)\]]$/.test(d) && (d.match(/[)\]]/g).length > (d.match(/[(\[]/g) || []).length)) d = d.slice(0, -1).replace(/[.,;:]+$/, '');
    return d;
  };
  const norm = s => clean(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
  const blank = () => ({ type: 'JOUR', title: '', authors: [], year: '', journal: '', volume: '', issue: '', pages: '', doi: '', pmid: '', abstract: '', keywords: [], publisher: '', edition: '', url: '', notes: '' });

  function parseRIS(t) {
    const out = []; let r = null, sp = '', ep = '', last = '';
    for (const line of t.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
      const m = line.match(/^\s*([A-Z][A-Z0-9])\s{1,2}-(?:\s(.*))?$/);
      if (!m) { if (r && last && line.trim()) { if (last === 'AB' || last === 'N2') r.abstract += ' ' + line.trim(); else if (last === 'N1') r.notes += '\n' + line.trim(); } continue; }
      const k = m[1], v = clean(m[2]); last = k;
      if (k === 'TY') { r = blank(); r.type = v; sp = ep = ''; continue; }
      if (!r) continue;
      if (k === 'ER') { r.pages = ep && ep !== sp ? (sp ? sp + '-' + ep : ep) : sp; r.abstract = clean(r.abstract); out.push(r); r = null; continue; }
      if (/^(AU|A1)$/.test(k)) v && r.authors.push(v);
      else if (/^(TI|T1)$/.test(k) || (k === 'CT' && !r.title)) r.title = v;
      else if (k === 'T2' || k === 'JF' || (/^(JO|JA|J2)$/.test(k) && !r.journal)) r.journal = v;
      else if (/^(PY|Y1|DA)$/.test(k)) r.year = r.year || year(v);
      else if (k === 'VL') r.volume = v; else if (k === 'IS') r.issue = v;
      else if (k === 'SP') sp = v; else if (k === 'EP') ep = v;
      else if (k === 'DO') r.doi = doiOf(v) || v;
      else if (k === 'AN' && /^\d{4,9}$/.test(v)) r.pmid = v;
      else if (k === 'AB' || k === 'N2') r.abstract = v;
      else if (k === 'KW') v && r.keywords.push(v);
      else if (k === 'PB') r.publisher = v; else if (k === 'ET') r.edition = v;
      else if (k === 'UR' || k === 'L2') r.url = r.url || v;
      else if (k === 'N1' || k === 'RN') r.notes += (r.notes ? '\n' : '') + v;
    }
    return out;
  }
  function parseNBIB(t) {
    const recs = []; let cur = null, k = '';
    for (const line of t.split(/\r\n?|\n/)) {
      const m = line.match(/^([A-Z]{2,4})\s*- (.*)$/);
      if (m) { k = m[1]; if (k === 'PMID') recs.push(cur = {}); cur && (cur[k] ||= []).push(m[2].trim()); }
      else if (cur && k && /^\s{4,}\S/.test(line)) cur[k][cur[k].length - 1] += ' ' + line.trim();
    }
    return recs.map(c => {
      const r = blank(), f = n => (c[n] || [''])[0];
      r.pmid = f('PMID'); r.title = f('TI'); r.authors = c.FAU || c.AU || []; r.year = year(f('DP')); r.journal = f('JT') || f('TA');
      r.volume = f('VI'); r.issue = f('IP'); r.pages = fullPages(f('PG')); r.abstract = f('AB'); r.keywords = c.OT || [];
      r.doi = doiOf([...(c.LID || []), ...(c.AID || [])].find(x => /\[doi\]/.test(x)));
      return r;
    });
  }
  function fullPages(p) {
    const m = clean(p).match(/^(\d+)-(\d+)$/);
    return m && m[2].length < m[1].length ? m[1] + '-' + m[1].slice(0, m[1].length - m[2].length) + m[2] : clean(p);
  }
  function parseENW(t) {
    return t.replace(/^\uFEFF/, '').split(/(?:\r?\n){2,}(?=%0)|(?=^%0 )/m).filter(b => /^%0/m.test(b)).map(b => {
      const r = blank();
      for (const line of b.split(/\r?\n/)) {
        const m = line.match(/^%(\S)\s+(.*)$/); if (!m) continue; const v = clean(m[2]);
        ({ 0: () => { r.type = /book/i.test(v) ? 'BOOK' : /thesis/i.test(v) ? 'THES' : 'JOUR'; }, A: () => r.authors.push(v), T: () => { r.title = v; }, D: () => { r.year = year(v); },
          J: () => { r.journal = v; }, B: () => { r.journal ||= v; }, V: () => { r.volume = v; }, N: () => { r.issue = v; }, P: () => { r.pages = v; }, R: () => { r.doi = doiOf(v); },
          M: () => { if (/^\d{4,9}$/.test(v)) r.pmid = v; }, X: () => { r.abstract = v; }, K: () => { r.keywords.push(v); }, I: () => { r.publisher = v; }, U: () => { r.url = v; }, Z: () => { r.notes = v; } })[m[1]]?.();
      }
      return r;
    });
  }
  function parseXML(t) {
    const d = new DOMParser().parseFromString(t, 'text/xml');
    if (d.querySelector('parsererror')) throw new Error($t('EndNote XML 형식이 올바르지 않습니다.'));
    return [...d.querySelectorAll('record')].map(e => {
      const r = blank(), g = s => clean(e.querySelector(s)?.textContent);
      r.type = /book/i.test(e.querySelector('ref-type')?.getAttribute('name') || '') ? 'BOOK' : 'JOUR';
      r.title = g('titles > title'); r.journal = g('periodical > full-title') || g('titles > secondary-title');
      r.authors = [...e.querySelectorAll('contributors > authors > author')].map(a => clean(a.textContent));
      r.year = year(g('dates > year')); r.volume = g(':scope > volume'); r.issue = g(':scope > number'); r.pages = g(':scope > pages');
      r.doi = doiOf(g(':scope > electronic-resource-num')); r.abstract = g(':scope > abstract'); r.publisher = g(':scope > publisher'); r.edition = g(':scope > edition');
      r.keywords = [...e.querySelectorAll('keywords > keyword')].map(a => clean(a.textContent));
      const an = g(':scope > accession-num'); if (/^\d{4,9}$/.test(an)) r.pmid = an;
      r.notes = [g(':scope > notes'), g(':scope > research-notes')].filter(Boolean).join('\n');
      return r;
    });
  }
  function parseBibTeX(t) {
    const out = []; const re = /@(\w+)\s*\{\s*([^,\s]*)\s*,/g; let m;
    while ((m = re.exec(t))) {
      if (/^(comment|string|preamble)$/i.test(m[1])) continue;
      const r = blank(); if (/book/i.test(m[1])) r.type = 'BOOK'; if (/thesis/i.test(m[1])) r.type = 'THES';
      let i = re.lastIndex; const f = {};
      for (;;) {
        const k = t.slice(i).match(/^[\s,]*([\w-]+)\s*=\s*/); if (!k) break;
        i += k[0].length; let v = '', c = t[i];
        if (c === '{' || c === '"') {
          let depth = 0, j = i + 1;
          for (; j < t.length; j++) { const ch = t[j]; if (ch === '\\') { j++; continue; } if (ch === '{') depth++; else if (ch === '}') { if (c === '{' && !depth) break; depth--; } else if (ch === '"' && c === '"' && !depth) break; }
          v = t.slice(i + 1, j); i = j + 1;
        } else { v = (t.slice(i).match(/^[^,}\s]+/) || [''])[0]; i += v.length || 1; }
        f[k[1].toLowerCase()] = clean(v.replace(/\\&/g, '&').replace(/[{}]/g, ''));
      }
      re.lastIndex = i;
      Object.assign(r, { title: f.title || '', authors: (f.author || '').split(/\s+and\s+/).filter(Boolean), year: year(f.year || f.date), journal: f.journal || f.journaltitle || f.booktitle || '', volume: f.volume || '', issue: f.number || '', pages: (f.pages || '').replace(/-+/g, '-'), doi: doiOf(f.doi), pmid: f.pmid || '', abstract: f.abstract || '', publisher: f.publisher || '', edition: f.edition || '', url: f.url || '', keywords: (f.keywords || '').split(/[,;]\s*/).filter(Boolean) });
      out.push(r);
    }
    return out;
  }
  function parse(t) {
    if (/^\uFEFF?\s*<\?xml|^\uFEFF?\s*<xml>/.test(t)) return parseXML(t);
    if (/^PMID\s*- /m.test(t)) return parseNBIB(t);
    if (/^\s*TY\s{1,2}-/m.test(t)) return parseRIS(t);
    if (/^%0 /m.test(t)) return parseENW(t);
    if (/@\w+\s*\{/.test(t)) return parseBibTeX(t);
    throw new Error($t('RIS, ENW, NBIB, EndNote XML, BibTeX 형식만 읽을 수 있습니다.'));
  }
  const one = s => clean(s);
  function toRIS(list) {
    return list.map(b => {
      const L = [], p = (k, v) => { if (v != null && one(v)) L.push(`${k}  - ${one(v)}`); };
      L.push(`TY  - ${b.type || 'JOUR'}`);
      (b.authors || []).forEach(a => p('AU', a)); p('TI', b.title); p('PY', b.year); p('T2', b.journal); p('VL', b.volume); p('IS', b.issue);
      const pg = String(b.pages || '').split(/\s*[-–—]\s*/); p('SP', pg[0]); p('EP', pg[1]);
      p('PB', b.publisher); p('ET', b.edition); p('DO', b.doi); p('AN', b.pmid); p('UR', b.url); p('AB', b.abstract);
      (b.keywords || []).forEach(k => p('KW', k));
      String(b.notes || '').split('\n').forEach(n => p('N1', n));
      L.push('ER  - ', '');
      return L.join('\r\n');
    }).join('\r\n');
  }
  function toBibTeX(list) {
    const seen = {};
    return list.map(b => {
      let key = (norm((b.authors?.[0] || 'ref').split(',')[0]) || 'ref') + (b.year || ''); seen[key] = (seen[key] || 0) + 1; if (seen[key] > 1) key += String.fromCharCode(95 + seen[key]);
      const e = v => one(v).replace(/([&%#$_])/g, '\\$1');
      const f = { author: (b.authors || []).map(e).join(' and '), title: b.title && `{${e(b.title)}}`, journal: e(b.journal), year: b.year, volume: b.volume, number: b.issue, pages: String(b.pages || '').replace(/[-–]+/, '--'), publisher: e(b.publisher), edition: b.edition, doi: b.doi, pmid: b.pmid };
      return `@${b.type === 'BOOK' ? 'book' : 'article'}{${key},\n` + Object.entries(f).filter(x => x[1]).map(([k, v]) => `  ${k} = {${v}}`).join(',\n') + '\n}\n';
    }).join('\n');
  }
  const last = a => (a.includes(',') ? a.split(',')[0] : /[가-힣]/.test(a) ? a : a.split(' ').slice(-1)[0]).trim();
  const byline = b => { const a = b?.authors || []; return !a.length ? '' : a.length === 1 ? last(a[0]) : a.length === 2 ? `${last(a[0])}, ${last(a[1])}` : $t('{0} 외 {1}명', last(a[0]), a.length - 1); };
  /** EndNote가 워드에서 알아보는 임시 인용: {Ahn, 2022} */
  const temp = b => { const a = b?.authors?.[0], n = a && last(a); return n && b.year ? `{${n}, ${b.year}}` : ''; };
  const cite = b => [(b.authors || []).slice(0, 3).join('; ') + (b.authors?.length > 3 ? $t(' 외') : ''), b.year && `(${b.year})`, b.title, b.journal && [b.journal, b.volume && b.volume + (b.issue ? `(${b.issue})` : ''), b.pages].filter(Boolean).join(', '), b.doi && 'https://doi.org/' + b.doi].filter(Boolean).join(' ').trim();

  // PubMed 커넥터의 답을 우리 형식으로
  function fromPubMed(a) {
    const r = blank();
    r.pmid = String(a.identifiers?.pmid || ''); r.doi = a.identifiers?.doi || a.doi || ''; r.title = clean(a.title).replace(/\.$/, ''); r.abstract = String(a.abstract || '').trim();
    r.journal = a.journal?.title || a.journal?.iso_abbreviation || ''; r.year = year(a.publication_date?.year) || year(a.electronic_publication_date?.year);
    r.authors = (a.authors || []).map(x => x.last_name ? [x.last_name, x.fore_name || x.initials].filter(Boolean).join(', ') : clean(x.collective_name)).filter(Boolean);
    r.volume = a.citation?.volume || ''; r.issue = a.citation?.issue || ''; r.pages = fullPages(a.citation?.pages || ''); r.keywords = a.keywords || [];
    return r;
  }
  const same = (a, b) => !!(a.doi && b.doi ? a.doi.toLowerCase() === b.doi.toLowerCase() : a.pmid && b.pmid ? a.pmid === b.pmid : a.title && norm(a.title).length > 12 && norm(a.title) === norm(b.title));

  // 참고문헌 뽑기. lines: [{p:쪽, x, y, s:글자, w:쪽너비}] 읽는 순서대로
  const HEAD = /^[\s\d.]*(references?(\s+and\s+notes)?|reference\s+list|bibliography|literature\s+cited|works\s+cited|cited\s+references|참\s*고\s*문\s*헌|인\s*용\s*문\s*헌)\s*:?\s*$/i;
  const STOP = /^[\s\d.]*(appendix|appendices|supplementa\w*(\s+\w+){0,2}|supporting information|figure legends?|부\s*록|about the authors?|publisher.s note)\b.{0,30}$/i;
  function joinLines(ls) {
    let t = '';
    for (const l of ls) { const s = l.trim(); if (!s) continue; t = /[a-z]-$/.test(t) && /^[a-z]/.test(s) ? t.slice(0, -1) + s : /(10\.\d{4,9}\/\S*|https?:\/\/\S*)[\/\-_.]$/.test(t) && /^[\w(]/.test(s) ? t + s : t + (t ? ' ' : '') + s; }
    return clean(t);
  }
  function extractRefs(lines) {
    let at = -1;
    lines.forEach((l, i) => { if (HEAD.test(l.s)) at = i; });
    if (at < 0) return [];
    let L = lines.slice(at + 1).filter(l => l.s.trim());
    const reps = {}; lines.forEach(l => { const k = l.s.replace(/\d+/g, '#').trim(); (reps[k] ||= new Set()).add(l.p); });
    L = L.filter(l => !(/^\s*\d{1,4}\s*$/.test(l.s)) && !(l.s.length > 6 && reps[l.s.replace(/\d+/g, '#').trim()].size > 2 && !/^\s*(\[\d|\d+[.)])/.test(l.s)));
    const stop = L.findIndex((l, i) => i > 3 && STOP.test(l.s)); if (stop > 0) L = L.slice(0, stop);
    const styles = [/^\s*\[(\d{1,3})\]\s*/, /^\s*\(?(\d{1,3})[.)]\s*(?=\D)/, /^\s*(\d{1,3})\s+(?=[A-Z가-힣])/];
    let best = null;
    for (const re of styles) {
      let next = 0; const cuts = [];
      L.forEach((l, i) => { const m = l.s.match(re); if (!m) return; const n = +m[1]; if (!cuts.length ? n <= 2 : n > next - 1 && n <= next + 1) { cuts.push(i); next = n + 1; } });
      if (cuts.length >= 2 && (!best || cuts.length > best.cuts.length)) best = { re, cuts };
    }
    let cuts = best?.cuts;
    if (!cuts) {
      const col = l => l.p + ':' + (l.x > l.w * .48 ? 1 : 0), left = {};
      L.forEach(l => { const k = col(l); left[k] = Math.min(left[k] ?? 1e9, l.x); });
      const starts = L.map((l, i) => l.x <= left[col(l)] + 2 ? i : -1).filter(i => i >= 0), f = starts.length / (L.length || 1);
      if (f > .08 && f < .8) cuts = starts;
      else cuts = L.map((l, i) => !i || (/[.\d]\s*$/.test(L[i - 1].s) && /^\s*(\p{Lu}[\p{L}'’\-]+,?\s+(\p{Lu}|&|and\b)|[가-힣]{2,4}[,(\s])/u.test(l.s) && /\b(19|20)\d{2}/.test(L.slice(i, i + 4).map(z => z.s).join(' '))) ? i : -1).filter(i => i >= 0);
    }
    return cuts.map((c, i) => {
      const part = L.slice(c, cuts[i + 1] ?? L.length); let x = joinLines(part.map(l => l.s)), n = i + 1;
      if (best) { const m = x.match(best.re); if (m) { n = +m[1]; x = x.slice(m[0].length); } }
      const pm = x.match(/PMID:?\s*(\d{4,9})/i);
      return { n, x: x.slice(0, 1500), doi: doiOf(x), pmid: pm ? pm[1] : '', p: L[c].p, y: Math.round(L[c].y) };
    }).filter(r => r.x.length > 15);
  }
  return { blank, parse, toRIS, toBibTeX, byline, cite, temp, fromPubMed, same, extractRefs, doiOf, norm, year, joinLines };
})();
if (typeof module !== 'undefined') module.exports = Bib;
