import { offerErrand } from './errand.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { MATERIALS } from './furniture.js';
import { snap, img } from './thumbs.js';
import { swatchOf } from './icons.js';

// 庭院布置 (James 2026-12-04): the 埕 of the 三合院 can be paved, and has a few places for trees, a
// fish pond, a stone lantern or a planter, plus an arbour over the path to the front door. Walk up
// to the broom by the left wing and 「整理庭院」 opens the panel: buy paving and pieces once (小魚乾
// and building materials), then swap them about freely. Everything sits on fixed spots so nothing
// ever ends up on the path to the door, the water jar or the bench.
//
// save.data.yard = { pave: 'brick', paves: ['brick'], owned: { id: n }, slots: { L1: id, … } }
//
// Coordinates are the compound's own frame (world.homeFrame): x along the street, z from the front
// of the 埕 (0) toward the 正身 (12). The open 埕 is x -8..8 between the two 護龍.
// (James 2026-12-06 三合院擴建: once the house is enlarged everything here is ×1.3 about that origin,
// F.dims.f; the numbers written below are the original house's.)

export const PAVES = {
  brick: { name: '紅磚埕', desc: '原本的紅磚地，曬穀子、曬棉被都在這。', cost: {}, fish: 0 },
  terrazzo: { name: '洗石子', desc: '灰白的小石子，下雨也不滑。', cost: { cement: 12 }, fish: 0 },
  slate: { name: '石板步道配碎石', desc: '一條石板路通到門口，兩邊鋪碎石。', cost: { cement: 8, brick: 6 }, fish: 0 },
  lawn: { name: '草皮', desc: '綠油油的草地，小咪可以在上面打滾。', cost: {}, fish: 30 },
};

// spot: 'side' = the four spots either side of the path, 'arch' = over the path itself
export const YARD_ITEMS = {
  banyan: { name: '老榕樹', spot: 'side', fish: 40, cost: {}, desc: '樹蔭很大，夏天在底下乘涼。' },
  osmanthus: { name: '桂花樹', spot: 'side', fish: 25, cost: {}, desc: '秋天整個院子都是桂花香。' },
  pond: { name: '錦鯉池', spot: 'side', fish: 30, cost: { cement: 10, brick: 10 }, desc: '石頭圍的小池子，養了三隻錦鯉。小咪最愛的地方。' },
  lantern: { name: '石燈籠', spot: 'side', fish: 0, cost: { cement: 6 }, desc: '晚上會亮的石燈籠。' },
  planter: { name: '紅磚花台', spot: 'side', fish: 10, cost: { brick: 8 }, desc: '砌一圈紅磚，種滿九重葛。' },
  loofah: { name: '絲瓜棚', spot: 'arch', fish: 0, cost: { wood: 12 }, desc: '竹子搭的棚架，垂著幾條絲瓜。' },
  grape: { name: '葡萄棚架', spot: 'arch', fish: 20, cost: { wood: 16 }, desc: '木頭棚架爬滿葡萄藤，走進家門前先經過一片綠蔭。' },
};

// (names are filled in once the frame is known: left and right as seen from the street)
const SLOTS0 = {
  L1: { x: -5.6, z: 2.6, spot: 'side', name: '前' },
  R1: { x: 5.6, z: 2.6, spot: 'side', name: '前' },
  L2: { x: -5.6, z: 5.9, spot: 'side', name: '中間' },
  R2: { x: 5.6, z: 5.9, spot: 'side', name: '中間' },
  A: { x: 0, z: 5.0, spot: 'arch', name: '門口的走道上' },
};

const M = (c) => toon(c);
function add(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// each model: built round 0,0 on the ground; returns its solids [x0, x1, z0, z1, h] (local)
const BUILD = {
  banyan(g) {
    const bark = M('#6b5040');
    add(g, new THREE.CylinderGeometry(0.45, 0.7, 3.6, 9), bark, 0, 1.8, 0);
    for (const [x, z] of [[-0.6, 0.3], [0.5, -0.4], [0.2, 0.6]]) { const r = add(g, new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5), bark, x, 2.5, z); r.rotation.z = x * 0.1; }
    for (const [x, y, z, r] of [[0, 4.6, 0, 1.9], [-1.2, 4.1, 0.4, 1.3], [1.2, 4.2, -0.3, 1.4], [0.3, 5.4, -0.2, 1.3], [-0.4, 4.3, -1.1, 1.2]]) {
      const c = add(g, new THREE.SphereGeometry(r, 10, 8), M('#3f7a45'), x, y, z);
      c.scale.y = 0.75;
    }
    return [[-0.7, 0.7, -0.7, 0.7, 3.4]];
  },
  osmanthus(g) {
    add(g, new THREE.CylinderGeometry(0.22, 0.3, 1.8, 8), M('#6b5040'), 0, 0.9, 0);
    for (const [x, y, z, r] of [[0, 2.6, 0, 1.2], [-0.6, 2.2, 0.3, 0.8], [0.6, 2.3, -0.2, 0.85], [0, 3.3, 0, 0.8]]) add(g, new THREE.SphereGeometry(r, 10, 8), M('#4e7d3e'), x, y, z);
    // the little orange-gold flowers
    for (let k = 0; k < 18; k++) {
      const a = k * 2.4;
      const y = 2.0 + (k % 6) * 0.28;
      add(g, new THREE.SphereGeometry(0.07, 5, 4), M('#f0a63a'), Math.cos(a) * 1.05, y, Math.sin(a) * 1.05);
    }
    return [[-0.4, 0.4, -0.4, 0.4, 2.0]];
  },
  pond(g) {
    const stone = M('#9a958a');
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const s = add(g, new THREE.DodecahedronGeometry(0.42, 0), k % 3 ? stone : M('#878276'), Math.cos(a) * 1.55, 0.25, Math.sin(a) * 1.25);
      s.scale.set(1, 0.6, 1);
      s.rotation.y = a;
    }
    const water = add(g, new THREE.CylinderGeometry(1.4, 1.4, 0.06, 24), new THREE.MeshLambertMaterial({ color: '#4f8fa6', transparent: true, opacity: 0.85 }), 0, 0.3, 0);
    water.scale.z = 0.8;
    water.castShadow = false;
    g.userData.koi = [];
    for (const [c, a] of [['#e8632f', 0], ['#f4f0e6', 2.1], ['#e8a02f', 4.2]]) {
      const fish = add(g, new THREE.SphereGeometry(0.14, 8, 6), M(c), 0, 0.3, 0);
      fish.scale.set(1, 0.4, 2.2);
      fish.castShadow = false;
      g.userData.koi.push({ fish, a, r: 0.55 + Math.random() * 0.4, s: 0.4 + Math.random() * 0.3 });
    }
    add(g, new THREE.CylinderGeometry(0.4, 0.45, 0.06, 10), M('#4f8a4a'), 0.6, 0.34, 0.3); // a lily pad
    return [[-1.8, 1.8, -1.5, 1.5, 0.6]];
  },
  lantern(g) {
    const st = M('#a9a497');
    add(g, B(0.9, 0.3, 0.9), st, 0, 0.15, 0);
    add(g, new THREE.CylinderGeometry(0.18, 0.22, 1.2, 8), st, 0, 0.9, 0);
    add(g, B(0.8, 0.18, 0.8), st, 0, 1.55, 0);
    const box = add(g, B(0.6, 0.6, 0.6), new THREE.MeshLambertMaterial({ color: '#efe2b8', emissive: '#000000' }), 0, 1.95, 0);
    g.userData.glow = box;
    const roof = add(g, new THREE.ConeGeometry(0.75, 0.6, 4), st, 0, 2.55, 0);
    roof.rotation.y = Math.PI / 4;
    add(g, new THREE.SphereGeometry(0.12, 6, 5), st, 0, 2.95, 0);
    const light = new THREE.PointLight('#ffd7a0', 0, 9, 1.6);
    light.position.set(0, 2, 0);
    g.add(light);
    g.userData.light = light;
    return [[-0.45, 0.45, -0.45, 0.45, 2.9]];
  },
  planter(g) {
    const brick = M('#b8614a');
    add(g, B(2.6, 0.8, 1.6), brick, 0, 0.4, 0);
    add(g, B(2.4, 0.06, 1.4), M('#5a4232'), 0, 0.82, 0);
    for (let k = 0; k < 12; k++) {
      const x = -1.0 + (k % 6) * 0.4;
      const z = k < 6 ? -0.3 : 0.3;
      add(g, new THREE.SphereGeometry(0.28, 7, 6), M('#4f7d3e'), x, 1.05, z);
      add(g, new THREE.SphereGeometry(0.13, 6, 5), M(k % 3 ? '#d6377a' : '#e86aa6'), x + 0.08, 1.3, z + 0.1);
    }
    return [[-1.3, 1.3, -0.8, 0.8, 0.85]];
  },
  loofah(g) {
    const bam = M('#c9b26a');
    for (const x of [-2.6, 2.6]) for (const z of [-1.4, 1.4]) add(g, new THREE.CylinderGeometry(0.09, 0.09, 4.4, 6), bam, x, 2.2, z);
    for (let k = -3; k <= 3; k++) { const r = add(g, new THREE.CylinderGeometry(0.05, 0.05, 5.6, 5), bam, 0, 4.4, k * 0.45); r.rotation.z = Math.PI / 2; }
    for (const x of [-2.6, 2.6]) { const r = add(g, new THREE.CylinderGeometry(0.06, 0.06, 3.0, 5), bam, x, 4.35, 0); r.rotation.x = Math.PI / 2; }
    for (let k = 0; k < 16; k++) { const l = add(g, B(0.7, 0.05, 0.7), M(k % 2 ? '#5c8f45' : '#6fa252'), -2.3 + (k % 8) * 0.66, 4.5, -1.0 + Math.floor(k / 8) * 1.8); l.rotation.y = k; }
    for (const [x, z] of [[-1.2, -0.5], [0.4, 0.6], [1.6, -0.2]]) {
      const f = add(g, new THREE.CylinderGeometry(0.1, 0.13, 1.0, 7), M('#7fa95a'), x, 3.85, z);
      f.rotation.z = 0.08;
    }
    return [[-2.7, -2.5, -1.5, -1.3, 4.4], [2.5, 2.7, -1.5, -1.3, 4.4], [-2.7, -2.5, 1.3, 1.5, 4.4], [2.5, 2.7, 1.3, 1.5, 4.4]];
  },
  grape(g) {
    const wood = M('#8a5a3a');
    for (const x of [-2.6, 2.6]) for (const z of [-1.5, 1.5]) add(g, B(0.3, 4.6, 0.3), wood, x, 2.3, z);
    for (const z of [-1.5, 1.5]) add(g, B(5.8, 0.25, 0.25), wood, 0, 4.5, z);
    for (let k = -4; k <= 4; k++) add(g, B(0.18, 0.18, 3.6), wood, k * 0.62, 4.7, 0);
    for (let k = 0; k < 22; k++) { const l = add(g, new THREE.SphereGeometry(0.42, 6, 5), M(k % 3 ? '#4f8a3a' : '#62a046'), -2.4 + (k % 11) * 0.48, 4.85, -0.9 + Math.floor(k / 11) * 1.8); l.scale.y = 0.45; }
    for (const [x, z] of [[-1.5, -0.4], [-0.2, 0.5], [1.2, -0.6], [2.0, 0.4]]) {
      for (let k = 0; k < 6; k++) add(g, new THREE.SphereGeometry(0.11, 6, 5), M('#6a3a7a'), x + (k % 2) * 0.13, 4.35 - Math.floor(k / 2) * 0.17, z);
    }
    // vines up two of the posts
    for (const x of [-2.6, 2.6]) add(g, new THREE.CylinderGeometry(0.2, 0.2, 3.6, 6), M('#4f8a3a'), x + 0.05, 2.6, 1.5);
    return [[-2.75, -2.45, -1.65, -1.35, 4.6], [2.45, 2.75, -1.65, -1.35, 4.6], [-2.75, -2.45, 1.35, 1.65, 4.6], [2.45, 2.75, 1.35, 1.65, 4.6]];
  },
};

function paveTexture(key, f = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  let rep = [4, 3]; // (how often the pattern repeats over the original 16 × 12 埕)
  if (key === 'terrazzo') {
    g.fillStyle = '#c9c6bd'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 900; k++) { g.fillStyle = ['#e9e6de', '#9e9a90', '#b5ada0', '#7d7870'][k % 4]; g.fillRect((k * 37) % 128, (k * 53 + (k >> 3)) % 128, 2 + (k % 2), 2); }
    g.fillStyle = '#a7a49b';
    for (let i = 0; i < 128; i += 64) { g.fillRect(i, 0, 1, 128); g.fillRect(0, i, 128, 1); }
  } else if (key === 'slate') {
    g.fillStyle = '#b8b2a5'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 700; k++) { g.fillStyle = ['#a39c8e', '#cbc5b8', '#948d80'][k % 3]; g.fillRect((k * 41) % 128, (k * 29 + (k >> 2)) % 128, 3, 2); }
    rep = [6, 4];
  } else if (key === 'lawn') {
    g.fillStyle = '#7fae5a'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 1200; k++) { g.fillStyle = ['#6f9f4c', '#8fbe66', '#76a752'][k % 3]; g.fillRect((k * 31) % 128, (k * 47 + (k >> 3)) % 128, 1, 3); }
    rep = [5, 4];
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0] * f, rep[1] * f); // (a bigger 埕 gets more bricks, not bigger ones)
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}

export function createCourtyard(scene, { world, city, save, game, clock, interactables, panel, player = null }) {
  const F = world.homeFrame;
  if (!F) return null;
  // the spots follow the size of the house (James 2026-12-06 三合院擴建)
  const f = F.dims?.f || 1;
  const sc = (v) => (f === 1 ? v : Math.round(v * f * 1000) / 1000);
  // two storeys (James 2026-12-06 三合院擴建): each wing carries a gallery that stands out over the 埕
  // (dims.balcony.depth), so the four side spots come in toward the middle by as much: a piece keeps
  // the distance it had to the face of the building (a 老榕樹's crown reaches 2.6 from its spot and
  // would otherwise sit in the balustrade). One storey: the spots as ever.
  const GAL = F.dims?.storeys === 2 ? F.dims.balcony?.depth || 0 : 0;
  const sx = (S) => (GAL && S.spot === 'side' ? Math.round((sc(S.x) - Math.sign(S.x) * GAL) * 1000) / 1000 : sc(S.x));
  const SLOTS = Object.fromEntries(Object.entries(SLOTS0).map(([k, S]) => [k, { ...S, x: sx(S), z: sc(S.z) }]));
  const Y = () => {
    const y = save.data.yard || (save.data.yard = {});
    y.pave = y.pave || 'brick';
    y.paves = y.paves || ['brick'];
    y.owned = y.owned || {};
    y.slots = y.slots || {};
    return y;
  };
  // the compound's frame, as one group (it can come out mirrored: the matrix copes)
  const root = new THREE.Group();
  const [ox, oz] = F.at(0, F.front);
  root.matrixAutoUpdate = false;
  root.matrix.set(F.u[0], 0, F.n[0], ox, 0, 1, 0, 0, F.u[1], 0, F.n[1], oz, 0, 0, 0, 1);
  scene.add(root);
  root.updateMatrixWorld(true); // (matrixAutoUpdate is off: work the world matrix out once now)
  const W = (x, z) => F.at(x, F.front + z);
  // facing the house from the street, is the frame's +x on the right?
  const plusRight = F.u[0] * -F.n[1] + F.u[1] * F.n[0] > 0;
  const NAMES = {};
  const rank = (k) => (NAMES[k].startsWith('左') ? 0 : NAMES[k].startsWith('右') ? 1 : 4) + (NAMES[k].includes('中間') ? 2 : 0);
  for (const [k, S] of Object.entries(SLOTS)) NAMES[k] = S.spot === 'arch' ? S.name : `${(S.x > 0) === plusRight ? '右' : '左'}邊${S.name === '前' ? '前面' : '中間'}`;

  // ---- paving: a layer over the 埕 between the wings ----
  const paveMesh = new THREE.Mesh(new THREE.PlaneGeometry(sc(16), sc(12)).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  paveMesh.position.set(0, 0.045, sc(6));
  paveMesh.receiveShadow = true;
  root.add(paveMesh);
  // the slate path to the front door, on its own
  const pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, sc(12)).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#9c968a' }));
  pathMesh.position.set(0, 0.055, sc(6));
  pathMesh.receiveShadow = true;
  root.add(pathMesh);
  const pathTex = (() => {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#8f897c'; g.fillRect(0, 0, 32, 128);
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#a7a194' : '#b3ad9f'; g.fillRect(2, k * 16 + 2, 28, 12); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    return t;
  })();
  pathMesh.material.map = pathTex;
  const texCache = {};
  function applyPave(key = Y().pave) {
    paveMesh.visible = key !== 'brick';
    pathMesh.visible = key === 'slate' || key === 'lawn';
    if (paveMesh.visible) {
      paveMesh.material.map = texCache[key] || (texCache[key] = paveTexture(key, f));
      paveMesh.material.needsUpdate = true;
    }
  }

  // ---- the pieces on their spots ----
  const shown = {}; // slot -> { group, solids }
  function solidFrom([x0, x1, z0, z1, h], sx, sz) {
    const poly = [W(sx + x0, sz + z0), W(sx + x1, sz + z0), W(sx + x1, sz + z1), W(sx + x0, sz + z1)];
    return { poly, min: new THREE.Vector3(Math.min(...poly.map((p) => p[0])), 0, Math.min(...poly.map((p) => p[1]))), max: new THREE.Vector3(Math.max(...poly.map((p) => p[0])), h, Math.max(...poly.map((p) => p[1]))), enabled: true, yard: true };
  }
  function clearSlot(k) {
    const s = shown[k];
    if (!s) return;
    root.remove(s.group);
    s.group.traverse((o) => o.geometry?.dispose());
    for (const c of s.solids) city.solids.remove(c, c.min.x, c.min.z, c.max.x, c.max.z);
    delete shown[k];
  }
  function showSlot(k) {
    clearSlot(k);
    const id = Y().slots[k];
    if (!id || !BUILD[id]) return;
    const S = SLOTS[k];
    const g = new THREE.Group();
    g.position.set(S.x, 0, S.z);
    root.add(g);
    const boxes = BUILD[id](g);
    const solids = boxes.map((b) => solidFrom(b, S.x, S.z));
    city.addColliders(solids);
    shown[k] = { group: g, solids, id };
  }
  function applyAll() { applyPave(); for (const k of Object.keys(SLOTS)) showSlot(k); }
  applyAll();

  // ---- paying: 小魚乾 and building materials ----
  const matText = (cost, fish) => [fish ? `小魚乾 ${fish}` : '', ...Object.entries(cost).map(([k, n]) => `${MATERIALS[k].name} ${n}`)].filter(Boolean).join('、') || '免費';
  function pay(cost, fish) {
    const m = save.data.mats || (save.data.mats = {});
    const lack = Object.entries(cost).filter(([k, n]) => (m[k] || 0) < n).map(([k, n]) => `${MATERIALS[k].name} ${n - (m[k] || 0)}`);
    if (save.data.fish < fish) lack.unshift(`小魚乾 ${fish - save.data.fish}`);
    if (lack.length) {
      // 跑跑腿 (James 2026-12-05): short only of materials → offer to fetch them
      if (save.data.fish >= fish && offerErrand(cost)) return false;
      game.say(`還差：${lack.join('、')}。材料在五金行買。`);
      return false;
    }
    for (const [k, n] of Object.entries(cost)) m[k] -= n;
    if (fish) save.addFish(-fish);
    save.update({ mats: m });
    return true;
  }
  // how many of a piece are free (owned and not out on a spot)
  const inUse = (id) => Object.values(Y().slots).filter((x) => x === id).length;
  const free = (id) => (Y().owned[id] || 0) - inUse(id);

  // ---- 試擺 (James 2026-12-05): see a piece on its spot, or a paving down, before paying ----
  // The trial piece is see-through and not solid, whatever stood on that spot is hidden meanwhile,
  // and nothing goes in the save until it's bought. A bar at the bottom: move it to another spot,
  // take it away (free), or buy it there and then.
  let trial = null; // { kind: 'item', id, slot, group } | { kind: 'pave', key }
  const bar = document.createElement('div');
  bar.className = 'try-bar';
  document.body.appendChild(bar);
  function ghost(g) {
    g.traverse((o) => {
      if (!o.isMesh) return;
      const one = (m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.6; c.depthWrite = false; if (c.emissive) c.emissive.set('#1d3550'); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
      o.castShadow = false;
    });
  }
  const slotsFor = (spot) => Object.keys(SLOTS).filter((k) => SLOTS[k].spot === spot).sort((a, b) => rank(a) - rank(b));
  function endTry() {
    if (!trial) return;
    if (trial.kind === 'item') {
      root.remove(trial.group);
      trial.group.traverse((o) => o.geometry?.dispose());
      if (shown[trial.slot]) shown[trial.slot].group.visible = true;
    } else applyPave();
    trial = null;
    bar.classList.remove('show');
  }
  function tryItem(id, slot) {
    endTry();
    const S = SLOTS[slot];
    const g = new THREE.Group();
    g.position.set(S.x, 0, S.z);
    BUILD[id](g);
    if (g.userData.light) g.userData.light.intensity = 0;
    ghost(g);
    root.add(g);
    if (shown[slot]) shown[slot].group.visible = false;
    trial = { kind: 'item', id, slot, group: g };
    close();
    showBar();
  }
  function tryPave(key) {
    endTry();
    applyPave(key);
    trial = { kind: 'pave', key };
    close();
    showBar();
  }
  function showBar() {
    const t = trial;
    const it = t.kind === 'item' ? YARD_ITEMS[t.id] : PAVES[t.key];
    const others = t.kind === 'item' ? slotsFor(it.spot) : [];
    const was = t.kind === 'item' && Y().slots[t.slot] ? `（換掉${YARD_ITEMS[Y().slots[t.slot]].name}）` : '';
    bar.innerHTML = `<span>試${t.kind === 'item' ? '擺' : '鋪'}：<b>${it.name}</b>${t.kind === 'item' ? `・${NAMES[t.slot]}${was}` : ''}・${matText(it.cost, it.fish)}</span>`
      + (others.length > 1 ? '<button class="chip" data-a="move">換位置</button>' : '')
      + '<button class="chip" data-a="cancel">不要了</button><button class="chip buy" data-a="buy">買下</button>';
    bar.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'cancel') { endTry(); game.say('收起來了，沒有花錢。'); return; }
        if (a === 'move') { tryItem(t.id, others[(others.indexOf(t.slot) + 1) % others.length]); return; }
        if (!pay(it.cost, it.fish)) return;
        const y = Y();
        endTry();
        if (t.kind === 'item') {
          y.owned[t.id] = (y.owned[t.id] || 0) + 1;
          y.slots[t.slot] = t.id;
          save.update({ yard: y });
          showSlot(t.slot);
          game.say(`買了${it.name}，放在${NAMES[t.slot]}。`);
        } else {
          y.paves.push(t.key);
          y.pave = t.key;
          save.update({ yard: y });
          applyPave();
          game.say(`埕鋪好${it.name}了。`);
        }
      };
    });
    bar.classList.add('show');
  }
  // 試擺 from the shop list: which spot first (an empty one if there is one)
  function trySpot(id) {
    const ks = slotsFor(YARD_ITEMS[id].spot);
    tryItem(id, ks.find((k) => !Y().slots[k]) || ks[0]);
  }

  // ---- the panel ----
  let tab = 'items';
  let pickFor = null; // a slot waiting for something to go on it
  const list = panel.querySelector('.list');
  const tabsEl = panel.querySelector('.tabs');
  panel.querySelector('.close').onclick = () => close();
  // pictures (James 2026-12-05, a player's report: the yard things had none): a 3D thumbnail of
  // each piece, a swatch of each paving
  const itemPic = (id) => snap(`yard:${id}`, () => { const g = new THREE.Group(); BUILD[id](g); return g; }, id === 'pond' ? { angle: 0.6, tilt: 0.9, pad: 1.1 } : { angle: 0.6, tilt: 0.4, pad: 1.15 });
  const pavePic = (key) => swatchOf(`yard:${key}`, (g, size) => {
    if (key === 'brick') {
      g.fillStyle = '#c98466'; g.fillRect(0, 0, size, size);
      g.fillStyle = '#b06f53';
      const r = size / 6;
      for (let y = 0; y < 6; y++) { g.fillRect(0, y * r, size, 2); for (let k = 0; k < 4; k++) g.fillRect(((k * size) / 3 + (y % 2) * (size / 6)) % size, y * r, 2, r); }
      return;
    }
    const t = texCache[key] || (texCache[key] = paveTexture(key, f));
    g.drawImage(t.image, 0, 0, size, size);
    if (key === 'slate') { g.fillStyle = '#9c968a'; g.fillRect(size * 0.38, 0, size * 0.24, size); g.fillStyle = '#b3ad9f'; for (let k = 0; k < 4; k++) g.fillRect(size * 0.4, k * size / 4 + 3, size * 0.2, size / 4 - 6); }
  });
  function row(title, desc, buttons, pic = null) {
    const li = document.createElement('li');
    li.className = `shop-item${pic !== null ? ' with-thumb' : ''}`;
    li.innerHTML = `${pic !== null ? img(pic) : ''}<div><b>${title}</b><small>${desc}</small></div>`;
    const box = document.createElement('span');
    box.className = 'btns';
    for (const [label, fn, primary, off] of buttons) {
      const b = document.createElement('button');
      b.className = `chip${primary ? ' buy' : ''}`;
      b.textContent = label;
      b.disabled = !!off;
      b.onclick = fn;
      box.appendChild(b);
    }
    li.appendChild(box);
    list.appendChild(li);
  }
  function render() {
    const y = Y();
    tabsEl.innerHTML = [['items', '擺設'], ['pave', '地面'], ['shop', '買新的']].map(([k, n]) => `<button class="chip tab${k === tab ? ' on' : ''}" data-k="${k}">${n}</button>`).join('');
    tabsEl.querySelectorAll('button').forEach((b) => { b.onclick = () => { tab = b.dataset.k; pickFor = null; render(); }; });
    list.innerHTML = '';
    if (tab === 'pave') {
      for (const [k, p] of Object.entries(PAVES)) {
        const have = y.paves.includes(k);
        const using = y.pave === k;
        row(`${using ? '✅ ' : ''}${p.name}`, `${p.desc}${have ? '' : `・${matText(p.cost, p.fish)}`}`, using ? [] : have
          ? [['換上', () => { y.pave = k; save.update({ yard: y }); applyPave(); render(); }, true]]
          : [['試鋪', () => tryPave(k), false], ['買', () => { if (!pay(p.cost, p.fish)) return; y.paves.push(k); y.pave = k; save.update({ yard: y }); applyPave(); game.say(`埕鋪好${p.name}了。`); render(); }, true]], pavePic(k));
      }
      return;
    }
    if (tab === 'shop') {
      for (const [id, it] of Object.entries(YARD_ITEMS)) {
        const n = y.owned[id] || 0;
        row(it.name, `${it.desc}${it.spot === 'arch' ? '（搭在門口的走道上）' : ''}・${matText(it.cost, it.fish)}${n ? `・已有 ${n}` : ''}`, [['試擺', () => trySpot(id), false], ['買', () => {
          if (!pay(it.cost, it.fish)) return;
          y.owned[id] = n + 1;
          save.update({ yard: y });
          game.say(`買了${it.name}，到「擺設」選一個位置放。`);
          render();
        }, true]], itemPic(id));
      }
      return;
    }
    // 擺設: each spot, what's on it, and what could go there
    if (pickFor) {
      const S = SLOTS[pickFor];
      const opts = Object.entries(YARD_ITEMS).filter(([id, it]) => it.spot === S.spot && free(id) > 0);
      row(`放在${NAMES[pickFor]}`, opts.length ? '選一樣：' : `沒有可以放這裡的東西。${S.spot === 'arch' ? '棚架' : '樹、魚池、石燈籠、花台'}在「買新的」買。`, [['返回', () => { pickFor = null; render(); }, false]]);
      for (const [id, it] of opts) row(it.name, it.desc, [['放這裡', () => { y.slots[pickFor] = id; save.update({ yard: y }); showSlot(pickFor); game.say(`${it.name}放好了。`); pickFor = null; render(); }, true]], itemPic(id));
      return;
    }
    for (const [k, S] of Object.entries(SLOTS).sort(([a], [b]) => rank(a) - rank(b))) {
      const id = y.slots[k];
      row(NAMES[k], id ? YARD_ITEMS[id].name : S.spot === 'arch' ? '空著（可以搭棚架）' : '空著', id
        ? [['換', () => { pickFor = k; render(); }, false], ['收起來', () => { delete y.slots[k]; save.update({ yard: y }); clearSlot(k); render(); }, false]]
        : [['放東西', () => { pickFor = k; render(); }, true]], id ? itemPic(id) : '');
    }
  }
  function open() { endTry(); pickFor = null; render(); panel.classList.add('show'); }
  function close() { panel.classList.remove('show'); }

  // the broom against the left wing: where 整理庭院 starts
  const broom = new THREE.Group();
  broom.position.set(sc(-7.6), 0, sc(1.2));
  broom.rotation.z = 0.25;
  root.add(broom);
  add(broom, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), M('#c9a46a'), 0, 1.5, 0);
  const bristle = add(broom, new THREE.ConeGeometry(0.35, 0.8, 8), M('#b89a52'), 0, 0.35, 0);
  bristle.scale.z = 0.4;
  const [bx, bz] = W(sc(-6.6), sc(1.6));
  interactables.push({ name: 'courtyard', x: bx, z: bz, y: 0, r: 2.4, label: '整理庭院', run: open });

  // koi swim, the lantern lights up after dark
  function update(dt, t) {
    // walked off with something still on trial: take it away (nothing was paid)
    if (trial && player && Math.hypot(player.pos.x - bx, player.pos.z - bz) > 45) { endTry(); game.say('試擺的東西收起來了。'); }
    const night = clock ? clock.hour >= 18 || clock.hour < 6 : false;
    for (const s of Object.values(shown)) {
      const u = s.group.userData;
      if (u.koi) for (const k of u.koi) { const a = k.a + t * k.s; k.fish.position.set(Math.cos(a) * k.r * 1.1, 0.3, Math.sin(a) * k.r * 0.85); k.fish.rotation.y = -a; }
      if (u.light) { u.light.intensity = night ? 18 : 0; u.glow.material.emissive.set(night ? '#8a6a30' : '#000000'); }
    }
  }
  return { open, close, update, reload: () => { endTry(); applyAll(); }, slots: SLOTS, tryItem, tryPave, endTry, get trial() { return trial; } };
}
