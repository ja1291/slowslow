import * as THREE from 'three';

// Doors that open (James 2026-12-04: "要打開門才能出門"). A door mesh is moved onto a hinge at one
// edge; open() swings it about 80° and it closes again by itself a moment after. Whoever goes
// through (the cat, 拉拉, 高市長) opens it first and only then passes.

export function hingeDoor(mesh, { axis = 'x', width, side = -1, swing = 1 } = {}) {
  const parent = mesh.parent;
  const pivot = new THREE.Group();
  const edge = new THREE.Vector3(axis === 'x' ? (side * width) / 2 : 0, 0, axis === 'z' ? (side * width) / 2 : 0);
  pivot.position.copy(mesh.position).add(edge);
  parent.add(pivot);
  parent.remove(mesh);
  const y = mesh.position.y; // (read it first: the copy below would have zeroed it, and half the door sank into the floor)
  mesh.position.copy(edge).negate().setY(y);
  pivot.add(mesh);
  pivot.position.y = 0;
  let k = 0; // 0 shut .. 1 open
  let want = 0;
  let hold = 0;
  return {
    pivot,
    open(stay = 1.4) { want = 1; hold = stay; },
    get isOpen() { return k > 0.85; },
    update(dt) {
      if (want && hold > 0) hold -= dt;
      else if (want) want = 0;
      k += (want - k) * (1 - Math.exp(-dt * 9));
      pivot.rotation.y = swing * side * k * 1.4;
    },
  };
}

// two leaves that open together (the 三合院's main door): the same handle as one hinged door
export function pairDoor(leaves, { axis = 'x', width, swing = 1 } = {}) {
  const hs = leaves.map((l) => hingeDoor(l.mesh, { axis, width, side: l.side, swing }));
  return {
    open(stay) { for (const h of hs) h.open(stay); },
    get isOpen() { return hs[0].isOpen; },
    update(dt) { for (const h of hs) h.update(dt); },
  };
}

// open a door, wait until it's open, then do something
export function through(door, then, delay = 0.35) {
  if (!door) { then(); return; }
  door.open();
  setTimeout(then, delay * 1000);
}
