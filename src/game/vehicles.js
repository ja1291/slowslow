import * as THREE from 'three';
import { toon, withOutline } from '../parts.js';
import { buildHatch, profile, extrudeSide, shapeUp } from './car.js';
import { buildScooter, S } from './scooter.js';

// Better cars and scooters (James 2026-12-04): sold at the 機車行 and the 汽車展示中心 down the
// street from home. Every model is the cat's own car or scooter with a different kit and tuning
// (all original designs, no real makes), so the cat's seat and paws stay right on every one.
// speed / accel / steer multiply the base handling.

export const MODELS = {
  car: [
    { id: 'hatch', name: '復古小車', price: 0, speed: 1, accel: 1, steer: 1, kit: null, desc: '一開始的那台，圓圓的很可愛。' },
    { id: 'gt', name: '都會小鋼砲', price: 520, speed: 1.25, accel: 1.25, steer: 1.05, kit: 'gt', desc: '車頂尾翼、雙條紋、前下巴。起步和極速都快一截。' },
    { id: 'trail', name: '露營小休旅', price: 700, speed: 1.15, accel: 1.15, steer: 1.2, kit: 'trail', desc: '車頂架加行李箱、防撞桿、後背備胎，轉彎最穩。' },
    // James 2026-12-06: every car's top speed +30% (the base went 40 → 52, so 小鋼砲 65, 休旅 ~60) and
    // the 拉力跑車 exactly 105; its body is now a sleek low sports car of its own (carKit 'rally')
    { id: 'rally', name: '拉力跑車', price: 1500, speed: 105 / 52, accel: 2.5, steer: 1.12, kit: 'rally', desc: '低長車頭、圓潤車身、斜背車尾，極速 105。全城最快的車。' },
  ],
  moto: [
    { id: 'basic', name: '小白', price: 0, speed: 1, accel: 1, steer: 1, kit: null, desc: '一開始的那台，買菜上班都靠它。' },
    { id: 'city', name: '通勤 125', price: 260, speed: 1.15, accel: 1.1, steer: 1.05, kit: 'city', desc: '擋風鏡加後置物箱，風雨無阻。' },
    { id: 'electric', name: '電動小綠', price: 420, speed: 1.2, accel: 1.5, steer: 1.1, kit: 'electric', desc: '起步超快、安靜無聲，車身有一圈綠光。' },
    { id: 'sport', name: '運動 250', price: 780, speed: 90 / 54, // top speed 90 (James 2026-12-06, was ×1.45 = 78)
      accel: 1.4, steer: 1.12, kit: 'sport', desc: '整流罩、賽車條紋、短尾。速度最快的機車。' },
  ],
};
export const modelOf = (kind, id) => MODELS[kind].find((m) => m.id === id) || MODELS[kind][0];

// ---- kits: extra parts on top of the base model (paint = the body colour material) ----
function add(parent, geo, mat, x, y, z, outline = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  if (outline) withOutline(m, outline);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// the hatchback: length along z (front +4.6, back -4.4), width 4.6, roof up at ~4.3
export function carKit(g, kit, paint) {
  // a model with a body of its own hides the hatchback's shell (kept: seat, dash, steering wheel)
  for (const c of g.parent?.children || []) if (c.userData.hatch) c.visible = kit !== 'rally';
  if (!kit) return;
  const dark = toon('#2a2b2f');
  const white = toon('#f6f5f0');
  const chrome = toon('#d9dcdf');
  if (kit === 'gt') {
    // roof spoiler over the back window, twin stripes over hood and roof, a front lip
    add(g, B(3.9, 0.14, 0.9), paint, 0, 4.36, -3.9, 0.03).rotation.x = -0.12;
    for (const x of [-0.42, 0.42]) {
      add(g, B(0.32, 0.03, 1.9), white, x, 2.53, 3.3).rotation.x = 0.1;
      add(g, B(0.32, 0.03, 4.6), white, x, 4.3, -1.3);
    }
    add(g, B(4.3, 0.12, 0.5), dark, 0, 0.62, 4.75);
    for (const x of [-1, 1]) add(g, B(0.12, 0.35, 3.2), dark, x * 2.32, 0.95, 0);
  } else if (kit === 'trail') {
    // roof rack with a cargo box, a bull bar, side cladding, a spare wheel on the tail
    for (const x of [-1.6, 1.6]) add(g, B(0.12, 0.12, 4.6), dark, x, 4.45, -1.3);
    for (const z of [0.6, -3.2]) add(g, B(3.4, 0.1, 0.12), dark, 0, 4.45, z);
    add(g, B(2.6, 0.9, 2.6), toon('#4b5a4c'), 0, 4.95, -1.4, 0.03);
    add(g, B(3.6, 0.14, 0.14), chrome, 0, 1.35, 4.95);
    add(g, B(3.6, 0.14, 0.14), chrome, 0, 0.85, 4.95);
    for (const x of [-1.2, 1.2]) add(g, B(0.14, 0.7, 0.14), chrome, x, 1.1, 4.95);
    for (const x of [-1, 1]) add(g, B(0.12, 0.55, 7.6), dark, x * 2.33, 1.05, 0.1);
    const spare = add(g, new THREE.CylinderGeometry(0.85, 0.85, 0.5, 18), dark, 0, 1.9, -4.75);
    spare.rotation.x = Math.PI / 2;
    const hub = add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.52, 8), toon('#9ea3a8'), 0, 1.9, -4.76);
    hub.rotation.x = Math.PI / 2;
  } else if (kit === 'rally') {
    // James 2026-12-06: 「造型改的流線一點，參考保時捷或是捷豹的風格」. An original sleek sports
    // coupe (no real make, badge or name): a long low hood between raised front wings, a cab set
    // well back, a smooth fastback roof running down to a rounded tail with a slim lip, wide rear
    // haunches, a full-width light bar. Same wheels, seat and steering wheel as every car.
    const W = 4.5;
    const shell = add(g, shapeUp(extrudeSide(profile([
      [-4.3, 0.62],
      [-3.95, 0.62],
      [-3.95, 1.95, -2.85, 1.95],    // rear arch
      [-1.75, 1.95, -1.75, 0.62],
      [1.75, 0.62],
      [1.75, 1.95, 2.85, 1.95],      // front arch
      [3.95, 1.95, 3.95, 0.62],
      [4.5, 0.62],
      [4.88, 0.66, 4.88, 1.05],      // rounded chin
      [4.83, 1.45, 4.3, 1.58],       // low round nose
      [3.0, 1.85, 1.9, 2.28],        // long, gently domed hood
      [-0.5, 2.42, -3.0, 2.36],      // waist
      [-4.05, 2.3, -4.45, 1.75],     // rounded, falling tail
      [-4.6, 1.1, -4.3, 0.62],
    ]), W, 0.5), { taper: 0.24, tumbleFrom: 1.5, tumble: 0.14, halfL: 5.0 }), paint, 0, 0, 0, 0.06);
    shell.receiveShadow = true;
    // the cab: tinted glass, a windscreen raked far back, a fastback sloping to the tail
    const glass = new THREE.Mesh(shapeUp(extrudeSide(profile([
      [2.05, 2.3],
      [1.0, 3.35, -0.35, 3.62],
      [-1.7, 3.72, -2.7, 3.2],
      [-3.4, 2.7, -3.95, 2.25],
      [2.05, 2.28],
    ]), W - 0.7, 0.3), { taper: 0.05, tumbleFrom: 2.4, tumble: 0.16, halfL: 5.0 }),
    new THREE.MeshLambertMaterial({ color: '#25303b', transparent: true, opacity: 0.62, depthWrite: false }));
    glass.renderOrder = 2;
    g.add(glass);
    // a body-coloured roof over the glass, flowing down the fastback
    add(g, shapeUp(extrudeSide(profile([
      [0.35, 3.52],
      [-0.7, 3.78, -1.8, 3.72],
      [-2.5, 3.6, -2.95, 3.25],
      [-2.75, 3.2],
      [-2.3, 3.5, -1.8, 3.6],
      [-0.7, 3.66, 0.3, 3.44],
      [0.35, 3.52],
    ]), W - 0.62, 0.05), { taper: 0.05, tumbleFrom: 2.4, tumble: 0.16, halfL: 5.0 }), paint, 0, 0.02, 0, 0).castShadow = true;
    // raised front wings over the wheels, and wider rear haunches
    const bulge = (x, y, z, sx, sy, sz) => {
      const m = add(g, new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), paint, x, y, z, 0.04);
      m.scale.set(sx, sy, sz);
    };
    for (const sd of [-1, 1]) {
      bulge(sd * 1.6, 1.62, 3.0, 0.6, 0.6, 1.6);
      bulge(sd * 1.55, 1.6, -2.75, 0.75, 0.68, 1.85);
    }
    // slim lamps leaning back on the front wings, a full-width light bar on the tail
    const lamp = new THREE.MeshBasicMaterial({ color: '#fff7dc' });
    const red = new THREE.MeshBasicMaterial({ color: '#d8352f' });
    for (const sd of [-1, 1]) {
      const l = add(g, new THREE.SphereGeometry(1, 16, 10), lamp, sd * 1.45, 1.76, 4.1);
      l.scale.set(0.5, 0.3, 0.7);
      l.rotation.x = -0.3;
      const rim = add(g, new THREE.SphereGeometry(1, 16, 10), dark, sd * 1.45, 1.73, 4.05);
      rim.scale.set(0.56, 0.34, 0.7);
      rim.rotation.x = -0.3;
      add(g, B(0.42, 0.2, 0.38), paint, sd * 2.25, 2.55, 1.35); // small mirrors
    }
    add(g, B(2.9, 0.34, 0.3), dark, 0, 1.8, -4.8).rotation.x = -0.5;
    add(g, B(2.7, 0.14, 0.3), red, 0, 1.82, -4.85).rotation.x = -0.5;
    add(g, B(3.0, 0.08, 0.45), paint, 0, 2.3, -4.5, 0.03).rotation.x = 0.2; // the lip on the tail
    // dark intakes low in the nose, a diffuser and twin round pipes under the tail
    for (const x of [-1.25, 0, 1.25]) add(g, new THREE.CapsuleGeometry(0.16, x ? 0.55 : 0.9, 4, 8).rotateZ(Math.PI / 2), dark, x, 0.98, 5.08);
    add(g, B(3.4, 0.3, 0.35), dark, 0, 0.78, -4.68);
    for (const x of [-0.55, 0.55]) {
      const pipe = add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.3, 14), chrome, x, 0.8, -4.82);
      pipe.rotation.x = Math.PI / 2;
    }
  }
}

// the scooter kit sits in the scooter's own unscaled units (×S)
export function scooterKit(g, kit, paint) {
  if (!kit) return;
  const k = new THREE.Group();
  k.scale.setScalar(S);
  g.add(k);
  const dark = toon('#2a2b2f');
  if (kit === 'city') {
    // a tall windscreen, a top box on the rack
    const glass = new THREE.MeshLambertMaterial({ color: '#cfe6f0', transparent: true, opacity: 0.55, depthWrite: false });
    const ws = add(k, B(1.15, 1.3, 0.06), glass, 0, 3.95, 1.78);
    ws.rotation.x = -0.32;
    ws.renderOrder = 2;
    add(k, B(1.1, 0.8, 0.95), paint, 0, 2.6, -2.3, 0.04);
    add(k, B(1.12, 0.1, 0.97), dark, 0, 2.25, -2.3);
  } else if (kit === 'electric') {
    // a glowing strip round the floor and tail, a little charging-plug badge
    const glow = new THREE.MeshBasicMaterial({ color: '#5fe0b6' });
    for (const x of [-1, 1]) add(k, B(0.06, 0.08, 2.0), glow, x * 0.6, 0.74, 0.35);
    const ring = add(k, new THREE.TorusGeometry(0.62, 0.05, 6, 20), glow, 0, 1.25, -1.35);
    ring.rotation.y = Math.PI / 2;
    ring.scale.set(1, 1, 1.9);
    add(k, B(0.3, 0.3, 0.06), glow, 0, 2.0, 1.55);
  } else if (kit === 'sport') {
    // a pointed front fairing, a stripe over the tail, a short tail cowl
    const fair = add(k, new THREE.ConeGeometry(0.75, 1.4, 4), paint, 0, 2.95, 2.0, 0.04);
    fair.rotation.x = Math.PI / 2;
    fair.rotation.y = Math.PI / 4;
    fair.scale.set(1, 1, 0.6);
    add(k, B(0.25, 0.04, 2.5), toon('#d8352f'), 0, 2.0, -1.4);
    add(k, B(0.8, 0.45, 0.7), paint, 0, 2.35, -2.35, 0.03);
    for (const x of [-1, 1]) add(k, B(0.05, 0.5, 1.6), dark, x * 0.62, 1.2, 0.3);
  }
}

// a static model for the showroom: the base plus its kit, in a given colour
export function buildDisplay(kind, id, color) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  if (kind === 'car') buildHatch(body, group, color);
  else buildScooter(body, group);
  group.userData.paint?.color.set(color);
  const kitG = new THREE.Group();
  body.add(kitG);
  const m = modelOf(kind, id);
  (kind === 'car' ? carKit : scooterKit)(kitG, m.kit, group.userData.paint);
  for (const c of [...body.children]) if (c.userData.hatch && !c.visible) body.remove(c); // (so thumbnails frame the visible car)
  if (group.userData.stand) group.userData.stand.rotation.set(0, 0, 0.55);
  return group;
}
