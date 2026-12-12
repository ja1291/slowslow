// 慢慢捷運 (James 2026-12-06「我接下來想做開通捷運的計畫」, then「捷運地下化，移動方式為傳送」).
//
// Every station is entered from the street (the stretches that are raised in reality also get a
// viaduct to look at, mrt-viaduct.js): on the street there is each station's entrances (a kiosk
// over the stairs down, a name post with the lines' colours). Trains are only seen up on the raised
// stretches (mrt-trains.js, James 2026-12-12). A station is a
// 城市建設 lot of its own kind (civic.js `kind: 'mrt'`): the player pays for it like any other lot,
// and when two neighbouring stops of a line are both built, that stretch runs from 07:00 the next
// morning. Riding is a teleport: walk up to an entrance, pick a stop, fade out, fade in there with
// the clock moved on (main.js visitorsTravel is the model).
//
// This file: the look of an entrance (three versions × three station themes), the entrances that
// come with a station besides its 預定地, which stretches run, and the ride. Tables: mrt-data.js.
import * as THREE from 'three';
import { toon } from '../parts.js';
import { MRT_LINES, MRT_STATIONS, entrancesOf, entranceLot, stationAt, coursePart } from './mrt-data.js';
import { play as sfx } from './sfx.js';
import { makePerson } from './npc.js';
import { createMrtViaducts } from './mrt-viaduct.js';
import { createMrtTrains } from './mrt-trains.js';

export { MRT_LINES, MRT_STATIONS };

// the three versions of an entrance (same price; a built one changes for half, like every lot)
export const MRT_OPTS = {
  glass: { name: '玻璃弧頂出入口', desc: '鋼架和玻璃的弧形屋頂，白天很亮，下雨也淋不到。' },
  brick: { name: '紅磚拱門出入口', desc: '紅磚砌的拱門和矮牆，像老車站的樣子。' },
  wood: { name: '木構綠屋頂出入口', desc: '木頭柱子撐著綠色斜屋頂，屋簷下可以躲太陽。' },
};
// 站內外觀主題 (picked in the 縫合任務「捷運路網規劃」; 300 條 to change): the colours and the little
// extras of every entrance this player builds
export const MRT_THEMES = {
  cat: { name: '貓咪彩繪站', desc: '牆上畫滿貓掌和貓臉，粉粉的顏色。', wall: '#f6e3d8', trim: '#e58a9a', accent: '#f2b84b', floor: '#e9d9cf' },
  green: { name: '綠色植栽站', desc: '出入口兩邊種滿植物，像走進小花園。', wall: '#eef0e4', trim: '#5f9a57', accent: '#8fbf6a', floor: '#d9dccb' },
  tile: { name: '復古磁磚站', desc: '藍綠色的小磁磚和奶油色牆面，老車站的味道。', wall: '#f1ead8', trim: '#2f8f8a', accent: '#d9a441', floor: '#d8cdb6' },
};
export const MRT_THEME_COST = 300;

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
const C = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
// the 慢慢捷運 mark: a round face with two cat ears and an M of two tunnels (the game's own)
export function drawMark(g, cx, cy, r, bg = '#2b3a55', fg = '#ffffff') {
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(cx - r * 0.86, cy - r * 0.5); g.lineTo(cx - r * 0.72, cy - r * 1.28); g.lineTo(cx - r * 0.2, cy - r * 0.92);
  g.moveTo(cx + r * 0.86, cy - r * 0.5); g.lineTo(cx + r * 0.72, cy - r * 1.28); g.lineTo(cx + r * 0.2, cy - r * 0.92);
  g.fill();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = fg;
  g.lineWidth = r * 0.2;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(cx - r * 0.52, cy + r * 0.42); g.lineTo(cx - r * 0.52, cy - r * 0.3); g.lineTo(cx, cy + r * 0.2); g.lineTo(cx + r * 0.52, cy - r * 0.3); g.lineTo(cx + r * 0.52, cy + r * 0.42);
  g.stroke();
}
export function markSvg(size = 20, bg = '#2b3a55') {
  return `<svg class="mrt-mark" width="${size}" height="${size}" viewBox="-12 -14 24 26"><path d="M-8.6 -5 L-7.2 -12.8 L-2 -9.2Z M8.6 -5 L7.2 -12.8 L2 -9.2Z" fill="${bg}"/><circle r="10" fill="${bg}"/><path d="M-5.2 4.2V-3L0 2L5.2 -3V4.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
// the sign over the stairs: mark, 慢慢捷運 ○○站, the lines' colours underneath
function signTex(station) {
  const S = MRT_STATIONS[station];
  return canvasTex(`sign:${station}`, 512, 128, (g, w, h) => {
    g.fillStyle = '#2b3a55';
    g.fillRect(0, 0, w, h);
    const lines = S.lines;
    lines.forEach((ln, i) => { g.fillStyle = MRT_LINES[ln].color; g.fillRect((w * i) / lines.length, h - 18, w / lines.length + 1, 18); });
    drawMark(g, 62, 58, 34, '#ffffff', '#2b3a55');
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.font = `bold 26px ${FONT}`;
    g.fillText('慢慢捷運', 116, 30);
    const name = `${S.name}站`;
    let px = 54;
    g.font = `bold ${px}px ${FONT}`;
    while (g.measureText(name).width > w - 130 && px > 26) { px -= 2; g.font = `bold ${px}px ${FONT}`; }
    g.fillText(name, 114, 78);
  });
}
// the name post: the station's name top to bottom
function postTex(station) {
  const S = MRT_STATIONS[station];
  return canvasTex(`post:${station}`, 96, 384, (g, w, h) => {
    g.fillStyle = '#f7f4ec';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b3a55';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const name = S.name;
    const px = Math.min(64, Math.floor((h - 30) / name.length) - 4);
    g.font = `bold ${px}px ${FONT}`;
    const step = Math.min(px + 6, (h - 20) / name.length);
    name.split('').forEach((ch, i) => g.fillText(ch, w / 2, h / 2 + (i - (name.length - 1) / 2) * step));
  });
}
// the way down: steps going dark, as a picture on the floor and the back wall
function stairTex() {
  return canvasTex('stairs', 128, 256, (g, w, h) => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const v = Math.round(150 * (1 - k) ** 1.5 + 14);
      g.fillStyle = `rgb(${v},${v},${Math.round(v * 1.04)})`;
      g.fillRect(0, h - ((i + 1) * h) / n, w, h / n + 1);
      g.fillStyle = `rgba(255,220,120,${0.55 * (1 - k)})`;
      g.fillRect(0, h - (i * h) / n - 5, w, 4);
    }
  });
}
function darkTex() {
  return canvasTex('dark', 32, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#0d0f14');
    gr.addColorStop(1, '#05060a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}
// 貓咪彩繪: paws and little faces
function pawTex(T) {
  return canvasTex(`paw:${T.trim}`, 256, 128, (g, w, h) => {
    g.fillStyle = T.wall;
    g.fillRect(0, 0, w, h);
    const paw = (x, y, s, c) => {
      g.fillStyle = c;
      g.beginPath(); g.ellipse(x, y + s * 0.3, s * 0.62, s * 0.5, 0, 0, Math.PI * 2); g.fill();
      for (const [dx, dy] of [[-0.62, -0.32], [-0.22, -0.66], [0.22, -0.66], [0.62, -0.32]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, s * 0.22, 0, Math.PI * 2); g.fill(); }
    };
    [[36, 44, 17, T.trim], [98, 86, 13, T.accent], [158, 40, 16, T.accent], [214, 84, 15, T.trim], [126, 30, 8, T.trim], [60, 100, 8, T.accent]].forEach(([x, y, s, c]) => paw(x, y, s, c));
  });
}
// 復古磁磚: a band of little tiles
function tileTex(T) {
  return canvasTex(`tile:${T.trim}`, 256, 64, (g, w, h) => {
    g.fillStyle = '#f4efe2';
    g.fillRect(0, 0, w, h);
    const cols = [T.trim, '#58b0a8', T.accent, '#f4efe2', T.trim, '#1f6f6b'];
    let k = 0;
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { g.fillStyle = cols[(k++ * 7 + (y / 16) * 3) % cols.length]; g.fillRect(x + 1, y + 1, 14, 14); }
  });
}
const pic = (tex, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));

// One entrance, built round the lot's centre (local +z faces the road). The stairs go down towards
// −z. opt: glass | brick | wood. theme: cat | green | tile. phase (台北車站 only): 1 the entrance,
// 2 the 地下街 plaza round it, 3 (null = finished) the big glass roof. `second`: one of the
// station's other entrances (no plaza or roof of its own).
export function buildEntrance(g, opt = 'glass', { station = 'xikun', theme = 'cat', phase = null, second = false } = {}) {
  const S = MRT_STATIONS[station] || MRT_STATIONS.xikun;
  const T = MRT_THEMES[theme] || MRT_THEMES.cat;
  const big = !!S.big && !second;
  const W = 5.2; // the stairwell, outside
  const D = 4.2;
  const H = 1.15; // parapet
  const z0 = big ? -1.5 : -0.2; // the well's centre on the lot
  const e = new THREE.Group();
  e.position.z = z0;
  g.add(e);
  // the floor of the well: steps going dark, and the dark at the back
  const steps = pic(stairTex(), W - 0.5, D - 0.3);
  steps.rotation.x = -Math.PI / 2;
  steps.rotation.z = Math.PI;
  steps.position.set(0, 0.06, 0);
  e.add(steps);
  const back = pic(darkTex(), W - 0.5, 2.3);
  back.position.set(0, 1.15, -D / 2 + 0.3);
  e.add(back);
  const wallMat = opt === 'brick' ? '#b5593c' : opt === 'wood' ? '#c9a071' : T.wall;
  // parapet on three sides (open to the road)
  const sideMat = theme === 'cat' && opt !== 'brick' ? new THREE.MeshLambertMaterial({ map: pawTex(T) }) : M(wallMat);
  for (const s of [-1, 1]) {
    add(e, B(0.3, H, D), sideMat, s * (W / 2 - 0.15), H / 2, 0);
    add(e, B(0.42, 0.12, D + 0.1), T.trim, s * (W / 2 - 0.15), H + 0.06, 0);
  }
  add(e, B(W, 2.5, 0.3), wallMat, 0, 1.25, -D / 2 + 0.15);
  if (theme === 'tile') {
    for (const s of [-1, 1]) { const t = pic(tileTex(T), D, 0.5); t.rotation.y = (s * Math.PI) / 2; t.position.set(s * (W / 2 + 0.01), H - 0.32, 0); e.add(t); }
  }
  if (theme === 'green') {
    for (const s of [-1, 1]) {
      add(e, B(0.8, 0.55, D - 0.4), '#8a6a4a', s * (W / 2 + 0.5), 0.28, 0);
      for (let k = 0; k < 4; k++) add(e, new THREE.SphereGeometry(0.42 + (k % 2) * 0.1, 8, 6), k % 2 ? '#4f8a3a' : T.accent, s * (W / 2 + 0.5), 0.75, -D / 2 + 0.7 + k * 0.95);
    }
  }
  // handrail down the middle
  add(e, B(0.08, 0.08, D - 0.8), '#c9ccd0', 0, 0.95, -0.1).rotation.x = 0.12;
  for (const z of [1.3, -0.2]) add(e, B(0.07, 0.9, 0.07), '#c9ccd0', 0, 0.5, z);
  // the roof
  if (opt === 'glass') {
    const glass = new THREE.MeshLambertMaterial({ color: '#bfe0ea', transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(W / 2 + 0.25, W / 2 + 0.25, D + 0.9, 18, 1, true, -Math.PI / 2, Math.PI), glass);
    arch.rotation.x = Math.PI / 2;
    arch.position.set(0, 1.9, 0.2);
    e.add(arch);
    for (const z of [-D / 2 - 0.2, 0.2, D / 2 + 0.6]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(W / 2 + 0.25, 0.09, 6, 18, Math.PI), M('#eef1f3'));
      hoop.position.set(0, 1.9, z);
      e.add(hoop);
    }
    for (const s of [-1, 1]) for (const z of [-D / 2 - 0.2, D / 2 + 0.6]) add(e, C(0.09, 0.09, 1.9, 8), '#eef1f3', s * (W / 2 + 0.25), 0.95, z);
    add(e, B(W + 0.7, 0.14, 0.14), T.trim, 0, 1.9, D / 2 + 0.6);
  } else if (opt === 'brick') {
    for (const s of [-1, 1]) add(e, B(0.7, 3.3, 0.7), '#b5593c', s * (W / 2 - 0.05), 1.65, D / 2 + 0.1);
    const ar = new THREE.Mesh(new THREE.TorusGeometry(W / 2 - 0.05, 0.36, 6, 16, Math.PI), M('#a44d33'));
    ar.position.set(0, 3.1, D / 2 + 0.1);
    ar.castShadow = true;
    e.add(ar);
    add(e, B(W + 1.1, 0.3, D + 1.1), '#8f4630', 0, 3.55 + (W / 2) * 0.55, 0.1);
    add(e, B(W + 0.6, (W / 2) * 0.55 + 0.5, 0.5), '#b5593c', 0, 3.3 + (W / 2) * 0.28, -D / 2 + 0.15);
    for (const s of [-1, 1]) add(e, B(0.5, 3.3 + (W / 2) * 0.55, 0.5), '#b5593c', s * (W / 2 - 0.05), (3.3 + (W / 2) * 0.55) / 2, -D / 2 + 0.15);
    add(e, B(1.1, 0.5, 0.5), T.accent, 0, 3.3 + (W / 2) * 0.55 - 0.5, D / 2 + 0.2); // keystone
  } else {
    for (const s of [-1, 1]) for (const z of [-D / 2 + 0.1, D / 2 + 0.3]) add(e, B(0.28, 3.1, 0.28), '#8a623c', s * (W / 2 - 0.05), 1.55, z);
    for (const s of [-1, 1]) {
      const r = add(e, B(W / 2 + 0.9, 0.16, D + 1.5), '#4f8a5a', s * (W / 4 + 0.15), 3.55, 0.1);
      r.rotation.z = -s * 0.36;
    }
    add(e, B(0.3, 0.3, D + 1.6), '#3c6e47', 0, 4.03, 0.1);
    add(e, B(W + 0.2, 0.2, 0.2), '#8a623c', 0, 3.1, D / 2 + 0.3);
    add(e, B(W + 0.2, 0.2, 0.2), '#8a623c', 0, 3.1, -D / 2 + 0.1);
  }
  // the sign over the way in
  const signY = opt === 'glass' ? 2.75 : opt === 'brick' ? 2.45 : 2.65;
  const sg = pic(signTex(station), 3.6, 0.9);
  sg.position.set(0, signY, D / 2 + (opt === 'brick' ? 0.5 : 0.72));
  e.add(sg);
  add(e, B(3.7, 1.0, 0.08), '#1f2a40', 0, signY, D / 2 + (opt === 'brick' ? 0.45 : 0.67));
  // the name post by the kerb: a round plate for each line, the name down the post
  const px = -(W / 2 + 0.9); // (left of the way in: the lot's notice board stands on the right)
  const pz = z0 + D / 2 + (big ? 2.2 : -0.7);
  add(g, B(0.5, 3.3, 0.22), '#f7f4ec', px, 1.65, pz);
  const nm = pic(postTex(station), 0.44, 1.9);
  nm.position.set(px, 1.25, pz + 0.12);
  g.add(nm);
  S.lines.forEach((ln, i) => {
    const d = add(g, C(0.3, 0.3, 0.1, 18), MRT_LINES[ln].color, px, 3.0 - i * 0.02 + (S.lines.length > 1 ? 0 : 0), pz + 0.14 + i * 0.001);
    d.rotation.x = Math.PI / 2;
    d.position.y = 2.75 + (S.lines.length - 1) * 0.33 - i * 0.66 + 0.35;
  });
  add(g, B(0.7, 0.14, 0.4), T.trim, px, 0.07, pz);
  if (!big) return;
  // 台北車站: the second phase lays the 地下街 plaza round the entrance (paving, the sunken court's
  // rail, benches); the third puts the big glass roof over all of it
  const ph = phase == null ? 3 : phase + 1; // phases done (while paying for the next one)
  if (ph >= 2) {
    const pv = add(g, new THREE.PlaneGeometry(15, 11).rotateX(-Math.PI / 2), T.floor, 0, 0.05, 0);
    pv.castShadow = false;
    for (let k = -3; k <= 3; k++) add(g, new THREE.PlaneGeometry(0.1, 11).rotateX(-Math.PI / 2), T.trim, k * 2.1, 0.06, 0).castShadow = false;
    for (const s of [-1, 1]) {
      add(g, B(2.4, 0.18, 0.7), '#a0764a', s * 5.6, 0.62, 3.6);
      for (const q of [-1, 1]) add(g, B(0.18, 0.6, 0.6), '#6b5040', s * 5.6 + q * 1.0, 0.3, 3.6);
      add(g, C(0.5, 0.6, 0.7, 10), '#b9b3a6', s * 5.9, 0.35, -3.8);
      add(g, new THREE.SphereGeometry(0.75, 10, 8), '#4f8a3a', s * 5.9, 1.15, -3.8);
    }
    const info = pic(canvasTex('tpeInfo', 256, 128, (c, w, h) => { c.fillStyle = '#2b3a55'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `bold 34px ${FONT}`; c.textAlign = 'center'; c.fillText('站前地下街', w / 2, 52); c.font = `22px ${FONT}`; c.fillText('板南線・淡水信義線', w / 2, 96); }), 2.4, 1.2);
    info.position.set(-5.6, 1.9, 1.2);
    g.add(info);
    add(g, B(0.14, 1.3, 0.14), '#8a9096', -5.6, 0.65, 1.15);
  }
  if (ph >= 3) {
    const glass = new THREE.MeshLambertMaterial({ color: '#cfe9f2', transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide });
    for (const [x, z] of [[-6.6, -4.6], [6.6, -4.6], [-6.6, 4.6], [6.6, 4.6]]) add(g, C(0.22, 0.28, 6.4, 10), '#eef1f3', x, 3.2, z);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.4, 10.4, 24, 1, true, -Math.PI / 2 + 0.5, Math.PI - 1.0), glass);
    roof.rotation.x = Math.PI / 2;
    roof.position.set(0, 0.9, 0);
    g.add(roof);
    for (const z of [-5.2, -1.7, 1.7, 5.2]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.12, 6, 20, Math.PI - 1.0), M('#eef1f3'));
      hoop.rotation.z = 0.5;
      hoop.position.set(0, 0.9, z);
      g.add(hoop);
    }
    for (const s of [-1, 1]) add(g, B(0.2, 0.2, 10.6), '#eef1f3', s * 6.6, 6.4, 0);
  }
}
// what is solid on an entrance: the two side walls and the back (the way in stays open)
export const ENTRANCE_SOLIDS = (big) => { const z = big ? -1.5 : -0.2; return [[-2.45, z, 0.3, 1.2, 4.2], [2.45, z, 0.3, 1.2, 4.2], [0, z - 1.95, 5.2, 2.5, 0.3]]; };

// ---- the route map (the 🚇 捷運 tab, and the pick-a-stop panel): a drawn diagram, not to scale ----
// where each station sits on the diagram (grid units) and which way its name goes
const MAP_AT = {
  tamsui: [1, 0.2, 'r'], beitou: [3, 1.3, 'r'], shilin: [4.4, 2.6, 'r'], yuanshan: [5, 3.9, 'r'], minquan: [5, 5.1, 'tr'],
  tpe: [5, 7, 'tl'], cks: [5, 9, 'l'], daanpark: [7, 9, 't'], t101: [9.5, 9, 't'],
  xikun: [0.2, 10.6, 'b'], banqiao: [1.5, 9.5, 'l'], longshan: [3.4, 7.6, 'b'], zxfx: [7.5, 7, 't'], cityhall: [9.5, 7, 't'],
  nanshijiao: [4, 13.3, 'l'], dingxi: [4.5, 11.8, 'l'], guting: [5.6, 10.3, 'r'], daqiaotou: [3.7, 5.1, 't'], sanchong: [2.3, 5.1, 't'], luzhou: [0.9, 3.7, 't'],
  xindian: [7.2, 13.6, 'r'], dapinglin: [7.2, 12.2, 'r'], jingmei: [6.6, 11.2, 'r'], ximen: [4, 8.5, 'l'], beimen: [4.1, 6.2, 'l'],
  zoo: [9.6, 12, 'b'], techbuilding: [7.5, 10.2, 'r'],
  xinbeiind: [0.9, 6.6, 'b'], zhonghe: [3, 11.6, 'b'],
};
// a bend between two stops, where the straight line would run on top of another line
const MAP_VIA = { 'O:guting-minquan': [[6.3, 8.6], [6.3, 5.7]] };
const GX = 33;
const GY = 32;
const mp = ([x, y]) => [Math.round(x * GX + 22), Math.round(y * GY + 20)];
// state(k): 'locked' | 'open' | 'busy' | 'built' | 'here'; running(ln, a, b): the stretch runs;
// can(k): the stop can be tapped (default: all)
export function mapSvg({ state, running, can = () => true, note = () => '' }) {
  const W = 10 * GX + 44;
  const H = Math.round(13.6 * GY + 44);
  let out = `<svg class="mrt-map" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family='${FONT.replace(/"/g, '')}'>`;
  for (const [ln, L] of Object.entries(MRT_LINES)) {
    for (let i = 0; i < L.stops.length - 1; i++) {
      const a = L.stops[i];
      const b = L.stops[i + 1];
      const pts = [MAP_AT[a], ...(MAP_VIA[`${ln}:${a}-${b}`] || []), MAP_AT[b]].map(mp);
      const on = running(ln, a, b);
      out += `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${L.color}" stroke-width="${on ? 6 : 3}" stroke-linecap="round" stroke-linejoin="round" ${on ? '' : 'stroke-dasharray="2 7" opacity="0.5"'}/>`;
    }
  }
  for (const [k, S] of Object.entries(MRT_STATIONS)) {
    const [x, y] = mp(MAP_AT[k]);
    const st = state(k);
    const r = S.hub ? 8 : 6;
    const col = MRT_LINES[S.lines[0]].color;
    const dot = st === 'built' ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${S.hub ? '#2b3a55' : col}" stroke="#fff" stroke-width="2.5"/>`
      : st === 'here' ? `<circle cx="${x}" cy="${y}" r="${r + 2}" fill="#fff" stroke="#e0483a" stroke-width="4"/>`
        : st === 'busy' ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6d76a" stroke="#8a6a1a" stroke-width="2"/><text x="${x}" y="${y + 3.5}" font-size="9" text-anchor="middle">🚧</text>`
          : st === 'open' ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${col}" stroke-width="3"/>`
            : `<circle cx="${x}" cy="${y}" r="${r - 1}" fill="#c9c6bf" stroke="#a9a59c" stroke-width="1.5"/>`;
    const side = MAP_AT[k][2];
    const dx = side.includes('r') ? r + 4 : side.includes('l') ? -r - 4 : 0;
    const dy = side.includes('t') ? -r - 4 : side.includes('b') ? r + 12 : 4;
    const anchor = side.includes('r') ? 'start' : side.includes('l') ? 'end' : 'middle';
    const nt = note(k);
    out += `<g class="mrt-stop${can(k) ? ' can' : ''}" data-k="${k}">${dot}<circle cx="${x}" cy="${y}" r="15" fill="transparent"/>`
      + `<text x="${x + dx}" y="${y + dy}" font-size="11" font-weight="700" text-anchor="${anchor}" fill="${st === 'locked' ? '#9a958b' : '#3a2f28'}" stroke="#fffaf0" stroke-width="3" paint-order="stroke">${S.name}${nt ? `<tspan font-size="9" font-weight="400"> ${nt}</tspan>` : ''}</text></g>`;
  }
  return `${out}</svg>`;
}

const READY_AT = 7 * 60;
const NEAR_STATION = 120; // 捷運沿線: this player's own places this near a running station pay 0.5% more

export function createMrt(scene, { city, civic = null, save = null, clock = null, mail = null, phone = null, thoughts = null, player = null, world = null, needs = null, travel = null, inVehicle = () => false, panel = null, card = null, previewAll = false }) {
  const root = new THREE.Group();
  scene.add(root);
  // where every entrance stands: { station, i, L (the city lot), g }
  const entrances = [];
  for (const k of Object.keys(MRT_STATIONS)) {
    for (let i = 0; i < entrancesOf(k); i++) {
      const L = city.lots.find((l) => l.purpose === entranceLot(k, i));
      if (L) entrances.push({ station: k, i, L, x: L.x, z: L.z, g: null, key: '', solids: [] });
    }
  }
  const mainOf = (k) => entrances.find((e) => e.station === k && e.i === 0) || null;
  function place(e, opt, theme, phase = null) {
    if (e.g) { root.remove(e.g); e.g.traverse((o) => o.geometry?.dispose()); e.g = null; }
    for (const b of e.solids) b.enabled = false;
    e.solids = [];
    if (!opt) return;
    const g = new THREE.Group();
    g.position.set(e.L.x, 0, e.L.z);
    g.rotation.y = Math.atan2(-e.L.nx, -e.L.nz); // local +z faces the road
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(e.L.w, e.L.d).rotateX(-Math.PI / 2), toon((MRT_THEMES[theme] || MRT_THEMES.cat).floor));
    pv.position.y = 0.035;
    pv.receiveShadow = true;
    g.add(pv);
    buildEntrance(g, opt, { station: e.station, theme, phase, second: e.i > 0 });
    root.add(g);
    g.updateMatrixWorld(true);
    e.g = g;
    // the side walls and the back are solid
    const c = Math.abs(Math.cos(g.rotation.y));
    const s = Math.abs(Math.sin(g.rotation.y));
    for (const [lx, lz, w, h, d] of ENTRANCE_SOLIDS(false)) {
      const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
      const ex = (c * w + s * d) / 2;
      const ez = (s * w + c * d) / 2;
      const box = { min: new THREE.Vector3(p.x - ex, 0, p.z - ez), max: new THREE.Vector3(p.x + ex, h, p.z + ez), enabled: true };
      e.solids.push(box);
    }
    city.addColliders(e.solids);
  }
  // ?mrt=1 (第 1 期): every entrance drawn as if built, to look at where they ended up
  if (previewAll || !civic) {
    if (previewAll) {
      const opts = Object.keys(MRT_OPTS);
      const themes = Object.keys(MRT_THEMES);
      for (const e of entrances) { const k = Object.keys(MRT_STATIONS).indexOf(e.station); place(e, opts[k % 3], themes[Math.floor(k / 3) % 3]); }
    }
    const viaducts = createMrtViaducts(root, city);
    if (previewAll) viaducts.sync(() => true);
    const trains = createMrtTrains(root, viaducts);
    return { entrances, mainOf, place, viaducts, trains, deckAt: viaducts.deckAt, mapLines: () => ({ key: '', lines: [], stops: [] }), update(dt, { indoors = false } = {}) { root.visible = !indoors; if (previewAll) trains.update(dt, { running: () => true, cat: player?.pos }); } };
  }

  const lotId = (k) => `mrt_${k}`;
  const built = (k) => civic.built(lotId(k)); // anybody's (a shared world: the other player's stations count)
  const MR = () => {
    const m = save.data.mrt || (save.data.mrt = {});
    m.open = m.open || {}; // 'BL:xikun-banqiao' → the day it started running
    m.wait = m.wait || {}; // … → the minute it will (07:00 the morning after both ends are built)
    return m;
  };
  const persist = () => save.update({ mrt: MR() });
  const segKey = (ln, a, b) => `${ln}:${a}-${b}`;
  const pairs = () => Object.entries(MRT_LINES).flatMap(([ln, L]) => L.stops.slice(0, -1).map((a, i) => [ln, a, L.stops[i + 1]]));
  const running = (ln, a, b) => !!MR().open[segKey(ln, a, b)] && !!built(a) && !!built(b);
  // every running stretch: [line, a, b]
  const segments = () => pairs().filter(([ln, a, b]) => running(ln, a, b));
  const stationRuns = (k) => pairs().some(([ln, a, b]) => (a === k || b === k) && running(ln, a, b));
  function stationNear(p, far = 14) {
    let best = null;
    for (const e of entrances) {
      if (!built(e.station)) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < far && (!best || d < best.d)) best = { station: e.station, e, d };
    }
    return best;
  }

  // ---- 通車: both ends of a stretch built → it runs from 07:00 the next morning ----
  function checkOpen() {
    const m = MR();
    const now = clock.total;
    let dirty = false;
    for (const [ln, a, b] of pairs()) {
      const key = segKey(ln, a, b);
      if (m.open[key]) continue;
      if (!built(a) || !built(b)) { if (m.wait[key]) { delete m.wait[key]; dirty = true; } continue; }
      if (m.wait[key] == null) { m.wait[key] = (Math.floor(now / 1440) + 1) * 1440 + READY_AT; dirty = true; continue; }
      if (now < m.wait[key]) continue;
      delete m.wait[key];
      m.open[key] = clock.day;
      dirty = true;
      opened(ln, a, b);
    }
    if (dirty) { persist(); civic.render(); }
  }
  // the morning a stretch starts running: 高市長 writes, and a 通車典禮 letter with the 完工紅包 (a
  // tenth of what this player paid for the stations at its two ends, once for each station)
  function opened(ln, a, b) {
    const L = MRT_LINES[ln];
    const m = MR();
    m.feted = m.feted || {};
    let gift = 0;
    for (const k of [a, b]) {
      if (m.feted[k] || !civic.ownBuilt(lotId(k))) continue;
      m.feted[k] = clock.day;
      gift += Math.round(civic.fishOf(lotId(k)) * 0.1);
    }
    const A = MRT_STATIONS[a].name;
    const Bn = MRT_STATIONS[b].name;
    phone?.receive('gao', `${L.name}「${A}－${Bn}」今天早上通車了！市長剛剛去剪綵，第一班車坐滿了人。🚇`);
    thoughts?.say(`${L.name}的${A}到${Bn}通車了！走到出入口就能搭。`);
    mail?.post({
      id: `mrt-open-${ln}-${a}-${b}`, title: `通車典禮：${L.name} ${A}－${Bn}`, from: '高市長', date: `第 ${clock.day} 天`,
      body: `林慢慢你好：\n\n慢慢捷運${L.name}「${A}站－${Bn}站」今天早上 7 點正式通車！第一班車開出去的時候，月台上的大家都在拍手。\n\n走到出入口，選「🚇 搭捷運」就能搭。整條線都在地下，一下子就到了。${gift ? `\n\n隨信附上通車紅包 ${gift} 條（你捐建的車站花費的一成）。` : ''}\n\n謝謝你讓城市接得更近。`,
      ...(gift ? { gifts: [{ kind: 'fish', n: gift }] } : {}),
    });
  }

  // ---- the station's other entrances: they come with the station, drawn like its 預定地 ----
  function drawSeconds() {
    for (const e of entrances) {
      if (!e.i) continue;
      const id = lotId(e.station);
      const opt = civic.built(id) || null;
      const key = opt ? `${opt}|${civic.themeOf(id)}` : '';
      if (e.key === key) continue;
      e.key = key;
      place(e, opt, opt ? civic.themeOf(id) : null);
    }
  }
  civic.setOnTheme?.(() => drawSeconds());

  // ---- 捷運沿線: +0.5% 回饋金 for this player's places near a station that runs ----
  // (starts as {}: with no station running the key stays '' and the cache was never made, so
  // `id in null` threw inside the morning 回饋金 letter and that day's letter was lost.
  // Player report 2026-12-06, days 44–46)
  let nearCache = {};
  let nearKey = '';
  civic.setRateBonus2?.((id) => {
    if (id.startsWith('mrt_')) return 0;
    const live = Object.keys(MRT_STATIONS).filter(stationRuns);
    const key = live.join(',');
    if (key !== nearKey) { nearKey = key; nearCache = {}; }
    if (!(id in nearCache)) {
      const s = civic.sites[id];
      nearCache[id] = !!s && live.some((k) => { const e = mainOf(k); return e && Math.hypot(e.x - s.x, e.z - s.z) < NEAR_STATION; });
    }
    return nearCache[id] ? 0.005 : 0;
  });

  // ---- the 🚇 捷運 tab: the route map; a tap on a stop opens its lot ----
  const stateOfStop = (k) => {
    const id = lotId(k);
    const s = civic.stateOf(id);
    if (s === 'busy' && !built(k)) return 'busy';
    if (built(k)) return 'built';
    return civic.lotOpen(id) ? 'open' : 'locked';
  };
  civic.setMrtView?.(({ list, row, open, status, rush, rushCost }) => {
    // 分線 (James 2026-12-06): which lines are this player's to build
    const sp = civic.mrtSplit?.();
    if (sp) {
      const names = (ls) => ls.map((ln) => `<span class="mrt-chip" style="background:${MRT_LINES[ln].color}"></span>${MRT_LINES[ln].name}`).join('　');
      row(`我的路線（${sp.side === 'yonghe' ? '永和' : '金門街'}起始）`, `${names(sp.mine)}<br>${sp.partner ? `另外三條是${sp.partner}的路線，由${sp.partner}來蓋；兩邊共用的轉乘站先捐先得。蓋好通車的段大家都能搭。` : sp.otherOpen ? `自己的三條都全線通車了，另外三條也可以蓋：${names(sp.other)}` : `另外三條（${names(sp.other)}）要等自己的三條全線通車才開放：${sp.full}/3。`}`, []);
    }
    const li = document.createElement('li');
    li.className = 'mrt-map-row';
    li.innerHTML = mapSvg({ state: stateOfStop, running }) + '<p class="mrt-legend"><span><i class="d built"></i>蓋好</span><span><i class="d busy"></i>施工中</span><span><i class="d open"></i>可以捐建</span><span><i class="d locked"></i>還沒開放</span><span><i class="l on"></i>通車</span><span><i class="l off"></i>未通</span>　點車站看細節</p>';
    li.querySelectorAll('.mrt-stop').forEach((el) => { el.onclick = () => open(lotId(el.dataset.k)); });
    list.appendChild(li);
    // what is being built or paid for right now, then each line's progress
    for (const k of Object.keys(MRT_STATIONS)) {
      const id = lotId(k);
      const s = civic.stateOf(id);
      if (civic.foreignLot(id) || !['busy', 'queued', 'funding', 'rebuildFund'].includes(s)) continue;
      row(`${MRT_STATIONS[k].name}站`, status(id), [...(s === 'busy' ? [[`🔨 趕工 ${rushCost(id)} 條`, () => rush(id), false]] : []), ['看看', () => open(id), true]]);
    }
    const m = MR();
    for (const [ln, L] of Object.entries(MRT_LINES)) {
      const done = L.stops.filter((k) => built(k)).length;
      const segs = L.stops.slice(0, -1).map((a, i) => [a, L.stops[i + 1]]);
      const run = segs.filter(([a, b]) => running(ln, a, b)).length;
      const soon = segs.filter(([a, b]) => m.wait[segKey(ln, a, b)] != null).map(([a, b]) => `${MRT_STATIONS[a].name}－${MRT_STATIONS[b].name}`);
      row(`<span class="mrt-chip" style="background:${L.color}"></span>${L.name}`, `車站 ${done}/${L.stops.length}・通車 ${run}/${segs.length} 段${soon.length ? `・明天早上 7 點通車：${soon.join('、')}` : ''}<br>${L.stops.map((k) => MRT_STATIONS[k].name).join(' → ')}`, []);
    }
  });

  // ---- riding: a teleport (James 2026-12-06「移動方式為傳送」) ----
  const GEO = 0.4; // (city.js: map metres → game units)
  const metresOf = (k) => { const a = stationAt(k); if (a) return a; const e = mainOf(k); return e ? [e.x / GEO, e.z / GEO] : [0, 0]; };
  const kmBetween = (a, b) => { const p = metresOf(a); const q = metresOf(b); return Math.hypot(p[0] - q[0], p[1] - q[1]) / 1000; };
  // the quickest way from a to b over the stretches that run: minutes = distance ÷ 650 m a minute,
  // + 1 for every stop passed, + 4 for every change of line, + 3 to get in and out (企劃書 5.2)
  function route(a, b) {
    if (a === b) return null;
    const segs = segments();
    const key = (k, ln) => `${k}|${ln}`;
    const dist = new Map();
    const prev = new Map();
    const todo = [];
    for (const ln of MRT_STATIONS[a].lines) { dist.set(key(a, ln), 0); todo.push([a, ln]); }
    while (todo.length) {
      todo.sort((p, q) => dist.get(key(...p)) - dist.get(key(...q)));
      const [k, ln] = todo.shift();
      const d = dist.get(key(k, ln));
      const step = (k2, ln2, w) => { const kk = key(k2, ln2); if (d + w < (dist.get(kk) ?? Infinity)) { dist.set(kk, d + w); prev.set(kk, [k, ln]); if (!todo.some((q) => q[0] === k2 && q[1] === ln2)) todo.push([k2, ln2]); } };
      for (const [sl, sa, sb] of segs) {
        if (sl !== ln) continue;
        if (sa === k) step(sb, ln, (kmBetween(sa, sb) * 1000) / 650 + 1);
        else if (sb === k) step(sa, ln, (kmBetween(sa, sb) * 1000) / 650 + 1);
      }
      for (const l2 of MRT_STATIONS[k].lines) if (l2 !== ln) step(k, l2, 4);
    }
    let best = null;
    for (const ln of MRT_STATIONS[b].lines) { const d = dist.get(key(b, ln)); if (d != null && (!best || d < best.d)) best = { d, ln }; }
    if (!best) return null;
    // walk back: the legs (one for each line ridden)
    const legs = [];
    let cur = [b, best.ln];
    let km = 0;
    while (cur) {
      const p = prev.get(key(...cur));
      if (!p) break;
      if (p[1] === cur[1]) { km += kmBetween(p[0], cur[0]); if (legs[0]?.ln === cur[1]) legs[0].from = p[0]; else legs.unshift({ ln: cur[1], from: p[0], to: cur[0] }); }
      cur = p;
    }
    if (!legs.length) return null;
    const min = Math.max(2, Math.round(best.d - 1 + 3)); // (the stop you get off at isn't one you pass)
    return { to: b, min, km, legs, transfers: legs.length - 1, fare: Math.min(6, 2 + Math.floor(km / 5)) };
  }
  const reachable = (a) => Object.keys(MRT_STATIONS).filter((k) => k !== a).map((k) => route(a, k)).filter(Boolean);
  const routeText = (r) => r.legs.map((l, i) => (i ? `在${MRT_STATIONS[l.from].name}轉${MRT_LINES[l.ln].name}` : MRT_LINES[l.ln].name)).join('，');
  const TERMINALS = new Set(Object.values(MRT_LINES).flatMap((L) => [L.stops[0], L.stops[L.stops.length - 1]]));
  // what happens in the carriage, now and then (小咪's own thoughts)
  const ASIDES = [
    '旁邊的阿姨一直偷摸我的頭……算了，讓她摸。', '有個小朋友問媽媽：「貓咪也要買票嗎？」', '車廂好涼，差點睡過站。', '對面的叔叔在打瞌睡，頭一點一點的。',
    '有人讓位給我……我是貓耶，不過謝謝。', '車門的提示聲好好聽，想學起來。', '玻璃上有我的倒影，鬍鬚有點亂。', '隔壁的姐姐在看貓咪影片，我偷看了三站。',
    '背書包的學生一直看我，我假裝沒發現。', '剛剛那一站上來好多人，尾巴要收好。', '站務員跟我揮手，我也搖了搖尾巴。', '車廂裡有人帶了鹽酥雞，好香……',
    '我抓著拉環……其實搆不到，只是站在下面。', '地下的風從隧道吹過來，耳朵涼涼的。',
  ];
  let asideAt = Math.floor(Math.random() * ASIDES.length);

  // where 小咪 comes out: in front of the station's first entrance, looking at the street
  function exitOf(k) {
    const e = mainOf(k);
    if (!e) return null;
    const out = e.L.d / 2 + 2.6;
    return { x: e.x - e.L.nx * out, z: e.z - e.L.nz * out, heading: Math.atan2(-e.L.nx, -e.L.nz) };
  }
  // the card after the ride: the line's colour, what was ridden, where it is now (tap to close)
  let cardT = null;
  function showCard(r, stamp) {
    if (!card) return;
    const L = MRT_LINES[r.legs[r.legs.length - 1].ln];
    const via = r.legs.slice(1).map((l) => `在${MRT_STATIONS[l.from].name}轉${MRT_LINES[l.ln].name}`).join('、');
    card.innerHTML = `<i style="background:linear-gradient(90deg, ${r.legs.map((l) => MRT_LINES[l.ln].color).join(', ')}${r.legs.length === 1 ? `, ${L.color}` : ''})"></i><div>${markSvg(30)}<p>搭了 ${r.min} 分鐘${MRT_LINES[r.legs[0].ln].name}${via ? `，${via}` : ''}，<b>到${MRT_STATIONS[r.to].name}了。</b></p>${stamp ? `<small>📮 集章本蓋了「${MRT_STATIONS[r.to].name}站」的章</small>` : ''}</div>`;
    card.classList.add('show');
    clearTimeout(cardT);
    cardT = setTimeout(() => card.classList.remove('show'), stamp ? 2600 : 1800);
  }
  if (card) card.onclick = () => card.classList.remove('show');

  let going = false;
  function ride(from, r, then = null) {
    if (going) return;
    const fish = Math.floor(save.data.fish || 0);
    if (fish < r.fare) { thoughts?.say(`票價 ${r.fare} 條，身上只有 ${fish} 條……先去賺一點再來搭。`); return; }
    const out = exitOf(r.to);
    if (!out) return;
    const m = MR();
    m.going = { to: r.to, fare: r.fare };
    persist();
    sfx('gate');
    going = true;
    const ok = travel?.(out, out.heading, r.min, () => {
      going = false;
      arrive(r);
      then?.();
    });
    if (ok === false) { going = false; delete m.going; persist(); }
    void from;
  }
  function arrive(r) {
    const m = MR();
    delete m.going;
    save.addFish(-r.fare);
    needs?.bump('energy', 5); // (a nap on the way, 企劃書 5.2)
    m.rides = (m.rides || 0) + 1;
    if (m.day?.d !== clock.day) m.day = { d: clock.day, n: 0 };
    m.day.n += 1;
    m.best = Math.max(m.best || 0, m.day.n);
    if (TERMINALS.has(r.to)) m.end = (m.end || 0) + 1;
    m.stamps = m.stamps || [];
    const stamp = !m.stamps.includes(r.to);
    if (stamp) m.stamps.push(r.to);
    m.recent = [r.to, ...(m.recent || []).filter((k) => k !== r.to)].slice(0, 3);
    persist();
    sfx('arrive');
    showCard(r, stamp);
    if (Math.random() < 0.25) { const t = ASIDES[asideAt++ % ASIDES.length]; setTimeout(() => thoughts?.say(t), 2400); }
  }
  // the big map (企劃書 5.3): tapping somewhere far, is walking to a running stop, riding and walking out
  // shorter than going all the way on foot? → { a, b, r, from (where to walk to), min }
  function planTo(p, d) {
    const direct = Math.hypot(d.x - p.x, d.z - p.z);
    if (direct < 700) return null;
    const stops = Object.keys(MRT_STATIONS).filter((k) => stationRuns(k)).map((k) => ({ k, out: exitOf(k) })).filter((x) => x.out);
    const nearest = (q) => stops.reduce((best, x) => { const dd = Math.hypot(x.out.x - q.x, x.out.z - q.z); return !best || dd < best.d ? { ...x, d: dd } : best; }, null);
    const A = nearest(p);
    const B = nearest(d);
    if (!A || !B || A.k === B.k || A.d + B.d > direct * 0.6) return null;
    const r = route(A.k, B.k);
    if (!r) return null;
    return { a: A.k, b: B.k, r, from: A.out, min: Math.round(r.min + (A.d + B.d) / 70) };
  }
  // (walked up to the stop on the way somewhere: straight through the gate, no panel)
  function rideTo(plan, then) {
    if (!MR().card) { MR().card = clock.day; persist(); }
    const r = route(plan.a, plan.b);
    if (!r) return false;
    ride(plan.a, r, then);
    return true;
  }
  // closed in the middle of a ride (the fade is a third of a second): come out at the stop that was picked
  if (MR().going) {
    const g = MR().going;
    delete MR().going;
    persist();
    setTimeout(() => { const out = exitOf(g.to); if (out && built(g.to) && world && !world.isIndoors(player.pos)) travel?.(out, out.heading, 0, () => {}); }, 1500);
  }

  // ---- the pick-a-stop panel: the route map, only the stops that can be reached light up ----
  const list = panel?.querySelector('.list');
  const foot = panel?.querySelector('footer');
  if (panel) panel.querySelector('.close').onclick = () => panel.classList.remove('show');
  let here = null;
  let chosen = null;
  function renderRide() {
    if (!panel || !here) return;
    const rs = reachable(here);
    const byTo = Object.fromEntries(rs.map((r) => [r.to, r]));
    const m = MR();
    list.innerHTML = '';
    const top = document.createElement('li');
    top.className = 'mrt-map-row';
    const recent = (m.recent || []).filter((k) => byTo[k]);
    top.innerHTML = `<p class="mrt-here">現在在 <b>${MRT_STATIONS[here].name}站</b>${recent.length ? '　最近去過：' : ''}${recent.map((k) => `<button class="chip" data-k="${k}">${MRT_STATIONS[k].name}</button>`).join('')}</p>`
      + mapSvg({ state: (k) => (k === here ? 'here' : byTo[k] ? 'built' : built(k) ? 'open' : 'locked'), running, can: (k) => !!byTo[k], note: (k) => (byTo[k] ? `${byTo[k].min}分` : '') });
    list.appendChild(top);
    top.querySelectorAll('.mrt-stop').forEach((el) => { if (!byTo[el.dataset.k] && el.dataset.k !== here) el.classList.add('dim'); el.onclick = () => { if (byTo[el.dataset.k]) { chosen = el.dataset.k; renderRide(); } }; });
    top.querySelectorAll('button[data-k]').forEach((b) => { b.onclick = () => { chosen = b.dataset.k; renderRide(); }; });
    const r = chosen && byTo[chosen];
    const li = document.createElement('li');
    li.className = 'shop-item mrt-go';
    if (r) {
      li.innerHTML = `<div><b>到 ${MRT_STATIONS[r.to].name}站</b><small>約 ${r.min} 分鐘・${r.transfers ? `轉乘 ${r.transfers} 次` : '直達'}・票價 ${r.fare} 條<br>${routeText(r)}</small></div><span class="btns"><button class="chip buy">刷卡進站</button></span>`;
      li.querySelector('button').onclick = () => { panel.classList.remove('show'); ride(here, r); };
    } else li.innerHTML = `<div><b>要坐到哪一站？</b><small>${rs.length ? '點路線圖上亮著的車站。站名旁邊是大約幾分鐘。' : '這一站的線還沒接通，再蓋一站就能搭了。'}</small></div>`;
    list.insertBefore(li, top); // (above the map: on a phone the map fills the panel and the button must not hide under it)
    if (foot) foot.textContent = '慢慢卡不用儲值，出站直接扣小魚乾：2 條起，每 5 公里多 1 條，最多 6 條。車上打個盹，精神 +5。';
  }
  function openRide(k) {
    if (inVehicle()) { thoughts?.say('先下車才能搭捷運。'); return; }
    if (!stationRuns(k)) { thoughts?.say('這站的線還沒接通，再蓋一站就能搭了。'); return; }
    const m = MR();
    const go = () => { here = k; chosen = null; panel?.classList.add('show'); renderRide(); };
    if (!m.card) {
      // the first time: the 站務員 by the entrance hands over the 集章本 and the 慢慢卡
      m.card = clock.day;
      m.stamps = m.stamps || [];
      if (!m.stamps.includes(k)) m.stamps.push(k);
      persist();
      sfx('paper');
      thoughts?.say('站務員：「第一次搭慢慢捷運嗎？這張慢慢卡和集章本送你，每一站出站都可以蓋一個章喔！」');
      setTimeout(go, 600);
      return;
    }
    go();
  }
  // every built entrance can be walked up to
  if (world) {
    for (const e of entrances) {
      const out = e.L.d / 2 + 1.2;
      world.interactables.push({
        name: `mrtRide_${e.station}_${e.i}`, x: e.x - e.L.nx * out, z: e.z - e.L.nz * out, y: 0, r: 3.6,
        enabled: () => !!built(e.station) && (e.i === 0 || !!e.g),
        get label() { return stationRuns(e.station) ? `🚇 搭捷運（${MRT_STATIONS[e.station].name}站）` : `🚇 ${MRT_STATIONS[e.station].name}站（還沒通車）`; },
        run: () => openRide(e.station),
      });
    }
  }
  // the 站務員 beside each built station's first entrance
  const rand = (() => { let a = 20261206; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const staff = {};
  function drawStaff() {
    for (const e of entrances) {
      if (e.i) continue;
      const on = !!built(e.station);
      if (on === !!staff[e.station]) continue;
      if (!on) { root.remove(staff[e.station].group); staff[e.station].dispose(); delete staff[e.station]; continue; }
      const p = makePerson(rand, true);
      const side = e.L.w / 2 - 1.6;
      const out = e.L.d / 2 - 0.3;
      p.group.position.set(e.x - e.L.ux * side - e.L.nx * out, 0, e.z - e.L.uz * side - e.L.nz * out);
      p.group.rotation.y = Math.atan2(-e.L.nx, -e.L.nz);
      p.group.scale.setScalar(0.5);
      root.add(p.group);
      staff[e.station] = p;
    }
  }

  // ---- 全線通車: a letter with that line's own cat bed (once a line) ----
  function fullLines() {
    const m = MR();
    m.full = m.full || {};
    for (const [ln, L] of Object.entries(MRT_LINES)) {
      if (m.full[ln] || !L.stops.slice(0, -1).every((a, i) => running(ln, a, L.stops[i + 1]))) continue;
      m.full[ln] = clock.day;
      persist();
      const mineN = L.stops.filter((k) => civic.ownBuilt(lotId(k))).length;
      mail?.post({
        id: `mrt-full-${ln}`, title: `${L.name}全線通車！`, from: '高市長', date: `第 ${clock.day} 天`,
        body: `林慢慢你好：\n\n慢慢捷運${L.name}全線通車了！從${MRT_STATIONS[L.stops[0]].name}到${MRT_STATIONS[L.stops[L.stops.length - 1]].name}，${L.stops.length} 站一路到底${mineN ? `，其中 ${mineN} 站是你捐建的` : ''}。\n\n捷運局做了一個紀念品送你：一節小小的車廂，聽說貓咪很喜歡窩在裡面。`,
        gifts: [{ kind: 'furniture', key: `mrtBed${ln}`, n: 1 }],
      });
      phone?.receive('gao', `${L.name}全線通車了！捷運局寄了紀念品給你，記得去信箱收。🚇🎉`);
    }
  }

  const viaducts = createMrtViaducts(root, city);
  // 真的列車 + 在高架上走 (James 2026-12-12): trains on the raised stretches that run (mrt-trains.js),
  // and the decks under the cat's feet (main.js hands deckAt to player.js beside the road viaducts' own)
  const trains = createMrtTrains(root, viaducts);
  // the lift between the street and a raised platform: at the station's first entrance (beside the
  // stairs down) and on the platform's edge. A teleport like the ride, a few seconds, no fare.
  if (world) {
    for (const k of new Set(viaducts.PLATFORMS.map(([, st]) => st))) {
      const e = mainOf(k);
      if (!e) continue;
      const side = e.L.w / 2 + 0.6;
      const out = e.L.d / 2 + 1.2;
      const lift = { x: e.x + e.L.ux * side - e.L.nx * out, z: e.z + e.L.uz * side - e.L.nz * out };
      const plat = () => viaducts.platforms.find((p) => p.k === k);
      world.interactables.push({
        name: `mrtLiftUp_${k}`, x: lift.x, z: lift.z, y: 0, r: 2.4,
        enabled: () => !!built(k) && !!plat(),
        label: `🛗 搭電梯上月台（${MRT_STATIONS[k].name}站高架）`,
        run: () => {
          const p = plat();
          if (!p || inVehicle()) return;
          sfx('elevator');
          travel?.({ x: p.lift.x, y: viaducts.top, z: p.lift.z }, Math.atan2(p.ux, p.uz), 0, () => thoughts?.say(`${MRT_STATIONS[k].name}站的月台好高，風好大！走在軌道上要小心列車喔。`));
        },
      });
      world.interactables.push({
        name: `mrtLiftDown_${k}`, get x() { return plat()?.lift.x ?? 0; }, get z() { return plat()?.lift.z ?? 0; }, y: viaducts.top, r: 2.6,
        enabled: () => !!plat(),
        label: `🛗 搭電梯下樓（${MRT_STATIONS[k].name}站）`,
        run: () => { sfx('elevator'); const o = exitOf(k); if (o) travel?.(o, o.heading, 0, () => {}); },
      });
    }
  }
  // the lines on the minimap and the big map (James 2026-12-12「小地圖上的捷運線」): only stretches
  // that run, in the line's colour, along the real course; the stops on them as dots. In game units.
  const mapCache = { key: '', v: { lines: [], stops: [] } };
  function mapLines() {
    const segs = segments();
    const key = segs.map((x) => x.join(':')).join(',');
    if (key === mapCache.key) return mapCache.v;
    const lines = segs.map(([ln, a, b]) => ({ key: `${ln}:${a}-${b}`, color: MRT_LINES[ln].color, pts: coursePart(ln, a, b).map((p) => [p[0] * 0.4, p[1] * 0.4]) })).filter((l) => l.pts.length > 1);
    const ks = [...new Set(segs.flatMap(([, a, b]) => [a, b]))];
    const stops = ks.map((k) => { const p = stationAt(k); return p && { k, name: MRT_STATIONS[k].name, x: p[0] * 0.4, z: p[1] * 0.4, colors: MRT_STATIONS[k].lines.filter((ln) => segs.some((x) => x[0] === ln && (x[1] === k || x[2] === k))).map((ln) => MRT_LINES[ln].color) }; }).filter(Boolean);
    mapCache.key = key;
    mapCache.v = { key, lines, stops };
    return mapCache.v;
  }
  let tick = 0;
  function update(dt, { indoors = false } = {}) {
    root.visible = !indoors;
    trains.update(dt, { running, cat: player?.pos });
    if (player) viaducts.roofs.visible = !(player.pos.y > viaducts.top - 1 && player.pos.y < viaducts.top + 4);
    tick -= dt;
    if (tick > 0) return;
    tick = 1;
    drawSeconds();
    viaducts.sync((k) => !!built(k)); // (the raised stretches, mrt-viaduct.js)
    drawStaff();
    checkOpen();
    fullLines();
  }
  return {
    entrances, mainOf, place, update, segments, running, stationNear, stationRuns, built, stateOfStop, route, reachable, openRide, exitOf, planTo, rideTo, viaducts, trains, mapLines, deckAt: viaducts.deckAt,
    // (the big map: a stop that runs within reach of a place, and where to walk to for it)
    debug: {
      // build stations at once (a test): civic records as if paid and finished today
      build: (...ks) => { for (const k of ks) { const c = save.data.civic; c.lots[lotId(k)] = { opt: 'glass', paid: 0, due: null, built: 'glass', queued: false, since: clock.day }; civic.debug.show(lotId(k)); } save.update({ civic: save.data.civic }); tick = 0; },
      openNow: () => { const m = MR(); for (const k of Object.keys(m.wait)) m.wait[k] = clock.total; tick = 0; update(0); },
      ride, arrive,
    },
  };
}

// ---- 捷運集章 (圖鑑): every station's stamp has its own little picture (drawn here, the game's own) ----
export const MRT_STAMPS = {
  xikun: ['home', '金門街的三合院'], banqiao: ['tower', '車站大樓'], longshan: ['temple', '龍山寺屋簷'], tpe: ['hall', '車站大廳'], zxfx: ['bags', '百貨逛街'], cityhall: ['flag', '市政府廣場'],
  tamsui: ['sunset', '淡水夕陽'], beitou: ['steam', '溫泉煙'], shilin: ['lantern', '夜市燈籠'], yuanshan: ['flower', '花博公園'], minquan: ['bridge', '轉乘大站'],
  cks: ['arch', '牌樓'], daanpark: ['tree', '森林公園'], t101: ['spire', '高高的大樓'], nanshijiao: ['bowl', '華新街小吃'], dingxi: ['soy', '永和豆漿'],
  guting: ['book', '舊書街'], daqiaotou: ['sail', '大稻埕碼頭'], sanchong: ['hoop', '三重公園'], luzhou: ['house', '蘆洲古厝'],
  xindian: ['boat', '碧潭小船'], dapinglin: ['bridge', '轉乘大站'], jingmei: ['lantern', '景美夜市'], ximen: ['star', '西門町街頭'], beimen: ['gate', '北門城門'],
  zoo: ['panda', '動物園熊貓'], techbuilding: ['chip', '科技大樓'], xinbeiind: ['gear', '產業園區'], zhonghe: ['mount', '烘爐地'],
};
// draws station k's stamp on a square canvas of n pixels (icons.js swatchOf)
export function drawStamp(g, n, k) {
  const S = MRT_STATIONS[k];
  const col = MRT_LINES[S.lines[0]].color;
  const r = (v) => v * n;
  g.fillStyle = '#fbf6ea';
  g.fillRect(0, 0, n, n);
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = r(0.035);
  g.beginPath(); g.arc(r(0.5), r(0.5), r(0.44), 0, 7); g.stroke();
  g.lineWidth = r(0.012);
  g.beginPath(); g.arc(r(0.5), r(0.5), r(0.39), 0, 7); g.stroke();
  const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(r(x), r(y)) : g.moveTo(r(x), r(y)))); g.closePath(); g.fill(); };
  const R = (x, y, w, h) => g.fillRect(r(x), r(y), r(w), r(h));
  const O = (x, y, rad) => { g.beginPath(); g.arc(r(x), r(y), r(rad), 0, 7); g.fill(); };
  const L = (pts, w = 0.03) => { g.lineWidth = r(w); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(r(x), r(y)) : g.moveTo(r(x), r(y)))); g.stroke(); };
  const m = MRT_STAMPS[k]?.[0];
  if (m === 'home' || m === 'house') { P([[0.24, 0.42], [0.5, 0.26], [0.76, 0.42]]); R(0.28, 0.42, 0.44, 0.2); g.fillStyle = '#fbf6ea'; R(0.45, 0.48, 0.1, 0.14); if (m === 'house') { g.fillStyle = col; L([[0.2, 0.42], [0.14, 0.36]]); L([[0.8, 0.42], [0.86, 0.36]]); } }
  else if (m === 'tower') { R(0.34, 0.24, 0.14, 0.4); R(0.52, 0.32, 0.14, 0.32); g.fillStyle = '#fbf6ea'; for (let y = 0.28; y < 0.6; y += 0.08) { R(0.37, y, 0.03, 0.04); R(0.42, y, 0.03, 0.04); R(0.55, y + 0.08, 0.03, 0.04); } }
  else if (m === 'temple') { L([[0.2, 0.4], [0.3, 0.36], [0.7, 0.36], [0.8, 0.4]], 0.05); L([[0.2, 0.4], [0.16, 0.33]]); L([[0.8, 0.4], [0.84, 0.33]]); R(0.3, 0.42, 0.4, 0.05); R(0.33, 0.47, 0.05, 0.17); R(0.62, 0.47, 0.05, 0.17); R(0.46, 0.5, 0.08, 0.14); }
  else if (m === 'hall') { P([[0.22, 0.4], [0.5, 0.26], [0.78, 0.4]]); R(0.24, 0.42, 0.52, 0.22); g.fillStyle = '#fbf6ea'; for (const x of [0.3, 0.41, 0.52, 0.63]) R(x, 0.47, 0.06, 0.17); }
  else if (m === 'bags') { R(0.28, 0.4, 0.2, 0.24); R(0.52, 0.34, 0.2, 0.3); L([[0.33, 0.4], [0.33, 0.33], [0.43, 0.33], [0.43, 0.4]], 0.02); L([[0.57, 0.34], [0.57, 0.27], [0.67, 0.27], [0.67, 0.34]], 0.02); }
  else if (m === 'flag') { L([[0.36, 0.26], [0.36, 0.66]], 0.035); P([[0.38, 0.27], [0.68, 0.33], [0.38, 0.42]]); R(0.26, 0.64, 0.3, 0.035); }
  else if (m === 'sunset') { g.beginPath(); g.arc(r(0.5), r(0.5), r(0.16), Math.PI, 0); g.fill(); for (const a of [-2.6, -2.1, -1.57, -1.04, -0.54]) L([[0.5 + Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.2], [0.5 + Math.cos(a) * 0.27, 0.5 + Math.sin(a) * 0.27]], 0.022); L([[0.24, 0.55], [0.76, 0.55]], 0.025); L([[0.3, 0.61], [0.5, 0.61]], 0.02); L([[0.56, 0.61], [0.7, 0.61]], 0.02); }
  else if (m === 'steam') { g.beginPath(); g.ellipse(r(0.5), r(0.58), r(0.2), r(0.07), 0, 0, 7); g.fill(); for (const x of [0.4, 0.5, 0.6]) L([[x, 0.48], [x + 0.03, 0.42], [x - 0.03, 0.36], [x, 0.3]], 0.022); }
  else if (m === 'lantern') { L([[0.5, 0.24], [0.5, 0.3]], 0.02); g.beginPath(); g.ellipse(r(0.5), r(0.45), r(0.15), r(0.16), 0, 0, 7); g.fill(); R(0.44, 0.28, 0.12, 0.03); R(0.44, 0.6, 0.12, 0.03); L([[0.5, 0.63], [0.5, 0.69]], 0.02); }
  else if (m === 'flower') { for (let i = 0; i < 6; i++) O(0.5 + Math.cos(i * 1.047) * 0.11, 0.42 + Math.sin(i * 1.047) * 0.11, 0.07); g.fillStyle = '#fbf6ea'; O(0.5, 0.42, 0.05); g.fillStyle = col; L([[0.5, 0.52], [0.5, 0.68]], 0.025); }
  else if (m === 'bridge') { L([[0.22, 0.56], [0.78, 0.56]], 0.04); L([[0.24, 0.56], [0.5, 0.34], [0.76, 0.56]], 0.03); for (const x of [0.37, 0.5, 0.63]) L([[x, 0.56], [x, x === 0.5 ? 0.34 : 0.45]], 0.015); }
  else if (m === 'arch' || m === 'gate') { R(0.26, m === 'gate' ? 0.44 : 0.36, 0.48, 0.06); R(0.28, 0.42, 0.07, 0.24); R(0.65, 0.42, 0.07, 0.24); if (m === 'gate') { P([[0.24, 0.44], [0.5, 0.3], [0.76, 0.44]]); R(0.35, 0.5, 0.3, 0.16); g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(r(0.5), r(0.66), r(0.07), Math.PI, 0); g.fill(); } else { L([[0.22, 0.34], [0.78, 0.34]], 0.035); R(0.46, 0.42, 0.08, 0.24); } }
  else if (m === 'tree') { O(0.5, 0.38, 0.14); O(0.4, 0.45, 0.1); O(0.6, 0.45, 0.1); R(0.47, 0.5, 0.06, 0.16); }
  else if (m === 'spire') { for (let i = 0; i < 5; i++) P([[0.44 - i * 0.004, 0.62 - i * 0.07], [0.56 + i * 0.004, 0.62 - i * 0.07], [0.54, 0.56 - i * 0.07], [0.46, 0.56 - i * 0.07]]); L([[0.5, 0.28], [0.5, 0.2]], 0.018); R(0.42, 0.62, 0.16, 0.05); }
  else if (m === 'bowl' || m === 'soy') { g.beginPath(); g.arc(r(0.5), r(0.46), r(0.17), 0, Math.PI); g.fill(); R(0.43, 0.62, 0.14, 0.03); if (m === 'bowl') { L([[0.42, 0.3], [0.52, 0.44]], 0.02); L([[0.48, 0.28], [0.58, 0.44]], 0.02); } else for (const x of [0.43, 0.5, 0.57]) L([[x, 0.4], [x + 0.02, 0.35], [x - 0.02, 0.3]], 0.018); }
  else if (m === 'book') { P([[0.26, 0.36], [0.49, 0.4], [0.49, 0.64], [0.26, 0.6]]); P([[0.74, 0.36], [0.51, 0.4], [0.51, 0.64], [0.74, 0.6]]); }
  else if (m === 'sail' || m === 'boat') { P([[0.28, 0.56], [0.72, 0.56], [0.64, 0.65], [0.36, 0.65]]); if (m === 'sail') { P([[0.5, 0.26], [0.5, 0.52], [0.68, 0.52]]); P([[0.47, 0.32], [0.47, 0.52], [0.34, 0.52]]); } else { L([[0.5, 0.56], [0.5, 0.36]], 0.02); g.beginPath(); g.arc(r(0.5), r(0.44), r(0.12), Math.PI, 0); g.fill(); } }
  else if (m === 'hoop') { L([[0.62, 0.3], [0.62, 0.68]], 0.03); R(0.42, 0.3, 0.2, 0.14); g.beginPath(); g.ellipse(r(0.46), r(0.47), r(0.07), r(0.02), 0, 0, 7); g.lineWidth = r(0.018); g.stroke(); O(0.36, 0.6, 0.06); }
  else if (m === 'star') { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? 0.08 : 0.19; pts.push([0.5 + Math.cos(a) * q, 0.46 + Math.sin(a) * q]); } P(pts); }
  else if (m === 'panda') { O(0.5, 0.46, 0.16); O(0.37, 0.33, 0.06); O(0.63, 0.33, 0.06); g.fillStyle = '#fbf6ea'; O(0.5, 0.47, 0.13); g.fillStyle = col; g.beginPath(); g.ellipse(r(0.44), r(0.45), r(0.035), r(0.045), -0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(r(0.56), r(0.45), r(0.035), r(0.045), 0.4, 0, 7); g.fill(); O(0.5, 0.52, 0.018); }
  else if (m === 'chip') { R(0.36, 0.32, 0.28, 0.28); g.fillStyle = '#fbf6ea'; R(0.43, 0.39, 0.14, 0.14); g.fillStyle = col; for (const t of [0.4, 0.5, 0.6]) { L([[t, 0.32], [t, 0.26]], 0.02); L([[t, 0.6], [t, 0.66]], 0.02); L([[0.36, t - 0.04], [0.3, t - 0.04]], 0.02); L([[0.64, t - 0.04], [0.7, t - 0.04]], 0.02); } }
  else if (m === 'gear') { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; L([[0.5 + Math.cos(a) * 0.13, 0.46 + Math.sin(a) * 0.13], [0.5 + Math.cos(a) * 0.2, 0.46 + Math.sin(a) * 0.2]], 0.05); } O(0.5, 0.46, 0.14); g.fillStyle = '#fbf6ea'; O(0.5, 0.46, 0.06); }
  else if (m === 'mount') { P([[0.22, 0.64], [0.42, 0.32], [0.56, 0.52], [0.64, 0.42], [0.78, 0.64]]); g.fillStyle = '#fbf6ea'; P([[0.42, 0.32], [0.37, 0.4], [0.47, 0.4]]); }
  else drawMark(g, r(0.5), r(0.47), r(0.14), col, '#fbf6ea');
  // the station's name round the bottom
  g.fillStyle = col;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const name = `${S.name}站`;
  g.font = `bold ${Math.round(r(name.length > 5 ? 0.075 : 0.095))}px ${FONT}`;
  g.fillText(name, r(0.5), r(0.78));
}
