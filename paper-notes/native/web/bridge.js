/* 웹 화면이 시작하기 전에 들어가는 다리. 아이폰과 안드로이드가 함께 쓴다.
   휴대폰 쪽은 ask(m) 하나만 받으면 된다: { op, ... }를 보내면 Promise로 답한다.
   PDF 읽기만 주소(/_file/blobs/<자료>)로 한다. 큰 파일을 글자로 바꾸지 않기 위해서다. */
(() => {
  const ask = m => webkit.messageHandlers.note.postMessage(m);
  const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  // 큰 파일은 3MB씩 나누어 임시 파일에 이어 쓴다. 다 쓴 뒤에 제자리로 옮긴다.
  const STEP = 3 * 1024 * 1024; let seq = 0;
  async function upload(data) {
    const blob = data instanceof Blob ? data : new Blob([data]), id = `${Date.now()}-${++seq}`;
    for (let i = 0; i === 0 || i < blob.size; i += STEP) await ask({ op: 'chunk', id, first: i === 0, data: await base64(blob.slice(i, i + STEP)) });
    return id;
  }
  const fail = (code, message) => Object.assign(new Error(message || code), { code });

  window.nativeNote = {
    // 유튜브: 앱 안의 작은 재생 창, 제목과 미리보기 그림. 붙여넣기: 복사해 둔 사진이나 글
    video: v => ask({ op: 'video', ...(v || { id: '' }) }),
    peek: id => ask({ op: 'peek', id }),
    paste: () => ask({ op: 'paste' }),
    // 평생 이용권: 'state' 샀는지, 'price' 값, 'buy' 사기, 'restore' 되살리기
    shop: act => ask({ op: 'shop', act }),
    // 무료에서 PDF나 JPG로 내보낼 때의 광고: 'load' 미리 받기, 'show' 보여 주고 닫을 때까지, 'set' 광고 설정
    ad: act => ask({ op: 'ad', act }),
    // 기기에 들어 있는 번역: 'state' 쓸 수 있는지, 'run' { list, to } 차례대로 옮긴 글
    trans: (act, v) => ask({ op: 'trans', act, ...v }),
    // iCloud 자동 백업: 'state' 지금 모습, 'on' 켜고 끄기, 'save' 지금, 'open'·'file' 되살리기, 'drop' 지우기
    cloud: (act, v) => ask({ op: 'cloud', act, ...v }),
    store: {
      async get(s, k) {
        if (s === 'blobs') { if (!await ask({ op: 'has', store: s, key: k })) return undefined; const r = await fetch('/_file/blobs/' + encodeURIComponent(k)); return r.arrayBuffer(); }
        const v = await ask({ op: 'get', store: s, key: k }); return v == null ? undefined : JSON.parse(v);
      },
      async set(s, k, v) {
        if (s === 'blobs') return void await ask({ op: 'keep', id: await upload(v), store: s, key: k });
        await ask({ op: 'set', store: s, key: k, value: JSON.stringify(v) });
      },
      del: async (s, k) => void await ask({ op: 'del', store: s, key: k }),
      async pre(s, prefix) {
        const rows = await ask({ op: 'list', store: s, prefix });
        return Object.keys(rows).sort().flatMap(k => { try { return [[k, JSON.parse(rows[k])]]; } catch { return []; } });
      },
    },
  };

  const caps = {
    downloads: { async save({ filename, data }) { if (!await ask({ op: 'share', id: await upload(data), name: filename })) throw fail('declined'); return { status: 'saved' }; },
      // 그림 여러 장은 공유 창 하나에 함께 넣는다. 사진 앱에 한 번에 저장할 수 있다
      async saveAll(files) { const l = []; for (const f of files) l.push({ id: await upload(f.data), name: f.filename }); if (!await ask({ op: 'share', files: l })) throw fail('declined'); return { status: 'saved' }; } },
    mcp: { callTool: async (server, tool, input) => ({ payload: await window.pubmed[tool](input) }) },
  };
  window.claude = { use: async name => caps[name] || null };

  const set = (o, k, value) => Object.defineProperty(o, k, { value, configurable: true });
  window.ClipboardItem = class { constructor(data) { this.data = data; } };
  set(navigator, 'clipboard', {
    writeText: text => ask({ op: 'copy', text }),
    write: async ([item]) => ask({ op: 'copyImage', data: await base64(await item.data['image/png']) }),
  });
  // 앱이 뒤로 갈 때 쓰던 글까지 저장한다. pagehide를 흉내 내면 시험 타이머까지 멈추므로 글만 내린다.
  // 파일 앱에서 .mynotes를 눌렀을 때. 휴대폰이 _import에 넣어 두고 부른다
  window.__import = async () => { const k = '_import'; try { const b = await nativeNote.store.get('blobs', k); await nativeNote.store.del('blobs', k); if (!b) return; await App.ready; if (V.it) document.querySelector('#bback').click(); Lib.restore(new File([b], 'backup.mynotes')); } catch (e) { toast(String(e?.message || e)); } };
  window.__leave = () => { document.activeElement?.blur?.(); Doc.flush(); Panel.flush(); };
})();
