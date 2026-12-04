import { closestOnSeg } from './collide.js';

// Self-driving for the cat's car and scooter. Pick a destination; it plans a way along the real street
// network (Dijkstra over every street, one-way rules respected), then drives it as fast as the
// curves allow. It does not queue behind anyone: when something is in its lane it swings out
// (into the oncoming lane if need be) and goes round, and it ignores red lights. While it drives,
// other traffic and people never stop it (it passes through as a last resort).

const LANE = 5.2;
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

export function createAutopilot({ city, car: firstCar, traffic }) {
  let car = firstCar; // whichever vehicle is being driven (car or scooter)
  // ---------------------------------------------------------------- the street graph
  const roads = city.roads.filter((r) => !r.elevated && r.pts.length > 1);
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
  const stops = new Map(roads.map((r) => [r, [{ s: 0, at: r.pts[0] }, { s: r.len, at: r.pts[r.pts.length - 1] }]]));
  const tmp = [];
  for (const a of roads) {
    for (const p of [a.pts[0], a.pts[a.pts.length - 1]]) {
      for (const sg of city.segGrid.query(p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1, tmp)) {
        const b = sg.road;
        if (b === a || !stops.has(b)) continue;
        const [qx, qz] = closestOnSeg(p[0], p[1], sg.ax, sg.az, sg.bx, sg.bz);
        if (Math.hypot(qx - p[0], qz - p[1]) > b.half + 2.5) continue;
        const s = b.cum[sg.i] + Math.hypot(qx - sg.ax, qz - sg.az);
        stops.get(b).push({ s, at: p });
      }
    }
  }
  // nodes are positions (rounded); edges run along a street between neighbouring stops
  const nodeOf = new Map();
  const nodes = [];
  const node = (p) => {
    const k = Math.round(p[0] * 0.7) + ',' + Math.round(p[1] * 0.7);
    let n = nodeOf.get(k);
    if (n === undefined) {
      n = nodes.length;
      nodes.push({ x: p[0], z: p[1], out: [] });
      nodeOf.set(k, n);
    }
    return n;
  };
  for (const r of roads) {
    const list = stops.get(r).sort((u, v) => u.s - v.s);
    const uniq = [];
    for (const st of list) if (!uniq.length || st.s - uniq[uniq.length - 1].s > 1) uniq.push(st);
    r.stops = uniq.map((st) => ({ s: st.s, n: node(st.at) }));
    const w = KIND_COST[r.kind] || 1.3;
    for (let i = 0; i < r.stops.length - 1; i++) {
      const A = r.stops[i];
      const B = r.stops[i + 1];
      const cost = (B.s - A.s) * w;
      nodes[A.n].out.push({ to: B.n, cost, r, s0: A.s, s1: B.s });
      if (!r.oneway) nodes[B.n].out.push({ to: A.n, cost, r, s0: B.s, s1: A.s });
    }
  }

  // nearest place on a street to a point
  function snap(x, z, radius = 60) {
    let best = null;
    let bd = Infinity;
    for (const sg of city.segGrid.query(x - radius, z - radius, x + radius, z + radius)) {
      const r = sg.road;
      if (!r.stops) continue;
      const [qx, qz] = closestOnSeg(x, z, sg.ax, sg.az, sg.bx, sg.bz);
      const d = Math.hypot(qx - x, qz - z);
      if (d < bd) { bd = d; best = { r, s: r.cum[sg.i] + Math.hypot(qx - sg.ax, qz - sg.az), x: qx, z: qz, d }; }
    }
    return best;
  }

  // ---------------------------------------------------------------- planning
  function plan(fx, fz, fheading, tx, tz, park = false) {
    const A = snap(fx, fz);
    const B = snap(tx, tz, 200);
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
    startEdges.push({ to: ahead.n, cost: (ahead.s - A.s) * w + (along ? 0 : 40), r: ra, s0: A.s, s1: ahead.s });
    if (!ra.oneway) startEdges.push({ to: behind.n, cost: (A.s - behind.s) * w + (along ? 40 : 0), r: ra, s0: A.s, s1: behind.s });
    // goal: reachable from the stops either side of B on its street
    const rb = B.r;
    let j = 0;
    while (j < rb.stops.length - 1 && rb.stops[j + 1].s < B.s) j++;
    const gBefore = rb.stops[j];
    const gAfter = rb.stops[Math.min(j + 1, rb.stops.length - 1)];
    const goalFrom = new Map();
    goalFrom.set(gBefore.n, { cost: (B.s - gBefore.s) * (KIND_COST[rb.kind] || 1.3), r: rb, s0: gBefore.s, s1: B.s });
    if (!rb.oneway) goalFrom.set(gAfter.n, { cost: (gAfter.s - B.s) * (KIND_COST[rb.kind] || 1.3), r: rb, s0: gAfter.s, s1: B.s });
    // same street, straight there
    if (ra === rb && (B.s >= A.s || !ra.oneway)) {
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
        const nd = d + e.cost;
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
        pts.push({ x, z, r, dir });
      }
    }
    // the last few metres off the street (into the parking spot)
    if (park && Math.hypot(tx - B.x, tz - B.z) > 2 && Math.hypot(tx - B.x, tz - B.z) < 40) pts.push({ x: tx, z: tz, r: rb, dir: 1, off: true });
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
  const hooks = { onArrive: null, onFail: null };

  function start(d, vehicle = car) {
    if (route && vehicle !== car) car.ghostTraffic = false;
    car = vehicle;
    const p = car.object.position;
    const r = plan(p.x, p.z, car.heading, d.x, d.z, !!d.park);
    if (!r) { hooks.onFail?.(d); return false; }
    route = r;
    dest = d;
    idx = 0;
    stuckT = 0;
    slowNear = 0;
    car.ghostTraffic = true;
    return true;
  }
  function stop() {
    route = null;
    dest = null;
    car.ghostTraffic = false;
  }

  function sample(s) {
    const pts = route.pts;
    let k = Math.max(1, idx);
    while (k < pts.length - 1 && pts[k].s < s) k++;
    const a = pts[k - 1];
    const b = pts[k];
    const L = b.s - a.s || 1;
    const t = Math.min(1, Math.max(0, (s - a.s) / L));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L, p: b };
  }

  const out = { x: 0, y: 0, jump: false, act: false, run: false, zoom: 0 };
  function update(dt) {
    if (!route) return null;
    const pts = route.pts;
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
    const keep = here.p.off ? 0 : r.oneway ? (r.lanes > 1 ? r.half - LANE / 2 : 0) : LANE / 2; // inner lane on the right
    const pass = r.oneway ? -(r.half - LANE / 2) - (r.lanes > 1 ? 0 : LANE) : -LANE / 2;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const laneBlocked = (off) => {
      // anything in the lane at offset `off`, from just behind the nose to ~45 ahead?
      const nx = -here.uz;
      const nz = here.ux;
      for (const v of traffic.vehicles) {
        const dx = v.x - c.x;
        const dz = v.z - c.z;
        const ahead = dx * fx + dz * fz;
        if (ahead < -3 || ahead > 18 + speed * 0.9) continue;
        // lateral position of the vehicle relative to the street centre line
        const lat = (v.x - here.x) * nx + (v.z - here.z) * nz;
        if (Math.abs(lat - off) < (v.wid + (car.halfW || 2.3) * 2) / 2 + 0.3) return true;
      }
      return false;
    };
    let want = keep;
    if (laneBlocked(keep)) want = laneBlocked(pass) && r.lanes >= 4 ? pass - LANE : pass;
    lane += (want - lane) * (1 - Math.exp(-dt * 3.5));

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

    // ---- speed: flat out, except for bends ahead and the arrival ----
    let mag = 1;
    const far = sample(Math.min(route.length, bestS + 14 + speed * 0.9));
    const turn = Math.acos(Math.max(-1, Math.min(1, here.ux * far.ux + here.uz * far.uz)));
    if (turn > 0.45) mag = Math.min(mag, Math.max(0.32, 1 - (turn - 0.45) / 1.3));
    if (remaining < 45) mag = Math.min(mag, Math.max(0.12, remaining / 45));
    out.x = dx * mag;
    out.y = -dz * mag;

    // ---- arrived? stuck (walls)? ----
    slowNear = remaining < 40 && speed < 6 ? slowNear + dt : 0;
    if (remaining < 4 || (remaining < 10 && speed < 1.5) || slowNear > 2) {
      const d = dest;
      stop();
      out.x = 0;
      out.y = 0;
      hooks.onArrive?.(d);
      return out;
    }
    stuckT = speed < 1 ? stuckT + dt : 0;
    if (stuckT > 4) {
      // replan from here
      const d = dest;
      stuckT = 0;
      if (!start(d)) stop();
    }
    return out;
  }

  return {
    start, stop, update, plan, hooks,
    get active() { return !!route; },
    get vehicle() { return car; },
    get dest() { return dest; },
    get route() { return route; },
    remaining() {
      if (!route) return 0;
      return Math.max(0, route.length - route.pts[idx].s);
    },
  };
}
