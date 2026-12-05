import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG, SHOPS, STYLES, FOOD } from './furniture.js';
import { makePerson } from './npc.js';
import { CLOTHES, CAT_WEAR, dressLook, catWear, MANNEQUIN } from './wardrobe.js';
import { buildPerson, freeze } from './lala.js';
import { mulberry } from './city.js';
import { buildCinema, buildGacha } from './mallplus.js';

// Inside 大遠百: walk in through the front doors (an interaction at the building outside), and
// it's a set of its own, far from the city like the flat. One big home-goods floor with a
// counter (專櫃) per kind of thing: 家具館, 布織寢具, 燈飾, 綠植花藝, 家飾雜貨, 寵物用品,
// 地板牆紙. Each counter shows some of its goods on little stands, has a clerk, and opens its
// own shop list. A few shoppers wander about and notice the cat.

export const MALL = new THREE.Vector3(-12000, 0, 0);
// 2F (James 2026-12-04): clothing (美式 / 日式 / 台式), shoes, the cat's own shop, and the 日式 /
// 歐式 decor lines. Up the escalator in the front-right corner of 1F.
export const MALL2 = new THREE.Vector3(-12000, 0, 400);
const W = 150; // x
const D = 96; // z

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

const COUNTERS_2F = [
  { key: 'fashionUs', name: '美式服飾', color: '#2c3a58', floor: '#e4e8f0', x: -52, z: -26, clothes: 'us' },
  { key: 'fashionJp', name: '日式服飾', color: '#8a7a5a', floor: '#f1ece0', x: -17.5, z: -26, clothes: 'jp' },
  { key: 'fashionTw', name: '台式服飾', color: '#c0504d', floor: '#f6e2dc', x: 17.5, z: -26, clothes: 'tw' },
  { key: 'shoes', name: '鞋店', color: '#3b3e46', floor: '#e8e6e0', x: 52, z: -26, clothes: 'shoes' },
  // (James 2026-12-05 「面部裝飾先做一個眼鏡店到大遠百」: this row is four across now, like the back
  // row, so 慢慢眼鏡行 fits beside the cat's shop)
  { key: 'catWear', name: '小咪的衣櫥', color: '#e8945a', floor: '#f8e6d8', x: -52, z: 14, clothes: 'cat' },
  { key: 'glasses', name: '慢慢眼鏡行', color: '#3f6f73', floor: '#e2eeee', x: -17.5, z: 14, clothes: 'glasses' },
  { key: 'wafu', name: '和風生活館', color: '#6e4628', floor: '#efe6d2', x: 17.5, z: 14 },
  { key: 'euro', name: '歐風精品館', color: '#7a1f2e', floor: '#f4ecea', x: 52, z: 14 },
  // (James 2026-12-04) front row: the cinema and the gacha machines (see mallplus.js)
  { key: 'cinema', name: '慢慢影城', color: '#3b2f5a', floor: '#e4e0ee', x: -34, z: 36, special: 'cinema', till: '慢慢影城：和拉拉看電影' },
  { key: 'gacha', name: '扭蛋區', color: '#e85a8a', floor: '#f8e4ec', x: 22, z: 36, special: 'gacha', till: '扭蛋區：轉一次' },
];
const COUNTERS = [
  { key: 'furniture', name: '家具館', color: '#8a6a4a', floor: '#e7dccb', x: -52, z: -26 },
  { key: 'textile', name: '布織寢具', color: '#c27a8a', floor: '#f1e2e2', x: -17.5, z: -26 },
  { key: 'light', name: '燈飾', color: '#d9a441', floor: '#f6ecd2', x: 17.5, z: -26 },
  { key: 'green', name: '綠植花藝', color: '#5f9a58', floor: '#e2eedb', x: 52, z: -26 },
  { key: 'deco', name: '家飾雜貨', color: '#5b7fa6', floor: '#dfe7f0', x: -42, z: 14 },
  { key: 'pet', name: '寵物用品', color: '#e8945a', floor: '#f6e4d6', x: 0, z: 14 },
  { key: 'floorwall', name: '地板牆紙', color: '#7a6fa6', floor: '#e6e2f0', x: 42, z: 14 },
  // (James 2026-12-04) front-left, by the doors: open from the sides
  { key: 'kitchen', name: '廚具設備行', color: '#4f6d7a', floor: '#e3e9ec', x: -52, z: 36 },
  // (James 2026-12-04) more front-row counters either side of the doors
  { key: 'appliance', name: '家電館', color: '#3d5a78', floor: '#e1e8ef', x: -18, z: 36 },
  { key: 'scent', name: '美妝香氛', color: '#b77a9a', floor: '#f6e8ef', x: 24, z: 36 },
];

// 延後蓋遠處建築 (James 2026-12-05「讀取加速三個都做」): the 大遠百 floors stand far off the map and
// only matter once 小咪 goes in, so the game starts without them: they're built a few seconds after
// the start (or at once, the moment 小咪 is inside, e.g. a save made in the mall). Until then the
// floor answers where it is, its doors and escalator, and nothing else.
export function createMall(scene, opts) {
  const up = opts.floor === '2F';
  const X = up ? MALL2.x : MALL.x;
  const Z = up ? MALL2.z : MALL.z;
  const EX = 63;
  const EZ = 34;
  let real = null;
  let soon = false;
  setTimeout(() => { soon = true; }, 3000);
  const inside = (p) => Math.abs(p.x - X) < W && Math.abs(p.z - Z) < D;
  const api = {
    colliders: [],
    inside,
    entrance: { pos: new THREE.Vector3(X, 0, Z + D / 2 - 5), heading: Math.PI },
    escalator: { pos: new THREE.Vector3(X + EX - 5, 0, Z + EZ + 5), heading: Math.PI },
    solids: () => (real ? real.solids() : []),
    get built() { return !!real; },
    build() {
      if (real) return;
      real = buildMall(scene, opts);
      api.colliders.push(...real.colliders);
      opts.onBuilt?.(real);
    },
    update(dt, p) {
      if (!real && (soon || (p && inside(p)))) api.build();
      real?.update(dt, p);
    },
  };
  return api;
}

function buildMall(scene, { world, bubbles, game, floor: level = '1F' }) {
  const root = new THREE.Group();
  scene.add(root);
  const up = level === '2F';
  const X = up ? MALL2.x : MALL.x;
  const Z = up ? MALL2.z : MALL.z;
  const counters = up ? COUNTERS_2F : COUNTERS;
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
  const big = new THREE.Mesh(new THREE.PlaneGeometry(30, 6), new THREE.MeshBasicMaterial({ map: signTex(up ? '大遠百 2F 服飾・精品' : '大遠百 生活家居樓層', up ? '#5b3a7a' : '#b8473a') }));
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

  // ---- the counters: walk in, walk up to a piece, look at it, buy it ----
  const interactables = [];
  function priceTag(text, x, y, z) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,253,248,0.95)';
    g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#2b2d33';
    g.lineWidth = 3;
    g.strokeRect(2, 2, 252, 60);
    g.fillStyle = '#2b2d33';
    g.font = 'bold 28px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 34);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
    sp.scale.set(4.4, 1.1, 1);
    sp.position.set(x, y, z);
    root.add(sp);
    return sp;
  }
  // stand in front of a piece to look at it (the nearest one wins)
  function look(kind, key, label, x, z, r = 2.6) {
    interactables.push({ name: 'goods', label: `看看${label}`, x, z, y: 0, r, run: (g) => g.inspect(kind, key) });
  }
  function heightOf(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    return box.max.y - box.min.y;
  }
  // little food packets for the pet counter's shelf
  function foodModel(key) {
    const g = new THREE.Group();
    const col = { kibble: '#d9a441', can: '#c0504d', treat: '#c27ab0' }[key];
    for (let i = 0; i < 3; i++) {
      const m = key === 'can'
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 12), toon(col))
        : new THREE.Mesh(new THREE.BoxGeometry(0.9, key === 'kibble' ? 1.3 : 0.5, 0.5), toon(col));
      m.position.set(-1 + i, key === 'kibble' ? 0.65 : 0.3, 0);
      m.castShadow = true;
      g.add(m);
    }
    return g;
  }

  for (const c of counters) {
    const bw = 30;
    const bd = 22;
    const cx = c.x;
    const cz = c.z;
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: c.floor }));
    tile.position.set(X + cx, 0.01, Z + cz);
    root.add(tile);
    // back panel with the counter's name; the till on the right with a clerk behind it
    solidBox(cx, cz - bd / 2 + 0.3, bw, 0.6, 8, toon('#f6f3ec'), { occluder: true });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.4), new THREE.MeshBasicMaterial({ map: signTex(c.name, c.color) }));
    sign.position.set(X + cx, 6.6, Z + cz - bd / 2 + 0.65);
    root.add(sign);
    solidBox(cx + 10.5, cz - 6.5, 5, 1.6, 2.4, toon(c.color));
    const clerk = makePerson(rand, false);
    clerk.group.position.set(X + cx + 10.5, 0, Z + cz - 8.6);
    root.add(clerk.group);
    // the till: the whole list, with pictures
    interactables.push({ name: 'till', label: c.till || `${c.name}：看全部商品`, x: X + cx + 10.5, z: Z + cz - 4.3, y: 0, r: 2.4, run: (g) => (c.special ? g.special?.(c.special) : g.openShop(c.key)) });
    if (c.special) {
      // the cinema's screen and seats / the gacha machines (James 2026-12-04)
      (c.special === 'cinema' ? buildCinema : buildGacha)(root, X + cx - 2, Z + cz);
      if (c.special === 'gacha') interactables.push({ name: 'till', label: c.till, x: X + cx - 2, z: Z + cz - 3, y: 0, r: 3.2, run: (g) => g.special?.('gacha') });
      continue;
    }
    const SLOTS = [[-12, -1.5], [-6, -1.5], [0, -1.5], [6, -1.5], [12, -0.5], [-12, 6.5], [-6, 6.5], [0, 6.5], [6, 6.5], [12, 6.5]];
    let slot = 0;
    const place = (obj, w, d, kind, key, label, tag) => {
      if (slot >= SLOTS.length) return;
      const [sx, sz] = SLOTS[slot++];
      solidBox(cx + sx, cz + sz, 5.6, 5.0, 0.4, toon('#ffffff'));
      const k = Math.min(1, 5.0 / Math.max(w, d));
      obj.scale.setScalar(k);
      obj.position.set(X + cx + sx, 0.4, Z + cz + sz);
      obj.rotation.y = 0.3;
      obj.traverse((o) => { if (o.isLight) o.intensity = 0; });
      root.add(obj);
      colliders.push({ min: new THREE.Vector3(X + cx + sx - 2.8, 0, Z + cz + sz - 2.5), max: new THREE.Vector3(X + cx + sx + 2.8, 2.2, Z + cz + sz + 2.5), enabled: true });
      priceTag(tag, X + cx + sx, Math.min(9, 0.4 + heightOf(obj) + 1.2), Z + cz + sz);
      look(kind, key, label, X + cx + sx, Z + cz + sz + 3.4);
    };

    // the cat's things on little grey heads on stands
    const catStands = (pick) => {
      for (const [id, it] of Object.entries(CAT_WEAR).filter(([, c]) => !c.gift && pick(c))) {
        const g = new THREE.Group();
        const head = new THREE.Group();
        head.position.y = 1.6;
        g.add(head);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), toon('#d8d4cc'));
        ball.scale.set(0.56, 0.47, 0.46);
        head.add(ball);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.2, 8), toon('#3b3e46'));
        stem.position.y = 0.6;
        g.add(stem);
        catWear(head).set({ [it.slot]: id });
        g.scale.setScalar(1.6);
        place(g, 1.5, 1.5, 'clothes', id, it.name, `${it.name} ${it.price}條`);
      }
    };
    if (c.clothes === 'cat') catStands((w) => w.slot !== 'face'); // (her eyewear stands are at 慢慢眼鏡行; the till here still sells them)
    else if (c.clothes) {
      // mannequins wearing one piece each
      const items = Object.entries(CLOTHES).filter(([, it]) => (it.shop || it.style) === c.clothes);
      for (const [id, it] of items) {
        const L = buildPerson(dressLook(MANNEQUIN, { [it.slot]: id }));
        L.eyes.forEach((e) => { e.visible = false; });
        L.mouth.visible = false;
        // (James 2026-12-05 建模: it never moves, so it is baked to two or three meshes; a jointed
        // one was about twenty draw calls, and there are 37 on this floor)
        place(freeze(L.group), 2.5, 2.5, 'clothes', id, it.name, `${it.name} ${it.price}條`);
      }
      // 慢慢眼鏡行: the cat's sizes too (the same ones as in her own shop)
      if (c.clothes === 'glasses') catStands((w) => w.slot === 'face');
    } else if (c.key === 'floorwall') {
      // floor samples laid on stands, wallpaper samples standing up
      for (const [key, st] of Object.entries(STYLES.floor)) {
        if (!st.sold) continue;
        const g = new THREE.Group();
        const col = { wood: '#d8b48a', tatami: '#c9c98a', cement: '#b9b8b4', check: '#2f3036' }[key];
        const m = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 3.8), toon(col));
        m.position.y = 0.1;
        g.add(m);
        place(g, 4.6, 3.8, 'floor', key, st.name, `${st.name} ${st.price}條`);
      }
      for (const [key, st] of Object.entries(STYLES.wall)) {
        if (!st.sold) continue;
        const g = new THREE.Group();
        const col = { milktea: '#e3cdb0', mint: '#cfe3d6', mist: '#c9d6e3', brick: '#b8614a', woodpanel: '#cfa97d' }[key];
        const m = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.4, 0.3), toon(col));
        m.position.y = 2.2;
        m.castShadow = true;
        g.add(m);
        place(g, 3.6, 0.3, 'wall', key, st.name, `${st.name} ${st.price}條`);
      }
    } else {
      const goods = Object.entries(CATALOG).filter(([, it]) => (it.sold || []).includes(c.key));
      // wall pieces hang on the back panel, left of the till
      let wx = -11;
      for (const [id, it] of goods.filter(([, it2]) => it2.wall)) {
        const g = new THREE.Group();
        it.build(g);
        g.position.set(X + cx + wx, it.wallY, Z + cz - bd / 2 + 0.6);
        root.add(g);
        priceTag(`${it.name} ${it.price}條`, X + cx + wx, it.wallY + 2.2, Z + cz - bd / 2 + 1.2);
        look('item', id, it.name, X + cx + wx, Z + cz - bd / 2 + 3.2, 2.4);
        wx += 6;
      }
      for (const [id, it] of goods.filter(([, it2]) => !it2.wall)) {
        const g = new THREE.Group();
        it.build(g);
        place(g, it.w, it.d, 'item', id, it.name, `${it.name} ${it.price}條`);
      }
      // the pet counter also has a food shelf
      if (c.key === 'pet') {
        for (const [key, f] of Object.entries(FOOD)) {
          if (!f.sold.includes('pet')) continue;
          place(foodModel(key), 3.4, 1, 'food', key, f.name, `${f.name} ${f.price}條`);
        }
      }
    }
  }
  if (!up) {
    interactables.push({
      name: 'mallExit', label: '離開大遠百', x: X, z: Z + D / 2 - 3, y: 0, r: 6,
      run: (g) => g.travel('mallOut', '外面好熱。'),
    });
  }
  // the escalator, front-right corner: up to 2F / down to 1F
  const EX = 63;
  const EZ = 34;
  {
    const steel = toon('#b9bcc2');
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(4, 0.6, 14), toon('#9a9ea6'));
    ramp.position.set(X + EX, up ? 3 : 3, Z + EZ - 4);
    ramp.rotation.x = up ? 0.42 : -0.42;
    root.add(ramp);
    for (const sx of [-2.1, 2.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 14.5), steel);
      rail.position.set(X + EX + sx, up ? 3.9 : 3.9, Z + EZ - 4);
      rail.rotation.x = ramp.rotation.x;
      root.add(rail);
    }
    colliders.push({ min: new THREE.Vector3(X + EX - 2.4, 0, Z + EZ - 11), max: new THREE.Vector3(X + EX + 2.4, 8, Z + EZ + 1.2), enabled: true });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.4), new THREE.MeshBasicMaterial({ map: signTex(up ? '⬇ 往 1F' : '⬆ 往 2F 服飾', '#2b2d33') }));
    sg.position.set(X + EX, 8.4, Z + EZ + 1.3);
    root.add(sg);
    interactables.push({
      name: 'escalator', label: up ? '搭手扶梯下 1F' : '搭手扶梯上 2F（服飾・精品）', x: X + EX, z: Z + EZ + 3.2, y: 0, r: 3.4,
      run: (g) => g.travel(up ? 'mall1Esc' : 'mall2In', up ? '回到 1F 家居樓層。' : '2F 是衣服跟精品，好多漂亮的東西。'),
    });
  }
  world.interactables.push(...interactables);
  world.zones.push({ name: up ? 'mall2F' : 'mallInside', x0: X - W / 2, x1: X + W / 2, z0: Z - D / 2, z1: Z + D / 2, line: up ? '2F 有衣服、鞋子，還有給貓的衣櫥！' : '大遠百裡面冷氣好強。家居樓層的專櫃好多。', seen: false });

  // ---- shoppers (James 2026-12-04: real bodies): they walk the aisles on a grid path round the
  // stands and counters, give way to each other and to the cat, and the cat bumps into them ----
  const GC = 1.5;
  const GX = Math.ceil(W / GC);
  const GZ = Math.ceil(D / GC);
  const occ = new Uint8Array(GX * GZ);
  for (let j = 0; j < GZ; j++) {
    for (let i = 0; i < GX; i++) {
      const x = X - W / 2 + (i + 0.5) * GC;
      const z = Z - D / 2 + (j + 0.5) * GC;
      const pad = 0.9;
      if (i < 1 || j < 1 || i >= GX - 1 || j >= GZ - 1 || colliders.some((c) => c.min.y < 2 && x > c.min.x - pad && x < c.max.x + pad && z > c.min.z - pad && z < c.max.z + pad)) occ[j * GX + i] = 1;
    }
  }
  const cellOf = (x, z) => [Math.floor((x - (X - W / 2)) / GC), Math.floor((z - (Z - D / 2)) / GC)];
  const freeCell = () => { for (let k = 0; k < 200; k++) { const i = Math.floor(rand() * GX); const j = Math.floor(rand() * GZ); if (!occ[j * GX + i]) return [i, j]; } return null; };
  function gridPath(fx, fz, ti, tj) {
    let [si, sj] = cellOf(fx, fz);
    si = Math.max(0, Math.min(GX - 1, si));
    sj = Math.max(0, Math.min(GZ - 1, sj));
    const prev = new Int32Array(GX * GZ).fill(-2);
    const q = [sj * GX + si];
    prev[q[0]] = -1;
    const goal = tj * GX + ti;
    for (let h = 0; h < q.length; h++) {
      const k = q[h];
      if (k === goal) break;
      const i = k % GX;
      const j = (k / GX) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= GX || nj >= GZ) continue;
        const nk = nj * GX + ni;
        if (prev[nk] !== -2 || occ[nk]) continue;
        if (di && dj && (occ[j * GX + ni] || occ[nj * GX + i])) continue;
        prev[nk] = k;
        q.push(nk);
      }
    }
    if (prev[goal] === -2) return null;
    const out = [];
    for (let k = goal; k >= 0; k = prev[k]) out.push([X - W / 2 + ((k % GX) + 0.5) * GC, Z - D / 2 + (((k / GX) | 0) + 0.5) * GC]);
    return out.reverse().filter((_, n, arr) => n % 2 === 0 || n === arr.length - 1);
  }
  const shoppers = [];
  for (let i = 0; i < 9; i++) {
    const p = makePerson(rand, false);
    const c0 = freeCell() || [GX / 2, GZ - 4];
    const s = { ...p, x: X - W / 2 + (c0[0] + 0.5) * GC, z: Z - D / 2 + (c0[1] + 0.5) * GC, path: null, wait: rand() * 3, phase: rand() * 6, cool: 0, heading: 0, solid: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 4, z: 0 }, enabled: true, ped: true } };
    root.add(p.group);
    shoppers.push(s);
  }
  const LINES = up ? ['貓咪也來買衣服？', '牠在看那頂小皇冠耶！', '好可愛，要幫牠戴帽子嗎？', '欸，牠好像在幫家人挑衣服。', '（偷拍）'] : ['貓咪也來逛家具？', '牠在看沙發耶！', '好可愛，是誰家的？', '欸，牠好像真的在比價。', '（偷拍）'];
  function update(dt, cat) {
    if (Math.abs(cat.x - X) > W) return; // only when the cat is here
    for (const s of shoppers) {
      s.cool -= dt;
      let moving = false;
      if (s.wait > 0) s.wait -= dt;
      else if (!s.path || !s.path.length) {
        // somewhere new to browse
        const t = freeCell();
        s.path = t ? gridPath(s.x, s.z, t[0], t[1]) : null;
        if (!s.path) s.wait = 1;
      } else {
        const [tx, tz] = s.path[0];
        const dx = tx - s.x;
        const dz = tz - s.z;
        const L = Math.hypot(dx, dz);
        if (L < 0.3) {
          s.path.shift();
          if (!s.path.length) s.wait = 2 + rand() * 5;
        } else {
          const ux = dx / L;
          const uz = dz / L;
          const nx = s.x + ux * 1.1;
          const nz = s.z + uz * 1.1;
          const inWay = (ox, oz) => Math.hypot(ox - nx, oz - nz) < 1.0 && Math.hypot(ox - s.x, oz - s.z) > 0.3;
          const blocked = inWay(cat.x, cat.z) || shoppers.some((o) => o !== s && inWay(o.x, o.z));
          if (blocked) {
            s.blockT = (s.blockT || 0) + dt;
            if (s.blockT > 2.5) { s.path = null; s.blockT = 0; s.wait = 0.5; } // go somewhere else instead
          } else {
            s.blockT = 0;
            s.x += ux * 2.2 * dt;
            s.z += uz * 2.2 * dt;
            moving = true;
          }
          s.heading = Math.atan2(dx, dz);
        }
      }
      if (moving) s.phase += dt * 7;
      Object.assign(s.solid.min, { x: s.x - 0.7, z: s.z - 0.7 });
      Object.assign(s.solid.max, { x: s.x + 0.7, z: s.z + 0.7 });
      const near = Math.hypot(cat.x - s.x, cat.z - s.z);
      if (near < 7 && s.cool <= 0 && rand() < dt) {
        s.cool = 30;
        s.wait = 2.5;
        s.heading = Math.atan2(cat.x - s.x, cat.z - s.z);
        bubbles.show(s, LINES[Math.floor(rand() * LINES.length)], s.height + 0.6, 2.5);
      }
      const sw = moving ? Math.sin(s.phase) * 0.5 : 0;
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
    solids: () => shoppers.map((q) => q.solid),
    inside: (p) => Math.abs(p.x - X) < W && Math.abs(p.z - Z) < D,
    entrance: { pos: new THREE.Vector3(X, 0, Z + D / 2 - 5), heading: Math.PI },
    escalator: { pos: new THREE.Vector3(X + EX - 5, 0, Z + EZ + 5), heading: Math.PI },
  };
}
