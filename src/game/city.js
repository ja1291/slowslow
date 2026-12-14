import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '../parts.js';
import { Grid, pointInPoly, polyTester, closestOnSeg } from './collide.js';
import BASE_MAP from '../data/map.json';
import DISTRICT_MAP from '../data/districts.json';
import { buildCampus, inCampus } from './campus.js';
import { streetPlan } from './road-plan.js';
import { MRT_RAISED, coursePart, MRT_STATIONS, stationAt, stationExits, entrancesOf, entranceLot } from './mrt-data.js';

// The real map (板橋, 新莊 and the commute to 東吳大學外雙溪校區), built from OpenStreetMap data
// that tools/fetch-osm.mjs already projected to metres. Geography is shrunk (GEO units per metre)
// so the commute is a few minutes' drive, while things you touch (roads, cars, the cat, ordinary
// buildings) stay at toy scale. Landmarks keep their real footprint shape at map scale.

// the later districts' streets (tools/fetch-districts.mjs, James 2026-12-05 中期規劃書) on top of
// map.json; a way already in map.json is left as it is
// 永和起始線 (James 2026-12-05「永和應該要有自己的一條發展線」): 中和/新店/中正/大安 come in as a third
// generation (g: 3). GEN3 stays false until city.js places them, so their map data can land first
// without touching anything
const GEN3 = true;
// 永和線的支線 (James 2026-12-05 picked「加永和線的新區」): 景美、木柵、深坑, a fourth generation (g: 4),
// for a 永和 player whose 中和/新店/中正 were taken by the other player in a shared world
const GEN4 = true;
const g3 = (o) => (GEN3 || !(o.g === 3 || o.d === 'new3')) && (GEN4 || !(o.g === 4 || o.d === 'new4'));
const MAP = (() => {
  const ids = new Set(BASE_MAP.roads.map((r) => r.id));
  const names = new Set(BASE_MAP.landmarks.map((l) => l.n));
  return {
    ...BASE_MAP,
    roads: [...BASE_MAP.roads, ...(DISTRICT_MAP.roads || []).filter((r) => !ids.has(r.id) && g3(r)).map((r) => ({ ...r, x: 1 }))],
    parks: [...BASE_MAP.parks, ...(DISTRICT_MAP.parks || []).filter((p) => g3(p) && !BASE_MAP.parks.some((q) => q.n && q.n === p.n)).map((p) => ({ ...p, x: 1 }))],
    landmarks: [...BASE_MAP.landmarks, ...(DISTRICT_MAP.landmarks || []).filter((l) => !names.has(l.n) && g3(l))],
    water: [...BASE_MAP.water, ...(DISTRICT_MAP.water || [])], // the 淡水河 mouth (淡水, sixth stage)
  };
})();
export const DISTRICT_AREAS = DISTRICT_MAP.areas || {};
// 大同、中山 (James 2026-12-05「準備製作這兩區」): everything they bring (streets, parks, landmarks)
// is left out of every step that places what was there before, and only added afterwards, so no
// existing lot, house or ordinary building moves; see NEWD below in createCity
export const NEWD = new Set(['datong', 'zhongshan', 'beitou', 'beitouWay', 'wanhua', 'yonghe', 'yongheWay', 'xinyi', 'xinyiWay']);
// 北投、萬華、永和、信義 (James 2026-12-05「D好了」) are a second generation (`gen` 2, `g: 2` in
// districts.json): left out of everything placed for 大同/中山 (gen 1) too, so those don't move either
const genOf = (o) => (o.g === 4 || o.d === 'new4' ? 4 : o.g === 3 || o.d === 'new3' ? 3 : o.g === 2 || o.d === 'new2' ? 2 : NEWD.has(o.d) || o.d === 'new' ? 1 : 0);
export const GEO = 0.4;
const LANE = 5.2;
const SIDEWALK = 3.2;

const ROAD = {
  motorway: { lanes: 6, color: '#62646a' }, trunk: { lanes: 6, color: '#62646a' }, primary: { lanes: 4, color: '#68696e' },
  secondary: { lanes: 4, color: '#6c6d71' }, tertiary: { lanes: 2, color: '#707175' }, link: { lanes: 1, color: '#6c6d71' },
  local: { lanes: 2, color: '#76777a' },
};

// what the cat thinks when it first arrives somewhere (by OSM name)
const LINES = {
  大遠百: '大遠百好高，頂樓是不是看得到我家？',
  板橋車站: '車站好多人在趕車。我慢慢走就好。',
  新北市政府大樓: '新北市政府，聽說上面的觀景台看得很遠。',
  林家花園: '林家花園，跟我同姓耶。這是我家嗎？',
  林本源園邸: '林家花園，跟我同姓耶。這是我家嗎？',
  板橋435藝文特區: '435 的草地好大，好適合打滾。',
  新莊體育館: '新莊體育館，裡面在比賽嗎？好吵。',
  輔仁大學: '輔大好大，校狗不知道會不會兇。',
  宏匯廣場: '宏匯廣場，聽說可以吹冷氣看電影。',
  東吳大學: '東吳大學到了。山上的空氣不一樣。',
  國立故宮博物院: '故宮。裡面的貓畫像會不會比我帥？',
  溪洲國小: '溪洲國小，小學生下課好吵，可是會偷偷摸我。',
  溪崑國中: '溪崑國中的操場，晚上好多人在散步。',
  板橋第一運動場: '第一運動場，大家都在繞圈圈。為什麼要繞圈圈？',
  新北大都會公園: '大都會公園，草地多到跑不完。',
  新莊運動公園: '新莊運動公園，有人在打球。',
  慈祐宮: '新莊老街的慈祐宮，拜拜的香好濃。',
  新北市立圖書館總館: '圖書館，我可以睡在書上面嗎？',
  環球購物中心: '環球購物中心，冷氣好強。',
  新莊棒球場: '新莊棒球場，球飛過來我一定接得到。',
  士林夜市: '士林夜市！雞排的味道……忍住。',
};

const KIND = {
  area: new Set(['university', 'school', 'college', 'park', 'garden', 'recreation_ground', 'wetland', 'stadium', 'pitch', 'grass', 'attraction', 'marketplace']),
  heights: { department_store: 120, mall: 45, government: 140, office: 60, train_station: 28, station: 28, library: 40, museum: 24, place_of_worship: 11, cinema: 30, civic: 40, commercial: 40 },
  colors: { department_store: '#d9d4ca', mall: '#cfd8de', government: '#c9d1d6', office: '#c9d1d6', train_station: '#c7cfd2', station: '#c7cfd2', library: '#e2dccf', museum: '#efe6cf', place_of_worship: '#e8c59a' },
};

const g = (p) => [p[0] * GEO, p[1] * GEO];

function signTexture(text, bg = '#2f3440', fg = '#ffffff') {
  const c = document.createElement('canvas');
  const h = 64;
  const g2 = c.getContext('2d');
  g2.font = `bold ${h * 0.56}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
  c.width = Math.ceil(g2.measureText(text).width + h * 0.8);
  c.height = h;
  const g3 = c.getContext('2d');
  g3.fillStyle = bg;
  g3.fillRect(0, 0, c.width, h);
  g3.fillStyle = fg;
  g3.font = `bold ${h * 0.56}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
  g3.textAlign = 'center';
  g3.textBaseline = 'middle';
  g3.fillText(text, c.width / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { t, aspect: c.width / h };
}

function facadeTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 32, 64);
  for (let row = 0; row < 4; row++) {
    x.fillStyle = '#56636f';
    x.fillRect(5, 6 + row * 16, 9, 8);
    x.fillRect(18, 6 + row * 16, 9, 8);
    x.fillStyle = '#a7adb2';
    x.fillRect(3, 14 + row * 16, 26, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}

// polygon outline -> flat mesh at height y
// Flat things lying on the ground (park, water, sidewalk, road, paint) sit a few hundredths apart,
// which far away or on a phone's depth buffer is not enough: they flickered through each other
// (James 2026-12-06). Each layer also pulls itself towards the camera in depth by its rank, so the
// order is kept at any distance: ground < park/area < water < sidewalk < road < paint.
// a small binary heap (lowest first) of [key, item]
class Heap2 {
  constructor() { this.a = []; }
  push(n, k) {
    const a = this.a;
    a.push([k, n]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

function layered(material, rank) {
  material.polygonOffset = true;
  material.polygonOffsetFactor = -rank;
  material.polygonOffsetUnits = -rank * 4;
  return material;
}

function flatPoly(poly, y, material) {
  material.side = THREE.DoubleSide;
  layered(material, Math.round(y * 250)); // (0.004 → 1, 0.006 / 0.008 → 2)
  const s = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

// ribbon along a polyline (for roads, sidewalks, markings)
function ribbon(pts, half, y, offset = 0) {
  const pos = [];
  const idx = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, z] = pts[i];
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L;
    dz /= L;
    // miter, capped so sharp corners don't spike
    let nx = -dz;
    let nz = dx;
    let k = 1;
    if (i > 0 && i < n - 1) {
      const [ax, az] = [x - a[0], z - a[1]];
      const la = Math.hypot(ax, az) || 1;
      const cos = (ax / la) * dx + (az / la) * dz;
      k = Math.min(1.6, 1 / Math.max(0.6, Math.sqrt((1 + cos) / 2)));
    }
    nx *= k;
    nz *= k;
    pos.push(x + nx * (offset - half), y, z + nz * (offset - half), x + nx * (offset + half), y, z + nz * (offset + half));
    if (i < n - 1) {
      const v = i * 2;
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// split a polyline into dashes
function dashes(pts, on, off) {
  const out = [];
  let cur = [];
  let phase = 0;
  let drawing = true;
  for (let i = 0; i < pts.length - 1; i++) {
    let [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    let L = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / (L || 1);
    const uz = (bz - az) / (L || 1);
    if (drawing && !cur.length) cur.push([ax, az]);
    while (L > 0) {
      const left = (drawing ? on : off) - phase;
      if (left > L) {
        phase += L;
        L = 0;
        if (drawing) cur.push([bx, bz]);
        break;
      }
      ax += ux * left;
      az += uz * left;
      L -= left;
      phase = 0;
      if (drawing) {
        cur.push([ax, az]);
        out.push(cur);
        cur = [];
      } else cur = [[ax, az]];
      drawing = !drawing;
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

export function createCity(scene, { colliders, rand = mulberry(7), cache = null } = {}) {
  // (cache: where the lots and buildings went last time on this build, citycache.js)
  const rec = { lots: [], bldgs: null, nRand: 0 };
  let cacheOk = !!cache;
  const root = new THREE.Group();
  scene.add(root);
  const solids = new Grid(40);
  const segGrid = new Grid(40);
  const waterGrid = new Grid(200);
  const parkGrid = new Grid(120);
  const zones = [];
  const lmSolids = [];

  // ---- roads (core network + the commute outside it) ----
  const roads = [];
  for (const r of MAP.roads) {
    const elevated = r.k === 'motorway' || (r.b && r.lv >= 1 && (r.k === 'trunk' || r.k === 'link'));
    const total = r.ow ? Math.max(1, Math.min(3, r.l)) : Math.max(2, Math.min(6, r.l || ROAD[r.k].lanes));
    roads.push({
      id: r.id, name: r.n, kind: r.k, oneway: !!r.ow, bridge: !!r.b, elevated, lv: r.lv || 0,
      lanes: total, half: (total * LANE) / 2, pts: r.p.map(g), ends: r.e, extra: !!r.x, district: r.d || null, newd: NEWD.has(r.d) || genOf(r) >= 3, gen: genOf(r),
    });
  }
  // One width per street: OSM tags lanes per piece, so a street would bulge and pinch every block.
  {
    // (北投/萬華/永和/信義's pieces of a street don't vote on the older pieces' width, so those stay as
    // they were; theirs follow everyone's)
    const votes = new Map();
    for (const r of roads) {
      if (!r.name) continue;
      // (中和/新店/中正/大安, gen 3, the same way: theirs vote only among themselves and follow everyone's)
      const lv = r.gen >= 2 ? r.gen : 0;
      for (const k of ['', '|2', '|3', '|4'].filter((_, i) => (i ? i + 1 : 0) >= lv).map((t) => `${r.name}|${r.kind}|${r.oneway}${t}`)) {
        if (!votes.has(k)) votes.set(k, new Map());
        const m = votes.get(k);
        m.set(r.lanes, (m.get(r.lanes) || 0) + r.pts.length);
      }
    }
    for (const r of roads) {
      if (!r.name) continue;
      const m = votes.get(`${r.name}|${r.kind}|${r.oneway}${r.gen >= 2 ? `|${r.gen}` : ''}`);
      r.lanes = [...m.entries()].sort((x, y) => y[1] - x[1])[0][0];
      r.half = (r.lanes * LANE) / 2;
    }
  }
  // Dual carriageways: OSM draws a divided road as two one-way lines some metres apart. Shrunk to
  // map scale but with toy-size lanes, the two directions would overlap or float apart. Both lines
  // of a pair are moved onto their shared centre line and then laid side by side, each on its own
  // right-hand half, like one wide boulevard with a median. No tapering at the ends (that made
  // the 8 and B shapes); instead every street that met a moved line is re-attached to where that
  // point went.
  {
    const grid = new Grid(40);
    const tmpG = [];
    const splitRoads = [];
    for (const r of roads) {
      if (!r.oneway || r.elevated) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.5) continue;
        const sg = { r, ax, az, bx, bz, ux: (bx - ax) / L, uz: (bz - az) / L };
        grid.add(sg, Math.min(ax, bx) - 40, Math.min(az, bz) - 40, Math.max(ax, bx) + 40, Math.max(az, bz) + 40);
      }
    }
    // the opposite carriageway: anti-parallel, on this line's left (traffic keeps right), close by
    function partner(r, x, z, ux, uz) {
      const reach = r.half * 2 + 12;
      let best = null;
      let bd = reach;
      for (const o of grid.query(x - 1, z - 1, x + 1, z + 1, tmpG)) {
        if (o.r === r || (o.r.gen || 0) !== (r.gen || 0) || o.ux * ux + o.uz * uz > -0.8) continue;
        const [qx, qz] = closestOnSeg(x, z, o.ax, o.az, o.bx, o.bz);
        const dx = qx - x;
        const dz = qz - z;
        const d = Math.hypot(dx, dz);
        if (d > bd || d < 0.5) continue;
        // left of travel is (uz, -ux); the partner has to be over there and roughly square to us
        const side = (dx * uz - dz * ux) / d;
        if (side < 0.7) continue;
        bd = d;
        best = [dx, dz];
      }
      return best;
    }
    const moved = new Map(); // original vertex -> where it went
    const vkey = (x, z, nd = 0) => (nd ? 'n'.repeat(nd) : '') + Math.round(x * 2) + ',' + Math.round(z * 2);
    const plans = [];
    for (const r of roads) {
      if (!r.oneway || r.elevated) continue;
      // densify, remembering where the original vertices are
      const dense = [];
      const orig = [];
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 5));
        orig.push(dense.length);
        for (let k = 0; k < m; k++) dense.push([ax + ((bx - ax) * k) / m, az + ((bz - az) * k) / m]);
      }
      orig.push(dense.length);
      dense.push(r.pts[r.pts.length - 1]);
      const n = dense.length;
      const dir = (i) => {
        const a = dense[Math.max(0, i - 1)];
        const b = dense[Math.min(n - 1, i + 1)];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      };
      const off = dense.map(([x, z], i) => {
        const [ux, uz] = dir(i);
        const q = partner(r, x, z, ux, uz);
        return q ? [q[0] / 2, q[1] / 2] : null;
      });
      const found = off.filter(Boolean).length;
      if (found < Math.max(2, n * 0.3)) continue;
      // fill the gaps (hold the nearest value at the ends, interpolate in between)
      let last = -1;
      for (let i = 0; i < n; i++) {
        if (!off[i]) continue;
        if (last < 0) for (let k = 0; k < i; k++) off[k] = off[i];
        else for (let k = last + 1; k < i; k++) {
          const t = (k - last) / (i - last);
          off[k] = [off[last][0] + (off[i][0] - off[last][0]) * t, off[last][1] + (off[i][1] - off[last][1]) * t];
        }
        last = i;
      }
      for (let k = last + 1; k < n; k++) off[k] = off[last];
      // smooth out the jitter of the pairing
      for (let pass = 0; pass < 4; pass++) {
        const c = off.map((o) => o.slice());
        for (let i = 1; i < n - 1; i++) for (let j = 0; j < 2; j++) off[i][j] = c[i - 1][j] * 0.25 + c[i][j] * 0.5 + c[i + 1][j] * 0.25;
      }
      plans.push({ r, dense, orig, off });
    }
    for (const { r, dense, orig, off } of plans) {
      const n = dense.length;
      const mid = dense.map(([x, z], i) => [x + off[i][0], z + off[i][1]]);
      const shift = r.half + 0.4;
      const out = mid.map(([x, z], i) => {
        const a = mid[Math.max(0, i - 1)];
        const b = mid[Math.min(n - 1, i + 1)];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [x - ((b[1] - a[1]) / L) * shift, z + ((b[0] - a[0]) / L) * shift];
      });
      for (const i of orig) {
        const k = vkey(dense[i][0], dense[i][1], r.gen);
        if (!moved.has(k)) moved.set(k, []);
        moved.get(k).push(out[i]);
      }
      r.pts = out;
      r.orig0 = dense[0];
      r.orig1 = dense[n - 1];
      r.split = true;
      splitRoads.push(r);
    }
    // re-attach: every road end that sat on a moved vertex goes where it went (all of them to the
    // same averaged point, so consecutive pieces and crossing streets still meet)
    const target = new Map();
    for (const [k, list] of moved) {
      let x = 0;
      let z = 0;
      for (const p of list) { x += p[0]; z += p[1]; }
      target.set(k, [x / list.length, z / list.length]);
    }
    const BLEND = 16;
    function attach(r, end, to) {
      const pts = r.pts;
      const n = pts.length;
      const e = end ? n - 1 : 0;
      const dx = to[0] - pts[e][0];
      const dz = to[1] - pts[e][1];
      if (dx * dx + dz * dz < 1e-4) return;
      if (r.split) { pts[e] = to.slice(); return; }
      // ease the street over to the new end
      let s = 0;
      for (let k = 0; k < n; k++) {
        const i = end ? n - 1 - k : k;
        if (k > 0) {
          const j = end ? i + 1 : i - 1;
          s += Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        }
        if (s >= BLEND && k > 0) break;
        const w = k === 0 ? 1 : 1 - s / BLEND;
        pts[i] = [pts[i][0] + dx * w, pts[i][1] + dz * w];
      }
    }
    for (const r of roads) {
      if (r.elevated) continue;
      const a = r.split ? r.orig0 : r.pts[0];
      const b = r.split ? r.orig1 : r.pts[r.pts.length - 1];
      const ta = target.get(vkey(a[0], a[1], r.gen));
      const tb = target.get(vkey(b[0], b[1], r.gen));
      if (ta) attach(r, 0, ta);
      if (tb) attach(r, 1, tb);
    }
  }

  // scraps: very short street pieces that lead nowhere (the rest of them is a lane OSM's main
  // road network doesn't include) only show up as odd stubs and blobs
  {
    const g2 = new Grid(40);
    const tmp = [];
    for (const r of roads) {
      if (r.elevated) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        g2.add({ r, ax, az, bx, bz }, Math.min(ax, bx) - 20, Math.min(az, bz) - 20, Math.max(ax, bx) + 20, Math.max(az, bz) + 20);
      }
    }
    const touches = (r, [x, z]) => {
      for (const s of g2.query(x, z, x, z, tmp)) {
        if (s.r === r || (s.r.gen || 0) > (r.gen || 0)) continue;
        const [qx, qz] = closestOnSeg(x, z, s.ax, s.az, s.bx, s.bz);
        if (Math.hypot(qx - x, qz - z) <= s.r.half + 1) return true;
      }
      return false;
    };
    const len = (r) => r.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0), 0);
    for (let i = roads.length - 1; i >= 0; i--) {
      const r = roads[i];
      if (r.elevated || len(r) > 40) continue;
      if (!touches(r, r.pts[0]) || !touches(r, r.pts[r.pts.length - 1])) roads.splice(i, 1);
    }
  }

  const tmpQ = [];
  function roadAt(x, z, extra = 0, only = null) {
    const e = extra + 1;
    for (const s of segGrid.query(x - e, z - e, x + e, z + e, tmpQ)) {
      if (only && !only(s.road)) continue;
      const [qx, qz] = closestOnSeg(x, z, s.ax, s.az, s.bx, s.bz);
      if ((x - qx) ** 2 + (z - qz) ** 2 <= (s.half + extra) ** 2) return s;
    }
    return null;
  }

  // segment index for "is this on a road" and placing buildings
  function indexRoad(r) {
    if (r.elevated) return;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const s = { ax, az, bx, bz, half: r.half, road: r, i };
      const m = r.half + SIDEWALK + 1;
      segGrid.add(s, Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m);
    }
  }
  // the later districts' streets are indexed after the commute legs below, so the legs (and every
  // lot placed along them) come out exactly as they did before those streets were added
  roads.filter((r) => !r.extra).forEach(indexRoad);

  // the commute wherever the downloaded network doesn't cover it (三重 north, 士林)
  {
    const dense = [];
    const rp = MAP.route.p.map(g);
    for (let i = 0; i < rp.length - 1; i++) {
      const [ax, az] = rp[i];
      const [bx, bz] = rp[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6));
      for (let k = 0; k < n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    dense.push(rp[rp.length - 1]);
    let leg = [];
    const flush = () => {
      if (leg.length > 1) {
        const pts = [leg[0]];
        for (let i = 1; i < leg.length - 1; i++) {
          // keep corners, drop points on straight stretches
          const [ax, az] = pts[pts.length - 1];
          const [bx, bz] = leg[i];
          const [cx, cz] = leg[i + 1];
          const cross = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
          if (cross > 4) pts.push(leg[i]);
        }
        pts.push(leg[leg.length - 1]);
        const r = { id: 'route' + roads.length, name: '', kind: 'primary', oneway: false, bridge: false, elevated: false, lanes: 4, half: 2 * LANE, pts, ends: [null, null], route: true };
        roads.push(r);
        indexRoad(r);
      }
      leg = [];
    };
    for (let i = 0; i < dense.length; i++) {
      const covered = !!roadAt(dense[i][0], dense[i][1], 1);
      if (!covered) {
        if (!leg.length && i > 0) leg.push(dense[i - 1]);
        leg.push(dense[i]);
      } else if (leg.length) {
        leg.push(dense[i]);
        flush();
      }
    }
    flush();
    // a later district's street that runs along a commute leg (or another street) would be drawn
    // twice: leave it out, index the rest
    for (let i = roads.length - 1; i >= 0; i--) {
      const r = roads[i];
      if (!r.extra) continue;
      let n = 0;
      let hit = 0;
      for (let k = 0; k < r.pts.length - 1; k++) {
        const [ax, az] = r.pts[k];
        const [bx, bz] = r.pts[k + 1];
        const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6));
        for (let j = 0; j < m; j++) { n++; if (roadAt(ax + ((bx - ax) * j) / m, az + ((bz - az) * j) / m, 2)) hit++; }
      }
      // round 東吳 (the end of the commute) the office's stalls, gas station and secret places were
      // placed along the commute legs: no later streets there, so they stay exactly where they were
      const [ex, ez] = rp[rp.length - 1];
      if ((n && hit / n > 0.6) || r.pts.some(([x, z]) => Math.hypot(x - ex, z - ez) < 320)) roads.splice(i, 1);
    }
    for (const r of roads) if (r.extra) indexRoad(r);
    // name the commute legs from OSRM steps (nearest step start)
    for (const r of roads) {
      if (!r.route) continue;
      const [mx, mz] = r.pts[Math.floor(r.pts.length / 2)];
      let best = Infinity;
      for (const [name, sx, sz] of MAP.route.steps) {
        const d = (sx * GEO - mx) ** 2 + (sz * GEO - mz) ** 2;
        if (d < best) { best = d; r.name = name; }
      }
    }
  }

  // ---- water & parks ----
  const water = MAP.water.map((p) => p.map(g));
  for (const w of water) {
    const xs = w.map((p) => p[0]);
    const zs = w.map((p) => p[1]);
    const item = { poly: w, test: polyTester(w) };
    waterGrid.add(item, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  const tmpW = [];
  const inWater = (x, z) => waterGrid.query(x, z, x, z, tmpW).some((w) => w.test(x, z));
  const parks = MAP.parks.map((p) => ({ name: p.n, poly: p.p.map(g), extra: !!p.x, newd: NEWD.has(p.d) || genOf(p) >= 3, gen: genOf(p) }));
  for (const p of parks) p.test = polyTester(p.poly);
  for (const p of parks) {
    const xs = p.poly.map((q) => q[0]);
    const zs = p.poly.map((q) => q[1]);
    parkGrid.add(p, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  const tmpP = [];
  const inPark = (x, z, base = false, oldOnly = false, maxGen = 1) => parkGrid.query(x, z, x, z, tmpP).some((p) => !(base && p.extra) && !(oldOnly && p.newd) && !(p.gen > maxGen) && p.test(x, z));

  // ---- ground ----
  let bx0 = Infinity; let bx1 = -Infinity; let bz0 = Infinity; let bz1 = -Infinity;
  for (const r of roads) for (const [x, z] of r.pts) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
  const bounds = { x0: bx0 - 150, x1: bx1 + 150, z0: bz0 - 150, z1: bz1 + 150 };
  // the same without 淡水's streets: the block filling below walks this, so 淡水 (far off) neither moves
  // the ordinary buildings nor makes the walk longer
  const baseBounds = (() => {
    let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity;
    for (const r of roads) if (!/^tamsui/.test(r.district || '') && !r.newd) for (const [x, z] of r.pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
    return { x0: a - 150, x1: b + 150, z0: c - 150, z1: d + 150 };
  })();
  // (in tiles of about 80: drawn as two triangles kilometres across, its depth came out so rough
  // that it showed through the streets and they flickered or vanished, James 2026-12-06)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0, Math.ceil((bounds.x1 - bounds.x0) / 80), Math.ceil((bounds.z1 - bounds.z0) / 80)), new THREE.MeshLambertMaterial({ color: '#c8c5bc' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((bounds.x0 + bounds.x1) / 2, -0.02, (bounds.z0 + bounds.z1) / 2);
  ground.receiveShadow = true;
  root.add(ground);
  const parkMat = new THREE.MeshLambertMaterial({ color: '#a3c07f' });
  for (const p of parks) root.add(flatPoly(p.poly, 0.004, parkMat));
  const waterMat = new THREE.MeshLambertMaterial({ color: '#7eb0c6' });
  for (const w of water) root.add(flatPoly(w, 0.008, waterMat));

  // ---- road meshes ----
  const roadGeos = [];
  const walkGeos = [];
  const whiteGeos = [];
  const yellowGeos = [];
  // 分區載入 (James 2026-12-05「讀取加速三個都做」): a later district's own streets (districts.json) are
  // drawn only once 小咪 comes within reach of that district (wakeDistricts, every second from main),
  // so starting the game doesn't draw 士林, 蘆洲 or 淡水. They are there for everything else from the
  // start (lots, cars' routes, the map), only not drawn yet.
  const lazyRoads = {}; // district → { roads, box, done }
  // the paint stops where another street crosses (James 2026-12-06: lane lines and the yellow
  // centre line used to run straight across every junction and every street under a 陸橋)
  // (only streets that cross: one running alongside, under another name, keeps the paint)
  const tmpX = [];
  // (a point in the median between the two carriageways of a street crossing here, same name,
  // edges ≤ 12 apart: that is inside the junction box too, though neither carriageway covers it.
  // James 2026-12-14 screenshot: lane dashes ran on through big dual-carriageway junctions)
  // (segs: the segments near enough to matter, see medianSegs)
  function inMedian(x, z, segs) {
    let pos = null;
    let neg = null;
    for (const [s, sx, sz] of segs) {
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const L2 = dx * dx + dz * dz || 1;
      const t = ((x - s.ax) * dx + (z - s.az) * dz) / L2;
      if (t < 0 || t > 1) continue;
      const d = (x - s.ax) * -sz + (z - s.az) * sx;
      const gap = Math.abs(d) - s.road.half;
      if (gap > 12) continue;
      if (gap <= 0) return true;
      if (d > 0) (pos || (pos = [])).push([s.road.name, sx, sz, gap]);
      else (neg || (neg = [])).push([s.road.name, sx, sz, gap]);
    }
    if (pos && neg) for (const a of pos) for (const b of neg) if (a[0] === b[0] && Math.abs(a[1] * b[1] + a[2] * b[2]) > 0.9 && a[3] + b[3] <= 12) return true;
    return false;
  }
  // the named streets crossing direction (ux, uz) that could hold a point of the box x0..x1, z0..z1
  // in their median (segGrid pads each segment by half + 4.2, so 8 more reaches 12 past the edge)
  const tmpMd = [];
  function medianSegs(x0, z0, x1, z1, ux, uz, skip) {
    const out = [];
    for (const s of segGrid.query(x0 - 8, z0 - 8, x1 + 8, z1 + 8, tmpMd)) {
      const o = s.road;
      if (o.elevated || !o.name || skip(o)) continue;
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
      let sx = (s.bx - s.ax) / L;
      let sz = (s.bz - s.az) / L;
      if (Math.abs(sx * ux + sz * uz) > 0.6) continue;
      if (sx < 0 || (sx === 0 && sz < 0)) { sx = -sx; sz = -sz; }
      out.push([s, sx, sz]);
    }
    return out;
  }
  function paintRuns(r) {
    const out = [];
    // (a chain's lines also stop at corridor surfaces: junction boxes of the wide roads, James 2026-12-14)
    const plan = r.chain ? getPlan(groupOf(r.chain.r0)) : null;
    const skip = (o) => o === r || (o.name && o.name === r.name) || (r.self && r.self.includes(o));
    let cur = [];
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const SL = Math.hypot(bx - ax, bz - az) || 1;
      const ux = (bx - ax) / SL;
      const uz = (bz - az) / SL;
      const x0 = Math.min(ax, bx);
      const z0 = Math.min(az, bz);
      const x1 = Math.max(ax, bx);
      const z1 = Math.max(az, bz);
      const cands = [];
      for (const s of segGrid.query(x0 - 2.5, z0 - 2.5, x1 + 2.5, z1 + 2.5, tmpX)) {
        const o = s.road;
        if (o === r || (!r.self && o.name && o.name === r.name) || (r.self && r.self.includes(o))) continue;
        const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
        const dot = Math.abs(((s.bx - s.ax) * ux + (s.bz - s.az) * uz) / L);
        if (dot > 0.99) continue;
        cands.push([s, dot > 0.85 ? -0.3 : 2]);
      }
      const med = medianSegs(x0, z0, x1, z1, ux, uz, skip);
      const box = plan && plan.bandNear(x0 - 3, z0 - 3, x1 + 3, z1 + 3) ? plan.inBox : null;
      if (!cands.length && med.length < 2 && !box) {
        if (!cur.length) cur.push([ax, az]);
        cur.push([bx, bz]);
        continue;
      }
      // (a street crossing: its surface and 2 beyond, like a stop line; one meeting at a shallow
      // angle, a slip road or a fork: only well inside its surface. Two sets of lines at an angle
      // on one surface were the "lines pointing every way" in junctions, James 2026-12-14)
      const cut = (x, z) => (box && box(x, z, ux, uz, -1, 2)) || cands.some(([s, m]) => {
        const [qx, qz] = closestOnSeg(x, z, s.ax, s.az, s.bx, s.bz);
        return (x - qx) ** 2 + (z - qz) ** 2 <= Math.max(0, s.half + m) ** 2;
      }) || (med.length > 1 && inMedian(x, z, med));
      const n = Math.max(1, Math.ceil(SL / 2));
      let was = false;
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n;
        const z = az + ((bz - az) * k) / n;
        if (cut(x, z)) {
          if (cur.length > 1) out.push(cur);
          cur = [];
          was = true;
          continue;
        }
        // keep the ends of each run and the segment's own ends; the straight bits between need no points
        if (k === n || was || !cur.length) cur.push([x, z]);
        else if (k < n && cut(ax + ((bx - ax) * (k + 1)) / n, az + ((bz - az) * (k + 1)) / n)) cur.push([x, z]);
        was = false;
      }
    }
    if (cur.length > 1) out.push(cur);
    return out;
  }
  // Where two pieces of road meet end to end at an angle (a ramp's street end turning on to the
  // street, a link road joining, a bend split between two ways), each ribbon ended square and a
  // wedge of sidewalk or bare ground showed in the corner between them. Each such end now gets a
  // round cap of its own width, road and sidewalk (James 2026-12-13「匝道跟路面的銜接請滑順一點
  // 避免地面（人行道、土地）破圖露出」).
  let endsAt = null;
  const endKey = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
  const capped = (r, i) => {
    if (!endsAt) {
      endsAt = new Map();
      for (const o of roads) {
        if (o.pts.length < 2) continue;
        for (const j of [0, 1]) {
          const p = o.pts[j ? o.pts.length - 1 : 0];
          const q = o.pts[j ? o.pts.length - 2 : 1];
          const L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
          const k = endKey(p);
          if (!endsAt.has(k)) endsAt.set(k, []);
          endsAt.get(k).push({ r: o, ux: (p[0] - q[0]) / L, uz: (p[1] - q[1]) / L }); // (pointing out of the end)
        }
      }
    }
    const here = endsAt.get(endKey(r.pts[i ? r.pts.length - 1 : 0])) || [];
    const me = here.find((e) => e.r === r);
    const others = here.filter((e) => e.r !== r);
    if (!me || !others.length) return 0;
    // (straight on into the next piece, within ~12°, the ribbons already meet edge to edge; a piece
    // turning right back, the other way of a road or a ground link under its own ramp, runs alongside)
    const bent = others.filter((o) => { const d = me.ux * -o.ux + me.uz * -o.uz; return d < 0.978 && d > -0.5; });
    if (!bent.length) return 0;
    // (only a bend, a ramp's foot or a piece of another width: at an ordinary crossing of equal
    // streets the caps lay hidden inside the ribbons, ~240k triangles for nothing; Fable review)
    if (!(others.length === 1 || bent.some((o) => o.r.elevated || o.r.half !== r.half))) return 0;
    // (no wider than the widest piece it meets: a wide road's cap bulged over the ground beside a lane)
    return Math.max(...others.map((o) => o.r.half));
  };
  function disc(x, z, rad, y) {
    const n = 12;
    const pos = [x, y, z];
    const idx = [];
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      pos.push(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad);
      if (k < n) idx.push(0, k + 2, k + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  // 道路整理 (road-plan.js, James 2026-12-13): the ground streets are drawn by chain (the pieces of
  // a street that meet end to end, as one ribbon) and corridor (streets lying over each other, as
  // one surface with one set of lane paint). Only the drawing: the roads, their lanes, the lots
  // and buildings placed along them are untouched.
  // (planned per drawing group, the start's streets and each district's, so a district's plan is
  // made when it is first drawn; chains and corridors never cross groups)
  const plans = new Map();
  const groupOf = (r) => (r.extra && r.district ? r.district : '');
  const getPlan = (key = '') => {
    if (!plans.has(key)) {
      const t0 = performance.now();
      const plan = streetPlan({ roads: roads.filter((r) => groupOf(r) === key), Grid, LANE });
      plan.ms = performance.now() - t0;
      plans.set(key, plan);
    }
    return plans.get(key);
  };
  function drawRoad(r, G) {
    const { chainOf } = getPlan(groupOf(r));
    const c = chainOf.get(r);
    if (!c) return drawPiece(r, G, [r, 0], [r, 1]);
    if (c.r0 !== r) return; // (drawn with its chain's first piece)
    const last = c.members[c.members.length - 1];
    const startEnd = [c.members[0].r, c.members[0].rev ? 1 : 0];
    const endEnd = [last.r, last.rev ? 0 : 1];
    if (c.corr) return drawCorridor(c, G, startEnd, endEnd);
    c.runs.forEach((run, ri) => {
      // (a street nothing lies over keeps its own points: no extra triangles for straight bits)
      const pts = c.whole ? c.pts : run.map((k) => [c.S[k].x, c.S[k].z]);
      let L = 0;
      for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      // (a short leftover beside a corridor: surface only, its lines would cross the corridor's)
      const paint = !c.plain[ri] && (c.whole || L >= 30);
      const piece = { pts, half: c.half, lanes: paint ? c.lanes : 1, oneway: paint ? c.oneway : true, name: c.name, chain: c, self: c.members.map((m) => m.r) };
      drawPiece(piece, G, run[0] === 0 ? startEnd : null, run[run.length - 1] === c.S.length - 1 ? endEnd : null);
    });
  }
  // a ribbon whose two edges are lo and hi across the samples' centre line (left = positive)
  function band(S, lo, hi, y) {
    const pos = [];
    const idx = [];
    for (let i = 0; i < S.length; i++) {
      const q = S[i];
      const nx = -q.tz;
      const nz = q.tx;
      pos.push(q.x + nx * lo[i], y, q.z + nz * lo[i], q.x + nx * hi[i], y, q.z + nz * hi[i]);
      if (i < S.length - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  const tmpCr = [];
  function drawCorridor(c, G, startEnd, endEnd) {
    const { chainOf } = getPlan(groupOf(c.r0));
    const { lo, hi, mid, cover, lr, ll, lw, id } = c.corr;
    const { earlier, inBox } = getPlan(groupOf(c.r0));
    const S = c.S;
    const n = S.length;
    G.walk.push(band(S, lo.map((v) => v - SIDEWALK), hi.map((v) => v + SIDEWALK), 0.012));
    G.road.push(band(S, lo, hi, 0.022));
    for (const [e, q, side] of [[startEnd, S[0], 0], [endEnd, S[n - 1], n - 1]]) {
      const wide = capped(e[0], e[1]);
      if (!wide) continue;
      const half = Math.min((hi[side] - lo[side]) / 2, wide);
      const cx = q.x - q.tz * ((hi[side] + lo[side]) / 2);
      const cz = q.z + q.tx * ((hi[side] + lo[side]) / 2);
      G.walk.push(disc(cx, cz, half + SIDEWALK, 0.012));
      G.road.push(disc(cx, cz, half, 0.022));
    }
    // lane paint over the whole width (James 2026-12-13「應該是幾線道就把標線做好，如果是單行道就不需要標線」)
    const mine = (o) => { const oc = chainOf.get(o); return oc === c || (oc && cover.has(oc)); };
    let medAt = -1;
    let med = [];
    const crossed = (x, z, tx, tz, i) => {
      if (medAt !== i >> 3) {
        // (looked up for 8 samples at a time, the line points of all of them)
        medAt = i >> 3;
        let x0 = Infinity;
        let z0 = Infinity;
        let x1 = -Infinity;
        let z1 = -Infinity;
        for (let j = medAt * 8; j < Math.min(n, medAt * 8 + 9); j++) {
          const w = Math.max(Math.abs(lo[j]), Math.abs(hi[j])) + 1;
          x0 = Math.min(x0, S[j].x - w); z0 = Math.min(z0, S[j].z - w);
          x1 = Math.max(x1, S[j].x + w); z1 = Math.max(z1, S[j].z + w);
        }
        med = medianSegs(x0, z0, x1, z1, tx, tz, mine);
      }
      return (med.length > 1 && inMedian(x, z, med)) || crossed1(x, z, tx, tz);
    };
    const crossed1 = (x, z, tx, tz) => segGrid.query(x - 3, z - 3, x + 3, z + 3, tmpCr).some((sg) => {
      const o = sg.road;
      if (o.elevated || mine(o)) return false;
      const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az) || 1;
      const dot = Math.abs(((sg.bx - sg.ax) * tx + (sg.bz - sg.az) * tz) / L);
      if (dot > 0.99) return false;
      const m = dot > 0.85 ? -0.3 : 2; // (as paintRuns)
      const [qx, qz] = closestOnSeg(x, z, sg.ax, sg.az, sg.bx, sg.bz);
      return (x - qx) ** 2 + (z - qz) ** 2 <= Math.max(0, sg.half + m) ** 2;
    });
    const lines = new Map(); // slot → current polyline
    // how long each stretch of two-way road (mid set) runs, in samples
    const midRun = new Array(n).fill(0);
    for (let i = 0; i < n; ) {
      if (mid[i] == null) { i++; continue; }
      let j = i;
      while (j < n && mid[j] != null) j++;
      for (let k = i; k < j; k++) midRun[k] = j - i;
      i = j;
    }
    let yHit = false; // the yellow just stopped/started at another road's band
    const flush = (k) => {
      const pts = lines.get(k);
      lines.delete(k);
      if (!pts || pts.length < 2) return;
      if (k === 'y') {
        // (a short bit of yellow where the directions meet only briefly, or squeezed between other
        // roads' bands, looked like a stray mark: under 40 it is left out; one only broken by
        // junctions on a long two-way stretch stays)
        let L = 0;
        for (let j = 1; j < pts.length; j++) L += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
        const stray = pts.hit || yHit || pts.run * 4 < 40;
        if (L >= 40 || (!stray && L >= 6)) G.yellow.push(ribbon(pts, 0.18, 0.03));
      }
      else for (const d of dashes(pts, 4, 5)) G.white.push(ribbon(d, 0.14, 0.03));
    };
    for (let i = 0; i < n; i++) {
      const q = S[i];
      const slots = [];
      if (mid[i] != null) {
        const nr = lr[i] || 1;
        const nl = ll[i] || 1;
        slots.push(['y', mid[i]]);
        for (let k = 1; k < nr; k++) slots.push(['r' + k, mid[i] - ((mid[i] - lo[i]) * k) / nr]);
        for (let k = 1; k < nl; k++) slots.push(['l' + k, mid[i] + ((hi[i] - mid[i]) * k) / nl]);
      } else {
        yHit = false;
        const nn = lw[i] || 1;
        for (let k = 1; k < nn; k++) slots.push(['w' + k, lo[i] + ((hi[i] - lo[i]) * k) / nn]);
      }
      const here = new Set();
      for (const [k, off] of slots) {
        const x = q.x - q.tz * off;
        const z = q.z + q.tx * off;
        if (crossed(x, z, q.tx, q.tz, i) || inBox(x, z, q.tx, q.tz, id)) { if (k === 'y') yHit = false; continue; }
        if (earlier(x, z, q.tx, q.tz, id)) { if (k === 'y') yHit = true; continue; }
        here.add(k);
        // (a lane line that jumps sideways, where the lane count changes, bent its dash into an
        // L or a hook: it ends there and a new one starts at the new place)
        if (k !== 'y' && lines.has(k) && Math.abs(off - lines.get(k).off) > 0.7) flush(k);
        if (!lines.has(k)) {
          const pl = [];
          if (k === 'y') { pl.hit = yHit; pl.run = midRun[i]; yHit = false; }
          lines.set(k, pl);
        }
        lines.get(k).push([x, z]);
        lines.get(k).off = off;
      }
      for (const k of [...lines.keys()]) if (!here.has(k)) flush(k);
    }
    for (const k of [...lines.keys()]) flush(k);
  }
  function drawPiece(r, G, startEnd, endEnd) {
    G.walk.push(ribbon(r.pts, r.half + SIDEWALK, 0.012));
    G.road.push(ribbon(r.pts, r.half, 0.022));
    for (const [i, e] of [[0, startEnd], [1, endEnd]]) {
      if (!e) continue;
      const wide = capped(e[0], e[1]);
      if (!wide) continue;
      const [x, z] = r.pts[i ? r.pts.length - 1 : 0];
      const half = Math.min(r.half, wide);
      G.walk.push(disc(x, z, half + SIDEWALK, 0.012));
      G.road.push(disc(x, z, half, 0.022));
    }
    const runs = paintRuns(r);
    if (!r.oneway && r.lanes >= 2) for (const p of runs) G.yellow.push(ribbon(p, 0.18, 0.03));
    // (lanes each way, whole: a three-lane two-way street put its dashes outside the road)
    const perDir = r.oneway ? r.lanes : Math.floor(r.lanes / 2);
    const lw = r.oneway ? (2 * r.half) / r.lanes : r.half / Math.max(1, perDir);
    for (let k = 1; k < perDir; k++) {
      for (const side of r.oneway ? [1] : [1, -1]) {
        const off = r.oneway ? -r.half + k * lw : side * k * lw;
        for (const p of runs) for (const d of dashes(p, 4, 5)) G.white.push(ribbon(d, 0.14, 0.03, off));
      }
    }
  }
  const G0 = { walk: walkGeos, road: roadGeos, white: whiteGeos, yellow: yellowGeos };
  for (const r of roads) {
    if (r.elevated) continue; // (drawn with the viaducts below)
    if (r.extra && r.district) {
      const L = lazyRoads[r.district] || (lazyRoads[r.district] = { roads: [], box: [Infinity, -Infinity, Infinity, -Infinity], done: false });
      L.roads.push(r);
      for (const [x, z] of r.pts) { L.box[0] = Math.min(L.box[0], x); L.box[1] = Math.max(L.box[1], x); L.box[2] = Math.min(L.box[2], z); L.box[3] = Math.max(L.box[3], z); }
      continue;
    }
    drawRoad(r, G0);
  }
  const addMerged = (geos, material, y = 0, shadow = false) => {
    if (!geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(geos), material);
    m.position.y = y;
    m.receiveShadow = true;
    m.castShadow = shadow;
    root.add(m);
    return m;
  };
  const roadMats = {
    walk: layered(new THREE.MeshLambertMaterial({ color: '#d4cfc4', side: THREE.DoubleSide }), 3),
    road: layered(new THREE.MeshLambertMaterial({ color: '#6c6d72', side: THREE.DoubleSide }), 4),
    white: layered(new THREE.MeshBasicMaterial({ color: '#e9e9e4', side: THREE.DoubleSide }), 6),
    yellow: layered(new THREE.MeshBasicMaterial({ color: '#e2c04a', side: THREE.DoubleSide }), 6),
  };
  for (const k of ['walk', 'road', 'white', 'yellow']) addMerged(G0[k], roadMats[k]);
  const WAKE = 900; // draw a district's streets once 小咪 is this close to them
  function wakeDistricts(px, pz, all = false) {
    for (const L of Object.values(lazyRoads)) {
      if (L.done) continue;
      const [x0, x1, z0, z1] = L.box;
      if (!all && (px < x0 - WAKE || px > x1 + WAKE || pz < z0 - WAKE || pz > z1 + WAKE)) continue;
      L.done = true;
      const G = { walk: [], road: [], white: [], yellow: [] };
      for (const r of L.roads) drawRoad(r, G);
      for (const k of ['walk', 'road', 'white', 'yellow']) addMerged(G[k], roadMats[k]);
    }
  }
  // Decks overhead that can come between the cat and the camera (James 2026-12-06「走平面到高架下方時
  // 視野距離自動拉近」, placeCamera in main.js). Whatever draws a raised deck (the road viaducts
  // below, the 捷運 viaducts) hands over each piece of it: addSightDeck(a, b, halfWidth, thick, rail)
  // with a and b = { x, z, h } on its centre line, h the height of its top; thick = how far the
  // slab goes down from there, rail = how far a parapet goes up.
  const deckFix = {}; // (what the last whole-network pass did, for checking)
  const roadDeckSegs = []; // [road, sample, sample] of every drawn road viaduct (for the filler buildings below)
  const deckFeet = []; // ramp feet that land beside no street: a short street on to the nearest one, or barriers (James 2026-12-12)
  // 上快速道路 (James 2026-12-06「我是要真的能上快速道路」): the road viaducts are drivable and
  // walkable. deckAt(x, z, y, reach) = the top of the road deck under (x, z) whose height is
  // nearest y (within reach), inside its parapets: { h, slope (rise per unit along the road), r };
  // null when there is none. `edge` widens or narrows the inside (negative: further in).
  let deckGridAt = null;
  const tmpDA = [];
  // (prefer: a road to keep to where two decks overlap at nearly the same height, as where two
  // ramps part, so a car on one does not hop to and fro between them)
  function deckAt(x, z, y, reach = 2.5, edge = 0, prefer = null) {
    if (!deckGridAt) {
      deckGridAt = new Grid(30);
      for (const sg of roadDeckSegs) {
        const [r, a, b] = sg;
        deckGridAt.add(sg, Math.min(a.x, b.x) - r.deckW, Math.min(a.z, b.z) - r.deckW, Math.max(a.x, b.x) + r.deckW, Math.max(a.z, b.z) + r.deckW);
      }
    }
    let best = null;
    let bd = reach;
    for (const sg of deckGridAt.query(x, z, x, z, tmpDA)) {
      const [r, a, b] = sg;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const L2 = dx * dx + dz * dz || 1;
      const t0 = ((x - a.x) * dx + (z - a.z) * dz) / L2;
      // (past either end of a piece only at the road's own ends: inside a road, the next piece
      // answers there, with the right height)
      if ((t0 < -0.02 && a !== r.deckS[0]) || (t0 > 1.02 && b !== r.deckS[r.deckS.length - 1])) continue;
      const t = Math.max(0, Math.min(1, t0));
      const qx = a.x + dx * t;
      const qz = a.z + dz * t;
      const in2 = r.deckW - 0.55 + edge; // (inside the parapets)
      if ((x - qx) ** 2 + (z - qz) ** 2 > in2 * in2) continue;
      const h = a.h + (b.h - a.h) * t;
      const d = Math.max(0, Math.abs(h - y) - (r === prefer ? 1.5 : 0));
      if (d > bd || (d === bd && best && best.r === prefer)) continue;
      bd = d;
      best = { h, slope: (b.h - a.h) / Math.sqrt(L2), r, ux: dx / Math.sqrt(L2), uz: dz / Math.sqrt(L2) };
    }
    return best;
  }
  const ROAD_DECK = 24; // height of a road viaduct's top (layer 1; + 7 a layer above that)
  const sightGrid = new Grid(40);
  let sightN = 0;
  function addSightDeck(a, b, w, thick = 1.6, rail = 1) {
    sightN += 1;
    sightGrid.add({ a: { x: a.x, z: a.z, h: a.h }, b: { x: b.x, z: b.z, h: b.h }, w, thick, rail }, Math.min(a.x, b.x) - w - 1, Math.min(a.z, b.z) - w - 1, Math.max(a.x, b.x) + w + 1, Math.max(a.z, b.z) + w + 1);
  }
  // How far along a line of sight (from the cat at o, unit direction d, rising) before a deck is
  // in the way: the first point inside a deck's slab (its underside to the parapet top). Infinity
  // when nothing is.
  const tmpS = [];
  function sightRoom(o, d, len) {
    if (!sightN || !(d.y > 0.02)) return Infinity;
    // (a deck lower than 5 is the foot of a ramp: nothing walks under it, it never counts)
    for (let t = Math.max(0, (3 - o.y) / d.y); t <= len; t += 1) {
      const x = o.x + d.x * t;
      const y = o.y + d.y * t;
      const z = o.z + d.z * t;
      for (const g of sightGrid.query(x, z, x, z, tmpS)) {
        const { a, b } = g;
        const L2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
        const u = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / L2));
        const qx = a.x + (b.x - a.x) * u;
        const qz = a.z + (b.z - a.z) * u;
        if ((x - qx) ** 2 + (z - qz) ** 2 > (g.w + 0.4) ** 2) continue;
        const top = a.h + (b.h - a.h) * u;
        if (top < 5 || top < o.y + 1.5) continue; // (nor the deck the cat is on, or one below her)
        if (y > top - g.thick - 0.6 && y < top + g.rail + 0.3) return t;
      }
    }
    return Infinity;
  }
  // elevated expressways (國道, 台64 and friends) on pillars. Drivable since James 2026-12-06
  // 「我是要真的能上快速道路的意思」: the cat's car and scooter (car.js), the traffic (traffic.js)
  // and the cat on foot (player.js) run on the decks through deckAt and the samples r.deckS. Redone (James 2026-12-06「路面和高架、橋樑…斷裂、
  // 不合理破圖以及閃爍」): the deck used to be a box per 20-unit piece, so bends left wedge gaps and
  // overlaps, every viaduct sat at the same 13 whatever its layer (crossing ones ran through each
  // other), ramps that join a viaduct partway along never met it, tunnels were drawn as viaducts,
  // and short raised bits of a ground-level bridge rose and fell in a hump. Now: one continuous
  // deck per road (asphalt top with lane lines, concrete sides and parapets), its height from the
  // OSM layer, matched at every joint (end to end or onto the middle of another viaduct), ramps
  // down to the street or tunnel mouth it meets, no parapet across another deck it overlaps.
  // Raised (James 2026-12-06「高架…可留 但再架高一點」): 13 → 24 (and 5 → 7 a layer), ramps longer
  // to keep their slope, so that from the street below the camera has room under the deck (see
  // sightRoom, and placeCamera in main.js). Only heights: where the decks and pillars stand is as before.
  {
    const DECK = ROAD_DECK;
    const RAMP = 120; // ground to deck height over this distance
    const THICK = 1.6;
    const PAR = 1.0; // parapet height
    // (James 2026-12-06「不合理的快速道路以及高架」: every viaduct at one height; only where one
    // crosses over another does it rise, by one level, see `over` below. The OSM layer numbers made
    // whole expressways 38 or 45 high, so slip roads stood near-vertical and side-by-side decks of
    // one road sat a few metres apart, sunk into each other)
    const LEVEL = 7;
    const targetOf = () => DECK;
    const ek = (p) => Math.round(p[0] / 3) + ',' + Math.round(p[1] / 3);
    const ends = new Map();
    const highs = roads.filter((r) => r.elevated && !(r.lv < 0)); // (layer < 0: a tunnel, not drawn)
    for (const r of roads) {
      for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) {
        const k = ek(p);
        if (!ends.has(k)) ends.set(k, { up: [], ground: 0, tunnel: 0 });
        const e = ends.get(k);
        if (!r.elevated) e.ground += 1;
        else if (r.lv < 0) e.tunnel += 1;
        else e.up.push(r);
      }
    }
    for (const r of highs) {
      r.deckT = targetOf(r);
      r.deckW = Math.max(4.6, (r.lanes * 4.2) / 2 + 0.8); // (toy lanes are wide: a little narrower up here; a slip road wide enough to drive up)
      const cum = [0];
      for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
      r.deckCum = cum;
      r.deckLen = cum[cum.length - 1];
    }
    // the centre lines of every viaduct, to find a ramp that joins one partway along
    const hiGrid = new Grid(40);
    for (const r of highs) {
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        hiGrid.add({ r, i, ax, az, bx, bz }, Math.min(ax, bx) - 4, Math.min(az, bz) - 4, Math.max(ax, bx) + 4, Math.max(az, bz) + 4);
      }
    }
    const tmpH = [];
    const down = new Set(); // (viaduct pieces that end up at street level: flat ones and stubs, see below)
    const nearHigh = (x, z, self, reach) => {
      let best = null;
      let bd = reach;
      for (const s of hiGrid.query(x - reach, z - reach, x + reach, z + reach, tmpH)) {
        if (s.r === self || down.has(s.r)) continue;
        const [qx, qz] = closestOnSeg(x, z, s.ax, s.az, s.bx, s.bz);
        const d = Math.hypot(qx - x, qz - z);
        if (d >= bd) continue;
        bd = d;
        best = { r: s.r, s: s.r.deckCum[s.i] + Math.hypot(qx - s.ax, qz - s.az), d };
      }
      return best;
    };
    // what each end of a viaduct meets: kind 'ground' (ramp down), 'node' (other viaducts end there
    // too: all share one height), 'join' (lands on another viaduct partway), 'free' (map edge)
    const nodeH = new Map();
    // height along a road from its end heights: up (or down) to its own layer's height at the
    // ramp slope, level in between; a piece too short for that just runs straight across
    // (James 2026-12-06「上下匝道需要更滑順」: every climb starts and ends on a rounded curve, level
    // at both ends, instead of a straight slope with a kink top and bottom; so where pieces meet
    // they are both level and the car rolls through without a bump)
    const ease = (u) => {
      const f = 0.3;
      const k = 1 / (1 - f);
      if (u <= 0) return 0;
      if (u >= 1) return 1;
      if (u < f) return (k * u * u) / (2 * f);
      if (u > 1 - f) return 1 - (k * (1 - u) * (1 - u)) / (2 * f);
      return k * (u - f / 2);
    };
    const profile = (r, h0, h1) => {
      const T = r.deckT;
      const total = r.deckLen;
      let R0 = Math.max(h0 < 1 ? RAMP : 12, (Math.abs(T - h0) / DECK) * RAMP);
      let R1 = Math.max(h1 < 1 ? RAMP : 12, (Math.abs(T - h1) / DECK) * RAMP);
      if (Math.abs(T - h0) < 0.01) R0 = 0;
      if (Math.abs(T - h1) < 0.01) R1 = 0;
      if (R0 + R1 > total) {
        // too short to reach its own height: straight from one end's height to the other's
        // (both ends on the street: a low hump in the middle)
        if (h0 < 1 && h1 < 1) {
          const peak = Math.min(T, (total / (2 * RAMP)) * DECK);
          return (s) => (s < total / 2 ? h0 + (peak - h0) * ease(s / (total / 2 || 1)) : h1 + (peak - h1) * ease((total - s) / (total / 2 || 1)));
        }
        return (s) => h0 + (h1 - h0) * ease(s / (total || 1));
      }
      return (s) => (s < R0 ? h0 + (T - h0) * ease(s / R0) : s > total - R1 ? h1 + (T - h1) * ease((total - s) / R1) : T);
    };
    // A slip road leaving a viaduct runs alongside it for a while before it is clear of it; it used
    // to start down at once and so sank through the deck it was leaving (and climbed up through
    // the one it joins). It now keeps the joint's height until it is out from beside the other
    // deck, then ramps (James 2026-12-06「不合理的快速道路以及高架」).
    for (const r of highs) {
      r.deckHold = [0, 1].map((i) => {
        const p = r.pts[i ? r.pts.length - 1 : 0];
        const e = ends.get(ek(p));
        const j = nearHigh(p[0], p[1], r, 3);
        const mates = new Set([...e.up.filter((o) => o !== r), ...(j ? [j.r] : [])]);
        if (!mates.size) return 0;
        let held = 0;
        for (let s2 = 0; s2 < r.deckLen * 0.45; s2 += 4) {
          const ss = i ? r.deckLen - s2 : s2;
          let k = 1;
          while (k < r.deckCum.length - 1 && r.deckCum[k] < ss) k++;
          const [ax, az] = r.pts[k - 1];
          const [bx, bz] = r.pts[k];
          const L = Math.hypot(bx - ax, bz - az) || 1;
          const t = Math.max(0, Math.min(1, (ss - r.deckCum[k - 1]) / L));
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          let beside = false;
          for (const o of hiGrid.query(x - 12, z - 12, x + 12, z + 12, tmpH)) {
            if (!mates.has(o.r)) continue;
            const ol = Math.hypot(o.bx - o.ax, o.bz - o.az) || 1;
            if (Math.abs(((o.bx - o.ax) * (bx - ax) + (o.bz - o.az) * (bz - az)) / (ol * L)) < 0.8) continue;
            const [qx, qz] = closestOnSeg(x, z, o.ax, o.az, o.bx, o.bz);
            if (Math.hypot(qx - x, qz - z) < o.r.deckW + r.deckW - 0.5) { beside = true; break; }
          }
          if (!beside) break;
          held = s2 + 4;
        }
        return held;
      });
    }
    const held = (r, h0, h1) => {
      const H0 = r.deckEnd[0].kind === 'ground' ? 0 : r.deckHold[0];
      const H1 = r.deckEnd[1].kind === 'ground' ? 0 : r.deckHold[1];
      if (!H0 && !H1) return profile(r, h0, h1);
      const inner = profile({ deckT: r.deckT, deckLen: Math.max(1, r.deckLen - H0 - H1) }, h0, h1);
      return (s) => (s < H0 ? h0 : s > r.deckLen - H1 ? h1 : inner(s - H0));
    };
    const endH = (r, i) => {
      const e = r.deckEnd[i];
      if (e.kind === 'ground') return 0;
      if (e.kind === 'node') return nodeH.get(e.key);
      if (e.kind === 'join') return e.to.height ? e.to.height(e.s) : e.to.deckT;
      return r.deckT;
    };
    // a short raised bit of a bridge with the street on both ends (重新橋): drawn flat, like the
    // rest of that bridge, instead of a hump
    const flat = new Set();
    // the raised end of a slip road that climbs from the street to the viaduct in a few metres (the
    // rest of it is a street at ground level in the map): a wall-steep stub, so it is left out and
    // the street runs in under the viaduct
    const stub = new Set();
    const steep = (r) => {
      const [a, b] = r.deckEnd.map((e) => e.kind === 'ground');
      if (a === b) return false;
      // (James 2026-12-12「斷裂跟道路消失」: a stub left out took the road with it, a gap of bare
      // ground between the street and the ramp (大直入口匝道). Where its upper end only leads on
      // into more ramp, or the same road straight on, it stays: the climb is spread over the whole
      // way up below (capH), as for any ramp cut into pieces)
      const top = r.deckEnd[a ? 1 : 0];
      if (top.kind === 'node') {
        // (as capH's through() below: ramp into one ramp, or the same road nearly straight on; and
        // only where the two together are long enough to climb at all, 板橋二交流道's 18 m stub led
        // into a fork and pulled the interchange down; Fable review 2026-12-12)
        const others = ends.get(top.key).up.filter((o) => o !== r && !down.has(o));
        if (others.length === 1) {
          const o = others[0];
          const ri = ek(r.pts[0]) === top.key ? 0 : 1;
          const oi = ends.get(ek(o.pts[0])) === ends.get(top.key) ? 0 : 1;
          const dir = (q, i) => { const P = q.pts; const a = i ? P[P.length - 1] : P[0]; const b = i ? P[P.length - 2] : P[1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
          const [ax, az] = dir(r, ri);
          const [bx, bz] = dir(o, oi);
          const on = (r.kind === 'link' && o.kind === 'link') || (o.name && o.name === r.name && -(ax * bx + az * bz) > 0.8);
          if (on && r.deckLen + o.deckLen >= 60) return false;
        }
      }
      return r.height(a ? r.deckLen : 0) / Math.max(1, r.deckLen) > 0.45 * (DECK / 13); // (13: the deck height this was first tuned at)
    };
    // two viaducts that stop a few metres short of each other, end facing end, with nothing else
    // there (the map cut one road in two): one joint, one height, and both drawn to the middle of the gap
    {
      const lone = [];
      for (const r of highs) for (const i of [0, 1]) {
        const n = r.pts.length - 1;
        const p = r.pts[i ? n : 0];
        const q = r.pts[i ? n - 1 : 1];
        const e = ends.get(ek(p));
        const L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
        if (e.up.length === 1 && !e.ground && !e.tunnel) lone.push({ r, i, p, e, ux: (p[0] - q[0]) / L, uz: (p[1] - q[1]) / L });
      }
      for (const a of lone) for (const b of lone) {
        if (a.r === b.r || a.pair || b.pair) continue;
        const dx = b.p[0] - a.p[0];
        const dz = b.p[1] - a.p[1];
        const d = Math.hypot(dx, dz);
        if (d > 12 || a.ux * b.ux + a.uz * b.uz > -0.8 || (d > 0.5 && (a.ux * dx + a.uz * dz) / d < 0.8)) continue;
        a.pair = b.pair = true;
        b.e.up.push(a.r);
        ends.set(ek(a.p), b.e);
        const mid = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2];
        (a.r.deckSnap ||= [])[a.i] = mid;
        (b.r.deckSnap ||= [])[b.i] = mid;
      }
    }
    // Worked out again each time a piece turns out flat or a stub (James 2026-12-06「高架還是有破圖
    // 斷裂」): such a piece is at street level, so the deck that met it up in the air was left
    // ending there, cut off above the street. Now what meets it counts it as the street, and
    // ramps down to it (or, too short for that, goes flat itself, and so on along the road).
    const tmpV = [];
    const streetVertex = (x, z) => segGrid.query(x - 1, z - 1, x + 1, z + 1, tmpV).some((sg) => Math.hypot(sg.ax - x, sg.az - z) < 0.6 || Math.hypot(sg.bx - x, sg.bz - z) < 0.6);
    for (let pass = 0; pass < 60; pass++) {
      for (const r of highs) {
        if (down.has(r)) continue;
        r.deckEnd = [r.pts[0], r.pts[r.pts.length - 1]].map((p) => {
          const e = ends.get(ek(p));
          const up = e.up.filter((o) => !down.has(o));
          if (up.length > 1) return { kind: 'node', key: ek(p) };
          // (a ramp that ends on a street running under a viaduct ends on the street: it shares a
          // point of that street in the map, which a ramp landing on the viaduct partway does not;
          // James 2026-12-06「兩個都處理」, 縣民大道入口匝道 was taken as landing on 新北環河快速道路)
          const j = streetVertex(p[0], p[1]) ? null : nearHigh(p[0], p[1], r, 3);
          if (j) return { kind: 'join', to: j.r, s: j.s };
          // (nothing there at all: the map's roads stop here, in the middle of the city as often
          // as at its edge. The deck used to stop too, cut off in the air; it comes down to the ground)
          return { kind: 'ground' };
        });
      }
      nodeH.clear();
      for (const [k, e] of ends) {
        const up = e.up.filter((o) => !down.has(o));
        if (up.length > 1) nodeH.set(k, up.reduce((a, r) => a + r.deckT, 0) / up.length);
      }
      for (const r of highs) r.height = null;
      // a few rounds so ramps that join ramps settle
      for (let round = 0; round < 4; round++) {
        for (const r of highs) {
          if (down.has(r)) continue;
          const h = held(r, endH(r, 0), endH(r, 1));
          r.height = (s) => Math.max(0.05, h(Math.max(0, Math.min(r.deckLen, s))));
        }
      }
      let more = false;
      for (const r of highs) {
        if (down.has(r)) continue;
        if (r.deckEnd[0].kind === 'ground' && r.deckEnd[1].kind === 'ground' && r.deckLen < 170) { flat.add(r); down.add(r); more = true; } // (170: the same pieces as before the decks were raised)
        else if (steep(r)) { stub.add(r); down.add(r); more = true; }
      }
      if (!more) break;
    }
    const decks = highs.filter((r) => !down.has(r));
    deckFix.stub = stub; deckFix.flat = flat; deckFix.ends = ends; deckFix.ek = ek;
    const deckCross = []; // { top, sT, und, sU }: where one deck goes over another
    // Where one viaduct crosses another, the one higher there already (or, level, the higher OSM
    // layer; a slip road over a main road) goes over: it rises to a level above the other just
    // around the crossing and comes back down either side at a gentle slope.
    {
      const tmpC = [];
      const seen = new Set();
      const hump = new Map(); // road → [{ s, need, half }]
      for (const r of decks) {
        for (let i = 0; i < r.pts.length - 1; i++) {
          const [ax, az] = r.pts[i];
          const [bx, bz] = r.pts[i + 1];
          const L = r.deckCum[i + 1] - r.deckCum[i];
          if (L < 0.05) continue;
          for (const o of hiGrid.query(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), tmpC)) {
            if (o.r === r || down.has(o.r)) continue;
            const key = r.id < o.r.id ? `${r.id}|${i}|${o.r.id}|${o.i}` : `${o.r.id}|${o.i}|${r.id}|${i}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const dx = bx - ax;
            const dz = bz - az;
            const ex = o.bx - o.ax;
            const ez = o.bz - o.az;
            const den = dx * ez - dz * ex;
            const ol = Math.hypot(ex, ez) || 1;
            // (not the two directions of one road crossing over at a slant: they are one deck there)
            if (Math.abs(den) < 1e-6 || Math.abs((dx * ex + dz * ez) / (L * ol)) > 0.7 || (r.name && r.name === o.r.name)) continue;
            const t = ((o.ax - ax) * ez - (o.az - az) * ex) / den;
            const u = ((o.ax - ax) * dz - (o.az - az) * dx) / den;
            if (t < 0 || t > 1 || u < 0 || u > 1) continue;
            const sA = r.deckCum[i] + L * t;
            const sB = o.r.deckCum[o.i] + ol * u;
            const hA = r.height(sA);
            const hB = o.r.height(sB);
            if (Math.abs(hA - hB) >= LEVEL || (hA < 3 && hB < 3)) continue;
            const aOver = hA > hB + 0.5 || (Math.abs(hA - hB) <= 0.5 && ((r.lv || 0) > (o.r.lv || 0) || ((r.lv || 0) === (o.r.lv || 0) && (r.kind === 'link') > (o.r.kind === 'link')) || ((r.lv || 0) === (o.r.lv || 0) && (r.kind === 'link') === (o.r.kind === 'link') && r.id > o.r.id)));
            const [top, s0, under] = aOver ? [r, sA, hB] : [o.r, sB, hA];
            const half = (r.deckW + o.r.deckW) / Math.sqrt(Math.max(0.1, 1 - ((dx * ex + dz * ez) / (L * ol)) ** 2));
            if (!hump.has(top)) hump.set(top, []);
            hump.get(top).push({ s: s0, need: under + LEVEL, half });
            // (and whatever runs alongside it there, sharing its deck: the other direction, a slip road)
            const cx = ax + dx * t;
            const cz = az + dz * t;
            const tu = top === r ? [dx / L, dz / L] : [ex / ol, ez / ol];
            const under0 = top === r ? o.r : r;
            deckCross.push({ top, sT: s0, und: under0, sU: aOver ? sB : sA });
            for (const m of hiGrid.query(cx - 14, cz - 14, cx + 14, cz + 14, [])) {
              if (m.r === top || m.r === under0 || down.has(m.r)) continue;
              const ml = Math.hypot(m.bx - m.ax, m.bz - m.az) || 1;
              if (Math.abs(((m.bx - m.ax) * tu[0] + (m.bz - m.az) * tu[1]) / ml) < 0.85) continue;
              const [qx, qz] = closestOnSeg(cx, cz, m.ax, m.az, m.bx, m.bz);
              if (Math.hypot(qx - cx, qz - cz) > (top.deckW + m.r.deckW) / 2 + 0.5) continue;
              if (!hump.has(m.r)) hump.set(m.r, []);
              hump.get(m.r).push({ s: m.r.deckCum[m.i] + Math.hypot(qx - m.ax, qz - m.az), need: under + LEVEL, half });
            }
          }
        }
      }
      // a rise that reaches the end of its road carries on into whatever meets it there, so the
      // joint stays level (several rounds: it can run on through short pieces)
      // (rounded over the top: the slope eases in over 15 either side of the level stretch)
      const fall = (x) => (x <= 0 ? 0 : x < 15 ? (0.18 * x * x) / 30 : 0.18 * (x - 7.5));
      const val = (hs, s) => hs.reduce((h, q) => Math.max(h, q.need - fall(Math.abs(s - q.s) - q.half)), 0);
      const joinsTo = new Map(); // road → roads whose end lands partway along it
      for (const o of decks) o.deckEnd.forEach((e, i) => { if (e.kind === 'join' && !down.has(e.to)) { if (!joinsTo.has(e.to)) joinsTo.set(e.to, []); joinsTo.get(e.to).push([o, i, e.s]); } });
      const done = new Set();
      for (let round = 0; round < 6; round++) {
        let more = false;
        for (const [r, hs] of [...hump]) {
          const add = (o, s2, need) => {
            const k = `${o.id}|${Math.round(s2)}|${Math.round(need * 10)}`;
            if (done.has(k) || need <= o.height(s2) + 0.05) return;
            done.add(k);
            if (!hump.has(o)) hump.set(o, []);
            hump.get(o).push({ s: s2, need, half: 0 });
            more = true;
          };
          for (const i of [0, 1]) {
            const s2 = i ? r.deckLen : 0;
            const v = val(hs, s2);
            if (v <= r.height(s2) + 0.05) continue;
            const e = r.deckEnd[i];
            if (e.kind === 'node') for (const o of ends.get(e.key).up) { if (o === r || down.has(o)) continue; add(o, ek(o.pts[0]) === e.key ? 0 : o.deckLen, v); }
            else if (e.kind === 'join' && !down.has(e.to)) add(e.to, e.s, v);
          }
          for (const [o, i, s2] of joinsTo.get(r) || []) {
            const v = val(hs, s2);
            if (v > r.height(s2) + 0.05) add(o, i ? o.deckLen : 0, v);
          }
        }
        if (!more) break;
      }
      for (const [r, hs] of hump) {
        const base = r.height;
        r.height = (s) => {
          let h = base(s);
          // (a soft max, so the rise leaves the level deck on a curve too, not a kink)
          for (const q of hs) {
            const v = q.need - fall(Math.abs(s - q.s) - q.half);
            const g = Math.abs(h - v);
            h = Math.max(h, v) + (g < 4 ? ((4 - g) ** 2) / 16 : 0);
          }
          return h;
        };
      }
    }
    // (each height worked out so far is wrapped around the last; read off a table every 1 m
    // from here on, so the rest, and every frame of the cars up there, stay quick)
    const bake = (r) => {
      const n = Math.max(1, Math.ceil(r.deckLen));
      const T = new Float32Array(n + 1);
      for (let k = 0; k <= n; k++) T[k] = r.height(Math.min(r.deckLen, k));
      r.height = (s) => {
        const u = Math.max(0, Math.min(n, s));
        const k = Math.min(n - 1, Math.floor(u));
        return T[k] + (T[k + 1] - T[k]) * (u - k);
      };
    };
    for (const r of decks) bake(r);
    // A ramp from the street is often cut into short pieces in the map, and the first piece had
    // to climb all the way to the deck on its own: walls up to 1.4 high a step, no car could drive
    // that (James 2026-12-06「我是要真的能上快速道路的意思」「上下匝道需要更滑順」). The climb now
    // carries on into the roads it leads to (ramp into ramp, or the same road nearly straight on),
    // as far as it takes to stay under about 0.3: the height at a distance d from the street is
    // capped at an eased climb over RAMP. Where it meets a viaduct sooner than that (a joint with
    // anything else), the climb is spread evenly over the whole way there instead.
    {
      const dirAt = (r, i) => {
        const P = r.pts;
        const a = i ? P[P.length - 1] : P[0];
        const b = i ? P[P.length - 2] : P[1];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; // (pointing into the road from that end)
      };
      const endOf = (o, key) => (ek(o.pts[0]) === key ? 0 : 1);
      // can the climb carry on through this joint, coming in on road r? Only where nothing but
      // ramps meet, or the same road goes straight on
      const through = (r, key) => {
        const up = ends.get(key).up.filter((o) => !down.has(o));
        if (up.every((o) => o.kind === 'link')) return up.filter((o) => o !== r);
        if (up.length !== 2) return null;
        const o = up[0] === r ? up[1] : up[0];
        const [ax, az] = dirAt(r, endOf(r, key));
        const [bx, bz] = dirAt(o, endOf(o, key));
        return -(ax * bx + az * bz) > 0.8 && o.name === r.name ? [o] : null;
      };
      const caps = new Map(); // road → [{ i, d0, L, H }] (distance d0 at its end i)
      for (const r0 of decks) {
        r0.deckEnd.forEach((e0, g0) => {
          if (e0.kind !== 'ground') return;
          // shortest ways out from this foot, up to RAMP
          const best = new Map(); // road → [d at its end i, i]
          const q = [[0, r0, g0]];
          let stop = Infinity; // nearest joint the climb cannot go through
          let H = DECK;
          while (q.length) {
            q.sort((a, b) => a[0] - b[0]);
            const [d, r, i] = q.shift();
            if (best.has(r)) continue;
            best.set(r, [d, i]);
            const d1 = d + r.deckLen;
            if (d1 >= RAMP) continue;
            const e = r.deckEnd[1 - i];
            if (e.kind === 'ground') continue;
            const next = e.kind === 'node' ? through(r, e.key) : null;
            if (!next) {
              // (the climb ends at the height of the highest there, so it arrives level)
              if (d1 < stop) {
                stop = d1;
                H = e.kind === 'node' ? Math.max(...ends.get(e.key).up.filter((o) => !down.has(o)).map((o) => o.height(endOf(o, e.key) ? o.deckLen : 0))) : e.kind === 'join' ? Math.max(r.height(i ? 0 : r.deckLen), e.to.height(e.s)) : r.height(i ? 0 : r.deckLen);
              }
              continue;
            }
            for (const o of next) if (!best.has(o)) q.push([d1, o, endOf(o, e.key)]);
          }
          const L = Math.min(RAMP, stop);
          for (const [r, [d0, i]] of best) {
            if (!caps.has(r)) caps.set(r, []);
            caps.get(r).push({ i, d0, L, H: stop < Infinity ? H : DECK });
          }
        });
      }
      for (const [r, cs] of caps) {
        r.capH = (s) => {
          let h = Infinity;
          for (const { i, d0, L, H } of cs) {
            const d = d0 + (i ? r.deckLen - s : s);
            if (d < L) h = Math.min(h, H * ease(d / L));
          }
          return h;
        };
        const base = r.height;
        r.height = (s) => Math.min(base(s), r.capH(s));
        bake(r);
      }
    }
    const capOf = (r, s) => (r.capH ? r.capH(s) : Infinity);
    // Last, every joint is made level: where viaducts meet (end to end, or a ramp landing on
    // another partway) all of them come to the highest of their heights there, each easing into
    // it over up to 40 from its own end.
    const joinUp = new Map(); // road → where a ramp landing on it partway is higher than it
    for (let round = 0; round < 3; round++) {
      const want = new Map(); // road → [end 0 target, end 1 target]
      const put = (r, i, h) => { if (!want.has(r)) want.set(r, [null, null]); const w = want.get(r); w[i] = Math.max(w[i] ?? -1, h); };
      // (put takes the highest asked for an end; a cap from any mate comes in as its own ask, below)
      for (const r of decks) {
        r.deckEnd.forEach((e, i) => {
          const s0 = i ? r.deckLen : 0;
          const h = r.height(s0);
          // (never above where a climb from the street can have got to by there: see capH)
          if (e.kind === 'node') {
            const mates = ends.get(e.key).up.filter((o) => !down.has(o));
            const sOf = (o) => (ek(o.pts[0]) === e.key ? 0 : o.deckLen);
            const top = Math.max(...mates.map((o) => o.height(sOf(o))));
            put(r, i, Math.min(top, ...mates.map((o) => capOf(o, sOf(o)))));
          } else if (e.kind === 'join' && !down.has(e.to)) {
            const th = e.to.height(e.s);
            const tgt = Math.min(Math.max(h, th), capOf(r, s0), capOf(e.to, e.s));
            put(r, i, tgt);
            if (tgt > th + 0.05) { if (!joinUp.has(e.to)) joinUp.set(e.to, []); joinUp.get(e.to).push({ s: e.s, need: tgt }); }
          }
        });
      }
      let moved = false;
      for (const [r, [t0, t1]] of want) {
        const base = r.height;
        const d0 = t0 === null ? 0 : t0 - base(0);
        const d1 = t1 === null ? 0 : t1 - base(r.deckLen);
        if (Math.abs(d0) < 0.01 && Math.abs(d1) < 0.01) continue;
        moved = true;
        const Lc = Math.max(1, Math.min(r.deckLen / 2, 40));
        r.height = (s) => base(s) + d0 * (1 - ease(s / Lc)) + d1 * (1 - ease((r.deckLen - s) / Lc));
      }
      for (const [r, hs] of joinUp) {
        const base = r.height;
        r.height = (s) => base(s) + hs.reduce((a, q) => Math.max(a, (q.need - base(q.s)) * (1 - ease(Math.abs(s - q.s) / 40))), 0);
        moved = true;
      }
      joinUp.clear();
      for (const r of decks) if (r.capH) { const base = r.height; r.height = (s) => Math.min(base(s), r.capH(s)); }
      for (const r of decks) bake(r);
      if (!moved) break;
    }
    for (const r of decks) bake(r);
    const follow = []; // { r, i, prof, o }: forks running beside the deck they leave
    // a ramp that forks off another (at a joint, or partway along it) runs beside it, overlapping,
    // for a while before they part. One climbing while the other stayed level had them cut through
    // each other (James 2026-12-06「上下匝道需要更滑順」: the car drove up one and came out on the
    // other). The lesser one now keeps to the other's height while they overlap, then eases back
    // to its own over up to 60.
    {
      const closest = (o, x, z) => {
        let bd = Infinity;
        let bs = 0;
        for (let i = 0; i < o.pts.length - 1; i++) {
          const [ax, az] = o.pts[i];
          const [bx, bz] = o.pts[i + 1];
          const L = o.deckCum[i + 1] - o.deckCum[i];
          if (L < 0.01) continue;
          const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L)));
          const d = Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
          if (d < bd) { bd = d; bs = o.deckCum[i] + L * t; }
        }
        return [bd, bs];
      };
      const rank = (r) => (r.kind === 'link' ? 0 : 1) * 1000 + r.lanes * 10 + Math.min(9, r.deckLen / 200);
      const pointOn = (r, s) => {
        let k = 1;
        while (k < r.deckCum.length - 1 && r.deckCum[k] < s) k++;
        const L = r.deckCum[k] - r.deckCum[k - 1] || 1;
        const t = Math.max(0, Math.min(1, (s - r.deckCum[k - 1]) / L));
        return [r.pts[k - 1][0] + (r.pts[k][0] - r.pts[k - 1][0]) * t, r.pts[k - 1][1] + (r.pts[k][1] - r.pts[k - 1][1]) * t];
      };
      follow.length = 0;
      for (const r of decks) {
        r.deckEnd.forEach((e, i) => {
          let leaders = [];
          if (e.kind === 'join' && !down.has(e.to)) leaders = [e.to];
          else if (e.kind === 'node') leaders = ends.get(e.key).up.filter((o) => o !== r && !down.has(o) && rank(o) > rank(r));
          for (const o of leaders) {
            const gap = r.deckW + o.deckW - 0.3;
            const prof = [];
            for (let u = 0; u <= r.deckLen; u += 2) {
              const [x, z] = pointOn(r, i ? r.deckLen - u : u);
              const [d, sL] = closest(o, x, z);
              if (d > gap) { if (u > 4) break; continue; }
              prof.push([u, o.height(sL), sL]);
            }
            if (prof.length < 3 || prof[prof.length - 1][0] < 6) continue;
            // (the nearest point on the other jumps along it at its bends: smoothed, the first
            // point, the joint itself, kept)
            for (let pass = 0; pass < 3; pass++) {
              const hs = prof.map((q) => q[1]);
              for (let k = 1; k < prof.length; k++) {
                let sum = 0;
                let n = 0;
                for (let j = Math.max(0, k - 4); j <= Math.min(prof.length - 1, k + 4); j++) { sum += hs[j]; n++; }
                prof[k][1] = sum / n;
              }
            }
            follow.push({ r, i, prof, o });
          }
        });
      }
      for (const { r, i, prof } of follow) {
        const base = r.height;
        const Lf = prof[prof.length - 1][0];
        const B = Math.max(10, Math.min(60, (r.deckLen - Lf) / 2));
        const off = prof[prof.length - 1][1] - base(i ? r.deckLen - Lf : Lf);
        const at = (u) => {
          let k = 1;
          while (k < prof.length - 1 && prof[k][0] < u) k++;
          const [u0, h0] = prof[k - 1];
          const [u1, h1] = prof[k];
          return h0 + ((h1 - h0) * Math.max(0, Math.min(1, (u - u0) / (u1 - u0 || 1))));
        };
        // (still never above what a climb from the street reaches by there: a ramp that has to be
        // down soon passes under the other instead)
        r.height = (s) => {
          const u = i ? r.deckLen - s : s;
          if (u <= Lf) return Math.min(at(u), capOf(r, s));
          return Math.min(capOf(r, s), base(s) + off * (1 - ease(Math.min(1, (u - Lf) / B))));
        };
        bake(r);
      }
    }
    // Last of all, the whole network at once (James 2026-12-06「兩個都處理」: the ~50 pieces in the
    // tangled interchanges, 中和, 土城, 五股, 觀音山, still climbed like walls, held at both ends):
    // every deck sampled every 2, joints, ramps landing partway and forks running side by side
    // linked, and nothing anywhere allowed to rise faster than MAXS from what is next to it. Only
    // ever lowers: a climb that was too steep now starts lower down on the deck it leads to (a
    // gentle dip in the main line where a short ramp meets it), then the corners are rounded.
    // Where that brings a deck down onto one it crosses over, the lower one goes down too.
    {
      const MAXS = 0.32;
      const SP = 2;
      const R = []; // per sample: road
      const S = []; // s
      const H = []; // height
      const first = new Map(); // road → index of its first sample
      const cnt = new Map();
      for (const r of decks) {
        const n = Math.max(1, Math.ceil(r.deckLen / SP));
        first.set(r, R.length);
        cnt.set(r, n + 1);
        for (let k = 0; k <= n; k++) { const sk = (r.deckLen * k) / n; R.push(r); S.push(sk); H.push(r.height(sk)); }
      }
      const N = R.length;
      const nb = Array.from({ length: N }, () => []); // [other, cost (height it may rise to there)]
      const link = (a, b, c) => { nb[a].push(b, c); nb[b].push(a, c); };
      const at = (r, s2) => first.get(r) + Math.round((Math.max(0, Math.min(r.deckLen, s2)) / r.deckLen) * (cnt.get(r) - 1));
      const endIdx = (r, i) => first.get(r) + (i ? cnt.get(r) - 1 : 0);
      for (const r of decks) {
        const f = first.get(r);
        const n = cnt.get(r);
        for (let k = 1; k < n; k++) link(f + k - 1, f + k, MAXS * (S[f + k] - S[f + k - 1]));
        r.deckEnd.forEach((e, i) => {
          if (e.kind === 'node') for (const o of ends.get(e.key).up) { if (o !== r && !down.has(o) && first.has(o)) link(endIdx(r, i), endIdx(o, ek(o.pts[0]) === e.key ? 0 : 1), 0); }
          else if (e.kind === 'join' && first.has(e.to)) link(endIdx(r, i), at(e.to, e.s), 0.3);
        });
      }
      // (forks: tied to the deck they run beside)
      for (const fo of follow) if (first.has(fo.o) && first.has(fo.r)) for (const [u, , sL] of fo.prof) link(at(fo.r, fo.i ? fo.r.deckLen - u : u), at(fo.o, sL), 0.8);
      const L = Float64Array.from(H);
      // (a main road comes down at most MAIN_DROP for a short ramp; past that the ramp is what gets
      // steeper, near where it meets the main road)
      const MAIN_DROP = 9;
      const floor = new Float64Array(N);
      for (let k = 0; k < N; k++) floor[k] = R[k].kind === 'link' ? 0 : Math.max(0, H[k] - MAIN_DROP);
      const lower = (seeds) => {
        // multi-source: every sample's own height is where it starts; a cheaper way in lowers it
        const hp = new Heap2();
        for (const k of seeds) hp.push(k, L[k]);
        while (hp.size) {
          const [d, k] = hp.pop();
          if (d > L[k] + 1e-9) continue;
          const a = nb[k];
          for (let j = 0; j < a.length; j += 2) {
            const m = a[j];
            const v = Math.max(floor[m], d + a[j + 1]);
            if (v < L[m] - 1e-9) { L[m] = v; hp.push(m, v); }
          }
        }
      };
      lower([...Array(N).keys()]);
      // where a deck has come down onto one it crosses over, that one goes down under it (a few rounds)
      for (let round = 0; round < 3; round++) {
        const seeds = [];
        for (const c of deckCross) {
          if (!first.has(c.top) || !first.has(c.und)) continue;
          const kt = at(c.top, c.sT);
          const ku = at(c.und, c.sU);
          const want = L[kt] - LEVEL;
          if (L[ku] > want + 0.3) { L[ku] = Math.max(0.05, want); seeds.push(ku); }
        }
        if (!seeds.length) break;
        lower(seeds);
      }
      // a ramp held up by a main road it meets: it climbs to it at up to STEEP over its last stretch
      // (raised back only on ramps, never above where it was, never at the street)
      {
        const STEEP = 0.5;
        const hp = new Heap2();
        for (let k = 0; k < N; k++) hp.push(k, -L[k]);
        while (hp.size) {
          const [nd, k] = hp.pop();
          if (-nd < L[k] - 1e-9) continue;
          const a = nb[k];
          for (let j = 0; j < a.length; j += 2) {
            const m = a[j];
            if (R[m].kind !== 'link' || H[m] < 0.3) continue;
            const v = Math.min(H[m], L[k] - (a[j + 1] / MAXS) * STEEP);
            if (v > L[m] + 1e-9) { L[m] = v; hp.push(m, -v); }
          }
        }
      }
      // round the corners where anything was lowered (and around it), the street ends kept
      const moved = new Uint8Array(N);
      let nMoved = 0;
      for (let k = 0; k < N; k++) if (L[k] < H[k] - 0.05) { moved[k] = 1; nMoved++; }
      if (nMoved) {
        // (out to about 20 either side)
        let zone = moved.slice();
        for (let g = 0; g < 10; g++) {
          const z2 = zone.slice();
          for (let k = 0; k < N; k++) if (zone[k]) { const a = nb[k]; for (let j = 0; j < a.length; j += 2) z2[a[j]] = 1; }
          zone = z2;
        }
        const fixed = (k) => H[k] < 0.3; // (street level stays street level)
        for (let it = 0; it < 14; it++) {
          const L2 = Float64Array.from(L);
          for (let k = 0; k < N; k++) {
            if (!zone[k] || fixed(k)) continue;
            const a = nb[k];
            let sum = L[k];
            let n = 1;
            for (let j = 0; j < a.length; j += 2) { sum += L[a[j]]; n++; }
            L2[k] = Math.max(floor[k], Math.min(H[k], sum / n));
          }
          L.set(L2);
        }
        // (joints exactly level again after the rounding)
        for (let it = 0; it < 4; it++) for (let k = 0; k < N; k++) { const a = nb[k]; for (let j = 0; j < a.length; j += 2) if (a[j + 1] === 0 && L[a[j]] !== L[k]) L[k] = L[a[j]] = Math.max(floor[k], floor[a[j]], Math.min(L[k], L[a[j]])); }
        for (const r of decks) {
          const f = first.get(r);
          const n = cnt.get(r);
          let any = false;
          for (let k = 0; k < n; k++) if (zone[f + k] && Math.abs(L[f + k] - H[f + k]) > 0.01) { any = true; break; }
          if (!any) continue;
          const T = L.slice(f, f + n);
          const len = r.deckLen;
          r.height = (s2) => {
            const u = (Math.max(0, Math.min(len, s2)) / len) * (n - 1);
            const k = Math.min(n - 2, Math.floor(u));
            return Math.max(0.05, T[k] + (T[k + 1] - T[k]) * (u - k));
          };
        }
      }
      deckFix.lowered = nMoved;
      deckFix.drop = (r) => { const f = first.get(r); if (f === undefined) return 0; let m = 0; for (let k = 0; k < cnt.get(r); k++) m = Math.max(m, H[f + k] - L[f + k]); return m; };
    }
    // A ramp from the street, cut into pieces in the map, could still climb in a step where the
    // pieces join after all the passes above: 大直入口匝道 rose 0→6 over its first 27 then 6→10 in
    // the next 5 (James 2026-12-12「斷裂」). Along each such chain (a ground foot on a slip road,
    // then nothing but slip-road pieces end to end) the climb is laid again as one smooth curve,
    // where that is gentler than what it had, up to the first place something is tied to it (a
    // ramp landing on it partway, a fork running beside the deck it leaves): from there on it keeps
    // its height. Not where it would come nearer another deck in height, nor lower over a street
    // (Fable review 2026-12-12: main roads, joins, forks and decks beside each other were moved).
    {
      const sOf = (r, key) => (ends.get(ek(r.pts[0])) === ends.get(key) ? 0 : r.deckLen);
      const ties = new Map(); // road → [s] where something else is tied to its height
      const tie = (r, s2) => { if (!ties.has(r)) ties.set(r, []); ties.get(r).push(s2); };
      for (const o of decks) o.deckEnd.forEach((e) => { if (e.kind === 'join') tie(e.to, e.s); });
      for (const fo of follow) for (const [u, , sL] of fo.prof) { tie(fo.r, fo.i ? fo.r.deckLen - u : u); tie(fo.o, sL); }
      const tmpE = [];
      const othersAt = (x, z, self, w) => {
        const out = [];
        for (const g of hiGrid.query(x - 20, z - 20, x + 20, z + 20, tmpE)) {
          if (self.has(g.r) || down.has(g.r) || !g.r.height) continue;
          const [qx, qz] = closestOnSeg(x, z, g.ax, g.az, g.bx, g.bz);
          if (Math.hypot(qx - x, qz - z) > w + g.r.deckW) continue;
          out.push(g.r.height(g.r.deckCum[g.i] + Math.hypot(qx - g.ax, qz - g.az)));
        }
        return out;
      };
      const xzOn = (r, s2) => {
        let k = 1;
        while (k < r.deckCum.length - 1 && r.deckCum[k] < s2) k++;
        const t = Math.max(0, Math.min(1, (s2 - r.deckCum[k - 1]) / (r.deckCum[k] - r.deckCum[k - 1] || 1)));
        return [r.pts[k - 1][0] + (r.pts[k][0] - r.pts[k - 1][0]) * t, r.pts[k - 1][1] + (r.pts[k][1] - r.pts[k - 1][1]) * t];
      };
      let nChains = 0;
      for (const r0 of decks) {
        if (r0.kind !== 'link') continue;
        r0.deckEnd.forEach((e0, g0) => {
          if (e0.kind !== 'ground') return;
          const chain = []; // [road, from end index, distance at that end]
          const seen = new Set();
          let r = r0;
          let i = g0;
          let d = 0;
          let dEnd = Infinity; // (the first tie along the way)
          for (;;) {
            if (seen.has(r)) return;
            seen.add(r);
            chain.push([r, i, d]);
            for (const s2 of ties.get(r) || []) dEnd = Math.min(dEnd, d + (i ? r.deckLen - s2 : s2));
            d += r.deckLen;
            if (dEnd + 20 < d) break;
            const e = r.deckEnd[1 - i];
            if (e.kind !== 'node') break;
            const others = ends.get(e.key).up.filter((o) => o !== r && !down.has(o));
            if (others.length !== 1 || others[0].kind !== 'link') break;
            const o = others[0];
            if (Math.abs(o.height(sOf(o, e.key)) - r.height(i ? 0 : r.deckLen)) > 0.3) return;
            r = o;
            i = sOf(o, e.key) ? 1 : 0;
          }
          // (the deck it climbs to and merges with is no obstacle: it comes nearer to that one on purpose)
          const skip = new Set(seen);
          const [rl, il] = chain[chain.length - 1];
          const eL = rl.deckEnd[1 - il];
          if (eL.kind === 'node') for (const o of ends.get(eL.key).up) skip.add(o);
          if (eL.kind === 'join') skip.add(eL.to);
          for (const fo of follow) if (seen.has(fo.r)) skip.add(fo.o);
          // (a little past the first tie, so the climb eases into the height it is tied to there
          // instead of stepping up to it in a few metres)
          const D = Math.min(d, dEnd + 20);
          if (D < 10 || D > 2 * RAMP) return;
          const hAt = (dd) => { for (const [q, qi, q0] of chain) if (dd <= q0 + q.deckLen + 1e-6) return q.height(qi ? q.deckLen - (dd - q0) : dd - q0); return 0; };
          const Hend = hAt(D);
          if (Hend < 1) return;
          const want = (q, qi, q0, s2) => { const dd = q0 + (qi ? q.deckLen - s2 : s2); return dd >= D ? q.height(s2) : Hend * ease(dd / D); };
          // the steepest it climbs now, up to D
          let worst = 0;
          for (let dd = 0; dd + 2 <= D; dd += 2) worst = Math.max(worst, Math.abs(hAt(dd + 2) - hAt(dd)) / 2);
          if (worst <= (Hend / D) * 1.6) return; // (already about as even as it can be)
          for (const [q, qi, q0] of chain) {
            for (let s2 = 0; s2 <= q.deckLen; s2 += 3) {
              const dd = q0 + (qi ? q.deckLen - s2 : s2);
              if (dd >= D) continue;
              const h0 = q.height(s2);
              const h1 = want(q, qi, q0, s2);
              if (Math.abs(h1 - h0) < 0.3) continue;
              const [x, z] = xzOn(q, s2);
              // (nor lower over a street running underneath, away from its own foot)
              if (h1 < 5.5 && h1 < h0 && dd > 25 && roadAt(x, z, 1)) return;
              for (const ho of othersAt(x, z, skip, q.deckW)) if (Math.abs(h1 - ho) < Math.min(LEVEL, Math.abs(h0 - ho)) - 0.3) return;
            }
          }
          for (const [q, qi, q0] of chain) {
            if (q0 >= D) continue;
            const n = Math.max(1, Math.ceil(q.deckLen));
            const T = new Float64Array(n + 1);
            for (let k = 0; k <= n; k++) T[k] = want(q, qi, q0, (q.deckLen * k) / n);
            const len = q.deckLen;
            q.height = (s2) => {
              const u = (Math.max(0, Math.min(len, s2)) / len) * n;
              const k = Math.min(n - 1, Math.floor(u));
              return Math.max(0.05, T[k] + (T[k + 1] - T[k]) * (u - k));
            };
          }
          nChains++;
        });
      }
      deckFix.evened = nChains;
    }
    // dense samples along each deck: x, z, s, h and the unit normal (with a capped miter at bends)
    const STEP = 5; // (short pieces where it climbs, so the curves stay round)
    for (const r of decks) {
      const raw = [];
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = r.deckCum[i + 1] - r.deckCum[i];
        if (L < 0.05) continue;
        // (pieces only where the deck climbs or drops; a level stretch needs none)
        // (pieces only where the deck climbs or drops; a level stretch needs none)
        const level = [0.25, 0.5, 0.75, 1].every((f) => Math.abs(r.height(r.deckCum[i] + L * f) - r.height(r.deckCum[i])) < 0.01);
        const n = level ? 1 : Math.max(1, Math.ceil(L / STEP));
        for (let k = 0; k < n; k++) raw.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, r.deckCum[i] + (L * k) / n]);
      }
      const last = r.pts[r.pts.length - 1];
      raw.push([last[0], last[1], r.deckLen]);
      // (an end that meets another across a small gap in the map: both go to the middle of it)
      if (r.deckSnap?.[0]) { raw[0][0] = r.deckSnap[0][0]; raw[0][1] = r.deckSnap[0][1]; }
      if (r.deckSnap?.[1]) { raw[raw.length - 1][0] = r.deckSnap[1][0]; raw[raw.length - 1][1] = r.deckSnap[1][1]; }
      const S = raw.map(([x, z, s], i) => {
        const a = raw[Math.max(0, i - 1)];
        const b = raw[Math.min(raw.length - 1, i + 1)];
        let dx = b[0] - a[0];
        let dz = b[1] - a[1];
        const L = Math.hypot(dx, dz) || 1;
        dx /= L;
        dz /= L;
        let k = 1;
        if (i > 0 && i < raw.length - 1) {
          const la = Math.hypot(x - a[0], z - a[1]) || 1;
          const cos = ((x - a[0]) / la) * dx + ((z - a[1]) / la) * dz;
          k = Math.min(1.6, 1 / Math.max(0.6, Math.sqrt((1 + cos) / 2)));
        }
        return { x, z, s, h: r.height(s), nx: -dz * k, nz: dx * k, ux: dx, uz: dz };
      });
      r.deckS = S;
    }
    // Where just two viaducts meet end to end (a road cut in two in the map, a ramp in pieces), both
    // ends share one point and one mitred edge: each was cut square to its own way, so at a bend
    // the joint showed a wedge or a step in the side (James 2026-12-12「斷裂」)
    for (const [key, e] of ends) {
      const two = e.up.filter((o) => !down.has(o) && o.deckS);
      if (two.length !== 2 || e.ground || e.tunnel) continue;
      const [A, B] = two.map((r) => {
        const i = ends.get(ek(r.pts[0])) === e ? 0 : 1;
        const q = i ? r.deckS[r.deckS.length - 1] : r.deckS[0];
        return { r, q, ox: i ? q.ux : -q.ux, oz: i ? q.uz : -q.uz };
      });
      if (A.r === B.r || -(A.ox * B.ox + A.oz * B.oz) < 0.5 || Math.abs(A.q.h - B.q.h) > 0.3 || Math.hypot(A.q.x - B.q.x, A.q.z - B.q.z) > 13) continue;
      let dx = A.ox - B.ox;
      let dz = A.oz - B.oz;
      const L = Math.hypot(dx, dz) || 1;
      dx /= L;
      dz /= L;
      const x = (A.q.x + B.q.x) / 2;
      const z = (A.q.z + B.q.z) / 2;
      for (const { q } of [A, B]) {
        const sg = dx * q.ux + dz * q.uz < 0 ? -1 : 1;
        const k = Math.min(1.6, 1 / Math.max(0.6, Math.abs(dx * q.ux + dz * q.uz)));
        q.x = x;
        q.z = z;
        q.nx = -dz * sg * k;
        q.nz = dx * sg * k;
      }
    }
    for (const r of decks) for (let i = 0; i < r.deckS.length - 1; i++) roadDeckSegs.push([r, r.deckS[i], r.deckS[i + 1]]);
    // is (x, z) at height y on some other deck (inside its edges)?
    const deckGrid = new Grid(40);
    for (const r of decks) {
      const S = r.deckS;
      for (let i = 0; i < S.length - 1; i++) {
        const a = S[i];
        const b = S[i + 1];
        deckGrid.add({ r, a, b }, Math.min(a.x, b.x) - r.deckW, Math.min(a.z, b.z) - r.deckW, Math.max(a.x, b.x) + r.deckW, Math.max(a.z, b.z) + r.deckW);
      }
    }
    const tmpD = [];
    const onOtherDeck = (x, z, y, self) => {
      for (const g of deckGrid.query(x, z, x, z, tmpD)) {
        if (g.r === self) continue;
        const { a, b } = g;
        const L2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / L2));
        const qx = a.x + (b.x - a.x) * t;
        const qz = a.z + (b.z - a.z) * t;
        if ((x - qx) ** 2 + (z - qz) ** 2 > (g.r.deckW - 0.2) ** 2) continue;
        if (Math.abs(a.h + (b.h - a.h) * t - y) < 2.5) return true;
      }
      return false;
    };
    for (const r of decks) for (let i = 0; i < r.deckS.length - 1; i++) addSightDeck(r.deckS[i], r.deckS[i + 1], r.deckW, THICK, PAR);
    const asphalt = [];
    const asphaltLow = [];
    const paintLow = [];
    const LOW = 1.5;
    const concrete = [];
    const paint = [];
    const quad = (arr, p0, p1, p2, p3) => arr.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    const at = (q, off, dy = 0) => [q.x + q.nx * off, q.h + dy, q.z + q.nz * off];
    const pillars = [];
    const pillarAt = new Set(); // (one per 6×6 cell: no two pillars inside each other)
    for (const r of decks) {
      const S = r.deckS;
      const W = r.deckW;
      const par = [-1, 1].map((sd) => S.map((q) => !onOtherDeck(q.x + q.nx * sd * (W - 0.3), q.z + q.nz * sd * (W - 0.3), q.h, r)));
      for (let i = 0; i < S.length - 1; i++) {
        const a = S[i];
        const b = S[i + 1];
        // (the low end of a ramp, where it comes down on to a street, goes in its own mesh drawn
        // above the street's sidewalk and asphalt: with the deck's rank the sidewalk and ground
        // showed through it in patches; James 2026-12-13「匝道跟路面的銜接…避免地面破圖露出」)
        if (a.h < LOW && b.h < LOW) {
          // (inside the parapets, which it showed through by a few pixels at this rank; and no lower
          // than the street's asphalt, 0.022, so the rank is not all that keeps it on top up close)
          const wl = par[0][i] && par[0][i + 1] ? W - 0.5 : W;
          const wr = par[1][i] && par[1][i + 1] ? W - 0.5 : W;
          const lo = (q, off) => { const v = at(q, off); v[1] = Math.max(v[1], 0.026); return v; };
          quad(asphaltLow, lo(a, -wl), lo(a, wr), lo(b, wr), lo(b, -wl));
        } else quad(asphalt, at(a, -W), at(a, W), at(b, W), at(b, -W)); // top (faces up: left→right→ahead)
        quad(concrete, at(a, W, -THICK), at(a, -W, -THICK), at(b, -W, -THICK), at(b, W, -THICK)); // underside
        for (const [j, sd] of [[0, -1], [1, 1]]) {
          const o = sd * W;
          const up = par[j][i] && par[j][i + 1] ? PAR : 0;
          // outer face, from the underside up to the parapet top (or the deck edge)
          const f = [at(a, o, -THICK), at(b, o, -THICK), at(b, o, up), at(a, o, up)];
          quad(concrete, ...(sd > 0 ? f : [f[1], f[0], f[3], f[2]]));
          if (!up) continue;
          const i0 = sd * (W - 0.5);
          const g = [at(a, i0, 0), at(a, i0, PAR), at(b, i0, PAR), at(b, i0, 0)];
          quad(concrete, ...(sd > 0 ? g : [g[3], g[2], g[1], g[0]])); // inner face
          const t = [at(a, i0, PAR), at(a, o, PAR), at(b, o, PAR), at(b, i0, PAR)];
          quad(concrete, ...(sd > 0 ? t : [t[1], t[0], t[3], t[2]])); // top of the parapet
        }
      }
      // a ramp foot turning on to its street: a round end, as the streets' ends have (drawRoad)
      for (const [i, q] of [[0, S[0]], [1, S[S.length - 1]]]) {
        if (r.deckEnd[i].kind !== 'ground' || q.h > 0.3 || !capped(r, i)) continue;
        const y = Math.max(q.h, 0.026);
        const R = W - 0.5;
        for (let k = 0; k < 12; k++) {
          const a0 = (k / 12) * Math.PI * 2;
          const a1 = ((k + 1) / 12) * Math.PI * 2;
          asphaltLow.push(q.x, y, q.z, q.x + Math.cos(a1) * R, y, q.z + Math.sin(a1) * R, q.x + Math.cos(a0) * R, y, q.z + Math.sin(a0) * R);
        }
      }
      // a deck that just stops in the air (the map's edge): close it off
      for (const [i, q] of [[0, S[0]], [1, S[S.length - 1]]]) {
        if (r.deckEnd[i].kind !== 'free' || q.h < 1) continue;
        const f = [at(q, -W, -THICK), at(q, W, -THICK), at(q, W, PAR), at(q, -W, PAR)];
        quad(concrete, ...(i ? f : [f[1], f[0], f[3], f[2]]));
      }
      // lane lines: a solid edge line each side and dashes between the lanes
      const lineAt = (s0, s1, off, w) => {
        let i = 0;
        while (i < S.length - 2 && S[i + 1].s < s0) i++;
        const pts = [];
        const lerp = (s) => {
          while (i < S.length - 2 && S[i + 1].s < s) i++;
          const a = S[i];
          const b = S[i + 1];
          const t = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1)));
          return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: a.h + (b.h - a.h) * t, nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t };
        };
        pts.push(lerp(s0));
        for (let k = i + 1; k < S.length - 1 && S[k].s < s1; k++) pts.push(S[k]);
        pts.push(lerp(s1));
        for (let k = 0; k < pts.length - 1; k++) {
          // (no paint where this deck runs over another one beside it: their lines crossed in a mess)
          const m = pts[k];
          if (onOtherDeck(m.x + m.nx * off, m.z + m.nz * off, m.h, r)) continue;
          quad(pts[k].h < LOW && pts[k + 1].h < LOW ? paintLow : paint, at(pts[k], off - w, 0.04), at(pts[k], off + w, 0.04), at(pts[k + 1], off + w, 0.04), at(pts[k + 1], off - w, 0.04));
        }
      };
      const total = r.deckLen;
      for (const sd of [-1, 1]) lineAt(0, total, sd * (W - 1.1), 0.12);
      const lanes = Math.max(1, r.lanes);
      const lw = (2 * W - 2.2) / lanes;
      for (let k = 1; k < lanes; k++) {
        const off = -W + 1.1 + k * lw;
        for (let s0 = 2; s0 < total - 2; s0 += 10) lineAt(s0, Math.min(total - 2, s0 + 4), off, 0.12);
      }
      // pillars every ~28 along the road wherever the deck is high, kept off the streets below
      // and out of each other (two decks side by side)
      for (let s2 = 10; s2 < total - 5; s2 += 28) {
        const h = r.height(s2);
        if (h < 3) continue;
        let i = 1;
        while (i < r.deckCum.length - 1 && r.deckCum[i] < s2) i++;
        const t = (s2 - r.deckCum[i - 1]) / ((r.deckCum[i] - r.deckCum[i - 1]) || 1);
        const x = r.pts[i - 1][0] + (r.pts[i][0] - r.pts[i - 1][0]) * t;
        const z = r.pts[i - 1][1] + (r.pts[i][1] - r.pts[i - 1][1]) * t;
        if (roadAt(x, z, 0.5)) continue;
        // (nor through a lower deck: one passing underneath has its own pillars, this one would stand on it)
        if (deckGrid.query(x, z, x, z, tmpD).some((g) => {
          if (g.r === r) return false;
          const { a, b } = g;
          const L2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
          const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / L2));
          return (x - a.x - (b.x - a.x) * t) ** 2 + (z - a.z - (b.z - a.z) * t) ** 2 < (g.r.deckW + 1.5) ** 2 && a.h + (b.h - a.h) * t < h - 2;
        })) continue;
        const cell = Math.round(x / 6) + ',' + Math.round(z / 6);
        if (pillarAt.has(cell)) continue;
        pillarAt.add(cell);
        pillars.push([x, z, h - THICK]);
        // (solid only up to the deck's underside: a car on a deck beside it, where two ramps part
        // overlapping, drives over it; James 2026-12-06「我是要真的能上快速道路的意思」)
        solids.add({ min: { x: x - 1.4, y: 0, z: z - 1.4 }, max: { x: x + 1.4, y: h - THICK, z: z + 1.4 }, enabled: true }, x - 1.4, z - 1.4, x + 1.4, z + 1.4);
      }
    }
    const meshOf = (arr, mat, shadow, receive = true) => {
      if (!arr.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow;
      m.receiveShadow = receive;
      root.add(m);
    };
    // (the concrete casts shadows but takes none: its sides and underside, lit only by the sky,
    // caught its own shadow in a fine dotted pattern, shadow acne, so that from afar a deck looked
    // full of holes; James 2026-12-12)
    meshOf(concrete, toon('#b0b1b4'), true, false);
    meshOf(asphalt, layered(new THREE.MeshLambertMaterial({ color: '#66676c' }), 1), false);
    meshOf(paint, layered(new THREE.MeshBasicMaterial({ color: '#e9e9e4' }), 3), false);
    meshOf(asphaltLow, layered(new THREE.MeshLambertMaterial({ color: '#66676c' }), 5), false); // (over walk 3, road 4)
    meshOf(paintLow, layered(new THREE.MeshBasicMaterial({ color: '#e9e9e4' }), 7), false); // (over street paint 6)
    if (pillars.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 1, 2.8).translate(0, 0.5, 0), toon('#b4b5b8'), pillars.length);
      const m4 = new THREE.Matrix4();
      pillars.forEach(([x, z, h], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1))));
      im.castShadow = true;
      root.add(im);
    }
    // Where a ramp comes down to the ground with no street there (James 2026-12-12「斷裂跟道路消失」:
    // the map's ways stop there, or the street it leads on to is cut off), it used to end on bare
    // ground, the car driving on in a field. Now a short street leads on from the foot to the
    // nearest street within reach; farther than that (the map ends) the foot is closed with
    // barriers. Drawn after every lot (below), so nothing placed moves for it.
    {
      const tmpF = [];
      for (const r of decks) {
        r.deckEnd.forEach((e, i) => {
          if (e.kind !== 'ground') return;
          const S = r.deckS;
          const q = i ? S[S.length - 1] : S[0];
          const q2 = i ? S[Math.max(0, S.length - 4)] : S[Math.min(S.length - 1, 3)];
          if (q.h > 1) return;
          // (it ends on a piece drawn at street level, a flat bit or a stub: that is its street)
          const pe = r.pts[i ? r.pts.length - 1 : 0];
          if (ends.get(ek(pe))?.up.some((o) => down.has(o))) return;
          const L = Math.hypot(q.x - q2.x, q.z - q2.z) || 1;
          const foot = { r, x: q.x, z: q.z, ux: (q.x - q2.x) / L, uz: (q.z - q2.z) / L, w: r.deckW, to: null };
          let best = null;
          const R = 70;
          for (const sg of segGrid.query(q.x - R, q.z - R, q.x + R, q.z + R, tmpF)) {
            if (sg.road.kind === 'footway') continue;
            const [qx, qz] = closestOnSeg(q.x, q.z, sg.ax, sg.az, sg.bx, sg.bz);
            const dd = Math.hypot(qx - q.x, qz - q.z);
            const gap = dd - sg.half;
            // (a street behind the foot, back under its own ramp, is no way on)
            if (gap > 2.5 && (qx - q.x) * foot.ux + (qz - q.z) * foot.uz < 0.4 * dd) continue;
            if (!best || gap < best.gap) best = { gap, qx, qz, half: sg.half, bridge: sg.road.bridge };
          }
          if (best && best.gap <= 2.5) return; // (it lands on a street: nothing to do)
          if (best && best.gap <= R - 10) {
            // (not across the river, unless on to a bridge over it)
            const n = Math.ceil(Math.hypot(best.qx - q.x, best.qz - q.z) / 3);
            let wet = false;
            for (let k = 1; k < n && !best.bridge; k++) if (inWater(q.x + ((best.qx - q.x) * k) / n, q.z + ((best.qz - q.z) * k) / n)) { wet = true; break; }
            if (!wet) foot.to = [best.qx, best.qz];
          }
          deckFeet.push(foot);
        });
      }
      deckFix.feet = deckFeet;
    }
    if (flat.size || stub.size) {
      const G = { walk: [], road: [], white: [], yellow: [] };
      for (const r of flat) drawRoad(r, G);
      // (the stubs too, at street level: left undrawn, the road just stopped there; James 2026-12-12)
      for (const r of stub) drawRoad(r, G);
      for (const k of ['walk', 'road', 'white', 'yellow']) addMerged(G[k], roadMats[k]);
    }
  }
  // bridge rails, only where the bridge is actually over the river (a bridge way also runs over
  // the streets at its ends, and rails there would wall those streets off)
  const railGeos = [];
  for (const r of roads) {
    if (!r.bridge || r.elevated) continue;
    const runs = [];
    let run = [];
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4));
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n;
        const z = az + ((bz - az) * k) / n;
        if (inWater(x, z)) run.push([x, z]);
        else if (run.length) { runs.push(run); run = []; }
      }
    }
    if (run.length) runs.push(run);
    for (const pts of runs) {
      if (pts.length < 2) continue;
      // a divided bridge: no rail down the middle, only on the outside of each carriageway
      const sides = r.split ? [1] : [-1, 1];
      for (const side of sides) railGeos.push(ribbon(pts, 0.35, 0, side * (r.half + SIDEWALK - 0.3)));
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.05) continue; // a repeated point would make an invisible post
        const nx = -(bz - az) / L;
        const nz = (bx - ax) / L;
        for (const side of r.split ? [1] : [-1, 1]) {
          const o = side * (r.half + SIDEWALK - 0.3);
          addSolid([[ax + nx * (o - 0.3), az + nz * (o - 0.3)], [bx + nx * (o - 0.3), bz + nz * (o - 0.3)], [bx + nx * (o + 0.3), bz + nz * (o + 0.3)], [ax + nx * (o + 0.3), az + nz * (o + 0.3)]], 0, 1.4, null);
        }
      }
    }
  }
  if (railGeos.length) addMerged(railGeos, toon('#e9e6df'), 1.1);

  function addSolid(poly, y0, y1, data) {
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    const s = {
      poly, min: { x: Math.min(...xs), y: y0, z: Math.min(...zs) }, max: { x: Math.max(...xs), y: y1, z: Math.max(...zs) },
      enabled: true, ...data,
    };
    solids.add(s, s.min.x, s.min.z, s.max.x, s.max.z);
    return s;
  }

  // ---- landmarks ----
  const labelMats = [];
  function label(text, x, y, z, w = 22) {
    const { t, aspect } = signTexture(text);
    const m = new THREE.SpriteMaterial({ map: t, depthTest: true, fog: false });
    const s = new THREE.Sprite(m);
    s.scale.set(w, w / aspect, 1);
    s.position.set(x, y, z);
    s.renderOrder = 5;
    root.add(s);
    labelMats.push(m);
    return s;
  }
  const seenNames = new Set();
  for (const lm of MAP.landmarks) {
    if (seenNames.has(lm.n)) continue;
    let poly = lm.p ? lm.p.map(g) : null;
    // James 2026-12-06「碧潭吊橋附近大破圖 整個灰色」: 新店溪、景美溪、貓空纜車 and the bridges come from
    // the map as open lines (a river's centre line, a cable), not footprints. Closing one into a
    // polygon and raising it made a 12-high grey slab over all of 新店. A line has no footprint:
    // no block, no wall, no zone (lots still find it by name through MAP.landmarks)
    if (poly && (poly.length < 3 || Math.hypot(poly[0][0] - poly[poly.length - 1][0], poly[0][1] - poly[poly.length - 1][1]) > 0.5)) poly = null;
    if (!poly) continue;
    seenNames.add(lm.n);
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const cz = zs.reduce((a, b) => a + b, 0) / zs.length;
    const top = Math.max(...zs);
    const isArea = KIND.area.has(lm.k) || lm.k === 'zoo' || /大學|國小|國中|公園|園邸|花園|特區|運動場|夜市|濕地|溼地|學/.test(lm.n);
    const zoneLine = LINES[lm.n] || `這裡是${lm.n}。`;
    zones.push({ name: lm.n, poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), line: zoneLine, seen: false });
    // (James 2026-12-06「有些縫合計畫無法自動尋路」) landmarks that aren't a building were stood up as
    // 12-high blocks: 漁人碼頭 (a marina: the wharf and 觀海路's end were inside a wall the cat
    // couldn't walk out of), 新店溪 / 景美溪 (rivers: a wall 1 km wide over the 新店溪 riverside, where
    // 縫合 survey spots are), bridges, 仙跡岩, 貓空纜車. Now only their name and zone; the entry stays
    // in the landmark list exactly as before, so no lot or building moves.
    if (lm.k === 'marina' || (!lm.k && /溪|河|橋|纜車|岩|山/.test(lm.n))) {
      lmSolids.push({ name: lm.n, poly, area: true, open: true, newd: lm.d === 'new' || lm.d === 'new2' || lm.d === 'new3' || lm.d === 'new4', gen: genOf(lm) });
      label(lm.n, cx, 14, cz, Math.min(40, Math.max(18, lm.n.length * 4)));
      continue;
    }
    if (isArea) {
      const col = /大學|國小|國中|學/.test(lm.n) ? '#d8cfb8' : /運動場|球場/.test(lm.n) ? '#c96a52' : '#a9c585';
      root.add(flatPoly(poly, 0.006, new THREE.MeshLambertMaterial({ color: col })));
      lmSolids.push({ name: lm.n, poly, area: true, newd: lm.d === 'new' || lm.d === 'new2' || lm.d === 'new3' || lm.d === 'new4', gen: genOf(lm) });
      label(lm.n, cx, 14, cz, Math.min(40, Math.max(18, lm.n.length * 4)));
      continue;
    }
    const h = Math.max(8, (lm.h || KIND.heights[lm.k] || 30) * GEO);
    const color = KIND.colors[lm.k] || '#d6d1c6';
    // A 捷運站 whose outline lies across the street (James 2026-12-06「捷運站是在地面上的 也需要架高 而不是
    // 直接擋在馬路上 車子可以穿越過去??」: the map's outline of a station is the whole of it, also what
    // is under or over the road, and it was drawn as a block on the ground that cars drove through).
    // It is lifted clear of the street on pillars that stand beside the carriageway; nothing of it
    // is left on the road. Its outline stays in the landmark list, so no lot or building moves.
    if (/站$/.test(lm.n)) {
      const b0 = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      const inside = [];
      for (let x = b0[0] + 1; x <= b0[1]; x += 2.5) for (let z = b0[2] + 1; z <= b0[3]; z += 2.5) if (pointInPoly(x, z, poly)) inside.push([x, z]);
      const onRoad = inside.filter(([x, z]) => roadAt(x, z, -0.5)).length;
      if (inside.length && onRoad > inside.length * 0.1) {
        const LIFT = 9; // (a bus and the street trees pass under)
        const D = 7;
        const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
        const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false }).rotateX(-Math.PI / 2), toon(color));
        mesh.position.y = LIFT;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        root.add(mesh);
        const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.3, bevelSegments: 1 }).rotateX(-Math.PI / 2), toon('#8fa3ad'));
        roof.position.y = LIFT + D;
        root.add(roof);
        // pillars: under the block, off the road and the pavement's edge, well apart
        const legs = [];
        for (const [x, z] of inside) {
          if (roadAt(x, z, 2.4) || legs.some((q) => Math.hypot(q[0] - x, q[1] - z) < 13)) continue;
          if (![[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([dx, dz]) => pointInPoly(x + dx, z + dz, poly))) continue;
          legs.push([x, z]);
        }
        // (a station that is all over the carriageway: legs on the pavement beside it, each with a
        // beam in under the block)
        if (legs.length < 4) {
          const M = 9;
          const ring = [];
          for (let x = b0[0] - M; x <= b0[1] + M; x += 2.5) for (let z = b0[2] - M; z <= b0[3] + M; z += 2.5) {
            if (pointInPoly(x, z, poly) || roadAt(x, z, 2.4)) continue;
            let near = null;
            let nd = M * M;
            for (const q of inside) { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < nd) { nd = d; near = q; } }
            if (near) ring.push([x, z, near, nd]);
          }
          ring.sort((a, b) => a[3] - b[3]);
          for (const [x, z, near] of ring) {
            if (legs.length >= 8) break;
            if (legs.some((q) => Math.hypot(q[0] - x, q[1] - z) < 13)) continue;
            legs.push([x, z]);
            const bl = Math.hypot(near[0] - x, near[1] - z) + 3;
            const beam = new THREE.Mesh(new THREE.BoxGeometry(bl, 1.2, 1.8), toon('#b4b5b8'));
            beam.position.set((x + near[0]) / 2, LIFT - 0.6, (z + near[1]) / 2);
            beam.rotation.y = -Math.atan2(near[1] - z, near[0] - x);
            root.add(beam);
          }
        }
        if (legs.length) {
          const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2, LIFT, 2).translate(0, LIFT / 2, 0), toon('#b4b5b8'), legs.length);
          const mm = new THREE.Matrix4();
          legs.forEach(([x, z], i) => { im.setMatrixAt(i, mm.makeTranslation(x, 0, z)); addSolid([[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], 0, LIFT); });
          im.castShadow = true;
          root.add(im);
        }
        const s = addSolid(poly, LIFT, LIFT + D, { mesh, occluder: true, landmark: lm.n });
        lmSolids.push({ name: lm.n, poly, solid: s, raised: true, newd: lm.d === 'new' || lm.d === 'new2' || lm.d === 'new3' || lm.d === 'new4', gen: genOf(lm) });
        // (the camera pulls in under it like under a viaduct)
        const longX = b0[1] - b0[0] >= b0[3] - b0[2];
        const a = longX ? { x: b0[0], z: cz, h: LIFT + D } : { x: cx, z: b0[2], h: LIFT + D };
        const e = longX ? { x: b0[1], z: cz, h: LIFT + D } : { x: cx, z: b0[3], h: LIFT + D };
        addSightDeck(a, e, (longX ? b0[3] - b0[2] : b0[1] - b0[0]) / 2, D, 1);
        label(lm.n, cx, LIFT + D + 8, cz, Math.min(40, Math.max(16, lm.n.length * 4)));
        continue;
      }
    }
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, toon(color));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    if (lm.k === 'place_of_worship' || lm.k === 'museum') {
      // temple / palace roof: a darker, slightly bigger slab on top
      const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 0.4, bevelSegments: 1 }).rotateX(-Math.PI / 2), toon(lm.k === 'museum' ? '#5f8a6a' : '#b8473a'));
      roof.position.y = h;
      root.add(roof);
    }
    const s = addSolid(poly, 0, h, { mesh, occluder: true, landmark: lm.n });
    lmSolids.push({ name: lm.n, poly, solid: s, newd: lm.d === 'new' || lm.d === 'new2' || lm.d === 'new3' || lm.d === 'new4', gen: genOf(lm) });
    label(lm.n, cx, h + 8, cz, Math.min(40, Math.max(16, lm.n.length * 4)));
    // a sign at street level on the south face, readable from the camera
    void top;
  }
  const inLandmark = (x, z, m = 0) => lmSolids.some((l) => {
    const xs = l.poly.map((p) => p[0]);
    const zs = l.poly.map((p) => p[1]);
    if (x < Math.min(...xs) - m || x > Math.max(...xs) + m || z < Math.min(...zs) - m || z > Math.max(...zs) + m) return false;
    return pointInPoly(x, z, l.poly);
  });
  // cache landmark bounds for the check above
  for (const l of lmSolids) {
    const xs = l.poly.map((p) => p[0]);
    const zs = l.poly.map((p) => p[1]);
    l.b = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  }

  // ---- 東吳大學外雙溪校區, in detail ----
  const campus = buildCampus({ root, addSolid, label, flatPoly, ribbon, roadAt, zones, scene });

  // ---- home: an apartment block beside 金門街, a little way in from 大觀路 ----
  const old3 = (q) => !(q.gen >= 3); // everything placed before 中和/新店/中正/大安 (and 景美/木柵/深坑) ignores their streets
  const home = (() => {
    const step = MAP.route.steps.find((st) => st[0] === '金門街') || MAP.route.steps[0];
    const tx = step[1] * GEO;
    const tz = step[2] * GEO;
    let best = null;
    let bd = Infinity;
    // (gen 3 left out: 中正 has a 金門街 of its own, and nothing older may move)
    const named = roads.filter((r) => r.name === '金門街' && !r.elevated && !r.bridge && !(r.gen >= 3));
    for (const r of named.length ? named : roads.filter((q) => !(q.gen >= 3))) {
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 40) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        for (let t = 20; t <= L - 20; t += 8) {
          const x = ax + ux * t;
          const z = az + uz * t;
          for (const sd of [1, -1]) {
            const nx = -uz * sd;
            const nz = ux * sd;
            // building centre and the apron in front of it must be clear of every other street
            const cx = x + nx * (r.half + 25);
            const cz = z + nz * (r.half + 25);
            const ex = x + nx * (r.half + 8);
            const ez = z + nz * (r.half + 8);
            const hit = roadAt(cx, cz, 22, old3);
            const hit2 = roadAt(ex, ez, 2, old3);
            // room for the little 居家雜貨 shop next door, too
            const sx = x + ux * 36 + nx * (r.half + 18);
            const sz = z + uz * 36 + nz * (r.half + 18);
            const hit3 = roadAt(sx, sz, 10, old3);
            if ((hit && hit.road !== r) || (hit2 && hit2.road !== r) || (hit3 && hit3.road !== r) || inWater(cx, cz) || inWater(sx, sz)) continue;
            const d = Math.hypot(x - tx, z - tz);
            if (d < bd) { bd = d; best = { x, z, ux, uz, nx, nz, half: r.half, road: r.name }; }
          }
        }
      }
    }
    return best;
  })();
  const homeKeep = { x: home.x + home.nx * (home.half + 22), z: home.z + home.nz * (home.half + 22), r: 30 };
  const shopKeep = { x: home.x + home.ux * 36 + home.nx * (home.half + 18), z: home.z + home.uz * 36 + home.nz * (home.half + 18), r: 16 };
  // the row of shops down the street the other way (五金行, 機車行, 汽車展示中心; James 2026-12-04)
  const rowKeeps = [-30, -47, -70, -94, -113].map((a) => ({ x: home.x + home.ux * a + home.nx * (home.half + 13), z: home.z + home.uz * a + home.nz * (home.half + 13), r: a === -70 ? 18 : 13 }));
  // 外雙溪 by 臨溪路: the riverbank deck (explore.js riverSCU) and the 親水步道 lot beside it (civic.js)
  // stay clear of the buildings the 士林 streets (districts.json) bring along
  rowKeeps.push({ x: 3011, z: -2891, r: 60 });

  // ---- 起始地 永和 (James 2026-12-06「在永和蓋一條家的街」「以後新玩家也可以自選起始地」): a second
  // street for the 三合院 and its shops, on a 永和 street (gen 2), picked like 金門街 above but
  // checking the whole frontage: every reserved circle clear of other streets, water, parks and
  // landmarks, all on one straight piece of road. Its circles only keep gen-2 buildings and lots
  // away, so nothing older moves. Same circles as 金門街 plus the ground of the 三合院 expansion
  // (慢慢旅社 behind the house, the moved 菜圃: the expansion thread's numbers, homeFrame z from the
  // street centre = half + 12.2 + z).
  const keepsOf = (h) => {
    const P = (a, b, r) => ({ x: h.x + h.ux * a + h.nx * b, z: h.z + h.uz * a + h.nz * b, r });
    return [P(0, h.half + 22, 30), P(36, h.half + 18, 16), ...[-30, -47, -70, -94, -113].map((a) => P(a, h.half + 13, a === -70 ? 18 : 13)), P(0, h.half + 53.2, 14), P(34, h.half + 43.2, 13)];
  };
  const homeYonghe = (() => {
    const [tx, tz] = [1856, 840]; // 永和's centre (NEW_DISTRICTS2)
    let best = null;
    let bd = Infinity;
    for (const r of roads) {
      if (r.gen !== 2 || r.district !== 'yonghe' || r.elevated || r.bridge || r.kind === 'footway' || !r.name) continue;
      // the street as one line measured along its length (its pieces are short): the frontage
      // from 135 behind to 60 ahead must stay within 2.5 of a straight line
      const cum = [0];
      for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
      const len = cum.at(-1);
      if (len < 200) continue;
      const posAt = (sA) => {
        let i = 1;
        while (i < cum.length - 1 && cum[i] < sA) i++;
        const k = (sA - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
        return [r.pts[i - 1][0] + (r.pts[i][0] - r.pts[i - 1][0]) * k, r.pts[i - 1][1] + (r.pts[i][1] - r.pts[i - 1][1]) * k];
      };
      for (let t = 135; t <= len - 60; t += 8) {
        const [x, z] = posAt(t);
        const d = Math.hypot(x - tx, z - tz);
        if (d > bd) continue;
        const [x0, z0] = posAt(t - 135);
        const [x1, z1] = posAt(t + 60);
        const L = Math.hypot(x1 - x0, z1 - z0);
        const ux = (x1 - x0) / L;
        const uz = (z1 - z0) / L;
        let straight = true;
        for (let q = t - 135; q <= t + 60 && straight; q += 10) { const [px, pz] = posAt(q); if (Math.abs((px - x) * -uz + (pz - z) * ux) > 2.5) straight = false; }
        if (!straight) continue;
        for (const sd of [1, -1]) {
          const h = { x, z, ux, uz, nx: -uz * sd, nz: ux * sd, half: r.half, road: r.name };
          // the front apron, parking and shop fronts (homeFrame z -12..0, along the whole row) must be
          // off every other street, the other carriageway of the same road included (James 2026-12-06:
          // 環河東路二段 is two one-way carriageways and the second one ran through the car spot)
          let front = true;
          for (let a = -125; a <= 50 && front; a += 4) {
            for (const b of [h.half + 2, h.half + 6, h.half + 10, h.half + 13]) {
              if (roadAt(h.x + h.ux * a + h.nx * b, h.z + h.uz * a + h.nz * b, 1.5, (o) => o !== r && !(o.gen >= 3))) { front = false; break; }
            }
          }
          if (!front) continue;
          const ok = keepsOf(h).every((k) => {
            if (roadAt(k.x, k.z, k.r * 0.9, (o) => o !== r && !(o.gen >= 3))) return false;
            if (inWater(k.x, k.z) || inPark(k.x, k.z, false, false, 2)) return false;
            return !lmSolids.some((l) => !(l.gen >= 3) && k.x > l.b[0] - k.r && k.x < l.b[1] + k.r && k.z > l.b[2] - k.r && k.z < l.b[3] + k.r);
          });
          if (ok) { bd = d; best = h; }
        }
      }
    }
    return best;
  })();
  const keeps2 = homeYonghe ? keepsOf(homeYonghe) : [];
  const inKeep2 = (cx, cz, rad) => keeps2.some((k) => Math.hypot(cx - k.x, cz - k.z) < k.r + rad);

  // ---- lots kept free for things the game puts in the city (James 2026-12-04): gas stations
  // now; food stalls, houses for sale later. A lot sits beside a road, its front on the kerb.
  const lots = [];
  const routePts = MAP.route.p.map(g);
  const routeCum = [0];
  for (let i = 1; i < routePts.length; i++) routeCum.push(routeCum[i - 1] + Math.hypot(routePts[i][0] - routePts[i - 1][0], routePts[i][1] - routePts[i - 1][1]));
  const routeLen = routeCum.at(-1);
  // ---- the commute's expressway (James 2026-12-04: 縮短到東吳的通勤): the long middle of the
  // commute, from 環漢路 to 至善路 (not 金門街 / 大觀路 at the home end, not 臨溪路 up to the
  // campus), lets cars and scooters go faster. Only the speed changes: the map stays as it is.
  {
    const near = (x, z) => {
      let best = Infinity;
      let s = 0;
      for (let i = 1; i < routePts.length; i++) {
        const [ax, az] = routePts[i - 1];
        const [bx, bz] = routePts[i];
        const [qx, qz] = closestOnSeg(x, z, ax, az, bx, bz);
        const d = (x - qx) ** 2 + (z - qz) ** 2;
        if (d < best) { best = d; s = routeCum[i - 1] + Math.hypot(qx - ax, qz - az); }
      }
      return { d: Math.sqrt(best), s };
    };
    const stepS = (re) => { const st = MAP.route.steps.find((k) => re.test(k[0])); return st ? near(st[1] * GEO, st[2] * GEO).s : null; };
    const s0 = stepS(/^環漢路/) ?? routeLen * 0.08;
    const s1 = stepS(/^臨溪路/) ?? routeLen * 0.95;
    const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const [x, z] of routePts) { box.x0 = Math.min(box.x0, x - 30); box.x1 = Math.max(box.x1, x + 30); box.z0 = Math.min(box.z0, z - 30); box.z1 = Math.max(box.z1, z + 30); }
    for (const r of roads) {
      if (r.elevated) continue;
      let on = 0;
      let n = 0;
      for (const [x, z] of r.pts) {
        n++;
        if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
        const h = near(x, z);
        if (h.d < r.half + 8 && h.s > s0 && h.s < s1) on++;
      }
      if (n >= 2 && on / n >= 0.6) r.express = true;
    }
  }
  const alongRoute = (d) => {
    const i = Math.max(1, routeCum.findIndex((c) => c >= d));
    const k = (d - routeCum[i - 1]) / Math.max(1e-6, routeCum[i] - routeCum[i - 1]);
    return [routePts[i - 1][0] + (routePts[i][0] - routePts[i - 1][0]) * k, routePts[i - 1][1] + (routePts[i][1] - routePts[i - 1][1]) * k];
  };
  // (clearOf: keep this far from any elevated road, for the towers, so none stands under a viaduct)
  const highRoads = roads.filter((r) => r.elevated || r.bridge);
  const nearElevated = (x, z, far) => highRoads.some((r) => r.pts.some(([ax, az], i) => {
    if (i === r.pts.length - 1) return false;
    const [bx, bz] = r.pts[i + 1];
    const L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2));
    return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < far;
  }));
  // extra: may use the later districts' streets too (everything placed before them doesn't, so it
  // stays where it was)
  function lotClear(cx, cz, ux, uz, nx, nz, w, d, own, maxGen = 1) {
    const only = (r) => !(r.gen > maxGen);
    for (let a = -w / 2 + 0.5; a <= w / 2 - 0.4; a += 1.5) {
      for (let q = -d / 2 + 0.5; q <= d / 2 - 0.4; q += 1.5) {
        const x = cx + ux * a + nx * q;
        const z = cz + uz * a + nz * q;
        if (inWater(x, z) || inPark(x, z, false, false, maxGen)) return false;
        const h = roadAt(x, z, 0, only);
        if (h && h.road !== own) return false;
      }
    }
    return true;
  }
  // each road's box, so a road far from the spot is passed over whole (its every segment would be)
  for (const r of roads) {
    let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
    for (const [x, z] of r.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    r.box = [x0, x1, z0, z1];
  }
  let lotCall = 0;
  function findLot(tx, tz, w, d, opts = {}) {
    const i = lotCall++;
    const sig = `${opts.purpose || ''}|${tx.toFixed(2)}|${tz.toFixed(2)}|${w}|${d}|${opts.search || 260}|${opts.clearOf || 0}|${!!opts.late}|${!!opts.extra}${opts.gen2 ? '|g2' : ''}${opts.gen3 ? '|g3' : ''}${opts.gen4 ? '|g4' : ''}${opts.post ? '|p' : ''}${opts.gen5 ? '|g5' : ''}${opts.free5 ? '|f5' : ''}${opts.away ? `|a${opts.away.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(';')}` : ''}`;
    const hit = cacheOk && cache.lots[i];
    if (hit && hit.sig === sig) {
      rec.lots[i] = hit;
      if (hit.best) lots.push(hit.best);
      return hit.best;
    }
    cacheOk = false; // one call differs: everything after it is worked out again
    const best = findLotNow(tx, tz, w, d, opts);
    rec.lots[i] = { sig, best };
    return best;
  }
  function findLotNow(tx, tz, w, d, { search = 260, purpose = '', clearOf = 0, late = false, extra = false, gen2 = false, gen3 = false, gen4 = false, post = false, gen5 = false, free5 = false, away = null } = {}) {
    // away: [[x, z]…] keep 34 from these (a station's other entrances)
    // gen5: an entrance of the 慢慢捷運 (found after every building is placed; sees everything).
    // free5: only where no building stands, so nothing has to come down for it
    // gen2: a lot of 北投/萬華/永和/信義, the only lots that see their streets, parks and landmarks
    // gen3: a lot of 中和/新店/中正/大安 (永和起始線), which see those too
    // gen4: a lot of 景美/木柵/深坑 (永和線的支線), which see everything
    const maxGen = gen5 || gen4 ? 4 : gen3 ? 3 : gen2 ? 2 : 1;
    const only = (q) => !(q.gen > maxGen);
    let best = null;
    let bd = Infinity;
    const far = search + 200;
    for (const r of roads) {
      if (r.elevated || r.bridge || r.kind === 'footway' || (r.extra && !extra) || r.gen > maxGen) continue;
      const bx = r.box;
      if (tx < bx[0] - far || tx > bx[1] + far || tz < bx[2] - far || tz > bx[3] + far) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        if (Math.min(Math.hypot(ax - tx, az - tz), Math.hypot(bx - tx, bz - tz)) > search + 200) continue;
        const L = Math.hypot(bx - ax, bz - az);
        if (L < w + 12) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        for (let t = w / 2 + 6; t < L - w / 2 - 6; t += 8) {
          const x = ax + ux * t;
          const z = az + uz * t;
          if (Math.hypot(x - tx, z - tz) > search) continue;
          for (const side of [-1, 1]) {
            const nx = -uz * side;
            const nz = ux * side;
            const off = r.half + SIDEWALK + 0.5 + d / 2;
            const cx = x + nx * off;
            const cz = z + nz * off;
            const rad = Math.hypot(w, d) / 2;
            if (inWater(cx, cz) || inPark(cx, cz, !extra, false, maxGen) || inCampus(cx, cz, rad + 4)) continue;
            const hit = roadAt(cx, cz, rad * 0.9, only);
            if (hit && hit.road !== r) continue;
            if (roadAt(cx + nx * d * 0.4, cz + nz * d * 0.4, w / 2, only)) continue;
            if (Math.hypot(cx - homeKeep.x, cz - homeKeep.z) < homeKeep.r + rad || Math.hypot(cx - shopKeep.x, cz - shopKeep.z) < shopKeep.r + rad) continue;
            if (rowKeeps.some((k) => Math.hypot(cx - k.x, cz - k.z) < k.r + rad)) continue;
            if (maxGen >= 2 && inKeep2(cx, cz, rad)) continue;
            if (lots.some((l) => Math.hypot(cx - l.x, cz - l.z) < l.r + rad + 4)) continue;
            if (clearOf && nearElevated(cx, cz, clearOf)) continue;
            if (lmSolids.some((l) => !(l.gen > maxGen) && (extra || !l.newd) && cx > l.b[0] - rad && cx < l.b[1] + rad && cz > l.b[2] - rad && cz < l.b[3] + rad && pointInPoly(cx, cz, l.poly))) continue;
            const dd = Math.hypot(x - tx, z - tz);
            if (dd >= bd) continue;
            // (James 2026-12-05, "其他地方會有同樣狀況嗎": the checks above only look at the lot's centre, so a
            // lot could still hang over the river, a park or another road, e.g. a 加油站 half in the water, a
            // house with a park's trees through it, empty land on a bridge. Now the whole rectangle has to be clear)
            if (free5 && bldgOn(cx, cz, rad)) continue;
            if (away && away.some((q) => Math.hypot(cx - q[0], cz - q[1]) < 34)) continue;
            if (!lotClear(cx, cz, ux, uz, nx, nz, w, d, r, maxGen)) continue;
            if (dd < bd) { bd = dd; best = { x: cx, z: cz, ux, uz, nx, nz, w, d, r: rad, road: r.name, roadHalf: r.half, kerb: [x + nx * (r.half + 1), z + nz * (r.half + 1)], purpose, ...(late ? { late } : {}), ...(post ? { post: gen5 ? 5 : gen4 ? 4 : post } : {}) }; }
          }
        }
      }
    }
    if (best) lots.push(best);
    return best;
  }
  // two gas stations on the commute: one just out of 金門街, one near 東吳
  findLot(...alongRoute(Math.min(220, routeLen * 0.1)), 30, 24, { purpose: 'gasHome' });
  findLot(...alongRoute(routeLen - Math.min(260, routeLen * 0.1)), 30, 24, { purpose: 'gasSchool' });
  // food stalls round the corner from home, and a few near the school for lunch (James 2026-12-04)
  for (const k of ['stallRoast', 'stallDrum', 'stallBuffet', 'stallTako', 'stallMisua', 'stallFried', 'stallDrink']) findLot(home.x + home.nx * 40 - home.ux * 10, home.z + home.nz * 40 - home.uz * 10, 12, 10, { search: 420, purpose: k });
  const sc = alongRoute(routeLen - 120);
  for (const k of ['stallBuffet2', 'stallDrum2', 'stallDrink2']) findLot(sc[0], sc[1], 12, 10, { search: 360, purpose: k });
  // real estate (James 2026-12-04): the agency near home, and houses and empty land for sale
  // dotted round the neighbourhood and along the commute
  findLot(home.x - home.ux * 140 + home.nx * 30, home.z - home.uz * 140 + home.nz * 30, 16, 12, { search: 300, purpose: 'agency' });
  {
    const rr = mulberry(4242);
    const spots = [[300, 0.2], [520, 1.4], [760, 2.6], [980, 3.9], [1300, 5.1], [650, 4.6]];
    spots.forEach(([d, a], i) => findLot(home.x + Math.cos(a) * d, home.z + Math.sin(a) * d, 26, 22, { search: 260, purpose: `house${i}` }));
    [[0.3, 0], [0.55, 1], [0.8, 2]].forEach(([f, i]) => { const [x, z] = alongRoute(routeLen * f); findLot(x + (rr() - 0.5) * 100, z + (rr() - 0.5) * 100, 26, 22, { search: 300, purpose: `land${i}` }); });
    findLot(home.x - 400, home.z + 380, 26, 22, { search: 300, purpose: 'land3' });
  }
  // 祕密景點 (James 2026-12-05): little hidden places to find on foot (explore.js): pocket gardens
  // down the lanes and old low roofs to climb. Their lots are kept free here like the others.
  {
    const lmAt = (n) => { const l = MAP.landmarks.find((q) => q.n === n && (q.p || q.at)); if (!l) return null; if (!l.p) return [l.at[0] * GEO, l.at[1] * GEO]; const xs = l.p.map((q) => q[0] * GEO); const zs = l.p.map((q) => q[1] * GEO); return [xs.reduce((a, v) => a + v, 0) / xs.length, zs.reduce((a, v) => a + v, 0) / zs.length]; };
    const near = (n, dx, dz) => { const c = lmAt(n); return c ? [c[0] + dx, c[1] + dz] : null; };
    const SPOT_LOTS = [
      ['spotGardenHome', [home.x + home.nx * 160 + home.ux * 140, home.z + home.nz * 160 + home.uz * 140], 16, 14],
      ['spotRoofHome', [home.x - home.nx * 120 - home.ux * 300, home.z - home.nz * 120 - home.uz * 300], 16, 14],
      ['spotGardenLin', near('林家花園', 90, -60), 16, 14],
      ['spotRoofStation', near('板橋車站', -120, 140), 16, 14],
      ['spotGardenTemple', near('慈祐宮', 60, 80), 16, 14],
      ['spotRoofXinzhuang', near('新莊體育館', -110, -90), 16, 14],
      ['spotGardenSCU', alongRoute(routeLen - 260), 16, 14],
    ];
    for (const [purpose, at, w, d] of SPOT_LOTS) if (at) findLot(at[0], at[1], w, d, { search: 320, purpose });
  }
  // 城市建設 (James 2026-12-05): building lots round home that the player pays to have built
  // (civic.js). Reserved last so every lot above stays where it was.
  {
    const H = (u, n) => [home.x + home.ux * u + home.nx * n, home.z + home.uz * u + home.nz * n];
    const CIVIC_LOTS = [
      ['civicLamp', H(60, 20), 10, 8],
      ['civicCats', H(-90, 60), 12, 10],
      ['civicBus', H(150, -10), 12, 7],
      ['civicPlay', H(-200, -120), 18, 16],
      ['civicGarden', H(260, 160), 18, 14],
      ['civicShop', H(-40, -70), 14, 12],
    ];
    for (const [purpose, at, w, d] of CIVIC_LOTS) findLot(at[0], at[1], w, d, { search: 320, purpose });
    // 板橋新莊 (second stage): a community centre near 板橋車站 and a storefront in 新莊
    const lmAt = (n) => { const l = MAP.landmarks.find((q) => q.n === n && (q.p || q.at)); if (!l) return null; if (!l.p) return [l.at[0] * GEO, l.at[1] * GEO]; const xs = l.p.map((q) => q[0] * GEO); const zs = l.p.map((q) => q[1] * GEO); return [xs.reduce((a, v) => a + v, 0) / xs.length, zs.reduce((a, v) => a + v, 0) / zs.length]; };
    const st = lmAt('板橋車站') || H(-700, 300);
    const xz = lmAt('新莊體育館') || H(-1500, -400);
    findLot(st[0] + 160, st[1] - 120, 20, 16, { search: 360, purpose: 'civicCenter' });
    findLot(xz[0] + 140, xz[1] + 90, 14, 12, { search: 360, purpose: 'civicShop2' });
    // 三重 (third stage, James 2026-12-05 中期規劃書): round 重陽路 (OSM metres × GEO). The lots for
    // building, its two shops, two secret places and two houses for sale.
    const SAN = [
      ['civicSanPark', [500, -1180], 20, 16],
      ['civicTemple', [700, -1390], 16, 14],
      ['civicLamp3', [660, -1250], 10, 8],
      ['civicShop3', [700, -1150], 14, 12],
      ['sanStall', [640, -1320], 12, 9],
      ['sanWholesale', [780, -1250], 14, 12],
      ['spotGardenSanchong', [740, -1450], 16, 14],
      ['spotRoofSanchong', [840, -1600], 16, 14],
      ['house6', [600, -1450], 26, 22],
      ['house7', [880, -1380], 26, 22],
    ];
    for (const [purpose, at, w, d] of SAN) findLot(at[0], at[1], w, d, { search: 360, purpose });
    // 士林 (fourth stage): round 士林夜市 and 芝山岩 (streets from districts.json)
    const SHILIN = [
      ['shilinStall', [2215, -2560], 12, 9],
      ['flowerMarket', [2270, -2640], 14, 12],
      ['civicShop4', [2190, -2650], 14, 12],
      ['civicGarden2', [2330, -2760], 18, 14],
      ['spotRoofShilin', [2160, -2720], 16, 14],
      ['spotGardenShilin', [2428, -3200], 16, 14],
      ['house8', [2300, -2860], 26, 22],
      ['house9', [2600, -2950], 26, 22],
    ];
    for (const [purpose, at, w, d] of SHILIN) findLot(at[0], at[1], w, d, { search: 360, purpose, extra: true });
    // 蘆洲 (fifth stage): round 蘆洲區公所, 蘆洲國小 and 李宅古蹟 (streets from districts.json)
    const LUZHOU = [
      ['civicHeritage', [-110, -2480], 20, 16],
      ['civicShop5', [190, -2380], 14, 12],
      ['luzhouStall', [100, -2470], 12, 9],
      ['heritageShop', [-40, -2530], 14, 12],
      ['spotGardenLuzhou', [-180, -2390], 16, 14],
      ['spotRoofLuzhou', [270, -2480], 16, 14],
      ['house10', [330, -2300], 26, 22],
      ['house11', [-260, -2250], 26, 22],
    ];
    for (const [purpose, at, w, d] of LUZHOU) findLot(at[0], at[1], w, d, { search: 360, purpose, extra: true });
    // 淡水 (sixth stage): round 福佑宮 and 淡水老街, 紅毛城, 漁人碼頭
    const TAMSUI = [
      ['tamsuiStall', [-1200, -6170], 12, 9],
      ['antiqueShop', [-1250, -6230], 14, 12],
      ['civicShop6', [-1150, -6130], 14, 12],
      ['civicWharf', [-2250, -6720], 18, 12],
      ['spotGardenTamsui', [-1440, -6450], 16, 14],
      ['spotRoofTamsui', [-1180, -6270], 16, 14],
      ['house12', [-1620, -6480], 26, 22],
      ['house13', [-1060, -6060], 26, 22],
    ];
    for (const [purpose, at, w, d] of TAMSUI) findLot(at[0], at[1], w, d, { search: 360, purpose, extra: true });
  }
  // 電梯大樓 (James 2026-12-05): five towers with a flat for sale in each (realty.js), a little
  // further out than the houses. Found after every other lot, so no older lot moves; and `late`
  // keeps the ordinary buildings as they were too (see freeSpot: a building that would have stood
  // on one of these lots is still counted, just not built, so the random sequence stays in step).
  [[400, 0.9], [580, 3.3], [860, 5.7], [1100, 2.0], [1450, 4.3]].forEach(([d, a], i) => findLot(home.x + Math.cos(a) * d, home.z + Math.sin(a) * d, 26, 22, { search: 320, purpose: `apt${i}`, clearOf: 70, late: true }));
  // 慢慢衛浴設備行 (James 2026-12-05, bathshop.js): down the street from 慢慢房屋
  findLot(home.x - home.ux * 200 + home.nx * 30, home.z - home.uz * 200 + home.nz * 30, 18, 13, { search: 320, purpose: 'bathShop', late: true });
  // 動物之家 (James 2026-12-05, civic.js / shelter.js): one in each district, near a lot already
  // there; found last (and `late`) so nothing older moves
  for (const [purpose, near, extra] of [['civicShelterHome', 'civicCats', false], ['civicShelterBanxin', 'civicCenter', false], ['civicShelterSanchong', 'civicSanPark', false], ['civicShelterShilin', 'civicGarden2', true], ['civicShelterLuzhou', 'civicHeritage', true], ['civicShelterTamsui', 'tamsuiStall', true]]) {
    const n = lots.find((l) => l.purpose === near);
    if (n) findLot(n.x + 40, n.z + 30, 20, 16, { search: 320, purpose, late: true, extra });
  }

  let districtCentres = null; // [area, centres, n, extra] per district, for the gas stations below
  // 祕密景點 (James 2026-12-05: 「請再擴增秘密基地 每區至少要有10個以上」): eight more lots round
  // each area (explore.js MORE_SPOTS, purpose spot_<area>_<i>), found after every other lot and
  // `late`, so nothing older moves
  {
    const lmAt = (n) => { const l = MAP.landmarks.find((q) => q.n === n && (q.p || q.at)); if (!l) return null; if (!l.p) return [l.at[0] * GEO, l.at[1] * GEO]; const xs = l.p.map((q) => q[0] * GEO); const zs = l.p.map((q) => q[1] * GEO); return [xs.reduce((a, v) => a + v, 0) / xs.length, zs.reduce((a, v) => a + v, 0) / zs.length]; };
    const st = lmAt('板橋車站') || [home.x - 700, home.z + 300];
    const xz = lmAt('新莊體育館') || [home.x - 1500, home.z - 400];
    const SPOT_MORE = [
      ['home', [[home.x, home.z]], 8, false],
      ['banxin', [st, xz], 6, false],
      ['sanchong', [[690, -1300]], 8, false],
      ['shilin', [[2240, -2700]], 6, true],
      ['luzhou', [[50, -2420]], 8, true],
      ['tamsui', [[-1250, -6250]], 8, true],
    ];
    districtCentres = SPOT_MORE;
    for (const [area, centres, n, extra] of SPOT_MORE) {
      for (let i = 0; i < n; i++) {
        const [cx, cz] = centres[i % centres.length];
        const a = 0.4 + (i * Math.PI * 2) / n;
        const d = 150 + (i % 3) * 80;
        findLot(cx + Math.cos(a) * d, cz + Math.sin(a) * d, 16, 14, { search: 360, purpose: `spot_${area}_${i}`, late: true, extra });
      }
    }
  }

  // 貓貓金鋪 (James 2026-12-05, civic.js lot `gold` / gold.js): near 板橋車站, found after every
  // other lot and `late`, so nothing older moves
  {
    const l = MAP.landmarks.find((q) => q.n === '板橋車站' && (q.p || q.at));
    const st = !l ? [home.x - 700, home.z + 300] : !l.p ? [l.at[0] * GEO, l.at[1] * GEO] : [l.p.reduce((a, q) => a + q[0] * GEO, 0) / l.p.length, l.p.reduce((a, q) => a + q[1] * GEO, 0) / l.p.length];
    findLot(st[0] + 90, st[1] - 60, 16, 12, { search: 320, purpose: 'civicGold', late: true });    // 阿咪銀行 (James 2026-12-05): next door, found after the 金鋪 so it stays where it was
    const g = lots.find((q) => q.purpose === 'civicGold');
    if (g) findLot(g.x + g.ux * 20, g.z + g.uz * 20, 16, 12, { search: 200, purpose: 'civicBank', late: true });
  }

  // 廣設加油站 (James 2026-12-05: 「廣設加油站 每區至少兩個」, fuel.js): two more in every district
  // (purpose gas_<area>_<i>), round the district's centre on opposite sides, found after every other
  // lot and `late`, so nothing older moves. A new district adds its own two here.
  for (const [area, centres, , extra] of districtCentres || []) {
    for (let i = 0; i < 2; i++) {
      const [cx, cz] = centres[i % centres.length];
      const a = 1.1 + i * Math.PI;
      findLot(cx + Math.cos(a) * 260, cz + Math.sin(a) * 260, 30, 24, { search: 420, purpose: `gas_${area}_${i}`, late: true, extra });
    }
  }

  // 大同、中山 (James 2026-12-05): every lot of theirs is found here, after all the others and `late`,
  // so no older lot or building moves. One table per district (the template for the next ones):
  // [purpose, [x, z], w, d]; then 8 more secret places and 2 gas stations round its centre.
  const NEW_DISTRICTS = [
    ['datong', [1650, -1200], [
      ['civicTpBridge', [1560, -1440], 14, 8], // 台北橋河濱步道, the opener, by the bridge's east end
      ['civicDock', [1515, -1210], 18, 12],
      ['civicDihua', [1670, -1200], 20, 16],
      ['civicLamp7', [1700, -1150], 10, 8],
      ['civicShop7', [1650, -1050], 14, 12],
      ['datongStall', [1640, -1100], 12, 9],
      ['spotGardenDatong', [1710, -1330], 16, 14],
      ['spotRoofDatong', [1600, -1260], 16, 14],
      ['spotRiverDatong', [1545, -1400], 16, 14], // the 淡水河 bank by 台北橋 (no free kerb there for a riverbank spot)
      ['house14', [1760, -1280], 26, 22],
      ['house15', [1700, -1000], 26, 22],
    ]],
    ['zhongshan', [2100, -1400], [
      ['civicExpo', [2010, -1640], 20, 16],
      ['civicArtPark', [2170, -1720], 20, 16],
      ['civicYuanshan', [1990, -1580], 20, 14],
      ['civicBlvd', [2090, -1250], 18, 10],
      ['civicShop8', [2120, -1100], 14, 12],
      ['zhongshanStall', [2170, -1440], 12, 9],
      ['spotGardenZhongshan', [2380, -1800], 16, 14],
      ['spotRoofZhongshan', [2140, -1130], 16, 14],
      ['house16', [2200, -1350], 26, 22],
      ['house17', [2050, -1180], 26, 22],
    ]],
  ];
  for (const [area, [cx, cz], table] of NEW_DISTRICTS) {
    for (const [purpose, at, w, d] of table) findLot(at[0], at[1], w, d, { search: 360, purpose, late: true, extra: true });
    const near = { datong: 'civicDihua', zhongshan: 'civicBlvd' }[area];
    const n = lots.find((l) => l.purpose === near);
    if (n) findLot(n.x + 40, n.z + 30, 20, 16, { search: 320, purpose: `civicShelter${area[0].toUpperCase()}${area.slice(1)}`, late: true, extra: true });
    for (let i = 0; i < 8; i++) {
      const a = 0.4 + (i * Math.PI * 2) / 8;
      const dd = 150 + (i % 3) * 80;
      findLot(cx + Math.cos(a) * dd, cz + Math.sin(a) * dd, 16, 14, { search: 360, purpose: `spot_${area}_${i}`, late: true, extra: true });
    }
    for (let i = 0; i < 2; i++) {
      const a = 1.1 + i * Math.PI;
      findLot(cx + Math.cos(a) * 260, cz + Math.sin(a) * 260, 30, 24, { search: 420, purpose: `gas_${area}_${i}`, late: true, extra: true });
    }
  }

  // 北投、萬華、永和、信義 (James 2026-12-05「D好了」): the same template, after everything else and
  // `gen2` (only these lots see their streets, so nothing older moves). Centres from the real map.
  const NEW_DISTRICTS2 = [
    ['yonghe', [1856, 840], [
      ['civicFuhe', [2100, 850], 20, 16], // 福和河濱公園, the opener, by the 新店溪
      ['civicPark4', [1772, 1026], 20, 16],
      ['civicLehua', [1606, 867], 18, 12],
      ['civicLamp9', [1750, 800], 10, 8],
      ['civicShop9', [1850, 760], 14, 12],
      ['yongheStall', [1889, 654], 12, 9],
      ['spotGardenYonghe', [1700, 950], 16, 14],
      ['spotRoofYonghe', [1820, 900], 16, 14],
      ['spotRiverYonghe', [2000, 700], 16, 14],
      ['house18', [1700, 750], 26, 22],
      ['house19', [1950, 950], 26, 22],
    ], 'civicPark4'],
    ['wanhua', [1211, -398], [
      ['civicBopiliao', [1280, -287], 20, 14], // 剝皮寮老街, the opener
      ['civicLongshan', [1207, -329], 20, 16],
      ['civicXimen', [1485, -535], 18, 12],
      ['civicLamp10', [1300, -450], 10, 8],
      ['civicShop10', [1250, -500], 14, 12],
      ['wanhuaStall', [1110, -342], 12, 9],
      ['spotGardenWanhua', [1180, -250], 16, 14],
      ['spotRoofWanhua', [1400, -450], 16, 14],
      ['spotRiverWanhua', [960, -354], 16, 14],
      ['house20', [1350, -350], 26, 22],
      ['house21', [1150, -480], 26, 22],
    ], 'civicBopiliao'],
    ['beitou', [1493, -4687], [
      ['civicHotspring', [1666, -4761], 20, 16], // 北投溫泉親水公園, the opener, by 地熱谷
      ['civicBathhouse', [1493, -4721], 20, 14],
      ['civicBeitouPark', [1453, -4708], 20, 16],
      ['civicLamp11', [1400, -4650], 10, 8],
      ['civicShop11', [1350, -4700], 14, 12],
      ['beitouStall', [1332, -4726], 12, 9],
      ['spotGardenBeitou', [1560, -4800], 16, 14],
      ['spotRoofBeitou', [1380, -4620], 16, 14],
      ['spotValleyBeitou', [1700, -4800], 16, 14],
      ['house22', [1550, -4650], 26, 22],
      ['house23', [1420, -4800], 26, 22],
    ], 'civicBathhouse'],
    ['xinyi', [3834, -177], [
      ['civicSkywalk', [3781, -300], 18, 10], // 信義空中步道, the opener (3 phases)
      ['civicElephant', [4055, 110], 18, 12],
      ['civicVillage44', [3700, -57], 20, 14],
      ['civicPlaza', [3834, -367], 20, 16],
      ['civicLamp12', [3750, -150], 10, 8],
      ['civicShop12', [3880, -250], 14, 12],
      ['xinyiStall', [3813, -177], 12, 9],
      ['spotGardenXinyi', [3950, 0], 16, 14],
      ['spotRoofXinyi', [3700, -250], 16, 14],
      ['spotHillXinyi', [4100, 50], 16, 14],
      ['house24', [3650, -150], 26, 22],
      ['house25', [3900, -100], 26, 22],
    ], 'civicVillage44'],
  ];
  for (const [area, [cx, cz], table, near] of NEW_DISTRICTS2) {
    const o = { search: 360, late: true, extra: true, gen2: true };
    for (const [purpose, at, w, d] of table) findLot(at[0], at[1], w, d, { ...o, purpose });
    const n = lots.find((l) => l.purpose === near);
    findLot((n?.x ?? cx) + 40, (n?.z ?? cz) + 30, 20, 16, { ...o, search: 320, purpose: `civicShelter${area[0].toUpperCase()}${area.slice(1)}` });
    for (let i = 0; i < 8; i++) {
      const a = 0.4 + (i * Math.PI * 2) / 8;
      const dd = 150 + (i % 3) * 80;
      findLot(cx + Math.cos(a) * dd, cz + Math.sin(a) * dd, 16, 14, { ...o, purpose: `spot_${area}_${i}` });
    }
    for (let i = 0; i < 2; i++) {
      const a = 1.1 + i * Math.PI;
      findLot(cx + Math.cos(a) * 260, cz + Math.sin(a) * 260, 30, 24, { ...o, search: 420, purpose: `gas_${area}_${i}` });
    }
  }

  // 永和起始線 (James 2026-12-05「可以 開始製作」): 中和、新店、中正、大安, the third generation, the
  // same template again with `gen3` lots. They come after every older lot and are `post` lots: the
  // older building passes don't know them (so no building or colour before them changes); the
  // gen-3 pass below takes down whatever stands on them. Centres from the real map (lat/lon × GEO).
  const NEW_DISTRICTS3 = [
    ['zhonghe', [1350, 1800], [
      ['civicHongludi', [1162, 2215], 18, 14], // 烘爐地登山口, the opener
      ['civicHuaxin', [1533, 2025], 18, 12], // 華新街 (緬甸街)
      ['civicZhPark', [1300, 1600], 20, 16], // 中和公園
      ['civicLamp13', [1250, 1450], 10, 8],
      ['civicShop13', [1280, 1400], 14, 12], // by 中和區公所
      ['zhongheStall', [1626, 1792], 12, 9], // by 興南夜市
      ['house26', [1450, 1650], 26, 22],
      ['house27', [1150, 1900], 26, 22],
    ], 'civicZhPark'],
    ['xindian', [2750, 3050], [
      ['civicBitan', [2701, 3252], 20, 14], // 碧潭吊橋, the opener (with a fishing deck)
      ['civicXdOld', [2840, 2900], 20, 14], // 新店老街
      ['civicHemei', [2558, 3522], 18, 12], // 和美山步道口
      ['civicLamp14', [2780, 3000], 10, 8],
      ['civicShop14', [2881, 2768], 14, 12], // by 新店區公所
      ['xindianStall', [2650, 3080], 12, 9], // 碧潭風景區
      ['house28', [2700, 2850], 26, 22],
      ['house29', [2950, 3000], 26, 22],
    ], 'civicXdOld'],
    ['zhongzheng', [2050, 300], [
      ['civicGongguan', [2436, 735], 20, 16], // 公館水岸廣場 (自來水園區), the opener
      ['civicMemorial', [1922, -166], 20, 16], // 中正紀念堂 自由廣場
      ['civicGuling', [1828, -73], 18, 12], // 牯嶺街
      ['civicLamp15', [2050, 250], 10, 8],
      ['civicShop15', [2038, 376], 14, 12], // by 紀州庵
      ['zhongzhengStall', [2000, -60], 12, 9], // by 南門市場
      ['house30', [1900, 450], 26, 22],
      ['house31', [2200, 200], 26, 22],
    ], 'civicGuling'],
    ['daan', [2700, 100], [
      ['civicForest', [2674, 180], 20, 16], // 大安森林公園, the opener (at its edge)
      ['civicYongkang', [2409, -146], 18, 12], // 永康街
      ['civicShida', [2392, 243], 18, 12], // 師大夜市
      ['civicLamp16', [2800, -50], 10, 8],
      ['civicShop16', [2850, 250], 14, 12],
      ['daanStall', [2600, 350], 12, 9], // by 溫州公園
      ['house32', [2900, -200], 26, 22],
      ['house33', [3000, 300], 26, 22],
    ], 'civicYongkang'],
  ];
  for (const [area, [cx, cz], table, near] of NEW_DISTRICTS3) {
    const o = { search: 360, late: true, extra: true, gen3: true, post: true };
    for (const [purpose, at, w, d] of table) findLot(at[0], at[1], w, d, { ...o, purpose });
    const n = lots.find((l) => l.purpose === near);
    findLot((n?.x ?? cx) + 40, (n?.z ?? cz) + 30, 20, 16, { ...o, search: 320, purpose: `civicShelter${area[0].toUpperCase()}${area.slice(1)}` });
    for (let i = 0; i < 8; i++) {
      const a = 0.4 + (i * Math.PI * 2) / 8;
      const dd = 150 + (i % 3) * 80;
      findLot(cx + Math.cos(a) * dd, cz + Math.sin(a) * dd, 16, 14, { ...o, purpose: `spot_${area}_${i}` });
    }
    for (let i = 0; i < 2; i++) {
      const a = 1.1 + i * Math.PI;
      findLot(cx + Math.cos(a) * 260, cz + Math.sin(a) * 260, 30, 24, { ...o, search: 420, purpose: `gas_${area}_${i}` });
    }
  }
  // the 永和 home street (James 2026-12-05「然後永和也要有房屋相關的店面」「然後那些食物的店家跟攤販也得有啊
  // 不然家人的需求怎麼解決」): the same shops 金門街 has round it, placed the same way round the 永和
  // 三合院: 慢慢房屋, 慢慢衛浴設備行 and the seven food stalls (purposes end in Y)
  if (homeYonghe) {
    const h = homeYonghe;
    const o = { late: true, extra: true, gen2: true, post: true };
    // the three 永和 starter lots for the 永和 line, near the house
    findLot(h.x + h.ux * 90 + h.nx * 20, h.z + h.uz * 90 + h.nz * 20, 12, 8, { ...o, search: 260, purpose: 'civicYhBus' });
    findLot(h.x - h.ux * 160 - h.nx * 40, h.z - h.uz * 160 - h.nz * 40, 16, 12, { ...o, search: 300, purpose: 'civicYhCats' });
    findLot(h.x + h.ux * 150 - h.nx * 60, h.z + h.uz * 150 - h.nz * 60, 18, 14, { ...o, search: 300, purpose: 'civicYhGarden' });
    for (const k of ['stallRoast', 'stallDrum', 'stallBuffet', 'stallTako', 'stallMisua', 'stallFried', 'stallDrink']) findLot(h.x + h.nx * 40 - h.ux * 10, h.z + h.nz * 40 - h.uz * 10, 12, 10, { ...o, search: 420, purpose: `${k}Y` });
    findLot(h.x - h.ux * 140 + h.nx * 30, h.z - h.uz * 140 + h.nz * 30, 16, 12, { ...o, search: 300, purpose: 'agencyY' });
    findLot(h.x - h.ux * 200 + h.nx * 30, h.z - h.uz * 200 + h.nz * 30, 18, 13, { ...o, search: 320, purpose: 'bathShopY' });
  }
  // 永和線的支線 (James 2026-12-05 picked「加永和線的新區」): 景美、木柵、深坑, the fourth generation, after
  // every older lot (`gen4` + `post`: the gen-3 pass doesn't know them, the gen-4 pass below clears them)
  const NEW_DISTRICTS4 = [
    ['jingmei', [2926, 1592], [
      ['civicJmRiver', [2986, 1813], 20, 14], // 景美溪河濱步道 (by 景美橋), the opener
      ['civicJmNight', [2878, 1658], 18, 12], // 景美夜市
      ['civicXianji', [3107, 1755], 18, 12], // 仙跡岩登山口
      ['civicLamp17', [2900, 1560], 10, 8],
      ['civicShop17', [2858, 1636], 14, 12], // by 景美站
      ['jingmeiStall', [2860, 1700], 12, 9],
      ['house34', [2800, 1750], 26, 22],
      ['house35', [3000, 1560], 26, 22],
    ], 'civicJmNight'],
    ['muzha', [4036, 1769], [
      ['civicZoo', [4480, 1397], 20, 16], // 動物園前廣場, the opener
      ['civicNccu', [4278, 1901], 20, 14], // 政大河堤 (醉夢溪 / 景美溪)
      ['civicMzMarket', [3955, 1813], 18, 12], // 木柵市場
      ['civicLamp18', [4000, 1700], 10, 8],
      ['civicShop18', [3900, 1750], 14, 12],
      ['muzhaStall', [3980, 1850], 12, 9],
      ['house36', [4150, 1650], 26, 22],
      ['house37', [3850, 1900], 26, 22],
    ], 'civicMzMarket'],
    ['shenkeng', [5852, 1216], [
      ['civicSkOld', [5872, 1238], 20, 14], // 深坑老街牌樓, the opener
      ['civicYonganju', [5953, 1172], 20, 16], // 黃氏永安居 古厝
      ['civicSkRiver', [5811, 1326], 20, 14], // 景美溪上游 河岸
      ['civicLamp19', [5800, 1200], 10, 8],
      ['civicShop19', [5900, 1250], 14, 12],
      ['shenkengStall', [5850, 1280], 12, 9],
      ['house38', [5750, 1150], 26, 22],
      ['house39', [5950, 1300], 26, 22],
    ], 'civicSkOld'],
  ];
  for (const [area, [cx, cz], table, near] of NEW_DISTRICTS4) {
    const o = { search: 360, late: true, extra: true, gen4: true, post: true };
    for (const [purpose, at, w, d] of table) findLot(at[0], at[1], w, d, { ...o, purpose });
    const n = lots.find((l) => l.purpose === near);
    findLot((n?.x ?? cx) + 40, (n?.z ?? cz) + 30, 20, 16, { ...o, search: 320, purpose: `civicShelter${area[0].toUpperCase()}${area.slice(1)}` });
    for (let i = 0; i < 8; i++) {
      const a = 0.4 + (i * Math.PI * 2) / 8;
      const dd = (area === 'shenkeng' ? 90 : 150) + (i % 3) * 60;
      findLot(cx + Math.cos(a) * dd, cz + Math.sin(a) * dd, 16, 14, { ...o, purpose: `spot_${area}_${i}` });
    }
    for (let i = 0; i < 2; i++) {
      const a = 1.1 + i * Math.PI;
      findLot(cx + Math.cos(a) * 220, cz + Math.sin(a) * 220, 30, 24, { ...o, search: 420, purpose: `gas_${area}_${i}` });
    }
  }

  // ---- ordinary buildings along every road ----
  const placed = new Grid(40);
  // (for the 捷運 entrances, found after the buildings: is a standing building in the way? From the
  // cache the grid is empty, so it is filled from the list the first time it's asked)
  let placedFull = false;
  function bldgOn(cx, cz, rad) {
    if (!placedFull) { placedFull = true; if (fromCache) for (const b of bldgs) placed.add(b, b.x - b.r, b.z - b.r, b.x + b.r, b.z + b.r); }
    return placed.query(cx - rad - 20, cz - rad - 20, cx + rad + 20, cz + rad + 20, tmpB).some((b) => !b.dead && Math.hypot(b.x - cx, b.z - cz) < b.r + rad + 1);
  }
  let bldgs = [];
  const onLate = []; // placed (they keep the space) but not drawn: standing on a late lot
  // (from the cache: same buildings, and the same random numbers drawn, so what comes after is unchanged)
  const fromCache = cacheOk && cache.bldgs && cache.nRand != null;
  const rand0 = rand;
  let nRand = 0;
  if (fromCache) {
    const f = cache.bldgs;
    for (let k = 0; k < f.length; k += 8) bldgs.push({ x: f[k], z: f[k + 1], w: f[k + 2], d: f[k + 3], h: f[k + 4], ang: f[k + 5], r: f[k + 6], dead: f[k + 7] % 2 ? 1 : 0, nd: f[k + 7] >= 2 ? 1 : 0 }); // (3: both: a 大同/中山 building under a later street)
    for (let k = 0; k < cache.nRand; k++) rand0();
  }
  else rand = () => { nRand++; return rand0(); };
  const tmpB = [];
  const onLateLot = (cx, cz, rad) => lots.some((k) => k.late && !k.post && Math.hypot(cx - k.x, cz - k.z) < k.r + rad + 2);
  // old: as it was before 大同/中山 (their streets, parks and landmarks don't count), so the
  // random numbers drawn and every building placed come out the same
  const oldRoad = (r) => !r.newd;
  // old: before 大同/中山; level: which generation of new districts counts (1 大同/中山, 2 北投…)
  function freeSpot(cx, cz, rad, old = false, level = 1) {
    if (inWater(cx, cz) || inPark(cx, cz, false, old, level)) return false;
    if (inCampus(cx, cz, rad + 6)) return false;
    if (Math.hypot(cx - homeKeep.x, cz - homeKeep.z) < homeKeep.r + rad) return false;
    if (Math.hypot(cx - shopKeep.x, cz - shopKeep.z) < shopKeep.r + rad) return false;
    for (const k of rowKeeps) if (Math.hypot(cx - k.x, cz - k.z) < k.r + rad) return false;
    if (level >= 2 && inKeep2(cx, cz, rad)) return false;
    for (const k of lots) if (!k.late && Math.hypot(cx - k.x, cz - k.z) < k.r + rad + 2) return false;
    for (const l of lmSolids) {
      if ((old && l.newd) || l.gen > level) continue;
      if (cx < l.b[0] - rad || cx > l.b[1] + rad || cz < l.b[2] - rad || cz > l.b[3] + rad) continue;
      if (pointInPoly(cx, cz, l.poly)) return false;
    }
    if (roadAt(cx, cz, SIDEWALK + rad * 0.95, old ? oldRoad : (q) => !(q.gen > level))) return false;
    for (const b of placed.query(cx - rad - 20, cz - rad - 20, cx + rad + 20, cz + rad + 20, tmpB)) {
      if (!b.dead && Math.hypot(b.x - cx, b.z - cz) < b.r + rad) return false;
    }
    return true;
  }
  if (!fromCache) for (const r of roads) {
    if (r.elevated || r.bridge || r.newd) continue;
    const tall = r.kind === 'primary' || r.kind === 'trunk' || r.kind === 'secondary';
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 6) continue;
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      const nx = -uz;
      const nz = ux;
      const ang = Math.atan2(ux, uz);
      for (const side of [-1, 1]) {
        let t = 4 + rand() * 6;
        while (t < L - 4) {
          const w = 9 + rand() * 12;
          const d = 9 + rand() * 12;
          const off = r.half + SIDEWALK + 0.6 + d / 2;
          const cx = ax + ux * (t + w / 2) + nx * side * off;
          const cz = az + uz * (t + w / 2) + nz * side * off;
          const rad = Math.hypot(w, d) / 2;
          if (t + w < L && freeSpot(cx, cz, rad * 0.8, true)) {
            const h = tall ? 14 + rand() * 30 : 9 + rand() * 18;
            const b = { x: cx, z: cz, w, d, h, ang, r: rad * 0.8 };
            placed.add(b, cx - b.r, cz - b.r, cx + b.r, cz + b.r);
            if (!onLateLot(cx, cz, b.r)) bldgs.push(b); else onLate.push(b);
          }
          t += w + 0.8 + rand() * 3;
        }
      }
    }
  }
  // fill the blocks between the streets: the downloaded core (板橋, 新莊, edge of 三重) and a
  // corridor along the commute
  if (!fromCache) {
    const core = { x0: -5549 * GEO, x1: 2522 * GEO, z0: -5306 * GEO, z1: 6080 * GEO };
    const routeRoads = roads.filter((r) => r.route);
    const nearRoute = (x, z) => routeRoads.some((r) => r.pts.some(([px, pz]) => Math.abs(px - x) < 150 && Math.abs(pz - z) < 150));
    const tmpS = [];
    const STEP = 26;
    for (let x = baseBounds.x0; x < baseBounds.x1; x += STEP) {
      for (let z = baseBounds.z0; z < baseBounds.z1; z += STEP) {
        const cx = x + (rand() - 0.5) * 12;
        const cz = z + (rand() - 0.5) * 12;
        const inCore = cx > core.x0 && cx < core.x1 && cz > core.z0 && cz < core.z1;
        if (!inCore && !nearRoute(cx, cz)) continue;
        const w = 10 + rand() * 12;
        const d = 10 + rand() * 12;
        const rad = Math.hypot(w, d) / 2;
        if (!freeSpot(cx, cz, rad * 0.8, true)) continue;
        // line up with the nearest street
        let ang = rand() * Math.PI;
        let bd = 70;
        for (const sg of segGrid.query(cx - 70, cz - 70, cx + 70, cz + 70, tmpS)) {
          if (sg.road.newd) continue;
          const [qx, qz] = closestOnSeg(cx, cz, sg.ax, sg.az, sg.bx, sg.bz);
          const dd = Math.hypot(qx - cx, qz - cz);
          if (dd < bd) { bd = dd; ang = Math.atan2(sg.bx - sg.ax, sg.bz - sg.az); }
        }
        const h = rand() < 0.06 ? 40 + rand() * 35 : 10 + rand() * 22;
        const b = { x: cx, z: cz, w, d, h, ang, r: rad * 0.8 };
        placed.add(b, cx - b.r, cz - b.r, cx + b.r, cz + b.r);
        if (!onLateLot(cx, cz, b.r)) bldgs.push(b); else onLate.push(b);
      }
    }
  }

  rand = rand0;
  // 大同、中山: the old buildings standing on their streets, parks or landmarks go (kept in the list,
  // marked, so the colours drawn below stay the same), then their own buildings with their own
  // random numbers
  if (!fromCache) {
    const hitNew = (b) => {
      if (roadAt(b.x, b.z, SIDEWALK + b.r * 0.95, (r) => r.gen === 1)) return true;
      if (parkGrid.query(b.x, b.z, b.x, b.z, tmpP).some((p) => p.gen === 1 && p.test(b.x, b.z))) return true;
      return lmSolids.some((l) => l.gen === 1 && b.x > l.b[0] - b.r && b.x < l.b[1] + b.r && b.z > l.b[2] - b.r && b.z < l.b[3] + b.r && pointInPoly(b.x, b.z, l.poly));
    };
    for (const b of bldgs) if (hitNew(b)) b.dead = 1;
    for (const b of onLate) if (hitNew(b)) b.dead = 1;
    const r2 = mulberry(2026);
    for (const r of roads) {
      if (r.gen !== 1 || r.elevated || r.bridge) continue;
      const tall = r.kind === 'primary' || r.kind === 'trunk' || r.kind === 'secondary';
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 6) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        const ang = Math.atan2(ux, uz);
        for (const side of [-1, 1]) {
          let t = 4 + r2() * 6;
          while (t < L - 4) {
            const w = 9 + r2() * 12;
            const d = 9 + r2() * 12;
            const off = r.half + SIDEWALK + 0.6 + d / 2;
            const cx = ax + ux * (t + w / 2) - uz * side * off;
            const cz = az + uz * (t + w / 2) + ux * side * off;
            const rad = Math.hypot(w, d) / 2;
            if (t + w < L && freeSpot(cx, cz, rad * 0.8)) {
              const h = tall ? 16 + r2() * 34 : 10 + r2() * 20; // 台北市: a bit taller
              const b = { x: cx, z: cz, w, d, h, ang, r: rad * 0.8, nd: 1 };
              placed.add(b, cx - b.r, cz - b.r, cx + b.r, cz + b.r);
              if (!onLateLot(cx, cz, b.r)) bldgs.push(b);
            }
            t += w + 0.8 + r2() * 3;
          }
        }
      }
    }
    // and the blocks between their streets, like the core
    {
      let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity;
      for (const r of roads) if (r.gen === 1) for (const [x, z] of r.pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
      const tmpS = [];
      const STEP = 26;
      for (let x = a; x < b; x += STEP) {
        for (let z = c; z < d; z += STEP) {
          const cx = x + (r2() - 0.5) * 12;
          const cz = z + (r2() - 0.5) * 12;
          const w = 10 + r2() * 12;
          const dd0 = 10 + r2() * 12;
          const hr = r2();
          const hh = r2();
          const rad = Math.hypot(w, dd0) / 2;
          // only inside 大同/中山: near one of their streets
          let ang = 0;
          let bd = 90;
          let mine = false;
          for (const sg of segGrid.query(cx - 90, cz - 90, cx + 90, cz + 90, tmpS)) {
            if (sg.road.gen > 1) continue;
            const [qx, qz] = closestOnSeg(cx, cz, sg.ax, sg.az, sg.bx, sg.bz);
            const dd = Math.hypot(qx - cx, qz - cz);
            if (dd < bd) { bd = dd; ang = Math.atan2(sg.bx - sg.ax, sg.bz - sg.az); mine = !!sg.road.newd; }
          }
          if (!mine || !freeSpot(cx, cz, rad * 0.8)) continue;
          const h = hr < 0.08 ? 45 + hh * 40 : 12 + hh * 24;
          const bb = { x: cx, z: cz, w, d: dd0, h, ang, r: rad * 0.8, nd: 1 };
          placed.add(bb, cx - bb.r, cz - bb.r, cx + bb.r, cz + bb.r);
          if (!onLateLot(cx, cz, bb.r)) bldgs.push(bb);
        }
      }
    }
  }
  // 北投、萬華、永和、信義 (James 2026-12-05「D好了」): the same again for the second generation, with
  // its own random numbers, after 大同/中山's, so nothing of theirs (or older) moves
  if (!fromCache) {
    const hit2 = (b) => {
      if (roadAt(b.x, b.z, SIDEWALK + b.r * 0.95, (r) => r.gen === 2)) return true;
      if (parkGrid.query(b.x, b.z, b.x, b.z, tmpP).some((p) => p.gen === 2 && p.test(b.x, b.z))) return true;
      return lmSolids.some((l) => l.gen === 2 && b.x > l.b[0] - b.r && b.x < l.b[1] + b.r && b.z > l.b[2] - b.r && b.z < l.b[3] + b.r && pointInPoly(b.x, b.z, l.poly));
    };
    for (const b of bldgs) if (hit2(b)) b.dead = 1;
    for (const b of onLate) if (hit2(b)) b.dead = 1;
    const r4 = mulberry(2027);
    const add2 = (cx, cz, w, d, h, ang, rad) => {
      const b = { x: cx, z: cz, w, d, h, ang, r: rad, nd: 1 };
      placed.add(b, cx - b.r, cz - b.r, cx + b.r, cz + b.r);
      if (!onLateLot(cx, cz, b.r)) bldgs.push(b);
    };
    for (const r of roads) {
      if (r.gen !== 2 || r.elevated || r.bridge) continue;
      const tall = r.kind === 'primary' || r.kind === 'trunk' || r.kind === 'secondary';
      const tower = r.district === 'xinyi' ? 1.6 : 1; // 信義: the tall ones
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 6) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        const ang = Math.atan2(ux, uz);
        for (const side of [-1, 1]) {
          let t = 4 + r4() * 6;
          while (t < L - 4) {
            const w = 9 + r4() * 12;
            const d = 9 + r4() * 12;
            const off = r.half + SIDEWALK + 0.6 + d / 2;
            const cx = ax + ux * (t + w / 2) - uz * side * off;
            const cz = az + uz * (t + w / 2) + ux * side * off;
            const rad = Math.hypot(w, d) / 2;
            const hh = r4();
            if (t + w < L && freeSpot(cx, cz, rad * 0.8, false, 2)) add2(cx, cz, w, d, (tall ? 16 + hh * 34 : 10 + hh * 20) * tower, ang, rad * 0.8);
            t += w + 0.8 + r4() * 3;
          }
        }
      }
    }
    // the blocks between their streets: one district at a time (they are far apart)
    const tmpS = [];
    for (const key of ['beitou', 'wanhua', 'yonghe', 'xinyi']) {
      let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity;
      for (const r of roads) if (r.gen === 2 && r.district === key) for (const [x, z] of r.pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
      const STEP = 26;
      for (let x = a; x < b; x += STEP) {
        for (let z = c; z < d; z += STEP) {
          const cx = x + (r4() - 0.5) * 12;
          const cz = z + (r4() - 0.5) * 12;
          const w = 10 + r4() * 12;
          const dd0 = 10 + r4() * 12;
          const hr = r4();
          const hh = r4();
          const rad = Math.hypot(w, dd0) / 2;
          let ang = 0;
          let bd = 90;
          let mine = false;
          for (const sg of segGrid.query(cx - 90, cz - 90, cx + 90, cz + 90, tmpS)) {
            if (sg.road.gen > 2) continue; // (中和/新店/中正/大安's come later)
            const [qx, qz] = closestOnSeg(cx, cz, sg.ax, sg.az, sg.bx, sg.bz);
            const dd = Math.hypot(qx - cx, qz - cz);
            if (dd < bd) { bd = dd; ang = Math.atan2(sg.bx - sg.ax, sg.bz - sg.az); mine = sg.road.gen === 2; }
          }
          if (!mine || !freeSpot(cx, cz, rad * 0.8, false, 2)) continue;
          const tall = key === 'xinyi' ? (hr < 0.25 ? 70 + hh * 80 : 18 + hh * 30) : key === 'beitou' ? 8 + hh * 16 : hr < 0.08 ? 45 + hh * 40 : 12 + hh * 24;
          add2(cx, cz, w, dd0, tall, ang, rad * 0.8);
        }
      }
    }
  }
  // 中和、新店、中正、大安 (永和起始線, James 2026-12-05): the third generation the same way, with its
  // own random numbers, after everything else. The `post` lots (theirs and the 永和 home street's
  // shops) take down what stands on them here too; taken-down buildings stay in the list, marked,
  // so every colour drawn below stays the same
  if (!fromCache) {
    const posts = lots.filter((k) => k.post && k.post !== 4); // (景美/木柵/深坑's come after)
    const onPost = (x, z, r) => posts.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + r + 2);
    const hit3 = (b) => {
      if (onPost(b.x, b.z, b.r)) return true;
      if (roadAt(b.x, b.z, SIDEWALK + b.r * 0.95, (r) => r.gen === 3)) return true;
      if (parkGrid.query(b.x, b.z, b.x, b.z, tmpP).some((p) => p.gen === 3 && p.test(b.x, b.z))) return true;
      return lmSolids.some((l) => l.gen === 3 && b.x > l.b[0] - b.r && b.x < l.b[1] + b.r && b.z > l.b[2] - b.r && b.z < l.b[3] + b.r && pointInPoly(b.x, b.z, l.poly));
    };
    for (const b of bldgs) if (!b.dead && hit3(b)) b.dead = 1;
    for (const b of onLate) if (!b.dead && hit3(b)) b.dead = 1;
    // (a dead building no longer holds its ground)
    const free3 = (cx, cz, rad) => !onPost(cx, cz, rad) && !placed.query(cx - rad - 20, cz - rad - 20, cx + rad + 20, cz + rad + 20, tmpB).some((b) => !b.dead && Math.hypot(b.x - cx, b.z - cz) < b.r + rad) && freeSpot(cx, cz, rad, false, 3);
    const r5 = mulberry(2028);
    const add3 = (cx, cz, w, d, h, ang, rad) => {
      const b = { x: cx, z: cz, w, d, h, ang, r: rad, nd: 1 };
      placed.add(b, cx - b.r, cz - b.r, cx + b.r, cz + b.r);
      if (!onLateLot(cx, cz, b.r)) bldgs.push(b);
    };
    for (const r of roads) {
      if (r.gen !== 3 || r.elevated || r.bridge) continue;
      const tall = r.kind === 'primary' || r.kind === 'trunk' || r.kind === 'secondary';
      const tower = r.district === 'daan' || r.district === 'zhongzheng' ? 1.25 : 1; // 台北市: a bit taller
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 6) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        const ang = Math.atan2(ux, uz);
        for (const side of [-1, 1]) {
          let t = 4 + r5() * 6;
          while (t < L - 4) {
            const w = 9 + r5() * 12;
            const d = 9 + r5() * 12;
            const off = r.half + SIDEWALK + 0.6 + d / 2;
            const cx = ax + ux * (t + w / 2) - uz * side * off;
            const cz = az + uz * (t + w / 2) + ux * side * off;
            const rad = Math.hypot(w, d) / 2;
            const hh = r5();
            if (t + w < L && free3(cx, cz, rad * 0.8)) add3(cx, cz, w, d, (tall ? 16 + hh * 34 : 10 + hh * 20) * tower, ang, rad * 0.8);
            t += w + 0.8 + r5() * 3;
          }
        }
      }
    }
    const tmpS = [];
    for (const key of ['zhonghe', 'xindian', 'zhongzheng', 'daan']) {
      let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity;
      for (const r of roads) if (r.gen === 3 && r.district === key) for (const [x, z] of r.pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
      const STEP = 26;
      for (let x = a; x < b; x += STEP) {
        for (let z = c; z < d; z += STEP) {
          const cx = x + (r5() - 0.5) * 12;
          const cz = z + (r5() - 0.5) * 12;
          const w = 10 + r5() * 12;
          const dd0 = 10 + r5() * 12;
          const hr = r5();
          const hh = r5();
          const rad = Math.hypot(w, dd0) / 2;
          let ang = 0;
          let bd = 90;
          let mine = false;
          for (const sg of segGrid.query(cx - 90, cz - 90, cx + 90, cz + 90, tmpS)) {
            if (sg.road.gen > 3) continue; // (景美/木柵/深坑's come later)
            const [qx, qz] = closestOnSeg(cx, cz, sg.ax, sg.az, sg.bx, sg.bz);
            const dd = Math.hypot(qx - cx, qz - cz);
            if (dd < bd) { bd = dd; ang = Math.atan2(sg.bx - sg.ax, sg.bz - sg.az); mine = sg.road.gen === 3; }
          }
          if (!mine || !free3(cx, cz, rad * 0.8)) continue;
          const tall = key === 'xindian' ? 9 + hh * 18 : key === 'daan' ? (hr < 0.15 ? 50 + hh * 50 : 14 + hh * 26) : hr < 0.08 ? 45 + hh * 40 : 12 + hh * 24;
          add3(cx, cz, w, dd0, tall, ang, rad * 0.8);
        }
      }
    }
  }
  // 景美、木柵、深坑 (永和線的支線, James 2026-12-05): the fourth generation, the same once more with its
  // own random numbers, after everything else (so nothing of the gens before it moves)
  if (!fromCache) {
    const posts = lots.filter((k) => k.post === 4);
    const onPost = (x, z, r) => posts.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + r + 2);
    const hit4 = (b) => {
      if (onPost(b.x, b.z, b.r)) return true;
      if (roadAt(b.x, b.z, SIDEWALK + b.r * 0.95, (r) => r.gen === 4)) return true;
      if (parkGrid.query(b.x, b.z, b.x, b.z, tmpP).some((p) => p.gen === 4 && p.test(b.x, b.z))) return true;
      return lmSolids.some((l) => l.gen === 4 && b.x > l.b[0] - b.r && b.x < l.b[1] + b.r && b.z > l.b[2] - b.r && b.z < l.b[3] + b.r && pointInPoly(b.x, b.z, l.poly));
    };
    for (const b of bldgs) if (!b.dead && hit4(b)) b.dead = 1;
    for (const b of onLate) if (!b.dead && hit4(b)) b.dead = 1;
    const allPosts = lots.filter((k) => k.post);
    const free4 = (cx, cz, rad) => !allPosts.some((k) => Math.hypot(cx - k.x, cz - k.z) < k.r + rad + 2) && !placed.query(cx - rad - 20, cz - rad - 20, cx + rad + 20, cz + rad + 20, tmpB).some((b) => !b.dead && Math.hypot(b.x - cx, b.z - cz) < b.r + rad) && freeSpot(cx, cz, rad, false, 4);
    const r6 = mulberry(2029);
    const add4 = (cx, cz, w, d, h, ang, rad) => {
      const b = { x: cx, z: cz, w, d, h, ang, r: rad, nd: 1 };
      placed.add(b, cx - b.r, cz - b.r, cx + b.r, cz + b.r);
      if (!onLateLot(cx, cz, b.r)) bldgs.push(b);
    };
    for (const r of roads) {
      if (r.gen !== 4 || r.elevated || r.bridge) continue;
      const tall = r.kind === 'primary' || r.kind === 'trunk' || r.kind === 'secondary';
      const low = r.district === 'shenkeng' || r.district === 'shenkengWay' ? 0.55 : 1; // 深坑: a small old town
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 6) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        const ang = Math.atan2(ux, uz);
        for (const side of [-1, 1]) {
          let t = 4 + r6() * 6;
          while (t < L - 4) {
            const w = 9 + r6() * 12;
            const d = 9 + r6() * 12;
            const off = r.half + SIDEWALK + 0.6 + d / 2;
            const cx = ax + ux * (t + w / 2) - uz * side * off;
            const cz = az + uz * (t + w / 2) + ux * side * off;
            const rad = Math.hypot(w, d) / 2;
            const hh = r6();
            if (t + w < L && free4(cx, cz, rad * 0.8)) add4(cx, cz, w, d, (tall ? 14 + hh * 28 : 9 + hh * 16) * low, ang, rad * 0.8);
            t += w + 0.8 + r6() * 3;
          }
        }
      }
    }
    const tmpS4 = [];
    for (const key of ['jingmei', 'muzha', 'shenkeng']) {
      let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity;
      for (const r of roads) if (r.gen === 4 && r.district === key) for (const [x, z] of r.pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
      const STEP = 26;
      for (let x = a; x < b; x += STEP) {
        for (let z = c; z < d; z += STEP) {
          const cx = x + (r6() - 0.5) * 12;
          const cz = z + (r6() - 0.5) * 12;
          const w = 10 + r6() * 12;
          const dd0 = 10 + r6() * 12;
          const hr = r6();
          const hh = r6();
          const rad = Math.hypot(w, dd0) / 2;
          let ang = 0;
          let bd = 90;
          let mine = false;
          for (const sg of segGrid.query(cx - 90, cz - 90, cx + 90, cz + 90, tmpS4)) {
            const [qx, qz] = closestOnSeg(cx, cz, sg.ax, sg.az, sg.bx, sg.bz);
            const dd = Math.hypot(qx - cx, qz - cz);
            if (dd < bd) { bd = dd; ang = Math.atan2(sg.bx - sg.ax, sg.bz - sg.az); mine = sg.road.gen === 4; }
          }
          if (!mine || !free4(cx, cz, rad * 0.8)) continue;
          const tall = key === 'shenkeng' ? 6 + hh * 9 : key === 'muzha' ? 9 + hh * 20 : hr < 0.06 ? 36 + hh * 30 : 11 + hh * 20;
          add4(cx, cz, w, dd0, tall, ang, rad * 0.8);
        }
      }
    }
  }
  // 慢慢捷運 (James 2026-12-06「捷運地下化，移動方式為傳送」): the street entrances of every station,
  // the fifth generation of lots (mrt-data.js; purpose mrt_<station>, mrt_<station>_2 …). They are
  // found here, after every lot and every building of the generations before, so nothing older
  // moves: first where nothing stands at all (`free5`), and only when there is no such place near
  // the real entrance, on the nearest street side, where the one or two filler buildings standing
  // on it come down (kept in the list, marked, like the `post` lots before; counted in mrtCleared).
  let mrtCleared = 0;
  {
    const mine = [];
    const o = { late: true, extra: true, gen5: true, post: true };
    for (const k of Object.keys(MRT_STATIONS)) {
      const at = k === 'xikun' ? null : stationAt(k);
      // 溪崑: the game's own stop, at the mouth of 金門街
      const c = at ? [at[0] * GEO, at[1] * GEO] : [home.x + home.ux * 70 - home.nx * 20, home.z + home.uz * 70 - home.nz * 20];
      const ex = stationExits(k).map((p) => [p[0] * GEO, p[1] * GEO]);
      const own = [];
      for (let i = 0; i < entrancesOf(k); i++) {
        // the real entrances, nearest first; a station OSM has none for gets them round its point
        const a = i * 2.4 + 0.7;
        const t = ex[i] || (i ? [c[0] + Math.cos(a) * 46, c[1] + Math.sin(a) * 46] : c);
        const purpose = entranceLot(k, i);
        const oo = { ...o, purpose, ...(own.length ? { away: own.map((q) => [q.x, q.z]) } : {}) };
        // (台北車站's own lot is bigger: the 地下街 plaza and the glass roof of its later phases)
        const [w, d] = MRT_STATIONS[k].big && !i ? [16, 12] : [8, 5];
        const got = findLot(t[0], t[1], w, d, { ...oo, free5: true, search: 70 }) || findLot(t[0], t[1], w, d, { ...oo, search: 220 }) || findLot(c[0], c[1], w, d, { ...oo, search: 420 });
        if (got) { mine.push(got); own.push(got); }
      }
    }
    if (!(cacheOk && fromCache)) {
      for (const b of bldgs) {
        if (b.dead) continue;
        for (const k of mine) if (Math.abs(b.x - k.x) < 40 && Math.hypot(b.x - k.x, b.z - k.z) < k.r + b.r + 1) { b.dead = 1; mrtCleared++; break; }
      }
      // the 捷運 viaducts (mrt-viaduct.js, James 2026-12-06「現實高架的路段畫高架橋」): a filler building
      // tall enough to stick through the deck, right on the line's course, comes down the same way
      // (the low ones stay: the deck passes over them, like under the road viaducts)
      for (const [ln, a, b2, dive] of MRT_RAISED) {
        const pts = coursePart(ln, a, b2, dive === 'past' ? 145 / GEO : 0).map((p) => [p[0] * GEO, p[1] * GEO]);
        let total = 0;
        for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        let run = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i];
          const [bx, bz] = pts[i + 1];
          const L = Math.hypot(bx - ax, bz - az) || 1;
          for (const b of bldgs) {
            if (b.dead || b.x < Math.min(ax, bx) - 30 || b.x > Math.max(ax, bx) + 30 || b.z < Math.min(az, bz) - 30 || b.z > Math.max(az, bz) + 30) continue;
            const t = Math.max(0, Math.min(1, ((b.x - ax) * (bx - ax) + (b.z - az) * (bz - az)) / (L * L)));
            if (Math.hypot(b.x - ax - (bx - ax) * t, b.z - az - (bz - az) * t) > 4.4 + Math.min(b.w, b.d) / 2) continue;
            // (where the line comes down to the street, everything in the way)
            const ramp = dive && total - (run + L * t) < 160;
            if (ramp || b.h > ROAD_DECK) { b.dead = 1; mrtCleared++; }
          }
          run += L;
        }
      }
    }
  }
  // 補祕密景點 (James 2026-12-06「補上」): 中和/新店/中正/大安's three named places (explore.js
  // gardenZhonghe…, purpose spotGardenZhonghe…) never had a lot, and 景美/木柵/深坑 had only eight; every
  // district now has eleven like the rest. Found after the 捷運 entrances, last of all, so nothing older
  // moves: where nothing stands first, else the nearest street side, taking down the filler building
  // standing there (like the 捷運 lots).
  {
    const o = { late: true, extra: true, gen5: true, post: true };
    const SPOT_FILL = [
      ['spotGardenZhonghe', [1180, 2150]], ['spotRoofZhonghe', [1500, 2080]], ['spotRiverZhonghe', [1340, 1560]],
      ['spotRiverXindian', [2660, 3200]], ['spotGardenXindian', [2580, 3460]], ['spotRoofXindian', [2880, 2950]],
      ['spotRiverZhongzheng', [2380, 790]], ['spotGardenZhongzheng', [2000, 420]], ['spotRoofZhongzheng', [1960, -120]],
      ['spotGardenDaan', [2520, 30]], ['spotRoofDaan', [2440, -100]], ['spotPondDaan', [2740, 260]],
      ['spot_jingmei_8', [2960, 1720]], ['spot_jingmei_9', [2800, 1480]], ['spot_jingmei_10', [3080, 1640]],
      ['spot_muzha_8', [4380, 1500]], ['spot_muzha_9', [4180, 1820]], ['spot_muzha_10', [3880, 1660]],
      ['spot_shenkeng_8', [5900, 1140]], ['spot_shenkeng_9', [5780, 1280]], ['spot_shenkeng_10', [5960, 1320]],
    ];
    const mine = [];
    for (const [purpose, t] of SPOT_FILL) {
      const got = findLot(t[0], t[1], 16, 14, { ...o, purpose, free5: true, search: 160 }) || findLot(t[0], t[1], 16, 14, { ...o, purpose, search: 320 });
      if (got) mine.push(got);
    }
    if (!(cacheOk && fromCache)) {
      for (const b of bldgs) {
        if (b.dead) continue;
        for (const k of mine) if (Math.abs(b.x - k.x) < 40 && Math.hypot(b.x - k.x, b.z - k.z) < k.r + b.r + 1) { b.dead = 1; mrtCleared++; break; }
      }
    }
  }
  // 慢慢手作工坊 (James 2026-12-06, craft.js): a shop near each home, along the street the other way from 慢慢房屋 (away from the riverside builds). Found
  // after everything else (same way as the lots above), so nothing older moves.
  {
    const o = { late: true, extra: true, gen5: true, post: true };
    const mine = [];
    for (const [purpose, h] of [['craftShop', home], ['craftShopY', homeYonghe]]) {
      if (!h) continue;
      // (inland of the house, away from the river: the riverside civic builds sit along the bank)
      const t = [h.x + h.ux * 90 - h.nx * 70, h.z + h.uz * 90 - h.nz * 70];
      const got = findLot(t[0], t[1], 16, 12, { ...o, purpose, search: 200 }) || findLot(t[0], t[1], 16, 12, { ...o, purpose, search: 400 });
      if (got) mine.push(got);
    }
    if (!(cacheOk && fromCache)) {
      for (const b of bldgs) {
        if (b.dead) continue;
        for (const k of mine) if (Math.abs(b.x - k.x) < 40 && Math.hypot(b.x - k.x, b.z - k.z) < k.r + b.r + 1) { b.dead = 1; mrtCleared++; break; }
      }
    }
  }
  // 福德宮 (James 2026-12-06, temple.js: 添香油錢・求籤): a small temple in every district, between its
  // two gas stations (they sit on opposite sides of the centre), found after everything else so
  // nothing older moves.
  {
    const o = { late: true, extra: true, gen5: true, post: true };
    const mine = [];
    const areas = [...new Set(lots.filter((q) => /^gas_[a-z]+_\d$/.test(q.purpose)).map((q) => q.purpose.split('_')[1]))];
    for (const area of areas) {
      const g = [0, 1].map((i) => lots.find((q) => q.purpose === `gas_${area}_${i}`)).filter(Boolean);
      const cx = g.reduce((a, q) => a + q.x, 0) / g.length;
      const cz = g.reduce((a, q) => a + q.z, 0) / g.length;
      const got = findLot(cx + 70, cz + 50, 14, 12, { ...o, purpose: `temple_${area}`, search: 260 }) || findLot(cx + 70, cz + 50, 14, 12, { ...o, purpose: `temple_${area}`, search: 480 });
      if (got) mine.push(got);
    }
    if (!(cacheOk && fromCache)) {
      for (const b of bldgs) {
        if (b.dead) continue;
        for (const k of mine) if (Math.abs(b.x - k.x) < 40 && Math.hypot(b.x - k.x, b.z - k.z) < k.r + b.r + 1) { b.dead = 1; mrtCleared++; break; }
      }
    }
  }
  // 慢慢水電行 (James 2026-12-06, upkeep.js: 家電保養): a shop near each home, the other way along the
  // street from the 手作工坊. Found after everything else, so nothing older moves.
  {
    const o = { late: true, extra: true, gen5: true, post: true };
    const mine = [];
    for (const [purpose, h] of [['plumber', home], ['plumberY', homeYonghe]]) {
      if (!h) continue;
      const t = [h.x - h.ux * 90 - h.nx * 70, h.z - h.uz * 90 - h.nz * 70];
      const got = findLot(t[0], t[1], 14, 11, { ...o, purpose, search: 200 }) || findLot(t[0], t[1], 14, 11, { ...o, purpose, search: 400 });
      if (got) mine.push(got);
    }
    if (!(cacheOk && fromCache)) {
      for (const b of bldgs) {
        if (b.dead) continue;
        for (const k of mine) if (Math.abs(b.x - k.x) < 40 && Math.hypot(b.x - k.x, b.z - k.z) < k.r + b.r + 1) { b.dead = 1; mrtCleared++; break; }
      }
    }
  }
  // 慢其林三星餐酒館 (James 2026-12-06, outing.js: 帶家人出門吃飯): a corner restaurant near each home, inland
  // of the house. Found after everything else, so nothing older moves.
  {
    const o = { late: true, extra: true, gen5: true, post: true };
    const mine = [];
    for (const [purpose, h] of [['dine', home], ['dineY', homeYonghe]]) {
      if (!h) continue;
      const t = [h.x + h.ux * 20 - h.nx * 130, h.z + h.uz * 20 - h.nz * 130];
      const got = findLot(t[0], t[1], 16, 13, { ...o, purpose, search: 220 }) || findLot(t[0], t[1], 16, 13, { ...o, purpose, search: 420 });
      if (got) mine.push(got);
    }
    if (!(cacheOk && fromCache)) {
      for (const b of bldgs) {
        if (b.dead) continue;
        for (const k of mine) if (Math.abs(b.x - k.x) < 40 && Math.hypot(b.x - k.x, b.z - k.z) < k.r + b.r + 1) { b.dead = 1; mrtCleared++; break; }
      }
    }
  }
  // A filler building tall enough to stick up through a road viaduct (193 of them, James
  // 2026-12-06「不合理的快速道路以及高架」) comes down, like those under the 捷運 viaducts; low ones
  // stay under the deck. Done last of all, after every lot, so nothing that was placed moves.
  if (!(cacheOk && fromCache)) {
    const g = new Grid(40);
    for (const sg of roadDeckSegs) {
      const [r, a, b] = sg;
      g.add(sg, Math.min(a.x, b.x) - r.deckW, Math.min(a.z, b.z) - r.deckW, Math.max(a.x, b.x) + r.deckW, Math.max(a.z, b.z) + r.deckW);
    }
    const tmpV = [];
    for (const b of bldgs) {
      if (b.dead) continue;
      const rad = Math.hypot(b.w, b.d) / 2;
      for (const [r, a, q] of g.query(b.x - rad, b.z - rad, b.x + rad, b.z + rad, tmpV)) {
        const L2 = (q.x - a.x) ** 2 + (q.z - a.z) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((b.x - a.x) * (q.x - a.x) + (b.z - a.z) * (q.z - a.z)) / L2));
        const d = Math.hypot(b.x - a.x - (q.x - a.x) * t, b.z - a.z - (q.z - a.z) * t);
        if (d < r.deckW + rad * 0.8 && b.h > a.h + (q.h - a.h) * t - 2.2) { b.dead = 1; break; }
      }
    }
  }
  // the ramp feet found with the viaducts (deckFeet): a street on to the nearest street, unless a
  // lot is in the way, then barriers across the foot. Filler buildings on the new street come down
  // (as for the viaducts above; only when worked out afresh, the cache keeps the result)
  if (deckFeet.length) {
    const G = { walk: [], road: [] };
    const bars = [];
    const segD = (x, z, ax, az, bx, bz) => { const [qx, qz] = closestOnSeg(x, z, ax, az, bx, bz); return Math.hypot(x - qx, z - qz); };
    for (const f of deckFeet) {
      if (f.to) {
        // (from a little back up the ramp's foot, so the two overlap with no seam)
        const ax = f.x - f.ux * 2;
        const az = f.z - f.uz * 2;
        const [bx, bz] = f.to;
        const half = Math.max(3, f.w - 0.8);
        if (lots.some((l) => segD(l.x, l.z, ax, az, bx, bz) < l.r + half + 1)) f.to = null;
        else {
          G.walk.push(ribbon([[ax, az], [bx, bz]], half + SIDEWALK, 0.012));
          G.road.push(ribbon([[ax, az], [bx, bz]], half, 0.022));
          if (!(cacheOk && fromCache)) {
            for (const b of bldgs) {
              if (b.dead || Math.abs(b.x - ax) > 120 || Math.abs(b.z - az) > 120) continue;
              if (segD(b.x, b.z, ax, az, bx, bz) < half + SIDEWALK + Math.hypot(b.w, b.d) / 2 * 0.8) b.dead = 1;
            }
          }
          continue;
        }
      }
      bars.push(f);
    }
    addMerged(G.walk, roadMats.walk);
    addMerged(G.road, roadMats.road);
    if (bars.length) {
      // a row of red-and-white road barriers across the foot, a little in from its end
      const mats = [];
      for (const f of bars) {
        const nx = -f.uz;
        const nz = f.ux;
        const cx = f.x - f.ux * 1.5;
        const cz = f.z - f.uz * 1.5;
        const k = Math.max(2, Math.round((f.w * 2) / 2.2));
        for (let j = 0; j < k; j++) {
          const o = -f.w + 0.6 + ((2 * f.w - 1.2) * (j + 0.5)) / k;
          mats.push([cx + nx * o, cz + nz * o, Math.atan2(-nz, nx)]);
        }
        const hw = f.w;
        const pts = [[cx + nx * hw + f.ux * 0.4, cz + nz * hw + f.uz * 0.4], [cx + nx * hw - f.ux * 0.4, cz + nz * hw - f.uz * 0.4], [cx - nx * hw - f.ux * 0.4, cz - nz * hw - f.uz * 0.4], [cx - nx * hw + f.ux * 0.4, cz - nz * hw + f.uz * 0.4]];
        addSolid(pts, 0, 1.1);
      }
      const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.9, 0.45).translate(0, 0.45, 0), toon('#d8452f'), mats.length);
      const band = new THREE.InstancedMesh(new THREE.BoxGeometry(1.92, 0.22, 0.47).translate(0, 0.55, 0), toon('#f2efe8'), mats.length);
      const m4 = new THREE.Matrix4();
      const qy = new THREE.Quaternion();
      const Y = new THREE.Vector3(0, 1, 0);
      mats.forEach(([x, z, a], i) => {
        m4.compose(new THREE.Vector3(x, 0, z), qy.setFromAxisAngle(Y, a), new THREE.Vector3(1, 1, 1));
        body.setMatrixAt(i, m4);
        band.setMatrixAt(i, m4);
      });
      for (const m of [body, band]) { m.castShadow = true; m.frustumCulled = false; root.add(m); }
    }
  }
  rec.bldgs = bldgs;
  rec.nRand = fromCache ? cache.nRand : nRand;
  const TINTS = ['#e6dfd2', '#d9d4ca', '#cfc7b8', '#e9e3d6', '#c3c8ca', '#ddd1bd', '#cdc3b3', '#e3d7c3', '#d3d6d2'].map((c) => new THREE.Color(c));
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  // roof faces get no windows: give the top face plain uv
  const uv = bGeo.attributes.uv;
  for (let i = 8; i < 12; i++) uv.setXY(i, 0.02, 0.02);
  const bMat = new THREE.MeshLambertMaterial({ map: facadeTexture() });
  {
    const r3 = mulberry(1205);
    for (const b of bldgs) b.tint = TINTS[Math.floor((b.nd ? r3() : rand()) * TINTS.length)];
    bldgs = bldgs.filter((b) => !b.dead);
  }
  const inst = new THREE.InstancedMesh(bGeo, bMat, bldgs.length);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  bldgs.forEach((b, i) => {
    q.setFromAxisAngle(up, b.ang);
    mtx.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(b.d, b.h, b.w));
    inst.setMatrixAt(i, mtx);
    inst.setColorAt(i, b.tint);
    b.matrix = mtx.clone();
    // solid footprint (rotated rectangle)
    const c = Math.cos(b.ang);
    const s = Math.sin(b.ang);
    const hx = b.d / 2;
    const hz = b.w / 2;
    const corner = (a, bb) => [b.x + a * c + bb * s, b.z - a * s + bb * c];
    addSolid([corner(-hx, -hz), corner(hx, -hz), corner(hx, hz), corner(-hx, hz)], 0, b.h, { occluder: true, inst: i });
  });
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.instanceMatrix.needsUpdate = true;
  root.add(inst);

  // ---- hide what stands between the camera and the cat ----
  function sliceHits(poly, x0, x1, zMin) {
    // does the footprint reach into the strip x0..x1, south of zMin?
    for (const [x, z] of poly) if (x > x0 && x < x1 && z > zMin) return true;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[j];
      const [bx, bz] = poly[i];
      for (const X of [x0, x1]) {
        if ((ax - X) * (bx - X) > 0 || ax === bx) continue;
        const z = az + ((bz - az) * (X - ax)) / (bx - ax);
        if (z > zMin) return true;
      }
    }
    return false;
  }
  const hidden = new Set();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const tmpO = [];
  function updateOccluders(target, cam) {
    // whatever crosses the line of sight from the cat to the camera (any direction now that the
    // view can turn): three parallel sight lines, sampled every 2 units
    const want = new Set();
    const ax = target.x;
    const az = target.z;
    const bx = cam.x;
    const bz = cam.z;
    const L = Math.hypot(bx - ax, bz - az) || 1;
    const ux = (bx - ax) / L;
    const uz = (bz - az) / L;
    const cands = solids.query(Math.min(ax, bx) - 4, Math.min(az, bz) - 4, Math.max(ax, bx) + 4, Math.max(az, bz) + 4, tmpO);
    for (const s of cands) {
      if (!s.occluder || s.max.y < 4) continue;
      let hitIt = false;
      for (let t = 2; t < L && !hitIt; t += 2) {
        for (const o of [-1.8, 0, 1.8]) {
          const x = ax + ux * t - uz * o;
          const z = az + uz * t + ux * o;
          if (x < s.min.x || x > s.max.x || z < s.min.z || z > s.max.z) continue;
          if (!s.poly || pointInPoly(x, z, s.poly)) { hitIt = true; break; }
        }
      }
      if (hitIt) want.add(s);
    }
    for (const s of hidden) {
      if (want.has(s)) continue;
      if (s.inst !== undefined) inst.setMatrixAt(s.inst, bldgs[s.inst].matrix);
      else if (s.mesh) s.mesh.visible = true;
      hidden.delete(s);
      inst.instanceMatrix.needsUpdate = true;
    }
    for (const s of want) {
      if (hidden.has(s)) continue;
      if (s.inst !== undefined) inst.setMatrixAt(s.inst, zero);
      else if (s.mesh) s.mesh.visible = false;
      hidden.add(s);
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  // box colliders made elsewhere (the flat's furniture, the home block, the parked car)
  function addColliders(list) { for (const c of list) solids.add(c, c.min.x, c.min.z, c.max.x, c.max.z); }
  void colliders;

  // start of the commute (a public junction near home) and the route in game units
  const route = MAP.route.p.map(g);

  // what to keep for the next start (citycache.js), only when this start worked anything out
  const toCache = !cache || !cacheOk || !fromCache ? { lots: rec.lots, bldgs: Float64Array.from(rec.bldgs.flatMap((b) => [b.x, b.z, b.w, b.d, b.h, b.ang, b.r, (b.nd ? 2 : 0) + (b.dead ? 1 : 0)])), nRand: rec.nRand } : null;
  return {
    root, solids, roads, route, zones, bounds, roadAt, inWater, inPark, segGrid, updateOccluders, streetPlan: (key = '') => getPlan(key),
    addSolid, addColliders, buildingCount: bldgs.length, landmarks: lmSolids, home, homes: { kinmen: home, ...(homeYonghe ? { yonghe: homeYonghe } : {}) }, campus,
    waterPolys: water, parkPolys: parks.map((p) => p.poly), parkNames: parks.map((p) => p.name || ''), lots, routeLen,
    toCache, fromCache: !!cache && cacheOk && fromCache, wakeDistricts, sightRoom, addSightDeck, deckAt, roadDeck: ROAD_DECK, mrtCleared, deckFix,
  };
}

export function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
