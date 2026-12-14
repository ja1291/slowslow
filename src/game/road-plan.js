// 道路整理 (James 2026-12-13「大多數路段仍是有三條路重疊、標線混亂、道路長短不一致導致大量破圖、鋸齒、
// 拼接狀態嚴重」「應該是幾線道就把標線做好，如果是單行道就不需要標線」「已建設的就不要縮小」).
//
// The map's data draws one street as many pieces: a street cut at every tag change, a divided road
// as two one-way lines, a road with 快慢車道 as four, frontage roads and ramps running alongside
// a main road. Each piece was drawn as its own ribbon with its own lane paint, so where they lie
// over each other the paint crossed in a mess and the edges stepped in and out.
//
// This plans how the ground streets are DRAWN, not where they are: every road object, its points
// and so every car lane, lot and building stay exactly as they were (lots were placed against these
// roads, and nothing built may move). The plan only:
//   1. chains: joins the pieces of one street that meet end to end, straight on, into one ribbon
//      (one width, no seams);
//   2. corridors: where streets run side by side over each other (same direction or not, same name
//      or a narrower road along a wider one), the widest draws one surface over all of them,
//      [lo, hi] across its centre line, eroded (never grown) so it never covers ground that no road
//      covered; the others are drawn only where they leave it;
//   3. paint by lane count over the corridor's whole width: a yellow centre line where traffic runs
//      both ways, n−1 white dashed lines for n lanes each way, nothing on a one-lane one-way street,
//      nothing inside junctions.

const STEP = 4; // corridor sample spacing
const PAR = 0.88; // |cos| above which two pieces run alongside each other
const TOUCH = 4; // two ribbons whose edges come this close are one surface
const SLOPE = 0.3; // how fast a corridor's edge may move in or out per unit along it

export function streetPlan({ roads, Grid, LANE }) {
  const ground = roads.filter((r) => !r.elevated && r.kind !== 'footway' && r.pts.length > 1);
  const key = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
  const dirAt = (pts, i, out) => {
    const a = pts[out ? pts.length - 2 : 1];
    const p = pts[out ? pts.length - 1 : 0];
    const L = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    return [(p[0] - a[0]) / L, (p[1] - a[1]) / L]; // pointing out of the end
  };
  const T = {}; let t0 = performance.now(); const tick = (k) => { const t = performance.now(); T[k] = Math.round(t - t0); t0 = t; };
  // ---- 1. chains ----
  const ends = new Map();
  for (const r of ground) {
    for (const j of [0, 1]) {
      const k = key(r.pts[j ? r.pts.length - 1 : 0]);
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push({ r, j });
    }
  }
  const same = (a, b) => a.name && a.name === b.name && a.kind === b.kind && a.oneway === b.oneway && a.half === b.half && a.lanes === b.lanes &&
    (a.gen || 0) === (b.gen || 0) && (a.district || null) === (b.district || null) && !!a.extra === !!b.extra && !!a.bridge === !!b.bridge;
  const next = new Map(); // `${id}|j` → { r, j } joined there
  for (const all of ends.values()) {
    if (all.length < 2) continue;
    // (through a junction too, when exactly two pieces of this street meet there)
    let pair = null;
    for (let x = 0; x < all.length && !pair; x++) for (let y = x + 1; y < all.length; y++) {
      if (!same(all[x].r, all[y].r)) continue;
      const n = all.filter((e) => same(e.r, all[x].r)).length;
      if (n === 2) pair = [all[x], all[y]];
      break;
    }
    if (!pair) continue;
    const [A, B] = pair;
    if (A.r === B.r) continue;
    // a one-way street goes on from one's end to the other's start
    if (A.r.oneway && A.j === B.j) continue;
    const da = dirAt(A.r.pts, 0, A.j);
    const db = dirAt(B.r.pts, 0, B.j);
    if (-(da[0] * db[0] + da[1] * db[1]) < 0.8) continue; // (a bend between two ways: they stay two)
    next.set(A.r.id + '|' + A.j, B);
    next.set(B.r.id + '|' + B.j, A);
  }
  const chainOf = new Map();
  const chains = [];
  for (const r of ground) {
    if (chainOf.has(r)) continue;
    // walk back to the start of the chain
    let cur = { r, j: 0 };
    const seen = new Set([r]);
    for (;;) {
      const o = next.get(cur.r.id + '|' + cur.j);
      if (!o || seen.has(o.r)) break;
      seen.add(o.r);
      cur = { r: o.r, j: 1 - o.j };
    }
    // and forward, gathering pieces (each the right way round)
    const members = [];
    const pts = [];
    let at = { r: cur.r, j: cur.j }; // j = the end we enter at
    const used = new Set();
    for (;;) {
      used.add(at.r);
      const p = at.j ? at.r.pts.slice().reverse() : at.r.pts;
      members.push({ r: at.r, rev: !!at.j });
      for (let i = pts.length ? 1 : 0; i < p.length; i++) pts.push(p[i]);
      const o = next.get(at.r.id + '|' + (1 - at.j));
      if (!o || used.has(o.r)) break;
      at = { r: o.r, j: o.j };
    }
    // (a one-way chain runs the way its traffic goes)
    if (r.oneway && members[0].rev) { pts.reverse(); members.reverse(); for (const m of members) m.rev = !m.rev; }
    const c = { members, pts, r0: members[0].r, half: r.half, lanes: r.lanes, oneway: r.oneway, name: r.name, kind: r.kind, len: 0 };
    for (let i = 1; i < pts.length; i++) c.len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    for (const m of members) chainOf.set(m.r, c);
    chains.push(c);
  }
  tick('chains');
  // ---- samples along every chain ----
  for (const c of chains) {
    const S = [];
    const P = c.pts;
    let s0 = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i];
      const [bx, bz] = P[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-6) continue;
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      const n = Math.max(1, Math.round(L / STEP));
      for (let k = 0; k < n; k++) S.push({ x: ax + (bx - ax) * (k / n), z: az + (bz - az) * (k / n), ux, uz, s: s0 + (L * k) / n });
      s0 += L;
    }
    const [lx, lz] = P[P.length - 1];
    const u = S.length ? S[S.length - 1] : { ux: 1, uz: 0 };
    S.push({ x: lx, z: lz, ux: u.ux, uz: u.uz, s: s0 });
    // (a bend: the tangent between the two segments)
    for (let i = 1; i < S.length - 1; i++) {
      const a = S[i - 1];
      const b = S[i + 1];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      S[i].tx = (b.x - a.x) / L;
      S[i].tz = (b.z - a.z) / L;
    }
    for (const q of S) if (q.tx === undefined) { q.tx = q.ux; q.tz = q.uz; }
    c.S = S;
  }
  tick('samples');
  // ---- 2. corridors ----
  const grid = new Grid(16);
  for (const c of chains) {
    const S = c.S;
    for (let i = 0; i < S.length - 1; i++) {
      const a = S[i];
      const b = S[i + 1];
      const m = c.half + 2;
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const it = { c, i, a, b, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L, x0: Math.min(a.x, b.x) - m, z0: Math.min(a.z, b.z) - m, x1: Math.max(a.x, b.x) + m, z1: Math.max(a.z, b.z) + m };
      grid.add(it, it.x0, it.z0, it.x1, it.z1);
    }
  }
  const tmp = [];
  // nearest point on chain c's centre line to (x, z), searching its segments nearby
  const order = chains.slice().sort((a, b) => b.half - a.half || b.len - a.len);
  const spineOf = new Map(); // chain → the corridor it is drawn in (if it is a spine)
  const bands = new Grid(16); // quads of the corridors laid so far
  const tmpB = [];
  const inQuad = (x, z, q) => {
    let inside = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const [xi, zi] = q[i];
      const [xj, zj] = q[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
    }
    return inside;
  };
  // (only a corridor running the same way: one crossing at a junction does not count)
  const inBandPar = (x, z, tx, tz) => bands.query(x, z, x, z, tmpB).some((q) => Math.abs(q.ux * tx + q.uz * tz) > 0.8 && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && inQuad(x, z, q));
  const inBand = (x, z) => bands.query(x, z, x, z, tmpB).some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && inQuad(x, z, q));
  const absorbed = new Set();
  for (const C of order) {
    if (absorbed.has(C) || C.len < 40 || (C.cut && C.cut.size)) continue;
    const S = C.S;
    const n = S.length;
    // (lying inside a corridor drawn already, though it was not taken in by it: those samples are
    // that corridor's, and this chain draws only the rest, as a street of its own)
    {
      // (its whole width, both edges, not only its centre: wider than the band, it draws itself)
      const inside = new Set();
      for (let k = 0; k < n; k++) {
        const q = S[k];
        const ex = -q.tz * C.half;
        const ez = q.tx * C.half;
        if (inBand(q.x + ex, q.z + ez) && inBand(q.x - ex, q.z - ez) && inBand(q.x, q.z)) inside.add(k);
      }
      if (inside.size) { C.cut = inside; continue; }
    }
    // (first, coarsely: is anything running alongside at all? most streets have nothing)
    const near = new Set();
    const segs = new Set(); // (and which of C's segments to look at closely)
    for (let i = 0; i < n - 1; i += 3) {
      const a = S[i];
      const b = S[Math.min(n - 1, i + 3)];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const ux = (b.x - a.x) / L;
      const uz = (b.z - a.z) / L;
      const R = C.half + TOUCH + 1;
      const qx0 = Math.min(a.x, b.x) - R;
      const qz0 = Math.min(a.z, b.z) - R;
      const qx1 = Math.max(a.x, b.x) + R;
      const qz1 = Math.max(a.z, b.z) + R;
      for (const g of grid.query(qx0, qz0, qx1, qz1, tmp)) {
        if (g.x1 < qx0 || g.x0 > qx1 || g.z1 < qz0 || g.z0 > qz1) continue;
        if (g.c !== C && Math.abs(g.ux * ux + g.uz * uz) >= 0.8) { near.add(g.c); for (let k = Math.max(0, i - 1); k < Math.min(n - 1, i + 4); k++) segs.add(k); }
      }
    }
    if (!near.size) continue;
    // contributions per sample: [lo, hi, dir] (dir: +1 along C, −1 against, 0 both ways)
    const lo = S.map(() => -C.half);
    const hi = S.map(() => C.half);
    // centres of the lanes running along C and against it, per sample (offsets are along (−tz, tx),
    // C's RIGHT, as in traffic.js; traffic keeps right, so a two-way street's lanes along C are on
    // its positive half)
    const plus = S.map(() => [C.oneway ? 0 : C.half / 2]);
    const minus = S.map(() => (C.oneway ? [] : [-C.half / 2]));
    const contrib = new Map(); // other chain → its covered samples [{ k, i, d }]
    for (const i of segs) {
      const a = S[i];
      const b = S[i + 1];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const ux = (b.x - a.x) / L;
      const uz = (b.z - a.z) / L;
      const R = C.half + TOUCH + 1;
      const qx0 = Math.min(a.x, b.x) - R;
      const qz0 = Math.min(a.z, b.z) - R;
      const qx1 = Math.max(a.x, b.x) + R;
      const qz1 = Math.max(a.z, b.z) + R;
      for (const g of grid.query(qx0, qz0, qx1, qz1, tmp)) {
        if (g.x1 < qx0 || g.x0 > qx1 || g.z1 < qz0 || g.z0 > qz1) continue;
        const M = g.c;
        if (M === C || !near.has(M) || Math.abs(g.ux * ux + g.uz * uz) < 0.8 || absorbed.has(M) || spineOf.has(M)) continue;
        // (a ramp beside a street is kept apart from it by its kerb, as it is in reality: taken in,
        // its own direction put a second yellow line beside the street's)
        if (M.kind === 'link' && C.kind !== 'link') continue;
        // (drawn together, so woken together: the same district's streets only)
        if (!!M.r0.extra !== !!C.r0.extra || (M.r0.district || null) !== (C.r0.district || null)) continue;
        for (let k = g.i; k <= g.i + 1; k++) {
          if (M.cut && M.cut.has(k)) continue; // (an earlier corridor draws it already)
          const p = M.S[k];
          const dot = p.tx * ux + p.tz * uz;
          if (dot < PAR && dot > -PAR) continue;
          // (where p falls along this segment of C: only the segment it lies beside counts)
          const t = ((p.x - a.x) * ux + (p.z - a.z) * uz) / L;
          if (t < -1 / L || t > 1 + 1 / L) continue;
          if ((t <= 0 && i > 0) || (t >= 1 && i < n - 2)) continue; // (another segment of C is nearer)
          const d = (p.x - a.x) * -uz + (p.z - a.z) * ux; // right of C positive
          if (Math.abs(d) - M.half > C.half + TOUCH) continue;
          // (two streets both carrying both ways side by side keep their own centre lines: one
          // averaged yellow line ran through the middle of one's lanes; only a near-duplicate joins)
          if (!M.oneway && !C.oneway && Math.abs(d) > Math.max(C.half, M.half) * 0.5) continue;
          let list = contrib.get(M);
          if (!list) contrib.set(M, (list = []));
          list.push({ k, i: t < 0.5 ? i : i + 1, d, dir: M.oneway ? Math.sign(dot) : 0, M, sg: Math.sign(dot) });
        }
      }
    }
    // (only runs of real length alongside: a street that just touches C at a junction stays its own)
    const takers = [];
    for (const [M, list] of contrib) {
      const ks = new Set(list.map((e) => e.k));
      if (ks.size * STEP < 14) continue;
      takers.push([M, list]);
    }
    if (!takers.length) continue;
    // each taker's offset at EVERY sample of C it runs beside: its own samples fall only near some
    // of C's (they are 3–6 apart), and the ones left out stayed at C's own width, so the edge went
    // in and out like a saw; between two of its samples ≤ 4 of C's apart it is interpolated
    for (const [M, list] of takers) {
      const at = new Map();
      for (const e of list) {
        const o = at.get(e.i);
        if (o) { o.d = (o.d * o.n + e.d) / (o.n + 1); o.n++; } else at.set(e.i, { d: e.d, n: 1, dir: e.dir, sg: e.sg });
      }
      const keys = [...at.keys()].sort((x, y) => x - y);
      for (let j = 0; j < keys.length - 1; j++) {
        const i0 = keys[j];
        const i1 = keys[j + 1];
        if (i1 - i0 < 2 || i1 - i0 > 4) continue;
        const A = at.get(i0);
        const B = at.get(i1);
        for (let i = i0 + 1; i < i1; i++) at.set(i, { d: A.d + ((B.d - A.d) * (i - i0)) / (i1 - i0), n: 1, dir: A.dir, sg: A.sg });
      }
      for (const [i, e] of at) {
        lo[i] = Math.min(lo[i], e.d - M.half);
        hi[i] = Math.max(hi[i], e.d + M.half);
      }
      M.at = at;
    }
    // erode: an edge may only move in or out slowly along the road, by moving IN (never out past
    // what some road covers)
    const s = S.map((q) => q.s);
    const erode = (v, sign) => {
      // sign +1: hi (keep the lower envelope of hi[j] + SLOPE|Δs|); −1: lo (upper envelope)
      const out = v.slice();
      for (let i = 1; i < n; i++) out[i] = sign > 0 ? Math.min(out[i], out[i - 1] + SLOPE * (s[i] - s[i - 1])) : Math.max(out[i], out[i - 1] - SLOPE * (s[i] - s[i - 1]));
      for (let i = n - 2; i >= 0; i--) out[i] = sign > 0 ? Math.min(out[i], out[i + 1] + SLOPE * (s[i + 1] - s[i])) : Math.max(out[i], out[i + 1] - SLOPE * (s[i + 1] - s[i]));
      return out;
    };
    const hi2 = erode(hi, 1);
    const lo2 = erode(lo, -1);
    for (let i = 0; i < n; i++) { hi2[i] = Math.max(hi2[i], C.half); lo2[i] = Math.min(lo2[i], -C.half); }
    // the others: a sample is inside when its own width is within the corridor there
    const cover = new Map();
    for (const [M, list] of takers) {
      const inside = new Set();
      for (const e of list) if (e.d - M.half >= lo2[e.i] - 0.6 && e.d + M.half <= hi2[e.i] + 0.6) inside.add(e.k);
      cover.set(M, inside);
    }
    // which way the lanes run, from what the corridor really holds (a taker's samples the
    // erosion left outside are drawn by the taker itself, and say nothing about this surface)
    for (const [M] of takers) {
      for (const [i, e] of M.at) {
        if (e.d - M.half < lo2[i] - 0.6 || e.d + M.half > hi2[i] + 0.6) continue;
        if (e.dir > 0) plus[i].push(e.d);
        else if (e.dir < 0) minus[i].push(e.d);
        else {
          // (a two-way street alongside: its own right half goes the way it points)
          plus[i].push(e.d + (e.sg * M.half) / 2);
          minus[i].push(e.d - (e.sg * M.half) / 2);
        }
      }
      delete M.at;
    }
    // direction split: the median between what runs along and what runs against
    const mid = new Array(n);
    const both = new Array(n);
    for (let i = 0; i < n; i++) {
      const P = plus[i];
      const N = minus[i];
      both[i] = P.length > 0 && N.length > 0;
      if (!both[i]) { mid[i] = null; continue; }
      // (a two-way piece counts on both lists at its centre: the median then sits between the
      // centres of the two directions)
      const pm = P.reduce((a, b) => a + b, 0) / P.length;
      const nm = N.reduce((a, b) => a + b, 0) / N.length;
      mid[i] = (pm + nm) / 2;
      // keep the median at least half a lane in from either edge
      mid[i] = Math.max(lo2[i] + LANE * 0.5, Math.min(hi2[i] - LANE * 0.5, mid[i]));
    }
    // (a gap of up to 20 samples in the middle of a two-way stretch, where one side's samples went
    // to another corridor, keeps its yellow line: bridged between the two ends)
    {
      let last = -1;
      for (let i = 0; i < n; i++) {
        if (mid[i] == null) continue;
        if (last >= 0 && i - last > 1 && i - last <= 20) for (let k = last + 1; k < i; k++) mid[k] = mid[last] + ((mid[i] - mid[last]) * (k - last)) / (i - last);
        last = i;
      }
    }
    // smooth the median
    for (let pass = 0; pass < 8; pass++) {
      const c = mid.slice();
      for (let i = 1; i < n - 1; i++) if (c[i] != null && c[i - 1] != null && c[i + 1] != null) mid[i] = c[i - 1] * 0.25 + c[i] * 0.5 + c[i + 1] * 0.25;
    }
    // lanes each way, steady along the road (the most common count within ±6 samples), so lines
    // don't come and go where the width wobbles
    const mode = (arr) => arr.map((_, i) => {
      const cnt = new Map();
      for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) if (arr[j] != null) cnt.set(arr[j], (cnt.get(arr[j]) || 0) + 1);
      let best = arr[i];
      let bc = 0;
      for (const [v, c] of cnt) if (c > bc || (c === bc && v === arr[i])) { best = v; bc = c; }
      return best;
    });
    const lr = mode(mid.map((m, i) => (m == null ? null : Math.max(1, Math.round((m - lo2[i]) / LANE)))));
    const ll = mode(mid.map((m, i) => (m == null ? null : Math.max(1, Math.round((hi2[i] - m) / LANE)))));
    const lw = mode(mid.map((m, i) => (m != null ? null : Math.max(1, Math.round((hi2[i] - lo2[i]) / LANE)))));
    // (where an earlier corridor already covers this one, that one's lines are the lines: two
    // sets side by side made two yellow lines)
    const corr = { C, lo: lo2, hi: hi2, mid, cover, lr, ll, lw, id: spineOf.size };
    spineOf.set(C, corr);
    for (let i = 0; i < n - 1; i++) {
      const a = S[i];
      const b = S[i + 1];
      const q = [[a, lo2[i]], [a, hi2[i]], [b, hi2[i + 1]], [b, lo2[i + 1]]].map(([p, o]) => [p.x - p.tz * o, p.z + p.tx * o]);
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      q.ux = (b.x - a.x) / L;
      q.uz = (b.z - a.z) / L;
      q.x0 = Math.min(q[0][0], q[1][0], q[2][0], q[3][0]);
      q.z0 = Math.min(q[0][1], q[1][1], q[2][1], q[3][1]);
      q.x1 = Math.max(q[0][0], q[1][0], q[2][0], q[3][0]);
      q.z1 = Math.max(q[0][1], q[1][1], q[2][1], q[3][1]);
      q.id = corr.id;
      bands.add(q, q.x0, q.z0, q.x1, q.z1);
    }
    for (const [M, inside] of cover) {
      if (inside.size >= M.S.length) absorbed.add(M);
      M.cut = M.cut || new Set();
      for (const k of inside) M.cut.add(k);
    }
  }
  tick('corr');
  // ---- what to draw ----
  // per chain: runs of its own samples not drawn by a corridor (with one sample of overlap)
  for (const c of chains) {
    const S = c.S;
    const cut = c.cut || new Set();
    c.runs = [];
    let cur = [];
    for (let k = 0; k < S.length; k++) {
      const out = !cut.has(k) || (k > 0 && !cut.has(k - 1)) || (k < S.length - 1 && !cut.has(k + 1));
      if (out) cur.push(k);
      else if (cur.length) { if (cur.length > 1) c.runs.push(cur); cur = []; }
    }
    if (cur.length > 1) c.runs.push(cur);
    c.whole = !cut.size;
    c.corr = spineOf.get(c) || null;
    // (a run lying mostly inside a corridor's surface draws no lines of its own: they crossed the
    // corridor's)
    c.plain = c.corr ? [] : c.runs.map((run) => run.filter((k) => inBandPar(S[k].x, S[k].z, S[k].tx, S[k].tz)).length > run.length * 0.3);
  }
  tick('runs');
  // (a corridor's line point lying on an EARLIER corridor running the same way: that one's lines
  // are drawn there, so this one leaves its own out, point by point, not the whole width: two sets
  // side by side made two yellow lines, and blanking whole samples left bare asphalt)
  const tmpE = [];
  const earlier = (x, z, tx, tz, id) => bands.query(x, z, x, z, tmpE).some((q) => q.id < id && Math.abs(q.ux * tx + q.uz * tz) > 0.8 && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && inQuad(x, z, q));
  // (a line point inside a corridor that runs ACROSS this way is in a junction box: no lane lines
  // run through the box (James 2026-12-14 screenshot: dashes of both carriageways and slip roads
  // pointed every way inside a big junction). A point within `pad` of the box along its own way
  // counts too, so lines stop short of the box like at a stop line)
  const tmpJ = [];
  const inBox1 = (x, z, tx, tz, id, lim) => bands.query(x, z, x, z, tmpJ).some((q) => q.id !== id && Math.abs(q.ux * tx + q.uz * tz) < lim && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && inQuad(x, z, q));
  // (lim 0.8: corridors crossing this one; a street that is no corridor passes lim 2, any corridor:
  // its lines lying on a corridor's surface, even a slip road at a shallow angle, crossed that one's)
  const inBox = (x, z, tx, tz, id = -1, lim = 0.8, pad = 2) => inBox1(x, z, tx, tz, id, lim) || inBox1(x + tx * pad, z + tz * pad, tx, tz, id, lim) || inBox1(x - tx * pad, z - tz * pad, tx, tz, id, lim);
  const bandNear = (x0, z0, x1, z1) => bands.query(x0, z0, x1, z1, tmpJ).some((q) => q.x1 >= x0 && q.x0 <= x1 && q.z1 >= z0 && q.z0 <= z1);
  return { chains, chainOf, absorbed, earlier, inBox, bandNear, T };
}
