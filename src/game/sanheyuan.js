// 三合院 two-tier expansion (James 2026-12-06 三合院擴建): the numbers, and the move of everything
// indoors into the bigger rooms.
//
// Tier 1 makes the 正身 and both 護龍 wider and deeper (indoors ×1.5: 正身 28×20 → 44×30, a wing
// 12×14 → 20×22, the 收藏室 12×12 → 20×18); tier 2 puts a second floor on. What a save has is
// save.data.sanheyuan = { tier, job, done, reveal, hotel, fail }; no key means tier 0 and nothing
// here does anything.
//
// This module imports NOTHING (no THREE, no save, no DOM): it runs before the world is built, when
// the page loads, and in node for the unit tests. What a piece of furniture measures comes in as
// `fp(id, q)` (furniture.js footprintOf).
//
// How the furniture moves (the owner's rule: "a piece hugging a wall stays on that wall, the rest
// move in proportion, whatever then collides is pushed to the nearest free spot, and if there is
// none it goes to storage; nothing is ever lost or made twice"):
// - every grid line of the old room maps to a grid line of the new one (lineMap); between two
//   lines positions are stretched evenly (posMap). A square becomes one or two squares, never less,
//   so no gap between two things ever gets smaller;
// - partitions, doorways, floors, windows, the doorways to other rooms and every piece go through
//   that same map, so a piece keeps its room, its side of every partition and its clearance;
// - a piece within HUG of a wall keeps its gap to that wall; one left standing in a doorway goes
//   with the doorway (a doorway stays one square wide: one of the two its square may have become);
// - last, everything is checked against the game's own rects (the partitions half a unit thick,
//   the fixed wall of the 正身, the door, the stair, the doorways), with the game's own strict
//   comparisons; what is in the way is moved to the nearest free spot in the same room of the
//   house, or put in storage. A piece that only the last bit of a float turns down where it
//   belongs is put a tenth beside it and not counted as moved.
//
// applySanheyuan() does all of it on a copy and hands back a patch, or changes nothing at all.

export const TIERS = {
  1: { fish: 1500, days: 2, mats: { brick: 200, cement: 140, wood: 50, glass: 10 } },
  2: { fish: 4000, days: 5, mats: { brick: 480, cement: 360, wood: 160, glass: 24, paint: 20 } },
};
export const tierOf = (d) => d?.sanheyuan?.tier || 0;
// the highest tier this build can build. A job of a tier this build does not know (a save that came
// over the cloud from a newer build) is left alone: no closed house, no apply, the job stays in the
// save for the build that knows it (James 2026-12-06 三合院擴建; the second-floor build says 2)
export const MAX_TIER = 1;
export const jobOf = (d) => { const j = d?.sanheyuan?.job; return j && (j.tier || 1) <= MAX_TIER ? j : null; };

// every number of the house outdoors: written by the exterior package (P2), merged in by the lead
// 慢慢旅社 behind the house: the same place for every tier (a street that wants to be a home street
// keeps this and the tier-1 菜圃 free: see `need` below)
// (its ground floor is an open porch from the front, z 35, back to lobbyZ, between side walls 0.6 thick)
const HOTEL = { rect: [-10, 10, 35, 47], apron: [-12, 12, 30, 35], door: [0, 35], h: 9.5, lobbyZ: 40.6, wallT: 0.6 };

// Every exterior number, for one tier. Tier 0 returns today's literals exactly (f = 1), so a save
// that has not bought the enlargement runs the very same numbers as before.
export function homeDims(tier = 0) {
  const big = tier >= 1;
  const f = big ? 1.3 : 1; // footprints scale about the frame origin (the 埕's front centre); heights do not
  const s = (v) => (big ? Math.round(v * f * 1000) / 1000 : v);
  const MAIN = [-14, 14, 12, 20].map(s); // 正身 [x0, x1, z0, z1]
  const WL = [-14, -8, 0, 12].map(s); // the two 護龍
  const WR = [8, 14, 0, 12].map(s);
  const ZF = big ? MAIN[2] - 0.1 : 11.9; // the face of the middle bay: a hand's width proud of the side bays, whatever the size
  const inner = WR[0]; // the wings' faces on the 埕: x = ±inner
  // the base 菜圃: beside the right wing as always, or (tier 1) behind the 擴建菜圃, moved by (+12, +23.5)
  const dx = big ? 12 : 0;
  const dz = big ? 23.5 : 0;
  const rect = { x0: 16.5 + dx, x1: 27.5 + dx, z0: -1 + dz, z1: 16 + dz };
  // where the fence is open: at its front corner on the house's side (as always), or, once it stands
  // behind the 擴建菜圃 (whose back fence is 1.5 away along z0), on the −x side facing the open ground
  const gate = big ? { side: 'x0', z0: 29, z1: 33 } : { side: 'x0', z0: rect.z0, z1: rect.z0 + 3 };
  return {
    tier, f,
    MAIN, WL, WR,
    BAY: s(4.4), // half the width of the 正廳 (the taller middle bay)
    ZF,
    // (tier 2 raises these; the shell builder takes them as parameters and hangs the door dressing
    // from wallH.mid)
    wallH: { mid: 5.6, side: 4.6, wing: 4.0 },
    rise: s(2.2), // the roof's rise grows with the depth, so the pitch stays
    solidH: { main: 7, wing: 6.2 },
    storeys: 1,
    // windows and doors on the faces toward the 埕: [x, z] of the +x one, the −x one mirrors it
    sideWin: [s(6.3), ZF],
    wingWin: [big ? inner - 0.1 : 7.9, s(4)],
    wingDoor: [big ? inner - 0.1 : 7.9, s(9)],
    inner,
    // the 埕's brick paving (under both wings too), its texture's repeat, the jar and the bench
    yard: { w: s(28), d: s(12), x: 0, z: s(6), rep: big ? [9, 4] : [7, 3] },
    jar: [s(-5.5), s(9)],
    bench: [s(4.5), s(9.5)],
    apronW: s(30), // the driveway in front; it is always 9 deep (z -9..0)
    lobbyIn: [0, big ? ZF - 1.9 : 10], // the door into the house
    lobbyOut: [0, big ? ZF - 3.4 : 8.5], // where the cat stands after coming out
    // z < 0 does not move with the tier: the car, the scooter, the 便當攤 and the mailbox stay
    carAt: [8, -4.5],
    motoAt: [-1.5, -5],
    crew: [s(-5), s(10)], // the building crew, by the 正身's door
    farm: {
      rect, gate,
      plots: [2.5, 7.5, 12.5].map((z) => [22 + dx, z + dz]), // centres; each plot is 9 along x by 3.6
      tap: [17.6 + dx, 15.2 + dz],
    },
    // the garage ramp beside the left wing (z 2..14.3): half-widths about its centre line RX.
    // Tier 1: the wing comes out to x −18.2 and the 五金行 stands at −24, so the ramp is 5.4 wide
    // (x −23.8..−18.4) with thin walls; the slope itself stays 5 wide because the car is 4.8.
    ramp: big
      ? { RX: -21.1, slope: 5, wallAt: 2.6, wallT: 0.2, back: 5.4, door: 4.9, fenceAt: 2.6, pit: 4.8, gate: [-17, -5] }
      : { RX: -19.2, slope: 8, wallAt: 4.4, wallT: 0.6, back: 8.8, door: 7, fenceAt: 4.5, pit: 8.6, gate: null },
    hotel: HOTEL,
    // the hotel's wooden signpost: in the gap between the right wing and the 菜圃's fence (tier 0),
    // or in the passage that the moved 菜圃 leaves beside the right wing (tier 1)
    signpost: big ? [23, -0.5] : [15.2, -0.6],
    // free ground the compound needs around it at this tier (for a street that wants to be home):
    // [x0, x1, z0, z1]
    need: {
      compound: [MAIN[0], MAIN[1], 0, MAIN[3]],
      farm: [rect.x0, rect.x1, rect.z0, rect.z1],
      hotel: [HOTEL.apron[0], HOTEL.apron[1], HOTEL.apron[2], HOTEL.rect[3]],
    },
  };
}

// ------------------------------------------------------------------ the rooms of a tier
// One table for everything indoors that used to be a literal. Where the numbers come from: each is
// the image of today's under the line map below (so migrated furniture can never land on them):
// - the 正身's fixed wall: line 5 (x = -4) → line 8 (x = -6); its doorway, square 6 (z 2..4), keeps
//   one doorway at square 9 (z 8..10)
// - windows: n [6,12] → [10,18]; w/e [-7,-1] → [-5,4]; the 浴室's w [-3,1] → [1,7]
// - doorways to other rooms: 廚房 e@2 → e@8, 浴室 w@3 → w@9, 收藏室 e@2 → e@8 (each new cut lies
//   inside the image of the old one)
// - the basement stair keeps its size and its corner: [x1 - 4.6, x1 - 0.4, -9.8, -6.6]
export function interiorSpec(tier, id) {
  if (tier < 1) return null; // callers fall back to today's literals
  return {
    home: {
      size: { nx: 22, nz: 15 }, winSpec: { n: [10, 18], w: [-5, 4], e: [-5, 4] },
      fixed: { i: 8, doors: [9] },
      exits: { kitchen: { wall: 'e', at: 8 }, bath: { wall: 'w', at: 9 } },
      stair: [17.4, 21.6, -9.8, -6.6],
    },
    'home:kitchen': { size: { nx: 10, nz: 11 }, winSpec: { w: [-5, 4], e: [-5, 4] } },
    'home:bath': { size: { nx: 10, nz: 11 }, winSpec: { w: [1, 7] }, exits: { collection: { wall: 'e', at: 8 } } },
    'home:collection': { size: { nx: 10, nz: 9 }, noWindows: true },
  }[id] || null;
}
// Indoors nobody asks "what tier is the save": they ask the HOUSE in front of them. A house that
// carries `size` is in tier-1 geometry; one that does not is a plain 14 × 10 layout, also after a
// migration that failed or in a half-old cloud copy.
export const specFor = (h, id) => (h?.size ? interiorSpec(1, id) : null);
// a home-base room the table does not know (an old 儲藏室): the same ×1.5, the half width in
// squares rounded so the room stays centred on the door
export function genericSpec(room) {
  const r = room || { x0: -14, x1: 14, z1: 10 };
  return { size: { nx: 2 * Math.round((1.5 * (r.x1 - r.x0)) / 4), nz: Math.round((1.5 * (r.z1 + 10)) / 2) } };
}

// ------------------------------------------------------------------ the map
// old grid line m (0..n, counted from the room's own first line) → new grid line. Halves go up.
// Steps of 1 or 2 squares, L(0) = 0, L(n) = n2.
export const lineMap = (n, n2) => Array.from({ length: n + 1 }, (_, m) => Math.round((m * n2) / n));
const r1 = (v) => { const r = Math.round(v * 10) / 10; return r === 0 ? 0 : r; };
const r2 = (v) => { const r = Math.round(v * 100) / 100; return r === 0 ? 0 : r; }; // (how far a wall piece sits off its wall: 0.02 for a 層板)
const int = (v, what) => { if (!Number.isInteger(v)) throw new Error(`sanheyuan: ${what} is not on the grid (${v})`); return v; };

// from = { x0, x1, z1 } the old shell (z0 = -10), to = a spec with `size`. → the two line maps and
// the position maps Px, Pz: piecewise linear between the lines, slope 1 or 2, so no distance
// shrinks. Outside the old room they carry on with slope 1.
export function posMap(from, to) {
  const n = int((from.x1 - from.x0) / 2, 'room width');
  const nz = int((from.z1 + 10) / 2, 'room depth');
  const nx2 = int(to.size.nx, 'new width');
  const nz2 = int(to.size.nz, 'new depth');
  if (n < 1 || nz < 1 || nx2 < n || nz2 < nz) throw new Error('sanheyuan: a room can only grow');
  const Lx = lineMap(n, nx2);
  const Lz = lineMap(nz, nz2);
  const axis = (L, cnt, o0, n0) => (c) => {
    const k = Math.min(cnt - 1, Math.max(0, Math.floor((c - o0) / 2)));
    const t = c - (o0 + 2 * k); // 0..2 inside the room
    const slope = t < 0 || t > 2 ? 1 : L[k + 1] - L[k];
    return t > 2 ? n0 + 2 * L[k + 1] + (t - 2) : n0 + 2 * L[k] + t * slope;
  };
  const Px = axis(Lx, n, from.x0, -nx2);
  const Pz = axis(Lz, nz, -10, -10);
  return { n, nz, nx2, nz2, Lx, Lz, Px, Pz, P: (x, z) => [r2(Px(x)), r2(Pz(z))], i0: int((from.x0 + 14) / 2, 'room x0'), from: { x0: from.x0, x1: from.x1, z0: -10, z1: from.z1 }, to: { x0: -nx2, x1: nx2, z0: -10, z1: -10 + 2 * nz2 } };
}
// the 正身's own map (28×20 → 44×30), for the spots that are literals in code (needs.js: where she
// eats, where the poop turns up)
let homeMap = null;
export const homeP = (x, z) => (homeMap || (homeMap = posMap({ x0: -14, x1: 14, z1: 10 }, interiorSpec(1, 'home')))).P(x, z);

// ------------------------------------------------------------------ a house's geometry, as the game sees it
// (the same arithmetic as build.js and home.js, kept here because this module imports nothing;
// build.js / home.js may take these instead of keeping a second copy)
const GRID0 = { x0: -14, z0: -10, cell: 2, nx: 14, nz: 10 };
const T_WALL = 0.5; // build.js T: how thick a partition is
const ENTRY = [-3.2, 3.2, -10, -6.4]; // build.js ENTRY: by the front door nothing stands
const WINDOWS0 = { n: [6, 12], w: [-7, -1], e: [-7, -1] }; // build.js WINDOWS
const EXIT_HALF = 1.7; // build.js EXIT_HALF
const gridOfH = (h) => (h?.size ? { x0: -h.size.nx, z0: -10, cell: 2, nx: h.size.nx, nz: h.size.nz } : GRID0);
const shellOfH = (h) => { const g = gridOfH(h); return h?.room ? { x0: h.room.x0, x1: h.room.x1, z0: g.z0, z1: h.room.z1 } : { x0: g.x0, x1: g.x0 + g.nx * 2, z0: g.z0, z1: g.z0 + g.nz * 2 }; };
const windowSpecH = (h) => (h?.noWindows ? {} : h?.winSpec || (h?.room ? { w: WINDOWS0.w, e: WINDOWS0.e } : WINDOWS0));
const exitRectH = (h, e) => { const sh = shellOfH(h); return e.wall === 'e' ? [sh.x1 - 2.8, sh.x1, e.at - EXIT_HALF, e.at + EXIT_HALF] : [sh.x0, sh.x0 + 2.8, e.at - EXIT_HALF, e.at + EXIT_HALF]; };
// the fixed wall of a house: none, its own (a migrated 正身), or the 三合院's old one on line 5
const fixedOfH = (h) => (h?.noFixed ? null : h?.fixed || { i: 5, doors: [6] });
const stairRectsH = (h) => [...(h?.stair ? [h.stair] : []), ...(h?.stairs || [])];
const overlap = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
const parseEdge = (k) => { const [t, a, b] = String(k).split(','); return { t, i: +a, j: +b }; };

// build.js edgeRect / postRects as functions of a grid { x0, z0 } (edge keys: 'v,i,j' = the line
// x = x0 + 2i from z0 + 2j to + 2; 'h,i,j' = the line z = z0 + 2j from x0 + 2i to + 2)
function edgeEnds(g, k) {
  const { t, i, j } = parseEdge(k);
  if (t === 'v') return { t, x0: g.x0 + i * 2, z0: g.z0 + j * 2, x1: g.x0 + i * 2, z1: g.z0 + (j + 1) * 2 };
  return { t, x0: g.x0 + i * 2, z0: g.z0 + j * 2, x1: g.x0 + (i + 1) * 2, z1: g.z0 + j * 2 };
}
export function edgeRectOf(g, k, pad = T_WALL / 2) {
  const e = edgeEnds(g, k);
  return [Math.min(e.x0, e.x1) - pad, Math.max(e.x0, e.x1) + pad, Math.min(e.z0, e.z1) - pad, Math.max(e.z0, e.z1) + pad];
}
// doorway posts: the wall ends either side of a 1.7-wide gap
export function postRectsOf(g, k) {
  const e = edgeEnds(g, k);
  const t = T_WALL / 2;
  if (e.t === 'v') return [[e.x0 - t, e.x0 + t, e.z0 - t, e.z0 + 0.15], [e.x0 - t, e.x0 + t, e.z1 - 0.15, e.z1 + t]];
  return [[e.x0 - t, e.x0 + 0.15, e.z0 - t, e.z0 + t], [e.x1 - 0.15, e.x1 + t, e.z0 - t, e.z0 + t]];
}
// home.js FIXED_3HY without the entry: the fixed wall as furniture sees it (0.3 either side, posts
// at its doorway), for a grid and a `fixed` = { i, doors }
export function fixedRectsOf(g, fixed) {
  if (!fixed) return [];
  const X = g.x0 + 2 * fixed.i;
  const out = [];
  for (let j = 0; j < g.nz; j++) {
    if (fixed.doors.includes(j)) continue;
    out.push([X - 0.3, X + 0.3, -10 + j * 2 - 0.3, -10 + j * 2 + 2.3]);
  }
  for (const j of fixed.doors) out.push([X - 0.3, X + 0.3, -10 + j * 2 - 0.3, -10 + j * 2 + 0.2], [X - 0.3, X + 0.3, -10 + j * 2 + 1.8, -10 + j * 2 + 2.3]);
  return out;
}
// the wall and doorway edges of a house as build.js loads them: the stored ones plus the fixed wall
function edgeSets(h) {
  const g = gridOfH(h);
  const fx = fixedOfH(h);
  const fw = fx ? Array.from({ length: g.nz }, (_, j) => `v,${fx.i},${j}`) : [];
  const fd = fx ? fx.doors.map((j) => `v,${fx.i},${j}`) : [];
  const fixed = new Set(fw);
  const walls = new Set([...(h?.walls || []), ...fw]);
  const doors = new Set([...(h?.doors || []).filter((k) => !fixed.has(k)), ...fd]);
  return { g, walls, doors };
}
// Everything a floor piece must keep clear of in a house, in the game's own numbers:
// room (the shell 0.1 in, home.js ROOM), the entry, the fixed wall, stairs, the doorways to other
// rooms, and build.blockRects() (a partition ± 0.25, the two posts of a doorway).
export function staticsOf(h) {
  const { g, walls, doors } = edgeSets(h);
  const sh = shellOfH(h);
  const wallRects = [];
  for (const k of walls) { if (doors.has(k)) wallRects.push(...postRectsOf(g, k)); else wallRects.push(edgeRectOf(g, k)); }
  return {
    g, sh,
    room: { x0: sh.x0 + 0.1, x1: sh.x1 - 0.1, z0: sh.z0 + 0.1, z1: sh.z1 - 0.1 },
    entry: ENTRY,
    fixed: fixedRectsOf(g, fixedOfH(h)),
    stairs: stairRectsH(h),
    exits: (h?.exits || []).map((e) => exitRectH(h, e)),
    walls: wallRects,
  };
}
// Every wall a piece can hang on (home.js wallDefs + build.js wallFaces): the three outside walls
// with their door / window / doorway cuts, and both faces of every partition line, by key.
export function wallDefsOf(h) {
  const { g, walls, doors } = edgeSets(h);
  const sh = shellOfH(h);
  const ws = windowSpecH(h);
  const cut = (k) => [...(ws[k] ? [[ws[k][0] - 0.4, ws[k][1] + 0.4]] : []), ...(h?.exits || []).filter((e) => e.wall === k).map((e) => [e.at - EXIT_HALF, e.at + EXIT_HALF])];
  const out = {
    n: { axis: 'x', at: -10, dir: 1, segs: [[sh.x0 + 0.2, sh.x1 - 0.2]], blocked: [[-2.8, 2.8], ...cut('n')] },
    w: { axis: 'z', at: sh.x0, dir: 1, segs: [[sh.z0 + 0.2, sh.z1 - 0.2]], blocked: cut('w') },
    e: { axis: 'z', at: sh.x1, dir: -1, segs: [[sh.z0 + 0.2, sh.z1 - 0.2]], blocked: cut('e') },
  };
  const lines = {};
  for (const k of walls) {
    if (doors.has(k)) continue;
    const e = edgeEnds(g, k);
    const c = e.t === 'v' ? e.x0 : e.z0;
    const span = e.t === 'v' ? [e.z0, e.z1] : [e.x0, e.x1];
    (lines[`${e.t}${c}`] || (lines[`${e.t}${c}`] = { t: e.t, c, spans: [] })).spans.push(span);
  }
  for (const L of Object.values(lines)) {
    L.spans.sort((a, b) => a[0] - b[0]);
    const segs = [];
    for (const sp of L.spans) { const last = segs[segs.length - 1]; if (last && sp[0] <= last[1] + 0.01) last[1] = Math.max(last[1], sp[1]); else segs.push([...sp]); }
    const trimmed = segs.map(([a, b]) => [a + T_WALL / 2 + 0.05, b - T_WALL / 2 - 0.05]).filter(([a, b]) => b - a > 0.8);
    if (!trimmed.length) continue;
    for (const dir of [1, -1]) out[`p${L.t}${L.c}${dir > 0 ? '+' : '-'}`] = { partition: true, axis: L.t === 'v' ? 'z' : 'x', at: L.c + (dir * T_WALL) / 2, dir, segs: trimmed, blocked: [] };
  }
  return out;
}
// The rooms of a house: its squares, flood-filled, stopped by partitions, doorways (counted as
// walls) and the fixed wall. → { g, i0, i1, nz, id: Int16Array (one per grid square, -1 outside the
// room), n }
export function regionsOf(h) {
  const { g, walls } = edgeSets(h);
  const sh = shellOfH(h);
  const i0 = Math.round((sh.x0 - g.x0) / 2);
  const i1 = Math.round((sh.x1 - g.x0) / 2);
  const nz = Math.round((sh.z1 - g.z0) / 2);
  const id = new Int16Array(g.nx * Math.max(g.nz, nz)).fill(-1);
  let n = 0;
  for (let j = 0; j < nz; j++) for (let i = i0; i < i1; i++) {
    if (id[j * g.nx + i] >= 0) continue;
    const stack = [[i, j]];
    id[j * g.nx + i] = n;
    while (stack.length) {
      const [a, b] = stack.pop();
      const nb = [[a + 1, b, `v,${a + 1},${b}`], [a - 1, b, `v,${a},${b}`], [a, b + 1, `h,${a},${b + 1}`], [a, b - 1, `h,${a},${b}`]];
      for (const [x, z, k] of nb) {
        if (x < i0 || x >= i1 || z < 0 || z >= nz || id[z * g.nx + x] >= 0 || walls.has(k)) continue;
        id[z * g.nx + x] = n;
        stack.push([x, z]);
      }
    }
    n++;
  }
  return { g, i0, i1, nz, id, n };
}
const regionAt = (R, x, z) => {
  const i = Math.floor((x - R.g.x0) / 2);
  const j = Math.floor((z - R.g.z0) / 2);
  return i >= R.i0 && i < R.i1 && j >= 0 && j < R.nz ? R.id[j * R.g.nx + i] : -1;
};

// ------------------------------------------------------------------ one house (C3)
// a 施工預覽 left open keeps the house from before it in house.draftOf (a JSON string) and
// createBuild puts that back when the game opens: THAT is the house, the draft was never paid for
export function committedHouse(h) {
  if (!h || !('draftOf' in h)) return h;
  let orig = null;
  try { orig = JSON.parse(h.draftOf); } catch { orig = null; }
  const out = orig && typeof orig === 'object' ? orig : { ...h };
  delete out.draftOf;
  return out;
}
// the old shell of a house, for migrateLayout's `from`
export function oldGeom(house) {
  const h = committedHouse(house);
  const sh = h?.room ? { x0: h.room.x0, x1: h.room.x1, z1: h.room.z1 } : { x0: -14, x1: 14, z1: 10 };
  return h?.noFixed ? sh : { ...sh, fixed: { i: 5, doors: [6] } };
}
// is an edge of the old house inside its room? (not on the shell's own lines, not beyond them: a
// stored edge that is, is dropped by the move)
function edgeInRoom(k, M) {
  const { t, i, j } = parseEdge(k);
  const a = i - M.i0;
  return t === 'v' ? a >= 1 && a <= M.n - 1 && j >= 0 && j < M.nz : t === 'h' && a >= 0 && a < M.n && j >= 1 && j <= M.nz - 1;
}
function migrateHouse(h, from, to, M, opt) {
  const { Lx, Lz, n, nz, nx2, nz2, i0 } = M;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const doorAt = (m, cnt, cnt2, L) => clamp(Math.floor(((m + 0.5) * cnt2) / cnt), L[m], L[m + 1] - 1);
  const inV = (a, b) => a >= 1 && a <= n - 1 && b >= 0 && b < nz;
  const inH = (a, b) => a >= 0 && a < n && b >= 1 && b <= nz - 1;
  // walls: a wall on a line stays on that line's image and covers the whole image of its square
  const walls = new Set();
  const doorOf = (k) => {
    const { t, i, j } = parseEdge(k);
    const a = i - i0;
    if (t === 'v') return inV(a, j) ? `v,${Lx[a]},${doorAt(j, nz, nz2, Lz)}` : null;
    return t === 'h' && inH(a, j) ? `h,${doorAt(a, n, nx2, Lx)},${Lz[j]}` : null;
  };
  for (const k of h.walls || []) {
    const { t, i, j } = parseEdge(k);
    const a = i - i0;
    if (t === 'v' && inV(a, j)) for (let b2 = Lz[j]; b2 < Lz[j + 1]; b2++) walls.add(`v,${Lx[a]},${b2}`);
    else if (t === 'h' && inH(a, j)) for (let a2 = Lx[a]; a2 < Lx[a + 1]; a2++) walls.add(`h,${a2},${Lz[j]}`);
  }
  // doorways: ONE doorway per doorway (the count stays, a doorway stays 2 wide); the other half of
  // a square that doubled is wall, so every room stays closed
  const doors = [];
  const doorTo = new Map(); // old doorway → new doorway (the furniture pass asks: a piece standing in a doorway goes with it)
  for (const k of h.doors || []) { const d = doorOf(k); if (!d) continue; doorTo.set(k, d); if (!doors.includes(d)) doors.push(d); }
  // floor: every new square takes the code of the old square it lies in
  const old = String(h.floor || '');
  const floor = new Array(nx2 * nz2);
  for (let b = 0; b < nz; b++) for (let a = 0; a < n; a++) {
    const c = old[b * 14 + a + i0] || 'r';
    for (let j2 = Lz[b]; j2 < Lz[b + 1]; j2++) for (let i2 = Lx[a]; i2 < Lx[a + 1]; i2++) floor[j2 * nx2 + i2] = c;
  }
  const out = { ...h };
  delete out.draftOf;
  out.walls = [...walls];
  out.doors = doors;
  out.floor = floor.join('');
  // windows: always written out (with `room` set the game's default would drop the north window)
  if (to.winSpec) out.winSpec = JSON.parse(JSON.stringify(to.winSpec));
  else if (!h.noWindows && !to.noWindows) {
    const ws = windowSpecH(h);
    out.winSpec = {};
    for (const [k, sp] of Object.entries(ws)) out.winSpec[k] = k === 'n' ? [r1(M.Px(sp[0])), r1(M.Px(sp[1]))] : [r1(M.Pz(sp[0])), r1(M.Pz(sp[1]))];
  }
  if (from.fixed && !h.noFixed) {
    const a = from.fixed.i - i0;
    out.fixed = to.fixed ? { i: to.fixed.i, doors: [...to.fixed.doors] } : a >= 1 && a <= n - 1 ? { i: Lx[a], doors: from.fixed.doors.filter((j) => j >= 0 && j < nz).map((j) => doorAt(j, nz, nz2, Lz)) } : undefined;
    if (!out.fixed) { delete out.fixed; out.noFixed = true; } // (the old wall lay outside this room)
    else from.fixed.doors.forEach((j, q) => { if (out.fixed.doors[q] != null) doorTo.set(`v,${from.fixed.i},${j}`, `v,${out.fixed.i},${out.fixed.doors[q]}`); });
  }
  if (h.exits) out.exits = h.exits.map((e) => ({ ...e, at: to.exits?.[e.room]?.at ?? r1(M.Pz(e.at)) }));
  // the basement stair (正身): the saved house can lack it at this moment (basement.js writes it
  // when the game has loaded; cancelling a draft can put back a house from before the dig)
  if (to.stair && (h.stair || opt.stair)) out.stair = [...to.stair];
  else if (h.stair) {
    // a stair the table does not place: same size, same distance from the nearer side wall, and
    // from the door wall when it stands by it
    const [a, b, c, d] = h.stair;
    const x0 = a - from.x0 <= from.x1 - b ? M.to.x0 + (a - from.x0) : M.to.x1 - (from.x1 - b) - (b - a);
    const z0 = c + 10 <= 1 ? c : M.Pz(c);
    out.stair = [r1(x0), r1(x0 + (b - a)), r1(z0), r1(z0 + (d - c))];
  }
  out.size = { nx: nx2, nz: nz2 };
  out.room = { x0: -nx2, x1: nx2, z1: -10 + 2 * nz2 };
  return { house: out, doorTo };
}

// ------------------------------------------------------------------ the furniture of one layout (C4)
const HUG = 0.6;
const EPS = 1e-6;
const byUid = (a, b) => (a.r.uid || 0) - (b.r.uid || 0) || a.idx - b.idx;
const rectAt = (x, z, f) => [x - f.hw, x + f.hw, z - f.hd, z + f.hd];

// what blocks a floor piece at `rect`: null, or { kind, rect }
function blockerOf(rect, S, placed, self) {
  const R = S.room;
  if (rect[0] < R.x0 || rect[1] > R.x1 || rect[2] < R.z0 || rect[3] > R.z1) return { kind: 'room', rect: null };
  if (overlap(rect, S.entry)) return { kind: 'entry', rect: S.entry };
  for (const f of S.fixed) if (overlap(rect, f)) return { kind: 'fixed', rect: f };
  for (const f of S.stairs) if (overlap(rect, f)) return { kind: 'stair', rect: f };
  for (const f of S.exits) if (overlap(rect, f)) return { kind: 'exit', rect: f };
  for (const f of S.walls) if (overlap(rect, f)) return { kind: 'wall', rect: f };
  for (const p of placed) if (p !== self && overlap(rect, p.rect)) return { kind: 'piece', rect: p.rect };
  return null;
}
// the wall planes of the OLD house a piece can hug, each with where it is in the new one
function hugPlanes(h0, h1, S0, M, doorTo) {
  const xs = [];
  const zs = [];
  // a face of a wall rect sits a fixed bit off a grid line (0.25, 0.3, 0.15 …): it keeps that
  const img = (P, f) => { const line = 2 * Math.round(f / 2); return P(line) + (f - line); };
  const g0 = gridOfH(h0);
  const g1 = gridOfH(h1);
  const { walls, doors } = edgeSets(h0);
  // (the game's wall rects, staticsOf(h0).walls, less the edges the move drops: there is no wall
  // there afterwards to keep a gap to)
  const rects = [];
  for (const k of walls) { if (!edgeInRoom(k, M)) continue; if (doors.has(k)) rects.push(...postRectsOf(g0, k)); else rects.push(edgeRectOf(g0, k)); }
  for (const R of [...rects, ...S0.fixed]) {
    xs.push({ f: R[1], nf: img(M.Px, R[1]), a: R[2], b: R[3], face: 1 }, { f: R[0], nf: img(M.Px, R[0]), a: R[2], b: R[3], face: -1 });
    zs.push({ f: R[3], nf: img(M.Pz, R[3]), a: R[0], b: R[1], face: 1 }, { f: R[2], nf: img(M.Pz, R[2]), a: R[0], b: R[1], face: -1 });
  }
  // A doorway stays one square wide while its square may have become two, and the doorway may be
  // the second of the two. For a piece standing IN a doorway (its footprint crosses the wall's
  // line), whatever faces into the doorway from either end (its posts, the end of the wall beside
  // it, the fixed wall's 0.3) is where the NEW doorway has it: a ball or a small table left in a
  // doorway is still in it afterwards and not in the new piece of wall. `via` = [{ c: the line,
  // nf: the face's place for such a piece }].
  for (const k of doors) {
    const nk = walls.has(k) ? doorTo.get(k) : null;
    if (!nk) continue;
    const e = edgeEnds(g0, k);
    const e1 = edgeEnds(g1, nk);
    const c = e.t === 'v' ? e.x0 : e.z0; // the line the doorway is on
    const u0 = e.t === 'v' ? e.z0 : e.x0; // where it starts along that line, then and now
    const s = e1.t === 'v' ? e1.z0 : e1.x0;
    for (const p of e.t === 'v' ? zs : xs) {
      if (!(p.a < c + 0.3 + EPS && p.b > c - 0.3 - EPS)) continue; // (not on this line)
      const into = p.face > 0 ? p.f >= u0 - EPS && p.f <= u0 + 0.3 + EPS : p.f <= u0 + 2 + EPS && p.f >= u0 + 2 - 0.3 - EPS;
      if (into) (p.via || (p.via = [])).push({ c, nf: s + (p.f - u0) });
    }
  }
  xs.push({ f: S0.sh.x0, nf: M.to.x0, a: -Infinity, b: Infinity, face: 1, shell: true }, { f: S0.sh.x1, nf: M.to.x1, a: -Infinity, b: Infinity, face: -1, shell: true });
  zs.push({ f: S0.sh.z0, nf: M.to.z0, a: -Infinity, b: Infinity, face: 1, shell: true }, { f: S0.sh.z1, nf: M.to.z1, a: -Infinity, b: Infinity, face: -1, shell: true });
  return { xs, zs };
}
// one axis of a piece: [lo, hi] its footprint on this axis, [a, b] on the other. → the new centre
function hugAxis(planes, lo, hi, a, b, half, P, centre) {
  let L = null;
  let H = null;
  for (const p of planes) {
    if (!(p.a < b - EPS && p.b > a + EPS)) continue; // (beside the piece for more than a corner)
    const gap = p.face > 0 ? lo - p.f : p.f - hi;
    if (gap < -EPS || gap > HUG + EPS) continue;
    const cur = p.face > 0 ? L : H;
    if (!cur || gap < cur.gap - EPS || (Math.abs(gap - cur.gap) <= EPS && p.shell && !cur.p.shell)) { if (p.face > 0) L = { p, gap }; else H = { p, gap }; }
  }
  // wedged between two: the smaller gap; a tie goes to the outside wall, then to the low side
  let pick = L || H;
  if (L && H) pick = H.gap < L.gap - EPS || (Math.abs(H.gap - L.gap) <= EPS && H.p.shell && !L.p.shell) ? H : L;
  if (!pick) return { c: P(centre), hug: null };
  // (standing in a doorway: the face goes with the doorway)
  const door = pick.p.via?.find((v) => a < v.c + T_WALL / 2 - EPS && b > v.c - T_WALL / 2 + EPS);
  const nf = door ? door.nf : pick.p.nf;
  return { c: pick.p.face > 0 ? nf + pick.gap + half : nf - pick.gap - half, hug: { side: pick.p.face > 0 ? 'lo' : 'hi', gap: pick.gap, shell: !!pick.p.shell, face: nf } };
}
// The nearest free spot for a blocked floor piece. First right beside where it is: a tenth away
// (the game's own fine grid), then a hundredth. A piece that is flush where it stands can fail the
// game's strict float test by the last bit at its new numbers (19.1 + 0.8 > 19.9), and in a gap
// it fits exactly there is no tenth to give: a hundredth keeps it there instead of sending it to
// storage. Then rings every half unit out to the room's diagonal, 16 directions a ring starting
// away from what blocks it, spots snapped to the half-unit grid. null when there is none.
function nearestFree(e, cx, cz, blocker, S, placed, okRegion, nearOnly) {
  const mid = [(S.sh.x0 + S.sh.x1) / 2, (S.sh.z0 + S.sh.z1) / 2];
  const src = blocker.rect ? [(blocker.rect[0] + blocker.rect[1]) / 2, (blocker.rect[2] + blocker.rect[3]) / 2] : null;
  let a0 = src ? Math.atan2(cz - src[1], cx - src[0]) : Math.atan2(mid[1] - cz, mid[0] - cx);
  if (src && Math.abs(cz - src[1]) < EPS && Math.abs(cx - src[0]) < EPS) a0 = Math.atan2(mid[1] - cz, mid[0] - cx);
  const maxR = Math.hypot(S.sh.x1 - S.sh.x0, S.sh.z1 - S.sh.z0);
  const half = (v) => { const r = Math.round(v * 2) / 2; return r === 0 ? 0 : r; };
  for (let r = -1; r <= (nearOnly ? -0.5 : maxR); r += 0.5) {
    const near = r <= 0; // r = -1: a tenth; -0.5: a hundredth (then 0, where nothing is tried)
    if (r === 0) continue;
    const snap = r === -1 ? r1 : r === -0.5 ? r2 : half;
    const rad = r === -1 ? 0.1 : r === -0.5 ? 0.01 : r;
    for (let k = 0; k < 16; k++) {
      const ang = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
      const x = snap(cx + Math.cos(ang) * rad);
      const z = snap(cz + Math.sin(ang) * rad);
      if (blockerOf(rectAt(x, z, e.f), S, placed, e) || !okRegion(x, z)) continue;
      return { at: [x, z], near };
    }
  }
  return null;
}
// can a wall piece hang with its middle at `a` along the face W (half its width `half`, height y)?
function wallOk(W, key, a, half, y, hung, self) {
  if (!W) return false;
  if (!W.segs.some(([s0, s1]) => a - half >= s0 - 0.01 && a + half <= s1 + 0.01)) return false;
  if (W.blocked.some(([p, q]) => a - half < q && a + half > p)) return false;
  for (const o of hung) {
    if (o === self || o.key !== key) continue;
    if (Math.abs((o.r.y || 0) - y) < 1.4 && a - half < o.a + o.half && a + half > o.a - o.half) return false;
  }
  return true;
}

function moveItems(list, h0, h1, M, fp, itemsDone, doorTo) {
  const moved = [];
  const nudged = [];
  const stored = [];
  const S1 = staticsOf(h1);
  const defs = wallDefsOf(h1);
  const defs0 = itemsDone ? null : wallDefsOf(h0);
  const E = [];
  for (const [idx, raw] of (list || []).entries()) {
    if (!raw || raw.preview) continue; // a 試擺 piece was never bought: it just goes
    const r = { ...raw };
    E.push({ r, idx, f: fp(r.id, r.q || 0), cls: '', host: null, ox: r.x, oz: r.z, gone: false });
  }
  // ---- who is what
  for (const e of E) {
    if (!e.f) e.cls = 'unknown'; // not in the catalog: carried through untouched, takes part in nothing
    else if (e.r.wall) e.cls = 'wall';
    else if (e.r.parent != null) {
      e.host = E.find((o) => o !== e && o.f && o.r.uid === e.r.parent) || null;
      e.cls = e.host ? 'child' : 'orphan';
    }
  }
  const floorish = (o) => o.f && !o.cls && !o.f.flat;
  for (const e of E) {
    if (e.cls || !((e.r.y || 0) > 0.01)) continue;
    // up on something with no `parent` written (an old save): it rides with what it stands on
    e.host = E.find((o) => o !== e && floorish(o) && !((o.r.y || 0) > 0.01) && e.r.x >= o.r.x - o.f.hw && e.r.x <= o.r.x + o.f.hw && e.r.z >= o.r.z - o.f.hd && e.r.z <= o.r.z + o.f.hd) || null;
    if (e.host) e.cls = 'child';
  }
  for (const e of E) if (!e.cls) e.cls = e.f.flat ? 'flat' : 'floor';
  const put = (e, x, z) => { e.r.x = x; e.r.z = z; };
  const stow = (e) => { if (e.gone) return; e.gone = true; stored.push({ uid: e.r.uid, id: e.r.id }); };
  for (const e of E) if (e.cls === 'orphan') stow(e); // (what the game does with it when it loads)

  // ---- on the walls
  const hung = [];
  for (const e of E.filter((x) => x.cls === 'wall').sort(byUid)) {
    let key = e.r.wall;
    let x = e.r.x;
    let z = e.r.z;
    // (hanging on a wall that is not there, a partition taken down since: nothing to map it by)
    if (!itemsDone && !defs0[key]) { stow(e); continue; }
    if (!itemsDone) {
      // (along the wall to the hundredth, not the tenth: the game clamps a piece to the end of its
      // stretch of wall, which can be on a twentieth; rounding that away would push it off the end)
      if (key === 'n') x = r2(M.Px(x));
      else if (key === 'w') { z = r2(M.Pz(z)); x = r2(M.to.x0 + (x - M.from.x0)); }
      else if (key === 'e') { z = r2(M.Pz(z)); x = r2(M.to.x1 + (x - M.from.x1)); }
      else if (/^p[vh]-?[\d.]+[+-]$/.test(key)) {
        // a partition's face 'p' + v|h + the line's coordinate + the side: the line moves with the
        // map, the piece keeps its distance from it
        const t = key[1];
        const c = parseFloat(key.slice(2, -1));
        const c2 = r1(t === 'v' ? M.Px(c) : M.Pz(c));
        key = `p${t}${c2}${key.slice(-1)}`;
        if (t === 'v') { x = r2(c2 + (x - c)); z = r2(M.Pz(z)); } else { z = r2(c2 + (z - c)); x = r2(M.Px(x)); }
      }
    }
    const W = defs[key];
    const half = (fp(e.r.id, 0) || e.f).hw;
    const y = e.r.y || 0;
    let a = W ? (W.axis === 'x' ? x : z) : 0;
    const ideal = a;
    let near = false;
    if (!wallOk(W, key, a, half, y, hung, e)) {
      // along the same face, the nearest spot where it fits: first just back onto a stretch of
      // wall (what the game does with a piece dropped past the end), then in half-unit steps
      let found = null;
      if (W) {
        const ends = W.segs.filter((sg) => sg[1] - sg[0] >= 2 * half).map((sg) => r2(Math.min(sg[1] - half, Math.max(sg[0] + half, a)))).sort((p, q) => Math.abs(p - a) - Math.abs(q - a));
        for (const t of ends) if (Math.abs(t - a) < 0.5 && wallOk(W, key, t, half, y, hung, e)) { found = t; break; }
        // (two pieces side by side on a wall can read as overlapping by the last bit of a float
        // at their new numbers, as on the floor: a tenth, or a hundredth, is not "moved")
        for (const d of [0.1, 0.01]) for (const sg of [1, -1]) {
          const t = r2(a + sg * d);
          if (found == null && wallOk(W, key, t, half, y, hung, e)) { found = t; near = true; }
        }
        const far = Math.max(...W.segs.map((sg) => Math.max(Math.abs(sg[0] - a), Math.abs(sg[1] - a)))) + 0.5;
        for (let d = 0.5; d <= far && found == null; d += 0.5) for (const sg of [1, -1]) {
          const t = Math.round((a + sg * d) * 2) / 2;
          if (wallOk(W, key, t, half, y, hung, e)) { found = t; break; }
        }
      }
      if (found == null) { stow(e); continue; }
      a = found;
    }
    if (W.axis === 'x') x = a; else z = a;
    e.r.wall = key;
    put(e, x, z);
    e.key = key;
    e.a = a;
    e.half = half;
    hung.push(e);
    if (a !== ideal) (near ? nudged : moved).push({ uid: e.r.uid, id: e.r.id, from: [e.ox, e.oz], to: [x, z], ...(near ? { why: 'wall piece', ideal: W.axis === 'x' ? [ideal, z] : [x, ideal] } : {}) });
  }

  // ---- on the floor
  const S0 = itemsDone ? null : staticsOf(h0);
  const planes = itemsDone ? null : hugPlanes(h0, h1, S0, M, doorTo);
  const R0 = itemsDone ? null : regionsOf(h0);
  const R1 = regionsOf(h1);
  const ideal = (e) => {
    if (itemsDone) return [e.r.x, e.r.z];
    const rc = rectAt(e.ox, e.oz, e.f);
    const X = hugAxis(planes.xs, rc[0], rc[1], rc[2], rc[3], e.f.hw, M.Px, e.ox);
    const Z = hugAxis(planes.zs, rc[2], rc[3], rc[0], rc[1], e.f.hd, M.Pz, e.oz);
    e.hug = { x: X.hug, z: Z.hug };
    // (to the hundredth: a spot on the game's tenth stays on it, since every shift is a whole
    // number of tenths; a spot that was off it keeps its gap exactly instead of being rounded into a wall)
    return [r2(X.c), r2(Z.c)];
  };
  // the room of the house a piece is in (by its middle): it stays in that room's image
  const wantRegion = (e) => {
    if (itemsDone) return -1;
    const i = Math.floor((e.ox - R0.g.x0) / 2);
    const j = Math.floor((e.oz - R0.g.z0) / 2);
    if (i < R0.i0 || i >= R0.i1 || j < 0 || j >= R0.nz) return -1;
    return R1.id[M.Lz[j] * R1.g.nx + M.Lx[i - M.i0]];
  };
  const placed = [];
  const waiting = [];
  // first everything that is fine where the map puts it, then the ones in the way
  for (const e of E.filter((x) => x.cls === 'floor').sort(byUid)) {
    [e.cx, e.cz] = ideal(e);
    e.want = wantRegion(e);
    e.okRegion = (x, z) => e.want < 0 || regionAt(R1, x, z) === e.want;
    const rect = rectAt(e.cx, e.cz, e.f);
    const blk = blockerOf(rect, S1, placed, e) || (e.okRegion(e.cx, e.cz) ? null : { kind: 'region', rect: null });
    if (blk) { e.blk = blk; waiting.push(e); continue; }
    e.rect = rect;
    put(e, e.cx, e.cz);
    placed.push(e);
  }
  // The ones in the way, in two rounds: first those that only need a tenth (the float cases: they
  // are where they belong), then the ones that have to go somewhere else, around everything that
  // is settled.
  const settle = (e, nearOnly) => {
    // (what blocked it may have been another piece that has since been placed elsewhere: look again)
    const rect = rectAt(e.cx, e.cz, e.f);
    const blk = blockerOf(rect, S1, placed, e) || (e.okRegion(e.cx, e.cz) ? null : { kind: 'region', rect: null });
    const hit = blk ? nearestFree(e, e.cx, e.cz, blk, S1, placed, e.okRegion, nearOnly) : { at: [e.cx, e.cz] };
    if (!hit) return false;
    const at = hit.at;
    e.rect = rectAt(at[0], at[1], e.f);
    put(e, at[0], at[1]);
    placed.push(e);
    // a tenth to the side is not "moved" (nobody is told): `nudged` keeps it for the tests
    if (blk) (hit.near ? nudged : moved).push({ uid: e.r.uid, id: e.r.id, from: [e.ox, e.oz], to: at, why: blk.kind, ideal: [e.cx, e.cz] });
    return true;
  };
  const far = waiting.filter((e) => !settle(e, true));
  for (const e of far) if (!settle(e, false)) stow(e);
  // ---- rugs and other flat things: no collisions, only inside the room
  for (const e of E.filter((x) => x.cls === 'flat').sort(byUid)) {
    let [x, z] = ideal(e);
    const R = S1.room;
    const cl = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
    for (let n = 0; n < 4; n++) {
      const rc = rectAt(x, z, e.f);
      const bx = rc[0] < R.x0 ? 1 : rc[1] > R.x1 ? -1 : 0;
      const bz = rc[2] < R.z0 ? 1 : rc[3] > R.z1 ? -1 : 0;
      if (!bx && !bz) break;
      // back inside; if the last bit of a float still says "outside", a tenth further in
      if (bx) x = n ? r1(x + bx * 0.1) : r1(cl(x, R.x0 + e.f.hw, R.x1 - e.f.hw));
      if (bz) z = n ? r1(z + bz * 0.1) : r1(cl(z, R.z0 + e.f.hd, R.z1 - e.f.hd));
    }
    put(e, x, z);
  }
  // ---- what stands on something goes where that goes, into storage too
  const root = (e) => { let h = e; for (let n = 0; n < 6 && h.cls === 'child'; n++) h = h.host; return h.cls === 'child' ? null : h; };
  for (const e of E.filter((x) => x.cls === 'child').sort(byUid)) {
    const h = root(e);
    if (!h || h.gone) { stow(e); continue; }
    put(e, r2(e.ox + (h.r.x - h.ox)), r2(e.oz + (h.r.z - h.oz)));
  }
  // where a spot beside the layout went (a pile of dishes on a table): with the piece it is on
  const at = (x, z) => {
    if (itemsDone) return [x, z];
    let best = null;
    for (const e of E) {
      if (e.gone || !e.f || e.cls !== 'floor') continue;
      const rc = rectAt(e.ox, e.oz, e.f);
      if (x < rc[0] - 0.05 || x > rc[1] + 0.05 || z < rc[2] - 0.05 || z > rc[3] + 0.05) continue;
      if (!best || e.f.hw * e.f.hd < best.f.hw * best.f.hd) best = e;
    }
    return best ? [r2(x + (best.r.x - best.ox)), r2(z + (best.r.z - best.oz))] : M.P(x, z);
  };
  return { items: E.filter((e) => !e.gone).sort((a, b) => a.idx - b.idx).map((e) => e.r), moved, nudged, stored, at };
}

// One layout into its tier-1 geometry. Pure: `layout` is not touched.
//   layout  { house, homeItems, wall }
//   from    { x0, x1, z1, fixed?: { i, doors } }   the old shell (oldGeom(house))
//   to      interiorSpec(1, id), or genericSpec(room) for a room the table does not know
//   opt     { fp, itemsDone, stair }
//           fp(id, q) → { hw, hd, wall, flat } or null for an id not in the catalog
//           itemsDone: the furniture already stands in the new geometry (only the house is old):
//                      no map, just the check of every piece where it stands
//           stair:     the save has a basement or garage, so the 正身 gets its stairwell even if
//                      the saved house does not carry one right now
// → { layout, moved: [{ uid, id, from: [x, z], to: [x, z], why?, ideal? }], stored: [{ uid, id }],
//     nudged: [{ uid, id, from, to, why, ideal }], at(x, z) }
//   moved   pieces that were in the way of something and were put somewhere else
//   stored  pieces with no place left: the caller adds each to save.data.storage
//   nudged  pieces put a tenth (or, with no tenth to give, a hundredth) beside where the map had
//           them (`ideal`). The game compares floats strictly, so a piece exactly against a wall
//           can read as "in the wall" at its new numbers by the last bit (-21.6 - 0.3 < -21.9)
//           where the game itself would turn it down too; these are not reported to the player
//   at()    maps a spot kept beside the layout, such as a pile of dishes
export function migrateLayout(layout, from, to, opt = {}) {
  const { fp, itemsDone = false, stair = false } = opt;
  if (typeof fp !== 'function') throw new Error('sanheyuan: migrateLayout needs fp');
  if (!to?.size) throw new Error('sanheyuan: no target size');
  const src = JSON.parse(JSON.stringify(layout));
  const h0 = committedHouse(src.house);
  if (!h0) throw new Error('sanheyuan: a layout with no house');
  if (h0.size) throw new Error('sanheyuan: this house is already enlarged');
  const M = posMap(from, to);
  const { house: h1, doorTo } = migrateHouse(h0, from, to, M, { stair });
  if (h1.floor.length !== M.nx2 * M.nz2) throw new Error('sanheyuan: floor string of the wrong length');
  const res = moveItems(src.homeItems, h0, h1, M, fp, itemsDone, doorTo);
  return { layout: { ...src, house: h1, homeItems: res.items }, moved: res.moved, stored: res.stored, nudged: res.nudged, at: res.at };
}

// ------------------------------------------------------------------ every layout of the 三合院 (C6)
// the ids of the home base's layouts: the 正身 and EVERY room under realty.rooms.home, whatever it
// is called (an old save can still have a 儲藏室)
export const homeBaseIds = (d) => ['home', ...Object.keys(d?.realty?.rooms?.home || {}).map((k) => `home:${k}`)];
// where a layout lives right now: the layout showing is in d.house / d.homeItems, the others are
// put away (the put-away copy of the one showing is stale and never read: audit.js, realty.js)
function slotOf(d, id) {
  const act = d.realty?.active || 'home';
  if (act === id) return d.house ? { live: true, get: () => ({ house: d.house, homeItems: d.homeItems || [], wall: d.styles?.wall }), set: (L) => { d.house = L.house; d.homeItems = L.homeItems; } } : null;
  const o = id === 'home' ? d.realty?.homeData : d.realty?.rooms?.home?.[id.split(':')[1]];
  return o?.house ? { live: false, get: () => o, set: (L) => { o.house = L.house; o.homeItems = L.homeItems; } } : null;
}
// is there a home-base layout whose house or furniture is still in the old geometry?
export function needsMigration(d) {
  const done = d?.sanheyuan?.done || {};
  return homeBaseIds(d).some((id) => { const s = slotOf(d, id); return !!s && !(s.get().house.size && done[id]); });
}
// 'apply' (the player pressed the door of a finished job), 'heal' (tier ≥ 1 but a layout is still
// old: a hand-made or damaged copy; given up after three failures), or null
export function wantsApply(d) {
  const s = d?.sanheyuan;
  if (!s) return null;
  if (jobOf(d)?.apply) return 'apply';
  return (s.tier || 0) >= 1 && (s.fail?.n || 0) < 3 && needsMigration(d) ? 'heal' : null;
}
// Moves every layout of the home base in `d` (a working copy: it IS changed) into tier-1
// geometry, by the two markers: the house carries `size`, the furniture is listed in
// d.sanheyuan.done.
//   size no,  done no   the whole thing
//   size yes, done no   nothing to move (a wing built after tier 1): mark it
//   size no,  done yes  the house only; every piece is checked where it stands (it must never be
//                       mapped twice)
//   size yes, done yes  nothing
// report (optional) gets moved: [{ id, where }], stored: [{ id, n, where }] with where = the layout id.
export function migrateHomeBase(d, report, { fp } = {}) {
  const s = d.sanheyuan || (d.sanheyuan = {});
  const done = s.done || (s.done = {});
  const maps = {};
  const migrated = [];
  for (const id of homeBaseIds(d)) {
    const slot = slotOf(d, id);
    if (!slot) continue;
    const L = slot.get();
    if (L.house.size) { done[id] = 1; continue; }
    const from = oldGeom(L.house);
    const to = interiorSpec(1, id) || genericSpec(committedHouse(L.house).room);
    const r = migrateLayout(L, from, to, { fp, itemsDone: !!done[id], stair: id === 'home' && !!(d.basement?.room || d.basement?.garage) });
    slot.set(r.layout);
    if (r.stored.length && !d.storage) d.storage = {};
    for (const p of r.stored) d.storage[p.id] = (d.storage[p.id] || 0) + 1;
    if (report) {
      for (const m of r.moved) report.moved.push({ id: m.id, where: id });
      for (const p of r.stored) { const row = report.stored.find((q) => q.id === p.id && q.where === id); if (row) row.n++; else report.stored.push({ id: p.id, n: 1, where: id }); }
    }
    if (!done[id]) maps[id] = r.at;
    done[id] = 1;
    migrated.push(id);
  }
  // piles of dishes left on a table (kitchenlife.js: flat-local spots; no `room` = the family house)
  for (const t of d.dishes?.table || []) {
    const at = maps[t.room || d.realty?.family || 'home'];
    if (at && Number.isFinite(t.x) && Number.isFinite(t.z)) [t.x, t.z] = at(t.x, t.z);
  }
  return migrated;
}

// ------------------------------------------------------------------ the boot step (A3)
// every piece the save holds, by id: all layouts (as audit.js counts them) + storage; ids that are
// not in the catalog too; 試擺 pieces not (they were never bought)
export function idMultiset(d) {
  const out = {};
  const add = (list) => { for (const it of list || []) { if (!it || it.preview) continue; out[it.id] = (out[it.id] || 0) + 1; } };
  const R = d.realty || {};
  const act = R.active || 'home';
  add(d.homeItems);
  if (act !== 'home') add(R.homeData?.homeItems);
  for (const [h, rooms] of Object.entries(R.rooms || {})) for (const [r, v] of Object.entries(rooms || {})) if (`${h}:${r}` !== act) add(v?.homeItems);
  for (const [h, o] of Object.entries(R.owned || {})) if (h !== act) add(o?.data?.homeItems);
  if (act !== 'basement') add(d.basement?.roomData?.homeItems);
  for (const [id, n] of Object.entries(d.storage || {})) if (n > 0) out[id] = (out[id] || 0) + n;
  return out;
}
const sameCount = (a, b) => { const ka = Object.keys(a); return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]); };
const uniqueUids = (list) => { const s = new Set(); for (const r of list || []) { if (!r || r.preview) continue; if (s.has(r.uid)) return false; s.add(r.uid); } return true; };
const KEYS = ['house', 'homeItems', 'styles', 'realty', 'storage', 'dishes', 'basement', 'sanheyuan'];

// Applies a finished tier (a job the player has pressed the door of: job.apply), or heals a save
// whose tier is ≥ 1 with a layout still old. Transactional: it works on a copy of the part of the
// save it touches and returns that as a patch for save.update(), or it changes nothing.
//   → { tier }                              nothing to do
//   → { tier, applied, healed, patch }      patch = the eight top-level keys it may have changed
//   → { tier, failed: true, patch }         it threw: `d` is as it was, the tier is the old one,
//                                           the patch holds only `sanheyuan` (fail: { n, msg, at };
//                                           a job goes back to "ready" so the door can be pressed again)
// `d` itself is never changed. A save may carry sanheyuan.debugFail to make it throw (tests only).
export function applySanheyuan(d, { fp, now = 0 } = {}) {
  const s = d?.sanheyuan;
  if (!s) return { tier: 0 };
  const apply = !!jobOf(d)?.apply; // NOT "the job's time is up": a finished job waits for the door
  const heal = !apply && wantsApply(d) === 'heal';
  if (!apply && !heal) return { tier: s.tier || 0 };
  try {
    const w = {};
    for (const k of KEYS) if (d[k] !== undefined) w[k] = JSON.parse(JSON.stringify(d[k]));
    if (s.debugFail) throw new Error('debugFail');
    const before = idMultiset(w);
    const unique = {};
    for (const id of homeBaseIds(w)) { const sl = slotOf(w, id); if (sl) unique[id] = uniqueUids(sl.get().homeItems); }
    let report = null;
    if (apply) {
      w.sanheyuan.tier = Math.max(s.tier || 0, s.job.tier || 0);
      w.sanheyuan.job = null;
      report = { tier: w.sanheyuan.tier, moved: [], stored: [], day: Math.floor((now || 0) / 1440) + 1 };
    }
    if (w.sanheyuan.tier >= 1) migrateHomeBase(w, report, { fp });
    // nothing lost, nothing made twice: checked before anything is handed back
    if (!sameCount(idMultiset(w), before)) throw new Error('sanheyuan: the furniture count changed');
    for (const id of homeBaseIds(w)) {
      const sl = slotOf(w, id);
      if (!sl) continue;
      const L = sl.get();
      if (L.house.size && L.house.floor.length !== L.house.size.nx * L.house.size.nz) throw new Error(`sanheyuan: ${id} floor string of the wrong length`);
      if (unique[id] && !uniqueUids(L.homeItems)) throw new Error(`sanheyuan: ${id} has a uid twice`);
    }
    if (apply) w.sanheyuan.reveal = report;
    w.sanheyuan.fail = null;
    return { tier: w.sanheyuan.tier || 0, applied: apply, healed: heal, patch: w };
  } catch (e) {
    // `d` is untouched: the old layouts, the old tier
    const fail = { n: (s.fail?.n || 0) + 1, msg: String(e).slice(0, 200), at: now };
    let job = s.job || null;
    if (apply) { job = { ...s.job, ready: true }; delete job.apply; }
    return { tier: s.tier || 0, failed: true, patch: { sanheyuan: { ...JSON.parse(JSON.stringify(s)), job, fail } } };
  }
}
