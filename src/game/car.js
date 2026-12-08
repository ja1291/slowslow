import * as THREE from 'three';
import { toon, withOutline } from '../parts.js';
import { pushCircle as pushOutOf } from './collide.js';

// 林慢慢's car: an original low, smooth fastback EV (pearl white, one-piece glass canopy, light
// bars front and back). Not a copy of any real model: no badges, no brand shapes.
// Toy scale, matching the world: ~11.5 long, ~4.8 wide, roof ~3.9. Local +z is the front.
//
// Driving is arcade and direction-based, like walking: push the stick the way you want to go
// (screen directions, the camera never turns) and the car steers toward it. Pull the other way
// while slow and it reverses. Two circles (front, rear) collide with the world boxes.

export function profile(points) {
  const s = new THREE.Shape();
  s.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else s.lineTo(p[0], p[1]);
  }
  return s;
}

// bend the slab into a car: round the corners in plan, pull the sides in toward the top
export function shapeUp(g, { taper, tumbleFrom, tumble, halfL = 5.8 }) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const y = p.getY(i);
    const u = Math.min(1, Math.abs(z) / halfL);
    let k = 1 - taper * Math.pow(u, 3);              // narrower nose and tail
    k *= Math.sqrt(Math.max(0, 1 - Math.pow(u, 10))) * 0.25 + 0.75; // round the plan corners
    if (y > tumbleFrom) k *= 1 - tumble * Math.min(1, (y - tumbleFrom) / 1.4);
    p.setX(i, p.getX(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

export function extrudeSide(shape, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8,
    bevelSegments: 4, curveSegments: 10,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // profile x (length) -> world +z (front)
  g.computeVertexNormals();
  return g;
}

// 林慢慢's car (James 2026-12-03, 12-04): an original little retro two-door hatchback. Short and
// tall, rounded corners, wheels pushed out to the corners, round headlamps, a contrasting solid
// roof over a wrap-around glasshouse. Not modelled on any real car: no brand shapes, badges or
// names. Inside: a seat, a dash and a steering wheel the cat really holds (userData.grips).
export function buildHatch(body, group, color = '#a9cbb8') {
  const paint = toon(color);
  group.userData.paint = paint; // the body colour, changeable from the menu
  const dark = toon('#2a2b2f');
  const grey = toon('#9a9ea3');
  const roofMat = toon('#f1efe8');
  const chrome = toon('#d9dcdf');
  // body side profile (front +x), with wheel arches
  const shape = profile([
    [-4.1, 0.7],
    [-3.95, 0.7],
    [-3.95, 1.95, -2.85, 1.95],    // rear arch
    [-1.75, 1.95, -1.75, 0.7],
    [1.75, 0.7],
    [1.75, 1.95, 2.85, 1.95],      // front arch
    [3.95, 1.95, 3.95, 0.7],
    [4.15, 0.7],
    [4.5, 0.75, 4.5, 1.2],         // chin
    [4.48, 2.15, 4.2, 2.3],        // upright, rounded nose
    [3.2, 2.5, 2.3, 2.55],         // short hood
    [-3.7, 2.6],                   // flat belt line
    [-4.25, 2.6, -4.3, 2.2],       // near-vertical tail
    [-4.35, 1.2, -4.25, 0.8],
    [-4.2, 0.7, -4.1, 0.7],
  ]);
  const W = 4.6;
  const shell = new THREE.Mesh(shapeUp(extrudeSide(shape, W, 0.32), { taper: 0.08, tumbleFrom: 2.0, tumble: 0.08, halfL: 4.6 }), paint);
  shell.castShadow = true;
  shell.receiveShadow = true;
  withOutline(shell, 0.06);
  body.add(shell);
  // dark trim round the wheel arches
  for (const z of [2.85, -2.85]) {
    for (const sd of [-1, 1]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.12, 6, 16, Math.PI), dark);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(sd * (W / 2 - 0.08), 0.85, z);
      body.add(arch);
    }
  }
  // glasshouse: tinted glass all round (you see the cat through the side windows)
  const cabin = profile([
    [2.3, 2.5],
    [1.95, 3.55, 1.2, 3.85],       // fairly upright windscreen
    [-3.5, 3.9],                   // long flat roof
    [-3.95, 3.85, -4.05, 2.6],     // steep back window
    [2.3, 2.5],
  ]);
  const glass = new THREE.Mesh(
    shapeUp(extrudeSide(cabin, W - 0.55, 0.28), { taper: 0.06, tumbleFrom: 2.6, tumble: 0.1, halfL: 4.6 }),
    new THREE.MeshLambertMaterial({ color: '#33424f', transparent: true, opacity: 0.42, depthWrite: false }),
  );
  glass.renderOrder = 2;
  body.add(glass);
  // a solid roof in a contrasting colour, a little wider than the glass, rounded at the edges
  const roofShape = profile([
    [1.25, 4.04], [1.32, 4.22, 1.05, 4.26], [-3.75, 4.28], [-4.08, 4.26, -4.08, 4.06], [1.25, 4.04],
  ]);
  const roof = new THREE.Mesh(shapeUp(extrudeSide(roofShape, 3.8, 0.08), { taper: 0.06, tumbleFrom: 9, tumble: 0, halfL: 4.6 }), roofMat);
  roof.castShadow = true;
  withOutline(roof, 0.05);
  body.add(roof);
  // body-coloured pillars frame the glass
  const pillar = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    for (const sd of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, len, 0.32), paint);
      m.position.set(sd * (W / 2 - 0.45), (y0 + y1) / 2, (x0 + x1) / 2);
      m.rotation.x = Math.atan2(x1 - x0, y1 - y0);
      body.add(m);
    }
  };
  pillar(2.25, 2.55, 1.2, 4.1); // A
  pillar(-0.9, 2.6, -0.9, 4.1);  // B
  pillar(-3.95, 2.65, -3.8, 4.1); // C
  // inside: seat, dash, steering wheel (only the driver's side matters)
  const SX = 0.75;
  const seatMat = toon('#4a4440');
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), seatMat);
  cushion.position.set(SX, 1.5, -0.75);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, 0.35), seatMat);
  back.position.set(SX, 2.45, -1.6);
  back.rotation.x = -0.12;
  const dash = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 0.45, 0.8), dark);
  dash.position.set(0, 2.35, 1.85);
  body.add(cushion, back, dash);
  const wheelMount = new THREE.Group(); // tilted to face the driver
  wheelMount.position.set(SX, 2.6, 0.25);
  wheelMount.rotation.x = 0.45; // (its face up toward the driver's eyes, the column down into the dash)
  body.add(wheelMount);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 8), dark);
  column.rotation.x = Math.PI / 2;
  column.position.z = 0.75;
  wheelMount.add(column);
  const wheel = new THREE.Group(); // turns with the steering
  wheelMount.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 20), dark));
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.04), dark);
  spoke.position.y = -0.03;
  wheel.add(spoke, new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10).rotateX(Math.PI / 2), chrome));
  const grips = [-1, 1].map((sd) => {
    // ten-to-two, on top of the rim on the driver's side
    const g = new THREE.Object3D();
    g.position.set(sd * 0.26, 0.15, -0.07);
    wheel.add(g);
    return g;
  });
  group.userData.steeringWheel = wheel;
  group.userData.grips = grips;
  // bumpers, a simple grille, round headlamps, mirrors
  for (const z of [4.62, -4.47]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.42, 0.3), grey);
    b.position.set(0, 0.95, z);
    body.add(b);
  }
  const grille = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.1, 4, 10), dark);
  grille.rotation.z = Math.PI / 2;
  grille.scale.z = 0.4;
  grille.position.set(0, 1.55, 4.52);
  body.add(grille);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff7dc' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#d8352f' });
  for (const sd of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 20).rotateX(Math.PI / 2), chrome);
    ring.position.set(sd * 1.42, 1.98, 4.38);
    ring.rotation.y = sd * 0.18;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.16, 20).rotateX(Math.PI / 2), lampMat);
    lamp.position.set(sd * 1.43, 1.98, 4.43);
    lamp.rotation.y = sd * 0.18;
    body.add(ring, lamp);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 8), tailMat);
    tail.position.set(sd * 1.75, 1.95, -4.38);
    body.add(tail);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.5), paint);
    mirror.position.set(sd * (W / 2 + 0.12), 2.75, 1.9);
    body.add(mirror);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.6), dark);
    handle.position.set(sd * (W / 2 + 0.02), 2.3, -0.5);
    body.add(handle);
  }
  // everything but the seat, dash and steering wheel is the hatchback's own body: a model with a
  // body of its own (the 拉力跑車, James 2026-12-06) hides these (vehicles.js carKit)
  for (const c of body.children) if (![cushion, back, dash, wheelMount].includes(c)) c.userData.hatch = true;
  // wheels at the corners
  const wheels = [];
  const tyreGeo = new THREE.CylinderGeometry(0.88, 0.88, 0.7, 18).rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.72, 6).rotateZ(Math.PI / 2);
  for (const [x, z] of [[-1, 2.85], [1, 2.85], [-1, -2.85], [1, -2.85]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x * (W / 2 - 0.42), 0.88, z);
    const spin = new THREE.Group();
    const t = new THREE.Mesh(tyreGeo, dark);
    t.castShadow = true;
    spin.add(t, new THREE.Mesh(rimGeo, toon('#d9dcdf')));
    pivot.add(spin);
    group.add(pivot);
    wheels.push({ pivot, spin, front: z > 0 });
  }
  return wheels;
}

// handling and size for the hatchback (shorter than the old car, so a touch nimbler)
export const HATCH = {
  name: 'car', L: 9.0, W: 4.6, maxSpeed: 52, // top speed +30% (James 2026-12-06, was 40)
  steer: 2.7, circleR: 2.25, circleOff: 2.4, hood: 2.6,
  seat: new THREE.Vector3(0.75, 1.75, -0.6), pose: 'ride', build: (b, g) => buildHatch(b, g),
};

export function createCar(world, scene, opts = {}) {
  // a vehicle: the car by default; opts override size, handling, model and parking spot
  const L = opts.L ?? 11;
  const W = opts.W ?? 4.8;
  let MAX_SPEED = opts.maxSpeed ?? 40;
  const REVERSE_SPEED = opts.reverse ?? 8;
  let ACCEL = opts.accel ?? 16;
  const BRAKE = opts.brake ?? 26;
  const DRAG = opts.drag ?? 3;
  let STEER = opts.steer ?? 2.4;
  const BASE = { max: MAX_SPEED, accel: ACCEL, steer: STEER };
  let kitGroup = null;
  const CIRCLE_R = opts.circleR ?? 2.35;
  const CIRCLE_OFF = opts.circleOff ?? 3.1;
  const SEAT = opts.seat ?? new THREE.Vector3(0.8, 2.5, -0.6);
  const HOOD = opts.hood ?? 2.6;
  const group = new THREE.Group();
  group.rotation.order = 'YXZ'; // (heading, then the nose up or down on a ramp)
  const body = new THREE.Group(); // tilts a little when accelerating / turning
  group.add(body);

  let wheels;
  if (opts.build) {
    wheels = opts.build(body, group);
  } else {
    // ---- body: one smooth side profile, x along the length (front +x), y up ----
    const bodyShape = profile([
      [-5.0, 0.75],
      [-4.8, 0.75],
      [-4.8, 2.0, -3.5, 2.0],         // rear wheel arch
      [-2.2, 2.0, -2.2, 0.75],
      [2.2, 0.75],
      [2.2, 2.0, 3.5, 2.0],           // front wheel arch
      [4.8, 2.0, 4.8, 0.75],
      [5.1, 0.75],
      [5.5, 0.8, 5.5, 1.3],           // chin
      [5.45, 1.9, 4.7, 2.05],         // rounded nose, no grille
      [3.2, 2.3, 1.6, 2.45],          // long low hood up to the cowl
      [-3.9, 2.55],                   // shoulder line
      [-5.05, 2.55, -5.3, 2.3],       // short ducktail
      [-5.55, 1.9, -5.45, 1.3],
      [-5.4, 0.75, -5.0, 0.75],
    ]);
    const bodyMesh = new THREE.Mesh(shapeUp(extrudeSide(bodyShape, W, 0.3), { taper: 0.16, tumbleFrom: 1.9, tumble: 0.14 }), toon('#f3f2ee'));
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    withOutline(bodyMesh, 0.06);
    body.add(bodyMesh);

    // ---- greenhouse: one glass canopy from the windshield over the roof to the tail ----
    const glassShape = profile([
      [1.9, 2.3],
      [0.3, 3.45, -1.0, 3.62],        // windshield rounding into the roof
      [-3.2, 3.58, -4.7, 2.5],        // long fastback slope
      [-4.4, 2.35],
      [1.9, 2.3],
    ]);
    const glassMat = new THREE.MeshLambertMaterial({ color: '#3a4d5e', transparent: true, opacity: 0.38, depthWrite: false });
    const glass = new THREE.Mesh(shapeUp(extrudeSide(glassShape, W - 0.7, 0.3), { taper: 0.2, tumbleFrom: 2.3, tumble: 0.22 }), glassMat);
    glass.renderOrder = 2;
    body.add(glass);
    // thin black frame where glass meets body, and a dark lower skirt
    const black = toon('#2a2b2f');
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.12, 6.4), black);
    frame.position.set(0, 2.4, -1.25);
    body.add(frame);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.05, 0.22, 3.6), black);
    skirt.position.set(0, 0.62, 0);
    body.add(skirt);

    // ---- light bars, handles, mirrors ----
    const lampF = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: '#fdfcf2' }));
    lampF.position.set(0, 1.8, 5.72);
    body.add(lampF);
    const lampR = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: '#d8352f' }));
    lampR.position.set(0, 2.15, -5.68);
    body.add(lampR);
    for (const s of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.55), toon('#f3f2ee'));
      mirror.position.set(s * (W / 2 + 0.15), 2.55, 1.7);
      body.add(mirror);
      for (const z of [0.6, -1.6]) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.7), black);
        handle.position.set(s * (W / 2 + 0.03), 2.1, z);
        body.add(handle);
      }
    }

    // ---- wheels: dark tyres, turbine-ish aero rims ----
    wheels = [];
    const tyreGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.7, 18).rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.72, 8).rotateZ(Math.PI / 2);
    const tyre = toon('#24252a');
    const rim = toon('#9ea3a8');
    for (const [x, z] of [[-1, 3.5], [1, 3.5], [-1, -3.5], [1, -3.5]]) {
      const pivot = new THREE.Group();
      pivot.position.set(x * (W / 2 - 0.45), 0.9, z);
      const spin = new THREE.Group();
      const t = new THREE.Mesh(tyreGeo, tyre);
      t.castShadow = true;
      spin.add(t, new THREE.Mesh(rimGeo, rim));
      pivot.add(spin);
      group.add(pivot);
      wheels.push({ pivot, spin, front: z > 0 });
    }

  }
  const spot = opts.spot ?? world.carSpot;
  group.position.copy(spot.pos);
  let heading = spot.heading;
  group.rotation.y = heading;
  scene.add(group);

  // the parked car is a solid the cat can bump into and hop onto (hood height)
  const collider = { min: new THREE.Vector3(), max: new THREE.Vector3(), enabled: true, name: opts.name ?? 'car', poly: [[0, 0], [0, 0], [0, 0], [0, 0]] };
  let registered = null;
  function syncCollider() {
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    const hl = L / 2 - 0.3;
    const hw = W / 2;
    const p = group.position;
    const corner = (a, b) => [p.x + s * a + c * b, p.z + c * a - s * b];
    collider.poly = [corner(hl, hw), corner(hl, -hw), corner(-hl, -hw), corner(-hl, hw)];
    collider.min.set(Math.min(...collider.poly.map((q) => q[0])), p.y, Math.min(...collider.poly.map((q) => q[1])));
    collider.max.set(Math.max(...collider.poly.map((q) => q[0])), p.y + HOOD, Math.max(...collider.poly.map((q) => q[1])));
    if (registered) world.solids.remove(collider, ...registered);
    registered = [collider.min.x, collider.min.z, collider.max.x, collider.max.z];
    world.solids.add(collider, ...registered);
  }
  function unregister() {
    if (registered) world.solids.remove(collider, ...registered);
    registered = null;
  }
  syncCollider();

  let speed = 0;
  let steerVis = 0;
  let standK = 1;
  let driving = false;
  let pitch = 0;
  let roll = 0;
  const fwd = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  // 上快速道路 (James 2026-12-06): up a slip road onto a viaduct and along it. y = the height the
  // car runs at (0 on the street). On a deck it follows the deck's top and its parapets hold it in;
  // on the street it gets onto a deck only at the foot of a ramp (and can't drive into a ramp's
  // low side).
  let deckRoad = null; // (the deck it is on: kept to where two overlap)
  let hereRoad = null;
  function levelAt(x, z, fx, fz) {
    const y = group.position.y;
    const edge = -Math.min(0.7, W / 4);
    if (y > 0.3) {
      if (!world.deckAt) return 0;
      const front = world.deckAt(fx, fz, y, 4, edge, deckRoad); // (ahead on a ramp it is higher or lower)
      const here = world.deckAt(x, z, y, 1.8, edge, deckRoad);
      if (here && front) { hereRoad = here.r; return here.h; }
      if (y < 0.8 && !world.deckAt(fx, fz, y, 1.8, 1)) return 0; // off the foot of the ramp
      return null; // the parapet
    }
    if (!world.deckAt || api.streetOnly) return 0; // (self-driving keeps to the streets, as before)
    const foot = world.deckAt(x, z, 0, 0.8, edge);
    if (foot && foot.h < 0.8) return foot.h;
    const side = world.deckAt(fx, fz, 2.5, 2.2, 0.5);
    if (side && side.h > 0.8 && side.h < 4.6) return null; // (a ramp's low side: no driving in under it)
    return 0;
  }
  const probe = { x: 0, z: 0 };
  let bumped = null;
  const hooks = { onBump: null };
  function pushCircle(cx, cz) {
    // the push needed to get one of the car's circles out of the world (walls, buildings,
    // other vehicles) and out of the river
    probe.x = cx;
    probe.z = cz;
    for (const c of world.near(cx, cz, CIRCLE_R + 1)) {
      const gy = group.position.y;
      if (!c.enabled || c === collider || c.max.y < gy + 1 || c.min.y > gy + 2) continue;
      // on self-driving, traffic and people never hold the car up
      if (api.ghostTraffic && (c.type || c.ped)) continue;
      // (up on a ramp or viaduct, the street's traffic and people are below, whatever their height)
      if (gy > 0.3 && (c.type || c.ped || c.person) && !(c.min.y > gy - 1)) continue;
      if (pushOutOf(probe, CIRCLE_R, c)) { if (c.mesh && c.type && driving) bumped = c; }
    }
    return [probe.x - cx, probe.z - cz];
  }

  function update(dt, input) {
    let throttle = 0;
    let desired = heading;
    if (driving) {
      const mag = Math.min(1, Math.hypot(input.x, input.y));
      if (mag > 0.15) {
        const want = Math.atan2(input.x, -input.y);
        const diff = angleDiff(want, heading);
        if (Math.abs(diff) > 2.2 && speed < 2.5) {
          // stick points behind us: back up, steering the tail toward the stick
          throttle = -mag;
          desired = want + Math.PI;
        } else {
          throttle = mag * Math.max(0.25, Math.cos(Math.min(Math.abs(diff), 1.4)));
          desired = want;
        }
      }
    }
    // speed
    const target = (throttle >= 0 ? throttle * MAX_SPEED * (api.boost || 1) : throttle * REVERSE_SPEED) * (api.fuelMul ?? 1) * (throttle > 0 ? api.express ?? 1 : 1); // empty tank: a crawl; the commute's expressway: faster
    // (self-driving: asked to go slower than it is going, it brakes properly instead of just
    // lifting off; James 2026-12-08「不要撞到車才停…前方有車就自動提前閃避」)
    const braking = (Math.sign(target) !== Math.sign(speed) && Math.abs(speed) > 0.3) || (api.assist && speed > 0.3 && target < speed - 1);
    const rate = throttle === 0 ? DRAG : braking ? BRAKE / MAX_SPEED * 4 : ACCEL / MAX_SPEED * 3;
    speed += (target - speed) * (1 - Math.exp(-dt * rate));
    if (Math.abs(speed) < 0.05 && throttle === 0) speed = 0;
    // steering: only when rolling, sharper at low speed, calmer at high speed
    const roll01 = Math.min(1, Math.abs(speed) / 4);
    const steerRate = STEER * roll01 * (1 - 0.35 * Math.min(1, Math.abs(speed) / MAX_SPEED));
    const d = angleDiff(desired, heading);
    const turn = Math.max(-steerRate * dt, Math.min(steerRate * dt, d));
    heading += turn;
    steerVis += (Math.max(-0.5, Math.min(0.5, d)) - steerVis) * (1 - Math.exp(-dt * 8));

    // move, then resolve collisions with both circles
    fwd.set(Math.sin(heading), 0, Math.cos(heading));
    const ox = group.position.x;
    const oz = group.position.z;
    let hit = false;
    // fast cars (the 拉力跑車 at 105, James 2026-12-06) move in steps of at most ~1.2 a frame so a
    // slow frame can't carry them through a thin wall or a parked car
    const steps = Math.min(8, Math.max(1, Math.ceil(Math.abs(speed * dt) / 1.2)));
    for (let st = 0; st < steps; st++) {
      const sx = group.position.x;
      const sz = group.position.z;
      group.position.addScaledVector(fwd, (speed * dt) / steps);
      // on a viaduct or onto one: follow its top, the parapets hold the car in (scraping along them)
      {
        const dir = speed >= 0 ? 1 : -1;
        const ahead = (x, z) => levelAt(x, z, x + fwd.x * dir * (CIRCLE_OFF + 1), z + fwd.z * dir * (CIRCLE_OFF + 1));
        let ly = ahead(group.position.x, group.position.z);
        if (ly === null && group.position.y > 0.3) {
          // into the parapet: slide along the deck instead of stopping dead, turning in line with it
          const d = world.deckAt(sx, sz, group.position.y, 1.8);
          if (d) {
            const along = (group.position.x - sx) * d.ux + (group.position.z - sz) * d.uz;
            const sg = Math.sign(along || 1);
            const nx = sx + d.ux * along;
            const nz = sz + d.uz * along;
            const lv = levelAt(nx, nz, nx + d.ux * sg * (CIRCLE_OFF + 1), nz + d.uz * sg * (CIRCLE_OFF + 1));
            if (lv !== null) {
              group.position.x = nx;
              group.position.z = nz;
              ly = lv;
              hit = true;
              const tan = Math.atan2(d.ux * sg * dir, d.uz * sg * dir);
              heading += Math.max(-0.12, Math.min(0.12, angleDiff(tan, heading)));
              fwd.set(Math.sin(heading), 0, Math.cos(heading));
            }
          }
        }
        if (ly === null) {
          group.position.x = st ? sx : ox;
          group.position.z = st ? sz : oz;
          speed *= -0.2;
          break;
        }
        group.position.y = ly;
        deckRoad = ly > 0.3 ? hereRoad : null;
      }
      // no driving into the river (bridges are roads, so they're fine; nor from up on a viaduct)
      if (group.position.y < 0.3 && world.blocked(group.position.x + fwd.x * 4, group.position.z + fwd.z * 4)) {
        group.position.x = st ? sx : ox;
        group.position.z = st ? sz : oz;
        speed *= -0.2;
        break;
      }
      // a parked vehicle stays put (James 2026-12-04: the scooter "drove off by itself": passing
      // traffic and people brushing it pushed it along the road a little every frame)
      if (driving || Math.abs(speed) > 0.05) for (let k = 0; k < 2; k++) {
        for (const off of [CIRCLE_OFF, -CIRCLE_OFF]) {
          const [px, pz] = pushCircle(group.position.x + fwd.x * off, group.position.z + fwd.z * off);
          if (px || pz) {
            group.position.x += px;
            group.position.z += pz;
            if (px * px + pz * pz > 1e-4) hit = true;
          }
        }
      }
      if (bumped) break;
    }
    if (bumped) {
      // ran into someone else's car or scooter
      if (Math.abs(speed) > 3) hooks.onBump?.(bumped, Math.abs(speed));
      speed *= 0.3;
      bumped = null;
    }
    if (hit) speed *= Math.pow(0.02, dt); // scrape along walls, lose speed

    group.rotation.y = heading;
    // nose up going up a ramp, down coming down
    {
      const d = group.position.y > 0.3 && world.deckAt ? world.deckAt(group.position.x, group.position.z, group.position.y, 1.8, 1, deckRoad) : null;
      const want = d ? -Math.atan(d.slope * (fwd.x * d.ux + fwd.z * d.uz)) : 0;
      group.rotation.x += (want - group.rotation.x) * (1 - Math.exp(-dt * 10));
    }
    // body motion: nose dips when braking, leans out in turns
    const accel = throttle * Math.sign(speed || 1);
    pitch += ((driving ? -accel * 0.02 : 0) - pitch) * (1 - Math.exp(-dt * 4));
    roll += (-turn / Math.max(dt, 1e-4) * Math.abs(speed) * 0.0025 - roll) * (1 - Math.exp(-dt * 5));
    const lean = opts.lean ?? 0.05;
    let tiltZ = Math.max(-lean, Math.min(lean, roll * (opts.leanMul ?? 1)));
    const st = group.userData.stand;
    if (st) {
      // stopped: the side stand comes down and the scooter rests on it, leaning a little left
      standK += ((Math.abs(speed) < 0.6 ? 1 : 0) - standK) * (1 - Math.exp(-dt * 6));
      st.rotation.set(1.4 * (1 - standK), 0, 0.55 * standK);
      tiltZ = tiltZ * (1 - standK) - 0.11 * standK;
    }
    body.rotation.set(pitch, 0, tiltZ);
    for (const w of wheels) {
      w.spin.rotation.x += (speed * dt) / 0.9;
      if (w.front) w.pivot.rotation.y = steerVis * 0.9;
    }
    if (group.userData.bars) group.userData.bars.rotation.y = steerVis * 0.45;
    if (group.userData.steeringWheel) group.userData.steeringWheel.rotation.z = -steerVis * 1.6;
  }

  const api = {
    object: group,
    update,
    hooks,
    ghostTraffic: false,
    boost: 1, // top speed multiplier (self-driving on an empty road)
    name: opts.name ?? 'car',
    setColor(c) { group.userData.paint?.color.set(c); },
    pose: opts.pose ?? 'loaf',
    get maxSpeed() { return MAX_SPEED; },
    // a different model (James 2026-12-04, the 車行): same body, its own kit and tuning
    setModel(m, kitFn) {
      MAX_SPEED = BASE.max * (m.speed || 1);
      ACCEL = BASE.accel * (m.accel || 1);
      STEER = BASE.steer * (m.steer || 1);
      if (kitGroup) { body.remove(kitGroup); kitGroup.traverse((o) => o.geometry?.dispose()); }
      kitGroup = new THREE.Group();
      body.add(kitGroup);
      kitFn?.(kitGroup, m.kit, group.userData.paint);
      api.model = m.id;
    },
    halfL: L / 2,
    halfW: W / 2,
    get driving() { return driving; },
    get speed() { return speed; },
    get heading() { return heading; },
    enter() {
      driving = true;
      unregister();
    },
    // driving itself with nobody in it (called over by the cat): on, then parked again
    remote(on) {
      if (on) { driving = true; unregister(); return; }
      driving = false;
      speed = 0;
      syncCollider();
    },
    get y() { return group.position.y; },
    place(x, z, h, y = 0) {
      // (y: up on a viaduct, only where there still is one)
      const d = y > 0.3 && world.deckAt ? world.deckAt(x, z, y, 3) : null;
      group.position.set(x, d ? d.h : 0, z);
      group.rotation.x = 0;
      heading = h;
      group.rotation.y = h;
      syncCollider();
    },
    // place the cat beside the car (driver side first) and park
    exit(isFree) {
      const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
      fwd.set(Math.sin(heading), 0, Math.cos(heading));
      const tries = [right.clone().multiplyScalar(W / 2 + 1.4), right.clone().multiplyScalar(-(W / 2 + 1.4)),
        fwd.clone().multiplyScalar(-(L / 2 + 1.4)), fwd.clone().multiplyScalar(L / 2 + 1.4)];
      driving = false;
      speed = 0;
      syncCollider();
      for (const t of tries) {
        tmp.copy(group.position).add(t);
        if (isFree(tmp)) return tmp.clone();
      }
      return group.position.y > 0.3 ? group.position.clone().addScaledVector(fwd, -(L / 2 + 1.4)) : group.position.clone().add(tries[0]);
    },
    // the seat moves with the body's tilt (a scooter leans into turns, the rider with it)
    seat(out) {
      return out.copy(SEAT).applyEuler(body.rotation).add(body.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, heading).add(group.position);
    },
    tilt: () => [body.rotation.x, body.rotation.z],
    get stand() { return standK; },
    near(p, r = 4) {
      // distance from the car's outline, not its centre, so any side of the car works
      tmp.copy(p).sub(group.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -heading);
      const dx = Math.max(0, Math.abs(tmp.x) - W / 2);
      const dz = Math.max(0, Math.abs(tmp.z) - L / 2);
      return Math.hypot(dx, dz) < r && p.y < group.position.y + 2.5 && p.y > group.position.y - 1.5;
    },
  };
  return api;
}

function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
