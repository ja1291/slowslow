import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '../parts.js';
import { pointInPoly } from './collide.js';
import CAMPUS from '../data/campus.json';

// 東吳大學外雙溪校區 (James 2026-12-04), from OpenStreetMap: every building outline where it really
// stands (寵惠堂, 綜合大樓, 第一 / 第二教研大樓, 安素堂, 哲生樓, 中正圖書館, the dorms…),
// the campus paths and steps, the courts, ponds and 外雙溪 alongside, trees, and the hill
// (文間山) behind. Buildings are shrunk to the map scale (like the rest of the city) but get toy
// heights so they read as buildings next to the cat. Called from createCity, which provides its
// helpers; createCity keeps its generic filler buildings out of CAMPUS_RECT.

const GEO = 0.4;
// the campus proper (metres): 外雙溪 below, the hill above
const CORE_M = { x0: 7470, x1: 7960, z0: -7190, z1: -6890 };
export const CAMPUS_RECT = { x0: CORE_M.x0 * GEO - 12, x1: CORE_M.x1 * GEO + 12, z0: CORE_M.z0 * GEO - 12, z1: CORE_M.z1 * GEO + 12 };
export const inCampus = (x, z, m = 0) => x > CAMPUS_RECT.x0 - m && x < CAMPUS_RECT.x1 + m && z > CAMPUS_RECT.z0 - m && z < CAMPUS_RECT.z1 + m;

const g = (p) => [p[0] * GEO, p[1] * GEO];
const centroid = (poly) => [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
const inCore = ([x, z]) => x > CORE_M.x0 && x < CORE_M.x1 && z > CORE_M.z0 && z < CORE_M.z1;

// what the cat thinks walking past (by OSM name)
const LINES = {
  寵惠堂: '寵惠堂。開會的時候都在這裡打瞌睡。',
  綜合大樓: '綜合大樓，三樓是體育館，五樓可以走到圖書館。',
  第一教學研究大樓: '第一教研大樓，普仁堂在一樓。',
  第二教研大樓: '第二教研大樓。',
  安素堂: '安素堂，紅磚的老教堂。',
  愛徒樓: '愛徒樓，我上班的地方，健諮中心在這裡。',
  錢穆故居: '錢穆故居，院子裡好安靜。',
  戴蓀堂: '戴蓀堂，語言教學中心在一樓。',
  哲生樓: '哲生樓。',
  中正圖書館: '中正圖書館，冷氣很強，適合睡午覺。',
  超庸館: '超庸館。',
  松勁樓: '松勁樓，男生宿舍，好吵。',
  榕華樓: '榕華樓，女生宿舍。',
  柚芳樓: '柚芳樓，女生宿舍。',
  楓雅樓: '楓雅樓，女生宿舍。',
  東桂學廬: '東桂學廬。',
  東荊學廬: '東荊學廬。',
  '雷德樓（教師研究大樓）': '教師研究大樓，老師們的研究室。',
  教師研究二樓: '教師研究二樓。',
  心理學系: '心理系。他們好像在研究我。',
  文舍: '文舍。',
};
// colours: the old red-brick halls, cream-walled newer blocks, the dorms
const BRICK = new Set(['寵惠堂', '安素堂', '戴蓀堂', '哲生樓', '超庸館', '愛徒樓', '錢穆故居', '心理學系']);
const DORM = /樓$|學廬$|宿舍/;

export function buildCampus({ root, addSolid, label, flatPoly, ribbon, roadAt, zones, scene }) {
  const mats = {
    grass: new THREE.MeshLambertMaterial({ color: '#9fc07a' }),
    path: new THREE.MeshLambertMaterial({ color: '#ddd5c4' }),
    steps: new THREE.MeshLambertMaterial({ color: '#c9bfab' }),
    court: new THREE.MeshLambertMaterial({ color: '#c9714f' }),
    tennis: new THREE.MeshLambertMaterial({ color: '#5f8f6a' }),
    line: new THREE.MeshBasicMaterial({ color: '#f4f1ea' }),
    water: new THREE.MeshLambertMaterial({ color: '#7fb3c9' }),
    brick: toon('#b86f55'), brickDark: toon('#8f4f3e'), cream: toon('#ece4d4'), creamTop: toon('#d9cfbd'),
    dorm: toon('#e6d8c2'), dormTop: toon('#b9a184'), glass: toon('#7d97a6'), roofGrey: toon('#8d8f93'),
    leaf: toon('#6f9a55'), leafDark: toon('#5b8447'), trunk: toon('#7a5a3f'), hill: toon('#7fa266'), hillDark: toon('#6a8f56'),
  };
  const group = new THREE.Group();
  root.add(group);

  // ---- ground: grass over the whole campus, then paths and steps on it ----
  const R = CAMPUS_RECT;
  const ground = flatPoly([[R.x0, R.z0], [R.x1, R.z0], [R.x1, R.z1], [R.x0, R.z1]], 0.009, mats.grass);
  group.add(ground);
  const pathGeos = [];
  const stepGeos = [];
  for (const p of CAMPUS.paths) {
    if (!['footway', 'service', 'path', 'steps', 'pedestrian', 'cycleway', 'unclassified'].includes(p.k)) continue;
    const pts = p.p.map(g).filter(([x, z]) => inCampus(x, z, 30));
    if (pts.length < 2) continue;
    const half = p.k === 'service' || p.k === 'unclassified' ? 2.4 : p.k === 'steps' ? 1.4 : 1.3;
    (p.k === 'steps' ? stepGeos : pathGeos).push(ribbon(pts, half, p.k === 'steps' ? 0.016 : 0.014));
  }
  if (pathGeos.length) group.add(new THREE.Mesh(mergeGeometries(pathGeos), mats.path));
  // the public roads round it (臨溪路, 至善路…) where the city network doesn't already have them
  const roadGeos = [];
  for (const p of CAMPUS.paths) {
    if (!['secondary', 'tertiary', 'residential', 'secondary_link'].includes(p.k)) continue;
    const pts = p.p.map(g).filter(([x, z]) => inCampus(x, z, 200));
    if (pts.length < 2) continue;
    roadGeos.push(ribbon(pts, p.k === 'residential' ? 3.2 : 4.6, 0.011));
  }
  if (roadGeos.length) group.add(new THREE.Mesh(mergeGeometries(roadGeos), new THREE.MeshLambertMaterial({ color: '#76777a' })));
  if (stepGeos.length) group.add(new THREE.Mesh(mergeGeometries(stepGeos), mats.steps));

  // ---- courts ----
  for (const c of CAMPUS.grounds) {
    if (c.k !== 'pitch') continue;
    const poly = c.p.map(g);
    if (!inCampus(...centroid(poly), 40)) continue;
    const court = flatPoly(poly, 0.02, c.sp === 'tennis' ? mats.tennis : mats.court);
    group.add(court);
    const edge = ribbon([...poly, poly[0]], 0.12, 0.024);
    group.add(new THREE.Mesh(edge, mats.line));
  }

  // ---- water: 外雙溪 along the bottom of the campus, the ponds ----
  const waterGeos = [];
  for (const w of CAMPUS.water) {
    const pts = w.p.map(g);
    if (w.k === 'area') {
      if (!inCampus(...centroid(pts), 300)) continue;
      group.add(flatPoly(pts, 0.018, mats.water));
    } else if (w.k === 'river' || w.k === 'stream') {
      const near = pts.filter(([x, z]) => inCampus(x, z, 260));
      if (near.length < 2) continue;
      waterGeos.push(ribbon(near, w.k === 'river' ? 6 : 1.2, 0.017));
    }
  }
  if (waterGeos.length) group.add(new THREE.Mesh(mergeGeometries(waterGeos), mats.water));

  // ---- buildings ----
  const buildings = [];
  const shapeOf = (poly) => new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  let into = group;
  const extrude = (poly, h, y, mat) => {
    const geo = new THREE.ExtrudeGeometry(shapeOf(poly), { depth: h, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = true;
    m.receiveShadow = true;
    into.add(m);
    return m;
  };
  for (const b of CAMPUS.buildings) {
    if (!inCore(centroid(b.p))) continue;
    let poly = b.p.map(g);
    if (poly.length > 3 && poly[0][0] === poly[poly.length - 1][0] && poly[0][1] === poly[poly.length - 1][1]) poly = poly.slice(0, -1);
    if (poly.length < 3) continue;
    // the toy-width streets are wider than the real ones: pull a building in off the road
    const [cx, cz] = centroid(poly);
    if (roadAt(cx, cz, 1)) continue;
    for (let k = 0; k < 6 && poly.some(([x, z]) => roadAt(x, z, 1.5)); k++) poly = poly.map(([x, z]) => [cx + (x - cx) * 0.88, cz + (z - cz) * 0.88]);
    if (poly.some(([x, z]) => roadAt(x, z, 1.5))) continue;
    const floors = b.lv || (b.n ? 4 : 3);
    const h = Math.max(5, floors * 2.2);
    const brick = BRICK.has(b.n);
    const dorm = !brick && DORM.test(b.n || '');
    // two-tone: a base storey and the floors above, a parapet/roof slab on top
    const baseH = Math.min(h, 2.6);
    // one group per building, so hiding it (when it's between the camera and the cat) hides it all
    into = new THREE.Group();
    group.add(into);
    const meshes = [extrude(poly, baseH, 0, brick ? mats.brickDark : dorm ? mats.dormTop : mats.brick)];
    if (h > baseH) meshes.push(extrude(poly, h - baseH, baseH, brick ? mats.brick : dorm ? mats.dorm : mats.cream));
    const roof = poly.map(([x, z]) => [cx + (x - cx) * 1.03, cz + (z - cz) * 1.03]);
    meshes.push(extrude(roof, 0.5, h, brick ? mats.brickDark : dorm ? mats.dormTop : mats.creamTop));
    // window bands on the taller blocks
    if (floors >= 5) for (let f = 1; f < floors; f += 2) {
      const band = poly.map(([x, z]) => [cx + (x - cx) * 1.005, cz + (z - cz) * 1.005]);
      meshes.push(extrude(band, 0.55, f * 2.2 + 0.6, mats.glass));
    }
    const s = addSolid(poly, 0, h, { mesh: into, occluder: true, campus: b.n || true });
    into = group;
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    buildings.push({ name: b.n, poly, h, cx, cz, solid: s, meshes });
    if (b.n) {
      label(b.n.replace(/（.*）/, ''), cx, h + 3, cz, Math.min(14, Math.max(7, b.n.length * 1.7)));
      zones.push({ name: b.n, poly, x0: Math.min(...xs) - 6, x1: Math.max(...xs) + 6, z0: Math.min(...zs) - 6, z1: Math.max(...zs) + 6, line: LINES[b.n] || `這裡是${b.n}。`, seen: false, near: 6 });
    }
  }

  // ---- trees on the grass (lots: it's a campus on a hillside) ----
  const freeForTree = (x, z) => {
    if (roadAt(x, z, 3)) return false;
    for (const b of buildings) if (Math.abs(b.cx - x) < 60 && Math.abs(b.cz - z) < 60 && pointInPoly(x, z, b.poly)) return false;
    for (const b of buildings) {
      if (Math.abs(b.cx - x) > 60 || Math.abs(b.cz - z) > 60) continue;
      for (const [px, pz] of b.poly) if (Math.hypot(px - x, pz - z) < 3) return false;
    }
    return true;
  };
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const trees = [];
  for (let i = 0; i < 900 && trees.length < 240; i++) {
    const x = R.x0 + rand() * (R.x1 - R.x0);
    const z = R.z0 + rand() * (R.z1 - R.z0);
    if (freeForTree(x, z)) trees.push([x, z, 0.8 + rand() * 0.7]);
  }
  const crown = new THREE.IcosahedronGeometry(2.2, 0);
  const trunk = new THREE.CylinderGeometry(0.35, 0.45, 2.6, 6);
  const crowns = new THREE.InstancedMesh(crown, mats.leaf, trees.length);
  const trunks = new THREE.InstancedMesh(trunk, mats.trunk, trees.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  trees.forEach(([x, z, s], i) => {
    sc.set(s, s * 1.1, s);
    m4.compose(new THREE.Vector3(x, 2.6 * s + 1.4 * s, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), x * 7.3), sc);
    crowns.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, 1.3 * s, z), q.identity(), sc.set(s, s, s));
    trunks.setMatrixAt(i, m4);
  });
  crowns.castShadow = true;
  group.add(crowns, trunks);
  for (const [x, z] of trees) addSolid([[x - 0.4, z - 0.4], [x + 0.4, z - 0.4], [x + 0.4, z + 0.4], [x - 0.4, z + 0.4]], 0, 3, null);

  // ---- 文間山: the wooded hill behind the campus (north) ----
  // (never over a road: James 2026-12-04 found the western ones sitting on 中正路, a big green
  // blob across the commute. A hill that would cover a road is pushed back up the slope, or left out.)
  const coversRoad = (x, z, sx, sz) => {
    for (let a = -1; a <= 1; a += 0.1) for (let b = -1; b <= 1; b += 0.1) {
      if (a * a + b * b > 1) continue;
      if (roadAt(x + a * sx, z + b * sz, 4)) return true;
    }
    return false;
  };
  for (let i = 0; i < 9; i++) {
    const x = R.x0 - 40 + (i / 8) * (R.x1 - R.x0 + 80);
    const sx = 48 + (i % 3) * 10;
    const sz = 40;
    let z = R.z0 - 46 - (i % 2) * 14;
    for (let k = 0; k < 8 && coversRoad(x, z, sx, sz); k++) z -= 12;
    if (coversRoad(x, z, sx, sz)) continue;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), i % 2 ? mats.hill : mats.hillDark);
    hill.scale.set(sx, 34 + ((i * 7) % 4) * 8, sz);
    hill.position.set(x, -6, z);
    group.add(hill);
  }

  // where the cat works: 愛徒樓 (James 2026-12-04). The door goes on the wall that faces the
  // nearest campus path or road (the city roads can be far off up here), a couple of units out.
  const teach = buildings.find((b) => b.name === '愛徒樓') || buildings.find((b) => b.name) || buildings[0];
  let door = null;
  if (teach) {
    const walk = [];
    for (const p of CAMPUS.paths) for (const q of p.p) { const [x, z] = g(q); if (Math.hypot(x - teach.cx, z - teach.cz) < 120) walk.push([x, z]); }
    // candidate spots along the outline (corners and the middle of each wall)
    const poly = teach.poly;
    let best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[(i + 1) % poly.length];
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      // outward normal of this wall
      let nx = bz - az;
      let nz = -(bx - ax);
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      if ((mx - teach.cx) * nx + (mz - teach.cz) * nz < 0) { nx = -nx; nz = -nz; }
      let d = Infinity;
      for (const [x, z] of walk) d = Math.min(d, Math.hypot(x - mx, z - mz));
      if (!walk.length) d = roadAt(mx + nx * 20, mz + nz * 20, 0) ? 20 : 999;
      if (d < best) { best = d; door = { x: mx + nx * 2.5, z: mz + nz * 2.5, wx: mx, wz: mz, nx, nz }; }
    }
    if (!door) door = { x: teach.cx, z: teach.cz + 8, wx: teach.cx, wz: teach.cz + 5, nx: 0, nz: 1 };
    // a proper entrance so you can see where to go in: glass doors, a canopy, a mat and a sign
    const h = Math.atan2(door.nx, door.nz);
    const ent = new THREE.Group();
    ent.position.set(door.wx, 0, door.wz);
    ent.rotation.y = h;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3, 0.2), new THREE.MeshBasicMaterial({ color: '#ffe9a8' }));
    glass.position.set(0, 1.5, 0.12);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.4, 0.16), mats.brickDark);
    frame.position.set(0, 1.7, 0.04);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5, 0.25, 2.6), mats.creamTop);
    canopy.position.set(0, 3.7, 1.3);
    const mat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 2.2), mats.path);
    mat.position.set(0, 0.03, 1.4);
    // a big arrow over the door, so you can find it from the road
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 4), new THREE.MeshBasicMaterial({ color: '#ffd45e' }));
    arrow.rotation.x = Math.PI;
    arrow.position.set(0, 14, 2.5);
    ent.add(frame, glass, canopy, mat, arrow);
    group.add(ent);
    label('愛徒樓・健諮中心', door.x, 9, door.z, 10);
  }
  return { buildings, door, teach, trees: trees.length };
}
