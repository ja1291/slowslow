import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry } from './city.js';
import { buildJunctions, stepSignals, signalOf } from './signals.js';

// Traffic around the cat: cars, taxis, buses and lots of scooters (it is 新北), driving on the
// right, following the real road network, stopping for traffic lights, for each other and for a
// cat in the road. Only the area around the player is simulated; vehicles spawn out of view and
// disappear far away.

const LANE = 5.2;
const COUNT = 26;
const SPAWN_MIN = 90;
const SPAWN_MAX = 240;
const DESPAWN = 300;

const vmat = new THREE.MeshLambertMaterial({ vertexColors: true });

function boxes(parts) {
  const geos = parts.map(([w, h, l, x, y, z, color]) => {
    const g = new THREE.BoxGeometry(w, h, l);
    g.translate(x, y, z);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  return mergeGeometries(geos);
}

const CAR_COLORS = ['#f2f2ef', '#c9ccd0', '#2c2e33', '#8c9096', '#a33a32', '#2f4f7a', '#e8e4da', '#5a6b4f', '#d9cdb0'];
const SCOOTER_COLORS = ['#d8564c', '#4f86c6', '#e0c45c', '#7fb07a', '#f2f2ef', '#2c2e33', '#c27ab0'];
const HELMETS = ['#f2f2ef', '#2c2e33', '#e0c45c', '#d8564c', '#4f86c6', '#f0a0b0'];

// 公車 (James 2026-12-06: 「公車建模太簡陋、整台藍色」). A Taipei-style low-floor city bus: white body,
// the line's colour as the skirt and stripes (never the whole bus), window panes with pillars,
// a big windscreen, a lit destination sign, two doors on the kerb side (−x is the right-hand side),
// round wheels with hubs, mirrors, bumpers, lamps and the roof air-con. Front is +z.
// Liveries: a hex colour, or 'cat' (彩繪貓咪公車: ears on the roof, paw prints) / 'panda' (貓熊: black ears and eye patches).
const BUS_LIVERIES = ['#3f7fc0', '#3f7fc0', '#5aa86a', '#c8463a', '#e08a2e'];
export function busGeo(livery = '#3f7fc0') {
  const cat = livery === 'cat';
  const panda = livery === 'panda';
  const accent = cat ? '#f0b040' : panda ? '#2a2a2c' : livery;
  const white = '#f4f2ec';
  const roofC = '#e4e2db';
  const glass = '#26343f';
  const dark = '#2e3036';
  const geos = [];
  const tint = (g, color) => {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    geos.push(g);
  };
  const box = (w, h, l, x, y, z, color) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); tint(g, color); };
  // a round thing lying on its side (wheels, hubs), axis along x
  const disc = (r, w, x, y, z, color, seg = 14) => { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); tint(g, color); };
  const L = 21;
  const H = L / 2;
  // body: coloured skirt, white upper, slightly narrower roof cap
  box(4.8, 1.45, L, 0, 1.2, 0, accent);
  box(4.8, 3.3, L - 0.2, 0, 3.55, 0, white);
  box(4.5, 0.35, L - 0.8, 0, 5.35, 0, roofC);
  box(4.84, 0.3, L - 0.3, 0, 2.05, 0, accent); // stripe under the windows
  box(4.84, 0.14, L - 0.4, 0, 4.95, 0, accent); // thin stripe above them
  // side windows: panes with white pillars between, both sides (the doors interrupt the right side)
  const panes = [[-9.1, -6.6], [-6.2, -3.7], [-3.3, -1.3], [1.3, 3.6], [4.0, 6.4], [-0.9, 0.9]];
  for (const side of [1, -1]) {
    for (const [a, b] of panes) {
      if (side < 0 && a === -0.9) continue; // middle door on the kerb side
      box(0.08, 2.0, b - a, side * 2.42, 3.6, (a + b) / 2, glass);
    }
    // the driver's window
    box(0.08, 2.0, 1.4, side * 2.42, 3.6, side > 0 ? 7.6 : 6.95, glass);
  }
  // doors on the kerb side (−x): front by the driver, one in the middle; tall glass with a frame
  for (const [z0, z1] of [[7.8, 9.6], [-1.1, 1.1]]) {
    box(0.1, 4.0, z1 - z0 + 0.2, -2.42, 2.65, (z0 + z1) / 2, '#9aa0a6');
    box(0.12, 3.6, (z1 - z0) / 2 - 0.12, -2.44, 2.75, z0 + (z1 - z0) * 0.25, '#3a4b57');
    box(0.12, 3.6, (z1 - z0) / 2 - 0.12, -2.44, 2.75, z0 + (z1 - z0) * 0.75, '#3a4b57');
  }
  // front: windscreen, destination sign, lamps, bumper, wipers
  box(4.3, 2.7, 0.1, 0, 3.4, H + 0.02, glass);
  box(3.9, 0.6, 0.12, 0, 5.0, H + 0.03, '#17181b');
  box(2.6, 0.26, 0.14, 0, 5.0, H + 0.04, '#ffb43a');
  box(1.0, 0.36, 0.1, 1.65, 1.35, H + 0.04, '#fff6d8');
  box(1.0, 0.36, 0.1, -1.65, 1.35, H + 0.04, '#fff6d8');
  box(0.5, 0.2, 0.1, 1.65, 1.0, H + 0.04, '#f0a030');
  box(0.5, 0.2, 0.1, -1.65, 1.0, H + 0.04, '#f0a030');
  box(4.9, 0.55, 0.35, 0, 0.62, H + 0.08, dark);
  box(1.8, 0.4, 0.06, 0, 0.95, H + 0.1, '#f2f2ee'); // number plate
  box(0.08, 1.2, 0.06, 0.7, 2.6, H + 0.09, dark);
  box(0.08, 1.2, 0.06, -0.7, 2.6, H + 0.09, dark);
  // mirrors on arms
  for (const s of [1, -1]) { box(0.5, 0.12, 0.12, s * 2.6, 4.2, H - 0.3, dark); box(0.25, 0.9, 0.4, s * 2.88, 3.75, H - 0.2, dark); }
  // back: small window, lamps, bumper, engine grille
  box(3.6, 1.4, 0.1, 0, 4.0, -H - 0.02, glass);
  box(0.5, 0.9, 0.1, 1.95, 1.7, -H - 0.03, '#c8322c');
  box(0.5, 0.9, 0.1, -1.95, 1.7, -H - 0.03, '#c8322c');
  box(2.6, 0.9, 0.08, 0, 2.3, -H - 0.03, '#8d9298');
  box(4.9, 0.55, 0.35, 0, 0.62, -H - 0.08, dark);
  // wheels with hubs and dark arches
  for (const z of [6.4, -6.0]) {
    for (const s of [1, -1]) {
      box(0.06, 1.8, 2.5, s * 2.42, 1.0, z, '#1d1e22');
      disc(0.85, 0.6, s * 2.2, 0.85, z, '#222327');
      disc(0.45, 0.08, s * 2.52, 0.85, z, '#b9bcc2', 10);
    }
  }
  // roof: air-con unit and a small route-number box
  box(2.8, 0.45, 5.2, 0, 5.72, -1.5, '#cfd2d4');
  box(2.4, 0.2, 4.6, 0, 6.0, -1.5, '#bfc3c6');
  // the line colour on the roof edge, so a bus seen from above still says which line it is
  for (const s of [1, -1]) box(0.35, 0.08, L - 0.9, s * 2.08, 5.55, 0, accent);
  if (cat) {
    // 彩繪貓咪公車: two ears on the roof front, paw prints along the sides
    for (const s of [1, -1]) {
      const g = new THREE.ConeGeometry(0.75, 1.3, 4); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.5); g.translate(s * 1.4, 6.15, H - 1.6); tint(g, '#f0b040');
      const g2 = new THREE.ConeGeometry(0.4, 0.75, 4); g2.rotateY(Math.PI / 4); g2.scale(1, 1, 0.5); g2.translate(s * 1.4, 6.0, H - 1.3); tint(g2, '#f4a0a8');
    }
    for (const side of [1, -1]) for (const z of [-7.8, -4.9, 2.4, 5.2]) {
      box(0.06, 0.42, 0.5, side * 2.44, 1.2, z, '#7a4a1e');
      for (const dz of [-0.32, 0, 0.32]) box(0.06, 0.18, 0.18, side * 2.44, 1.62, z + dz, '#7a4a1e');
    }
  }
  if (panda) {
    // 貓熊彩繪: round black ears on the roof, black patches round the front lamps
    for (const s of [1, -1]) {
      const g = new THREE.CylinderGeometry(0.75, 0.75, 0.35, 14); g.rotateX(Math.PI / 2); g.translate(s * 1.5, 6.1, H - 1.4); tint(g, '#1d1d1f');
      box(1.4, 0.8, 0.06, s * 1.65, 1.35, H + 0.03, '#1d1d1f');
    }
    box(1.0, 0.36, 0.1, 1.65, 1.35, H + 0.07, '#fff6d8');
    box(1.0, 0.36, 0.1, -1.65, 1.35, H + 0.07, '#fff6d8');
  }
  return mergeGeometries(geos);
}

export function makeVehicle(type, rand, opts = {}) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const tyre = '#232428';
  const glass = '#3d4c59';
  if (type === 'scooter') {
    const body = pick(SCOOTER_COLORS);
    const top = pick(['#5b6f8a', '#a8a39a', '#3d3f45', '#b85a4a', '#e8e4da', '#6f8f6a']);
    const pants = pick(['#3d3f45', '#2f4058', '#6b6258', '#24262b']);
    return {
      // a small step-through scooter, sized like 林慢慢's, with a seated rider (knees forward,
      // feet on the floorboard, hands on the bar)
      geo: boxes([
        [0.9, 0.9, 1.6, 0, 0.95, -0.8, body], [0.75, 0.25, 1.4, 0, 1.5, -0.6, '#2f3036'],
        [0.75, 0.2, 1.3, 0, 0.45, 0.55, body], [0.9, 1.5, 0.3, 0, 1.15, 1.3, body],
        [1.1, 0.18, 0.25, 0, 2.0, 1.25, body], [0.4, 0.3, 0.12, 0, 2.05, 1.42, '#fff7dc'], [0.3, 0.14, 0.08, 0, 1.2, -1.62, '#c8322c'],
        [0.3, 0.8, 0.8, 0, 0.4, 1.25, tyre], [0.3, 0.8, 0.8, 0, 0.4, -1.2, tyre],
        // rider
        [1.0, 0.45, 1.0, 0, 1.85, -0.25, pants],
        [0.35, 0.95, 0.35, 0.28, 1.0, 0.42, pants], [0.35, 0.95, 0.35, -0.28, 1.0, 0.42, pants],
        [1.0, 1.2, 0.7, 0, 2.6, -0.45, top],
        [0.3, 0.3, 1.15, 0.55, 2.4, 0.4, top], [0.3, 0.3, 1.15, -0.55, 2.4, 0.4, top],
        [0.85, 0.85, 0.85, 0, 3.55, -0.35, pick(HELMETS)], [0.6, 0.35, 0.1, 0, 3.45, 0.08, '#2a2b2f'],
      ]),
      len: 3.6, wid: 1.1, speed: 21 + rand() * 6, r: 1.0,
    };
  }
  if (type === 'bus') {
    return { geo: busGeo(opts.livery || pick(BUS_LIVERIES)), len: 21, wid: 4.8, speed: 19 + rand() * 4, r: 2.4 };
  }
  const taxi = type === 'taxi';
  const body = taxi ? '#f2c230' : pick(CAR_COLORS);
  const parts = [
    [4.4, 1.5, 10.2, 0, 1.25, 0, body], [4.0, 1.3, 5.2, 0, 2.6, -0.6, glass], [3.9, 0.25, 4.8, 0, 3.3, -0.6, body],
    [0.6, 1.5, 1.6, 2.0, 0.75, 3.3, tyre], [0.6, 1.5, 1.6, -2.0, 0.75, 3.3, tyre], [0.6, 1.5, 1.6, 2.0, 0.75, -3.3, tyre], [0.6, 1.5, 1.6, -2.0, 0.75, -3.3, tyre],
    [3.4, 0.3, 0.1, 0, 1.6, 5.12, '#fff7dc'], [3.4, 0.3, 0.1, 0, 1.6, -5.12, '#c8322c'],
  ];
  if (taxi) parts.push([1.6, 0.5, 0.8, 0, 3.7, -0.6, '#ffffff']);
  return { geo: boxes(parts), len: 10.2, wid: 4.4, speed: 25 + rand() * 8, r: 2.3 };
}

export function createTraffic(scene, city, { rand = mulberry(42) } = {}) {
  // ---- road graph from shared endpoints ----
  // the drawn viaducts are driven too (James 2026-12-06「我是要真的能上快速道路的意思」): a deck
  // road (r.deckS = samples with s and h) carries traffic at its height; it joins the streets where
  // its ramp comes down, and other decks at its joints or partway along them (mergeOnto below)
  // (not the few pieces in tangled interchanges that still climb too steeply to drive)
  const steep = (r) => r.deckS.some((q, i) => i > 0 && Math.abs(q.h - r.deckS[i - 1].h) > 0.6 * Math.max(0.5, Math.hypot(q.x - r.deckS[i - 1].x, q.z - r.deckS[i - 1].z)));
  const roads = city.roads.filter((r) => (!r.elevated || (r.deckS && !steep(r))) && r.pts.length > 1);
  for (const r of roads) {
    r.cum = [0];
    for (let i = 1; i < r.pts.length; i++) r.cum.push(r.cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    r.len = r.cum[r.cum.length - 1];
  }
  // height along a deck road (from its samples; a street is 0)
  function hAt(r, s) {
    const S = r.deckS;
    if (!S) return 0;
    if (s <= S[0].s) return S[0].h;
    let lo = 0;
    let hi = S.length - 1;
    if (s >= S[hi].s) return S[hi].h;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m].s <= s) lo = m; else hi = m; }
    const t = (s - S[lo].s) / (S[hi].s - S[lo].s || 1);
    return S[lo].h + (S[hi].h - S[lo].h) * t;
  }
  const deckRoads = roads.filter((r) => r.elevated && r.deckS);
  for (const r of roads) r.hEnd = [hAt(r, 0), hAt(r, r.len)];
  // deck pieces by area, for merging and spawning
  const DG = 60;
  const deckCells = new Map();
  for (const r of deckRoads) {
    const S = r.deckS;
    for (let i = 0; i < S.length - 1; i++) {
      const a = S[i];
      const b = S[i + 1];
      const sg = { road: r, a, b };
      for (let gx = Math.floor(Math.min(a.x, b.x) / DG); gx <= Math.floor(Math.max(a.x, b.x) / DG); gx++)
        for (let gz = Math.floor(Math.min(a.z, b.z) / DG); gz <= Math.floor(Math.max(a.z, b.z) / DG); gz++) {
          const k = gx + ',' + gz;
          if (!deckCells.has(k)) deckCells.set(k, []);
          deckCells.get(k).push(sg);
        }
    }
  }
  function decksNear(x0, z0, x1, z1) {
    const out = new Set();
    for (let gx = Math.floor(x0 / DG); gx <= Math.floor(x1 / DG); gx++)
      for (let gz = Math.floor(z0 / DG); gz <= Math.floor(z1 / DG); gz++) for (const sg of deckCells.get(gx + ',' + gz) || []) out.add(sg);
    return [...out];
  }
  const nodes = new Map(); // "x,z" rounded -> [{road, end}]
  const nkey = (p) => Math.round(p[0] / 2) + ',' + Math.round(p[1] / 2);
  for (const r of roads) {
    for (const end of [0, 1]) {
      const p = end ? r.pts[r.pts.length - 1] : r.pts[0];
      const k = nkey(p);
      if (!nodes.has(k)) nodes.set(k, { links: [], x: p[0], z: p[1] });
      nodes.get(k).links.push({ road: r, end });
    }
  }
  for (const r of roads) r.node = [nodes.get(nkey(r.pts[0])), nodes.get(nkey(r.pts[r.pts.length - 1]))];
  // traffic lights: one controller per junction, an approach per way in (signals.js; James
  // 2026-12-13「紅綠燈分配混亂」, 2026-12-14 poles in the middle of the crossing)
  const lit = buildJunctions(nodes, roads, city, rand);

  // ---- vehicles ----
  const group = new THREE.Group();
  scene.add(group);
  const vehicles = [];

  function pointAt(r, s) {
    let i = 1;
    while (i < r.cum.length - 1 && r.cum[i] < s) i++;
    const a = r.pts[i - 1];
    const b = r.pts[i];
    const L = r.cum[i] - r.cum[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (s - r.cum[i - 1]) / L));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / L, (b[1] - a[1]) / L];
  }

  function laneOffset(v) {
    const r = v.road;
    const perDir = r.oneway ? r.lanes : Math.max(1, r.lanes / 2);
    const k = Math.min(v.laneIdx, perDir - 1);
    let off = r.oneway ? -r.half + LANE * (k + 0.5) : LANE * (k + 0.5);
    if (v.type === 'scooter') off = r.oneway ? r.half - 1.4 : r.half - 1.4; // scooters keep to the kerb side
    // (a deck is a little narrower than the street it carries: the lanes close up inside its parapets)
    if (r.deckS) off *= Math.min(1, (r.deckW - 1.6) / Math.max(1, r.half));
    return off + (v.aside || 0);
  }

  function place(v) {
    const r = v.road;
    const s = v.dir > 0 ? v.s : r.len - v.s;
    const [x, z, ux0, uz0] = pointAt(r, s);
    const ux = ux0 * v.dir;
    const uz = uz0 * v.dir;
    const off = laneOffset(v);
    // (−uz, ux) is the right-hand side of travel (x east, z south): Taiwan drives on the right
    v.x = x - uz * off;
    v.z = z + ux * off;
    const h = Math.atan2(ux, uz);
    let d = h - v.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    v.heading += d * Math.min(1, v.firstPlace ? 1 : 0.25);
    v.firstPlace = false;
    v.ux = Math.sin(v.heading);
    v.uz = Math.cos(v.heading);
    // up on a deck: its height, and the nose tipped up or down with the slope (eased, so a ramp's
    // curve reads smoothly)
    const y = r.deckS ? hAt(r, v.dir > 0 ? v.s : r.len - v.s) : 0;
    let pitch = 0;
    if (r.deckS) {
      const s1 = v.dir > 0 ? v.s : r.len - v.s;
      pitch = -Math.atan(((hAt(r, s1 + 2) - hAt(r, s1 - 2)) / 4) * v.dir);
    }
    v.pitch = (v.pitch || 0) + (pitch - (v.pitch || 0)) * (v.firstPlace0 ? 1 : 0.2);
    v.firstPlace0 = false;
    v.y = y;
    v.mesh.position.set(v.x, y, v.z);
    v.mesh.rotation.order = 'YXZ';
    v.mesh.rotation.y = v.heading;
    v.mesh.rotation.x = v.pitch;
    v.min.y = y;
    v.max.y = y + v.tall;
    // footprint for collisions
    const hl = v.len / 2;
    const hw = v.wid / 2;
    const c = (a, b) => [v.x + v.ux * a + v.uz * b, v.z + v.uz * a - v.ux * b];
    v.poly = [c(hl, hw), c(hl, -hw), c(-hl, -hw), c(-hl, hw)];
    v.min.x = Math.min(...v.poly.map((p) => p[0]));
    v.max.x = Math.max(...v.poly.map((p) => p[0]));
    v.min.z = Math.min(...v.poly.map((p) => p[1]));
    v.max.z = Math.max(...v.poly.map((p) => p[1]));
  }

  function spawn(px, pz) {
    const segs = city.segGrid.query(px - SPAWN_MAX, pz - SPAWN_MAX, px + SPAWN_MAX, pz + SPAWN_MAX);
    const dsegs = deckRoads.length ? decksNear(px - SPAWN_MAX, pz - SPAWN_MAX, px + SPAWN_MAX, pz + SPAWN_MAX) : [];
    for (let tries = 0; tries < 12 && (segs.length || dsegs.length); tries++) {
      let sg;
      // (a viaduct nearby gets its share of the cars: about one in four)
      if (dsegs.length && (rand() < 0.25 || !segs.length)) {
        const d = dsegs[Math.floor(rand() * dsegs.length)];
        sg = { road: d.road, ax: d.a.x, az: d.a.z, bx: d.b.x, bz: d.b.z, s0: d.a.s };
      } else sg = segs[Math.floor(rand() * segs.length)];
      const r = sg.road;
      if (!r.cum || !r.hEnd) continue;
      // (not in the middle of a junction)
      if (r.jBox?.lit) continue;
      const t = rand();
      const x = sg.ax + (sg.bx - sg.ax) * t;
      const z = sg.az + (sg.bz - sg.az) * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < SPAWN_MIN || d > SPAWN_MAX) continue;
      const roll = rand();
      // (no scooters on the expressway, as in Taiwan)
      const type = r.deckS ? (roll < 0.2 ? 'taxi' : roll < 0.28 && r.lanes >= 4 ? 'bus' : 'car') : roll < 0.45 ? 'scooter' : roll < 0.55 ? 'taxi' : roll < 0.6 && r.lanes >= 4 ? 'bus' : 'car';
      const m = makeVehicle(type, rand);
      const mesh = new THREE.Mesh(m.geo, vmat);
      mesh.castShadow = true;
      group.add(mesh);
      const dir = r.oneway ? 1 : rand() < 0.5 ? 1 : -1;
      const along = (sg.s0 != null ? sg.s0 : r.cum[sg.i]) + Math.hypot(x - sg.ax, z - sg.az);
      const v = {
        type, mesh, road: r, dir, s: dir > 0 ? along : r.len - along, speed: m.speed * 0.6, vmax: m.speed,
        len: m.len, wid: m.wid, r: m.r, laneIdx: Math.floor(rand() * 2), heading: 0, firstPlace: true,
        min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 3, z: 0 }, enabled: true, honk: 0, saidCat: false, angry: 0, firstPlace0: true,
      };
      v.tall = type === 'bus' ? 5.5 : 3.4;
      place(v);
      // don't drop it on top of another vehicle
      if (vehicles.some((o) => Math.hypot(o.x - v.x, o.z - v.z) < 14 && Math.abs((o.y || 0) - v.y) < 4)) {
        group.remove(mesh);
        m.geo.dispose();
        continue;
      }
      vehicles.push(v);
      return v;
    }
    return null;
  }

  function despawn(i) {
    const v = vehicles[i];
    group.remove(v.mesh);
    v.mesh.geometry.dispose();
    vehicles.splice(i, 1);
  }

  // the ways on from the end of road r (travelling dir), best (roughly straight on) first
  function waysOn(r, dir, heading, type) {
    const node = r.node[dir > 0 ? 1 : 0];
    if (!node) return [];
    const hHere = r.hEnd[dir > 0 ? 1 : 0];
    const options = node.links.filter((l) => l.road !== r && l.road.cum && !(l.road.oneway && l.end === 1) && Math.abs(l.road.hEnd[l.end] - hHere) < 1.5 && !(type === 'scooter' && l.road.deckS));
    const score = (l) => {
      const q = l.road;
      const p0 = l.end ? q.pts[q.pts.length - 1] : q.pts[0];
      const p1 = l.end ? q.pts[q.pts.length - 2] : q.pts[1];
      const a = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
      return Math.cos(a - heading) + rand() * 1.2;
    };
    const sc = new Map(options.map((l) => [l, score(l)]));
    return options.sort((a, b) => sc.get(b) - sc.get(a));
  }
  const endHeading = (r, dir) => {
    const n = r.pts.length;
    const [a, b] = dir > 0 ? [r.pts[n - 2], r.pts[n - 1]] : [r.pts[1], r.pts[0]];
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  };
  // the way through a junction, picked before reaching it (so a car can see whether its way out
  // is backed up before it drives in): roads up to and including the first one out of the box
  function planThrough(v) {
    const J = v.road.appr?.[v.dir > 0 ? 1 : 0]?.J;
    if (!J) return null;
    const path = [];
    let r = v.road;
    let dir = v.dir;
    for (let k = 0; k < 6; k++) {
      const opts = waysOn(r, dir, endHeading(r, dir), v.type);
      if (!opts.length) return null;
      const l = opts[0];
      r = l.road;
      dir = l.end === 0 ? 1 : -1;
      path.push({ road: r, dir });
      if (r.jBox !== J) return path;
    }
    return null;
  }

  function nextRoad(v) {
    const node = v.road.node[v.dir > 0 ? 1 : 0];
    if (v.plan === false) v.plan = null;
    if (!node) return false;
    // (the way through the junction chosen on the way up to it)
    if (v.plan?.length) {
      const step = v.plan.shift();
      if (!v.plan.length) v.plan = null;
      if (node.links.some((l) => l.road === step.road)) {
        v.road = step.road;
        v.dir = step.dir;
        v.s = 0;
        return true;
      }
      v.plan = null;
    }
    const hHere = v.road.hEnd[v.dir > 0 ? 1 : 0];
    const options = waysOn(v.road, v.dir, v.heading, v.type);
    if (!options.length) {
      if (mergeOnto(v, hHere)) return true;
      if (v.road.oneway) return false;
      v.dir = -v.dir; // dead end: turn around
      v.s = 0;
      return true;
    }
    const l = options[0];
    v.road = l.road;
    v.dir = l.end === 0 ? 1 : -1;
    v.s = 0;
    return true;
  }

  // a deck road whose end has no road ending at the same spot (a slip road meeting the viaduct
  // partway, a ramp foot in the middle of a street): carry on along whatever passes there, at the
  // same height, going the way the vehicle faces
  function mergeOnto(v, h) {
    const r0 = v.road;
    if (!deckRoads.length) return false;
    const p = r0.pts[v.dir > 0 ? r0.pts.length - 1 : 0];
    const x = p[0];
    const z = p[1];
    const cand = [];
    for (const d of decksNear(x - 8, z - 8, x + 8, z + 8)) cand.push({ road: d.road, ax: d.a.x, az: d.a.z, bx: d.b.x, bz: d.b.z, s0: d.a.s, ha: d.a.h, hb: d.b.h });
    // (onto a street only from a deck's ramp foot)
    if (r0.deckS && h < 1.5) for (const sg of city.segGrid.query(x - 6, z - 6, x + 6, z + 6)) if (sg.road.cum) cand.push({ road: sg.road, ax: sg.ax, az: sg.az, bx: sg.bx, bz: sg.bz, s0: sg.road.cum[sg.i], ha: 0, hb: 0 });
    let best = null;
    let bs = -Infinity;
    for (const c of cand) {
      if (c.road === r0 || (v.type === 'scooter' && c.road.deckS)) continue;
      const L = Math.hypot(c.bx - c.ax, c.bz - c.az);
      if (L < 0.01) continue;
      const ux = (c.bx - c.ax) / L;
      const uz = (c.bz - c.az) / L;
      const t = Math.max(0, Math.min(L, (x - c.ax) * ux + (z - c.az) * uz));
      const d = Math.hypot(c.ax + ux * t - x, c.az + uz * t - z);
      if (d > Math.max(4, (c.road.deckW || c.road.half) + 1)) continue;
      const hc = c.ha + (c.hb - c.ha) * (t / L);
      if (Math.abs(hc - h) > 1.5) continue;
      const al = ux * v.ux + uz * v.uz;
      if (Math.abs(al) < 0.45) continue;
      const dir = al > 0 ? 1 : -1;
      if (c.road.oneway && dir < 0) continue;
      const along = c.s0 + t;
      const left = dir > 0 ? c.road.len - along : along;
      if (left < 6) continue;
      const sc = Math.abs(al) - d * 0.05;
      if (sc > bs) { bs = sc; best = { road: c.road, dir, s: dir > 0 ? along : c.road.len - along }; }
    }
    if (!best) return false;
    v.road = best.road;
    v.dir = best.dir;
    v.s = best.s;
    v.merged = true;
    return true;
  }

  // how far over to the kerb a vehicle can pull (on its own side)
  const kerbAside = (v) => Math.max(0, v.road.half + 1.6 - v.wid / 2 - laneOffset({ ...v, aside: 0 }));

  // the cat's self-driving car is boxed in (James 2026-12-04: stuck nose to nose with oncoming
  // traffic, going nowhere). Whoever is in front of it gets out of the way: oncoming drivers back
  // off and tuck in to the kerb (level 2: they turn round and drive off), anyone going our way
  // pulls over and stops for a moment.
  function makeWay(x, z, heading, level = 1) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    let n = 0;
    for (const v of vehicles) {
      const dx = v.x - x;
      const dz = v.z - z;
      const ahead = dx * fx + dz * fz;
      const side = Math.abs(dx * fz - dz * fx);
      if (ahead < -4 || ahead > 45 || side > 10) continue;
      const dot = (v.ux || 0) * fx + (v.uz || 0) * fz;
      v.angry = 0; // no time to glare
      v.jam = 0;
      if (dot < -0.3) {
        if (level >= 2 && !v.road.oneway) {
          // turn round: now it is going our way, ahead of us, and drives off
          v.dir = -v.dir;
          v.s = Math.max(0, v.road.len - v.s);
          v.plan = null;
          v.speed = 0;
          v.backT = 0;
          v.aside = 0;
          place(v);
        } else v.backT = 3;
      } else v.giveWay = 4;
      n++;
    }
    return n;
  }

  const hooks = { onHonk: null, onSeeDriver: null };
  let clock = 0;
  let thin = 0;
  let dayMin = () => null;

  // obstacles the vehicles respect: the cat on foot, the cat's car
  function update(dt, player) {
    clock += dt;
    const px = player.x;
    const pz = player.z;
    // keep a crowd around the player
    for (let i = vehicles.length - 1; i >= 0; i--) {
      if (Math.hypot(vehicles[i].x - px, vehicles[i].z - pz) > DESPAWN) despawn(i);
    }
    // how busy the streets are (James 2026-12-04): rush hours 07–09 and 17–19 keep the full
    // crowd; the rest of the day runs at half of it. Extra cars leave only when well out of view.
    const m = dayMin();
    const rush = m == null || (m >= 420 && m < 540) || (m >= 1020 && m < 1140);
    const want = rush ? COUNT : Math.round(COUNT / 2);
    if (vehicles.length > want) {
      thin -= dt;
      if (thin <= 0) {
        thin = 0.6;
        let far = -1;
        let fd = SPAWN_MIN;
        for (let i = 0; i < vehicles.length; i++) {
          const v = vehicles[i];
          if (v.jamCar || v.parked) continue;
          const d = Math.hypot(v.x - px, v.z - pz);
          if (d > fd) { fd = d; far = i; }
        }
        if (far >= 0) despawn(far);
      }
    }
    let guard = 0;
    while (vehicles.length < want && guard++ < 4) spawn(px, pz);

    // the cat's self-driving car coming up behind: pull over to the kerb and let it by (like for
    // an ambulance; James 2026-12-04: the commute kept getting stuck behind slow cars)
    const y = player.yieldTo;
    for (const v of vehicles) {
      let want = 0;
      if (y && v.type !== 'bus') {
        const fx = Math.sin(y.heading);
        const fz = Math.cos(y.heading);
        const dx = v.x - y.x;
        const dz = v.z - y.z;
        const ahead = dx * fx + dz * fz;
        const side = Math.abs(dx * fz - dz * fx);
        const same = (v.ux || 0) * fx + (v.uz || 0) * fz > 0.5;
        if (same && ahead > -2 && ahead < 55 && side < 7) want = kerbAside(v);
      }
      // told to make way (backing off, or stopped at the kerb): tuck right in
      if (v.backT > 0 || v.giveWay > 0) want = kerbAside(v);
      v.aside = (v.aside || 0) + (want - (v.aside || 0)) * Math.min(1, dt * 2.2);
    }
    // the lights: a junction stays all red while anything is still moving through its box
    for (const J of lit) J.busy = 0;
    for (const v of vehicles) {
      // in the box: on a piece inside it, past an approach's stop line, or not yet clear of it on
      // the way out (stopped there too: a junction doesn't turn green for the other way over
      // someone stuck in the middle)
      const r = v.road;
      const fwd = v.dir > 0 ? 1 : 0;
      if (r.jBox?.lit) { r.jBox.busy++; continue; }
      const ap = r.appr?.[fwd];
      if (ap && r.len - v.s - ap.stopD < -0.5 + v.len / 2) { ap.J.busy++; continue; }
      const n0 = r.node?.[1 - fwd]?.junction;
      if (n0?.lit && v.s - v.len / 2 < (r.boxD?.[1 - fwd] || 0)) n0.busy++;
    }
    stepSignals(lit, dt);
    for (const v of vehicles) {
      const r = v.road;
      // backing off out of the self-driving car's way (unless someone is right behind)
      if (v.backT > 0) {
        v.held = '';
        v.queued = false;
        v.backT -= dt;
        v.speed = 0;
        const behind = vehicles.some((o) => o !== v && Math.hypot(o.x - v.x + v.ux * 6, o.z - v.z + v.uz * 6) < (o.len + v.len) / 2);
        if (!behind) v.s = Math.max(0, v.s - 6 * dt);
        place(v);
        continue;
      }
      if (v.giveWay > 0) v.giveWay -= dt;
      // ---- target speed ----
      let target = v.vmax * (r.kind === 'tertiary' || r.kind === 'local' ? 0.8 : 1);
      v.why = '';
      const left = r.len - v.s;
      // traffic light at the end of this road: stop at the line on red (and on yellow if there is
      // room to); on green, don't drive into the box when the way out is backed up; for the cat's
      // self-driving car crossing, wait at the line like for an ambulance (James 2026-12-13, A)
      const ap = r.appr?.[v.dir > 0 ? 1 : 0];
      v.held = '';
      if (ap) {
        const toLine = left - ap.stopD - v.len / 2; // (from the vehicle's nose)
        if (toLine > -0.5 && toLine < 45) {
          const st = signalOf(ap);
          let hold = st === 2 || (st === 1 && toLine > v.speed * 0.9 + 3);
          if (!hold && v.plan == null) v.plan = planThrough(v) || false; // (false: no way through found, don't retry every frame)
          // (held for the box 10 s: go anyway for a few seconds, so a gridlock can't last)
          if ((v.boxT || 0) >= 10) { v.boxT = 0; v.boxGo = 4; }
          if (v.boxGo > 0) v.boxGo -= dt;
          if (!hold && v.plan && !(v.boxGo > 0)) {
            // (someone stopped just past the box on our way out: wait here)
            const out = v.plan[v.plan.length - 1];
            const bd = out.road.boxD?.[out.dir > 0 ? 0 : 1] || 0;
            for (const o of vehicles) {
              if (o === v || o.road !== out.road || o.dir !== out.dir || o.speed > 1.5) continue;
              if (o.s < bd + v.len + o.len / 2 + 3) { hold = true; v.held = 'box'; break; }
            }
          }
          const y = player.yieldTo;
          if (!hold && y && Math.abs((y.y || 0) - (v.y || 0)) < 3 && toLine > v.speed * 0.6 - 0.3 && Math.hypot(y.x - ap.J.x, y.z - ap.J.z) < ap.J.radius + 50) {
            const yx = Math.sin(y.heading);
            const yz = Math.cos(y.heading);
            // (coming this way: ahead of it, and on its line, not a junction on a parallel street)
            const toward = (ap.J.x - y.x) * yx + (ap.J.z - y.z) * yz > -ap.J.radius && Math.abs((ap.J.x - y.x) * yz - (ap.J.z - y.z) * yx) < ap.J.radius + 8;
            if (toward && ap.ux * yx + ap.uz * yz < 0.7) { hold = true; v.held = 'yield'; }
          }
          if (hold) {
            if (!v.held) v.held = 'light';
            target = Math.min(target, Math.max(0, toLine * 1.2));
            v.why = v.held;
          }
        }
      }
      v.boxT = v.held === 'box' ? (v.boxT || 0) + dt : 0;
      // something in front: another vehicle, the cat, the cat's car. Only traffic going the same
      // way counts as "the car in front"; anything else only if it is right in the way. If a car
      // has been held up by other traffic for a while (two cars nosing into the same junction),
      // it squeezes past instead of waiting forever.
      let blocked = Infinity;
      let byTraffic = false;
      let blocker = null;
      if (!(v.squeeze > 0)) {
        for (const o of vehicles) {
          if (o === v || Math.abs((o.y || 0) - (v.y || 0)) > 3) continue;
          const dx = o.x - v.x;
          const dz = o.z - v.z;
          const ahead = dx * v.ux + dz * v.uz;
          if (ahead <= 0 || ahead > 40) continue;
          const lat = Math.abs(dx * v.uz - dz * v.ux);
          if (lat >= (v.wid + o.wid) / 2 + 0.4) continue;
          const same = o.ux * v.ux + o.uz * v.uz > 0.5;
          if (!same && ahead > (v.len + o.len) / 2 + 4) continue;
          const gap = ahead - (v.len + o.len) / 2;
          if (gap < blocked) { blocked = gap; byTraffic = true; blocker = o; }
        }
      }
      let byCar = false;
      for (const ob of player.obstacles) {
        // the cat's car only blocks the lane it is in; when squeezing past, ignore it
        // (never while the cat's car is self-driving: two cars nose to nose then just drive into
        // each other; the oncoming one backs off instead, below)
        if (ob.kind === 'car' && v.squeeze > 0 && !player.yieldTo) continue;
        if (Math.abs((ob.y || 0) - (v.y || 0)) > 3) continue; // (up on a deck / under it)
        const dx = ob.x - v.x;
        const dz = ob.z - v.z;
        const ahead = dx * v.ux + dz * v.uz;
        if (ahead <= 0 || ahead > 34) continue;
        const lat = Math.abs(dx * v.uz - dz * v.ux);
        if (lat < v.wid / 2 + ob.r + 0.6) {
          const gap = ahead - v.len / 2 - ob.r;
          if (gap < blocked) { blocked = gap; byTraffic = false; byCar = ob.kind === 'car'; blocker = null; }
          if (gap < 14 && v.honk <= 0 && ob.kind === 'cat') {
            v.honk = 6 + rand() * 6;
            hooks.onHonk?.(v);
          }
        }
      }
      if (blocked < Infinity) {
        const t2 = Math.max(0, (blocked - 3) * 1.4);
        if (t2 < target) { target = t2; v.why = byTraffic ? 'traffic' : 'obstacle'; }
      }
      // queued at a light (behind someone waiting at the line, or behind someone queued): that's
      // not being stuck, so no squeezing through the queue (unless it goes on for ages)
      const queued = !!v.held || (byTraffic && blocker && !!(blocker.held || blocker.queued));
      v.queueT = queued ? (v.queueT || 0) + dt : 0;
      v.queued = queued && v.queueT < 45;
      // deadlock breaker
      if (v.queued) v.stuck = 0;
      else if ((byTraffic || byCar) && v.speed < 0.6 && target < 0.6) v.stuck = (v.stuck || 0) + dt;
      else v.stuck = Math.max(0, (v.stuck || 0) - dt * 2);
      if (v.stuck > 2.5) {
        v.stuck = 0;
        // nose to nose with the cat's self-driving car: back off and let it through
        if (byCar && player.yieldTo && v.ux * Math.sin(player.yieldTo.heading) + v.uz * Math.cos(player.yieldTo.heading) < -0.3) v.backT = 2.5;
        else v.squeeze = 2.5;
      }
      if (v.giveWay > 0) { target = 0; v.why = 'giveWay'; }
      if (v.squeeze > 0) v.squeeze -= dt;
      v.honk -= dt;
      if (v.angry > 0) { v.angry -= dt; target = 0; v.why = 'angry'; } // stopped, glaring
      if (v.angryCool > 0) v.angryCool -= dt;
      if (v.jam > 0) { v.jam -= dt; target = Math.min(target, 6); } // crawling in a jam
      const rate = target < v.speed ? 6 : 2.4;
      v.speed += (target - v.speed) * (1 - Math.exp(-dt * rate));
      if (v.speed < 0.05) v.speed = 0;

      // ---- move ----
      v.s += v.speed * dt;
      if (v.s > r.len) {
        const over = v.s - r.len;
        v.merged = false;
        if (!nextRoad(v)) { v.dead = true; continue; }
        v.s = Math.min((v.merged ? v.s : 0) + over, v.road.len);
      }
      place(v);
      // drivers notice a cat driving next to them
      if (player.driving && !v.saidCat && Math.hypot(player.x - v.x, player.z - v.z) < 16 && rand() < dt * 0.6) {
        v.saidCat = true;
        hooks.onSeeDriver?.(v);
      }
    }
    for (let i = vehicles.length - 1; i >= 0; i--) if (vehicles[i].dead) despawn(i);
  }

  // vehicles near a point, as solids for the cat's and the car's collision
  function near(x, z, r, out = []) {
    out.length = 0;
    for (const v of vehicles) if (Math.abs(v.x - x) < r + v.len && Math.abs(v.z - z) < r + v.len) out.push(v);
    return out;
  }

  // nearby traffic lights, for drawing: every approach of each lit junction within r
  function signalsNear(x, z, r, out = []) {
    out.length = 0;
    for (const J of lit) {
      if (Math.abs(J.x - x) > r || Math.abs(J.z - z) > r) continue;
      for (const G of J.groups) for (const a of G.appr) out.push(a);
    }
    return out;
  }

  // a traffic jam: a queue of slow cars on the street ahead of (x, z), going the same way
  function spawnJam(x, z, heading, count = 6) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const ax = x + fx * 70;
    const az = z + fz * 70;
    let best = null;
    let bd = Infinity;
    for (const sg of city.segGrid.query(ax - 40, az - 40, ax + 40, az + 40)) {
      if (!sg.road.cum || sg.road.elevated) continue;
      const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az) || 1;
      const al = ((sg.bx - sg.ax) * fx + (sg.bz - sg.az) * fz) / L;
      if (Math.abs(al) < 0.75) continue;
      const d = Math.hypot((sg.ax + sg.bx) / 2 - ax, (sg.az + sg.bz) / 2 - az);
      if (d < bd) { bd = d; best = { sg, dir: al > 0 ? 1 : -1 }; }
    }
    if (!best) return 0;
    const { sg, dir } = best;
    const r = sg.road;
    if (r.oneway && dir < 0) return 0;
    let n = 0;
    for (let k = 0; k < count; k++) {
      const along = Math.min(r.len - 1, Math.max(1, r.cum[sg.i] + (dir > 0 ? k * 13 : -k * 13)));
      const type = rand() < 0.4 ? 'scooter' : 'car';
      const m = makeVehicle(type, rand);
      const mesh = new THREE.Mesh(m.geo, vmat);
      mesh.castShadow = true;
      group.add(mesh);
      const v = {
        type, mesh, road: r, dir, s: dir > 0 ? along : r.len - along, speed: 1, vmax: m.speed,
        len: m.len, wid: m.wid, r: m.r, laneIdx: k % 2, heading: 0, firstPlace: true,
        min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 3.4, z: 0 }, enabled: true, honk: 0, saidCat: true, angry: 0, jam: 12, tall: 3.4, firstPlace0: true,
      };
      place(v);
      vehicles.push(v);
      n++;
    }
    return n;
  }

  // the cat's car ran into this one
  function bump(v) {
    // a short angry stop, then they drive on (and don't stop again for the same bump)
    if (v.angry > 0 || v.angryCool > 0) return false;
    v.angry = 1.4;
    v.angryCool = 10;
    v.speed = 0;
    return true;
  }

  return { update, near, vehicles, hooks, bump, spawnJam, makeWay, signalsNear, signalOf, junctions: lit, setClock: (f) => { dayMin = f; }, get clock() { return clock; } };
}
