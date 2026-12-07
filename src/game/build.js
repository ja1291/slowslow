import { offerErrand } from './errand.js';
import * as THREE from 'three';
import { HOME } from './world.js';
import { onTouchReset } from './input.js';
import { MATERIALS, BUILD_COST, STYLES } from './furniture.js';
import { edgeRectOf, postRectsOf } from './sanheyuan.js';

// Building the flat from a bare shell (James 2026-12-04: "從無到有", like the build mode of The
// Sims). The flat starts as a 毛胚屋: concrete floor, bare walls, empty window openings. In
// 布置 → 施工 you work on a 2-unit grid (14 × 10 squares; 4 squares make a 坪):
//   牆  drag along the grid lines to put up a partition wall (Sims-style wall tool)
//   門  tap a wall to turn it into a doorway
//   窗  tap one of the three openings in the outside walls to fit a window
//   地板 pick a floor, then tap a room to fill it, or drag a rectangle
//   粉刷 paint all the walls once (after that, wallpaper can go on)
//   拆除 tap a wall or doorway to take it down (half the materials come back)
// Everything costs materials (木板 磚塊 水泥 玻璃 油漆) from the 五金行, payday and 拉拉.
// Interior walls are lower than the outside ones (a dollhouse view) but a bit too high for the
// cat to jump over from the floor; 拉拉 walks through the doorways.

const H = HOME.x;
export const GRID = { x0: -14, z0: -10, cell: 2, nx: 14, nz: 10 };
// (James 2026-12-06 三合院擴建) The grid belongs to the house now: a layout that carries
// house.size = { nx, nz } (the enlarged 三合院: 正身 22 × 15, a wing 10 × 11) has that many squares,
// every other layout has the 14 × 10 above. Always centred on the front door and starting at the
// door wall (z = -10), so the door, ENTRY and everything by it never move.
export const gridOf = (h) => (h?.size ? { x0: -h.size.nx, z0: GRID.z0, cell: GRID.cell, nx: h.size.nx, nz: h.size.nz } : GRID);
// the grid of the layout that is showing: set by useGrid() whenever a house is swapped in
let { x0: X0, z0: Z0, nx: NX, nz: NZ } = GRID;
function useGrid(h) { const g = gridOf(h); X0 = g.x0; Z0 = g.z0; NX = g.nx; NZ = g.nz; return g; }
const CELL = GRID.cell;
const WALL_H = 5;
// the top of a doorway. It was 3.9; the family grew a neck and stand about 4.3 tall now, so their
// heads went through the lintel (James 2026-12-05 建模)
const DOOR_H = 4.5;
const T = 0.5;
// the way in from the lift: nothing gets built there
export const ENTRY = [-3.2, 3.2, -10, -6.4];
// window openings in the outside walls: side, from, to (along the wall)
export const WINDOWS = { n: [6, 12], w: [-7, -1], e: [-7, -1] };
export const FLOOR_TYPES = ['tile', 'wood', 'tatami', 'cement', 'check', 'terrazzo', 'hinoki', 'herring', 'marble'];
// the 三合院's 正身 (James 2026-12-04): a fixed wall splits it into the 大房間 (west) and the
// 客廳 (east, with the front door), a doorway between them. These can't be taken down.
export const FIXED_WALLS = Array.from({ length: 10 }, (_, j) => `v,5,${j}`);
export const FIXED_DOORS = ['v,5,6'];
// ...and of the house in front of you (James 2026-12-06 三合院擴建): the enlarged 正身 keeps its
// wall on its own line (house.fixed = { i, doors }: x = -6, one doorway), other houses have none
export const fixedOf = (h) => (h?.noFixed
  ? { walls: [], doors: [] }
  : h?.fixed
    ? { walls: Array.from({ length: gridOf(h).nz }, (_, j) => `v,${h.fixed.i},${j}`), doors: h.fixed.doors.map((j) => `v,${h.fixed.i},${j}`) }
    : { walls: FIXED_WALLS, doors: FIXED_DOORS });
// stairwells in a layout's floor: the basement stair (house.stair) and, later, the stairs up
// (house.stairs, the second floor). Nothing is built or stands there.
export const stairRects = (h) => [...(h?.stair ? [h.stair] : []), ...(h?.stairs || [])];
// a partition's rect and a doorway's two posts as plain arithmetic on a grid (the migration uses them)
export { edgeRectOf, postRectsOf };
export const MAT_KEYS = Object.keys(MATERIALS);
// lines on the floor every `step` across a rectangle (flat-local): the grids shown while editing.
// (The old GridHelper was a square one squashed to the room's depth, so its lines the short way
// did not sit on the real squares.)
export function floorGrid(x0, x1, z0, z1, step) {
  const pts = [];
  for (let x = x0; x <= x1 + 1e-6; x += step) pts.push(x, 0, z0, x, 0, z1);
  for (let z = z0; z <= z1 + 1e-6; z += step) pts.push(x0, 0, z, x1, 0, z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}
// A house's layout can be a smaller room in the same set (James 2026-12-04: the 護龍 wings, rooms
// added to a house): house.room = { x0, x1, z1 } on the grid, from the front door wall back to z1.
// Outside it nothing can be built, floored or furnished. Its side walls have the two side windows.
export const roomOfHouse = (h) => h?.room || null;
// (a room may say where its own window openings are: house.winSpec = { w: [z0, z1] }, James 2026-12-05,
// the bathroom's window is in the bathroom's part of the wing's wall)
export const windowSpec = (h) => (h?.noWindows ? {} : h?.winSpec || (h?.room ? { w: WINDOWS.w, e: WINDOWS.e } : WINDOWS));
// the inside edges of a house's outer walls
export const shellOf = (h) => { const g = gridOf(h); return h?.room ? { x0: h.room.x0, x1: h.room.x1, z0: g.z0, z1: h.room.z1 } : { x0: g.x0, x1: g.x0 + g.nx * CELL, z0: g.z0, z1: g.z0 + g.nz * CELL }; };
// Doorways in the outer walls that lead to another room of the house (house.exits = [{ wall: 'e' |
// 'w', at }]): the floor in front stays clear and nothing hangs there.
export const EXIT_HALF = 1.7;
export function exitRect(h, e) {
  const sh = shellOf(h);
  return e.wall === 'e' ? [sh.x1 - 2.8, sh.x1, e.at - EXIT_HALF, e.at + EXIT_HALF] : [sh.x0, sh.x0 + 2.8, e.at - EXIT_HALF, e.at + EXIT_HALF];
}

// (size = { nx, nz } for a layout on a bigger grid. Without one this is ALWAYS the 14 × 10 house,
// whatever layout is showing: a bought house, the basement or a new wing made while the cat stands
// in the enlarged 正身 must not take its grid. James 2026-12-06 三合院擴建)
export function freshHouse(size) {
  const g = size ? { nx: size.nx, nz: size.nz } : GRID;
  const h = { v: 1, walls: [], doors: [], windows: [], floor: 'r'.repeat(g.nx * g.nz), painted: false };
  if (size) { h.size = { nx: g.nx, nz: g.nz }; h.room = { x0: -g.nx, x1: g.nx, z1: GRID.z0 + CELL * g.nz }; }
  return h;
}
const FLOOR_CODE = { raw: 'r', tile: 't', wood: 'w', tatami: 'm', cement: 'c', check: 'k', terrazzo: 'z', hinoki: 'h', herring: 'e', marble: 'b' };
const CODE_FLOOR = Object.fromEntries(Object.entries(FLOOR_CODE).map(([k, v]) => [v, k]));

// ---- floor patterns, drawn square by square into one canvas (32 px a square) ----
const PX = 32;
const DRAW = {
  raw(g, x, y, i, j) {
    g.fillStyle = '#a9a7a1';
    g.fillRect(x, y, PX, PX);
    for (let k = 0; k < 14; k++) {
      g.fillStyle = (k + i + j) % 3 ? '#a2a09a' : '#b3b1ab';
      g.fillRect(x + ((k * 11 + i * 7) % PX), y + ((k * 7 + j * 5) % PX), 2, 1);
    }
  },
  tile(g, x, y) {
    g.fillStyle = '#eeeae2';
    g.fillRect(x, y, PX, PX);
    g.fillStyle = '#d2ccc0';
    g.fillRect(x, y, PX, 1);
    g.fillRect(x, y, 1, PX);
    g.fillRect(x, y + PX / 2, PX, 1);
    g.fillRect(x + PX / 2, y, 1, PX);
  },
  wood(g, x, y, i, j) {
    const tones = ['#d8b48a', '#cfa97d', '#ddbb92', '#c9a274'];
    for (let r = 0; r < 4; r++) {
      g.fillStyle = tones[(r + j * 4) % 4];
      g.fillRect(x, y + r * 8, PX, 8);
      g.fillStyle = '#b48c62';
      g.fillRect(x, y + r * 8, PX, 1);
      g.fillRect(x + ((r * 23 + i * 13) % PX), y + r * 8, 1, 8);
    }
  },
  tatami(g, x, y, i, j) {
    g.fillStyle = '#c9c98a';
    g.fillRect(x, y, PX, PX);
    g.fillStyle = '#b8b878';
    for (let k = 0; k < PX; k += 3) g.fillRect(x, y + k, PX, 1);
    g.fillStyle = '#4f6a4a';
    if (j % 2 === 0) g.fillRect(x, y, PX, 2);
    if (i % 2 === 0) g.fillRect(x, y, 2, PX);
  },
  cement(g, x, y, i, j) {
    g.fillStyle = '#b9b8b4';
    g.fillRect(x, y, PX, PX);
    for (let k = 0; k < 20; k++) {
      g.fillStyle = k % 2 ? '#b2b1ad' : '#c1c0bc';
      g.fillRect(x + ((k * 13 + i * 5) % PX), y + ((k * 7 + j * 3) % PX), 2, 1);
    }
  },
  check(g, x, y) {
    g.fillStyle = '#f2f0ea';
    g.fillRect(x, y, PX, PX);
    g.fillStyle = '#2f3036';
    g.fillRect(x, y, PX / 2, PX / 2);
    g.fillRect(x + PX / 2, y + PX / 2, PX / 2, PX / 2);
  },
  // graded finishes from the 五金行 (James 2026-12-04)
  terrazzo(g, x, y, i, j) {
    g.fillStyle = '#d9d3c7';
    g.fillRect(x, y, PX, PX);
    const cols = ['#8a7f70', '#b7a58a', '#f4f0e8', '#6f7a6a', '#c7826a'];
    for (let k = 0; k < 26; k++) {
      g.fillStyle = cols[(k + i * 3 + j) % cols.length];
      g.fillRect(x + ((k * 17 + i * 9) % (PX - 2)), y + ((k * 11 + j * 7) % (PX - 2)), 2 + (k % 2), 2);
    }
    g.fillStyle = '#bfb8aa';
    g.fillRect(x, y, PX, 1);
    g.fillRect(x, y, 1, PX);
  },
  hinoki(g, x, y, i, j) {
    const tones = ['#ecd9b4', '#e6d1a8', '#f0dfbe', '#e2cba0'];
    for (let r = 0; r < 2; r++) {
      g.fillStyle = tones[(r + j * 2 + i) % 4];
      g.fillRect(x, y + r * 16, PX, 16);
      g.fillStyle = '#d4bc8e';
      g.fillRect(x, y + r * 16, PX, 1);
      g.fillRect(x + ((r * 19 + i * 11) % PX), y + r * 16 + 6, 6, 1);
    }
  },
  herring(g, x, y) {
    const tones = ['#b07a4a', '#c08a58', '#a26e40', '#ba8452'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        g.fillStyle = tones[(r + c) % 4];
        if ((r + c) % 2) g.fillRect(x + c * 8, y + r * 8, 8, 4), g.fillRect(x + c * 8, y + r * 8 + 4, 8, 4);
        else g.fillRect(x + c * 8, y + r * 8, 4, 8), g.fillRect(x + c * 8 + 4, y + r * 8, 4, 8);
        g.fillStyle = '#8a5a32';
        g.fillRect(x + c * 8, y + r * 8, 8, 1);
        g.fillRect(x + c * 8, y + r * 8, 1, 8);
      }
    }
  },
  marble(g, x, y, i, j) {
    g.fillStyle = '#f3f1ed';
    g.fillRect(x, y, PX, PX);
    g.strokeStyle = '#c3bfb8';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y + ((i * 7 + j * 3) % PX));
    g.bezierCurveTo(x + 10, y + 4, x + 20, y + 28, x + PX, y + ((i * 5 + j * 11) % PX));
    g.stroke();
    g.fillStyle = '#d8d4cc';
    g.fillRect(x, y, PX, 1);
    g.fillRect(x, y, 1, PX);
  },
};

// a sample of a floor for shop lists: 3 x 3 squares of it
export function floorSample(g, type, size) {
  const d = DRAW[type] || DRAW.raw;
  g.save();
  g.scale(size / (PX * 3), size / (PX * 3));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) d(g, i * PX, j * PX, i, j);
  g.restore();
}

// ---- grid geometry ----
// edge keys: 'v,i,j' = the line x = X0 + i·2 between z = Z0 + j·2 and +2 (i 1..13)
//            'h,i,j' = the line z = Z0 + j·2 between x = X0 + i·2 and +2 (j 1..9)
function edgeEnds(k) {
  const [t, a, b] = k.split(',');
  const i = +a;
  const j = +b;
  if (t === 'v') return { t, x0: X0 + i * CELL, z0: Z0 + j * CELL, x1: X0 + i * CELL, z1: Z0 + (j + 1) * CELL };
  return { t, x0: X0 + i * CELL, z0: Z0 + j * CELL, x1: X0 + (i + 1) * CELL, z1: Z0 + j * CELL };
}
// edges in the order they lie: line by line, and along each line (for drawing a stretch as one box)
function byLine(p, q) {
  const [pt, pa, pb] = p.split(',');
  const [qt, qa, qb] = q.split(',');
  if (pt !== qt) return pt < qt ? -1 : 1;
  return pt === 'v' ? pa - qa || pb - qb : pb - qb || pa - qa;
}
function edgeRect(k, pad = T / 2) {
  const e = edgeEnds(k);
  return [Math.min(e.x0, e.x1) - pad, Math.max(e.x0, e.x1) + pad, Math.min(e.z0, e.z1) - pad, Math.max(e.z0, e.z1) + pad];
}
const validEdge = (k) => {
  const [t, a, b] = k.split(',');
  const i = +a;
  const j = +b;
  return t === 'v' ? i >= 1 && i <= NX - 1 && j >= 0 && j < NZ : j >= 1 && j <= NZ - 1 && i >= 0 && i < NX;
};
const overlap = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
// doorway posts: the wall ends either side of a 1.7-wide gap
function postRects(k) {
  const e = edgeEnds(k);
  if (e.t === 'v') return [[e.x0 - T / 2, e.x0 + T / 2, e.z0 - T / 2, e.z0 + 0.15], [e.x0 - T / 2, e.x0 + T / 2, e.z1 - 0.15, e.z1 + T / 2]];
  return [[e.x0 - T / 2, e.x0 + 0.15, e.z0 - T / 2, e.z0 + T / 2], [e.x1 - 0.15, e.x1 + T / 2, e.z0 - T / 2, e.z0 + T / 2]];
}
const costText = (cost) => Object.entries(cost).filter(([, n]) => n > 0).map(([k, n]) => `${MATERIALS[k].name} ${n}`).join('、');
const addCost = (a, b, n = 1) => { for (const [k, v] of Object.entries(b)) a[k] = (a[k] || 0) + v * n; return a; };

export function createBuild(scene, { city, world, save, game, camera, dom, home, player, lalaPos = () => null }) {
  if (!save.data.house) save.update({ house: freshHouse() });
  if (!save.data.mats) save.update({ mats: {} });
  const S = () => save.data.house;
  const M = () => save.data.mats;
  // the fixed walls belong to the 三合院 only; other houses (bought, or built on land) have none
  // (which line it is on comes from the house: fixedOf, James 2026-12-06 三合院擴建)
  const FW = () => fixedOf(S()).walls;
  const FD = () => fixedOf(S()).doors;
  // the cells of the layout's room (the whole grid, or the smaller room)
  const cells = () => { const sh = shellOf(S()); return { i0: (sh.x0 - X0) / CELL, i1: (sh.x1 - X0) / CELL, j0: 0, j1: (sh.z1 - Z0) / CELL }; };
  const inRoom = (i, j) => { const c = cells(); return i >= c.i0 && i < c.i1 && j >= c.j0 && j < c.j1; };
  const okEdge = (k) => {
    if (!validEdge(k)) return false;
    const [t, a, b] = k.split(',');
    const i = +a;
    const j = +b;
    const c = cells();
    return t === 'v' ? i > c.i0 && i < c.i1 && j >= c.j0 && j < c.j1 : j > c.j0 && j < c.j1 && i >= c.i0 && i < c.i1;
  };
  const roomCells = () => { const c = cells(); const out = []; for (let j = c.j0; j < c.j1; j++) for (let i = c.i0; i < c.i1; i++) out.push(j * NX + i); return out; };
  // the grid of the layout in the save, before anything reads it (James 2026-12-06 三合院擴建)
  let floorReady = false;
  function setGrid(h) { const g = useGrid(h); if (floorReady) fitFloor(g); return g; }
  setGrid(S());
  let fixed = new Set(FW());
  let walls = new Set([...S().walls, ...FW()]);
  let doors = new Set([...S().doors.filter((k) => !fixed.has(k)), ...FD()]);
  function loadSets() {
    fixed = new Set(FW());
    walls = new Set([...S().walls, ...FW()]);
    doors = new Set([...S().doors.filter((k) => !fixed.has(k)), ...FD()]);
  }
  if (S().draftOf) { try { save.data.house = JSON.parse(S().draftOf); } catch { delete S().draftOf; } setGrid(S()); loadSets(); }
  let tool = 'look';
  let floorType = 'tile';
  const undoStack = [];
  const hooks = { onChange: null };

  // ---------------------------------------------------------------- materials
  // ---- 施工預覽 (James 2026-12-04): try the work out first. While a draft is open nothing is
  // charged: what it would cost (and refund) adds up, new walls and doors show see-through, and
  // only 確認施工 spends the materials. The house before the draft is kept inside the save, so a
  // draft left open when the game closes is simply thrown away next time.
  // The draft's cost is worked out from the difference between the house now and the house before
  // the draft, never by adding up each step (James 2026-12-04: a player lost wood after trying
  // things out: a wall built and knocked down again inside a draft, or the same floor laid twice,
  // used to count every time; only what is actually different at 確認施工 is paid for now).
  let draft = null; // { orig: house before the draft, cost: { wood: n, ... }, walls: Set (shown see-through) }
  const realHas = (cost) => Object.entries(cost).every(([k, n]) => (M()[k] || 0) >= n);
  const has = (cost) => (draft ? true : realHas(cost));
  function missing(cost) {
    const out = {};
    for (const [k, n] of Object.entries(cost)) if ((M()[k] || 0) < n) out[k] = n - (M()[k] || 0);
    return out;
  }
  function realSpend(cost, sign = -1) {
    for (const [k, n] of Object.entries(cost)) M()[k] = Math.max(0, (M()[k] || 0) + sign * n);
    save.update({ mats: M() });
  }
  function spend(cost, sign = -1) {
    if (draft) return; // the draft's cost is worked out from the house itself, see draftDiff
    realSpend(cost, sign);
    // remembered with the step, so 復原 gives back exactly this (and not materials got since)
    const top = undoStack.at(-1);
    if (top) for (const [k, n] of Object.entries(cost)) top.spent[k] = (top.spent[k] || 0) + sign * n;
  }
  // what the draft changes, compared with the house before it
  function draftDiff() {
    const o = draft.orig;
    const cost = {};
    const shown = new Set();
    const ow = new Set((o.walls || []).filter((k) => !fixed.has(k)));
    const od = new Set((o.doors || []).filter((k) => !fixed.has(k)));
    const cw = [...walls].filter((k) => !fixed.has(k));
    const cd = [...doors].filter((k) => !fixed.has(k));
    const cwSet = new Set(cw);
    const cdSet = new Set(cd);
    for (const k of cw) if (!ow.has(k)) { addCost(cost, BUILD_COST.wall); shown.add(k); }
    for (const k of ow) if (!cwSet.has(k)) addCost(cost, refund(BUILD_COST.wall), -1);
    for (const k of cd) if (!od.has(k)) { addCost(cost, BUILD_COST.door); shown.add(k); }
    for (const k of od) if (!cdSet.has(k)) addCost(cost, refund(BUILD_COST.door), -1);
    const ow2 = new Set(o.windows || []);
    for (const w of S().windows || []) if (!ow2.has(w)) addCost(cost, BUILD_COST.window);
    if (S().painted && !o.painted) addCost(cost, BUILD_COST.paint);
    // floors: squares that end up a different kind, a share of material every 4 squares
    const f = S().floor || '';
    const of = o.floor || '';
    const per = {};
    for (let c = 0; c < f.length; c++) if (f[c] !== of[c] && f[c] !== FLOOR_CODE.raw) per[f[c]] = (per[f[c]] || 0) + 1;
    for (const [code, n] of Object.entries(per)) { const t = CODE_FLOOR[code]; if (BUILD_COST.floor[t]) addCost(cost, BUILD_COST.floor[t], Math.ceil(n / 4)); }
    for (const k of Object.keys(cost)) if (!cost[k]) delete cost[k];
    return { cost, shown };
  }
  function refreshDraft() {
    if (!draft) return;
    const d = draftDiff();
    draft.cost = d.cost;
    draft.walls = d.shown;
  }
  function give(cost) { realSpend(cost, 1); save.flush(); hooks.onChange?.(); }
  function draftInfo() {
    if (!draft) return null;
    const need = Object.fromEntries(Object.entries(draft.cost).filter(([, n]) => n > 0));
    const back = Object.fromEntries(Object.entries(draft.cost).filter(([, n]) => n < 0).map(([k, n]) => [k, -n]));
    const lack = Object.fromEntries(Object.entries(draft.cost).filter(([k, n]) => n > (M()[k] || 0)).map(([k, n]) => [k, n - (M()[k] || 0)]));
    return { need, back, lack, ok: !Object.keys(lack).length };
  }
  function startDraft() {
    if (draft) return;
    const orig = JSON.parse(JSON.stringify(S()));
    delete orig.draftOf;
    S().draftOf = JSON.stringify(orig);
    draft = { orig, cost: {}, walls: new Set() };
    undoStack.length = 0;
    persist();
    hooks.onDraft?.(draftInfo());
  }
  function confirmDraft() {
    if (!draft) return true;
    persist(); // (the sets into the house first, so the difference is up to date)
    refreshDraft();
    const info = draftInfo();
    if (!info.ok) { if (!offerErrand(draft.cost, { then: () => confirmDraft() })) game.say(`材料還不夠：${costText(info.lack)}。去巷口五金行買，或先取消預覽。`); return false; }
    for (const [k, n] of Object.entries(draft.cost)) M()[k] = Math.max(0, (M()[k] || 0) - n);
    delete S().draftOf;
    draft = null;
    undoStack.length = 0;
    render();
    persist();
    hooks.onDraft?.(null);
    game.say(Object.keys(info.need).length ? `開始施工！消耗 ${costText(info.need)}。` : '施工完成！');
    return true;
  }
  function cancelDraft() {
    if (!draft && !S().draftOf) return;
    const orig = JSON.parse(S().draftOf);
    save.data.house = orig;
    draft = null;
    undoStack.length = 0;
    loadSets();
    render();
    persist();
    hooks.onDraft?.(null);
    game.say('預覽取消了，房子回到原本的樣子。');
  }
  const refund = (cost) => { const out = {}; for (const [k, n] of Object.entries(cost)) out[k] = Math.floor(n / 2); return out; };
  function notEnough(cost) {
    // 跑跑腿 (James 2026-12-05, errand.js): offer to have the missing materials fetched
    if (!offerErrand(cost)) game.say(`材料不夠，還差${costText(missing(cost))}。巷口五金行有賣。`);
  }

  // ---------------------------------------------------------------- the scene
  const root = new THREE.Group();
  root.position.set(H, 0, 0);
  scene.add(root);
  const wallMat = world.flat.wallMat;
  const draftMat = new THREE.MeshLambertMaterial({ color: '#8fc3e8', transparent: true, opacity: 0.55 });
  const frameMat = new THREE.MeshLambertMaterial({ color: '#b48c62' });
  const glassMat = new THREE.MeshLambertMaterial({ color: '#bfe0f2', transparent: true, opacity: 0.75 });
  const sheetMat = new THREE.MeshLambertMaterial({ color: '#dfe2e3', transparent: true, opacity: 0.55 });
  const holeMat = new THREE.MeshLambertMaterial({ color: '#6f6d68' });
  let solids = [];
  let occluders = [];
  const box = (w, h, d, x, y, z, mat, parent = root) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  function solidOf([x0, x1, z0, z1], y0, y1) {
    return { min: new THREE.Vector3(H + x0, y0, z0), max: new THREE.Vector3(H + x1, y1, z1), enabled: true, wall: true };
  }
  // ---- 中式雙開門 with a 門檻 (James 2026-12-04: the inside doors become traditional double doors
  // with a raised threshold). Two lattice leaves hinged on the posts swing open when anyone (the
  // cat, 拉拉, 高市長) comes near and close again behind them. The threshold is a low solid the cat
  // steps up onto and down from (lower than the player's STEP); 拉拉 and 高市長 lift their feet over
  // it through sillAt(). The leaves are only to look at: they're open by the time anyone passes.
  const SILL_H = 0.28;
  const SILL_D = T + 0.16;
  const leafRed = new THREE.MeshLambertMaterial({ color: '#8a2e24' });
  const leafDark = new THREE.MeshLambertMaterial({ color: '#5e1f19' });
  const paperMat = new THREE.MeshLambertMaterial({ color: '#efe2c2' });
  const sillMat = new THREE.MeshLambertMaterial({ color: '#6b3a22' });
  const brassMat = new THREE.MeshLambertMaterial({ color: '#c9a03c' });
  let leafDoors = [];
  let sills = [];
  function chineseDoor(k, e, cx, cz, ghost) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    if (e.t === 'v') g.rotation.y = Math.PI / 2; // build along local x, across local z
    root.add(g);
    const gap = CELL - 0.3; // between the posts
    const m = (mat) => (ghost ? draftMat : mat);
    // the threshold: a heavy plank across the opening, a little proud of the wall on both sides
    box(gap, SILL_H, SILL_D, 0, 0, 0, m(sillMat), g);
    box(gap, 0.05, SILL_D + 0.06, 0, SILL_H - 0.02, 0, m(leafDark), g);
    const r = e.t === 'v' ? [e.x0 - SILL_D / 2, e.x0 + SILL_D / 2, e.z0 + 0.15, e.z1 - 0.15] : [e.x0 + 0.15, e.x1 - 0.15, e.z0 - SILL_D / 2, e.z0 + SILL_D / 2];
    const sill = solidOf(r, 0, SILL_H);
    sill.wall = false;
    sill.sill = true;
    solids.push(sill);
    sills.push({ r, along: e.t === 'v' ? 'z' : 'x' });
    // two leaves, each hinged on its own post
    const leafW = gap / 2 - 0.02;
    const y0 = SILL_H + 0.03;
    const h = DOOR_H - 0.15 - y0 - 0.03;
    const pivots = [];
    for (const sd of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set((sd * gap) / 2, 0, 0);
      g.add(pivot);
      const leaf = new THREE.Group();
      leaf.position.set((-sd * leafW) / 2, 0, 0);
      pivot.add(leaf);
      // stiles and rails, a paper lattice window above, a raised panel below, a brass ring
      box(leafW, h, 0.1, 0, y0, 0, m(leafRed), leaf);
      const pw = leafW - 0.2;
      const ph = h * 0.5;
      const py = y0 + h * 0.42;
      for (const f of [1, -1]) {
        box(pw, ph, 0.02, 0, py, f * 0.055, m(paperMat), leaf);
        for (let i = 1; i < 3; i++) box(0.04, ph, 0.03, -pw / 2 + (pw * i) / 3, py, f * 0.065, m(leafDark), leaf);
        for (let i = 1; i < 4; i++) box(pw, 0.04, 0.03, 0, py + (ph * i) / 4, f * 0.065, m(leafDark), leaf);
        box(pw - 0.1, h * 0.22, 0.03, 0, y0 + h * 0.1, f * 0.06, m(leafDark), leaf);
        if (!ghost) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 14), brassMat);
          ring.position.set((sd * leafW) / 2 - sd * 0.14, y0 + h * 0.38, f * 0.08);
          leaf.add(ring);
        }
      }
      pivots.push({ pivot, sd });
    }
    // fades with the walls when it stands between the camera and the cat
    occluders.push({ min: new THREE.Vector3(H + Math.min(e.x0, e.x1) - T / 2, 0, Math.min(e.z0, e.z1) - T / 2), max: new THREE.Vector3(H + Math.max(e.x0, e.x1) + T / 2, DOOR_H, Math.max(e.z0, e.z1) + T / 2), occluder: true, mesh: g, enabled: false });
    leafDoors.push({ x: cx, z: cz, pivots, k: 0, ghost });
  }
  // the threshold under someone's feet at (world x, z): a smooth lift over it, 0 elsewhere
  function sillAt(x, z) {
    const lx = x - H;
    let best = 0;
    for (const s of sills) {
      const [x0, x1, z0, z1] = s.r;
      const reach = 0.55; // feet start lifting a little before the plank
      const across = s.along === 'x' ? [z0, z1, z] : [x0, x1, lx];
      const along = s.along === 'x' ? [x0, x1, lx] : [z0, z1, z];
      if (along[2] < along[0] - 0.2 || along[2] > along[1] + 0.2) continue;
      const mid = (across[0] + across[1]) / 2;
      const d = Math.abs(across[2] - mid);
      const half = (across[1] - across[0]) / 2 + reach;
      if (d >= half) continue;
      const u = 1 - d / half;
      best = Math.max(best, (SILL_H + 0.06) * Math.sin((u * Math.PI) / 2));
    }
    return best;
  }
  function updateDoors(dt, who) {
    for (const d of leafDoors) {
      let near = d.ghost ? 0 : 1e9;
      for (const p of who) if (p) near = Math.min(near, Math.hypot(p.x - H - d.x, p.z - d.z));
      const want = d.ghost || near < 2.6 ? 1 : 0;
      d.k += (want - d.k) * (1 - Math.exp(-dt * (want ? 9 : 4)));
      for (const { pivot, sd } of d.pivots) pivot.rotation.y = sd * d.k * 1.45;
    }
  }
  // A wall longer than the set's own (the enlarged rooms): its wallpaper keeps the size it has on
  // the old walls instead of being stretched over the longer box. `along` = the axis the wall runs
  // on, k = its length over the old wall's, u0 = where the pattern starts (the two extra pieces of
  // the front wall carry on from the set's own halves). BoxGeometry faces: +x, -x, +y, -y, +z, -z.
  function paperScale(geo, along, k, u0 = 0) {
    const uv = geo.attributes.uv;
    for (const f of along === 'x' ? [4, 5] : [0, 1]) for (let v = f * 4; v < f * 4 + 4; v++) uv.setX(v, u0 + uv.getX(v) * k);
    uv.needsUpdate = true;
  }
  function clear() {
    leafDoors = [];
    sills = [];
    for (const s of solids) city.solids.remove(s, s.min.x, s.min.z, s.max.x, s.max.z);
    solids = [];
    for (const o of occluders) { const i = world.colliders.indexOf(o); if (i >= 0) world.colliders.splice(i, 1); }
    occluders = [];
    for (const c of [...root.children]) { root.remove(c); c.traverse?.((o) => o.geometry?.dispose()); }
  }
  // the floor: one canvas over the whole flat. (James 2026-12-06 三合院擴建: made again when a
  // layout on a different grid is swapped in, 448 × 320 px for 14 × 10 squares, 704 × 480 for the
  // enlarged 正身; the floor plane of the set is stretched to the same grid)
  let floorCanvas = null;
  let fg = null;
  let floorTex = null;
  function fitFloor(g) {
    if (!floorCanvas || floorCanvas.width !== g.nx * PX || floorCanvas.height !== g.nz * PX) {
      floorTex?.dispose();
      floorCanvas = document.createElement('canvas');
      floorCanvas.width = g.nx * PX;
      floorCanvas.height = g.nz * PX;
      fg = floorCanvas.getContext('2d');
      floorTex = new THREE.CanvasTexture(floorCanvas);
      floorTex.colorSpace = THREE.SRGBColorSpace;
      floorTex.magFilter = THREE.NearestFilter;
    }
    world.flat.fitFloor(g);
  }
  fitFloor(gridOf(S()));
  floorReady = true;
  function drawFloor() {
    const f = S().floor;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      if (inRoom(i, j)) DRAW[CODE_FLOOR[f[j * NX + i]] || 'raw'](fg, i * PX, j * PX, i, j);
      else { fg.fillStyle = '#d9d4ca'; fg.fillRect(i * PX, j * PX, PX, PX); } // outside a smaller room: the slab
    }
    floorTex.needsUpdate = true;
    const mat = world.flat.floor.material;
    if (mat.map !== floorTex) { mat.map = floorTex; mat.color.set('#ffffff'); mat.needsUpdate = true; }
  }
  function render() {
    refreshDraft();
    clear();
    // a smaller room: its own side and back walls, as tall as the outside ones
    const rm = roomOfHouse(S());
    world.flat.setRoom(rm);
    if (rm && !S().size) {
      for (const r of [[rm.x0 - 1, rm.x0, Z0 - 1, rm.z1 + 1], [rm.x1, rm.x1 + 1, Z0 - 1, rm.z1 + 1], [rm.x0 - 1, rm.x1 + 1, rm.z1, rm.z1 + 1]]) {
        const m = box(r[1] - r[0], 9, r[3] - r[2], (r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, wallMat);
        solids.push(solidOf(r, 0, 9));
        occluders.push({ min: solids.at(-1).min, max: solids.at(-1).max, occluder: true, mesh: m, enabled: false });
      }
    } else if (rm) {
      // An enlarged layout (James 2026-12-06 三合院擴建): the same three walls, and where the room
      // is wider than the set's own front wall (x beyond ±14.5, see world.js setFlatRoom) the rest of
      // that wall on either side. Each is a wall to look at (9 high, fades when it is between the
      // camera and the cat) and a solid nobody gets over: the set's fences round the old shell are
      // 60 high, so these are too (a cat tower by the wall must not be a way out).
      // [rect, which way it runs, the length of the set's own wall it continues, where its wallpaper starts]
      const pieces = [
        [[rm.x0 - 1, rm.x0, Z0 - 1, rm.z1 + 1], 'z', 21, 0],
        [[rm.x1, rm.x1 + 1, Z0 - 1, rm.z1 + 1], 'z', 21, 0],
        [[rm.x0 - 1, rm.x1 + 1, rm.z1, rm.z1 + 1], 'x', 30, 0],
      ];
      if (rm.x0 < -14.5) pieces.push([[rm.x0, -14.5, Z0 - 1, Z0], 'x', 12, (rm.x0 + 14.5) / 12]);
      if (rm.x1 > 14.5) pieces.push([[14.5, rm.x1, Z0 - 1, Z0], 'x', 12, 1]);
      for (const [r, along, ref, u0] of pieces) {
        const m = box(r[1] - r[0], 9, r[3] - r[2], (r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, wallMat);
        paperScale(m.geometry, along, (along === 'x' ? r[1] - r[0] : r[3] - r[2]) / ref, u0);
        solids.push(solidOf(r, 0, 60));
        occluders.push({ min: new THREE.Vector3(H + r[0], 0, r[2]), max: new THREE.Vector3(H + r[1], 9, r[3]), occluder: true, mesh: m, enabled: false });
      }
    }
    // partition walls and doorways
    // In an enlarged layout (James 2026-12-06 三合院擴建) plain stretches are drawn up to three
    // squares at a time as one box (and one cap, one solid): the rooms have half as many squares
    // again along every wall, the 正身's old wall 15 instead of 10, and drawn square by square that
    // was two dozen more meshes in the picture and in the shadow pass than the same house had
    // before. Three squares, not the whole stretch: a wall between the camera and the cat is taken
    // away piece by piece (updateFlatOccluders), and a long wall must not vanish all at once.
    const big = !!S().size;
    const drawn = big ? new Set() : null;
    const order = big ? [...walls].sort(byLine) : walls;
    for (const k of order) {
      if (drawn?.has(k)) continue;
      const e = edgeEnds(k);
      const cx = (e.x0 + e.x1) / 2;
      const cz = (e.z0 + e.z1) / 2;
      const along = e.t === 'v' ? [T, CELL + T] : [CELL + T, T];
      if (doors.has(k)) {
        for (const r of postRects(k)) {
          const m = box(r[1] - r[0], WALL_H, r[3] - r[2], (r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, draft?.walls.has(k) ? draftMat : wallMat);
          solids.push(solidOf(r, 0, WALL_H));
          occluders.push({ min: solids.at(-1).min, max: solids.at(-1).max, occluder: true, mesh: m, enabled: false });
        }
        const lintel = box(along[0], WALL_H - DOOR_H, along[1], cx, DOOR_H, cz, draft?.walls.has(k) ? draftMat : wallMat);
        solids.push(solidOf(edgeRect(k), DOOR_H, WALL_H));
        occluders.push({ min: solids.at(-1).min, max: solids.at(-1).max, occluder: true, mesh: lintel, enabled: false });
        // wooden frame round the opening
        const fr = e.t === 'v' ? [T + 0.1, 0.15, 1.7] : [1.7, 0.15, T + 0.1];
        box(fr[0], fr[1], fr[2], cx, DOOR_H - 0.15, cz, frameMat);
        // the 正身's own doorway (大房間 ↔ 客廳) stays an open doorway (James 2026-12-04: 拆掉)
        if (!fixed.has(k)) chineseDoor(k, e, cx, cz, draft?.walls.has(k));
        continue;
      }
      if (big && !draft?.walls.has(k)) {
        const [t, a, b] = k.split(',');
        let n = 1;
        for (; n < 3; n++) {
          const nk = t === 'v' ? `v,${a},${+b + n}` : `h,${+a + n},${b}`;
          if (!walls.has(nk) || doors.has(nk) || draft?.walls.has(nk) || drawn.has(nk)) break;
          drawn.add(nk);
        }
        if (n > 1) {
          const v = t === 'v';
          const len = n * CELL + T;
          const mx = v ? cx : e.x0 + (n * CELL) / 2;
          const mz = v ? e.z0 + (n * CELL) / 2 : cz;
          const m = box(v ? T : len, WALL_H, v ? len : T, mx, 0, mz, wallMat);
          paperScale(m.geometry, v ? 'z' : 'x', n); // (the wallpaper once a square, as on a single one)
          const r = edgeRect(k);
          if (v) r[3] += (n - 1) * CELL; else r[1] += (n - 1) * CELL;
          solids.push(solidOf(r, 0, WALL_H));
          occluders.push({ min: solids.at(-1).min, max: solids.at(-1).max, occluder: true, mesh: m, enabled: false });
          box((v ? T : len) + 0.02, 0.08, (v ? len : T) + 0.02, mx, WALL_H, mz, frameMat);
          continue;
        }
      }
      const m = box(along[0], WALL_H, along[1], cx, 0, cz, draft?.walls.has(k) ? draftMat : wallMat);
      solids.push(solidOf(edgeRect(k), 0, WALL_H));
      occluders.push({ min: solids.at(-1).min, max: solids.at(-1).max, occluder: true, mesh: m, enabled: false });
      // a little cap so wall tops read from above
      box(along[0] + 0.02, 0.08, along[1] + 0.02, cx, WALL_H, cz, frameMat);
    }
    // the window openings in the outside walls
    const sh = shellOf(S());
    for (const [side, [a, b]] of Object.entries(windowSpec(S()))) {
      const done = S().windows.includes(side);
      const len = b - a;
      const mid = (a + b) / 2;
      const g = new THREE.Group();
      if (side === 'n') g.position.set(mid, 0, Z0);
      else if (side === 'w') { g.position.set(sh.x0, 0, mid); g.rotation.y = Math.PI / 2; } else { g.position.set(sh.x1, 0, mid); g.rotation.y = -Math.PI / 2; }
      root.add(g);
      if (done) {
        box(len, 3.6, 0.12, 0, 4.4, 0.06, glassMat, g);
        box(len + 0.6, 0.3, 0.35, 0, 4.1, 0.15, frameMat, g);
        box(len + 0.6, 0.3, 0.3, 0, 8.0, 0.12, frameMat, g);
        box(0.3, 3.6, 0.3, -len / 2 - 0.15, 4.4, 0.12, frameMat, g);
        box(0.3, 3.6, 0.3, len / 2 + 0.15, 4.4, 0.12, frameMat, g);
        box(0.18, 3.6, 0.2, 0, 4.4, 0.12, frameMat, g);
      } else {
        box(len, 3.6, 0.08, 0, 4.4, 0.04, holeMat, g);
        box(len - 0.3, 3.3, 0.06, 0, 4.55, 0.11, sheetMat, g);
      }
    }
    for (const s of solids) city.addColliders([s]);
    world.colliders.push(...occluders);
    drawFloor();
    home.applyStyles();
  }

  // ---------------------------------------------------------------- state, undo
  function persist() {
    S().walls = [...walls].filter((k) => !fixed.has(k));
    S().doors = [...doors].filter((k) => !fixed.has(k));
    save.update({ house: S(), mats: M() });
    save.flush();
    hooks.onChange?.();
    home.recheck?.();
    if (draft) { refreshDraft(); hooks.onDraft?.(draftInfo()); }
  }
  // each step keeps the house before it and what it spent; 復原 puts the house back and returns
  // exactly what that step spent (materials received in between, from mail or 拉拉, are kept)
  function pushUndo() {
    undoStack.push({ house: JSON.stringify(S()), spent: {} });
    if (undoStack.length > 40) undoStack.shift();
  }
  function undo() {
    if (!undoStack.length) { game.say('沒有可以復原的了。'); return; }
    const s = undoStack.pop();
    const draftOf = S().draftOf;
    save.data.house = JSON.parse(s.house);
    if (draftOf) S().draftOf = draftOf;
    for (const [k, n] of Object.entries(s.spent)) M()[k] = Math.max(0, (M()[k] || 0) - n);
    loadSets();
    render();
    persist();
  }

  // ---------------------------------------------------------------- rules
  // can a wall go on this edge? -> '' or why not
  function wallProblem(k, stored = false) { // (stored: a wall that is there, asked as if it were being built now; for tests)
    if (!okEdge(k)) return '只能蓋在屋子裡';
    if (walls.has(k) && !stored) return '';
    const r = edgeRect(k);
    if (overlap(r, ENTRY) && !S().noDoor) return '門口要留著進出';
    if (stairRects(S()).some((st) => overlap(r, st))) return '樓梯口要留著';
    for (const x of S().exits || []) if (overlap(r, exitRect(S(), x))) return '通往別間的門口要留著';
    for (const f of home.footprints()) if (overlap(r, f)) return '有家具擋著';
    const l = lalaPos();
    if (l && overlap(r, [l.x - 1, l.x + 1, l.z - 1, l.z + 1])) return '拉拉站在那裡';
    // where it meets an outside wall: not through something hanging there
    const e = edgeEnds(k);
    const hs = shellOf(S());
    const touch = e.t === 'v' ? (e.z0 === Z0 ? ['n', e.x0] : null) : e.x0 === hs.x0 ? ['w', e.z0] : e.x1 === hs.x1 ? ['e', e.z0] : null;
    if (touch) for (const [a, b] of home.wallSpans(touch[0])) if (touch[1] > a - 0.3 && touch[1] < b + 0.3) return '牆上掛著東西';
    return '';
  }
  // floor cells: index -> [x0, x1, z0, z1]
  const cellAt = (x, z) => {
    const i = Math.floor((x - X0) / CELL);
    const j = Math.floor((z - Z0) / CELL);
    return i >= 0 && j >= 0 && i < NX && j < NZ && inRoom(i, j) ? [i, j] : null;
  };
  // the room a square is in: squares reachable without crossing a wall or doorway
  function roomOf(i0, j0) {
    const seen = new Set([j0 * NX + i0]);
    const q = [[i0, j0]];
    while (q.length) {
      const [i, j] = q.pop();
      const nb = [[i + 1, j, `v,${i + 1},${j}`], [i - 1, j, `v,${i},${j}`], [i, j + 1, `h,${i},${j + 1}`], [i, j - 1, `h,${i},${j}`]];
      for (const [a, b, k] of nb) {
        if (a < 0 || b < 0 || a >= NX || b >= NZ || !inRoom(a, b) || walls.has(k)) continue;
        const id = b * NX + a;
        if (!seen.has(id)) { seen.add(id); q.push([a, b]); }
      }
    }
    return [...seen];
  }
  // one share of material lays 4 squares; what's left of a share is kept for next time, so laying
  // squares one at a time costs the same as laying them all at once
  function floorCost(type, cells) {
    const f = S().floor;
    const n = cells.filter((c) => f[c] !== FLOOR_CODE[type]).length;
    if (type === 'raw') return { n, cost: {} };
    const cr = S().floorCredit || {};
    const cost = {};
    const left = { ...cr };
    for (const [k, per] of Object.entries(BUILD_COST.floor[type])) {
      const need = (n * per) / 4;
      const pay = Math.max(0, Math.ceil(need - (cr[k] || 0) - 1e-9));
      if (pay) cost[k] = pay;
      left[k] = Math.round(((cr[k] || 0) + pay - need) * 1000) / 1000;
    }
    return { n, cost, left };
  }

  // ---------------------------------------------------------------- actions
  function buildWalls(keys) {
    const fresh = keys.filter((k) => !walls.has(k));
    if (!fresh.length) return false;
    for (const k of fresh) {
      const why = wallProblem(k);
      if (why) { game.say(`這裡不能蓋牆：${why}。`); return false; }
    }
    const cost = addCost({}, BUILD_COST.wall, fresh.length);
    if (!has(cost)) { notEnough(cost); return false; }
    pushUndo();
    spend(cost);
    for (const k of fresh) walls.add(k);
    render();
    clearCat();
    persist();
    game.say(`砌了 ${fresh.length} 段牆（${draft ? `預計 ${costText(cost)}，確認施工才扣` : `消耗 ${costText(cost)}`}）。`);
    return true;
  }
  // the cat standing where a wall just went up: hop it to the nearer side
  function clearCat() {
    const p = player.pos;
    if (Math.abs(p.x - H) > 40) return;
    const cx = p.x - H;
    for (const k of walls) {
      if (doors.has(k)) continue;
      const r = edgeRect(k, 0.8);
      if (!(cx > r[0] && cx < r[1] && p.z > r[2] && p.z < r[3])) continue;
      const e = edgeEnds(k);
      const nx = e.t === 'v' ? (cx >= e.x0 ? 1 : -1) * 1.3 : 0;
      const nz = e.t === 'h' ? (p.z >= e.z0 ? 1 : -1) * 1.3 : 0;
      const at = e.t === 'v' ? [e.x0 + nx, p.z] : [cx, e.z0 + nz];
      player.teleport(new THREE.Vector3(H + at[0], 0, at[1]));
      return;
    }
  }
  function makeDoor(k) {
    if (!walls.has(k)) { game.say('門要開在牆上，先砌一段牆。'); return; }
    if (doors.has(k)) { game.say('這裡已經是門了。'); return; }
    if (fixed.has(k)) { game.say('這是正身的老牆，不能動。'); return; }
    const cost = BUILD_COST.door;
    if (!has(cost)) { notEnough(cost); return; }
    pushUndo();
    spend(cost);
    doors.add(k);
    render();
    persist();
    game.say(`開了一扇門（${draft ? `預計 ${costText(cost)}，確認施工才扣` : `消耗 ${costText(cost)}`}）。`);
  }
  function demolish(k) {
    if (!walls.has(k)) return;
    if (fixed.has(k)) { game.say('這是正身的老牆，不能拆。'); return; }
    pushUndo();
    if (doors.has(k)) { doors.delete(k); spend(refund(BUILD_COST.door), 1); }
    walls.delete(k);
    spend(refund(BUILD_COST.wall), 1);
    render();
    persist();
    game.say(draft ? '拆掉了（預覽中，確認施工才算）。' : '拆掉了，收回一半的材料。');
  }
  function fitWindow(side) {
    if (!windowSpec(S())[side]) { game.say(S().noWindows && !S().room ? '地下室沒辦法開窗。' : '這面牆沒有窗洞。'); return; }
    if (S().windows.includes(side)) { game.say('這扇窗已經裝好了。'); return; }
    const cost = BUILD_COST.window;
    if (!has(cost)) { notEnough(cost); return; }
    pushUndo();
    spend(cost);
    S().windows.push(side);
    render();
    persist();
    game.say(`窗戶裝好了，光線好多了（${draft ? `預計 ${costText(cost)}，確認施工才扣` : `消耗 ${costText(cost)}`}）。`);
  }
  function paintWalls() {
    if (S().painted) { game.say('牆已經粉刷過了，可以在倉庫的「牆紙」換顏色。'); return; }
    const cost = BUILD_COST.paint;
    if (!has(cost)) { notEnough(cost); return; }
    pushUndo();
    spend(cost);
    S().painted = true;
    render();
    persist();
    game.say('整間都粉刷好了！現在可以貼牆紙了。');
  }
  function paintFloor(cells, type) {
    const { n, cost, left } = floorCost(type, cells);
    if (!n) return;
    if (!has(cost)) { notEnough(cost); return; }
    pushUndo();
    spend(cost);
    if (!draft && left) S().floorCredit = left;
    const f = S().floor.split('');
    for (const c of cells) f[c] = FLOOR_CODE[type];
    S().floor = f.join('');
    drawFloor();
    persist();
    game.say(type === 'raw' ? `把 ${n} 格地板拆回水泥。` : `鋪好 ${n} 格${STYLES.floor[type].name}（${draft ? '預覽中，確認施工才扣材料' : costText(cost) ? `消耗 ${costText(cost)}` : '用上次剩下的材料'}）。`);
  }

  // ---------------------------------------------------------------- pointer
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  function point(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit) ? [hit.x - H, hit.z] : null;
  }
  // the grid line nearest a point, as an edge key
  function nearestEdge(x, z) {
    const gi = Math.round((x - X0) / CELL);
    const gj = Math.round((z - Z0) / CELL);
    const dv = Math.abs(x - (X0 + gi * CELL));
    const dh = Math.abs(z - (Z0 + gj * CELL));
    const k = dv < dh ? `v,${gi},${Math.floor((z - Z0) / CELL)}` : `h,${Math.floor((x - X0) / CELL)},${gj}`;
    return okEdge(k) && Math.min(dv, dh) < 1.2 ? k : null;
  }
  // a straight run of edges between two grid points
  function run(a, b) {
    const out = [];
    if (Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1])) {
      const [s, t] = a[0] <= b[0] ? [a[0], b[0]] : [b[0], a[0]];
      for (let i = s; i < t; i++) out.push(`h,${i},${a[1]}`);
    } else {
      const [s, t] = a[1] <= b[1] ? [a[1], b[1]] : [b[1], a[1]];
      for (let j = s; j < t; j++) out.push(`v,${a[0]},${j}`);
    }
    return out.filter(okEdge);
  }
  const vertex = (x, z) => { const c = cells(); return [Math.max(c.i0, Math.min(c.i1, Math.round((x - X0) / CELL))), Math.max(c.j0, Math.min(c.j1, Math.round((z - Z0) / CELL)))]; };

  // previews: ghost walls, highlighted squares
  const ghostOk = new THREE.MeshBasicMaterial({ color: '#7fd38a', transparent: true, opacity: 0.55, depthWrite: false });
  const ghostBad = new THREE.MeshBasicMaterial({ color: '#e5675b', transparent: true, opacity: 0.55, depthWrite: false });
  const ghosts = new THREE.Group();
  ghosts.position.set(H, 0, 0);
  scene.add(ghosts);
  function clearGhosts() { for (const c of [...ghosts.children]) { ghosts.remove(c); c.geometry.dispose(); } }
  function ghostEdge(k, ok) {
    const e = edgeEnds(k);
    const m = new THREE.Mesh(new THREE.BoxGeometry(e.t === 'v' ? 0.6 : CELL, 0.6, e.t === 'v' ? CELL : 0.6), ok ? ghostOk : ghostBad);
    m.position.set((e.x0 + e.x1) / 2, 0.35, (e.z0 + e.z1) / 2);
    m.renderOrder = 4;
    ghosts.add(m);
  }
  function ghostCells(cells, ok) {
    for (const c of cells) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(CELL - 0.15, CELL - 0.15).rotateX(-Math.PI / 2), ok ? ghostOk : ghostBad);
      m.position.set(X0 + (c % NX) * CELL + 1, 0.05, Z0 + Math.floor(c / NX) * CELL + 1);
      m.renderOrder = 4;
      ghosts.add(m);
    }
  }
  let drag = null;
  let pan = null;
  const active = () => home.editing && home.mode === 'build';
  function rectCells(a, b) {
    const out = [];
    for (let j = Math.min(a[1], b[1]); j <= Math.max(a[1], b[1]); j++) for (let i = Math.min(a[0], b[0]); i <= Math.max(a[0], b[0]); i++) if (inRoom(i, j)) out.push(j * NX + i);
    return out;
  }
  function hint(text) { hooks.onHint?.(text); }
  // fingers on the screen (James 2026-12-04: pinching to zoom kept knocking walls down): a second
  // finger cancels what the first one started, and nothing happens until they're all lifted
  const fingers = new Set();
  let multi = false;
  onTouchReset(() => { fingers.clear(); multi = false; });
  function onDown(e) {
    if (!active() || e.button > 0) return;
    fingers.add(e.pointerId);
    if (fingers.size > 1) { multi = true; drag = null; pan = null; clearGhosts(); return; }
    if (multi) return;
    const p = point(e);
    if (tool === 'look' || !p) { pan = { px: e.clientX, py: e.clientY, x: home.editCam.x, z: home.editCam.z }; return; }
    if (tool === 'wall') { drag = { kind: 'wall', a: vertex(p[0], p[1]), b: vertex(p[0], p[1]) }; preview(); return; }
    if (tool === 'floor') { const c = cellAt(p[0], p[1]); if (c) { drag = { kind: 'floor', a: c, b: c, moved: false, px: e.clientX, py: e.clientY }; preview(); } return; }
    drag = { kind: 'tap', px: e.clientX, py: e.clientY, x: home.editCam.x, z: home.editCam.z };
  }
  function onMove(e) {
    if (!active() || multi) return;
    // 開門／裝窗／拆除 work by a tap: a finger that drags instead slides the view
    if (drag?.kind === 'tap' && Math.hypot(e.clientX - drag.px, e.clientY - drag.py) > 10) { pan = { px: drag.px, py: drag.py, x: drag.x, z: drag.z, was: 'tap' }; drag = null; clearGhosts(); }
    if (pan) { home.panTo(pan, e.clientX, e.clientY); return; }
    if (!drag) {
      // hovering (mouse): show what a tap would do
      const p = e.pointerType === 'mouse' ? point(e) : null;
      if (p && ['door', 'demolish'].includes(tool)) { clearGhosts(); const k = nearestEdge(p[0], p[1]); if (k && walls.has(k)) ghostEdge(k, tool === 'door' ? !doors.has(k) : true); }
      return;
    }
    const p = point(e);
    if (!p) return;
    if (drag.kind === 'wall') drag.b = vertex(p[0], p[1]);
    else if (drag.kind === 'floor') {
      const hs = shellOf(S());
      const c = cellAt(Math.max(hs.x0, Math.min(hs.x1 - 0.01, p[0])), Math.max(hs.z0, Math.min(hs.z1 - 0.01, p[1])));
      if (c) drag.b = c;
      if (Math.hypot(e.clientX - drag.px, e.clientY - drag.py) > 8) drag.moved = true;
    }
    preview();
  }
  function preview() {
    clearGhosts();
    if (!drag) return;
    if (drag.kind === 'wall') {
      const keys = run(drag.a, drag.b);
      const fresh = keys.filter((k) => !walls.has(k));
      let ok = true;
      for (const k of keys) { const bad = !!wallProblem(k); ok = ok && !bad; ghostEdge(k, !bad); }
      const cost = addCost({}, BUILD_COST.wall, fresh.length);
      hint(fresh.length ? `${fresh.length} 段牆・${draft ? '預計' : ''}消耗 ${costText(cost)}${has(cost) ? '' : '（材料不夠）'}` : '從一個格線交點拖到另一個');
      drag.ok = ok;
    } else if (drag.kind === 'floor') {
      const cells = drag.moved ? rectCells(drag.a, drag.b) : roomOf(drag.a[0], drag.a[1]);
      const { n, cost } = floorCost(floorType, cells);
      ghostCells(cells, has(cost));
      hint(`${drag.moved ? '這塊' : '整間'} ${n} 格・${floorType === 'raw' ? '拆回水泥' : costText(cost) ? `消耗 ${costText(cost)}` : '免費'}`);
    }
  }
  function onUp(e) {
    fingers.delete(e.pointerId);
    if (multi) { if (!fingers.size) multi = false; drag = null; pan = null; return; }
    if (!active()) return;
    if (pan) { pan = null; return; }
    if (!drag) return;
    const d = drag;
    drag = null;
    clearGhosts();
    if (d.kind === 'wall') { buildWalls(run(d.a, d.b)); return; }
    if (d.kind === 'floor') {
      const cells = d.moved ? rectCells(d.a, d.b) : roomOf(d.a[0], d.a[1]);
      if (floorType === 'raw') { confirmAsk?.(`把這 ${cells.length} 格地板拆回水泥？鋪的材料不會退。`, () => paintFloor(cells, 'raw')); return; }
      paintFloor(cells, floorType);
      return;
    }
    if (Math.hypot(e.clientX - d.px, e.clientY - d.py) > 10) return;
    const p = point(e);
    if (!p) return;
    if (tool === 'window') {
      const hs = shellOf(S());
      // (each wall's own opening and 2 either side of it; a wall that has none keeps the usual
      // stretch, so the tap still gets its "no opening here" answer. James 2026-12-06 三合院擴建:
      // these were the 28 × 20 room's numbers)
      const ws = windowSpec(S());
      const near = (k, v) => { const [a, b] = ws[k] || WINDOWS[k]; return v > a - 2 && v < b + 2; };
      const side = Math.abs(p[1] - hs.z0) < 3 && near('n', p[0]) ? 'n' : p[0] < hs.x0 + 3 && near('w', p[1]) ? 'w' : p[0] > hs.x1 - 3 && near('e', p[1]) ? 'e' : null;
      if (side) fitWindow(side); else game.say('點外牆上灰色的窗洞。');
      return;
    }
    const k = nearestEdge(p[0], p[1]);
    if (!k || !walls.has(k)) { game.say(tool === 'door' ? '點一段牆，把它變成門。' : '點要拆的牆或門。'); return; }
    if (tool === 'door') makeDoor(k);
    else if (tool === 'demolish') {
      if (fixed.has(k)) { game.say('這是正身的老牆，不能拆。'); return; }
      ghostEdge(k, false);
      confirmAsk?.(`拆掉這段${doors.has(k) ? '門' : '牆'}？會收回一半材料。`, () => { clearGhosts(); demolish(k); }, () => clearGhosts());
    }
  }
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  let confirmAsk = null;
  window.addEventListener('pointercancel', () => { drag = null; pan = null; clearGhosts(); });

  // the grid lines show while building
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#8f887a', transparent: true, opacity: 0.7 }));
  lines.position.set(H, 0.03, 0);
  lines.visible = false;
  scene.add(lines);
  // (over the layout's own room, on the real 2-unit squares)
  function fitLines() { const sh = shellOf(S()); lines.geometry.dispose(); lines.geometry = floorGrid(sh.x0, sh.x1, sh.z0, sh.z1, CELL); }
  fitLines();

  render();

  // 卡點回歸 (James 2026-12-05): the cat clipped through a wall into the space round the room.
  // The room it is in (or, from outside, the room nearest it), and a free spot at the middle of it:
  // the floor square nearest the room's centre that no furniture stands on. Flat-local [x, z].
  function roomCenter(x, z) {
    const c = cells();
    const ci = Math.max(c.i0, Math.min(c.i1 - 1, Math.floor((x - X0) / CELL)));
    const cj = Math.max(c.j0, Math.min(c.j1 - 1, Math.floor((z - Z0) / CELL)));
    const room = roomOf(ci, cj).map((id) => [id % NX, Math.floor(id / NX)]);
    const mid = (i, j) => [X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL];
    const pts = room.map(([i, j]) => mid(i, j));
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    // (the flight up, its foot, the stairwell upstairs: never a spot to be put back on. James 2026-12-06 三合院擴建)
    const feet = [...(home.footprints?.() || []), ...(S().stairs || [])];
    const free = (p) => !feet.some((r) => p[0] > r[0] - 0.6 && p[0] < r[1] + 0.6 && p[1] > r[2] - 0.6 && p[1] < r[3] + 0.6);
    const near = (a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz);
    const open = pts.filter(free).sort(near);
    return open[0] || pts.sort(near)[0];
  }
  return {
    hooks, roomCenter,
    get tool() { return tool; },
    setTool(t) { tool = t; clearGhosts(); drag = null; },
    get floorType() { return floorType; },
    setFloor(t) { floorType = t; },
    setActive(on) { lines.visible = on; if (!on) { clearGhosts(); drag = null; pan = null; } },
    paintWalls, undo, give,
    // another house's layout was swapped into save.data.house (real estate): show it
    setConfirm(f) { confirmAsk = f; },
    startDraft, confirmDraft, cancelDraft, draftInfo,
    get drafting() { return !!draft; },
    reload() { setGrid(S()); loadSets(); undoStack.length = 0; clearGhosts(); drag = null; fitLines(); render(); hooks.onChange?.(); },
    canUndo: () => undoStack.length > 0,
    mats: () => M(),
    has, costText,
    get painted() { return S().painted; },
    sillAt,
    updateDoors,
    // 自由擺放 (James 2026-12-04): the faces of the partition walls, for hanging things. Walls on
    // one line are merged into stretches; a doorway (or a gap) splits them. Flat-local coords.
    wallFaces() {
      const lines = {};
      for (const k of walls) {
        if (doors.has(k)) continue;
        const e = edgeEnds(k);
        const c = e.t === 'v' ? e.x0 : e.z0;
        const span = e.t === 'v' ? [e.z0, e.z1] : [e.x0, e.x1];
        (lines[`${e.t}${c}`] || (lines[`${e.t}${c}`] = { t: e.t, c, spans: [] })).spans.push(span);
      }
      const out = [];
      for (const L of Object.values(lines)) {
        L.spans.sort((a, b) => a[0] - b[0]);
        const segs = [];
        for (const sp of L.spans) { const last = segs.at(-1); if (last && sp[0] <= last[1] + 0.01) last[1] = Math.max(last[1], sp[1]); else segs.push([...sp]); }
        // keep clear of the posts and the walls they meet
        const trimmed = segs.map(([a, b]) => [a + T / 2 + 0.05, b - T / 2 - 0.05]).filter(([a, b]) => b - a > 0.8);
        if (!trimmed.length) continue;
        for (const dir of [1, -1]) {
          out.push({
            key: `p${L.t}${L.c}${dir > 0 ? '+' : '-'}`, partition: true, dir, segs: trimmed,
            axis: L.t === 'v' ? 'z' : 'x', at: L.c + (dir * T) / 2,
            q: L.t === 'v' ? (dir > 0 ? 1 : 3) : dir > 0 ? 0 : 2,
          });
        }
      }
      return out;
    },
    // rects (flat-local) that block walking and furniture: walls, and the posts of doorways
    blockRects() {
      const out = [];
      for (const k of walls) { if (doors.has(k)) out.push(...postRects(k)); else out.push(edgeRect(k)); }
      // (the solid flight up to the second floor, or the stairwell upstairs: nobody walks through
      // it. Never house.stair, the basement's, so a house without a second floor gives today's list.
      // James 2026-12-06 三合院擴建)
      if (S().stairs?.[0]) out.push(S().stairs[0]);
      return out;
    },
    // take down any partition standing in a rect (a doorway to a new room goes there); the
    // materials come back in full
    clearRect(rect) {
      const hit = [...walls].filter((k) => !fixed.has(k) && overlap(edgeRect(k), rect));
      if (!hit.length) return 0;
      const back = {};
      for (const k of hit) { if (doors.has(k)) { doors.delete(k); addCost(back, BUILD_COST.door); } walls.delete(k); addCost(back, BUILD_COST.wall); }
      realSpend(back, 1);
      undoStack.length = 0;
      render();
      persist();
      return hit.length;
    },
    // does a furniture footprint run into a wall?
    blocks(r) { return this.blockRects().some((b) => overlap(r, b)); },
    // does a straight move from (ax, az) to (bx, bz) go through a built wall? (a doorway lets it
    // through) James 2026-12-05: furniture was dragged straight through a partition into the next room
    crossesWall(ax, az, bx, bz) {
      const solid = (k) => walls.has(k) && !doors.has(k);
      const cell = (x, z) => [Math.floor((x - X0) / CELL), Math.floor((z - Z0) / CELL)];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
      let [i, j] = cell(ax, az);
      for (let s = 1; s <= n; s++) {
        const [i2, j2] = cell(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n);
        if (i2 === i && j2 === j) continue;
        const vk = (ii, jj) => `v,${Math.max(ii, i2)},${jj}`;
        const hk = (ii, jj) => `h,${ii},${Math.max(jj, j2)}`;
        if (i2 !== i && j2 === j) { if (solid(vk(i, j))) return true; } else if (j2 !== j && i2 === i) { if (solid(hk(i, j))) return true; } else {
          const viaX = solid(`v,${Math.max(i, i2)},${j}`) || solid(`h,${i2},${Math.max(j, j2)}`);
          const viaZ = solid(`h,${i},${Math.max(j, j2)}`) || solid(`v,${Math.max(i, i2)},${j2}`);
          if (viaX && viaZ) return true;
        }
        i = i2;
        j = j2;
      }
      return false;
    },
    stats() {
      const f = S().floor;
      const rc = roomCells();
      let pts = 0;
      let done = 0;
      for (const c of rc) { const t = CODE_FLOOR[f[c]] || 'raw'; if (t !== 'raw') { done++; pts += STYLES.floor[t]?.points || 8; } }
      return { floorPts: Math.round(pts / rc.length), floored: done, cells: rc.length, walls: S().walls.length - S().doors.length, doors: S().doors.length, windows: S().windows.length, painted: S().painted };
    },
    // for tests
    debug: { buildWalls, makeDoor, demolish, fitWindow, paintFloor, roomOf, run, wallProblem, render, grid: () => ({ X0, Z0, NX, NZ }), storedProblems: () => S().walls.filter((k) => !fixed.has(k)).map((k) => [k, wallProblem(k, true)]).filter((p) => p[1]) },
  };
}
