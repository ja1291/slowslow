import * as THREE from 'three';
import { toon, withOutline } from '../parts.js';

// 林慢慢's own scooter: an original little white step-through (rounded tail, flat floorboard,
// front apron, round headlight on the handlebar). No brand, no badges, not modelled on any real
// model. Toy scale: ~5.6 long, seat ~2 up. Local +z is the front.
// Returns the wheel list createCar() expects ({ pivot, spin, front }).

// The cat rides it like a person rides a scooter, so it's built at the cat's size (S): its paws
// have to reach the grips without stretching.
export const S = 0.6;

export function buildScooter(body, group) {
  const kit = new THREE.Group();
  kit.scale.setScalar(S);
  body.add(kit);
  const white = toon('#f4f3ee');
  group.userData.paint = white; // the body colour, changeable from the menu
  const dark = toon('#2a2b2f');
  const tan = toon('#c8a27a');
  const chrome = toon('#b9bdc2');
  const add = (geo, mat, x, y, z, parent = kit) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // rounded tail that covers the engine and the rear wheel
  const tail = add(new THREE.SphereGeometry(1, 18, 12), white, 0, 1.25, -1.35);
  tail.scale.set(0.78, 0.72, 1.45);
  withOutline(tail, 0.05);
  // floorboard and the strip under it
  add(new THREE.BoxGeometry(1.15, 0.22, 2.0), white, 0, 0.62, 0.35);
  add(new THREE.BoxGeometry(1.0, 0.1, 1.8), dark, 0, 0.75, 0.35);
  // front apron (leg shield), slightly raked back
  const apron = add(new THREE.BoxGeometry(1.35, 2.1, 0.22), white, 0, 1.6, 1.42);
  apron.rotation.x = -0.18;
  // seat
  const seat = add(new THREE.BoxGeometry(0.95, 0.32, 1.9), tan, 0, 2.08, -1.05);
  seat.geometry.translate(0, 0, 0);
  // steering column; the handlebar (housing, round headlight, mirrors, grips) turns with the steering
  add(new THREE.CylinderGeometry(0.13, 0.13, 1.7, 8), white, 0, 2.35, 1.62);
  const bars = new THREE.Group();
  bars.position.set(0, 3.2, 1.62);
  kit.add(bars);
  add(new THREE.BoxGeometry(1.05, 0.22, 0.34), white, 0, 0, 0, bars);
  const lamp = add(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 16), new THREE.MeshBasicMaterial({ color: '#fff7dc' }), 0, 0.02, 0.2, bars);
  lamp.rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 16), chrome, 0, 0.02, 0.14, bars).rotation.x = Math.PI / 2;
  const grips = [];
  for (const s of [-1, 1]) {
    const stem = add(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6), chrome, s * 0.62, 0.36, 0.12, bars);
    stem.rotation.z = -s * 0.35;
    add(new THREE.SphereGeometry(0.18, 8, 6), chrome, s * 0.76, 0.74, 0.12, bars).scale.set(1, 0.6, 0.3);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 8), dark, s * 0.66, 0, 0, bars).rotation.z = Math.PI / 2; // grips
    // where a paw holds on: just on top of the grip
    const g = new THREE.Object3D();
    g.position.set(s * 0.66, 0.16, -0.02);
    bars.add(g);
    grips.push(g);
  }
  group.userData.bars = bars;
  group.userData.grips = grips;
  // side stand on the left (+x): flips down by itself whenever the scooter stops, because the
  // cat's feet can't reach the ground (James 2026-12-04)
  const stand = new THREE.Group();
  stand.position.set(0.5, 0.62, -0.35);
  kit.add(stand);
  const rod = add(new THREE.CylinderGeometry(0.06, 0.05, 0.62, 6), dark, 0, -0.31, 0, stand);
  rod.castShadow = true;
  add(new THREE.BoxGeometry(0.22, 0.06, 0.3), dark, 0, -0.62, 0, stand);
  group.userData.stand = stand;
  // tail light and a small rear rack
  add(new THREE.BoxGeometry(0.45, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: '#d8352f' }), 0, 1.55, -2.78);
  add(new THREE.BoxGeometry(0.85, 0.08, 0.6), chrome, 0, 2.15, -2.25);

  // wheels: small, with a front mudguard that turns with the bars
  const wheels = [];
  const tyreGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.34, 16).rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.36, 8).rotateZ(Math.PI / 2);
  for (const [z, front] of [[1.95, true], [-1.75, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.52 * S, z * S);
    pivot.scale.setScalar(S);
    const spin = new THREE.Group();
    const t = new THREE.Mesh(tyreGeo, dark);
    t.castShadow = true;
    spin.add(t, new THREE.Mesh(rimGeo, chrome));
    pivot.add(spin);
    if (front) {
      const guard = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), white);
      guard.scale.set(0.55, 0.7, 1.1);
      guard.position.y = 0.1;
      guard.castShadow = true;
      pivot.add(guard);
    }
    group.add(pivot);
    wheels.push({ pivot, spin, front });
  }
  return wheels;
}

// handling for the scooter: nippier and narrower than the car, a bit slower at the top
export const SCOOTER = {
  name: 'scooter', L: 5.6 * S, W: 1.6 * S, maxSpeed: 54, reverse: 3, accel: 44, brake: 60, // top speed doubled (James 2026-12-04)
  drag: 3.5, steer: 3.6,
  circleR: 1.0 * S, circleOff: 1.4 * S, hood: 2.2 * S, seat: new THREE.Vector3(0, 2.24 * S, 0), lean: 0.32, leanMul: -4, pose: 'ride',
  build: buildScooter,
};
