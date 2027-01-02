'use strict';
// 악보의 메트로놈. 기출 타이머처럼 종이 위의 작은 창으로 있고, 누르면 그 자리에서 펼쳐진다.
// 쪽을 넘기거나 필기를 해도 멈추지 않는다. 빠르기와 박자는 자료마다 기억한다(it.met = { bpm, beat }).
const Metro = (() => {
  const MIN = 30, MAX = 260, BEATS = [2, 3, 4, 6];
  /** 두드린 시각들(ms)로 빠르기를 구한다. 2초 넘게 쉬면 처음부터 센다 */
  function tapped(ts) {
    const l = []; for (const t of ts) { if (l.length && t - l.at(-1) > 2000) l.length = 0; l.push(t); }
    const u = l.slice(-6); return u.length < 2 ? null : Math.min(MAX, Math.max(MIN, Math.round(6e4 * (u.length - 1) / (u.at(-1) - u[0]))));
  }
  if (typeof module !== 'undefined') return { tapped };

  let run = null, big = false, taps = [], saveT = 0, place = () => {};
  const box = () => $('#metro'), on = () => V.it?.kind === 'score', m = () => V.it.met ||= { bpm: 80, beat: 4 }, shown = () => on() && !pref.get('metoff', 0);
  const flush = () => { if (saveT) { clearTimeout(saveT); saveT = 0; if (V.it) Store.putItem(V.it); } }, later = () => { clearTimeout(saveT); saveT = setTimeout(flush, 450); };
  const light = k => $$('.mb i', box()).forEach((e, i) => e.classList.toggle('on', i === k));
  function stop() { if (!run) return; clearInterval(run.t); run.ac.close(); run = null; light(-1); face(); }
  function start() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return toast($t('이 기기에서는 소리를 낼 수 없습니다'));
    const ac = new A(); ac.resume?.(); const r = run = { ac, n: 0, next: ac.currentTime + .08 };
    r.t = setInterval(() => {
      if (r.next < ac.currentTime - .3) r.next = ac.currentTime + .05; // 화면이 꺼졌다 켜지면 밀린 소리를 몰아서 내지 않는다
      while (r.next < ac.currentTime + .12) {
        const k = r.n % m().beat, o = ac.createOscillator(), g = ac.createGain(), t = r.next;
        o.frequency.value = k ? 1000 : 1500; g.gain.setValueAtTime(k ? .28 : .5, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .06);
        setTimeout(() => { if (run === r) light(k); }, Math.max(0, t - ac.currentTime) * 1000); r.next += 60 / m().bpm; r.n++;
      }
    }, 25);
    face();
  }
  const play = () => run ? stop() : start();
  function set(v) { m().bpm = clamp(Math.round(v), MIN, MAX); later(); face(); }
  // 숫자와 단추 모양만 고친다. 막대를 끄는 동안 다시 그리지 않게
  function face() {
    const e = box(), b = $('.xp', e); if (e.hidden || !on() || !b) return; const x = m(), r = $('input', e);
    $('.xt', e).textContent = x.bpm; fill(b, icon(run ? 'pause' : 'play')); b.setAttribute('aria-label', run ? $t('메트로놈 멈추기') : $t('메트로놈 시작')); b.title = run ? $t('멈추기') : $t('시작'); if (r && +r.value !== x.bpm) r.value = x.bpm;
  }
  function tap() { taps = [...taps, performance.now()].slice(-8); const v = tapped(taps); if (v) set(v); }
  function draw() {
    const e = box(), show = shown(); $('#bmet').classList.toggle('on', show); e.hidden = !show; e.classList.toggle('big', big); if (!show) return;
    const x = m(), top = h('button', { type: 'button', class: 'pm', 'aria-expanded': big, 'aria-label': big ? $t('메트로놈 작게') : $t('메트로놈 펼치기'), onclick: () => { if (e.dragged) return; big = !big; draw(); } },
      h('span', { class: 'ph1' }, h('b', { class: 'dd' }, $t('{0}박', x.beat)), h('small', {}, $t('메트로놈'))), h('b', { class: 'xt' }), h('span', { class: 'mb' }, Array.from({ length: x.beat }, () => h('i'))));
    const more = big && h('div', { class: 'mset' },
      h('div', { class: 'mrow' }, ibtn($t('1 느리게'), 'minus', () => set(m().bpm - 1)), h('input', { type: 'range', min: MIN, max: MAX, value: x.bpm, 'aria-label': $t('빠르기'), oninput: q => set(+q.target.value) }), ibtn($t('1 빠르게'), 'plus', () => set(m().bpm + 1))),
      segs(BEATS.map(b => [b, $t('{0}박', b)]), x.beat, v => { m().beat = v; if (run) run.n = 0; later(); draw(); }, $t('박자')),
      h('button', { type: 'button', class: 'btn small', onclick: tap }, $t('두드려서 맞추기')));
    fill(e, top, ibtn($t('메트로놈 시작'), 'play', play, 'xp'), more); face(); place();
  }
  /** 위 줄의 단추: 창을 보이거나 치운다. 치우면 소리도 멈춘다 */
  function toggle() { const off = shown(); if (off) stop(); else if (innerWidth <= 1000) Panel.toggle(false); big = false; pref.set('metoff', off ? 1 : 0); draw(); }
  const small = () => { if (big) { big = false; draw(); } };
  function sync() { $('#bmet').hidden = !on(); if (box().hidden === shown()) draw(); }
  const leave = () => { flush(); stop(); big = false; taps = []; box().hidden = true; };
  // 악보를 누르면 펼친 창이 작아진다. 그때 누른 자리에 필기가 남지 않게 한다
  function init() { place = Floats.card(box(), 'metro', '.xp,.mset'); $('#bmet').onclick = toggle; $('#sc').addEventListener('pointerdown', e => { if (big) { small(); e.stopImmediatePropagation(); } }, true); }
  return { init, enter: () => { leave(); draw(); }, leave, sync, small, tapped, get running() { return !!run; } };
})();
if (typeof module !== 'undefined') module.exports = Metro;
