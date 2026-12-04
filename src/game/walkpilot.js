// Walking somewhere on its own (James 2026-12-04): picked on the big map while on foot. The way
// is planned on the street network (the same planner the car uses), moved over to the pavement
// on the right, then the cat follows it by "pushing the stick" itself, running on the long
// stretches while it has the breath. Touching the stick stops it.

// ---- 抄小路 (James 2026-12-04): on foot the cat isn't tied to the streets. For anywhere within
// reach it plans over the ground itself (A* on a 3-unit grid): through parks, down alleys and
// footpaths, across squares, round buildings and water. Open pavement and parks are the cheap
// ground, the middle of a big road dearer (it still crosses one when that's the short way).
const CELL = 3;
function pip(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export function gridPlan(city, fx, fz, tx, tz, maxCells = 260000, pad = 120) {
  const x0 = Math.min(fx, tx) - pad;
  const z0 = Math.min(fz, tz) - pad;
  const NX = Math.ceil((Math.max(fx, tx) + pad - x0) / CELL);
  const NZ = Math.ceil((Math.max(fz, tz) + pad - z0) / CELL);
  if (NX * NZ > maxCells) return null;
  const state = new Uint8Array(NX * NZ); // 0 unknown, 1 free, 2 blocked
  const costs = new Float32Array(NX * NZ);
  const tmp = [];
  const R = 0.9; // the cat's half-width, roughly
  function look(i, j) {
    const k = j * NX + i;
    if (state[k]) return state[k];
    const x = x0 + (i + 0.5) * CELL;
    const z = z0 + (j + 0.5) * CELL;
    let blocked = city.inWater(x, z) && !city.roadAt(x, z, -0.5); // water, unless there's a bridge
    if (!blocked) {
      for (const s of city.solids.query(x - R, z - R, x + R, z + R, tmp)) {
        if (!s.enabled || s.max.y < 0.6 || s.min.y > 2) continue;
        if (s.poly ? pip(x, z, s.poly) || pip(x + R, z, s.poly) || pip(x - R, z, s.poly) || pip(x, z + R, s.poly) || pip(x, z - R, s.poly) : x > s.min.x - R && x < s.max.x + R && z > s.min.z - R && z < s.max.z + R) { blocked = true; break; }
      }
    }
    state[k] = blocked ? 2 : 1;
    if (!blocked) {
      const seg = city.roadAt(x, z, 0);
      const big = seg && seg.road && (seg.road.kind === 'primary' || seg.road.kind === 'trunk' || seg.road.kind === 'secondary');
      costs[k] = city.inPark?.(x, z) ? 0.85 : big ? 1.6 : seg ? 1.1 : 1.0;
    }
    return state[k];
  }
  const si = Math.floor((fx - x0) / CELL);
  const sj = Math.floor((fz - z0) / CELL);
  const ti = Math.floor((tx - x0) / CELL);
  const tj = Math.floor((tz - z0) / CELL);
  // the goal or the start in something solid (a door step, a counter): accept the nearest free cell
  const g = new Float32Array(NX * NZ).fill(Infinity);
  const from = new Int32Array(NX * NZ).fill(-1);
  const closed = new Uint8Array(NX * NZ);
  const heap = [];
  const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1; const r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const h = (i, j) => Math.hypot(i - ti, j - tj) * 0.85;
  const sk = sj * NX + si;
  g[sk] = 0;
  push(sk, h(si, sj));
  let best = sk;
  let bestH = h(si, sj);
  let n = 0;
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length && n++ < 120000) {
    const [, k] = pop();
    if (closed[k]) continue;
    closed[k] = 1;
    const i = k % NX;
    const j = (k / NX) | 0;
    const hh = h(i, j);
    if (hh < bestH) { bestH = hh; best = k; }
    if (i === ti && j === tj) { best = k; bestH = 0; break; }
    for (const [di, dj, w] of DIRS) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue;
      if (look(ni, nj) === 2 && !(ni === ti && nj === tj)) continue;
      if (di && dj && (look(i + di, j) === 2 || look(i, j + dj) === 2)) continue; // no squeezing past corners
      const nk = nj * NX + ni;
      const c = g[k] + w * (costs[nk] || 1);
      if (c < g[nk]) { g[nk] = c; from[nk] = k; push(nk, c + h(ni, nj)); }
    }
  }
  gridPlan.last = { n, bestH, NX, NZ, startBlocked: look(si, sj) === 2 };
  if (bestH > 4) return null; // couldn't get there
  const cells = [];
  for (let k = best; k >= 0; k = from[k]) cells.push(k);
  cells.reverse();
  const pts = cells.map((k) => ({ x: x0 + ((k % NX) + 0.5) * CELL, z: z0 + (((k / NX) | 0) + 0.5) * CELL }));
  // pull the string: keep only the corners
  const clear = (a, b) => {
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    for (let t = CELL; t < L; t += CELL * 0.6) {
      const x = a.x + ((b.x - a.x) * t) / L;
      const z = a.z + ((b.z - a.z) * t) / L;
      const i = Math.floor((x - x0) / CELL);
      const j = Math.floor((z - z0) / CELL);
      if (look(i, j) === 2 || costs[j * NX + i] > 1.5) return false;
    }
    return true;
  };
  const out = [pts[0]];
  let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !clear(pts[a], pts[b])) b--;
    out.push(pts[b]);
    a = b;
  }
  out.push({ x: tx, z: tz });
  return out;
}

export function createWalkPilot({ planner, city }) {
  let route = null;
  let idx = 0;
  let dest = null;
  let stuckT = 0;
  let lastD = Infinity;
  let shortcut = false;
  const hooks = { onArrive: null, onFail: null };

  function start(d, from, heading) {
    // close enough to work out on foot: the shortcut way
    if (city && Math.hypot(d.x - from.x, d.z - from.z) < 1400) {
      // a tight box first; if the way round (a bridge, a gap in a wall) is further out, a wider one
      const g = gridPlan(city, from.x, from.z, d.x, d.z) || gridPlan(city, from.x, from.z, d.x, d.z, 320000, 420);
      if (g && g.length >= 2) { route = g; idx = 0; dest = d; stuckT = 0; lastD = Infinity; shortcut = true; return true; }
    }
    shortcut = false;
    const plan = planner.plan(from.x, from.z, heading, d.x, d.z, true);
    if (!plan || plan.pts.length < 2) {
      // no street to follow (very close, or off the map): straight there
      if (Math.hypot(d.x - from.x, d.z - from.z) < 120) { route = [{ x: d.x, z: d.z }]; idx = 0; dest = d; return true; }
      hooks.onFail?.(d);
      return false;
    }
    // the car's lane points, shifted over to the pavement on the right-hand side
    const pts = plan.pts;
    route = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let fx = b.x - a.x;
      let fz = b.z - a.z;
      const L = Math.hypot(fx, fz) || 1;
      fx /= L;
      fz /= L;
      const side = p.off ? 0 : Math.max(2, (p.r?.half || 6) * 0.45 + 1.5);
      return { x: p.x + fz * side, z: p.z - fx * side };
    });
    route.push({ x: d.x, z: d.z });
    idx = 0;
    dest = d;
    stuckT = 0;
    lastD = Infinity;
    return true;
  }
  function stop() { route = null; dest = null; }

  // the stick to push this frame (world space: x east, y = -z), or null when done
  function update(dt, pos) {
    if (!route) return null;
    // skip ahead to the furthest point already close by
    while (idx < route.length - 1 && Math.hypot(route[idx].x - pos.x, route[idx].z - pos.z) < 3) idx++;
    const p = route[idx];
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (idx === route.length - 1 && d < 2.5) {
      const was = dest;
      stop();
      hooks.onArrive?.(was);
      return null;
    }
    // not getting any closer (a wall, a parked car): give up on this point and take the next
    if (d > lastD - 0.02) stuckT += dt; else stuckT = Math.max(0, stuckT - dt);
    lastD = d;
    if (stuckT > 2.5 && idx < route.length - 1) { idx++; stuckT = 0; lastD = Infinity; }
    let left = d;
    for (let i = idx; i < route.length - 1; i++) left += Math.hypot(route[i + 1].x - route[i].x, route[i + 1].z - route[i].z);
    return { x: dx / d, y: -dz / d, run: left > 40, left };
  }
  return {
    start, stop, update, hooks,
    get active() { return !!route; },
    get dest() { return dest; },
    get shortcut() { return shortcut; },
    debugGrid: (fx, fz, tx, tz) => { const r = gridPlan(city, fx, fz, tx, tz); return { ok: !!r, ...gridPlan.last }; },
    path: () => (route ? route.slice(idx) : null),
  };
}
