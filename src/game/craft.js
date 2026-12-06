import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG } from './furniture.js';
import { thumbOf } from './shop.js';
import { play } from './sfx.js';

// 慢慢手作工坊 (James 2026-12-06: 中午到下午太長，選了「A 陪睡快轉＋B 手作工坊」;「除了陪睡以外 都要有實體店面
// 或地標」). A real shop on the street near each home (金門街 and 永和: city.js lots `craftShop` /
// `craftShopY`), with a pottery wheel and finished pieces in the window and a pin on the map.
// Walk up to its door 12:00–18:00 to take a class: 陶藝杯, 羊毛氈小貓, 香氛蠟燭 or 押花相框.
//
//   * A class is one game hour (the clock moves on an hour, like a side job), 20 條 for the
//     materials, two a day. It is a short timing game in three steps; one to three stars.
//   * Pick one of two colours on offer that day, or「？隨機」: a random colour with a chance of the
//     class's rare piece (more stars, better chance). A chosen colour can still come out as the rare
//     piece now and then at three stars (窯變).
//   * The piece is not handed over at once: it goes in the kiln (or to dry / set) and is ready to
//     collect at the shop from the next day. What it looks like is only seen then.
//   * Every piece is decor for the house (CATALOG, `craft: true`), and the 圖鑑 has a 手作作品 page.

export const CRAFT_FEE = 20;
export const CRAFT_PER_DAY = 2;
const OPEN = [12 * 60, 18 * 60];

const M = (c) => toon(c);
const add = (g, geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ---- the pieces ----
function cup(g, color, paws = false) {
  add(g, new THREE.CylinderGeometry(0.3, 0.26, 0.55, 18), M(color), 0, 0.28, 0);
  add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.02, 18), M('#6a4a3a'), 0, 0.53, 0);
  const h = add(g, new THREE.TorusGeometry(0.14, 0.04, 6, 12), M(color), 0.33, 0.3, 0);
  h.rotation.y = Math.PI / 2;
  if (paws) for (const [a, y] of [[0.3, 0.38], [1.1, 0.2], [-0.5, 0.25], [2.2, 0.36]]) {
    const p = add(g, new THREE.SphereGeometry(0.07, 8, 6), M('#e58fa5'), Math.sin(a) * 0.29, y, Math.cos(a) * 0.29);
    p.scale.set(1, 1, 0.4);
    p.lookAt(0, y, 0);
    for (let k = -1; k <= 1; k++) { const t = add(g, new THREE.SphereGeometry(0.028, 6, 4), M('#e58fa5'), Math.sin(a + k * 0.16) * 0.3, y + 0.08, Math.cos(a + k * 0.16) * 0.3); t.scale.z = 0.4; }
  }
}
function felt(g, coat, { patches = null, stripes = null, nose = '#e88a9a' } = {}) {
  const c = M(coat);
  add(g, new THREE.SphereGeometry(0.3, 12, 9), c, 0, 0.28, 0).scale.set(1, 0.85, 1.15);
  add(g, new THREE.SphereGeometry(0.22, 12, 9), c, 0, 0.62, 0.18);
  for (const s of [-1, 1]) add(g, new THREE.ConeGeometry(0.08, 0.16, 4), c, s * 0.12, 0.83, 0.16);
  for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.035, 6, 4), M('#2a2626'), s * 0.08, 0.66, 0.38);
  add(g, new THREE.SphereGeometry(0.03, 6, 4), M(nose), 0, 0.6, 0.4);
  const t = add(g, new THREE.CylinderGeometry(0.05, 0.06, 0.45, 6), c, 0, 0.3, -0.38);
  t.rotation.x = -1.0;
  if (patches) patches.forEach((p, k) => add(g, new THREE.SphereGeometry(0.14, 8, 6), M(p), k ? -0.16 : 0.15, 0.45, k ? -0.1 : 0.05).scale.set(1, 0.5, 1.2));
  if (stripes) for (let k = 0; k < 3; k++) add(g, B(0.5, 0.05, 0.08), M(stripes), 0, 0.5, -0.15 + k * 0.15).scale.set(1, 1, 1);
}
function candle(g, wax, { stars = false } = {}) {
  const glass = new THREE.MeshLambertMaterial({ color: '#e8f2f4', transparent: true, opacity: 0.35 });
  add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.6, 18), glass, 0, 0.3, 0).castShadow = false;
  add(g, new THREE.CylinderGeometry(0.27, 0.27, 0.46, 18), M(wax), 0, 0.24, 0);
  add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 4), M('#3a3030'), 0, 0.52, 0);
  add(g, new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), 0, 0.6, 0).scale.y = 1.6;
  add(g, B(0.3, 0.12, 0.01), M('#f6efe2'), 0, 0.28, 0.3);
  if (stars) for (let k = 0; k < 9; k++) { const a = k * 2.2; add(g, new THREE.SphereGeometry(0.022, 5, 4), new THREE.MeshBasicMaterial({ color: '#fff0a0' }), Math.sin(a) * 0.275, 0.1 + (k % 4) * 0.1, Math.cos(a) * 0.275); }
}
function frame(g, flower, { clover = false } = {}) {
  const f = add(g, B(0.8, 1.0, 0.07), M('#c8a27a'), 0, 0.52, 0);
  f.rotation.x = -0.15;
  const paper = add(g, B(0.66, 0.86, 0.02), M('#f8f1e4'), 0, 0.53, 0.04);
  paper.rotation.x = -0.15;
  add(g, B(0.1, 0.3, 0.5), M('#c8a27a'), 0, 0.15, -0.25).rotation.x = 0.35;
  const z = 0.07;
  const leaf = M('#6fa05a');
  for (let k = 0; k < 3; k++) {
    const x = -0.2 + k * 0.2;
    const y = 0.62 + (k % 2) * 0.08;
    add(g, B(0.015, 0.36, 0.01), leaf, x, y - 0.2, z).rotation.x = -0.15;
    if (clover) for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + 0.4; add(g, new THREE.SphereGeometry(0.045, 8, 6), M('#5fae5a'), x + Math.cos(a) * 0.045, y + Math.sin(a) * 0.045, z + 0.005).scale.z = 0.2; }
    else for (let q = 0; q < 5; q++) { const a = q * 1.256; add(g, new THREE.SphereGeometry(0.045, 8, 6), M(flower), x + Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, z + 0.005).scale.z = 0.2; }
    if (!clover) add(g, new THREE.SphereGeometry(0.03, 6, 4), M('#f2c94c'), x, y, z + 0.01).scale.z = 0.3;
  }
}

// class → its colours (the last one is the rare piece)
export const CLASSES = [
  { id: 'pot', suffix: '馬克杯', icon: '🏺', name: '陶藝杯', what: '捏一個自己的馬克杯，上釉之後進窯燒', wait: '進窯燒', steps: ['把土放在轉盤正中間', '拉高杯身，手要穩', '上釉，一圈不要漏'], verb: '定住',
    looks: [['sakura', '櫻花粉', '#f3b8c4'], ['sea', '海霧藍', '#a9c8d8'], ['matcha', '抹茶綠', '#9fbf8a'], ['cream', '奶油白', '#f3ead8'], ['paw', '貓掌印', '#f6f1e8', 1]],
    build: (g, l) => cup(g, l[2], !!l[3]) },
  { id: 'felt', suffix: '羊毛氈', icon: '🧶', name: '羊毛氈小貓', what: '用戳針把羊毛戳成一隻小貓', wait: '整理定型', steps: ['先戳出圓圓的身體', '加上頭和耳朵', '縫上眼睛和鼻子'], verb: '戳',
    looks: [['orange', '橘貓', '#e39a4b'], ['grey', '灰貓', '#9a9ca2'], ['black', '黑貓', '#2f2b2c'], ['calico', '三花', '#f4efe8'], ['mimi', '小咪本貓', '#a8a8ae', 1]],
    build: (g, l) => felt(g, l[2], l[0] === 'calico' ? { patches: ['#e08a3a', '#2f2b2c'] } : l[0] === 'mimi' ? { stripes: '#5a5a60' } : {}) },
  { id: 'candle', suffix: '香氛蠟燭', icon: '🕯️', name: '香氛蠟燭', what: '調一個喜歡的香味，倒進玻璃杯', wait: '等蠟凝固', steps: ['把蠟融到剛好的溫度', '滴進香氛精油', '慢慢倒到刻度線'], verb: '停',
    looks: [['lavender', '薰衣草', '#b9a3d8'], ['citrus', '柑橘', '#f2c35a'], ['rose', '玫瑰', '#ef9fb0'], ['salt', '海鹽', '#a8d8d8'], ['starry', '星空', '#2a3a6a', 1]],
    build: (g, l) => candle(g, l[2], { stars: !!l[3] }) },
  { id: 'flower', suffix: '押花相框', icon: '🌸', name: '押花相框', what: '把乾燥花排進相框裡', wait: '壓平晾乾', steps: ['挑出最漂亮的花瓣', '用鑷子排好位置', '輕輕蓋上玻璃'], verb: '放',
    looks: [['hydrangea', '繡球花', '#8fa8e0'], ['sunflower', '向日葵', '#f2c230'], ['cosmos', '波斯菊', '#e87aa8'], ['daisy', '小雛菊', '#ffffff'], ['clover', '四葉草', '#5fae5a', 1]],
    build: (g, l) => frame(g, l[2], { clover: l[0] === 'clover' }) },
];
export const craftId = (cls, look) => `craft_${cls}_${look}`;
for (const c of CLASSES) {
  for (const l of c.looks) {
    CATALOG[craftId(c.id, l[0])] = {
      name: `${l[1]}${c.suffix}`,
      price: 0, sold: [], craft: true, rare: !!l[3], cat: 'small', small: true, points: l[3] ? 14 : 8, w: 1.0, d: 1.0,
      desc: `慢慢手作工坊的${c.name}課，小咪自己做的。${l[3] ? '稀有的花樣，可遇不可求。' : ''}`,
      build: (g) => c.build(g, l), solids: [], use: null,
    };
  }
}
export const CRAFT_ITEMS = CLASSES.flatMap((c) => c.looks.map((l) => ({ cls: c, look: l, id: craftId(c.id, l[0]) })));

// ---- the shop ----
function signTex(text, bg, fg = '#fff') {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 384, 96);
  g.fillStyle = fg;
  g.font = 'bold 46px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 192, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function drawShop(scene, city, world, l, onDoor) {
  const g = new THREE.Group();
  g.position.set(l.x, 0, l.z);
  g.rotation.y = Math.atan2(-l.nx, -l.nz); // local +z faces the road
  scene.add(g);
  const box = (w, h, d, x, y, z, mat) => add(g, B(w, h, d), mat, x, y, z);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d8cfc0' }));
  ground.position.y = 0.03;
  g.add(ground);
  const pink = toon('#e9a2b2');
  const cream = toon('#f7efe2');
  const wood = toon('#b88a5c');
  const [W, D, Hh] = [14, 9, 6.2];
  const zc = -1;
  box(W, Hh, 0.4, 0, Hh / 2, zc - D / 2 + 0.2, cream);
  for (const sx of [-1, 1]) box(0.4, Hh, D, sx * (W / 2 - 0.2), Hh / 2, zc, cream);
  box(W + 0.6, 0.5, D + 0.6, 0, Hh + 0.25, zc, wood);
  box(W, 1.6, 0.4, 0, Hh - 0.8, zc + D / 2 - 0.2, cream);
  box(W - 0.8, 0.12, D - 0.8, 0, 0.1, zc, toon('#e8dccb'));
  // a striped awning over the window
  for (let i = 0; i < 7; i++) { const a = box(W / 7, 0.12, 1.8, -W / 2 + W / 14 + (i * W) / 7, Hh - 1.9, zc + D / 2 + 0.8, i % 2 ? cream : pink); a.rotation.x = 0.35; }
  const glass = new THREE.MeshLambertMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.3 });
  for (const sx of [-1, 1]) { const m = box(4.8, Hh - 2.4, 0.12, sx * 4.4, (Hh - 2.2) / 2, zc + D / 2 - 0.1, glass); m.castShadow = false; }
  for (const x of [-6.9, -1.8, 1.8, 6.9]) box(0.3, Hh - 1.6, 0.3, x, (Hh - 1.6) / 2, zc + D / 2 - 0.1, wood);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.4), new THREE.MeshBasicMaterial({ map: signTex('慢慢手作工坊', '#d9778e') }));
  sign.position.set(0, Hh - 0.8, zc + D / 2 + 0.02);
  g.add(sign);
  // the window: a pottery wheel on one side, a shelf of pieces on the other
  const wheel = new THREE.Group();
  add(wheel, new THREE.CylinderGeometry(0.9, 1.0, 0.9, 16), toon('#8a8f96'), 0, 0.45, 0);
  add(wheel, new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20), toon('#c9ccd0'), 0, 0.96, 0);
  add(wheel, new THREE.CylinderGeometry(0.28, 0.36, 0.5, 14), toon('#b47a56'), 0, 1.27, 0);
  add(wheel, B(0.8, 0.6, 0.8), wood, 1.5, 0.3, 0); // the stool
  wheel.position.set(-4.4, 0.16, zc + 2.2);
  g.add(wheel);
  box(4.6, 0.12, 1.2, 4.4, 1.2, zc + 2.4, wood);
  box(4.6, 0.12, 1.2, 4.4, 2.4, zc + 2.4, wood);
  for (const x of [2.2, 6.6]) box(0.12, 2.5, 1.2, x, 1.25, zc + 2.4, wood);
  const showPiece = (id, x, y) => { const m = new THREE.Group(); CATALOG[id].build(m); m.position.set(x, y, zc + 2.4); m.scale.setScalar(1.3); g.add(m); };
  showPiece(craftId('pot', 'sakura'), 3.0, 1.26);
  showPiece(craftId('felt', 'orange'), 4.4, 1.26);
  showPiece(craftId('candle', 'lavender'), 5.8, 1.26);
  showPiece(craftId('flower', 'cosmos'), 3.4, 2.46);
  showPiece(craftId('pot', 'sea'), 4.8, 2.46);
  showPiece(craftId('candle', 'citrus'), 6.0, 2.46);
  // a chalkboard by the door
  const board = box(1.1, 1.5, 0.1, 2.6, 0.9, zc + D / 2 + 1.4, toon('#3b4a42'));
  board.rotation.x = -0.2;
  g.updateMatrixWorld(true);
  const solid = (x, z, w, d, h) => {
    const c = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld);
    const ex = Math.abs(Math.cos(g.rotation.y)) * w / 2 + Math.abs(Math.sin(g.rotation.y)) * d / 2;
    const ez = Math.abs(Math.sin(g.rotation.y)) * w / 2 + Math.abs(Math.cos(g.rotation.y)) * d / 2;
    city.addColliders([{ min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, h, c.z + ez), enabled: true }]);
  };
  solid(0, zc, W, D, Hh);
  const front = new THREE.Vector3(0, 0, zc + D / 2 + 2).applyMatrix4(g.matrixWorld);
  world.interactables.push({ name: l.purpose, x: front.x, z: front.z, y: 0, r: 4, get label() { return onDoor.label(); }, run: () => onDoor.open() });
  return [{ name: '慢慢手作工坊', x: front.x, z: front.z, kind: 'shop', major: false }];
}

// ---- the panel ----
const css = `
.craft { position: fixed; inset: 0; z-index: 45; display: none; align-items: center; justify-content: center; background: rgba(43,45,51,0.28); }
.craft.show { display: flex; }
.craft .card { width: min(420px, calc(94vw / var(--vz, 1))); max-height: calc(88vh / var(--vz, 1)); overflow: auto; background: #fffaf4; border-radius: 20px; padding: 14px 16px 16px; box-shadow: 0 12px 34px rgba(43,45,51,0.25); font-size: 14px; color: #4a3b33; }
.craft h3 { margin: 0 0 2px; font-size: 18px; display: flex; justify-content: space-between; align-items: center; }
.craft .sub { font-size: 12px; opacity: 0.7; margin-bottom: 10px; }
.craft .cls { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.craft .cls button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 6px; border-radius: 14px; border: 0; background: #f7e8e0; font: inherit; color: inherit; cursor: pointer; }
.craft .cls button:disabled { opacity: 0.45; cursor: default; }
.craft .cls img { width: 64px; height: 64px; }
.craft .cls b { font-size: 15px; }
.craft .cls small { font-size: 11px; opacity: 0.7; line-height: 1.3; text-align: center; }
.craft .kiln { background: #fdf0d8; border-radius: 14px; padding: 8px 10px; margin-bottom: 10px; display: flex; align-items: center; gap: 10px; }
.craft .kiln .q { width: 44px; height: 44px; border-radius: 10px; background: #f1dcc0; display: flex; align-items: center; justify-content: center; font-size: 20px; }
.craft .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 10px; }
.craft .looks button { width: 110px; min-height: 66px; border-radius: 14px; border: 0; font: inherit; cursor: pointer; padding: 6px; color: #4a3b33; }
.craft .looks i { display: block; width: 26px; height: 26px; border-radius: 50%; margin: 0 auto 4px; border: 2px solid #fff; box-shadow: 0 0 0 1px #0002; }
.craft .bar { position: relative; height: 34px; border-radius: 17px; background: #efe3d6; margin: 18px 4px 6px; overflow: hidden; }
.craft .bar .zone { position: absolute; top: 0; bottom: 0; background: #f3b8c4; }
.craft .bar .mark { position: absolute; top: -2px; bottom: -2px; width: 6px; margin-left: -3px; border-radius: 3px; background: #6a4a3a; }
.craft .step { text-align: center; font-size: 15px; margin-top: 6px; }
.craft .dots { text-align: center; font-size: 18px; letter-spacing: 4px; }
.craft .big { display: block; margin: 12px auto 0; min-width: 160px; min-height: 48px; font-size: 17px; }
.craft .reveal { text-align: center; }
.craft .reveal img { width: 128px; height: 128px; }
.craft .aft-row { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; border: 0; border-radius: 16px; background: #f7e8e0; padding: 10px 12px; margin-top: 8px; font: inherit; color: inherit; cursor: pointer; }
.craft .aft-row.off { background: #f1ece6; }
.craft .aft-row:disabled { opacity: 0.5; cursor: default; }
.craft .aft-row .ai { font-size: 30px; }
.craft .aft-row .at { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.craft .aft-row b { font-size: 16px; }
.craft .aft-row small { font-size: 12px; opacity: 0.75; line-height: 1.35; }
.craft .aft-row .aw { color: #c0604a; opacity: 1; }
.craft .aft-row.off .aw { color: #8a7466; }
.craft .aft-row .am { color: #6a8a4a; opacity: 1; }
.craft .aft-row .ag { font-size: 13px; color: #d9778e; white-space: nowrap; }
`;

export function createCraft(scene, { city, world, save, clock, thoughts, needs, give, onChange }) {
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const el = document.createElement('div');
  el.className = 'craft';
  document.body.appendChild(el);
  const S = () => {
    if (!save.data.craft) save.update({ craft: { day: 0, done: 0, kiln: [], made: [] } });
    const s = save.data.craft;
    s.kiln = s.kiln || [];
    s.made = s.made || [];
    return s;
  };
  const persist = () => { save.update({ craft: S() }); onChange?.(); };
  const doneToday = () => (S().day === clock.day ? S().done : 0);
  const openNow = () => clock.dayMin >= OPEN[0] && clock.dayMin < OPEN[1];
  const ready = () => S().kiln.filter((k) => clock.day >= k.ready);
  const waiting = () => S().kiln.filter((k) => clock.day < k.ready);
  // the two colours on offer today for a class (the same all day)
  const offer = (c) => {
    const n = c.looks.length - 1;
    const a = (clock.day * 7 + c.id.length * 3) % n;
    return [c.looks[a], c.looks[(a + 1 + (clock.day % (n - 1))) % n]];
  };
  const close = () => { if (game) return; el.classList.remove('show'); };
  let game = null;

  const door = {
    label() {
      if (ready().length) return `慢慢手作工坊・領取作品（${ready().length} 件）`;
      return openNow() ? '慢慢手作工坊（陶藝・羊毛氈・蠟燭・押花）' : '慢慢手作工坊（12:00～18:00 開課）';
    },
    open: () => show(),
  };

  function show() {
    const left = CRAFT_PER_DAY - doneToday();
    const fish = save.data.fish || 0;
    const why = !openNow() ? '工坊 12:00～18:00 開課（18:00 前進來都可以上）。' : left <= 0 ? '今天已經上了兩堂課，明天再來。' : fish < CRAFT_FEE ? `材料費 ${CRAFT_FEE} 條，小魚乾不夠。` : '';
    const r = ready();
    const w = waiting();
    el.innerHTML = `<div class="card"><h3><span>🏺 慢慢手作工坊</span><button class="chip" data-x>關閉</button></h3>
      <div class="sub">每堂 1 小時・材料費 ${CRAFT_FEE} 條・一天最多 ${CRAFT_PER_DAY} 堂（今天還能上 ${Math.max(0, left)} 堂）</div>
      ${r.length ? `<div class="kiln"><span class="q">🎁</span><span style="flex:1"><b>作品好了！</b><br><small>${r.length} 件等你來拿</small></span><button class="chip buy" data-get>領取</button></div>` : ''}
      ${w.length ? `<div class="kiln"><span class="q">🔥</span><span><b>還在${w.map((k) => CLASSES.find((c) => c.id === k.cls)?.wait).filter((v, i, a) => a.indexOf(v) === i).join('、')}</b><br><small>${w.length} 件，明天以後來拿。會變成什麼樣子呢？</small></span></div>` : ''}
      ${why ? `<div class="sub" style="color:#c0604a">${why}</div>` : ''}
      <div class="cls">${CLASSES.map((c) => `<button data-c="${c.id}" ${why ? 'disabled' : ''}><img src="${thumbOf('item', craftId(c.id, c.looks[0][0]))}" alt=""><b>${c.icon} ${c.name}</b><small>${c.what}</small></button>`).join('')}</div></div>`;
    el.querySelector('[data-x]').onclick = () => close();
    el.querySelector('[data-get]')?.addEventListener('click', () => collect());
    el.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => pickLook(CLASSES.find((c) => c.id === b.dataset.c)); });
    el.classList.add('show');
  }

  function pickLook(c) {
    const [a, b] = offer(c);
    const opts = [[a[0], a[1], a[2], '今天的顏色'], [b[0], b[1], b[2], '今天的顏色'], ['?', '？隨機', 'conic-gradient(#f3b8c4,#a9c8d8,#9fbf8a,#f2c35a,#f3b8c4)', '可能出現稀有花樣']];
    el.innerHTML = `<div class="card"><h3><span>${c.icon} ${c.name}</span><button class="chip" data-x>返回</button></h3>
      <div class="sub">${c.what}。挑一個顏色（作品${c.wait}之後，明天才看得到成品）</div>
      <div class="row looks">${opts.map(([k, n, col, s]) => `<button data-l="${k}" style="background:#f7ede4"><i style="background:${col}"></i><b>${n}</b><br><small>${s}</small></button>`).join('')}</div>
      <div class="sub" style="text-align:center;margin-top:10px">材料費 ${CRAFT_FEE} 條・上課 1 小時</div></div>`;
    el.querySelector('[data-x]').onclick = () => show();
    el.querySelectorAll('[data-l]').forEach((bt) => { bt.onclick = () => start(c, bt.dataset.l); });
  }

  function start(c, look) {
    if ((save.data.fish || 0) < CRAFT_FEE || doneToday() >= CRAFT_PER_DAY || !openNow()) { show(); return; }
    save.addFish(-CRAFT_FEE);
    play('pay');
    onChange?.();
    const startMin = save.data.clock.min;
    game = { c, look, round: 0, hits: 0, x: 0, dir: 1, raf: 0, last: performance.now(), startMin };
    drawRound();
  }
  const ZONES = [0.26, 0.2, 0.15];
  const SPEEDS = [0.55, 0.75, 0.95];
  function drawRound() {
    const g = game;
    const zw = ZONES[g.round];
    g.z0 = 0.15 + Math.random() * (0.7 - zw);
    g.z1 = g.z0 + zw;
    el.innerHTML = `<div class="card"><h3><span>${g.c.icon} ${g.c.name}</span><small>${g.round + 1} / 3</small></h3>
      <div class="step">${g.c.steps[g.round]}</div>
      <div class="bar"><div class="zone" style="left:${g.z0 * 100}%;width:${zw * 100}%"></div><div class="mark"></div></div>
      <div class="sub" style="text-align:center">指針走到粉紅色的地方時按「${g.c.verb}！」（空白鍵也可以）</div>
      <div class="dots">${'●'.repeat(g.hits)}${'○'.repeat(g.round - g.hits)}</div>
      <button class="chip buy big" data-go>${g.c.verb}！</button></div>`;
    const mark = el.querySelector('.mark');
    el.querySelector('[data-go]').onclick = () => hit();
    cancelAnimationFrame(g.raf);
    const tick = (now) => {
      if (game !== g) return;
      const dt = Math.min(0.05, (now - g.last) / 1000);
      g.last = now;
      g.x += g.dir * SPEEDS[g.round] * dt;
      if (g.x > 1) { g.x = 1; g.dir = -1; } else if (g.x < 0) { g.x = 0; g.dir = 1; }
      mark.style.left = `${g.x * 100}%`;
      g.raf = requestAnimationFrame(tick);
    };
    g.last = performance.now();
    g.raf = requestAnimationFrame(tick);
  }
  function hit() {
    const g = game;
    if (!g || g.locked) return;
    g.locked = true;
    const ok = g.x >= g.z0 && g.x <= g.z1;
    if (ok) g.hits++;
    play(ok ? 'ding' : 'bump');
    el.querySelector('.step').textContent = ok ? '很好！' : '啊，有一點歪掉了……';
    setTimeout(() => {
      g.locked = false;
      g.round++;
      if (g.round < 3) drawRound(); else finish();
    }, 700);
  }
  addEventListener('keydown', (e) => { if (game && !game.done && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); e.stopPropagation(); hit(); } }, true);

  function finish() {
    const g = game;
    g.done = true;
    cancelAnimationFrame(g.raf);
    const stars = Math.max(1, g.hits);
    // what it will be (decided now, seen tomorrow)
    const rare = g.c.looks[g.c.looks.length - 1];
    const normal = g.c.looks.slice(0, -1);
    let look;
    if (g.look === '?') look = Math.random() < [0, 0.12, 0.22, 0.35][stars] ? rare : normal[Math.floor(Math.random() * normal.length)];
    else look = stars === 3 && Math.random() < 0.05 ? rare : normal.find((l) => l[0] === g.look) || normal[0];
    const s = S();
    if (s.day !== clock.day) { s.day = clock.day; s.done = 0; }
    s.done += 1;
    s.kiln.push({ cls: g.c.id, look: look[0], stars, ready: clock.day + 1 });
    s.classes = (s.classes || 0) + 1;
    save.data.clock.min = Math.max(save.data.clock.min, g.startMin + 60);
    persist();
    needs?.bump('fun', doneToday() === 1 ? 10 : 5);
    needs?.bump('energy', -4);
    el.innerHTML = `<div class="card"><h3><span>${g.c.icon} 下課囉</span></h3>
      <div class="dots" style="font-size:26px">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <p style="text-align:center">${stars === 3 ? '老師說：「做得好漂亮！」' : stars === 2 ? '老師說：「很不錯喔，有自己的味道。」' : '老師說：「第一次都這樣，下次會更好。」'}</p>
      <p class="sub" style="text-align:center">作品${g.c.wait}中，明天以後回來工坊拿。${g.look === '?' ? '隨機的顏色……會是什麼呢？' : ''}</p>
      <button class="chip buy big" data-ok>好</button></div>`;
    el.querySelector('[data-ok]').onclick = () => { game = null; show(); };
    thoughts?.say(`上完${g.c.name}課了，一個小時一下就過去了。`);
    play('coin', 1);
  }

  function collect() {
    const s = S();
    const r = ready();
    if (!r.length) return;
    s.kiln = s.kiln.filter((k) => clock.day < k.ready);
    const got = r.map((k) => ({ ...k, id: craftId(k.cls, k.look) }));
    const fresh = [];
    for (const k of got) {
      give?.({ kind: 'furniture', key: k.id, n: 1 });
      if (!s.made.includes(k.id)) { s.made.push(k.id); fresh.push(k.id); }
    }
    persist();
    play('ding');
    let i = 0;
    const showOne = () => {
      const k = got[i];
      const it = CATALOG[k.id];
      el.innerHTML = `<div class="card reveal"><h3><span>🎁 ${k.cls === 'pot' ? '出窯囉' : '作品好了'} ${got.length > 1 ? `（${i + 1}/${got.length}）` : ''}</span></h3>
        <img src="${thumbOf('item', k.id)}" alt="">
        <p><b style="font-size:17px">${it.name}</b>${it.rare ? '<br><b style="color:#d9778e">✨ 稀有花樣！</b>' : ''}${fresh.includes(k.id) ? '<br><small>圖鑑「手作作品」新增一件</small>' : ''}</p>
        <p class="sub">已經放進倉庫，布置的時候可以擺出來。</p>
        <button class="chip buy big" data-n>${i + 1 < got.length ? '下一件' : '好'}</button></div>`;
      el.querySelector('[data-n]').onclick = () => { i++; if (i < got.length) showOne(); else show(); };
      if (it.rare) play('coin', 3);
    };
    showOne();
  }

  const places = city.lots.filter((q) => q.purpose === 'craftShop' || q.purpose === 'craftShopY').flatMap((l) => drawShop(scene, city, world, l, door));
  return { places: () => places, show, close, get open() { return el.classList.contains('show'); }, debug: { S, finishNow: (stars = 3) => { if (game) { game.hits = stars; game.round = 2; finish(); } }, ready } };
}
