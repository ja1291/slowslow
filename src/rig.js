import * as THREE from 'three';
import { markOutline, toon, skinnedOutlineMaterial } from './parts.js';
import { createBody, createTail } from './body.js';
import { limbGeo, pawGeo, pawHullGeo, padGeo } from './limbs.js';
import { legAtlas } from './textures.js';
import { PALETTE as P } from './palette.js';

// 林慢慢's body rig.
// A pose is a handful of points in cat space (ground y = 0, facing +z):
//   hip, shoulder   two spine joints; the body is one tube swept through them (body.js)
//   head            where the head sits, plus headPitch (+ = nose down)
//   feet            paw centres [front L, front R, hind L, hind R]; legs reach them with 2-bone IK
//   frontPole       which way the elbows bend (a hind leg is thigh -> shank -> hock -> paw and its
//                   knee always points forward, so it has no pole of its own)
//   tail            four tail points after the base (the base follows the hips)
// Poses blend smoothly; walk / trot add a gait cycle on top; jump runs a short timeline.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

function pose(p) {
  return {
    hip: p.hip, shoulder: p.shoulder, head: p.head, headPitch: p.headPitch ?? 0,
    feet: p.feet, tail: p.tail,
    frontPole: p.frontPole ?? V(0, -0.1, -1),
  };
}

const mirror = (x, y, z) => [V(-x, y, z), V(x, y, z)];

const POSES = {
  sit: pose({
    hip: V(0, 0.42, -0.36), shoulder: V(0, 0.8, -0.02), head: V(0, 1.15, 0.12),
    // (front paws a hand apart and one a little ahead of the other, so from the side they read as
    // two paws, and far enough forward that the forearms stand clear of the belly: sunk into it
    // they lose their outline; hind paws peeking out from under the haunches; the tail curled
    // round the right haunch far enough to show from the front)
    feet: [V(-0.115, 0.055, 0.38), V(0.115, 0.055, 0.34), ...mirror(0.34, 0.06, -0.13)],
    tail: [V(0.26, 0.09, -0.9), V(0.54, 0.08, -0.74), V(0.66, 0.08, -0.5), V(0.64, 0.08, -0.26)],
  }),
  stand: pose({
    hip: V(0, 0.88, -0.42), shoulder: V(0, 0.9, 0.38), head: V(0, 1.3, 0.82), headPitch: 0.05,
    feet: [...mirror(0.13, 0.055, 0.45), ...mirror(0.17, 0.06, -0.5)],
    tail: [V(0, 1.15, -0.98), V(0, 1.42, -1.0), V(0, 1.62, -0.92), V(0, 1.72, -0.78)],
  }),
  trot: pose({
    hip: V(0, 0.84, -0.42), shoulder: V(0, 0.86, 0.4), head: V(0, 1.22, 0.9), headPitch: 0.1,
    feet: [...mirror(0.13, 0.055, 0.45), ...mirror(0.17, 0.06, -0.5)],
    tail: [V(0, 1.02, -1.05), V(0, 1.14, -1.3), V(0, 1.24, -1.52), V(0, 1.36, -1.68)],
  }),
  run: pose({
    // running: body low and long, head forward, tail streaming back
    hip: V(0, 0.76, -0.44), shoulder: V(0, 0.76, 0.42), head: V(0, 1.1, 0.98), headPitch: 0.15,
    feet: [...mirror(0.13, 0.055, 0.45), ...mirror(0.17, 0.06, -0.5)],
    tail: [V(0, 0.92, -1.08), V(0, 0.98, -1.35), V(0, 1.02, -1.6), V(0, 1.08, -1.8)],
  }),
  loaf: pose({
    hip: V(0, 0.38, -0.32), shoulder: V(0, 0.4, 0.22), head: V(0, 0.8, 0.55), headPitch: 0.05,
    // (front paws tucked under the chest with the elbows folded up into the body, so only the
    // toes peek out; the tail wrapped round the haunch)
    feet: [...mirror(0.115, 0.06, 0.2), ...mirror(0.3, 0.06, -0.16)],
    frontPole: V(0, 0.6, -1),
    tail: [V(0.3, 0.1, -0.86), V(0.58, 0.08, -0.66), V(0.66, 0.08, -0.36), V(0.62, 0.08, -0.08)],
  }),
  stretch: pose({
    hip: V(0, 0.92, -0.45), shoulder: V(0, 0.46, 0.38), head: V(0, 0.82, 0.85), headPitch: -0.25,
    feet: [...mirror(0.13, 0.055, 1.0), ...mirror(0.17, 0.06, -0.5)],
    frontPole: V(0, 1, -0.2),
    tail: [V(0, 1.2, -0.95), V(0, 1.5, -1.0), V(0, 1.72, -0.92), V(0, 1.82, -0.78)],
  }),
  ride: pose({
    // on the scooter seat like a person: haunches on the seat, chest up and forward, front paws
    // reaching for the handlebar (the paws are steered onto the grips with setReach)
    hip: V(0, 0.42, -0.3), shoulder: V(0, 0.88, 0.3), head: V(0, 1.3, 0.46), headPitch: 0.08,
    feet: [...mirror(0.3, 0.6, 0.9), ...mirror(0.24, 0.06, -0.14)],
    frontPole: V(0, -1, -0.4),
    tail: [V(0.15, 0.1, -0.72), V(0.32, 0.08, -0.82), V(0.46, 0.0, -0.78), V(0.52, -0.14, -0.66)],
  }),
  // ---- jump keyframes: crouch -> push off -> tucked in the air -> reach down -> land ----
  jCrouch: pose({
    hip: V(0, 0.58, -0.46), shoulder: V(0, 0.66, 0.32), head: V(0, 1.02, 0.84), headPitch: 0.22,
    feet: [...mirror(0.13, 0.055, 0.45), ...mirror(0.17, 0.06, -0.5)],
    tail: [V(0, 0.66, -1.02), V(0, 0.6, -1.26), V(0, 0.6, -1.48), V(0, 0.66, -1.64)],
  }),
  jPush: pose({
    // hind legs straighten against the ground, chest rises, front paws fold up
    hip: V(0, 0.86, -0.4), shoulder: V(0, 1.06, 0.34), head: V(0, 1.46, 0.76), headPitch: -0.2,
    feet: [...mirror(0.13, 0.62, 0.5), ...mirror(0.17, 0.06, -0.52)],
    frontPole: V(0, -0.3, -1),
    tail: [V(0, 0.95, -1.0), V(0, 0.9, -1.25), V(0, 0.92, -1.48), V(0, 1.0, -1.65)],
  }),
  jAir: pose({
    // body level, all four paws tucked under, tail streaming back
    hip: V(0, 0.9, -0.42), shoulder: V(0, 0.96, 0.38), head: V(0, 1.36, 0.84),
    feet: [...mirror(0.13, 0.56, 0.42), ...mirror(0.17, 0.56, -0.28)],
    tail: [V(0, 1.0, -1.05), V(0, 1.1, -1.3), V(0, 1.2, -1.5), V(0, 1.3, -1.62)],
  }),
  jReach: pose({
    // nose dips, front legs reach down to meet the ground first
    hip: V(0, 0.96, -0.42), shoulder: V(0, 0.84, 0.4), head: V(0, 1.22, 0.9), headPitch: 0.18,
    feet: [...mirror(0.13, 0.02, 0.62), ...mirror(0.17, 0.5, -0.36)],
    tail: [V(0, 1.05, -1.02), V(0, 1.2, -1.25), V(0, 1.32, -1.45), V(0, 1.44, -1.56)],
  }),
  jLand: pose({
    // absorb the landing: chest low, then settle back
    hip: V(0, 0.74, -0.42), shoulder: V(0, 0.64, 0.38), head: V(0, 1.02, 0.86), headPitch: 0.22,
    feet: [...mirror(0.13, 0.055, 0.45), ...mirror(0.17, 0.06, -0.5)],
    tail: [V(0, 0.9, -1.0), V(0, 1.05, -1.22), V(0, 1.12, -1.42), V(0, 1.2, -1.55)],
  }),
};

// jump timeline (seconds): pose keyframes eased with smoothstep, plus the height of the hop
const JUMP_KEYS = [
  [0, null], [0.28, 'jCrouch'], [0.42, 'jPush'], [0.72, 'jAir'], [0.92, 'jReach'], [1.06, 'jLand'], [1.4, 'after'],
];
const JUMP_AIR = [0.42, 1.06];
const JUMP_HEIGHT = 0.82;
const smooth = (k) => k * k * (3 - 2 * k);

// gait cycles: phase offsets per foot [FL, FR, HL, HR], stance share, stride, step height
const GAITS = {
  // strides are kept short enough that no leg is ever pulled straight (that read as a limp)
  walk: { freq: 1.0, offsets: [0.25, 0.75, 0, 0.5], duty: 0.62, stride: 0.42, lift: 0.1, bob: 0.015, tail: 0.1 },
  trot: { freq: 1.6, offsets: [0, 0.5, 0.5, 0], duty: 0.5, stride: 0.72, lift: 0.15, bob: 0.03, tail: 0.05 },
  // a real cat's gallop (James 2026-12-04): front paws land one after the other, then the hind
  // pair; the spine stretches right out after the hind push-off and bunches up after the front
  // push-off, the body rocks nose-up / nose-down, and there are two moments with all four paws in
  // the air. Paws are on the ground only a quarter of each stride.
  // `kick`: after the push-off the hind paws carry on back and up [how far back, how far up]
  // before they swing forward, so in the stretched-out flight both hind legs trail behind the rump
  // (James 2026-12-05 建模: with jointed hind legs they folded away under the haunch at once and
  // the gallop lost the legs kicking out behind that it had).
  run: { freq: 3.5, offsets: [0, 0.08, 0.5, 0.58], duty: 0.26, stride: 1.15, lift: 0.28, bob: 0.02, tail: 0.02, flex: 0.17, rock: 0.1, air: 0.16, kick: [0.38, 0.1], gallop: true },
};

export const ACTIONS = ['sit', 'stand', 'walk', 'trot', 'jump', 'loaf', 'stretch', 'ride'];
// gameplay-driven states (set by the player controller, not shown as viewer buttons):
//   move  speed-driven gait, walk blending into trot; air  pose follows vertical speed; land  short absorb
const GAME_ACTIONS = ['move', 'air', 'land'];
const BASE = { sit: 'sit', stand: 'stand', walk: 'stand', trot: 'trot', loaf: 'loaf', stretch: 'stretch', ride: 'ride' };

function clonePose(p) {
  return {
    hip: p.hip.clone(), shoulder: p.shoulder.clone(), head: p.head.clone(), headPitch: p.headPitch,
    feet: p.feet.map((f) => f.clone()), tail: p.tail.map((f) => f.clone()),
    frontPole: p.frontPole.clone(),
  };
}

function copyPose(cur, from) {
  cur.hip.copy(from.hip);
  cur.shoulder.copy(from.shoulder);
  cur.head.copy(from.head);
  cur.headPitch = from.headPitch;
  cur.feet.forEach((f, i) => f.copy(from.feet[i]));
  cur.tail.forEach((f, i) => f.copy(from.tail[i]));
  cur.frontPole.copy(from.frontPole);
}

function lerpPose(cur, to, k) {
  cur.hip.lerp(to.hip, k);
  cur.shoulder.lerp(to.shoulder, k);
  cur.head.lerp(to.head, k);
  cur.headPitch += (to.headPitch - cur.headPitch) * k;
  cur.feet.forEach((f, i) => f.lerp(to.feet[i], k));
  cur.tail.forEach((f, i) => f.lerp(to.tail[i], k));
  cur.frontPole.lerp(to.frontPole, k);
}

// two-bone IK: returns the knee position; `foot` is clamped to reach.
// `soft`: while one pose's pole turns into another's it can swing across the leg's own line
// (standing -> stretching: the elbows go from pointing back to pointing up), and the bend then
// jumped to the other side in a single frame. With `soft` the bend closes as the pole comes
// within that share of lying along the leg (the leg goes straight for a moment, placeBone
// squashing it to fit) and opens again on the other side: a quick fold through, no pop
// (James 2026-12-05 建模: every change is animated).
const ikDir = V(0, 0, 0);
const ikBend = V(0, 0, 0);
function ik(root, target, l1, l2, pole, knee, foot, soft = 0) {
  ikDir.subVectors(target, root);
  let dist = ikDir.length();
  ikDir.normalize();
  dist = Math.min(Math.max(dist, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  const a = Math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist));
  ikBend.copy(pole).addScaledVector(ikDir, -pole.dot(ikDir));
  const off = ikBend.length();
  if (off < 1e-6) ikBend.copy(UP);
  else ikBend.multiplyScalar(1 / off);
  const bend = soft ? smooth(Math.min(off / (pole.length() * soft), 1)) : 1;
  knee.copy(root).addScaledVector(ikDir, Math.cos(a) * l1).addScaledVector(ikBend, Math.sin(a) * l1 * bend);
  foot.copy(root).addScaledVector(ikDir, dist);
}

// put a limb's bone (limbs.js: the limb lies along its bone's y) between two joints. Its y runs from `bottom`
// up to `top`, its x stays as close to the cat's x as it can and its z follows from those, so a
// flattened or painted limb never spins about its own length the way a shortest-arc rotation
// does when the bone passes through vertical. `len` is the limb's own joint-to-joint length: it
// is stretched or squashed along itself to span the two points exactly.
const bx = V(0, 0, 0);
const by = V(0, 0, 0);
const bz = V(0, 0, 0);
const basis = new THREE.Matrix4();
function placeBone(mesh, top, bottom, len) {
  mesh.position.addVectors(top, bottom).multiplyScalar(0.5);
  by.subVectors(top, bottom);
  mesh.scale.y = by.length() / len;
  by.normalize();
  bx.set(1, 0, 0).addScaledVector(by, -by.x);
  if (bx.lengthSq() < 1e-6) bx.set(0, 0, 1).addScaledVector(by, -by.z);
  bx.normalize();
  bz.crossVectors(bx, by);
  mesh.quaternion.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
}
function placePaw(leg, pitch) {
  leg.paw.position.copy(leg.foot);
  leg.paw.rotation.set(pitch, 0, 0);
  if (leg.pad.visible) {
    leg.pad.position.copy(leg.foot);
    leg.pad.rotation.set(pitch, 0, 0);
  }
}
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);

// leg bones. Front: upper arm + forearm. Hind: thigh + shank down to the hock, then the long
// hind foot (the metatarsus) from the hock to the paw.
const FRONT = { l1: 0.35, l2: 0.35 };
const HIND = { l1: 0.34, l2: 0.33, l3: 0.2 };
const THIGH = 0.35; // the drawn haunch's own length
// one outline width for the body, legs, paws and tail
const LINE = 0.028;
// The collar (see `neck` in createRig): its radius, and how it sits for a given lean of the
// line from shoulders to head (radians from upright; `from` is sitting). Each pair is [the value
// sitting, how much it changes per radian of lean]: tilt = how far the ring tips forward,
// under / off = where its front is, as an angle forward of straight under the head's centre and
// a distance from that centre.
export const COLLAR = 0.27;
const NECK = { from: 0.38, to: 0.95, tilt: [0.18, 1.44], under: [0.54, -1.8], off: [0.583, -0.14] };

export function createRig(mats) {
  const root = new THREE.Group();

  // body: one tube swept along the spine (see body.js)
  const body = createBody(mats.body, LINE + 0.004);
  root.add(body.mesh, markOutline(body.hull));

  // legs: [FL, FR, HL, HR]. Every rigid part (upper arm, forearm, thigh, shank, hind foot, paw)
  // is a bone that the IK below places; the parts' shapes are all merged into ONE skinned mesh,
  // each vertex riding its own bone alone, and one more mesh for the outline of the lot. That is
  // 2 draw calls for the four legs where each part and each part's outline used to be its own
  // (28), and it looks the same (James 2026-12-05 建模: keep the phone fast).
  // The bones are in no scene: they are placed in the rig's own space and the two meshes are
  // bound "detached", so the skinning is done in that space and the mesh's own matrix carries
  // the cat to where she is. (Skinned the usual way, in world space, the legs shimmered against
  // the body inside the far-away interiors: those sit 8 to 16 thousand units from the origin,
  // where the graphics card's numbers only go down to a millimetre or two.)
  // (the haunch's shape: length, radius at the hip and at the knee, [where, radius] of its widest)
  const HAUNCH = [THIGH, 0.19, 0.108, [0.45, 0.175]];
  const atlas = legAtlas(HAUNCH);
  const geos = {
    upperArm: limbGeo(FRONT.l1, 0.1, 0.084, { sx: 0.92 }),
    forearm: limbGeo(FRONT.l2, 0.08, 0.062),
    // the haunch: a broad flat oval at the hip narrowing to the knee
    thigh: limbGeo(HAUNCH[0], HAUNCH[1], HAUNCH[2], { sx: 0.66, radial: 16, mid: [HAUNCH[3]] }),
    shank: limbGeo(HIND.l2, 0.09, 0.072, { sx: 0.9 }),
    meta: limbGeo(HIND.l3, 0.068, 0.064, { radial: 8, cap: 2 }),
    paw: pawGeo(),
    pawHull: pawHullGeo(),
    pad: padGeo(),
  };
  const bones = [];
  const parts = [];
  // `push`: see parts.js normalOutlineMaterial (the outline shows on the silhouette only)
  function limb(shape, cell, push = 0) {
    const bone = new THREE.Bone();
    // (a paw's outline has a shape of its own, see limbs.js)
    parts.push({ geo: geos[shape], hull: geos[`${shape}Hull`] || geos[shape], cell: atlas.cells[cell], push });
    bones.push(bone);
    return bone;
  }
  // (the pads are unlit: shaded, the pink under a lifted paw went a dark red. They take the
  // head's unlit vertex-coloured material, which saves compiling a shader of their own.)
  {
    const pink = new THREE.Color(P.earPink);
    const tint = new Float32Array(geos.pad.attributes.position.count * 3);
    for (let i = 0; i < tint.length; i += 3) pink.toArray(tint, i);
    geos.pad.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  }
  const legs = [0, 1, 2, 3].map((i) => {
    const front = i < 2;
    const paw = limb('paw', 'paw');
    // (the pad follows its paw, see update)
    const pad = new THREE.Mesh(geos.pad, mats.flat);
    pad.visible = false;
    root.add(pad);
    const leg = {
      front, side: i % 2 === 0 ? -1 : 1, paw, pad,
      l1: front ? FRONT.l1 : HIND.l1, l2: front ? FRONT.l2 : HIND.l2,
      knee: V(0, 0, 0), foot: V(0, 0, 0), rootPt: V(0, 0, 0), hock: V(0, 0, 0),
    };
    if (front) {
      // (the upper arm's line is hidden where it sinks into the chest)
      leg.upper = limb('upperArm', 'leg', 0.05);
      leg.lower = limb('forearm', 'leg', -0.035);
    } else {
      // the haunch lies on the flank as part of the body: same coat, and a line only where it
      // stands clear of the body
      leg.upper = limb('thigh', 'thigh', 0.15);
      leg.lower = limb('shank', 'shank', 0.04);
      leg.meta = limb('meta', 'meta', 0.04);
    }
    return leg;
  });
  {
    // the parts written straight into one geometry: part k's vertices ride bone k, its UVs are
    // squeezed into its cell of the sheet (the outline's geometry has no UVs, and each vertex's
    // `push` instead)
    const weld = (hull) => {
      const of = (p) => (hull ? p.hull : p.geo);
      const count = parts.reduce((n, p) => n + of(p).attributes.position.count, 0);
      const pos = new Float32Array(count * 3);
      const nor = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const skinIndex = new Uint16Array(count * 4);
      const skinWeight = new Float32Array(count * 4);
      const push = new Float32Array(count);
      const index = new Uint16Array(parts.reduce((n, p) => n + of(p).index.count, 0));
      let v = 0;
      let f = 0;
      parts.forEach((p, k) => {
        const at = of(p).attributes;
        const n = at.position.count;
        pos.set(at.position.array, v * 3);
        nor.set(at.normal.array, v * 3);
        const [u0, du, v0, dv] = p.cell;
        for (let i = 0; i < n; i++) {
          if (!hull) {
            uv[(v + i) * 2] = u0 + Math.min(Math.max(at.uv.array[i * 2], 0), 1) * du;
            uv[(v + i) * 2 + 1] = v0 + Math.min(Math.max(at.uv.array[i * 2 + 1], 0), 1) * dv;
          }
          skinIndex[(v + i) * 4] = k;
          skinWeight[(v + i) * 4] = 1;
          push[v + i] = p.push;
        }
        const ix = of(p).index.array;
        for (let i = 0; i < ix.length; i++) index[f + i] = ix[i] + v;
        v += n;
        f += ix.length;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (hull) geo.setAttribute('push', new THREE.BufferAttribute(push, 1));
      else geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      return geo;
    };
    const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
    const bind = new THREE.Matrix4();
    const legMesh = new THREE.SkinnedMesh(weld(false), toon(atlas.texture));
    const legHull = new THREE.SkinnedMesh(weld(true), skinnedOutlineMaterial(LINE));
    legMesh.name = 'legs';
    legMesh.castShadow = true;
    legHull.renderOrder = -1;
    for (const m of [legMesh, legHull]) {
      m.bindMode = THREE.DetachedBindMode;
      m.bind(skeleton, bind);
      m.frustumCulled = false; // (its bounds are those of the unposed parts, all at the origin)
      root.add(m);
    }
    markOutline(legHull);
  }

  // tail: rebuilt each frame from its control points (see body.js)
  const tail = createTail(mats.tail, LINE);
  root.add(tail.mesh, markOutline(tail.hull));

  // the head hangs off this anchor; cat.js builds the head itself
  const headAnchor = new THREE.Group();
  root.add(headAnchor);
  // what is worn on her back (wardrobe.js, the cape) goes in this group, in the cat's own space,
  // and lays itself on the body as it is posed with userData.surface (see body.js)
  const back = new THREE.Group();
  back.userData.surface = body.surface;
  root.add(back);
  // What she wears round her neck (wardrobe.js; James 2026-12-05 建模). She has no neck to speak
  // of, the head sits on the chest, so a collar is a ring round where the two meet: `neck` is its
  // centre, y its axis, z its front. With the head over the shoulders (sitting) it lies nearly
  // level under the chin; the further the head is out in front of the chest (standing, running)
  // the more it tips forward and slides back under the head, so it stays round the join instead
  // of hanging in the air under the chin like a hoop on the head.
  // `hang` is the front of that ring (COLLAR in front of the centre), upright: a bell or the end
  // of a scarf hangs here. It tips forward as the ground comes up under it (userData.length is
  // how far the thing hangs down and userData.lean how far back of straight down its end is, as
  // an angle; both set by whoever hangs it), so that when she lies down the scarf lies out on
  // the floor in front of her instead of going through it.
  const neck = new THREE.Group();
  const hang = new THREE.Group();
  root.add(neck, hang);

  let action = 'sit';
  let afterJump = 'stand';
  let jumpT = -1;
  let jumpStart = null;
  const cur = clonePose(POSES.sit);
  let gaitName = 'walk';
  let gaitW = 0;
  let gaitPhase = 0;
  let gaitFreq = 1;
  let breathPhase = 0;
  let moveSpeed = 0;
  let airVy = 0;
  let landT = 0;
  const scratch = clonePose(POSES.stand);
  const hockOff = V(0, 0, 0);
  const hockAim = V(0, 0, 0);
  const kneePole = V(0, 0, 1);
  const hipOut = V(0, 0, 0);
  const kneeOut = V(0, 0, 0);
  const sitKnee = V(0, 0, 0);

  const fwd = V(0, 0, 1);
  const side = V(1, 0, 0);
  const up = V(0, 1, 0);
  // (worked on in place every frame: update makes no vectors of its own)
  const hip = V(0, 0, 0);
  const shoulder = V(0, 0, 0);
  const headPos = V(0, 0, 0);
  const spine = [0, 1, 2, 3, 4].map(() => V(0, 0, 0));
  const tailPts = [0, 1, 2, 3, 4, 5].map(() => V(0, 0, 0));
  const target = clonePose(POSES.sit);
  const feet = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  // how far the stride has each paw off the ground just now
  const stepUp = [0, 0, 0, 0];
  // paws held onto something (handlebar grips) or put somewhere on purpose, in cat space; each
  // eases in and out
  const reach = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  const reachOn = [false, false, false, false];
  const reachW = [0, 0, 0, 0];
  function setFoot(i, target, instantOff = false) {
    if (!target) { reachOn[i] = false; if (instantOff) reachW[i] = 0; return; }
    reach[i].copy(target);
    reachOn[i] = true;
  }
  function setReach(targets) {
    // front paws; letting go is instant (getting off)
    setFoot(0, targets && targets[0], true);
    setFoot(1, targets && targets[1], true);
  }

  function setAction(name) {
    if (!ACTIONS.includes(name) && !GAME_ACTIONS.includes(name)) return;
    if (name === 'land') landT = 0;
    if (name === 'jump') {
      if (jumpT >= 0) return;
      afterJump = ['stand', 'walk', 'trot'].includes(action) ? action : 'stand';
      jumpStart = clonePose(cur);
      jumpT = 0;
      action = 'jump';
      return;
    }
    action = name;
    jumpT = -1;
  }

  function update(t, dt, mood) {
    // ---- pick the target pose ------------------------------------------
    let rate = 6;
    let rootY = 0;
    let gaitTarget = 0;
    let keyed = false;
    if (action === 'jump') {
      jumpT += dt;
      keyed = true;
      let i = 1;
      while (i < JUMP_KEYS.length - 1 && jumpT > JUMP_KEYS[i][0]) i++;
      const [t0, n0] = JUMP_KEYS[i - 1];
      const [t1, n1] = JUMP_KEYS[i];
      const get = (n) => (n === null ? jumpStart : n === 'after' ? POSES[BASE[afterJump]] : POSES[n]);
      const k = smooth(Math.min(Math.max((jumpT - t0) / (t1 - t0), 0), 1));
      copyPose(cur, get(n0));
      lerpPose(cur, get(n1), k);
      if (jumpT > JUMP_AIR[0] && jumpT < JUMP_AIR[1]) {
        rootY = JUMP_HEIGHT * Math.sin(Math.PI * (jumpT - JUMP_AIR[0]) / (JUMP_AIR[1] - JUMP_AIR[0]));
      }
      if (jumpT >= JUMP_KEYS[JUMP_KEYS.length - 1][0]) {
        action = afterJump;
        jumpT = -1;
      }
    } else if (action === 'move') {
      // walk blends into trot as speed rises; the gait cycle speeds up to match the ground speed
      // walk -> trot (brisk walking, up to ~3.6) -> gallop when actually running (> ~5)
      const k = smooth(Math.min(Math.max((moveSpeed - 2.2) / 2.4, 0), 1));
      const kr = smooth(Math.min(Math.max((moveSpeed - 8.8) / 4, 0), 1));
      copyPose(scratch, POSES.stand);
      lerpPose(scratch, POSES.trot, k);
      lerpPose(scratch, POSES.run, kr);
      Object.assign(target, scratch);
      if (moveSpeed > 10) gaitName = 'run';
      else if (gaitName === 'run' && moveSpeed < 8.8) gaitName = 'trot';
      else if (gaitName === 'walk' && moveSpeed > 3.8) gaitName = 'trot';
      else if (gaitName === 'trot' && moveSpeed < 3.0) gaitName = 'walk';
      gaitTarget = moveSpeed > 0.05 ? 1 : 0;
      const g = GAITS[gaitName];
      if (moveSpeed > 0.05) gaitFreq = Math.min((moveSpeed * g.duty) / g.stride, 6);
    } else if (action === 'air') {
      rate = 12;
      Object.assign(target, airVy > 2.5 ? POSES.jPush : airVy > -2.5 ? POSES.jAir : POSES.jReach);
    } else if (action === 'land') {
      rate = 14;
      landT += dt;
      Object.assign(target, POSES.jLand);
      if (landT > 0.16) action = 'move';
    } else {
      Object.assign(target, POSES[BASE[action]]);
      if (action === 'walk' || action === 'trot') {
        gaitTarget = 1;
        gaitName = action;
        gaitFreq = GAITS[action].freq;
      }
    }
    if (!keyed) lerpPose(cur, target, 1 - Math.exp(-dt * rate));
    gaitW += (gaitTarget - gaitW) * (1 - Math.exp(-dt * 5));
    root.position.y = rootY;

    // ---- gait offsets ---------------------------------------------------
    const gait = GAITS[gaitName];
    gaitPhase = (gaitPhase + dt * gaitFreq) % 1;
    hip.copy(cur.hip);
    shoulder.copy(cur.shoulder);
    headPos.copy(cur.head);
    for (let i = 0; i < 4; i++) {
      feet[i].copy(cur.feet[i]);
      if (gaitW > 0.001) {
        const p = (gaitPhase + gait.offsets[i]) % 1;
        let dz;
        let dy = 0;
        if (p < gait.duty) {
          dz = gait.stride * (0.5 - p / gait.duty);
        } else {
          const s = (p - gait.duty) / (1 - gait.duty);
          dz = gait.stride * (-0.5 + s);
          dy = gait.lift * Math.sin(Math.PI * s);
          if (gait.kick && i > 1 && s < 0.6) {
            // (leaves the ground at the speed the stance had, is furthest out a fifth of the way
            // through the swing and has died away by three fifths)
            const u = s / 0.6;
            const k = 6.75 * u * (1 - u) * (1 - u);
            dz -= gait.kick[0] * k;
            dy += gait.kick[1] * k;
          }
        }
        feet[i].z += dz * gaitW;
        feet[i].y += dy * gaitW;
        stepUp[i] = dy * gaitW;
      } else stepUp[i] = 0;
    }
    for (let i = 0; i < 4; i++) {
      reachW[i] += ((reachOn[i] ? 1 : 0) - reachW[i]) * (1 - Math.exp(-dt * 7));
      if (reachW[i] > 0.001) {
        feet[i].lerp(reach[i], reachW[i]);
        stepUp[i] *= 1 - reachW[i];
      }
    }
    if (gait.flex) {
      // stretch out after the hind push-off (front paws reaching for the ground), bunch up after
      // the front push-off (hind paws swinging up under the chest)
      const f = Math.sin((gaitPhase - (gait.gallop ? 0.63 : 0)) * Math.PI * 2) * gait.flex * gaitW;
      hip.z -= f;
      shoulder.z += f;
      headPos.z += f * 0.9; // the head goes with the chest, never left behind
    }
    if (gait.rock) {
      // the see-saw: chest up as the front paws push off, hips up as the hind paws do
      const a = gaitPhase * Math.PI * 2;
      shoulder.y += Math.sin(a + 0.4) * gait.rock * gaitW;
      headPos.y += Math.sin(a + 0.4) * gait.rock * 0.35 * gaitW;
      hip.y += Math.sin(a + 0.4 - Math.PI * 0.9) * gait.rock * gaitW;
    }
    if (gait.air) {
      // the two flights: the whole cat off the ground
      root.position.y = rootY + Math.max(0, Math.sin((gaitPhase - 0.26) * Math.PI * 4)) * gait.air * gaitW;
    }
    const bob = Math.sin(gaitPhase * Math.PI * 4) * gait.bob * gaitW;
    hip.y += bob;
    shoulder.y += Math.sin(gaitPhase * Math.PI * 4 + Math.PI / 2) * gait.bob * gaitW;
    headPos.y += Math.sin(gaitPhase * Math.PI * 4 + Math.PI / 2) * gait.bob * 0.6 * gaitW;

    // ---- body -----------------------------------------------------------
    fwd.subVectors(shoulder, hip).normalize();
    side.set(1, 0, 0);
    up.crossVectors(fwd, side).normalize();
    breathPhase += dt * mood.breath;
    const breath = Math.sin(breathPhase) * 0.012;
    spine[0].copy(hip).addScaledVector(fwd, -0.33).addScaledVector(up, 0.02);
    spine[1].copy(hip);
    spine[2].addVectors(hip, shoulder).multiplyScalar(0.5).addScaledVector(up, -0.02);
    spine[3].copy(shoulder);
    spine[4].copy(shoulder).addScaledVector(fwd, 0.25).addScaledVector(up, -0.03);
    body.update(spine, breath);

    // ---- legs -----------------------------------------------------------
    legs.forEach((leg, i) => {
      const base = leg.front ? shoulder : hip;
      leg.rootPt.copy(base)
        .addScaledVector(side, leg.side * (leg.front ? 0.125 : 0.2))
        .addScaledVector(up, leg.front ? -0.22 : -0.12)
        .addScaledVector(fwd, leg.front ? 0.06 : -0.05);
      // a lifted paw dangles toes-down instead of staying flat like a slipper, and shows its
      // pads to whoever is walking behind (a planted paw keeps them hidden)
      const lift = Math.max(0, feet[i].y - 0.08);
      leg.pad.visible = lift > 0.004;
      if (leg.front) {
        ik(leg.rootPt, feet[i], leg.l1, leg.l2, cur.frontPole, leg.knee, leg.foot, 0.5);
        placeBone(leg.upper, leg.rootPt, leg.knee, FRONT.l1);
        placeBone(leg.lower, leg.knee, leg.foot, FRONT.l2);
        placePaw(leg, Math.min(lift * 6, 0.9));
        return;
      }
      // hind leg. The hock sits one hind-foot length from the paw: straight behind it on the
      // ground when the cat is down on its haunches, up and a little back when it stands,
      // swinging with the stride (further back as the paw reaches forward, over the toes as the
      // leg trails) and tipping forward as the paw lifts. Thigh and shank then reach the hock
      // with the knee pointing forward, which gives the hind leg its Z shape.
      const pitch = Math.min(lift * 8, 0.9);
      const dy = leg.rootPt.y - feet[i].y;
      const dz = feet[i].z - leg.rootPt.z;
      // (whether she is down on her haunches is a matter of the pose, so the paw's height is
      // taken without the stride's lift: galloping, a hind paw swings forward so high under the
      // low hips that the leg was drawn as the sitting haunch, 65 % size and hidden under the
      // rump, for 40 % of every stride; James 2026-12-05 建模)
      const tall = smooth(clamp01((dy + stepUp[i] - 0.28) / 0.25));
      const low = 1 - tall;
      const lean = 0.35 + 0.6 * Math.atan2(dz, Math.max(dy, 0.05));
      const phi = 1.48 + (lean - 1.48) * tall - pitch * 0.9;
      // (down on its haunches the foot is tucked further under, so less of it shows)
      const l3 = HIND.l3 * (1 - 0.35 * low);
      hockOff.set(0, Math.cos(phi), -Math.sin(phi)).multiplyScalar(l3);
      hockAim.addVectors(feet[i], hockOff);
      kneePole.set(0.25 * leg.side, 0.3, 1);
      ik(leg.rootPt, hockAim, leg.l1, leg.l2, kneePole, leg.knee, leg.hock);
      leg.foot.subVectors(leg.hock, hockOff);
      // the haunch is drawn out on the flank, the knee a little out as well
      hipOut.copy(leg.rootPt).addScaledVector(side, leg.side * 0.17);
      kneeOut.copy(leg.knee).addScaledVector(side, leg.side * 0.06);
      if (low > 0.001) {
        // sitting or lying, the folded leg reads as one round haunch low on the flank, knee
        // forward and down, resting on the foot (the thigh is seen end-on, so it is drawn short)
        hipOut.y += 0.03 * low;
        sitKnee.copy(hipOut);
        sitKnee.x += 0.02 * leg.side;
        sitKnee.y -= 0.15;
        sitKnee.z += 0.17;
        kneeOut.lerp(sitKnee, low);
      }
      placeBone(leg.upper, hipOut, kneeOut, THIGH);
      placeBone(leg.lower, kneeOut, leg.hock, HIND.l2);
      placeBone(leg.meta, leg.hock, leg.foot, HIND.l3);
      placePaw(leg, pitch);
    });
    // (the bones have no parent to do this for them)
    for (let i = 0; i < bones.length; i++) bones[i].updateMatrixWorld();

    // ---- tail -----------------------------------------------------------
    const sway = mood.tailAmp + gait.tail * gaitW;
    const swing = t * (mood.tailSpeed + Math.min(gaitFreq, 2.5) * 2 * gaitW);
    tailPts[1].copy(hip).addScaledVector(fwd, -0.33).addScaledVector(up, 0.06);
    tailPts[0].copy(tailPts[1]).addScaledVector(fwd, 0.14).addScaledVector(up, -0.03);
    for (let i = 0; i < 4; i++) {
      tailPts[i + 2].copy(cur.tail[i]);
      tailPts[i + 2].x += Math.sin(swing + i * 0.7) * sway * (i + 1) * 0.6;
    }
    tail.update(tailPts);

    // ---- head -----------------------------------------------------------
    headAnchor.position.copy(headPos);
    headAnchor.position.y += breath * 0.35;
    headAnchor.rotation.x = cur.headPitch;

    // ---- neck (see `neck` and `hang` above) ---------------------------------
    // (the head is all but round from the side, so its own pitch does not matter here; a sleepy
    // mood lowers it, which does)
    const headY = headAnchor.position.y - (mood.drop || 0);
    const lean = Math.min(Math.max(Math.atan2(headPos.z - shoulder.z, headY - shoulder.y), NECK.from), NECK.to) - NECK.from;
    const tilt = NECK.tilt[0] + lean * NECK.tilt[1];
    const under = NECK.under[0] + lean * NECK.under[1];
    const off = NECK.off[0] + lean * NECK.off[1];
    hang.position.set(0, headY - Math.cos(under) * off, headPos.z + Math.sin(under) * off);
    neck.position.set(0, hang.position.y + Math.sin(tilt) * COLLAR, hang.position.z - Math.cos(tilt) * COLLAR);
    neck.rotation.x = tilt;
    const room = (hang.position.y + root.position.y - 0.04) / (hang.userData.length || 1e-3);
    hang.rotation.x = -(Math.PI / 2 + (hang.userData.lean || 0)) * clamp01(1 - room / 1.5);
  }

  // start already in the sitting pose
  update(0, 0, { breath: 0, tailAmp: 0, tailSpeed: 0 });

  // how fast the ground should slide under the stance paws so they look planted
  const groundSpeed = () => {
    const g = GAITS[gaitName];
    return gaitW * (g.stride * gaitFreq) / g.duty;
  };
  const setMove = (speed) => { moveSpeed = speed; };
  const setAir = (vy) => { airVy = vy; };

  return { root, headAnchor, back, neck, hang, update, setAction, getAction: () => action, groundSpeed, setMove, setAir, setReach, setFoot };
}
