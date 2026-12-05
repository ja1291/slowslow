import { buffOn } from './buffs.js';
import * as THREE from 'three';
import { printTexture, personHat, personFace, dressLook } from './wardrobe.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toon, withOutline } from '../parts.js';
import { HOME } from './world.js';
import { LALA_FOOD, CATALOG, MATERIALS, rotPoint, BED_LIE, BED_TOP } from './furniture.js';

// 拉拉: 林慢慢's human (James 2026-12-04). She lives in the flat and keeps to her own day:
// asleep in bed at night, otherwise watching TV from the beanbag, scrolling her phone, working at
// the computer, or pottering about. Drawn in a chunky, big-head toy style (round head about half
// her height, dot eyes, rosy cheeks), dressed like the reference: long dark hair with a full
// fringe, dark green sweatshirt, long black pleated skirt, white trainers.
//
// Her things (bed, desk with the computer, TV, beanbag) are ordinary furniture the player places
// (James 2026-12-04: the flat starts as a bare shell): she uses whatever is out, wherever it is.
// No bed yet: she sleeps on the floor with her blanket. She walks round furniture and walls,
// through the doorways (grid path).

const H = HOME.x;

const C = {
  skin: '#f7dcc8', hair: '#2b211e', top: '#30483a', skirt: '#25252a', sock: '#f4f2ec', shoe: '#f1ece2', shoeAccent: '#a8552e',
  blush: '#f2a3a0', eye: '#1d1b1b', mouth: '#7a3b33', wood: '#c79a68', dark: '#2f3036', bean: '#e0a458', duvet: '#f3efe6',
};

// ------------------------------------------------------------------ the character
// one of the family, in the same chunky big-head style: 拉拉 by default; `look` swaps colours and
// parts for 高市長 (short messy hair, clear glasses, a loose grey tee, black trousers, a bead
// bracelet and a forearm tattoo; James 2026-12-04, from his photos)
export function buildPerson(look = {}) {
  const m = (c) => toon(c);
  const colors = { ...C, ...(look.colors || {}) };
  const mats = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, m(v)]));
  // clothes with a print (stripes, checks, flowers …): the pattern as a texture
  if (look.topPrint) mats.top = m(printTexture(colors.top, look.topPrint));
  if (look.bottomPrint && !look.pants) mats.skirt = m(printTexture(colors.skirt, look.bottomPrint));
  if (look.onepiece) mats.skirt = mats.top; // 連身 (James 2026-12-05): the same cloth all the way down
  const mesh = (geo, mat, x, y, z, parent, outline = 0.03) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    if (outline) withOutline(o, outline);
    parent.add(o);
    return o;
  };
  const group = new THREE.Group(); // placed in the world
  const model = new THREE.Group(); // tipped over when lying down
  group.add(model);

  // ---- lower body: skirt from the waist, legs from the hem ----
  const waist = new THREE.Group();
  waist.position.y = 1.5;
  model.add(waist);
  const skirt = look.pants
    ? mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.5, 14), mats.skirt, 0, -0.25, 0, waist)
    : mesh(new THREE.CylinderGeometry(0.44, 0.8, 1.0, 14), mats.skirt, 0, -0.5, 0, waist);
  const legs = new THREE.Group();
  legs.position.y = -0.95;
  waist.add(legs);
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  for (const [lg, sx] of [[legL, -0.2], [legR, 0.2]]) {
    lg.position.x = sx;
    legs.add(lg);
    if (look.shorts) {
      mesh(new THREE.CylinderGeometry(0.21, 0.2, 0.42, 10), mats.skirt, 0, 0.56, 0, lg, 0.025);
      mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.7, 8), mats.skin, 0, 0.02, 0, lg, 0.02);
    } else if (look.pants) mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.95, 10), mats.skirt, 0, 0.3, 0, lg, 0.025);
    else mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 8), mats.sock, 0, -0.18, 0, lg, 0.02);
    const kind = look.shoeKind || 'sneaker';
    const shoe = mesh(new THREE.CapsuleGeometry(0.15, 0.3, 4, 8), mats.shoe, 0, kind === 'slipper' ? -0.48 : -0.42, 0.08, lg, 0.025);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.05, 1, kind === 'slipper' ? 0.35 : 0.75);
    if (kind === 'boot') mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.45, 10), mats.shoe, 0, -0.18, 0, lg, 0.025);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(kind === 'slipper' ? 0.3 : 0.33, 0.06, 0.2), mats.shoeAccent);
    stripe.position.set(0, kind === 'slipper' ? -0.42 : -0.4, kind === 'slipper' ? 0.12 : 0.02);
    lg.add(stripe);
  }

  // ---- sweatshirt, arms ----
  const torso = mesh(new THREE.CapsuleGeometry(0.5, 0.35, 6, 14), mats.top, 0, 1.85, 0, model);
  torso.scale.set(1.08, 1, 0.78);
  const patch = new THREE.Mesh(new THREE.CircleGeometry(0.07, 10), m('#f4f2ec'));
  patch.position.set(0.18, 1.98, 0.4);
  model.add(patch);
  const arms = [-1, 1].map((sd) => {
    const pivot = new THREE.Group();
    pivot.position.set(sd * 0.56, 2.2, 0);
    model.add(pivot);
    if (look.shortSleeves) {
      mesh(new THREE.CapsuleGeometry(0.19, 0.2, 4, 10), mats.top, 0, -0.18, 0, pivot);
      mesh(new THREE.CapsuleGeometry(0.12, 0.38, 4, 8), mats.skin, 0, -0.52, 0.01, pivot, 0.02);
      if (look.tattoo && sd < 0) for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.02), mats.dark); t.position.set(-0.02, -0.4 - k * 0.09, 0.12); pivot.add(t); }
      if (look.bracelet && sd > 0) { const br = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.035, 6, 14), mats.dark); br.rotation.x = Math.PI / 2; br.position.y = -0.68; pivot.add(br); }
    } else {
      const sleeve = mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 10), mats.top, 0, -0.36, 0, pivot);
      sleeve.rotation.z = sd * 0.04;
    }
    mesh(new THREE.SphereGeometry(0.15, 12, 10), mats.skin, 0, -0.78, 0.02, pivot, 0.025);
    return pivot;
  });

  // ---- head ----
  const head = new THREE.Group();
  head.position.y = 2.95;
  model.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.82, 28, 20), mats.skin, 0, 0, 0, head, 0.035);
  skull.scale.set(1.08, 0.98, 1);
  if (look.shortHair) {
    // short, thick and messy: a cap of hair with tufts sticking up and a few strands over the brow
    const cap = mesh(new THREE.SphereGeometry(0.88, 28, 16, 0, Math.PI * 2, 0, 1.15), mats.hair, 0, 0.06, -0.02, head, 0.035);
    cap.scale.set(1.1, 1.05, 1.03);
    const backHair = mesh(new THREE.SphereGeometry(0.88, 24, 12, Math.PI - 0.9, Math.PI + 1.8, 0.9, 0.9), mats.hair, 0, 0.02, -0.03, head, 0.03);
    backHair.scale.set(1.08, 1, 1);
    for (const [x, y, z, r, rx, rz] of (look.hat ? [] : [[0, 0.85, 0.15, 0.32, 0.3, 0], [-0.35, 0.78, 0.05, 0.28, 0.2, 0.4], [0.38, 0.8, 0.0, 0.3, 0.1, -0.35], [0.05, 0.75, -0.4, 0.3, -0.4, 0.1], [-0.2, 0.62, 0.55, 0.22, 0.9, 0.2], [0.25, 0.6, 0.55, 0.2, 0.9, -0.3]])) {
      const tuft = mesh(new THREE.ConeGeometry(r, 0.55, 6), mats.hair, x, y, z, head, 0.025);
      tuft.rotation.set(rx, 0, rz);
    }
    for (const sd of [-1, 1]) mesh(new THREE.SphereGeometry(0.2, 8, 6), mats.hair, sd * 0.82, 0.12, 0.05, head, 0.02).scale.set(0.6, 1.2, 1);
  } else {
    // hair: crown + full fringe, the back falling below the shoulders, two locks in front
    const crown = mesh(new THREE.SphereGeometry(0.87, 28, 16, 0, Math.PI * 2, 0, 1.22), mats.hair, 0, 0.02, 0.01, head, 0.035);
    crown.scale.set(1.08, 0.99, 1.01);
    const back = mesh(new THREE.SphereGeometry(0.9, 24, 16, Math.PI - 0.45, Math.PI + 0.9, 0, 2.15), mats.hair, 0, 0, -0.02, head, 0.035);
    back.scale.set(1.08, 1, 1);
    const fall = mesh(new THREE.CapsuleGeometry(0.62, 1.0, 6, 12), mats.hair, 0, -0.95, -0.42, head, 0.03);
    fall.scale.set(1.15, 1, 0.38);
    for (const sd of [-1, 1]) {
      const lock = mesh(new THREE.CapsuleGeometry(0.17, 0.9, 4, 8), mats.hair, sd * 0.78, -0.62, 0.12, head, 0.025);
      lock.rotation.z = -sd * 0.08;
    }
  }
  // face: dot eyes with a shine, rosy cheeks, a small smile
  const eyes = [-1, 1].map((sd) => {
    const e = new THREE.Group();
    e.position.set(sd * 0.27, -0.04, 0.775);
    e.rotation.y = sd * 0.33;
    head.add(e);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), mats.eye);
    dot.scale.set(0.085, 0.125, 0.04);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    shine.position.set(0.03, 0.05, 0.035);
    e.add(dot, shine);
    return e;
  });
  for (const sd of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mats.blush);
    cheek.scale.set(0.12, 0.065, 0.03);
    cheek.position.set(sd * 0.46, -0.2, 0.66);
    cheek.rotation.y = sd * 0.6;
    head.add(cheek);
  }
  if (look.glasses) {
    // clear frames, a little grey
    const frameMat = new THREE.MeshLambertMaterial({ color: '#c9ced2', transparent: true, opacity: 0.85 });
    for (const sd of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 6, 18), frameMat);
      rim.scale.set(1.15, 0.9, 1);
      rim.position.set(sd * 0.28, -0.03, 0.8);
      rim.rotation.y = sd * 0.3;
      head.add(rim);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.55), frameMat);
      arm.position.set(sd * 0.74, 0, 0.5);
      head.add(arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), frameMat);
    bridge.position.set(0, 0.02, 0.84);
    head.add(bridge);
  }
  if (look.face) head.add(personFace(look.face)); // 面部裝飾 (James 2026-12-05)
  if (look.hat) head.add(personHat(look.hat));
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(look.grin ? 0.11 : 0.06, 0.016, 4, 10, Math.PI), mats.mouth);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.27, 0.79);
  head.add(mouth);

  // phone, held in both hands (James 2026-12-04: the screen faced the ceiling). It hangs off the
  // model, not an arm: animateProps puts it just past the two hands every frame and turns its
  // screen (the +z face) to the eyes, whatever the pose.
  const phone = new THREE.Group();
  const ph = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.52, 0.045), mats.dark);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.45), new THREE.MeshBasicMaterial({ color: '#bfe3ff' }));
  screen.position.z = 0.026;
  phone.add(ph, screen);
  model.add(phone);
  phone.visible = false;

  // Bedclothes (James 2026-12-04: she wasn't really under them). Built standing up; they tip over
  // with her when she lies down.
  //  - in the 雙人床 she lies on the sheet under the bed's own duvet (James: 人進去那條被子不行
  //    嗎?): all that is drawn here is the `mound`, the rise in that duvet over her from shoulders
  //    to feet, in the duvet's colour and with no outline so it reads as the same cloth, and the
  //    folded sheet going up over her chest.
  //  - on the floor (no bed) she has a quilt of her own: `quilt` and `fold`.
  const blanket = new THREE.Group();
  const quilt = mesh(new RoundedBoxGeometry(2.3, 2.75, 1.45, 3, 0.45), m(colors.duvet), 0, 0.82, 0.27, blanket, 0.03);
  const fold = mesh(new RoundedBoxGeometry(2.36, 0.42, 1.25, 3, 0.18), m('#f6f4ee'), 0, 2.08, 0.15, blanket, 0);
  const mound = mesh(new THREE.SphereGeometry(1, 20, 14), m('#9cc3de'), 0, 1.0, -0.1, blanket, 0);
  mound.scale.set(1.2, 1.65, 0.9);
  const collar = mesh(new THREE.TorusGeometry(1, 0.13, 6, 16, Math.PI), m('#f6f4ee'), 0, 2.08, -0.1, blanket, 0);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(0.92, 0.62, 1.4);
  blanket.userData = { quilt, fold, mound, collar };
  model.add(blanket);
  blanket.visible = false;

  return { group, model, waist, skirt, legs, legL, legR, torso, arms, head, eyes, mouth, phone, blanket };
}

// ---- things that used to pop in and out (James 2026-12-04: 動作要有銜接動畫) ----
// The phone comes out and goes away (it grows from the hands), and its screen always faces the
// eyes. Her own quilt (on the floor) is pulled up from the feet once she is lying down and thrown
// back before she gets up: `cover` in a pose is how far up it comes (1 = to the chin). In the 雙人床
// (`bed`) it is the bed's own duvet that rises over her instead. Shared by 拉拉 and 高市長.
const _h0 = new THREE.Vector3();
const _h1 = new THREE.Vector3();
const _eye = new THREE.Vector3();
const QUILT_LEN = 2.75;
const QUILT_FOOT = 0.82 - QUILT_LEN / 2;
export function animateProps(L, cur, target, dt, { quilt = null, wide = 1, bed = false } = {}) {
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  cur.phoneK = (cur.phoneK || 0) + ((target.phone ? 1 : 0) - (cur.phoneK || 0)) * ease(target.phone ? 5 : 9);
  L.phone.visible = cur.phoneK > 0.04;
  if (L.phone.visible) {
    for (const [arm, v] of [[L.arms[0], _h0], [L.arms[1], _h1]]) { arm.updateMatrix(); v.set(0, -1.1, 0.03).applyMatrix4(arm.matrix); }
    L.phone.position.copy(_h0).add(_h1).multiplyScalar(0.5);
    L.phone.scale.setScalar(Math.max(0.05, cur.phoneK));
    L.head.updateWorldMatrix(true, false);
    _eye.set(0, 0.12, 0.6).applyMatrix4(L.head.matrixWorld);
    L.phone.lookAt(_eye);
  }
  const want = target.blanket && cur.lie > 0.85 ? (bed ? 1 : target.cover ?? 1) : 0;
  cur.cover = (cur.cover || 0) + (want - (cur.cover || 0)) * ease(want > (cur.cover || 0) ? (bed ? 4 : 2.4) : 8);
  L.blanket.visible = cur.cover > 0.06 && cur.lie > 0.55;
  if (L.blanket.visible) {
    const { quilt: q, fold, mound, collar } = L.blanket.userData;
    q.visible = fold.visible = !bed;
    mound.visible = collar.visible = bed;
    if (bed) {
      // under the bed's duvet: the duvet rises over her as she settles, and lies flat again
      // when she sits up
      if (quilt) mound.material.color.set(quilt);
      mound.scale.set(1.2, 1.65, 0.9 * cur.cover);
      if (L.skirt) L.skirt.scale.z *= 1 - 0.5 * cur.cover; // her skirt lies flat under it
      collar.scale.set(0.92, 0.62 * cur.cover, 1.4);
    } else {
      if (quilt) q.material.color.set(quilt);
      const len = QUILT_LEN * cur.cover;
      q.scale.set(wide, cur.cover, 1);
      q.position.set((wide - 1) * 1.15, QUILT_FOOT + len / 2, 0.27);
      fold.scale.x = wide;
      fold.position.set((wide - 1) * 1.15, QUILT_FOOT + len - 0.12, 0.15);
    }
  }
}
// sitting on the edge of the bed on the way in and out, and sitting up in it with the legs out
export const SIT_EDGE = { y: 0, lie: 0, skirt: -1.35, legs: 1.35, armL: [-0.25, 0.2], armR: [-0.25, -0.2], head: [0.1, 0], eyes: 1 };
export const SIT_BED = { y: 0, lie: 0, skirt: -1.35, legs: 0, armL: [-0.3, 0.3], armR: [-0.3, -0.3], head: [0.08, 0], eyes: 1 };
const smooth = (k) => k * k * (3 - 2 * k);
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
// Into bed without sliding (James 2026-12-04: 不要一瞬間完成; 2026-12-05: 用走的，不要用飛的,
// and no crawling on hands and knees either: 像喪屍跪著上床). The bed is wide, so there are two ways:
//  - her place is near the side she comes to: she sits on the edge with her back to the bed,
//    swings her legs up and shuffles over on her bottom in a few little hops, then lies back;
//  - it is on the far side (the bed against a wall): she hops up onto the bed, walks across it to
//    her place (her ordinary walk, a little slower), turns, sits down and lies back.
// Out of bed is the same played backwards.
// `floor` is where she stood, `seat` where her feet end up lying down (her head is 3 behind that),
// `face` the way she lies, `top` the height she moves at on the way (on the duvet; she lies under
// it). k: 0..1 over the whole move; out of bed runs k 1 -> 0 with out = true. `lie` is her pose's
// lie value right now: the body pivots about the hips, so lying back never slides her along.
// -> { pose: 'stand' | 'edge' | 'bed' | 'lie', heading, step (walking: move the legs) }, pos is set
const HIP = 1.5; // from her feet to her hips, lying down
const _edge = new THREE.Vector3();
const _hip = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _q = new THREE.Vector3();
function bedPoints(floor, seat, face, top) {
  _hip.set(seat.x - Math.sin(face) * HIP, top, seat.z - Math.cos(face) * HIP);
  const dx = _hip.x - floor.x;
  const dz = _hip.z - floor.z;
  const d = Math.hypot(dx, dz) || 1;
  const e = Math.min(1.5, d) / d; // the floor spot is a step out from the side of the bed
  _edge.set(floor.x + dx * e, top, floor.z + dz * e);
  // the way across: straight in over the bed first, then up it to her place (round the feet of
  // whoever is already lying on the near side, not through them)
  const fx = Math.sin(face);
  const fz = Math.cos(face);
  const along = (_hip.x - _edge.x) * fx + (_hip.z - _edge.z) * fz;
  _mid.set(_hip.x - fx * along, top, _hip.z - fz * along);
  return Math.atan2(-dx, -dz); // sitting on the edge she faces away from the bed
}
// her hips at e along the way across (into _q), and the heading of the way in at that point
function acrossAt(e) {
  const a = (1 - e) * (1 - e);
  const b = 2 * e * (1 - e);
  _q.set(_edge.x * a + _mid.x * b + _hip.x * e * e, _hip.y, _edge.z * a + _mid.z * b + _hip.z * e * e);
  let tx = (1 - e) * (_mid.x - _edge.x) + e * (_hip.x - _mid.x);
  let tz = (1 - e) * (_mid.z - _edge.z) + e * (_hip.z - _mid.z);
  if (Math.hypot(tx, tz) < 0.05) { tx = _hip.x - _edge.x; tz = _hip.z - _edge.z; }
  return Math.atan2(tx, tz);
}
const NEAR = 3.3; // up to this far from the edge she shuffles over sitting; further, she walks
const T_UP = 0.9; // onto the edge (or the hop up onto the bed: T_HOP)
const T_HOP = 0.75;
const T_TURN = 0.9; // walking: turning round and sitting down at her place
const T_BACK = 0.75;
const HOP = 0.9; // how far one shuffle on her bottom takes her
const acrossLen = () => (_edge.distanceTo(_mid) + _mid.distanceTo(_hip)) * 0.9;
const isNear = () => _edge.distanceTo(_hip) <= NEAR;
const acrossTime = () => (isNear() ? 0.45 + _edge.distanceTo(_hip) / 1.5 : 0.2 + acrossLen() / 2.3);
export function bedTime(floor, seat, face) {
  bedPoints(floor, seat, face, seat.y);
  return isNear() ? T_UP + acrossTime() + T_BACK : T_HOP + acrossTime() + T_TURN + T_BACK;
}
export function bedMove(pos, floor, floorH, seat, face, k, out = false, top = seat.y, lie = 0) {
  const away = bedPoints(floor, seat, face, top);
  const near = isNear();
  const ta = acrossTime();
  const t1 = near ? T_UP : T_HOP;
  const tt = near ? 0 : T_TURN;
  const total = t1 + ta + tt + T_BACK;
  const k1 = t1 / total;
  const k2 = (t1 + ta) / total;
  const k3 = (t1 + ta + tt) / total;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  let pose;
  let heading;
  let step = false;
  if (k < k1) {
    const e = smooth(k / k1);
    _q.lerpVectors(floor, _edge, e);
    if (near) {
      // up onto the edge with her back to the bed
      pose = e > (out ? 0.55 : 0.3) ? 'edge' : 'stand';
      heading = turnTo(floorH, away, Math.min(1, e * 1.4));
    } else {
      // a hop up onto the bed, facing it (down off it, facing out)
      _q.y = top * e + Math.sin(Math.PI * e) * 0.7;
      pose = 'stand';
      heading = out ? turnTo(floorH, away, Math.min(1, e * 2)) : turnTo(floorH, away + Math.PI, Math.min(1, (k / k1) * 4));
    }
  } else if (k < k2) {
    const e = (k - k1) / (k2 - k1);
    if (near) {
      // legs up and round, then over on her bottom in little hops
      const d = _edge.distanceTo(_hip);
      const n = Math.max(1, Math.round(d / HOP));
      const f = e * n - Math.floor(Math.min(e * n, n - 1e-6));
      const i = Math.floor(Math.min(e * n, n - 1e-6));
      _q.lerpVectors(_edge, _hip, (i + smooth(f)) / n);
      _q.y = top + Math.sin(Math.PI * f) * 0.16;
      const turnK = clamp((e * ta) / 0.6);
      pose = out && turnK < 0.5 ? 'edge' : 'bed';
      heading = turnTo(away, face, turnK);
    } else {
      const h = acrossAt(e);
      pose = 'stand';
      heading = out ? h + Math.PI : h;
      step = true;
    }
  } else if (k < k3) {
    // walking: at her place she turns to put her head at the pillow and sits down
    const e = (k - k2) / (k3 - k2);
    const h = acrossAt(1);
    if (out) { pose = e > 0.5 ? 'bed' : 'stand'; heading = turnTo(h + Math.PI, face, smooth(clamp(e / 0.5))); } else { pose = e > 0.45 ? 'bed' : 'stand'; heading = turnTo(h, face, smooth(clamp(e / 0.5))); }
  } else {
    _q.copy(_hip);
    pose = out ? 'bed' : 'lie';
    heading = face;
  }
  // lying back her feet go out ahead of her hips, and she sinks from the top of the duvet to under it
  const l = Math.max(0, lie);
  pos.set(_q.x + Math.sin(heading) * HIP * l, _q.y + (_q.y > 0.5 ? (seat.y - top) * l : 0), _q.z + Math.cos(heading) * HIP * l);
  if (!out && k >= 1) pos.copy(seat);
  return { pose, heading, step };
}

// change someone's clothes: rebuild the model inside the same group, keep the rig references fresh
export function restyle(L, look) {
  const n = buildPerson(look);
  const phoneOn = L.phone.visible;
  const blanketOn = L.blanket.visible;
  L.group.remove(L.model);
  L.model.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  n.group.remove(n.model);
  L.group.add(n.model);
  for (const k of ['model', 'waist', 'skirt', 'legs', 'legL', 'legR', 'torso', 'arms', 'head', 'eyes', 'mouth', 'phone', 'blanket']) L[k] = n[k];
  L.phone.visible = phoneOn;
  L.blanket.visible = blanketOn;
}

// ------------------------------------------------------------------ her furniture
// the TV and the computer screens (canvases on the placed furniture), drawn while in use
export const screenOff = (s) => { s.g.fillStyle = '#15171b'; s.g.fillRect(0, 0, 64, 40); s.tex.needsUpdate = true; };
export function drawTv(s, t) {
  const k = Math.floor(t * 0.4);
  const hues = [200, 30, 120, 330, 50];
  const g = s.g;
  g.fillStyle = `hsl(${hues[k % hues.length]},45%,55%)`;
  g.fillRect(0, 0, 64, 40);
  g.fillStyle = `hsl(${hues[(k + 2) % hues.length]},50%,35%)`;
  g.fillRect(0, 26, 64, 14);
  g.fillStyle = '#fff6d6';
  g.beginPath();
  g.arc(20 + ((t * 9) % 30), 20 + Math.sin(t * 3) * 3, 5, 0, Math.PI * 2);
  g.fill();
  s.tex.needsUpdate = true;
}
export function drawPc(s, t) {
  const g = s.g;
  g.fillStyle = '#9fc4d9';
  g.fillRect(0, 0, 64, 40);
  g.fillStyle = '#f4f2ec';
  g.fillRect(6, 5, 38, 28);
  g.fillStyle = '#6b7f8c';
  const lines = 3 + (Math.floor(t * 1.5) % 5);
  for (let i = 0; i < lines; i++) g.fillRect(9, 9 + i * 4, 10 + ((i * 13) % 22), 2);
  if (Math.floor(t * 2) % 2) g.fillRect(9 + ((lines * 7) % 20), 9 + lines * 4, 2, 3);
  g.fillStyle = '#e0a458';
  g.fillRect(48, 8, 10, 8);
  s.tex.needsUpdate = true;
}

// ------------------------------------------------------------------ walking about
export const G = 0.5; // path grid
// how far her path keeps from furniture and walls (James 2026-12-04: people walked into walls and
// through furniture indoors). Her skirt is 0.8 across from the middle, so the squares she walks on
// stay that far from anything solid; a doorway still leaves its middle line free.
export const PAD = { furniture: 0.8, wall: 0.6 };
export const X0 = -13.5;
export const Z0 = -9.5;
export const NX = 55;
export const NZ = 39;
// is there floor to stand on there? (inside the room, nothing on it)
// Where someone can climb onto the big bed from, in the bed's own frame, nearest their place
// first: their own side, the foot of the bed, then round the other side. (James 2026-12-05: the
// one they can actually walk to, so nobody has to be put in bed by magic.)
export const bedEntries = (seatX) => {
  const own = Math.sign(seatX) || 1;
  // (her own side: right beside where her hips will be, so it is only a short shuffle over)
  return [[own * 6.2, -1.9], [own * 6.2, 2.8], [seatX, 5.8], [-seatX, 5.8], [-own * 6.2, 2.8]];
};
export function freeCell(blocked, x, z) {
  const i = Math.round((x - X0) / G);
  const j = Math.round((z - Z0) / G);
  return i >= 0 && j >= 0 && i < NX && j < NZ && !blocked[j * NX + i];
}
export function findPath(blocked, sx, sz, tx, tz) {
  const ci = (x, z) => [Math.round((x - X0) / G), Math.round((z - Z0) / G)];
  let [ax, az] = ci(sx, sz);
  const [bx, bz] = ci(tx, tz);
  const ok = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && !blocked[j * NX + i];
  if (!ok(bx, bz)) return null;
  // starting inside furniture (getting off the bed, a chair, something put down on her):
  // step out to the nearest free square first
  if (!ok(ax, az)) {
    let found = null;
    for (let r = 1; r < 14 && !found; r++) {
      for (let dj = -r; dj <= r && !found; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !ok(ax + di, az + dj)) continue;
        found = [ax + di, az + dj];
        break;
      }
    }
    if (!found) return null;
    [ax, az] = found;
  }
  const key = (i, j) => j * NX + i;
  const gS = new Float32Array(NX * NZ).fill(Infinity);
  const from = new Int32Array(NX * NZ).fill(-1);
  const open = [[0, ax, az]];
  gS[key(ax, az)] = 0;
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, i, j] = open.splice(bi, 1)[0];
    if (i === bx && j === bz) break;
    for (const [di, dj, c] of dirs) {
      const ni = i + di;
      const nj = j + dj;
      if (!ok(ni, nj) || (di && dj && (!ok(i + di, j) || !ok(i, j + dj)))) continue;
      const g = gS[key(i, j)] + c;
      if (g < gS[key(ni, nj)]) {
        gS[key(ni, nj)] = g;
        from[key(ni, nj)] = key(i, j);
        open.push([g + Math.hypot(bx - ni, bz - nj), ni, nj]);
      }
    }
  }
  if (gS[key(bx, bz)] === Infinity) return null;
  const pts = [];
  for (let k = key(bx, bz); k !== -1; k = from[k]) pts.push([X0 + (k % NX) * G, Z0 + Math.floor(k / NX) * G]);
  pts.reverse();
  // keep only the turns
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [out[out.length - 1], pts[i], pts[i + 1]];
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) !== 0) out.push(b);
  }
  out.push(pts[pts.length - 1]);
  out.push([tx, tz]);
  return out;
}

const LINES = {
  tv: ['小咪要一起看嗎？', '這集好好笑。', '小咪不要擋電視啦～'],
  pc: ['我在工作，等一下陪你玩～', '小咪不要踩鍵盤喔。', '再一下下就好。'],
  phone: ['小咪你看，這隻貓好像你！', '要不要拍一張？', '嘿嘿。'],
  wander: ['小咪～', '今天吃飽了嗎？', '你又跑去哪裡玩了？'],
  pet: ['好乖好乖～', '小咪最可愛了。', '呼嚕嚕～是在撒嬌嗎？', '要摸肚肚嗎？不要咬我喔。'],
  sleepy: ['嗯……小咪……', 'Zzz……'],
  // at the stove and the sink (James 2026-12-05)
  cook: ['小咪不要靠近爐子喔，很燙。', '加一點醬油……', '好香～快好了。'],
  collect: ['碗盤收一收～', '這個盤子是誰的？'],
  wash: ['洗碗好冰……', '下次換市長洗。', '小咪不要跳上來，會濕掉。'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// a line from the pool that is not the one said last time (James 2026-12-05 「連續抱怨幾次 文本種類
// 可以再多一點」)
const lastSaid = {};
export function pickNew(key, pool) { let i = Math.floor(Math.random() * pool.length); if (pool.length > 1 && i === lastSaid[key]) i = (i + 1) % pool.length; lastSaid[key] = i; return pool[i]; }

export function createLala(scene, { door = null, city, home, bubbles, needs, player, game, save, phone, clock, isHome, atWork = () => false, walls = () => [], gift = null, bedWhere = () => null }) {
  void city;
  const L = buildPerson();
  scene.add(L.group);
  const pos = new THREE.Vector3(H + 1, 0, 2);
  let heading = 0;
  let state = null; // { kind: 'walk'|'settle'|'do'|'getup', ... }
  let last = null;
  let walkPhase = 0;
  let lineCool = 4;
  let petCool = 0;
  let hold = null; // testing: stay on this activity
  let stuck = 0; // tries in a row with no way through
  const speaker = { x: 0, z: 0 };
  const solid = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 3.8, z: 0 }, enabled: true, person: true };

  // ---- poses (all angles in radians) ----
  const P = {
    stand: { y: 0, lie: 0, skirt: 0, legs: 0, armL: [0, 0.1], armR: [0, -0.1], head: [0, 0], eyes: 1, phone: false, blanket: false },
    sitTv: { y: 0, lie: 0, skirt: -1.35, legs: 1.35, armL: [-0.55, 0.45], armR: [-0.55, -0.45], head: [0.05, 0], eyes: 1 },
    sitPc: { y: 0, lie: 0, skirt: -1.35, legs: 1.35, armL: [-1.15, 0.18], armR: [-1.15, -0.18], head: [0.12, 0], eyes: 1 },
    phoneSit: { y: 0, lie: 0, skirt: -1.35, legs: 1.35, armL: [-1.2, 0.36], armR: [-1.2, -0.36], head: [0.38, 0], eyes: 1, phone: true },
    lie: { y: 0, lie: 1, skirt: 0, legs: 0, armL: [0, 0.15], armR: [0, -0.15], head: [0, 0], eyes: 0, blanket: true },
    // on her back under the duvet to the chest, both arms out holding the phone up over her
    // collarbone, chin tucked to look at it (the pillow props her head)
    phoneLie: { y: 0, lie: 1, skirt: 0, legs: 0, armL: [-1.5, 0.36], armR: [-1.5, -0.36], head: [0.34, 0], eyes: 1, phone: true, blanket: true, cover: 0.8 },
    sitEdge: SIT_EDGE,
    sitBed: SIT_BED,
    pet: { y: 0, lie: 0, skirt: 0, legs: 0, armL: [-0.3, 0.2], armR: [-1.05, -0.15], head: [0.4, 0], eyes: 1 },
    eat: { y: 0, lie: 0, skirt: 0, legs: 0, armL: [-1.2, 0.3], armR: [-1.9, -0.25], head: [0.1, 0], eyes: 1 },
  };
  P.lieOpen = { ...P.lie, blanket: false, eyes: 1 }; // lying there awake, the blanket thrown back
  const seatTmp = new THREE.Vector3();
  const BED_POSE = { stand: P.stand, edge: P.sitEdge, bed: P.sitBed, lie: P.lieOpen };
  // at the stove or the sink (James 2026-12-05): standing, hands on the work, looking down at it
  P.chore = { ...P.stand, armL: [-1.1, 0.35], armR: [-1.3, -0.3], head: [0.35, 0] };
  const cur = JSON.parse(JSON.stringify(P.stand));
  let target = P.stand;

  function blockedGrid() {
    const b = new Uint8Array(NX * NZ);
    // furniture with room to pass, and the walls (closer: doorways are narrow)
    const rects = [...home.floorRects().map((r) => [...r, PAD.furniture]), ...walls().map((r) => [...r, PAD.wall])];
    for (const [x0, x1, z0, z1, pad] of rects) {
      for (let j = 0; j < NZ; j++) {
        const z = Z0 + j * G;
        if (z < z0 - pad || z > z1 + pad) continue;
        for (let i = 0; i < NX; i++) {
          const x = X0 + i * G;
          if (x >= x0 - pad && x <= x1 + pad) b[j * NX + i] = 1;
        }
      }
    }
    return b;
  }

  // bedtime by the game clock: 23:30 to 07:30
  function sleepTime() {
    const m = clock.dayMin;
    // told to go to bed: she does, and sleeps for however long she sleeps
    if (S().sleepUntil && clock.total < S().sleepUntil) return true;
    return m >= 1410 || m < 450;
  }
  function choose() {
    if (sleepTime()) return 'sleep';
    const h = clock.hour;
    const w = { tv: 3, pc: h >= 9 && h < 18 ? 4 : 2, phone: h >= 22 ? 4 : 2, wander: 1.2 };
    // only what her furniture allows (no TV out yet: no TV)
    if (!first('tvStand') || !first('beanbag')) delete w.tv;
    if (!first('lalaDesk')) delete w.pc;
    if (!first('bigBed') && !first('beanbag')) w.wander += w.phone, delete w.phone;
    if (last && last !== 'wander' && w[last]) w[last] *= 0.25;
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) return k; }
    return 'tv';
  }
  const lx = () => pos.x - H; // flat-local position

  // ---- where each activity happens: from the furniture that's out ----
  // -> { at: [x, z] to walk to, x, y, z, face, pose, screen?, cuddle? } in flat-local coords
  function place(p, spot, pose) {
    const r = p.rec;
    const [ax, az] = rotPoint(spot.at[0], spot.at[1], r.q);
    const [sx, sz] = rotPoint(spot.seat[0], spot.seat[2], r.q);
    return { at: [r.x + ax, r.z + az], x: r.x + sx, y: spot.seat[1] + (r.y || 0), z: r.z + sz, face: spot.face + (r.q * Math.PI) / 2, pose: spot.pose || pose };
  }
  const first = (id) => home.placedOf(id)[0] || null;
  let floorBed = null; // where she rolled out her blanket
  // 打地鋪 because this house has no bed in its main room (James 2026-12-05 「為什麼拉拉都是在客廳打
  // 地鋪」: nothing said why). Once a night she says so, and every third night she texts where a bed
  // is to be had: in the storeroom, in another room of the house, or at 家具館.
  function noBedHint() {
    const st = S();
    const night = clock.dayMin < 720 ? clock.day - 1 : clock.day;
    if (st.noBedNight === night || first('bigBed')) return;
    st.noBedNight = night;
    const w = bedWhere() || {};
    const how = w.stored ? '倉庫裡有一張雙人床，按「布置」幫我擺到主屋好嗎？' : w.room ? `床放在${w.room}，我們睡不到那邊。按「布置」收起來，改擺到主屋好嗎？` : '大遠百 1F 家具館有賣雙人床，幫我們買一張好嗎？';
    if (isHome()) bubbles.show(speaker, '這個家沒有床……今天先打地鋪。', headY() + 1.6, 4);
    if (st.noBedText == null || night - st.noBedText >= 3) { st.noBedText = night; phone.receive('lala', `這個家的主屋沒有床，我跟市長先打地鋪🥲 ${how}🙏`); }
    save.update({ lala: st });
  }
  let bedShut = 0; // no way to the bed until then (performance.now()): she sleeps on the floor
  function freeFloorSpot() {
    const grid = blockedGrid();
    const free = (x, z) => {
      for (let zz = z - 2.5; zz <= z + 2.5; zz += G) for (let xx = x - 1; xx <= x + 1; xx += G) {
        const i = Math.round((xx - X0) / G);
        const j = Math.round((zz - Z0) / G);
        if (i < 0 || j < 0 || i >= NX || j >= NZ || grid[j * NX + i]) return false;
      }
      return true;
    };
    let best = null;
    for (let z = -6; z <= 7; z += 1) for (let x = -12; x <= 10; x += 1) {
      if (!free(x, z) || !findPath(grid, lx(), pos.z, x + 1.8, z)) continue;
      const d = Math.hypot(x - lx(), z - pos.z);
      if (!best || d < best.d) best = { x, z, d };
    }
    return best;
  }
  // Her place in the big bed, and which side she gets in from: her own side when there is floor to
  // stand on there, else round the other (the bed against a wall). (James 2026-12-04)
  function bedSpot(bed, spot, pose) {
    const grid = blockedGrid();
    const onBed = pos.y > 0.5; // already on it: no walking to plan
    let s = null;
    let fallback = null;
    for (const at of bedEntries(spot.seat[0])) {
      const t = place(bed, { ...spot, at }, pose);
      fallback = fallback || t;
      if (!freeCell(grid, t.at[0], t.at[1])) continue;
      s = s || t;
      if (onBed || findPath(grid, lx(), pos.z, t.at[0], t.at[1])) { s = t; break; }
    }
    s = s || fallback;
    s.quilt = '#9cc3de'; // under the bed's own blue duvet
    s.top = s.y + BED_TOP - BED_LIE; // on top of it on the way in and out
    return s;
  }
  // 做飯、洗碗 (James 2026-12-05): standing in front of the stove, or of the sink / dishwasher
  let choreDone = null;
  let onMeal = null;
  let onGive = null; // a 想吃 wish for this food comes true (James 2026-12-05)
  // 收碗盤 (James 2026-12-05): bending over the dishes left where they ate, from whichever side is free
  let collectAt = null;
  function collectSpot() {
    if (!collectAt) return null;
    const x = collectAt.x - H;
    const z = collectAt.z;
    const grid = blockedGrid();
    for (const [dx, dz] of [[0, 1.4], [0, -1.4], [1.4, 0], [-1.4, 0], [1, 1], [-1, -1]]) {
      if (!freeCell(grid, x + dx, z + dz)) continue;
      return { at: [x + dx, z + dz], x: x + dx, y: 0, z: z + dz, face: Math.atan2(-dx, -dz), pose: 'chore' };
    }
    return { at: [x, z + 1.4], x, y: 0, z: z + 1.4, face: Math.PI, pose: 'chore' };
  }
  function choreSpot(act) {
    const sink = first('kitchenCounter');
    const piece = act === 'cook' ? first('gasStove') : sink || first('dishwasher');
    if (!piece) return null;
    const x = act === 'wash' && piece === sink ? -0.7 : 0;
    return place(piece, { at: [x, 2.1], seat: [x, 0, 2.1], face: Math.PI }, 'chore');
  }
  function spotFor(act) {
    if (act === 'cook' || act === 'wash') return choreSpot(act);
    if (act === 'collect') return collectSpot();
    const bed = first('bigBed');
    const bean = first('beanbag');
    if (act === 'sleep') {
      if (bed && performance.now() > bedShut) { const s = bedSpot(bed, CATALOG.bigBed.lala.sleep, 'lie'); const c = CATALOG.bigBed.lala.cuddle; const [cx, cz] = rotPoint(c[0], c[2], bed.rec.q); s.cuddle = [bed.rec.x + cx, c[1], bed.rec.z + cz, c[3] + (bed.rec.q * Math.PI) / 2]; return s; }
      if (!floorBed) floorBed = freeFloorSpot();
      if (!floorBed) return null;
      const { x, z } = floorBed;
      return { at: [x + 1.8, z], x, y: 0.25, z, face: 0, pose: 'lie', cuddle: [x + 0.4, 0.4, z - 1.8, Math.PI] };
    }
    if (act === 'phone') {
      if (bed) return bedSpot(bed, CATALOG.bigBed.lala.phone, 'phoneLie');
      if (bean) return place(bean, CATALOG.beanbag.lala.phone, 'phoneSit');
      return null;
    }
    if (act === 'tv') {
      const tv = first('tvStand');
      if (!tv || !bean) return null;
      const s = place(bean, CATALOG.beanbag.lala.tv, 'sitTv');
      s.face = Math.atan2(tv.rec.x - s.x, tv.rec.z - s.z);
      s.screen = tv.group.userData.screen;
      return s;
    }
    if (act === 'pc') {
      const desk = first('lalaDesk');
      if (!desk) return null;
      const s = place(desk, CATALOG.lalaDesk.lala.pc, 'sitPc');
      s.screen = desk.group.userData.screen;
      return s;
    }
    return null;
  }

  // in bed, on the beanbag, at the desk: she gets up from there properly before anything else
  const seated = () => state.kind === 'do' && !!state.spot && (pos.y > 0.5 || cur.lie > 0.5);
  const then = (next) => (typeof next === 'function' ? next() : go(next));
  function go(act, instant = false) {
    if (!instant && seated()) { if (!sameSpot(act)) getUp(act); return; } // (James 2026-12-04: no popping out of bed)
    if (!instant && offBed(act)) return; // half way in or out: finish that first
    last = act;
    if (act === 'wander') {
      const grid = blockedGrid();
      for (let tries = 0; tries < 30; tries++) {
        const tx = -10 + Math.random() * 20;
        const tz = -1 + Math.random() * 9;
        const path = findPath(grid, lx(), pos.z, tx, tz);
        if (path) { state = { kind: 'walk', path, i: 0, act, then: { kind: 'do', act, t: 0, dur: 6 + Math.random() * 6 } }; return; }
      }
      state = { kind: 'do', act, t: 0, dur: 5 };
      return;
    }
    if (act !== 'sleep') floorBed = null;
    const s = spotFor(act);
    if (!s) { if (act !== 'wander') return go('wander', instant); state = { kind: 'do', act: 'wander', t: 0, dur: 6 }; return; }
    const settle = { kind: 'settle', act, spot: s, t: 0, from: pos.clone(), fromH: heading };
    if (instant) {
      pos.set(H + s.x, s.y, s.z);
      heading = s.face;
      target = P[s.pose];
      Object.assign(cur, JSON.parse(JSON.stringify(target)));
      state = { kind: 'do', act, spot: s, t: 0, dur: durFor(act) };
      return;
    }
    const path = findPath(blockedGrid(), lx(), pos.z, s.at[0], s.at[1]);
    if (!path) {
      // her way there is blocked (furniture, a wall with no door): pick something else, else
      // just appear there
      const other = ['tv', 'pc', 'phone'].find((a) => { if (a === act) return false; const o = spotFor(a); return o && findPath(blockedGrid(), lx(), pos.z, o.at[0], o.at[1]); });
      if (other && act !== 'sleep') return go(other);
      // no way there right now (the cat or something new in the way): wait a little and try again.
      // (James 2026-12-05: she is never popped across the room any more.) If it stays shut (walled
      // in, furniture all round the bed) she sleeps on the floor where she can get to, and gives
      // up on anything else.
      if (++stuck < 4) { state = { kind: 'do', act: 'wander', t: 0, dur: 3, retry: act }; return; }
      stuck = 0;
      if (act === 'sleep' && s.top != null) {
        bedShut = performance.now() + 120000;
        if (isHome()) bubbles.show(speaker, '走不到床那邊……今天先睡地上好了。', headY() + 1.6, 3);
        return go('sleep');
      }
      return go('wander');
    }
    stuck = 0;
    state = { kind: 'walk', path, i: 0, act, then: settle };
  }
  const durFor = (act) => (act === 'cook' ? 24 : act === 'wash' ? 20 : act === 'collect' ? 3 : act === 'sleep' ? 30 : 50 + Math.random() * 70);

  // In bed, or half way in or out of it: that move finishes first, then `f` (a function, or what
  // to do next). (James 2026-12-05: nobody steps off the bed through the air.)
  function offBed(f) {
    if (state.kind === 'getup') { state.next = f; return true; }
    if (state.kind === 'settle' && pos.y > 0.3) { state.after = f; return true; }
    if (seated()) { getUp(f); return true; }
    return false;
  }
  function getUp(next) {
    const s = state.spot || { at: [lx(), pos.z] };
    const bed = cur.lie > 0.5 && pos.y > 1;
    state = { kind: 'getup', t: 0, from: pos.clone(), fromH: heading, to: new THREE.Vector3(H + s.at[0], 0, s.at[1]), next, bed, top: s.top };
    state.toH = Math.atan2(state.to.x - pos.x, state.to.z - pos.z);
    if (!bed) target = P.stand;
  }
  // the same place in the same bed (asleep <-> on the phone): no getting up and lying down again,
  // just the pose changes where she is
  function sameSpot(next) {
    const a = state.spot;
    const b = a && spotFor(next);
    if (!b || !a.pose || Math.hypot(a.x - b.x, a.z - b.z) > 0.2 || Math.abs(a.y - b.y) > 0.2) return false;
    b.at = a.at; // she gets out the side she got in
    state = { kind: 'do', act: next, spot: b, t: 0, dur: durFor(next) };
    last = next;
    target = P[b.pose];
    return true;
  }

  // ---- her meals (James 2026-12-04): three a day by the game clock (08:00, 12:00, 18:30). At
  // each mealtime she messages the cat what she'd like; the cat brings it home, or, when the cat
  // is out (at work, say), orders it delivered from the phone. Unfed, she nudges after an hour and
  // phones after a couple more. Hunger runs down about 8 an hour (2 asleep), game time.
  const HUNGRY = 35;
  // lunch and dinner every day; now and then 下午茶 or 消夜 as well (James 2026-12-04: she was
  // hungry far too often)
  const MEALS = [[720, '午餐'], [1110, '晚餐']];
  const EXTRAS = [[930, '下午茶', 0.3], [1320, '消夜', 0.25]];
  if (!save.data.lala) save.update({ lala: { hunger: 80 } });
  const S = () => save.data.lala;
  let lastMin = clock.total;
  function ask() {
    const st = S();
    const keys = Object.keys(LALA_FOOD).filter((k) => LALA_FOOD[k].fill >= 35 && !LALA_FOOD[k].home && !LALA_FOOD[k].festival);
    st.want = keys[Math.floor(Math.random() * keys.length)];
    st.asked = 1;
    st.lastAsk = clock.total;
    st.called = false;
    const f = LALA_FOOD[st.want];
    const meal = st.meal || '飯';
    phone.receive('lala', pick([`小咪～${meal}時間到了😋 可以幫我買${f.name}嗎？巷口那家有賣！`, `小咪小咪，${meal}想吃${f.name}……拜託🙏`, `肚子餓了，${meal}可以吃${f.name}嗎？`]), quick());
  }
  // replies on the phone: when the cat isn't home, it can have the food delivered
  function quick() {
    const st = S();
    if (!st.want) return null;
    const f = LALA_FOOD[st.want];
    const out = [];
    if (!isHome() && !st.delivery) out.push({ text: `幫你叫外送（${f.name} ${f.price}＋外送費 3 條）`, act: orderDelivery });
    out.push({ text: '好，等我買回去！', then: '最愛小咪了❤️' });
    return out;
  }
  function orderDelivery() {
    const st = S();
    if (!st.want || st.delivery) return '已經叫了，再等一下下。';
    const f = LALA_FOOD[st.want];
    if (save.data.fish < f.price + 3) return { me: '小魚乾不夠……', them: '沒關係～我先吃餅乾撐一下🥲' };
    save.addFish(-(f.price + 3));
    st.delivery = { key: st.want, at: clock.total + 30 };
    onGive?.(LALA_FOOD[st.want].name); // a meal the cat paid for counts (孝親費, James 2026-12-05)
    save.update({ lala: st });
    game.say(`幫拉拉叫了${f.name}外送，大概半小時到。`);
    return { me: `幫你叫了${f.name}外送，半小時左右到！`, them: '哇！謝謝小咪！我去門口等🥹' };
  }
  phone.setAction?.(() => {
    const st = S();
    if (!st.want || st.delivery || isHome()) return null;
    return { label: `🛵 幫拉拉叫外送（${LALA_FOOD[st.want].name}）`, run: orderDelivery };
  });
  let hungerTick = 0;
  function hungerUpdate(dt) {
    const st = S();
    const now = clock.total;
    if (trip) { // away on a trip (or out at the 便當攤): no meals, no schedule messages
      lastMin = now;
      // she eats out (James 2026-12-05 「拉拉不在家卻喊肚子餓」): nothing asked of the cat, and every mealtime
      // that comes round while she's out counts as eaten, so she doesn't come back starving
      if (st.want && !st.delivery) { st.want = null; st.asked = 0; st.called = false; }
      const dm = clock.dayMin;
      if (!st.meals || st.meals.day !== clock.day) st.meals = { day: clock.day, done: [], extra: [] };
      for (const [at, name] of [...MEALS, ...(st.meals.extra || [])]) if (dm >= at && dm < at + 240 && !st.meals.done.includes(name)) st.meals.done.push(name);
      st.hunger = Math.max(st.hunger, 70);
      st.lastAsk = now;
      return;
    }
    const gm = Math.max(0, now - lastMin); // game minutes since last frame
    lastMin = now;
    const asleep = state.kind === 'do' && state.act === 'sleep';
    // 家人別吵!! (James 2026-12-05, buffs.js): she gets hungry half as fast, so half the meals
    const calm = buffOn('familyHunger');
    st.hunger = Math.max(3, st.hunger - (gm / 60) * (asleep ? 2 : 8) * (calm ? 0.5 : 1));
    hungerTick -= dt;
    if (hungerTick > 0) return;
    hungerTick = 2;
    chatSchedule();
    // a delivery arriving
    if (st.delivery && now >= st.delivery.at) {
      const key = st.delivery.key;
      const f = LALA_FOOD[key];
      st.delivery = null;
      eat(key, f);
      phone.receive('lala', pick([`外送到了！${f.name}好好吃😋 謝謝小咪❤️`, `收到${f.name}了～小咪工作辛苦了！`]));
      save.update({ lala: st });
      return;
    }
    if (asleep) return;
    // mealtimes
    const dm = clock.dayMin;
    const day = clock.day;
    if (!st.meals || st.meals.day !== day || !st.meals.extra) st.meals = { day, done: st.meals?.day === day ? st.meals.done : [], extra: EXTRAS.filter(([, , p]) => Math.random() < p).map(([at, name]) => [at, name]) };
    for (const [at, name] of [...MEALS, ...st.meals.extra].sort((a, b) => a[0] - b[0])) {
      if (dm >= at && dm < at + 240 && !st.meals.done.includes(name) && !st.want) {
        st.meal = name;
        // 家人別吵!!: only 晚餐; lunch and the snacks pass quietly
        if (calm && name !== '晚餐') { st.meals.done.push(name); break; }
        // still full from the cat's cooking (James 2026-12-04): the next 午餐／晚餐 is skipped, and
        // so is any 下午茶／消夜 before it
        if (st.fullFrom) {
          st.meals.done.push(name);
          if (MEALS.some(([, n]) => n === name)) {
            phone.receive('lala', pick([`${st.fullFrom}吃太飽了，${name}不用買了～😌`, `小咪煮的${st.fullFrom}好撐，${name}我先跳過🤰`, `${name}時間到了，可是我還好飽（${st.fullFrom}太好吃）`]));
            st.fullFrom = null;
          }
          break;
        }
        ask();
        break;
      }
    }
    if (st.want && !st.delivery && st.asked < 3 && now - st.lastAsk > 60) {
      st.asked++;
      st.lastAsk = now;
      // the first reminder is gentle, the second a grumble, the third dramatic
      const fd = LALA_FOOD[st.want].name;
      const NAG = [
        [`${fd}還沒來嗎……🥺`, '小咪你在哪裡～我好餓', '肚子在叫了（咕嚕）', `在等${fd}，等到開始數天花板的格子了`, '小咪～你是不是忘記我了🥺', '我先喝水撐一下……'],
        ['肚子叫第二輪了，比鬧鐘還準時', `${fd}……${fd}……（碎念中）`, '市長說我的肚子叫得比他打呼還大聲😤', '再等一下我就要去翻你的乾乾了', '餓到開始看美食影片，結果更餓了😭', '小咪小咪小咪小咪（餓到只會叫你的名字）'],
        ['我已經餓到沒力氣打字了……', '剛剛把冰箱開了三次，裡面還是只有醬油', `夢到${fd}了，醒來更餓🥲`, '再不吃東西，我要變成扁扁的拉拉了', '好啦，我不催了……（其實還是很餓）', '餓到覺得你的罐罐聞起來有點香……'],
      ];
      phone.receive('lala', pickNew(`nag${st.asked}`, NAG[Math.min(3, st.asked) - 1]), quick());
    } else if (st.want && !st.delivery && !st.called && now - st.lastAsk > 120 && st.asked >= 3) {
      st.called = true;
      phone.ring('lala', ['小咪……我快餓扁了……', `${LALA_FOOD[st.want].name}……拜託……`, isHome() ? '你最好了。' : '你在外面的話，幫我叫外送好不好？'], () => { if (!isHome()) phone.open(); });
    }
    save.update({ lala: st });
  }
  function eat(key, f) {
    const st = S();
    // a meal the cat cooked counts as two (James 2026-12-04): twice as filling, and she skips the
    // next mealtime; bought or delivered food is one meal
    st.hunger = Math.min(100, st.hunger + f.fill * (f.home ? 2 : 1));
    if (f.home) st.fullFrom = f.name;
    // the meal this one counts for: the one she asked for, or else whichever mealtime is open now
    // (not yesterday's leftover name, which used to tick off today's meal of the same name)
    const open = st.meals?.day === clock.day ? [...MEALS, ...(st.meals.extra || [])].find(([at, name]) => clock.dayMin >= at && clock.dayMin < at + 240 && !st.meals.done.includes(name)) : null;
    const meal = st.want ? st.meal : open?.[1];
    if (meal && st.meals && !st.meals.done.includes(meal)) st.meals.done.push(meal);
    st.want = null;
    st.asked = 0;
    st.called = false;
    save.update({ lala: st });
  }
  // ---- chatting on the phone (James 2026-12-04: more phone between the two of them) ----
  // She answers what the cat sends (depending on what she's doing; asleep she doesn't see it until
  // morning), and messages on her own through the day: good morning, how's work, a photo in the
  // afternoon, how was today, good night; plus when the cat gets paid or has had a hard day.
  const PHOTOS = [
    { pic: '📺🐈', caption: '電視在演貓咪紀錄片', text: '這隻好像你！' },
    { pic: '🍰☕', caption: '下午茶', text: '可惜你不能吃蛋糕🤭' },
    { pic: '🌧️🪟', caption: '窗外下雨了', text: '騎車要小心喔' },
    { pic: '🛋️🧶', caption: '你的毛線球卡在沙發底下', text: '我幫你撿出來了' },
    { pic: '🌇🏙️', caption: '陽台的夕陽', text: '今天的天空好漂亮' },
    { pic: '💻😵', caption: '寫不完的報告', text: '救命……' },
    { pic: '🐟🥫', caption: '櫃子裡的罐罐', text: '我幫你數過了，還有很多（不准偷開）' },
  ];
  const doingNow = () => (state.kind === 'do' ? state.act : 'walk');
  // ---- her replies (James 2026-12-04: "too fixed"): big pools of lines picked by what was
  // sent, what she's doing, the time of day, where the cat is and whether she's hungry. Lines
  // she's used lately aren't picked again soon; sometimes she sends two bubbles, a photo, or asks
  // something back with options.
  const T = (text, extra = {}) => ({ text, ...extra });
  const LINES_CHAT = {
    out: {
      any: ['路上小心！🛵', '去吧～記得回家吃飯', '出門要看路喔！', '帶鑰匙了沒？', '好～玩得開心！', '外面風大，耳朵不要吹到', '記得戴安全帽（貓的那種）', '不要亂撿路邊的東西吃喔', '幾點回來？', '出門順便丟垃圾了嗎🤭', '好喔，我顧家', '要乖乖的！', '去哪裡呀？', '慢慢騎，不趕時間'],
      morning: ['一大早就出門，好認真', '早餐吃了沒？', '上班加油！今天也是可愛的一天'],
      late: ['這麼晚還出門？早點回來喔🌙', '都幾點了！快去快回', '晚上騎車要開燈喔'],
      rain: ['外面好像要下雨，帶傘！'],
    },
    home: {
      any: ['好～我等你！', '快回來～我在家', '回來我幫你開罐罐（騙你的）', '門口拖鞋擺好了', '路上小心！', '我把被子曬過了，香香的', '回來抱一下', '耶～', '我煮了水，回來喝', '好，我去門口等你（其實沒有）', '快點快點', '記得從巷口那邊回來比較近'],
      tv: ['好～我在看電視，留位子給你', '快回來，這集超好看'],
      pc: ['好～我還在工作，回來陪我', '回來剛好我也差不多做完了'],
      late: ['這麼晚了，回來小聲一點喔', '好，我等你等到睡著😪'],
    },
    what: {
      tv: [T('在看電視～', { photo: 'tv' }), T('追劇中，這集好緊張', { more: ['主角到底在想什麼😤'] }), '在看綜藝，笑到肚子痛', '在看料理節目，越看越餓', '在看動物星球，有一集在講貓！', '電視在演貓咪紀錄片，跟你好像'],
      pc: ['在工作，好煩😩', '在寫報告，快寫完了', '開會中……（偷回）', '在回客戶的信，回不完', '在做簡報，字太多了', T('在加班……', { more: ['今天的會議開了三小時🫠'] }), '在打字，鍵盤快被我敲壞'],
      phone: ['在滑手機啊，不然怎麼回你😂', '在看別人家的貓（你最可愛）', '在網購，購物車滿了', '在看 IG，有人分享貓咪影片', '躺在床上滑手機，好廢'],
      wander: ['在家裡晃來晃去', '在發呆', '在想晚餐要吃什麼', '在整理房間，你的玩具好多', '在澆花', '在找遙控器，你有看到嗎？', '在摺衣服，你的毛到處都是🤣', '在跟植物講話'],
      walk: ['走來走去找東西', '在倒水喝', '在找手機（明明在手上）'],
      hungry: ['在想你什麼時候帶吃的回來🥺', '餓到在冰箱前面站著發呆', '在等食物從天上掉下來'],
    },
    eat: {
      full: ['吃飽了！你呢？', '吃很飽，現在想睡覺', '剛吃完，肚子圓滾滾', '吃飽了～謝謝小咪關心', '飽到不行，晚餐可能吃不下了'],
      hungry: ['還沒……好餓🥺', '還沒吃，在等你😢', '肚子在叫了，咕嚕咕嚕', '沒有耶，你可以幫我買嗎🙏', '餓扁了……'],
      mid: ['還好，有吃一點點心', '吃了一點餅乾，還撐得住', '等一下才要吃'],
    },
    miss: {
      home: ['我就在旁邊啊😂 過來給我摸', '你轉頭就看到我了啦', '想我就過來蹭蹭', '我也想你，雖然你在旁邊🤭'],
      away: ['我也想你😽 快回來', '想你想你～', '（拍了一張你的照片當桌布）', '家裡沒有你好安靜', '你不在，床好大', '早點回來，我幫你留位子', T('我也是❤️', { more: ['剛剛還在看你小時候的照片'] }), '想你想到在跟你的玩具講話'],
    },
    love: {
      any: ['我也最喜歡小咪了❤️', '突然這麼甜，是不是想要罐罐？🤨', '你是全世界最可愛的貓', '嘿嘿，我也是', T('❤️❤️❤️', { more: ['（截圖存起來了）'] }), '要不要說一百次', '你今天好會撒嬌', '我也最愛你，可是不能多給零食喔'],
    },
    tired: {
      work: ['辛苦了！下班我幫你按摩肉球🐾', '學生很多嗎？先喝口水', '今天學校很忙喔？抱抱', '撐住！快下班了', '辛苦了～輔導老師真的很累', '要不要跟主任請假一下😂'],
      any: ['辛苦了～早點休息', '要不要來我被窩睡？', '我幫你泡熱牛奶（貓可以喝嗎？）', '回來我給你梳毛', '今天早點睡吧', '累就躺著，什麼都不要做', T('辛苦了🥺', { more: ['今天想吃什麼？我幫你準備'] })],
    },
    happy: {
      any: ['發生什麼好事！快說！', '哇～我也跟著開心', '開心就好😆', '今天是好日子耶', T('真的嗎！', { more: ['回來要分享給我聽喔'] }), '看到你開心我就開心', '是不是有人給你零食？'],
      work: ['學生很可愛對不對😆', '上班也可以這麼開心，好棒'],
    },
    pic: {
      any: [T('好可愛！！！', { more: ['已經設成桌布了'] }), '這張角度太完美', '你是不是在拍照前有練過？', '哇～耳朵好挺', '可愛到犯規', '存起來了📥', '這張可以拿去參加比賽', '眼睛好圓！'],
      work: ['上班還在自拍🤣 好可愛', '學校背景好漂亮'],
      night: ['這麼晚還在自拍，快睡覺😂'],
    },
    sticker: { any: ['🥰', '😆👍', '（摸頭）', '好可愛的貼圖！', '😽😽😽', '🐟🐟🐟', '哈哈哈', '❓❓', '這是什麼意思😂', '👍', '🙈', '（回你一個愛心）❤️'] },
  };
  // sometimes she asks something back
  const ASKS = [
    { text: '晚餐想吃什麼？', quick: [{ text: '罐罐！', then: '好啦好啦，一個就好🤭' }, { text: '乾乾就好', then: '好乖，省錢的貓' }, { text: '妳決定', then: '那我們吃鍋貼😋' }] },
    { text: '週末要不要一起去大遠百？', quick: [{ text: '要！', then: '好～那你騎車載我（開玩笑的）' }, { text: '想在家睡覺', then: '也好，那我們一起賴床' }] },
    { text: '我新買的衣服好看嗎？', photo: { pic: '👗✨', caption: '新衣服' }, quick: [{ text: '超好看！', then: '嘿嘿，你最有眼光' }, { text: '顏色很適合妳', then: '真的嗎！那我明天穿' }] },
    { text: '今天學校有發生什麼事嗎？', quick: [{ text: '學生很可愛', then: '真好～你一定是很棒的老師' }, { text: '有點累', then: '那今天早點休息，我陪你' }, { text: '主任請大家喝茶', then: '主任人好好！' }] },
    { text: '家裡要不要再隔一間房間？', quick: [{ text: '好啊，我去買磚塊', then: '好耶！我要書房🙏' }, { text: '先存錢', then: '好，聽你的' }] },
    { text: '你覺得我要不要剪瀏海？', quick: [{ text: '剪！', then: '好，明天就去剪✂️' }, { text: '現在就很好看', then: '那就不剪了，你說的' }] },
  ];
  const pickFresh = (st, key, pool) => {
    st.chatRecent = st.chatRecent || {};
    const recent = st.chatRecent[key] || [];
    const fresh = pool.filter((x) => !recent.includes(typeof x === 'string' ? x : x.text));
    const choice = pick(fresh.length ? fresh : pool);
    const text = typeof choice === 'string' ? choice : choice.text;
    st.chatRecent[key] = [...recent, text].slice(-Math.max(1, Math.floor(pool.length * 0.6)));
    return typeof choice === 'string' ? T(choice) : { ...choice };
  };
  function chatReply(kind) {
    if (trip) return tripReply?.('lala', kind) || null;
    const st = S();
    if (doingNow() === 'sleep') { st.unseen = true; save.update({ lala: st }); return null; }
    // chatting a little cheers the cat up (a few times a day)
    if (!st.chatGain || st.chatGain.day !== clock.day) st.chatGain = { day: clock.day, n: 0 };
    if (st.chatGain.n < 4) { st.chatGain.n++; needs.bump('fun', 3); if (st.chatGain.n % 2 === 0) needs.love(1); }
    const want = st.want ? LALA_FOOD[st.want].name : null;
    const h = clock.hour;
    const late = h >= 21 || h < 6;
    const morning = h >= 6 && h < 10;
    const doing = doingNow();
    const where = isHome() ? 'home' : atWork() ? 'work' : 'out';
    const hungry = !!want || S().hunger < 35;
    const busy = doing === 'pc' ? 2600 + Math.random() * 1500 : 900 + Math.random() * 1600; // slower when she's working
    const L = LINES_CHAT[kind] || LINES_CHAT.sticker;
    // the pool: what fits now, plus the general lines
    let pool = [];
    const add = (k) => { if (L[k]) pool = pool.concat(L[k]); };
    if (kind === 'what') { add(doing); if (hungry) add('hungry'); if (!pool.length) add('wander'); } else if (kind === 'eat') add(hungry ? 'hungry' : S().hunger < 70 ? 'mid' : 'full');
    else if (kind === 'miss') add(where === 'home' ? 'home' : 'away');
    else if (kind === 'tired' || kind === 'happy' || kind === 'pic') { if (where === 'work') add('work'); if (late) add('night'); add('any'); } else { add('any'); if (late) add('late'); if (morning) add('morning'); if (doing === 'tv' || doing === 'pc') add(doing); }
    const r = pickFresh(st, `${kind}`, pool);
    if (r.photo === 'tv') r.photo = { pic: PHOTOS[0].pic, caption: PHOTOS[0].caption };
    // things she adds depending on the moment
    const more = [...(r.more || [])];
    if (kind === 'home' && want && Math.random() < 0.8) more.push(pick([`順便幫我帶${want}🙏`, `可以買${want}回來嗎？拜託～`, `啊對，我想吃${want}！`]));
    if (kind === 'out' && hungry && want && Math.random() < 0.6) more.push(`出門的話……可以幫我買${want}嗎🥺`);
    if (kind === 'what' && doing === 'tv' && Math.random() < 0.3) more.push(pick(['你要不要回來一起看？', '主角好帥喔（你比較可愛）']));
    if (late && kind !== 'out' && Math.random() < 0.25) more.push(pick(['我要先睡了喔，晚安🌙', '好睏……', '不要太晚睡喔']));
    r.more = more;
    r.delay = busy;
    // now and then, a question back (not too often, not when she's asking for food)
    if (!want && !r.more.length && Math.random() < 0.18) {
      const q = pickFresh(st, 'ask', ASKS);
      r.more = [{ text: q.text, photo: q.photo }];
      r.quick = q.quick;
    }
    save.update({ lala: st });
    return r;
  }
  phone.setChat(chatReply);
  function chatSchedule() {
    const st = S();
    if (!st.chat || st.chat.day !== clock.day) st.chat = { day: clock.day, sent: [] };
    const sent = (k) => st.chat.sent.includes(k);
    const mark = (k) => st.chat.sent.push(k);
    const m = clock.dayMin;
    const doing = doingNow();
    if (doing === 'sleep') return;
    // woke up to unread messages
    if (st.unseen) { st.unseen = false; phone.receive('lala', pick(['抱歉昨天睡著了沒看到😅 早安！', '啊昨天太早睡了，現在才看到🙈', '昨天的訊息我早上才看到，抱歉～', '睡死了沒回你，對不起嘛🥺'])); return; }
    if (m >= 465 && m < 600 && !sent('morning')) { mark('morning'); phone.receive('lala', pick(['早安小咪☀️ 今天也要加油！', '早安～昨天睡得好嗎？', '起床了沒？太陽曬屁股囉', '早安！今天天氣不錯', '早～我夢到你變成一隻大老虎🐯', '早安，桌上有麵包屑是你嗎🤨', '起床囉，今天要上班嗎？', '早安☕ 我先喝咖啡續命', '早安小咪，今天也是可愛的一天', '早！記得吃早餐']), null); return; }
    if (m >= 630 && m < 780 && !sent('work')) {
      mark('work');
      if (atWork()) phone.receive('lala', pick(['上班還順利嗎？', '今天學校忙嗎？', '中午有休息嗎？', '同事們還好嗎？主任有沒有又請喝茶😆']), [{ text: '還不錯！', then: pick(['太好了～加油💪', '那就好，下班見！', '好棒，我也要加油了']) }, { text: '學生好多……', then: pick(['辛苦了，回來我請你吃罐罐', '撐住！今天晚上早點睡', '抱抱🫂 你很棒的']) }, { text: '主任人很好', then: '有好主管真的很幸福🥹' }]);
      else if (!isHome()) phone.receive('lala', pick(['你今天跑去哪玩了？', '在外面喔？好玩嗎？', '你是不是又去大遠百逛了🤭']), [{ text: '出來逛逛～', then: pick(['好好玩！記得回家喔', '幫我看看有沒有可愛的東西', '不要買太多喔😂']) }, { text: '去五金行', then: '要蓋房子了嗎！我想要一間書房🙏' }]);
      return;
    }
    if (m >= 900 && m < 1020 && !sent('photo') && Math.random() < 0.8) {
      mark('photo');
      const p = PHOTOS[1 + Math.floor(Math.random() * (PHOTOS.length - 1))];
      phone.receive('lala', p.text, [{ text: '哈哈😂', then: '😆' }, { text: '好看！', then: '對吧～' }], { pic: p.pic, caption: p.caption });
      return;
    }
    if (m >= 1230 && m < 1380 && !sent('evening')) {
      mark('evening');
      phone.receive('lala', pick(['今天過得怎樣？', '今天還好嗎？', '今天有什麼好玩的事嗎？', '晚上了，今天辛苦了', '今天有沒有想我？']), [{ text: '很好！', then: pick(['那就好😊', '太好了～我也是', '開心！']) }, { text: '有點累', then: pick(['早點睡～明天放輕鬆', '來我旁邊，我幫你按摩', '今天什麼都不要做了']) }, { text: '學生很可愛', then: pick(['跟你一樣可愛嗎？🤭', '你一定很受歡迎', '好想看看他們']) }, { text: '有想妳', then: '我也是❤️ 快來抱抱' }]);
      return;
    }
    if (m >= 1390 && !sent('night')) { mark('night'); phone.receive('lala', pick(['我要睡了，晚安😴 你也早點睡', '晚安小咪～明天見', '睡覺囉，被窩幫你留一半', '晚安🌙 做個好夢', '好睏，先睡囉，愛你', '我關燈了，你要進來就輕輕的', '晚安～明天也要一起加油', '今天也謝謝你照顧我，晚安', '睡前提醒：明天記得吃早餐']), null); }
  }
  // things that happen to the cat that she hears about
  function notice(what) {
    if (doingNow() === 'sleep') return;
    const L = {
      paid: ['薪水入帳了嗎？好厲害🎉 今晚吃好一點！', '領薪水了！我的貓好會賺💰'],
      arrive: ['到學校了嗎？上班加油💪', '平安到了就好～'],
      crisis: ['聽說今天學校有學生出事……你還好嗎？要不要早點回家', '今天辛苦了，抱一個🫂'],
      promoted: ['升職了？！我就知道我的貓最棒🎉 今晚加菜！', '恭喜升職～回家我要聽主任說了什麼😆'],
    }[what];
    if (L) setTimeout(() => phone.receive('lala', pick(L)), 2500);
  }

  // something for her in the backpack? (what she asked for first)
  function foodInBag() {
    const bag = save.data.bag || {};
    const st = S();
    if (st.want && (bag[LALA_FOOD[st.want].name] || 0) > 0) return st.want;
    return Object.keys(LALA_FOOD).find((k) => (bag[LALA_FOOD[k].name] || 0) > 0) || null;
  }
  // everything in the backpack she could eat, what she asked for first (James 2026-12-05: only one
  // was ever offered, so the 雞排 she wished for couldn't be given while 蝦仁炒飯 was in the bag)
  function foodsInBag() {
    const bag = save.data.bag || {};
    const first = foodInBag();
    return first ? [first, ...Object.keys(LALA_FOOD).filter((k) => k !== first && (bag[LALA_FOOD[k].name] || 0) > 0)] : [];
  }
  function feed(key) {
    const st = S();
    const f = LALA_FOOD[key];
    save.data.bag[f.name] -= 1;
    if (save.data.bag[f.name] <= 0) delete save.data.bag[f.name];
    save.update({ bag: save.data.bag });
    const wanted = st.want === key;
    onGive?.(f.name);
    eat(key, f);
    bubbles.show(speaker, wanted ? pick([`${f.name}！謝謝小咪！`, '你最好了！最愛你了！', '開動～好好吃😋']) : pick([`哇，${f.name}，也好！`, '雖然不是我說的那個，但是好吃！']), headY() + 1.6, 3);
    needs.love(wanted ? 3 : 2);
    needs.bump('fun', 10);
    if (f.home) { needs.love(2); bubbles.show(speaker, pick([`小咪煮的${f.name}！比外面賣的還好吃🥹`, '你什麼時候學會煮飯的？好厲害！', '自己種的菜煮的，吃起來特別甜。']), headY() + 1.6, 3.5); }
    // now and then she hands over building materials she bought online (James 2026-12-04)
    if (gift && Math.random() < 0.4) {
      const keys = Object.keys(MATERIALS);
      const k = keys[Math.floor(Math.random() * keys.length)];
      const n = 2 + Math.floor(Math.random() * 3);
      gift({ [k]: n });
      setTimeout(() => phone.receive('lala', pick([`對了，我網購多買了 ${n} 份${MATERIALS[k].name}，放倉庫給你蓋房子用📦`, `謝謝你的${f.name}！送你 ${n} 份${MATERIALS[k].name}，要把家蓋漂亮喔🏠`])), 1500);
    }
    player.setMood('smile', 3);
    game.say(wanted ? '拉拉吃得好開心。照顧人類也是我的工作。' : '拉拉好像比較想吃別的……下次記得。');
  }

  // start: already busy with something, in place
  go(choose(), true);

  let yieldT = 0;
  function stepWalk(dt) {
    if (pos.y > 0) pos.y = Math.max(0, pos.y - dt * 7); // never walking in the air (called away half out of bed)
    const p = state.path[state.i];
    const tx = H + p[0];
    const tz = p[1];
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const d = Math.hypot(dx, dz);
    const sp = 3.0;
    // the cat in the way: stop and wait a moment, then "借過" and squeeze past (James 2026-12-04)
    const cx = player.pos.x - pos.x;
    const cz = player.pos.z - pos.z;
    const cd = Math.hypot(cx, cz);
    if (d > 0.01 && cd < 1.6 && (cx * dx + cz * dz) / (d * (cd || 1)) > 0.5) {
      yieldT += dt;
      if (yieldT < 2.2) { heading = turn(heading, Math.atan2(cx, cz), dt * 6); return; }
      if (yieldT < 2.2 + dt * 1.5) bubbles.show(speaker, ['借過一下～', '小咪讓讓，謝謝。', '我要過去喔。'][Math.floor(Math.random() * 3)], 5.2, 2);
    } else yieldT = 0;
    if (d < sp * dt + 0.02) {
      pos.x = tx;
      pos.z = tz;
      state.i++;
      if (state.i >= state.path.length) {
        state = state.then;
        if (state.kind === 'settle') { state.from = pos.clone(); state.fromH = heading; }
        return;
      }
    } else {
      pos.x += (dx / d) * sp * dt;
      pos.z += (dz / d) * sp * dt;
      heading = turn(heading, Math.atan2(dx, dz), dt * 8);
    }
    walkPhase += dt * 7;
  }
  const turn = (a, b, k) => {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.min(1, k);
  };

  function update(dt, t) {
    lineCool -= dt;
    petCool -= dt;
    hungerUpdate(dt);
    // off on a trip: first out of the front door (it opens), then gone
    if (trip && ((state.kind === 'walk' && state.then?.kind === 'door') || (present && (state.kind === 'getup' || state.kind === 'settle')))) { /* getting out of bed, walking to the door */ } else if (trip && state.kind === 'door') {
      state.t += dt;
      if (state.t < 0.05) door?.open();
      if (state.t > 0.45) state = { kind: 'gone' };
    } else if (trip || !present) { L.group.visible = false; solid.enabled = false; if (!trip) behave(dt); return; }
    L.group.visible = true;
    // ---- behaviour ----
    if (state.kind === 'walk') {
      target = P.stand;
      stepWalk(dt);
    } else if (state.kind === 'settle') {
      // climb onto the bed / sit down
      const s = state.spot;
      const bed = P[s.pose].lie === 1 && s.y > 1; // a real bed: onto the edge, legs up, then lie back
      seatTmp.set(H + s.x, s.y, s.z);
      if (bed && !state.dur) state.dur = bedTime(state.from, seatTmp, s.face);
      state.t += dt / (bed ? state.dur : 0.9);
      const k = Math.min(1, state.t);
      if (bed) {
        const m = bedMove(pos, state.from, state.fromH, seatTmp, s.face, k, false, s.top ?? s.y, cur.lie);
        heading = m.heading;
        target = m.pose === 'lie' ? P[s.pose] : BED_POSE[m.pose];
        state.step = m.step;
      } else {
        const e = k * k * (3 - 2 * k);
        pos.lerpVectors(state.from, seatTmp.set(H + s.x, s.y, s.z), e);
        heading = turn(state.fromH, s.face, e);
        target = P[s.pose];
      }
      if (k >= 1) {
        const after = state.after;
        state = { kind: 'do', act: state.act, spot: s, t: 0, dur: durFor(state.act) };
        if (after) { if (typeof after === 'function') getUp(after); else go(after); } // called away on the way in
      }
    } else if (state.kind === 'getup') {
      if (state.bed) {
        // the blanket back first, then sit up on the edge, then onto her feet
        if (cur.cover > 0.12 && state.t === 0) target = P.lieOpen;
        else {
          if (!state.dur) state.dur = bedTime(state.to, state.from, state.fromH) * 0.9;
          state.t += dt / state.dur;
          const k = Math.min(1, state.t);
          const m = bedMove(pos, state.to, state.toH, state.from, state.fromH, 1 - k, true, state.top ?? state.from.y, cur.lie);
          heading = m.heading;
          target = BED_POSE[m.pose];
          state.step = m.step;
          if (k >= 1) { const next = state.next; state = { kind: 'do', act: 'wander', t: 0, dur: 0, spot: { pose: 'stand' } }; then(next); }
        }
      } else {
        state.t += dt / 0.8;
        const k = Math.min(1, state.t);
        const e = k * k * (3 - 2 * k);
        pos.lerpVectors(state.from, state.to, e);
        if (k >= 1) { const next = state.next; state = { kind: 'do', act: 'wander', t: 0, dur: 0, spot: { pose: 'stand' } }; then(next); }
      }
    } else if (state.kind === 'do') {
      state.t += dt;
      const act = state.act;
      if (act === 'wander') {
        target = P.stand;
        // look at the cat if it's close
        const cdx = player.pos.x - pos.x;
        const cdz = player.pos.z - pos.z;
        if (Math.hypot(cdx, cdz) < 10) heading = turn(heading, Math.atan2(cdx, cdz), dt * 3);
      }
      const asleep = act === 'sleep';
      if (asleep && state.spot && state.spot.top == null && state.t > 1) noBedHint();
      if ((state.act === 'cook' || state.act === 'wash' || state.act === 'collect') && state.t > state.dur && choreDone) { const f = choreDone; choreDone = null; f(); }
      if (state.retry && state.t > state.dur) go(state.retry);
      else if (hold === act) { /* testing */ } else if (asleep ? !sleepTime() : state.t > state.dur) {
        const next = choose();
        if (act === 'wander') go(next);
        else if (next === act) state.t = 0;
        else if (!sameSpot(next)) getUp(next);
      } else if (asleep && state.t > state.dur) state.t = 0;
    } else if (state.kind === 'pet' || state.kind === 'eat') {
      state.t += dt;
      const cdx = player.pos.x - pos.x;
      const cdz = player.pos.z - pos.z;
      heading = turn(heading, Math.atan2(cdx, cdz), dt * 5);
      if (state.t > state.dur) go(choose());
    }

    // ---- pose blending ----
    const k = 1 - Math.exp(-dt * 6);
    for (const key of ['y', 'lie', 'skirt', 'legs', 'eyes']) cur[key] += (target[key] - cur[key]) * k;
    for (const key of ['armL', 'armR', 'head']) for (let i = 0; i < 2; i++) cur[key][i] += (target[key][i] - cur[key][i]) * k;
    // (walking across the bed moves the legs like any other walk, James 2026-12-05)
    const stepping = !!state.step && (state.kind === 'settle' || state.kind === 'getup');
    if (stepping) walkPhase += dt * 7;
    const walking = state.kind === 'walk' || stepping;
    const sw = walking ? Math.sin(walkPhase) : 0;
    // (a position that is not a number would leave them invisible for the rest of the session)
    if (!Number.isFinite(pos.x + pos.y + pos.z + heading)) { pos.set(H + 1, 0, 2); heading = 0; state = { kind: 'do', act: 'wander', t: 0, dur: 1, spot: { pose: 'stand' } }; }
    L.group.position.copy(pos);
    L.group.rotation.y = heading;
    // lying down: tip the whole model onto her back, head toward the pillow (-z)
    L.model.rotation.x = -cur.lie * Math.PI / 2;
    L.model.position.y = cur.lie * 0.5 + (walking ? Math.abs(Math.sin(walkPhase)) * 0.06 : 0);
    // sitting: the hips sit on the seat (the waist drops to seat height)
    const sitK = Math.min(1, Math.abs(cur.skirt) / 1.35);
    L.model.position.y -= sitK * 1.3;
    L.waist.rotation.x = cur.skirt;
    L.skirt.scale.set(1, 1 - sitK * 0.25, 1 - sitK * 0.3);
    L.legs.rotation.x = cur.legs;
    L.legL.rotation.x = sw * 0.45;
    L.legR.rotation.x = -sw * 0.45;
    const typing = state.kind === 'do' && state.act === 'pc';
    L.arms[0].rotation.set(cur.armL[0] + sw * 0.5 + (typing ? Math.sin(t * 13) * 0.06 : 0), 0, cur.armL[1]);
    const stroke = state.kind === 'pet' ? Math.sin(t * 5) * 0.25 : state.kind === 'eat' ? Math.max(0, Math.sin(t * 4)) * 0.4 : 0;
    L.arms[1].rotation.set(cur.armR[0] - sw * 0.5 + stroke + (typing ? Math.sin(t * 11 + 1) * 0.06 : 0), 0, cur.armR[1]);
    L.head.rotation.x = cur.head[0] + (state.kind === 'do' && state.act === 'tv' ? Math.sin(t * 0.5) * 0.04 : 0);
    L.head.rotation.y = cur.head[1];
    const blink = cur.eyes > 0.5 && (t % 4.2) < 0.12 ? 0.1 : 1;
    for (const e of L.eyes) e.scale.y = Math.max(0.12, cur.eyes * blink);
    // the phone coming out, the blanket pulled up (in the big bed it's the bed's own blue duvet;
    // the cat curled up beside her goes under it too: it spreads over to that side)
    animateProps(L, cur, target, dt, { quilt: state.spot?.quilt || C.duvet, wide: player.restKind() === 'cuddle' ? 1.75 : 1, bed: !!state.spot?.top || !!state.top });

    // ---- screens ----
    const doing = state.kind === 'do' ? state.act : null;
    const scr = doing === 'tv' || doing === 'pc' ? state.spot?.screen : null;
    if (scr) (doing === 'tv' ? drawTv : drawPc)(scr, t);
    if (lastScreen && lastScreen !== scr) screenOff(lastScreen);
    lastScreen = scr;

    // ---- chatting at the cat ----
    speaker.x = pos.x;
    speaker.z = pos.z;
    const near = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z) < 7 && Math.abs(player.pos.x - H) < 40;
    if (near && lineCool < 0 && doing) {
      lineCool = 25 + Math.random() * 20;
      const pool = doing === 'sleep' ? LINES.sleepy : S().want ? [`好餓……${LALA_FOOD[S().want].name}……`, `小咪，我的${S().meal || '飯'}呢～`, '肚子咕嚕咕嚕叫……', '小咪，有吃的嗎？', `想吃${LALA_FOOD[S().want].name}想到流口水了。`, '餓到沒力氣追劇了……', '（摸肚子）扁扁的。'] : LINES[doing];
      bubbles.show(speaker, S().want && doing !== 'sleep' ? pickNew('hungryBubble', pool) : pick(pool), headY() + 1.6, 3);
    }
    // solid while on her feet
    const up = state.kind === 'walk' || state.kind === 'pet' || state.kind === 'eat' || state.kind === 'door' || (state.kind === 'do' && state.act === 'wander');
    solid.enabled = up;
    Object.assign(solid.min, { x: pos.x - 0.75, z: pos.z - 0.75 });
    Object.assign(solid.max, { x: pos.x + 0.75, z: pos.z + 0.75 });
    item.x = pos.x;
    item.z = pos.z;
    item.y = pos.y > 2 ? pos.y : 0;
    const food = doing !== 'sleep' ? foodInBag() : null;
    item.label = food ? `${LALA_FOOD[food].name}：跟拉拉…` : doing === 'sleep' ? '鑽進拉拉的被窩' : '跟拉拉互動';
  }
  let lastScreen = null;
  const headY = () => pos.y + (cur.lie > 0.5 ? 1.2 : 3.8 - (Math.abs(cur.skirt) > 0.6 ? 1.3 : 0));

  // the cat can go and rub against her
  // ---- what the cat can do with her (James 2026-12-04): a little menu ----
  function petMe() {
    if (state.kind === 'do' && state.act === 'sleep') return false;
    if (state.kind === 'getup' || state.kind === 'settle') return false;
    if (seated()) { getUp(startPet); return true; } // out of bed first, then the petting
    startPet();
    return true;
  }
  function startPet() {
    const dur = 10 + Math.random() * 10;
    pos.y = 0;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    game.rest({ x: pos.x + fx * 1.7, y: 0, z: pos.z + fz * 1.7, action: 'sit', mood: 'smile', line: pick(['拉拉的手好溫暖。', '呼嚕呼嚕……', '耳朵後面，對，就是那裡。']), face: heading + Math.PI, kind: 'play' });
    state = { kind: 'pet', t: 0, dur };
    target = P.pet;
    game.focus?.(dur);
    bubbles.show(speaker, pick(LINES.pet), headY() + 1.6, 3);
    needs.bump('fun', 12);
    needs.love(2);
    petCool = 12;
  }
  function goSleep() {
    if (state.kind === 'do' && state.act === 'sleep') return;
    // she goes to bed as soon as she's told; how long she sleeps is anyone's guess
    S().sleepUntil = clock.total + 90 + Math.random() * 420;
    save.update({ lala: S() });
    bubbles.show(speaker, pick(['好～那我去睡了。', '嗯……真的有點睏了。', '小咪說要睡就睡。晚安！']), headY() + 1.6, 3);
    go('sleep');
  }
  function eatWith(key) {
    // feed her, then sit down to it together
    feed(key);
    if (!offBed(() => startEat(key))) startEat(key); // out of bed first
  }
  function startEat(key) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    pos.y = 0;
    game.rest({ x: pos.x + fx * 1.6, y: 0, z: pos.z + fz * 1.6, action: 'sit', mood: 'smile', line: '跟拉拉一起吃飯，最好吃了。', face: heading + Math.PI, kind: 'play' });
    state = { kind: 'eat', t: 0, dur: 16 };
    onMeal?.(LALA_FOOD[key], { x: pos.x + fx * 0.8, z: pos.z + fz * 0.8 }); // the dishes stay where they ate (James 2026-12-05)
    target = P.eat;
    const home = LALA_FOOD[key]?.home;
    needs.bump('food', home ? 35 : 20);
    needs.bump('fun', 6);
    if (home) needs.bump('energy', 15); // a home-cooked meal: more than take-away
  }
  function cuddle() {
    bubbles.show(speaker, pick(LINES.sleepy), headY() + 1.6, 3);
    const c = state.spot?.cuddle || [lx() + 0.4, pos.y, pos.z - 1.8, Math.PI];
    game.rest({ x: H + c[0], y: c[1], z: c[2], action: 'loaf', mood: 'asleep', line: '拉拉的被窩暖暖的。睡這裡精神回得最快。', kind: 'cuddle', face: c[3] });
  }
  // trips (James 2026-12-04): off with 高市長 somewhere; back in through the door
  let trip = null;
  let tripReply = null;
  // at another of the cat's houses (real estate): she carries on there, unseen
  let present = true;
  function setPresent(on) {
    if (on === present) return;
    present = on;
    if (on && !trip) go(choose(), true);
  }
  function behave() { /* her routine still ticks via hungerUpdate; nothing to animate */ }
  // back: what she says coming in (a trip's own lines when not given; 便當攤 has its own)
  function setTrip(t, back = null) {
    if (t && !trip) {
      trip = t;
      screenOffAll();
      // seen leaving if she's here: walk to the front door
      const seen = present && L.group.visible;
      const out = () => {
        const path = seen ? findPath(blockedGrid(), lx(), pos.z, 1.2, -8.2) : null;
        pos.y = 0;
        state = path ? { kind: 'walk', path, i: 0, then: { kind: 'door', t: 0 } } : { kind: 'gone' };
      };
      if (!(seen && offBed(out))) out(); // out of bed properly first if she's seen leaving
      return;
    }
    if (!t && trip) {
      trip = null;
      door?.open();
      pos.set(H + 1.2, 0, -8.2);
      heading = 0;
      state = { kind: 'do', act: 'wander', t: 0, dur: 6, spot: { pose: 'stand' } };
      target = P.stand;
      if (isHome()) bubbles.show(speaker, back || pick(['我們回來了！小咪～想不想我？', '到家了！有帶禮物喔🎁', '呼，還是家裡最好。']), headY() + 1.6, 3);
    }
  }
  function screenOffAll() { for (const id of ['tvStand', 'lalaDesk']) for (const p of home.placedOf(id)) if (p.group.userData.screen) screenOff(p.group.userData.screen); }
  const options = () => {
    const out = [];
    if (trip) return out;
    const asleep = state.kind === 'do' && state.act === 'sleep';
    if (asleep) return [{ label: '鑽進拉拉的被窩', run: cuddle }];
    const foods = foodsInBag();
    if (foods.length) out.push({ label: `跟拉拉一起吃${LALA_FOOD[foods[0]].name}`, run: () => eatWith(foods[0]) });
    for (const food of foods.slice(0, 4)) out.push({ label: `把${LALA_FOOD[food].name}拿給拉拉`, run: () => feed(food) });
    out.push({ label: '討摸摸', run: petMe, disabled: petCool > 0 });
    out.push({ label: '跟拉拉說該睡覺了', run: goSleep });
    return out;
  };
  const item = {
    name: 'lala', label: '蹭蹭拉拉', x: 0, z: 0, y: 0, r: 3.4,
    enabled: () => !trip && present && state.kind !== 'walk' && state.kind !== 'pet' && state.kind !== 'eat' && state.kind !== 'getup' && state.kind !== 'settle',
    run: () => {
      const asleep = state.kind === 'do' && state.act === 'sleep';
      const food = !asleep ? foodInBag() : null;
      if (food) { feed(food); return; }
      if (asleep) {
        // curl up against her under the blanket: the cat's best sleep
        bubbles.show(speaker, pick(LINES.sleepy), headY() + 1.6, 3);
        const c = state.spot?.cuddle || [lx() + 0.4, pos.y, pos.z - 1.8, Math.PI];
        game.rest({ x: H + c[0], y: c[1], z: c[2], action: 'loaf', mood: 'asleep', line: '拉拉的被窩暖暖的。睡這裡精神回得最快。', kind: 'cuddle', face: c[3] });
        return;
      }
      petCool = 12;
      bubbles.show(speaker, pick(asleep ? LINES.sleepy : LINES.pet), headY() + 1.6, 3);
      needs.bump('fun', asleep ? 4 : 10);
      needs.love(asleep ? 1 : 2);
      player.setMood('smile', 2.5);
      game.say(asleep ? '拉拉睡得好熟。我也在旁邊睡一下好了。' : '蹭蹭。拉拉的手好溫暖。');
    },
  };

  return {
    update, item, solid, group: L.group, options, petMe, goSleep, eatWith,
    // 做飯、洗碗 (James 2026-12-05): off to the stove or the sink; `done` once it's finished there
    chore(kind, done, at = null) { collectAt = at; if (!(kind === 'collect' ? collectSpot() : choreSpot(kind))) return false; choreDone = done; go(kind); return true; },
    get choreAct() { return state.act === 'cook' || state.act === 'wash' ? state.act : null; },
    get choring() { return ['cook', 'wash', 'collect'].includes(state.act) || (state.kind === 'walk' && ['cook', 'wash', 'collect'].includes(state.then?.act)); },
    setOnMeal: (f) => { onMeal = f; },
    setOnGive: (f) => { const was = onGive; onGive = was ? (n) => { was(n); f(n); } : f; }, // several listeners (wishes, 孝親費)
    get mealState() { return S(); },
    dress: (wear) => restyle(L, dressLook({}, wear)),
    setTrip, setTripReply: (f) => { tripReply = f; }, setPresent,
    get away() { return !!trip; },
    get activity() { return state.kind === 'do' ? state.act : state.kind; },
    get asleep() { return state.kind === 'do' && state.act === 'sleep'; },
    get hunger() { return S().hunger; },
    get wants() { return S().want; },
    setHunger: (h) => { S().hunger = h; hungerTick = 0; },
    askNow: () => { S().meal = '點心'; ask(); },
    notice,
    // for testing: jump straight to something
    rig: L, debugGo: (a, instant, keep) => { hold = keep ? a : null; go(a, instant); },
    get debugState() { return { kind: state.kind, act: state.act, lie: cur.lie, cover: cur.cover, phoneK: cur.phoneK, y: L.group.position.y, x: L.group.position.x, z: L.group.position.z }; },
  };
}
