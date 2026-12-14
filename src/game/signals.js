import { pushCircle } from './collide.js';

// Traffic signals by junction (James 2026-12-13「紅綠燈分配混亂」, 2026-12-14 screenshot: poles
// standing in the middle of a big crossing, lights of one crossing all different).
//
// The traffic graph has a node wherever road pieces share an end. A divided road is two one-way
// carriageways side by side (city.js), so one real crossing is 2–4 nodes, and each used to get
// its own random light and its own pole, placed out from a node that is itself inside the box.
// Here nodes are first merged into junctions — only across a median: two nodes whose roads include
// the two carriageways of one divided road, joined directly, close together, and never past a
// junction size limit (so side streets along a boulevard don't chain into one huge junction).
// Each junction has one controller. Its inbound approaches are grouped by axis (opposite
// approaches go together, whatever the street is called there; slip roads join the nearest
// group), at most three groups, green → yellow → all red until the box is clear → next group.
// Every approach has a stop line at the edge of the box, and its own pole on the right-hand
// corner, off the carriageway, with the head out over its lanes facing the traffic it is for.

const MAJOR = new Set(['trunk', 'primary', 'secondary']);
const SIDEWALK = 3.2;
export const GREEN_MAJOR = 9;
export const GREEN_MINOR = 7;
export const YELLOW = 2.5;
export const ALL_RED = 1.5; // (at least; held while anything is still crossing, up to ALL_RED_MAX)
export const ALL_RED_MAX = 5.5;

// unit direction along road r from the node at end `end` going away from it, over a chord of up
// to `reach` (the last few metres of a street were bent onto its junction point, see city.js
// attach(), so the very last segment's angle says little)
function away(r, end, reach = 25) {
  const pts = r.pts;
  const n = pts.length;
  const p0 = end ? pts[n - 1] : pts[0];
  let s = 0;
  let q = p0;
  for (let k = 1; k < n; k++) {
    const i = end ? n - 1 - k : k;
    const j = end ? i + 1 : i - 1;
    const L = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
    if (s + L >= reach) {
      const t = (reach - s) / (L || 1);
      q = [pts[j][0] + (pts[i][0] - pts[j][0]) * t, pts[j][1] + (pts[i][1] - pts[j][1]) * t];
      s = reach;
      break;
    }
    s += L;
    q = pts[i];
  }
  const dx = q[0] - p0[0];
  const dz = q[1] - p0[1];
  const L = Math.hypot(dx, dz) || 1;
  return [dx / L, dz / L];
}

// a point `d` back along r from its end `end`
function back(r, end, d) {
  const pts = r.pts;
  const n = pts.length;
  let s = 0;
  for (let k = 1; k < n; k++) {
    const i = end ? n - 1 - k : k;
    const j = end ? i + 1 : i - 1;
    const L = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
    if (s + L >= d) {
      const t = (d - s) / (L || 1);
      return [pts[j][0] + (pts[i][0] - pts[j][0]) * t, pts[j][1] + (pts[i][1] - pts[j][1]) * t, (pts[i][0] - pts[j][0]) / (L || 1), (pts[i][1] - pts[j][1]) / (L || 1)];
    }
    s += L;
  }
  const i = end ? 0 : n - 1;
  const j = end ? 1 : n - 2;
  const L = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) || 1;
  return [pts[i][0], pts[i][1], (pts[i][0] - pts[j][0]) / L, (pts[i][1] - pts[j][1]) / L];
}

const axisDiff = (a, b) => {
  let d = Math.abs(a - b) % Math.PI;
  return Math.min(d, Math.PI - d);
};

export function buildJunctions(nodes, roads, city, rand = Math.random) {
  const list = [...nodes.values()].filter((n) => n.links.length >= 3);
  const travel = (l) => {
    // direction of travel of a one-way piece at this node (pts run the way traffic goes)
    const [ux, uz] = away(l.road, l.end);
    return l.end ? [-ux, -uz] : [ux, uz];
  };
  for (const n of list) n.maxHalf = Math.max(...n.links.map((k) => k.road.half));
  // ---- merge across medians ----
  const parent = new Map(list.map((n) => [n, n]));
  const find = (n) => { while (parent.get(n) !== n) { parent.set(n, parent.get(parent.get(n))); n = parent.get(n); } return n; };
  const members = new Map(list.map((n) => [n, [n]]));
  // candidate pairs: junction nodes close together whose roads include the two carriageways of
  // one divided road (one at each node, same name, opposite ways). Not required to be joined by a
  // street: side streets often meet the two carriageways from either side, a few metres apart,
  // which is one crossing all the same.
  const pairs = [];
  const CG = 40;
  const cells = new Map();
  for (const n of list) {
    const k = Math.floor(n.x / CG) + ',' + Math.floor(n.z / CG);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(n);
  }
  // (a street's 段 number often changes at the crossing itself: 重陽路三段 / 四段 are one road here)
  const base = (name) => name.replace(/[一二三四五六七八九十]+段$/, '');
  const splitTravel = (n) => n.links.filter((l) => l.road.split && l.road.name && !l.road.deckS).map((l) => ({ name: base(l.road.name), t: travel(l), road: l.road }));
  for (const n of list) n.st = splitTravel(n);
  for (const A of list) {
    const gx = Math.floor(A.x / CG);
    const gz = Math.floor(A.z / CG);
    for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) for (const B of cells.get(ix + ',' + iz) || []) {
      if (B === A || A.x > B.x || (A.x === B.x && A.z >= B.z)) continue;
      const d = Math.hypot(A.x - B.x, A.z - B.z);
      // (two junction points on top of each other: overlapping map data, one crossing)
      if (d < 4) { pairs.push({ A, B, d }); continue; }
      // (carriageways of the two points overlap: their boxes would too, and two controllers on one
      // patch of road send traffic into each other: one junction, allowed to be a bit bigger)
      if (d <= A.maxHalf + B.maxHalf + 2) { pairs.push({ A, B, d, touch: true }); continue; }
      if (!A.st.length || !B.st.length || d > A.maxHalf + B.maxHalf + 8) continue;
      let across = false;
      for (const a of A.st) {
        for (const b of B.st) if (b.name === a.name && b.road !== a.road && a.t[0] * b.t[0] + a.t[1] * b.t[1] < -0.5) { across = true; break; }
        if (across) break;
      }
      if (across) pairs.push({ A, B, d });
    }
  }
  // and two junction points joined by a stub no longer than the narrower crossing is wide
  // (OSM often breaks a crossing street a few metres in: one crossing, not two)
  for (const r of roads) {
    if (r.deckS || !r.node) continue;
    const [A, B] = r.node;
    if (!A || !B || A === B || !parent.has(A) || !parent.has(B)) continue;
    if (r.len <= Math.max(8, 2 * Math.min(A.maxHalf, B.maxHalf) + 2)) pairs.push({ A, B, d: Math.hypot(A.x - B.x, A.z - B.z) });
  }
  pairs.sort((a, b) => a.d - b.d);
  for (const { A, B, touch } of pairs) {
    const ra = find(A);
    const rb = find(B);
    if (ra === rb) continue;
    const all = [...members.get(ra), ...members.get(rb)];
    // complete linkage: every two nodes of the merged junction stay within its size limit
    const half = Math.max(...all.map((n) => n.maxHalf));
    const lim = 2 * half + (touch ? 26 : 12);
    let ok = true;
    for (let i = 0; i < all.length && ok; i++) for (let j = i + 1; j < all.length; j++) if (Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > lim) { ok = false; break; }
    if (!ok) continue;
    parent.set(rb, ra);
    members.set(ra, all);
    members.delete(rb);
  }

  // ---- junctions ----
  const junctions = [];
  for (const [, ns] of members) {
    const set = new Set(ns);
    const J = { nodes: ns, x: 0, z: 0, lit: false, groups: [], appr: [], inner: [] };
    for (const n of ns) { J.x += n.x / ns.length; J.z += n.z / ns.length; n.junction = J; }
    const ext = [];
    for (const n of ns) for (const l of n.links) {
      const r = l.road;
      const other = r.node[l.end ? 0 : 1];
      if (set.has(other) && ns.length > 1 && r.len <= 50) { if (!J.inner.includes(r)) J.inner.push(r); continue; }
      ext.push({ ...l, node: n });
    }
    for (const r of J.inner) r.jBox = J;
    J.ext = ext;
    const named = new Set(ext.filter((l) => l.road.kind !== 'link').map((l) => l.road.name || l.road.id));
    const major = ext.filter((l) => MAJOR.has(l.road.kind)).length;
    const deck = ns.some((n) => n.links.some((l) => l.road.deckS));
    J.radius = 0;
    junctions.push(J);
    if (!(ext.length >= 3 && named.size >= 2 && major >= 2 && !deck)) continue;
    // inbound approaches (a one-way piece only where it runs into the junction)
    // (not dead-end stubs: a few metres of street leading nowhere gets no light of its own)
    const inb = ext.filter((l) => !(l.road.oneway && l.end === 0) && !(l.road.len < 15 && (l.road.node[l.end ? 0 : 1]?.links.length || 0) <= 1));
    for (const l of inb) {
      const [ux, uz] = away(l.road, l.end);
      l.axis = Math.atan2(ux, uz);
      l.ux = -ux; // (travel: toward the junction)
      l.uz = -uz;
    }
    const groups = [];
    const order = [...inb].sort((a, b) => (a.road.kind === 'link') - (b.road.kind === 'link') || MAJOR.has(b.road.kind) - MAJOR.has(a.road.kind));
    for (const l of order) {
      let g = null;
      let gd = Infinity;
      for (const G of groups) { const d = axisDiff(G.axis, l.axis); if (d < gd) { gd = d; g = G; } }
      if (g && (gd < 0.6 || l.road.kind === 'link')) { g.appr.push(l); continue; }
      groups.push({ axis: l.axis, appr: [l] });
    }
    while (groups.length > 3) {
      let bi = 0;
      let bj = 1;
      let bd = Infinity;
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { const d = axisDiff(groups[i].axis, groups[j].axis); if (d < bd) { bd = d; bi = i; bj = j; } }
      groups[bi].appr.push(...groups[bj].appr);
      groups.splice(bj, 1);
    }
    if (groups.length < 2) continue;
    J.lit = true;
    J.groups = groups.map((G, i) => ({ i, green: G.appr.some((l) => MAJOR.has(l.road.kind)) ? GREEN_MAJOR : GREEN_MINOR, appr: G.appr }));
    // the box: every carriageway of the junction (slip roads aside); the stop line is where the
    // approach comes out of the others
    const boxRoads = [...new Set(ns.flatMap((n) => n.links.map((l) => l.road)))].filter((r) => r.kind !== 'link');
    const onBox = (x, z, self, ux, uz) => {
      for (const r of boxRoads) {
        if (r === self) continue;
        for (let i = 0; i < r.pts.length - 1; i++) {
          const [ax, az] = r.pts[i];
          const [bx, bz] = r.pts[i + 1];
          const L = Math.hypot(bx - ax, bz - az) || 1;
          // (a street carrying on the same way is not the crossing)
          if (Math.abs(((bx - ax) * ux + (bz - az) * uz) / L) > 0.8) continue;
          const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L)));
          if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) <= r.half + 0.6) return true;
        }
      }
      return false;
    };
    J.onBox = onBox;
    for (const G of J.groups) for (const l of G.appr) {
      const r = l.road;
      let d = 0;
      while (d < 32 && d < r.len - 0.5 && onBox(...back(r, l.end, d).slice(0, 2), r, l.ux, l.uz)) d += 0.5;
      l.stopD = Math.max(3, Math.min(r.len - 0.5, d + 1.2));
      // also from the junction's middle (for the stop line's place relative to the box)
      const [sx, sz] = back(r, l.end, l.stopD);
      J.radius = Math.max(J.radius, Math.hypot(sx - J.x, sz - J.z));
      l.sx = sx;
      l.sz = sz;
      l.J = J;
      l.group = G.i;
      if (!r.appr) r.appr = [null, null];
      r.appr[l.end] = l;
      // the pole: on the right-hand corner just before the stop line, off every carriageway, on
      // the pavement; the head out over the lanes it is for
      const rx = -l.uz; // (right of travel)
      const rz = l.ux;
      const lanesL = r.oneway ? -r.half : 0; // (inbound lanes span lanesL .. r.half across the centre line)
      // (nearest spot to the stop line's kerb end that is off every carriageway and not in a
      // building: a slip road or a crossing street round the corner can cover the first tries)
      let px = 0;
      let pz = 0;
      let lat = 0;
      let found = false;
      const tmp = [];
      const free = (x, z) => {
        if (city.roadAt(x, z, 0.6)) return false;
        for (const s of city.solids?.query(x - 0.5, z - 0.5, x + 0.5, z + 0.5, tmp) || []) {
          if (!s.enabled || s.type || s.ped || s.person || s.max.y < 2) continue;
          if (pushCircle({ x, z }, 0.4, s)) return false;
        }
        return true;
      };
      // right-hand corner first; then (a one-way carriageway) the median on its left; then the
      // far right-hand corner across the junction
      const tries = [
        { side: 1, far: false },
        ...(r.oneway ? [{ side: -1, far: false }] : []),
        { side: 1, far: true },
      ];
      for (const T of tries) {
        for (let ring = 0; ring < 24 && !found; ring++) {
          for (let k = 0; k <= ring; k++) {
            const dl = k * 0.5; // (further out)
            const db = (ring - k) * 0.6; // (further along, away from the box)
            let bx;
            let bz;
            if (!T.far) {
              const bk = back(r, l.end, Math.min(r.len, l.stopD + 1.2 + db));
              bx = bk[0];
              bz = bk[1];
            } else {
              // (mirror of the stop line across the junction's middle, then on)
              const node = l.node;
              const ahead = l.stopD + 1.5 + db;
              bx = node.x + l.ux * ahead;
              bz = node.z + l.uz * ahead;
            }
            const off = T.side > 0 ? r.half + 1.2 + dl : (r.half + 1.2 + dl);
            const x = bx + rx * off * T.side;
            const z = bz + rz * off * T.side;
            if (free(x, z)) { px = x; pz = z; lat = off * T.side; found = true; break; }
          }
        }
        if (found) { l.poleAt = T.far ? 'far' : T.side > 0 ? 'right' : 'median'; break; }
      }
      if (found) {
        // (the head over the middle of the inbound lanes, at most 9 out; from the median the arm
        // reaches the other way)
        const mid = (lanesL + r.half) / 2;
        const arm = Math.min(9, Math.max(1.5, Math.abs(lat - mid)));
        const sgn = lat > mid ? 1 : -1;
        l.pole = { x: px, z: pz, yaw: Math.atan2(-l.ux, -l.uz), arm, rx: rx * sgn, rz: rz * sgn };
      }
      l.stopLine = { x: sx, z: sz, ux: l.ux, uz: l.uz, from: lanesL, to: r.half };
    }
    // a controller: start each junction somewhere in its cycle
    J.ph = Math.floor(rand() * J.groups.length);
    J.st = 0; // 0 green, 1 yellow, 2 all red
    J.t = rand() * J.groups[J.ph].green;
    J.busy = 0;
  }
  // every road end at a junction: how far back from the node the box begins (for keeping it clear)
  for (const J of junctions) for (const l of J.ext) {
    const r = l.road;
    if (!r.boxD) r.boxD = [0, 0];
    // (a way out with no light of its own: the same walk as for a stop line, out of the other
    // carriageways of the junction)
    let d = r.appr?.[l.end]?.stopD;
    if (d == null && J.lit) {
      const [ux, uz] = away(r, l.end);
      d = 0;
      while (d < 32 && d < r.len - 0.5 && J.onBox(...back(r, l.end, d).slice(0, 2), r, -ux, -uz)) d += 0.5;
      d += 1.2;
    }
    r.boxD[l.end] = Math.min(r.len, d ?? l.node.maxHalf + 1);
  }
  return junctions.filter((J) => J.lit);
}

// advance the controllers (busy: how many vehicles are still moving through each junction's box)
export function stepSignals(lit, dt) {
  for (const J of lit) {
    J.t += dt;
    const G = J.groups[J.ph];
    if (J.st === 0 && J.t >= G.green) { J.st = 1; J.t = 0; }
    else if (J.st === 1 && J.t >= YELLOW) { J.st = 2; J.t = 0; }
    else if (J.st === 2 && J.t >= ALL_RED && (J.busy === 0 || J.t >= ALL_RED_MAX)) { J.st = 0; J.t = 0; J.ph = (J.ph + 1) % J.groups.length; }
  }
}

// 0 green, 1 yellow, 2 red for an approach
export const signalOf = (a) => (a.J.st === 2 || a.group !== a.J.ph ? 2 : a.J.st);
