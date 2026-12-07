import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '../parts.js';
import { homeDims } from './sanheyuan.js';

// The 三合院 from outside, as meshes and nothing else (James 2026-12-06 三合院擴建).
//
//   buildSanheyuanShell(group, frame, tier, opt) → { root, mainG, leftG, rightG, gateLeaves, gateWidth, dims }
//
// - `frame` = { at, front, u, n } as world.homeFrame gives it: at(a, b) is the world point `a` along
//   the street and `b` in from its centre line, `front` is where the 埕 starts.
// - `tier`: 0 = the house as it always was, 1 = every hall ×1.3 on the ground (sanheyuan.js homeDims),
//   2 = two storeys: the same halls with their walls one storey higher, and on each hall group ONE
//   more mesh (storey2 below) that makes the upper floor look like one.
// - `opt.plaque`: the name on the 匾額 (default 林慢慢的家).
// It adds ONE group to `group` (the three halls with their roofs and ridge ends, the main door's
// dressing, the wing doors and windows, the 埕's brick paving with the jar and the bench, the apron
// in front) and has no other effect: no colliders, no interactables, no places, no save read. The
// player's own house (world.js) calls it and then adds its solids, door and 菜圃 itself; the same
// call draws the house on the other home street, or another player's house, as a read-only shell.
// Materials and textures are made once and shared by every shell.

const SIGN_FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a shop sign / 橫批: one line of text on a plain ground (world.js uses it for the shop row too)
export function signTexture(text, bg, fg = '#ffffff', w = 256, h = 64) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = `bold ${Math.round(h * 0.56)}px ${SIGN_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
}
// ---- textures for the 三合院's main door (James 2026-12-05) ----
// one leaf of the door: red lacquer, a darker rail round it, rows of brass studs
function gateLeafTexture() {
  return canvasTexture(128, 296, (g) => {
    g.fillStyle = '#b3271e';
    g.fillRect(0, 0, 128, 296);
    g.strokeStyle = '#8c1c16';
    g.lineWidth = 6;
    g.strokeRect(7, 7, 114, 282);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
      const x = 28 + c * 24;
      const y = 36 + r * 45;
      g.fillStyle = '#8a6a1c';
      g.beginPath(); g.arc(x + 1, y + 1.5, 6.5, 0, 7); g.fill();
      g.fillStyle = '#e6b93f';
      g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
      g.fillStyle = '#f6dc84';
      g.beginPath(); g.arc(x - 1.5, y - 2, 2.2, 0, 7); g.fill();
    }
  });
}
// the 匾額: gold characters on dark wood
function plaqueTexture(text) {
  return canvasTexture(512, 144, (g) => {
    g.fillStyle = '#2f1d12';
    g.fillRect(0, 0, 512, 144);
    g.strokeStyle = '#c99a2e';
    g.lineWidth = 4;
    g.strokeRect(12, 12, 488, 120);
    g.fillStyle = '#f0c95a';
    g.font = `900 80px ${SIGN_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 76);
  });
}
// one strip of a 春聯: the line written downward, black on red
function coupletTexture(text) {
  const n = text.length;
  return canvasTexture(64, 300, (g) => {
    g.fillStyle = '#cf3528';
    g.fillRect(0, 0, 64, 300);
    g.strokeStyle = '#e8b84a';
    g.lineWidth = 2;
    g.strokeRect(3, 3, 58, 294);
    g.fillStyle = '#1f1410';
    g.font = `bold 34px ${SIGN_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) g.fillText(text[i], 32, 14 + ((i + 0.5) * 272) / n + 1);
  });
}
// the 埕's brick paving (one canvas; each repeat count gets its own texture object over it)
let yardCanvas = null;
function yardTexture(rx, ry) {
  if (!yardCanvas) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g2 = c.getContext('2d');
    g2.fillStyle = '#c98466';
    g2.fillRect(0, 0, 64, 64);
    g2.fillStyle = '#b06f53';
    for (let r = 0; r < 4; r++) { g2.fillRect(0, r * 16, 64, 1); for (let k = 0; k < 4; k++) g2.fillRect(((k * 16 + (r % 2) * 8) % 64), r * 16, 1, 16); }
    yardCanvas = c;
  }
  const t = new THREE.CanvasTexture(yardCanvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- materials: made on first use, shared by every shell (a second shell adds geometry, never a
// new material program) ----
const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const hm = (c) => once(`toon:${c}`, () => toon(c));
const basicMap = (key, tex) => once(`board:${key}`, () => new THREE.MeshBasicMaterial({ map: tex() }));

const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ---- tier 2: the upper storey (James 2026-12-06 三合院擴建) ----
// Everything that makes a hall's upper floor look like one, in the manner of a two-storey 閩南 house,
// as ONE merged vertex-coloured mesh added to that hall's group (so the hall cut-away, which hides
// the group, hides it too; one draw call a hall, no shadow pass):
//   - toward the 埕: a gallery (走馬廊) on a plaster slab with a tile-red edge, brick piers with stone
//     caps, a stone rail on green-glazed vase balusters; its floor is at the hall's own ground-storey
//     height (D.wallH1), so it steps up from the wings to the side bays to the 正廳, with stone steps
//     between; over each ground-floor window and wing door a second 竹節窗; in the 正廳 a wooden door
//     onto the gallery between two windows
//   - on the outer faces (the back, the ends, the wings' street gables): a plaster string course at
//     the same height and windows upstairs
// The gallery never stands further out than D.balcony.depth nor higher than D.balcony.rail above its
// floor: festivals.js hangs things just outside that box. mesh.userData.gallery lists the slab and
// balustrade boxes [x0, x1, y0, y1, z0, z1] in the compound's frame (for tests).
const S2 = { brick: '#b8614a', plaster: '#efe6d6', tile: '#a5492f', granite: '#cbc4b6', glaze: '#3f8f6a', dim: '#2e211b', door: '#6e452e', panel: '#8a5a3a', gold: '#e2b23a' };
const tmpC = new THREE.Color();
function tinted(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  tmpC.set(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = tmpC.r; a[i * 3 + 1] = tmpC.g; a[i * 3 + 2] = tmpC.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// one baluster: a glazed vase, turned (unit height; six sides are enough at the size it is seen)
const VASE = [[0.075, 0], [0.04, 0.13], [0.105, 0.42], [0.04, 0.86], [0.075, 1]];
function storey2(g, D, which) {
  const b = D.balcony;
  const { MAIN, WL, WR, BAY, ZF } = D;
  const H1 = D.wallH1;
  const UP = 1.9; // a window upstairs: its middle above the floor (sill at 1.1, as high as the one below is wide open)
  const list = [];
  const notes = [];
  // a wall face: `axis` is the axis of its normal, `sign` the way out of the wall, `at` where it stands.
  // On it: s = along the wall (the other axis), y = up, o = out from the face.
  const face = (axis, sign, at) => ({ axis, sign, at });
  const xz = (f, s, o) => (f.axis === 'x' ? [f.at + f.sign * o, s] : [s, f.at + f.sign * o]);
  // a box `a` along the wall, `h` high, `t` out of it, its middle at (s, y, o)
  const box = (f, a, h, t, s, y, o, color) => {
    const geo = f.axis === 'x' ? new THREE.BoxGeometry(t, h, a) : new THREE.BoxGeometry(a, h, t);
    const [x, z] = xz(f, s, o);
    list.push(tinted(geo.translate(x, y, z), color));
  };
  const rod = (f, r, h, s, y, o, color) => {
    const [x, z] = xz(f, s, o);
    list.push(tinted(new THREE.CylinderGeometry(r, r, h, 6, 1, true).translate(x, y, z), color));
  };
  const note = (k, f, s0, s1, o0, o1, y0, y1) => {
    const [xa, za] = xz(f, s0, o0);
    const [xb, zb] = xz(f, s1, o1);
    notes.push({ k, b: [Math.min(xa, xb), Math.max(xa, xb), y0, y1, Math.min(za, zb), Math.max(za, zb)] });
  };
  let vase = null;
  // the gallery along a face from s0 to s1, its floor at y1; the balustrade runs r0..r1 (default: all of it)
  const gallery = (f, s0, s1, y1, r0 = s0, r1 = s1) => {
    const E = 0.06; // the tile-red edge
    box(f, s1 - s0, b.slab, b.depth - E, (s0 + s1) / 2, y1 - b.slab / 2, (b.depth - E) / 2, S2.plaster);
    box(f, s1 - s0, b.slab, E, (s0 + s1) / 2, y1 - b.slab / 2, b.depth - E / 2, S2.tile);
    note('slab', f, s0, s1, 0, b.depth, y1 - b.slab, y1);
    const o = b.depth - 0.15; // the balustrade's centre line: 0.3 wide on the slab's edge
    const n = Math.max(1, Math.ceil((r1 - r0 - 0.3) / 5));
    const step = (r1 - r0 - 0.3) / n;
    const hb = b.rail - 0.24; // a baluster: from the kerb to the rail
    if (!vase) vase = tinted(new THREE.LatheGeometry(VASE.map(([r, y]) => new THREE.Vector2(r, y * hb)), 6), S2.glaze);
    for (let k = 0; k <= n; k++) {
      const p = r0 + 0.15 + k * step;
      box(f, 0.3, b.rail - 0.08, 0.3, p, y1 + (b.rail - 0.08) / 2, o, S2.brick); // a brick pier
      box(f, 0.36, 0.08, 0.3, p, y1 + b.rail - 0.04, o, S2.granite); // its stone cap
      box(f, 0.2, 0.14, 0.6, p, y1 - b.slab - 0.07, 0.3, S2.granite); // a stone corbel under the slab, in two steps
      box(f, 0.2, 0.14, 0.32, p, y1 - b.slab - 0.21, 0.16, S2.granite);
      if (k === n) break;
      const a = step - 0.3;
      box(f, a, 0.1, 0.2, p + step / 2, y1 + b.rail - 0.13, o, S2.granite); // the rail
      box(f, a, 0.06, 0.2, p + step / 2, y1 + 0.03, o, S2.plaster); // the kerb the balusters stand on
      const m = Math.max(1, Math.round(a / 0.45));
      for (let j = 0; j < m; j++) {
        const [x, z] = xz(f, p + 0.15 + ((j + 0.5) * a) / m, o);
        list.push(vase.clone().translate(x, y1 + 0.06, z));
      }
    }
    note('rail', f, r0, r1, b.depth - 0.3, b.depth, y1, y1 + b.rail);
  };
  // a 竹節窗 like the ones downstairs (2.2 x 1.6): dark pane, stone frame, five glazed bars; `joints`:
  // with the bamboo joints (the windows that are seen from close)
  const win = (f, s, yc, joints) => {
    const ww = 2.2;
    const hh = 1.6;
    box(f, ww, hh, 0.16, s, yc, 0.08, S2.dim);
    for (const k of [-1, 1]) box(f, 0.16, hh + 0.32, 0.26, s + k * (ww / 2 + 0.08), yc, 0.13, S2.granite);
    for (const k of [-1, 1]) box(f, ww + 0.5, 0.18, 0.3, s, yc + k * (hh / 2 + 0.09), 0.15, S2.granite);
    for (let k = -2; k <= 2; k++) {
      rod(f, 0.075, hh, s + k * 0.4, yc, 0.2, S2.glaze);
      if (joints) for (const yy of [-0.4, 0, 0.4]) rod(f, 0.1, 0.06, s + k * 0.4, yc + yy, 0.2, S2.glaze);
    }
  };
  // a plaster string course at the upper floor's height
  const course = (f, s0, s1, y) => box(f, s1 - s0, 0.25, 0.08, (s0 + s1) / 2, y, 0.04, S2.plaster);
  if (which === 'main') {
    const mid = face('z', -1, ZF);
    const side = face('z', -1, MAIN[2]);
    const back = face('z', 1, MAIN[3]);
    // the 正廳: its gallery, the door onto it (two leaves, lattice above, a panel below, a stone frame) and a window either side
    gallery(mid, -BAY, BAY, H1.mid);
    const y0 = H1.mid;
    box(mid, 2.2, 2.8, 0.14, 0, y0 + 1.4, 0.07, S2.door);
    box(mid, 0.05, 2.8, 0.02, 0, y0 + 1.4, 0.15, S2.dim);
    for (const k of [-1, 1]) {
      box(mid, 0.76, 1.2, 0.02, k * 0.55, y0 + 1.95, 0.15, S2.dim); // the lattice
      for (const q of [-1, 1]) box(mid, 0.05, 1.2, 0.03, k * 0.55 + q * 0.13, y0 + 1.95, 0.165, S2.panel);
      for (const q of [-1, 0, 1]) box(mid, 0.76, 0.05, 0.03, k * 0.55, y0 + 1.95 + q * 0.3, 0.165, S2.panel);
      box(mid, 0.76, 0.9, 0.03, k * 0.55, y0 + 0.7, 0.15, S2.panel);
      box(mid, 0.07, 0.16, 0.05, k * 0.1, y0 + 1.2, 0.17, S2.gold); // the pulls
      box(mid, 0.22, 2.8, 0.3, k * 1.21, y0 + 1.4, 0.15, S2.granite); // jambs
    }
    box(mid, 2.9, 0.26, 0.34, 0, y0 + 2.93, 0.17, S2.granite); // lintel
    box(mid, 2.4, 0.08, 0.3, 0, y0 + 0.04, 0.15, S2.granite); // threshold
    for (const sd of [-1, 1]) win(mid, sd * BAY * 0.6, H1.mid + UP, true);
    box(mid, BAY * 2, 0.3, 0.12, 0, D.wallH.mid - 0.15, 0.02, S2.plaster); // the plaster band under the eave, as downstairs
    const rise = (H1.mid - H1.side) / 4;
    for (const sd of [-1, 1]) {
      // a side bay, as far as it shows between the 正廳 and the wing: gallery, three stone steps up to
      // the 正廳's, the block that carries its end over the wing's gallery, a window over the one below
      const a = sd * BAY;
      const e = sd * D.inner;
      gallery(side, Math.min(a, e), Math.max(a, e), H1.side, Math.min(a, e - sd * 0.5), Math.max(a, e - sd * 0.5));
      for (let k = 0; k < 3; k++) { const top = H1.mid - rise * (k + 1); box(side, 0.28, top - H1.side, 0.45, a + sd * (0.14 + 0.28 * k), (top + H1.side) / 2, 0.275, S2.granite); }
      box(side, b.depth, H1.side - H1.wing, b.depth, e - sd * b.depth / 2, (H1.side + H1.wing) / 2 - b.slab, b.depth / 2, S2.brick);
      win(side, sd * D.sideWin[0], H1.side + UP, true);
      // outside: the end and the back
      const end = face('x', sd, sd < 0 ? MAIN[0] : MAIN[1]);
      course(end, MAIN[2], MAIN[3] + 0.08, H1.side);
      box(end, 0.25, H1.side - H1.wing + 0.25, 0.08, MAIN[2] + 0.125, (H1.side + H1.wing) / 2, 0.04, S2.plaster); // (the course steps up from the wing's)
      win(end, (MAIN[2] + MAIN[3]) / 2, H1.side + UP, false);
      const x1 = sd < 0 ? MAIN[0] : MAIN[1];
      course(back, Math.min(a, x1 + sd * 0.08), Math.max(a, x1 + sd * 0.08), H1.side);
      box(back, 0.25, H1.mid - H1.side + 0.25, 0.08, a + sd * 0.125, (H1.mid + H1.side) / 2, 0.04, S2.plaster); // (and up again to the 正廳's)
      for (const t of [0.3, 0.72]) win(back, a + (x1 - a) * t, H1.side + UP, false);
      win(back, sd * BAY * 0.5, H1.mid + UP, false);
    }
    course(back, -BAY, BAY, H1.mid);
  } else {
    const sd = which === 'left' ? -1 : 1;
    const W = sd < 0 ? WL : WR;
    const inner = face('x', -sd, sd < 0 ? W[1] : W[0]);
    const outer = face('x', sd, sd < 0 ? W[0] : W[1]);
    const gable = face('z', -1, W[2]);
    const [, wwz] = D.wingWin;
    const [, wdz] = D.wingDoor;
    // the gallery along the face on the 埕, from the street end to where the 正身's begins; a brick
    // end wall at the street end, a stone step up to the side bay's gallery at the other
    const zEnd = W[3] - b.depth;
    gallery(inner, W[2], zEnd, H1.wing);
    box(inner, 0.3, b.rail - 0.08, b.depth - 0.3, W[2] + 0.15, H1.wing + (b.rail - 0.08) / 2, (b.depth - 0.3) / 2, S2.brick);
    box(inner, 0.36, 0.08, b.depth - 0.3, W[2] + 0.15, H1.wing + b.rail - 0.04, (b.depth - 0.3) / 2, S2.granite);
    box(inner, 0.3, (H1.side - H1.wing) / 2, b.depth - 0.3, zEnd - 0.15, H1.wing + (H1.side - H1.wing) / 4, (b.depth - 0.3) / 2, S2.granite);
    win(inner, wwz, H1.wing + UP, true);
    win(inner, wdz, H1.wing + UP, true);
    // outside: the long face and the street gable
    course(outer, W[2] - 0.08, W[3], H1.wing);
    win(outer, wwz, H1.wing + UP, false);
    win(outer, wdz, H1.wing + UP, false);
    course(gable, Math.min(W[0], W[1]), Math.max(W[0], W[1]) + (sd > 0 ? 0.08 : 0), H1.wing);
    win(gable, (W[0] + W[1]) / 2, H1.wing + UP, true);
  }
  const geo = mergeGeometries(list);
  for (const q of list) q.dispose();
  vase?.dispose();
  const mesh = new THREE.Mesh(geo, once('storey2', () => { const m = toon('#ffffff'); m.vertexColors = true; return m; }));
  mesh.name = 'storey2';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.gallery = notes;
  g.add(mesh);
  return mesh;
}

export function buildSanheyuanShell(group, frame, tier = 0, opt = {}) {
  const D = homeDims(tier);
  const { at, front, u, n } = frame;
  const homeGroup = new THREE.Group();
  homeGroup.name = 'sanheyuan';
  group.add(homeGroup);
  // a local frame for the compound: x along the street, z away from it
  const [ox, oz] = at(0, front);
  homeGroup.position.set(ox, 0, oz);
  // (local x = along u, local z = along n): build the basis by hand. Depending on the street it
  // can come out mirrored; three.js copes with that (it flips the face winding), only text needs
  // turning back round
  homeGroup.matrixAutoUpdate = false;
  homeGroup.matrix.set(u[0], 0, n[0], ox, 0, 1, 0, 0, u[1], 0, n[1], oz, 0, 0, 0, 1);
  const mirrored = u[0] * n[1] - n[0] * u[1] < 0;
  const brick = hm('#b8614a');
  const plaster = hm('#efe6d6');
  const tile = hm('#a5492f');
  const tileDark = hm('#7e3523');
  const wood = hm('#8a5a3a');
  const granite = hm('#cbc4b6');
  const glaze = hm('#3f8f6a');
  const gold = hm('#e2b23a');
  const dim = hm('#2e211b');
  const part = (geo, mat, x, y, z, parent = homeGroup) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  // a gabled building: brick walls with a plaster band, a tiled roof, swallowtail ridge ends;
  // x0..x1 along the street, z0..z1 away from it, wall height h, the ridge along `ridge` ('x' or 'z').
  // opt.into: add to that group; opt.ends [low, high]: 0 where that end of the ridge runs into a
  // taller building (no overhang, no tail, no gable). The roof's rise comes from the tier (D.rise).
  function hall(x0, x1, z0, z1, h, ridge, doors, o = {}) {
    const g = o.into || new THREE.Group();
    if (!o.into) homeGroup.add(g);
    const ends = o.ends || [1, 1];
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    part(Bx(w, h, d), brick, cx, h / 2, cz, g);
    part(Bx(w + 0.1, 0.9, d + 0.1), plaster, cx, 0.45, cz, g);
    // roof: two slopes and a ridge
    const span = ridge === 'x' ? d : w;
    const o0 = ends[0] ? 0.6 : 0;
    const o1 = ends[1] ? 0.6 : 0;
    const len = (ridge === 'x' ? w : d) + o0 + o1;
    const mid = (o1 - o0) / 2; // (the roof's middle, along the ridge, when one end has no overhang)
    const rise = D.rise;
    const slope = Math.hypot(span / 2 + 0.8, rise);
    const tilt = Math.atan2(rise, span / 2 + 0.8);
    for (const sd of [-1, 1]) {
      const r = part(ridge === 'x' ? Bx(len, 0.3, slope) : Bx(slope, 0.3, len), tile, 0, 0, 0, g);
      if (ridge === 'x') { r.position.set(cx + mid, h + rise / 2, cz + sd * (span / 4 + 0.2)); r.rotation.x = sd * tilt; } else { r.position.set(cx + sd * (span / 4 + 0.2), h + rise / 2, cz + mid); r.rotation.z = -sd * tilt; }
    }
    const b0 = ends[0] ? 0.2 : 0;
    const b1 = ends[1] ? 0.2 : 0;
    const bar = part(ridge === 'x' ? Bx(len + b0 + b1, 0.4, 0.5) : Bx(0.5, 0.4, len + b0 + b1), tileDark, cx, h + rise + 0.05, cz, g);
    if (ridge === 'x') bar.position.x = cx + mid + (b1 - b0) / 2; else bar.position.z = cz + mid + (b1 - b0) / 2;
    // swallowtail ends (燕尾): the ridge sweeps up in a curve at both ends, thinner toward the tip
    for (const sd of [-1, 1]) {
      if (!ends[sd < 0 ? 0 : 1]) continue;
      let px = ridge === 'x' ? (sd < 0 ? x0 - 0.8 : x1 + 0.8) : (sd < 0 ? z0 - 0.8 : z1 + 0.8);
      let py = h + rise + 0.05;
      let a = 0;
      for (const [L, da, t] of [[0.9, 0.3, 0.34], [0.8, 0.45, 0.26], [0.75, 0.4, 0.17]]) {
        a += da;
        const seg = part(ridge === 'x' ? Bx(L + 0.1, t, 0.42) : Bx(0.42, t, L + 0.1), tileDark, 0, 0, 0, g);
        const mx = px + (sd * Math.cos(a) * L) / 2;
        const my = py + (Math.sin(a) * L) / 2;
        if (ridge === 'x') { seg.position.set(mx, my, cz); seg.rotation.z = sd * a; } else { seg.position.set(cx, my, mx); seg.rotation.x = -sd * a; }
        px += sd * Math.cos(a) * L;
        py += Math.sin(a) * L;
      }
    }
    // gable walls: the triangle under each end of the roof
    const half = span / 2;
    const gy = (rise * 0.6) / (half + 0.8) - 0.05;
    const gs = new THREE.Shape();
    gs.moveTo(-half, -0.01);
    gs.lineTo(-half, gy);
    gs.lineTo(0, rise - 0.14);
    gs.lineTo(half, gy);
    gs.lineTo(half, -0.01);
    gs.closePath();
    const gg = new THREE.ExtrudeGeometry(gs, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1);
    for (const sd of [-1, 1]) {
      if (!ends[sd < 0 ? 0 : 1]) continue;
      const m = part(gg, brick, 0, 0, 0, g);
      if (ridge === 'x') { m.rotation.y = Math.PI / 2; m.position.set(sd < 0 ? x0 + 0.1 : x1 - 0.1, h, cz); } else m.position.set(cx, h, sd < 0 ? z0 + 0.1 : z1 - 0.1);
    }
    // doors and windows on the side facing the 埕
    for (const dd of doors) {
      const [px, pz, face, kind] = dd;
      const ww = kind === 'door' ? 2.6 : 2.2;
      const hh = kind === 'door' ? 3.4 : 1.6;
      const y = kind === 'door' ? hh / 2 : 2.4;
      const fx = face === 'x';
      const box = (a, hgt, t) => (fx ? Bx(t, hgt, a) : Bx(a, hgt, t)); // a: along the wall, t: out of it
      const off = (k) => [px + (fx ? 0 : k), pz + (fx ? k : 0)];
      const piece = part(box(ww, hh, 0.2), kind === 'door' ? wood : dim, px, y, pz, g);
      if (kind === 'door') {
        g.userData.doors = [...(g.userData.doors || []), { mesh: piece, axis: fx ? 'z' : 'x', width: ww }];
        // a stone frame: two jambs and a lintel
        for (const k of [-1, 1]) part(box(0.24, hh, 0.3), granite, off(k * (ww / 2 + 0.12))[0], hh / 2, off(k * (ww / 2 + 0.12))[1], g);
        part(box(ww + 0.8, 0.3, 0.34), granite, px, hh + 0.15, pz, g);
      } else {
        // 竹節窗: a stone frame round green-glazed bars
        for (const k of [-1, 1]) part(box(0.16, hh + 0.32, 0.3), granite, off(k * (ww / 2 + 0.08))[0], y, off(k * (ww / 2 + 0.08))[1], g);
        for (const k of [-1, 1]) part(box(ww + 0.5, 0.18, 0.34), granite, px, y + k * (hh / 2 + 0.09), pz, g);
        const out = fx ? -Math.sign(px) * 0.1 : -0.1; // (the bars stand in front of the dark, toward the 埕)
        for (let k = -2; k <= 2; k++) {
          const [bx, bz] = off(k * 0.4);
          part(new THREE.CylinderGeometry(0.075, 0.075, hh, 8), glaze, bx + (fx ? out : 0), y, bz + (fx ? 0 : out), g);
          for (const yy of [-0.4, 0, 0.4]) part(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), glaze, bx + (fx ? out : 0), y + yy, bz + (fx ? 0 : out), g); // the bamboo joints
        }
      }
    }
    return g;
  }
  // 正身 at the back, the two 護龍 wings. The 正身 is three bays (James 2026-12-05, "讓他看起來像真的
  // 三合院"): the 正廳 in the middle is taller with its own swallowtail ridge, a lower bay either side.
  const { MAIN, WL, WR, BAY, ZF } = D;
  const HM = D.wallH.mid; // the 正廳's wall height (tier 2: two storeys)
  const HM1 = D.wallH1.mid; // its ground storey: what the door's dressing hangs from (James 2026-12-06 三合院擴建; the same number below tier 2)
  const [swx, swz] = D.sideWin;
  const [wwx, wwz] = D.wingWin;
  const [wdx, wdz] = D.wingDoor;
  const mainG = hall(-BAY, BAY, ZF, MAIN[3], HM, 'x', []);
  hall(MAIN[0], -BAY, MAIN[2], MAIN[3], D.wallH.side, 'x', [[-swx, swz, 'z', 'window']], { into: mainG, ends: [1, 0] });
  hall(BAY, MAIN[1], MAIN[2], MAIN[3], D.wallH.side, 'x', [[swx, swz, 'z', 'window']], { into: mainG, ends: [0, 1] });
  const leftG = hall(...WL, D.wallH.wing, 'z', [[-wwx, wwz, 'x', 'window'], [-wdx, wdz, 'x', 'door']]);
  const rightG = hall(...WR, D.wallH.wing, 'z', [[wwx, wwz, 'x', 'window'], [wdx, wdz, 'x', 'door']]);
  // tier 2: each hall's upper storey, one mesh in its group (James 2026-12-06 三合院擴建)
  if (D.storeys === 2) { storey2(mainG, D, 'main'); storey2(leftG, D, 'left'); storey2(rightG, D, 'right'); }
  // ---- the main door (正門): two red leaves in a stone frame, a threshold and drum stones, the
  // 匾額 over the lintel, 春聯 either side, lanterns under the eave ----
  const DW = 3.2;
  const DH = 3.5;
  const facing = (m) => { m.rotation.y = Math.PI; if (mirrored) m.scale.x = -1; return m; }; // (text reads the right way round)
  const board = (mat, w2, h2, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), mat);
    m.position.set(x, y, z);
    mainG.add(facing(m));
    return m;
  };
  // the stone skirt along the bay, either side of the door
  for (const sd of [-1, 1]) part(Bx(BAY - DW / 2 - 0.3, 1.1, 0.2), granite, sd * (BAY + DW / 2 + 0.3) / 2, 0.55, ZF - 0.02, mainG);
  part(Bx(BAY * 2, 0.3, 0.12), plaster, 0, HM1 - 0.15, ZF - 0.02, mainG); // the plaster band under the eave
  // the dim hall behind the doors: what shows when they swing in
  const hallDark = new THREE.Mesh(new THREE.PlaneGeometry(DW, DH), once('hallDark', () => new THREE.MeshBasicMaterial({ color: '#241812' })));
  hallDark.position.set(0, DH / 2, ZF - 0.05);
  hallDark.rotation.y = Math.PI;
  mainG.add(hallDark);
  const leafMat = once('leaf', () => new THREE.MeshLambertMaterial({ map: gateLeafTexture() }));
  const gateLeaves = [-1, 1].map((sd) => {
    const m = part(Bx(DW / 2 - 0.02, DH - 0.04, 0.1), leafMat, (sd * DW) / 4, DH / 2, ZF - 0.2, mainG);
    // 門環: a ring on a boss, near the meeting edge
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), gold);
    boss.position.set(-sd * (DW / 4 - 0.3), -0.05, -0.06);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 16), gold);
    ring.position.set(-sd * (DW / 4 - 0.3), -0.2, -0.09);
    m.add(boss, ring);
    return { mesh: m, side: sd };
  });
  for (const sd of [-1, 1]) part(Bx(0.36, DH, 0.36), granite, sd * (DW / 2 + 0.18), DH / 2, ZF - 0.14, mainG); // jambs
  part(Bx(DW + 1.1, 0.42, 0.42), granite, 0, DH + 0.21, ZF - 0.15, mainG); // lintel
  part(Bx(DW, 0.22, 0.26), granite, 0, 0.11, ZF - 0.4, mainG); // 門檻
  const step = part(Bx(DW + 2.4, 0.08, 1.5), granite, 0, 0.04, ZF - 0.95, mainG); // the stone step
  step.castShadow = false;
  for (const sd of [-1, 1]) {
    // 抱鼓石: a drum on a block, either side of the door
    part(Bx(0.5, 0.36, 0.56), granite, sd * (DW / 2 + 0.2), 0.18, ZF - 0.58, mainG);
    const drum = part(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 18), granite, sd * (DW / 2 + 0.2), 0.68, ZF - 0.58, mainG);
    drum.rotation.z = Math.PI / 2;
  }
  // 橫批 on the lintel, the 匾額 above it
  board(basicMap('歲歲平安', () => signTexture('歲歲平安', '#c8352c', '#2a1712', 256, 44)), 1.9, 0.33, 0, DH + 0.21, ZF - 0.37);
  part(Bx(3.7, 1.1, 0.14), gold, 0, HM1 - 1.04, ZF - 0.08, mainG);
  const name = opt.plaque || '林慢慢的家';
  board(basicMap(`plaque:${name}`, () => plaqueTexture(name)), 3.56, 0.96, 0, HM1 - 1.04, ZF - 0.16);
  // 春聯: 上聯 on the right as you face the door
  const right = mirrored ? 1 : -1;
  board(basicMap('聯:上', () => coupletTexture('慢慢走路平安到')), 0.62, 2.8, right * (DW / 2 + 0.8), 2.56, ZF - 0.02);
  board(basicMap('聯:下', () => coupletTexture('好好吃飯福氣來')), 0.62, 2.8, -right * (DW / 2 + 0.8), 2.56, ZF - 0.02);
  // red lanterns under the eave
  const lanternRed = hm('#d63a2a');
  for (const sd of [-1, 1]) {
    const lx = sd * (BAY - 0.75);
    const lz = ZF - 0.5;
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), dim, lx, HM1 - 0.35, lz, mainG);
    const body = part(new THREE.SphereGeometry(0.42, 14, 10), lanternRed, lx, HM1 - 1.15, lz, mainG);
    body.scale.y = 1.12;
    for (const k of [-1, 1]) part(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12), gold, lx, HM1 - 1.15 + k * 0.46, lz, mainG);
    part(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 6), gold, lx, HM1 - 1.9, lz, mainG);
  }
  // the 埕: brick paving between the wings, open to the street
  const Y = D.yard;
  const yard = part(new THREE.PlaneGeometry(Y.w, Y.d).rotateX(-Math.PI / 2), once(`yard:${Y.rep}`, () => new THREE.MeshLambertMaterial({ map: yardTexture(Y.rep[0], Y.rep[1]) })), Y.x, 0.035, Y.z);
  yard.castShadow = false;
  // a water jar and a bench in the 埕
  part(new THREE.CylinderGeometry(0.8, 0.6, 1.4, 12), hm('#6b5545'), D.jar[0], 0.7, D.jar[1]);
  part(Bx(3, 0.25, 0.9), wood, D.bench[0], 1.0, D.bench[1]);
  for (const k of [-1, 1]) part(Bx(0.25, 1.0, 0.8), wood, D.bench[0] + k * 1.2, 0.5, D.bench[1]);
  // the apron (driveway) in front: from the back of the pavement to the 埕, always 9 deep
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(D.apronW, 9).rotateX(-Math.PI / 2), once('apron', () => new THREE.MeshLambertMaterial({ color: '#d9d4cb' })));
  apron.position.set(0, 0.03, -4.5);
  homeGroup.add(apron);
  homeGroup.updateMatrixWorld(true);
  return { root: homeGroup, mainG, leftG, rightG, gateLeaves, gateWidth: DW / 2 - 0.02, dims: D };
}
