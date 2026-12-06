// Esc on a computer closes the topmost open menu / panel / card, one layer per press
// (James 2026-12-06: 「ECS是關閉最上層選單或介面 一次一層」).
//
// The game has dozens of panels built by different modules, each with its own close button,
// so instead of a registry every module must remember, a "layer" is found from the page:
// any visible fixed-position box that holds a visible close button (關閉 / 取消 / ✕ / 返回 …).
// The highest one on screen (z-index, then later in the page) is closed by pressing that
// button, so whatever a module does on close (saving, sounds, putting the cat back) still runs.
// The cards drawn over a .ui-scrim close like a tap on the scrim when they have no button.
// Small pop-ups with no close button (視野, the picks under the menu tiles, buy / confirm cards)
// close by taking away their `show` class, the same as tapping somewhere else does.
// Cards the player must answer (the start card's district choice) have no close button and
// are left alone.

// what a close button says, best first (a card with both 上一步 and 關閉 goes back one step)
const WORDS = ['✕', '×', '上一步', '返回', '關閉', '取消', '算了', '離開', '收起', '不用了', '先不要', '晚點再說', '稍後'];
const CLOSE_ID = /(^|-)(close|cancel|back|x)$/;
// pop-ups that close by losing `show` (no button of their own)
const SOFT = '.view-pop.show, .work-pick.show, .buy-card.show, .bigmap-pick.show';
// 布置 / 施工: Esc leaves the mode with its own 完成 button, after every card on top is closed
const EDIT_DONE = '#edit-done';

const shown = (el) => {
  if (!el || !el.getClientRects().length) return false;
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
  }
  return !el.disabled;
};
const layerOf = (el) => {
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return n;
  return null;
};
const rankOf = (btn) => {
  // (the cards made in code mark their close button data-x, an alert's 取消 data-no)
  if (btn.hasAttribute('data-x') || btn.hasAttribute('data-no')) return 0;
  const t = btn.textContent.trim();
  const w = WORDS.indexOf(t);
  if (w >= 0) return w;
  if (CLOSE_ID.test(btn.id || '')) return WORDS.length;
  const lbl = btn.getAttribute('aria-label') || '';
  if (/關閉|close/i.test(lbl)) return WORDS.length;
  return -1;
};
// (a pick inside the menu takes the menu's height, and then wins as the box inside it)
const zOf = (el) => {
  for (let n = el; n && n !== document.body; n = n.parentElement) { const z = parseInt(getComputedStyle(n).zIndex, 10); if (Number.isFinite(z)) return z; }
  return 0;
};

// every open layer: { el, close() }
function layers() {
  const out = new Map();
  for (const btn of document.querySelectorAll('button')) {
    const r = rankOf(btn);
    if (r < 0) continue;
    const el = layerOf(btn);
    if (!el || !shown(btn)) continue;
    const had = out.get(el);
    if (!had || r < had.r) out.set(el, { el, r, close: () => btn.click() });
  }
  for (const el of document.querySelectorAll(SOFT)) {
    if (out.has(el) || !shown(el)) continue;
    out.set(el, { el, close: () => el.classList.remove('show') });
  }
  // a card over a .ui-scrim with no close button of its own: tap the scrim, as a finger
  // outside the card would (cards that must be answered ignore that tap, so Esc does too)
  for (const sc of document.querySelectorAll('.ui-scrim')) {
    const el = sc.nextElementSibling;
    if (!el || out.has(el) || !shown(sc)) continue;
    out.set(el, { el, close: () => sc.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })) });
  }
  return [...out.values()];
}

function top() {
  let best = null;
  for (const L of layers()) {
    if (!best) { best = L; continue; }
    const a = zOf(L.el);
    const b = zOf(best.el);
    // (same height: the later one in the page is drawn on top; a box inside another wins)
    if (a > b || (a === b && best.el.compareDocumentPosition(L.el) & (Node.DOCUMENT_POSITION_FOLLOWING | Node.DOCUMENT_POSITION_CONTAINED_BY))) best = L;
  }
  return best;
}

// true while any panel is open: F / E then don't reach the cat behind it
export function layerOpen() { return !!top(); }

// close one layer; false when nothing was open
export function closeTop() {
  const L = top();
  if (L) { L.close(); return true; }
  const done = document.querySelector(EDIT_DONE);
  if (done && shown(done)) { done.click(); return true; }
  return false;
}

// for scripted tests: window.__esc.top() / .layers()
window.__esc = { top: () => top(), layers: () => layers(), closeTop };
