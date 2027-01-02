'use strict';
// 기호판: 수학·과학에서 자주 쓰는 기호를 눌러서 쓰던 자리에 넣는다. 최근에 쓴 것이 맨 앞에 모인다.
const Sym = (() => {
  const SETS = [
    [$t('단위'), 'μL ㎕ mL μg ng mg μM nM mM °C ℃ Å % ‰ ×g rpm bp kb kDa λ ² ³ ⁻¹ ₂ ₃'],
    [$t('수학'), '± × ÷ ⋅ = ≠ ≈ ≡ ∼ < > ≤ ≥ ∝ ∞ ∑ ∏ √ ∫ ∂ Δ ∈ ∩ ∪ ⊂ ∅ ∴ ∵ ∀ ∃'],
    [$t('그리스'), 'α β γ δ ε ζ η θ κ λ μ ν ξ π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Σ Φ Ψ Ω'],
    [$t('화살표'), '→ ← ↑ ↓ ↔ ⇌ ⇒ ⇔ ↗ ↘ ™ ® © § † ‡ — – … ‧ ※ ♂ ♀ ○ ● △ ▲ □ ■ ☆ ★'],
  ].map(([n, s]) => [n, s.split(' ')]);
  const recent = () => pref.get('syms', []);
  let tab = '';
  function put(e, s) {
    if (!e?.isConnected) return; if (document.activeElement !== e) e.focus({ preventScroll: true });
    e.setRangeText(s, e.selectionStart ?? e.value.length, e.selectionEnd ?? e.value.length, 'end'); e.dispatchEvent(new InputEvent('input', { bubbles: true, data: s, inputType: 'insertText' }));
    pref.set('syms', [s, ...recent().filter(x => x !== s)].slice(0, 16));
  }
  /** 글을 쓰는 중에 여는 작은 창. 누르는 동안 글 칸(e)의 커서와 자판을 지키고, 자판에 가리면 쓰는 줄 위로 올린다 */
  function pop(at, box, e) {
    let hit = null; box.addEventListener('mousedown', q => q.preventDefault()); box.addEventListener('touchstart', q => { q.preventDefault(); hit = q.target.closest('button'); }, { passive: false }); box.addEventListener('touchend', q => { q.preventDefault(); const t = q.changedTouches[0]; if (hit && document.elementFromPoint(t.clientX, t.clientY)?.closest('button') === hit) hit.click(); hit = null; }, { passive: false });
    const p = popover(at, box); if (!p) return; const v = window.visualViewport, H = v ? v.offsetTop + v.height : innerHeight, r = p.getBoundingClientRect(), a = (e.closest('.bk') || e).getBoundingClientRect(); if (r.bottom > H - 4) p.style.top = Math.max(8, a.top - r.height - 8) + 'px';
  }
  /** at 옆에 기호판을 연다. 누른 기호는 e(없으면 지금 쓰는 칸)에 들어가고, 창은 이어서 넣을 수 있게 남는다 */
  function open(at, e = document.activeElement) {
    if (!e?.matches?.('textarea,input')) return; const sets = [...(recent().length ? [[$t('최근'), recent()]] : []), ...SETS]; if (!sets.some(s => s[0] === tab)) tab = sets[0][0];
    const box = h('div', { class: 'syms' }), draw = () => fill(box, h('div', { class: 'seg', role: 'group', 'aria-label': $t('기호 묶음') }, sets.map(([n]) => h('button', { type: 'button', 'aria-pressed': n === tab, onclick: () => { tab = n; draw(); } }, n))),
      h('div', { class: 'symg' }, sets.find(s => s[0] === tab)[1].map(s => h('button', { type: 'button', 'aria-label': $t('기호 {0}', s), onclick: () => put(e, s) }, s)))); draw();
    pop(at, box, e);
  }
  return { open, put, pop };
})();
