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
  // mouth
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.02), mats.dark);
  mouth.position.set(0, -0.13, 0.475);
  head.add(mouth);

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
    ears.push(ear);
  });

  // half-closed sleepy eyes: heavy dark lid over a sliver of olive green
  const eyes = [];
  [-1, 1].forEach((side) => {
    const eye = new THREE.Group();
    eye.position.set(0.24 * side, 0.05, 0.41);
    eye.rotation.y = 0.32 * side;
    const iris = new THREE.Mesh(lowSphereGeo, mats.eye);
    iris.scale.set(0.085, 0.026, 0.03);
    iris.position.y = -0.012;
    const pupil = new THREE.Mesh(lowSphereGeo, mats.dark);
    pupil.scale.set(0.022, 0.024, 0.032);
    pupil.position.set(0, -0.012, 0.004);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.034, 0.04), mats.dark);
    lid.position.y = 0.018;
    lid.rotation.z = -0.12 * side;
    eye.add(iris, pupil, lid);
    head.add(eye);
    eyes.push({ eye, iris, pupil, lid });
  });

  // ---- idle animation ----------------------------------------------------
  let nextBlink = 2.5;
  let blinkT = -1;
  let nextTwitch = 4;
  let twitchT = -1;
  let twitchEar = 0;

  function update(t, dt) {
    // breathing
    const breath = Math.sin(t * 1.6) * 0.012;
    torso.scale.y = 0.42 * (1 + breath);
    head.position.y = 1.15 + breath * 0.35;

    // slow tail tip sway
    tailGroup.rotation.y = Math.sin(t * 0.9) * 0.05;

    // blink: lids close fully, then reopen to the half-closed rest pose
    if (t > nextBlink && blinkT < 0) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      const k = Math.sin(Math.min(blinkT / 0.22, 1) * Math.PI);
      eyes.forEach(({ iris, pupil, lid }) => {
        iris.scale.y = 0.026 * (1 - k);
        pupil.visible = k < 0.6;
        lid.position.y = 0.018 - 0.02 * k;
      });
      if (blinkT > 0.22) {
        blinkT = -1;
        nextBlink = t + 2.5 + Math.random() * 3.5;
      }
    }

    // occasional ear twitch
    if (t > nextTwitch && twitchT < 0) {
      twitchT = 0;
      twitchEar = Math.random() < 0.5 ? 0 : 1;
    }
    if (twitchT >= 0) {
      twitchT += dt;
      const side = twitchEar === 0 ? -1 : 1;
      ears[twitchEar].rotation.z = -0.34 * side - Math.sin(Math.min(twitchT / 0.25, 1) * Math.PI) * 0.25 * side;
      if (twitchT > 0.25) {
        twitchT = -1;
        nextTwitch = t + 4 + Math.random() * 5;
      }
    }
  }

  function setOutline(on) {
    outlines.forEach((o) => { o.visible = on; });
  }

  return { object: cat, update, setOutline };
}
