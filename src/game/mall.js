import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG, SHOPS, STYLES } from './furniture.js';
import { makePerson } from './npc.js';
import { mulberry } from './city.js';

// Inside 大遠百: walk in through the front doors (an interaction at the building outside), and
// it's a set of its own, far from the city like the flat. One big home-goods floor with a
// counter (專櫃) per kind of thing: 家具館, 布織寢具, 燈飾, 綠植花藝, 家飾雜貨, 寵物用品,
// 地板牆紙. Each counter shows some of its goods on little stands, has a clerk, and opens its
// own shop list. A few shoppers wander about and notice the cat.

export const MALL = new THREE.Vector3(-12000, 0, 0);
const W = 140; // x
const D = 90; // z

function signTex(text, bg, fg = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 320, 64);
  g.fillStyle = fg;
  g.font = 'bold 34px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 160, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const COUNTERS = [
  { key: 'furniture', name: '家具館', color: '#8a6a4a', floor: '#e7dccb', x: -48, z: -26 },
  { key: 'textile', name: '布織寢具', color: '#c27a8a', floor: '#f1e2e2', x: -16, z: -26 },
  { key: 'light', name: '燈飾', color: '#d9a441', floor: '#f6ecd2', x: 16, z: -26 },
  { key: 'green', name: '綠植花藝', color: '#5f9a58', floor: '#e2eedb', x: 48, z: -26 },
  { key: 'deco', name: '家飾雜貨', color: '#5b7fa6', floor: '#dfe7f0', x: -40, z: 12 },
  { key: 'pet', name: '寵物用品', color: '#e8945a', floor: '#f6e4d6', x: 0, z: 12 },
  { key: 'floorwall', name: '地板牆紙', color: '#7a6fa6', floor: '#e6e2f0', x: 40, z: 12 },
];

export function createMall(scene, { world, bubbles, game }) {
  const root = new THREE.Group();
  scene.add(root);
  const X = MALL.x;
  const Z = MALL.z;
  const rand = mulberry(77);
  const colliders = []; // also added to the city's collision grid by the caller

  // ---- floor, walls ----
  const fc = document.createElement('canvas');
  fc.width = fc.height = 32;
  const fg = fc.getContext('2d');
  fg.fillStyle = '#f3f1ec';
  fg.fillRect(0, 0, 32, 32);
  fg.fillStyle = '#e3e0d8';
  fg.fillRect(0, 0, 32, 1);
  fg.fillRect(0, 0, 1, 32);
  const ft = new THREE.CanvasTexture(fc);
  ft.colorSpace = THREE.SRGBColorSpace;
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(W / 4, D / 4);
  ft.magFilter = THREE.NearestFilter;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: ft }));
  floor.position.set(X, 0.001, Z);
  floor.receiveShadow = true;
  root.add(floor);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, D * 3).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9d4ca' }));
  outside.position.set(X, -0.05, Z);
  root.add(outside);

  const wallMat = new THREE.MeshLambertMaterial({ color: '#ece6da' });
  function solidBox(x, z, w, d, h, mat, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(X + x, (opts.y || 0) + h / 2, Z + z);
    m.castShadow = opts.shadow !== false;
    m.receiveShadow = true;
    root.add(m);
    const col = {
      min: new THREE.Vector3(X + x - w / 2, opts.y || 0, Z + z - d / 2),
      max: new THREE.Vector3(X + x + w / 2, (opts.y || 0) + h, Z + z + d / 2),
      enabled: true, occluder: !!opts.occluder, mesh: m,
    };
    if (opts.solid !== false) { world.colliders.push(col); colliders.push(col); }
    return m;
  }
  solidBox(0, -D / 2 - 0.5, W + 2, 1, 12, wallMat, { occluder: true });
  solidBox(-W / 2 - 0.5, 0, 1, D + 2, 12, wallMat, { occluder: true });
  solidBox(W / 2 + 0.5, 0, 1, D + 2, 12, wallMat, { occluder: true });
  // front wall with the glass doors in the middle
  solidBox(-W / 4 - 5, D / 2 + 0.5, W / 2 - 10, 1, 12, wallMat, { occluder: true });
  solidBox(W / 4 + 5, D / 2 + 0.5, W / 2 - 10, 1, 12, wallMat, { occluder: true });
  solidBox(0, D / 2 + 0.5, 20, 0.4, 7, new THREE.MeshLambertMaterial({ color: '#bcd8e6', transparent: true, opacity: 0.35 }), { solid: false, shadow: false });
  colliders.push({ min: new THREE.Vector3(X - 10, 0, Z + D / 2 + 1), max: new THREE.Vector3(X + 10, 12, Z + D / 2 + 2), enabled: true });

  // big sign over the atrium
  const big = new THREE.Mesh(new THREE.PlaneGeometry(30, 6), new THREE.MeshBasicMaterial({ map: signTex('大遠百 生活家居樓層', '#b8473a') }));
  big.position.set(X, 10, Z - D / 2 + 0.2);
  root.add(big);
  // atrium planter
  solidBox(0, -6, 10, 10, 1.2, toon('#d6cfc2'));
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + rand(), 0), toon('#6f9a55'));
    t.position.set(X + (rand() - 0.5) * 6, 2.6 + rand(), Z - 6 + (rand() - 0.5) * 6);
    t.castShadow = true;
    root.add(t);
  }

  // ---- the counters ----
  const interactables = [];
  for (const c of COUNTERS) {
    const bw = 26;
    const bd = 18;
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: c.floor }));
    tile.position.set(X + c.x, 0.01, Z + c.z);
    root.add(tile);
    // back panel with the counter's name
    solidBox(c.x, c.z - bd / 2 + 0.3, bw, 0.6, 7, toon('#f6f3ec'));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.4), new THREE.MeshBasicMaterial({ map: signTex(c.name, c.color) }));
    sign.position.set(X + c.x, 5.6, Z + c.z - bd / 2 + 0.65);
    root.add(sign);
    // the till, a clerk behind it
    solidBox(c.x + bw / 2 - 4, c.z - bd / 2 + 4, 5, 1.6, 2.4, toon(c.color));
    const clerk = makePerson(rand, false);
    clerk.group.position.set(X + c.x + bw / 2 - 4, 0, Z + c.z - bd / 2 + 2);
    root.add(clerk.group);
    // a few of its goods on display stands
    const goods = c.key === 'floorwall'
      ? []
      : Object.entries(CATALOG).filter(([, it]) => (it.sold || []).includes(c.key) && !it.wall).slice(0, 3);
    goods.forEach(([id], i) => {
      const sx = c.x - bw / 2 + 5 + i * 7;
      const sz = c.z + 1.5;
      solidBox(sx, sz, 5.6, 4.4, 0.4, toon('#ffffff'));
      const g = new THREE.Group();
      CATALOG[id].build(g);
      const size = Math.max(CATALOG[id].w, CATALOG[id].d);
      const k = Math.min(1, 4.4 / size);
      g.scale.setScalar(k);
      g.position.set(X + sx, 0.4, Z + sz);
      g.rotation.y = 0.35;
      g.traverse((o) => { if (o.isLight) o.intensity = 0; });
      root.add(g);
      colliders.push({ min: new THREE.Vector3(X + sx - 2.8, 0, Z + sz - 2.2), max: new THREE.Vector3(X + sx + 2.8, 2.5, Z + sz + 2.2), enabled: true });
    });
    if (c.key === 'floorwall') {
      // sample boards for floors and wallpaper
      const samples = [...Object.keys(STYLES.floor), ...Object.keys(STYLES.wall)].slice(1, 9);
      samples.forEach((k, i) => {
        const col = ['#d8b48a', '#c9c98a', '#b9b8b4', '#2f3036', '#e3cdb0', '#cfe3d6', '#c9d6e3', '#b8614a'][i] || '#ccc';
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4, 0.3), toon(col));
        panel.position.set(X + c.x - bw / 2 + 3 + i * 2.8, 2, Z + c.z - bd / 2 + 1.2);
        panel.castShadow = true;
        root.add(panel);
      });
    }
    // walking onto the counter's floor offers its shop
    interactables.push({
      name: 'counter', label: `逛${c.name}`, x: X + c.x, z: Z + c.z, y: 0,
      rect: [X + c.x - bw / 2, X + c.x + bw / 2, Z + c.z - bd / 2, Z + c.z + bd / 2],
      run: (g) => g.openShop(c.key),
    });
  }
  interactables.push({
    name: 'mallExit', label: '離開大遠百', x: X, z: Z + D / 2 - 3, y: 0, r: 6,
    run: (g) => g.travel('mallOut', '外面好熱。'),
  });
  world.interactables.push(...interactables);
  world.zones.push({ name: 'mallInside', x0: X - W / 2, x1: X + W / 2, z0: Z - D / 2, z1: Z + D / 2, line: '大遠百裡面冷氣好強。家居樓層的專櫃好多。', seen: false });

  // ---- shoppers ----
  const shoppers = [];
  for (let i = 0; i < 9; i++) {
    const p = makePerson(rand, false);
    const s = { ...p, x: X + (rand() - 0.5) * (W - 20), z: Z + (rand() - 0.5) * (D - 20), tx: 0, tz: 0, wait: 0, phase: rand() * 6, cool: 0, heading: 0 };
    s.tx = s.x;
    s.tz = s.z;
    root.add(p.group);
    shoppers.push(s);
  }
  const LINES = ['貓咪也來逛家具？', '牠在看沙發耶！', '好可愛，是誰家的？', '欸，牠好像真的在比價。', '（偷拍）'];
  function update(dt, cat) {
    if (Math.abs(cat.x - X) > W) return; // only when the cat is here
    for (const s of shoppers) {
      s.cool -= dt;
      const dx = s.tx - s.x;
      const dz = s.tz - s.z;
      const L = Math.hypot(dx, dz);
      if (s.wait > 0) s.wait -= dt;
      else if (L < 0.5) {
        s.wait = 1 + rand() * 4;
        s.tx = X + (rand() - 0.5) * (W - 20);
        s.tz = Z + (rand() - 0.5) * (D - 20);
      } else {
        s.x += (dx / L) * 2.2 * dt;
        s.z += (dz / L) * 2.2 * dt;
        s.heading = Math.atan2(dx, dz);
        s.phase += dt * 7;
      }
      const near = Math.hypot(cat.x - s.x, cat.z - s.z);
      if (near < 7 && s.cool <= 0 && rand() < dt) {
        s.cool = 30;
        s.wait = 2.5;
        s.heading = Math.atan2(cat.x - s.x, cat.z - s.z);
        bubbles.show(s, LINES[Math.floor(rand() * LINES.length)], s.height + 0.6, 2.5);
      }
      const sw = s.wait > 0 ? 0 : Math.sin(s.phase) * 0.5;
      s.legs[0].rotation.x = sw;
      s.legs[1].rotation.x = -sw;
      s.group.position.set(s.x, 0, s.z);
      s.group.rotation.y = s.heading;
    }
  }
  void game;
  void SHOPS;

  return {
    update, colliders,
    inside: (p) => Math.abs(p.x - X) < W && Math.abs(p.z - Z) < D,
    entrance: { pos: new THREE.Vector3(X, 0, Z + D / 2 - 5), heading: Math.PI },
  };
}
