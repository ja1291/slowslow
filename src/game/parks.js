import * as THREE from 'three';
import { toon } from '../parts.js';
import { mulberry } from './city.js';

// The parks (James 2026-12-04): they were bare green. Now each has trees, lamps along a path,
// benches, and the bigger ones near home a little playground. A bench is somewhere to sit and
// rest; the slide and swings cheer the cat up. Everything is instanced, so it's cheap.

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function area(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]);
  return Math.abs(a / 2);
}

export function createParks(scene, { city, world, home }) {
  const rand = mulberry(2026);
  const trees = [];
  const benches = [];
  const lamps = [];
  const play = [];
  const free = (x, z, poly) => pointInPoly(x, z, poly) && !city.roadAt(x, z, 2) && !city.inWater(x, z);
  (city.parkPolys || []).forEach((poly, n) => {
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    const b = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const A = area(poly);
    if (A < 300) return;
    const cx = xs.reduce((a, v) => a + v, 0) / xs.length;
    const cz = zs.reduce((a, v) => a + v, 0) / zs.length;
    const nTrees = Math.min(60, Math.floor(A / 350));
    for (let k = 0, tries = 0; k < nTrees && tries < nTrees * 4; tries++) {
      const x = b[0] + rand() * (b[1] - b[0]);
      const z = b[2] + rand() * (b[3] - b[2]);
      if (!free(x, z, poly) || Math.hypot(x - cx, z - cz) < 10) continue;
      trees.push([x, z, 0.8 + rand() * 0.6, rand()]);
      k++;
    }
    // a ring of lamps and benches round the middle
    const ring = Math.min(26, Math.sqrt(A) * 0.25 + 6);
    const nb = A > 4000 ? 4 : 2;
    for (let k = 0; k < nb; k++) {
      const a = (k / nb) * Math.PI * 2 + rand();
      const x = cx + Math.cos(a) * ring;
      const z = cz + Math.sin(a) * ring;
      if (free(x, z, poly)) benches.push([x, z, a + Math.PI, n]);
      const lx = cx + Math.cos(a + 0.5) * (ring + 2);
      const lz = cz + Math.sin(a + 0.5) * (ring + 2);
      if (free(lx, lz, poly)) lamps.push([lx, lz]);
    }
    const near = Math.hypot(cx - home.x, cz - home.z) < 2500;
    if (A > 2500 && near && free(cx, cz, poly)) play.push([cx, cz, n]);
  });

  // ---- instanced meshes ----
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  function inst(geo, mat, list, place) {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { place(it, v, q, s); m4.compose(v, q, s); im.setMatrixAt(i, m4); });
    im.castShadow = true;
    im.receiveShadow = true;
    scene.add(im);
    return im;
  }
  inst(new THREE.CylinderGeometry(0.35, 0.5, 4, 6), toon('#7a5a3a'), trees, ([x, z, k], p, r, sc) => { p.set(x, 2 * k, z); r.identity(); sc.setScalar(k); });
  inst(new THREE.IcosahedronGeometry(3, 0), toon('#5f9a55'), trees.filter((t) => t[3] < 0.6), ([x, z, k], p, r, sc) => { p.set(x, 5.2 * k, z); r.setFromAxisAngle(up, x); sc.set(k, k * 1.1, k); });
  inst(new THREE.ConeGeometry(2.6, 6, 7), toon('#4f8a4a'), trees.filter((t) => t[3] >= 0.6), ([x, z, k], p, r, sc) => { p.set(x, 6 * k, z); r.identity(); sc.setScalar(k); });
  // benches: seat + back, as one geometry
  const benchGeo = (() => {
    const parts = [new THREE.BoxGeometry(3.2, 0.2, 1.0).translate(0, 1.0, 0), new THREE.BoxGeometry(3.2, 0.9, 0.15).translate(0, 1.6, -0.45), new THREE.BoxGeometry(0.2, 1.0, 0.9).translate(-1.4, 0.5, 0), new THREE.BoxGeometry(0.2, 1.0, 0.9).translate(1.4, 0.5, 0)];
    const g = new THREE.BufferGeometry();
    const pos = [];
    const nor = [];
    const idx = [];
    let off = 0;
    for (const p of parts) { pos.push(...p.attributes.position.array); nor.push(...p.attributes.normal.array); idx.push(...p.index.array.map((i) => i + off)); off += p.attributes.position.count; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  })();
  inst(benchGeo, toon('#a8743f'), benches, ([x, z, a], p, r, sc) => { p.set(x, 0, z); r.setFromAxisAngle(up, Math.atan2(Math.cos(a), Math.sin(a)) * -1 + Math.PI / 2); sc.setScalar(1); });
  inst(new THREE.CylinderGeometry(0.12, 0.15, 6, 6), toon('#3b3e46'), lamps, ([x, z], p, r, sc) => { p.set(x, 3, z); r.identity(); sc.setScalar(1); });
  inst(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3c8' }), lamps, ([x, z], p, r, sc) => { p.set(x, 6.2, z); r.identity(); sc.setScalar(1); });

  // tree trunks and benches are solid (instanced meshes aren't, so add boxes)
  const solids = [];
  for (const [x, z, k] of trees) solids.push({ min: new THREE.Vector3(x - 0.5 * k, 0, z - 0.5 * k), max: new THREE.Vector3(x + 0.5 * k, 4 * k, z + 0.5 * k), enabled: true });
  city.addColliders(solids);

  // ---- the playgrounds: a slide and a pair of swings ----
  for (const [x, z] of play) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    const sand = new THREE.Mesh(new THREE.CircleGeometry(7, 24).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e6d3a3' }));
    sand.position.y = 0.04;
    g.add(sand);
    const red = toon('#d8483a');
    const yel = toon('#f2c230');
    const box = (w, h, d, px, py, pz, mat, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
    box(2, 0.2, 2, -3, 3, 0, yel);
    for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) box(0.15, 3, 0.15, -3 + ox, 1.5, oz, red);
    box(1.4, 0.15, 4.4, -3, 1.6, 2.9, red, 0.75);
    box(0.2, 3.6, 0.2, 2, 1.8, -1.2, toon('#3b7ab8'));
    box(0.2, 3.6, 0.2, 2, 1.8, 1.2, toon('#3b7ab8'));
    box(0.2, 0.2, 2.6, 2, 3.6, 0, toon('#3b7ab8'));
    for (const zz of [-0.5, 0.5]) box(0.8, 0.1, 0.4, 2, 1.0, zz, yel);
    world.interactables.push({ name: 'slide', x: x - 3, z: z + 5.6, y: 0, r: 2.6, label: '溜滑梯', run: (gm) => gm.rest({ x: x - 3, y: 3.2, z, action: 'sit', mood: 'smile', line: '咻——！再來一次！', kind: 'play' }) });
    world.interactables.push({ name: 'swing', x: x + 2, z: z + 1.8, y: 0, r: 2.4, label: '盪鞦韆', run: (gm) => gm.rest({ x: x + 2, y: 1.1, z: z + 0.5, action: 'sit', mood: 'smile', line: '盪高高，風吹在臉上好舒服。', kind: 'play' }) });
  }
  // benches near home can be sat on
  for (const [x, z, a] of benches) {
    if (Math.hypot(x - home.x, z - home.z) > 2500) continue;
    world.interactables.push({ name: 'bench', x, z, y: 0, r: 2.4, label: '坐長椅休息', run: (gm) => gm.rest({ x, y: 1.1, z, action: 'loaf', mood: 'sleepy', line: '公園的長椅，曬太陽剛剛好。', kind: 'rest', face: Math.atan2(Math.cos(a), Math.sin(a)) * -1 + Math.PI / 2 + Math.PI }) });
  }
  return { counts: { trees: trees.length, benches: benches.length, lamps: lamps.length, play: play.length } };
}
