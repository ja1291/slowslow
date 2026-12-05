// 大遠百正門 (James 2026-12-06「把大遠百的入口做得更明顯一點，現在就是一面墙」):
// from the street the store was one blank extruded block. This puts a real front on the side
// that faces the nearest street: a glass entrance with sliding doors that open when 小咪 walks
// up, a deep red canopy with downlights, a lit name sign above it, two shallow steps, a
// welcome mat, planters either side and a soft pulsing glow on the ground when she is near.
// Purely visual (nothing solid is added, so lots/citycache and the walk-in test are untouched;
// walking into any wall of the store still goes in). Original look, no real brand marks.
import * as THREE from 'three';
import { toon } from '../parts.js';

// the longest wall that has a street right in front of it (else the longest wall)
export function pickFront(poly, roadAt) {
  let area = 0;
  for (let i = 0; i < poly.length - 1; i++) area += poly[i][0] * poly[i + 1][1] - poly[i + 1][0] * poly[i][1];
  let best = null;
  for (let i = 0; i < poly.length - 1; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 18) continue;
    const ux = (bx - ax) / L;
    const uz = (bz - az) / L;
    // outward normal
    let nx = uz;
    let nz = -ux;
    if (area < 0) { nx = -nx; nz = -nz; }
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    let road = 99;
    for (let d = 2; d <= 14; d += 2) if (roadAt(mx + nx * d, mz + nz * d)) { road = d; break; }
    const score = L - (road < 99 ? 0 : 1000);
    if (!best || score > best.score) best = { score, mx, mz, ux, uz, nx, nz, L };
  }
  return best;
}

function signCanvas() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#fff8ec');
  grd.addColorStop(1, '#ffe9c7');
  g.fillStyle = grd;
  g.beginPath();
  g.roundRect(6, 6, 1012, 244, 40);
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = '#b8473a';
  g.stroke();
  // original mark: a round cat face with a little shopping-bag handle for ears
  g.fillStyle = '#b8473a';
  g.beginPath();
  g.arc(140, 132, 78, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(78, 90); g.lineTo(92, 30); g.lineTo(130, 62); g.closePath();
  g.moveTo(202, 90); g.lineTo(188, 30); g.lineTo(150, 62); g.closePath();
  g.fill();
  g.fillStyle = '#fff8ec';
  g.beginPath(); g.arc(112, 126, 10, 0, Math.PI * 2); g.arc(168, 126, 10, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff8ec';
  g.lineWidth = 7;
  g.beginPath(); g.arc(126, 152, 14, 0.2, Math.PI - 0.2); g.stroke();
  g.beginPath(); g.arc(154, 152, 14, 0.2, Math.PI - 0.2); g.stroke();
  g.fillStyle = '#8f2f25';
  g.font = 'bold 132px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textBaseline = 'middle';
  g.fillText('大遠百', 250, 112);
  g.fillStyle = '#9a6a3a';
  g.font = '500 40px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.fillText('生活百貨・歡迎光臨', 262, 210);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function textCanvas(text, w, h, bg, fg, font) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, 'rgba(255,226,160,0.95)');
  r.addColorStop(0.5, 'rgba(255,214,140,0.45)');
  r.addColorStop(1, 'rgba(255,210,130,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// what you see through the glass: a warm lit floor with shelves, racks and a few shoppers'
// silhouettes, plus a couple of pale reflection streaks so it still reads as glass
function shopTex(W) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, '#f7dfb4');
  bg.addColorStop(0.6, '#f1cf98');
  bg.addColorStop(1, '#d9b47c');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 384);
  // ceiling lights
  g.fillStyle = '#fff7e4';
  for (let x = 30; x < 1024; x += 90) g.fillRect(x, 18, 50, 8);
  // shelves and racks
  let r = 7;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const goods = ['#c96a52', '#e8c46a', '#7fb07a', '#6f9fc0', '#b98ac2', '#f0a0a8'];
  for (let x = 20; x < 1000; x += 150 + rnd() * 40) {
    g.fillStyle = '#b48a5a';
    g.fillRect(x, 150, 110, 190);
    for (let y = 165; y < 330; y += 45) {
      g.fillStyle = '#8f6a42';
      g.fillRect(x, y + 32, 110, 5);
      for (let i = 0; i < 6; i++) { g.fillStyle = goods[Math.floor(rnd() * goods.length)]; g.fillRect(x + 6 + i * 17, y + 8 + rnd() * 8, 13, 24); }
    }
  }
  // shoppers (soft silhouettes)
  g.fillStyle = 'rgba(120,86,60,0.45)';
  for (const x of [140, 470, 820]) {
    g.beginPath(); g.arc(x, 215, 16, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.roundRect(x - 20, 234, 40, 110, 14); g.fill();
  }
  // glass: blue-ish tint and two reflection streaks
  g.fillStyle = 'rgba(120,170,190,0.18)';
  g.fillRect(0, 0, 1024, 384);
  g.fillStyle = 'rgba(255,255,255,0.28)';
  for (const x0 of [180, 640]) { g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 70, 0); g.lineTo(x0 - 60, 384); g.lineTo(x0 - 130, 384); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  void W;
  return t;
}

export function createMallFront(scene, { poly, roadAt }) {
  const f = pickFront(poly, roadAt);
  if (!f) return null;
  const root = new THREE.Group();
  // local frame: x along the wall, z out of the wall (toward the street), y up
  root.position.set(f.mx, 0, f.mz);
  root.rotation.y = Math.atan2(f.nx, f.nz);
  scene.add(root);
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = o.shadow !== false;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const W = Math.min(18, f.L - 6); // width of the glass front
  const red = toon('#b8473a');
  const darkRed = toon('#8f2f25');
  const metal = toon('#8d9399');
  const stone = toon('#cfc8bb');

  // glass front: dark tinted panels with metal mullions, set just off the wall
  const glassDark = new THREE.MeshLambertMaterial({ color: '#3d5866', emissive: '#1d2c33' });
  add(new THREE.BoxGeometry(W, 6.4, 0.2), glassDark, 0, 3.2, 0.12, { shadow: false });
  // warm shop light seen through the glass (a lit back panel)
  const inner = new THREE.MeshBasicMaterial({ map: shopTex(W) });
  add(new THREE.PlaneGeometry(W - 0.2, 6.2), inner, 0, 3.2, 0.23, { shadow: false });
  for (let i = 0; i <= 6; i++) {
    const x = -W / 2 + (W * i) / 6;
    add(new THREE.BoxGeometry(0.22, 6.4, 0.3), metal, x, 3.2, 0.3);
  }
  add(new THREE.BoxGeometry(W + 0.4, 0.3, 0.34), metal, 0, 6.45, 0.3);

  // the automatic doors in the middle: a frame and two glass leaves that slide apart
  const DW = 5.6;
  add(new THREE.BoxGeometry(DW + 0.8, 0.5, 0.5), darkRed, 0, 4.6, 0.45);
  add(new THREE.BoxGeometry(0.4, 4.6, 0.5), darkRed, -DW / 2 - 0.2, 2.3, 0.45);
  add(new THREE.BoxGeometry(0.4, 4.6, 0.5), darkRed, DW / 2 + 0.2, 2.3, 0.45);
  const doorGlass = new THREE.MeshLambertMaterial({ color: '#d8eef6', emissive: '#3a4c52', transparent: true, opacity: 0.32, depthWrite: false });
  const leaves = [-1, 1].map((s) => {
    const g = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.BoxGeometry(DW / 2 - 0.1, 4.2, 0.12), doorGlass);
    g.add(pane);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 0.18), metal);
    edge.position.x = (-s * (DW / 2 - 0.1)) / 2;
    g.add(edge);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.3), metal);
    bar.position.set((-s * (DW / 2 - 0.5)) / 2, 0, 0.1);
    g.add(bar);
    g.position.set((s * DW) / 4, 2.15, 0.55);
    root.add(g);
    return { g, s };
  });
  // a small "自動門" sticker strip across the leaves
  const strip = textCanvas('自動門  AUTO', 256, 32, 'rgba(0,0,0,0)', '#ffffff', 'bold 20px sans-serif');
  for (const l of leaves) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(DW / 2 - 0.3, 0.35), new THREE.MeshBasicMaterial({ map: strip, transparent: true }));
    m.position.set(0, 0.3, 0.08);
    l.g.add(m);
  }

  // the canopy: a deep red slab sticking out over the doors, light strip on its edge,
  // downlights underneath
  const CW = W + 2;
  const CD = 5;
  add(new THREE.BoxGeometry(CW, 0.5, CD), red, 0, 6.9, CD / 2);
  const edgeLight = new THREE.MeshBasicMaterial({ color: '#fff1cf' });
  add(new THREE.BoxGeometry(CW, 0.14, 0.06), edgeLight, 0, 6.72, CD + 0.03, { shadow: false });
  const down = new THREE.MeshBasicMaterial({ color: '#fff4d6' });
  for (let i = 0; i < 5; i++) {
    const x = -CW / 2 + 2 + ((CW - 4) * i) / 4;
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12).rotateX(Math.PI / 2), down);
    d.position.set(x, 6.64, CD * 0.55);
    root.add(d);
  }
  // light pool on the ground under the canopy
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(CW, CD + 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, opacity: 0.35, depthWrite: false }));
  pool.position.set(0, 0.09, CD / 2 + 0.5);
  pool.renderOrder = 2;
  root.add(pool);

  // the lit name sign above the canopy (unlit material, so it reads as glowing)
  const SW = Math.min(16, W);
  const signBack = add(new THREE.BoxGeometry(SW + 0.6, SW / 4 + 0.6, 0.4), darkRed, 0, 9.6, 0.3);
  void signBack;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(SW, SW / 4), new THREE.MeshBasicMaterial({ map: signCanvas() }));
  sign.position.set(0, 9.6, 0.52);
  root.add(sign);

  // two shallow steps and a welcome mat
  add(new THREE.BoxGeometry(W + 1, 0.08, 4.4), stone, 0, 0.04, 2.2, { shadow: false });
  add(new THREE.BoxGeometry(W - 1, 0.08, 2.4), stone, 0, 0.12, 1.2, { shadow: false });
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(DW, 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: textCanvas('歡迎光臨', 512, 180, '#9c3a30', '#f6e3c4', 'bold 110px "Noto Sans TC", sans-serif') }));
  mat.position.set(0, 0.17, 1.3);
  mat.receiveShadow = true;
  root.add(mat);

  // planters with little round shrubs either side of the steps
  const leaf = toon('#6f9a55');
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 1.6);
    add(new THREE.BoxGeometry(2, 1, 2), stone, x, 0.5, 1.6);
    for (let i = 0; i < 3; i++) {
      add(new THREE.IcosahedronGeometry(0.7 - i * 0.12, 0), leaf, x + (i - 1) * 0.45, 1.4 + (i % 2) * 0.35, 1.6 + ((i % 2) - 0.5) * 0.4);
    }
  }

  // a glowing ring on the ground that breathes when 小咪 is close
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false }));
  ring.position.set(0, 0.18, 3.4);
  ring.renderOrder = 3;
  root.add(ring);

  // world point just outside the doors (for arriving by car / coming back out)
  const doorPos = new THREE.Vector3(f.mx + f.nx * 5, 0, f.mz + f.nz * 5);
  let open = 0;
  let t = 0;
  return {
    root,
    front: f,
    doorPos,
    heading: Math.atan2(f.nx, f.nz), // facing the street, as when walking out
    update(dt, p) {
      if (!p) return;
      const dx = p.x - f.mx;
      const dz = p.z - f.mz;
      const d = Math.hypot(dx, dz);
      root.visible = d < 700;
      if (!root.visible) return;
      t += dt;
      // doors slide open when she's within ~9 in front of them
      const along = dx * f.ux + dz * f.uz;
      const out = dx * f.nx + dz * f.nz;
      const want = out > -1 && out < 11 && Math.abs(along) < 6 ? 1 : 0;
      open += (want - open) * Math.min(1, dt * 4);
      for (const l of leaves) l.g.position.x = (l.s * DW) / 4 + l.s * open * (DW / 2 - 0.2);
      const near = Math.max(0, Math.min(1, (24 - d) / 14));
      ring.material.opacity = near * (0.35 + 0.25 * Math.sin(t * 2.6));
      ring.scale.setScalar(1 + 0.06 * Math.sin(t * 2.6));
      pool.material.opacity = 0.3 + near * 0.25;
    },
  };
}
