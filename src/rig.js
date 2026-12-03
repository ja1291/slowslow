import * as THREE from 'three';
import { PALETTE as P } from './palette.js';
import { outlines, outlineMat, withOutline, blob, bodySphereGeo, toon } from './parts.js';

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
  crouch: pose({
    hip: V(0, 0.64, -0.4), shoulder: V(0, 0.66, 0.36), head: V(0, 1.04, 0.86), headPitch: 0.15,
    feet: [...mirror(0.13, 0.055, 0.45), ...mirror(0.17, 0.06, -0.5)],
    tail: [V(0, 0.82, -1.0), V(0, 0.9, -1.25), V(0, 0.98, -1.45), V(0, 1.08, -1.6)],
  }),
  leap: pose({
    hip: V(0, 0.9, -0.5), shoulder: V(0, 1.05, 0.42), head: V(0, 1.42, 0.86), headPitch: -0.15,
    feet: [...mirror(0.13, 0.55, 0.9), ...mirror(0.17, 0.5, -1.05)],
    tail: [V(0, 1.0, -1.1), V(0, 1.05, -1.35), V(0, 1.1, -1.55), V(0, 1.15, -1.72)],
  }),
};

// gait cycles: phase offsets per foot [FL, FR, HL, HR], stance share, stride, step height
const GAITS = {
  walk: { freq: 1.0, offsets: [0.25, 0.75, 0, 0.5], duty: 0.62, stride: 0.32, lift: 0.1, bob: 0.015, tail: 0.1 },
  trot: { freq: 1.8, offsets: [0, 0.5, 0.5, 0], duty: 0.5, stride: 0.5, lift: 0.14, bob: 0.03, tail: 0.06 },
};

export const ACTIONS = ['sit', 'stand', 'walk', 'trot', 'jump', 'loaf', 'stretch'];
const BASE = { sit: 'sit', stand: 'stand', walk: 'stand', trot: 'trot', loaf: 'loaf', stretch: 'stretch' };

function clonePose(p) {
  return {
    hip: p.hip.clone(), shoulder: p.shoulder.clone(), head: p.head.clone(), headPitch: p.headPitch,
    feet: p.feet.map((f) => f.clone()), tail: p.tail.map((f) => f.clone()),
    frontPole: p.frontPole.clone(), hindPole: p.hindPole.clone(),
  };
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

  // body: hips, belly, chest, all oriented along the spine
  const hips = blob(mats.haunch, [0, 0, 0], [0.46, 0.42, 0.44], { geo: bodySphereGeo, thickness: 0.026 });
  // the belly bridges hips and chest; no outline so no seam shows where they meet
  const belly = blob(mats.torso, [0, 0, 0], [0.4, 0.395, 0.56], { geo: bodySphereGeo, outline: false });
  const chest = blob(mats.torso, [0, 0, 0], [0.34, 0.38, 0.36], { geo: bodySphereGeo, thickness: 0.026 });
  root.add(hips, belly, chest);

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
  const cur = clonePose(POSES.sit);
  let gaitName = 'walk';
  let gaitW = 0;
  let gaitPhase = 0;
  let breathPhase = 0;

  const fwd = V(0, 0, 1);
  const side = V(1, 0, 0);
  const up = V(0, 1, 0);
  const basis = new THREE.Matrix4();
  const target = clonePose(POSES.sit);
  const feet = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];

  function orient(mesh, pos) {
    mesh.position.copy(pos);
    basis.makeBasis(side, up, fwd);
    mesh.quaternion.setFromRotationMatrix(basis);
  }

  function setAction(name) {
    if (!ACTIONS.includes(name)) return;
    if (name === 'jump') {
      if (jumpT >= 0) return;
      afterJump = ['stand', 'walk', 'trot'].includes(action) ? action : 'stand';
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
    if (action === 'jump') {
      jumpT += dt;
      rate = 16;
      let p;
      if (jumpT < 0.3) p = POSES.crouch;
      else if (jumpT < 0.9) {
        p = POSES.leap;
        rootY = 0.85 * Math.sin(Math.PI * (jumpT - 0.3) / 0.6);
      } else if (jumpT < 1.1) p = POSES.crouch;
      else p = POSES[BASE[afterJump]];
      Object.assign(target, p);
      if (jumpT > 1.35) {
        action = afterJump;
        jumpT = -1;
      }
    } else {
      Object.assign(target, POSES[BASE[action]]);
      if (action === 'walk' || action === 'trot') {
        gaitTarget = 1;
        gaitName = action;
      }
    }
    lerpPose(cur, target, 1 - Math.exp(-dt * rate));
    gaitW += (gaitTarget - gaitW) * (1 - Math.exp(-dt * 5));
    root.position.y = rootY;

    // ---- gait offsets ---------------------------------------------------
    const gait = GAITS[gaitName];
    gaitPhase = (gaitPhase + dt * gait.freq) % 1;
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
    orient(hips, hip);
    orient(chest, shoulder);
    orient(belly, tmp.addVectors(hip, shoulder).multiplyScalar(0.5).addScaledVector(up, -0.04));
    chest.scale.y = 0.38 * (1 + breath);
    belly.scale.y = 0.395 * (1 + breath);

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
    });

    // ---- tail -----------------------------------------------------------
    const tailBase = hip.clone().addScaledVector(fwd, -0.42).addScaledVector(up, 0.05);
    const sway = mood.tailAmp + gait.tail * gaitW;
    const pts = [tailBase, ...cur.tail.map((p, i) => p.clone().add(V(Math.sin(t * (mood.tailSpeed + gait.freq * 2 * gaitW) + i * 0.7) * sway * (i + 1) * 0.6, 0, 0)))];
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

  return { root, headAnchor, update, setAction, getAction: () => action };
}
