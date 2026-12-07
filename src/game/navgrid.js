// The path grid 拉拉 and 高市長 walk on indoors (James 2026-12-06 三合院擴建). It used to live in
// lala.js with the room's size written in (55 × 39 squares of half a unit for the 28 × 20 room);
// the 三合院 can now be 44 × 30, so the grid is made from the shell of whatever layout is showing.
//
// Nothing here knows about THREE, the save or the DOM: it runs in node for the unit tests.
//
// The search is the same one as before (8-way moves, no cutting a corner past something solid,
// "step out of the furniture first", only the turns come back), repaired before the room grew:
// - the cost so far was kept in a Float32Array and compared with a double, so a square popped a
//   second time pushed its neighbours again and equal-cost routes multiplied (an empty 44 × 30 room
//   corner to corner took 220,000 pops and 19 seconds). It is a Float64Array now, and a `closed`
//   bitmap skips the stale pops;
// - the open list was a linear scan plus a splice; it is a binary heap (ties go to the one pushed
//   first, which is what the scan did, so the routes keep their look);
// - nothing is allocated per call but the path that comes back: the arrays below are kept and only
//   made again when a bigger room arrives.

export const G = 0.5; // one square of the path grid
// how far a path keeps from furniture and walls (James 2026-12-04: people walked into walls and
// through furniture indoors). Her skirt is 0.8 across from the middle, so the squares she walks on
// stay that far from anything solid; a doorway still leaves its middle line free.
export const PAD = { furniture: 0.8, wall: 0.6 };

// the grid of a shell { x0, x1, z0, z1 } (build.js shellOf): squares centred half a unit inside the
// walls. 28 × 20 → X0 -13.5, Z0 -9.5, 55 × 39 (the constants lala.js had); 44 × 30 → 87 × 59.
export const navOf = (sh) => ({ X0: sh.x0 + 0.5, Z0: sh.z0 + 0.5, NX: Math.round((sh.x1 - sh.x0 - 1) / G) + 1, NZ: Math.round((sh.z1 - sh.z0 - 1) / G) + 1 });
// a grid handed over without its `nav` is the old fixed one
export const NAV0 = navOf({ x0: -14, x1: 14, z0: -10, z1: 10 });
const navIn = (b) => b.nav || NAV0;

// Which squares are taken: rects = [[x0, x1, z0, z1, pad], …] in flat-local units (furniture with
// PAD.furniture, walls with PAD.wall). A Uint8Array of NX × NZ, 1 = taken, with `.nav` on it so the
// functions below know which room it is. (The same comparisons as the old blockedGrid(), square
// for square; only the squares a rect can reach are visited.)
export function blockedGridOf(nav, rects) {
  const { X0, Z0, NX, NZ } = nav;
  const b = new Uint8Array(NX * NZ);
  for (let r = 0; r < rects.length; r++) {
    const R = rects[r];
    const pad = R[4] || 0;
    const xa = R[0] - pad;
    const xb = R[1] + pad;
    const za = R[2] - pad;
    const zb = R[3] + pad;
    let i0 = 0;
    while (i0 < NX && X0 + i0 * G < xa) i0++;
    let i1 = NX - 1;
    while (i1 >= i0 && X0 + i1 * G > xb) i1--;
    if (i1 < i0) continue;
    let j0 = 0;
    while (j0 < NZ && Z0 + j0 * G < za) j0++;
    let j1 = NZ - 1;
    while (j1 >= j0 && Z0 + j1 * G > zb) j1--;
    for (let j = j0; j <= j1; j++) b.fill(1, j * NX + i0, j * NX + i1 + 1);
  }
  b.nav = nav;
  return b;
}

// The grid 拉拉 and 高市長 share. blockedGrid() used to be made afresh by each of them every time
// they planned a walk; this hands back the one made last while the room, the furniture
// (`furn`, [x0, x1, z0, z1] each) and the walls (`walls`, the same) are number for number what they
// were. Compared, not told: nothing has to remember to say that a chair moved. The grid is shared,
// so nobody writes to it.
let lastKey = new Float64Array(64);
let lastLen = -1;
let lastGrid = null;
export function gridFor(nav, furn, walls) {
  const n = 4 + (furn.length + walls.length) * 4 + 1;
  if (lastKey.length < n) { const k = new Float64Array(n * 2); k.set(lastKey); lastKey = k; }
  let same = lastLen === n && !!lastGrid;
  let at = 0;
  const put = (v) => { if (lastKey[at] !== v) { same = false; lastKey[at] = v; } at++; };
  put(nav.X0); put(nav.Z0); put(nav.NX); put(nav.NZ);
  for (let r = 0; r < furn.length; r++) for (let c = 0; c < 4; c++) put(furn[r][c]);
  put(furn.length); // (where the furniture ends and the walls begin: they are padded differently)
  for (let r = 0; r < walls.length; r++) for (let c = 0; c < 4; c++) put(walls[r][c]);
  lastLen = n;
  if (same) return lastGrid;
  const rects = [];
  for (const r of furn) rects.push([r[0], r[1], r[2], r[3], PAD.furniture]);
  for (const r of walls) rects.push([r[0], r[1], r[2], r[3], PAD.wall]);
  lastGrid = blockedGridOf(nav, rects);
  return lastGrid;
}

// the square a point is in, or -1 outside the grid
export function cellOf(nav, x, z) {
  const i = Math.round((x - nav.X0) / G);
  const j = Math.round((z - nav.Z0) / G);
  return i >= 0 && j >= 0 && i < nav.NX && j < nav.NZ ? j * nav.NX + i : -1;
}
// is there floor to stand on there? (inside the room, nothing on it)
export function freeCell(b, x, z) {
  const k = cellOf(navIn(b), x, z);
  return k >= 0 && !b[k];
}

// ---- scratch, kept between calls ----
let cap = 0;
let gS = null;
let from = null;
let closed = null;
let chain = null; // also the queue of flood()
let hcap = 0;
let heapF = null;
let heapQ = null;
let heapK = null;
let hn = 0;
let seq = 0;
function scratch(n) {
  if (n > cap) {
    cap = n;
    gS = new Float64Array(n);
    from = new Int32Array(n);
    closed = new Uint8Array(n);
    chain = new Int32Array(n);
  }
  if (hcap < n * 4) growHeap(n * 4);
}
function growHeap(n) {
  const f = new Float64Array(n);
  const q = new Int32Array(n);
  const k = new Int32Array(n);
  if (hn) { f.set(heapF.subarray(0, hn)); q.set(heapQ.subarray(0, hn)); k.set(heapK.subarray(0, hn)); }
  heapF = f;
  heapQ = q;
  heapK = k;
  hcap = n;
}
// a min-heap on (f, the order pushed)
function hpush(f, k) {
  if (hn === hcap) growHeap(hcap * 2);
  const q = seq++;
  let i = hn++;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heapF[p] < f || (heapF[p] === f && heapQ[p] < q)) break;
    heapF[i] = heapF[p];
    heapQ[i] = heapQ[p];
    heapK[i] = heapK[p];
    i = p;
  }
  heapF[i] = f;
  heapQ[i] = q;
  heapK[i] = k;
}
function hpop() {
  const top = heapK[0];
  hn--;
  if (hn > 0) {
    const f = heapF[hn];
    const q = heapQ[hn];
    const k = heapK[hn];
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= hn) break;
      const r = c + 1;
      if (r < hn && (heapF[r] < heapF[c] || (heapF[r] === heapF[c] && heapQ[r] < heapQ[c]))) c = r;
      if (f < heapF[c] || (f === heapF[c] && q < heapQ[c])) break;
      heapF[i] = heapF[c];
      heapQ[i] = heapQ[c];
      heapK[i] = heapK[c];
      i = c;
    }
    heapF[i] = f;
    heapQ[i] = q;
    heapK[i] = k;
  }
  return top;
}
const DI = new Int8Array([1, -1, 0, 0, 1, 1, -1, -1]);
const DJ = new Int8Array([0, 0, 1, -1, 1, -1, 1, -1]);
const DC = new Float64Array([1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414]);

// what the last findPath() / flood() cost, for the tests (pops ≤ NX × NZ in a 44 × 30 room)
export const stats = { pops: 0, pushes: 0 };

// starting inside furniture (getting off the bed, a chair, something put down on her): the nearest
// free square, rings outward, the same order as ever. -1 when there is none within 13 squares.
function stepOut(b, NX, NZ, ax, az) {
  if (ax >= 0 && az >= 0 && ax < NX && az < NZ && !b[az * NX + ax]) return az * NX + ax;
  for (let r = 1; r < 14; r++) {
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const i = ax + di;
      const j = az + dj;
      if (i >= 0 && j >= 0 && i < NX && j < NZ && !b[j * NX + i]) return j * NX + i;
    }
  }
  return -1;
}

// From (sx, sz) to (tx, tz), flat-local: [[x, z], …] = the first square, every turn, the last
// square, then the target itself; null when there is no way (or the target is taken).
export function findPath(b, sx, sz, tx, tz) {
  const { X0, Z0, NX, NZ } = navIn(b);
  stats.pops = 0;
  stats.pushes = 0;
  const bx = Math.round((tx - X0) / G);
  const bz = Math.round((tz - Z0) / G);
  if (!(bx >= 0 && bz >= 0 && bx < NX && bz < NZ) || b[bz * NX + bx]) return null;
  const sk = stepOut(b, NX, NZ, Math.round((sx - X0) / G), Math.round((sz - Z0) / G));
  if (sk < 0) return null;
  const n = NX * NZ;
  scratch(n);
  gS.fill(Infinity, 0, n);
  from.fill(-1, 0, n);
  closed.fill(0, 0, n);
  hn = 0;
  seq = 0;
  const bk = bz * NX + bx;
  gS[sk] = 0;
  hpush(0, sk);
  while (hn > 0) {
    const k = hpop();
    if (closed[k]) continue; // a stale copy: this square went out already with a better cost
    closed[k] = 1;
    stats.pops++;
    if (k === bk) break;
    const i = k % NX;
    const j = (k - i) / NX;
    const gk = gS[k];
    for (let d = 0; d < 8; d++) {
      const di = DI[d];
      const dj = DJ[d];
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue;
      const nk = nj * NX + ni;
      if (b[nk]) continue;
      // no cutting a corner: both squares beside a diagonal step have to be free
      if (d > 3 && (b[j * NX + ni] || b[nj * NX + i])) continue;
      const g = gk + DC[d];
      if (g < gS[nk]) {
        gS[nk] = g;
        from[nk] = k;
        closed[nk] = 0;
        stats.pushes++;
        hpush(g + Math.hypot(bx - ni, bz - nj), nk);
      }
    }
  }
  if (gS[bk] === Infinity) return null;
  let len = 0;
  for (let k = bk; k !== -1; k = from[k]) chain[len++] = k;
  // forwards, keeping only the turns
  let k = chain[len - 1];
  let ai = k % NX;
  let aj = (k - ai) / NX;
  const out = [[X0 + ai * G, Z0 + aj * G]];
  for (let t = len - 2; t >= 1; t--) {
    k = chain[t];
    const bi = k % NX;
    const bj = (k - bi) / NX;
    const c = chain[t - 1];
    const ci = c % NX;
    const cj = (c - ci) / NX;
    if ((bi - ai) * (cj - aj) - (bj - aj) * (ci - ai) !== 0) { out.push([X0 + bi * G, Z0 + bj * G]); ai = bi; aj = bj; }
  }
  k = chain[0];
  out.push([X0 + (k % NX) * G, Z0 + ((k - (k % NX)) / NX) * G]);
  out.push([tx, tz]);
  return out;
}

// Every square that can be walked to from (sx, sz), in one pass: reach[k] = 1. A square is marked
// exactly when findPath() from the same start to it would not be null, so a search over many
// candidate spots (freeFloorSpot) asks this once instead of running findPath for each. Pass `out`
// (a Uint8Array at least NX × NZ long) to reuse an array; otherwise a new one comes back.
export function flood(b, sx, sz, out = null) {
  const nav = navIn(b);
  const { X0, Z0, NX, NZ } = nav;
  const n = NX * NZ;
  const reach = out && out.length >= n ? out.fill(0) : new Uint8Array(n);
  reach.nav = nav;
  stats.pops = 0;
  stats.pushes = 0;
  const sk = stepOut(b, NX, NZ, Math.round((sx - X0) / G), Math.round((sz - Z0) / G));
  if (sk < 0) return reach;
  scratch(n);
  let head = 0;
  let tail = 0;
  chain[tail++] = sk;
  reach[sk] = 1;
  while (head < tail) {
    const k = chain[head++];
    stats.pops++;
    const i = k % NX;
    const j = (k - i) / NX;
    for (let d = 0; d < 8; d++) {
      const ni = i + DI[d];
      const nj = j + DJ[d];
      if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue;
      const nk = nj * NX + ni;
      if (b[nk] || reach[nk]) continue;
      if (d > 3 && (b[j * NX + ni] || b[nj * NX + i])) continue;
      reach[nk] = 1;
      chain[tail++] = nk;
    }
  }
  return reach;
}

// A way to (tx, tz) for someone who HAS to get there: 拉拉 and 高市長 leaving through the front door
// (James 2026-12-06 三合院擴建: they leave the moment the crew is paid, with the cat watching, and
// must walk out, not vanish). findPath() first; when that fails because the free square nearest
// the start is a pocket with no way out (a seat boxed in between a sofa and a table: findPath only
// "steps out of the furniture" to the NEAREST free square), the walk starts from the nearest square
// the target can be reached from instead. null only when the target itself is taken or walled off.
export function pathOut(b, sx, sz, tx, tz) {
  const p = findPath(b, sx, sz, tx, tz);
  if (p) return p;
  const nav = navIn(b);
  const { X0, Z0, NX, NZ } = nav;
  const tk = cellOf(nav, tx, tz);
  if (tk < 0 || b[tk]) return null;
  const reach = flood(b, tx, tz);
  let best = -1;
  let bd = Infinity;
  for (let k = 0; k < NX * NZ; k++) {
    if (!reach[k]) continue;
    const i = k % NX;
    const dx = X0 + i * G - sx;
    const dz = Z0 + ((k - i) / NX) * G - sz;
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = k; }
  }
  if (best < 0) return null;
  const bi = best % NX;
  return findPath(b, X0 + bi * G, Z0 + ((best - bi) / NX) * G, tx, tz);
}

// How many path squares the front door reached BEFORE that it does not reach AFTER (James
// 2026-12-06 三合院擴建: the squares a staircase cuts off, for the preview's warning). `before` and
// `after` are rect lists as blockedGridOf takes them ([x0, x1, z0, z1, pad]); the squares the
// new things themselves cover (blocked after) are not counted. sh = the room's shell.
export function lostCells(sh, before, after, from = [0, -7.5]) {
  const nav = navOf(sh);
  const b0 = blockedGridOf(nav, before);
  const b1 = blockedGridOf(nav, after);
  const r0 = flood(b0, from[0], from[1]);
  const r1 = flood(b1, from[0], from[1]);
  let n = 0;
  for (let k = 0; k < r0.length; k++) if (r0[k] && !r1[k] && !b1[k]) n++;
  return n;
}
