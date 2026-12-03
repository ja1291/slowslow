import * as THREE from 'three';
import { PALETTE as P } from './palette.js';
import { createEye } from './eyes.js';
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
    cream: toon(P.chin),
    pad: toon(P.pad),
    light: toon(P.light),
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

  // front legs side by side, paws together
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.4, 4, 10);
  [-0.1, 0.1].forEach((x) => {
    const leg = new THREE.Mesh(legGeo, mats.leg);
    leg.position.set(x, 0.3, 0.24);
    leg.castShadow = true;
    withOutline(leg, 0.03);
    body.add(leg);
    body.add(blob(mats.light, [x, 0.06, 0.3], [0.11, 0.065, 0.15], { thickness: 0.03 }));
  });
  // hind feet tucked beside the front legs
  [-0.36, 0.36].forEach((x) => {
    body.add(blob(mats.light, [x, 0.06, -0.08], [0.11, 0.07, 0.22], { thickness: 0.03 }));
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
  head.add(blob(mats.head, [0, 0, 0], [0.56, 0.47, 0.46], { thickness: 0.04 }));
  // whisker pads (no big white muzzle)
  [-1, 1].forEach((side) => {
    head.add(blob(mats.pad, [0.064 * side, -0.19, 0.355], [0.1, 0.083, 0.09], { outline: false }));
  });
  head.add(blob(mats.nose, [0, -0.1, 0.465], [0.045, 0.03, 0.03], { outline: false, geo: lowSphereGeo }));
  // mouth: a closed line, plus an open mouth with tongue for meowing / yawning
  // closed mouth: the little inverted-Y under the nose
  const mouthLine = new THREE.Group();
  const philtrum = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.05, 0.02), mats.dark);
  philtrum.position.set(0, -0.142, 0.462);
  mouthLine.add(philtrum);
  [-1, 1].forEach((side) => {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.013, 0.02), mats.dark);
    seg.position.set(0.022 * side, -0.173, 0.455);
    seg.rotation.z = -0.55 * side;
    mouthLine.add(seg);
  });
  const mouthOpen = new THREE.Group();
  mouthOpen.position.set(0, -0.2, 0.445);
  const mouthHole = new THREE.Mesh(sphereGeo, mats.dark);
  mouthHole.scale.set(0.07, 0.065, 0.02);
  const tongue = new THREE.Mesh(sphereGeo, mats.pink);
  tongue.scale.set(0.045, 0.026, 0.015);
  tongue.position.set(0, -0.03, 0.008);
  mouthOpen.add(mouthHole, tongue);
  head.add(mouthLine, mouthOpen);

  // ears: low-poly pyramids leaning outwards
  const earGeo = new THREE.ConeGeometry(0.25, 0.44, 6);
  const innerGeo = new THREE.ConeGeometry(0.16, 0.3, 6);
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    // set wide on the head, tilted outwards, flattened front-to-back like a real ear
    ear.position.set(0.34 * side, 0.44, -0.03);
    ear.rotation.set(-0.08, 0, -0.42 * side);
    const outer = new THREE.Mesh(earGeo, mats.silver);
    outer.scale.set(1, 1, 0.6);
    outer.castShadow = true;
    withOutline(outer, 0.03);
    const inner = new THREE.Mesh(innerGeo, mats.pink);
    inner.position.set(0, -0.06, 0.1);
    inner.scale.set(1, 1, 0.4);
    ear.add(outer, inner);
    head.add(ear);
    ears.push({ ear, side });
  });

  // eyes: painted decals that follow the reference photos (see eyes.js)
  const eyes = [];
  [-1, 1].forEach((side) => {
    const eye = createEye(side);
    eye.mesh.position.set(0.205 * side, -0.01, 0.44);
    eye.mesh.rotation.y = 0.3 * side;
    head.add(eye.mesh);
    eyes.push(eye);
  });

  // ---- moods -------------------------------------------------------------
  // eye: open (upper lid height), arch (lid curve, 0 = flat), slope (+ outer side lower = sad,
  // - inner side lower = cross), squint (lower lid raised), pupil (slit 0 .. round 1)
  const eye = (open, arch, slope, squint, pupil, closed = 'flat') => ({ open, arch, slope, squint, pupil, closed });
  const MOODS = {
    neutral: { ...eye(0.8, 0.06, -0.04, 0.05, 0.5), earZ: 0, earX: 0, tilt: 0, drop: 0, tailAmp: 0.05, tailSpeed: 0.9, breath: 1.6 },
    curious: { ...eye(1, 0.6, 0, 0, 0.95), earZ: -0.05, earX: -0.28, tilt: 0.16, drop: 0, tailAmp: 0.03, tailSpeed: 0.6, breath: 1.9 },
    smile: { ...eye(0, 0, 0, 0, 0.4, 'happy'), earZ: 0.05, earX: -0.05, tilt: -0.08, drop: 0, tailAmp: 0.06, tailSpeed: 0.8, breath: 1.4 },
    slowblink: { ...eye(0.8, 0.3, 0, 0, 0.45, 'happy'), earZ: 0.05, earX: -0.05, tilt: -0.1, drop: 0, tailAmp: 0.05, tailSpeed: 0.8, breath: 1.4, slowBlink: true },
    closed: { ...eye(0, 0, 0, 0, 0.4), earZ: 0.06, earX: 0, tilt: 0, drop: 0.02, tailAmp: 0.03, tailSpeed: 0.6, breath: 1.3 },
    sleepy: { ...eye(0.4, 0.1, 0.05, 0.15, 0.35), earZ: 0.12, earX: 0.05, tilt: 0, drop: 0.04, tailAmp: 0.03, tailSpeed: 0.6, breath: 1.2 },
    // 厭世: flat lid straight across, lower lid pushed up, eyes become a level slit (not drooping = not sad)
    grumpy: { ...eye(0.55, 0, -0.15, 0.35, 0.35), earZ: 0.5, earX: 0.15, tilt: 0, drop: 0, tailAmp: 0.13, tailSpeed: 3.2, breath: 1.7 },
    meow: { ...eye(0.5, 0.4, 0, 0.4, 0.4, 'happy'), earZ: 0.15, earX: 0.05, tilt: 0, drop: 0, tailAmp: 0.06, tailSpeed: 1.2, breath: 1.6, meow: true },
    asleep: { ...eye(0, 0, 0, 0, 0.4, 'sleep'), earZ: 0.12, earX: 0.08, tilt: 0.05, drop: 0.1, tailAmp: 0.015, tailSpeed: 0.4, breath: 0.9 },
  };
  let mood = 'neutral';
  const cur = { ...MOODS.neutral };
  const NUMERIC = Object.keys(MOODS.neutral).filter((k) => typeof MOODS.neutral[k] === 'number');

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
    let closedStyle = target.closed;
    if (target.slowBlink) {
      // cat "I trust you" slow blink: close into ^^, hold, reopen
      const c = cycleT % 3.2;
      const k = c < 0.8 ? c / 0.8 : c < 1.4 ? 1 : c < 2.2 ? 1 - (c - 1.4) / 0.8 : 0;
      open *= 1 - k * k * (3 - 2 * k);
    }
    let mouthAmt = 0;
    if (target.meow) {
      const c = cycleT % 2.4;
      mouthAmt = c < 0.9 ? Math.sin((c / 0.9) * Math.PI) : 0;
      open *= 1 - mouthAmt * 0.9;
    }
    if (!target.slowBlink && !target.meow && target.open > 0.15) {
      if (t > nextBlink && blinkT < 0) blinkT = 0;
      if (blinkT >= 0) {
        blinkT += dt;
        const k = Math.sin(Math.min(blinkT / 0.2, 1) * Math.PI);
        open *= 1 - k;
        if (k > 0.5) closedStyle = 'flat';
        if (blinkT > 0.2) {
          blinkT = -1;
          nextBlink = t + 2.5 + Math.random() * 3.5;
        }
      }
    }
    // snap tiny values so the decal is not redrawn every frame
    const q = (v, n = 40) => Math.round(v * n) / n;
    eyes.forEach((e) => e.draw({
      open: q(open), pupil: q(cur.pupil, 20), slope: q(cur.slope, 20), arch: q(cur.arch, 20), squint: q(cur.squint, 20), closed: closedStyle,
    }));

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
      ear.rotation.z = (-0.42 - cur.earZ - (i === twitchEar ? twitch : 0)) * side;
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
