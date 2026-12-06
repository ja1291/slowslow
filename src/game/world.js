import * as THREE from 'three';
import { toon } from '../parts.js';
import { buildSanheyuanShell, signTexture } from './sanheyuan-shell.js';

// 林慢慢's home: the flat upstairs (its own little set, far outside the city, reached by the
// elevator) and the apartment block in the city, whose spot near 金門街 the city keeps free.
// The street map itself lives in city.js (real OpenStreetMap data). No house number anywhere.
// Axes: +x east, -z north. The camera sits to the south.

const C = {
  tile: '#eeeae2', grout: '#d2ccc0', wall: '#efe9dd', wallTrim: '#d8cfbf',
  bed: '#b78f6a', duvet: '#f3efe6', rug: '#c9c9c7', wood: '#c79a68', bag: '#c4a074', door: '#8a6a4a',
  road: '#6e6f73', lane: '#f2f2ee', laneYellow: '#e8c84a', curb: '#bdb8ae', sidewalk: '#cfcac0',
  arcadeTile: '#c9a99a', arcadeGrout: '#b1907f', pillar: '#e6dfd2', grass: '#9fbf7a', grassDark: '#86a865',
  track: '#c4644f', water: '#7fb2c9', levee: '#b9b4a8', tree: '#6f9a55', trunk: '#7a5a3e',
  scooterA: '#d8564c', scooterB: '#4f86c6', seat: '#2f3036',
  breakfast: '#f0c35a', drinks: '#7bc0a3', market: '#5aa0d8', snack: '#e7b48a', counter: '#ffffff',
  lobbyGlass: '#a9cbd8', marble: '#d9d4cb', fence: '#4f6d5a',
};

function tileTexture(base, grout, rx, ry) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = grout;
  g.fillRect(0, 0, 32, 1);
  g.fillRect(0, 0, 1, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.magFilter = THREE.NearestFilter;
  return t;
}

// apartment facade: rows of windows with little balcony ledges
const facadeCanvas = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#5d6b78';
  g.fillRect(10, 14, 18, 22);
  g.fillRect(36, 14, 18, 22);
  g.fillStyle = '#9aa1a6';
  g.fillRect(8, 36, 22, 4);
  g.fillRect(34, 36, 22, 4);
  return c;
})();

function facadeTexture(w, h) {
  const t = new THREE.CanvasTexture(facadeCanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(Math.max(1, Math.round(w / 9)), Math.max(1, Math.round(h / 5)));
  t.magFilter = THREE.NearestFilter;
  return t;
}

// (signTexture and the textures of the 三合院's main door live in sanheyuan-shell.js now:
// James 2026-12-06 三合院擴建, the house's outside is a builder of its own)

export const HOME = new THREE.Vector3(-8000, 0, 0); // where the flat's set lives, far outside the city

// `tier`: how far the save's 三合院 has been enlarged (sanheyuan.js; James 2026-12-06 三合院擴建).
// It is read once, here: the whole compound is built at that size and stays so until the page reloads.
export function createWorld(scene, home, { tier = 0 } = {}) {
  const colliders = [];
  const interactables = [];
  const zones = [];
  const root = new THREE.Group();
  scene.add(root);
  const matCache = new Map();
  const mat = (color) => {
    if (!matCache.has(color)) matCache.set(color, toon(color));
    return matCache.get(color);
  };
  let OX = 0; // offset applied while building a set
  let OZ = 0;

  function box(x, z, w, d, h, color, opts = {}) {
    x += OX;
    z += OZ;
    const y = opts.y ?? 0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material ?? mat(color));
    m.position.set(x, y + h / 2, z);
    m.castShadow = opts.shadow !== false;
    m.receiveShadow = true;
    root.add(m);
    let col = null;
    let occ = null;
    const min = new THREE.Vector3(x - w / 2, y, z - d / 2);
    const max = new THREE.Vector3(x + w / 2, y + h, z + d / 2);
    if (opts.solid !== false) {
      col = { min, max, occluder: !!opts.occluder, mesh: m, enabled: true, name: opts.name };
      colliders.push(col);
    } else if (opts.occluder) {
      occ = { min, max, occluder: true, mesh: m, enabled: false };
      colliders.push(occ);
    }
    return { mesh: m, col, occ };
  }

  function floor(x, z, w, d, material, y = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x + OX, y + 0.001, z + OZ);
    m.receiveShadow = true;
    root.add(m);
    return m;
  }

  function rect(x0, x1, z0, z1, color, y = 0) {
    return floor((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, new THREE.MeshLambertMaterial({ color }), y);
  }

  function sign(text, x, y, z, w, h, bg, fg, rotY = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg) }));
    m.position.set(x + OX, y, z + OZ);
    m.rotation.y = rotY;
    root.add(m);
    return m;
  }

  // apartment block with a window facade; hidden when it stands between camera and cat
  function building(x0, x1, z0, z1, h, tint, opts = {}) {
    const w = x1 - x0;
    const d = z1 - z0;
    const material = new THREE.MeshLambertMaterial({ color: tint, map: facadeTexture(Math.max(w, d), h) });
    const b = box((x0 + x1) / 2, (z0 + z1) / 2, w, d, h, tint, { material, occluder: true, shadow: false, ...opts });
    if (opts.tank !== false && h > 20) box((x0 + x1) / 2 + w * 0.2, (z0 + z1) / 2, 3, 3, 3, '#d9d9d6', { y: h, solid: false, shadow: false });
    return b;
  }

  function tree(x, z, s = 1) {
    box(x, z, 0.8 * s, 0.8 * s, 3 * s, C.trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6 * s, 0), mat(C.tree));
    crown.position.set(x + OX, 4.4 * s, z + OZ);
    crown.castShadow = true;
    root.add(crown);
  }

  // parked scooter, lying along z; the seat is a sunny spot to lie on
  function scooter(x, z, color) {
    box(x, z, 2, 6.5, 2.4, color, { name: 'scooter' });
    box(x, z + 0.6, 1.6, 3.2, 0.6, C.seat, { y: 2.4, name: 'scooterSeat' });
    box(x, z - 3.1, 1.4, 0.6, 4.2, color);
    return { x: x + OX, z: z + 0.6 + OZ };
  }

  const zone = (name, x0, x1, z0, z1, line) => zones.push({ name, x0: x0 + OX, x1: x1 + OX, z0: z0 + OZ, z1: z1 + OZ, line, seen: false });
  const add = (o) => {
    const it = { y: 0, r: 2.4, ...o, x: o.x + OX, z: o.z + OZ };
    if (o.rect) it.rect = [o.rect[0] + OX, o.rect[1] + OX, o.rect[2] + OZ, o.rect[3] + OZ];
    interactables.push(it);
    return it;
  };
  const bound = (x0, x1, z0, z1) => {
    const c = { min: new THREE.Vector3(x0 + OX, 0, z0 + OZ), max: new THREE.Vector3(x1 + OX, 60, z1 + OZ), enabled: true };
    colliders.push(c);
    return c;
  };

  // ======================= THE FLAT (upstairs) =======================
  OX = HOME.x;
  OZ = HOME.z;
  const H = HOME.x;
  const flatFloor = floor(0, 0, 28, 20, new THREE.MeshLambertMaterial({ map: tileTexture(C.tile, C.grout, 7, 5) }));
  // the flat's walls get their own material so wallpaper can be changed
  const flatWallMat = new THREE.MeshLambertMaterial({ color: C.wall });
  const flatSlab = rect(-60, 60, -50, 50, '#d9d4ca', -0.05); // the building's floor slab around the flat
  const wall = (x, z, w, d, h, opts = {}) => box(x, z, w, d, h, C.wall, { occluder: true, material: flatWallMat, ...opts });
  const shellW = wall(-14.5, 0, 1, 21, 9);
  const shellE = wall(14.5, 0, 1, 21, 9);
  const shellNL = wall(-8.5, -10.5, 12, 1, 9);
  const shellNR = wall(8.5, -10.5, 12, 1, 9);
  wall(0, -10.5, 5, 1, 3, { y: 6 });
  // the back wall (James 2026-12-04: the room is fully 3D now, the camera can look this way too);
  // cut away like the others whenever it stands between the camera and the cat
  const shellBack = wall(0, 10.7, 30, 1, 9, { solid: false });
  // A smaller room in the same set (James 2026-12-04: the 護龍 wings, rooms added to a house):
  // `room` = { x0, x1, z1 }, from the front door wall (z = -10) back to z1. The side and back walls
  // of the big shell go away (build.js draws the room's own in their place) and the front wall is
  // only as wide as the room. null puts the full shell back.
  function setFlatRoom(room) {
    for (const s of [shellW, shellE, shellBack]) {
      const c = s.col || s.occ;
      s.mesh.visible = !room;
      if (s.col) s.col.enabled = !room;
      const i = colliders.indexOf(c);
      if (room && i >= 0) colliders.splice(i, 1);
      if (!room && i < 0) colliders.push(c);
    }
    // (James 2026-12-06 三合院擴建: a room wider than the set never stretches these two past their
    // own boxes, x ±14.5, so the wall drawn, its collider and its occluder stay one box; the rest of
    // a wider front wall is build.js's. Every room there was before is narrower: same numbers.)
    const spans = [[shellNL, room ? Math.max(room.x0 - 1, -14.5) : -14.5, -2.5], [shellNR, 2.5, room ? Math.min(room.x1 + 1, 14.5) : 14.5]];
    for (const [s, a, b] of spans) {
      s.mesh.scale.x = (b - a) / 12;
      s.mesh.position.x = HOME.x + (a + b) / 2;
    }
    // the fence behind the old back wall would be an invisible wall across a room deeper than z = 10
    backFence.enabled = !(room && room.z1 > 10);
  }
  // the floor follows the grid of the layout that is showing (build.js gridOf: 14 × 10 squares of 2,
  // or more in an enlarged layout; always centred on the door, from the door wall back)
  function fitFlatFloor(g) {
    flatFloor.scale.set(g.nx / 14, g.nz / 10, 1); // (the plane's own axes: it lies flat)
    flatFloor.position.x = HOME.x;
    flatFloor.position.z = HOME.z + g.z0 + g.nz;
    // (an enlarged room is looked at from further back: the slab under it reaches further too, so
    // the far view of the whole house still has ground all round it. As it was for any other room.)
    const big = g.nx > 14 || g.nz > 10;
    flatSlab.scale.set(big ? 2.5 : 1, big ? 2.5 : 1, 1);
    flatSlab.position.z = HOME.z + (big ? g.z0 + g.nz : 0);
  }
  const flatDoorBox = box(0, -10.4, 5, 0.6, 6, C.door, { occluder: true, name: 'flatDoor' });
  // (a bare shell since James 2026-12-04: windows, rooms, floors and furniture are all the
  // player's, see build.js and home.js)
  const backFence = bound(-15, 15, 10.2, 11.5);
  bound(-15, 15, -11.5, -10.2);

  // (the zone covers the enlarged 正身 too: zones are registered once, and nothing else is out there)
  zone('home', -22, 22, -10, 20, '我們家，三合院的正身。左邊是大房間，右邊是客廳。');
  add({
    name: 'elevatorDown', x: 0, z: -9.2, r: 3, label: '出門到埕',
    run: (g) => g.travel('lobbyOut', '出門囉，埕上的太陽好曬。'),
  });
  const flatSpawn = new THREE.Vector3(H + 1, 0, 3);
  const flatDoorInside = new THREE.Vector3(H, 0, -7.5);
  OX = 0;
  OZ = 0;


  // ======================= HOME IN THE CITY: a 三合院 =======================
  // James 2026-12-04: the apartment block is gone; home is a 三合院 on the same lot. The 正身
  // (main hall, the door into the house) at the back, a 護龍 wing either side, the 埕 (brick
  // courtyard) between them open to the street, and three vegetable plots behind a bamboo fence
  // on the right. The car parks on the apron in front, as before.
  const H2 = home;
  const world2 = {};
  const u = [H2.ux, H2.uz];          // along the street
  const n = [H2.nx, H2.nz];          // from the street toward the house
  const at = (a, b) => [H2.x + u[0] * a + n[0] * b, H2.z + u[1] * a + n[1] * b];
  const edge = H2.half + 3.2;        // street centre to the back of the pavement
  const front = edge + 9;            // where the 埕 starts
  const angle = Math.atan2(n[0], n[1]);
  // James 2026-12-06 三合院擴建: the house itself (halls, roofs, the main door, the 埕, the apron) is
  // drawn by buildSanheyuanShell: meshes only, sized by the tier, so the same builder can draw the
  // house on either home street and another player's house. What makes it OUR house (solids, the
  // door to go in, the parking lines, the 菜圃) is wired on afterwards by wireHome().
  const frame = { at, front, u, n };
  const shell = buildSanheyuanShell(root, frame, tier);
  const D = shell.dims;
  const { mainG, leftG, rightG, gateLeaves } = shell;
  const homeGroup = shell.root;
  const hm = (c) => toon(c);
  const part = (geo, mat, x, y, z, parent = homeGroup) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const solidOf = ([x0, x1, z0, z1], h, mesh) => {
    const pp = [at(x0, front + z0), at(x1, front + z0), at(x1, front + z1), at(x0, front + z1)];
    return { poly: pp, min: { x: Math.min(...pp.map((q) => q[0])), y: 0, z: Math.min(...pp.map((q) => q[1])) }, max: { x: Math.max(...pp.map((q) => q[0])), y: h, z: Math.max(...pp.map((q) => q[1])) }, enabled: true, occluder: true, mesh };
  };
  // the owner's side of the house: everything that is not a mesh of the house itself
  function wireHome() {
    // the vegetable garden: a bamboo fence round three plots and a tap. Beside the right wing, or,
    // once the house is enlarged, behind the 擴建菜圃 (D.farm; the plots' state is by index in the
    // save, so what grows there moves with them)
    const FARM = D.farm.rect;
    const G = D.farm.gate; // the opening, on the x0 side
    const bamboo = hm('#c9b26a');
    const runs = [[FARM.x0, FARM.z0, FARM.x1, FARM.z0], [FARM.x1, FARM.z0, FARM.x1, FARM.z1], [FARM.x0, FARM.z1, FARM.x1, FARM.z1]];
    if (G.z0 > FARM.z0) runs.push([FARM.x0, FARM.z0, FARM.x0, G.z0]);
    if (G.z1 < FARM.z1) runs.push([FARM.x0, G.z1, FARM.x0, FARM.z1]);
    for (const [x0, z0, x1, z1] of runs) {
      const L = Math.hypot(x1 - x0, z1 - z0);
      const rail = part(Bx(x0 === x1 ? 0.15 : L, 0.15, x0 === x1 ? L : 0.15), bamboo, (x0 + x1) / 2, 1.0, (z0 + z1) / 2);
      void rail;
      for (let t = 0; t <= L; t += 1.4) part(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 6), bamboo, x0 + ((x1 - x0) * t) / L, 0.7, z0 + ((z1 - z0) * t) / L);
    }
    const [tx, tz] = D.farm.tap;
    part(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 6), hm('#9aa3ab'), tx, 0.65, tz);
    part(Bx(0.6, 0.15, 0.15), hm('#9aa3ab'), tx + 0.2, 1.3, tz);
    world2.farm = {
      // plot centres (world), each 9 along the street by 3.6 deep, and the frame to draw them in
      plots: D.farm.plots.map(([px, pz]) => { const [x, zz] = at(px, front + pz); return { x, z: zz, w: 9, d: 3.6, angle: Math.atan2(u[0], u[1]) }; }),
      u, n,
    };
    homeGroup.updateMatrixWorld(true);
    // solids: the 正身 and the two wings (the 埕 and the garden stay open)
    world2.homeSolid = solidOf(D.MAIN, D.solidH.main, mainG);
    world2.homeExtra = [solidOf(D.WL, D.solidH.wing, leftG), solidOf(D.WR, D.solidH.wing, rightG)];
    // the parking box on the apron (the apron itself is the shell's)
    for (const a2 of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2f2ee' }));
      line.rotation.y = angle;
      const [lx, lz] = at(8 + a2 * 6.5, (edge + front) / 2);
      line.position.set(lx, 0.04, lz);
      root.add(line);
    }
    const [dx, dz] = at(D.lobbyIn[0], front + D.lobbyIn[1]);
    add({
      name: 'lobbyIn', x: dx, z: dz, r: 3.4, label: '進屋',
      run: (g) => g.travel('flat', '回家囉。'),
    });
  }
  wireHome();
  const homeSolid = world2.homeSolid;

  // the little 居家雜貨 shop next door (cheap furniture: boxes, cushions, plants ...)
  {
    const sw = 14;
    const sd = 12;
    const sf = edge + 2;
    const [scx, scz] = at(36, sf + sd / 2);
    const shopMesh = new THREE.Mesh(new THREE.BoxGeometry(sw, 9, sd), toon('#efe3cf'));
    shopMesh.position.set(scx, 4.5, scz);
    shopMesh.rotation.y = angle;
    shopMesh.castShadow = true;
    root.add(shopMesh);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.3, 2.6), toon('#5f9a8a'));
    const [awx, awz] = at(36, sf - 1.1);
    awning.position.set(awx, 5.6, awz);
    awning.rotation.y = angle;
    root.add(awning);
    const win = new THREE.Mesh(new THREE.BoxGeometry(9, 3.6, 0.3), new THREE.MeshLambertMaterial({ color: '#f6e7b0' }));
    const [wx, wz] = at(36, sf - 0.1);
    win.position.set(wx, 2.6, wz);
    win.rotation.y = angle;
    root.add(win);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: signTexture('巷口居家雜貨', '#5f9a8a') }));
    const [sgx, sgz] = at(36, sf - 0.2);
    sg.position.set(sgx, 7.2, sgz);
    sg.rotation.y = angle + Math.PI;
    root.add(sg);
    const sp = [at(36 - sw / 2, sf), at(36 + sw / 2, sf), at(36 + sw / 2, sf + sd), at(36 - sw / 2, sf + sd)];
    world2.shopSolid = { poly: sp, min: { x: Math.min(...sp.map((p) => p[0])), y: 0, z: Math.min(...sp.map((p) => p[1])) }, max: { x: Math.max(...sp.map((p) => p[0])), y: 9, z: Math.max(...sp.map((p) => p[1])) }, enabled: true, occluder: true, mesh: shopMesh };
    const [ix, iz] = at(36, sf - 2.2);
    add({ name: 'shop', x: ix, z: iz, r: 4, label: '逛雜貨店', run: (g) => g.openShop('shop') });
  }

  // the row of shops down the street the other way (James 2026-12-04): 五金行, 機車行, and the
  // 汽車展示中心 with cars out front
  function storefront({ X, sw, sd, sf, h, color, awning, sign, inside = '#7b6f60', glass = false }) {
    const [scx, scz] = at(X, sf + sd / 2);
    const m = new THREE.Mesh(new THREE.BoxGeometry(sw, h, sd), toon(color));
    m.position.set(scx, h / 2, scz);
    m.rotation.y = angle;
    m.castShadow = true;
    root.add(m);
    const aw = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.3, 2.6), toon(awning));
    const [awx, awz] = at(X, sf - 1.1);
    aw.position.set(awx, Math.min(5.6, h - 2.4), awz);
    aw.rotation.y = angle;
    root.add(aw);
    const front = new THREE.Mesh(new THREE.BoxGeometry(sw - 3, Math.min(4.2, h - 3.4), 0.3), glass ? new THREE.MeshLambertMaterial({ color: '#bfe0ef' }) : new THREE.MeshLambertMaterial({ color: inside }));
    const [fx, fz] = at(X, sf - 0.1);
    front.position.set(fx, 0.4 + Math.min(4.2, h - 3.4) / 2, fz);
    front.rotation.y = angle;
    root.add(front);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(12, sw - 2), 1.6), new THREE.MeshBasicMaterial({ map: signTexture(sign, awning) }));
    const [sgx, sgz] = at(X, sf - 0.2);
    sg.position.set(sgx, Math.min(6.6, h - 1.2), sgz);
    sg.rotation.y = angle + Math.PI;
    root.add(sg);
    const sp = [at(X - sw / 2, sf), at(X + sw / 2, sf), at(X + sw / 2, sf + sd), at(X - sw / 2, sf + sd)];
    return { poly: sp, min: { x: Math.min(...sp.map((p) => p[0])), y: 0, z: Math.min(...sp.map((p) => p[1])) }, max: { x: Math.max(...sp.map((p) => p[0])), y: h, z: Math.max(...sp.map((p) => p[1])) }, enabled: true, occluder: true, mesh: m };
  }
  world2.rowSolids = [];
  {
    const X = -30;
    const sf = edge + 2;
    world2.rowSolids.push(storefront({ X, sw: 12, sd: 12, sf, h: 8, color: '#d9d2c3', awning: '#d06a3a', sign: '巷口五金行' }));
    for (const [dx, col, w, h, d] of [[-3.5, '#b8614a', 1.8, 1.0, 1.2], [3.2, '#c79a68', 2.6, 0.6, 1.0]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(col));
      const [bx, bz] = at(X + dx, sf - 1.8);
      b.position.set(bx, h / 2, bz);
      b.rotation.y = angle;
      root.add(b);
    }
    const [hx, hz] = at(X, sf - 2.4);
    add({ name: 'hardware', x: hx, z: hz, r: 4, label: '逛五金行', run: (g) => g.openShop('hardware') });
  }
  world2.dealers = {};
  {
    const X = -47;
    const sf = edge + 6;
    world2.rowSolids.push(storefront({ X, sw: 14, sd: 12, sf, h: 8, color: '#eef0ea', awning: '#3f7fb5', sign: '慢慢機車行', inside: '#5b6470' }));
    // three scooters on show out front, nose to the street
    world2.dealers.moto = { show: [-4.5, 0, 4.5].map((dx) => { const [x, z] = at(X + dx, sf - 2.6); return [x, z, Math.atan2(-n[0], -n[1])]; }) };
    const [ix, iz] = at(X, sf - 1.0);
    add({ name: 'motoShop', x: ix, z: iz, r: 4.5, label: '逛機車行', run: (g) => g.openShop('motoShop') });
  }
  {
    const X = -70;
    const sf = edge + 10;
    world2.rowSolids.push(storefront({ X, sw: 22, sd: 14, sf, h: 9, color: '#e7ebee', awning: '#2f3440', sign: '汽車展示中心', glass: true }));
    // cars on the forecourt, side on to the street
    world2.dealers.car = { show: [-6, 6].map((dx) => { const [x, z] = at(X + dx, sf - 4.2); return [x, z, Math.atan2(u[0], u[1])]; }) };
    const [ix, iz] = at(X, sf - 1.2);
    add({ name: 'carShop', x: ix, z: iz, r: 5, label: '逛汽車展示中心', run: (g) => g.openShop('carShop') });
  }

  {
    // 阿嬤蔬果行: crates of vegetables out front
    const X = -94;
    const sf = edge + 2;
    world2.rowSolids.push(storefront({ X, sw: 14, sd: 12, sf, h: 7, color: '#f1e7d2', awning: '#3f8a4f', sign: '阿嬤蔬果行', inside: '#6f6a58' }));
    [['#8cc063', -4.5], ['#d8432f', -1.5], ['#e9b04a', 1.5], ['#b9d98c', 4.5]].forEach(([c, dx]) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.4), toon('#b48c62'));
      const [cx, cz] = at(X + dx, sf - 1.6);
      crate.position.set(cx, 0.45, cz);
      crate.rotation.y = angle;
      root.add(crate);
      const heap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 6), toon(c));
      heap.scale.set(1.2, 0.35, 0.65);
      heap.position.set(cx, 0.95, cz);
      root.add(heap);
    });
    const [ix, iz] = at(X, sf - 2.6);
    add({ name: 'vegShop', x: ix, z: iz, r: 4.5, label: '逛阿嬤蔬果行', run: (g) => g.openShop('veg') });
  }
  {
    // 花花植栽店: pots on shelves out front
    const X = -113;
    const sf = edge + 2;
    world2.rowSolids.push(storefront({ X, sw: 13, sd: 12, sf, h: 7, color: '#eef3e6', awning: '#d77fa1', sign: '花花植栽店', inside: '#55704a', glass: true }));
    for (let k = 0; k < 6; k++) {
      const [px, pz] = at(X - 5 + k * 2, sf - 1.4);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.7, 10), toon('#b8674a'));
      pot.position.set(px, 0.35, pz);
      root.add(pot);
      const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), toon(['#6f9a55', '#e58fae', '#f0a020'][k % 3]));
      leaves.position.set(px, 1.0, pz);
      root.add(leaves);
    }
    const [ix, iz] = at(X, sf - 2.6);
    add({ name: 'plantShop', x: ix, z: iz, r: 4.5, label: '逛花花植栽店', run: (g) => g.openShop('plants') });
  }
  const lobbyOut = at(D.lobbyOut[0], front + D.lobbyOut[1]);
  const carAt = at(D.carAt[0], front + D.carAt[1]);
  const motoAt = at(D.motoAt[0], front + D.motoAt[1]);
  // world (x, z) → the compound's frame (x along the street, z from the 埕's front)
  const det = u[0] * n[1] - u[1] * n[0];
  const [fox, foz] = at(0, front);
  const toLocal = (x, z) => [((x - fox) * n[1] - (z - foz) * n[0]) / det, ((z - foz) * u[0] - (x - fox) * u[1]) / det];
  const inRect = (x, z, [x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1;
  // ground the compound keeps for itself at this tier (world x, z): the three halls, the base 菜圃
  // and 慢慢旅社. (Not called `blocked`: world.blocked already means "in the river".) farm: false
  // leaves the 菜圃 out, lobby: false the hotel's open porch: the places one can stand in.
  const reserved = (x, z, { farm = true, lobby = true } = {}) => {
    const [lx, lz] = toLocal(x, z);
    const F2 = D.farm.rect;
    const HT = D.hotel;
    if (inRect(lx, lz, D.MAIN) || inRect(lx, lz, D.WL) || inRect(lx, lz, D.WR)) return true;
    if (inRect(lx, lz, HT.rect) && (lobby || lz > HT.lobbyZ || lx < HT.rect[0] + HT.wallT || lx > HT.rect[1] - HT.wallT)) return true;
    return farm && inRect(lx, lz, [F2.x0, F2.x1, F2.z0, F2.z1]);
  };
  return {
    root, colliders, interactables, zones, homeSolid, shopSolid: world2.shopSolid, rowSolids: [...(world2.homeExtra || []), ...world2.rowSolids], dealers: world2.dealers, farm: world2.farm,
    flat: { floor: flatFloor, wallMat: flatWallMat, setRoom: setFlatRoom, fitFloor: fitFlatFloor },
    flatOrigin: HOME.x,
    isFlat: (p) => Math.abs(p.x - HOME.x) < 200,
    spawn: flatSpawn,
    places: {
      flat: { pos: flatDoorInside, heading: 0 },
      lobbyOut: { pos: new THREE.Vector3(lobbyOut[0], 0, lobbyOut[1]), heading: Math.atan2(-n[0], -n[1]) },
    },
    carSpot: { pos: new THREE.Vector3(carAt[0], 0, carAt[1]), heading: Math.atan2(u[0], u[1]) },
    motoSpot: { pos: new THREE.Vector3(motoAt[0], 0, motoAt[1]), heading: Math.atan2(-n[0], -n[1]) },
    isIndoors: (p) => p.x < HOME.x + 200,
    // the compound's frame. at(a, b): `a` along the street, `b` in from the street's centre line;
    // local(x, z): the same with z from the front edge of the 埕 (what every number in sanheyuan.js
    // homeDims is in); toLocal: world → that; edge: back of the pavement; dims: homeDims(tier), the
    // one copy every module reads; reserved(worldX, worldZ): inside the halls, the base 菜圃 or the hotel
    homeFrame: { at, front, u, n, edge, dims: D, local: (x, z) => at(x, front + z), toLocal, reserved },
    doorMeshes: { flat: { mesh: flatDoorBox.mesh, axis: 'x', width: 5 }, main: { leaves: gateLeaves, axis: 'x', width: shell.gateWidth } },
  };
}
