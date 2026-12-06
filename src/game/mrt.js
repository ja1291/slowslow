// 慢慢捷運 (James 2026-12-06「我接下來想做開通捷運的計畫」, then「捷運地下化，移動方式為傳送」).
//
// The whole network is underground: on the street there is only each station's entrances (a kiosk
// over the stairs down, a name post with the lines' colours). No tracks, no trains. A station is a
// 城市建設 lot of its own kind (civic.js `kind: 'mrt'`): the player pays for it like any other lot,
// and when two neighbouring stops of a line are both built, that stretch runs from 07:00 the next
// morning. Riding is a teleport: walk up to an entrance, pick a stop, fade out, fade in there with
// the clock moved on (main.js visitorsTravel is the model).
//
// This file: the look of an entrance (three versions × three station themes), the entrances that
// come with a station besides its 預定地, which stretches run, and the ride. Tables: mrt-data.js.
import * as THREE from 'three';
import { toon } from '../parts.js';
import { MRT_LINES, MRT_STATIONS, entrancesOf, entranceLot } from './mrt-data.js';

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

export function createMrt(scene, { city, civic = null, save = null, clock = null, mail = null, phone = null, thoughts = null, player = null, previewAll = false }) {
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
    return { entrances, mainOf, place, update(dt, { indoors = false } = {}) { root.visible = !indoors; void dt; } };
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
  let nearCache = null;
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

  let tick = 0;
  function update(dt, { indoors = false } = {}) {
    root.visible = !indoors;
    tick -= dt;
    if (tick > 0) return;
    tick = 1;
    drawSeconds();
    checkOpen();
  }
  void player;
  return {
    entrances, mainOf, place, update, segments, running, stationNear, stationRuns, built, stateOfStop,
    debug: {
      // build stations at once (a test): civic records as if paid and finished today
      build: (...ks) => { for (const k of ks) { const c = save.data.civic; c.lots[lotId(k)] = { opt: 'glass', paid: 0, due: null, built: 'glass', queued: false, since: clock.day }; civic.debug.show(lotId(k)); } save.update({ civic: save.data.civic }); tick = 0; },
      openNow: () => { const m = MR(); for (const k of Object.keys(m.wait)) m.wait[k] = clock.total; tick = 0; update(0); },
    },
  };
}
