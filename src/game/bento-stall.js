import * as THREE from 'three';
import { toon, withOutline } from '../parts.js';
import { buildPerson, restyle } from './lala.js';
import { dressLook } from './wardrobe.js';
import { makePerson } from './npc.js';
import { mulberry } from './city.js';
import { staffFigure } from './office.js';

// 便當攤 (James 2026-12-05 「加一個便當攤 真的要有人流比較好」): the 便當小舖 (bento.js) gets a real stall
// on the apron in front of the 三合院, by the pavement. In shop hours, with something on the
// shelf, 拉拉 walks out of the gate to it and stands behind the counter; the day's customers
// (neighbours, and the coworkers after work: the same Shibas and pigs as at the office) walk up
// from the pavement, wait while she packs, and leave with a bag. Passers-by stop to look and
// sniff now and then, so there's always a bit of foot traffic while the cat is around. All of it
// only moves while the cat is near; further away the sales happen just as before.
//
// Coordinates: the compound's frame (world.homeFrame), x along the street, z from the street
// in toward the house, 0 at the front of the 埕. The stall stands at x = -8, z = -5.
const SX = -8;
const SZ = -5;
const LALA_AT = [SX, SZ + 1.4]; // behind the counter (toward the house)
const SERVE_AT = [SX, SZ - 2.4]; // in front (toward the street)
const WALK_Z = -10; // the pavement
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LOOK_LINES = ['好香喔……', '今天賣什麼？', '下次來買！', '拉拉的便當耶', '晚餐有著落了', '這是自己煮的嗎？', '看起來好好吃', '等等再來'];

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#c8352c';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#fff6e0';
  g.font = 'bold 40px "Noto Sans TC", "PingFang TC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createBentoStall(scene, { world, player, bubbles, save }) {
  const F = world.homeFrame;
  if (!F) return null;
  const root = new THREE.Group();
  const [ox, oz] = F.at(0, F.front);
  root.matrixAutoUpdate = false;
  root.matrix.set(F.u[0], 0, F.n[0], ox, 0, 1, 0, 0, F.u[1], 0, F.n[1], oz, 0, 0, 0, 1);
  scene.add(root);
  root.updateMatrixWorld(true);
  const mirrored = F.u[0] * F.n[1] - F.n[0] * F.u[1] < 0;
  const toWorld = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(root.matrixWorld); return { x: v.x, z: v.z }; };

  // ---- the stall: a wooden counter, a striped awning on four poles, the sign ----
  const stall = new THREE.Group();
  stall.position.set(SX, 0, SZ);
  stall.rotation.y = Math.PI; // its front (+z) toward the street
  root.add(stall);
  const M = (c) => toon(c);
  const part = (geo, mat, x, y, z, parent = stall, outline = 0.02) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; if (outline) withOutline(m, outline); parent.add(m); return m; };
  const wood = M('#b27a4a');
  part(new THREE.BoxGeometry(4.2, 1.4, 1.3), wood, 0, 0.7, 0);
  part(new THREE.BoxGeometry(4.4, 0.12, 1.5), M('#e9dcc2'), 0, 1.46, 0); // the counter top
  part(new THREE.BoxGeometry(4.21, 0.5, 0.05), M('#f4ead6'), 0, 0.95, 0.66, stall, 0); // a cloth along the front
  for (const [x, z] of [[-2.05, -0.6], [2.05, -0.6], [-2.05, 0.6], [2.05, 0.6]]) part(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6), M('#7a5a3a'), x, 2.1, z, stall, 0);
  // the awning: red and white stripes, a little slope toward the street
  const awning = new THREE.Group();
  awning.position.set(0, 4.25, 0);
  awning.rotation.x = 0.16;
  stall.add(awning);
  for (let i = 0; i < 7; i++) part(new THREE.BoxGeometry(4.8 / 7, 0.08, 2.1), M(i % 2 ? '#fbf4e6' : '#d8433a'), -2.4 + (i + 0.5) * (4.8 / 7), 0, 0, awning, 0);
  for (let i = 0; i < 7; i++) part(new THREE.BoxGeometry(4.8 / 7, 0.34, 0.06), M(i % 2 ? '#fbf4e6' : '#d8433a'), -2.4 + (i + 0.5) * (4.8 / 7), -0.18, 1.05, awning, 0); // the scalloped edge
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: signTexture('慢慢便當') }));
  sign.position.set(0, 3.7, 0.64);
  if (mirrored) sign.scale.x = -1;
  stall.add(sign);
  // a rice cooker and the stack of bento boxes (as many as there are on the shelf)
  part(new THREE.CylinderGeometry(0.38, 0.42, 0.55, 14), M('#f1efe8'), -1.55, 1.8, -0.2);
  part(new THREE.CylinderGeometry(0.3, 0.38, 0.1, 14), M('#d9d4c8'), -1.55, 2.1, -0.2, stall, 0);
  const boxGeo = new THREE.BoxGeometry(0.62, 0.2, 0.44);
  const lidMat = [M('#d8433a'), M('#3f7f5a'), M('#e0a030')];
  const boxes = [];
  for (let i = 0; i < 10; i++) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const b = part(boxGeo, lidMat[i % 3], -0.85 + col * 0.66, 1.62 + row * 0.22, 0.1 + (row ? -0.05 : 0.15), stall, 0.015);
    part(new THREE.BoxGeometry(0.64, 0.04, 0.08), M('#f6f1e4'), 0, 0.02, 0, b, 0); // the rubber band
    b.visible = false;
    boxes.push(b);
  }
  // the counter is solid for the cat (a box round it, in world space)
  {
    const pts = [[-2.4, -1], [2.4, -1], [-2.4, 1], [2.4, 1]].map(([x, z]) => toWorld(SX + x, SZ + z));
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    world.colliders.push({ min: new THREE.Vector3(Math.min(...xs), 0, Math.min(...zs)), max: new THREE.Vector3(Math.max(...xs), 2, Math.max(...zs)), enabled: true });
  }
  const stallW = toWorld(SX, SZ);

  // ---- 拉拉 at the stall: her own figure out here, dressed as the cat dressed her ----
  const L = buildPerson();
  root.add(L.group);
  L.group.visible = false;
  const lalaSay = { x: 0, z: 0 };
  const lala = { on: false, x: 0, z: 0, heading: 0, path: null, then: null, phase: 0, pack: 0 };
  function dress() { restyle(L, dressLook({}, save.data.wardrobe?.wear?.lala || {})); }
  function gateLocal() {
    // the gate into the 埕 (where the cat comes out), in the compound's frame
    const p = world.places.lobbyOut.pos;
    const v = new THREE.Vector3(p.x, 0, p.z).applyMatrix4(new THREE.Matrix4().copy(root.matrixWorld).invert());
    return [v.x, v.z];
  }

  // ---- people walking: customers and passers-by ----
  const walkers = [];
  function figure(cust) {
    if (cust.co) {
      const v = staffFigure(cust.id, save);
      if (v) { v.group.scale.setScalar(1.35); return { group: v.group, legs: v.legs, arms: v.arms, h: 4.4 }; }
    }
    let seed = 7;
    for (const ch of cust.id || String(Math.random())) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const p = makePerson(cust.id ? mulberry(seed) : Math.random);
    return { group: p.group, legs: p.legs, h: p.height, dispose: p.dispose };
  }
  function walker(cust, kind, onServe) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const f = figure(cust);
    root.add(f.group);
    const from = [SX + side * 17, WALK_Z + (Math.random() - 0.5)];
    const stop = kind === 'buy' ? SERVE_AT : [SX + (Math.random() - 0.5) * 3, SERVE_AT[1] - 0.8];
    const w = {
      cust, kind, f, x: from[0], z: from[1], heading: 0, phase: Math.random() * 6, speed: 2.2 + Math.random() * 0.6,
      path: [[SX + side * 3, WALK_Z], stop], wait: 0, onServe, say: { x: 0, z: 0 },
      out: [[SX - side * 4, WALK_Z], [SX - side * 19, WALK_Z]], state: 'in',
    };
    walkers.push(w);
    return w;
  }
  const bag = () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.3), toon('#f3e6c8'));
    m.position.y = -0.3;
    g.add(m);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 4, 10, Math.PI), toon('#b88a5a'));
    g.add(h);
    return g;
  };

  // ---- the shop's side (bento.js calls these) ----
  let open = false;
  function setOpen(on, walk = true) {
    if (on === open) return;
    open = on;
    const g = gateLocal();
    if (on) {
      dress();
      lala.on = true;
      L.group.visible = true;
      if (walk && near()) { lala.x = g[0]; lala.z = g[1]; lala.path = [[SX + 3.2, SZ + 4], [SX + 2.6, LALA_AT[1]], LALA_AT]; lala.then = 'stand'; } else { [lala.x, lala.z] = LALA_AT; lala.path = null; lala.heading = Math.PI; }
    } else if (walk && near()) {
      lala.path = [[SX + 2.6, LALA_AT[1]], [SX + 3.2, SZ + 4], g];
      lala.then = 'gone';
    } else { lala.on = false; L.group.visible = false; }
  }
  function setStock(n) { boxes.forEach((b, i) => { b.visible = i < n; }); }
  function near() { return !world.isIndoors(player.pos) && Math.hypot(player.pos.x - stallW.x, player.pos.z - stallW.z) < 80; }
  // a customer walks up; `serve()` (the sale) when they get to the counter, it returns what 拉拉 says
  function customer(cust, serve) { return walker(cust, 'buy', serve); }
  function lalaLine(text, sec = 3) { bubbles.show(lalaSay, text, 6, sec); }

  // ---- every frame ----
  let lookT = 8;
  const step = (o, dt, speed) => {
    const [tx, tz] = o.path[0];
    const dx = tx - o.x;
    const dz = tz - o.z;
    const d = Math.hypot(dx, dz);
    const s = speed * dt;
    if (d <= s) { o.x = tx; o.z = tz; o.path.shift(); } else { o.x += (dx / d) * s; o.z += (dz / d) * s; }
    if (d > 0.01) { const want = Math.atan2(dx, dz); let a = want - o.heading; a = Math.atan2(Math.sin(a), Math.cos(a)); o.heading += a * Math.min(1, dt * 8); }
    o.phase += dt * speed * 2.4;
    return !o.path.length;
  };
  const swing = (legs, k) => { if (!legs) return; legs[0].rotation.x = k; legs[1].rotation.x = -k; };
  function update(dt) {
    // 拉拉
    if (lala.on) {
      if (lala.path?.length) {
        if (step(lala, dt, 3)) {
          lala.path = null;
          if (lala.then === 'gone') { lala.on = false; L.group.visible = false; }
          else lala.heading = Math.PI;
        }
        swing([L.legL, L.legR], Math.sin(lala.phase) * 0.5);
      } else {
        swing([L.legL, L.legR], 0);
        lala.heading += (Math.atan2(Math.sin(Math.PI - lala.heading), Math.cos(Math.PI - lala.heading))) * Math.min(1, dt * 4);
      }
      // packing: arms forward over the counter, a little bob
      lala.pack = Math.max(0, lala.pack - dt);
      const k = lala.pack > 0 ? 1 : 0;
      if (L.arms) for (const [i, a] of L.arms.entries()) { a.rotation.x += ((k ? -1.1 + Math.sin(lala.pack * 9 + i) * 0.25 : 0) - a.rotation.x) * Math.min(1, dt * 8); }
      L.group.position.set(lala.x, 0, lala.z);
      L.group.rotation.y = lala.heading;
      const w = toWorld(lala.x, lala.z);
      lalaSay.x = w.x;
      lalaSay.z = w.z;
    }
    // the walkers
    for (let i = walkers.length - 1; i >= 0; i--) {
      const w = walkers[i];
      if (w.state === 'in') {
        if (step(w, dt, w.speed)) { w.state = 'wait'; w.wait = w.kind === 'buy' ? 3.2 : 2 + Math.random() * 2; }
        swing(w.f.legs, Math.sin(w.phase) * 0.5);
      } else if (w.state === 'wait') {
        swing(w.f.legs, 0);
        const want = w.kind === 'buy' ? 0 : Math.atan2(SX - w.x, SZ - w.z); // facing the counter
        let a = want - w.heading;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        w.heading += a * Math.min(1, dt * 6);
        if (w.wait > 0 && (w.wait -= dt) <= (w.kind === 'buy' ? 2.4 : 1.5) && !w.spoke) {
          w.spoke = true;
          if (w.kind === 'buy') {
            const r = w.onServe?.();
            if (r?.none) { bubbles.show(w.say, r.said, w.f.h + 1.2, 3); if (lala.on) lalaLine(r.lala, 3); } // too dear for them today
            else if (r) { bubbles.show(w.say, r.said, w.f.h + 1.2, 3); lala.pack = 2; if (lala.on) lalaLine(r.lala, 3); }
            else bubbles.show(w.say, '啊，賣完了……', w.f.h + 1.2, 2.5);
            if (r && !r.none) { const b = bag(); b.position.set(0.85, 1.6, 0.3); w.f.group.add(b); } // in the group, not an arm: a coworker's arms are { a, hand } records, not objects (James 2026-12-05 自動錯誤)
          } else bubbles.show(w.say, pick(LOOK_LINES), w.f.h + 1.2, 2.4);
        }
        if (w.wait <= 0) { w.state = 'out'; w.path = w.out; }
      } else if (w.state === 'out') {
        if (step(w, dt, w.speed)) { root.remove(w.f.group); w.f.dispose?.(); bubbles.drop(w.say); walkers.splice(i, 1); continue; }
        swing(w.f.legs, Math.sin(w.phase) * 0.5);
      }
      w.f.group.position.set(w.x, 0, w.z);
      w.f.group.rotation.y = w.heading;
      const p = toWorld(w.x, w.z);
      w.say.x = p.x;
      w.say.z = p.z;
    }
    // passers-by stop to look while the stall is open and the cat is around
    if (open && near() && walkers.length < 3 && (lookT -= dt) <= 0) {
      lookT = 14 + Math.random() * 18;
      walker({ id: null }, 'look');
    }
    // the cat went far away: nobody's left half way
    if (!near() && walkers.length) {
      for (const w of walkers) { if (w.kind === 'buy' && !w.spoke) w.onServe?.(); root.remove(w.f.group); w.f.dispose?.(); bubbles.drop(w.say); }
      walkers.length = 0;
    }
  }

  return { update, setOpen, setStock, near, customer, lalaLine, dress, get open() { return open; }, get busy() { return walkers.some((w) => w.kind === 'buy'); }, lalaFigure: L, root, at: stallW, debug: () => ({ lala: { ...lala, path: lala.path?.length }, walkers: walkers.map((w) => ({ kind: w.kind, state: w.state, x: w.x, z: w.z, path: w.path?.length, wait: w.wait })) }) };
}
