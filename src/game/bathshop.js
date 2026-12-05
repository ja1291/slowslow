import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG } from './furniture.js';
import './bath.js';

// 慢慢衛浴設備行 (James 2026-12-05: "想新增浴室及販售衛浴設備的店家"): a showroom down the street from
// 慢慢房屋 with a tub, a toilet and a vanity in the window. Everything for the 浴室 is sold here
// (the list is bath.js). Walk up to the door to see it.

function signTex(text, bg, fg = '#fff') {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 384, 96);
  g.fillStyle = fg;
  g.font = 'bold 44px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 192, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createBathShop(scene, { city, world }) {
  // one by 金門街 and one round the 永和 home (bathShopY, James 2026-12-05「然後永和也要有房屋相關的店面」)
  const places = city.lots.filter((q) => q.purpose === 'bathShop' || q.purpose === 'bathShopY').flatMap((l) => drawShop(scene, city, world, l));
  return { places: () => places };
}
function drawShop(scene, city, world, l) {
  const g = new THREE.Group();
  g.position.set(l.x, 0, l.z);
  g.rotation.y = Math.atan2(-l.nx, -l.nz); // local +z faces the road
  scene.add(g);
  const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#cfc9bd' }));
  ground.position.y = 0.03;
  g.add(ground);
  const teal = toon('#3f8f9a');
  const white = toon('#f4f6f5');
  // the shop: back and side walls, a roof, and an open front with a glass window either side of the door
  const [W, D, Hh] = [15, 9, 6.5];
  const zc = -1;
  box(W, Hh, 0.4, 0, Hh / 2, zc - D / 2 + 0.2, white);
  for (const sx of [-1, 1]) box(0.4, Hh, D, sx * (W / 2 - 0.2), Hh / 2, zc, white);
  box(W + 0.6, 0.5, D + 0.6, 0, Hh + 0.25, zc, teal);
  box(W, 1.6, 0.4, 0, Hh - 0.8, zc + D / 2 - 0.2, white); // the fascia over the window
  box(W - 0.8, 0.12, D - 0.8, 0, 0.1, zc, toon('#dfe9ea')); // the showroom floor
  const glass = new THREE.MeshLambertMaterial({ color: '#bcd8e6', transparent: true, opacity: 0.35 });
  for (const sx of [-1, 1]) { const m = box(5.2, Hh - 1.8, 0.12, sx * 4.6, (Hh - 1.6) / 2, zc + D / 2 - 0.1, glass); m.castShadow = false; }
  for (const x of [-7.3, -2, 2, 7.3]) box(0.3, Hh - 1.6, 0.3, x, (Hh - 1.6) / 2, zc + D / 2 - 0.1, teal);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.5), new THREE.MeshBasicMaterial({ map: signTex('慢慢衛浴設備行', '#3f8f9a') }));
  sign.position.set(0, Hh - 0.8, zc + D / 2 + 0.02);
  g.add(sign);
  // the window display: real pieces from the list
  const show = (id, x, z, ry) => {
    const it = CATALOG[id];
    if (!it) return;
    const m = new THREE.Group();
    it.build(m);
    m.position.set(x, 0.16, z);
    m.rotation.y = ry;
    m.traverse((o) => { if (o.isLight) o.intensity = 0; });
    g.add(m);
  };
  show('bathtub', -4.6, zc + 1.4, Math.PI / 2);
  show('toilet', 3.6, zc + 1.2, 0);
  show('vanity', 5.6, zc + 1.0, 0);
  show('hinokiTub', -4.4, zc - 2.2, 0);
  show('washer', 4.6, zc - 2.6, 0);
  g.updateMatrixWorld(true);
  // the cat does not walk in: the walls and the windows are solid, the door is where the list opens
  const solid = (x, z, w, d, h) => {
    const c = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld);
    const ex = Math.abs(Math.cos(g.rotation.y)) * w / 2 + Math.abs(Math.sin(g.rotation.y)) * d / 2;
    const ez = Math.abs(Math.sin(g.rotation.y)) * w / 2 + Math.abs(Math.cos(g.rotation.y)) * d / 2;
    city.addColliders([{ min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, h, c.z + ez), enabled: true }]);
  };
  solid(0, zc, W, D, Hh);
  const front = new THREE.Vector3(0, 0, zc + D / 2 + 2).applyMatrix4(g.matrixWorld);
  world.interactables.push({ name: l.purpose, x: front.x, z: front.z, y: 0, r: 4, label: '逛衛浴設備行（馬桶、洗手台、浴缸）', run: (gm) => gm.openShop('bath') });
  return [{ name: '慢慢衛浴設備行', x: front.x, z: front.z, kind: 'shop', major: false }];
}
