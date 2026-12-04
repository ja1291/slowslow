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

// ---- textures for the 三合院's main door (James 2026-12-05) ----
const SIGN_FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// one leaf of the door: red lacquer, a darker rail round it, rows of brass studs
function gateLeafTexture() {
  return canvasTexture(128, 296, (g) => {
    g.fillStyle = '#b3271e';
    g.fillRect(0, 0, 128, 296);
    g.strokeStyle = '#8c1c16';
    g.lineWidth = 6;
    g.strokeRect(7, 7, 114, 282);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
      const x = 28 + c * 24;
      const y = 36 + r * 45;
      g.fillStyle = '#8a6a1c';
      g.beginPath(); g.arc(x + 1, y + 1.5, 6.5, 0, 7); g.fill();
      g.fillStyle = '#e6b93f';
      g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
      g.fillStyle = '#f6dc84';
      g.beginPath(); g.arc(x - 1.5, y - 2, 2.2, 0, 7); g.fill();
    }
  });
}
// the 匾額: gold characters on dark wood
function plaqueTexture(text) {
  return canvasTexture(512, 144, (g) => {
    g.fillStyle = '#2f1d12';
    g.fillRect(0, 0, 512, 144);
    g.strokeStyle = '#c99a2e';
    g.lineWidth = 4;
    g.strokeRect(12, 12, 488, 120);
    g.fillStyle = '#f0c95a';
    g.font = `900 80px ${SIGN_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 76);
  });
}
// one strip of a 春聯: the line written downward, black on red
function coupletTexture(text) {
  const n = text.length;
  return canvasTexture(64, 300, (g) => {
    g.fillStyle = '#cf3528';
    g.fillRect(0, 0, 64, 300);
    g.strokeStyle = '#e8b84a';
    g.lineWidth = 2;
    g.strokeRect(3, 3, 58, 294);
    g.fillStyle = '#1f1410';
    g.font = `bold 34px ${SIGN_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) g.fillText(text[i], 32, 14 + ((i + 0.5) * 272) / n + 1);
  });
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
    const spans = [[shellNL, room ? room.x0 - 1 : -14.5, -2.5], [shellNR, 2.5, room ? room.x1 + 1 : 14.5]];
    for (const [s, a, b] of spans) {
      s.mesh.scale.x = (b - a) / 12;
      s.mesh.position.x = HOME.x + (a + b) / 2;
    }
  }
  const flatDoorBox = box(0, -10.4, 5, 0.6, 6, C.door, { occluder: true, name: 'flatDoor' });
  // (a bare shell since James 2026-12-04: windows, rooms, floors and furniture are all the
  // player's, see build.js and home.js)
  bound(-15, 15, 10.2, 11.5);
  bound(-15, 15, -11.5, -10.2);

  zone('home', -14, 14, -10, 10, '我們家，三合院的正身。左邊是大房間，右邊是客廳。');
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
  const homeGroup = new THREE.Group();
  homeGroup.name = 'sanheyuan';
  root.add(homeGroup);
  // a local frame for the compound: x along the street, z away from it
  const [ox, oz] = at(0, front);
  homeGroup.position.set(ox, 0, oz);
  // (local x = along u, local z = along n): build the basis by hand. Depending on the street it
  // can come out mirrored; three.js copes with that (it flips the face winding), only text needs
  // turning back round
  homeGroup.matrixAutoUpdate = false;
  homeGroup.matrix.set(u[0], 0, n[0], ox, 0, 1, 0, 0, u[1], 0, n[1], oz, 0, 0, 0, 1);
  const mirrored = u[0] * n[1] - n[0] * u[1] < 0;
  const hm = (c) => toon(c);
  const brick = hm('#b8614a');
  const plaster = hm('#efe6d6');
  const tile = hm('#a5492f');
  const tileDark = hm('#7e3523');
  const wood = hm('#8a5a3a');
  const lattice = hm('#5e3b25');
  const part = (geo, mat, x, y, z, parent = homeGroup) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const granite = hm('#cbc4b6');
  const glaze = hm('#3f8f6a');
  const gold = hm('#e2b23a');
  const dim = hm('#2e211b');
  // a gabled building: brick walls with a plaster band, a tiled roof, swallowtail ridge ends;
  // x0..x1 along the street, z0..z1 away from it, the ridge along `ridge` ('x' or 'z').
  // opt.into: add to that group; opt.ends [low, high]: 0 where that end of the ridge runs into a
  // taller building (no overhang, no tail, no gable)
  function hall(x0, x1, z0, z1, h, ridge, doors, opt = {}) {
    const g = opt.into || new THREE.Group();
    if (!opt.into) homeGroup.add(g);
    const ends = opt.ends || [1, 1];
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    part(Bx(w, h, d), brick, cx, h / 2, cz, g);
    part(Bx(w + 0.1, 0.9, d + 0.1), plaster, cx, 0.45, cz, g);
    // roof: two slopes and a ridge
    const span = ridge === 'x' ? d : w;
    const o0 = ends[0] ? 0.6 : 0;
    const o1 = ends[1] ? 0.6 : 0;
    const len = (ridge === 'x' ? w : d) + o0 + o1;
    const mid = (o1 - o0) / 2; // (the roof's middle, along the ridge, when one end has no overhang)
    const rise = 2.2;
    const slope = Math.hypot(span / 2 + 0.8, rise);
    const tilt = Math.atan2(rise, span / 2 + 0.8);
    for (const sd of [-1, 1]) {
      const r = part(ridge === 'x' ? Bx(len, 0.3, slope) : Bx(slope, 0.3, len), tile, 0, 0, 0, g);
      if (ridge === 'x') { r.position.set(cx + mid, h + rise / 2, cz + sd * (span / 4 + 0.2)); r.rotation.x = sd * tilt; } else { r.position.set(cx + sd * (span / 4 + 0.2), h + rise / 2, cz + mid); r.rotation.z = -sd * tilt; }
    }
    const b0 = ends[0] ? 0.2 : 0;
    const b1 = ends[1] ? 0.2 : 0;
    const bar = part(ridge === 'x' ? Bx(len + b0 + b1, 0.4, 0.5) : Bx(0.5, 0.4, len + b0 + b1), tileDark, cx, h + rise + 0.05, cz, g);
    if (ridge === 'x') bar.position.x = cx + mid + (b1 - b0) / 2; else bar.position.z = cz + mid + (b1 - b0) / 2;
    // swallowtail ends (燕尾): the ridge sweeps up in a curve at both ends, thinner toward the tip
    for (const sd of [-1, 1]) {
      if (!ends[sd < 0 ? 0 : 1]) continue;
      let px = ridge === 'x' ? (sd < 0 ? x0 - 0.8 : x1 + 0.8) : (sd < 0 ? z0 - 0.8 : z1 + 0.8);
      let py = h + rise + 0.05;
      let a = 0;
      for (const [L, da, t] of [[0.9, 0.3, 0.34], [0.8, 0.45, 0.26], [0.75, 0.4, 0.17]]) {
        a += da;
        const seg = part(ridge === 'x' ? Bx(L + 0.1, t, 0.42) : Bx(0.42, t, L + 0.1), tileDark, 0, 0, 0, g);
        const mx = px + (sd * Math.cos(a) * L) / 2;
        const my = py + (Math.sin(a) * L) / 2;
        if (ridge === 'x') { seg.position.set(mx, my, cz); seg.rotation.z = sd * a; } else { seg.position.set(cx, my, mx); seg.rotation.x = -sd * a; }
        px += sd * Math.cos(a) * L;
        py += Math.sin(a) * L;
      }
    }
    // gable walls: the triangle under each end of the roof
    const half = span / 2;
    const gy = (rise * 0.6) / (half + 0.8) - 0.05;
    const gs = new THREE.Shape();
    gs.moveTo(-half, -0.01);
    gs.lineTo(-half, gy);
    gs.lineTo(0, rise - 0.14);
    gs.lineTo(half, gy);
    gs.lineTo(half, -0.01);
    gs.closePath();
    const gg = new THREE.ExtrudeGeometry(gs, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1);
    for (const sd of [-1, 1]) {
      if (!ends[sd < 0 ? 0 : 1]) continue;
      const m = part(gg, brick, 0, 0, 0, g);
      if (ridge === 'x') { m.rotation.y = Math.PI / 2; m.position.set(sd < 0 ? x0 + 0.1 : x1 - 0.1, h, cz); } else m.position.set(cx, h, sd < 0 ? z0 + 0.1 : z1 - 0.1);
    }
    // doors and windows on the side facing the 埕
    for (const dd of doors) {
      const [px, pz, face, kind] = dd;
      const ww = kind === 'door' ? 2.6 : 2.2;
      const hh = kind === 'door' ? 3.4 : 1.6;
      const y = kind === 'door' ? hh / 2 : 2.4;
      const fx = face === 'x';
      const box = (a, hgt, t) => (fx ? Bx(t, hgt, a) : Bx(a, hgt, t)); // a: along the wall, t: out of it
      const off = (k) => [px + (fx ? 0 : k), pz + (fx ? k : 0)];
      const piece = part(box(ww, hh, 0.2), kind === 'door' ? wood : dim, px, y, pz, g);
      if (kind === 'door') {
        g.userData.doors = [...(g.userData.doors || []), { mesh: piece, axis: fx ? 'z' : 'x', width: ww }];
        // a stone frame: two jambs and a lintel
        for (const k of [-1, 1]) part(box(0.24, hh, 0.3), granite, off(k * (ww / 2 + 0.12))[0], hh / 2, off(k * (ww / 2 + 0.12))[1], g);
        part(box(ww + 0.8, 0.3, 0.34), granite, px, hh + 0.15, pz, g);
      } else {
        // 竹節窗: a stone frame round green-glazed bars
        for (const k of [-1, 1]) part(box(0.16, hh + 0.32, 0.3), granite, off(k * (ww / 2 + 0.08))[0], y, off(k * (ww / 2 + 0.08))[1], g);
        for (const k of [-1, 1]) part(box(ww + 0.5, 0.18, 0.34), granite, px, y + k * (hh / 2 + 0.09), pz, g);
        const out = fx ? -Math.sign(px) * 0.1 : -0.1; // (the bars stand in front of the dark, toward the 埕)
        for (let k = -2; k <= 2; k++) {
          const [bx, bz] = off(k * 0.4);
          part(new THREE.CylinderGeometry(0.075, 0.075, hh, 8), glaze, bx + (fx ? out : 0), y, bz + (fx ? 0 : out), g);
          for (const yy of [-0.4, 0, 0.4]) part(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), glaze, bx + (fx ? out : 0), y + yy, bz + (fx ? 0 : out), g); // the bamboo joints
        }
      }
    }
    return g;
  }
  // 正身 at the back, the two 護龍 wings. The 正身 is three bays (James 2026-12-05, "讓他看起來像真的
  // 三合院"): the 正廳 in the middle is taller with its own swallowtail ridge, a lower bay either side.
  const MAIN = [-14, 14, 12, 20];
  const WL = [-14, -8, 0, 12];
  const WR = [8, 14, 0, 12];
  const BAY = 4.4;
  const ZF = 11.9; // the face of the middle bay (a hand's width proud of the side bays)
  const mainG = hall(-BAY, BAY, ZF, MAIN[3], 5.6, 'x', []);
  hall(MAIN[0], -BAY, MAIN[2], MAIN[3], 4.6, 'x', [[-6.3, 11.9, 'z', 'window']], { into: mainG, ends: [1, 0] });
  hall(BAY, MAIN[1], MAIN[2], MAIN[3], 4.6, 'x', [[6.3, 11.9, 'z', 'window']], { into: mainG, ends: [0, 1] });
  const leftG = hall(...WL, 4.0, 'z', [[-7.9, 4, 'x', 'window'], [-7.9, 9, 'x', 'door']]);
  const rightG = hall(...WR, 4.0, 'z', [[7.9, 4, 'x', 'window'], [7.9, 9, 'x', 'door']]);
  // ---- the main door (正門): two red leaves in a stone frame, a threshold and drum stones, the
  // 匾額 over the lintel, 春聯 either side, lanterns under the eave ----
  const DW = 3.2;
  const DH = 3.5;
  const facing = (m) => { m.rotation.y = Math.PI; if (mirrored) m.scale.x = -1; return m; }; // (text reads the right way round)
  const board = (tex, w2, h2, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(x, y, z);
    mainG.add(facing(m));
    return m;
  };
  // the stone skirt along the bay, either side of the door
  for (const sd of [-1, 1]) part(Bx(BAY - DW / 2 - 0.3, 1.1, 0.2), granite, sd * (BAY + DW / 2 + 0.3) / 2, 0.55, ZF - 0.02, mainG);
  part(Bx(BAY * 2, 0.3, 0.12), plaster, 0, 5.45, ZF - 0.02, mainG); // the plaster band under the eave
  // the dim hall behind the doors: what shows when they swing in
  const hallDark = new THREE.Mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshBasicMaterial({ color: '#241812' }));
  hallDark.position.set(0, DH / 2, ZF - 0.05);
  hallDark.rotation.y = Math.PI;
  mainG.add(hallDark);
  const leafMat = new THREE.MeshLambertMaterial({ map: gateLeafTexture() });
  const gateLeaves = [-1, 1].map((sd) => {
    const m = part(Bx(DW / 2 - 0.02, DH - 0.04, 0.1), leafMat, (sd * DW) / 4, DH / 2, ZF - 0.2, mainG);
    // 門環: a ring on a boss, near the meeting edge
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), gold);
    boss.position.set(-sd * (DW / 4 - 0.3), -0.05, -0.06);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 16), gold);
    ring.position.set(-sd * (DW / 4 - 0.3), -0.2, -0.09);
    m.add(boss, ring);
    return { mesh: m, side: sd };
  });
  for (const sd of [-1, 1]) part(Bx(0.36, DH, 0.36), granite, sd * (DW / 2 + 0.18), DH / 2, ZF - 0.14, mainG); // jambs
  part(Bx(DW + 1.1, 0.42, 0.42), granite, 0, DH + 0.21, ZF - 0.15, mainG); // lintel
  part(Bx(DW, 0.22, 0.26), granite, 0, 0.11, ZF - 0.4, mainG); // 門檻
  const step = part(Bx(DW + 2.4, 0.08, 1.5), granite, 0, 0.04, ZF - 0.95, mainG); // the stone step
  step.castShadow = false;
  for (const sd of [-1, 1]) {
    // 抱鼓石: a drum on a block, either side of the door
    part(Bx(0.5, 0.36, 0.56), granite, sd * (DW / 2 + 0.2), 0.18, ZF - 0.58, mainG);
    const drum = part(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 18), granite, sd * (DW / 2 + 0.2), 0.68, ZF - 0.58, mainG);
    drum.rotation.z = Math.PI / 2;
  }
  // 橫批 on the lintel, the 匾額 above it
  board(signTexture('歲歲平安', '#c8352c', '#2a1712', 256, 44), 1.9, 0.33, 0, DH + 0.21, ZF - 0.37);
  part(Bx(3.7, 1.1, 0.14), gold, 0, 4.56, ZF - 0.08, mainG);
  board(plaqueTexture('林慢慢的家'), 3.56, 0.96, 0, 4.56, ZF - 0.16);
  // 春聯: 上聯 on the right as you face the door
  const right = mirrored ? 1 : -1;
  board(coupletTexture('慢慢走路平安到'), 0.62, 2.8, right * (DW / 2 + 0.8), 2.56, ZF - 0.02);
  board(coupletTexture('好好吃飯福氣來'), 0.62, 2.8, -right * (DW / 2 + 0.8), 2.56, ZF - 0.02);
  // red lanterns under the eave
  const lanternRed = hm('#d63a2a');
  for (const sd of [-1, 1]) {
    const lx = sd * (BAY - 0.75);
    const lz = ZF - 0.5;
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), dim, lx, 5.25, lz, mainG);
    const body = part(new THREE.SphereGeometry(0.42, 14, 10), lanternRed, lx, 4.45, lz, mainG);
    body.scale.y = 1.12;
    for (const k of [-1, 1]) part(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12), gold, lx, 4.45 + k * 0.46, lz, mainG);
    part(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 6), gold, lx, 3.7, lz, mainG);
  }
  // the 埕: brick paving between the wings, open to the street
  const yardTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g2 = c.getContext('2d');
    g2.fillStyle = '#c98466';
    g2.fillRect(0, 0, 64, 64);
    g2.fillStyle = '#b06f53';
    for (let r = 0; r < 4; r++) { g2.fillRect(0, r * 16, 64, 1); for (let k = 0; k < 4; k++) g2.fillRect(((k * 16 + (r % 2) * 8) % 64), r * 16, 1, 16); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(7, 3);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const yard = part(new THREE.PlaneGeometry(28, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: yardTex }), 0, 0.035, 6);
  yard.castShadow = false;
  // a water jar and a bench in the 埕
  part(new THREE.CylinderGeometry(0.8, 0.6, 1.4, 12), hm('#6b5545'), -5.5, 0.7, 9);
  part(Bx(3, 0.25, 0.9), wood, 4.5, 1.0, 9.5);
  for (const x of [3.3, 5.7]) part(Bx(0.25, 1.0, 0.8), wood, x, 0.5, 9.5);
  // the vegetable garden on the right: a bamboo fence round three plots and a tap
  const FARM = { x0: 16.5, x1: 27.5, z0: -1, z1: 16 };
  const bamboo = hm('#c9b26a');
  for (const [x0, z0, x1, z1] of [[FARM.x0, FARM.z0, FARM.x1, FARM.z0], [FARM.x1, FARM.z0, FARM.x1, FARM.z1], [FARM.x0, FARM.z1, FARM.x1, FARM.z1], [FARM.x0, FARM.z0 + 3, FARM.x0, FARM.z1]]) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const rail = part(Bx(x0 === x1 ? 0.15 : L, 0.15, x0 === x1 ? L : 0.15), bamboo, (x0 + x1) / 2, 1.0, (z0 + z1) / 2);
    void rail;
    for (let t = 0; t <= L; t += 1.4) part(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 6), bamboo, x0 + ((x1 - x0) * t) / L, 0.7, z0 + ((z1 - z0) * t) / L);
  }
  part(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 6), hm('#9aa3ab'), 17.6, 0.65, 15.2);
  part(Bx(0.6, 0.15, 0.15), hm('#9aa3ab'), 17.8, 1.3, 15.2);
  world2.farm = {
    // plot centres (world), each 9 along the street by 3.6 deep, and the frame to draw them in
    plots: [2.5, 7.5, 12.5].map((z) => { const [x, zz] = at(22, front + z); return { x, z: zz, w: 9, d: 3.6, angle: Math.atan2(u[0], u[1]) }; }),
    u, n,
  };
  homeGroup.updateMatrixWorld(true);
  // solids: the 正身 and the two wings (the 埕 and the garden stay open)
  const solidOf = ([x0, x1, z0, z1], h, mesh) => {
    const pp = [at(x0, front + z0), at(x1, front + z0), at(x1, front + z1), at(x0, front + z1)];
    return { poly: pp, min: { x: Math.min(...pp.map((q) => q[0])), y: 0, z: Math.min(...pp.map((q) => q[1])) }, max: { x: Math.max(...pp.map((q) => q[0])), y: h, z: Math.max(...pp.map((q) => q[1])) }, enabled: true, occluder: true, mesh };
  };
  const homeSolid = solidOf(MAIN, 7, mainG);
  world2.homeExtra = [solidOf(WL, 6.2, leftG), solidOf(WR, 6.2, rightG)];
  const poly = homeSolid.poly;
  void poly;
  // apron (driveway) in front with the parking box
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(30, front - edge).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9d4cb' }));
  apron.rotation.y = angle;
  const [ax, az] = at(0, (edge + front) / 2);
  apron.position.set(ax, 0.03, az);
  root.add(apron);
  for (const a2 of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2f2ee' }));
    line.rotation.y = angle;
    const [lx, lz] = at(8 + a2 * 6.5, (edge + front) / 2);
    line.position.set(lx, 0.04, lz);
    root.add(line);
  }

  add({
    name: 'lobbyIn', x: at(0, front + 10)[0], z: at(0, front + 10)[1], r: 3.4, label: '進屋',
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
  const lobbyOut = at(0, front + 8.5);
  const carAt = at(8, (edge + front) / 2);
  const motoAt = at(-1.5, edge + 4);
  return {
    root, colliders, interactables, zones, homeSolid, shopSolid: world2.shopSolid, rowSolids: [...(world2.homeExtra || []), ...world2.rowSolids], dealers: world2.dealers, farm: world2.farm,
    flat: { floor: flatFloor, wallMat: flatWallMat, setRoom: setFlatRoom },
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
    homeFrame: { at, front, u, n },
    doorMeshes: { flat: { mesh: flatDoorBox.mesh, axis: 'x', width: 5 }, main: { leaves: gateLeaves, axis: 'x', width: DW / 2 - 0.02 } },
  };
}
