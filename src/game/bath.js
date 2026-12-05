import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG, SHOPS } from './furniture.js';

// 衛浴設備 (James 2026-12-05): what goes in the 浴室 (expand.js), sold at 慢慢衛浴設備行, the showroom
// down the street from 慢慢房屋 (bathshop.js):
//   馬桶, 免治馬桶                 the lid is down, so it is one more seat for the cat
//   洗手台, 浴櫃洗手台              the 浴櫃 is a cabinet with a 檯面 and a tall mirror
//   浴缸, 檜木浴桶, 按摩浴缸        use kind 'bath' (needs.js): the cat soaks, half under the water
//   淋浴間, 洗衣機                 somewhere to play: the drops from the shower head, the drum going round
//   浴室置物架, 洗衣籃, 浴室踏墊, 黃色小鴨
//   on the wall: 毛巾架, 鏡櫃, 熱水器
// Every floor piece is centred on 0,0 inside its w × d and faces +z (tank, taps and mirror at -z).
// Prices from real ones at 1 條 ≈ NT$45 like the 廚具設備行 (a NT$6,000 toilet is about 130 條,
// a 免治馬桶 NT$17,000, a 按摩浴缸 NT$40,000).

const M = (c) => toon(c);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
function add(g, geo, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const glow = (c) => new THREE.MeshBasicMaterial({ color: c });
const WHITE = '#f6f4ef'; // ceramic
const CHROME = '#b9bcc2';
const WATER = '#9fd4ea';
const mirror = () => new THREE.MeshLambertMaterial({ color: '#cfe0e8', emissive: '#22313a' });
const glass = () => new THREE.MeshLambertMaterial({ color: '#cfe8f2', transparent: true, opacity: 0.3 });
// a ring lying flat (a tub's rim, the hoops of a wooden tub, a basket's edge)
const ring = (r, t, seg = 28) => new THREE.TorusGeometry(r, t, 8, seg).rotateX(Math.PI / 2);

Object.assign(CATALOG, {
  toilet: {
    name: '馬桶', price: 130, sold: ['bath'], cat: 'furniture', points: 4, w: 1.4, d: 2.0, desc: '白白淨淨的基本款馬桶，蓋子蓋起來就是貓的小板凳。',
    build(g) {
      // the tank at the back, the bowl in front, lid down
      add(g, B(1.0, 1.0, 0.5), M(WHITE), 0, 0.5, -0.72);
      add(g, B(1.2, 1.1, 0.5), M(WHITE), 0, 1.55, -0.72);
      add(g, B(1.26, 0.1, 0.56), M('#e9e6df'), 0, 2.15, -0.72);
      add(g, C(0.09, 0.09, 0.06, 12), M(CHROME), 0, 2.23, -0.72);
      add(g, C(0.36, 0.44, 0.6), M(WHITE), 0, 0.3, 0.1).scale.z = 1.2;
      add(g, C(0.56, 0.36, 0.52, 20), M(WHITE), 0, 0.84, 0.2).scale.z = 1.3;
      add(g, C(0.6, 0.6, 0.08, 22), M(WHITE), 0, 1.14, 0.2).scale.z = 1.3;
      add(g, C(0.58, 0.58, 0.08, 22), M('#e9e6df'), 0, 1.22, 0.2).scale.z = 1.3;
    },
    solids: [[-0.6, 0.6, -0.58, 0.98, 0, 1.26], [-0.63, 0.63, -1.0, -0.44, 0, 2.2]],
    use: { label: '跳上馬桶蓋', kind: 'rest', y: 1.26, action: 'sit', mood: 'curious', line: '這個位子……人類每天都坐好久，到底在想什麼？', hop: true, at: [0, 0.25] },
  },
  washlet: {
    name: '免治馬桶', price: 380, sold: ['bath'], cat: 'furniture', points: 8, w: 1.4, d: 2.0, desc: '座墊會加熱、還會自己掀蓋的免治馬桶，冬天坐上去就不想起來。',
    build(g) {
      // one smooth piece down to the floor, a low back, the control panel along the right side
      add(g, B(1.1, 1.7, 0.5), M(WHITE), 0, 0.85, -0.72);
      add(g, B(1.14, 0.06, 0.54), M('#d5d8dd'), 0, 1.73, -0.72);
      add(g, C(0.56, 0.44, 1.0, 22), M(WHITE), 0, 0.5, 0.2).scale.z = 1.3;
      add(g, C(0.6, 0.6, 0.1, 22), M(WHITE), 0, 1.05, 0.2).scale.z = 1.3;
      add(g, C(0.58, 0.58, 0.1, 22), M('#eef3f5'), 0, 1.15, 0.2).scale.z = 1.3;
      add(g, B(0.14, 0.14, 0.7), M('#d5d8dd'), 0.63, 1.07, 0.15);
      for (const [z, c] of [[0.2, '#7cc4f2'], [0.06, '#ff9d5c'], [-0.08, '#8e9298']]) add(g, B(0.07, 0.02, 0.08), M(c), 0.63, 1.15, z);
      add(g, B(0.06, 0.02, 0.06), glow('#6fcf97'), 0.63, 1.15, 0.38);
    },
    solids: [[-0.6, 0.7, -0.58, 0.98, 0, 1.2], [-0.57, 0.57, -0.99, -0.45, 0, 1.76]],
    use: { label: '跳上免治馬桶', kind: 'rest', y: 1.2, action: 'loaf', mood: 'smile', line: '座墊居然是熱的……人類終於發明了一件有用的東西。', hop: true, at: [0, 0.25] },
  },
  basin: {
    name: '洗手台', price: 90, sold: ['bath'], cat: 'furniture', points: 4, w: 1.6, d: 1.2, desc: '立柱式的白瓷洗手台，早上刷牙洗臉都在這裡。',
    build(g) {
      add(g, C(0.22, 0.3, 1.9, 14), M(WHITE), 0, 0.95, -0.08);
      add(g, C(0.74, 0.46, 0.5, 24), M(WHITE), 0, 2.15, 0).scale.z = 0.76;
      add(g, C(0.6, 0.6, 0.02, 24), M('#dbe7ea'), 0, 2.405, 0.04).scale.z = 0.68;
      add(g, C(0.05, 0.05, 0.02, 8), M(CHROME), 0, 2.42, 0.04);
      add(g, C(0.05, 0.05, 0.36, 8), M(CHROME), 0, 2.58, -0.44);
      add(g, B(0.08, 0.07, 0.34), M(CHROME), 0, 2.76, -0.3);
      for (const x of [-0.24, 0.24]) add(g, C(0.06, 0.06, 0.1, 8), M(CHROME), x, 2.45, -0.44);
    },
    solids: [[-0.74, 0.74, -0.56, 0.56, 0, 2.4]],
    use: { label: '喝水龍頭的水', kind: 'play', y: 2.4, action: 'sit', mood: 'smile', line: '水龍頭流出來的水，比碗裡的好喝一百倍。', hop: true, face: Math.PI },
  },
  vanity: {
    name: '浴櫃洗手台', cabinet: true, price: 260, sold: ['bath'], cat: 'furniture', points: 8, w: 2.8, d: 1.4, surface: { y: 2.4, w: 2.6, d: 1.0 }, desc: '下面收納、上面一大面鏡子的浴櫃，瓶瓶罐罐都有地方放。',
    build(g) {
      add(g, B(2.7, 2.28, 1.2), M('#e9e6df'), 0, 1.14, -0.05);
      add(g, B(2.8, 0.12, 1.4), M(WHITE), 0, 2.34, 0);
      for (const x of [-0.68, 0.68]) add(g, B(1.3, 1.9, 0.05), M('#d8d4cc'), x, 1.15, 0.57);
      for (const x of [-0.12, 0.12]) add(g, new THREE.SphereGeometry(0.05, 8, 6), M(CHROME), x, 1.4, 0.62);
      // the basin and its tap on the left, the rest of the counter free
      add(g, C(0.5, 0.42, 0.14, 20), M(WHITE), -0.6, 2.47, 0.08).scale.z = 0.8;
      add(g, C(0.4, 0.4, 0.02, 20), M('#dbe7ea'), -0.6, 2.545, 0.08).scale.z = 0.8;
      add(g, C(0.05, 0.05, 0.36, 8), M(CHROME), -0.6, 2.58, -0.44);
      add(g, B(0.08, 0.07, 0.3), M(CHROME), -0.6, 2.74, -0.32);
      // the tall mirror at the back
      add(g, B(2.6, 2.6, 0.1), M('#c9ccd2'), 0, 3.75, -0.64);
      add(g, B(2.4, 2.4, 0.04), mirror(), 0, 3.75, -0.58);
      for (const [x, y, h] of [[0.55, 4.0, 1.3], [0.8, 3.75, 0.7]]) add(g, B(0.07, h, 0.01), M('#f4fbff'), x, y, -0.555).rotation.z = -0.5;
    },
    solids: [[-1.4, 1.4, -0.7, 0.7, 0, 2.4], [-1.3, 1.3, -0.7, -0.56, 2.4, 5.05]],
    use: { label: '跳上洗手台', kind: 'rest', y: 2.4, action: 'sit', mood: 'curious', line: '鏡子裡那隻貓……長得還滿好看的嘛。', hop: true, at: [0.55, 0.1], face: Math.PI },
  },
  // (no size 'm': that is for things that go up on a cabinet, and a tub stays on the floor)
  // The soak: use.y is 0.4 under the top of the solid the cat is in, so the water hides its legs,
  // and when it gets up it steps onto that top (less than the 0.45 the cat can step up; any deeper
  // and the solid shoves it out through the side of the tub instead).
  bathtub: {
    name: '浴缸', price: 300, sold: ['bath'], cat: 'furniture', points: 9, w: 2.0, d: 4.0, desc: '白色的獨立浴缸，放滿熱水泡一下，一整天的累都不見了。',
    build(g) {
      add(g, C(0.95, 0.8, 1.45, 28), M(WHITE), 0, 0.725, 0).scale.z = 2;
      add(g, ring(0.92, 0.08, 32), M(WHITE), 0, 1.45, 0).scale.z = 2;
      add(g, C(0.86, 0.86, 0.04, 28), M(WATER), 0, 1.47, 0).scale.z = 2.1;
      // foam by the tap, and the tap at the back end
      for (const [x, z, r] of [[-0.3, -1.2, 0.14], [0.22, -1.34, 0.11], [0.05, -1.0, 0.09]]) add(g, new THREE.SphereGeometry(r, 8, 6), M('#ffffff'), x, 1.49, z);
      add(g, C(0.06, 0.06, 0.5, 8), M(CHROME), 0, 1.75, -1.84);
      add(g, B(0.1, 0.09, 0.42), M(CHROME), 0, 1.98, -1.66);
      for (const x of [-0.16, 0.16]) add(g, new THREE.SphereGeometry(0.06, 8, 6), M(CHROME), x, 1.56, -1.82);
    },
    solids: [[-1.0, 1.0, -2.0, 2.0, 0, 1.5]],
    use: { label: '泡澡', kind: 'bath', y: 1.1, action: 'loaf', mood: 'smile', line: '貓其實不討厭熱水……只是不想承認。', hop: true, at: [0, 0.3], face: 0 },
  },
  hinokiTub: {
    name: '檜木浴桶', price: 520, sold: ['bath'], cat: 'furniture', points: 13, w: 2.6, d: 2.6, desc: '箍著銅環的檜木浴桶，熱水一倒整間都是木頭香，旁邊附小板凳和水瓢。',
    build(g) {
      // the tub sits toward the back left, the stool with its ladle in the front right corner
      add(g, C(1.05, 0.97, 1.7, 28), M('#dcb98a'), -0.15, 0.85, -0.15);
      for (const [y, r] of [[0.35, 1.0], [1.3, 1.04]]) add(g, ring(r, 0.035, 32), M('#a8703a'), -0.15, y, -0.15);
      add(g, ring(0.98, 0.07, 32), M('#c79a68'), -0.15, 1.72, -0.15);
      add(g, C(0.93, 0.93, 0.04, 28), M(WATER), -0.15, 1.72, -0.15);
      add(g, C(0.3, 0.3, 0.08, 14), M('#c79a68'), 0.93, 0.5, 0.93);
      for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) add(g, B(0.08, 0.46, 0.08), M('#b3895c'), 0.93 + x, 0.23, 0.93 + z);
      add(g, C(0.13, 0.11, 0.16, 12), M('#dcb98a'), 1.0, 0.62, 0.95);
      add(g, B(0.36, 0.04, 0.05), M('#dcb98a'), 0.78, 0.66, 0.95);
    },
    solids: [[-1.2, 0.9, -1.2, 0.9, 0, 1.75], [0.63, 1.23, 0.63, 1.23, 0, 0.54]],
    use: { label: '泡檜木浴桶', kind: 'bath', y: 1.35, action: 'loaf', mood: 'smile', line: '檜木香香的，水暖暖的……本貓今天不營業了。', hop: true, at: [-0.15, -0.15] },
  },
  jacuzzi: {
    name: '按摩浴缸', price: 900, sold: ['bath'], cat: 'furniture', points: 18, w: 3.4, d: 3.4, desc: '大理石檯面的按摩浴缸，泡泡咕嚕咕嚕地冒，兩個人加一隻貓都坐得下。',
    build(g) {
      const marble = M('#ece8e0');
      const gold = M('#d4a63a');
      add(g, B(3.3, 1.5, 3.3), M(WHITE), 0, 0.75, 0);
      add(g, B(3.34, 0.2, 3.34), M('#d5d8dd'), 0, 0.1, 0);
      for (const z of [-1.5, 1.5]) add(g, B(3.4, 0.2, 0.4), marble, 0, 1.6, z);
      for (const x of [-1.5, 1.5]) add(g, B(0.4, 0.2, 2.6), marble, x, 1.6, 0);
      // grey veins in the marble
      for (const [x, z, ry] of [[-0.9, 1.5, 0.3], [0.7, -1.5, -0.25], [1.5, 0.5, 1.2], [-1.5, -0.6, 1.9], [0.6, 1.52, -0.2]]) add(g, B(0.5, 0.01, 0.03), M('#b9b6b0'), x, 1.705, z, ry);
      add(g, B(2.64, 0.06, 2.64), M(WATER), 0, 1.58, 0);
      // bubbles from the jets, round the edge
      for (const [x, z, r] of [[-0.85, -0.7, 0.1], [-0.6, -0.95, 0.07], [0.75, -0.8, 0.09], [0.98, -0.5, 0.06], [-0.9, 0.8, 0.08], [0.8, 0.9, 0.1], [0.5, 1.02, 0.06], [-1.0, 0.1, 0.06], [1.0, 0.3, 0.08]]) add(g, new THREE.SphereGeometry(r, 8, 6), M('#ffffff'), x, 1.61, z);
      add(g, C(0.07, 0.07, 0.5, 10), gold, 0, 1.95, -1.5);
      add(g, B(0.12, 0.1, 0.5), gold, 0, 2.2, -1.3);
      for (const x of [-0.32, 0.32]) add(g, new THREE.SphereGeometry(0.09, 10, 8), gold, x, 1.78, -1.5);
      add(g, B(0.22, 0.02, 0.1), glow('#7cc4f2'), 1.25, 1.71, 1.5);
    },
    // the water, and the four sides of the rim round it
    solids: [[-1.3, 1.3, -1.3, 1.3, 0, 1.6], [-1.7, 1.7, -1.7, -1.3, 0, 1.7], [-1.7, 1.7, 1.3, 1.7, 0, 1.7], [-1.7, -1.3, -1.3, 1.3, 0, 1.7], [1.3, 1.7, -1.3, 1.3, 0, 1.7]],
    use: { label: '泡按摩浴缸', kind: 'bath', y: 1.2, action: 'loaf', mood: 'smile', line: '咕嚕咕嚕……泡泡在幫我按摩，這就是貓生巔峰。', hop: true },
  },
  showerBooth: {
    name: '淋浴間', price: 340, sold: ['bath'], cat: 'furniture', points: 8, w: 2.4, d: 2.4, desc: '玻璃隔間的淋浴間，水不會噴得到處都是，洗完外面的地板還是乾的。',
    build(g) {
      const pane = glass();
      add(g, B(2.4, 0.2, 2.4), M(WHITE), 0, 0.1, 0);
      add(g, B(2.0, 0.02, 1.9), M('#dfe6e8'), 0, 0.21, 0.1);
      add(g, C(0.1, 0.1, 0.02, 10), M(CHROME), 0, 0.225, 0.1);
      // the tiled back wall, with the mixer, the pipe and the shower head
      add(g, B(2.4, 5.0, 0.14), M('#e6eef0'), 0, 2.7, -1.13);
      add(g, C(0.04, 0.04, 3.0, 8), M(CHROME), 0, 3.1, -1.0);
      add(g, C(0.12, 0.12, 0.1, 12).rotateX(Math.PI / 2), M(CHROME), 0, 1.9, -1.02);
      add(g, B(0.06, 0.06, 0.5), M(CHROME), 0, 4.6, -0.77);
      add(g, C(0.28, 0.2, 0.08, 14), M(CHROME), 0, 4.52, -0.52);
      for (const [x, y, z] of [[-0.12, 4.1, -0.5], [0.1, 3.7, -0.58], [0.02, 3.2, -0.44], [-0.08, 2.7, -0.55], [0.13, 2.3, -0.48]]) add(g, C(0.02, 0.02, 0.2, 5), M(WATER), x, y, z);
      // glass on both sides and the left half of the front; the right half is the way in
      for (const x of [-1.16, 1.16]) add(g, B(0.05, 4.6, 2.24), pane, x, 2.5, 0.06).castShadow = false;
      add(g, B(1.16, 4.6, 0.05), pane, -0.58, 2.5, 1.16).castShadow = false;
      for (const x of [-1.16, 0, 1.16]) add(g, B(0.07, 4.7, 0.07), M(CHROME), x, 2.55, 1.16);
      add(g, B(2.39, 0.07, 0.07), M(CHROME), 0, 4.9, 1.16);
      for (const x of [-1.16, 1.16]) add(g, B(0.07, 0.07, 2.24), M(CHROME), x, 4.9, 0.06);
    },
    // only the tray and the back wall: the cat walks in through the glass like the water does
    solids: [[-1.2, 1.2, -1.2, 1.2, 0, 0.2], [-1.2, 1.2, -1.2, -1.06, 0, 5.2]],
    use: { label: '玩蓮蓬頭的水', kind: 'play', y: 0.2, action: 'sit', mood: 'curious', line: '水滴一顆一顆掉下來……抓！（整隻前腳都濕了）', at: [0, 0.3], face: Math.PI },
  },
  washer: {
    name: '洗衣機', price: 280, sold: ['bath'], cat: 'furniture', points: 6, w: 1.6, d: 1.6, desc: '滾筒洗衣機，圓圓的玻璃門裡衣服轉啊轉，貓可以看一整個下午。',
    build(g) {
      add(g, B(1.6, 2.3, 1.5), M(WHITE), 0, 1.15, -0.05);
      add(g, B(1.5, 0.34, 0.03), M('#d5d8dd'), 0, 2.05, 0.71);
      add(g, B(0.4, 0.14, 0.02), glow('#7cc4f2'), -0.35, 2.05, 0.73);
      add(g, C(0.1, 0.1, 0.06, 12).rotateX(Math.PI / 2), M(CHROME), 0.45, 2.05, 0.74);
      // the round door: a chrome ring, dark glass, the laundry going round behind it
      add(g, new THREE.TorusGeometry(0.5, 0.07, 8, 28), M(CHROME), 0, 1.05, 0.72);
      add(g, C(0.47, 0.47, 0.04, 28).rotateX(Math.PI / 2), M('#3d5a78'), 0, 1.05, 0.71);
      for (const [x, y, c] of [[-0.15, 0.95, '#e7b7c0'], [0.14, 1.12, '#f2e2b8'], [0.04, 0.84, '#a8c8c0']]) add(g, new THREE.SphereGeometry(0.14, 8, 6), M(c), x, y, 0.7).scale.z = 0.3;
    },
    solids: [[-0.8, 0.8, -0.8, 0.7, 0, 2.3]],
    // (in front of the door, looking at it: without `at` the cat would sit at the middle of the machine)
    use: { label: '看洗衣機轉', kind: 'play', y: 0, action: 'sit', mood: 'curious', line: '轉、轉、轉……看到我的頭也跟著轉了。', near: 1.4, at: [0, 1.5], face: Math.PI },
  },
  toiletryShelf: {
    name: '浴室置物架', price: 60, sold: ['bath'], cat: 'furniture', points: 4, w: 1.4, d: 1.0, surface: { y: 3.03, w: 1.2, d: 0.8 }, desc: '細細的不鏽鋼架，毛巾摺好、沐浴乳排好，最上層還能放小東西。',
    build(g) {
      for (const x of [-0.64, 0.64]) for (const z of [-0.44, 0.44]) add(g, C(0.035, 0.035, 3.0, 6), M(CHROME), x, 1.5, z);
      for (const y of [0.3, 1.2, 2.1, 3.0]) add(g, B(1.36, 0.06, 0.96), M('#d5d8dd'), 0, y, 0);
      // folded towels at the bottom, rolled ones above them, then the bottles; the top stays free
      for (const [i, c] of [WHITE, '#9cc3de', WHITE].entries()) add(g, B(1.0, 0.18, 0.7), M(c), 0, 0.42 + i * 0.18, 0);
      for (const [i, c] of ['#e7b7c0', '#f2e2b8', '#a8c8c0'].entries()) add(g, C(0.17, 0.17, 0.7, 12).rotateX(Math.PI / 2), M(c), -0.38 + i * 0.38, 1.4, 0);
      for (const [i, c] of ['#7aa6c2', WHITE, '#e8945a'].entries()) {
        add(g, C(0.13, 0.13, 0.45, 10), M(c), -0.36 + i * 0.36, 2.355, 0.05);
        add(g, C(0.05, 0.05, 0.12, 8), M('#3b3e46'), -0.36 + i * 0.36, 2.64, 0.05);
      }
    },
    solids: [[-0.7, 0.7, -0.5, 0.5, 0, 3.03]],
  },
  laundryBasket: {
    name: '洗衣籃', price: 25, sold: ['bath'], cat: 'furniture', points: 3, w: 1.2, d: 1.2, desc: '藤編的洗衣籃，剛收下來的衣服堆在裡面，暖暖的。',
    build(g) {
      add(g, C(0.54, 0.44, 1.0, 18), M('#c9a26a'), 0, 0.5, 0);
      for (const [y, r] of [[0.3, 0.475], [0.62, 0.507]]) add(g, ring(r, 0.025, 24), M('#a87e52'), 0, y, 0);
      add(g, ring(0.53, 0.05, 24), M('#a87e52'), 0, 1.0, 0);
      // the laundry
      for (const [x, z, c] of [[-0.2, 0.1, '#9cc3de'], [0.2, -0.12, WHITE], [0.05, 0.25, '#e7b7c0'], [-0.05, -0.25, '#f2e2b8']]) add(g, new THREE.SphereGeometry(0.28, 10, 8), M(c), x, 1.0, z).scale.y = 0.45;
    },
    solids: [[-0.54, 0.54, -0.54, 0.54, 0, 1.0]],
    use: { label: '窩進洗衣籃', kind: 'sleep', y: 1.0, action: 'loaf', mood: 'asleep', line: '剛收下來的衣服有太陽的味道……（毛全部沾上去了）', hop: true },
  },
  bathMat: {
    name: '浴室踏墊', price: 20, sold: ['bath'], cat: 'furniture', points: 3, w: 2.0, d: 1.4, flat: true, desc: '吸水的浴室踏墊，上面有一個貓掌印，洗完澡踩上去腳不冰。',
    build(g) {
      add(g, B(2.0, 0.06, 1.4), M('#8fc0d8'), 0, 0.03, 0);
      add(g, B(1.76, 0.07, 1.16), M('#c6e2ee'), 0, 0.035, 0);
      // a paw print
      add(g, C(0.2, 0.2, 0.08, 14), M('#8fc0d8'), 0, 0.04, 0.14);
      for (const [x, z] of [[-0.27, -0.14], [0, -0.26], [0.27, -0.14]]) add(g, C(0.09, 0.09, 0.08, 10), M('#8fc0d8'), x, 0.04, z);
    },
    solids: [],
    use: null,
  },
  rubberDuck: {
    name: '黃色小鴨', price: 8, sold: ['bath'], cat: 'small', small: true, points: 3, w: 0.6, d: 0.6, desc: '泡澡的好朋友，捏一下會「呱」一聲。',
    build(g) {
      const yellow = M('#f7cf3a');
      add(g, new THREE.SphereGeometry(0.2, 12, 10), yellow, 0, 0.16, -0.03).scale.set(1, 0.8, 1.25);
      add(g, new THREE.SphereGeometry(0.07, 8, 6), yellow, 0, 0.27, -0.2);
      add(g, new THREE.SphereGeometry(0.13, 12, 10), yellow, 0, 0.4, 0.08);
      add(g, new THREE.ConeGeometry(0.05, 0.12, 6).rotateX(Math.PI / 2), M('#ef8a2e'), 0, 0.38, 0.23).scale.y = 0.6;
      for (const x of [-0.06, 0.06]) add(g, new THREE.SphereGeometry(0.022, 6, 4), M('#2a2b2f'), x, 0.45, 0.185);
    },
    solids: [],
  },
  // ---- on the wall: built round y = 0 (the piece's wallY), the wall behind at -z ----
  towelRack: {
    name: '毛巾架', price: 30, sold: ['bath'], cat: 'wall', wall: true, wallY: 3.4, points: 4, w: 2.0, d: 0.2, desc: '釘在牆上的毛巾架，掛著一粉一藍兩條毛巾，洗完手順手擦一下。',
    build(g) {
      for (const x of [-0.9, 0.9]) {
        add(g, C(0.07, 0.07, 0.04, 10).rotateX(Math.PI / 2), M(CHROME), x, 0.45, -0.08);
        add(g, B(0.05, 0.05, 0.22), M(CHROME), x, 0.45, 0.03);
      }
      add(g, C(0.035, 0.035, 1.9, 8).rotateZ(Math.PI / 2), M(CHROME), 0, 0.45, 0.12);
      // two towels folded over the bar: the long half in front, the short half behind
      for (const [x, c] of [[-0.45, '#e7b7c0'], [0.45, '#9cc3de']]) {
        add(g, B(0.7, 1.0, 0.05), M(c), x, -0.02, 0.18);
        add(g, B(0.7, 0.07, 0.17), M(c), x, 0.5, 0.12);
        add(g, B(0.7, 0.7, 0.05), M(c), x, 0.15, 0.06);
        add(g, B(0.7, 0.08, 0.056), M(WHITE), x, -0.36, 0.18);
      }
    },
    solids: [],
    use: null,
  },
  mirrorCab: {
    name: '鏡櫃', price: 110, sold: ['bath'], cat: 'wall', wall: true, wallY: 4.4, points: 6, w: 2.0, d: 0.2, desc: '鏡子後面是收納櫃，牙刷牙膏藏在裡面，檯面就清爽了。',
    build(g) {
      add(g, B(2.0, 1.7, 0.4), M(WHITE), 0, 0, 0.1);
      for (const x of [-0.5, 0.5]) add(g, B(0.96, 1.6, 0.03), mirror(), x, 0, 0.315);
      for (const [x, y, h] of [[-0.62, 0.2, 0.8], [0.4, 0.05, 0.5]]) add(g, B(0.06, h, 0.01), M('#f4fbff'), x, y, 0.335).rotation.z = -0.5;
      for (const x of [-0.07, 0.07]) add(g, B(0.04, 0.22, 0.03), M(CHROME), x, -0.55, 0.345);
    },
    solids: [],
    use: null,
  },
  waterHeater: {
    name: '熱水器', price: 150, sold: ['bath'], cat: 'wall', wall: true, wallY: 4.8, points: 3, w: 1.2, d: 0.2, desc: '掛在牆上的熱水器，有了它冬天洗澡才有熱水。',
    build(g) {
      add(g, B(1.1, 1.8, 0.45), M(WHITE), 0, 0.1, 0.125);
      add(g, C(0.16, 0.16, 0.3, 12), M('#c9ccd2'), 0, 1.15, 0.1);
      for (const y of [0.5, 0.62, 0.74]) add(g, B(0.7, 0.05, 0.02), M('#d5d8dd'), 0, y, 0.355);
      // the display, and the pipes underneath: cold water, gas, hot water
      add(g, B(0.56, 0.34, 0.02), M('#3b3e46'), 0, -0.2, 0.355);
      add(g, B(0.3, 0.14, 0.02), glow('#ffb35c'), -0.08, -0.2, 0.365);
      add(g, B(0.07, 0.07, 0.02), glow('#6fcf97'), 0.19, -0.2, 0.365);
      for (const [x, c] of [[-0.3, '#7cc4f2'], [0, '#f2c94c'], [0.3, '#e0706a']]) {
        add(g, C(0.045, 0.045, 0.5, 8), M(CHROME), x, -1.05, 0.1);
        add(g, C(0.065, 0.065, 0.1, 8), M(c), x, -0.88, 0.1);
      }
    },
    solids: [],
    use: null,
  },
});

Object.assign(SHOPS, {
  bath: { name: '慢慢衛浴設備行', greet: '店員：馬桶、洗手台、浴缸都有，浴室蓋好了就來挑！' },
});
