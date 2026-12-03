import * as THREE from 'three';
import { PALETTE as P } from './palette.js';
import {
  headTexture, haunchTexture, torsoTexture, legTexture, tailTexture, toonGradient,
} from './textures.js';

// 林慢慢, sitting upright, tail tucked behind. Built from the six-view sheet.
// Units: ground at y = 0, cat faces +z, about 1.75 tall to the ear tips.

const gradient = toonGradient();
const outlineMat = new THREE.MeshBasicMaterial({ color: P.outline, side: THREE.BackSide });

function toon(colorOrMap) {
  const opts = { gradientMap: gradient };
  if (typeof colorOrMap === 'string') opts.color = colorOrMap;
  else opts.map = colorOrMap;
  return new THREE.MeshToonMaterial(opts);
}

const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
const lowSphereGeo = new THREE.SphereGeometry(1, 10, 6);

const outlines = [];

function withOutline(mesh, thickness = 0.035) {
  // inverted-hull outline; thickness is in world units, converted per axis
  const hull = new THREE.Mesh(mesh.geometry, outlineMat);
  const s = mesh.scale;
  hull.scale.set(1 + thickness / s.x, 1 + thickness / s.y, 1 + thickness / s.z);
  hull.renderOrder = -1;
  mesh.add(hull);
  outlines.push(hull);
  return mesh;
}

function blob(material, pos, radii, { outline = true, geo = sphereGeo, thickness } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  m.scale.set(...radii);
  m.castShadow = true;
  if (outline) withOutline(m, thickness);
  return m;
}

export function createCat() {
  const cat = new THREE.Group();
  cat.name = 'linmanman';

  const mats = {
    head: toon(headTexture()),
    haunch: toon(haunchTexture()),
    torso: toon(torsoTexture()),
    leg: toon(legTexture()),
    tail: toon(tailTexture()),
    cream: toon(P.cream),
    face: toon(P.face),
    silver: toon(P.silver),
    pink: toon(P.earPink),
    nose: new THREE.MeshBasicMaterial({ color: P.nose }),
    eye: new THREE.MeshBasicMaterial({ color: P.eye }),
    dark: new THREE.MeshBasicMaterial({ color: P.outline }),
  };

  // ---- body -------------------------------------------------------------
  const body = new THREE.Group();
  cat.add(body);
  const haunch = blob(mats.haunch, [0, 0.4, -0.38], [0.48, 0.4, 0.48]);
  haunch.rotation.y = 0;
  body.add(haunch);
  const torso = blob(mats.torso, [0, 0.68, -0.05], [0.36, 0.42, 0.36]);
  body.add(torso);
  body.add(blob(mats.cream, [0, 0.72, 0.23], [0.24, 0.34, 0.14], { outline: false }));

  // front legs side by side, paws together
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.4, 4, 10);
  [-0.1, 0.1].forEach((x) => {
    const leg = new THREE.Mesh(legGeo, mats.leg);
    leg.position.set(x, 0.3, 0.24);
    leg.castShadow = true;
    withOutline(leg, 0.03);
    body.add(leg);
    body.add(blob(mats.face, [x, 0.06, 0.3], [0.11, 0.065, 0.15], { thickness: 0.03 }));
  });
  // hind feet tucked beside the front legs
  [-0.36, 0.36].forEach((x) => {
    body.add(blob(mats.face, [x, 0.06, -0.08], [0.11, 0.07, 0.22], { thickness: 0.03 }));
  });

  // tail curled behind, along the ground
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.15, -0.8),
    new THREE.Vector3(0.22, 0.09, -0.98),
    new THREE.Vector3(0.4, 0.08, -0.92),
    new THREE.Vector3(0.4, 0.08, -0.72),
  ]);
  const tailGroup = new THREE.Group();
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 24, 0.085, 8, false), mats.tail);
  tail.castShadow = true;
  const tailHull = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 24, 0.115, 8, false), outlineMat);
  outlines.push(tailHull);
  const tip = blob(mats.dark, [0.4, 0.08, -0.72], [0.085, 0.085, 0.085], { thickness: 0.03 });
  tailGroup.add(tail, tailHull, tip);
  body.add(tailGroup);

  // ---- head -------------------------------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.12);
  cat.add(head);
  head.add(blob(mats.head, [0, 0, 0], [0.6, 0.43, 0.45], { thickness: 0.04 }));
  head.add(blob(mats.cream, [0, -0.15, 0.36], [0.24, 0.15, 0.11], { outline: false }));
  head.add(blob(mats.cream, [0, -0.25, 0.3], [0.15, 0.08, 0.08], { outline: false }));
  head.add(blob(mats.nose, [0, -0.07, 0.47], [0.05, 0.032, 0.03], { outline: false, geo: lowSphereGeo }));
  // mouth: a closed line, plus an open mouth with tongue for meowing / yawning
  const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.02), mats.dark);
  mouthLine.position.set(0, -0.13, 0.475);
  const mouthOpen = new THREE.Group();
  mouthOpen.position.set(0, -0.17, 0.455);
  const mouthHole = new THREE.Mesh(sphereGeo, mats.dark);
  mouthHole.scale.set(0.07, 0.065, 0.02);
  const tongue = new THREE.Mesh(sphereGeo, mats.pink);
  tongue.scale.set(0.045, 0.026, 0.015);
  tongue.position.set(0, -0.03, 0.008);
  mouthOpen.add(mouthHole, tongue);
  head.add(mouthLine, mouthOpen);

  // ears: low-poly pyramids leaning outwards
  const earGeo = new THREE.ConeGeometry(0.22, 0.42, 4);
  const innerGeo = new THREE.ConeGeometry(0.135, 0.27, 4);
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(0.34 * side, 0.43, -0.03);
    ear.rotation.set(-0.08, side * Math.PI / 4, -0.34 * side);
    const outer = new THREE.Mesh(earGeo, mats.silver);
    outer.castShadow = true;
    withOutline(outer, 0.03);
    const inner = new THREE.Mesh(innerGeo, mats.pink);
    inner.position.set(0, -0.06, 0.11);
    inner.scale.set(1, 1, 0.5);
    ear.add(outer, inner);
    head.add(ear);
    ears.push({ ear, side });
  });

  // eyes: iris + pupil + highlight, with an upper lid made of two halves so it can
  // arch (alert / happy ^^), stay flat (sleepy) or sag (asleep)
  const IRIS_RX = 0.08;
  const IRIS_RY = 0.06;
  const EYE_BOTTOM = -0.045;
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const lidGeo = new THREE.BoxGeometry(0.1, 0.028, 0.04);
  const eyes = [];
  [-1, 1].forEach((side) => {
    const eye = new THREE.Group();
    eye.position.set(0.24 * side, 0.05, 0.41);
    eye.rotation.y = 0.32 * side;
    const iris = new THREE.Mesh(sphereGeo, mats.eye);
    const pupil = new THREE.Mesh(sphereGeo, mats.dark);
    const glint = new THREE.Mesh(lowSphereGeo, white);
    glint.scale.setScalar(0.013);
    const pivots = [-1, 1].map((half) => {
      const pivot = new THREE.Group();
      const lid = new THREE.Mesh(lidGeo, mats.dark);
      lid.position.x = 0.05 * half;
      pivot.add(lid);
      eye.add(pivot);
      return { pivot, half };
    });
    eye.add(iris, pupil, glint);
    head.add(eye);
    eyes.push({ side, iris, pupil, glint, pivots });
  });

  // ---- moods -------------------------------------------------------------
  // open: how far the eye is open; pupil: pupil half-width (slit -> round);
  // arch: lid curve (+ = rounded/happy, - = sagging); droop: outer corner down (+) or up (-)
  const MOODS = {
    neutral: { open: 0.82, pupil: 0.02, arch: 0.18, droop: 0, earZ: 0, earX: 0, tilt: 0, drop: 0, mouth: 0, tailAmp: 0.05, tailSpeed: 0.9, breath: 1.6 },
    curious: { open: 1, pupil: 0.046, arch: 0.26, droop: 0, earZ: -0.05, earX: -0.28, tilt: 0.16, drop: 0, mouth: 0, tailAmp: 0.03, tailSpeed: 0.6, breath: 1.9 },
    sleepy: { open: 0.3, pupil: 0.02, arch: -0.02, droop: 0.12, earZ: 0.12, earX: 0.05, tilt: 0, drop: 0.04, mouth: 0, tailAmp: 0.03, tailSpeed: 0.6, breath: 1.2 },
    grumpy: { open: 0.42, pupil: 0.016, arch: 0, droop: -0.24, earZ: 0.5, earX: 0.15, tilt: 0, drop: 0, mouth: 0, tailAmp: 0.13, tailSpeed: 3.2, breath: 1.7 },
    happy: { open: 0.7, pupil: 0.03, arch: 0.3, droop: 0, earZ: 0.05, earX: -0.05, tilt: -0.1, drop: 0, mouth: 0, tailAmp: 0.05, tailSpeed: 0.8, breath: 1.4, slowBlink: true },
    asleep: { open: 0, pupil: 0.02, arch: -0.3, droop: 0, earZ: 0.12, earX: 0.08, tilt: 0.05, drop: 0.1, mouth: 0, tailAmp: 0.015, tailSpeed: 0.4, breath: 0.9 },
    meow: { open: 0.35, pupil: 0.024, arch: 0.32, droop: 0, earZ: 0.15, earX: 0.05, tilt: 0, drop: 0, mouth: 0, tailAmp: 0.06, tailSpeed: 1.2, breath: 1.6, meow: true },
  };
  let mood = 'neutral';
  const cur = { ...MOODS.neutral };
  const NUMERIC = Object.keys(MOODS.neutral);

  let nextBlink = 2.5;
  let blinkT = -1;
  let nextTwitch = 4;
  let twitchT = -1;
  let twitchEar = 0;
  let cycleT = 0;
  let phase = 0;

  function update(t, dt) {
    const target = MOODS[mood];
    const ease = 1 - Math.exp(-dt * 7);
    NUMERIC.forEach((k) => { cur[k] += (target[k] - cur[k]) * ease; });
    cycleT += dt;

    // breathing (speed depends on mood); phase accumulates so speed changes stay smooth
    phase += dt * cur.breath;
    const breath = Math.sin(phase) * 0.012;
    torso.scale.y = 0.42 * (1 + breath);
    head.position.y = 1.15 + breath * 0.35 - cur.drop;
    head.rotation.z = cur.tilt;
    head.rotation.x = cur.drop * 1.2;

    tailGroup.rotation.y = Math.sin(t * cur.tailSpeed) * cur.tailAmp;

    // eye openness: mood value, then slow blink / meow squint / normal blink on top
    let open = cur.open;
    let arch = cur.arch;
    if (target.slowBlink) {
      // cat "I love you" slow blink: close into ^^ , hold, reopen
      const c = cycleT % 3.2;
      const k = c < 0.8 ? c / 0.8 : c < 1.4 ? 1 : c < 2.2 ? 1 - (c - 1.4) / 0.8 : 0;
      const s = k * k * (3 - 2 * k);
      open *= 1 - s;
      arch += s * 0.35;
    }
    let mouthAmt = 0;
    if (target.meow) {
      const c = cycleT % 2.4;
      mouthAmt = c < 0.9 ? Math.sin((c / 0.9) * Math.PI) : 0;
      open *= 1 - mouthAmt * 0.6;
    }
    if (!target.slowBlink && cur.open > 0.15) {
      if (t > nextBlink && blinkT < 0) blinkT = 0;
      if (blinkT >= 0) {
        blinkT += dt;
        const k = Math.sin(Math.min(blinkT / 0.2, 1) * Math.PI);
        open *= 1 - k;
        if (blinkT > 0.2) {
          blinkT = -1;
          nextBlink = t + 2.5 + Math.random() * 3.5;
        }
      }
    }

    const ry = Math.max(0.002, IRIS_RY * open);
    const cy = EYE_BOTTOM + ry;
    const top = EYE_BOTTOM + ry * 2;
    eyes.forEach(({ side, iris, pupil, glint, pivots }) => {
      const visible = ry > 0.006;
      iris.visible = visible;
      pupil.visible = visible;
      glint.visible = open > 0.55;
      iris.scale.set(IRIS_RX, ry, 0.03);
      iris.position.set(0, cy, 0);
      pupil.scale.set(cur.pupil, Math.min(ry * 0.92, 0.056), 0.032);
      pupil.position.set(0, cy, 0.006);
      glint.position.set(-0.025 * side, cy + ry * 0.45, 0.03);
      pivots.forEach(({ pivot, half }) => {
        pivot.position.set(0, top + 0.01, 0.004);
        pivot.rotation.z = -half * arch - cur.droop * side;
      });
    });

    mouthOpen.visible = mouthAmt > 0.05;
    mouthOpen.scale.set(0.6 + 0.4 * mouthAmt, mouthAmt, 1);
    mouthLine.visible = !mouthOpen.visible;

    // ears: base pose + mood + occasional twitch
    if (t > nextTwitch && twitchT < 0) {
      twitchT = 0;
      twitchEar = Math.random() < 0.5 ? 0 : 1;
    }
    let twitch = 0;
    if (twitchT >= 0) {
      twitchT += dt;
      twitch = Math.sin(Math.min(twitchT / 0.25, 1) * Math.PI) * 0.25;
      if (twitchT > 0.25) {
        twitchT = -1;
        nextTwitch = t + 4 + Math.random() * 5;
      }
    }
    ears.forEach(({ ear, side }, i) => {
      ear.rotation.z = (-0.34 - cur.earZ - (i === twitchEar ? twitch : 0)) * side;
      ear.rotation.x = -0.08 + cur.earX;
    });
  }

  function setMood(name) {
    if (!MOODS[name] || name === mood) return;
    mood = name;
    cycleT = 0;
  }

  function setOutline(on) {
    outlines.forEach((o) => { o.visible = on; });
  }

  return { object: cat, update, setOutline, setMood, moods: Object.keys(MOODS) };
}
