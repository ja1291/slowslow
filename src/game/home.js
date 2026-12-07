import { play } from './sfx.js';
import * as THREE from 'three';
import { CATALOG, STYLES, COMFORT_REWARDS, STARTER, SETS, rotPoint, footprint } from './furniture.js';
import { HOME } from './world.js';
import { onTouchReset } from './input.js';
import { ENTRY, WINDOWS, freshHouse, fixedOf, gridOf, stairRects, windowSpec, shellOf, exitRect, EXIT_HALF, floorGrid } from './build.js';

// Decorating the flat, the way home-design games do it (Animal Crossing, The Sims build mode,
// Unpacking): 布置 switches to an overhead room view with a grid; you tap a piece to pick it,
// drag it with a finger (it snaps to the grid, green where it fits, red where it doesn't), turn
// it, or put it back in storage. Big furniture goes on the floor; small things also go on top of
// tables, cabinets and the bookshelf (and ride along when those move); wall pieces slide along
// the walls. Floors and wallpaper switch with one tap. Every change can be undone. A 舒適度
// (comfort) score adds up how nice the room is, and milestones pay out 小魚乾 once.

const H = HOME.x;
const ROOM = { x0: -13.9, x1: 13.9, z0: -9.9, z1: 9.9 };
const BOUNDS = { x0: -15, x1: 15, z0: -11, z1: 11.2 };
let bounds = BOUNDS;
// nothing is built in any more (the flat starts as a bare shell, James 2026-12-04): only the
// space by the door has to stay clear
// the 正身's own wall between the 大房間 and the 客廳 (a doorway in it): x = -4, and x = -6 in the
// enlarged 正身 (James 2026-12-06 三合院擴建: which line it stands on comes from the house, build.js
// fixedOf). null in a house that has none.
let WALL_X = -4;
const wallXOf = (h) => { const f = fixedOf(h); return f.walls.length ? gridOf(h).x0 + 2 * +f.walls[0].split(',')[1] : null; };
function fixedRects(h) {
  const f = fixedOf(h);
  const X = wallXOf(h);
  const row = (k) => +k.split(',')[2];
  return [...f.walls.filter((k) => !f.doors.includes(k)).map((k) => { const j = row(k); return [X - 0.3, X + 0.3, -10 + j * 2 - 0.3, -10 + j * 2 + 2.3]; }), ...f.doors.flatMap((k) => { const j = row(k); return [[X - 0.3, X + 0.3, -10 + j * 2 - 0.3, -10 + j * 2 + 0.2], [X - 0.3, X + 0.3, -10 + j * 2 + 1.8, -10 + j * 2 + 2.3]]; })];
}
// the 三合院's old wall only applies to the 三合院 (real estate: other houses have none)
let FIXED = [ENTRY, ...fixedRects(null)];
// how much bigger than the 28 × 20 room the layout is (1 for every layout that is not enlarged): the
// overhead cameras stand that much further back; and how far the overhead view slides
let CAM_K = 1;
const PAN = { x0: -14, x1: 14, z0: -10, z1: 10 };
// 布置 and 施工 in an enlarged room open with the WHOLE room in the picture, on a phone too (James
// 2026-12-06 三合院擴建; 2026-12-04: every corner of the house has to be visible from above). From
// how far back the room's four floor corners fit a screen of this shape, for the overhead camera of
// cameraFor() (0.92 up and 0.42 back for each 1 of distance, the game's 40° lens) looking at
// (cx, cz), with a little room at the sides and the bars at the top and bottom left clear. 0 for a
// room that is not enlarged: that one opens as it always has.
let BIG = false;
let CAM_FIT = 0; // the furthest such distance asked for so far: zooming out reaches at least that
function fitDist(aspect, cx, cz) {
  if (!BIG) return 0;
  const t = Math.tan((40 * Math.PI) / 360);
  const L = Math.hypot(0.92, 0.42);
  let d = 0;
  for (let i = 0; i < 4; i++) {
    const x = i & 1 ? PAN.x1 : PAN.x0;
    const dz = (i & 2 ? PAN.z1 : PAN.z0) - cz;
    const depth = Math.max(Math.abs(x - cx) / (t * aspect * 0.95), (0.92 * Math.abs(dz)) / (L * t * 0.7));
    d = Math.max(d, (depth + (0.42 * dz) / L) / L);
  }
  CAM_FIT = Math.max(CAM_FIT, d);
  return d;
}
const win = (k) => [[WINDOWS[k][0] - 0.4, WINDOWS[k][1] + 0.4]];
// wall spans for hanging things: north (door and window cut out), west, east (windows cut out)
const WALLS = {
  n: { axis: 'x', at: -10, min: -13.8, max: 13.8, q: 0, blocked: [[-2.8, 2.8], ...win('n')] },
  w: { axis: 'z', at: -14, min: -9.8, max: 9.8, q: 1, blocked: win('w') },
  e: { axis: 'z', at: 14, min: -9.8, max: 9.8, q: 3, blocked: win('e') },
};
// The layout in the save may be a smaller room of the house (the 護龍 wings, James 2026-12-04), and
// may have doorways to other rooms in its side walls: where furniture fits, where things hang and
// the outline for the camera all follow it.
function applyRoom(h) {
  const sh = shellOf(h);
  WALL_X = wallXOf(h);
  FIXED = [ENTRY, ...fixedRects(h)];
  CAM_K = h?.size ? Math.max(1, (sh.x1 - sh.x0) / 28, (sh.z1 - sh.z0) / 20) : 1;
  BIG = !!h?.size;
  CAM_FIT = 0;
  Object.assign(PAN, h?.size ? sh : { x0: -14, x1: 14, z0: -10, z1: 10 });
  Object.assign(ROOM, { x0: sh.x0 + 0.1, x1: sh.x1 - 0.1, z0: sh.z0 + 0.1, z1: sh.z1 - 0.1 });
  const ws = windowSpec(h);
  // (house.stairCut: the stretch of outside wall the flight up to the second floor stands against;
  // the same span sanheyuan.js wallDefsOf blocks. James 2026-12-06 三合院擴建)
  const cut = (k) => [...(ws[k] ? [[ws[k][0] - 0.4, ws[k][1] + 0.4]] : []), ...(h?.exits || []).filter((e) => e.wall === k).map((e) => [e.at - EXIT_HALF, e.at + EXIT_HALF]), ...(h?.stairCut?.[k] ? [[h.stairCut[k][0], h.stairCut[k][1]]] : [])];
  Object.assign(WALLS.n, { min: sh.x0 + 0.2, max: sh.x1 - 0.2, blocked: [[-2.8, 2.8], ...cut('n')] });
  Object.assign(WALLS.w, { at: sh.x0, min: sh.z0 + 0.2, max: sh.z1 - 0.2, blocked: cut('w') });
  Object.assign(WALLS.e, { at: sh.x1, min: sh.z0 + 0.2, max: sh.z1 - 0.2, blocked: cut('e') });
  bounds = h?.room ? { x0: sh.x0 - 1, x1: sh.x1 + 1, z0: -11, z1: sh.z1 + 1.2 } : BOUNDS;
}
// the bare concrete of a shell's walls, before they're painted
const RAW_WALL = () => canvasTex(32, 32, (g) => { g.fillStyle = '#b4b2ac'; g.fillRect(0, 0, 32, 32); for (let i = 0; i < 30; i++) { g.fillStyle = i % 2 ? '#aaa8a2' : '#bdbbb5'; g.fillRect((i * 13) % 32, (i * 7) % 32, 2, 1); } }, 3, 2);
const SNAP = 0.5;
const snap = (v) => Math.round(v / SNAP) * SNAP;
const fineSnap = (v) => Math.round(v * 10) / 10;
let fine = false;
const lightOn = (id) => (id === 'deskLamp' || id === 'crystalLamp' ? 25 : 60);
const glow = (g, on) => { g.userData.glow?.material.emissive.set(on ? '#8a6a30' : '#000000'); };

// ---- floor & wallpaper textures ----
function canvasTex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.magFilter = THREE.NearestFilter;
  return t;
}
const FLOOR_TEX = {
  tile: () => canvasTex(32, 32, (g) => { g.fillStyle = '#eeeae2'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#d2ccc0'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32); }, 7, 5),
  wood: () => canvasTex(64, 32, (g) => {
    const tones = ['#d8b48a', '#cfa97d', '#ddbb92', '#c9a274'];
    for (let r = 0; r < 4; r++) { g.fillStyle = tones[r]; g.fillRect(0, r * 8, 64, 8); g.fillStyle = '#b48c62'; g.fillRect(0, r * 8, 64, 1); g.fillRect((r * 23) % 64, r * 8, 1, 8); }
  }, 4, 7),
  tatami: () => canvasTex(32, 64, (g) => { g.fillStyle = '#c9c98a'; g.fillRect(0, 0, 32, 64); g.fillStyle = '#b8b878'; for (let y = 0; y < 64; y += 3) g.fillRect(0, y, 32, 1); g.fillStyle = '#4f6a4a'; g.fillRect(0, 0, 32, 2); g.fillRect(0, 62, 32, 2); }, 7, 2.5),
  cement: () => canvasTex(32, 32, (g) => { g.fillStyle = '#b9b8b4'; g.fillRect(0, 0, 32, 32); for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#b2b1ad' : '#c1c0bc'; g.fillRect((i * 13) % 32, (i * 7) % 32, 2, 1); } }, 3, 2),
  check: () => canvasTex(32, 32, (g) => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#2f3036'; g.fillRect(0, 0, 16, 16); g.fillRect(16, 16, 16, 16); }, 7, 5),
};
const WALL_STYLE = {
  plain: { color: '#efe9dd' },
  milktea: { color: '#e3cdb0' },
  mint: { color: '#cfe3d6' },
  mist: { color: '#c9d6e3' },
  brick: { color: '#ffffff', tex: () => canvasTex(32, 32, (g) => { g.fillStyle = '#b8614a'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#d8c8b8'; for (let r = 0; r < 4; r++) { g.fillRect(0, r * 8, 32, 1); g.fillRect(r % 2 ? 8 : 24, r * 8, 1, 8); } }, 2, 2) },
  woodpanel: { color: '#ffffff', tex: () => canvasTex(32, 32, (g) => { g.fillStyle = '#cfa97d'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#b48c62'; for (let x = 0; x < 32; x += 6) g.fillRect(x, 0, 1, 32); }, 3, 1) },
  retroTile: { color: '#ffffff', tex: () => canvasTex(32, 32, (g) => { g.fillStyle = '#f2f1ea'; g.fillRect(0, 0, 32, 32); for (let y = 0; y < 32; y += 4) for (let x = 0; x < 32; x += 4) { g.fillStyle = (x + y) % 8 ? '#8fbfa6' : '#f2f1ea'; g.fillRect(x, y, 3, 3); } }, 6, 4) },
  washi: { color: '#ffffff', tex: () => canvasTex(32, 32, (g) => { g.fillStyle = '#f2ecdd'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#e2d9c4'; for (let k = 0; k < 18; k++) g.fillRect((k * 13) % 32, (k * 7) % 32, 5, 1); }, 4, 3) },
  molding: { color: '#ffffff', tex: () => canvasTex(64, 64, (g) => { g.fillStyle = '#f5efe2'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#d8ccb4'; g.lineWidth = 2; g.strokeRect(8, 14, 48, 42); g.strokeRect(12, 18, 40, 34); g.fillStyle = '#e6dcc8'; g.fillRect(0, 4, 64, 3); }, 4, 1) },
  marbleWall: { color: '#ffffff', tex: () => canvasTex(64, 64, (g) => { g.fillStyle = '#f1efea'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#bdb8b0'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, k * 18 + 4); g.bezierCurveTo(22, k * 18 + 16, 40, k * 18 - 8, 64, k * 18 + 10); g.stroke(); } }, 3, 1) },
};

// a sample of a wallpaper for shop lists
export function wallSample(g, key, size) {
  const w = WALL_STYLE[key] || WALL_STYLE.plain;
  g.fillStyle = w.color;
  g.fillRect(0, 0, size, size);
  const im = w.tex ? w.tex().image : null;
  if (im) { const n = Math.max(1, Math.round(size / (im.width * 1.5))); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.drawImage(im, (i * size) / n, (j * size) / n, size / n, size / n); }
}

export function createHome(scene, { city, world, save, game, camera, dom }) {
  const placed = []; // { rec, group, solids, items }
  let uidNext = 1 + Math.max(0, ...(save.data.homeItems || []).map((h) => h.uid || 0));
  let editing = false;
  let selected = null;
  const undoStack = [];
  const hooks = { onChange: null, onSelect: null };
  let mode = 'furniture'; // or 'build' (施工)
  let blockers = null; // walls built in the flat (from the build module)
  let crossesWall = null; // (ax, az, bx, bz) -> true when a straight move goes through a built wall
  // 自由擺放 (James 2026-12-04): wall pieces also hang on the partition walls. The build module
  // hands over the faces of every partition (collinear stretches merged, doorways leave gaps).
  let partitionFaces = () => [];
  // every wall a piece can hang on: the outside ones, and both faces of each partition line.
  // { axis: along which the piece slides, at: the face, dir: +1/-1 the way it faces, q, segs }
  const OUTER_DIR = { n: 1, w: 1, e: -1 };
  function wallDefs() {
    const out = {};
    for (const [k, W] of Object.entries(WALLS)) out[k] = { ...W, dir: OUTER_DIR[k], segs: [[W.min, W.max]] };
    for (const f of partitionFaces()) out[f.key] = { ...f, blocked: [] };
    return out;
  }
  let defsCache = null;
  let placingPreview = false; // tryOn is looking for a spot for a 試擺 piece
  const wallDef = (key) => (defsCache || wallDefs())[key] || WALLS[key] || null;
  // pieces on partitions hang a bit lower: those walls are 5 high, not 9
  const PART_Y = 3.0;
  let extraComfort = () => 0;
  let bedBusy = () => false;
  let reward = null; // what a comfort milestone gives (building materials; never 小魚乾) // 拉拉 asleep in the bed: the cat gets in with her instead
  save.data.styles = { floor: 'tile', wall: 'plain', ownedFloor: ['tile'], ownedWall: ['plain'], ...(save.data.styles || {}) };
  save.data.comfortPaid = save.data.comfortPaid || [];

  // ---------------------------------------------------------------- geometry helpers
  const build = (id) => { const g = new THREE.Group(); CATALOG[id].build(g); return g; };
  // how tall a piece's model is (measured once), for the ceiling rule
  const CEILING = 8.6;
  const heights = {};
  const heightOf = (id) => {
    if (heights[id] == null) { const g = build(id); heights[id] = new THREE.Box3().setFromObject(g).max.y; g.traverse((o) => o.geometry?.dispose()); }
    return heights[id];
  };
  function rectOf(id, x, z, q) {
    const [w, d] = footprint(id, q);
    return [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
  }
  const overlap = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
  function surfaceRect(p) {
    const s = CATALOG[p.rec.id].surface;
    const [w, d] = p.rec.q % 2 ? [s.d, s.w] : [s.w, s.d];
    return [p.rec.x - w / 2, p.rec.x + w / 2, p.rec.z - d / 2, p.rec.z + d / 2];
  }
  function solidsOf(rec) {
    return CATALOG[rec.id].solids.map(([x0, x1, z0, z1, y0, y1]) => {
      const a = rotPoint(x0, z0, rec.q);
      const b = rotPoint(x1, z1, rec.q);
      const base = rec.y || 0;
      return {
        min: new THREE.Vector3(H + rec.x + Math.min(a[0], b[0]), base + y0, rec.z + Math.min(a[1], b[1])),
        max: new THREE.Vector3(H + rec.x + Math.max(a[0], b[0]), base + y1, rec.z + Math.max(a[1], b[1])),
        enabled: true, furniture: true,
        // thin boards up in the air (tower platforms, wall shelves, table tops) are floors only:
        // the cat jumps up through them from below and lands on top
        platform: y1 - y0 <= 0.5 && base + y0 > 0.5,
      };
    });
  }

  // ---------------------------------------------------------------- placement rules
  // Where would `id` land if dropped at local (x, z)? -> { x, z, y, q, wall?, parent?, ok }
  // 落地燈 in a corner (James 2026-12-05, a player's report: "明明有空位但是落地燈不能放置，尤其是
  // 房間角落"): the spot under the finger is only half a square past the wall or a partition, but
  // only one snapped spot in a corner fits, and the finger always overshoots it. A floor piece that
  // lands just outside the room, in a wall or a partition, slides to the nearest spot (up to 1.5)
  // where it fits instead of turning red.
  const NUDGE = [];
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (dx || dz) NUDGE.push([dx * 0.5, dz * 0.5]);
  NUDGE.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const SLIDE = new Set(['超出房間了', '那裡是牆', '被隔間牆擋住了']);
  function resolve(id, x, z, q, ignore) {
    const res = resolveAt(id, x, z, q, ignore);
    if (res.ok || res.wall || res.parent || !SLIDE.has(res.why)) return res;
    for (const [dx, dz] of NUDGE) {
      const t = resolveAt(id, res.x + dx, res.z + dz, q, ignore);
      if (t.ok && !t.parent) return t;
    }
    return res;
  }
  function resolveAt(id, x, z, q, ignore, exact = false) {
    const it = CATALOG[id];
    const skip = (p) => p === ignore || (ignore && p.rec.parent === ignore.rec.uid);
    // (James 2026-12-05 家具抓蟲: a bought piece set on a 試擺 cabinet was lost with it when the
    // trial piece was taken away, or left floating when it was bought elsewhere)
    const asPreview = ignore ? !!ignore.rec.preview : placingPreview;
    if (it.wall) {
      defsCache = wallDefs();
      // the nearest face, on the side the pointer is (a partition's face only counts along its length)
      const cands = [];
      for (const [k, W] of Object.entries(defsCache)) {
        const a = W.axis === 'x' ? x : z;
        const c = W.axis === 'x' ? z : x;
        if (W.partition) {
          if ((c - W.at) * W.dir < -0.3) continue; // the other face is nearer from this side
          if (!W.segs.some(([s0, s1]) => a > s0 - 1 && a < s1 + 1)) continue;
        }
        cands.push([k, Math.abs(c - W.at)]);
      }
      cands.sort((a, b) => a[1] - b[1]);
      const key = cands[0][0];
      const W = defsCache[key];
      const half = it.w / 2;
      // slide along the stretch the pointer is over (a partition can be in several pieces)
      const a0 = W.axis === 'x' ? x : z;
      const seg = W.segs.reduce((best, sg) => (Math.abs(a0 - (sg[0] + sg[1]) / 2) < Math.abs(a0 - (best[0] + best[1]) / 2) ? sg : best), W.segs[0]);
      const along = Math.min(seg[1] - half, Math.max(seg[0] + half, (fine ? fineSnap : snap)(a0)));
      const out = { wall: key, q: W.q, y: W.partition ? Math.min(it.wallY, PART_Y) : it.wallY, ok: true };
      const off = it.wallOff ?? it.d / 2; // from the wall face to the piece's origin
      if (W.axis === 'x') { out.x = along; out.z = W.at + W.dir * off; } else { out.z = along; out.x = W.at + W.dir * off; }
      const span = [along - half, along + half];
      if (span[0] < seg[0] - 0.01 || span[1] > seg[1] + 0.01) { out.ok = false; out.why = '這段牆不夠長'; }
      if (W.blocked.some(([a, b]) => span[0] < b && span[1] > a)) { const sc = save.data.house?.stairCut?.[key]; out.ok = false; out.why = sc && span[0] < sc[1] && span[1] > sc[0] ? '樓梯旁邊的牆不能掛東西' : key === 'n' && span[0] < 2.8 && span[1] > -2.8 ? '大門上面不能掛東西' : (save.data.house?.exits || []).some((e) => e.wall === key && span[0] < e.at + EXIT_HALF && span[1] > e.at - EXIT_HALF) ? '通往別間的門不能掛東西' : '窗戶的位置不能掛東西（不管窗戶裝了沒）'; }
      for (const p of placed) {
        if (skip(p) || p.rec.wall !== key) continue;
        const o = CATALOG[p.rec.id];
        const pa = W.axis === 'x' ? p.rec.x : p.rec.z;
        if (Math.abs(p.rec.y - out.y) < 1.4 && span[0] < pa + o.w / 2 && span[1] > pa - o.w / 2) { out.ok = false; out.why = `和牆上的「${o.name}」重疊`; }
      }
      defsCache = null;
      return out;
    }
    if (!exact) { // (exact: a test asking about a piece just where it stands)
      x = (fine ? fineSnap : snap)(x);
      z = (fine ? fineSnap : snap)(z);
    }
    const r = rectOf(id, x, z, q);
    // on top of furniture (James 2026-12-05): 小 things go on any 檯面; 中 things (TV, fish tank,
    // flower pots, the gas stove …) only on cabinets (矮櫃、高櫃、流理台、大理石邊桌); big
    // furniture and the cat's own things (litter, bowl, bed, box) stay on the floor. No towers:
    // a piece that has things on it doesn't go up onto another, and a piece that's up on another
    // has no room on top. Nothing may reach the ceiling.
    const mid = it.size === 'm';
    if (it.small || mid) {
      for (const p of placed) {
        const host = CATALOG[p.rec.id];
        if (skip(p) || !host.surface || p.rec.parent || (p.rec.preview && !asPreview)) continue;
        const s = surfaceRect(p);
        if (x < s[0] || x > s[1] || z < s[2] || z > s[3]) continue;
        const y = host.surface.y + (p.rec.y || 0);
        const res = { x, z, q, y, parent: p.rec.uid, ok: true, why: '' };
        const no = (why) => Object.assign(res, { ok: false, why });
        const tol = mid ? 0.35 : 0.01; // a TV or a tank may stick out over the edge a little
        if (mid && !host.cabinet) no(`「${host.name}」上面只能放小東西，${it.name}要放在櫃子或流理台上`);
        else if (ignore && placed.some((o) => o.rec.parent === ignore.rec.uid)) no(`${it.name}上面還有東西，不能再疊上去`);
        else if (!(r[0] >= s[0] - tol && r[1] <= s[1] + tol && r[2] >= s[2] - tol && r[3] <= s[3] + tol)) no(`「${host.name}」上面放不下了`);
        else if (y + heightOf(id) > CEILING) no('會頂到天花板');
        else for (const o of placed) {
          if (skip(o) || o.rec.parent !== p.rec.uid) continue;
          if (overlap(r, rectOf(o.rec.id, o.rec.x, o.rec.z, o.rec.q))) { no(`「${host.name}」上面放不下了`); break; }
        }
        return res;
      }
    }
    let ok = !(r[0] < ROOM.x0 || r[1] > ROOM.x1 || r[2] < ROOM.z0 || r[3] > ROOM.z1);
    // (the reason goes to the player, James 2026-12-04: "why can I tile here but not put things?")
    let why = ok ? '' : '超出房間了';
    // (a rug cannot lie under the solid flight up, nor over the stairwell upstairs: house.stairs[0]
    // only, never the basement's house.stair, where a rug may lie as before. James 2026-12-06 三合院擴建)
    if (ok && it.flat && save.data.house?.stairs?.[0] && overlap(r, save.data.house.stairs[0])) { ok = false; why = '樓梯那裡鋪不了'; }
    if (ok && !it.flat) {
      if (overlap(r, ENTRY)) { ok = false; why = '大門口要留一塊空地進出（地上有斜線的範圍）'; }
      else if (FIXED.some((f) => overlap(r, f))) { ok = false; why = '那裡是牆'; }
      if (stairRects(save.data.house).some((st) => overlap(r, st))) { ok = false; why = '樓梯口要留空'; }
      if ((save.data.house?.exits || []).some((e) => overlap(r, exitRect(save.data.house, e)))) { ok = false; why = '通往別間的門口要留空'; }
      if (ok && blockers && blockers(r)) { ok = false; why = '被隔間牆擋住了'; }
      if (ok) for (const p of placed) {
        if (skip(p) || p.rec.wall || p.rec.parent || CATALOG[p.rec.id].flat) continue;
        if (overlap(r, rectOf(p.rec.id, p.rec.x, p.rec.z, p.rec.q))) { ok = false; why = `和「${CATALOG[p.rec.id].name}」重疊`; break; }
      }
    }
    return { x, z, q, y: 0, ok, why };
  }

  // ---------------------------------------------------------------- pieces in the scene
  function wallFront(rec, out) {
    const W = wallDef(rec.wall);
    if (!W) return [rec.x, rec.z];
    return W.axis === 'x' ? [rec.x, W.at + W.dir * out] : [W.at + W.dir * out, rec.z];
  }
  function addInteractions(p) {
    p.items = [];
    const it = CATALOG[p.rec.id];
    if (!it.use) return;
    const u = it.use;
    const [x0, x1, z0, z1] = p.rec.wall
      ? (wallDef(p.rec.wall)?.axis === 'x' ? [p.rec.x - it.w / 2, p.rec.x + it.w / 2, p.rec.z - 1, p.rec.z + 2] : [p.rec.x - 2, p.rec.x + 2, p.rec.z - it.w / 2, p.rec.z + it.w / 2])
      : rectOf(p.rec.id, p.rec.x, p.rec.z, p.rec.q);
    const pad = u.near ?? 1.3;
    const [ax, az] = u.at ? rotPoint(u.at[0], u.at[1], p.rec.q) : [0, 0];
    p.items.push({
      name: 'use', label: u.label, x: H + p.rec.x, z: p.rec.z, y: u.from ?? (u.wallUse ? 0 : p.rec.y || 0),
      rect: [H + x0 - pad, H + x1 + pad, z0 - pad, z1 + pad],
      enabled: () => !editing && !(it.bed && bedBusy()),
      run: (g) => {
        if (u.litter) { g.cleanLitter?.(); return; }
        if (u.feed) { g.feed?.(); return; }
        if (u.cook) { g.cook?.({ x: H + p.rec.x, z: p.rec.z, q: p.rec.q || 0 }); return; }
        if (u.toggle) {
          p.rec.on = !p.rec.on;
          p.group.userData.light.intensity = p.rec.on ? lightOn(p.rec.id) : 0;
          glow(p.group, p.rec.on);
          g.say(p.rec.on ? '開燈了，暖暖的。' : '關燈。');
          persist();
          return;
        }
        const [wx, wz] = u.wallUse ? wallFront(p.rec, 0.65) : [p.rec.x + ax, p.rec.z + az];
        g.rest({ x: H + wx, y: (p.rec.y || 0) + u.y, z: wz, action: u.action, mood: u.mood, line: u.line, hop: !!u.hop, kind: u.kind, face: u.face !== undefined ? u.face + (p.rec.q * Math.PI) / 2 : undefined });
      },
    });
    world.interactables.push(...p.items);
  }
  function removeInteractions(p) {
    for (const it of p.items || []) {
      const i = world.interactables.indexOf(it);
      if (i >= 0) world.interactables.splice(i, 1);
    }
    p.items = [];
  }
  function show(p) {
    p.group.position.set(H + p.rec.x, p.rec.y || 0, p.rec.z);
    p.group.rotation.y = (p.rec.q * Math.PI) / 2;
  }
  // 試擺 (James 2026-12-04): a piece from the shops shown in the room before buying it,
  // see-through and not solid; buy it right there, or take it away again
  function ghostly(g) {
    g.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      o.material = mats.map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.62; c.depthWrite = false; if (c.emissive) c.emissive.set("#1d3550"); return c; });
      if (o.material.length === 1) o.material = o.material[0];
      o.castShadow = false;
      o.renderOrder = 4; // over the selection outline on the floor
    });
  }
  function put(rec) {
    const p = { rec: { ...rec }, group: build(rec.id) };
    if (rec.preview) ghostly(p.group);
    p.group.traverse((o) => { o.userData.owner = p; });
    if (p.group.userData.light) { p.group.userData.light.intensity = rec.on ? lightOn(rec.id) : 0; glow(p.group, rec.on); }
    show(p);
    scene.add(p.group);
    p.solids = rec.preview ? [] : solidsOf(p.rec);
    city.addColliders(p.solids);
    if (!rec.preview) addInteractions(p);
    placed.push(p);
    return p;
  }
  function take(p) {
    scene.remove(p.group);
    for (const s of p.solids) city.solids.remove(s, s.min.x, s.min.z, s.max.x, s.max.z);
    removeInteractions(p);
    // (James 2026-12-05 家具抓蟲: taking a piece that was already gone — the selection after a
    // doorway was cleared — spliced at -1 and quietly deleted the last piece in the room)
    const i = placed.indexOf(p);
    if (i >= 0) placed.splice(i, 1);
    if (selected === p) select(null);
  }
  function refresh(p) {
    for (const s of p.solids) city.solids.remove(s, s.min.x, s.min.z, s.max.x, s.max.z);
    removeInteractions(p);
    show(p);
    if (p.rec.preview) { p.solids = []; return; }
    p.solids = solidsOf(p.rec);
    city.addColliders(p.solids);
    addInteractions(p);
  }
  const childrenOf = (p) => placed.filter((o) => o.rec.parent === p.rec.uid);

  // ---------------------------------------------------------------- save, undo, comfort
  const snapshot = () => JSON.stringify({ items: placed.map((p) => p.rec), storage: save.data.storage, styles: save.data.styles });
  // furniture sounds (James 2026-12-05: 家具擺放): how heavy a piece sounds, from its footprint
  const weightOf = (id) => { const it = CATALOG[id] || {}; return it.small ? 0.08 : Math.min(1, ((it.w || 1) * (it.d || 1)) / 9); };
  const placeSound = (id) => play('place', weightOf(id), !!CATALOG[id]?.wall);
  function pushUndo() {
    // something came into storage from outside 布置 since the last step (bought in a shop, a
    // letter's gift): the steps from before it can't be undone any more. Checked here as well as in
    // 復原, because the next step's persist() takes the new storage as its mark, and two 復原 later
    // the shop's piece was gone (found by the 對帳 fuzz, James 2026-12-05)
    if (storeMark && outsideMark() !== storeMark) undoStack.length = 0;
    undoStack.push(snapshot());
    if (undoStack.length > 40) undoStack.shift();
  }
  let storeMark = '';
  // what 布置 itself does not hand out: storage, and the floors and walls owned (styles)
  const outsideMark = () => JSON.stringify([save.data.storage, save.data.styles?.ownedFloor, save.data.styles?.ownedWall]);
  function persist() {
    storeMark = outsideMark();
    save.update({ homeItems: placed.filter((p) => !p.rec.preview).map((p) => ({ ...p.rec })), storage: save.data.storage, styles: save.data.styles });
    save.flush();
    checkComfort();
    hooks.onChange?.();
  }
  // a different house's layout is in the save now (real estate): rebuild the furniture
  function reload() {
    applyRoom(save.data.house); // (the room, its walls and the 正身's fixed wall, from the house)
    fitGrid();
    select(null);
    for (const p of [...placed]) take(p);
    undoStack.length = 0;
    uidNext = 1 + Math.max(0, ...(save.data.homeItems || []).map((h) => h.uid || 0));
    for (const rec of withoutOrphans(save.data.homeItems)) put({ q: 0, y: 0, ...rec });
    applyStyles();
    hooks.onChange?.();
  }
  // things standing on a piece that isn't there any more (it was a 試擺 piece, or it went to
  // storage some other way) would float in the air: they go into storage
  function withoutOrphans(list) {
    const recs = (list || []).filter((x) => CATALOG[x.id]);
    const uids = new Set(recs.map((r) => r.uid));
    const out = [];
    let n = 0;
    for (const r of recs) {
      if (r.parent && !uids.has(r.parent)) { save.data.storage[r.id] = (save.data.storage[r.id] || 0) + 1; n++; } else out.push(r);
    }
    if (n) { save.data.homeItems = out; save.update({ homeItems: out, storage: save.data.storage }); }
    return out;
  }
  // a piece and whatever stands on it (a wall shelf's vase) into storage; 試擺 pieces just go.
  // Returns how many went into storage. (James 2026-12-05 家具抓蟲: a shelf taken off a wall
  // left its things floating in the air)
  function stowWith(p) {
    let n = 0;
    for (const c of [...childrenOf(p), p]) {
      if (!placed.includes(c)) continue;
      take(c);
      if (!c.rec.preview) { save.data.storage[c.rec.id] = (save.data.storage[c.rec.id] || 0) + 1; n++; }
    }
    return n;
  }
  // 復原 puts the room back the way it was, and nothing else: a piece that leaves the floor goes
  // to storage, a piece that comes back onto it comes out of storage. The storage is no longer
  // copied back whole, so a step can't take back what was bought (or bring back what was sold)
  // since: furniture is never made or lost by 復原 (found by the 對帳 fuzz, James 2026-12-05).
  // False when storage doesn't hold what the old room needs (it was sold): nothing changes then.
  function restore(snap) {
    const s = JSON.parse(snap);
    const real = (list) => list.filter((r) => !r.preview);
    const need = {};
    for (const r of real(s.items)) need[r.id] = (need[r.id] || 0) + 1;
    for (const p of placed) if (!p.rec.preview) need[p.rec.id] = (need[p.rec.id] || 0) - 1;
    if (Object.entries(need).some(([id, n]) => n > 0 && (save.data.storage[id] || 0) < n)) return false;
    select(null);
    for (const p of [...placed]) take(p);
    for (const [id, n] of Object.entries(need)) {
      if (!n) continue;
      save.data.storage[id] = (save.data.storage[id] || 0) - n;
      if (!save.data.storage[id]) delete save.data.storage[id];
    }
    // the look of the room comes back; what floors and walls are owned stays as it is now
    const st = save.data.styles || {};
    save.data.styles = { ...st, ...s.styles, ownedFloor: st.ownedFloor ?? s.styles?.ownedFloor, ownedWall: st.ownedWall ?? s.styles?.ownedWall };
    for (const rec of s.items) put(rec);
    applyStyles();
    persist();
    return true;
  }
  function comfort() {
    let pts = 0;
    const kinds = new Set();
    for (const p of placed) {
      if (p.rec.preview) continue;
      pts += CATALOG[p.rec.id].points || 0;
      kinds.add(p.rec.id);
    }
    pts += kinds.size * 2; // variety counts too
    for (const st of Object.values(SETS)) if (st.items.every((id) => kinds.has(id))) pts += st.bonus;
    pts += extraComfort();
    if (save.data.house?.painted) pts += STYLES.wall[save.data.styles.wall]?.points || 0;
    return pts;
  }
  // 主題套組 (James 2026-12-04): how far along each series is in this room
  function sets() {
    const have = new Set(placed.filter((p) => !p.rec.preview).map((p) => p.rec.id));
    return Object.entries(SETS).map(([key, st]) => ({ key, ...st, got: st.items.filter((id) => have.has(id)), done: st.items.every((id) => have.has(id)) }));
  }
  function checkSets() {
    const done = save.data.setsDone || (save.data.setsDone = []);
    for (const st of sets()) {
      if (!st.done || done.includes(st.key)) continue;
      done.push(st.key);
      save.update({ setsDone: done });
      game.say(`湊齊「${st.name}」了！整套擺在一起，舒適度 +${st.bonus}。`);
    }
  }
  function checkComfort() {
    checkSets();
    const c = comfort();
    for (const [need, fish] of COMFORT_REWARDS) {
      if (c >= need && !save.data.comfortPaid.includes(need)) {
        save.data.comfortPaid.push(need);
        save.update({ comfortPaid: save.data.comfortPaid });
        // 小魚乾 only come from the cat's own work (James 2026-12-04): building materials instead
        const got = reward?.(fish);
        game.say(`家裡越來越舒服了（舒適度 ${need}）。${got ? `拉拉送了一些材料：${got}。` : ''}`);
      }
    }
  }
  const nextReward = () => COMFORT_REWARDS.find(([need]) => comfort() < need) || null;

  // ---------------------------------------------------------------- floors & walls
  const floorMat = world.flat.floor.material;
  const wallMat = world.flat.wallMat;
  let rawWall = null;
  function applyStyles() {
    const st = save.data.styles;
    // the floor is drawn square by square by the build module
    void floorMat;
    if (!save.data.house?.painted) {
      wallMat.color.set('#ffffff');
      wallMat.map = rawWall || (rawWall = RAW_WALL());
      wallMat.needsUpdate = true;
      return;
    }
    const w = WALL_STYLE[st.wall] || WALL_STYLE.plain;
    wallMat.color.set(w.color);
    wallMat.map = w.tex ? w.tex() : null;
    wallMat.needsUpdate = true;
  }
  function setStyle(kind, key) {
    if (save.data.styles[kind] === key) return;
    pushUndo();
    save.data.styles[kind] = key;
    applyStyles();
    persist();
  }

  // ---------------------------------------------------------------- editing
  const outlineMat = new THREE.MeshBasicMaterial({ color: '#7fd38a', transparent: true, opacity: 0.55, depthWrite: false });
  const outline = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), outlineMat);
  outline.renderOrder = 3;
  outline.visible = false;
  scene.add(outline);
  const grid = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#c4bdaf', transparent: true, opacity: 0.55 }));
  grid.position.set(H, 0.02, 0);
  grid.visible = false;
  scene.add(grid);
  // (over the layout's own room, a line every unit)
  function fitGrid() { const sh = shellOf(save.data.house); grid.geometry.dispose(); grid.geometry = floorGrid(sh.x0, sh.x1, sh.z0, sh.z1, 1); }
  fitGrid();
  // the patch by the front door that has to stay clear: hatched on the floor while 布置, so it is
  // plain why nothing goes there (it can still be tiled)
  const keep = new THREE.Mesh(
    new THREE.PlaneGeometry(ENTRY[1] - ENTRY[0], ENTRY[3] - ENTRY[2]),
    new THREE.MeshBasicMaterial({
      map: canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(214, 96, 62, 0.75)'; g.lineWidth = 5; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); } }, 5, 3),
      transparent: true, opacity: 0.55, depthWrite: false,
    }),
  );
  keep.rotation.x = -Math.PI / 2;
  keep.position.set(H + (ENTRY[0] + ENTRY[1]) / 2, 0.03, (ENTRY[2] + ENTRY[3]) / 2);
  keep.visible = false;
  scene.add(keep);

  function markOutline(p, ok) {
    if (!p) { outline.visible = false; return; }
    const it = CATALOG[p.rec.id];
    const [w, d] = p.rec.wall ? (wallDef(p.rec.wall)?.axis === 'x' ? [it.w, 1.2] : [1.2, it.w]) : footprint(p.rec.id, p.rec.q);
    outline.visible = true;
    outline.scale.set(w + 0.3, 1, d + 0.3);
    const [ox, oz] = p.rec.wall ? wallFront(p.rec, 0.6) : [p.rec.x, p.rec.z];
    outline.position.set(H + ox, (p.rec.wall ? 0 : p.rec.y || 0) + 0.04, oz);
    outlineMat.color.set(ok ? '#7fd38a' : '#e5675b');
  }
  function select(p) {
    selected = p;
    markOutline(p, true);
    hooks.onSelect?.(p);
  }

  // move a piece (and whatever sits on it) to a resolved spot
  function moveTo(p, res) {
    const dq = (((res.q - p.rec.q) % 4) + 4) % 4;
    const ox = p.rec.x;
    const oz = p.rec.z;
    Object.assign(p.rec, { x: res.x, z: res.z, q: res.q, y: res.y || 0 });
    if (res.wall) p.rec.wall = res.wall; else delete p.rec.wall;
    if (res.parent) p.rec.parent = res.parent; else delete p.rec.parent;
    show(p);
    for (const c of childrenOf(p)) {
      const [rx, rz] = rotPoint(c.rec.x - ox, c.rec.z - oz, dq);
      c.rec.x = res.x + rx;
      c.rec.z = res.z + rz;
      c.rec.q = (c.rec.q + dq) % 4;
      c.rec.y = (res.y || 0) + CATALOG[p.rec.id].surface.y;
      show(c);
    }
  }

  // pointer on the 3D view: tap to select, drag to move, drag empty floor to look around
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let drag = null;
  let pan = null;
  function setRay(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  function floorPoint(e, y = 0) {
    setRay(e);
    plane.constant = -y;
    return ray.ray.intersectPlane(plane, hit) ? [hit.x - H, hit.z] : null;
  }
  function pick(e) {
    setRay(e);
    const hits = ray.intersectObjects(placed.map((p) => p.group), true);
    return hits.length ? hits[0].object.userData.owner : null;
  }
  // a second finger cancels whatever the first started (no accidental drags while pinching)
  const fingers = new Set();
  let multi = false;
  onTouchReset(() => { fingers.clear(); multi = false; });
  function onDown(e) {
    if (!editing || mode !== 'furniture' || e.button > 0) return;
    fingers.add(e.pointerId);
    if (fingers.size > 1) {
      multi = true;
      if (drag?.moved) { undoStack.pop(); drag.p.rec = { ...drag.start }; show(drag.p); for (const { c, rec } of drag.kids) { c.rec = { ...rec }; show(c); } markOutline(drag.p, true); }
      drag = null;
      pan = null;
      return;
    }
    if (multi) return;
    const p = pick(e);
    if (p) {
      const fp = floorPoint(e, 0) || [p.rec.x, p.rec.z];
      drag = {
        p, start: JSON.parse(JSON.stringify(p.rec)), kids: childrenOf(p).map((c) => ({ c, rec: { ...c.rec } })),
        grab: [fp[0] - p.rec.x, fp[1] - p.rec.z], moved: false, px: e.clientX, py: e.clientY, ok: true,
      };
      select(p);
    } else {
      pan = { px: e.clientX, py: e.clientY, x: editCam.x, z: editCam.z, moved: false };
    }
  }
  function onMove(e) {
    if (!editing || mode !== 'furniture' || multi) return;
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.px, e.clientY - drag.py) < 6) return;
      if (!drag.moved) { pushUndo(); play('lift'); }
      drag.moved = true;
      const fp = floorPoint(e, 0);
      if (!fp) return;
      const res0 = resolve(drag.p.rec.id, fp[0] - drag.grab[0], fp[1] - drag.grab[1], drag.p.rec.q, drag.p);
      // not through a wall: a piece goes to another room by way of the doorway (James 2026-12-05).
      // A finger that overshoots into a partition used to freeze the piece short of the wall, so a
      // corner next to a partition could never be reached ("房間角落空間明顯不小卻不能放"): now it goes
      // as far along the way as it can on this side, and settles in the nearest spot that fits there.
      let res = res0;
      if (!CATALOG[drag.p.rec.id].wall && crossesWall?.(drag.p.rec.x, drag.p.rec.z, res.x, res.z)) {
        const x0 = drag.p.rec.x; const z0 = drag.p.rec.z;
        const tx = fp[0] - drag.grab[0]; const tz = fp[1] - drag.grab[1];
        let lo = 0; let hi = 1;
        for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (crossesWall(x0, z0, x0 + (tx - x0) * m, z0 + (tz - z0) * m)) hi = m; else lo = m; }
        const near = resolve(drag.p.rec.id, x0 + (tx - x0) * lo, z0 + (tz - z0) * lo, drag.p.rec.q, drag.p);
        if (crossesWall(x0, z0, near.x, near.z)) {
          if (!drag.wallHit) { drag.wallHit = true; game.say('隔著牆過不去，從門口那邊拖過去。'); }
          markOutline(drag.p, false);
          return;
        }
        res = near;
      }
      moveTo(drag.p, res);
      drag.ok = res.ok;
      drag.why = res.why;
      markOutline(drag.p, res.ok);
    } else if (pan) {
      panTo(pan, e.clientX, e.clientY);
      if (Math.hypot(e.clientX - pan.px, e.clientY - pan.py) > 6) pan.moved = true;
    }
  }
  function onUp(e) {
    fingers.delete(e?.pointerId);
    if (multi) { if (!fingers.size) multi = false; return; }
    if (!editing || mode !== 'furniture') return;
    if (drag) {
      const { p, start, kids, moved, ok, why } = drag;
      drag = null;
      if (!moved) return;
      if (ok) {
        refresh(p);
        for (const c of childrenOf(p)) refresh(c);
        placeSound(p.rec.id);
        persist();
      } else {
        // doesn't fit: back where it was
        undoStack.pop();
        p.rec = { ...start };
        show(p);
        for (const { c, rec } of kids) { c.rec = { ...rec }; show(c); }
        play('bump');
        game.say(why ? `那裡放不下：${why}。` : '那裡放不下……');
      }
      markOutline(p, true);
    } else if (pan) {
      if (!pan.moved) select(null); // a tap on empty floor clears the selection
      pan = null;
    }
  }
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  // moving the overhead view (James 2026-12-04: it felt locked): in 布置 and 施工 alike, with
  // any tool in hand, two fingers dragged together slide the view, and so does the right mouse
  // button. (One finger still does what the tool does.)
  const touches = new Map();
  let slide = null;
  onTouchReset(() => { touches.clear(); if (!slide?.mouse) slide = null; });
  const middle = () => { let x = 0; let y = 0; for (const [px, py] of touches.values()) { x += px; y += py; } return [x / touches.size, y / touches.size]; };
  dom.addEventListener('pointerdown', (e) => {
    if (!editing) return;
    if (e.pointerType === 'mouse') { if (e.button === 2) slide = { px: e.clientX, py: e.clientY, x: editCam.x, z: editCam.z, mouse: true }; return; }
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) { const [px, py] = middle(); slide = { px, py, x: editCam.x, z: editCam.z }; } else slide = null;
  });
  window.addEventListener('pointermove', (e) => {
    if (!editing || !slide) return;
    if (slide.mouse) { panTo(slide, e.clientX, e.clientY); return; }
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    // (two fingers together slide the view; apart or closer they zoom it, see input.js and main.js)
    if (touches.size === 2) { const [px, py] = middle(); panTo(slide, px, py); }
  });
  const liftFinger = (e) => { touches.delete(e.pointerId); if (e.pointerType !== 'mouse' || !(e.buttons & 2)) slide = null; };
  window.addEventListener('pointerup', liftFinger);
  window.addEventListener('pointercancel', liftFinger);
  dom.addEventListener('contextmenu', (e) => { if (editing) e.preventDefault(); });

  function rotateSelected() {
    const p = selected;
    if (!p || CATALOG[p.rec.id].wall) return;
    const res = resolve(p.rec.id, p.rec.x, p.rec.z, (p.rec.q + 1) % 4, p);
    if (!res.ok) {
      play('bump');
      game.say('轉過去會撞到東西……');
      markOutline(p, false);
      setTimeout(() => selected === p && markOutline(p, true), 450);
      return;
    }
    pushUndo();
    moveTo(p, res);
    refresh(p);
    for (const c of childrenOf(p)) refresh(c);
    markOutline(p, true);
    play('turn');
    persist();
  }
  function stowSelected() {
    const p = selected;
    if (!p) return;
    pushUndo();
    // only what was paid for goes into storage: a 試擺 piece (or one sitting on this) just goes
    // (a 試擺 vase on a real cabinet used to come back as a free vase when the cabinet was put away)
    for (const c of [...childrenOf(p), p]) {
      if (!c.rec.preview) save.data.storage[c.rec.id] = (save.data.storage[c.rec.id] || 0) + 1;
      take(c);
    }
    if (p.rec.preview) { select(null); persist(); return; }
    play('stow');
    game.say(`把${CATALOG[p.rec.id].name}收起來了。`);
    select(null);
    persist();
  }
  // how far the search for a free spot goes: along a wall either way from the door wall's middle,
  // and out from the middle of the view. 13 and 16 in the 28 × 20 room; in an enlarged room far
  // enough to reach all of it (James 2026-12-06 三合院擴建).
  const wallReach = () => (save.data.house?.size ? Math.max(13, ROOM.x1 - 0.9, ROOM.z1 - 0.9) : 13);
  const floorReach = () => (save.data.house?.size ? Math.max(16, Math.hypot(ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0) / 2 + 1) : 16);
  // out of storage: appears in the first free spot near the middle of the view, selected
  function fromStorage(id) {
    if (!(save.data.storage[id] > 0)) return false;
    const it = CATALOG[id];
    let res = null;
    if (it.wall) {
      outer: for (const key of ['n', 'w', 'e']) {
        for (let v = 0; v <= wallReach(); v += 0.5) {
          for (const sgn of [1, -1]) {
            const a = v * sgn;
            const t = resolve(id, key === 'n' ? a : WALLS[key].at, key === 'n' ? WALLS.n.at : a, 0, null);
            if (t.ok) { res = t; break outer; }
          }
        }
      }
    } else {
      outer: for (let r = 0; r < floorReach(); r += 0.5) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
          const t = resolve(id, editCam.x + Math.cos(a) * r, editCam.z + Math.sin(a) * r, 0, null);
          if (t.ok && !t.parent) { res = t; break outer; }
          if (r === 0) break;
        }
      }
    }
    if (!res) { game.say('家裡放不下了……先收一些東西吧。'); return false; }
    pushUndo();
    save.data.storage[id] -= 1;
    if (!save.data.storage[id]) delete save.data.storage[id];
    const rec = { uid: uidNext++, id, x: res.x, z: res.z, q: res.q, y: res.y || 0, on: false };
    if (res.wall) rec.wall = res.wall;
    const p = put(rec);
    select(p);
    placeSound(id);
    persist();
    return true;
  }
  function tryOn(id) {
    const it = CATALOG[id];
    let res = null;
    placingPreview = true;
    if (it.wall) {
      outer: for (const key of ['n', 'w', 'e']) for (let v = 0; v <= wallReach(); v += 0.5) for (const sgn of [1, -1]) { const a = v * sgn; const t = resolve(id, key === 'n' ? a : WALLS[key].at, key === 'n' ? WALLS.n.at : a, 0, null); if (t.ok) { res = t; break outer; } }
    } else {
      outer: for (let r = 0; r < floorReach(); r += 0.5) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const t = resolve(id, editCam.x + Math.cos(a) * r, editCam.z + Math.sin(a) * r, 0, null); if (t.ok && !t.parent) { res = t; break outer; } if (r === 0) break; }
    }
    placingPreview = false;
    if (!res) { game.say('家裡沒有空位可以試擺了。'); return false; }
    const rec = { uid: uidNext++, id, x: res.x, z: res.z, q: res.q, y: res.y || 0, on: false, preview: true };
    if (res.wall) rec.wall = res.wall;
    select(put(rec));
    placeSound(id);
    hooks.onChange?.();
    return true;
  }
  const previews = () => placed.filter((p) => p.rec.preview);
  function buyPreview(p) {
    const it = CATALOG[p.rec.id];
    if (save.data.fish < it.price) { game.say(`小魚乾不夠，${it.name}售價 ${it.price} 條。`); return false; }
    save.addFish(-it.price);
    undoStack.length = 0; // bought is bought: 復原 from before would take the paid piece away again
    const was = selected === p;
    take(p);
    const rec = { ...p.rec };
    delete rec.preview;
    const q = put(rec);
    if (was) select(q);
    persist();
    return true;
  }
  function buyAllPreviews() {
    const list = previews();
    const total = list.reduce((a, p) => a + CATALOG[p.rec.id].price, 0);
    if (save.data.fish < total) { game.say(`全部要 ${total} 條，持有 ${save.data.fish} 條，不夠喔。可以一件一件買。`); return false; }
    for (const p of list) buyPreview(p);
    game.say(`試擺的 ${list.length} 件全部買下了，共 ${total} 條。`);
    return true;
  }
  function clearPreviews() {
    const list = previews();
    for (const p of list) {
      for (const c of childrenOf(p)) if (!c.rec.preview) { take(c); save.data.storage[c.rec.id] = (save.data.storage[c.rec.id] || 0) + 1; }
      take(p);
    }
    if (selected?.rec.preview) select(null);
    persist();
    if (list.length) hooks.onChange?.();
    return list.length;
  }
  function sell(id) {
    if (!(save.data.storage[id] > 0)) return;
    undoStack.length = 0; // a sale is final: 復原 used to put the piece back and keep the money
    save.data.storage[id] -= 1;
    if (!save.data.storage[id]) delete save.data.storage[id];
    const back = Math.floor(CATALOG[id].price / 2);
    save.addFish(back);
    game.say(`把${CATALOG[id].name}賣掉了，拿回 ${back} 條小魚乾。`);
    persist();
  }

  // ---------------------------------------------------------------- the edit camera
  // looked at from one of four sides (yaw = quarter turns), so no corner stays hidden behind a wall
  const editCam = { x: 0, z: 1, dist: 46, turn: 0, yaw: 0 };
  // a drag on the screen slides the view: right on the screen is the camera's right, whichever
  // side it is looking from
  function panTo(from, px, py) {
    const k = editCam.dist / 650;
    const dx = (px - from.px) * k;
    const dy = (py - from.py) * k;
    const c = Math.cos(editCam.yaw);
    const sn = Math.sin(editCam.yaw);
    editCam.x = Math.min(PAN.x1, Math.max(PAN.x0, from.x - (dx * c + dy * sn)));
    editCam.z = Math.min(PAN.z1, Math.max(PAN.z0, from.z - (-dx * sn + dy * c)));
  }
  function setEditing(on) {
    editing = on;
    grid.visible = on;
    keep.visible = on;
    if (!on) { select(null); drag = null; pan = null; }
    if (on) {
      const aspect = dom.clientWidth / Math.max(1, dom.clientHeight);
      editCam.x = (bounds.x0 + bounds.x1) / 2;
      editCam.z = (bounds.z0 + bounds.z1) / 2 + 0.9;
      editCam.dist = Math.max(CAM_K * Math.min(72, Math.max(34, 29 / Math.max(0.35, aspect))), fitDist(Math.max(0.35, aspect), editCam.x, editCam.z));
    }
    hooks.onChange?.();
  }
  function cameraFor(pos, look, dt = 0) {
    // overhead, tilted a little so the furniture still reads as 3D; turning glides round
    const want = (editCam.turn * Math.PI) / 2;
    editCam.yaw += (want - editCam.yaw) * (dt ? 1 - Math.exp(-dt * 9) : 1);
    look.set(H + editCam.x, 0, editCam.z);
    pos.set(H + editCam.x + Math.sin(editCam.yaw) * editCam.dist * 0.42, editCam.dist * 0.92, editCam.z + Math.cos(editCam.yaw) * editCam.dist * 0.42);
  }

  // ---------------------------------------------------------------- restore
  if (!save.data.house) {
    // the flat becomes a bare shell (James 2026-12-04): whatever was out goes into storage, the
    // pieces that used to be built in are added to it, and the bed and the cat's bowl are put
    // out so the cat can still sleep and eat straight away
    let n = 0;
    for (const r of save.data.homeItems || []) {
      if (!CATALOG[r.id]) continue;
      save.data.storage[r.id] = (save.data.storage[r.id] || 0) + 1;
      n++;
    }
    for (const id of STARTER) save.data.storage[id] = (save.data.storage[id] || 0) + 1;
    const out = [['bigBed', -9, -4.5, 3], ['catBowl', 11.5, 6.5, 0]];
    const recs = [];
    for (const [id, x, z, q] of out) {
      save.data.storage[id] -= 1;
      if (!save.data.storage[id]) delete save.data.storage[id];
      recs.push({ uid: uidNext++, id, x, z, q, y: 0, on: false });
    }
    save.data.styles.ownedFloor = [...new Set([...save.data.styles.ownedFloor, 'tile', 'wood'])];
    save.update({ house: freshHouse(), homeItems: recs, storage: save.data.storage, styles: save.data.styles });
    setTimeout(() => game.say(n ? `家變成毛胚屋了！原本的 ${n} 件家具收進倉庫，床和貓碗先幫你擺好。按「布置」→「施工」開始蓋。` : '這是毛胚屋，什麼都要自己來。床和貓碗先擺好了，按「布置」→「施工」開始蓋房子。'), 4500);
  }
  // (the 三合院, James 2026-12-04: anything standing where the 正身's fixed wall now is goes into
  // storage; the bed moves over into the 大房間. Only where that wall is: a room or a bought house
  // has none, and a reload inside one used to put away whatever stood on x = -4, James 2026-12-05)
  applyRoom(save.data.house); // (FIXED: the wall of THIS house, on its own line)
  {
    const recs = withoutOrphans(save.data.homeItems);
    const moved = new Set();
    for (const r of recs) {
      if (r.wall || r.parent || CATALOG[r.id].flat) continue;
      const rect = rectOf(r.id, r.x, r.z, r.q || 0);
      if (!FIXED.slice(1).some((f) => overlap(rect, f))) continue;
      if (r.id === 'bigBed') Object.assign(r, { x: (WALL_X ?? -4) - 5, z: -4.5, q: 3 }); // (5 into the 大房間: -9, or -11 in the enlarged 正身)
      else moved.add(r.uid);
    }
    for (const r of recs) if (r.parent && moved.has(r.parent)) moved.add(r.uid);
    for (const r of recs) {
      if (moved.has(r.uid)) save.data.storage[r.id] = (save.data.storage[r.id] || 0) + 1;
      else put({ q: 0, y: 0, ...r });
    }
    if (moved.size) {
      save.update({ homeItems: placed.map((p) => ({ ...p.rec })), storage: save.data.storage });
      setTimeout(() => game.say(`搬進三合院了！有 ${moved.size} 件家具擋到大房間和客廳中間的牆，先收進倉庫。`), 5000);
    }
  }
  applyRoom(save.data.house);
  applyStyles();

  return {
    // a cheap piece the family might bring back from a furniture fair
    reload, tryOn, buyPreview, buyAllPreviews, clearPreviews,
    previews: () => previews().map((p) => ({ id: p.rec.id, price: CATALOG[p.rec.id].price })),
    get selectedIsPreview() { return !!selected?.rec.preview; },
    buySelected: () => (selected?.rec.preview ? buyPreview(selected) : false),
    // move anything standing in a rect into storage (e.g. where the basement stairs go)
    clearRect(rect) {
      let n = 0;
      for (const p of [...placed]) {
        // (a piece up on another goes with its host; checked on its own as well it was stored twice)
        if (p.rec.wall || p.rec.parent || CATALOG[p.rec.id].flat || !placed.includes(p)) continue;
        if (!overlap(rectOf(p.rec.id, p.rec.x, p.rec.z, p.rec.q || 0), rect)) continue;
        // (a 試擺 piece was never bought: it just goes, James 2026-12-05 — it used to land in
        // storage, so a counter tried out by a doorway turned into a free one, again and again)
        for (const c of childrenOf(p)) { take(c); if (!c.rec.preview) { save.data.storage[c.rec.id] = (save.data.storage[c.rec.id] || 0) + 1; n++; } }
        take(p);
        if (!p.rec.preview) { save.data.storage[p.rec.id] = (save.data.storage[p.rec.id] || 0) + 1; n++; }
      }
      if (n) persist();
      return n;
    },
    // take down whatever hangs on a stretch of an outside wall (a doorway is going in there)
    clearWallSpan(side, a, b) {
      let n = 0;
      for (const p of [...placed]) {
        if (p.rec.wall !== side) continue;
        const at = wallDef(side).axis === 'x' ? p.rec.x : p.rec.z;
        const w = CATALOG[p.rec.id].w;
        if (at + w / 2 <= a || at - w / 2 >= b) continue;
        n += stowWith(p);
      }
      if (n) persist();
      return n;
    },
    randomCheap() { const ids = Object.keys(CATALOG).filter((id) => (CATALOG[id].sold || []).length && CATALOG[id].price <= 20); return ids[Math.floor(Math.random() * ids.length)] || null; },
    get editing() { return editing; },
    setEditing,
    get mode() { return mode; },
    setMode(m) {
      mode = m;
      select(null);
      drag = null;
      pan = null;
      grid.visible = editing && m === 'furniture';
      if (m === 'build') {
        // the whole flat in view, sitting above the 施工 toolbar
        const aspect = dom.clientWidth / Math.max(1, dom.clientHeight);
        editCam.x = (bounds.x0 + bounds.x1) / 2;
        editCam.z = (bounds.z0 + bounds.z1) / 2 - 0.1 + CAM_K * (aspect < 1 ? 6 : 3);
        editCam.dist = Math.max(CAM_K * Math.min(84, Math.max(40, 36 / Math.max(0.35, aspect))), fitDist(Math.max(0.35, aspect), editCam.x, editCam.z));
      }
      hooks.onChange?.();
    },
    setBlockers(f, cross) { blockers = f; if (cross) crossesWall = cross; },
    setPartitionFaces(f) { partitionFaces = f; },
    // for testing: take one from storage and put it where (x, z) resolves to
    debugPlaceAt(id, x, z, q = 0) {
      if (!(save.data.storage[id] > 0)) return { ok: false, why: 'none in storage' };
      const res = resolve(id, x, z, q, null);
      if (!res.ok) return res;
      save.data.storage[id] -= 1;
      const rec = { uid: uidNext++, id, x: res.x, z: res.z, q: res.q, y: res.y || 0, on: false };
      if (res.wall) rec.wall = res.wall;
      if (res.parent) rec.parent = res.parent;
      put(rec);
      persist();
      return res;
    },
    // partitions changed (built, knocked down, made into a door): what hung on a face that's gone
    // or no longer long enough goes back to storage
    dropOrphans() {
      const defs = wallDefs();
      let n = 0;
      for (const p of [...placed]) {
        if (!p.rec.wall || WALLS[p.rec.wall]) continue;
        const W = defs[p.rec.wall];
        const a = W ? (W.axis === 'x' ? p.rec.x : p.rec.z) : 0;
        const h = CATALOG[p.rec.id].w / 2;
        if (W && W.segs.some(([s0, s1]) => a - h >= s0 - 0.01 && a + h <= s1 + 0.01)) continue;
        n += stowWith(p);
      }
      if (n) { persist(); game.say(`牆拆掉了，上面掛的 ${n} 樣東西收回倉庫。`); }
      return n;
    },
    // 細調 (James 2026-12-04 自由擺放): snap to a tenth of a square instead of half
    get fine() { return fine; },
    setFine(on) { fine = !!on; },
    debug: {
      resolve, select: (uid) => select(placed.find((p) => p.rec.uid === uid) || null), // select: for scripted tests (對帳 fuzz, James 2026-12-05)
      // would this piece be accepted where it stands? (exact: without snapping it to the grid first)
      resolveAt: (id, x, z, q, uid, exact = false) => resolveAt(id, x, z, q, placed.find((p) => p.rec.uid === uid) || null, exact),
      recs: () => placed.map((p) => ({ ...p.rec })),
    },
    // the house's outline on the ground, outside walls included (relative to the set's origin).
    // The far view, its centre and the walls it takes away all follow this, so a house that grows
    // (the 護龍 wings, a bigger house) still fits the picture (James 2026-12-04).
    bounds: () => bounds,
    // the x of the 正身's fixed wall in the layout that is showing (null in a house without one)
    get wallX() { return WALL_X; },
    // the house in the save changed shape without a reload (a doorway to a new room)
    applyRoom: () => applyRoom(save.data.house),
    setExtraComfort(f) { extraComfort = f; },
    setBedBusy(f) { bedBusy = f; },
    setReward(f) { reward = f; },
    applyStyles,
    recheck() { checkComfort(); hooks.onChange?.(); },
    // footprints (flat-local) of everything standing on the floor, rugs included
    footprints: () => placed.filter((p) => !p.rec.wall && !p.rec.parent).map((p) => rectOf(p.rec.id, p.rec.x, p.rec.z, p.rec.q)),
    // spans taken along an outside wall by things hanging there
    wallSpans: (side) => placed.filter((p) => p.rec.wall === side).map((p) => { const a = wallDef(side).axis === 'x' ? p.rec.x : p.rec.z; const w = CATALOG[p.rec.id].w; return [a - w / 2, a + w / 2]; }),
    // placed pieces, for 拉拉 (her bed, desk, TV, beanbag)
    placedOf: (id) => placed.filter((p) => p.rec.id === id && !p.rec.preview),
    get selected() { return selected; },
    rotateSelected, stowSelected, fromStorage, sell, setStyle,
    undo() {
      // the storage changed from outside 布置 since (bought in a shop, a gift from the mailbox, a
      // doorway cleared): going back would lose those or bring things back twice (James 2026-12-05)
      if (undoStack.length && storeMark && outsideMark() !== storeMark) { undoStack.length = 0; game.say('倉庫的東西有變動（買了或收到新東西），之前的步驟不能復原了。'); return; }
      if (!undoStack.length) { game.say('沒有可以復原的了。'); return; }
      if (!restore(undoStack.pop())) { undoStack.length = 0; game.say('之前的家具已經賣掉了，不能再復原了。'); }
    },
    canUndo: () => undoStack.length > 0,
    comfort, nextReward, sets,
    editCam, cameraFor,
    panTo,
    // look from the next side round (a quarter turn)
    turnEdit(d = 1) { editCam.turn += d; },
    // keys: slide the view
    nudgeEdit(x, y, dt) { if (x || y) panTo({ px: 0, py: 0, x: editCam.x, z: editCam.z }, -x * dt * 110, y * dt * 110); },
    // d > 0: further away. A button press is one step; the wheel and a pinch give an amount.
    // a broken number in the overhead view (James 2026-12-05, see healView in main.js): back to the default
    healEdit() {
      if ([editCam.x, editCam.z, editCam.dist, editCam.yaw, editCam.turn].every(Number.isFinite)) return false;
      editCam.turn = 0; editCam.yaw = 0;
      editCam.x = (bounds.x0 + bounds.x1) / 2 || 0; editCam.z = (bounds.z0 + bounds.z1) / 2 + 0.9 || 1; editCam.dist = 46 * CAM_K;
      return true;
    },
    // 視角回正 while arranging: straight on, the whole room in view
    resetEditView() { editCam.turn = 0; editCam.yaw = 0; editCam.x = (bounds.x0 + bounds.x1) / 2 || 0; editCam.z = (bounds.z0 + bounds.z1) / 2 + 0.9 || 1; const aspect = Math.max(0.35, dom.clientWidth / Math.max(1, dom.clientHeight)); editCam.dist = Math.max(CAM_K * Math.min(72, Math.max(34, 29 / aspect)), fitDist(aspect, editCam.x, editCam.z)); },
    zoomEdit(d, smooth = false) { if (!Number.isFinite(d)) return; editCam.dist = Math.min(Math.max(84 * CAM_K, CAM_FIT), Math.max(18, editCam.dist * (smooth ? Math.exp(d * 0.35) : d > 0 ? 1.12 : 1 / 1.12))); },
    storage: () => save.data.storage,
    styles: () => save.data.styles,
    hooks,
    count: (id) => (save.data.storage[id] || 0) + placed.filter((p) => p.rec.id === id && !p.rec.preview).length,
    has: (id) => placed.some((p) => p.rec.id === id && !p.rec.preview),
    // floor footprints (flat-local) of placed furniture, and the built-in pieces, for 拉拉's walking
    floorRects: () => placed.filter((p) => !p.rec.preview && !p.rec.wall && !p.rec.parent && !CATALOG[p.rec.id].flat).map((p) => rectOf(p.rec.id, p.rec.x, p.rec.z, p.rec.q)),
    fixedRects: () => FIXED,
    // the floor of the layout showing now (flat-local), inside its walls
    room: () => ({ ...ROOM }),
    // show how dirty the litter box is
    setLitter(n) {
      for (const p of placed) {
        const d = p.group.userData.dirt;
        if (d) d.forEach((m, i) => { m.visible = i < n; });
      }
    },
    selectedScreen(v) {
      // where to float the selection toolbar
      if (!selected) return null;
      v.set(selected.group.position.x, selected.group.position.y + 3, selected.group.position.z).project(camera);
      return v;
    },
    animate(t) {
      const now = new Date();
      for (const p of placed) {
        const f = p.group.userData.fish;
        if (f) {
          f.forEach((m, i) => {
            m.position.x = Math.sin(t * (0.6 + i * 0.3) + i * 2) * 1.1;
            m.position.y = 2.3 + Math.sin(t * 0.9 + i) * 0.35;
            m.rotation.y = Math.cos(t * (0.6 + i * 0.3) + i * 2) > 0 ? 0 : Math.PI;
          });
        }
        const hands = p.group.userData.hands;
        if (hands) {
          // a real clock: the device's time
          hands.hour.rotation.z = -(((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2;
          hands.minute.rotation.z = -(now.getMinutes() / 60) * Math.PI * 2;
        }
      }
      if (selected && editing && !drag) outlineMat.opacity = 0.4 + Math.sin(t * 5) * 0.15;
    },
  };
}
