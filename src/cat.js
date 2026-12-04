import * as THREE from 'three';
import { PALETTE as P } from './palette.js';
import { createEye } from './eyes.js';
import {
  headTexture, bodyTexture, legTexture, tailTexture,
} from './textures.js';
import { toon, blob, withOutline, outlines, sphereGeo, lowSphereGeo } from './parts.js';
import { createRig, ACTIONS } from './rig.js';

// 林慢慢: head, face and moods. The body, legs, tail and actions live in rig.js.
// Units: ground at y = 0, cat faces +z, about 1.75 tall to the ear tips when sitting.

export function createCat() {
  const cat = new THREE.Group();
  cat.name = 'linmanman';

  const mats = {
    head: toon(headTexture()),
    body: toon((() => { const t = bodyTexture(); t.wrapT = THREE.RepeatWrapping; return t; })()),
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

  // ---- body, legs, tail ------------------------------------------------
  const rig = createRig(mats);
  cat.add(rig.root);

  // ---- head -------------------------------------------------------------
  const head = new THREE.Group();
  rig.headAnchor.add(head);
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

  // the scooter helmet (James 2026-12-04): white, open-face, with the ears poking out through two
  // holes on top so they still blow about in the wind. Only on while riding the scooter.
  const helmet = new THREE.Group();
  helmet.visible = false;
  head.add(helmet);
  {
    const shellMat = toon('#f7f6f2');
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), shellMat);
    shell.scale.set(0.62, 0.55, 0.56);
    shell.position.set(0, 0.05, -0.03);
    shell.rotation.x = -0.18;
    shell.castShadow = true;
    withOutline(shell, 0.03);
    helmet.add(shell);
    // the rim and a short peak over the eyes
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 28), toon('#d9d7d0'));
    rim.scale.set(0.61, 0.55, 1);
    rim.rotation.x = Math.PI / 2 - 0.18;
    rim.position.set(0, 0.06, -0.03);
    helmet.add(rim);
    const peak = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 6, -0.9, 1.8, Math.PI * 0.45, Math.PI * 0.1), shellMat);
    peak.scale.set(0.66, 0.4, 0.66);
    peak.position.set(0, 0.16, 0.02);
    helmet.add(peak);
    // the ear holes: dark rings round each ear's base
    for (const side of [-1, 1]) {
      const hole = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 16), toon('#5c5c5c'));
      hole.position.set(0.32 * side, 0.4, -0.04);
      hole.rotation.set(Math.PI / 2 - 0.1, 0, -0.42 * side);
      helmet.add(hole);
    }
    // a little stripe and the chin strap
    const stripe = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, -0.15, 0.3, 0, Math.PI * 0.5), toon('#9cc3de'));
    stripe.scale.set(0.63, 0.56, 0.57);
    stripe.position.set(0, 0.05, -0.03);
    stripe.rotation.x = -0.18;
    helmet.add(stripe);
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.05), toon('#3a3a3a'));
      strap.position.set(0.5 * side, -0.16, 0.0);
      strap.rotation.z = side * 0.25;
      helmet.add(strap);
    }
  }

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
  let wind = 0;
  let windShown = 0;

  function update(t, dt) {
    const target = MOODS[mood];
    const ease = 1 - Math.exp(-dt * 7);
    NUMERIC.forEach((k) => { cur[k] += (target[k] - cur[k]) * ease; });
    cycleT += dt;

    // body pose, gait, breathing and tail come from the rig; the mood tilts / lowers the head
    rig.update(t, dt, cur);
    head.position.set(0, -cur.drop, 0);
    head.rotation.z = cur.tilt;
    head.rotation.x = cur.drop * 1.2;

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
    // wind (riding fast): ears pressed back, fluttering a little
    windShown += (wind - windShown) * (1 - Math.exp(-dt * 4));
    const flutter = Math.sin(t * 31) * 0.07 * windShown;
    ears.forEach(({ ear, side }, i) => {
      ear.rotation.z = (-0.42 - cur.earZ - (i === twitchEar ? twitch : 0) - windShown * 0.25) * side;
      ear.rotation.x = -0.08 + cur.earX + windShown * 0.95 + flutter * (i ? 1 : -1);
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

  return {
    object: cat, head, update, setOutline, setMood, moods: Object.keys(MOODS),
    setAction: rig.setAction, getAction: rig.getAction, groundSpeed: rig.groundSpeed,
    setMove: rig.setMove, setAir: rig.setAir, setReach: rig.setReach, setFoot: rig.setFoot, reachInfo: rig.reachInfo, setWind: (w) => { wind = w; }, setHelmet: (on) => { helmet.visible = on; }, actions: ACTIONS, getMood: () => mood,
  };
}
