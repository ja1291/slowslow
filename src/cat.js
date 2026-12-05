import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE as P } from './palette.js';
import { createEye } from './eyes.js';
import { headTexture, bodyTexture, tailTexture } from './textures.js';
import { toon, blob, outlineMat, normalOutlineMaterial, markOutline, sphereGeo, lowSphereGeo } from './parts.js';
import { createRig, ACTIONS } from './rig.js';
import { bodyU } from './body.js';

// 林慢慢: head, face and moods. The body, legs, tail and actions live in rig.js.
// Units: ground at y = 0, cat faces +z, about 1.75 tall to the ear tips when sitting.

// Draw calls (James 2026-12-05 建模: the phone must not get slower). Everything that is rigid
// on one bone and can share a material is baked into ONE mesh: `part` puts a copy of a shape
// where it belongs (and, given a colour, paints its vertices, so parts of different plain
// colours can share one vertex-coloured material), `merge` joins them.
const M4 = new THREE.Matrix4();
const QUAT = new THREE.Quaternion();
const EULER = new THREE.Euler();
const PAINT = new THREE.Color();
function part(geo, { at = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], color = null } = {}) {
  const g = geo.clone();
  g.applyMatrix4(M4.compose(new THREE.Vector3(...at), QUAT.setFromEuler(EULER.set(...rot)), new THREE.Vector3(...scale)));
  if (color) {
    g.deleteAttribute('uv');
    PAINT.set(color);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) PAINT.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  return g;
}
function merge(parts) {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

export function createCat() {
  const cat = new THREE.Group();
  cat.name = 'linmanman';

  const mats = {
    head: toon(headTexture()),
    body: toon((() => { const t = bodyTexture(bodyU); t.wrapT = THREE.RepeatWrapping; return t; })()),
    tail: toon(tailTexture()),
    // plain-coloured parts, coloured per vertex: shaded (whisker pads, ears, helmet) and unlit
    // (nose, whiskers, mouth, paw pads). Two materials for all of them, so two shaders to
    // compile when the game starts instead of one per colour.
    tint: Object.assign(toon('#ffffff'), { vertexColors: true }),
    flat: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };

  // ---- body, legs, tail ------------------------------------------------
  const rig = createRig(mats);
  cat.add(rig.root);

  // ---- head -------------------------------------------------------------
  const head = new THREE.Group();
  rig.headAnchor.add(head);
  head.add(blob(mats.head, [0, 0, 0], [0.56, 0.47, 0.46], { thickness: 0.04 }));
  // whisker pads (no big white muzzle)
  const pads = new THREE.Mesh(merge([-1, 1].map((side) => part(sphereGeo, { at: [0.064 * side, -0.19, 0.355], scale: [0.1, 0.083, 0.09], color: P.pad }))), mats.tint);
  pads.castShadow = true;
  head.add(pads);
  // mouth: a closed line, plus an open mouth with tongue for meowing / yawning
  // closed mouth: the little inverted-Y under the nose
  const mouthLine = new THREE.Mesh(merge([
    part(new THREE.BoxGeometry(0.014, 0.05, 0.02), { at: [0, -0.142, 0.462], color: P.outline }),
    ...[-1, 1].map((side) => part(new THREE.BoxGeometry(0.055, 0.013, 0.02), { at: [0.022 * side, -0.173, 0.455], rot: [0, 0, -0.55 * side], color: P.outline })),
  ]), mats.flat);
  const mouthOpen = new THREE.Mesh(merge([
    part(sphereGeo, { scale: [0.07, 0.065, 0.02], color: P.outline }),
    part(sphereGeo, { at: [0, -0.03, 0.008], scale: [0.045, 0.026, 0.015], color: P.earPink }),
  ]), mats.flat);
  mouthOpen.position.set(0, -0.2, 0.445);
  mouthOpen.visible = false;
  head.add(mouthLine, mouthOpen);

  // whiskers: two a side, each one tapered tube swept out from the whisker pad and back past
  // the cheek, standing a little off the face (so they read from the side as well as from the
  // front). Off-white, with a thin soft-grey edge so they show against the pale face as well as
  // against the head's outline. Fine as hairs, as in the picture James approved (2026-12-05 建模;
  // they had grown as thick as the mouth line), and ending level with the side of the head.
  {
    const RINGS = 7;
    const AROUND = 5;
    const pos = [];
    const nor = [];
    const idx = [];
    const c = new THREE.Vector3();
    const t = new THREE.Vector3();
    const n = new THREE.Vector3();
    const b = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0);
    // [root, bend, tip] for the +x side
    const CURVES = [
      [[0.11, -0.172, 0.43], [0.42, -0.13, 0.42], [0.56, -0.112, 0.2]],
      [[0.105, -0.2, 0.425], [0.38, -0.25, 0.41], [0.5, -0.3, 0.2]],
    ];
    [-1, 1].forEach((side) => CURVES.forEach((pts) => {
      const curve = new THREE.QuadraticBezierCurve3(...pts.map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
      const base = pos.length / 3;
      for (let i = 0; i <= RINGS; i++) {
        const k = i / RINGS;
        curve.getPoint(k, c);
        curve.getTangent(k, t);
        n.crossVectors(t, Y).normalize();
        b.crossVectors(t, n);
        const r = 0.0065 + (0.0025 - 0.0065) * k;
        for (let j = 0; j < AROUND; j++) {
          const a = (j / AROUND) * Math.PI * 2;
          const x = n.x * Math.cos(a) + b.x * Math.sin(a);
          const y = n.y * Math.cos(a) + b.y * Math.sin(a);
          const z = n.z * Math.cos(a) + b.z * Math.sin(a);
          pos.push(c.x + x * r, c.y + y * r, c.z + z * r);
          nor.push(x, y, z);
          if (i < RINGS) {
            const p = base + i * AROUND + j;
            const q = base + i * AROUND + ((j + 1) % AROUND);
            idx.push(p, q, p + AROUND, q, q + AROUND, p + AROUND);
          }
        }
      }
    }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    // (the nose rides in the same mesh: both are unlit)
    const whiskers = new THREE.Mesh(merge([
      part(geo, { color: '#f7f4ee' }),
      part(lowSphereGeo, { at: [0, -0.1, 0.465], scale: [0.045, 0.03, 0.03], color: P.nose }),
    ]), mats.flat);
    const edgeMat = normalOutlineMaterial(0.003);
    edgeMat.uniforms.color.value.set('#8f8c88');
    const edge = new THREE.Mesh(geo, edgeMat);
    edge.renderOrder = -1;
    whiskers.add(markOutline(edge));
    head.add(whiskers);
  }

  // ears: low-poly pyramids leaning outwards; silver outside, pink inside, flattened front-to-back
  // like a real ear, with a tuft of cream fur in the bottom lying on the pink. The tuft is a flat
  // three-pointed patch folded along the ridge of the pink inner ear and lying just proud of its
  // two front faces, so it never leaves the ear. (ear space: the pink cone sits at y - 0.06,
  // z + 0.1 and is 0.4 deep)
  const earTuftGeo = (() => {
    const onPink = (x, yc) => [x, yc - 0.06, 0.1 + 0.4 * (0.16 * (0.15 - yc) / 0.3 - 0.577 * Math.abs(x)) + 0.004];
    const c0 = onPink(0, -0.1);
    const cp = onPink(0, 0.045);
    const v = [];
    [-1, 1].forEach((sx) => {
      const o = onPink(0.085 * sx, -0.1);
      const peak = onPink(0.042 * sx, 0.022);
      const dip = onPink(0.02 * sx, 0.012);
      // (wound to face forward on both halves)
      [[c0, o, peak], [c0, peak, dip], [c0, dip, cp]].forEach((t) => (sx > 0 ? t : [t[0], t[2], t[1]]).forEach((p) => v.push(...p)));
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    geo.setIndex(Array.from({ length: v.length / 3 }, (_, i) => i));
    return geo;
  })();
  const earOuterGeo = part(new THREE.ConeGeometry(0.25, 0.44, 6), { scale: [1, 1, 0.6] });
  // one mesh per ear: outer, inner and tuft. The tuft comes last, so it can be left undrawn,
  // and drawn in or out (see setEarTufts below).
  const earTuftCount = earTuftGeo.index.count;
  const earTuftAt = earTuftGeo.attributes.position.array.slice();
  const earGeo = merge([
    part(earOuterGeo, { color: P.silver }),
    part(new THREE.ConeGeometry(0.16, 0.3, 6), { at: [0, -0.06, 0.1], scale: [1, 1, 0.4], color: P.earPink }),
    part(earTuftGeo, { color: '#ebdbd2' }),
  ]);
  earTuftGeo.dispose();
  const earHullGeo = part(new THREE.ConeGeometry(0.25, 0.44, 6, 1, true), { scale: [1, 1, 0.6] });
  earOuterGeo.dispose();
  const earLine = normalOutlineMaterial(0, 0.5);
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    // set wide on the head, tilted outwards
    ear.position.set(0.34 * side, 0.44, -0.03);
    ear.rotation.set(-0.08, 0, -0.42 * side);
    const shape = new THREE.Mesh(earGeo, mats.tint);
    shape.castShadow = true;
    // (the outline is the outer shape's sides alone, 3% bigger: a hairline, as the ears have
    // always had and as in the picture James approved. It is set back from the eye, so it only
    // shows where the ear stands clear of the head: seen from above, indoors, the far edges of
    // each ear lie over the head, grey on grey, and their hairlines read as stray dark lines
    // beside the ears; James 2026-12-05 建模.)
    const hull = new THREE.Mesh(earHullGeo, earLine);
    hull.scale.set(1.03, 1.03, 1 + 0.03 / 0.6);
    hull.renderOrder = -1;
    ear.add(shape, markOutline(hull));
    head.add(ear);
    ears.push({ ear, side });
  });
  // (wardrobe.js hangs what is worn on the body, not the head, on the rig's anchors: on her
  // back, round her neck, and hanging from the front of the collar)
  head.userData.back = rig.back;
  head.userData.neck = rig.neck;
  head.userData.hang = rig.hang;
  // hats go on this: it lifts them off as the scooter helmet comes down and puts them back after
  const hatMount = new THREE.Group();
  head.add(hatMount);
  head.userData.hat = hatMount;
  // (wardrobe.js takes the tufts away under a hat that covers the ears: they would poke through
  // it. They draw back into the ear and come out again; they never just vanish.)
  let tuftsWanted = true;
  let tuftsShown = 1;
  head.userData.setEarTufts = (on) => { tuftsWanted = on; };
  function drawTufts(k) {
    const at = earGeo.attributes.position;
    const from = (at.count - earTuftAt.length / 3) * 3;
    // (towards the tuft's own root, its first point, at the bottom of the ear)
    for (let i = 0; i < earTuftAt.length; i++) at.array[from + i] = earTuftAt[i % 3] + (earTuftAt[i] - earTuftAt[i % 3]) * k;
    at.needsUpdate = true;
    earGeo.setDrawRange(0, k > 0 ? Infinity : earGeo.index.count - earTuftCount);
  }

  // the scooter helmet (James 2026-12-04): white, open-face, with the ears poking out through two
  // holes on top so they still blow about in the wind. Only on while riding the scooter, so it
  // is only built the first time it is put on, as one mesh and its outline.
  const helmet = new THREE.Group();
  helmet.visible = false;
  head.add(helmet);
  let helmetOn = false;
  let helmetShown = 0; // 0 .. 1: first the hat comes off (HAT_OFF of the way), then the helmet goes on
  let helmetDrawn = 0; // (the value the hat and helmet were last placed for)
  const HAT_OFF = 0.35;
  const CROWN = 0.45; // the top of her head
  function buildHelmet() {
    const WHITE = '#f7f6f2';
    const shellGeo = new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const shellAt = { at: [0, 0.05, -0.03], scale: [0.62, 0.55, 0.56], rot: [-0.18, 0, 0] };
    const shape = new THREE.Mesh(merge([
      part(shellGeo, { ...shellAt, color: WHITE }),
      // the rim and a short peak over the eyes
      part(new THREE.TorusGeometry(1, 0.05, 6, 28), { at: [0, 0.06, -0.03], scale: [0.61, 0.55, 1], rot: [Math.PI / 2 - 0.18, 0, 0], color: '#d9d7d0' }),
      part(new THREE.SphereGeometry(1, 16, 6, -0.9, 1.8, Math.PI * 0.45, Math.PI * 0.1), { at: [0, 0.16, 0.02], scale: [0.66, 0.4, 0.66], color: WHITE }),
      // the ear holes: dark rings round each ear's base
      ...[-1, 1].map((side) => part(new THREE.TorusGeometry(0.17, 0.035, 6, 16), { at: [0.32 * side, 0.4, -0.04], rot: [Math.PI / 2 - 0.1, 0, -0.42 * side], color: '#5c5c5c' })),
      // a little stripe and the chin strap
      part(new THREE.SphereGeometry(1, 16, 8, -0.15, 0.3, 0, Math.PI * 0.5), { at: [0, 0.05, -0.03], scale: [0.63, 0.56, 0.57], rot: [-0.18, 0, 0], color: '#9cc3de' }),
      ...[-1, 1].map((side) => part(new THREE.BoxGeometry(0.03, 0.42, 0.05), { at: [0.5 * side, -0.16, 0.0], rot: [0, 0, side * 0.25], color: '#3a3a3a' })),
    ]), mats.tint);
    shape.castShadow = true;
    // (the shell's outline, 0.03 all round)
    const hull = new THREE.Mesh(part(shellGeo.scale(1 + 0.03 / 0.62, 1 + 0.03 / 0.55, 1 + 0.03 / 0.56), shellAt), outlineMat);
    hull.renderOrder = -1;
    hull.visible = outlinesOn;
    helmet.add(shape, markOutline(hull));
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
  let outlinesOn = true;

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

    // getting on the scooter: whatever hat she has on shrinks away off the top of her head, then
    // the helmet grows from a small cap on her crown down over her head; getting off is the same
    // backwards. Nothing appears or disappears at full size (James 2026-12-05 建模: the hat used
    // to be back at once, with the helmet still lifting off through it). With no hat on there is
    // no waiting for one.
    if (!hatMount.children.length) helmetShown = helmetOn ? Math.max(helmetShown, HAT_OFF) : helmetShown > HAT_OFF ? helmetShown : 0;
    if (helmetShown !== (helmetOn ? 1 : 0)) helmetShown = Math.min(Math.max(helmetShown + (helmetOn ? dt : -dt) / 0.4, 0), 1);
    if (helmetShown !== helmetDrawn) {
      helmetDrawn = helmetShown;
      const ease = (v) => { const c = Math.min(Math.max(v, 0), 1); return c * c * (3 - 2 * c); };
      // (both shrink towards the crown of the head, not into the middle of it)
      const off = ease(helmetShown / HAT_OFF);
      hatMount.visible = off < 1;
      hatMount.scale.setScalar(Math.max(1 - off, 1e-3));
      hatMount.position.set(0, off * (CROWN + 0.12), 0);
      const k = ease((helmetShown - HAT_OFF) / (1 - HAT_OFF));
      helmet.visible = k > 0;
      helmet.scale.setScalar(Math.max(k, 1e-3));
      helmet.position.set(0, (1 - k) * (CROWN + 0.06), 0);
    }
    // ear tufts: out unless a hat that covers the ears is on (and not put away for the helmet)
    const tufts = tuftsWanted || !hatMount.visible ? 1 : 0;
    if (tuftsShown !== tufts) {
      tuftsShown = Math.min(Math.max(tuftsShown + (tufts ? dt : -dt) / 0.18, 0), 1);
      drawTufts(tuftsShown * tuftsShown * (3 - 2 * tuftsShown));
    }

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

    // what she has on that moves (wardrobe.js: things ease on and off, the cape lies on her back
    // and lifts with the wind of riding or of her own running)
    if (head.userData.tick) head.userData.tick(t, dt, Math.max(windShown, Math.min(rig.groundSpeed() / 10, 1)));
  }

  function setMood(name) {
    if (!MOODS[name] || name === mood) return;
    mood = name;
    cycleT = 0;
  }

  function setOutline(on) {
    outlinesOn = on;
    // (every hull under her: body, legs, tail, head, helmet and whatever she has on)
    cat.traverse((o) => { if (o.userData.outline) o.visible = on; });
  }
  function setHelmet(on) {
    if (on && !helmet.children.length) buildHelmet();
    helmetOn = on;
  }

  return {
    object: cat, head, update, setOutline, setMood, moods: Object.keys(MOODS),
    setAction: rig.setAction, getAction: rig.getAction, groundSpeed: rig.groundSpeed,
    setMove: rig.setMove, setAir: rig.setAir, setReach: rig.setReach, setFoot: rig.setFoot, setWind: (w) => { wind = w; }, setHelmet, actions: ACTIONS, getMood: () => mood,
  };
}
