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

function profile(points) {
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
function shapeUp(g, { taper, tumbleFrom, tumble, halfL = 5.8 }) {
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

function extrudeSide(shape, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8,
    bevelSegments: 4, curveSegments: 10,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // profile x (length) -> world +z (front)
  g.computeVertexNormals();
  return g;
}

export function createCar(world, scene, opts = {}) {
  // a vehicle: the car by default; opts override size, handling, model and parking spot
  const L = opts.L ?? 11;
  const W = opts.W ?? 4.8;
  const MAX_SPEED = opts.maxSpeed ?? 40;
  const REVERSE_SPEED = opts.reverse ?? 8;
  const ACCEL = opts.accel ?? 16;
  const BRAKE = opts.brake ?? 26;
  const DRAG = opts.drag ?? 3;
  const STEER = opts.steer ?? 2.4;
  const CIRCLE_R = opts.circleR ?? 2.35;
  const CIRCLE_OFF = opts.circleOff ?? 3.1;
  const SEAT = opts.seat ?? new THREE.Vector3(0.8, 2.5, -0.6);
  const HOOD = opts.hood ?? 2.6;
  const group = new THREE.Group();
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
    collider.min.set(Math.min(...collider.poly.map((q) => q[0])), 0, Math.min(...collider.poly.map((q) => q[1])));
    collider.max.set(Math.max(...collider.poly.map((q) => q[0])), HOOD, Math.max(...collider.poly.map((q) => q[1])));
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
  let driving = false;
  let pitch = 0;
  let roll = 0;
  const fwd = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const probe = { x: 0, z: 0 };
  let bumped = null;
  const hooks = { onBump: null };
  function pushCircle(cx, cz) {
    // the push needed to get one of the car's circles out of the world (walls, buildings,
    // other vehicles) and out of the river
    probe.x = cx;
    probe.z = cz;
    for (const c of world.near(cx, cz, CIRCLE_R + 1)) {
      if (!c.enabled || c === collider || c.max.y < 1 || c.min.y > 2) continue;
      if (pushOutOf(probe, CIRCLE_R, c) && c.mesh && c.type && driving) bumped = c;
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
    const target = throttle >= 0 ? throttle * MAX_SPEED : throttle * REVERSE_SPEED;
    const braking = Math.sign(target) !== Math.sign(speed) && Math.abs(speed) > 0.3;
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
    group.position.addScaledVector(fwd, speed * dt);
    // no driving into the river (bridges are roads, so they're fine)
    if (world.blocked(group.position.x + fwd.x * 4, group.position.z + fwd.z * 4)) {
      group.position.x = ox;
      group.position.z = oz;
      speed *= -0.2;
    }
    let hit = false;
    for (let k = 0; k < 2; k++) {
      for (const off of [CIRCLE_OFF, -CIRCLE_OFF]) {
        const [px, pz] = pushCircle(group.position.x + fwd.x * off, group.position.z + fwd.z * off);
        if (px || pz) {
          group.position.x += px;
          group.position.z += pz;
          if (px * px + pz * pz > 1e-4) hit = true;
        }
      }
    }
    if (bumped) {
      // ran into someone else's car or scooter
      if (Math.abs(speed) > 3) hooks.onBump?.(bumped, Math.abs(speed));
      speed *= 0.3;
      bumped = null;
    }
    if (hit) speed *= Math.pow(0.02, dt); // scrape along walls, lose speed

    group.rotation.y = heading;
    // body motion: nose dips when braking, leans out in turns
    const accel = throttle * Math.sign(speed || 1);
    pitch += ((driving ? -accel * 0.02 : 0) - pitch) * (1 - Math.exp(-dt * 4));
    roll += (-turn / Math.max(dt, 1e-4) * Math.abs(speed) * 0.0025 - roll) * (1 - Math.exp(-dt * 5));
    const lean = opts.lean ?? 0.05;
    body.rotation.set(pitch, 0, Math.max(-lean, Math.min(lean, roll * (opts.leanMul ?? 1))));
    for (const w of wheels) {
      w.spin.rotation.x += (speed * dt) / 0.9;
      if (w.front) w.pivot.rotation.y = steerVis * 0.9;
    }
  }

  return {
    object: group,
    update,
    hooks,
    name: opts.name ?? 'car',
    pose: opts.pose ?? 'loaf',
    halfL: L / 2,
    halfW: W / 2,
    get driving() { return driving; },
    get speed() { return speed; },
    get heading() { return heading; },
    enter() {
      driving = true;
      unregister();
    },
    place(x, z, h) {
      group.position.set(x, 0, z);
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
      return group.position.clone().add(tries[0]);
    },
    seat(out) {
      return out.copy(SEAT).applyAxisAngle(THREE.Object3D.DEFAULT_UP, heading).add(group.position);
    },
    near(p, r = 4) {
      // distance from the car's outline, not its centre, so any side of the car works
      tmp.copy(p).sub(group.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -heading);
      const dx = Math.max(0, Math.abs(tmp.x) - W / 2);
      const dz = Math.max(0, Math.abs(tmp.z) - L / 2);
      return Math.hypot(dx, dz) < r && p.y < 2.5;
    },
  };
}

function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
