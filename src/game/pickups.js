import * as THREE from 'three';
import { mulberry } from './city.js';

// Things lying around on the pavements for the cat to pick up: junk that will become furniture
// later, and now and then some 小魚乾. Placed the same way every time (fixed seed) so the save can
// remember which ones are gone.

const ITEMS = [
  { name: '紙箱', color: '#c49a6c', size: [1.4, 1.0, 1.2], w: 5 },
  { name: '樹枝', color: '#7a5a3e', size: [0.3, 0.3, 1.8], w: 6 },
  { name: '瓶蓋', color: '#d8564c', size: [0.6, 0.25, 0.6], w: 6 },
  { name: '落葉', color: '#d9a441', size: [0.9, 0.1, 0.7], w: 6 },
  { name: '毛線球', color: '#c27ab0', size: [0.8, 0.8, 0.8], w: 3 },
  { name: '彈珠', color: '#6fb4d8', size: [0.4, 0.4, 0.4], w: 3 },
  // (no more 小魚乾 lying about: James 2026-12-04, the cat earns every one of them)
  { name: '小石頭', color: '#a9a8a2', size: [0.6, 0.35, 0.5], w: 5 },
];
export const FINDS = ITEMS;
const TOTAL_W = ITEMS.reduce((a, b) => a + b.w, 0);

export function createPickups(scene, city, save, { count = 900 } = {}) {
  const rand = mulberry(2024);
  const segs = [];
  for (const r of city.roads) {
    if (r.elevated) continue;
    for (let i = 0; i < r.pts.length - 1; i++) segs.push([r, i]);
  }
  const list = [];
  for (let n = 0; n < count && segs.length; n++) {
    const [r, i] = segs[Math.floor(rand() * segs.length)];
    const [ax, az] = r.pts[i];
    const [bx, bz] = r.pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az) || 1;
    const t = rand();
    const side = rand() < 0.5 ? 1 : -1;
    const off = r.half + 1.6;
    const x = ax + (bx - ax) * t - ((bz - az) / L) * off * side;
    const z = az + (bz - az) * t + ((bx - ax) / L) * off * side;
    let roll = rand() * TOTAL_W;
    let item = ITEMS[0];
    for (const it of ITEMS) { roll -= it.w; if (roll <= 0) { item = it; break; } }
    const id = 'p' + n;
    if (city.inWater(x, z) && !r.bridge) continue;
    list.push({ id, x, z, item, amount: item.fish ? 1 + Math.floor(rand() * 3) : 1, rot: rand() * Math.PI });
  }

  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), list.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const picked = new Set(save.data.picked);
  list.forEach((p, i) => {
    const [sx, sy, sz] = p.item.size;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot);
    m.compose(new THREE.Vector3(p.x, sy / 2 + 0.05, p.z), q, new THREE.Vector3(sx, sy, sz));
    mesh.setMatrixAt(i, picked.has(p.id) ? zero : m);
    mesh.setColorAt(i, new THREE.Color(p.item.color));
  });
  mesh.castShadow = true;
  scene.add(mesh);

  // a soft glow ring under the nearest few, so they read as "something to pick up"
  const ringGeo = new THREE.RingGeometry(0.9, 1.3, 16).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: 6 }, () => {
    const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.8 }));
    r.visible = false;
    scene.add(r);
    return r;
  });

  const hooks = { onPick: null };
  let t = 0;
  function update(dt, cat) {
    t += dt;
    // nearest uncollected items
    const near = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (picked.has(p.id)) continue;
      const d = Math.abs(p.x - cat.x) + Math.abs(p.z - cat.z);
      if (d > 60) continue;
      near.push([d, i]);
      if (!cat.driving && d < 2.4 && Math.hypot(p.x - cat.x, p.z - cat.z) < 1.9) {
        picked.add(p.id);
        mesh.setMatrixAt(i, zero);
        mesh.instanceMatrix.needsUpdate = true;
        save.update({ picked: [...picked] });
        if (p.item.fish) save.addFish(p.amount);
        else save.addItem(p.item.name, 1);
        hooks.onPick?.(p);
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    rings.forEach((r, k) => {
      const n = near[k];
      if (!n) { r.visible = false; return; }
      const p = list[n[1]];
      r.visible = true;
      r.position.set(p.x, 0.06, p.z);
      r.scale.setScalar(1 + Math.sin(t * 3 + k) * 0.12);
    });
  }

  return {
    update, hooks, list,
    // for 收集 (collect.js)
    remaining: () => list.filter((p) => !picked.has(p.id)),
    isPicked: (id) => picked.has(id),
  };
}
