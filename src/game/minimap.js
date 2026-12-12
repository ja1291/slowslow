import { ui } from './uiscale.js';
// A small north-up map in the corner: streets, the river, parks, landmarks, the commute to 東吳
// (blue), home (orange) and the cat. The whole city is drawn once into an offscreen canvas; each
// frame copies the window around the cat.

const SCALE = 0.16; // offscreen pixels per world unit
const VIEW = 360; // world units shown across the minimap

export function createMinimap(canvas, city, world) {
  const b = city.bounds;
  const W = Math.ceil((b.x1 - b.x0) * SCALE);
  const H = Math.ceil((b.z1 - b.z0) * SCALE);
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const g = off.getContext('2d');
  const X = (x) => (x - b.x0) * SCALE;
  const Z = (z) => (z - b.z0) * SCALE;
  g.fillStyle = '#e6e1d6';
  g.fillRect(0, 0, W, H);
  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  // water and green from the city's own data
  city.waterPolys.forEach((w) => poly(w, '#9cc5d8'));
  city.parkPolys.forEach((p) => poly(p, '#c9dcae'));
  city.landmarks.forEach((l) => !l.open && poly(l.poly, l.area ? '#c9dcae' : '#cdb89a'));
  const lineOf = (pts, w, color) => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.lineWidth = w;
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
  };
  for (const r of city.roads) if (!r.elevated) lineOf(r.pts, Math.max(1.5, r.half * 2 * SCALE), '#ffffff');
  for (const r of city.roads) if (r.elevated) lineOf(r.pts, 1.5, '#b9b4aa');
  // (the blue 往東吳 commute line is no longer drawn: James 2026-12-05 「現在世界大了不需要這個路線顯示」)

  // the cat's own car and scooter (James 2026-12-04): a little badge where each is parked
  let vehicles = [];
  function badge(c, x, y, v, r) {
    c.save();
    c.translate(x, y);
    // 年獸 (James 2026-12-05: 「把年獸的位置放到小地圖中」): a red disc with the 🐲
    if (v.kind === 'nian') {
      r *= 1.35;
      c.fillStyle = '#d8382c';
      c.strokeStyle = '#f4c542';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, r + 1, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.font = `${Math.round(r * 1.3)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('🐲', 0, 1);
      c.restore();
      return;
    }
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#2b2d33';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    const u = r / 7;
    // 釣魚點 (James 2026-12-06 「釣魚點請設計一個釣竿的圖案到大地圖上」): a rod bent by a bite,
    // its red reel, the line dropping to a red-and-white float on a little ripple
    if (v.kind === 'fish') {
      c.lineCap = 'round';
      c.strokeStyle = '#9cc5d8';
      c.lineWidth = 1.2 * u;
      c.beginPath();
      c.ellipse(2.6 * u, 4.1 * u, 2.4 * u, 0.8 * u, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#8a8f98';
      c.lineWidth = 0.6 * u;
      c.beginPath();
      c.moveTo(3.9 * u, -4.4 * u);
      c.lineTo(2.6 * u, 2.2 * u);
      c.stroke();
      c.strokeStyle = '#2b2d33';
      c.lineWidth = 1.3 * u;
      c.beginPath();
      c.moveTo(-4.6 * u, 4.4 * u);
      c.quadraticCurveTo(-1.6 * u, -4.6 * u, 3.9 * u, -4.4 * u);
      c.stroke();
      c.fillStyle = '#d8432f';
      c.lineWidth = 0.8 * u;
      c.beginPath();
      c.arc(-3.3 * u, 1.9 * u, 1.3 * u, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#e0533a';
      c.beginPath();
      c.ellipse(2.6 * u, 2.6 * u, 0.9 * u, 1.3 * u, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(2.6 * u, 2.6 * u, 0.9 * u, 1.3 * u, 0, 0, Math.PI);
      c.fill();
      c.lineWidth = 0.5 * u;
      c.beginPath();
      c.ellipse(2.6 * u, 2.6 * u, 0.9 * u, 1.3 * u, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      return;
    }
    c.fillStyle = v.color;
    c.strokeStyle = '#2b2d33';
    c.lineWidth = 1;
    if (v.kind === 'car') {
      // a little hatchback, side on
      c.beginPath();
      c.roundRect(-5 * u, -1.5 * u, 10 * u, 3.6 * u, 1.2 * u);
      c.roundRect(-2.8 * u, -4 * u, 5.2 * u, 3 * u, 1.2 * u);
      c.fill();
      c.stroke();
    } else {
      // a scooter: deck, seat, the front column
      c.beginPath();
      c.roundRect(-4.5 * u, -0.5 * u, 8 * u, 2.2 * u, 1 * u);
      c.roundRect(-4 * u, -2.6 * u, 3.6 * u, 1.6 * u, 0.8 * u);
      c.roundRect(2.4 * u, -4.4 * u, 1.4 * u, 4.6 * u, 0.6 * u);
      c.fill();
      c.stroke();
    }
    c.fillStyle = '#2b2d33';
    for (const wx of v.kind === 'car' ? [-3, 3] : [-3.2, 3.2]) { c.beginPath(); c.arc(wx * u, 2.4 * u, 1.3 * u, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }
  // 捷運線 (James 2026-12-12「小地圖上的捷運線」): the stretches that run, in each line's colour, drawn
  // into the city picture as they open (they only ever get more), the stops as white dots
  let mrtFn = null;
  let mrtKey = null;
  let mrtT = 0;
  const mrtDone = new Set();
  function mrtInto(c, tx, tz, wide, dot) {
    const v = mrtFn?.();
    if (!v) return;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const pass of [0, 1]) {
      for (const l of v.lines) {
        c.beginPath();
        l.pts.forEach(([x, z], i) => (i ? c.lineTo(tx(x), tz(z)) : c.moveTo(tx(x), tz(z))));
        c.lineWidth = pass ? wide : wide + Math.max(1, wide * 0.7);
        c.strokeStyle = pass ? l.color : 'rgba(255,255,255,0.85)';
        c.stroke();
      }
    }
    for (const s of v.stops) {
      c.beginPath();
      c.arc(tx(s.x), tz(s.z), dot, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
      c.lineWidth = Math.max(1, dot * 0.45);
      c.strokeStyle = s.colors.length > 1 ? '#2b2d33' : s.colors[0] || '#2b2d33';
      c.stroke();
    }
  }
  function mrtCheck(dt) {
    mrtT -= dt;
    if (!mrtFn || mrtT > 0) return;
    mrtT = 1;
    const v = mrtFn();
    if (!v || v.key === mrtKey) return;
    mrtKey = v.key;
    const fresh = v.lines.filter((l) => !mrtDone.has(l.key));
    if (!fresh.length) return;
    fresh.forEach((l) => mrtDone.add(l.key));
    mrtInto(g, X, Z, 1.3, 1.6);
  }
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const home = world.carSpot.pos;
  let path = null;
  let lastT = performance.now();
  function update(pos, heading, indoors) {
    canvas.parentElement.classList.toggle('hide', indoors);
    if (indoors) return;
    const nowT = performance.now();
    try { mrtCheck((nowT - lastT) / 1000); } catch { mrtFn = null; } // (never stop the map for it)
    lastT = nowT;
    const s = size / (VIEW * SCALE);
    ctx.save();
    ctx.fillStyle = '#e6e1d6';
    ctx.fillRect(0, 0, size, size);
    ctx.setTransform(s, 0, 0, s, size / 2 - X(pos.x) * s, size / 2 - Z(pos.z) * s);
    ctx.drawImage(off, 0, 0);
    if (path) {
      // the self-driving route, in orange
      ctx.beginPath();
      path.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
      ctx.lineWidth = 3.5 / s;
      ctx.strokeStyle = '#f08a3c';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
    // home
    const hx = size / 2 + (home.x - pos.x) * SCALE * s;
    const hz = size / 2 + (home.z - pos.z) * SCALE * s;
    const clamp = (v) => Math.max(6, Math.min(size - 6, v));
    ctx.fillStyle = '#f08a5d';
    ctx.beginPath();
    ctx.arc(clamp(hx), clamp(hz), 4, 0, Math.PI * 2);
    ctx.fill();
    // the car and the scooter (pinned to the edge, pointing the way, when out of view)
    for (const v of vehicles) {
      const vx = size / 2 + (v.x - pos.x) * SCALE * s;
      const vz = size / 2 + (v.z - pos.z) * SCALE * s;
      const inView = vx > 9 && vx < size - 9 && vz > 9 && vz < size - 9;
      badge(ctx, inView ? vx : Math.max(9, Math.min(size - 9, vx)), inView ? vz : Math.max(9, Math.min(size - 9, vz)), v, inView ? 8 : 6.5);
    }
    // the cat, pointing where it faces
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#2b2d33';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // ---- the big map: tap the minimap; drag to pan, pinch / wheel / buttons to zoom ----
  const big = document.getElementById('bigmap');
  const bc = document.getElementById('bigmap-canvas');
  const bx = bc.getContext('2d');
  let view = { x: 0, z: 0, span: 900 }; // centre (world) and world units across the short side
  let me = { x: 0, z: 0, h: 0 };
  // names only for places the cat can do something at (James 2026-12-04): shops, home, work,
  // and parks with a seed packet lying in them today. The list comes from the game.
  let placesFn = () => [];
  // 釣魚點 (James 2026-12-06): [{ name, x, z }] from main (fishing.js + civic.js)
  let fishFn = () => [];
  const FISH_BADGE = { kind: 'fish' };
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = bc.clientWidth;
    const h = bc.clientHeight;
    if (bc.width !== Math.round(w * dpr)) { bc.width = Math.round(w * dpr); bc.height = Math.round(h * dpr); }
    const k = Math.min(w, h) / view.span; // css px per world unit
    const sx = (x) => w / 2 + (x - view.x) * k;
    const sz = (z) => h / 2 + (z - view.z) * k;
    bx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bx.fillStyle = '#e6e1d6';
    bx.fillRect(0, 0, w, h);
    // vector drawing, so it stays sharp at any zoom
    const path = (pts) => {
      bx.beginPath();
      pts.forEach(([x, z], i) => (i ? bx.lineTo(sx(x), sz(z)) : bx.moveTo(sx(x), sz(z))));
    };
    const fillPoly = (pts, c) => { path(pts); bx.closePath(); bx.fillStyle = c; bx.fill(); };
    city.waterPolys.forEach((p) => fillPoly(p, '#9cc5d8'));
    city.parkPolys.forEach((p) => fillPoly(p, '#c9dcae'));
    city.landmarks.forEach((l) => !l.open && fillPoly(l.poly, l.area ? '#c9dcae' : '#cdb89a'));
    bx.lineCap = 'round';
    bx.lineJoin = 'round';
    const x0 = view.x - w / 2 / k - 50;
    const x1 = view.x + w / 2 / k + 50;
    const z0 = view.z - h / 2 / k - 50;
    const z1 = view.z + h / 2 / k + 50;
    for (const r of city.roads) {
      if (!r.bb) {
        const xs = r.pts.map((p) => p[0]);
        const zs = r.pts.map((p) => p[1]);
        r.bb = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      }
      if (r.bb[1] < x0 || r.bb[0] > x1 || r.bb[3] < z0 || r.bb[2] > z1) continue;
      path(r.pts);
      bx.lineWidth = Math.max(1, r.half * 2 * k);
      bx.strokeStyle = r.elevated ? '#c4bfb5' : '#ffffff';
      bx.stroke();
    }
    try { mrtInto(bx, sx, sz, Math.max(3, Math.min(7, 7 * k)), view.span > 2600 ? 3 : 4.5); } catch { /* (the map without them) */ }
    if (autoPath) {
      path(autoPath.map((p) => [p.x, p.z]));
      bx.lineWidth = Math.max(3, 4 * k);
      bx.strokeStyle = 'rgba(240,138,60,0.95)';
      bx.stroke();
    }
    // landmark names
    bx.font = '600 12px "Noto Sans TC", "PingFang TC", sans-serif';
    bx.textAlign = 'center';
    // big places first; a name that would overlap one already drawn waits for a closer zoom
    const drawn = [];
    for (const l of placesFn().slice().sort((p, q) => (q.major ? 1 : 0) - (p.major ? 1 : 0))) {
      const x = sx(l.x);
      const y = sz(l.z);
      if (x < -60 || x > w + 60 || y < -20 || y > h + 20) continue;
      if (view.span > 2600 && !l.major) continue;
      bx.fillStyle = l.kind === 'park' ? '#6f9a55' : l.kind === 'work' ? '#3f86d8' : l.kind === 'food' ? '#e08a2a' : '#c0504d';
      bx.beginPath();
      bx.arc(x, y + 6, 3.5, 0, Math.PI * 2);
      bx.fill();
      const tw = bx.measureText(l.name).width;
      const box = [x - tw / 2 - 2, y - 12, x + tw / 2 + 2, y + 2];
      if (drawn.some((d) => box[0] < d[2] && box[2] > d[0] && box[1] < d[3] && box[3] > d[1])) continue;
      drawn.push(box);
      bx.lineWidth = 3;
      bx.strokeStyle = 'rgba(255,253,248,0.9)';
      bx.strokeText(l.name, x, y);
      bx.fillStyle = '#4a3f33';
      bx.fillText(l.name, x, y);
    }
    // 釣魚點: every rod the cat can use right now (found riverbank spots, built decks)
    const fishK = view.span <= 1400;
    for (const f of fishFn()) {
      const x = sx(f.x);
      const y = sz(f.z);
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
      badge(bx, x, y, FISH_BADGE, fishK ? 12 : 9);
      if (!fishK) continue;
      bx.font = '600 11px "Noto Sans TC", "PingFang TC", sans-serif';
      bx.lineWidth = 3;
      bx.strokeStyle = 'rgba(255,253,248,0.9)';
      bx.strokeText('釣魚', x, y + 25);
      bx.fillStyle = '#2f6f96';
      bx.fillText('釣魚', x, y + 25);
    }
    // home, the car and the scooter, and me
    bx.fillStyle = '#f08a5d';
    bx.beginPath();
    bx.arc(sx(home.x), sz(home.z), 6, 0, Math.PI * 2);
    bx.fill();
    bx.font = '600 11px "Noto Sans TC", "PingFang TC", sans-serif';
    for (const v of vehicles) {
      badge(bx, sx(v.x), sz(v.z), v, 12);
      bx.lineWidth = 3;
      bx.strokeStyle = 'rgba(255,253,248,0.9)';
      bx.strokeText(v.label, sx(v.x), sz(v.z) + 25);
      bx.fillStyle = '#2b2d33';
      bx.fillText(v.label, sx(v.x), sz(v.z) + 25);
    }
    bx.save();
    bx.translate(sx(me.x), sz(me.z));
    bx.rotate(-me.h + Math.PI);
    bx.fillStyle = '#2b2d33';
    bx.beginPath();
    bx.moveTo(0, -9);
    bx.lineTo(6.5, 7);
    bx.lineTo(-6.5, 7);
    bx.closePath();
    bx.fill();
    bx.restore();
    // the 年獸 once more, on top of every label, a bit bigger
    for (const v of vehicles) if (v.kind === 'nian') badge(bx, sx(v.x), sz(v.z), v, 15);
  }
  const zoomBy = (f) => { view.span = Math.max(150, Math.min(6000, view.span * f)); draw(); };
  document.getElementById('minimap-btn').onclick = () => {
    view = { x: me.x, z: me.z, span: 900 };
    big.classList.add('show');
    draw();
  };
  document.getElementById('bigmap-close').onclick = () => { big.classList.remove('show'); document.getElementById('bigmap-pick').classList.remove('show'); };
  document.getElementById('bigmap-in').onclick = () => zoomBy(0.6);
  document.getElementById('bigmap-out').onclick = () => zoomBy(1 / 0.6);
  document.getElementById('bigmap-me').onclick = () => { view.x = me.x; view.z = me.z; draw(); };
  // jump the big map to where the car / scooter is
  const findBtn = (id, kind, label) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.onclick = () => {
      const v = vehicles.find((q) => q.kind === kind);
      if (!v) { b.textContent = `${label}（騎著）`; setTimeout(() => { b.textContent = label; }, 1500); return; }
      view.x = v.x;
      view.z = v.z;
      view.span = Math.min(view.span, 900);
      draw();
    };
  };
  findBtn('bigmap-car', 'car', '找車');
  findBtn('bigmap-moto', 'moto', '找機車');
  // 趕年獸 (James 2026-12-05: 「我在大地圖沒看到年獸」): a button that jumps the big map to it,
  // shown only while it's out
  const nianBtn = document.getElementById('bigmap-nian');
  if (nianBtn) nianBtn.onclick = () => {
    const v = vehicles.find((q) => q.kind === 'nian');
    if (!v) return;
    view.x = v.x;
    view.z = v.z;
    view.span = Math.min(view.span, 500);
    draw();
  };
  bc.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  const pts = new Map();
  let pinch = 0;
  // a tap (not a drag) picks somewhere to go (James 2026-12-04): every named place close to the
  // finger is offered, plus the spot itself
  let tap = null;
  let onPick = null;
  const pickBox = document.getElementById('bigmap-pick');
  bc.addEventListener('pointerdown', (e) => {
    bc.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    tap = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 } : null;
  });
  bc.addEventListener('pointermove', (e) => {
    const prev = pts.get(e.pointerId);
    if (!prev) return;
    const cur = [e.clientX, e.clientY];
    pts.set(e.pointerId, cur);
    if (tap) tap.moved = Math.max(tap.moved, Math.hypot(cur[0] - tap.x, cur[1] - tap.y));
    const k = Math.min(bc.clientWidth, bc.clientHeight) / view.span;
    if (pts.size === 1) {
      view.x -= (cur[0] - prev[0]) / k;
      view.z -= (cur[1] - prev[1]) / k;
      draw();
    } else if (pts.size === 2) {
      const [a, c] = [...pts.values()];
      const d = Math.hypot(a[0] - c[0], a[1] - c[1]);
      if (pinch) zoomBy(pinch / d);
      pinch = d;
    }
  });
  function choose(cx, cy) {
    const r = bc.getBoundingClientRect();
    const w = bc.clientWidth;
    const h = bc.clientHeight;
    const k = Math.min(w, h) / view.span;
    const px = cx - r.left;
    const py = cy - r.top;
    const wx = view.x + (px - w / 2) / k;
    const wz = view.z + (py - h / 2) / k;
    const near = [...placesFn(), ...fishFn().map((f) => ({ ...f, name: `釣魚點：${f.name}` }))]
      .map((p) => ({ ...p, d: Math.hypot((p.x - view.x) * k + w / 2 - px, (p.z - view.z) * k + h / 2 - py) }))
      .filter((p) => p.d < 50)
      .sort((a, b) => a.d - b.d);
    const seen = new Set();
    const list = near.filter((p) => (seen.has(p.name) ? false : seen.add(p.name))).slice(0, 8);
    pickBox.innerHTML = `<p>${list.length ? '請選擇要前往的地方' : '要去這裡嗎？'}</p>${list.map((p, i) => `<button class="chip buy" data-i="${i}">${p.name}</button>`).join('')}<button class="chip" data-i="spot">${list.length ? '就去我點的位置' : '前往這個位置'}</button><button class="chip" data-i="x">取消</button>`;
    // the pick box is zoomed by the UI size (uiscale.js); the map canvas is not
    const z = ui();
    pickBox.style.left = `${Math.min(w / z - 230, Math.max(8, px / z - 110))}px`;
    pickBox.style.top = `${Math.max(8, Math.min(h / z - 60 - (list.length + 2) * 40, Math.max(60, py / z + 14)))}px`;
    pickBox.classList.add('show');
    // a marker where the finger went
    draw();
    bx.save();
    bx.strokeStyle = '#e0533a';
    bx.lineWidth = 3;
    bx.beginPath();
    bx.arc(px, py, 10, 0, Math.PI * 2);
    bx.stroke();
    bx.restore();
    pickBox.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        pickBox.classList.remove('show');
        const i = b.dataset.i;
        if (i === 'x') { draw(); return; }
        const dest = i === 'spot' ? { name: '地圖上的點', x: wx, z: wz } : { name: list[+i].name.replace(/^🏠 |^售 | 🌱$/g, ''), x: list[+i].x, z: list[+i].z };
        big.classList.remove('show');
        onPick?.(dest);
      };
    });
  }
  // ---- 我的最愛 (James 2026-12-04): a heart on the map opens the list; + adds any of the
  // places the map knows (so new shops, stalls, houses show up there by themselves), − removes ----
  let favStore = null;
  const favBox = document.getElementById('bigmap-pick');
  const clean = (n) => n.replace(/^🏠 |^售 | 🌱$/g, '');
  function placeNow(f) {
    // the place as the map has it now (it may have moved or been renamed); else where it was
    const all = placesFn();
    return all.find((p) => clean(p.name) === f.name) || f;
  }
  function openFavs(mode = 'list') {
    if (!favStore) return;
    const favs = favStore.list();
    const w = bc.clientWidth;
    favBox.style.left = `${Math.max(8, w / ui() - 260)}px`;
    favBox.style.top = '60px';
    let html = '';
    if (mode === 'add') {
      const have = new Set(favs.map((f) => f.name));
      const all = [];
      const seen = new Set();
      for (const p of placesFn()) { const n = clean(p.name); if (!seen.has(n)) { seen.add(n); all.push({ ...p, name: n }); } }
      const left = all.filter((p) => !have.has(p.name));
      html = `<p>＋ 加入我的最愛</p><div class="fav-scroll">${left.length ? left.map((p, i) => `<button class="chip" data-add="${i}">${p.name}</button>`).join('') : '<small>地圖上的地點都加過了</small>'}</div><button class="chip" data-back>返回</button>`;
      favBox.innerHTML = html;
      favBox.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => { const p = left[+b.dataset.add]; favStore.add({ name: p.name, x: p.x, z: p.z }); openFavs('add'); }; });
    } else {
      html = `<p>❤️ 我的最愛</p><div class="fav-scroll">${favs.length ? favs.map((f, i) => `<div class="fav-row"><button class="chip buy" data-go="${i}">${f.name}</button>${mode === 'remove' ? `<button class="chip round" data-del="${i}">－</button>` : ''}</div>`).join('') : '<small>還沒有最愛的地點，按＋加進來。</small>'}</div><div class="fav-tools"><button class="chip round" data-plus>＋</button><button class="chip round ${mode === 'remove' ? 'on' : ''}" data-minus>－</button><button class="chip" data-x>關閉</button></div>`;
      favBox.innerHTML = html;
      favBox.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { const f = placeNow(favs[+b.dataset.go]); favBox.classList.remove('show'); big.classList.remove('show'); onPick?.({ name: clean(f.name), x: f.x, z: f.z }); }; });
      favBox.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => { favStore.remove(favs[+b.dataset.del].name); openFavs('remove'); }; });
      favBox.querySelector('[data-plus]').onclick = () => openFavs('add');
      favBox.querySelector('[data-minus]').onclick = () => openFavs(mode === 'remove' ? 'list' : 'remove');
      favBox.querySelector('[data-x]').onclick = () => favBox.classList.remove('show');
    }
    const back = favBox.querySelector('[data-back]');
    if (back) back.onclick = () => openFavs('list');
    favBox.classList.add('show');
  }
  document.getElementById('bigmap-fav').onclick = () => (favBox.classList.contains('show') && favBox.querySelector('[data-plus]') ? favBox.classList.remove('show') : openFavs('list'));
  const lift = (e) => {
    if (tap && pts.size === 1 && tap.moved < 8 && performance.now() - tap.t < 450) choose(e.clientX, e.clientY);
    tap = null;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = 0;
  };
  bc.addEventListener('pointerup', lift);
  bc.addEventListener('pointercancel', lift);
  window.addEventListener('resize', () => { if (big.classList.contains('show')) draw(); });

  const baseUpdate = update;
  let autoPath = null;
  return {
    update(pos, heading, indoors) {
      me = { x: pos.x, z: pos.z, h: heading };
      baseUpdate(pos, heading, indoors);
    },
    isOpen: () => big.classList.contains('show'),
    setPlaces(f) { placesFn = f; },
    setFishSpots(f) { fishFn = f; },
    setMrt(f) { mrtFn = f; mrtT = 0; },
    // centre the open big map on a point (tests, and anything that wants to show a place)
    focus(x, z, span = view.span) { view = { x, z, span }; if (big.classList.contains('show')) draw(); },
    onPick(f) { onPick = f; },
    setFavs(store) { favStore = store; },
    setPath(p) { path = p; autoPath = p; },
    // [{ kind: 'car' | 'moto', x, z, color, label }]: the ones not being ridden
    setVehicles(list) {
      const moved = list.length !== vehicles.length || list.some((v, i) => Math.hypot(v.x - vehicles[i].x, v.z - vehicles[i].z) > 2);
      vehicles = list;
      if (nianBtn) nianBtn.hidden = !list.some((v) => v.kind === 'nian');
      if (moved && big.classList.contains('show')) draw();
    },
  };
}
