import * as THREE from 'three';
import { PALETTE as P } from './palette.js';
import { outlines, outlineMat, withOutline, blob, toon } from './parts.js';
import { createBody } from './body.js';

// 林慢慢's body rig.
// A pose is a handful of points in cat space (ground y = 0, facing +z):
//   hip, shoulder   two spine joints; three body ellipsoids hang off them
//   head            where the head sits, plus headPitch (+ = nose down)
//   feet            paw centres [front L, front R, hind L, hind R]; legs reach them with 2-bone IK
//   frontPole/hindPole  which way elbows / knees bend
//   tail            four tail points after the base (the base follows the hips)
// Poses blend smoothly; walk / trot add a gait cycle on top; jump runs a short timeline.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmp = new THREE.Vector3();
const UP = V(0, 1, 0);

function pose(p) {
  return {
    hip: p.hip, shoulder: p.shoulder, head: p.head, headPitch: p.headPitch ?? 0,
    feet: p.feet, tail: p.tail,
    frontPole: p.frontPole ?? V(0, -0.1, -1), hindPole: p.hindPole ?? V(0, -0.1, -1),
  };
}

const mirror = (x, y, z) => [V(-x, y, z), V(x, y, z)];

const POSES = {
  sit: pose({
    hip: V(0, 0.42, -0.36), shoulder: V(0, 0.8, -0.02), head: V(0, 1.15, 0.12),
    feet: [...mirror(0.1, 0.055, 0.3), ...mirror(0.34, 0.06, -0.08)],
    hindPole: V(0, 0.5, 1),
    tail: [V(0.2, 0.09, -0.95), V(0.4, 0.08, -0.88), V(0.42, 0.08, -0.66), V(0.38, 0.08, -0.5)],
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
    feet: [...mirror(0.12, 0.055, 0.33), ...mirror(0.3, 0.06, -0.12)],
    hindPole: V(0, 0.5, 1),
    tail: [V(0.25, 0.1, -0.85), V(0.45, 0.08, -0.62), V(0.48, 0.08, -0.3), V(0.4, 0.08, -0.05)],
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
    frontPole: V(0, -1, -0.4), hindPole: V(0, 0.5, 1),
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
  run: { freq: 3.5, offsets: [0, 0.08, 0.5, 0.58], duty: 0.26, stride: 1.15, lift: 0.28, bob: 0.02, tail: 0.02, flex: 0.17, rock: 0.1, air: 0.16, gallop: true },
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
    frontPole: p.frontPole.clone(), hindPole: p.hindPole.clone(),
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
  cur.hindPole.copy(from.hindPole);
}

function lerpPose(cur, to, k) {
  cur.hip.lerp(to.hip, k);
  cur.shoulder.lerp(to.shoulder, k);
  cur.head.lerp(to.head, k);
  cur.headPitch += (to.headPitch - cur.headPitch) * k;
  cur.feet.forEach((f, i) => f.lerp(to.feet[i], k));
  cur.tail.forEach((f, i) => f.lerp(to.tail[i], k));
  cur.frontPole.lerp(to.frontPole, k);
  cur.hindPole.lerp(to.hindPole, k);
}

// two-bone IK: returns the knee position; `foot` is clamped to reach
function ik(root, target, l1, l2, pole, knee, foot) {
  tmp.subVectors(target, root);
  let dist = tmp.length();
  const dir = tmp.normalize().clone();
  dist = Math.min(Math.max(dist, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  const a = Math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist));
  const bend = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (bend.lengthSq() < 1e-6) bend.copy(UP);
  bend.normalize();
  knee.copy(root).addScaledVector(dir, Math.cos(a) * l1).addScaledVector(bend, Math.sin(a) * l1);
  foot.copy(root).addScaledVector(dir, dist);
}

const Y = V(0, 1, 0);
function placeSegment(mesh, a, b) {
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  tmp.subVectors(b, a).normalize();
  mesh.quaternion.setFromUnitVectors(Y, tmp);
}

export function createRig(mats) {
  const root = new THREE.Group();
  const bodyMat = toon(P.body);

  function seg(geo, mat, thickness = 0.028) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    withOutline(m, thickness);
    root.add(m);
    return m;
  }

  // body: one tube swept along the spine (see body.js)
  const body = createBody(mats.body);
  root.add(body.mesh, body.hull);
  outlines.push(body.hull);

  // legs: [FL, FR, HL, HR]
  const legs = [0, 1, 2, 3].map((i) => {
    const front = i < 2;
    const l1 = front ? 0.34 : 0.36;
    const l2 = front ? 0.34 : 0.38;
    const upper = seg(new THREE.CapsuleGeometry(front ? 0.085 : 0.1, l1, 4, 10), front ? mats.leg : bodyMat);
    const lower = seg(new THREE.CapsuleGeometry(0.075, l2, 4, 10), mats.leg);
    const paw = blob(mats.light, [0, 0, 0], [0.1, 0.065, 0.14], { thickness: 0.028 });
    root.add(paw);
    return { front, side: i % 2 === 0 ? -1 : 1, l1, l2, upper, lower, paw, knee: V(0, 0, 0), foot: V(0, 0, 0), rootPt: V(0, 0, 0) };
  });

  // tail: rebuilt each frame from its control points
  const tail = new THREE.Mesh(new THREE.BufferGeometry(), mats.tail);
  tail.castShadow = true;
  const tailHull = new THREE.Mesh(new THREE.BufferGeometry(), outlineMat);
  outlines.push(tailHull);
  const tailTip = blob(mats.dark, [0, 0, 0], [0.085, 0.085, 0.085], { thickness: 0.03 });
  root.add(tail, tailHull, tailTip);

  // the head hangs off this anchor; cat.js builds the head itself
  const headAnchor = new THREE.Group();
  root.add(headAnchor);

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

  const fwd = V(0, 0, 1);
  const side = V(1, 0, 0);
  const up = V(0, 1, 0);
  const target = clonePose(POSES.sit);
  const feet = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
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
    const hip = cur.hip.clone();
    const shoulder = cur.shoulder.clone();
    const headPos = cur.head.clone();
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
        }
        feet[i].z += dz * gaitW;
        feet[i].y += dy * gaitW;
      }
    }
    for (let i = 0; i < 4; i++) {
      reachW[i] += ((reachOn[i] ? 1 : 0) - reachW[i]) * (1 - Math.exp(-dt * 7));
      if (reachW[i] > 0.001) feet[i].lerp(reach[i], reachW[i]);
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
    body.update([
      hip.clone().addScaledVector(fwd, -0.33).addScaledVector(up, 0.02),
      hip,
      tmp.addVectors(hip, shoulder).multiplyScalar(0.5).addScaledVector(up, -0.02).clone(),
      shoulder,
      shoulder.clone().addScaledVector(fwd, 0.25).addScaledVector(up, -0.03),
    ], breath);

    // ---- legs -----------------------------------------------------------
    legs.forEach((leg, i) => {
      const base = leg.front ? shoulder : hip;
      leg.rootPt.copy(base)
        .addScaledVector(side, leg.side * (leg.front ? 0.12 : 0.2))
        .addScaledVector(up, leg.front ? -0.22 : -0.12)
        .addScaledVector(fwd, leg.front ? 0.06 : -0.05);
      const pole = (leg.front ? cur.frontPole : cur.hindPole).clone();
      ik(leg.rootPt, feet[i], leg.l1, leg.l2, pole, leg.knee, leg.foot);
      placeSegment(leg.upper, leg.rootPt, leg.knee);
      placeSegment(leg.lower, leg.knee, leg.foot);
      leg.paw.position.copy(leg.foot);
      // a lifted paw dangles toes-down instead of staying flat like a slipper
      const lift = Math.max(0, leg.foot.y - 0.08);
      leg.paw.rotation.x = Math.min(lift * 3, 0.9);
    });

    // ---- tail -----------------------------------------------------------
    const tailBase = hip.clone().addScaledVector(fwd, -0.33).addScaledVector(up, 0.06);
    const sway = mood.tailAmp + gait.tail * gaitW;
    const pts = [tailBase, ...cur.tail.map((p, i) => p.clone().add(V(Math.sin(t * (mood.tailSpeed + Math.min(gaitFreq, 2.5) * 2 * gaitW) + i * 0.7) * sway * (i + 1) * 0.6, 0, 0)))];
    const curve = new THREE.CatmullRomCurve3(pts);
    tail.geometry.dispose();
    tailHull.geometry.dispose();
    tail.geometry = new THREE.TubeGeometry(curve, 28, 0.085, 8, false);
    tailHull.geometry = new THREE.TubeGeometry(curve, 28, 0.115, 8, false);
    tailTip.position.copy(pts[pts.length - 1]);

    // ---- head -----------------------------------------------------------
    headAnchor.position.copy(headPos);
    headAnchor.position.y += breath * 0.35;
    headAnchor.rotation.x = cur.headPitch;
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

  // how far each front paw is from its target, as a share of the leg's full length (1 = can't reach)
  const reachInfo = () => legs.map((l, i) => l.rootPt.distanceTo(feet[i]) / (l.l1 + l.l2));
  return { root, headAnchor, update, setAction, getAction: () => action, groundSpeed, setMove, setAir, setReach, setFoot, reachInfo };
}
