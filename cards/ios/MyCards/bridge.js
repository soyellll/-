/* 웹 화면이 시작하기 전에 들어가는 다리. 저장, 파일 내보내기, 복사, 발음을 아이폰 기능으로 잇는다.
   langs 자리에는 App.swift가 휴대폰(또는 이 앱)의 언어 목록을 넣는다. */
(() => {
  const ask = m => webkit.messageHandlers.cards.postMessage(m);
  const read = rows => Object.fromEntries(Object.entries(rows).flatMap(([k, v]) => { try { return [[k, JSON.parse(v)]]; } catch (e) { return []; } }));
  window.nativeCards = {
    load: async () => read(await ask({ op: 'load' })),
    put: (store, rows) => ask({ op: 'put', store, rows: Object.fromEntries(Object.entries(rows).filter(r => r[1] !== undefined).map(([k, v]) => [k, JSON.stringify(v)])) }),
    media: async key => { const v = await ask({ op: 'media', key }); return v ? JSON.parse(v) : null; },
    widget: text => ask({ op: 'widget', text }),
    buzz: kind => ask({ op: 'buzz', kind }),
    ad: bottom => ask({ op: 'ad', ...(bottom == null ? {} : { bottom }) }),
    opened: () => ask({ op: 'opened' }),
    shop: () => ask({ op: 'shop' }), price: ids => ask({ op: 'price', ids }), buy: id => ask({ op: 'buy', id }), restore: () => ask({ op: 'restore' }),
    save: (name, text, data) => ask({ op: 'save', name, text, ...(data ? { data } : {}) }),
  };
  const mark = () => document.documentElement.classList.add('app');
  if (document.documentElement) mark(); else document.addEventListener('readystatechange', mark, { once: true });
  const langs = __LANGS__, set = (o, k, value) => Object.defineProperty(o, k, { value, configurable: true });
  set(navigator, 'languages', langs); set(navigator, 'language', langs[0]);
  set(navigator, 'clipboard', { writeText: text => ask({ op: 'copy', text }) });

  // 발음: 아이폰 목소리를 바로 쓴다. 무음 모드에서도 들린다.
  let voices = [], now = null, id = 0;
  const heard = new EventTarget();
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.rate = 1; this.lang = ''; this.voice = null; } };
  set(window, 'speechSynthesis', {
    getVoices: () => voices,
    addEventListener: (...a) => heard.addEventListener(...a),
    speak: u => { now = u; ask({ op: 'speak', id: ++id, text: u.text, lang: u.lang, rate: u.rate, voice: u.voice ? u.voice.voiceURI : '' }); },
    cancel: () => { now = null; ask({ op: 'hush' }); },
  });
  window.__spoke = (n, what) => { if (n === id && now && now['on' + what]) now['on' + what](); };
  window.__loadVoices = async () => { voices = await ask({ op: 'voices' }); heard.dispatchEvent(new Event('voiceschanged')); };
  window.__loadVoices();
})();
