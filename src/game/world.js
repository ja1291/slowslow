import * as THREE from 'three';
import { toon } from '../parts.js';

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

function signTexture(text, bg, fg = '#ffffff', w = 256, h = 64) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${Math.round(h * 0.56)}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const HOME = new THREE.Vector3(-8000, 0, 0); // where the flat's set lives, far outside the city

export function createWorld(scene, home) {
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
    const min = new THREE.Vector3(x - w / 2, y, z - d / 2);
    const max = new THREE.Vector3(x + w / 2, y + h, z + d / 2);
    if (opts.solid !== false) {
      col = { min, max, occluder: !!opts.occluder, mesh: m, enabled: true, name: opts.name };
      colliders.push(col);
    } else if (opts.occluder) {
      colliders.push({ min, max, occluder: true, mesh: m, enabled: false });
    }
    return { mesh: m, col };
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
  const bound = (x0, x1, z0, z1) => colliders.push({
    min: new THREE.Vector3(x0 + OX, 0, z0 + OZ), max: new THREE.Vector3(x1 + OX, 60, z1 + OZ), enabled: true,
  });

  // ======================= THE FLAT (upstairs) =======================
  OX = HOME.x;
  OZ = HOME.z;
  const H = HOME.x;
  const flatFloor = floor(0, 0, 28, 20, new THREE.MeshLambertMaterial({ map: tileTexture(C.tile, C.grout, 7, 5) }));
  // the flat's walls get their own material so wallpaper can be changed
  const flatWallMat = new THREE.MeshLambertMaterial({ color: C.wall });
  rect(-60, 60, -50, 50, '#d9d4ca', -0.05); // the building's floor slab around the flat
  const wall = (x, z, w, d, h, opts = {}) => box(x, z, w, d, h, C.wall, { occluder: true, material: flatWallMat, ...opts });
  wall(-14.5, 0, 1, 21, 9);
  wall(14.5, 0, 1, 21, 9);
  wall(-8.5, -10.5, 12, 1, 9);
  wall(8.5, -10.5, 12, 1, 9);
  wall(0, -10.5, 5, 1, 3, { y: 6 });
  box(0, -10.4, 5, 0.6, 6, C.door, { occluder: true, name: 'flatDoor' });
  // (a bare shell since James 2026-12-04: windows, rooms, floors and furniture are all the
  // player's, see build.js and home.js)
  bound(-15, 15, 10.2, 11.5);
  bound(-15, 15, -11.5, -10.2);

  zone('home', -14, 14, -10, 10, '我們家。現在還是毛胚屋，要一點一點蓋起來。');
  add({
    name: 'elevatorDown', x: 0, z: -9.2, r: 3, label: '搭電梯下樓',
    run: (g) => g.travel('lobbyOut', '電梯好安靜，按鈕好高。'),
  });
  const flatSpawn = new THREE.Vector3(H + 1, 0, 3);
  const flatDoorInside = new THREE.Vector3(H, 0, -7.5);
  OX = 0;
  OZ = 0;


  // ======================= HOME BLOCK IN THE CITY =======================
  // An elevator apartment block next to the street near 金門街 (placed by the city, which keeps
  // the spot free). Lobby doors face the street; the cat's car is parked on the apron in front.
  const H2 = home;
  const world2 = {};
  const u = [H2.ux, H2.uz];          // along the street
  const n = [H2.nx, H2.nz];          // from the street toward the building
  const at = (a, b) => [H2.x + u[0] * a + n[0] * b, H2.z + u[1] * a + n[1] * b];
  const edge = H2.half + 3.2;        // street centre to the back of the pavement
  const front = edge + 9;            // building face
  const depth = 24;
  const width = 30;
  const poly = [at(-width / 2, front), at(width / 2, front), at(width / 2, front + depth), at(-width / 2, front + depth)];
  const angle = Math.atan2(n[0], n[1]);
  const [bcx, bcz] = at(0, front + depth / 2);
  const bm = new THREE.Mesh(new THREE.BoxGeometry(width, 55, depth), new THREE.MeshLambertMaterial({ color: '#e4ddd0', map: facadeTexture(width, 55) }));
  bm.position.set(bcx, 27.5, bcz);
  bm.rotation.y = angle;
  bm.castShadow = true;
  root.add(bm);
  const homeSolid = { poly, min: { x: Math.min(...poly.map((p) => p[0])), y: 0, z: Math.min(...poly.map((p) => p[1])) }, max: { x: Math.max(...poly.map((p) => p[0])), y: 55, z: Math.max(...poly.map((p) => p[1])) }, enabled: true, occluder: true, mesh: bm };
  // apron (driveway) and lobby glass, canopy, sign
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(width, front - edge).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9d4cb' }));
  apron.rotation.y = angle;
  const [ax, az] = at(0, (edge + front) / 2);
  apron.position.set(ax, 0.03, az);
  root.add(apron);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(9, 6, 0.4), new THREE.MeshLambertMaterial({ color: C.lobbyGlass, transparent: true, opacity: 0.35, depthWrite: false }));
  const [gx, gz] = at(-6, front - 0.1);
  glass.position.set(gx, 3, gz);
  glass.rotation.y = angle;
  root.add(glass);
  const signM = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.8), new THREE.MeshBasicMaterial({ map: signTexture('林慢慢的家', '#3b3e46') }));
  const [sx, sz] = at(-6, front - 0.35);
  signM.position.set(sx, 7.6, sz);
  signM.rotation.y = angle + Math.PI;
  root.add(signM);
  // parking box painted on the apron
  for (const a of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2f2ee' }));
    line.rotation.y = angle;
    const [lx, lz] = at(8 + a * 6.5, (edge + front) / 2);
    line.position.set(lx, 0.04, lz);
    root.add(line);
  }

  add({
    name: 'lobbyIn', x: at(-6, front - 2)[0], z: at(-6, front - 2)[1], r: 3.6, label: '搭電梯回家',
    run: (g) => g.travel('flat', '回家囉。'),
  });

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
  const lobbyOut = at(-6, front - 3.5);
  const carAt = at(8, (edge + front) / 2);
  const motoAt = at(-1.5, edge + 4);
  return {
    root, colliders, interactables, zones, homeSolid, shopSolid: world2.shopSolid, rowSolids: world2.rowSolids, dealers: world2.dealers,
    flat: { floor: flatFloor, wallMat: flatWallMat },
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
  };
}
