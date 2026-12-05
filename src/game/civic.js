import * as THREE from 'three';
import { toon } from '../parts.js';
import { snap, img } from './thumbs.js';
import { makeStray } from './explore.js';
import { CROPS, SHOPS, MATERIALS, seedName } from './furniture.js';

// 城市建設 (James 2026-12-05, 中期規劃書): building lots round the city that the player pays 小魚乾
// to have built. James: "出資建設也要讓玩家能自己挑選建築或是規劃風格" and "能用預覽圖或是縮圖供參考".
//
// - Each lot (預定地) has 2–3 versions to choose from, all the same price. Pay into it bit by bit;
//   once it's paid up the crew builds it, counted by day like the 三合院 rooms (a 2-day job ordered on
//   第 N 天 is done at 07:00 on 第 N+2 天). No overtime for city work: the wait is part of the pace.
// - One lot at a time under construction in each district; a paid-up lot waits its turn.
// - Each district has a street style (紅磚老街／綠蔭小鎮／現代簡約), picked free the first time; it sets
//   the paving, the little street lamps and the colours of every lot there. Changing it later costs
//   20% of what's been built in the district, takes 2 days and can be done once in 30 days.
// - A built lot can be changed to one of its other versions for half that version's price.
// - Before paying: a 3D thumbnail of every version and style, and 「在現場看看」 puts a see-through
//   one on the lot itself (or the whole district in another style) to walk round. Nothing is paid
//   until the player says so.
// - Done: the street changes, a plaque with 林慢慢's name, 高市長 +5 好感, an entry in the 圖鑑.
//
// First stage: the six lots of 本里 (round 金門街). Later stages add districts (三重, 士林, 蘆洲, 淡水).
//
// save.data.civic = {
//   lots: { id: { opt, paid, due, built, queued } },   // opt: the version being paid for
//   style: { home: { key, since, next: { key, due } } },
//   daily: { day, done: [lot ids used today] },
// }

export const DISTRICTS = { home: { name: '本里（金門街一帶）' } };

export const STREET_STYLES = {
  brick: { name: '紅磚老街', desc: '紅磚人行道、鑄鐵路燈，像老街一樣。', pave: '#b7735c', line: '#9a5a45', post: '#2f2b2c', head: '#fff1c9', trim: '#7a3f2f', wood: '#8a5a3a' },
  green: { name: '綠蔭小鎮', desc: '草地和木頭路燈，到處都是綠色。', pave: '#a9c487', line: '#8aa86a', post: '#7a5a3e', head: '#fff6dc', trim: '#4f7a3e', wood: '#a0764a' },
  modern: { name: '現代簡約', desc: '灰白鋪面、細長的 LED 燈，乾淨俐落。', pave: '#d3d4d0', line: '#b9bab5', post: '#8a9096', head: '#f4f8ff', trim: '#5a6068', wood: '#c9c3b6' },
};

// the shops that can move into an empty storefront (each weekly update adds to this list)
export const SHOP_POOL = {
  civicBakery: { name: '慢慢麵包坊', color: '#d9893a', desc: '菠蘿麵包、奶酥厚片、紅豆麵包。' },
  civicCafe: { name: '轉角咖啡', color: '#5a3f2f', desc: '拿鐵、美式咖啡、鬆餅。' },
  civicSweets: { name: '貓掌甜點', color: '#e58fa6', desc: '雞蛋布丁、草莓蛋糕、貓掌餅乾。' },
};

export const LOTS = [
  {
    id: 'lamp', lot: 'civicLamp', district: 'home', name: '巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: {
      gas: { name: '復古煤氣燈', desc: '黑色鑄鐵燈柱，玻璃燈箱，像老電影裡的街角。' },
      warm: { name: '暖黃 LED 路燈', desc: '細長的彎頸路燈，暖黃色的光。' },
      ear: { name: '貓耳造型燈', desc: '圓圓的燈罩上有兩個貓耳朵，晚上看像一排貓頭。' },
    },
  },
  {
    id: 'cats', lot: 'civicCats', district: 'home', name: '街貓之家', fish: 100, days: 1, w: 12, d: 10,
    effect: '附近的街貓會來這裡。每天看看牠們，心情 +10。',
    opts: {
      station: { name: '餵食站棚子', desc: '有屋頂的餵食站，貓咪吃飽常常叼東西回來（每天可能撿到回收物）。' },
      house: { name: '貓屋＋貓抓柱', desc: '三間小木屋給街貓睡，摸一摸心情加更多（+20）。' },
      plaza: { name: '貓咪小廣場', desc: '草地、跳台和隧道，貓咪玩成一團（心情 +10、精神 +10）。' },
    },
  },
  {
    id: 'bus', lot: 'civicBus', district: 'home', name: '公車亭', fish: 150, days: 1, w: 12, d: 7,
    effect: '可以坐著休息；在公車亭叫車不用等，車子直接開到旁邊。',
    opts: {
      wood: { name: '木頭涼亭', desc: '斜屋頂的木頭候車亭，很有味道。' },
      glass: { name: '玻璃候車亭', desc: '透明的玻璃和鋼架，乾淨明亮。' },
      mural: { name: '彩繪候車亭', desc: '後牆畫滿了貓和花，等車也不無聊。' },
    },
  },
  {
    id: 'play', lot: 'civicPlay', district: 'home', name: '小公園遊具', fish: 200, days: 2, w: 18, d: 16,
    effect: '每天玩一次，心情 +15。',
    opts: {
      slide: { name: '溜滑梯城堡', desc: '有尖塔的小城堡，從塔上溜下來。' },
      swing: { name: '盪鞦韆區', desc: '兩座鞦韆和一個沙坑。' },
      tower: { name: '貓跳台遊樂場', desc: '超大的貓跳台，一層一層跳上去。' },
    },
  },
  {
    id: 'garden', lot: 'civicGarden', district: 'home', name: '社區菜園', fish: 250, days: 2, w: 18, d: 14,
    effect: '每天可以去領一份。',
    opts: {
      beds: { name: '一般菜畦', desc: '四塊整整齊齊的菜畦。每天領 2 包蔬菜種子。' },
      herb: { name: '香草花園', desc: '圓形花圃種滿香草。每天領九層塔、青蔥各 1。' },
      greenhouse: { name: '小溫室', desc: '玻璃溫室裡什麼都長得好。每天領 1 樣水果（草莓、番茄或西瓜）。' },
    },
  },
  {
    id: 'shop', lot: 'civicShop', district: 'home', name: '空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
];
const LOT = Object.fromEntries(LOTS.map((l) => [l.id, l]));
const READY_AT = 7 * 60;
const dueOf = (startMin, days) => (Math.floor(startMin / 1440) + days) * 1440 + READY_AT;
const STYLE_DAYS = 2;
const STYLE_EVERY = 30;
const CAT_LOOKS = [
  { coat: '#e39a4b', belly: '#f6dcbc' },
  { coat: '#8e9196', belly: '#c9cbce' },
  { coat: '#2f2b2c', belly: '#f4f1ea' },
  { coat: '#f4efe8', belly: '#ffffff', patches: ['#e08a3a', '#2f2b2c'] },
];

// ---- little model helpers ----
const mats = new Map();
const M = (c) => { if (!mats.has(c)) mats.set(c, toon(c)); return mats.get(c); };
function add(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? M(mat) : mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const glassMat = () => new THREE.MeshLambertMaterial({ color: '#bfe0ea', transparent: true, opacity: 0.45, depthWrite: false });

function textTex(lines, { bg = '#f6efe0', fg = '#3a2f28', w = 256, h = 160, font = 30 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, k) => {
    g.font = `${k === 0 ? 'bold ' : ''}${k === 0 ? font : Math.round(font * 0.72)}px "Noto Sans TC", "PingFang TC", sans-serif`;
    g.fillText(t, w / 2, (h / (n + 1)) * (k + 1));
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function board(g, lines, x, y, z, w, h, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTex(lines, opts) }));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

// a street lamp in a style: post, head, and (on the lamp lot) a real light
function styleLamp(g, st, x, z, h = 3.6) {
  if (st === STREET_STYLES.modern) {
    add(g, C(0.07, 0.09, h), st.post, x, h / 2, z);
    add(g, B(0.7, 0.12, 0.22), st.head, x + 0.3, h, z);
  } else if (st === STREET_STYLES.green) {
    add(g, B(0.22, h, 0.22), st.post, x, h / 2, z);
    add(g, B(0.5, 0.5, 0.5), st.head, x, h + 0.2, z);
    add(g, C(0, 0.45, 0.3, 4), st.post, x, h + 0.6, z).rotation.y = Math.PI / 4;
  } else {
    add(g, C(0.08, 0.14, h), st.post, x, h / 2, z);
    add(g, C(0.22, 0.16, 0.5, 6), st.head, x, h + 0.2, z);
    add(g, C(0.05, 0.28, 0.25, 6), st.post, x, h + 0.55, z);
  }
}

// ---- each version's model, built round the lot's centre (local +z faces the road) ----
// returns nothing; may set g.userData.light / .cats / .glow
const BUILD = {
  lamp(g, opt) {
    const xs = [-3.4, 0, 3.4];
    for (const x of xs) {
      if (opt === 'gas') {
        add(g, C(0.1, 0.18, 4.2), '#2f2b2c', x, 2.1, 2.4);
        add(g, B(0.6, 0.8, 0.6), new THREE.MeshLambertMaterial({ color: '#fff1c9', emissive: '#000000' }), x, 4.5, 2.4);
        add(g, C(0.05, 0.5, 0.35, 4), '#2f2b2c', x, 5.05, 2.4).rotation.y = Math.PI / 4;
      } else if (opt === 'warm') {
        add(g, C(0.08, 0.12, 5), '#8a9096', x, 2.5, 2.4);
        add(g, B(1.2, 0.12, 0.12), '#8a9096', x + 0.55, 5, 2.4);
        add(g, B(0.6, 0.18, 0.4), new THREE.MeshLambertMaterial({ color: '#ffd98a', emissive: '#000000' }), x + 1.05, 4.9, 2.4);
      } else {
        add(g, C(0.09, 0.12, 4), '#f4f2ec', x, 2, 2.4);
        add(g, new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshLambertMaterial({ color: '#fff4d6', emissive: '#000000' }), x, 4.4, 2.4);
        for (const s of [-1, 1]) add(g, new THREE.ConeGeometry(0.17, 0.34, 4), '#f4f2ec', x + s * 0.28, 4.88, 2.4).rotation.z = -s * 0.3;
      }
    }
    // a bench under the middle lamp
    add(g, B(2.6, 0.2, 0.8), '#a0764a', 0, 0.75, 1.0);
    for (const s of [-1, 1]) add(g, B(0.2, 0.75, 0.7), '#5a4a40', s * 1.1, 0.37, 1.0);
    const light = new THREE.PointLight('#ffd7a0', 0, 26, 1.6);
    light.position.set(0, 4.4, 2.4);
    g.add(light);
    g.userData.light = light;
    g.userData.glow = g.children.filter((m) => m.material?.emissive);
  },
  cats(g, opt) {
    const cat = (k, x, z, a = 0, lie = false) => {
      const m = makeStray({ id: `civicCat${k}`, name: '', ...CAT_LOOKS[k % CAT_LOOKS.length] });
      m.group.position.set(x, 0, z);
      m.group.rotation.y = a;
      if (lie) { m.group.scale.y *= 0.7; m.legs?.forEach((l) => { l.rotation.x = 1.3; }); }
      g.add(m.group);
      (g.userData.cats || (g.userData.cats = [])).push(m);
    };
    if (opt === 'station') {
      for (const [x, z] of [[-3, -2], [3, -2], [-3, 1.5], [3, 1.5]]) add(g, B(0.25, 3.2, 0.25), '#8a5a3a', x, 1.6, z);
      add(g, B(7.4, 0.25, 4.6), '#a0764a', 0, 3.3, -0.25).rotation.x = 0.12;
      for (const x of [-1.6, 0, 1.6]) { add(g, C(0.45, 0.35, 0.25, 14), '#e9e2cf', x, 0.13, -0.6); add(g, C(0.38, 0.38, 0.05, 14), '#c98a3a', x, 0.27, -0.6); }
      add(g, B(1.2, 0.8, 0.8), '#c9a46a', 2.6, 0.4, -1.8);
      cat(0, -1.6, 0.6, Math.PI);
      cat(1, 1.4, 0.8, Math.PI + 0.4);
    } else if (opt === 'house') {
      for (const [k, x] of [[0, -3.4], [1, 0], [2, 3.4]]) {
        add(g, B(2, 1.6, 2), ['#c98a5a', '#a0764a', '#d9b48a'][k], x, 0.8, -1.8);
        const roof = add(g, new THREE.ConeGeometry(1.7, 1.1, 4), '#7a3f2f', x, 2.15, -1.8);
        roof.rotation.y = Math.PI / 4;
        add(g, B(0.8, 0.9, 0.05), '#3a2f28', x, 0.5, -0.78);
      }
      add(g, C(0.25, 0.25, 2.6), '#d9c39a', 4.8, 1.3, 1.4);
      add(g, C(0.7, 0.7, 0.12, 14), '#a0764a', 4.8, 2.6, 1.4);
      cat(2, -2, 1, 0.3, true);
      cat(3, 1.6, 1.4, -0.5, true);
    } else {
      add(g, new THREE.PlaneGeometry(11, 8.5).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.06, 0);
      for (const [x, z, h] of [[-3.5, -2.5, 0.8], [-2, -2.8, 1.6], [-0.4, -3, 2.4]]) add(g, B(1.4, h, 1.4), '#d9b48a', x, h / 2, z);
      const tunnel = add(g, new THREE.CylinderGeometry(0.8, 0.8, 3, 14, 1, true, 0, Math.PI), '#4f8fd8', 2.8, 0.05, -1.5);
      tunnel.rotation.z = Math.PI / 2;
      tunnel.material = new THREE.MeshLambertMaterial({ color: '#4f8fd8', side: THREE.DoubleSide });
      add(g, new THREE.SphereGeometry(0.3, 10, 8), '#e0533a', 1, 0.3, 1.5);
      cat(0, -2, -2.8, 0.2);
      cat(1, 0.5, 1.2, 2.2);
      cat(3, 3.6, 1.6, -2.4);
      const top = g.userData.cats[0];
      if (top) top.group.position.y = 1.6;
    }
  },
  bus(g, opt) {
    const z0 = 0.6;
    if (opt === 'wood') {
      for (const [x, z] of [[-3.4, -1.2], [3.4, -1.2], [-3.4, 1.6], [3.4, 1.6]]) add(g, B(0.3, 3.2, 0.3), '#7a5a3e', x, 1.6, z + z0 - 0.6);
      for (const s of [-1, 1]) { const r = add(g, B(8, 0.2, 2.2), '#8a3a2a', 0, 3.6, s * 0.9 + z0 - 0.6); r.rotation.x = s * 0.35; }
      add(g, B(6.8, 2.6, 0.2), '#a0764a', 0, 1.3, -1.3);
    } else if (opt === 'glass') {
      for (const x of [-3.4, 3.4]) { add(g, B(0.15, 3.2, 0.15), '#8a9096', x, 1.6, -1.3); add(g, B(0.15, 3.2, 0.15), '#8a9096', x, 1.6, 1.2); }
      add(g, B(7.4, 0.15, 3), '#8a9096', 0, 3.25, 0);
      add(g, B(6.8, 2.8, 0.06), glassMat(), 0, 1.6, -1.3);
      for (const x of [-3.4, 3.4]) add(g, B(0.06, 2.8, 2.2), glassMat(), x, 1.6, -0.2);
    } else {
      add(g, B(7.2, 3, 0.4), '#e9e2cf', 0, 1.5, -1.3);
      add(g, B(7.6, 0.3, 3), '#e9e2cf', 0, 3.15, 0);
      for (const x of [-3.5, 3.5]) add(g, B(0.3, 3, 0.3), '#e9e2cf', x, 1.5, 1.2);
      // the mural: cats and flowers painted on the back wall
      const c = document.createElement('canvas');
      c.width = 256; c.height = 112;
      const x2 = c.getContext('2d');
      x2.fillStyle = '#9fd0e8'; x2.fillRect(0, 0, 256, 112);
      x2.fillStyle = '#8fbf6a'; x2.fillRect(0, 80, 256, 32);
      for (let k = 0; k < 9; k++) { x2.fillStyle = ['#e58fa6', '#f6cf2a', '#ffffff'][k % 3]; x2.beginPath(); x2.arc(14 + k * 28, 82, 7, 0, 7); x2.fill(); }
      for (const [x, col] of [[60, '#e39a4b'], [150, '#2f2b2c'], [210, '#f4efe8']]) {
        x2.fillStyle = col; x2.beginPath(); x2.ellipse(x, 60, 22, 16, 0, 0, 7); x2.fill();
        x2.beginPath(); x2.arc(x + 18, 42, 12, 0, 7); x2.fill();
        x2.beginPath(); x2.moveTo(x + 10, 34); x2.lineTo(x + 13, 22); x2.lineTo(x + 18, 32); x2.fill();
        x2.beginPath(); x2.moveTo(x + 20, 32); x2.lineTo(x + 26, 22); x2.lineTo(x + 28, 36); x2.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.7), new THREE.MeshBasicMaterial({ map: t }));
      m.position.set(0, 1.5, -1.08);
      g.add(m);
    }
    // the bench, and the bus stop sign by the kerb
    add(g, B(4.4, 0.2, 0.8), opt === 'glass' ? '#8a9096' : '#a0764a', 0, 0.85, -0.6);
    for (const s of [-1, 1]) add(g, B(0.2, 0.85, 0.7), '#5a4a40', s * 1.9, 0.42, -0.6);
    add(g, C(0.07, 0.07, 3.4), '#8a9096', 4.6, 1.7, 2.6);
    board(g, ['公車站', '金門街口'], 4.6, 3.3, 2.65, 1.3, 0.9, { bg: '#2f6fb8', fg: '#ffffff', w: 160, h: 110, font: 34 });
  },
  play(g, opt) {
    add(g, new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), opt === 'tower' ? '#c9a46a' : '#d0644a', 0, 0.06, 0);
    if (opt === 'slide') {
      add(g, B(3, 3.6, 3), '#e9d2a6', -2, 1.8, -2);
      for (const [x, z] of [[-3.3, -3.3], [-0.7, -3.3], [-3.3, -0.7], [-0.7, -0.7]]) { add(g, C(0.45, 0.45, 4.4, 10), '#d9c39a', x, 2.2, z); add(g, new THREE.ConeGeometry(0.6, 1.2, 10), '#c0504d', x, 5, z); }
      add(g, new THREE.ConeGeometry(2.2, 2, 4), '#4f8fd8', -2, 4.6, -2).rotation.y = Math.PI / 4;
      const slide = add(g, B(1.4, 0.2, 6), '#f6cf2a', 1.8, 1.8, -0.2);
      slide.rotation.x = -0.55;
      slide.rotation.y = -0.6;
      add(g, B(0.9, 1.4, 0.1), '#3a2f28', -2, 0.7, -0.48);
    } else if (opt === 'swing') {
      for (const s of [-1, 1]) for (const z of [-1, 1]) { const p = add(g, C(0.1, 0.1, 4.6), '#4f8fd8', s * 3.4, 2.2, -2 + z * 0.9); p.rotation.x = -z * 0.25; }
      add(g, C(0.1, 0.1, 7, 8), '#4f8fd8', 0, 4.4, -2).rotation.z = Math.PI / 2;
      for (const x of [-1.5, 1.5]) {
        for (const s of [-0.4, 0.4]) add(g, C(0.03, 0.03, 3.4, 5), '#8a9096', x + s, 2.7, -2);
        add(g, B(1.1, 0.12, 0.5), '#e0533a', x, 1.0, -2);
      }
      add(g, B(5, 0.3, 4), '#e8d6a6', 2, 0.15, 3);
      add(g, B(5.4, 0.4, 0.3), '#a0764a', 2, 0.2, 1);
      add(g, new THREE.ConeGeometry(0.4, 0.4, 8), '#e0533a', 1.5, 0.5, 3.2);
    } else {
      for (const [x, z, h] of [[-3, -2, 6], [0.5, -3, 4.5], [3.5, -1, 3]]) {
        add(g, C(0.35, 0.35, h, 10), '#d9c39a', x, h / 2, z);
        add(g, C(1.4, 1.4, 0.3, 14), '#a0764a', x, h, z);
      }
      for (const [x, z, y] of [[-1.3, -2.5, 2], [2, -2, 1.5], [-3, -2, 3.2]]) add(g, B(1.8, 0.25, 1.4), '#c98a5a', x, y, z);
      add(g, B(1.6, 1.4, 1.6), '#f6efe0', -3, 6.85, -2);
      add(g, new THREE.SphereGeometry(0.5, 10, 8), '#f6cf2a', 1, 0.5, 2.5);
    }
  },
  garden(g, opt) {
    if (opt === 'beds') {
      for (const [x, z] of [[-4, -3], [4, -3], [-4, 2], [4, 2]]) {
        add(g, B(6, 0.5, 3.4), '#6b4a32', x, 0.25, z);
        for (let k = 0; k < 8; k++) add(g, new THREE.SphereGeometry(0.4, 8, 6), ['#6fae4f', '#8cc063', '#d8432f', '#4f9a3c'][(k + x) & 3], x - 2.4 + (k % 4) * 1.6, 0.75, z - 0.8 + Math.floor(k / 4) * 1.6);
      }
      for (const s of [-1, 1]) add(g, B(17, 0.8, 0.12), '#c9a46a', 0, 0.4, s * 6.5);
    } else if (opt === 'herb') {
      for (const [x, z, r] of [[-4.5, -2, 2.2], [4.5, -2, 2.2], [0, 1.5, 2.6]]) {
        add(g, C(r, r, 0.45, 18), '#6b4a32', x, 0.22, z);
        for (let k = 0; k < 10; k++) { const a = k * 0.63; add(g, new THREE.SphereGeometry(0.32, 7, 5), k % 3 ? '#4f9a3c' : '#7fbf5a', x + Math.cos(a) * r * 0.6, 0.65, z + Math.sin(a) * r * 0.6); }
        add(g, new THREE.SphereGeometry(0.3, 7, 5), '#c27ab0', x, 0.75, z);
      }
      for (const x of [-6, 6]) { add(g, B(0.2, 3, 0.2), '#a0764a', x, 1.5, -5); }
      add(g, B(12.2, 0.2, 0.2), '#a0764a', 0, 3, -5);
      for (let k = 0; k < 10; k++) add(g, new THREE.SphereGeometry(0.35, 7, 5), '#4f8a3a', -5.4 + k * 1.2, 2.8, -5);
    } else {
      const frame = '#f4f2ec';
      add(g, B(12, 0.3, 8), '#6b4a32', 0, 0.15, -1);
      for (const x of [-6, -2, 2, 6]) for (const z of [-5, 3]) add(g, B(0.15, 3.6, 0.15), frame, x, 1.8, z);
      add(g, B(12.3, 0.15, 8.3), frame, 0, 3.6, -1);
      add(g, B(12, 3.5, 8), glassMat(), 0, 1.8, -1);
      const roof = add(g, new THREE.ConeGeometry(7.3, 1.6, 4), glassMat(), 0, 4.4, -1);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.66);
      for (let k = 0; k < 12; k++) add(g, new THREE.SphereGeometry(0.45, 8, 6), ['#4f9a3c', '#e0383e', '#6fae4f', '#f0a030'][k & 3], -4.5 + (k % 6) * 1.8, 0.75, -3 + Math.floor(k / 6) * 3.4);
    }
  },
  shop(g, opt) {
    const s = SHOP_POOL[opt] || Object.values(SHOP_POOL)[0];
    add(g, B(12, 6.5, 8), '#f1ebe0', 0, 3.25, -1.6);
    add(g, B(12.3, 0.4, 8.3), '#7a6a5a', 0, 6.7, -1.6);
    add(g, B(4.6, 3, 0.1), glassMat(), -3.2, 2, 2.42);
    add(g, B(1.8, 3.2, 0.1), '#7a5a3e', 2.6, 1.6, 2.42);
    for (let k = 0; k < 6; k++) { const a = add(g, B(2, 0.12, 2), k % 2 ? '#f4f2ec' : s.color, -5 + k * 2, 3.9, 3.2); a.rotation.x = -0.32; }
    board(g, [s.name], 0, 5.3, 2.45, 7.6, 1.4, { bg: s.color, fg: '#ffffff', w: 380, h: 70, font: 40 });
    // something in the window
    for (let k = 0; k < 3; k++) add(g, new THREE.SphereGeometry(0.35, 8, 6), ['#e8b04a', '#c98a4a', '#e58fa6'][k], -4.4 + k * 1.2, 1.2, 1.9);
    add(g, B(4.4, 0.8, 0.8), '#a0764a', -3.2, 0.4, 1.9);
  },
};

// the ground a built lot stands on, in the district's style; small lamps by the kerb and a plaque
function dressing(g, lot, st) {
  const pave = add(g, new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), st.pave, 0, 0.035, 0);
  pave.castShadow = false;
  for (let k = 1; k < lot.w / 2; k++) add(g, new THREE.PlaneGeometry(0.08, lot.d).rotateX(-Math.PI / 2), st.line, -lot.w / 2 + k * 2, 0.04, 0).castShadow = false;
  if (lot.id !== 'lamp') for (const s of [-1, 1]) styleLamp(g, st, s * (lot.w / 2 - 0.6), lot.d / 2 - 0.6, 3);
  add(g, B(1.2, 0.7, 0.4), '#9a9a92', -lot.w / 2 + 1.6, 0.35, lot.d / 2 - 0.5);
  board(g, ['捐贈', '林慢慢'], -lot.w / 2 + 1.6, 0.42, lot.d / 2 - 0.29, 1.0, 0.5, { bg: '#d9c9a0', fg: '#4a3a2a', w: 160, h: 80, font: 30 });
}
export function bare(g) {
  const flat = [];
  g.traverse((o) => { if (o.isMesh && o.geometry?.type === 'PlaneGeometry' && !o.material?.map) flat.push(o); });
  for (const o of flat) o.parent.remove(o);
  return g;
}
export function modelOf(lotId, opt, styleKey = 'brick', withGround = true) {
  const lot = LOT[lotId];
  const g = new THREE.Group();
  if (withGround) dressing(g, lot, STREET_STYLES[styleKey] || STREET_STYLES.brick);
  BUILD[lotId](g, opt);
  return g;
}
// a little sample of a street style for its thumbnail: paving, a lamp, a bench, a tree
function styleSample(key) {
  const st = STREET_STYLES[key];
  const g = new THREE.Group();
  add(g, B(6, 0.1, 4), st.pave, 0, 0.05, 0);
  for (let k = -2; k <= 2; k++) add(g, B(0.06, 0.02, 4), st.line, k * 1.2, 0.11, 0);
  styleLamp(g, st, -2.2, -1.2, 3);
  add(g, B(2, 0.18, 0.6), st.wood, 0.6, 0.6, -1.2);
  for (const s of [-1, 1]) add(g, B(0.15, 0.55, 0.5), st.trim, 0.6 + s * 0.8, 0.3, -1.2);
  add(g, C(0.15, 0.2, 1.6), '#6b5040', 2.2, 0.8, -1);
  add(g, new THREE.SphereGeometry(1, 10, 8), key === 'modern' ? '#7a9a4a' : key === 'green' ? '#4f8a3a' : '#3f7a45', 2.2, 2.1, -1);
  return g;
}

export function createCivic(scene, { city, world, save, clock, game, player, needs, thoughts, affinity = null, phone = null, panel, onChange = () => {} }) {
  const root = new THREE.Group();
  scene.add(root);
  const CV = () => {
    const c = save.data.civic || (save.data.civic = {});
    c.lots = c.lots || {};
    c.style = c.style || {};
    c.daily = c.daily || { day: 0, done: [] };
    return c;
  };
  const persist = () => { save.update({ civic: CV() }); onChange(); };
  const R = (id) => CV().lots[id] || null;
  const recOf = (id) => CV().lots[id] || (CV().lots[id] = { opt: null, paid: 0, due: null, built: null, queued: false });
  const styleOf = (district) => CV().style[district]?.key || null;
  const stateOf = (id) => {
    const r = R(id);
    if (!r) return 'empty';
    if (r.due != null) return 'busy';
    if (r.queued) return 'queued';
    if (r.opt && r.opt !== r.built) return r.built ? 'rebuildFund' : 'funding';
    return r.built ? 'built' : 'empty';
  };
  const priceOf = (id) => (R(id)?.built ? Math.ceil(LOT[id].fish / 2) : LOT[id].fish); // a change costs half
  const dayOfDue = (due) => Math.floor(due / 1440) + 1;
  const optName = (id, opt) => LOT[id].opts[opt]?.name || '';
  const busyIn = (district) => LOTS.find((l) => l.district === district && stateOf(l.id) === 'busy');
  const builtIn = (district) => LOTS.filter((l) => l.district === district && R(l.id)?.built);
  const say = (t) => thoughts.say(t);

  // ---- the lots on the map ----
  const sites = {};
  for (const lot of LOTS) {
    const L = city.lots.find((l) => l.purpose === lot.lot);
    if (!L) continue;
    const g = new THREE.Group();
    g.position.set(L.x, 0, L.z);
    g.rotation.y = Math.atan2(-L.nx, -L.nz); // local +z faces the road
    root.add(g);
    g.updateMatrixWorld(true);
    const W = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
    const site = { lot, L, g, W, shown: null, solids: [], sign: null, x: L.x, z: L.z };
    sites[lot.id] = site;
    // the notice board by the kerb: always there (where everything about the lot starts)
    const sp = W(lot.w / 2 - 1.2, lot.d / 2 - 0.4);
    world.interactables.push({
      name: `civic_${lot.id}`, x: sp.x, z: sp.z, y: 0, r: 3,
      get label() {
        const s = stateOf(lot.id);
        return s === 'busy' ? `${lot.name}：施工中` : s === 'built' ? `${optName(lot.id, R(lot.id).built)}：建設告示牌` : `建設預定地：${lot.name}`;
      },
      run: () => open(lot.id),
    });
    // using what's been built
    const up = W(0, 0.5);
    world.interactables.push({
      name: `civicUse_${lot.id}`, x: up.x, z: up.z, y: 0, r: Math.max(lot.w, lot.d) * 0.42,
      enabled: () => !!R(lot.id)?.built && stateOf(lot.id) !== 'busy' && !!useLabel(lot.id),
      get label() { return useLabel(lot.id); },
      run: () => use(lot.id),
    });
  }
  const tmpBox = (site, lx, lz, w, h, d) => {
    const p = site.W(lx, lz);
    const c = Math.abs(Math.cos(site.g.rotation.y));
    const s = Math.abs(Math.sin(site.g.rotation.y));
    const ex = (c * w + s * d) / 2;
    const ez = (s * w + c * d) / 2;
    const box = { min: new THREE.Vector3(p.x - ex, 0, p.z - ez), max: new THREE.Vector3(p.x + ex, h, p.z + ez), enabled: true };
    city.addColliders([box]);
    site.solids.push(box);
  };
  // what's solid on a built lot (keep the walk-in parts open)
  const SOLIDS = {
    lamp: [[0, 1.0, 2.6, 0.9, 0.8]],
    cats: [],
    bus: [[0, -1.3, 7, 3, 0.4]],
    play: [],
    garden: [],
    shop: [[0, -1.8, 12, 6.5, 7.6]],
  };
  function clearShown(site) {
    if (site.shown) {
      site.g.remove(site.shown);
      site.shown.traverse((o) => { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); });
      site.shown = null;
    }
    for (const s of site.solids) s.enabled = false;
    site.solids = [];
  }
  function signLines(id) {
    const lot = LOT[id];
    const r = R(id);
    const s = stateOf(id);
    if (s === 'busy') return ['施工中', `${optName(id, r.opt)}`, `第 ${dayOfDue(r.due)} 天早上 7 點完工`];
    if (s === 'queued') return ['等待開工', optName(id, r.opt), '等這一區的工程做完'];
    if (s === 'funding' || s === 'rebuildFund') return ['募資中', optName(id, r.opt), `${r.paid} / ${priceOf(id)} 條`];
    if (s === 'built') return [optName(id, r.built), `捐贈：林慢慢`, lot.effect.split('，')[0].slice(0, 14)];
    return ['建設預定地', lot.name, `售價 ${lot.fish} 條・可選 ${Object.keys(lot.opts).length} 種`];
  }
  // draw a lot as it stands (or as `over` says, for a try-out)
  function show(id, over = null) {
    const site = sites[id];
    if (!site) return;
    clearShown(site);
    const lot = site.lot;
    const r = R(id);
    const s = stateOf(id);
    const g = new THREE.Group();
    const styleKey = over?.style || styleOf(lot.district) || 'brick';
    if (s === 'busy') {
      // the crew at work: barriers round it, scaffolding, a heap of sand
      add(g, new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), '#b9a58a', 0, 0.03, 0).castShadow = false;
      for (let k = 0; k < Math.floor(lot.w / 1.6); k++) add(g, B(1.4, 1, 0.12), k % 2 ? '#f4f2ec' : '#e0703a', -lot.w / 2 + 0.8 + k * 1.6, 0.5, lot.d / 2 - 0.2);
      for (const x of [-lot.w / 4, lot.w / 4]) for (const z of [-lot.d / 4, 0]) add(g, B(0.15, 4.5, 0.15), '#8a9096', x, 2.25, z);
      for (const y of [1.5, 3, 4.5]) add(g, B(lot.w / 2 + 0.3, 0.12, 0.12), '#8a9096', 0, y, -lot.d / 4);
      add(g, new THREE.ConeGeometry(1.4, 1.2, 10), '#d9c08a', -lot.w / 2 + 2, 0.6, -lot.d / 2 + 2);
      add(g, B(1.2, 1.2, 1.2), '#e0b030', lot.w / 2 - 2, 0.6, -lot.d / 2 + 2);
    } else if (r?.built) {
      dressing(g, lot, STREET_STYLES[styleKey]);
      BUILD[id](g, r.built);
      for (const [lx, lz, w, h, d] of SOLIDS[id] || []) tmpBox(site, lx, lz, w, h, d);
    } else {
      // an empty lot: bare ground and a low rope fence
      add(g, new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), '#a8977c', 0, 0.03, 0).castShadow = false;
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, B(0.18, 0.9, 0.18), '#c9a46a', (x * lot.w) / 2, 0.45, (z * lot.d) / 2);
      for (const z of [-1, 1]) add(g, B(lot.w, 0.05, 0.05), '#e0703a', 0, 0.75, (z * lot.d) / 2);
      for (const x of [-1, 1]) add(g, B(0.05, 0.05, lot.d), '#e0703a', (x * lot.w) / 2, 0.75, 0);
      add(g, new THREE.SphereGeometry(0.6, 8, 6), '#7a9a4a', -lot.w / 4, 0.3, -lot.d / 5).scale.y = 0.5;
    }
    // the notice board
    add(g, B(0.12, 2.2, 0.12), '#7a5a3e', lot.w / 2 - 1.2 - 0.9, 1.1, lot.d / 2 - 0.6);
    add(g, B(0.12, 2.2, 0.12), '#7a5a3e', lot.w / 2 - 1.2 + 0.9, 1.1, lot.d / 2 - 0.6);
    board(g, signLines(id), lot.w / 2 - 1.2, 1.9, lot.d / 2 - 0.52, 2, 1.25, { bg: s === 'busy' ? '#f6d76a' : '#f6efe0', w: 256, h: 160, font: 34 });
    site.g.add(g);
    site.shown = g;
    g.updateMatrixWorld(true);
  }
  for (const id of Object.keys(sites)) show(id);

  // ---- money ----
  function donate(id, n) {
    const lot = LOT[id];
    const r = recOf(id);
    if (!r.opt) { say('先選要蓋哪一種。'); return; }
    if (!styleOf(lot.district)) { say('先幫這一區選一種街道風格。'); return; }
    const need = priceOf(id) - r.paid;
    n = Math.min(n, need, Math.floor(save.data.fish || 0));
    if (n <= 0) { say(need > 0 ? '小魚乾不夠……先去上班吧。' : '這裡已經募滿了。'); return; }
    save.addFish(-n);
    r.paid += n;
    if (r.paid >= priceOf(id)) {
      r.paid = priceOf(id);
      if (busyIn(lot.district)) { r.queued = true; say(`募滿了！要等「${busyIn(lot.district).name}」做完才輪到這裡開工。`); }
      else start(id);
    } else say(`捐了 ${n} 條給「${lot.name}」。還差 ${priceOf(id) - r.paid} 條。`);
    persist();
    show(id);
    render();
  }
  function start(id) {
    const r = recOf(id);
    r.queued = false;
    r.due = dueOf(clock.total, LOT[id].days);
    say(`「${optName(id, r.opt)}」開工了！第 ${dayOfDue(r.due)} 天早上 7 點完工。`);
  }
  function finish(id) {
    const r = recOf(id);
    const first = !r.built;
    r.built = r.opt;
    r.due = null;
    r.paid = 0;
    persist();
    show(id);
    const near = Math.hypot(player.pos.x - sites[id].x, player.pos.z - sites[id].z) < 150;
    const msg = first ? `「${optName(id, r.built)}」蓋好了！上面有我的名字耶。` : `「${LOT[id].name}」改成${optName(id, r.built)}了。`;
    if (near) say(msg);
    if (first) {
      affinity?.add('gao', 5, '');
      phone?.receive('gao', `聽說巷口的${optName(id, r.built)}完工了，捐贈的人是林慢慢？很好，市長以你為榮。`);
    } else if (!near) phone?.receive('gao', `${LOT[id].name}改好了，我剛剛經過有看到。`);
  }

  // ---- street styles ----
  function setStyle(district, key) {
    const s = CV().style[district] || (CV().style[district] = {});
    if (!s.key) {
      s.key = key;
      s.since = clock.day;
      persist();
      for (const l of LOTS) if (l.district === district) show(l.id);
      say(`這一區就用「${STREET_STYLES[key].name}」！`);
      render();
      return;
    }
    if (s.key === key || s.next) return;
    const wait = (s.since || 0) + STYLE_EVERY - clock.day;
    if (wait > 0) { say(`風格 30 天才能換一次，還要 ${wait} 天。`); return; }
    const cost = styleCost(district);
    if ((save.data.fish || 0) < cost) { say(`換風格要 ${cost} 條，小魚乾不夠。`); return; }
    save.addFish(-cost);
    s.next = { key, due: dueOf(clock.total, STYLE_DAYS) };
    persist();
    say(`好，請工人把整區換成「${STREET_STYLES[key].name}」，第 ${dayOfDue(s.next.due)} 天早上 7 點換好。`);
    render();
  }
  const styleCost = (district) => Math.max(20, Math.ceil(builtIn(district).reduce((a, l) => a + l.fish, 0) * 0.2));

  // ---- using what's built (each once a game day) ----
  const D = () => { const d = CV().daily; if (d.day !== clock.day) { d.day = clock.day; d.done = []; } return d; };
  const usedToday = (id) => D().done.includes(id);
  const markUsed = (id) => { D().done.push(id); persist(); };
  function useLabel(id) {
    const r = R(id);
    if (!r?.built) return '';
    if (id === 'lamp') return '';
    if (id === 'bus') return '坐在公車亭休息';
    if (id === 'shop') return `進去逛逛：${SHOP_POOL[r.built]?.name || ''}`;
    if (usedToday(id)) return '';
    return { cats: '看看街貓', play: { slide: '玩溜滑梯', swing: '盪鞦韆', tower: '爬貓跳台' }[r.built], garden: '到菜園領東西' }[id] || '';
  }
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  function use(id) {
    const r = R(id);
    if (!r?.built) return;
    const site = sites[id];
    if (id === 'bus') {
      const p = site.W(0, -0.4);
      game.rest({ x: p.x, y: 0.95, z: p.z, action: 'sit', mood: 'smile', line: '坐著等一下，風吹起來好舒服。', hop: true, kind: 'rest', face: site.g.rotation.y });
      return;
    }
    if (id === 'shop') { game.openShop(r.built); return; }
    if (usedToday(id)) return;
    markUsed(id);
    if (id === 'cats') {
      if (r.built === 'house') { needs?.bump('fun', 20); say('摸摸睡在小木屋裡的街貓。呼嚕呼嚕……'); }
      else if (r.built === 'plaza') { needs?.bump('fun', 10); needs?.bump('energy', 10); say('跟街貓一起在廣場上跑來跑去！'); }
      else {
        needs?.bump('fun', 10);
        const got = Math.random() < 0.7 ? pickOne(['樹枝', '落葉', '瓶蓋', '紙箱', '彈珠']) : null;
        if (got) save.addItem(got, 1);
        say(got ? `街貓吃飽了，還叼了一個${got}給我。可以拿去給高市長回收。` : '街貓吃得好開心。');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'play') {
      needs?.bump('fun', 15);
      player.setMood?.('smile', 3);
      say({ slide: '從城堡上溜下來～再一次！', swing: '盪得好高，看得到屋頂！', tower: '一層一層跳到最上面了！' }[r.built]);
    } else if (id === 'garden') {
      if (r.built === 'beds') {
        const veg = Object.keys(CROPS).filter((k) => CROPS[k].kind === 'veg');
        const a = pickOne(veg);
        const b = pickOne(veg);
        save.addItem(seedName(a), 1);
        save.addItem(seedName(b), 1);
        say(`菜園的阿姨給我兩包種子：${CROPS[a].name}、${CROPS[b].name}。`);
      } else if (r.built === 'herb') {
        save.addItem(CROPS.basil.name, 1);
        save.addItem(CROPS.scallion.name, 1);
        say('摘了一把九層塔和青蔥，煮飯用得到。');
      } else {
        const k = pickOne(['strawberry', 'tomato', 'watermelon']);
        save.addItem(CROPS[k].name, 1);
        say(`溫室裡的${CROPS[k].name}熟了，帶一個回家！`);
      }
    }
  }
  // 公車亭 (James 2026-12-05): call the car from the bus stop and it comes straight there
  function busStopNear(p) {
    if (R('bus')?.built == null || stateOf('bus') === 'busy' || !sites.bus) return false;
    return Math.hypot(p.x - sites.bus.x, p.z - sites.bus.z) < 14;
  }

  // ---- 在現場看看: a see-through version on the lot, nothing paid ----
  let trial = null; // { kind: 'opt', id, opt, group } | { kind: 'style', district, key }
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
    g.traverse((o) => { if (o.isLight) o.intensity = 0; });
  }
  const nearSite = (id, d = 90) => Math.hypot(player.pos.x - sites[id].x, player.pos.z - sites[id].z) < d;
  function endTry() {
    if (!trial) return;
    if (trial.kind === 'opt') {
      const site = sites[trial.id];
      site.g.remove(trial.group);
      trial.group.traverse((o) => o.geometry?.dispose());
      if (site.shown) site.shown.visible = true;
    } else for (const l of LOTS) if (l.district === trial.district) show(l.id);
    trial = null;
    bar.classList.remove('show');
  }
  function tryOpt(id, opt) {
    if (!sites[id]) return;
    if (!nearSite(id)) { say(`要走到「${LOT[id].name}」的預定地才看得到，地圖上有標。`); close(); return; }
    endTry();
    const site = sites[id];
    const g = modelOf(id, opt, styleOf(LOT[id].district) || 'brick');
    ghost(g);
    site.g.add(g);
    if (site.shown) site.shown.visible = false;
    trial = { kind: 'opt', id, opt, group: g };
    close();
    showBar();
  }
  function tryStyle(district, key) {
    const any = LOTS.find((l) => l.district === district && sites[l.id] && nearSite(l.id, 400));
    if (!any) { say('要在這一區附近才看得到。'); close(); return; }
    endTry();
    for (const l of LOTS) if (l.district === district && R(l.id)?.built) show(l.id, { style: key });
    trial = { kind: 'style', district, key };
    close();
    showBar();
  }
  function showBar() {
    const t = trial;
    if (t.kind === 'opt') {
      const lot = LOT[t.id];
      const keys = Object.keys(lot.opts);
      bar.innerHTML = `<span>在現場看看：<b>${optName(t.id, t.opt)}</b>（${lot.name}）</span>`
        + (keys.length > 1 ? '<button class="chip" data-a="next">換下一種</button>' : '')
        + '<button class="chip" data-a="cancel">不要了</button><button class="chip buy" data-a="pick">就選這個</button>';
    } else {
      const keys = Object.keys(STREET_STYLES);
      bar.innerHTML = `<span>整區換成：<b>${STREET_STYLES[t.key].name}</b>（看看蓋好的地方）</span>`
        + (keys.length > 1 ? '<button class="chip" data-a="next">換下一種</button>' : '')
        + '<button class="chip" data-a="cancel">不要了</button><button class="chip buy" data-a="pick">就用這個</button>';
    }
    bar.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'cancel') { endTry(); say('收起來了，沒有花錢。'); return; }
        if (t.kind === 'opt') {
          const keys = Object.keys(LOT[t.id].opts);
          if (a === 'next') { tryOpt(t.id, keys[(keys.indexOf(t.opt) + 1) % keys.length]); return; }
          endTry();
          choose(t.id, t.opt);
          open(t.id);
        } else {
          const keys = Object.keys(STREET_STYLES);
          if (a === 'next') { tryStyle(t.district, keys[(keys.indexOf(t.key) + 1) % keys.length]); return; }
          endTry();
          setStyle(t.district, t.key);
        }
      };
    });
    bar.classList.add('show');
  }
  function choose(id, opt) {
    const r = recOf(id);
    if (r.due != null || r.queued) { say('已經在等開工了，不能換。'); return; }
    if (r.built === opt) { say(`現在就是${optName(id, opt)}。`); return; }
    r.opt = opt;
    persist();
    show(id);
  }

  // ---- the panel ----
  let view = null; // null: every lot; 'style'; or a lot id
  const list = panel.querySelector('.list');
  const tabsEl = panel.querySelector('.tabs');
  const foot = panel.querySelector('footer');
  panel.querySelector('.close').onclick = () => close();
  // (thumbnails leave the flat ground out, so the thing itself fills the picture)
  const optPic = (id, opt) => snap(`civic:${id}:${opt}`, () => bare(modelOf(id, opt, 'brick', false)), { angle: 0.6, tilt: 0.45, pad: 1.1 });
  const stylePic = (key) => snap(`civicStyle:${key}`, () => styleSample(key), { angle: 0.5, tilt: 0.5, pad: 1.1 });
  const barHtml = (now, goal) => `<span class="civic-bar"><i style="width:${Math.round((now / Math.max(1, goal)) * 100)}%"></i></span>`;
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
  function status(id) {
    const r = R(id);
    const s = stateOf(id);
    if (s === 'busy') return `🚧 施工中：${optName(id, r.opt)}，第 ${dayOfDue(r.due)} 天早上 7 點完工`;
    if (s === 'queued') return `⏳ 募滿了，等這一區的工程做完就開工（${optName(id, r.opt)}）`;
    if (s === 'funding') return `募資中：${optName(id, r.opt)} ${barHtml(r.paid, priceOf(id))}${r.paid} / ${priceOf(id)} 條`;
    if (s === 'rebuildFund') return `改建募資中：${optName(id, r.opt)} ${barHtml(r.paid, priceOf(id))}${r.paid} / ${priceOf(id)} 條`;
    if (s === 'built') return `✅ ${optName(id, r.built)}・${LOT[id].effect}`;
    return `售價 ${LOT[id].fish} 條・工期 ${LOT[id].days} 天・${LOT[id].effect}`;
  }
  function render() {
    if (!panel.classList.contains('show')) return;
    const district = 'home';
    const done = builtIn(district).length;
    tabsEl.innerHTML = [[null, `${DISTRICTS[district].name.split('（')[0]} ${done}/${LOTS.filter((l) => l.district === district).length}`], ['style', '街道風格']]
      .map(([k, n]) => `<button class="chip tab${(view === k || (k === null && view && view !== 'style')) ? ' on' : ''}" data-k="${k ?? ''}">${n}</button>`).join('');
    tabsEl.querySelectorAll('button').forEach((b) => { b.onclick = () => { view = b.dataset.k || null; render(); }; });
    list.innerHTML = '';
    const st = styleOf(district);
    if (view === 'style') {
      const s = CV().style[district] || {};
      const wait = s.key ? (s.since || 0) + STYLE_EVERY - clock.day : 0;
      row(st ? `現在：${STREET_STYLES[st].name}` : '還沒選風格', s.next ? `🚧 第 ${dayOfDue(s.next.due)} 天早上 7 點換成「${STREET_STYLES[s.next.key].name}」` : st ? `換風格要 ${styleCost(district)} 條（已完成建設總價的 20%），工期 ${STYLE_DAYS} 天，${wait > 0 ? `還要 ${wait} 天才能再換` : '30 天能換一次'}。` : '第一次選免費。整區的鋪面、路燈和顏色都會照這個風格。', []);
      for (const [k, S] of Object.entries(STREET_STYLES)) {
        const using = st === k;
        row(`${using ? '✅ ' : ''}${S.name}`, S.desc, using ? [] : [
          ['在現場看看', () => tryStyle(district, k), false, !builtIn(district).length],
          [st ? `換成這個（${styleCost(district)} 條）` : '就用這個', () => setStyle(district, k), true, !!s.next],
        ], stylePic(k));
      }
      if (!builtIn(district).length) row('', '「在現場看看」要等這一區有蓋好的地方才看得出來。', []);
      return;
    }
    if (view && LOT[view]) {
      const id = view;
      const lot = LOT[id];
      const r = R(id) || {};
      const s = stateOf(id);
      row(`${lot.name}`, status(id), [['返回', () => { view = null; render(); }, false]], optPic(id, r.built || r.opt || Object.keys(lot.opts)[0]));
      if (!st) row('先選街道風格', '這一區還沒有風格。第一次選免費，選好才能開始捐。', [['去選', () => { view = 'style'; render(); }, true]]);
      if (s === 'funding' || s === 'rebuildFund') {
        const need = priceOf(id) - r.paid;
        const have = Math.floor(save.data.fish || 0);
        row(`捐給：${optName(id, r.opt)}`, `還差 ${need} 條（身上 ${have} 條）`, [
          ['捐 10', () => donate(id, 10), false, have < 1],
          ['捐 50', () => donate(id, 50), false, have < 1 || need <= 10],
          [`補足 ${need}`, () => donate(id, need), true, have < need],
        ]);
      }
      const locked = s === 'busy' || s === 'queued';
      for (const [k, o] of Object.entries(lot.opts)) {
        const isBuilt = r.built === k;
        const isPick = r.opt === k && !isBuilt;
        const label = isBuilt ? '✅ 現在的樣子' : isPick ? '⭐ 正在募資' : '';
        const price = r.built ? `改成這個 ${Math.ceil(lot.fish / 2)} 條（半價）` : `售價 ${lot.fish} 條`;
        row(`${o.name}${label ? `　${label}` : ''}`, `${o.desc}<br>${price}・工期 ${lot.days} 天`, isBuilt || locked ? [] : [
          ['在現場看看', () => tryOpt(id, k), false],
          ...(isPick ? [] : [['選這個', () => { choose(id, k); list.scrollTop = 0; render(); }, true, !st]]),
        ], optPic(id, k));
      }
      if (r.opt && r.opt !== r.built && !locked) row('', '捐滿之前都可以換成別的樣子，已經捐的錢會留著。', []);
      return;
    }
    for (const lot of LOTS.filter((l) => l.district === district)) {
      const r = R(lot.id);
      row(lot.name, status(lot.id), [['看看', () => { view = lot.id; render(); }, true]], r?.built ? optPic(lot.id, r.built) : r?.opt ? optPic(lot.id, r.opt) : optPic(lot.id, Object.keys(lot.opts)[0]));
    }
    if (foot) foot.textContent = '每塊地可以挑想要的樣子，捐滿就開工；同一區一次蓋一塊。蓋好的地方會掛上你的名字。';
  }
  function open(id = null) { endTry(); view = id; panel.classList.add('show'); render(); }
  function close() { panel.classList.remove('show'); }

  // ---- every second: finish work, start the next, lamps at night ----
  let tick = 0;
  let t = 0;
  let litNight = -1;
  function update(dt, { indoors = false } = {}) {
    t += dt;
    root.visible = !indoors;
    tick -= dt;
    if (tick > 0) return;
    tick = 1;
    const now = clock.total;
    for (const id of Object.keys(sites)) {
      const r = R(id);
      if (r?.due != null && now >= r.due) finish(id);
    }
    for (const district of Object.keys(DISTRICTS)) {
      if (!busyIn(district)) {
        const q = LOTS.find((l) => l.district === district && R(l.id)?.queued);
        if (q) { start(q.id); persist(); show(q.id); }
      }
      const s = CV().style[district];
      if (s?.next && now >= s.next.due) {
        s.key = s.next.key;
        s.since = clock.day;
        delete s.next;
        persist();
        for (const l of LOTS) if (l.district === district) show(l.id);
        say(`整區換成「${STREET_STYLES[s.key].name}」了！`);
      }
    }
    // the lamps: on after dark; walking past them the first time each night cheers the cat up
    const night = clock.hour >= 18 || clock.hour < 6;
    const lamp = sites.lamp?.shown?.userData;
    if (lamp?.light) {
      lamp.light.intensity = night ? 22 : 0;
      for (const m of lamp.glow || []) m.material.emissive.set(night ? '#b08a40' : '#000000');
      const nightId = clock.hour < 6 ? clock.day - 1 : clock.day;
      if (night && litNight !== nightId && R('lamp')?.built && stateOf('lamp') !== 'busy' && Math.hypot(player.pos.x - sites.lamp.x, player.pos.z - sites.lamp.z) < 14) {
        litNight = nightId;
        needs?.bump('fun', 5);
        say('巷口的燈好亮，晚上走回家也不怕。');
      }
    }
    // the street cats on their lot: a little wiggle of the tail
    for (const m of sites.cats?.shown?.userData?.cats || []) if (m.tail) m.tail.rotation.z = Math.sin(t * 2 + m.group.position.x) * 0.4;
    if (trial?.kind === 'opt' && !nearSite(trial.id, 140)) { endTry(); say('試看的東西收起來了。'); }
  }

  return {
    update, open, close, render, endTry, busStopNear, sites, lots: LOTS,
    get trial() { return trial; },
    built: (id) => R(id)?.built || null,
    builtCount: (district = null) => LOTS.filter((l) => (!district || l.district === district) && R(l.id)?.built).length,
    places: () => Object.values(sites).map((s) => ({ name: R(s.lot.id)?.built ? optName(s.lot.id, R(s.lot.id).built) : `建設預定地：${s.lot.name}`, x: s.x, z: s.z, kind: R(s.lot.id)?.built ? 'park' : 'work', major: false })),
    debug: {
      tp: (id) => { const s = sites[id]; const p = s.W(s.lot.w / 2 - 1.2, s.lot.d / 2 + 2.5); return { x: p.x, z: p.z }; },
      finishAll: () => { for (const id of Object.keys(sites)) { const r = R(id); if (r?.due != null) { r.due = clock.total; } } tick = 0; update(0); },
      tryOpt, tryStyle, choose, donate, setStyle, show,
      reset: () => { save.data.civic = {}; persist(); for (const id of Object.keys(sites)) show(id); },
    },
  };
}
