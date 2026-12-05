import * as THREE from 'three';
import { toon } from '../parts.js';
import { SHOPS } from './furniture.js';
import { makePerson } from './npc.js';
import { mulberry } from './city.js';

// Food stalls and a drinks shop (James 2026-12-04): round the corner from home, and a few near
// 東吳 for lunch. Each is a little booth on its own lot: an awning in the stall's colour, a
// counter with the food on it, the stall's name, and someone cooking. Walk up and order; the
// food goes in the backpack for 拉拉 and 高市長 (and to eat together at home).

const LOOK = {
  stallRoast: { color: '#b8473a', props: 'roast' },
  stallDrum: { color: '#e08a2a', props: 'fry' },
  stallBuffet: { color: '#3f7a5a', props: 'trays' },
  stallTako: { color: '#2f4a7a', props: 'tako' },
  stallMisua: { color: '#7a5a3a', props: 'pot' },
  stallFried: { color: '#c0392b', props: 'wok' },
  stallDrink: { color: '#2f9f8f', props: 'cups' },
};

function signTex(text, bg) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 320, 72);
  g.fillStyle = '#fff';
  g.font = 'bold 38px "Noto Sans TC", "PingFang TC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 160, 38);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStalls(scene, { city, world }) {
  const rand = mulberry(91);
  const out = [];
  const cooks = [];
  for (const lot of city.lots.filter((l) => l.purpose.startsWith('stall'))) {
    const key = lot.purpose.replace(/[2Y]$/, ''); // (2: near the school; Y: round the 永和 home, James 2026-12-05)
    const look = LOOK[key];
    if (!look) continue;
    const g = new THREE.Group();
    g.position.set(lot.x, 0, lot.z);
    g.rotation.y = Math.atan2(-lot.nx, -lot.nz); // local +z faces the road
    scene.add(g);
    const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const col = toon(look.color);
    const white = toon('#f4f2ec');
    // floor, back wall, counter, posts and a striped awning
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d6d0c4' }));
    pave.position.y = 0.03;
    g.add(pave);
    box(9, 5.2, 0.4, 0, 2.6, -3.2, white);
    box(8.6, 1.6, 1.6, 0, 0.8, 1.2, col);
    box(8.8, 0.15, 1.9, 0, 1.68, 1.2, toon('#c9c3b6'));
    for (const x of [-4.2, 4.2]) box(0.25, 4.6, 0.25, x, 2.3, 2.6, toon('#8a8f96'));
    for (let k = 0; k < 6; k++) {
      const s = box(1.5, 0.15, 3.2, -3.75 + k * 1.5, 4.75, 1.0, k % 2 ? white : col);
      s.rotation.x = -0.25;
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.55), new THREE.MeshBasicMaterial({ map: signTex(SHOPS[key].name, look.color) }));
    sign.position.set(0, 5.6, 2.7);
    g.add(sign);
    // what's on the counter
    const top = 1.75;
    if (look.props === 'roast') for (let k = 0; k < 3; k++) { const m = box(0.5, 1.1, 0.15, -2.5 + k * 1.2, 3.4, -2.8, toon(['#a8452a', '#c9802a', '#8a3a2a'][k])); void m; }
    if (look.props === 'fry') { box(2.2, 0.6, 1.0, -2, top + 0.3, 1.2, toon('#3b3e46')); for (let k = 0; k < 4; k++) box(0.4, 0.25, 0.3, 1 + k * 0.6, top + 0.12, 1.2, toon('#c9802a')); }
    if (look.props === 'trays') for (let k = 0; k < 6; k++) box(1.2, 0.2, 0.8, -3.2 + k * 1.3, top + 0.1, 1.2, toon(['#7cb04a', '#d8a041', '#c0504d', '#e9e2cf', '#8a5a3a', '#5f9a58'][k]));
    if (look.props === 'tako') { box(3, 0.4, 1.2, -1.5, top + 0.2, 1.2, toon('#2f3036')); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), toon('#c9802a')); b.position.set(-2.6 + i * 0.7, top + 0.45, 0.9 + j * 0.6); g.add(b); } }
    if (look.props === 'pot') { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.8, 1.1, 16), toon('#9aa0a8')); p.position.set(-2, top + 0.55, 1.2); g.add(p); }
    if (look.props === 'wok') { const w = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon('#2f3036')); w.position.set(-2, top + 0.9, 1.2); g.add(w); }
    if (look.props === 'cups') for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.6, 10), new THREE.MeshLambertMaterial({ color: ['#c99a6a', '#e9d8a6', '#9fd08a', '#f2c230', '#e8b0a0', '#c99a6a'][k], transparent: true, opacity: 0.9 })); c.position.set(-3 + k * 0.8, top + 0.3, 1.4); g.add(c); }
    // the cook behind the counter
    const cook = makePerson(rand, false);
    cook.group.position.set(0.8, 0, -0.6);
    g.add(cook.group);
    cooks.push(cook);
    // a stool or two out front
    for (const x of [-2.5, 2.5]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), toon('#c0392b')); st.position.set(x, 0.45, 3.8); g.add(st); }
    g.updateMatrixWorld(true);
    const front = new THREE.Vector3(0, 0, 3.4).applyMatrix4(g.matrixWorld);
    // solid: the counter and the back of the booth
    const c = new THREE.Vector3(0, 0, -0.8).applyMatrix4(g.matrixWorld);
    const ex = Math.abs(Math.cos(g.rotation.y)) * 4.5 + Math.abs(Math.sin(g.rotation.y)) * 2.6;
    const ez = Math.abs(Math.sin(g.rotation.y)) * 4.5 + Math.abs(Math.cos(g.rotation.y)) * 2.6;
    city.addColliders([{ min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, 2, c.z + ez), enabled: true }]);
    world.interactables.push({ name: lot.purpose, x: front.x, z: front.z, y: 0, r: 4, label: `點餐：${SHOPS[key].name}`, run: (gm) => gm.openShop(key) });
    out.push({ key, name: SHOPS[key].name, x: front.x, z: front.z });
  }
  let t = 0;
  function update(dt, cat) {
    t += dt;
    for (const ck of cooks) {
      const p = ck.group.getWorldPosition(tmp);
      if (Math.abs(p.x - cat.x) > 150 || Math.abs(p.z - cat.z) > 150) continue;
      // busy cooking: turning between the stove and the counter
      ck.group.rotation.y = Math.sin(t * 0.8 + p.x) * 0.6;
    }
  }
  const tmp = new THREE.Vector3();
  return {
    update, stalls: out,
    places: () => out.map((s) => ({ name: s.name, x: s.x, z: s.z, kind: 'food', major: false })),
  };
}
