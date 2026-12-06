import { ui } from './uiscale.js';
// "Got something" (James 2026-12-04): whatever the cat gets — 小魚乾, things picked up, bought,
// harvested, gifted, building materials — pops up in the middle of the screen as its picture (or
// name) × how many, holds a moment, then glides along a gentle arc into the backpack at the top
// left (小魚乾 go into the 🐟 counter instead), which gives a little bounce as it lands.
//
// It watches the save rather than every place that hands things out, so nothing is missed: every
// time the save changes (and every half second as a safety net) the counts are compared with the
// last look and anything that went up flies in.
import { EASE } from './ui.js';

export function createGains({ save, bagEl, fishEl, iconByName, matName }) {
  const layer = document.createElement('div');
  layer.className = 'gain-layer';
  document.body.appendChild(layer);
  const count = () => {
    const d = save.data;
    const m = new Map();
    m.set('🐟', d.fish || 0);
    for (const [k, n] of Object.entries(d.bag || {})) m.set(`b:${k}`, n || 0);
    for (const [k, n] of Object.entries(d.mats || {})) m.set(`m:${k}`, n || 0);
    return m;
  };
  let last = count();
  let queue = [];
  let playing = 0;
  let pending = 0;
  const slots = [false, false, false];
  function look() {
    pending = 0;
    const now = count();
    const got = [];
    for (const [k, n] of now) {
      const d = n - (last.get(k) || 0);
      if (d > 0) got.push([k, d]);
    }
    last = now;
    // a whole save swapped in (cloud, restore) is not something the cat "got"
    if (got.length > 12) return;
    for (const [k, d] of got) {
      const same = queue.find((q) => q.k === k);
      if (same) same.n += d; else queue.push({ k, n: d });
    }
    pump();
  }
  const soon = () => { if (!pending) pending = setTimeout(look, 80); };
  save.onChange(soon);
  setInterval(look, 500);

  function pump() {
    while (queue.length && playing < 3) {
      const g = queue.shift();
      const delay = playing * 260;
      const slot = [0, 1, 2].find((i) => !slots[i]);
      slots[slot] = true;
      playing++;
      // several at once stack one under another instead of on top of each other
      setTimeout(() => fly(g, slot, () => { slots[slot] = false; playing--; pump(); }), delay);
    }
  }

  function label(k) {
    if (k === '🐟') return { pic: null, emoji: '🐟', name: '小魚乾', target: fishEl };
    const name = k.startsWith('m:') ? matName(k.slice(2)) : k.slice(2);
    return { pic: iconByName(name), emoji: null, name, target: bagEl };
  }

  function fly({ k, n }, slot, done) {
    const { pic, emoji, name, target } = label(k);
    const el = document.createElement('div');
    el.className = 'gain';
    if (pic) { const img = new Image(); img.src = pic; img.alt = ''; el.appendChild(img); }
    else if (emoji) { const s = document.createElement('span'); s.className = 'gain-emoji'; s.textContent = emoji; el.appendChild(s); }
    const t = document.createElement('span');
    t.className = 'gain-text';
    t.textContent = `${pic || emoji ? '' : name} ×${n}`.trim();
    if (pic) t.textContent = `${name} ×${n}`;
    if (emoji) t.textContent = `×${n}`;
    el.appendChild(t);
    layer.appendChild(el);
    // the layer is zoomed by the UI size (uiscale.js): work in its own (unzoomed) pixels
    const z = ui();
    const W = innerWidth / z;
    const H = innerHeight / z;
    const r0 = el.getBoundingClientRect();
    const r = { width: r0.width / z, height: r0.height / z };
    const x0 = W / 2 - r.width / 2;
    const y0 = H * 0.38 - r.height / 2 + slot * (r.height + 10);
    const tr0 = (target && target.offsetParent !== null ? target : bagEl).getBoundingClientRect();
    const tr = { left: tr0.left / z, top: tr0.top / z, width: tr0.width / z, height: tr0.height / z };
    const x1 = tr.left + tr.width / 2 - r.width / 2;
    const y1 = tr.top + tr.height / 2 - r.height / 2;
    // a slight arc: the control point sits a little above the straight line, toward the start
    const cx = x0 + (x1 - x0) * 0.35;
    const cy = Math.min(y0, y1) - Math.max(40, Math.abs(y1 - y0) * 0.18);
    const frames = [];
    // in: rise a touch and grow from small, like iOS
    frames.push({ offset: 0, opacity: 0, transform: `translate(${x0}px, ${y0 + 14}px) scale(0.7)` });
    frames.push({ offset: 0.14, opacity: 1, transform: `translate(${x0}px, ${y0}px) scale(1.06)`, easing: EASE });
    frames.push({ offset: 0.2, opacity: 1, transform: `translate(${x0}px, ${y0}px) scale(1)` });
    frames.push({ offset: 0.5, opacity: 1, transform: `translate(${x0}px, ${y0}px) scale(1)` });
    // out: along the quadratic curve, shrinking into the bag, easing in then out
    const STEPS = 14;
    for (let i = 1; i <= STEPS; i++) {
      const lin = i / STEPS;
      const u = lin < 0.5 ? 2 * lin * lin : 1 - (-2 * lin + 2) ** 2 / 2; // ease in-out along the path
      const x = (1 - u) ** 2 * x0 + 2 * (1 - u) * u * cx + u * u * x1;
      const y = (1 - u) ** 2 * y0 + 2 * (1 - u) * u * cy + u * u * y1;
      const s = 1 - 0.75 * u;
      frames.push({ offset: 0.5 + 0.5 * lin, opacity: i === STEPS ? 0 : 1 - 0.3 * u, transform: `translate(${x}px, ${y}px) scale(${s})` });
    }
    const a = el.animate(frames, { duration: 1500, fill: 'forwards' });
    a.onfinish = () => {
      el.remove();
      const tgt = target && target.offsetParent !== null ? target : bagEl;
      tgt.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 420, easing: EASE });
      done();
    };
  }

  return {
    // start over from the current counts (after a load that isn't a "gain")
    rebase() { last = count(); queue = []; },
  };
}
