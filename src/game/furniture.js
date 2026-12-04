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
    name: '紙箱窩', price: 5, sold: ['shop', 'pet'], cat: 'furniture', points: 3, w: 2.6, d: 2.2, desc: '貓的第一個家，永遠的最愛。',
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
    use: { label: '鑽進紙箱', kind: 'sleep', y: 0.15, action: 'loaf', mood: 'asleep', line: '紙箱是世界上最高級的床。', hop: true },
  },
  scratcher: {
    name: '貓抓板', price: 8, sold: ['shop', 'pet'], cat: 'furniture', points: 4, w: 3.2, d: 1.3, desc: '瓦楞紙做的，磨爪子專用。',
    build(g) {
      add(g, B(3.2, 0.4, 1.3), M('#d9b88a'), 0, 0.2, 0);
      for (let i = -5; i <= 5; i++) add(g, B(0.06, 0.02, 1.25), M('#b89566'), i * 0.28, 0.41, 0);
    },
    solids: [],
    use: { label: '磨爪子', kind: 'play', y: 0.4, action: 'stretch', mood: 'smile', line: '抓抓抓，指甲磨好了。' },
  },
  cushion: {
    name: '抱枕', price: 6, sold: ['shop', 'textile'], cat: 'furniture', points: 3, w: 1.8, d: 1.8, desc: '軟軟的，坐上去會陷下去。',
    build(g) {
      const m = add(g, new THREE.SphereGeometry(1, 14, 8), M('#e9a7a0'), 0, 0.3, 0);
      m.scale.set(0.95, 0.35, 0.95);
    },
    solids: [],
    use: { label: '坐抱枕', kind: 'rest', y: 0.5, action: 'sit', mood: 'smile', line: '這個高度剛剛好。' },
  },
  rug: {
    name: '圓地毯', price: 12, sold: ['shop', 'textile'], cat: 'furniture', points: 5, w: 5.2, d: 5.2, flat: true, desc: '米色圓地毯，冬天不冰腳。',
    build(g) {
      add(g, new THREE.CylinderGeometry(2.6, 2.6, 0.06, 28), M('#e3d2b4'), 0, 0.03, 0);
      add(g, new THREE.CylinderGeometry(1.9, 1.9, 0.07, 28), M('#d6c19c'), 0, 0.035, 0);
    },
    solids: [],
    use: null,
  },
  plant: {
    name: '盆栽', price: 10, sold: ['shop', 'green', 'plants'], cat: 'furniture', points: 5, w: 1.4, d: 1.4, desc: '龜背芋，葉子很大片。（不能咬）',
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
    use: { label: '聞葉子', kind: 'play', y: 0, action: 'sit', mood: 'curious', line: '葉子聞起來……像外面。', near: 1.4 },
  },
  ball: {
    name: '毛線球', price: 3, sold: ['shop', 'pet'], cat: 'small', small: true, points: 2, w: 0.9, d: 0.9, desc: '一滾就停不下來。',
    build(g) {
      add(g, new THREE.SphereGeometry(0.45, 12, 8), M('#c27ab0'), 0, 0.45, 0);
    },
    solids: [],
    use: { label: '玩毛線球', kind: 'play', y: 0, action: 'stretch', mood: 'smile', line: '滾來滾去！（玩了十分鐘）', near: 1.2 },
  },
  lamp: {
    name: '落地燈', price: 15, sold: ['light'], cat: 'furniture', points: 6, w: 1.4, d: 1.4, desc: '暖黃色的燈，晚上回家看得到。',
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
    name: '小沙發', price: 35, sold: ['furniture'], cat: 'furniture', points: 12, w: 5.2, d: 2.6, desc: '兩人座，現在是一貓座。',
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
    use: { label: '躺沙發', kind: 'sleep', y: 1.5, action: 'loaf', mood: 'smile', line: '沙發，是我的了。', hop: true, at: [0, 0.3] },
  },
  tower: {
    name: '貓跳台', price: 45, sold: ['pet'], cat: 'furniture', points: 15, w: 3.0, d: 3.0, desc: '三層樓，最上面有一個窩。可以一層一層跳上去。',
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
    use: { label: '爬到最高層', kind: 'play', y: 7.4, action: 'loaf', mood: 'smile', line: '最高的地方，是我的。', hop: true, from: 4.9 },
  },
  aquarium: {
    name: '魚缸', price: 30, sold: ['pet'], cat: 'furniture', points: 12, w: 3.2, d: 1.6, desc: '兩條小金魚。可以看，不能吃。',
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
    use: { label: '看魚', kind: 'play', y: 0, action: 'sit', mood: 'curious', line: '可以看，不能吃。可以看，不能吃。', near: 2.2 },
  },
  shelf: {
    name: '書架', price: 25, sold: ['furniture'], cat: 'furniture', points: 8, surface: { y: 3.4, w: 3.4, d: 1.0 }, w: 3.6, d: 1.2, desc: '放書，或是放貓。',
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
    use: { label: '跳上書架', kind: 'rest', y: 3.4, action: 'loaf', mood: 'smile', line: '書架上面視野很好。', hop: true },
  },
  // ---- tables and cabinets: small things can go on top ----
  table: {
    name: '小茶几', price: 14, sold: ['shop', 'furniture'], cat: 'furniture', points: 6, w: 3.2, d: 2.0, desc: '矮矮的木頭茶几，上面可以放小東西。',
    surface: { y: 1.5, w: 3.0, d: 1.8 },
    build(g) {
      const wood = M('#c79a68');
      add(g, B(3.2, 0.2, 2.0), wood, 0, 1.4, 0);
      for (const x of [-1.4, 1.4]) for (const z of [-0.8, 0.8]) add(g, B(0.2, 1.3, 0.2), M('#a87e52'), x, 0.65, z);
    },
    solids: [[-1.6, 1.6, -1.0, 1.0, 1.3, 1.5]],
    use: { label: '跳上茶几', kind: 'rest', y: 1.5, action: 'sit', mood: 'smile', line: '茶几上面是我的展示台。', hop: true },
  },
  lowcab: {
    name: '矮櫃', price: 20, sold: ['furniture'], cat: 'furniture', points: 7, w: 4.0, d: 1.4, desc: '兩格抽屜的矮櫃，上面可以放小東西。',
    surface: { y: 2.2, w: 3.8, d: 1.2 },
    build(g) {
      add(g, B(4.0, 2.2, 1.4), M('#e8e1d3'), 0, 1.1, 0);
      for (const x of [-1, 1]) {
        add(g, B(1.8, 0.8, 0.05), M('#d6cfc2'), x, 1.5, 0.71);
        add(g, B(0.5, 0.08, 0.08), M('#8a6a4a'), x, 1.5, 0.75);
        add(g, B(1.8, 0.8, 0.05), M('#d6cfc2'), x, 0.55, 0.71);
      }
    },
    solids: [[-2.0, 2.0, -0.7, 0.7, 0, 2.2]],
    use: { label: '跳上矮櫃', kind: 'rest', y: 2.2, action: 'loaf', mood: 'smile', line: '這個高度看窗外剛好。', hop: true },
  },

  // ---- small things (floor, or on a table / cabinet / bookshelf) ----
  deskLamp: {
    name: '檯燈', price: 9, sold: ['shop', 'light'], cat: 'small', small: true, points: 4, w: 0.9, d: 0.9, desc: '可以放在桌上的小檯燈。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.35, 0.4, 0.12, 12), M('#3b3e46'), 0, 0.06, 0);
      add(g, new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), M('#3b3e46'), 0, 0.6, 0);
      const shade = add(g, new THREE.ConeGeometry(0.45, 0.5, 14, 1, true), M('#f3e3c0'), 0, 1.15, 0);
      shade.material.side = THREE.DoubleSide;
      const light = new THREE.PointLight('#ffd9a0', 0, 10, 1.5);
      light.position.set(0, 0.95, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [],
    use: { label: '開關檯燈', toggle: true, near: 1.4 },
  },
  succulent: {
    name: '多肉盆栽', price: 4, sold: ['shop', 'green', 'plants'], cat: 'small', small: true, points: 3, w: 0.8, d: 0.8, desc: '小小一盆，不太需要照顧。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.32, 0.26, 0.4, 10), M('#c96f4a'), 0, 0.2, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const l = add(g, new THREE.SphereGeometry(0.14, 6, 5), M('#7fb07a'), Math.cos(a) * 0.14, 0.48, Math.sin(a) * 0.14);
        l.scale.set(1, 1.6, 1);
      }
    },
    solids: [],
    use: null,
  },
  frame: {
    name: '相框', price: 6, sold: ['shop', 'deco'], cat: 'small', small: true, points: 3, w: 0.9, d: 0.5, desc: '放了一張主人和小咪的合照。',
    build(g) {
      const f = add(g, B(0.8, 0.6, 0.08), M('#8a6a4a'), 0, 0.35, 0);
      f.rotation.x = -0.2;
      const pic = add(g, B(0.62, 0.44, 0.02), M('#cfe0e8'), 0, 0.36, 0.05);
      pic.rotation.x = -0.2;
    },
    solids: [],
    use: null,
  },

  // ---- on the walls ----
  painting: {
    name: '掛畫', price: 12, sold: ['deco'], cat: 'wall', wall: true, wallY: 4.4, points: 6, w: 3.0, d: 0.2, desc: '一幅抽象畫，看起來有點像魚。',
    build(g) {
      add(g, B(3.0, 2.2, 0.15), M('#3b3e46'), 0, 0, 0);
      add(g, B(2.7, 1.9, 0.05), M('#f3efe6'), 0, 0, 0.09);
      add(g, B(1.4, 0.5, 0.04), M('#e8945a'), -0.2, 0.1, 0.12);
      add(g, B(0.4, 0.4, 0.04), M('#9cc3de'), 0.7, -0.4, 0.12);
    },
    solids: [],
    use: null,
  },
  clock: {
    name: '時鐘', price: 10, sold: ['shop', 'deco'], cat: 'wall', wall: true, wallY: 6.2, points: 5, w: 1.6, d: 0.2, desc: '指針真的會走的掛鐘。',
    build(g) {
      const face = add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20), M('#f3efe6'), 0, 0, 0);
      face.rotation.x = Math.PI / 2;
      const rim = add(g, new THREE.TorusGeometry(0.75, 0.07, 6, 20), M('#3b3e46'), 0, 0, 0.02);
      void rim;
      const hour = add(g, B(0.06, 0.4, 0.03), M('#2a2b2f'), 0, 0.15, 0.09);
      const minute = add(g, B(0.04, 0.6, 0.03), M('#2a2b2f'), 0, 0.25, 0.1);
      hour.geometry.translate(0, 0.05, 0);
      g.userData.hands = { hour, minute };
    },
    solids: [],
    use: null,
  },
  wallShelf: {
    name: '牆面層板', price: 18, sold: ['pet'], cat: 'wall', wall: true, wallY: 3.1, wallOff: 0.02, points: 6, w: 3.0, d: 1.3, desc: '釘在牆上的貓咪層板，從地上可以跳上去。',
    build(g) {
      add(g, B(3.0, 0.25, 1.3), M('#c79a68'), 0, 0, 0.55);
      for (const x of [-1.1, 1.1]) add(g, B(0.15, 0.6, 0.9), M('#a87e52'), x, -0.4, 0.35);
    },
    solids: [[-1.5, 1.5, -0.1, 1.2, -0.12, 0.12]],
    use: { label: '跳上層板', kind: 'rest', y: 0.12, wallUse: true, action: 'loaf', mood: 'smile', line: '牆上的位置，視野很好。', hop: true },
  },
  wallShelfHigh: {
    name: '高層板', price: 18, sold: ['pet'], cat: 'wall', wall: true, wallY: 5.6, wallOff: 0.02, points: 6, w: 3.0, d: 1.3, desc: '比較高的層板，從矮層板或櫃子再跳一次。',
    build(g) {
      add(g, B(3.0, 0.25, 1.3), M('#c79a68'), 0, 0, 0.55);
      for (const x of [-1.1, 1.1]) add(g, B(0.15, 0.6, 0.9), M('#a87e52'), x, -0.4, 0.35);
    },
    solids: [[-1.5, 1.5, -0.1, 1.2, -0.12, 0.12]],
    use: { label: '跳上高層板', kind: 'play', y: 0.12, wallUse: true, from: 3.2, action: 'loaf', mood: 'smile', line: '最高的地方，主人摸不到我。', hop: true },
  },
  // ---- care ----
  litter: {
    name: '貓砂盆', price: 8, sold: ['shop', 'pet'], cat: 'furniture', points: 2, w: 2.6, d: 2.0, desc: '有了它，便便就不會出現在地上。',
    build(g) {
      add(g, B(2.6, 0.7, 2.0), M('#9cc3de'), 0, 0.35, 0);
      add(g, B(2.3, 0.1, 1.7), M('#e8e0cf'), 0, 0.68, 0);
      const dirt = [];
      for (let i = 0; i < 4; i++) {
        const d = add(g, new THREE.SphereGeometry(0.16, 6, 4), M('#8a6a4a'), -0.6 + i * 0.4, 0.75, (i % 2) * 0.4 - 0.2);
        d.visible = false;
        dirt.push(d);
      }
      g.userData.dirt = dirt;
    },
    solids: [[-1.3, 1.3, -1.0, 1.0, 0, 0.7]],
    use: { label: '清貓砂', litter: true, near: 1.3 },
  },
  petbed: {
    name: '貓窩墊', price: 12, sold: ['textile', 'pet'], cat: 'furniture', points: 5, w: 2.4, d: 2.4, desc: '軟綿綿的圓窩，睡在這裡恢復得最快。',
    build(g) {
      const ring = add(g, new THREE.TorusGeometry(0.95, 0.32, 8, 18), M('#e9a7a0'), 0, 0.3, 0);
      ring.rotation.x = Math.PI / 2;
      add(g, new THREE.CylinderGeometry(0.95, 0.95, 0.2, 18), M('#f3dcd6'), 0, 0.12, 0);
    },
    solids: [],
    use: { label: '窩著睡覺', kind: 'deepsleep', y: 0.25, action: 'loaf', mood: 'asleep', line: '這個窩剛剛好，晚安。' },
  },


  // ---- 和風生活館 (日式, mid-priced) and 歐風精品館 (歐式, high-priced) on the 2F of 大遠百
  // (James 2026-12-04): style lines so a room can be done in one look, and the nice pieces take
  // a while to save for. `style` + `tier` show in the shop.
  chabudai: {
    name: '和室圓矮桌', price: 75, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 10, w: 3.2, d: 3.2, desc: '折疊腳的圓矮桌，吃飯喝茶都在這。',
    surface: { y: 1.1, w: 2.4, d: 2.4 },
    build(g) {
      add(g, new THREE.CylinderGeometry(1.6, 1.6, 0.18, 26), M('#8a5a36'), 0, 1.0, 0);
      add(g, new THREE.CylinderGeometry(1.5, 1.5, 0.04, 26), M('#a06c42'), 0, 1.1, 0);
      for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) add(g, B(0.18, 0.92, 0.18), M('#6e4628'), x, 0.46, z);
    },
    solids: [[-1.6, 1.6, -1.6, 1.6, 0.9, 1.1]],
    use: { label: '跳上矮桌', kind: 'rest', y: 1.1, action: 'loaf', mood: 'smile', line: '矮桌上曬太陽，很日本。', hop: true },
  },
  zabuton: {
    name: '座布團', price: 35, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 5, w: 1.8, d: 1.8, desc: '厚厚的方坐墊，深藍色。',
    build(g) {
      const c = add(g, B(1.7, 0.32, 1.7), M('#2f4a6e'), 0, 0.16, 0);
      void c;
      add(g, new THREE.SphereGeometry(0.06, 6, 5), M('#e8dcc6'), 0, 0.33, 0);
    },
    solids: [],
    use: { label: '坐座布團', kind: 'rest', y: 0.35, action: 'loaf', mood: 'smile', line: '正座。（貓版）' },
  },
  shoji: {
    name: '障子屏風', price: 110, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 12, w: 4.6, d: 0.6, desc: '木框配和紙，光線透進來很柔。',
    build(g) {
      const wood = M('#b08458');
      const paper = new THREE.MeshLambertMaterial({ color: '#f4efe2', transparent: true, opacity: 0.88 });
      for (let k = 0; k < 3; k++) {
        const x = -1.5 + k * 1.5;
        const panel = new THREE.Group();
        panel.position.set(x, 0, 0);
        panel.rotation.y = (k - 1) * 0.25;
        g.add(panel);
        add(panel, B(1.4, 4.4, 0.06), paper, 0, 2.4, 0);
        for (const sx of [-0.7, 0.7]) add(panel, B(0.08, 4.6, 0.12), wood, sx, 2.3, 0);
        for (const y of [0.15, 1.3, 2.4, 3.5, 4.6]) add(panel, B(1.48, 0.08, 0.12), wood, 0, y, 0);
        add(panel, B(0.04, 4.4, 0.1), wood, 0, 2.4, 0);
      }
    },
    solids: [[-2.3, 2.3, -0.3, 0.3, 0, 4.7]],
    use: null,
  },
  andon: {
    name: '紙燈籠落地燈', price: 85, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 9, w: 1.4, d: 1.4, desc: '木框方燈籠，晚上像月亮。',
    build(g) {
      const wood = M('#6e4628');
      add(g, B(1.2, 0.12, 1.2), wood, 0, 0.06, 0);
      for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) add(g, B(0.1, 2.6, 0.1), wood, x, 1.3, z);
      const paper = add(g, B(0.9, 1.6, 0.9), new THREE.MeshLambertMaterial({ color: '#fbf3dc', emissive: '#000000' }), 0, 1.7, 0);
      g.userData.glow = paper;
      const light = new THREE.PointLight('#ffd7a0', 0, 16, 1.5);
      light.position.set(0, 1.8, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [[-0.6, 0.6, -0.6, 0.6, 0, 2.7]],
    use: { label: '開關燈籠', toggle: true },
  },
  bonsai: {
    name: '黑松盆栽', price: 140, sold: ['wafu'], style: 'jp', tier: 3, cat: 'small', small: true, points: 8, w: 1.2, d: 1.0, desc: '養了二十年的黑松。不能抓。',
    build(g) {
      add(g, B(1.0, 0.25, 0.7), M('#3b3e46'), 0, 0.13, 0);
      const trunk = add(g, new THREE.CylinderGeometry(0.06, 0.1, 0.7, 6), M('#6b4f38'), 0.05, 0.55, 0);
      trunk.rotation.z = 0.35;
      for (const [x, y, z, r] of [[-0.15, 0.9, 0, 0.28], [0.25, 0.8, 0.05, 0.22], [-0.05, 1.05, -0.05, 0.2]]) {
        const p = add(g, new THREE.SphereGeometry(r, 8, 6), M('#3f6b3a'), x, y, z);
        p.scale.y = 0.55;
      }
    },
    solids: [],
    use: null,
  },
  kakejiku: {
    name: '掛軸', price: 95, sold: ['wafu'], style: 'jp', tier: 2, cat: 'wall', wall: true, wallY: 4.6, points: 8, w: 1.4, d: 0.2, desc: '一幅水墨畫，畫的是一條魚。',
    build(g) {
      add(g, B(1.3, 3.4, 0.04), M('#e9e1cc'), 0, 0, 0);
      add(g, B(1.0, 2.4, 0.02), M('#f6f1e2'), 0, 0.1, 0.03);
      add(g, B(0.5, 0.12, 0.02), M('#2f3036'), -0.05, 0.3, 0.05);
      add(g, B(0.12, 0.12, 0.02), M('#b8473a'), 0.3, -0.8, 0.05);
      for (const y of [1.75, -1.75]) { const r = add(g, new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), M('#6e4628'), 0, y, 0.02); r.rotation.z = Math.PI / 2; }
    },
    solids: [],
    use: null,
  },
  velvetChair: {
    name: '絲絨單人沙發', price: 360, sold: ['euro'], style: 'eu', tier: 4, cat: 'furniture', points: 22, w: 3.0, d: 2.8, desc: '酒紅絲絨配金色椅腳，坐下去整個人陷進去。',
    build(g) {
      const v = M('#7a1f2e');
      const v2 = M('#8e2a3a');
      const gold = M('#d4a63a');
      add(g, B(2.6, 0.8, 2.4), v, 0, 0.9, 0.1);
      add(g, B(2.2, 0.35, 2.0), v2, 0, 1.45, 0.25);
      const back = add(g, new THREE.CylinderGeometry(1.35, 1.35, 0.5, 20, 1, false, 0, Math.PI), v, 0, 2.4, -0.9);
      back.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      back.scale.set(1, 1, 1.1);
      for (const sx of [-1.2, 1.2]) add(g, new THREE.CylinderGeometry(0.3, 0.3, 2.2, 12), v, sx, 1.5, 0.1).rotation.x = Math.PI / 2;
      for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 1.1], [1.1, 1.1]]) add(g, new THREE.CylinderGeometry(0.08, 0.05, 0.5, 8), gold, x, 0.25, z);
      for (let k = 0; k < 5; k++) add(g, new THREE.SphereGeometry(0.06, 6, 5), gold, -1 + k * 0.5, 3.15, -0.95);
    },
    solids: [[-1.5, 1.5, -0.8, 1.4, 0, 1.6], [-1.5, 1.5, -1.4, -0.7, 0, 3.6]],
    use: { label: '窩進絲絨沙發', kind: 'sleep', y: 1.62, action: 'loaf', mood: 'smile', line: '好軟……這就是有錢貓的生活嗎。', hop: true, at: [0, 0.5] },
  },
  marbleTable: {
    name: '大理石邊桌', price: 280, sold: ['euro'], style: 'eu', tier: 4, cat: 'furniture', points: 16, w: 2.2, d: 2.2, desc: '白色大理石桌面，金色細腳。',
    surface: { y: 2.0, w: 1.8, d: 1.8 },
    build(g) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = '#f2f0ec'; x.fillRect(0, 0, 64, 64);
      x.strokeStyle = '#b9b6b0'; x.lineWidth = 1;
      for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(0, k * 14 + 3); x.bezierCurveTo(20, k * 14 + 12, 40, k * 14 - 6, 64, k * 14 + 8); x.stroke(); }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      add(g, new THREE.CylinderGeometry(1.05, 1.05, 0.16, 28), M(t), 0, 1.92, 0);
      const gold = M('#d4a63a');
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const l = add(g, new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), gold, Math.cos(a) * 0.6, 0.95, Math.sin(a) * 0.6); l.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15); }
      add(g, new THREE.TorusGeometry(0.62, 0.03, 6, 20), gold, 0, 0.6, 0).rotation.x = Math.PI / 2;
    },
    solids: [[-1.05, 1.05, -1.05, 1.05, 1.84, 2.0]],
    use: { label: '跳上大理石桌', kind: 'rest', y: 2.0, action: 'sit', mood: 'smile', line: '冰冰涼涼的，夏天的王座。', hop: true },
  },
  candelabra: {
    name: '古典燭台落地燈', price: 300, sold: ['euro'], style: 'eu', tier: 4, cat: 'furniture', points: 15, w: 1.4, d: 1.4, desc: '五支燭台造型的燈，點起來像城堡。',
    build(g) {
      const gold = M('#d4a63a');
      add(g, new THREE.CylinderGeometry(0.55, 0.65, 0.16, 16), gold, 0, 0.08, 0);
      add(g, new THREE.CylinderGeometry(0.07, 0.09, 4.2, 8), gold, 0, 2.2, 0);
      for (const y of [1.2, 2.6]) add(g, new THREE.SphereGeometry(0.16, 10, 8), gold, 0, y, 0);
      add(g, new THREE.TorusGeometry(0.7, 0.04, 6, 24, Math.PI), gold, 0, 4.2, 0).rotation.z = Math.PI;
      const flames = [];
      for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) {
        const h = x === 0 ? 4.6 : 4.2 - Math.abs(x) * 0.2 + 0.25;
        add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), M('#f6f1e2'), x, h, 0);
        flames.push(add(g, new THREE.ConeGeometry(0.06, 0.18, 8), new THREE.MeshBasicMaterial({ color: '#ffcf6a' }), x, h + 0.3, 0));
      }
      const light = new THREE.PointLight('#ffcf8a', 0, 18, 1.5);
      light.position.set(0, 4.5, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [[-0.4, 0.4, -0.4, 0.4, 0, 4.8]],
    use: { label: '點燈', toggle: true },
  },
  goldMirror: {
    name: '金框鏡', price: 420, sold: ['euro'], style: 'eu', tier: 4, cat: 'wall', wall: true, wallY: 4.6, points: 18, w: 2.2, d: 0.2, desc: '雕花金框的大鏡子。小咪看到自己會嚇一跳。',
    build(g) {
      const gold = M('#d4a63a');
      const glass = add(g, new THREE.CircleGeometry(1.0, 28), new THREE.MeshLambertMaterial({ color: '#cfe0e8', emissive: '#22313a' }), 0, 0, 0.06);
      glass.scale.y = 1.35;
      const rim = add(g, new THREE.TorusGeometry(1.05, 0.12, 8, 30), gold, 0, 0, 0.05);
      rim.scale.y = 1.35;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.11, 8, 6), gold, Math.cos(a) * 1.1, Math.sin(a) * 1.45, 0.1); }
      add(g, new THREE.ConeGeometry(0.25, 0.4, 5), gold, 0, 1.65, 0.05);
    },
    solids: [],
    use: null,
  },
  crystalLamp: {
    name: '水晶桌燈', price: 480, sold: ['euro'], style: 'eu', tier: 5, cat: 'small', small: true, points: 14, w: 1.0, d: 1.0, desc: '燈罩下垂著一圈水晶，一開就閃閃發光。',
    build(g) {
      const gold = M('#d4a63a');
      add(g, new THREE.CylinderGeometry(0.32, 0.38, 0.1, 14), gold, 0, 0.05, 0);
      const glassMat = new THREE.MeshLambertMaterial({ color: '#e6f2fa', transparent: true, opacity: 0.75, emissive: '#223' });
      add(g, new THREE.CylinderGeometry(0.12, 0.2, 0.9, 10), glassMat, 0, 0.55, 0);
      const shade = add(g, new THREE.CylinderGeometry(0.3, 0.5, 0.5, 16, 1, true), M('#f6f1e2'), 0, 1.25, 0);
      shade.material.side = THREE.DoubleSide;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; add(g, new THREE.OctahedronGeometry(0.06), glassMat, Math.cos(a) * 0.5, 0.92, Math.sin(a) * 0.5); }
      const light = new THREE.PointLight('#fff0d0', 0, 12, 1.5);
      light.position.set(0, 1.1, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [],
    use: { label: '開關水晶燈', toggle: true, near: 1.4 },
  },
  canopyBed: {
    name: '天鵝絨貓公主床', price: 650, sold: ['euro'], style: 'eu', tier: 5, cat: 'furniture', points: 28, w: 2.8, d: 2.8, desc: '有紗帳的四柱小床，貓的皇宮。睡這裡精神回得最快。',
    build(g) {
      const gold = M('#d4a63a');
      add(g, B(2.6, 0.5, 2.6), M('#f1e6d8'), 0, 0.25, 0);
      add(g, B(2.2, 0.35, 2.2), M('#5b3a7a'), 0, 0.65, 0);
      const pill = add(g, new THREE.SphereGeometry(0.4, 10, 8), M('#e8dcc6'), 0, 0.85, -0.7);
      pill.scale.set(1.4, 0.5, 0.8);
      for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) { add(g, new THREE.CylinderGeometry(0.07, 0.07, 3.2, 8), gold, x, 1.6, z); add(g, new THREE.SphereGeometry(0.12, 8, 6), gold, x, 3.25, z); }
      const veil = add(g, new THREE.CylinderGeometry(1.6, 1.9, 2.4, 16, 1, true), new THREE.MeshLambertMaterial({ color: '#f6eaf2', transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 0, 2.0, 0);
      veil.castShadow = false;
      add(g, new THREE.ConeGeometry(1.7, 0.6, 16), M('#5b3a7a'), 0, 3.5, 0);
    },
    solids: [[-1.3, 1.3, -1.3, 1.3, 0, 0.8]],
    use: { label: '鑽進公主床', kind: 'deepsleep', y: 0.85, action: 'loaf', mood: 'asleep', line: '紗帳裡面，世界好安靜。晚安。' },
  },
  stoneSculpture: {
    name: '抽象石雕', price: 540, sold: ['euro'], style: 'eu', tier: 5, cat: 'furniture', points: 20, w: 1.6, d: 1.6, desc: '白色大理石的抽象雕塑，藝術家說像一隻在睡覺的貓。',
    build(g) {
      add(g, B(1.4, 1.6, 1.4), M('#e8e4dc'), 0, 0.8, 0);
      const s = add(g, new THREE.TorusKnotGeometry(0.42, 0.16, 48, 8, 2, 3), M('#f4f2ee'), 0, 2.3, 0);
      s.rotation.x = 0.4;
    },
    solids: [[-0.7, 0.7, -0.7, 0.7, 0, 1.6]],
    use: { label: '跳上石雕底座', kind: 'rest', y: 1.6, action: 'sit', mood: 'curious', line: '我也是藝術品。', hop: true },
  },

  // ---- what used to be built into the flat (James 2026-12-04: the home starts as a bare shell
  // and everything is placed by the player). Not sold: everyone has one of each. `lala` says
  // where 拉拉 stands and sits to use it (item-local, before rotation); `bed` marks the bed she
  // sleeps in (the cat then gets in with her instead).
  bigBed: {
    name: '雙人床', price: 0, sold: [], cat: 'furniture', points: 10, w: 10, d: 9, starter: true, desc: '拉拉和小咪的床。',
    build(g) {
      // frame, white sheet, two pillows, and a thick blue duvet folded back at the top
      // (James 2026-12-04: the duvet has to be there so the cat can get under it)
      add(g, B(10, 2.2, 9), M('#b78f6a'), 0, 1.1, 0);
      add(g, B(9.7, 0.45, 8.7), M('#f6f4ee'), 0, 2.4, 0);
      for (const x of [-2.3, 2.3]) { const p = add(g, new THREE.SphereGeometry(1, 14, 8), M('#ffffff'), x, 2.95, -3.5); p.scale.set(1.9, 0.38, 0.75); }
      const duvetMat = M('#9cc3de');
      const duvet = add(g, new THREE.BoxGeometry(9.9, 0.55, 6.2, 1, 1, 1), duvetMat, 0, 2.9, 1.15);
      void duvet;
      const fold = add(g, B(9.9, 0.4, 1.0), M('#f6f4ee'), 0, 3.05, -1.85); // the sheet folded over its top edge
      void fold;
      for (const x of [-4.95, 4.95]) add(g, B(0.12, 1.1, 6.2), duvetMat, x, 2.5, 1.15); // hanging down the sides
      for (let i = -3; i <= 3; i++) add(g, B(0.12, 0.04, 6.0), M('#b6d4e8'), i * 1.3, 3.19, 1.15);
      add(g, B(10, 1.8, 0.4), M('#9b7656'), 0, 3.0, -4.4);
      // the cat-shaped bump under the duvet, shown while the cat sleeps in the bed
      const cover = new THREE.Group();
      const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), duvetMat);
      lump.scale.set(1.25, 0.62, 1.45);
      lump.castShadow = true;
      cover.add(lump);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 6, 14, Math.PI), M('#f6f4ee'));
      edge.position.set(0, 0.05, -1.05);
      edge.rotation.set(-Math.PI / 2 + 0.4, 0, 0);
      cover.add(edge);
      cover.position.set(0, 3.0, 1.15);
      cover.visible = false;
      g.add(cover);
      g.userData.cover = cover;
    },
    solids: [[-5, 5, -4.5, 4.5, 0, 3.3]],
    bed: true,
    // under the duvet: the cat lies on the sheet, head toward the pillows, the duvet bump over it
    use: { label: '鑽進被子', kind: 'sleep', y: 2.75, action: 'loaf', mood: 'asleep', line: '被窩是世界上最安全的地方。', at: [0, 0.3], face: Math.PI },
    lala: { sleep: { at: [6.2, 0.6], seat: [-1.9, 3.3, -0.4], face: 0 }, phone: { at: [6.2, 1.6], seat: [-1.9, 3.3, -0.4], face: 0 }, cuddle: [-0.4, 3.3, -2.2, Math.PI] },
  },
  catBowl: {
    name: '貓碗', price: 0, sold: [], cat: 'furniture', points: 1, w: 1.6, d: 1.6, starter: true, flat: true, desc: '吃飯的地方。',
    build(g) {
      add(g, B(1.6, 0.5, 1.6), M('#e8e2d6'), 0, 0.25, 0);
      add(g, B(1.1, 0.55, 1.1), M('#a0764a'), 0, 0.28, 0);
    },
    solids: [],
    use: { label: '吃飯', feed: true, near: 1.4 },
  },
  paperBag: {
    name: '大紙袋', price: 0, sold: [], cat: 'furniture', points: 3, w: 2.4, d: 1.8, starter: true, desc: '剛剛好是貓的尺寸。',
    build(g) {
      const c = M('#c4a074');
      add(g, B(2.4, 0.1, 1.8), c, 0, 0.05, 0);
      add(g, B(2.4, 2.2, 0.1), c, 0, 1.1, -0.85);
      add(g, B(0.1, 2.2, 1.8), c, -1.15, 1.1, 0);
      add(g, B(0.1, 2.2, 1.8), c, 1.15, 1.1, 0);
      add(g, B(2.4, 1.2, 0.1), c, 0, 0.6, 0.85);
    },
    solids: [],
    use: { label: '坐進紙袋', kind: 'sleep', y: 0.6, action: 'sit', mood: 'smile', line: '這個袋子剛剛好是我的尺寸。', hop: true },
  },
  tallCab: {
    name: '高櫃', price: 0, sold: [], cat: 'furniture', points: 5, w: 3, d: 2.2, starter: true, surface: { y: 3.1, w: 2.8, d: 2.0 }, desc: '高高的木櫃，上面可以放小東西，也可以放貓。',
    build(g) {
      add(g, B(3, 3.1, 2.2), M('#c79a68'), 0, 1.55, 0);
      add(g, B(1.3, 2.6, 0.05), M('#b48c62'), -0.7, 1.5, 1.11);
      add(g, B(1.3, 2.6, 0.05), M('#b48c62'), 0.7, 1.5, 1.11);
    },
    solids: [[-1.5, 1.5, -1.1, 1.1, 0, 3.1]],
    use: { label: '跳上高櫃', kind: 'rest', y: 3.1, action: 'loaf', mood: 'smile', line: '高的地方都是我的。', hop: true },
  },
  hammock: {
    name: '貓吊床', price: 0, sold: [], cat: 'furniture', points: 6, w: 4.8, d: 2.6, starter: true, desc: '放在窗邊，看得到巷子。',
    build(g) {
      const wood = M('#c79a68');
      for (const x of [-2.2, 2.2]) {
        add(g, B(0.25, 2.8, 0.25), wood, x, 1.4, -1.0);
        add(g, B(0.25, 2.8, 0.25), wood, x, 1.4, 1.0);
        add(g, B(0.25, 0.25, 2.2), wood, x, 2.7, 0);
      }
      add(g, B(4.0, 0.3, 2.1), M('#9b7b5f'), 0, 2.2, 0);
    },
    solids: [[-2.4, 2.4, -1.2, 1.2, 2.05, 2.35]],
    use: { label: '跳上吊床', kind: 'play', y: 2.4, action: 'loaf', mood: 'smile', line: '搖啊搖，誰回家都知道。', hop: true },
  },
  lalaDesk: {
    name: '拉拉的書桌', price: 0, sold: [], cat: 'furniture', points: 6, w: 5.2, d: 4.4, starter: true, desc: '書桌、椅子和電腦，拉拉上班用的。',
    build(g) {
      const wood = M('#c79a68');
      const dark = M('#2f3036');
      add(g, B(2.6, 0.2, 4.2), wood, 1.3, 2.3, 0);
      for (const [x, z] of [[0.15, -1.9], [2.35, -1.9], [0.15, 1.9], [2.35, 1.9]]) add(g, B(0.2, 2.2, 0.2), wood, x, 1.1, z);
      add(g, B(0.2, 0.7, 0.3), dark, 1.95, 2.75, 0);
      add(g, B(0.16, 1.15, 1.9), dark, 1.9, 3.43, 0);
      add(g, B(0.6, 0.06, 1.5), M('#e8e4da'), 0.65, 2.43, 0);
      add(g, B(1.5, 0.25, 1.5), M('#8a6a4a'), -1.55, 1.38, 0);
      add(g, B(0.2, 1.6, 1.5), M('#8a6a4a'), -2.35, 2.3, 0);
      add(g, B(0.25, 1.25, 0.25), dark, -1.55, 0.63, 0);
      g.userData.screen = screen(g, 1.75, 1.0, 1.81, 3.42, 0, -Math.PI / 2);
    },
    solids: [[-0.05, 2.6, -2.1, 2.1, 0, 2.4], [-2.3, -0.8, -0.75, 0.75, 1.25, 1.5]],
    lala: { pc: { at: [-3.6, 0], seat: [-1.65, 1.5, 0], face: Math.PI / 2 } },
  },
  tvStand: {
    name: '電視櫃', price: 0, sold: [], cat: 'furniture', points: 6, w: 1.6, d: 5.2, starter: true, desc: '電視和矮櫃，拉拉追劇用的。',
    build(g) {
      add(g, B(1.6, 1.2, 5.2), M('#c79a68'), 0, 0.6, 0);
      add(g, B(0.25, 2.1, 3.6), M('#2f3036'), -0.2, 2.25, 0);
      g.userData.screen = screen(g, 3.3, 1.8, -0.06, 2.25, 0, Math.PI / 2);
    },
    solids: [[-0.8, 0.8, -2.6, 2.6, 0, 1.2], [-0.33, -0.07, -1.8, 1.8, 1.2, 3.3]],
    tv: true,
  },
  beanbag: {
    name: '懶骨頭', price: 0, sold: [], cat: 'furniture', points: 5, w: 3, d: 3, starter: true, desc: '拉拉看電視的位子，也可以坐著滑手機。',
    build(g) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), M('#e0a458'));
      m.scale.set(1, 0.45, 1);
      m.position.y = 0.6;
      m.castShadow = true;
      g.add(m);
    },
    solids: [[-1.4, 1.4, -1.4, 1.4, 0, 1.0]],
    use: { label: '窩在懶骨頭', kind: 'sleep', y: 1.0, action: 'loaf', mood: 'smile', line: '懶骨頭會把貓吞進去。', hop: true },
    lala: { tv: { at: [2.8, 0], seat: [0.2, 1.15, 0], face: -Math.PI / 2 }, phone: { at: [2.8, 0], seat: [0.2, 1.15, 0], face: -Math.PI / 2, pose: 'phoneSit' } },
  },
};

// a little screen (TV, computer) drawn on a canvas while in use: { c, g, tex }
function screen(group, w, h, x, y, z, ry) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 40;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  plane.position.set(x, y, z);
  plane.rotation.y = ry;
  group.add(plane);
  const g = c.getContext('2d');
  g.fillStyle = '#15171b';
  g.fillRect(0, 0, 64, 40);
  tex.needsUpdate = true;
  return { c, g, tex };
}
// ---- the vegetable garden (James 2026-12-04) ----
// seeds and 肥料 are bought at the 植栽店 / 蔬果行 or found in the parks; a crop takes 1–3 game
// days and must be watered every day it grows. Vegetables sell at the 蔬果行; flowers come up as a
// potted plant for the house.
export const CROPS = {
  bokchoy: { name: '小白菜', days: 1, seed: 2, sell: 6, kind: 'veg', color: '#8cc063' },
  scallion: { name: '青蔥', days: 1, seed: 2, sell: 5, kind: 'veg', color: '#5f9e4b' },
  tomato: { name: '番茄', days: 2, seed: 3, sell: 10, kind: 'veg', color: '#d8432f' },
  sweetpotato: { name: '地瓜', days: 2, seed: 3, sell: 11, kind: 'veg', color: '#a3554a' },
  cabbage: { name: '高麗菜', days: 3, seed: 4, sell: 16, kind: 'veg', color: '#b9d98c' },
  strawberry: { name: '草莓', days: 3, seed: 6, sell: 22, kind: 'veg', color: '#e0383e' },
  marigold: { name: '萬壽菊', days: 1, seed: 3, kind: 'flower', pot: 'potMarigold', color: '#f0a020' },
  sunflower: { name: '向日葵', days: 2, seed: 4, kind: 'flower', pot: 'potSunflower', color: '#f6cf2a' },
  rose: { name: '玫瑰', days: 3, seed: 6, kind: 'flower', pot: 'potRose', color: '#d9304a' },
};
export const seedName = (key) => `${CROPS[key].name}種子`;
export const FERTILIZER = { name: '肥料', price: 4, desc: '撒在菜圃：快一天長好，收成多一份。' };
const potBase = (g, color, h) => {
  add(g, new THREE.CylinderGeometry(0.55, 0.42, 0.8, 12), M('#b8674a'), 0, 0.4, 0);
  add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.08, 12), M('#5a3f2c'), 0, 0.78, 0);
  add(g, new THREE.CylinderGeometry(0.05, 0.05, h, 6), M('#4f8a3a'), 0, 0.8 + h / 2, 0);
  for (const a of [0, 2.1, 4.2]) { const l = add(g, new THREE.SphereGeometry(0.22, 8, 6), M('#5f9e4b'), Math.cos(a) * 0.25, 0.9 + h * 0.4, Math.sin(a) * 0.25); l.scale.set(1, 0.4, 1.4); }
  return 0.8 + h;
};
Object.assign(CATALOG, {
  potMarigold: {
    name: '萬壽菊盆栽', price: 10, sold: [], cat: 'furniture', points: 5, w: 1.2, d: 1.2, desc: '自己種的，橘橘的很有精神。',
    build(g) { const top = potBase(g, '#f0a020', 0.5); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.2, 8, 6), M('#f0a020'), Math.cos(a) * 0.25, top, Math.sin(a) * 0.25); } },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 1.4]],
  },
  potSunflower: {
    name: '向日葵盆栽', price: 14, sold: [], cat: 'furniture', points: 7, w: 1.2, d: 1.2, desc: '自己種的，永遠朝著窗戶。',
    build(g) { const top = potBase(g, '#f6cf2a', 1.6); const f = add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.12, 16), M('#f6cf2a'), 0, top, 0.1); f.rotation.x = Math.PI / 2.4; const c = add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.14, 12), M('#6b4423'), 0, top, 0.14); c.rotation.x = Math.PI / 2.4; },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 2.6]],
  },
  potRose: {
    name: '玫瑰盆栽', price: 20, sold: [], cat: 'furniture', points: 9, w: 1.2, d: 1.2, desc: '自己種的，花了三天，香香的。',
    build(g) { const top = potBase(g, '#d9304a', 0.8); for (const [x, z, y] of [[0, 0, 0], [0.25, 0.1, -0.15], [-0.22, -0.1, -0.1]]) add(g, new THREE.SphereGeometry(0.2, 10, 8), M('#d9304a'), x, top + y, z); },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 1.8]],
  },
});

export const STARTER = ['bigBed', 'catBowl', 'paperBag', 'tallCab', 'hammock', 'lalaDesk', 'tvStand', 'beanbag'];

// building materials (James 2026-12-04): bought at the 五金行, or given out on payday and by 拉拉
export const MATERIALS = {
  wood: { name: '木板', price: 3, desc: '地板、門、窗框都用得到。' },
  brick: { name: '磚塊', price: 2, desc: '砌隔間牆。' },
  cement: { name: '水泥', price: 3, desc: '砌牆、鋪磁磚。' },
  glass: { name: '玻璃', price: 5, desc: '裝窗戶。' },
  paint: { name: '油漆', price: 6, desc: '粉刷牆面，刷完才能貼牆紙。' },
};
// what each piece of building work costs. Floors are by the 坪 (4 squares of the grid).
export const BUILD_COST = {
  wall: { brick: 2, cement: 1 },
  door: { wood: 4 },
  window: { glass: 3, wood: 2 },
  paint: { paint: 8 },
  floor: { tile: { cement: 1 }, wood: { wood: 1 }, tatami: { wood: 1 }, cement: { cement: 1 }, check: { cement: 1 }, terrazzo: { cement: 1 }, hinoki: { wood: 2 }, herring: { wood: 2 }, marble: { cement: 2 } },
};

// floors and wallpaper: bought once, then switch any time in 布置
export const STYLES = {
  floor: {
    tile: { name: '白磁磚', price: 0, desc: '基本款', points: 8 },
    wood: { name: '木地板', price: 0, desc: '溫暖的淺色木紋', points: 12 },
    tatami: { name: '榻榻米', price: 25, sold: ['floorwall'], desc: '貓咪最愛抓的那種', points: 14 },
    cement: { name: '水泥粉光', price: 15, sold: ['shop', 'floorwall'], desc: '冷冷的灰，夏天很涼', points: 10 },
    check: { name: '黑白格', price: 18, sold: ['shop', 'floorwall'], desc: '復古咖啡廳的地板', points: 11 },
    // graded finishes at the 五金行 (James 2026-12-04): style sets the price band, ★ the grade
    terrazzo: { name: '磨石子地板', price: 45, sold: ['hardware'], style: 'tw', tier: 1, desc: '阿嬤家的地板，冰冰涼涼。每格水泥 1', points: 13 },
    hinoki: { name: '檜木地板', price: 120, sold: ['hardware'], style: 'jp', tier: 2, desc: '淡淡的檜木香，赤腳走最舒服。每格木板 2', points: 18 },
    herring: { name: '人字拼木地板', price: 280, sold: ['hardware'], style: 'eu', tier: 4, desc: '巴黎公寓的魚骨拼。每格木板 2', points: 24 },
    marble: { name: '大理石地板', price: 460, sold: ['hardware'], style: 'eu', tier: 5, desc: '白色大理石，亮到可以照鏡子。每格水泥 2', points: 30 },
  },
  wall: {
    plain: { name: '米白牆', price: 0, desc: '原本的牆' },
    milktea: { name: '奶茶色牆', price: 8, sold: ['shop', 'floorwall'], desc: '暖暖的奶茶色', points: 6 },
    mint: { name: '薄荷牆', price: 8, sold: ['shop', 'floorwall'], desc: '淡淡的薄荷綠', points: 6 },
    mist: { name: '霧藍牆', price: 8, sold: ['shop', 'floorwall'], desc: '安靜的霧藍色', points: 6 },
    brick: { name: '紅磚牆', price: 20, sold: ['floorwall'], desc: '老公寓的紅磚', points: 10 },
    woodpanel: { name: '木牆板', price: 22, sold: ['floorwall'], desc: '直條木紋牆板', points: 11 },
    retroTile: { name: '復古馬賽克磚牆', price: 38, sold: ['hardware'], style: 'tw', tier: 1, desc: '老浴室那種小方磚，綠白相間。', points: 9 },
    washi: { name: '和紙牆', price: 95, sold: ['hardware'], style: 'jp', tier: 2, desc: '帶纖維的米白和紙，光線變很柔。', points: 13 },
    molding: { name: '歐式線板牆', price: 260, sold: ['hardware'], style: 'eu', tier: 4, desc: '奶油白配古典線板框。', points: 20 },
    marbleWall: { name: '大理石牆', price: 400, sold: ['hardware'], style: 'eu', tier: 5, desc: '整面大理石，飯店大廳等級。', points: 26 },
  },
};

// 舒適度 milestones: reaching them pays out once
export const COMFORT_REWARDS = [[30, 20], [60, 40], [100, 60], [150, 100], [220, 150]];

export const SHOPS = {
  shop: { name: '巷口居家雜貨', greet: '歡迎光臨～貓咪也可以買東西喔。' },
  furniture: { name: '大遠百・家具館', greet: '沙發、桌子、櫃子都在這裡，慢慢看。' },
  textile: { name: '大遠百・布織寢具', greet: '地毯和抱枕可以摸摸看，很軟喔。' },
  light: { name: '大遠百・燈飾', greet: '燈開起來家裡就不一樣了。' },
  green: { name: '大遠百・綠植花藝', greet: '這些植物都很好養，不用擔心。' },
  deco: { name: '大遠百・家飾雜貨', greet: '牆上掛一點東西，家裡就有個性了。' },
  pet: { name: '大遠百・寵物用品', greet: '貓咪本人親自來買？太專業了吧。' },
  floorwall: { name: '大遠百・地板牆紙', greet: '換地板和牆紙，整個家都變了。' },
  motoShop: { name: '慢慢機車行', greet: '老闆：貓咪騎車喔？那要挑一台好騎的。', vehicles: 'moto' },
  carShop: { name: '汽車展示中心', greet: '業務：歡迎參觀，每台都可以換你喜歡的顏色。', vehicles: 'car' },
  plants: { name: '花花植栽店', greet: '老闆娘：種子、肥料、盆栽都有，種不起來再來問我。', farm: 'plants' },
  veg: { name: '阿嬤蔬果行', greet: '阿嬤：自己種的菜拿來，阿嬤收！種子也有賣喔。', farm: 'veg' },
  wafu: { name: '大遠百 2F・和風生活館', greet: '店員：歡迎光臨（鞠躬）。和室的東西都在這裡。' },
  euro: { name: '大遠百 2F・歐風精品館', greet: '店員：每一件都是精品，請慢慢欣賞。（貓也可以刷卡嗎？）' },
  fashionUs: { name: '大遠百 2F・美式服飾', greet: '店員：Hey！寬鬆就是正義。', clothes: 'us' },
  fashionJp: { name: '大遠百 2F・日式服飾', greet: '店員：いらっしゃいませ～質感款都在這。', clothes: 'jp' },
  fashionTw: { name: '大遠百 2F・台式服飾', greet: '阿姨：來來來，便宜又好穿，三件算你便宜！', clothes: 'tw' },
  shoes: { name: '大遠百 2F・鞋店', greet: '店員：鞋子都可以試穿喔。', clothes: 'shoes' },
  catWear: { name: '大遠百 2F・小咪的衣櫥', greet: '店員：專門給貓咪的小配件，這邊請～', clothes: 'cat' },
  hardware: { name: '巷口五金行', greet: '蓋房子要的東西這裡都有，老闆說貓咪也可以賒帳（騙你的）。' },
};

// food: bought into the backpack, eaten at the bowl at home
export const FOOD = {
  kibble: { name: '乾乾', price: 2, sold: ['shop', 'pet'], food: 30, desc: '每天吃的主食。飽足 +30' },
  can: { name: '罐罐', price: 5, sold: ['shop', 'pet'], food: 45, fun: 12, desc: '香到不行。飽足 +45、心情 +12' },
  treat: { name: '肉泥', price: 3, sold: ['pet'], food: 10, fun: 25, love: 2, desc: '一舔就停不下來。心情 +25、親密 +2' },
};

// food for 拉拉 (the cat's human): bought at 巷口居家雜貨 into the backpack, handed to her at home
export const LALA_FOOD = {
  bento: { name: '便當', price: 8, sold: ['shop'], fill: 70, desc: '排骨便當，拉拉的最愛。' },
  onigiri: { name: '飯糰', price: 3, sold: ['shop'], fill: 30, desc: '鮪魚飯糰，墊墊肚子。' },
  bubbletea: { name: '珍珠奶茶', price: 5, sold: ['shop'], fill: 25, desc: '半糖少冰。' },
  chicken: { name: '雞排', price: 6, sold: ['shop'], fill: 50, desc: '不要切，要辣。' },
  dumplings: { name: '鍋貼', price: 6, sold: ['shop'], fill: 55, desc: '十顆，加一碗酸辣湯。' },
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
