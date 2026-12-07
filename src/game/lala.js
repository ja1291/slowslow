import { buffOn } from './buffs.js';
import * as THREE from 'three';
import { printTexture, personHat, personFace, templeArm, dressLook, putOnNew } from './wardrobe.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toon, outlineMat, markOutline } from '../parts.js';
import { HOME } from './world.js';
import { LALA_FOOD, CATALOG, MATERIALS, rotPoint, BED_LIE, BED_TOP } from './furniture.js';
import { G, PAD, NAV0, navOf, gridFor, cellOf, freeCell, findPath, pathOut, flood } from './navgrid.js';
import { shellOf } from './build.js';
import { UP_IDS } from './sanheyuan.js';

// 拉拉: 林慢慢's human (James 2026-12-04). She lives in the flat and keeps to her own day:
// asleep in bed at night, otherwise watching TV from the beanbag, scrolling her phone, working at
// the computer, or pottering about. Drawn in a chunky, big-head toy style (a round head on a short
// neck, about two and a half heads tall, dot eyes, rosy cheeks), dressed like the reference: long dark hair with a full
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
//
// The rig (2026-12-05: a short neck, a slightly smaller head, elbows and knees, a face that can change):
//   group > model > waist > skirt (the skirt, or the seat of the trousers)
//                         > thighs[2] (hip to knee: the trouser legs, or her legs under the skirt)
//                         > legs > legL, legR (pivot at the knee line) > knees[2] (shin and shoe)
//                 > hem (the bottom of the top, tucked up when sitting)
//                 > arms[2] (shoulder: the upper arm) > elbows[2] (forearm and hand)
//                 > head (scaled HEAD_S: hair, hat and eyewear are all in head space) > eyes[2], mouth
// These are joints: each ends up as one or two meshes (see `collapse`). `torso` is not a node any
// more but the mesh of the `model` joint itself: the body, the neck and the collar in one piece.
// The old keys work as before. `poseJoints` (called from animateProps every frame) bends the new
// joints to go with whatever the shoulders and legs are doing; with nothing driving them they sit
// at a gentle rest bend.
//
// Draw calls (James 2026-12-05 建模): every part is built as a mesh with its outline hull, then
// `collapse` bakes the ones that never move against each other into one mesh per joint (see there).
// So add parts freely with `put`; a part that has to move by itself goes on a `pivot` of its own.
const HEAD_Y = 3.22; // the middle of the head (it was 2.95, sunk into the shoulders)
// … so in the 雙人床 they lie that much further down it (the places in furniture.js are where the
// feet go: the taller body had its head in the headboard. James 2026-12-05 建模)
export const BED_DOWN = HEAD_Y - 2.95;
const HEAD_S = 0.95; // the head against the body: about 2.5 heads tall with the neck showing
const ELBOW_REST = 0.2;
const KNEE_REST = 0.05;
const HIP_Y = -0.2; // the hip joint below the waist
const THIGH = 0.75; // from there to the knee line (`legs`, at -0.95)
const SKULL = [1.08, 0.98, 1]; // the skull is a 0.82 ball, this much wider and lower
const O_BIG = 0.028; // outlines: the head, hair, body and skirt
const O_SMALL = 0.022; // limbs, hands, shoes, ears

// a closed shape turned round the y axis, through [radius, y] points given from the bottom up
// (u = 0.5 in front, the seam down the back)
function lathe(pts, seg = 12, smooth = 0) {
  let p = pts.map(([r, y]) => new THREE.Vector2(r, y));
  if (smooth) {
    p = new THREE.SplineCurve(p).getSpacedPoints(smooth);
    for (const v of p) v.x = Math.max(0, v.x);
    if (pts[0][0] === 0) p[0].x = 0;
    if (pts[pts.length - 1][0] === 0) p[p.length - 1].x = 0;
  }
  return new THREE.LatheGeometry(p, seg, -Math.PI);
}
// Every shape a person is built from is made once and used again in every build after that
// (James 2026-12-05 建模: building a person had come to cost two and a half times what it did,
// and 41 of them are built while the page loads). `key` says what the shape is. Never change a
// shape that came from here: make another under its own key (as printUV does).
// (The key goes into a userData of the shape's own: geometry.clone() hands the copy the SAME
// userData object as its source, so naming a copy renamed the source too, the next build asked
// for a longer key, missed, and made another copy: every printed top leaked six shapes a build.)
const SHAPES = new Map();
function once(key, make) {
  let g = SHAPES.get(key);
  if (!g) { g = make(); g.userData = { ...g.userData, shared: key }; SHAPES.set(key, g); }
  return g;
}
const smooth = (k) => k * k * (3 - 2 * k);
const gBall = (r, w, h) => once(`ball|${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
const gTube = (r0, r1, h, seg) => once(`tube|${r0}|${r1}|${h}|${seg}`, () => new THREE.CylinderGeometry(r0, r1, h, seg));
const gRing = (r, t, rs, ts, arc = Math.PI * 2) => once(`ring|${r}|${t}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
const gBox = (x, y, z) => once(`box|${x}|${y}|${z}`, () => new THREE.BoxGeometry(x, y, z));
const gDisc = (r, seg, a0 = 0, arc = Math.PI * 2) => once(`disc|${r}|${seg}|${a0}|${arc}`, () => new THREE.CircleGeometry(r, seg, a0, arc));
// a limb: from a ball of radius r0 at the origin down to radius r1 at -len, closed there by a
// cap r1 * k deep (1: a ball like the top; less: nearly flat with a soft corner, for a sleeve, a
// trouser cuff). Always closed, so its outline never shows from inside.
function limb(r0, r1, len, seg = 10, k = 1) {
  return once(`limb|${r0}|${r1}|${len}|${seg}|${k}`, () => {
    const pts = [];
    const cap = 3;
    for (let i = 0; i <= cap; i++) { const a = (i / cap) * Math.PI / 2; pts.push([r1 * Math.sin(a), -len - r1 * k * Math.cos(a)]); }
    for (let i = 0; i <= cap; i++) { const a = (i / cap) * Math.PI / 2; pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]); }
    return lathe(pts, seg);
  });
}
// a drop: 1 long (round at +0.5, the point at -0.5) and 1 across at its widest
function dropGeo() {
  const pts = [];
  const n = 8;
  for (let i = 0; i <= n; i++) { const t = 1 - i / n; pts.push([i === 0 || i === n ? 0 : 0.5 * Math.sin(Math.PI * t ** 0.6), 0.5 - t]); }
  return lathe(pts, 8);
}
// flatten a shape between two heights (a capsule lying down becomes a sole, or the upper on it)
function clampY(geo, lo, hi) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < lo) { p.setY(i, lo); n.setXYZ(i, 0, -1, 0); } else if (y > hi) { p.setY(i, hi); n.setXYZ(i, 0, 1, 0); }
  }
  geo.computeBoundingBox();
  return geo;
}
// A shell of hair on the head: a ball of radius R from `top(yaw)` (the crown if not given) down
// to `lower(yaw, i)`, both heights on the ball, at each of the `yaws` (0 = the front, going round
// by +x). The lower edge is the hairline: any line at all, so one shell is a whole head of hair.
function shellGeo(R, yaws, lower, rows = 8, top = null) {
  const pos = [];
  const nor = [];
  const idx = [];
  const at = (y) => Math.acos(Math.max(-1, Math.min(1, y / R)));
  for (let i = 0; i < yaws.length; i++) {
    const yaw = yaws[i];
    const t0 = top ? at(top(yaw, i)) : 0;
    const t1 = at(lower(yaw, i));
    for (let j = 0; j <= rows; j++) {
      const th = t0 + (t1 - t0) * (j / rows);
      const x = Math.sin(th) * Math.sin(yaw);
      const y = Math.cos(th);
      const z = Math.sin(th) * Math.cos(yaw);
      pos.push(R * x, R * y, R * z);
      nor.push(x, y, z);
    }
  }
  for (let i = 0; i < yaws.length - 1; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j;
    const b = (i + 1) * (rows + 1) + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
// a hairline all the way round, the same on both sides: [yaw from the front (0..PI), height]
// points, eased from one to the next -> { yaws, lower } for shellGeo
function hairline(keys) {
  const lower = (yaw) => ramp(keys, Math.min(Math.PI, Math.abs(yaw)));
  const half = [0];
  for (let k = 1; k < keys.length; k++) {
    const d = keys[k][0] - keys[k - 1][0];
    const dh = Math.abs(keys[k][1] - keys[k - 1][1]);
    const n = Math.max(1, Math.ceil(d / 0.24), Math.min(Math.ceil(d / 0.045), Math.ceil(dh / 0.03) + 1)); // (close together only where the line turns)
    for (let i = 1; i <= n; i++) half.push(keys[k - 1][0] + (d * i) / n);
  }
  const yaws = [...half.slice(1).reverse().map((a) => -a), ...half];
  return { yaws, lower };
}
// one lock of a fringe: a piece of shell from yaw a0 to a1, top to bottom, the lower edge nearly
// straight (it slopes by `slant` across the lock) with its two corners rounded off
function fringeGeo(R, a0, a1, top, bottom, slant = 0, cw = 0.28, ch = 0.06, cols = 12) {
  const yaws = [];
  for (let i = 0; i <= cols; i++) yaws.push(a0 + ((a1 - a0) * i) / cols);
  const lower = (yaw, i) => {
    const u = i / cols;
    const e = Math.min(1, Math.max(0, (Math.abs(2 * u - 1) - (1 - cw)) / cw));
    return bottom + slant * (u - 0.5) + ch * (1 - Math.sqrt(1 - e * e));
  };
  return shellGeo(R, yaws, lower, 3, () => top);
}
// Prints that repeat (flowers, checks, stripes): one repeat of the cloth is the same size on
// every part, whatever its shape. [the size of a repeat in the world, the texture's own repeat
// (wardrobe.printTexture)]. On a tube: so many whole repeats round it, the height by the metre.
// (Paws, stars and the white lines of a track top are not in here: on the body they are mapped by
// height like a band, see `placed` in buildPerson, and on the sleeves by the shape's own 0..1.)
const TILE = { flower: [0.5, 3, 2], check: [0.58, 3, 2], stripe: [0.4, 1, 3] };
function printUV(geo, print, round, ys = 1) {
  const T = print && TILE[print.kind];
  if (!T || !geo.attributes.uv) return geo;
  return once(`${geo.userData.shared}|${print.kind}|${round}|${ys}`, () => {
    const g = geo.clone();
    const uv = g.attributes.uv;
    const p = g.attributes.position;
    const nu = Math.max(1, Math.round(round / T[0]));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, print.kind === 'stripe' ? uv.getX(i) : (uv.getX(i) * nu) / T[1], (p.getY(i) * ys) / T[0] / T[2]);
    return g;
  });
}
// a skirt is a cone: the cloth laid out flat, as it was cut, so nothing stretches toward the hem
// (the join is down the back); stripes go round it
function coneUV(geo, print, slope) {
  const T = print && TILE[print.kind];
  const uv = geo.attributes.uv;
  const p = geo.attributes.position;
  if (!T) return geo;
  const sb = slope / Math.hypot(1, slope);
  for (let i = 0; i < uv.count; i++) {
    const s = Math.hypot(p.getX(i), p.getZ(i)) / sb;
    const a = (uv.getX(i) - 0.5) * Math.PI * 2 * sb;
    if (print.kind === 'stripe') uv.setY(i, -s / T[0] / T[2]);
    else uv.setXY(i, (s * Math.sin(a)) / T[0] / T[1], (-s * Math.cos(a)) / T[0] / T[2]);
  }
  return geo;
}
// prints with a place (a band across the chest, a placket down the front): by height on the body
function heightUV(geo, y0, span) {
  return once(`${geo.userData.shared}|h|${y0}|${span}`, () => {
    const g = geo.clone();
    const uv = g.attributes.uv;
    const p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + (p.getY(i) + y0) / span);
    return g;
  });
}

// Long hair as ONE piece (James 2026-12-05 建模: the back of it was a separate plank that came
// away from the bob when the head tipped). A thick curtain that starts up inside the cap, follows
// the round of the head down to the nape (it comes through the cap on the way, lying flat on it,
// so there is no edge to see) and falls straight from there down the back, narrowing to a round
// end at the hips. It is the look James approved: the cap is a bob to the jaw, and only the back
// of it goes on down, as wide as the nape, so from the side the cheek, the neck and the shoulder
// are all in view (it had become a curtain right round to the temples that rested on the
// shoulders: in profile the face was a sliver and there was no neck). Head space, the head's
// middle at the origin; psi is the angle round the head from the back. Closed everywhere but the
// top, the two skins welded along the edges so the outline can follow the normals.
const CAP = { R: 0.875, at: [0, 0.02, 0], s: [1.08, 0.99, 1.01] }; // the cap of her hair (a ball, a little wider than deep)
const HAIR_KEYS = {
  bottom: [[0, -2.28], [0.38, -2.24], [0.62, -2.1], [0.78, -1.8], [0.88, -1.3], [0.98, -0.8], [1.08, -0.55], [1.3, -0.5]], // by |psi|: the fall behind, the bob at the sides
  rx: [[-2.3, 0.52], [-1.7, 0.69], [-1.05, 0.775], [-0.5, 0.771]], // by height: half across, below where it leaves the head
  rz: [[-2.3, 0.61], [-1.7, 0.65], [-1.05, 0.675], [-0.55, 0.68]], // … and how far back
  out: [[0.9, 1], [1.15, 0]], // by |psi|: it comes out through the cap behind; at the sides it stays inside it
  at: [0, 0.2, 0.38, 0.52, 0.64, 0.74, 0.82, 0.9, 0.98, 1.06, 1.18, 1.3], // the |psi| it has points at: close together where its edge turns in under the bob
};
// how far out the hair is at height y: on the cap (from just inside it at the top to just outside,
// `out`: how much of that) while that is wider than the fall below
function hairR(keys, y, k, out = 1) {
  const on = k * Math.sqrt(Math.max(0, CAP.R ** 2 - ((y - CAP.at[1]) / CAP.s[1]) ** 2)) - 0.015 + 0.03 * out * Math.min(1, Math.max(0, (0.05 - y) / 0.35));
  return y >= keys[keys.length - 1][0] ? on : ramp(keys, y);
}
// [at, value] keys, eased from one to the next (a hairline, the width of the hair by height)
function ramp(keys, v) {
  if (v <= keys[0][0]) return keys[0][1];
  for (let k = 1; k < keys.length; k++) {
    if (v > keys[k][0]) continue;
    return keys[k - 1][1] + (keys[k][1] - keys[k - 1][1]) * smooth((v - keys[k - 1][0]) / Math.max(1e-6, keys[k][0] - keys[k - 1][0]));
  }
  return keys[keys.length - 1][1];
}
function longHairGeo(top = 0.15, thick = 0.22, NV = 9) {
  const half = HAIR_KEYS.at;
  const psis = [...half.slice(1).reverse().map((a) => -a), ...half];
  const NU = psis.length - 1;
  const pos = [];
  const idx = [];
  const round = (e) => Math.sqrt(Math.max(0, 1 - e * e)); // (the thickness runs out in a round edge)
  const inner = (i, j) => (i === 0 || i === NU || j === NV ? i * (NV + 1) + j : (NU + 1) * (NV + 1) + i * (NV + 1) + j);
  for (const skin of [0, 1]) {
    for (let i = 0; i <= NU; i++) {
      const psi = psis[i];
      const b = ramp(HAIR_KEYS.bottom, Math.abs(psi));
      const out = ramp(HAIR_KEYS.out, Math.abs(psi));
      const ee = round(Math.max(0, (Math.abs((2 * i) / NU - 1) - 0.8) / 0.2));
      for (let j = 0; j <= NV; j++) {
        const sj = j / NV;
        const y = top + (b - top) * sj;
        const f = ee * round(Math.max(0, (sj - 0.89) / 0.11));
        const t = (thick / 2) * (skin ? 1 + f : 1 - f); // (the two skins close on the middle of it)
        pos.push((hairR(HAIR_KEYS.rx, y, CAP.s[0], out) - t) * Math.sin(psi), y, -(hairR(HAIR_KEYS.rz, y, CAP.s[2], out) - t) * Math.cos(psi));
      }
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * (NV + 1) + j;
    const c = (i + 1) * (NV + 1) + j;
    idx.push(a, c, a + 1, c, c + 1, a + 1); // (the outer skin, facing out)
    idx.push(inner(i, j), inner(i, j + 1), inner(i + 1, j), inner(i + 1, j), inner(i, j + 1), inner(i + 1, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// When the head tips, the hair on it goes with it and the hair hanging below stays where it was,
// bending between the two at the nape: a morph target (so it costs nothing and cannot come
// apart): the shape with the head tipped forward by HAIR_TIP, each point turned back about the
// middle of the head by as much as it hangs free (poseJoints sets how much of it applies).
const HAIR_TIP = 0.4;
const HAIR_STAY = 0.9; // (not quite all of it: the ends swing out a little)
function hang(geo) {
  const P = geo.attributes.position;
  const d = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i);
    const z = P.getZ(i);
    const e = Math.min(1, Math.max(0, (-0.3 - y) / 0.5)); // (free below the nape)
    const a = -HAIR_TIP * HAIR_STAY * e * e * (3 - 2 * e);
    d[i * 3 + 1] = y * Math.cos(a) - z * Math.sin(a) - y;
    d[i * 3 + 2] = y * Math.sin(a) + z * Math.cos(a) - z;
  }
  geo.morphAttributes.position = [new THREE.BufferAttribute(d, 3)];
  geo.morphTargetsRelative = true;
  return geo;
}
// All of her hair that hangs, in one mesh: the long fall and the two cheek locks. Two morph
// targets: 0 the head tipped forward (above), 1 lying down, when the locks draw up to the cheek
// (James 2026-12-05 建模: in bed they lay stiff down to the collar, two dark spikes on the white
// sheet seen from the pillow end). poseJoints sets how much of each.
const LOCK = { at: [0.75, 0.28, 0.31], lean: 0.05, up: 0.4 }; // (`up`: what is left of its length lying down)
function hangingHair() {
  const fall = longHairGeo();
  const lock = lathe([[0, -1.1], [0.085, -1.09], [0.12, -1.02], [0.135, -0.8], [0.142, -0.4], [0.135, -0.1], [0.09, 0.035], [0, 0.06]], 8, 9);
  const where = (sd) => new THREE.Matrix4().makeTranslation(sd * LOCK.at[0], LOCK.at[1], LOCK.at[2]).multiply(new THREE.Matrix4().makeRotationZ(-sd * LOCK.lean));
  const up = new THREE.Matrix4().makeScale(0.92, LOCK.up, 0.92);
  const parts = [{ geo: fall, m: new THREE.Matrix4() }, { geo: lock, m: where(-1) }, { geo: lock, m: where(1) }];
  const g = fuse(parts, { normal: true });
  const P = g.attributes.position.array;
  const n0 = fall.attributes.position.count;
  hang(g);
  const tip = g.morphAttributes.position[0].array;
  for (let i = n0 * 3; i < tip.length; i++) tip[i] = 0; // (the locks go with the head)
  const lie = fuse([parts[0], { geo: lock, m: where(-1).multiply(up) }, { geo: lock, m: where(1).multiply(up) }]).attributes.position.array;
  for (let i = 0; i < lie.length; i++) lie[i] -= P[i];
  g.morphAttributes.position.push(new THREE.BufferAttribute(lie, 3));
  return alike(g);
}
// The three meshes that change shape (her long hair, a skirt, the brows and cheeks) are drawn by
// one shader program between them (James 2026-12-05 建模: each had its own, and the programs
// compiled at load had nearly doubled). For that they must look alike to the renderer: the same
// number of morph targets (MORPHS: the spare ones do nothing) and a colour for every vertex
// (white: the colour itself is the material's, `tinted`).
const MORPHS = 3;
function alike(geo) {
  const n = geo.attributes.position.count;
  const m = geo.morphAttributes.position;
  while (m.length < MORPHS) m.push(geo.morphTargetsRelative ? new THREE.BufferAttribute(new Float32Array(n * 3), 3) : geo.attributes.position.clone());
  if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  return geo;
}
const tinted = (mat) => { mat.vertexColors = true; return mat; };

// ---- one mesh for each rigid piece (James 2026-12-05 建模: the new joints had doubled the draw
// calls: 81 and 96 meshes against 49 and 73) ----
// The model is built part by part as before (a mesh and its outline hull each), then collapsed:
// under each joint (anything made by `pivot`: userData.joint) the parts that hang straight off it
// are baked into
//   * one mesh for everything in a plain toon colour (the colour goes into the vertices; they
//     all share PLAIN, across people too),
//   * one mesh for each other material (a printed cloth, the clear glasses, an unlit detail),
//   * one mesh for all their outline hulls.
// Hats and eyewear from wardrobe.js are plain groups inside the head, so their plain-coloured
// parts and their outlines melt into the head's meshes; what is in another material (dark or
// see-through lenses, the inside of a brim) costs one draw call per material: +1 for sunglasses,
// +4 for the heart ones. A printed top is +3 (body, and each arm). `userData.keep` on an object
// leaves it and everything under it alone (the skirt with its lap morph, the bedclothes, the phone).
const PLAIN = toon('#ffffff');
PLAIN.vertexColors = true;
// A mesh that changes shape never shares a material with one that does not (James 2026-12-05
// 建模: the renderer keeps what it last compiled a material for ON the material, so with the
// brows on PLAIN, the hair's and the skirt's hulls on outlineMat, and their shadows through the
// renderer's one depth material, it worked the program out again at every switch between the two
// kinds, eight to twelve times a frame; the old game never did). Each of these is one material
// for all the people, and compiles to a program that was there already.
const MARKS = PLAIN.clone(); // brows and cheeks
const HULL_MORPH = outlineMat.clone(); // the outline of the long hair, of a skirt
const DEPTH_MORPH = new THREE.MeshDepthMaterial(); // their shadows (as the renderer's own depth material is made)
const isHull = (mat) => mat === outlineMat || mat === HULL_MORPH;
const _bakeN = new THREE.Matrix3();
const WHITE = new THREE.Color(1, 1, 1);
// several parts into one geometry: [{ geo, m (where it is), c (its colour) }]. Written out by
// hand (it was a copy of each part and then BufferGeometryUtils.mergeGeometries, which between
// them took a fifth of the time of a build).
function fuse(parts, { normal = false, uv = false, color = false } = {}) {
  let nv = 0;
  let ni = 0;
  for (const { geo } of parts) { const n = geo.attributes.position.count; nv += n; ni += geo.index ? geo.index.count : n; }
  const pos = new Float32Array(nv * 3);
  const nor = normal ? new Float32Array(nv * 3) : null;
  const uvs = uv ? new Float32Array(nv * 2) : null;
  const col = color ? new Float32Array(nv * 3) : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v0 = 0;
  let i0 = 0;
  for (const { geo, m, c } of parts) {
    const A = geo.attributes;
    const n = A.position.count;
    const e = m.elements;
    const P = A.position.array;
    for (let i = 0, o = v0 * 3; i < n * 3; i += 3, o += 3) {
      const x = P[i];
      const y = P[i + 1];
      const z = P[i + 2];
      pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    if (nor) {
      const k = _bakeN.getNormalMatrix(m).elements;
      const N = A.normal.array;
      for (let i = 0, o = v0 * 3; i < n * 3; i += 3, o += 3) {
        const x = N[i];
        const y = N[i + 1];
        const z = N[i + 2];
        const a = k[0] * x + k[3] * y + k[6] * z;
        const b = k[1] * x + k[4] * y + k[7] * z;
        const d = k[2] * x + k[5] * y + k[8] * z;
        const l = 1 / (Math.hypot(a, b, d) || 1);
        nor[o] = a * l;
        nor[o + 1] = b * l;
        nor[o + 2] = d * l;
      }
    }
    if (uvs && A.uv) uvs.set(A.uv.array, v0 * 2);
    if (col) {
      const own = A.color ? A.color.array : null; // (a mesh that was fused before: its colours are in it)
      for (let i = 0, o = v0 * 3; i < n * 3; i += 3, o += 3) {
        col[o] = c.r * (own ? own[i] : 1);
        col[o + 1] = c.g * (own ? own[i + 1] : 1);
        col[o + 2] = c.b * (own ? own[i + 2] : 1);
      }
    }
    if (geo.index) { const I = geo.index.array; for (let i = 0; i < I.length; i++) idx[i0 + i] = I[i] + v0; i0 += I.length; } else { for (let i = 0; i < n; i++) idx[i0 + i] = v0 + i; i0 += n; }
    v0 += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
const isPlain = (mat) => mat.isMeshToonMaterial && !mat.map && !mat.transparent && mat.side === THREE.FrontSide;
// `all`: nothing is left as it is (a model that never moves: a mesh that could change shape is
// baked in the shape it has, and `keep` counts for nothing). `flat`: and no joints either, the
// whole of it becomes the root's own meshes, less whatever is hidden (see `freeze`).
function collapse(root, all = false, flat = false) {
  root.updateMatrixWorld(true);
  const jobs = new Map(); // joint -> { inv, plain, hull, other: Map(material -> parts), gone }
  const visit = (o, joint) => {
    if (flat ? !o.visible : o.userData.keep && !all) return;
    if (o.userData.joint && !flat) joint = o;
    if (o.isMesh && (all || !o.geometry.morphAttributes.position)) {
      let J = jobs.get(joint);
      if (!J) jobs.set(joint, (J = { inv: new THREE.Matrix4().copy(joint.matrixWorld).invert(), plain: [], hull: [], other: new Map(), gone: [], shadow: false }));
      const part = { geo: o.geometry, m: new THREE.Matrix4().multiplyMatrices(J.inv, o.matrixWorld), c: WHITE };
      if (isHull(o.material)) J.hull.push(part);
      else if (isPlain(o.material)) { part.c = o.material.color; J.plain.push(part); J.shadow = J.shadow || o.castShadow; } else {
        if (!J.other.has(o.material)) J.other.set(o.material, []);
        J.other.get(o.material).push(part);
      }
      J.gone.push(o);
    }
    for (const c of o.children) visit(c, joint);
  };
  visit(root, root);
  const made = new Map(); // joint -> { plain, hull, other: Map(material -> mesh) }
  for (const [joint, J] of jobs) {
    for (const o of J.gone) {
      let p = o.parent;
      if (!p) continue; // (it went with its parent)
      p.remove(o);
      while (p !== joint && !p.userData.joint && !p.isMesh && !p.children.length) { const up = p.parent; up.remove(p); p = up; } // (a hat's group, emptied)
    }
    if (flat) {
      // (what is left was hidden, or is empty)
      for (const c of [...joint.children]) joint.remove(c);
    }
    const out = { plain: null, hull: null, other: new Map() };
    if (J.plain.length) { out.plain = new THREE.Mesh(fuse(J.plain, { normal: true, color: true }), PLAIN); out.plain.castShadow = J.shadow; joint.add(out.plain); }
    for (const [mat, list] of J.other) { const mesh = new THREE.Mesh(fuse(list, { normal: true, uv: true, color: !!mat.vertexColors }), mat); mesh.castShadow = !!mat.isMeshToonMaterial; joint.add(mesh); out.other.set(mat, mesh); }
    if (J.hull.length) { out.hull = new THREE.Mesh(fuse(J.hull), outlineMat); out.hull.renderOrder = -1; joint.add(markOutline(out.hull)); }
    made.set(joint, out);
  }
  return made;
}
// A model that will never move again (a shop mannequin; James 2026-12-05 建模: the mall's second
// floor has 37 of them): everything of it that shows, baked into one mesh for the plain colours,
// one for each other material (a printed cloth, a dark lens) and one for all the outlines. Hide
// what should not show first. The picture is the same; the rig is gone.
export function freeze(group) {
  collapse(group, true, true);
  return group;
}

export function buildPerson(look = {}) {
  const m = (c) => toon(c);
  const colors = { ...C, ...(look.colors || {}) };
  const mats = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, m(v)]));
  // clothes with a print (stripes, checks, flowers …): the pattern as a texture
  if (look.topPrint) mats.top = m(printTexture(colors.top, look.topPrint));
  if (look.bottomPrint && !look.pants) mats.skirt = m(printTexture(colors.skirt, look.bottomPrint));
  if (look.onepiece) mats.skirt = mats.top; // 連身 (James 2026-12-05): the same cloth all the way down
  const tPrint = look.topPrint || null;
  const bPrint = look.onepiece ? tPrint : look.pants ? null : look.bottomPrint || null;
  // (a band, a placket: it has a place on the body, so it is mapped by height. Paws, stars and
  // the lines of a track top go the same way: they do not repeat by the metre like the ones in TILE)
  const placed = tPrint && !TILE[tPrint.kind];
  // `look.still`: a model that will never move or change its face (a shop mannequin, a
  // thumbnail). It gets no phone, no bedclothes and only the one face, and nothing in it is kept
  // apart to change shape later (James 2026-12-05 建模: 37 of these are built while the page loads).
  const still = !!look.still;
  const sleeveMat = tPrint && tPrint.kind === 'placket' ? m(colors.top) : mats.top; // (the buttons go down the front, not down each arm)
  // A part, with its black outline: a copy of it a little bigger, drawn inside out (an inverted
  // hull, as parts.withOutline makes). The outline is `o` thick in world units whatever the size
  // of the part: the hull grows by that about the middle of the part (`ext` gives the half-size
  // of an open shell that is not centred; `stand`: up from its base, for a part standing on
  // another; `push`: out along the normals, for a shape of its own that no scaled copy fits).
  // These are only the pieces: `collapse` at the end bakes them together joint by joint.
  const put = (geo, mat, parent, { p = [0, 0, 0], s = null, r = null, o = O_SMALL, ext = null, stand = false, push = false } = {}) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p[0], p[1], p[2]);
    if (s) mesh.scale.set(s[0], s[1], s[2]);
    if (r) mesh.rotation.set(r[0], r[1], r[2]);
    mesh.castShadow = true;
    const morphs = !!geo.morphAttributes.position;
    if (morphs) mesh.customDepthMaterial = DEPTH_MORPH;
    if (o) {
      const k = mesh.scale;
      let hull;
      if (push) {
        hull = new THREE.Mesh(once(`${geo.userData.shared}|push|${o}|${k.x}|${k.y}|${k.z}`, () => {
          const hg = new THREE.BufferGeometry();
          const P = geo.attributes.position.clone();
          const N = geo.attributes.normal;
          for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + (N.getX(i) * o) / k.x, P.getY(i) + (N.getY(i) * o) / k.y, P.getZ(i) + (N.getZ(i) * o) / k.z);
          hg.setAttribute('position', P);
          hg.setIndex(geo.index);
          if (geo.morphAttributes.position) { hg.morphAttributes.position = geo.morphAttributes.position; hg.morphTargetsRelative = geo.morphTargetsRelative; } // (it changes shape with the part; relative, so the same targets do)
          return hg;
        }), morphs ? HULL_MORPH : outlineMat);
      } else {
        let c = null;
        let half = ext;
        if (!half) {
          if (!geo.boundingBox) geo.computeBoundingBox();
          const b = geo.boundingBox;
          half = [(b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2];
          c = b.getCenter(new THREE.Vector3());
        }
        hull = new THREE.Mesh(geo, morphs ? HULL_MORPH : outlineMat);
        hull.scale.set(1 + o / Math.max(0.01, half[0] * k.x), 1 + o / Math.max(0.01, half[1] * k.y), 1 + o / Math.max(0.01, half[2] * k.z));
        if (c) hull.position.set(c.x * (1 - hull.scale.x), c.y * (1 - hull.scale.y), c.z * (1 - hull.scale.z)); // (grows about the middle of the part)
        if (stand) { hull.scale.y = 1 + o / (2 * half[1] * k.y); hull.position.y = geo.boundingBox.min.y * (1 - hull.scale.y); } // (… or up from its base: the part stands on another)
      }
      hull.renderOrder = -1;
      mesh.add(hull);
    }
    parent.add(mesh);
    return mesh;
  };
  // a joint: what hangs straight off it becomes one piece (collapse)
  const pivot = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.joint = true; parent.add(g); return g; };
  // a part that stays a mesh of its own (it changes shape or is shown and hidden by itself)
  const own = (o) => { if (still) return o; o.userData.keep = true; o.traverse((c) => { if (isHull(c.material)) markOutline(c); }); return o; };
  const group = new THREE.Group(); // placed in the world
  const model = pivot(group, 0, 0, 0); // tipped over when lying down

  // ---- lower body: skirt from the waist, legs from the hem ----
  const waist = pivot(model, 0, 1.5, 0);
  let skirt;
  if (look.pants) {
    // trousers: a round seat, hidden under the hem of the top when standing, and a leg from each
    // hip (it was a flared block that read as a short skirt)
    // (its size is in the shape itself: the callers set this mesh's scale)
    skirt = own(put(printUV(once('seat', () => new THREE.SphereGeometry(1, 16, 12).scale(0.44, 0.23, 0.31).translate(0, -0.12, 0)), look.onepiece ? tPrint : null, 2.4), mats.skirt, waist));
  } else {
    // a skirt to below the knee, a little narrower front to back: close under the hem of the
    // top (so the top hangs over it with a clean edge), then flaring to the same hem as ever.
    // Sitting, it becomes a lap (a second shape the same mesh moves to: poseJoints): shorter,
    // flat, as wide as the hips
    const SLOPE = 0.44;
    const geo = once(`skirt|${bPrint && TILE[bPrint.kind] ? bPrint.kind : ''}`, () => {
      const pts = [[0, -1]];
      for (const t of [1, 0.84, 0.67, 0.5, 0.35, 0.175, 0]) pts.push([t < 0.35 ? 0.36 + 0.105 * (t / 0.35) : 0.465 + 0.335 * ((t - 0.35) / 0.65), -t]);
      pts.push([0, 0]);
      const g = coneUV(lathe(pts, 16), bPrint, SLOPE).scale(1, 1, 0.9);
      const base = g.attributes.position;
      const lap = new Float32Array(base.count * 3);
      const pw = (v) => Math.sign(v) * Math.abs(v) ** 0.72; // (a soft-cornered lap, not a box)
      for (let i = 0; i < base.count; i++) {
        const t = -base.getY(i);
        const r = Math.hypot(base.getX(i), base.getZ(i) / 0.9);
        const a = Math.atan2(base.getX(i), base.getZ(i) / 0.9);
        const k = r < 1e-4 ? 0 : 1;
        lap[i * 3] = k * (0.51 + 0.06 * t) * pw(Math.sin(a));
        lap[i * 3 + 1] = -0.8 * t;
        lap[i * 3 + 2] = k * (0.19 + 0.04 * t) * pw(Math.cos(a));
      }
      g.morphAttributes.position = [new THREE.BufferAttribute(lap, 3)];
      return alike(g);
    });
    // (a dress is the top's cloth all the way down: the skirt, which changes shape, gets a copy
    // of that material to itself, see MARKS; a still model's skirt is baked into the body)
    skirt = own(put(geo, tinted(look.onepiece && !still ? mats.skirt.clone() : mats.skirt), waist, { o: O_BIG }));
  }
  const legs = pivot(waist, 0, -0.95, 0);
  const legL = pivot(legs, 0, 0, 0);
  const legR = pivot(legs, 0, 0, 0);
  const knees = [];
  const thighs = [];
  const kind = look.shoeKind || 'sneaker';
  // the sole: pale under a dark shoe, a shade of rubber under a light one
  const shoeCol = new THREE.Color(colors.shoe);
  const soleCol = kind === 'loafer' ? new THREE.Color(colors.shoeAccent) : kind === 'boot' ? shoeCol.clone().multiplyScalar(0.72)
    : kind === 'slipper' ? shoeCol.clone() : shoeCol.getHSL({}).l < 0.3 ? new THREE.Color('#dedad0') : shoeCol.clone().lerp(new THREE.Color('#b3a48c'), 0.45);
  const soleMat = toon(`#${soleCol.getHexString()}`);
  // a shoe is one shape cut in two: the sole (a slab, round at heel and toe) and the upper
  // standing on it (a dome with the same footprint, a little inside the edge of the sole)
  const soleGeo = once('sole', () => {
    const foot = new THREE.Shape();
    foot.absarc(0, 0.15, 0.15, 0, Math.PI);
    foot.absarc(0, -0.15, 0.15, Math.PI, Math.PI * 2);
    return new THREE.ExtrudeGeometry(foot, { depth: 0.064, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 4 }).rotateX(-Math.PI / 2).translate(0, -0.032, 0); // (0.08 thick with its bevels, lying flat)
  });
  const upperGeo = once('upper', () => clampY(new THREE.CapsuleGeometry(0.15, 0.3, 3, 10).rotateX(Math.PI / 2), 0, 1));
  const K = look.pants && !look.shorts ? 1.14 : 1.08; // (a bigger shoe under a trouser leg, so it shows in front of the cuff)
  const GROUND = -0.55;
  for (const [lg, sx] of [[legL, -0.2], [legR, 0.2]]) {
    const sd = Math.sign(sx);
    lg.position.x = sx;
    const knee = pivot(lg, look.pants ? sd * 0.025 : 0, 0, 0); // (trousers: a little apart, so there is a gap between the legs)
    knee.rotation.x = KNEE_REST;
    knees.push(knee);
    const thigh = pivot(waist, sx + (look.pants ? sd * 0.025 : 0), HIP_Y, 0);
    thigh.userData.swing = !!look.pants;
    thighs.push(thigh);
    const legPrint = look.onepiece ? tPrint : null;
    if (look.shorts) {
      // (James 2026-12-05 建模: to a hand above the knee. They ended just under the new longer
      // hem of the top, so only a rim of them showed and it read as a long tee and no bottoms)
      put(printUV(limb(0.215, 0.21, 0.47, 10, 0.3), legPrint, 1.3), mats.skirt, thigh);
      put(limb(0.135, 0.12, THIGH, 8), mats.skin, thigh);
      put(limb(0.12, 0.1, 0.32, 8), mats.skin, knee);
      if (kind !== 'slipper') put(gTube(0.115, 0.11, 0.14, 8), mats.sock, knee, { p: [0, -0.32, 0], o: 0.016 });
    } else if (look.pants) {
      put(printUV(limb(0.198, 0.18, THIGH, 10), legPrint, 1.2), mats.skirt, thigh);
      put(printUV(limb(0.18, 0.165, 0.3, 10, 0.45), legPrint, 1.1), mats.skirt, knee);
    } else {
      // under the skirt: her legs (the thighs only show when she sits and the skirt rides up to
      // the knee), white socks to the shin
      put(limb(0.125, 0.11, THIGH, 8), mats.skin, thigh);
      thigh.visible = false;
      put(limb(0.11, 0.098, 0.3, 8), mats.skin, knee);
      if (kind !== 'slipper') put(gTube(0.118, 0.112, 0.3, 8), mats.sock, knee, { p: [0, -0.25, 0], o: 0.016 });
    }
    const Z = 0.09 * K;
    const soleTop = GROUND + (kind === 'slipper' ? 0.1 : 0.08);
    put(soleGeo, soleMat, knee, { p: [0, (GROUND + soleTop) / 2, Z], s: [1.12 * K, (soleTop - GROUND) / 0.08, 1.05 * K] }); // (wide enough to stand the upper's outline on)
    if (kind === 'slipper') {
      put(upperGeo, look.pants && !look.shorts ? mats.shoe : look.pants ? mats.skin : mats.sock, knee, { p: [0, soleTop - 0.01, Z + 0.01], s: [0.82 * K, 0.6, 0.9 * K], o: 0.018, stand: true });
      const strap = new THREE.Mesh(gBox(0.29 * K, 0.07, 0.14), mats.shoeAccent);
      strap.position.set(0, soleTop + 0.035, Z + 0.1);
      knee.add(strap);
    } else {
      put(upperGeo, mats.shoe, knee, { p: [0, soleTop - 0.01, Z], s: [1.04 * K, kind === 'loafer' ? 0.85 : 1.05, K], o: 0.018, stand: true });
      if (kind === 'boot') put(gTube(0.168, 0.16, 0.4, 10), mats.shoe, knee, { p: [0, -0.2, 0] });
      const stripe = new THREE.Mesh(gBox(0.312 * K, 0.05, 0.2), mats.shoeAccent);
      stripe.position.set(0, soleTop + 0.035, Z - 0.06 * K);
      knee.add(stripe);
    }
  }

  // ---- the top, neck, arms ----
  // (round shoulders closing in to the neck; the bottom of it is the `hem`, a piece of its own:
  // a long loose tee, the ribbed band of a sweatshirt, or the waist of a dress. It covers the top
  // of the skirt or the seat of the trousers, and tucks up out of the way when sitting)
  const TZ = 0.78;
  // (James 2026-12-05 建模: a short-sleeved top was a box. It now slopes from the neck out to the
  // shoulder and narrows a little from the chest to the hem, which hangs straight; a sweatshirt
  // or a shirt keeps its square shoulders and straight sides)
  const soft = !!look.shortSleeves;
  const torsoGeo = once(`torso|${soft}`, () => lathe(soft
    ? [[0, -0.6], [0.39, -0.6], [0.448, -0.57], [0.455, -0.45], [0.468, -0.22], [0.49, 0], [0.498, 0.13], [0.49, 0.27], [0.46, 0.37], [0.4, 0.445], [0.325, 0.492], [0.25, 0.517], [0.18, 0.53], [0, 0.535]]
    : [[0, -0.6], [0.43, -0.6], [0.495, -0.57], [0.5, -0.46], [0.5, 0], [0.495, 0.22], [0.485, 0.36], [0.45, 0.45], [0.37, 0.505], [0.26, 0.527], [0.18, 0.533], [0, 0.535]], 16, 14));
  put(placed ? heightUV(torsoGeo, 0, 1.4) : printUV(torsoGeo, tPrint, 2.9), mats.top, model, { p: [0, 1.85, 0], s: [1.08, 1, TZ], o: O_BIG });
  const HEM_Y = 1.4;
  const tee = look.onepiece || look.shortSleeves; // (a plain straight hem; otherwise the ribbed band of a sweatshirt)
  // (over trousers a tee hangs long and covers the seat; over shorts the top stops where it does
  // over a skirt, so a good third of the thigh is shorts)
  const hemLen = HEM_Y - (look.shorts && !look.onepiece ? 1.15 : look.pants ? (tee ? 1.07 : 1.14) : look.onepiece ? 1.27 : 1.15);
  const rb = soft ? 0.463 : tee ? 0.507 : 0.515;
  const hemPts = soft
    ? [[0, -hemLen], [rb - 0.075, -hemLen], [rb - 0.018, -hemLen + 0.024], [rb - 0.006, -hemLen + 0.08], [rb, -0.06], [rb - 0.03, 0]]
    : tee
      ? [[0, -hemLen], [rb - 0.07, -hemLen], [rb - 0.012, -hemLen + 0.022], [rb, -hemLen + 0.07], [rb, -0.06], [rb - 0.03, 0]]
      : [[0, -hemLen], [rb - 0.06, -hemLen], [rb - 0.01, -hemLen + 0.02], [rb, -hemLen + 0.06], [rb, -hemLen + 0.15], [rb - 0.012, -hemLen + 0.19], [0.5, -hemLen + 0.21], [0.48, 0]];
  const hemGeo = once(`hem|${soft}|${tee}|${hemLen}`, () => lathe(hemPts, 16));
  const hem = pivot(model, 0, HEM_Y, 0);
  put(placed ? heightUV(hemGeo, HEM_Y - 1.85, 1.4) : printUV(hemGeo, tPrint, 2.9), mats.top, hem, { s: [1.08, 1, look.onepiece || look.pants ? TZ + 0.012 : 0.86], o: O_BIG }); // (deeper over a skirt, to cover the top of it)
  if (!tPrint) {
    const patch = new THREE.Mesh(gDisc(0.07, 10), m('#f4f2ec'));
    patch.position.set(0.18, 1.98, 0.372);
    patch.rotation.y = 0.28;
    model.add(patch);
  }
  put(gTube(0.17, 0.185, 0.3, 10), mats.skin, model, { p: [0, 2.46, -0.01] });
  const collar = new THREE.Mesh(gRing(0.2, 0.042, 5, 12), mats.top); // (flush on the top: no outline of its own)
  collar.position.set(0, 2.385, -0.01);
  collar.rotation.x = Math.PI / 2;
  model.add(collar);
  const elbows = [];
  // (a band across the chest goes on across the sleeves at the same height: the arm hangs from
  // 2.2, the body's own middle is at 1.85. James 2026-12-05 建模: it stepped at each armpit)
  const band = !!tPrint && tPrint.kind === 'band';
  const sleeveUV = (geo, down) => (band ? heightUV(geo, 2.2 - 1.85 - down, 1.4) : printUV(geo, tPrint, 1.0));
  const arms = [-1, 1].map((sd) => {
    const arm = pivot(model, sd * 0.56, 2.2, 0);
    const elbow = pivot(arm, 0, -0.4, 0);
    elbow.rotation.x = -ELBOW_REST;
    elbows.push(elbow);
    if (look.shortSleeves) {
      // a short sleeve, loose round the arm: it sits a little low on the joint, so the line from
      // the neck runs down into a round shoulder (it stood up from it as a puff)
      put(limb(0.118, 0.112, 0.34, 8), mats.skin, arm, { p: [0, -0.06, 0] }); // (it starts inside the sleeve: its round top came through the lowered one)
      put(sleeveUV(limb(0.14, 0.15, 0.2, 10, 0.3), 0.035), sleeveMat, arm, { p: [0, -0.035, 0] });
      put(limb(0.112, 0.1, 0.26, 8), mats.skin, elbow);
      if (look.tattoo && sd < 0) for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(gBox(0.05, 0.06, 0.02), mats.dark); t.position.set(-0.02, -0.02 - k * 0.075, 0.103 - k * 0.003); elbow.add(t); }
      if (look.bracelet && sd > 0) { const br = new THREE.Mesh(gRing(0.113, 0.032, 6, 14), mats.dark); br.rotation.x = Math.PI / 2; br.position.y = -0.25; elbow.add(br); }
    } else {
      put(sleeveUV(limb(0.165, 0.155, 0.4, 10), 0), sleeveMat, arm);
      put(sleeveUV(limb(0.155, 0.145, 0.2, 10), 0.4), sleeveMat, elbow);
    }
    put(gBall(0.14, 10, 7), mats.skin, elbow, { p: [0, -0.38, 0.01] });
    return arm;
  });

  // ---- head ----
  const head = pivot(model, 0, HEAD_Y, 0);
  head.scale.setScalar(HEAD_S);
  put(gBall(0.82, 20, 12), mats.skin, head, { s: SKULL, o: O_BIG }); // (24 by 16 before: 560 triangles more with its outline, for an edge 0.003 rounder)
  // hair that hangs (her long hair): it stays hanging when the head tips (poseJoints, `hang`)
  const hair = [];
  const shell = (R, keys, p, s, rows = 9) => put(once(`shell|${R}|${rows}|${keys}`, () => { const line = hairline(keys); return shellGeo(R, line.yaws, line.lower, rows); }), mats.hair, head, { p, s, o: O_BIG, ext: [R, R, R] });
  const fringe = (R, p, s, locks) => { for (const [a0, a1, bottom, slant, cw, ch] of locks) put(once(`fringe|${R}|${a0}|${a1}|${bottom}|${slant}|${cw}|${ch}`, () => fringeGeo(R + (a0 + a1 > 0 ? 0.014 : 0.008) + Math.abs(a0 + a1) * 0.004, a0, a1, 0.6, bottom, slant, cw, ch)), mats.hair, head, { p, s, o: 0 }); };
  if (look.shortHair) {
    // short and thick: one cap of hair with its own hairline (high over the brow, down in front
    // of the ear in a round sideburn, up over the ear, down again to the nape), a soft fringe of
    // three locks swept across, and a few small tufts standing up on top. Small ears show.
    const P0 = [0, 0.05, -0.01];
    const S0 = [1.085, 1.04, 1.03];
    // (look.bald: a shop mannequin has no hair. In its pale colour the dark inside of the cap
    // showed round the far side of the head. James 2026-12-05 建模)
    if (!look.bald) {
      shell(0.88, [[0, 0.45], [0.84, 0.45], [1.0, -0.08], [1.33, -0.11], [1.46, 0.01], [1.68, 0.01], [1.92, -0.33], [Math.PI, -0.37]], P0, S0);
      fringe(0.88, P0, S0, [[-1.05, -0.3, 0.37, 0.05, 0.42, 0.09], [-0.3, 0.42, 0.335, -0.03, 0.42, 0.09], [0.42, 1.05, 0.385, -0.06, 0.42, 0.09]]);
    }
    for (const sd of [-1, 1]) put(gBall(1, 8, 6), mats.skin, head, { p: [sd * 0.895, -0.13, -0.03], s: [0.07, 0.118, 0.09], o: O_BIG });
    for (const [x, y, z, r, rx, rz] of (look.hat || look.bald ? [] : [[0, 0.85, 0.15, 0.27, 0.3, 0], [-0.35, 0.79, 0.05, 0.24, 0.2, 0.4], [0.38, 0.8, 0.0, 0.25, 0.1, -0.35], [0.05, 0.77, -0.38, 0.25, -0.4, 0.1]])) {
      put(once(`tuft|${r}`, () => new THREE.ConeGeometry(r, 0.5, 8)), mats.hair, head, { p: [x, y, z], r: [rx, 0, rz] });
    }
  } else {
    // long hair, all one head of it (James 2026-12-05 建模): the cap over the top with its
    // hairline (a straight fringe line over the brow, then straight down in front of the ear to
    // a bob at the jaw: the ears are under it), a full fringe of four wide locks, a round lock
    // down each cheek to the shoulder, and from under the back of the bob the rest of it falling
    // in one piece down the back to the hips (longHairGeo)
    const P0 = CAP.at;
    const S0 = CAP.s;
    shell(CAP.R, [[0, 0.47], [0.9, 0.47], [1.08, -0.5], [1.6, -0.5], [2.1, -0.58], [Math.PI, -0.58]], P0, S0); // (low at the back: the head tips forward out of the hanging hair, and stays covered)
    fringe(CAP.R, P0, S0, [[-1.17, -0.58, 0.3, 0.02, 0.26, 0.06], [-0.58, -0.04, 0.275, -0.012, 0.26, 0.06], [-0.04, 0.55, 0.3, 0.012, 0.26, 0.06], [0.55, 1.17, 0.283, -0.02, 0.26, 0.06]]);
    hair.push(own(put(once('longHair', hangingHair), tinted(m(colors.hair)), head, { o: O_BIG, push: true }))); // (its outline bends with it: `put`)
  }
  // ---- face: dot eyes with a shine (smiling shut, half shut, or shut in sleep: setFace), brows,
  // a dot of a nose, rosy cheeks, a mouth that can smile, turn down, open or round into an "o" ----
  // Each shape of an eye or of the mouth is a little joint of its own, one shown at a time;
  // `updateFace` eases from one face to the next.
  const white = m('#ffffff'); // (the shine: with the dot in one mesh)
  const lidGeo = once('lid', () => new THREE.TorusGeometry(0.22, 0.021, 4, 8, 0.92).rotateZ(Math.PI / 2 - 0.46).translate(0, -0.22, 0));
  const arcGeo = gRing(0.095, 0.025, 5, 10, Math.PI);
  const eyes = [-1, 1].map((sd) => {
    const e = pivot(head, sd * 0.27, -0.04, 0.775); // (its y scale is the blink: the caller's)
    e.rotation.y = sd * 0.33;
    const v = pivot(e, 0, 0, 0); // (squashed shut for a moment when the eye changes shape)
    const shape = (...parts) => { const g = pivot(v, 0, 0, 0); g.add(...parts); g.visible = false; return g; };
    const dot = new THREE.Mesh(gBall(1, 12, 8), mats.eye);
    dot.scale.set(0.09, 0.132, 0.03); // (as big on the body as before the head got smaller)
    const shine = new THREE.Mesh(gBall(1, 6, 4), white);
    shine.scale.set(0.032, 0.032, 0.012);
    shine.position.set(0.032, 0.053, 0.03);
    const ball = shape(dot, shine); // (its scale is the size of the open eye)
    e.userData = { joint: true, v, dot: ball, arc: null, half: null, shut: null };
    if (still) return e;
    // smiling shut: an arch
    const arch = new THREE.Mesh(arcGeo, mats.eye);
    arch.position.set(0, -0.06, 0.012);
    arch.scale.set(1, 0.9, 0.6);
    // half shut: the lower half of the eye under a lid that droops at the outer end
    const moon = new THREE.Mesh(once('moon', () => new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), mats.eye);
    moon.scale.set(0.09, 0.1, 0.03);
    moon.position.y = -0.03;
    const lid = new THREE.Mesh(lidGeo, mats.eye);
    lid.position.set(0, -0.022, 0.012);
    lid.rotation.z = -sd * 0.3;
    lid.scale.z = 0.6;
    const glint = new THREE.Mesh(gBall(1, 8, 6), white);
    glint.scale.set(0.022, 0.018, 0.01);
    glint.position.set(0.03, -0.06, 0.028);
    // asleep: the lid closed, a soft curve the other way up
    const closed = new THREE.Mesh(arcGeo, mats.eye);
    closed.position.set(0, 0.012, 0.012);
    closed.rotation.z = Math.PI;
    closed.scale.set(1.04, 0.5, 0.6);
    Object.assign(e.userData, { arc: shape(arch), half: shape(moon, lid, glint), shut: shape(closed) });
    return e;
  });
  // Brows and cheeks: one mesh for the four of them. What moves is in three morph targets (the
  // brows up the forehead, their inner ends lifted, the cheeks bigger): BROW_REF, CHEEK_REF.
  // (On a still model they are four plain parts of the head like any other.)
  const browGeo = gRing(0.2, look.shortHair ? 0.022 : 0.017, 5, 8, 0.72);
  const cheekGeo = gBall(1, 8, 5);
  const at = new THREE.Object3D();
  const browAt = (sd, up, tilt) => {
    const x = sd * 0.275;
    const y = 0.2 + up;
    at.position.set(x, y, Math.sqrt(Math.max(0.01, 0.82 * 0.82 - (x / SKULL[0]) ** 2 - (y / SKULL[1]) ** 2)) + 0.008); // (on the forehead, wherever it has moved to)
    at.rotation.set(-Math.asin(Math.min(0.9, y / 0.82)), sd * 0.33, -sd * tilt);
    at.scale.set(1, 1, 0.6);
    at.updateMatrix();
    return at.matrix.clone().multiply(BROW_SET); // (the arc of the brow: turned level, hung from its middle)
  };
  const cheekAt = (sd, k) => {
    at.position.set(sd * 0.46, -0.2, 0.66);
    at.rotation.set(0, sd * 0.6, 0);
    at.scale.set(0.12 * k, 0.065 * k, 0.03);
    at.updateMatrix();
    return at.matrix.clone();
  };
  let marks = null;
  if (still) {
    for (const sd of [-1, 1]) {
      for (const [geo, mat, where] of [[browGeo, mats.hair, browAt(sd, 0, 0)], [cheekGeo, mats.blush, cheekAt(sd, 1)]]) { const o = new THREE.Mesh(geo, mat); o.matrixAutoUpdate = false; o.matrix.copy(where); head.add(o); }
    }
  } else {
    marks = new THREE.Mesh(once(`marks|${browGeo.userData.shared}|${colors.hair}|${colors.blush}`, () => {
      const parts = [];
      const moved = [[], [], []];
      const still0 = (mm) => ({ geo: mm.geo, m: mm.m });
      for (const sd of [-1, 1]) {
        const brow = { geo: browGeo, m: browAt(sd, 0, 0), c: new THREE.Color(colors.hair) };
        const cheek = { geo: cheekGeo, m: cheekAt(sd, 1), c: new THREE.Color(colors.blush) };
        parts.push(brow, cheek);
        moved[0].push({ geo: browGeo, m: browAt(sd, BROW_REF[0], 0) }, still0(cheek));
        moved[1].push({ geo: browGeo, m: browAt(sd, 0, BROW_REF[1]) }, still0(cheek));
        moved[2].push(still0(brow), { geo: cheekGeo, m: cheekAt(sd, 1 + CHEEK_REF) });
      }
      const g = fuse(parts, { normal: true, color: true });
      const from = g.attributes.position.array;
      g.morphTargetsRelative = true;
      g.morphAttributes.position = moved.map((list) => { const d = fuse(list).attributes.position.array; for (let i = 0; i < d.length; i++) d[i] -= from[i]; return new THREE.BufferAttribute(d, 3); });
      return g;
    }), MARKS);
    marks.userData.keep = true;
    head.add(marks);
  }
  // (the nose: a flat dot a shade warmer than the skin, no outline, so it never reads as a spot)
  const noseCol = new THREE.Color(colors.skin).lerp(new THREE.Color(colors.blush), 0.38).multiplyScalar(0.97);
  const nose = new THREE.Mesh(gBall(1, 8, 4), toon(`#${noseCol.getHexString()}`));
  nose.scale.set(0.034, 0.024, 0.012);
  nose.position.set(0, -0.145, 0.808);
  nose.rotation.x = 0.17;
  head.add(nose);
  if (look.glasses) {
    // clear frames, a little grey; the arms go round the head to the ears
    const frameMat = new THREE.MeshLambertMaterial({ color: '#c9ced2', transparent: true, opacity: 0.85 });
    for (const sd of [-1, 1]) {
      const rim = new THREE.Mesh(gRing(0.19, 0.03, 5, 16), frameMat);
      rim.scale.set(1.15, 0.9, 1);
      rim.position.set(sd * 0.28, -0.03, 0.8);
      rim.rotation.y = sd * 0.3;
      head.add(rim);
      head.add(templeArm(sd, 0.28 + 0.19 * 1.15 * Math.cos(0.3), 0.8 - 0.19 * 1.15 * Math.sin(0.3), -0.01, 0.03, frameMat));
    }
    const bridge = new THREE.Mesh(gBox(0.16, 0.03, 0.03), frameMat);
    bridge.position.set(0, 0.02, 0.84);
    head.add(bridge);
  }
  if (look.face) head.add(personFace(look.face)); // 面部裝飾 (James 2026-12-05)
  if (look.hat) head.add(personHat(look.hat));
  // the mouth: one shape shown at a time (it lies back along the curve of the chin, flat on it)
  const mouth = pivot(head, 0, -0.27, 0.772);
  mouth.rotation.x = 0.33;
  mouth.scale.set(1.06, 1.06, 0.6);
  const lips = pivot(mouth, 0, 0, 0); // (it shrinks away for a moment when the mouth changes shape)
  const mw = look.grin ? 0.11 : 0.06;
  const smile = pivot(lips, 0, 0, 0.014); // (turned over, the same curve is a frown)
  const curve = new THREE.Mesh(gRing(mw, 0.016, 4, 10, Math.PI), mats.mouth);
  curve.rotation.z = Math.PI;
  smile.add(curve);
  const face = { eyes, marks, lips, smile, open: null, oh: null, drool: null, mw, s: null };
  let phone = null;
  let blanket = null;
  if (!still) {
    const open = pivot(lips, 0, 0.035, 0.02); // laughing: a half round, the tongue in it
    const gape = new THREE.Mesh(gDisc(mw + 0.035, 14, Math.PI, Math.PI), mats.mouth);
    const tongue = new THREE.Mesh(gDisc(0.05, 10), new THREE.MeshBasicMaterial({ color: '#e98f8a' }));
    tongue.scale.set(1, 0.55, 1);
    tongue.position.set(0, -(mw + 0.035) * 0.68, 0.004);
    open.add(gape, tongue);
    // (hungry: the same happy mouth, a drop at its corner)
    const drool = pivot(open, mw + 0.012, -0.03, 0.008); // (it grows from the corner of the mouth)
    const drop = new THREE.Mesh(once('drop', dropGeo), new THREE.MeshBasicMaterial({ color: '#9fd3ee' }));
    drop.scale.set(0.05, 0.1, 0.02);
    drop.rotation.z = Math.PI;
    drop.position.y = -0.045;
    drool.add(drop);
    const oh = pivot(lips, 0, -0.01, 0.02);
    oh.add(new THREE.Mesh(gDisc(0.05, 12), mats.mouth));
    Object.assign(face, { open, oh, drool });

    // phone, held in both hands (James 2026-12-04: the screen faced the ceiling). It hangs off the
    // model, not an arm: animateProps puts it just past the two hands every frame and turns its
    // screen (the +z face) to the eyes, whatever the pose.
    phone = new THREE.Group();
    phone.userData.keep = true;
    const ph = new THREE.Mesh(gBox(0.3, 0.52, 0.045), mats.dark);
    const screen = new THREE.Mesh(once('screen', () => new THREE.PlaneGeometry(0.25, 0.45)), new THREE.MeshBasicMaterial({ color: '#bfe3ff' }));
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
    blanket = new THREE.Group();
    const mesh = (geo, mat, x, y, z, parent, outline = 0.03) => own(put(geo, mat, parent, { p: [x, y, z], o: outline, ext: [1, 1, 1] }));
    const quilt = mesh(once('quilt', () => new RoundedBoxGeometry(2.3, 2.75, 1.45, 3, 0.45)), m(colors.duvet), 0, 0.82, 0.27, blanket, 0.03); // (the outline as parts.withOutline has it)
    const fold = mesh(once('fold', () => new RoundedBoxGeometry(2.36, 0.42, 1.25, 3, 0.18)), m('#f6f4ee'), 0, 2.08, 0.15, blanket, 0);
    const mound = mesh(gBall(1, 16, 10), m('#9cc3de'), 0, 1.0, -0.1, blanket, 0);
    mound.scale.set(1.2, 1.65, 0.9);
    const collarB = mesh(gRing(1, 0.13, 6, 16, Math.PI), m('#f6f4ee'), 0, 2.08, -0.1, blanket, 0);
    collarB.rotation.x = Math.PI / 2;
    collarB.scale.set(0.92, 0.62, 1.4);
    blanket.userData = { quilt, fold, mound, collar: collarB, keep: true };
    model.add(blanket);
    blanket.visible = false;
  }

  // one mesh for each rigid piece; `torso` is the body's (shop.js frames a thumbnail on it)
  const made = collapse(group, still).get(model);
  const torso = made.other.get(mats.top) || made.plain;
  const L = { group, model, waist, skirt, legs, legL, legR, torso, arms, head, eyes, mouth, phone, blanket, elbows, knees, thighs, hem, hair, face, mood: 'neutral' };
  setFace(L, 'neutral', true);
  return L;
}
const RIG_KEYS = ['model', 'waist', 'skirt', 'legs', 'legL', 'legR', 'torso', 'arms', 'head', 'eyes', 'mouth', 'phone', 'blanket', 'elbows', 'knees', 'thighs', 'hem', 'hair', 'face'];

// ---- the face (2026-12-05) ----
// brow: [how far up, how far the inner end is lifted (worried) or dropped (cross)]; eye: the
// eye's size [across, up], 'arc' for eyes smiling shut, 'half' for half shut under a drooping
// lid, 'shut' for asleep; mouth: 'smile', 'frown', 'open', or the size of an "o" (small and flat,
// it is a mouth closed on a thought); drool: a drop at the corner of the mouth.
// The blink is separate (the caller squashes L.eyes[i].scale.y) and goes on working.
// A model built with `look.still` has only the neutral face in it.
// Which face goes with what somebody is doing is each person's own small table (FACE_FOR in
// createLala, and in gao.js): to add an expression, add a line here and name it there.
const FACES = {
  neutral: { brow: [0, 0], eye: [1, 1], mouth: 'smile', cheek: 1 },
  happy: { brow: [0.03, -0.06], eye: 'arc', mouth: 'open', cheek: 1.25 },
  content: { brow: [0.015, -0.03], eye: 'arc', mouth: 'smile', cheek: 1.2 }, // (petting the cat, a good meal)
  sleepy: { brow: [-0.015, 0.24], eye: 'half', mouth: [0.62, 0.5], cheek: 1 },
  asleep: { brow: [-0.02, 0.1], eye: 'shut', mouth: [0.42, 0.36], cheek: 1 },
  surprised: { brow: [0.04, 0.06], eye: [1.16, 1.2], mouth: [1.15, 1.5], cheek: 1 },
  hungry: { brow: [0.02, 0.32], eye: [1.04, 1.06], mouth: 'open', drool: true, cheek: 1.15 },
  grumpy: { brow: [-0.03, -0.3], eye: [1, 0.84], mouth: 'frown', cheek: 0.85 }, // (kept waiting for a meal, nagging)
  focus: { brow: [-0.03, -0.22], eye: [0.96, 0.88], mouth: [1.25, 0.34], cheek: 1 }, // (at the desk, at the stove: brows set, the mouth a straight line as wide as her smile. It was a dot, and read as a blank stare)
};
const BROW_REF = [0.04, 0.32]; // what the two brow morph targets stand for, and the cheeks' one
const CHEEK_REF = 0.25;
const BROW_SET = new THREE.Matrix4().makeTranslation(0, -0.2, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - 0.36));
const eyeOf = (f) => (Array.isArray(f.eye) ? 'dot' : f.eye);
const mouthOf = (f) => (Array.isArray(f.mouth) ? 'oh' : f.mouth);
// The face to wear from now on. It gets there by itself (James: every change of state has its
// transition, nothing pops): `updateFace`, which animateProps calls every frame, eases the brows,
// the cheeks and the size of the eyes across in about a quarter of a second, and where the shape
// itself changes (a dot to an arch, a smile to an "o") the old shape closes, as in a blink, and the
// new one opens. `now`: no easing (a model that is not animated: a mannequin, a thumbnail).
export function setFace(L, mood = 'neutral', now = false) {
  L.mood = FACES[mood] && L.face?.marks ? mood : 'neutral';
  if (L.face && (now || !L.face.s)) { L.face.s = null; updateFace(L, 0); }
}
export function updateFace(L, dt) {
  const F = L.face;
  if (!F) return;
  const f = FACES[L.mood] || FACES.neutral;
  const dot = Array.isArray(f.eye) ? f.eye : null;
  const round = Array.isArray(f.mouth) ? f.mouth : null;
  let s = F.s;
  if (!s) s = F.s = { up: f.brow[0], tilt: f.brow[1], cheek: f.cheek, eye: eyeOf(f), eyeK: 1, ew: dot ? dot[0] : 1, eh: dot ? dot[1] : 1, mouth: mouthOf(f), mouthK: 1, ow: round ? round[0] : 1, oh: round ? round[1] : 1, drool: f.drool ? 1 : 0 };
  const k = 1 - Math.exp(-dt * 11);
  s.up += (f.brow[0] - s.up) * k;
  s.tilt += (f.brow[1] - s.tilt) * k;
  s.cheek += (f.cheek - s.cheek) * k;
  s.drool += ((f.drool ? 1 : 0) - s.drool) * k;
  if (s.eye !== eyeOf(f)) {
    s.eyeK -= dt / 0.11;
    if (s.eyeK <= 0) { s.eyeK = 0; s.eye = eyeOf(f); if (dot) { s.ew = dot[0]; s.eh = dot[1]; } }
  } else {
    s.eyeK = Math.min(1, s.eyeK + dt / 0.15);
    if (dot) { s.ew += (dot[0] - s.ew) * k; s.eh += (dot[1] - s.eh) * k; }
  }
  if (s.mouth !== mouthOf(f)) {
    s.mouthK -= dt / 0.1;
    if (s.mouthK <= 0) { s.mouthK = 0; s.mouth = mouthOf(f); if (round) { s.ow = round[0]; s.oh = round[1]; } }
  } else {
    s.mouthK = Math.min(1, s.mouthK + dt / 0.14);
    if (round) { s.ow += (round[0] - s.ow) * k; s.oh += (round[1] - s.oh) * k; }
  }
  const lidded = s.eye === 'arc' || s.eye === 'shut'; // (shut already: a blink does nothing to it)
  for (const e of F.eyes) {
    const u = e.userData;
    u.dot.visible = s.eye === 'dot';
    u.dot.scale.set(s.ew, s.eh, 1);
    u.v.scale.y = Math.max(0.1, smooth(s.eyeK)) / (lidded ? Math.max(0.05, e.scale.y) : 1);
    if (!u.arc) continue; // (a still model: the one face it was built with)
    u.arc.visible = s.eye === 'arc';
    u.half.visible = s.eye === 'half';
    u.shut.visible = s.eye === 'shut';
  }
  const curve = s.mouth === 'smile' || s.mouth === 'frown';
  F.smile.visible = curve;
  if (curve) { F.smile.rotation.z = s.mouth === 'frown' ? Math.PI : 0; F.smile.position.y = s.mouth === 'frown' ? -F.mw * 0.75 : 0; }
  if (!F.marks) return;
  const mi = F.marks.morphTargetInfluences;
  mi[0] = s.up / BROW_REF[0];
  mi[1] = s.tilt / BROW_REF[1];
  mi[2] = (s.cheek - 1) / CHEEK_REF;
  F.open.visible = s.mouth === 'open';
  F.oh.visible = s.mouth === 'oh';
  F.oh.scale.set(s.ow, s.oh, 1);
  F.lips.scale.setScalar(Math.max(0.12, smooth(s.mouthK)));
  F.drool.visible = s.drool > 0.04;
  F.drool.scale.setScalar(Math.max(0.04, s.drool));
}

// ---- the joints that follow (2026-12-05): elbows, knees, thighs, hanging hair, lap and hem ----
// Nothing in the pose tables knows about these, so they are worked out from what the old joints
// are doing, after the caller has set those:
//  - elbows: a little bent at rest, more as the arm comes forward (the forward swing of a walk,
//    typing, holding the phone in her lap), nearly straight again held out level or overhead
//    (the phone over her chest lying down stays where it was, clear of her face);
//  - walking (legL / legR swing about the knee line): in trousers the thigh swings from the hip
//    and the knee line goes with it, the shin hanging from that; the leg behind bends at the knee;
//  - her long hair hangs straight down when the head tips, and the cheek locks draw up when she
//    lies down (morph targets: see `hang`, `hangingHair`);
//  - sitting: the skirt becomes a flat lap no wider than the hips, short enough to show the
//    knees; the hem of the top tucks up clear of the lap.
export function poseJoints(L) {
  for (let i = 0; i < 2; i++) {
    const up = Math.min(Math.PI / 2, Math.max(0, -L.arms[i].rotation.x));
    L.elbows[i].rotation.x = -(ELBOW_REST + 0.45 * Math.sin(up * 2));
  }
  const sitK = Math.min(1, Math.abs(L.waist.rotation.x) / 1.35);
  const lr = L.legs.rotation.x;
  const c = Math.cos(lr);
  const s = Math.sin(lr);
  for (let i = 0; i < 2; i++) {
    const leg = i ? L.legR : L.legL;
    const a = leg.rotation.x; // (+: the foot goes back)
    const thigh = L.thighs[i];
    if (thigh.userData.swing) {
      const th = a * 0.8;
      thigh.rotation.x = th;
      const dy = THIGH * (1 - Math.cos(th));
      const dz = -THIGH * Math.sin(th);
      leg.position.y = dy * c + dz * s; // (the knee, in the frame of `legs`)
      leg.position.z = -dy * s + dz * c;
      L.knees[i].rotation.x = th + KNEE_REST + (a > 0 ? 1.1 * a : -0.25 * a) - a;
    } else {
      L.knees[i].rotation.x = KNEE_REST + Math.max(0, a) * 0.6;
      thigh.visible = sitK > 0.03; // (her legs under the skirt: only seen when it rides up)
    }
  }
  for (const h of L.hair) {
    const k = L.head.rotation.x / HAIR_TIP;
    const lie = Math.min(1, Math.max(0, -L.model.rotation.x / (Math.PI / 2)));
    for (const o of [h, ...h.children]) if (o.morphTargetInfluences) { o.morphTargetInfluences[0] = k; o.morphTargetInfluences[1] = lie; }
  }
  L.skirt.scale.set(1, 1, 1);
  if (L.skirt.morphTargetInfluences) {
    const k = smooth(sitK);
    L.skirt.morphTargetInfluences[0] = k;
    for (const o of L.skirt.children) if (o.morphTargetInfluences) o.morphTargetInfluences[0] = k;
  }
  L.hem.scale.set(1 - 0.05 * sitK, 1 - 0.82 * sitK, 1 - 0.05 * sitK); // (up inside the top)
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
  poseJoints(L);
  updateFace(L, dt); // (after the caller's blink)
  if (L.popT > 0) popOn(L, dt, Math.max(cur.lie, Math.min(1, Math.abs(L.waist.rotation.x) / 1.35)));
  L.phone.visible = cur.phoneK > 0.04;
  if (L.phone.visible) {
    // (just past each hand: down the forearm from the elbow, then out through the shoulder)
    for (let i = 0; i < 2; i++) {
      const arm = L.arms[i];
      const v = i ? _h1 : _h0;
      arm.updateMatrix();
      L.elbows[i].updateMatrix();
      v.set(0, -0.68, 0.03).applyMatrix4(L.elbows[i].matrix);
      v.applyMatrix4(arm.matrix);
    }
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

// change someone's clothes: rebuild the model inside the same group, keep the rig references fresh.
// `pop`: the new model lands with a little squash and springs back (James: every change has its
// transition; the swap itself is a single frame). animateProps plays it, on top of whatever pose
// is in progress.
const POP = 0.34;
export function restyle(L, look, pop = false) {
  const n = buildPerson(look);
  const phoneOn = L.phone.visible;
  const blanketOn = L.blanket.visible;
  L.group.remove(L.model);
  scrap(L.model);
  n.group.remove(n.model);
  L.group.add(n.model);
  n.face.s = L.face.s; // (the same expression on the new face, wherever it had got to)
  for (const k of RIG_KEYS) L[k] = n[k];
  L.phone.visible = phoneOn;
  L.blanket.visible = blanketOn;
  L.popT = pop ? POP : 0;
  updateFace(L, 0);
}
// dress(wear) for 拉拉 and for 高市長 (gao.js): `base` is their own look, `react` their face for a
// moment. Nothing changed: nothing is rebuilt (main.applyWear dresses everybody at every click,
// and at load, when most saves have nothing on). A piece that was not on before gets a smile, and
// the new model a little bounce (`restyle`); not the first time, which is only the save being
// put back on, and not for taking one off.
export function dresser(L, base, react) {
  let worn = '{}'; // what is on, as last heard (they are built in their own clothes)
  let first = true;
  return (wear) => {
    const now = JSON.stringify(wear || {});
    const loading = first;
    first = false;
    if (now === worn) return;
    restyle(L, dressLook(base, wear), !loading);
    if (!loading && putOnNew(JSON.parse(worn), wear || {})) react('happy', 2.5);
    worn = now;
  };
}
// A model that is done with: its geometry goes (not the shapes from `once`, which are everybody's).
// (Outline hulls are only marked, parts.markOutline: no list holds them.) The materials are left to
// be collected: disposing of them made the renderer throw away the shader program of the last
// skirt or head of long hair and compile it again for the new model, on every change of clothes
// (James 2026-12-05 建模).
function scrap(model) {
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.userData.shared) o.geometry.dispose();
  });
}
// the squash and spring of new clothes going on: about the feet standing, about the hips when
// they are on a seat or in bed, so nothing lifts off what it rests on (and smaller there)
function popOn(L, dt, held) {
  const k = 1 - L.popT / POP; // (0 on the frame the new model is first seen)
  L.popT = Math.max(0, L.popT - dt);
  const e = L.popT ? Math.cos(k * Math.PI * 1.5) * (1 - k) : 0; // squashed, a smaller stretch, at rest
  const a = 0.11 * (1 - 0.55 * held) * e;
  const sy = 1 - a;
  L.model.scale.set(1 + a * 0.6, sy, 1 + a * 0.6);
  const d = 1.5 * held * (1 - sy);
  L.model.position.y += d * Math.cos(L.model.rotation.x);
  L.model.position.z = d * Math.sin(L.model.rotation.x);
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
// The path grid (half-unit squares), how far a path keeps from furniture and walls, and the search
// itself live in navgrid.js now (James 2026-12-06 三合院擴建: the room can be 44 × 30, so the grid is
// made from the layout that is showing instead of being 55 × 39 squares written in here).
export { G, PAD, findPath, pathOut, freeCell, navOf };
// The grid of the layout in the save, shared by 拉拉 and 高市長 (see navgrid.js gridFor). A layout
// that is not enlarged keeps the grid there always was (55 × 39 from -13.5, -9.5), whatever its room.
export function familyGrid(house, furn, walls) { return gridFor(house?.size ? navOf(shellOf(house)) : NAV0, furn, walls); }
// Where they potter about, [x0, x1, z0, z1] in flat-local units: the numbers there always were in
// a 28 × 20 layout, and the same margins from the walls in an enlarged one.
export function wanderBox(house, who, wallX) {
  const sh = house?.size ? shellOf(house) : null;
  if (who === 'gao') return sh ? [(wallX ?? sh.x0) + 2, sh.x1 - 2, sh.z0 + 6, sh.z1 - 2] : [-2, 12, -4, 8]; // (his side of the 正身's wall: the 客廳)
  return sh ? [sh.x0 + 4, sh.x1 - 4, sh.z0 + 9, sh.z1 - 2] : [-10, 10, -1, 8];
}
// is there floor to stand on there? (inside the room, nothing on it)
// Where someone can climb onto the big bed from, in the bed's own frame, nearest their place
// first: their own side, the foot of the bed, then round the other side. (James 2026-12-05: the
// one they can actually walk to, so nobody has to be put in bed by magic.)
export const bedEntries = (seatX) => {
  const own = Math.sign(seatX) || 1;
  // (her own side: right beside where her hips will be, so it is only a short shuffle over)
  return [[own * 6.2, -1.9], [own * 6.2, 2.8], [seatX, 5.8], [-seatX, 5.8], [-own * 6.2, 2.8]];
};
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
// Kept waiting for a meal: the hungry face comes and goes (James 2026-12-05 建模: it sat on the
// face for as long as the meal was wanted, at the stove, at the desk, in bed). It shows for a few
// seconds every so often, and whenever `show` says so (the complaint in a bubble, a reminder on the
// phone); in between the face is whatever goes with what they are doing. `on(dt, wanting)`: is it
// showing now? Shared by 拉拉 and 高市長.
export function hungerPangs() {
  let left = 0; // seconds it still shows
  let next = 4; // … until it comes back by itself
  return {
    show: (secs = 3.2) => { left = Math.max(left, secs); },
    on(dt, wanting) {
      if (!wanting) { left = 0; next = 4; return false; }
      if (left > 0) { left -= dt; if (left <= 0) next = 11 + Math.random() * 8; return true; }
      next -= dt;
      if (next <= 0) left = 3.2;
      return left > 0;
    },
  };
}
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
  const BEAN_LEGS = 0.7;
  const P = {
    stand: { y: 0, lie: 0, skirt: 0, legs: 0, armL: [0, 0.1], armR: [0, -0.1], head: [0, 0], eyes: 1, phone: false, blanket: false },
    // (on the beanbag, TV and phone: her legs out in front of her over the bag, as 高市長's are on
    // the sofa. James 2026-12-05 建模: they hung straight down inside it, shins and shoes out of sight)
    sitTv: { y: 0, lie: 0, skirt: -1.35, legs: BEAN_LEGS, armL: [-0.55, 0.45], armR: [-0.55, -0.45], head: [0.05, 0], eyes: 1 },
    sitPc: { y: 0, lie: 0, skirt: -1.35, legs: 1.35, armL: [-1.15, 0.18], armR: [-1.15, -0.18], head: [0.12, 0], eyes: 1 },
    phoneSit: { y: 0, lie: 0, skirt: -1.35, legs: BEAN_LEGS, armL: [-1.2, 0.36], armR: [-1.2, -0.36], head: [0.38, 0], eyes: 1, phone: true },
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

  // ---- her face (James 2026-12-05 建模: setFace was there and nothing used it) ----
  // What she is doing -> the face that goes with it (the faces themselves: FACES, by setFace).
  // `faceNow` puts over that, first match wins: asleep, a reaction that lasts a moment (`react`:
  // fed, a present, new clothes, 好感度 going up or down, a laugh at the TV), with the cat, kept
  // waiting for a meal (in bursts: `hungerPangs`), and the small hours.
  const FACE_FOR = { pet: 'content', eat: 'happy', pc: 'focus', cook: 'focus', tv: 'neutral', phone: 'neutral', wash: 'neutral', collect: 'neutral', wander: 'neutral' };
  const SAY_FACE = { tv: 'happy', phone: 'happy', wander: 'happy' }; // (her face as she says her line to the cat)
  let reaction = null;
  let reactT = 0;
  const pangs = hungerPangs();
  function react(mood, secs = 2.5) { if (!(state?.kind === 'do' && state.act === 'sleep')) { reaction = mood; reactT = secs; } }
  function faceNow(dt) {
    if (reaction && (reactT -= dt) <= 0) reaction = null;
    if (target.eyes === 0) return 'asleep';
    if (reaction) return reaction;
    if (FACE_FOR[state.kind]) return FACE_FOR[state.kind];
    const st = S();
    if (pangs.on(dt, !!st.want && !st.delivery && !trip)) return st.asked >= 2 ? 'grumpy' : 'hungry';
    const act = state.kind === 'do' ? state.act : state.act || state.then?.act;
    const h = clock.hour;
    if (h >= 23 || h < 6 || act === 'sleep' || (state.kind === 'getup' && state.bed)) return 'sleepy'; // (up late, off to bed, just out of it)
    return (state.kind === 'do' && FACE_FOR[act]) || 'neutral';
  }

  // furniture with room to pass, and the walls (closer: doorways are narrow)
  const blockedGrid = () => familyGrid(save.data.house, home.floorRects(), walls());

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
  // somewhere to potter over to
  function wanderTarget() { const [x0, x1, z0, z1] = wanderBox(save.data.house, 'lala'); return [x0 + Math.random() * (x1 - x0), z0 + Math.random() * (z1 - z0)]; }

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
  let reachBuf = null;
  function freeFloorSpot() {
    const grid = blockedGrid();
    const nav = grid.nav;
    const free = (x, z) => {
      for (let zz = z - 2.5; zz <= z + 2.5; zz += G) for (let xx = x - 1; xx <= x + 1; xx += G) {
        const k = cellOf(nav, xx, zz);
        if (k < 0 || grid[k]) return false;
      }
      return true;
    };
    // (James 2026-12-06 三合院擴建: every square she can walk to, worked out once, instead of a
    // path search for each of the three hundred candidates; and the whole of an enlarged room)
    const reach = (reachBuf = flood(grid, lx(), pos.z, reachBuf));
    const sh = save.data.house?.size ? shellOf(save.data.house) : null;
    const [x0, x1, z0, z1] = sh ? [sh.x0 + 2, sh.x1 - 4, sh.z0 + 4, sh.z1 - 3] : [-12, 10, -6, 7];
    let best = null;
    for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) {
      if (!free(x, z)) continue;
      const k = cellOf(nav, x + 1.8, z);
      if (k < 0 || !reach[k]) continue;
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
      const t = place(bed, { ...spot, at, seat: [spot.seat[0], spot.seat[1], spot.seat[2] + BED_DOWN] }, pose);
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
        const [tx, tz] = wanderTarget();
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
    pangs.show(4);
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
    // (小咪 asleep in a room of the second floor: nobody is seen downstairs and her routine stands
    // still in whatever she was doing, so through her bedtime she counts as asleep. Otherwise a night
    // upstairs would cost her four times the hunger and she would ask for food at 3 a.m.
    // James 2026-12-06 三合院擴建)
    const asleep = (state.kind === 'do' && state.act === 'sleep') || (!present && UP_IDS.includes(save.data.realty?.active) && sleepTime());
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
      pangs.show(4);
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
    react(wanted ? 'happy' : 'surprised', wanted ? 3 : 1.6);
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
    } else if (trip || !present) {
      // (not there to be seen: a smile or the bounce of new clothes put on her meanwhile does not
      // wait for her to come back. James 2026-12-05 建模)
      L.group.visible = false; solid.enabled = false; reaction = null; L.popT = 0;
      if (!trip) behave(dt);
      return;
    }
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
    L.legs.rotation.x = cur.legs; // (the skirt becoming a lap, the hem tucking up: poseJoints)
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
    setFace(L, faceNow(dt)); // (animateProps eases it across)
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
      if (S().want) pangs.show(3.2); // (the complaint, and the face that goes with it)
      else if (SAY_FACE[doing]) react(SAY_FACE[doing], 2.6);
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
    react('sleepy', 4);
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
  // `now`: already gone (the game opens during a trip: nobody saw her leave, so she does not walk out
  // of the house again. James 2026-12-06 三合院擴建)
  function setTrip(t, back = null, now = false) {
    if (t && !trip) {
      trip = t;
      screenOffAll();
      // seen leaving if she's here: walk to the front door
      const seen = !now && present && L.group.visible;
      const out = () => {
        const path = seen ? pathOut(blockedGrid(), lx(), pos.z, 1.2, -8.2) : null; // (pathOut: also from a seat that is boxed in. James 2026-12-06 三合院擴建)
        pos.y = 0;
        state = path ? { kind: 'walk', path, i: 0, then: { kind: 'door', t: 0 } } : { kind: 'gone' };
      };
      if (!(seen && offBed(out))) out(); // out of bed properly first if she's seen leaving
      return;
    }
    if (!t && trip) {
      trip = null;
      // (still in the house on her way out, in sight: she stays where she is instead of jumping to
      // the door. James 2026-12-06 三合院擴建)
      const inside = L.group.visible && state.kind !== 'gone';
      if (!inside) {
        door?.open();
        pos.set(H + 1.2, 0, -8.2);
        heading = 0;
      }
      const home = () => go(choose());
      if (inside && state.kind === 'getup') state.next = home; // (off the bed first, then her day again)
      else if (inside && state.kind === 'settle') state.after = home;
      else { pos.y = 0; state = { kind: 'do', act: 'wander', t: 0, dur: 6, spot: { pose: 'stand' } }; }
      target = P.stand;
      if (isHome()) bubbles.show(speaker, back || pick(['我們回來了！小咪～想不想我？', '到家了！有帶禮物喔🎁', '呼，還是家裡最好。']), headY() + 1.6, 3);
      react('happy', 3);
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
    get speaker() { return speaker; }, // (James 2026-12-06 三合院擴建: what her bubbles hang on, as gao.js gives his)
    // 做飯、洗碗 (James 2026-12-05): off to the stove or the sink; `done` once it's finished there
    chore(kind, done, at = null) { collectAt = at; if (!(kind === 'collect' ? collectSpot() : choreSpot(kind))) return false; choreDone = done; go(kind); return true; },
    get choreAct() { return state.act === 'cook' || state.act === 'wash' ? state.act : null; },
    get choring() { return ['cook', 'wash', 'collect'].includes(state.act) || (state.kind === 'walk' && ['cook', 'wash', 'collect'].includes(state.then?.act)); },
    setOnMeal: (f) => { onMeal = f; },
    setOnGive: (f) => { const was = onGive; onGive = was ? (n) => { was(n); f(n); } : f; }, // several listeners (wishes, 孝親費)
    get mealState() { return S(); },
    dress: dresser(L, {}, react),
    // a face for a moment: 'happy', 'surprised' … (the names in FACES). main.js calls it when her
    // 好感度 goes up (happy) or down (grumpy)
    react,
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
    debugWander: wanderTarget, debugGrid: blockedGrid, // (for tests)
    debugAt: (x, z) => { pos.set(H + x, 0, z); floorBed = null; heading = 0; target = P.stand; Object.assign(cur, JSON.parse(JSON.stringify(target))); state = { kind: 'do', act: 'wander', t: 0, dur: 1, spot: { pose: 'stand' } }; }, // (for tests: standing there, on her / his feet)
    get debugState() { return { kind: state.kind, act: state.act, lie: cur.lie, cover: cur.cover, phoneK: cur.phoneK, y: L.group.position.y, x: L.group.position.x, z: L.group.position.z }; },
  };
}
