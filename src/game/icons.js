import * as THREE from 'three';
import { toon } from '../parts.js';
import { snap } from './thumbs.js';
import { CROPS, DISHES, LALA_FOOD, FOOD, MATERIALS, FERTILIZER, seedName } from './furniture.js';
import { buildDisplay } from './vehicles.js';
import { FISH, fishModel } from './fishing.js';

// Pictures for the things that have no furniture model (James 2026-12-04: only the department
// store's shelves had pictures): snacks, the cat's food, home cooking, vegetables, seed packets,
// building materials, vehicles. Each is a little model in the same toy style, put together from a
// few shapes and rendered once by thumbs.js. `iconByName` finds the picture for whatever is in the
// backpack, so lists that only know an item's name can show it too.

const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  ball: (r = 1, s = 14) => new THREE.SphereGeometry(r, s, Math.max(6, s - 4)),
  cyl: (rt, rb, h, s = 18) => new THREE.CylinderGeometry(rt, rb, h, s),
  cone: (r, h, s = 12) => new THREE.ConeGeometry(r, h, s),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10),
  ring: (r, t) => new THREE.TorusGeometry(r, t, 6, 16),
};
const mats = new Map();
const M = (c) => { if (!mats.has(c)) mats.set(c, toon(c)); return mats.get(c); };
// add a shape: position, then optional scale and rotation
function put(g, geo, color, [x, y, z], scale = null, rot = null) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? M(color) : color);
  m.position.set(x, y, z);
  if (scale) m.scale.set(...scale);
  if (rot) m.rotation.set(...rot);
  g.add(m);
  return m;
}
// little bits scattered over the top of something (always the same places)
function sprinkle(g, color, n, r, y, size = 0.06, seed = 1) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + seed;
    const d = r * Math.sqrt((k + 0.5) / n);
    put(g, G.box(size * 1.6, size, size), color, [Math.cos(a) * d, y, Math.sin(a) * d], null, [0, a, 0]);
  }
}

// ---- crockery ----
function tray(g) { put(g, G.box(1.7, 0.22, 1.25), '#3b2f2a', [0, 0.11, 0]); put(g, G.box(1.56, 0.06, 1.11), '#5a4a40', [0, 0.2, 0]); }
function rice(g, x = -0.42) { put(g, G.box(0.66, 0.2, 1.0), '#fbf9f2', [x, 0.3, 0]); put(g, G.ball(0.07, 8), '#3a3a3a', [x, 0.42, 0]); }
function bowl(g, soup, color = '#f4f1ea') {
  put(g, G.cyl(0.78, 0.45, 0.55), color, [0, 0.275, 0]);
  put(g, G.cyl(0.8, 0.8, 0.05), color, [0, 0.55, 0]);
  put(g, G.cyl(0.7, 0.7, 0.04), soup, [0, 0.575, 0]);
  return 0.6;
}
function plate(g) { put(g, G.cyl(0.9, 0.7, 0.08), '#f6f4ee', [0, 0.04, 0]); put(g, G.cyl(0.72, 0.72, 0.02), '#e9e6de', [0, 0.085, 0]); return 0.09; }
function mound(g, color, y, [sx, sy, sz] = [0.6, 0.3, 0.6]) { put(g, G.ball(1, 14), color, [0, y + sy * 0.55, 0], [sx, sy, sz]); return y + sy * 1.5; }
function cup(g, drink, { straw = '#e0533a', pearls = false, slice = null } = {}) {
  put(g, G.cyl(0.4, 0.3, 1.05), drink, [0, 0.525, 0]);
  put(g, G.cyl(0.43, 0.43, 0.07), '#f6f4ee', [0, 1.08, 0]);
  put(g, G.cyl(0.045, 0.045, 0.75, 8), straw, [0.08, 1.35, 0], null, [0, 0, -0.18]);
  if (pearls) for (let k = 0; k < 7; k++) put(g, G.ball(0.075, 8), '#2f241f', [Math.cos(k * 0.9) * 0.3, 0.12 + (k % 2) * 0.13, Math.sin(k * 0.9) * 0.3]);
  if (slice) put(g, G.cyl(0.2, 0.2, 0.04, 14), slice, [-0.3, 1.14, 0.1], null, [0.5, 0, 0.9]);
}

// ---- fish (James 2026-12-05 河堤釣魚) ----
const F = (name) => FISH.find((f) => f.name === name);
// a whole cooked fish (or two) lying on a plate, with sauce and bits on top
function cooked(g, name, { tint = null, sauce = null, topping = null, green = null, n = 1 } = {}) {
  const y = plate(g);
  if (sauce) put(g, G.cyl(0.62, 0.62, 0.02), sauce, [0, y + 0.01, 0], [1.1, 1, 0.7]);
  const f = F(name);
  for (let k = 0; k < n; k++) {
    const s = new THREE.Group();
    fishModel(s, { ...f, color: tint || f.color, belly: tint ? f.belly : f.belly }, M);
    s.scale.set(0.8, 0.55, 1.4);
    s.position.set(0, y - 0.05, n > 1 ? (k - 0.5) * 0.5 : 0);
    g.add(s);
  }
  if (topping) sprinkle(g, topping, 6, 0.4, y + 0.42, 0.06, 1);
  if (green) sprinkle(g, green, 5, 0.42, y + 0.44, 0.05, 3);
}
function fishSoup(g, y, color) {
  for (const [x, z] of [[-0.22, 0.12], [0.2, -0.15], [0.1, 0.28]]) put(g, G.box(0.26, 0.1, 0.18), color, [x, y + 0.01, z], null, [0, x * 3, 0]);
  sprinkle(g, '#f3d250', 5, 0.45, y + 0.02, 0.04, 2); // 薑絲
  sprinkle(g, '#4f9a3c', 4, 0.4, y + 0.02, 0.05, 5);
}
// rubbish that comes up on the hook, and the buskers' gifts (James 2026-12-05)
const JUNK_ICON = {
  吉他彈片(g) { const t = G.cyl(0.6, 0.6, 0.08, 3); put(g, t, '#d8432f', [0, 0.04, 0], [1, 1, 1.25]); put(g, G.cyl(0.18, 0.18, 0.09, 14), '#f6f4ee', [0, 0.05, 0.05]); },
  手寫樂譜(g) { put(g, G.box(1.2, 0.04, 1.5), '#f7f0dc', [0, 0.02, 0], null, [0, 0.15, 0]); for (let k = 0; k < 5; k++) put(g, G.box(1.0, 0.01, 0.02), '#3a3a3a', [0, 0.05, -0.5 + k * 0.08], null, [0, 0.15, 0]); for (let k = 0; k < 5; k++) put(g, G.box(1.0, 0.01, 0.02), '#3a3a3a', [0, 0.05, 0.15 + k * 0.08], null, [0, 0.15, 0]); for (const [x, z] of [[-0.3, -0.38], [0.05, -0.3], [0.3, 0.25], [-0.2, 0.33]]) put(g, G.ball(0.06, 8), '#1f1f1f', [x, 0.06, z], [1.3, 0.4, 1]); },
  老唱片(g) { put(g, G.box(1.4, 0.06, 1.4), '#c9853a', [-0.2, 0.03, 0]); put(g, G.cyl(0.66, 0.66, 0.04, 28), '#1f1f1f', [0.25, 0.09, 0]); put(g, G.cyl(0.22, 0.22, 0.05, 18), '#e0533a', [0.25, 0.1, 0]); },
  泡泡水(g) { put(g, G.cyl(0.3, 0.3, 0.9), '#8fd0e8', [0, 0.45, 0]); put(g, G.cyl(0.2, 0.2, 0.2), '#f3d250', [0, 1.0, 0]); put(g, G.ring(0.22, 0.03), '#e0533a', [0.45, 0.8, 0], null, [0, 0, 0.3]); const m = new THREE.MeshLambertMaterial({ color: '#cfefff', transparent: true, opacity: 0.55 }); put(g, G.ball(0.2, 12), m, [-0.45, 1.2, 0.1]); put(g, G.ball(0.13, 12), m, [-0.2, 1.5, -0.1]); },
  寶特瓶(g) { const m = new THREE.MeshLambertMaterial({ color: '#cfe8ef', transparent: true, opacity: 0.8 }); put(g, G.cyl(0.32, 0.32, 1.1), m, [0, 0.55, 0]); put(g, G.cyl(0.14, 0.32, 0.3), m, [0, 1.25, 0]); put(g, G.cyl(0.15, 0.15, 0.14), '#3a8adf', [0, 1.46, 0]); put(g, G.cyl(0.33, 0.33, 0.3), '#4fae6f', [0, 0.6, 0]); },
  舊拖鞋(g) { put(g, G.box(0.7, 0.1, 1.5), '#3a6aa8', [0, 0.05, 0]); put(g, G.box(0.72, 0.22, 0.12), '#f6f4ee', [0, 0.18, 0.1], null, [0.5, 0, 0]); },
};

// ---- what people eat ----
const EAT = {
  // festival food (James 2026-12-05)
  zongzi(g) { for (const [x, r] of [[-0.35, 0.3], [0.35, -0.4]]) { put(g, G.cone(0.5, 0.7, 3), '#4f7d3e', [x, 0.32, 0], null, [0, r, 0]); put(g, G.box(0.08, 0.5, 0.62), '#c9b26a', [x, 0.32, 0], null, [0, r, 0]); } },
  mooncake(g) { put(g, G.cyl(0.5, 0.5, 0.3, 16), '#d9a35a', [0, 0.15, 0]); put(g, G.cyl(0.36, 0.36, 0.04, 16), '#c48a40', [0, 0.32, 0]); put(g, G.ball(1, 8), '#8a4a2f', [0, 0.36, 0], [0.12, 0.05, 0.12]); },
  pomelo(g) { put(g, G.ball(1, 14), '#c9d65a', [0, 0.5, 0], [0.55, 0.5, 0.55]); put(g, G.cyl(0.05, 0.05, 0.16, 6), '#6b5040', [0, 1.02, 0]); put(g, G.box(0.3, 0.04, 0.14), '#4f7d3e', [0.14, 1.04, 0], null, [0, 0, 0.3]); },
  roastBento(g) { tray(g); rice(g); for (const [c, z] of [['#b5482f', -0.36], ['#e9c890', 0], ['#8a4a2f', 0.36]]) put(g, G.box(0.62, 0.16, 0.26), c, [0.42, 0.31, z]); put(g, G.box(0.2, 0.1, 0.3), '#6fae4f', [0.02, 0.28, 0.38]); },
  drumstick(g) { tray(g); rice(g); put(g, G.ball(1, 12), '#c98a3a', [0.48, 0.42, -0.1], [0.34, 0.24, 0.42]); put(g, G.cyl(0.06, 0.06, 0.4, 8), '#f6f4ee', [0.48, 0.4, 0.42], null, [Math.PI / 2, 0, 0]); for (const [c, z] of [['#6fae4f', -0.4], ['#f0a030', 0.05]]) put(g, G.box(0.2, 0.1, 0.34), c, [0.02, 0.28, z]); },
  buffet(g) { tray(g); rice(g); for (const [c, x, z] of [['#6fae4f', 0.2, -0.36], ['#f0a030', 0.62, -0.36], ['#f3d250', 0.2, 0.36]]) put(g, G.box(0.36, 0.12, 0.36), c, [x, 0.29, z]); put(g, G.box(0.36, 0.16, 0.5), '#8a5a3a', [0.62, 0.31, 0.3]); },
  bento(g) { tray(g); rice(g); put(g, G.box(0.66, 0.16, 0.78), '#b9772f', [0.44, 0.31, -0.1]); for (const z of [-0.3, -0.1, 0.1]) put(g, G.box(0.66, 0.02, 0.03), '#8f5a22', [0.44, 0.4, z]); put(g, G.box(0.3, 0.1, 0.16), '#f3d250', [0.44, 0.28, 0.44]); },
  takoyaki(g) { put(g, G.box(1.6, 0.16, 0.9), '#e9d7b0', [0, 0.08, 0]); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = -0.57 + i * 0.38; const z = -0.2 + j * 0.4; put(g, G.ball(0.19, 10), '#c98f4a', [x, 0.3, z]); put(g, G.ball(0.1, 8), '#5a2f1f', [x, 0.43, z], [1.2, 0.4, 1.2]); put(g, G.box(0.07, 0.02, 0.05), '#6fae4f', [x + 0.04, 0.48, z]); } },
  oysterMisua(g) { const y = bowl(g, '#b4743c', '#e8e2d2'); for (const [x, z] of [[-0.25, 0.1], [0.2, -0.2], [0.15, 0.3]]) put(g, G.ball(0.11, 8), '#b9b4a8', [x, y, z], [1.3, 0.6, 1]); sprinkle(g, '#4f9a3c', 6, 0.5, y + 0.02, 0.05, 2); },
  friedRice(g) { const y = plate(g); mound(g, '#ecd28a', y); sprinkle(g, '#f29a8a', 5, 0.38, y + 0.36, 0.09, 1); sprinkle(g, '#6fae4f', 5, 0.42, y + 0.33, 0.05, 3); },
  friedNoodles(g) { const y = plate(g); mound(g, '#c9954f', y, [0.62, 0.26, 0.62]); for (const [r, yy, a] of [[0.4, 0.2, 0.3], [0.3, 0.32, 1.2], [0.2, 0.4, 2.1]]) put(g, G.ring(r, 0.035), '#ddb06a', [0, y + yy, 0], null, [Math.PI / 2 + 0.2, a, 0]); sprinkle(g, '#6fae4f', 5, 0.4, y + 0.34, 0.06, 2); sprinkle(g, '#8a5a3a', 3, 0.3, y + 0.38, 0.08, 4); },
  greenTea(g) { cup(g, '#b7c96a', { straw: '#4f9a3c' }); },
  wintermelon(g) { cup(g, '#b98a4a', { straw: '#f3d250', slice: '#f6e05a' }); },
  yakult(g) { cup(g, '#ece4b4', { straw: '#e0533a' }); },
  bubbletea(g) { cup(g, '#c9a27a', { straw: '#2f241f', pearls: true }); },
  onigiri(g) { const t = G.cyl(0.66, 0.66, 0.38, 3); t.rotateX(-Math.PI / 2); put(g, t, '#fbf9f2', [0, 0.42, 0]); put(g, G.box(0.46, 0.4, 0.42), '#26302a', [0, 0.24, 0]); put(g, G.ball(0.06, 8), '#d8432f', [0, 0.62, 0.2]); },
  chicken(g) { put(g, G.box(0.8, 0.8, 0.3), '#f3ead8', [0, 0.4, 0]); put(g, G.box(0.82, 0.14, 0.32), '#e0533a', [0, 0.3, 0]); put(g, G.ball(1, 12), '#c9853a', [0.03, 0.92, 0], [0.42, 0.34, 0.12]); },
  dumplings(g) { const y = plate(g); for (let k = 0; k < 5; k++) { const x = -0.48 + k * 0.24; put(g, G.ball(1, 10), '#f0dfb2', [x, y + 0.13, 0], [0.11, 0.14, 0.34]); put(g, G.box(0.18, 0.03, 0.56), '#c98f4a', [x, y + 0.27, 0]); } },
  // 城市建設的新店 (James 2026-12-05)
  pineappleBun(g) { const y = plate(g); put(g, G.ball(1, 14), '#e8b04a', [0, y + 0.22, 0], [0.55, 0.3, 0.55]); for (let k = -1; k <= 1; k++) { put(g, G.box(0.9, 0.02, 0.03), '#c98a2a', [0, y + 0.5, k * 0.2], null, [0, 0.6, 0]); put(g, G.box(0.9, 0.02, 0.03), '#c98a2a', [0, y + 0.5, k * 0.2], null, [0, -0.6, 0]); } },
  toastCustard(g) { const y = plate(g); put(g, G.box(1.0, 0.36, 1.0), '#e9cf98', [0, y + 0.18, 0]); put(g, G.box(0.86, 0.06, 0.86), '#f3d870', [0, y + 0.39, 0]); put(g, G.box(1.04, 0.3, 1.04), '#b9772f', [0, y + 0.15, 0], [1, 1, 1]); },
  redBeanBun(g) { const y = plate(g); put(g, G.ball(1, 14), '#c98a4a', [0, y + 0.24, 0], [0.55, 0.32, 0.55]); sprinkle(g, '#f6f0e0', 5, 0.12, y + 0.55, 0.04, 1); },
  latte(g) { put(g, G.cyl(0.48, 0.36, 0.7), '#f6f4ee', [0, 0.35, 0]); put(g, G.cyl(0.44, 0.44, 0.03), '#d9b48a', [0, 0.69, 0]); put(g, G.ball(0.12, 8), '#f6f0e0', [0, 0.71, 0], [1, 0.2, 1]); put(g, G.ring(0.17, 0.05), '#f6f4ee', [0.55, 0.38, 0], null, [0, 0, 0]); },
  americano(g) { put(g, G.cyl(0.48, 0.36, 0.7), '#f6f4ee', [0, 0.35, 0]); put(g, G.cyl(0.44, 0.44, 0.03), '#3a2418', [0, 0.69, 0]); put(g, G.ring(0.17, 0.05), '#f6f4ee', [0.55, 0.38, 0]); },
  waffle(g) { const y = plate(g); put(g, G.box(1.0, 0.18, 1.0), '#e0a84a', [0, y + 0.09, 0]); for (let k = -1; k <= 1; k++) { put(g, G.box(1.0, 0.03, 0.06), '#b9772f', [0, y + 0.19, k * 0.28]); put(g, G.box(0.06, 0.03, 1.0), '#b9772f', [k * 0.28, y + 0.19, 0]); } put(g, G.box(0.3, 0.12, 0.3), '#f6f0d8', [0, y + 0.25, 0]); },
  pudding(g) { const y = plate(g); put(g, G.cyl(0.34, 0.48, 0.6), '#f2d27a', [0, y + 0.3, 0]); put(g, G.cyl(0.34, 0.34, 0.1), '#8a4a1f', [0, y + 0.62, 0]); },
  strawberryCake(g) { const y = plate(g); put(g, G.box(0.9, 0.6, 0.7), '#fbf3e6', [0, y + 0.3, 0]); put(g, G.box(0.92, 0.06, 0.72), '#f0a0a8', [0, y + 0.3, 0]); put(g, G.cone(0.16, 0.3, 10), '#e0383e', [0, y + 0.76, 0], null, [Math.PI, 0, 0]); put(g, G.cyl(0.1, 0.1, 0.03, 6), '#4f9a3c', [0, y + 0.9, 0]); },
  bigCake(g) { const y = plate(g); for (const s of [-1, 1]) { const r = put(g, G.cap(0.2, 0.7), '#f3e2b8', [s * 0.24, y + 0.2, 0], null, [Math.PI / 2, 0, 0.2 * s]); void r; } sprinkle(g, '#c98a3a', 6, 0.4, y + 0.38, 0.06, 2); },
  oysterOmelet(g) { const y = plate(g); put(g, G.cyl(0.62, 0.66, 0.12, 18), '#f0d890', [0, y + 0.06, 0]); for (const [x, z] of [[-0.2, 0.1], [0.2, -0.15], [0.05, 0.3], [-0.1, -0.3]]) put(g, G.ball(0.1, 8), '#a8a49a', [x, y + 0.15, z], [1.3, 0.5, 1]); sprinkle(g, '#5f9e4b', 6, 0.45, y + 0.15, 0.06, 2); put(g, G.cyl(0.4, 0.4, 0.03, 14), '#d8503a', [0, y + 0.14, 0]); },
  luRouFan(g) { const y = bowl(g, '#f6f4ee'); mound(g, '#fbf9f2', y - 0.2, [0.5, 0.2, 0.5]); for (const [x, z] of [[-0.15, 0.1], [0.12, -0.12], [0.1, 0.18], [-0.1, -0.15]]) put(g, G.box(0.18, 0.08, 0.14), '#7a3f1f', [x, y + 0.02, z]); put(g, G.box(0.22, 0.04, 0.12), '#f3d250', [0.25, y + 0.04, 0.2]); },
  pigBloodSoup(g) { const y = bowl(g, '#e8dcc0'); for (const [x, z] of [[-0.2, 0.1], [0.15, -0.15], [0.1, 0.22], [-0.05, -0.25]]) put(g, G.box(0.18, 0.12, 0.14), '#5a2a26', [x, y, z]); sprinkle(g, '#4f9a3c', 6, 0.45, y + 0.02, 0.05, 2); },
  qieZaiMian(g) { const y = bowl(g, '#efe4c8'); for (let k = 0; k < 7; k++) put(g, G.box(0.7, 0.05, 0.05), '#f2d27a', [0, y + 0.02 + (k % 2) * 0.03, -0.3 + k * 0.1], null, [0, k * 0.3, 0]); put(g, G.box(0.3, 0.05, 0.22), '#c98a7a', [0.18, y + 0.08, 0.05]); sprinkle(g, '#f4f1e2', 6, 0.35, y + 0.08, 0.04, 2); sprinkle(g, '#4f9a3c', 6, 0.4, y + 0.09, 0.04, 2); },
  braisedPork(g) { const y = plate(g); for (let k = 0; k < 5; k++) { put(g, G.box(0.36, 0.14, 0.2), '#e8c8a8', [-0.4 + k * 0.2, y + 0.08, 0], null, [0, 0.2, 0]); put(g, G.box(0.36, 0.04, 0.21), '#c8402a', [-0.4 + k * 0.2, y + 0.16, 0], null, [0, 0.2, 0]); } put(g, G.cyl(0.14, 0.14, 0.06, 10), '#d8502a', [0.45, y + 0.03, 0.35]); },
  fenYuan(g) { const y = bowl(g, '#f4f1ea'); mound(g, '#f4f6f8', y - 0.15, [0.5, 0.25, 0.5]); for (let k = 0; k < 12; k++) put(g, G.ball(0.07, 6), '#3a2418', [Math.cos(k * 2.1) * 0.3 * ((k % 3) / 3 + 0.4), y + 0.05, Math.sin(k * 2.1) * 0.3 * ((k % 3) / 3 + 0.4)]); },
  aGei(g) { const y = bowl(g, '#f4efe2'); put(g, G.box(0.6, 0.4, 0.5), '#e8c27a', [0, y + 0.05, 0]); put(g, G.box(0.62, 0.06, 0.52), '#f4f1ea', [0, y + 0.27, 0]); put(g, G.cyl(0.4, 0.4, 0.03, 14), '#d8503a', [0, y + 0.3, 0]); },
  fishBallSoup(g) { const y = bowl(g, '#eef0e6'); for (const [x, z] of [[-0.18, 0.1], [0.16, -0.12], [0.08, 0.22]]) put(g, G.ball(0.15, 10), '#f6f4ee', [x, y + 0.04, z]); sprinkle(g, '#4f9a3c', 6, 0.4, y + 0.05, 0.04, 2); },
  mifenSoup(g) { const y = bowl(g, '#eee6d2'); for (let k = 0; k < 9; k++) put(g, G.box(0.6, 0.02, 0.02), '#f6f2e6', [0, y + 0.02, -0.3 + k * 0.07], null, [0, k * 0.5, 0]); for (const [x, z] of [[-0.2, 0.1], [0.18, -0.08]]) put(g, G.box(0.2, 0.1, 0.16), '#e8dcc8', [x, y + 0.05, z]); sprinkle(g, '#4f9a3c', 6, 0.4, y + 0.06, 0.04, 2); },
  almondTea(g) { const y = bowl(g, '#f2ead6'); put(g, G.box(0.9, 0.12, 0.12), '#d8a050', [0.2, y + 0.12, 0.35], null, [0, 0.4, 0]); },
  sesameChicken(g) { const y = bowl(g, '#c8903a'); for (const [x, z] of [[-0.2, 0.1], [0.15, -0.15], [0.1, 0.2]]) put(g, G.box(0.22, 0.14, 0.18), '#d8b080', [x, y + 0.03, z]); for (let k = 0; k < 4; k++) put(g, G.box(0.1, 0.02, 0.06), '#e8d090', [-0.2 + k * 0.14, y + 0.08, -0.2]); },
  redBeanCake(g) { const y = plate(g); for (const [x, z] of [[-0.3, 0], [0.3, 0], [0, 0.35]]) { put(g, G.cyl(0.26, 0.26, 0.16, 16), '#d89a4a', [x, y + 0.08, z]); put(g, G.cyl(0.2, 0.2, 0.02, 14), '#c07a30', [x, y + 0.17, z]); } },
  douhua(g) { const y = bowl(g, '#c8945a'); mound(g, '#f6f2e6', y - 0.18, [0.4, 0.2, 0.4]); for (let k = 0; k < 8; k++) put(g, G.ball(0.05, 6), k % 2 ? '#3a2418' : '#d8b070', [Math.cos(k * 0.8) * 0.3, y + 0.04, Math.sin(k * 0.8) * 0.3]); },
  beefNoodle(g) { const y = bowl(g, '#a8502a'); for (let k = 0; k < 6; k++) put(g, G.box(0.6, 0.04, 0.04), '#f2e0a8', [0, y + 0.01, -0.25 + k * 0.1], null, [0, k * 0.4, 0]); for (const [x, z] of [[-0.18, 0.12], [0.15, -0.1]]) put(g, G.box(0.24, 0.12, 0.2), '#6a3a20', [x, y + 0.06, z]); sprinkle(g, '#4f9a3c', 6, 0.4, y + 0.08, 0.04, 2); },
  soyMilk(g) { const y = bowl(g, '#f4ecd8'); put(g, G.box(0.9, 0.12, 0.12), '#d8a050', [0.2, y + 0.12, 0.35], null, [0, 0.4, 0]); },
  shaobing(g) { const y = plate(g); put(g, G.box(0.9, 0.14, 0.5), '#d8a860', [0, y + 0.07, 0]); put(g, G.box(1, 0.16, 0.18), '#c88a3a', [0, y + 0.2, 0]); sprinkle(g, '#f4ecd8', 8, 0.35, y + 0.15, 0.03, 2); },
  danbing(g) { const y = plate(g); for (let k = 0; k < 4; k++) put(g, G.box(0.28, 0.16, 0.5), '#f2dca0', [-0.45 + k * 0.3, y + 0.08, 0]); for (let k = 0; k < 4; k++) put(g, G.box(0.06, 0.02, 0.4), '#6a3a20', [-0.45 + k * 0.3, y + 0.17, 0]); },
  herbTea(g) { put(g, G.cyl(0.3, 0.26, 0.9, 14), '#4a3a20', [0, 0.45, 0]); put(g, G.cyl(0.31, 0.31, 0.06, 14), '#f4f2ec', [0, 0.9, 0]); put(g, G.cyl(0.03, 0.03, 0.5, 6), '#4f9a3c', [0.1, 1.1, 0]); },
  bawan(g) { const y = plate(g); mound(g, '#efe2c8', y - 0.05, [0.6, 0.3, 0.6]); put(g, G.cyl(0.35, 0.35, 0.03, 14), '#d8503a', [0, y + 0.26, 0]); sprinkle(g, '#4f9a3c', 5, 0.3, y + 0.28, 0.04, 2); },
  tubeRice(g) { const y = plate(g); mound(g, '#d8c8a0', y - 0.05, [0.45, 0.35, 0.45]); put(g, G.box(0.4, 0.08, 0.3), '#7a4a2a', [0, y + 0.32, 0]); sprinkle(g, '#4f9a3c', 6, 0.25, y + 0.36, 0.04, 2); },
  springEgg(g) { const y = bowl(g, '#c8a878'); for (const [x, z] of [[-0.2, 0], [0.2, 0.05], [0, -0.2]]) put(g, G.ball(0.2, 10), '#f4ecd8', [x, y + 0.05, z], [1, 1.25, 1]); },
  radishCake(g) { const y = plate(g); for (const [x, z] of [[-0.3, -0.1], [0.25, 0.15]]) { put(g, G.box(0.5, 0.18, 0.4), '#f0e6cc', [x, y + 0.09, z]); put(g, G.box(0.5, 0.02, 0.4), '#d8a050', [x, y + 0.19, z]); } },
  porkSoupNoodle(g) { const y = bowl(g, '#9a6a3a'); for (let k = 0; k < 6; k++) put(g, G.box(0.6, 0.04, 0.04), '#f2e0a8', [0, y + 0.01, -0.25 + k * 0.1], null, [0, k * 0.4, 0]); for (const [x, z] of [[-0.18, 0.12], [0.15, -0.1], [0.05, 0.2]]) put(g, G.box(0.18, 0.1, 0.14), '#b8805a', [x, y + 0.06, z]); },
  soupDumpling(g) { const y = plate(g, '#c8a070'); for (const [x, z] of [[-0.3, -0.2], [0.3, -0.2], [0, 0.3], [-0.3, 0.3], [0.3, 0.3]]) { put(g, G.ball(0.2, 10), '#f6f0e0', [x, y + 0.12, z], [1, 0.8, 1]); put(g, G.ball(0.05, 6), '#f6f0e0', [x, y + 0.3, z]); } },
  bagel(g) { const y = plate(g); put(g, G.cyl(0.45, 0.45, 0.25, 18), '#c88a3a', [0, y + 0.12, 0]); put(g, G.cyl(0.15, 0.15, 0.27, 12), '#f4f2ec', [0, y + 0.12, 0]); sprinkle(g, '#f4ecd8', 10, 0.38, y + 0.26, 0.03, 2); },
  crepe(g) { const y = plate(g); put(g, G.cone(0.3, 0.9, 12), '#e8b870', [0, y + 0.45, 0], null, [Math.PI, 0, 0]); put(g, G.ball(0.12, 8), '#f2dc7a', [0.08, y + 0.92, 0]); put(g, G.ball(0.1, 8), '#4a2a18', [-0.1, y + 0.9, 0.05]); },
  fishNoodle(g) { const y = bowl(g, '#e8b860'); put(g, G.box(0.5, 0.04, 0.2), '#f4ecd8', [0, y + 0.06, 0]); sprinkle(g, '#5a9a3a', 6, 0.3, y + 0.08, 0.04, 2); },
  pullTea(g) { cup(g, '#d8a870', { straw: '#2f8a6a' }); },
  coconutCake(g) { const y = plate(g); for (let k = 0; k < 3; k++) put(g, G.box(0.36, 0.12, 0.36), k % 2 ? '#8ac870' : '#f8f4ec', [0, y + 0.06 + k * 0.12, 0]); },
  riverShrimp(g) { const y = plate(g); for (let k = 0; k < 7; k++) put(g, G.ball(0.12, 8), '#e0903a', [Math.cos(k) * 0.3, y + 0.1, Math.sin(k) * 0.3], [1.6, 0.8, 1]); },
  baozhongTea(g) { put(g, G.cyl(0.22, 0.18, 0.4, 14), '#f4f2ec', [0, 0.2, 0]); put(g, G.cyl(0.2, 0.2, 0.04, 14), '#c8b860', [0, 0.38, 0]); },
  ricePudding(g) { const y = bowl(g, '#c9a070'); put(g, G.ball(0.08, 8), '#5a3a20', [0, y + 0.06, 0]); },
  huzhouZongzi(g) { const y = plate(g); put(g, G.box(0.8, 0.3, 0.3), '#6a8a3a', [0, y + 0.15, 0]); for (const x of [-0.2, 0.2]) put(g, G.box(0.03, 0.32, 0.32), '#c9a46a', [x, y + 0.15, 0]); },
  scallionBun(g) { const y = plate(g); put(g, G.cyl(0.35, 0.35, 0.16, 14), '#d8a050', [0, y + 0.08, 0]); sprinkle(g, '#5a9a3a', 8, 0.25, y + 0.17, 0.04, 3); },
  almondTea(g) { const y = bowl(g, '#f4ecd8'); put(g, G.box(0.9, 0.12, 0.12), '#d8a050', [0.2, y + 0.12, 0.35], null, [0, 0.4, 0]); },
  scallionPancake(g) { const y = plate(g); put(g, G.cyl(0.5, 0.5, 0.08, 16), '#e0b060', [0, y + 0.04, 0]); put(g, G.cyl(0.3, 0.3, 0.03, 14), '#f6d24a', [0, y + 0.1, 0]); sprinkle(g, '#5a9a3a', 6, 0.35, y + 0.1, 0.04, 4); },
  saltyChicken(g) { put(g, G.box(0.6, 0.7, 0.4), '#f4ecd8', [0, 0.35, 0]); for (let k = 0; k < 5; k++) put(g, G.ball(0.12, 8), '#c9803a', [(k - 2) * 0.12, 0.75, 0]); },
  // 永和線的支線 (James 2026-12-05)
  stinkyTofu(g) { const y = plate(g); for (const [x, z] of [[-0.2, -0.15], [0.2, -0.15], [0, 0.2]]) put(g, G.box(0.32, 0.26, 0.32), '#c9883a', [x, y + 0.13, z]); sprinkle(g, '#e8e0a0', 8, 0.35, y + 0.28, 0.05, 5); },
  winterMelonTea(g) { cup(g, '#a8703a', { straw: '#3a8a5a' }); },
  riceNoodleSoup(g) { const y = bowl(g, '#e8dcc0'); put(g, G.box(0.5, 0.03, 0.2), '#f4f2ec', [0, y + 0.05, 0]); put(g, G.box(0.18, 0.12, 0.18), '#c9883a', [0.2, y + 0.08, 0.15]); sprinkle(g, '#5a9a3a', 5, 0.3, y + 0.08, 0.04, 6); },
  tieguanyin(g) { put(g, G.cyl(0.22, 0.18, 0.36, 14), '#e8e2d4', [0, 0.18, 0]); put(g, G.cyl(0.2, 0.2, 0.04, 14), '#a8703a', [0, 0.34, 0]); },
  grilledTofu(g) { const y = plate(g); for (const x of [-0.22, 0.22]) { put(g, G.box(0.36, 0.28, 0.36), '#d8a050', [x, y + 0.14, 0]); put(g, G.box(0.37, 0.03, 0.37), '#7a3a20', [x, y + 0.29, 0]); } sprinkle(g, '#6a8a3a', 6, 0.3, y + 0.32, 0.04, 7); },
  bambooRice(g) { const y = plate(g); put(g, G.cyl(0.22, 0.22, 0.9, 12), '#7aa850', [0, y + 0.22, 0], null, [0, 0, Math.PI / 2]); put(g, G.cyl(0.18, 0.18, 0.02, 12), '#c9883a', [0.46, y + 0.22, 0], null, [0, 0, Math.PI / 2]); },
  mangoIce(g) { const y = bowl(g, '#f4f2ec'); for (let k = 0; k < 6; k++) put(g, G.box(0.18, 0.18, 0.18), '#f6a82a', [Math.cos(k) * 0.2, y + 0.15 + (k % 2) * 0.12, Math.sin(k) * 0.2]); },
  ironEgg(g) { const y = plate(g); for (let k = 0; k < 6; k++) put(g, G.ball(0.13, 8), '#3a2a20', [Math.cos(k * 1.05) * 0.3, y + 0.1, Math.sin(k * 1.05) * 0.3], [1, 1.2, 1]); },
  migao(g) { const y = plate(g); put(g, G.cyl(0.42, 0.48, 0.38, 16), '#c99a5a', [0, y + 0.19, 0]); put(g, G.box(0.4, 0.06, 0.3), '#7a3f1f', [0, y + 0.41, 0]); sprinkle(g, '#e0b070', 6, 0.25, y + 0.45, 0.05, 3); },
  pawCookie(g) { const y = plate(g); for (const [x, z] of [[-0.3, 0.1], [0.3, -0.1], [0, 0.35]]) { put(g, G.cyl(0.26, 0.26, 0.08, 14), '#e0b070', [x, y + 0.05, z]); put(g, G.cyl(0.1, 0.1, 0.02, 10), '#c9803a', [x, y + 0.1, z + 0.05]); for (let k = -1; k <= 1; k++) put(g, G.cyl(0.04, 0.04, 0.02, 8), '#c9803a', [x + k * 0.09, y + 0.1, z - 0.12]); } },
  // 城市建設的三家新店 (James 2026-12-06)
  peanutDouhua(g) { const y = bowl(g, '#e8c88a'); mound(g, '#f6f2e6', y - 0.18, [0.42, 0.18, 0.42]); for (let k = 0; k < 9; k++) put(g, G.ball(0.07, 6), '#c98a4a', [Math.cos(k * 0.7) * 0.32, y + 0.05, Math.sin(k * 0.7) * 0.32], [1.2, 0.8, 1]); },
  taroGrassJelly(g) { const y = bowl(g, '#2a2018'); for (const [x, z] of [[-0.3, -0.1], [0, -0.3], [0.3, -0.05]]) put(g, G.box(0.26, 0.2, 0.26), '#1f1a16', [x, y + 0.05, z]); for (let k = 0; k < 7; k++) put(g, G.box(0.16, 0.12, 0.16), k % 2 ? '#b08ad0' : '#f2c050', [Math.cos(k * 0.9 + 1) * 0.3, y + 0.1, Math.sin(k * 0.9 + 1) * 0.3 + 0.1], null, [0, k, 0]); },
  redBeanIce(g) { const y = bowl(g, '#f6f4f0'); put(g, G.cone(0.6, 0.7, 16), '#f8f8f6', [0, y + 0.3, 0]); put(g, G.cone(0.42, 0.3, 14), '#8a4a2a', [0, y + 0.52, 0]); for (let k = 0; k < 8; k++) put(g, G.ball(0.06, 6), '#7a2a2a', [Math.cos(k * 0.8) * 0.3, y + 0.25 + (k % 3) * 0.08, Math.sin(k * 0.8) * 0.3]); },
  catEggCake(g) { const y = plate(g); for (const [x, z] of [[-0.3, 0.05], [0.3, -0.05], [0, 0.38], [0, -0.32]]) { put(g, G.cyl(0.22, 0.22, 0.14, 14), '#e0a840', [x, y + 0.07, z]); for (const s of [-1, 1]) put(g, G.cone(0.08, 0.14, 4), '#d0962f', [x + s * 0.13, y + 0.1, z - 0.18], null, [-Math.PI / 2, 0, 0]); put(g, G.ball(0.025, 6), '#5a3a1a', [x - 0.07, y + 0.15, z + 0.02]); put(g, G.ball(0.025, 6), '#5a3a1a', [x + 0.07, y + 0.15, z + 0.02]); } },
  custardWheelCake(g) { const y = plate(g); for (const [x, z] of [[-0.3, 0], [0.3, 0]]) { put(g, G.cyl(0.3, 0.3, 0.22, 18), '#d89a4a', [x, y + 0.11, z]); put(g, G.cyl(0.22, 0.22, 0.02, 14), '#c07a30', [x, y + 0.23, z]); } put(g, G.cyl(0.24, 0.24, 0.12, 16, 1), '#f2dc7a', [0, y + 0.06, 0.38], [1, 1, 0.5]); },
  chocoWheelCake(g) { const y = plate(g); for (const [x, z] of [[-0.3, 0], [0.3, 0]]) { put(g, G.cyl(0.3, 0.3, 0.22, 18), '#d89a4a', [x, y + 0.11, z]); put(g, G.cyl(0.22, 0.22, 0.02, 14), '#c07a30', [x, y + 0.23, z]); } put(g, G.cyl(0.24, 0.24, 0.12, 16, 1), '#5a3420', [0, y + 0.06, 0.38], [1, 1, 0.5]); },
  papayaMilk(g) { cup(g, '#f2a65a', { straw: '#f6f4ee' }); },
  watermelonJuice(g) { cup(g, '#e8505a', { straw: '#4f9a3c', slice: '#e8505a' }); },
  guavaPlate(g) { const y = plate(g); for (let k = 0; k < 6; k++) { const a = k * 1.05; put(g, G.box(0.3, 0.2, 0.22), '#e8f2d8', [Math.cos(a) * 0.32, y + 0.1, Math.sin(a) * 0.32], null, [0, a, 0]); put(g, G.box(0.31, 0.06, 0.04), '#7ab84a', [Math.cos(a) * 0.32, y + 0.19, Math.sin(a) * 0.32], null, [0, a, 0]); } put(g, G.box(0.22, 0.04, 0.3), '#c85a7a', [0, y + 0.03, 0]); },
  // home cooking
  tomatoEgg(g) { const y = plate(g); mound(g, '#f3d250', y); for (const [x, z] of [[-0.25, 0.15], [0.2, -0.2], [0.25, 0.25], [-0.1, -0.3]]) put(g, G.ball(0.15, 8), '#d8432f', [x, y + 0.3, z], [1, 0.7, 1]); sprinkle(g, '#5f9e4b', 4, 0.35, y + 0.38, 0.05, 2); },
  cabbageFry(g) { const y = plate(g); mound(g, '#cfe3a0', y); for (let k = 0; k < 5; k++) put(g, G.ball(0.2, 8), k % 2 ? '#b9d98c' : '#dcebb8', [Math.cos(k * 1.3) * 0.32, y + 0.28, Math.sin(k * 1.3) * 0.32], [1.2, 0.35, 0.9], [0, k, 0]); sprinkle(g, '#d8432f', 4, 0.36, y + 0.36, 0.06, 1); },
  basilEggplant(g) { const y = plate(g); for (const [x, z, a] of [[-0.25, -0.15, 0.3], [0.2, 0.1, -0.5], [-0.05, 0.3, 1.1], [0.25, -0.3, 0.9]]) put(g, G.cap(0.13, 0.42), '#5b3a78', [x, y + 0.14, z], null, [Math.PI / 2, 0, a]); for (const [x, z] of [[0, 0], [-0.35, 0.2], [0.35, 0.3]]) put(g, G.ball(0.13, 8), '#4f9a3c', [x, y + 0.27, z], [1.3, 0.3, 0.9]); },
  pumpkinSoup(g) { const y = bowl(g, '#f0a030'); put(g, G.ring(0.28, 0.035), '#fff6e0', [0, y, 0], null, [Math.PI / 2, 0, 0]); sprinkle(g, '#4f9a3c', 3, 0.15, y + 0.01, 0.05, 1); },
  cornSoup(g) { const y = bowl(g, '#f2dc7a'); sprinkle(g, '#f6c22a', 9, 0.52, y + 0.01, 0.07, 1); sprinkle(g, '#fff6e0', 4, 0.4, y + 0.01, 0.1, 3); },
  potatoCongee(g) { const y = bowl(g, '#f4f1e6', '#d9e4ea'); for (const [x, z] of [[-0.25, 0.1], [0.2, -0.2], [0.1, 0.3], [-0.1, -0.3]]) put(g, G.box(0.2, 0.1, 0.2), '#e8963a', [x, y + 0.02, z], null, [0, x * 5, 0]); },
  scallionPancake(g) { const y = plate(g); put(g, G.cyl(0.7, 0.7, 0.1, 20), '#e3b55e', [0, y + 0.05, 0]); sprinkle(g, '#4f9a3c', 9, 0.58, y + 0.11, 0.06, 1); sprinkle(g, '#b9772f', 5, 0.5, y + 0.11, 0.09, 3); for (const a of [0, Math.PI / 3, -Math.PI / 3]) put(g, G.box(1.4, 0.01, 0.025), '#b9772f', [0, y + 0.105, 0], null, [0, a, 0]); },
  bokchoySoup(g) { const y = bowl(g, '#e3ecc8'); for (const [x, z, a] of [[-0.2, 0.1, 0.4], [0.22, -0.15, 1.8], [0.05, 0.3, 3]]) { put(g, G.ball(0.2, 8), '#6fae4f', [x, y + 0.02, z], [1.2, 0.2, 0.7], [0, a, 0]); put(g, G.box(0.22, 0.04, 0.08), '#f4f1e6', [x - Math.cos(a) * 0.2, y + 0.02, z + Math.sin(a) * 0.2], null, [0, a, 0]); } },
  cucumberSalad(g) { const y = bowl(g, '#f6f4ee', '#cfe0e8'); for (let k = 0; k < 8; k++) put(g, G.cyl(0.16, 0.16, 0.07, 10), k % 2 ? '#8cc063' : '#b9d98c', [Math.cos(k * 0.8) * 0.36, y + 0.05 + (k % 3) * 0.04, Math.sin(k * 0.8) * 0.36], null, [0.4, k, 0.3]); sprinkle(g, '#d8432f', 4, 0.3, y + 0.14, 0.06, 2); },
  fruitPlate(g) { const y = plate(g); for (const [x, z, a] of [[-0.3, -0.2, 0.2], [0.1, -0.3, 1.4], [0.35, 0.05, 2.6]]) { put(g, G.cyl(0.3, 0.3, 0.14, 3), '#e0484a', [x, y + 0.12, z], null, [0, a, 0]); put(g, G.box(0.5, 0.14, 0.05), '#3f8f4a', [x - Math.sin(a) * 0.16, y + 0.12, z - Math.cos(a) * 0.16], null, [0, a, 0]); } for (const [x, z] of [[-0.15, 0.32], [0.2, 0.4]]) { put(g, G.cone(0.13, 0.26, 10), '#e0383e', [x, y + 0.15, z], null, [Math.PI, 0, 0]); put(g, G.cyl(0.1, 0.1, 0.03, 6), '#4f9a3c', [x, y + 0.29, z]); } },
  // the cat's own
  kibble(g) { put(g, G.box(0.9, 1.2, 0.4), '#e0a458', [0, 0.6, 0]); put(g, G.box(0.92, 0.22, 0.42), '#b9772f', [0, 1.05, 0]); put(g, G.ball(1, 10), '#fff6e0', [0, 0.55, 0.21], [0.26, 0.14, 0.02]); put(g, G.cone(0.1, 0.16, 3), '#fff6e0', [0.3, 0.55, 0.21], [1, 1, 0.2], [0, 0, Math.PI / 2]); for (const [x, z] of [[0.7, 0.3], [0.85, 0.1], [0.65, 0.05]]) put(g, G.ball(0.08, 8), '#8a5a3a', [x, 0.07, z]); },
  can(g) { put(g, G.cyl(0.5, 0.5, 0.42), '#c9ccd2', [0, 0.21, 0]); put(g, G.cyl(0.51, 0.51, 0.26), '#3f8fbf', [0, 0.21, 0]); put(g, G.cyl(0.44, 0.44, 0.02), '#e4e6ea', [0, 0.43, 0]); put(g, G.ring(0.1, 0.025), '#9a9da3', [0.15, 0.45, 0], null, [Math.PI / 2, 0, 0]); put(g, G.ball(1, 10), '#fff6e0', [0, 0.21, 0.5], [0.2, 0.09, 0.03]); },
  treat(g) { put(g, G.cap(0.13, 1.0), '#f28c8c', [0, 0.14, 0], null, [0, 0, Math.PI / 2 - 0.25]); put(g, G.cyl(0.14, 0.14, 0.14, 10), '#fff6e0', [0.5, 0.27, 0], null, [0, 0, Math.PI / 2 - 0.25]); put(g, G.box(0.3, 0.02, 0.22), '#fff6e0', [-0.1, 0.24, 0.02], null, [0, 0, -0.25]); },
};

// ---- what the garden grows (the vegetable itself) ----
const leaf = (g, c, p, s, r) => put(g, G.ball(1, 10), c, p, s, r);
const GROW = {
  bokchoy(g) { for (let k = -2; k <= 2; k++) { put(g, G.cap(0.07, 0.4), '#f4f6ea', [k * 0.12, 0.3, 0], null, [0, 0, -k * 0.16]); leaf(g, '#6fae4f', [k * 0.2, 0.78, 0], [0.19, 0.32, 0.08], [0, 0, -k * 0.22]); } put(g, G.ball(0.2, 10), '#f4f6ea', [0, 0.12, 0], [1.3, 0.7, 1]); },
  scallion(g) { for (const [x, a] of [[-0.14, 0.1], [0, -0.04], [0.14, -0.14]]) { put(g, G.cap(0.055, 0.45), '#f6f6ee', [x, 0.3, 0], null, [0, 0, a]); put(g, G.cap(0.05, 0.75), '#5f9e4b', [x - a * 0.9, 0.98, 0], null, [0, 0, a * 1.6]); } put(g, G.box(0.42, 0.06, 0.12), '#e0533a', [0, 0.42, 0]); },
  tomato(g) { put(g, G.ball(0.48, 16), '#d8432f', [0, 0.44, 0], [1, 0.88, 1]); for (let k = 0; k < 5; k++) put(g, G.cone(0.06, 0.26, 4), '#4f8a3a', [Math.cos(k * 1.26) * 0.12, 0.86, Math.sin(k * 1.26) * 0.12], null, [Math.sin(k * 1.26) * 1.1, 0, -Math.cos(k * 1.26) * 1.1]); put(g, G.cyl(0.035, 0.035, 0.16, 6), '#4f8a3a', [0, 0.94, 0]); },
  sweetpotato(g) { put(g, G.ball(1, 12), '#a3554a', [-0.1, 0.26, 0.1], [0.62, 0.26, 0.28], [0, 0.4, 0.1]); put(g, G.ball(1, 12), '#b0604f', [0.2, 0.3, -0.25], [0.5, 0.22, 0.24], [0, -0.5, -0.1]); put(g, G.cyl(0.21, 0.21, 0.02, 12), '#f2b84a', [0.63, 0.34, -0.47], [1, 1, 1], [0, -0.5, Math.PI / 2 - 0.1]); },
  cabbage(g) { put(g, G.ball(0.5, 16), '#cfe6a6', [0, 0.5, 0]); for (let k = 0; k < 4; k++) leaf(g, k % 2 ? '#a9cf7c' : '#b9d98c', [Math.cos(k * 1.57 + 0.5) * 0.32, 0.4, Math.sin(k * 1.57 + 0.5) * 0.32], [0.42, 0.44, 0.16], [0, -(k * 1.57 + 0.5) + Math.PI / 2, 0]); },
  strawberry(g) { for (const [x, z, s] of [[-0.22, 0.05, 1], [0.26, -0.1, 0.8]]) { put(g, G.cone(0.3 * s, 0.58 * s, 12), '#e0383e', [x, 0.3 * s, z], null, [Math.PI, 0, 0]); put(g, G.ball(0.3 * s, 10), '#e0383e', [x, 0.56 * s, z], [1, 0.45, 1]); for (let k = 0; k < 5; k++) put(g, G.cone(0.07 * s, 0.2 * s, 4), '#4f9a3c', [x + Math.cos(k * 1.26) * 0.13 * s, 0.7 * s, z + Math.sin(k * 1.26) * 0.13 * s], null, [Math.sin(k * 1.26) * 1.3, 0, -Math.cos(k * 1.26) * 1.3]); } },
  basil(g) { put(g, G.cyl(0.03, 0.04, 0.8, 6), '#4f8a3a', [0, 0.4, 0]); for (const [y, s] of [[0.3, 1], [0.55, 0.85], [0.8, 0.65]]) for (const sd of [-1, 1]) leaf(g, '#4f9a3c', [sd * 0.22 * s, y, 0], [0.24 * s, 0.05, 0.15 * s], [0, 0, sd * 0.4]); leaf(g, '#6fae4f', [0, 0.92, 0], [0.12, 0.05, 0.1]); },
  cucumber(g) { put(g, G.cap(0.15, 0.95), '#4f8f45', [0, 0.2, 0.12], null, [0, 0.3, Math.PI / 2]); put(g, G.cap(0.14, 0.8), '#5f9e4b', [0.05, 0.19, -0.25], null, [0, -0.2, Math.PI / 2]); put(g, G.ball(0.05, 6), '#f3d250', [0.62, 0.2, -0.07]); },
  eggplant(g) { put(g, G.cap(0.2, 0.7), '#5b3a78', [0, 0.26, 0], [1, 1, 1], [0, 0, Math.PI / 2 - 0.15]); put(g, G.ball(0.25, 10), '#5b3a78', [-0.38, 0.2, 0]); put(g, G.cone(0.17, 0.2, 6), '#4f8a3a', [0.52, 0.35, 0], null, [0, 0, -Math.PI / 2 - 0.15]); put(g, G.cyl(0.035, 0.035, 0.2, 6), '#4f8a3a', [0.68, 0.38, 0], null, [0, 0, Math.PI / 2 - 0.15]); },
  chili(g) { for (const [x, z, a] of [[-0.05, 0.12, 0.25], [0.05, -0.14, -0.3]]) { put(g, G.cone(0.11, 0.85, 10), '#d8332f', [x - 0.1, 0.12, z], null, [0, a, Math.PI / 2]); put(g, G.cyl(0.03, 0.04, 0.2, 6), '#4f8a3a', [x + 0.42, 0.13, z - a * 0.45], null, [0, a, Math.PI / 2]); } },
  corn(g) { put(g, G.cap(0.2, 0.75), '#f6cf2a', [0, 0.68, 0]); for (let j = 0; j < 5; j++) put(g, G.ring(0.2, 0.025), '#e0b21c', [0, 0.4 + j * 0.15, 0], null, [Math.PI / 2, 0, 0]); for (const [sd, a] of [[-1, 0.35], [1, -0.3]]) leaf(g, '#8cc063', [sd * 0.2, 0.42, 0.02], [0.14, 0.5, 0.2], [0, 0, a]); leaf(g, '#6fae4f', [0, 0.36, -0.14], [0.2, 0.46, 0.1], [0.2, 0, 0]); },
  pumpkin(g) { for (let k = 0; k < 6; k++) put(g, G.ball(1, 12), k % 2 ? '#e8872a' : '#f0962f', [Math.cos(k * 1.047) * 0.2, 0.4, Math.sin(k * 1.047) * 0.2], [0.38, 0.4, 0.38]); put(g, G.cyl(0.05, 0.08, 0.22, 6), '#6b5a2f', [0, 0.86, 0], null, [0, 0, 0.2]); },
  watermelon(g) { put(g, G.ball(0.55, 18), '#3f8f4a', [0, 0.55, 0], [1.1, 1, 1]); for (let k = 0; k < 6; k++) put(g, G.ring(0.555, 0.03), '#2a6a37', [0, 0.55, 0], [1, 1, 1.1], [0, k * 0.52, 0]); },
};
// flowers: a bloom of the crop's colour on a stem (the potted plant itself is furniture)
function bloom(g, color) {
  put(g, G.cyl(0.03, 0.04, 0.8, 6), '#4f8a3a', [0, 0.4, 0]);
  for (const sd of [-1, 1]) leaf(g, '#5f9e4b', [sd * 0.18, 0.35, 0], [0.2, 0.04, 0.1], [0, 0, sd * 0.5]);
  for (let k = 0; k < 8; k++) leaf(g, color, [Math.cos(k * 0.785) * 0.2, 0.86, Math.sin(k * 0.785) * 0.2], [0.14, 0.05, 0.09], [0, -k * 0.785, 0]);
  put(g, G.ball(0.12, 10), '#8a5a2a', [0, 0.88, 0], [1, 0.6, 1]);
}
function grow(g, key) { if (GROW[key]) GROW[key](g); else bloom(g, CROPS[key]?.color || '#f0a020'); }

// ---- a seed packet with what will come up shown on the front ----
function packet(g, key) {
  const c = CROPS[key];
  const p = new THREE.Group();
  put(p, G.box(0.9, 1.2, 0.08), '#fbf6e6', [0, 0.6, 0]);
  put(p, G.box(0.92, 0.26, 0.09), c.color, [0, 1.05, 0]);
  put(p, G.box(0.92, 0.08, 0.09), '#8a6a4a', [0, 0.06, 0]);
  const pic = new THREE.Group();
  grow(pic, key);
  pic.scale.setScalar(0.55);
  pic.position.set(0, 0.2, 0.12);
  p.add(pic);
  p.rotation.x = -0.12;
  g.add(p);
}

// ---- building materials and fertiliser ----
const STUFF = {
  wood(g) { for (const [y, x, a] of [[0.07, 0, 0], [0.21, 0.06, 0.06], [0.35, -0.05, -0.05]]) { put(g, G.box(1.7, 0.13, 0.42), '#c79a68', [x, y, 0], null, [0, a, 0]); put(g, G.box(1.7, 0.01, 0.03), '#a67c4e', [x, y + 0.07, 0.08], null, [0, a, 0]); } },
  brick(g) { for (const [x, y, z] of [[-0.42, 0.14, 0], [0.42, 0.14, 0], [0, 0.44, 0], [-0.42, 0.14, 0.5], [0.42, 0.14, 0.5]]) { put(g, G.box(0.8, 0.27, 0.44), '#b8553f', [x, y, z]); put(g, G.box(0.3, 0.02, 0.2), '#9a4230', [x, y + 0.14, z]); } },
  cement(g) { put(g, G.box(1.3, 0.4, 0.85), '#cbc9c1', [0, 0.2, 0]); put(g, G.box(0.36, 0.41, 0.86), '#6f7f8f', [0, 0.2, 0]); put(g, G.box(0.3, 0.02, 0.5), '#f4f1ea', [-0.42, 0.41, 0]); for (const x of [-0.66, 0.66]) put(g, G.box(0.04, 0.3, 0.8), '#b3b1a9', [x, 0.2, 0]); },
  glass(g) { const m = new THREE.MeshLambertMaterial({ color: '#bfe0ef', transparent: true, opacity: 0.75 }); put(g, G.box(1.1, 1.3, 0.06), m, [0, 0.68, 0], null, [-0.18, 0, 0]); put(g, G.box(0.06, 0.6, 0.02), '#ffffff', [-0.28, 0.9, 0.0], null, [-0.18, 0, 0.5]); put(g, G.box(1.3, 0.08, 0.5), '#b78f6a', [0, 0.04, 0]); },
  paint(g) { put(g, G.cyl(0.48, 0.48, 0.75), '#d9dce0', [0, 0.375, 0]); put(g, G.cyl(0.49, 0.49, 0.36), '#f6f4ee', [0, 0.36, 0]); put(g, G.cyl(0.44, 0.44, 0.04), '#e07a5f', [0, 0.76, 0]); put(g, G.box(0.16, 0.34, 0.02), '#e07a5f', [0.1, 0.6, 0.48]); put(g, G.ring(0.48, 0.02), '#8a8f9a', [0, 0.78, 0], null, [0.5, 0, 0]); },
  fert(g) { put(g, G.box(0.95, 1.15, 0.42), '#6b8f4e', [0, 0.58, 0]); put(g, G.box(0.97, 0.2, 0.44), '#4f6f3a', [0, 1.02, 0]); put(g, G.box(0.6, 0.4, 0.02), '#f4f1ea', [0, 0.55, 0.22]); put(g, G.ball(0.1, 8), '#6fae4f', [0, 0.55, 0.23], [1.4, 1, 0.3]); put(g, G.ball(1, 10), '#5a4030', [0.75, 0.08, 0.25], [0.3, 0.12, 0.26]); },
};

// fish dishes (James 2026-12-05 河堤釣魚)
Object.assign(EAT, {
  steamedTilapia(g) { cooked(g, '吳郭魚', { sauce: '#7a4a2a', topping: '#f6f4ee', green: '#6fae4f' }); },
  sweetSourCarp(g) { cooked(g, '鯉魚', { tint: '#c9853a', sauce: '#d8432f', topping: '#f0a030' }); },
  braisedGrassCarp(g) { cooked(g, '草魚', { tint: '#8a4a2a', sauce: '#6a3a20', topping: '#d8432f' }); },
  eelThreeCup(g) { const y = plate(g); for (let k = 0; k < 5; k++) put(g, G.box(0.34, 0.16, 0.22), '#6a3f24', [Math.cos(k * 1.3) * 0.4, y + 0.1, Math.sin(k * 1.3) * 0.38], null, [0, k, 0]); sprinkle(g, '#3f8a3c', 6, 0.5, y + 0.22, 0.08, 2); },
  grilledZacco(g) { cooked(g, '溪哥', { tint: '#b08a5a', n: 2, topping: '#ffffff' }); },
  friedMinnow(g) { cooked(g, '馬口魚', { tint: '#d9a04a', n: 2 }); },
  grilledAyu(g) { cooked(g, '香魚', { tint: '#b8945a', topping: '#ffffff', green: '#f3d250' }); },
  saltShrimp(g) { const y = plate(g); for (let k = 0; k < 3; k++) { const s = new THREE.Group(); fishModel(s, { ...F('溪蝦'), color: '#e0633a', belly: '#f0a070' }, M); s.scale.setScalar(0.55); s.position.set(-0.3 + k * 0.3, y, -0.3 + k * 0.3); s.rotation.y = k * 0.9; g.add(s); } sprinkle(g, '#3a3a3a', 6, 0.5, y + 0.25, 0.04, 3); },
  crucianSoup(g) { const y = bowl(g, '#f4efe2'); fishSoup(g, y, '#c9b88a'); },
  loachSoup(g) { const y = bowl(g, '#c9a46a'); fishSoup(g, y, '#7a6a4a'); },
  catfishSoup(g) { const y = bowl(g, '#e8dcc0', '#3f3a36'); fishSoup(g, y, '#6f6a64'); },
  kuhuaSoup(g) { const y = bowl(g, '#e6ecea'); fishSoup(g, y, '#a8b4b8'); },
  panMullet(g) { cooked(g, '烏魚', { tint: '#c99a4a', topping: '#f6f4ee', green: '#6fae4f' }); },
  steamedSeaBass(g) { cooked(g, '鱸魚', { sauce: '#7a4a2a', topping: '#f6f4ee', green: '#6fae4f' }); },
  grilledBream(g) { cooked(g, '黃鰭鯛', { tint: '#c9a46a', topping: '#ffffff', green: '#f3d250' }); },
  fryMudskipper(g) { cooked(g, '花跳', { tint: '#6a3f24', sauce: '#5a3018', n: 2, green: '#3f8a3c' }); },
  grilledBlackBream(g) { cooked(g, '黑鯛', { tint: '#8a8a82', topping: '#ffffff', green: '#f3d250' }); },
  pepperShrimp(g) { const y = plate(g); for (let k = 0; k < 3; k++) { const s = new THREE.Group(); fishModel(s, { ...F('沙蝦'), color: '#e0633a', belly: '#f0a070' }, M); s.scale.setScalar(0.55); s.position.set(-0.3 + k * 0.3, y, -0.3 + k * 0.3); s.rotation.y = k * 0.9; g.add(s); } sprinkle(g, '#2a2a2a', 10, 0.5, y + 0.25, 0.03, 3); },
  friedSmallMullet(g) { cooked(g, '豆仔魚', { tint: '#d9a04a', n: 2 }); },
});

const model = (f) => () => { const g = new THREE.Group(); f(g); return g; };
const swatches = new Map();

// kind: 'food' (LALA_FOOD / DISHES / FOOD key), 'crop', 'seed', 'mat', 'fert', 'vehicle' ([kind, id, colour])
export function iconOf(kind, key) {
  if (kind === 'food') return EAT[key] ? snap(`f:${key}`, model(EAT[key]), { angle: 0.5, tilt: 0.6, pad: 1.1 }) : '';
  if (kind === 'crop') return CROPS[key] ? snap(`g:${key}`, model((g) => grow(g, key)), { angle: 0.4, tilt: 0.35, pad: 1.1 }) : '';
  if (kind === 'seed') return CROPS[key] ? snap(`s:${key}`, model((g) => packet(g, key)), { angle: 0.3, tilt: 0.2, pad: 1.05 }) : '';
  if (kind === 'mat') return STUFF[key] ? snap(`m:${key}`, model(STUFF[key]), { angle: 0.6, tilt: 0.5, pad: 1.1 }) : '';
  if (kind === 'fert') return snap('m:fert', model(STUFF.fert), { angle: 0.5, tilt: 0.35, pad: 1.1 });
  if (kind === 'fish') { const f = FISH.find((x) => x.id === key); return f ? snap(`fish:${key}`, model((g) => fishModel(g, f, M)), { angle: 0.1, tilt: 0.3, pad: 1.1 }) : JUNK_ICON[key] ? snap(`junk:${key}`, model(JUNK_ICON[key]), { angle: 0.5, tilt: 0.4, pad: 1.1 }) : ''; }
  if (kind === 'vehicle') { const [vk, id, color] = key; return snap(`v:${vk}:${id}:${color}`, () => buildDisplay(vk, id, color), { angle: 0.8, tilt: 0.3, pad: 1.0 }); }
  return '';
}
// a flat sample of a floor or a wallpaper: `draw(g, size)` paints it
export function swatchOf(key, draw, size = 96) {
  if (swatches.has(key)) return swatches.get(key);
  let url = '';
  try {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    url = c.toDataURL('image/png');
  } catch { url = ''; }
  swatches.set(key, url);
  return url;
}

// the picture for something in the backpack, by the name it goes by there
let names = null;
export function iconByName(name) {
  if (!names) {
    names = new Map();
    for (const [k, f] of Object.entries(LALA_FOOD)) names.set(f.name, ['food', k]);
    for (const [k, f] of Object.entries(DISHES)) names.set(f.name, ['food', k]);
    for (const [k, f] of Object.entries(FOOD)) names.set(f.name, ['food', k]);
    for (const [k, c] of Object.entries(CROPS)) { names.set(c.name, ['crop', k]); names.set(seedName(k), ['seed', k]); }
    for (const [k, m] of Object.entries(MATERIALS)) names.set(m.name, ['mat', k]);
    names.set(FERTILIZER.name, ['fert', null]);
    for (const f of FISH) names.set(f.name, ['fish', f.id]);
    for (const k of Object.keys(JUNK_ICON)) names.set(k, ['fish', k]);
  }
  const hit = names.get(name);
  return hit ? iconOf(hit[0], hit[1]) : '';
}
export const hasIcon = (name) => !!iconByName(name);

