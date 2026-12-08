import { closestOnSeg, pushCircle } from './collide.js';

// Self-driving for the cat's car and scooter. Pick a destination; it plans a way along the real street
// network (Dijkstra over every street, one-way rules respected), then drives it as fast as the
// curves allow. It does not queue behind anyone: when something is in its lane it swings out and
// goes round: another lane, the oncoming lane, or up on the pavement if that's what it takes
// (James 2026-12-04). It never drives through anything; when every way is blocked it slows and
// waits behind. If the way on is behind it, it turns round (a U-turn, or back-and-forth if there
// isn't room) instead of reversing all the way.

const LANE = 5.2;
const SIDEWALK = 3.2;
const KIND_COST = { trunk: 1, primary: 1, secondary: 1.08, tertiary: 1.25, link: 1.1, local: 1.5 };

class Heap {
  constructor() { this.a = []; }
  push(n, k) {
    const a = this.a;
    a.push([k, n]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

export function createAutopilot({ city, car: firstCar, traffic, people = null }) {
  let car = firstCar; // whichever vehicle is being driven (car or scooter)
  // ---------------------------------------------------------------- the street graph
  // the drivable viaducts are streets too (James 2026-12-06「兩個都處理」: 自動駕駛、叫車也走快速道路):
  // a deck road has samples r.deckS and r.height(s); not the few pieces still too steep to drive
  const steepDeck = (r) => r.deckS.some((q, i) => i > 0 && Math.abs(q.h - r.deckS[i - 1].h) > 0.6 * Math.max(0.5, Math.hypot(q.x - r.deckS[i - 1].x, q.z - r.deckS[i - 1].z)));
  const roads = city.roads.filter((r) => (!r.elevated || (r.deckS && !steepDeck(r))) && r.pts.length > 1);
  const hOf = (r, s) => (r.deckS ? r.height(s) : 0);
  // (the half width a car can use: a deck is narrower than the street it carries)
  const halfOf = (r) => (r.deckS ? Math.min(r.half, r.deckW - 1.2) : r.half);
  for (const r of roads) {
    if (r.cum) continue;
    r.cum = [0];
    for (let i = 1; i < r.pts.length; i++) r.cum.push(r.cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    r.len = r.cum[r.cum.length - 1];
  }
  const pointAt = (r, s) => {
    let i = 1;
    while (i < r.cum.length - 1 && r.cum[i] < s) i++;
    const a = r.pts[i - 1];
    const b = r.pts[i];
    const L = r.cum[i] - r.cum[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (s - r.cum[i - 1]) / L));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  // where a street can be left: its ends, and wherever another street's end touches it
  const stops = new Map(roads.map((r) => [r, [{ s: 0, at: r.pts[0], h: hOf(r, 0) }, { s: r.len, at: r.pts[r.pts.length - 1], h: hOf(r, r.len) }]]));
  const tmp = [];
  // deck pieces by area
  const DG = 40;
  const deckCells = new Map();
  for (const r of roads) {
    if (!r.deckS) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const sg = { road: r, i, ax, az, bx, bz };
      for (let gx = Math.floor((Math.min(ax, bx) - 6) / DG); gx <= Math.floor((Math.max(ax, bx) + 6) / DG); gx++)
        for (let gz = Math.floor((Math.min(az, bz) - 6) / DG); gz <= Math.floor((Math.max(az, bz) + 6) / DG); gz++) {
          const k = gx + ',' + gz;
          if (!deckCells.has(k)) deckCells.set(k, []);
          deckCells.get(k).push(sg);
        }
    }
  }
  const decksAt = (x, z) => deckCells.get(Math.floor(x / DG) + ',' + Math.floor(z / DG)) || [];
  for (const a of roads) {
    for (const [p, ha] of [[a.pts[0], hOf(a, 0)], [a.pts[a.pts.length - 1], hOf(a, a.len)]]) {
      // (onto a viaduct at the same height: a joint, a ramp landing on it partway, a ramp's foot)
      for (const sg of decksAt(p[0], p[1])) {
        const b = sg.road;
        if (b === a) continue;
        const [qx, qz] = closestOnSeg(p[0], p[1], sg.ax, sg.az, sg.bx, sg.bz);
        if (Math.hypot(qx - p[0], qz - p[1]) > b.deckW + 1) continue;
        const s = b.cum[sg.i] + Math.hypot(qx - sg.ax, qz - sg.az);
        const hb = hOf(b, s);
        if (Math.abs(hb - ha) > 1.5) continue;
        // (at street level only right at a ramp's foot, where a car can roll on; the ramp's own
        // end finds the street it starts from below)
        if (ha < 1 && hb > 0.5) continue;
        stops.get(b).push({ s, at: p, h: ha });
      }
      if (ha > 1) continue; // (up in the air: no street to leave it by)
      for (const sg of city.segGrid.query(p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1, tmp)) {
        const b = sg.road;
        if (b === a || !stops.has(b)) continue;
        const [qx, qz] = closestOnSeg(p[0], p[1], sg.ax, sg.az, sg.bx, sg.bz);
        // (James 2026-12-06「為何有些城市建設點無法自動尋路」: a divided road is two one-way lines laid side
        // by side; a street meeting it often ends on the far carriageway, a few metres past the near
        // one, so the near one never had a way on: 新店 could be left but not reached. One-way
        // streets reach a little further, across the median.)
        if (Math.hypot(qx - p[0], qz - p[1]) > b.half + 2.5 + (a.oneway || b.oneway ? 8 : 0)) continue;
        const s = b.cum[sg.i] + Math.hypot(qx - sg.ax, qz - sg.az);
        stops.get(b).push({ s, at: p, h: 0 });
      }
    }
  }
  // nodes are positions (rounded); edges run along a street between neighbouring stops
  const nodeOf = new Map();
  const nodes = [];
  const node = (p, h = 0) => {
    // (a joint up on a viaduct is not the street crossing under it)
    const k = Math.round(p[0] * 0.7) + ',' + Math.round(p[1] * 0.7) + (h > 1 ? '^' + Math.round(h / 6) : '');
    let n = nodeOf.get(k);
    if (n === undefined) {
      n = nodes.length;
      nodes.push({ x: p[0], z: p[1], out: [] });
      nodeOf.set(k, n);
    }
    return n;
  };
  // (James 2026-12-06「有些縫合計畫無法自動尋路」, stuck on 淡水 漁人碼頭: 去任何地方都說找不到路) two stops a
  // metre apart on one street are kept as one, but the dropped one is often where another street
  // ends (a street ending right at this one's end, a few cm off): its node was thrown away with it
  // and that street led nowhere. Joined now: the dropped stop's node gets a short way to the kept one.
  const joins = [];
  for (const r of roads) {
    const list = stops.get(r).sort((u, v) => u.s - v.s);
    const uniq = [];
    for (const st of list) {
      const last = uniq[uniq.length - 1];
      if (!last || st.s - last.s > 1) uniq.push(st);
      else joins.push([r, last, st]);
    }
    r.stops = uniq.map((st) => ({ s: st.s, n: (st.n = node(st.at, st.h)) }));
    const w = r.deckS ? 0.8 : KIND_COST[r.kind] || 1.3; // (the expressway: no lights, quicker)
    for (let i = 0; i < r.stops.length - 1; i++) {
      const A = r.stops[i];
      const B = r.stops[i + 1];
      const cost = (B.s - A.s) * w;
      nodes[A.n].out.push({ to: B.n, cost, r, s0: A.s, s1: B.s });
      if (!r.oneway) nodes[B.n].out.push({ to: A.n, cost, r, s0: B.s, s1: A.s });
      // (James 2026-12-06, 淡水 漁人碼頭: the end of 觀海路 is a one-way loop with no one-way street back
      // out in the map data, so nothing could be planned from there) the wrong way down a one-way
      // street: only used when there's no other way at all (see `plan`)
      else nodes[B.n].out.push({ to: A.n, cost: cost * 3 + 30, r, s0: B.s, s1: A.s, wrong: true });
    }
  }

  for (const [r, kept, st] of joins) {
    const a = kept.n;
    const b = node(st.at, st.h);
    if (a === b) continue;
    nodes[a].out.push({ to: b, cost: 1, r, s0: kept.s, s1: kept.s });
    nodes[b].out.push({ to: a, cost: 1, r, s0: kept.s, s1: kept.s });
  }

  // the big street network (one piece, counting wrong-way streets): little bits of street that touch
  // nothing else (a lane on its own, a park path) are kept out of it
  const piece = new Int32Array(nodes.length).fill(-1);
  {
    const back = nodes.map(() => []);
    nodes.forEach((nd, i) => { for (const e of nd.out) back[e.to].push(i); });
    let best = 0;
    let bestN = -1;
    for (let i = 0; i < nodes.length; i++) {
      if (piece[i] >= 0) continue;
      const q = [i];
      piece[i] = i;
      let n = 0;
      while (q.length) {
        const k = q.pop();
        n++;
        for (const e of nodes[k].out) if (piece[e.to] < 0) { piece[e.to] = i; q.push(e.to); }
        for (const m of back[k]) if (piece[m] < 0) { piece[m] = i; q.push(m); }
      }
      if (n > best) { best = n; bestN = i; }
    }
    for (const r of roads) r.mainNet = !!r.stops && r.stops.some((st) => piece[st.n] === bestN);
  }

  // nearest place on a street to a point (`main`: only on the big street network)
  function snap(x, z, radius = 60, main = false, y = 0) {
    // up on a viaduct: the deck there
    if (y > 0.3) {
      const d = city.deckAt?.(x, z, y, 3, 1);
      if (d && d.r.stops && (!main || d.r.mainNet)) {
        const r = d.r;
        let bd = Infinity;
        let out = null;
        for (let i = 0; i < r.pts.length - 1; i++) {
          const [qx, qz] = closestOnSeg(x, z, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]);
          const dd = Math.hypot(qx - x, qz - z);
          if (dd < bd) { bd = dd; out = { r, s: r.cum[i] + Math.hypot(qx - r.pts[i][0], qz - r.pts[i][1]), x: qx, z: qz, d: dd }; }
        }
        if (out) return out;
      }
    }
    let best = null;
    let bd = Infinity;
    for (const sg of city.segGrid.query(x - radius, z - radius, x + radius, z + radius)) {
      const r = sg.road;
      if (!r.stops) continue;
      if (main && !r.mainNet) continue;
      const [qx, qz] = closestOnSeg(x, z, sg.ax, sg.az, sg.bx, sg.bz);
      const d = Math.hypot(qx - x, qz - z);
      if (d < bd) { bd = d; best = { r, s: r.cum[sg.i] + Math.hypot(qx - sg.ax, qz - sg.az), x: qx, z: qz, d }; }
    }
    return best;
  }

  // ---------------------------------------------------------------- planning
  // streets we got properly stuck on lately: planned round for a while
  const AVOID = 900;
  const avoid = new Map(); // road -> seconds left
  const avoided = (r) => (avoid.get(r) || 0) > 0;
  // the legal way if there is one; failing that, allowed to go the wrong way down one-way streets
  // and when the nearest street at either end is a bit that leads nowhere (or there is none close
  // enough), from / to the nearest street of the big network instead
  function plan(fx, fz, fheading, tx, tz, park = false, fy = 0, ty = 0) {
    return planOnce(fx, fz, fheading, tx, tz, park, false, false, fy, ty) || planOnce(fx, fz, fheading, tx, tz, park, true, false, fy, ty) || planOnce(fx, fz, fheading, tx, tz, park, true, true, fy, ty);
  }
  function planOnce(fx, fz, fheading, tx, tz, park, loose, main = false, fy = 0, ty = 0) {
    const A = (main && snap(fx, fz, 300, true, fy)) || snap(fx, fz, 60, false, fy);
    const B = (main && snap(tx, tz, 300, true, ty)) || snap(tx, tz, 200, false, ty);
    if (!A || !B) return null;
    // virtual start node -> neighbouring stops on its street (direction rules apply)
    const dist = new Map();
    const prev = new Map();
    const heap = new Heap();
    const START = -1;
    const GOAL = -2;
    const startEdges = [];
    const ra = A.r;
    let i = 0;
    while (i < ra.stops.length - 1 && ra.stops[i + 1].s < A.s) i++;
    const ahead = ra.stops[Math.min(i + 1, ra.stops.length - 1)];
    const behind = ra.stops[i];
    // prefer the direction the car already points along
    const [ax, az] = pointAt(ra, Math.max(0, A.s - 2));
    const [bx, bz] = pointAt(ra, Math.min(ra.len, A.s + 2));
    const along = Math.sin(fheading) * (bx - ax) + Math.cos(fheading) * (bz - az) >= 0;
    const w = KIND_COST[ra.kind] || 1.3;
    // a street we just got stuck on: don't go on along it the way we were facing
    const stuckHere = avoided(ra) ? AVOID : 0;
    startEdges.push({ to: ahead.n, cost: (ahead.s - A.s) * w + (along ? stuckHere : 40), r: ra, s0: A.s, s1: ahead.s });
    if (!ra.oneway || loose) startEdges.push({ to: behind.n, cost: (A.s - behind.s) * w * (ra.oneway ? 3 : 1) + (along ? 40 : stuckHere), r: ra, s0: A.s, s1: behind.s });
    // goal: reachable from the stops either side of B on its street
    const rb = B.r;
    let j = 0;
    while (j < rb.stops.length - 1 && rb.stops[j + 1].s < B.s) j++;
    const gBefore = rb.stops[j];
    const gAfter = rb.stops[Math.min(j + 1, rb.stops.length - 1)];
    const goalFrom = new Map();
    goalFrom.set(gBefore.n, { cost: (B.s - gBefore.s) * (KIND_COST[rb.kind] || 1.3), r: rb, s0: gBefore.s, s1: B.s });
    if (!rb.oneway || loose) goalFrom.set(gAfter.n, { cost: (gAfter.s - B.s) * (KIND_COST[rb.kind] || 1.3), r: rb, s0: gAfter.s, s1: B.s });
    // parking at the door on a one-way street (永和's 環河東路二段, James 2026-12-06): just past it, a
    // short way back against the flow beats going all the way round the block, which on two
    // one-way carriageways could go round and round without ever coming back the right way
    else if (park && gAfter.s - B.s < 150) goalFrom.set(gAfter.n, { cost: (gAfter.s - B.s) * (KIND_COST[rb.kind] || 1.3) * 3, r: rb, s0: gAfter.s, s1: B.s });
    // same street, straight there
    if (ra === rb && (B.s >= A.s || !ra.oneway || loose || (park && A.s - B.s < 150))) {
      dist.set(GOAL, Math.abs(B.s - A.s));
      prev.set(GOAL, { from: START, e: { r: ra, s0: A.s, s1: B.s } });
    }
    for (const e of startEdges) {
      if (!dist.has(e.to) || e.cost < dist.get(e.to)) {
        dist.set(e.to, e.cost);
        prev.set(e.to, { from: START, e });
        heap.push(e.to, e.cost);
      }
    }
    // streets with traffic standing on them cost more (so it plans round a jam)
    const jam = new Map();
    for (const v of traffic.vehicles) if (v.road && v.speed < 5) jam.set(v.road, (jam.get(v.road) || 0) + 1);
    while (heap.size) {
      const [d, n] = heap.pop();
      if (d > (dist.get(n) ?? Infinity) + 1e-6) continue;
      if (d >= (dist.get(GOAL) ?? Infinity)) break;
      const g = goalFrom.get(n);
      if (g && d + g.cost < (dist.get(GOAL) ?? Infinity)) {
        dist.set(GOAL, d + g.cost);
        prev.set(GOAL, { from: n, e: g });
      }
      for (const e of nodes[n].out) {
        if (e.wrong && !loose) continue;
        const nd = d + e.cost + (jam.get(e.r) || 0) * 45 + (avoided(e.r) ? AVOID : 0);
        if (nd < (dist.get(e.to) ?? Infinity)) {
          dist.set(e.to, nd);
          prev.set(e.to, { from: n, e });
          heap.push(e.to, nd);
        }
      }
    }
    if (!prev.has(GOAL)) return null;
    // walk back, then lay out the polyline with lane info per point
    const edges = [];
    let cur = GOAL;
    while (cur !== START) {
      const p = prev.get(cur);
      edges.push(p.e);
      cur = p.from;
    }
    edges.reverse();
    const pts = [];
    for (const e of edges) {
      const { r, s0, s1 } = e;
      const dir = s1 >= s0 ? 1 : -1;
      const inner = r.cum.filter((c) => (dir > 0 ? c > s0 && c < s1 : c < s0 && c > s1));
      if (dir < 0) inner.reverse();
      for (const s of [s0, ...inner, s1]) {
        const [x, z] = pointAt(r, s);
        const last = pts[pts.length - 1];
        if (last && Math.hypot(last.x - x, last.z - z) < 0.5) continue;
        pts.push({ x, z, r, dir, sr: s });
      }
    }
    // the last few metres off the street (into the parking spot)
    if (park && !rb.deckS && Math.hypot(tx - B.x, tz - B.z) > 2 && Math.hypot(tx - B.x, tz - B.z) < 40) pts.push({ x: tx, z: tz, r: rb, dir: 1, off: true, sr: B.s });
    // cumulative length
    let L = 0;
    pts.forEach((p, k) => {
      if (k) L += Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z);
      p.s = L;
    });
    return { pts, length: L };
  }

  // ---------------------------------------------------------------- driving
  let route = null;
  let dest = null;
  let idx = 0;
  let lane = 0; // current lateral offset from the street centre line (+ is right)
  let stuckT = 0;
  let slowNear = 0;
  let backUp = 0; // seconds left of backing up during a turn in the road
  let turnSide = 1;
  let waitT = 0;
  let boostK = 0;
  let replanT = 10;
  let deckLeg = false;
  let levelMiss = 0;
  // headway watchdog (James 2026-12-04: boxed in by oncoming traffic, it sat there "self-driving"
  // without getting any closer). Real progress = the distance left going down; when it doesn't for
  // a while it escalates: ask the way clear, plan round the street, turn the blockers round,
  // and as a last resort hop past.
  const prog = { best: Infinity, t: 0, lvl: 0 };
  const crawl = { t: 0, from: Infinity };
  const dbg = {};
  const tmpS = [];
  const hooks = { onArrive: null, onFail: null, onHop: null, onStuck: null };

  function start(d, vehicle = car, again = false) {
    if (route && vehicle !== car) { car.ghostTraffic = false; car.assist = false; car.boost = 1; }
    car = vehicle;
    const p = car.object.position;
    const r = plan(p.x, p.z, car.heading, d.x, d.z, !!d.park, p.y, d.y || 0);
    if (!r) { if (!again) hooks.onFail?.(d); return false; }
    if (!again) { prog.t = 0; prog.lvl = 0; avoid.clear(); }
    crawl.t = 0;
    crawl.from = r.length;
    prog.best = r.length;
    route = r;
    dest = d;
    idx = 0;
    stuckT = 0;
    slowNear = 0;
    backUp = 0;
    car.ghostTraffic = false;
    return true;
  }
  function stop() {
    route = null;
    dest = null;
    car.ghostTraffic = false;
    car.boost = 1;
    car.assist = false;
    boostK = 0;
  }

  function sample(s) {
    const pts = route.pts;
    let k = Math.max(1, idx);
    k = Math.min(k, pts.length - 1);
    while (k < pts.length - 1 && pts[k].s < s) k++;
    const a = pts[k - 1];
    const b = pts[k];
    const L = b.s - a.s || 1;
    const t = Math.min(1, Math.max(0, (s - a.s) / L));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L, p: b, sr: a.r === b.r ? a.sr + (b.sr - a.sr) * t : b.sr };
  }

  const out = { x: 0, y: 0, jump: false, act: false, run: false, zoom: 0 };
  // how wide a vehicle is across a direction (ux, uz): its width when in line, more when slanted
  const across = (v, ux, uz) => { const cs = Math.abs((v.ux || 0) * ux + (v.uz || 0) * uz); return v.wid * cs + v.len * Math.sqrt(Math.max(0, 1 - cs * cs)); };
  const AHEAD_T = [0.4, 0.8, 1.2, 1.6, 2.0, 2.5, 3.0]; // (seconds ahead looked at for traffic crossing our way)
  const aheadPts = AHEAD_T.map(() => ({ x: 0, z: 0, ux: 0, uz: 1 }));
  function update(dt) {
    if (!route) return null;
    const pts = route.pts;
    // already there (the route is a single point, e.g. 騎車上班 while parked at school): arrived
    if (pts.length < 2) {
      const d = dest;
      stop();
      out.x = 0;
      out.y = 0;
      hooks.onArrive?.(d);
      return out;
    }
    const c = car.object.position;
    // where are we along the route? (search forward a little from the last index)
    let best = Infinity;
    let bestK = idx;
    let bestS = pts[idx].s;
    for (let k = Math.max(1, idx); k < Math.min(pts.length, idx + 30); k++) {
      const a = pts[k - 1];
      const b = pts[k];
      const [qx, qz, t] = closestOnSeg(c.x, c.z, a.x, a.z, b.x, b.z);
      const d = Math.hypot(qx - c.x, qz - c.z);
      if (d < best) { best = d; bestK = k - 1; bestS = a.s + (b.s - a.s) * t; }
    }
    idx = bestK;
    const remaining = route.length - bestS;
    const speed = Math.abs(car.speed);

    // ---- lane choice: keep right; swing out round anything in the way ----
    const here = sample(bestS + 4);
    const r = here.p.r;
    const half = halfOf(r);
    // on a viaduct stretch the car may go up onto it; on a street stretch it stays down (see car.js)
    deckLeg = !!r.deckS;
    // on the wrong level for a while (went by a ramp's foot and is driving along under the viaduct,
    // or the other way round): put down on the route where it should be, at its height
    {
      const now = sample(bestS);
      const hWant = hOf(now.p.r, now.sr);
      levelMiss = Math.abs(c.y - hWant) > 3 ? levelMiss + dt : 0;
      if (levelMiss > 1.5) {
        levelMiss = 0;
        const rr = now.p.r;
        const hh = halfOf(rr);
        const k = rr.deckS ? (rr.oneway ? Math.max(0, hh - LANE / 2) : Math.min(hh - 1.6, LANE / 2)) : rr.oneway ? (rr.lanes > 1 ? rr.half - LANE / 2 : 0) : LANE / 2 + 0.6;
        car.place(now.x - now.uz * k, now.z + now.ux * k, Math.atan2(now.ux, now.uz), hWant);
        lane = k;
        hooks.onHop?.();
        return finish(dt, remaining, speed);
      }
    }
    // inner lane on the right (on a two-way street hug the right a little: oncoming traffic is close)
    const keep = here.p.off ? 0 : r.deckS ? (r.oneway ? Math.max(0, half - LANE / 2) : Math.min(half - 1.6, LANE / 2)) : r.oneway ? (r.lanes > 1 ? r.half - LANE / 2 : 0) : LANE / 2 + 0.6;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const myHalf = car.halfW || 2.3;
    const nx = -here.uz;
    const nz = here.ux;
    // anything in the strip from lateral offset `from` to `off` (from the street centre line),
    // between our tail and `reach` ahead? Returns the distance to the nearest, or Infinity.
    const blockedAt = (off, reach, from = off, margin = 0.5, minAhead = -(car.halfL || 4) - 1) => {
      let near = Infinity;
      const crossing = Math.abs(off - from) > 1;
      const test = (x, z, wid, away = 0, y = 0) => {
        if (Math.abs(y - c.y) > 3) return; // (up on the viaduct, or under it)
        const dx = x - c.x;
        const dz = z - c.z;
        const ahead = dx * fx + dz * fz;
        // pulling away from us faster than we're going: not in the way
        if (away > speed - 1 && ahead > 12) return;
        if (ahead < minAhead || ahead > reach) return;
        const lat = (x - here.x) * nx + (z - here.z) * nz;
        const m = wid / 2 + myHalf + margin;
        if (Math.abs(lat - off) < m) { near = Math.min(near, ahead); return; }
        // moving over: whatever sits between our lane and that one, close by, is in the way too
        // (what's in our own lane is the thing we're going round)
        if (crossing && ahead < 14 + speed * 0.5 && Math.abs(lat - from) >= m) {
          if (lat > Math.min(from, off) - m && lat < Math.max(from, off) + m) near = Math.min(near, ahead);
        }
      };
      // (a vehicle standing at a slant across the lane is as wide as its corners reach)
      for (const v of traffic.vehicles) test(v.x, v.z, across(v, here.ux, here.uz), v.speed * (v.ux * fx + v.uz * fz || 0), v.y || 0);
      if (people) for (const p of people.people) test(p.x, p.z, 1.2, 0, p.y || 0);
      return near;
    };
    const reach = 18 + speed * 0.9;
    // the ways round, in order of preference
    // every way round, best first: the other lanes our way, (on a scooter) between the lanes,
    // the oncoming lanes, then up on the pavement either side
    const options = [keep];
    if (!here.p.off && r.deckS) {
      // up on a viaduct: only the other lanes our way, inside the parapets
      for (let k = 1; k < Math.max(1, r.lanes); k++) {
        const off = keep - k * LANE;
        if (off > -half + (car.halfW || 2.3) * 0.8 && (r.oneway || off > 0)) options.push(off);
      }
    } else if (!here.p.off) {
      const ours = [];
      const theirs = [];
      const n = Math.max(1, r.lanes);
      for (let k = 0; k < n; k++) {
        const off = r.half - LANE / 2 - k * LANE; // lane centres from the right edge
        if (Math.abs(off - keep) < 1) continue;
        (r.oneway || off > 0 ? ours : theirs).push(off);
      }
      if (r.oneway && n === 1) theirs.push(keep - LANE); // past the kerb onto the other carriageway
      ours.sort((a, b) => Math.abs(a - keep) - Math.abs(b - keep));
      theirs.sort((a, b) => b - a); // nearest the middle first
      options.push(...ours);
      if (!r.oneway) options.push(0.4); // straddling the centre line (past someone pulled over)
      if (myHalf < 1.5) for (let k = 1; k < n; k++) options.push(r.half - k * LANE); // lane splitting
      options.push(...theirs);
      options.push(r.half + SIDEWALK / 2 + 0.3, -(r.half + SIDEWALK / 2 + 0.3)); // the pavements
    }
    // can the car physically be there (no rail, wall, pillar, river) a little way ahead?
    const probe = { x: 0, z: 0 };
    const clearOf = (off) => {
      for (const d of [5, 11, 18]) {
        const q = sample(Math.min(route.length, bestS + d));
        const x = q.x - q.uz * off;
        const z = q.z + q.ux * off;
        // (up on a viaduct: still on its deck there)
        if (q.p.r.deckS) { if (!city.deckAt?.(x, z, hOf(q.p.r, q.sr), 4, -myHalf * 0.6)) return false; continue; }
        if (city.inWater(x, z) && !city.roadAt(x, z, 0)) return false;
        for (const sd of city.solids.query(x - myHalf, z - myHalf, x + myHalf, z + myHalf, tmpS)) {
          if (!sd.enabled || sd.type || sd.ped || sd.person || sd.max.y < 1) continue;
          probe.x = x;
          probe.z = z;
          if (pushCircle(probe, myHalf * 0.9, sd)) return false;
        }
      }
      return true;
    };
    let want = null;
    dbg.opts = [];
    for (const off of options) {
      if (off !== keep && !clearOf(off)) { dbg.opts.push(off.toFixed(1) + ':wall'); continue; }
      // look further for the oncoming lane: they come at us; and the way across must be clear too
      const far = off < 0 && !r.oneway ? reach * 2 + 20 : reach;
      const bd = blockedAt(off, far, lane);
      dbg.opts.push(off.toFixed(1) + ':' + (bd === Infinity ? '-' : bd.toFixed(0)));
      if (bd === Infinity) { want = off; break; }
    }
    if (want === null) want = keep; // nowhere to go: stay in lane and wait behind
    lane += (want - lane) * (1 - Math.exp(-dt * 3.5));
    // whatever is straight ahead of where we actually are now: don't hit it while moving over
    let gap = blockedAt(lane, 40 + speed, lane, 0.2, (car.halfL || 4) * 0.6);
    // and whatever our nose is actually pointing at (in a turn the route and the bonnet differ)
    for (const v of traffic.vehicles) {
      if (Math.abs((v.y || 0) - c.y) > 3) continue;
      const dx = v.x - c.x;
      const dz = v.z - c.z;
      const ahead = dx * fx + dz * fz;
      if (ahead < (car.halfL || 4) * 0.6 || ahead > 12 + speed) continue;
      const side = dx * fz - dz * fx;
      if (Math.abs(side) < across(v, fx, fz) / 2 + myHalf + 0.3) gap = Math.min(gap, ahead);
    }

    // whatever is about to cross our way (traffic coming out of a side street, turning across, a
    // car changing lanes into ours): where it will be over the next few seconds against where we
    // will be. A meeting counts as something in the way that far ahead, so we slow in time instead
    // of finding out on contact (James 2026-12-08「不要撞到車才停，如果自動尋路前方有車就自動提前閃避
    // 以不撞到為主」)
    {
      // (where we will be at each moment: worked out once, not per vehicle. Our own advance counts
      // as at least a slow roll, so a car held by this keeps being held: no creeping into them)
      const adv = Math.max(speed, 6);
      for (let k = 0; k < AHEAD_T.length; k++) {
        const q = sample(Math.min(route.length, bestS + adv * AHEAD_T[k]));
        const o = aheadPts[k];
        o.x = q.x - q.uz * lane;
        o.z = q.z + q.ux * lane;
        o.ux = q.ux;
        o.uz = q.uz;
      }
      const hl = car.halfL || 4;
      for (const v of traffic.vehicles) {
        if (Math.abs((v.y || 0) - c.y) > 3) continue;
        const dx0 = v.x - c.x;
        const dz0 = v.z - c.z;
        if (dx0 * dx0 + dz0 * dz0 > 90 * 90) continue;
        const vs = v.speed || 0;
        const vux = v.ux || 0;
        const vuz = v.uz || 0;
        for (let k = 0; k < AHEAD_T.length; k++) {
          const t = AHEAD_T[k];
          const d = adv * t;
          if (d > gap) break;
          const o = aheadPts[k];
          const sameWay = vux * o.ux + vuz * o.uz;
          // (oncoming traffic goes by in its own lane; drawn on in a straight line it would cut
          // across ours on a bend, so only the next moment counts for it)
          if (sameWay < -0.8 && t > 1.2) break;
          const rx = v.x + vux * vs * t - o.x;
          const rz = v.z + vuz * vs * t - o.z;
          const al = rx * o.ux + rz * o.uz;
          // (coming up behind us, going our way: theirs to brake for, and they do)
          if (al < -hl && sameWay > 0.5) continue;
          const side = Math.abs(rx * o.uz - rz * o.ux);
          const lenHit = hl + v.len / 2 + 1.5;
          // (in a lane of its own beside ours, either way: the same room as the lane choice gives,
          // never as wide as a lane, so a bus abreast is not a meeting)
          const sideHit = Math.abs(sameWay) > 0.8 ? Math.min(LANE - 0.4, myHalf + v.wid / 2 + 0.2) : myHalf + v.len / 2 + 0.6;
          if (Math.abs(al) < lenHit && side < sideHit) { gap = Math.min(gap, Math.max(0, speed * t)); break; }
        }
      }
    }

    // someone right alongside, closer than a door's width (squeezing past a stopped scooter, an
    // oncoming car brushing by): ease away from them instead of scraping along their side
    // (not while turning round: the lane is measured along the route, the side from the car)
    if (backUp <= 0 && here.ux * fx + here.uz * fz > 0.3) for (const v of traffic.vehicles) {
      if (Math.abs((v.y || 0) - c.y) > 3) continue;
      const ax = v.x - c.x;
      const az = v.z - c.z;
      if (Math.abs(ax * fx + az * fz) > (car.halfL || 4) + v.len / 2) continue;
      const side = ax * fz - az * fx; // (+: on our right)
      const room = Math.abs(side) - (myHalf + v.wid / 2);
      if (room < 0.9) lane -= Math.sign(side || 1) * Math.min(1, 0.9 - room) * 4 * dt;
    }

    // ---- steer at a point ahead on the route, shifted into the chosen lane ----
    const look = 9 + speed * 0.45;
    const tgt = sample(Math.min(route.length, bestS + look));
    const tx = tgt.x - tgt.uz * lane;
    const tz = tgt.z + tgt.ux * lane;
    let dx = tx - c.x;
    let dz = tz - c.z;
    const L = Math.hypot(dx, dz) || 1;
    dx /= L;
    dz /= L;

    // ---- speed: flat out, except for bends ahead, the arrival, and waiting behind ----
    let mag = 1;
    const far = sample(Math.min(route.length, bestS + 14 + speed * 0.9));
    const turn = Math.acos(Math.max(-1, Math.min(1, here.ux * far.ux + here.uz * far.uz)));
    if (turn > 0.45) mag = Math.min(mag, Math.max(0.32, 1 - (turn - 0.45) / 1.3));
    if (remaining < 45) mag = Math.min(mag, Math.max(0.12, remaining / 45));
    if (gap < Infinity) {
      // something right ahead of us: keep a gap (wait behind it, or ease off while swinging out).
      // The speed it may have is what it can still stop from in the room left (it brakes hard, see
      // car.assist), so it never runs up to the car in front before slowing.
      const room = gap - (car.halfL || 4) - 5;
      const top = (car.maxSpeed || 40) * (car.boost || 1);
      mag = room <= 0 ? 0 : Math.min(mag, (room * 1.3) / top, room / 22 + 0.15);
    }
    car.assist = true;

    // ---- turning round: never reverse all the way to something behind us ----
    const wantH = Math.atan2(dx, dz);
    let diff = wantH - car.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (backUp > 0) {
      // back-and-forth: reverse while swinging the nose toward the way we want to go (never into
      // someone behind us)
      backUp -= dt;
      for (const v of traffic.vehicles) {
        if (Math.abs((v.y || 0) - c.y) > 3) continue;
        const bx = v.x - c.x;
        const bz = v.z - c.z;
        const ahead = bx * fx + bz * fz;
        if (ahead > 0 || ahead < -(car.halfL || 4) - 9) continue;
        if (Math.abs(bx * fz - bz * fx) < v.wid / 2 + myHalf + 0.5) backUp = 0;
      }
      if (backUp <= 0) { out.x = 0; out.y = 0; stuckT = 0; return finish(dt, remaining, speed, false, true); }
      const h = car.heading - Math.PI + turnSide * 0.8 + (turnSide ? 0 : 0.0001);
      out.x = Math.sin(h) * 0.7;
      out.y = -Math.cos(h) * 0.7;
      if (backUp <= 0) stuckT = 0;
      return finish(dt, remaining, speed);
    }
    if (Math.abs(diff) > 1.5) {
      // U-turn: roll forward, full lock toward it
      turnSide = Math.sign(diff) || 1;
      const h = car.heading + turnSide * 1.35;
      out.x = Math.sin(h) * 0.6;
      out.y = -Math.cos(h) * 0.6;
      stuckT = speed < 0.8 ? stuckT + dt : Math.max(0, stuckT - dt);
      if (stuckT > 1.2) { backUp = 1.4; stuckT = 0; } // no room: back up, then try again
      return finish(dt, remaining, speed, true);
    }
    // an empty road ahead: put your foot down (up to twice the usual top speed)
    const clear = mag >= 1 && gap === Infinity && Math.abs(lane - want) < 1 && blockedAt(want, 35 + speed * 0.7, lane) === Infinity && turn < 0.35 && remaining > 120;
    boostK += ((clear ? 1 : 0) - boostK) * (1 - Math.exp(-dt * (clear ? 1.6 : 5)));
    // flat out on an empty road: twice the top speed, but never past 80 (the car's boosted speed)
    car.boost = 1 + boostK * Math.max(0, Math.min(1, 80 / (car.maxSpeed || 40) - 1));
    out.x = dx * mag;
    out.y = -dz * mag;
    dbg.mag = mag; dbg.gap = gap; dbg.want = want; dbg.keep = keep; dbg.lane = lane; dbg.diff = diff; dbg.turn = turn; dbg.road = r.name;
    return finish(dt, remaining, speed, false, mag === 0 && gap < Infinity);
  }

  function finish(dt, remaining, speed, turning = false, waiting = false) {
    replanT -= dt;
    if (replanT <= 0 && !turning && backUp <= 0 && remaining > 200) {
      replanT = 10;
      const p = car.object.position;
      const alt = plan(p.x, p.z, car.heading, dest.x, dest.z, !!dest.park, p.y, dest.y || 0);
      if (alt && alt.length < remaining * 1.3 && alt.pts.length > 1) { route = alt; idx = 0; prog.best = Math.min(prog.best, alt.length); }
    }
    for (const [r, t] of avoid) { if (t - dt <= 0) avoid.delete(r); else avoid.set(r, t - dt); }
    if (watchdog(dt, remaining)) return out;
    // ---- arrived? stuck (walls)? ----
    slowNear = remaining < 40 && speed < 6 && !turning && backUp <= 0 && !waiting ? slowNear + dt : 0;
    if (remaining < 4 || (remaining < 10 && speed < 1.5) || slowNear > 2) {
      const d = dest;
      stop();
      out.x = 0;
      out.y = 0;
      hooks.onArrive?.(d);
      return out;
    }
    waitT = waiting ? waitT + dt : 0;
    // nose to nose with someone who is waiting for us: back off a little and let them go
    if (waitT > 3) { waitT = 0; backUp = 1.2; turnSide = 0; return out; }
    if (turning || waiting || backUp > 0) return out;
    stuckT = speed < 1 ? stuckT + dt : 0;
    if (stuckT > 4) {
      // replan from here
      const d = dest;
      stuckT = 0;
      if (!start(d, car, true)) stop();
    }
    return out;
  }

  function watchdog(dt, remaining) {
    // (James 2026-12-06「北投區的地標有自動尋路 但是無法順利抵達」: at the five-way junction by 新北投
    // the car crept a car's length every few seconds through a knot of standing traffic; each
    // little bit of headway started the count below again, so it never got as far as planning
    // round or hopping, and sat there for minutes.) Headway over a longer stretch: less than 25
    // in 10 seconds, anywhere but the last metres, and it goes straight to the hop past the knot.
    crawl.t += dt;
    if (crawl.t >= 10) {
      const made = crawl.from - remaining;
      crawl.t = 0;
      crawl.from = remaining;
      if (made >= 0 && made < 25 && remaining >= 40 && hop()) { prog.best = Infinity; prog.t = 0; prog.lvl = 0; crawl.from = Infinity; return true; }
    }
    if (remaining < prog.best - 8) { prog.best = remaining; prog.t = 0; prog.lvl = 0; return false; }
    if (remaining < 40) return false; // parking up
    // still rolling (working round something at a junction): give it longer
    prog.t += Math.abs(car.speed) > 6 ? dt * 0.5 : dt;
    dbg.stuckT = prog.t;
    dbg.stuckLvl = prog.lvl;
    const p = car.object.position;
    if (prog.lvl === 0 && prog.t > 4) {
      // 1. ask whoever is in front to back off / pull over
      prog.lvl = 1;
      traffic.makeWay?.(p.x, p.z, car.heading, 1);
      hooks.onStuck?.(1);
    } else if (prog.lvl === 1 && prog.t > 8) {
      // 2. oncoming drivers in the way turn round and drive off; we back up a little
      prog.lvl = 2;
      traffic.makeWay?.(p.x, p.z, car.heading, 2);
      backUp = 1.2;
      turnSide = 0;
    } else if (prog.lvl === 2 && prog.t > 13) {
      // 3. this street is no good: plan round it (turning round if the new way is behind us),
      // as long as the way round isn't silly long
      prog.lvl = 3;
      const s0 = route.pts[idx].s;
      const mark = [];
      for (let k = idx; k < route.pts.length && route.pts[k].s < s0 + 80; k++) if (!mark.includes(route.pts[k].r)) mark.push(route.pts[k].r);
      for (const r of mark) avoid.set(r, 90);
      const alt = plan(p.x, p.z, car.heading, dest.x, dest.z, !!dest.park, p.y, dest.y || 0);
      if (alt && alt.pts.length > 1 && alt.length < remaining * 1.25 + 300) {
        route = alt;
        idx = 0;
        prog.best = alt.length;
        hooks.onStuck?.(2);
      } else for (const r of mark) avoid.delete(r);
      traffic.makeWay?.(p.x, p.z, car.heading, 2);
    } else if (prog.lvl === 3 && prog.t > 20) {
      // 4. last resort: hop along the route to the first clear spot past the knot
      prog.lvl = 0;
      prog.t = 0;
      if (hop()) { prog.best = Infinity; return true; }
    }
    return false;
  }
  // put the vehicle down on the route, clear of traffic and walls, a little way on
  function hop() {
    const s0 = route.pts[idx].s;
    const myHalf = car.halfW || 2.3;
    const pr = { x: 0, z: 0 };
    for (let s = s0 + 25; s < Math.min(route.length - 5, s0 + 200); s += 5) {
      const q = sample(s);
      const r = q.p.r;
      const half = halfOf(r);
      const keep = r.deckS ? (r.oneway ? Math.max(0, half - LANE / 2) : Math.min(half - 1.6, LANE / 2)) : r.oneway ? (r.lanes > 1 ? r.half - LANE / 2 : 0) : LANE / 2 + 0.6;
      const x = q.x - q.uz * keep;
      const z = q.z + q.ux * keep;
      const y = hOf(r, q.sr);
      if (traffic.vehicles.some((v) => Math.hypot(v.x - x, v.z - z) < 12 && Math.abs((v.y || 0) - y) < 3)) continue;
      if (r.deckS && !city.deckAt?.(x, z, y, 3, -myHalf * 0.6)) continue;
      let hit = false;
      for (const sd of city.solids.query(x - myHalf, z - myHalf, x + myHalf, z + myHalf, tmpS)) {
        if (!sd.enabled || sd.type || sd.ped || sd.person || sd.max.y < y + 1 || sd.min.y > y + 2) continue;
        pr.x = x;
        pr.z = z;
        if (pushCircle(pr, myHalf, sd)) { hit = true; break; }
      }
      if (hit) continue;
      car.place(x, z, Math.atan2(q.ux, q.uz), y);
      lane = keep;
      backUp = 0;
      stuckT = 0;
      hooks.onHop?.();
      return true;
    }
    return false;
  }

  // the nearest point on a street, with the street's direction there
  function nearestRoad(x, z, radius = 120, y = 0) {
    const b = snap(x, z, radius, false, y);
    if (!b) return null;
    const [ax, az] = pointAt(b.r, Math.max(0, b.s - 2));
    const [bx, bz] = pointAt(b.r, Math.min(b.r.len, b.s + 2));
    return { x: b.x, z: b.z, y: hOf(b.r, b.s), heading: Math.atan2(bx - ax, bz - az), road: b.r, d: b.d, half: halfOf(b.r) };
  }

  return {
    start, stop, update, plan, hooks, dbg, nearestRoad,
    graph: () => ({ nodes, roads, snap }),
    get active() { return !!route; },
    // (on a street stretch the car keeps to the street, under any viaduct; car.js streetOnly)
    get streetOnly() { return !!route && !deckLeg; },
    get vehicle() { return car; },
    get dest() { return dest; },
    get route() { return route; },
    remaining() {
      if (!route) return 0;
      return Math.max(0, route.length - route.pts[idx].s);
    },
  };
}
