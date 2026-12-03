import * as THREE from 'three';
import { toon } from '../parts.js';

// Things 林慢慢 can buy with 小魚乾 and put in the flat. Each item knows its price, which shop
// sells it, its footprint (w along x, d along z, before rotation), how to build its model, the
// solid boxes the cat collides with / jumps onto (local coordinates, item centred on 0,0), and
// what the cat does with it.
//
// Toy scale: the cat is ~1.75 tall; the bed top is 3.3; a jump reaches ~3.4.

const M = (c) => toon(c);
function add(g, geo, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export const CATALOG = {
  box: {
    name: '紙箱窩', price: 5, shop: 'shop', w: 2.6, d: 2.2, desc: '貓的第一個家，永遠的最愛。',
    build(g) {
      const c = M('#c49a6c');
      add(g, B(2.6, 0.15, 2.2), c, 0, 0.08, 0);
      add(g, B(2.6, 1.3, 0.15), c, 0, 0.65, 1.02);
      add(g, B(2.6, 1.3, 0.15), c, 0, 0.65, -1.02);
      add(g, B(0.15, 1.3, 2.2), c, 1.22, 0.65, 0);
      add(g, B(0.15, 1.3, 2.2), c, -1.22, 0.65, 0);
      add(g, B(2.62, 0.08, 0.4), M('#b3895c'), 0, 1.32, 0.9, 0);
    },
    solids: [],
    use: { label: '鑽進紙箱', y: 0.15, action: 'loaf', mood: 'asleep', line: '紙箱是世界上最高級的床。', hop: true },
  },
  scratcher: {
    name: '貓抓板', price: 8, shop: 'shop', w: 3.2, d: 1.3, desc: '瓦楞紙做的，磨爪子專用。',
    build(g) {
      add(g, B(3.2, 0.4, 1.3), M('#d9b88a'), 0, 0.2, 0);
      for (let i = -5; i <= 5; i++) add(g, B(0.06, 0.02, 1.25), M('#b89566'), i * 0.28, 0.41, 0);
    },
    solids: [],
    use: { label: '磨爪子', y: 0.4, action: 'stretch', mood: 'smile', line: '抓抓抓，指甲磨好了。' },
  },
  cushion: {
    name: '抱枕', price: 6, shop: 'shop', w: 1.8, d: 1.8, desc: '軟軟的，坐上去會陷下去。',
    build(g) {
      const m = add(g, new THREE.SphereGeometry(1, 14, 8), M('#e9a7a0'), 0, 0.3, 0);
      m.scale.set(0.95, 0.35, 0.95);
    },
    solids: [],
    use: { label: '坐抱枕', y: 0.5, action: 'sit', mood: 'smile', line: '這個高度剛剛好。' },
  },
  rug: {
    name: '圓地毯', price: 12, shop: 'shop', w: 5.2, d: 5.2, flat: true, desc: '米色圓地毯，冬天不冰腳。',
    build(g) {
      add(g, new THREE.CylinderGeometry(2.6, 2.6, 0.06, 28), M('#e3d2b4'), 0, 0.03, 0);
      add(g, new THREE.CylinderGeometry(1.9, 1.9, 0.07, 28), M('#d6c19c'), 0, 0.035, 0);
    },
    solids: [],
    use: null,
  },
  plant: {
    name: '盆栽', price: 10, shop: 'shop', w: 1.4, d: 1.4, desc: '龜背芋，葉子很大片。（不能咬）',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.6, 0.48, 1.1, 10), M('#d9d4ca'), 0, 0.55, 0);
      const leaf = M('#5f9a58');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const l = add(g, new THREE.SphereGeometry(0.7, 8, 6), leaf, Math.cos(a) * 0.55, 1.9 + (i % 2) * 0.6, Math.sin(a) * 0.55);
        l.scale.set(1, 0.25, 0.7);
        l.rotation.set(0.3, -a, 0.2);
      }
    },
    solids: [[-0.6, 0.6, -0.6, 0.6, 0, 1.1]],
    use: { label: '聞葉子', y: 0, action: 'sit', mood: 'curious', line: '葉子聞起來……像外面。', near: 1.4 },
  },
  ball: {
    name: '毛線球', price: 3, shop: 'shop', w: 0.9, d: 0.9, desc: '一滾就停不下來。',
    build(g) {
      add(g, new THREE.SphereGeometry(0.45, 12, 8), M('#c27ab0'), 0, 0.45, 0);
    },
    solids: [],
    use: { label: '玩毛線球', y: 0, action: 'stretch', mood: 'smile', line: '滾來滾去！（玩了十分鐘）', near: 1.2 },
  },
  lamp: {
    name: '落地燈', price: 15, shop: 'mall', w: 1.4, d: 1.4, desc: '暖黃色的燈，晚上回家看得到。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.6, 0.6, 0.12, 12), M('#3b3e46'), 0, 0.06, 0);
      add(g, new THREE.CylinderGeometry(0.07, 0.07, 4.4, 6), M('#3b3e46'), 0, 2.3, 0);
      const shade = add(g, new THREE.CylinderGeometry(0.5, 0.9, 1.0, 14, 1, true), M('#f3e3c0'), 0, 4.6, 0);
      shade.material.side = THREE.DoubleSide;
      const light = new THREE.PointLight('#ffd9a0', 0, 18, 1.5);
      light.position.set(0, 4.3, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [[-0.3, 0.3, -0.3, 0.3, 0, 4.8]],
    use: { label: '開關燈', toggle: true },
  },
  sofa: {
    name: '小沙發', price: 35, shop: 'mall', w: 5.2, d: 2.6, desc: '兩人座，現在是一貓座。',
    build(g) {
      const c = M('#7c9bb5');
      add(g, B(5.2, 1.0, 2.4), c, 0, 0.6, 0.1);
      add(g, B(4.4, 0.4, 2.0), M('#8eabc2'), 0, 1.3, 0.25);
      add(g, B(5.2, 1.8, 0.6), c, 0, 1.5, -1.0);
      add(g, B(0.5, 1.6, 2.4), c, 2.35, 1.0, 0.1);
      add(g, B(0.5, 1.6, 2.4), c, -2.35, 1.0, 0.1);
      for (const x of [-2.3, 2.3]) for (const z of [-1, 1.1]) add(g, B(0.25, 0.2, 0.25), M('#6b4f38'), x, 0.1, z);
    },
    solids: [[-2.6, 2.6, -0.8, 1.3, 0, 1.5], [-2.6, 2.6, -1.3, -0.7, 0, 2.4], [-2.6, -2.1, -0.8, 1.3, 0, 1.8], [2.1, 2.6, -0.8, 1.3, 0, 1.8]],
    use: { label: '躺沙發', y: 1.5, action: 'loaf', mood: 'smile', line: '沙發，是我的了。', hop: true, at: [0, 0.3] },
  },
  tower: {
    name: '貓跳台', price: 45, shop: 'mall', w: 3.0, d: 3.0, desc: '三層樓，最上面有一個窩。可以一層一層跳上去。',
    build(g) {
      const wood = M('#c79a68');
      const rope = M('#d8c49c');
      add(g, B(3.0, 0.3, 3.0), wood, 0, 0.15, 0);
      add(g, new THREE.CylinderGeometry(0.32, 0.32, 7.2, 10), rope, 0, 3.6, 0);
      add(g, B(2.2, 0.3, 2.2), wood, 0.5, 2.25, 0.5);
      add(g, B(2.2, 0.3, 2.2), wood, -0.5, 4.75, -0.5);
      add(g, B(2.6, 0.3, 2.6), wood, 0, 7.25, 0);
      const bed = add(g, new THREE.TorusGeometry(0.85, 0.28, 8, 16), M('#e8dcc6'), 0, 7.55, 0);
      bed.rotation.x = Math.PI / 2;
    },
    solids: [[-1.5, 1.5, -1.5, 1.5, 0, 0.3], [-0.6, 1.6, -0.6, 1.6, 2.1, 2.4], [-1.6, 0.6, -1.6, 0.6, 4.6, 4.9], [-1.3, 1.3, -1.3, 1.3, 7.1, 7.4], [-0.35, 0.35, -0.35, 0.35, 0, 7.1]],
    use: { label: '爬到最高層', y: 7.4, action: 'loaf', mood: 'smile', line: '最高的地方，是我的。', hop: true, from: 4.9 },
  },
  aquarium: {
    name: '魚缸', price: 30, shop: 'mall', w: 3.2, d: 1.6, desc: '兩條小金魚。可以看，不能吃。',
    build(g) {
      add(g, B(3.2, 1.6, 1.6), M('#8a6a4a'), 0, 0.8, 0);
      const glass = add(g, B(3.0, 1.7, 1.4), new THREE.MeshLambertMaterial({ color: '#9fd0e6', transparent: true, opacity: 0.45 }), 0, 2.45, 0);
      glass.castShadow = false;
      const fish = [];
      for (const c of ['#f08a3c', '#f2c230']) {
        const f = add(g, B(0.35, 0.2, 0.12), new THREE.MeshBasicMaterial({ color: c }), 0, 2.4, 0);
        fish.push(f);
      }
      g.userData.fish = fish;
    },
    solids: [[-1.6, 1.6, -0.8, 0.8, 0, 3.3]],
    use: { label: '看魚', y: 0, action: 'sit', mood: 'curious', line: '可以看，不能吃。可以看，不能吃。', near: 2.2 },
  },
  shelf: {
    name: '書架', price: 25, shop: 'mall', w: 3.6, d: 1.2, desc: '放書，或是放貓。',
    build(g) {
      const wood = M('#b98a5c');
      add(g, B(3.6, 0.2, 1.2), wood, 0, 0.1, 0);
      add(g, B(3.6, 0.2, 1.2), wood, 0, 3.3, 0);
      add(g, B(3.6, 0.2, 1.2), wood, 0, 1.7, 0);
      add(g, B(0.2, 3.4, 1.2), wood, -1.7, 1.7, 0);
      add(g, B(0.2, 3.4, 1.2), wood, 1.7, 1.7, 0);
      const books = ['#c0504d', '#4f81bd', '#9bbb59', '#e8c46a', '#8064a2'];
      for (let i = 0; i < 9; i++) add(g, B(0.25, 1.1 - (i % 3) * 0.15, 0.9), M(books[i % 5]), -1.35 + i * 0.3, 0.75 - (i % 3) * 0.07, 0);
      for (let i = 0; i < 6; i++) add(g, B(0.28, 1.0, 0.9), M(books[(i + 2) % 5]), -1.3 + i * 0.32, 2.3, 0);
    },
    solids: [[-1.8, 1.8, -0.6, 0.6, 0, 3.4]],
    use: { label: '跳上書架', y: 3.4, action: 'loaf', mood: 'smile', line: '書架上面視野很好。', hop: true },
  },
};

export const SHOPS = {
  shop: { name: '巷口居家雜貨', greet: '歡迎光臨～貓咪也可以買東西喔。' },
  mall: { name: '大遠百 生活家居樓層', greet: '歡迎光臨大遠百，家居用品在這一層。' },
};

// rotate a local point / box by quarter turns
export function rotPoint(x, z, q) {
  const r = ((q % 4) + 4) % 4;
  if (r === 0) return [x, z];
  if (r === 1) return [z, -x];
  if (r === 2) return [-x, -z];
  return [-z, x];
}
export function footprint(id, q) {
  const it = CATALOG[id];
  return q % 2 ? [it.d, it.w] : [it.w, it.d];
}
