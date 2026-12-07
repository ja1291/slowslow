import { play } from './sfx.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOME } from './world.js';
import { shellOf } from './build.js';
import { bag } from './hotel.js';
import { STAIR_SPOTS, UP_IDS, spotOfRect, jobOf } from './sanheyuan.js';

// The way up to the 三合院's second floor (James 2026-12-06 三合院擴建). Everything indoors that the
// second floor adds is in this file:
//  - in the 正身: the flight of ten treads the cat really walks up (one solid each), 「上二樓」 at
//    its foot, on every tread and at the top;
//  - in 正身二樓 (`home:up`): the stairwell with its rail, 「下樓」, and the two doorways into the
//    wing rooms 左護龍二樓 / 右護龍二樓 (`home:upL`, `home:upR`), which are left by their own door;
//  - while the crew is building the floor: the stair's place chalked on the 正身's floor (nothing
//    solid, nothing moved: sanheyuan.js moves the furniture at the boot after she opens the floor);
//  - for the crew's picker: the three candidate places outlined on the real floor (showSpots).
// The three rooms are ordinary layouts of the house (realty.js `home:up` …): 布置, 施工, saving all
// work in them as in a wing. Travel between floors is a fade, with the layout swapped in the dark.
//
// Keyed on the HOUSES, never on the tier: the flight is where the 正身's house.stairs[0] is, the
// stairwell where home:up's house.stairs[0] is (sanheyuan.js spotOfRect). Each floor is drawn and
// landed on from its own house, so a damaged pair still works. She can always get down and out:
// 「下樓」 is offered whenever 正身二樓 is showing, and a travel whose room is missing ends at the
// 正身's door.

const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
// One tread up. The cat steps onto a solid whose top is at most player.js STEP (0.45) above her feet,
// but her feet are a hair under the tread she stands on when that is asked (gravity is applied first,
// up to 0.003 a step), so a rise of exactly 0.45 cannot be walked: 0.44 can, up and down, no jump.
const RISE = 0.44;
const TREADS = 10;
const WIDTH = 2.6;
// Review round 1 (James 2026-12-06 三合院擴建):
// The high end of the flight is closed. A balustrade is drawn across it, and behind the balustrade
// stands a solid STOP_UP higher than the top tread: more than she can jump (about 3.75), so holding
// the stick up the stairs ends ON the top tread with 「上二樓」 on the button, never on the floor
// behind the flight.
const STOP = 0.1; // how thick, inside the last tread
const STOP_UP = 4.4;
// how far past a tread's edge her middle can be while she still stands on it (player.js asks the
// ground RADIUS * 0.6 = 0.36 round her): the button follows her that far
const REACH = 0.4;
// the floor in front of the first step, where the stairs are THE thing to press: as deep as a
// spot's `foot`, the flight's width, a little more all round
const FOOT_DEEP = 2;
const FOOT_PAD = 0.25;
// (lead's ruling 5b, James 2026-12-06 三合院擴建) ...narrowed: on the FLOOR the stairs take the button
// outright only on the strip right in front of the first step, FRONT deep and FRONT_IN inside the
// flight's width, and only while she faces up the flight. Beside the foot, or turned toward a lamp
// or a bowl standing there, the ordinary rule decides, and a usable piece she is in the reach of
// keeps its own button. (The stairs are still offered all over FOOT_DEEP by the ordinary rule.)
const FRONT = 1.3; // (deep enough to hold at1, 1.0 in front of the first step, where 「下樓」 puts her)
const FRONT_IN = 0.15;
// Walking carries her between floors (lead's ruling 1, James 2026-12-06 三合院擴建):
const ARRIVE = 1.5; // seconds after coming onto a floor in which no travel begins by itself
const WELL_IN = 0.3; // how far into the stairwell's opening her middle is before she is taken down
const RAIL_H = 1.46; // the rail round the stairwell upstairs: solid on its three closed sides
const RAIL_T = 0.12;
const GHOST = 0.5; // the flight's opacity while it stands between the camera and the cat
const NAMES = { up: '正身二樓', upL: '左護龍二樓', upR: '右護龍二樓' };
const DOOR = [0, -7.5, 0]; // world.places.flat: inside the front door

const C = {
  plaster: '#e9e2d2', plaster2: '#ddd4c0', wood: '#8a5a3a', woodDark: '#6e4628', woodLight: '#a8754c',
  dark: '#2b2622', pit: '#1c1a18', chalk: '#f4e7b0', amber: '#f0a030', blue: '#4f8fd0', red: '#c8382e', gold: '#e8c36a',
};

const texCache = new Map();
function textTex(text, bg, fg = '#ffffff') {
  const key = `${text}|${bg}|${fg}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 80);
  g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  g.lineWidth = 3;
  g.strokeRect(5, 5, 246, 70);
  g.fillStyle = fg;
  g.font = `bold 40px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 43);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

// the picker's letters (reno.js LETTER), in STAIR_SPOTS' order, as round badges on the floor
const PICK_LETTER = ['甲', '乙', '丙'];
function badgeTex(text, bg) {
  const key = `badge|${text}|${bg}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fillStyle = bg; g.fill();
  g.lineWidth = 8; g.strokeStyle = '#ffffff'; g.stroke();
  g.fillStyle = '#ffffff'; g.font = `bold 68px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

// A spot's own frame: u runs up the flight (0 at the first step), v from the wall side (0) to the
// room side (WIDTH). Both known spots are a plain turn of the set's axes (dir [1, 0] against the
// north wall, dir [0, 1] against the east wall).
function frameOf(sp) {
  const [dx, dz] = sp.dir;
  const b = sp.body;
  const vx = -dz;
  const vz = dx;
  const ox = dx > 0 ? b[0] : dx < 0 ? b[1] : vx < 0 ? b[1] : b[0];
  const oz = dz > 0 ? b[2] : dz < 0 ? b[3] : vz < 0 ? b[3] : b[2];
  const len = dx ? b[1] - b[0] : b[3] - b[2];
  return { ox, oz, dx, dz, vx, vz, len, depth: len / TREADS, rot: Math.atan2(-dz, dx) };
}
const facing = (dx, dz) => Math.atan2(dx, dz);

export function createUpstairs(scene, { world, city, save, realty, home, build, player, thoughts, camera = null, reno = () => null, fade, land, heading = null }) {
  const H = HOME.x;
  Object.assign(realty.roomNames, NAMES);

  // (both are asked every frame by the things to press: the answer is kept for as long as the
  // house carries the same rect, so nothing is allocated between two changes of the house)
  const kept = (rectNow) => { let key; let val = null; return () => { const r = rectNow(); if (r !== key) { key = r; val = spotOfRect(r); } return val; }; };
  const flightSpot = kept(() => realty.homeHouse()?.stairs?.[0]); // where the flight stands in the 正身, or null
  const wellSpot = kept(() => (realty.active === 'home:up' ? save.data.house : realty.houseOf('home:up'))?.stairs?.[0]); // where the stairwell is upstairs, or null
  const frames = new Map();
  const frame = (sp) => { let f = frames.get(sp); if (!f) { f = frameOf(sp); frames.set(sp, f); } return f; };
  const built = () => realty.hasRoom('home', 'up') && !!flightSpot();
  const isUp = (id) => UP_IDS.includes(id);
  // the job on the second floor, while it runs (reno.js is the flow; this file only chalks the site)
  let fakeJob; // (tests: debug.setJob)
  const spotBy = (id) => (typeof id === 'string' && Object.hasOwn(STAIR_SPOTS, id) ? STAIR_SPOTS[id] : null);
  const job2 = () => { const j = fakeJob !== undefined ? fakeJob : jobOf(save.data); return j && (fakeJob !== undefined || j.tier === 2) && spotBy(j.stair) ? j : null; };

  // ---------------------------------------------------------------- what is drawn
  const group = new THREE.Group();
  group.position.set(H, 0, 0);
  scene.add(group);
  const flightMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const wellMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const chalkMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false });
  // the picker's outlines are drawn OVER whatever stands on them (furniture, 拉拉): they are a plan
  // laid on the room, looked at while choosing (review round 1, James 2026-12-06 三合院擴建)
  const pickMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
  let solids = [];
  let flight = null; // { mesh, f (frameOf), sp } while the flight is drawn
  let ghost = 1; // the flight's opacity now
  let spotsShown; // undefined = not shown; else the selected id (or null)
  let lastCode = -1;

  function sign(text, bg, w, x, y, z, ry, side = THREE.FrontSide) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3125), new THREE.MeshBasicMaterial({ map: textTex(text, bg), side }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
    return m;
  }
  // several plates of one text as ONE mesh (one draw call): each { w, x, y, z, ry, both? }; `both`
  // = readable from behind as well (a second face turned round, not the first one mirrored)
  function plates(text, bg, list) {
    const geos = [];
    for (const q of list) for (const turn of q.both ? [0, Math.PI] : [0]) {
      const g = new THREE.PlaneGeometry(q.w, q.w * 0.3125);
      const a = q.ry + turn;
      g.rotateY(a);
      g.translate(q.x + Math.sin(a) * 0.012, q.y, q.z + Math.cos(a) * 0.012);
      geos.push(g);
    }
    const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ map: textTex(text, bg) }));
    for (const g of geos) g.dispose();
    group.add(m);
    return m;
  }
  // local (u, v) of a spot's frame → the set's (x, z)
  const toX = (f, u, v) => f.ox + f.dx * u + f.vx * v;
  const toZ = (f, u, v) => f.oz + f.dz * u + f.vz * v;

  // the flight: ten plaster blocks from the floor up, a wooden tread on each, newel posts and a
  // handrail on the room side; what says "this goes upstairs" is a doorway on the wall behind its
  // top (spot.portal) or, where that wall is a window, a sign hanging from the top post
  function drawFlight(sp) {
    const f = frameOf(sp);
    const b = bag();
    const d = f.depth;
    for (let k = 1; k <= TREADS; k++) {
      const top = k * RISE;
      b.box(d, top - 0.07, WIDTH, (k - 0.5) * d, (top - 0.07) / 2, WIDTH / 2, k % 2 ? C.plaster : C.plaster2);
      b.box(d + 0.06, 0.08, WIDTH + 0.06, (k - 0.5) * d - 0.03, top - 0.04, WIDTH / 2 + 0.03, k % 2 ? C.wood : C.woodDark);
      // one solid a tread, from the floor to its top (k * RISE: each one step above the one before)
      const u0 = (k - 1) * d;
      const u1 = k * d;
      const xa = toX(f, u0, 0); const xb = toX(f, u1, WIDTH);
      const za = toZ(f, u0, 0); const zb = toZ(f, u1, WIDTH);
      solids.push({ min: new THREE.Vector3(H + Math.min(xa, xb), 0, Math.min(za, zb)), max: new THREE.Vector3(H + Math.max(xa, xb), top, Math.max(za, zb)), enabled: true, stair: k });
    }
    // rail on the room side: balusters on every tread, a sloping handrail over them
    const rv = WIDTH - 0.08;
    for (let k = 1; k <= TREADS; k++) for (const o of [0.3, 0.7]) b.box(0.07, 1.0, 0.07, (k - 1 + o) * d, k * RISE + 0.5, rv, C.woodLight);
    {
      // The long side toward the room and the high end read as a STAIRCASE, not as a plaster block
      // (lead's ruling, James 2026-12-06 三合院擴建: from behind, the flight at `right` was a blank
      // box with a rail on top). All in this one merged mesh:
      //  - a wooden stringer along the slope, proud of the plaster, with each tread's end as a nosing on it;
      //  - under it wooden panelling: a skirting, battens up to the stringer;
      //  - the high end panelled the same way, so the back of the top tread is a piece of joinery.
      const slope = Math.atan2(RISE, d);
      const run = TREADS * d;
      const sv = WIDTH + 0.035; // just outside the room-side face
      b.box(Math.hypot(run, TREADS * RISE) - 0.15, 0.34, 0.07, run / 2, (TREADS * RISE) / 2 + 0.05, sv, C.wood, [0, 0, slope]);
      for (let k = 1; k <= TREADS; k++) b.box(d + 0.1, 0.1, 0.16, (k - 0.5) * d - 0.03, k * RISE - 0.04, WIDTH + 0.06, k % 2 ? C.woodLight : C.wood);
      b.box(run, 0.2, 0.05, run / 2, 0.1, sv - 0.01, C.woodDark); // skirting
      for (let k = 2; k <= TREADS; k++) { const u = (k - 0.5) * d; const top = (k - 0.5) * RISE - 0.16; if (top > 0.35) b.box(0.08, top - 0.2, 0.04, u, 0.2 + (top - 0.2) / 2, sv - 0.015, C.woodDark); }
      // the high end: skirting, a rail at mid height and under the top tread, four stiles
      const top = TREADS * RISE;
      const eu = f.len + 0.03;
      b.box(0.05, 0.2, WIDTH, eu, 0.1, WIDTH / 2, C.woodDark);
      for (const y of [top * 0.5, top - 0.2]) b.box(0.05, 0.14, WIDTH, eu, y, WIDTH / 2, C.wood);
      for (let i = 0; i <= 3; i++) b.box(0.05, top - 0.1, 0.12, eu, (top - 0.1) / 2, 0.06 + (i * (WIDTH - 0.12)) / 3, C.wood);
      b.box(0.14, 0.1, WIDTH + 0.12, f.len + 0.02, top - 0.04, WIDTH / 2 + 0.03, C.woodLight); // the top tread's nosing over it
    }
    b.box(0.2, RISE + 1.25, 0.2, 0.12, (RISE + 1.25) / 2, rv, C.wood); // the newel post at the foot
    const run = (TREADS - 1) * d;
    const rise = (TREADS - 1) * RISE;
    b.box(Math.hypot(run, rise) + 0.5, 0.12, 0.14, f.len / 2, (TREADS + 1) * RISE / 2 + 1.02, rv, C.wood, [0, 0, Math.atan2(rise, run)]);
    const postTop = sp.portal ? TREADS * RISE + 1.25 : 6.5;
    b.box(0.2, postTop, 0.2, f.len - 0.12, postTop / 2, rv, C.wood); // ...and at the top
    {
      // the high end is closed: a post on the wall side, a rail across, balusters under it; and the
      // solid that stops her there (see STOP_UP)
      const top = TREADS * RISE;
      b.box(0.16, 1.25, 0.16, f.len - 0.12, top + 0.625, 0.1, C.wood);
      b.box(0.12, 0.12, WIDTH - 0.1, f.len - 0.12, top + 1.08, WIDTH / 2 - 0.02, C.wood);
      for (let v = 0.55; v < rv - 0.3; v += 0.45) b.box(0.07, 1.02, 0.07, f.len - 0.12, top + 0.51, v, C.woodLight);
      const xa = toX(f, f.len - STOP, 0); const xb = toX(f, f.len, WIDTH);
      const za = toZ(f, f.len - STOP, 0); const zb = toZ(f, f.len, WIDTH);
      solids.push({ min: new THREE.Vector3(H + Math.min(xa, xb), 0, Math.min(za, zb)), max: new THREE.Vector3(H + Math.max(xa, xb), top + STOP_UP, Math.max(za, zb)), enabled: true, stop: true });
    }
    // A flight that runs along a side wall has its doorway edge-on from the usual view (the camera
    // looks along that wall): a taller post at the foot carries a 「二樓」 plate over the first step,
    // readable from both ends of the flight.
    const gate = !!sp.portal && f.dz !== 0;
    if (gate) {
      b.box(0.2, 3.7 - (RISE + 1.25), 0.2, 0.12, (3.7 + RISE + 1.25) / 2, rv, C.wood);
      b.box(0.12, 0.12, 1.9, 0.12, 3.55, rv - 0.95, C.wood);
      for (const s of [0.4, 1.5]) b.box(0.04, 0.24, 0.04, 0.12, 3.38, rv - s, C.woodDark);
    }
    if (sp.portal) {
      // a doorway on the wall behind the last treads: frame, the dark of upstairs
      const top = TREADS * RISE;
      const cu = f.len - 0.7;
      b.box(2.2, 3.6, 0.06, cu, top + 1.8, -0.16, C.dark);
      for (const s of [-1.2, 1.2]) b.box(0.24, 3.75, 0.2, cu + s, top + 1.875, -0.1, C.wood);
      b.box(2.64, 0.26, 0.2, cu, top + 3.73, -0.1, C.wood);
      b.box(2.2, 0.1, 0.5, cu, top - 0.05, 0.05, C.woodDark); // its sill, level with the landing
    } else {
      // a short arm from the top post, the sign under it
      b.box(1.9, 0.12, 0.12, f.len + 0.75, 6.3, rv, C.wood);
      for (const s of [0.25, 1.35]) b.box(0.04, 0.22, 0.04, f.len + s, 6.14, rv, C.woodDark);
    }
    const m = b.mesh(flightMat);
    m.position.set(f.ox, 0, f.oz);
    m.rotation.y = f.rot;
    m.castShadow = true;
    m.receiveShadow = false;
    group.add(m);
    const ry = Math.atan2(f.vx, f.vz); // facing the room
    if (sp.portal) {
      const cu = f.len - 0.7;
      const list = [{ w: 1.6, x: toX(f, cu, -0.04), y: TREADS * RISE + 2.95, z: toZ(f, cu, -0.04), ry }];
      // (the plate over the first step: toward the foot, and toward whoever looks down the flight)
      if (gate) list.push({ w: 1.5, x: toX(f, 0.12, rv - 0.95), y: 3.02, z: toZ(f, 0.12, rv - 0.95), ry: Math.atan2(-f.dx, -f.dz), both: true });
      plates('二樓', '#8a3a2a', list);
    } else sign('二樓', '#8a3a2a', 1.5, toX(f, f.len + 0.8, rv), 5.78, toZ(f, f.len + 0.8, rv), ry, THREE.DoubleSide);
    flight = { mesh: m, f, sp };
    ghost = 1;
    setGhost(1);
  }

  // the stairwell upstairs: the dark of the opening, the top treads going down into it, a wooden
  // rail on the three closed sides (open toward the landing). Furniture and partitions are kept
  // off it by house.stairs.
  function drawWell(sp, b) {
    const f = frameOf(sp);
    const P = (w, h, dd, u, y, v, col) => { const sx = Math.abs(f.dx) * w + Math.abs(f.vx) * dd; const sz = Math.abs(f.dz) * w + Math.abs(f.vz) * dd; b.box(sx, h, sz, toX(f, u, v), y, toZ(f, u, v), col); };
    P(f.len, 0.05, WIDTH, f.len / 2, 0.025, WIDTH / 2, C.pit);
    for (let k = 0; k < 5; k++) P(0.5, 0.06, WIDTH - 0.5, f.len - 0.3 - k * 0.6, 0.075 - k * 0.006, WIDTH / 2, k % 2 ? C.woodDark : C.wood);
    // rails: the wall side, the room side, the low end (just inside the opening's edge, where their solids are)
    const t = RAIL_T / 2;
    for (const v of [t, WIDTH - t]) { P(f.len, 0.12, 0.12, f.len / 2, 1.4, v, C.wood); for (let u = t; u <= f.len + 0.01; u += (f.len - t) / 4) P(0.14, 1.4, 0.14, Math.min(u, f.len - 0.07), 0.7, v, C.woodLight); }
    P(0.12, 0.12, WIDTH, t, 1.4, WIDTH / 2, C.wood);
    P(0.14, 1.4, 0.14, t, 0.7, WIDTH / 2, C.woodLight);
    // The rail is solid on its three closed sides (review round 1, James 2026-12-06 三合院擴建: she
    // walked through it and stood over the opening). The end toward the landing stays open: stepping
    // onto the top treads from there is "going down", and 「下樓」 is on the button all over the well.
    for (const [u0, u1, v0, v1] of [[0, f.len, 0, RAIL_T], [0, f.len, WIDTH - RAIL_T, WIDTH], [0, RAIL_T, 0, WIDTH]]) {
      const xa = toX(f, u0, v0); const xb = toX(f, u1, v1);
      const za = toZ(f, u0, v0); const zb = toZ(f, u1, v1);
      solids.push({ min: new THREE.Vector3(H + Math.min(xa, xb), 0, Math.min(za, zb)), max: new THREE.Vector3(H + Math.max(xa, xb), RAIL_H, Math.max(za, zb)), enabled: true, rail: true });
    }
  }
  // a doorway of 正身二樓 into a wing room: the frame, the dark of the next room, its name over it
  // (the look of a built room's doorway in expand.js)
  function drawDoorway(e, sh, b) {
    const east = e.wall !== 'w';
    const x = east ? sh.x1 : sh.x0;
    const s = east ? -1 : 1; // into the room
    b.box(0.06, 4.2, 2.6, x + s * 0.05, 2.1, e.at, C.dark);
    for (const dz of [-1.45, 1.45]) b.box(0.3, 4.5, 0.3, x + s * 0.1, 2.25, e.at + dz, C.wood);
    b.box(0.3, 0.3, 3.2, x + s * 0.1, 4.4, e.at, C.wood);
    sign(NAMES[e.room] || '二樓', '#8a3a2a', 2.9, x + s * 0.13, 5.2, e.at, east ? -Math.PI / 2 : Math.PI / 2);
  }

  // chalk on the floor: a dashed outline round each rect, a row of step lines across the first
  const dashes = (b, r, col, t = 0.12, y = 0.035) => {
    const [x0, x1, z0, z1] = r;
    for (let x = x0; x < x1 - 0.05; x += 0.6) { const w = Math.min(0.36, x1 - x); for (const z of [z0, z1]) b.box(w, 0.012, t, x + w / 2, y, z, col); }
    for (let z = z0; z < z1 - 0.05; z += 0.6) { const w = Math.min(0.36, z1 - z); for (const x of [x0, x1]) b.box(t, 0.012, w, x, y, z + w / 2, col); }
  };
  function chalk(b, sp, col, steps, t) {
    dashes(b, sp.body, col, t);
    if (sp.foot) dashes(b, sp.foot, col, t);
    if (!steps) return;
    const f = frameOf(sp);
    for (let k = 1; k < TREADS; k++) { const u = k * f.depth; const sx = Math.abs(f.vx) * (WIDTH - 0.5) + Math.abs(f.dx) * 0.06; const sz = Math.abs(f.vz) * (WIDTH - 0.5) + Math.abs(f.dz) * 0.06; b.box(sx, 0.012, sz, toX(f, u, WIDTH / 2), 0.035, toZ(f, u, WIDTH / 2), col); }
    // an arrow up the flight
    const au = f.len / 2;
    const ax = Math.abs(f.dx) * 2.2 + Math.abs(f.vx) * 0.12;
    const az = Math.abs(f.dz) * 2.2 + Math.abs(f.vz) * 0.12;
    b.box(ax, 0.014, az, toX(f, au, WIDTH / 2), 0.04, toZ(f, au, WIDTH / 2), col);
  }
  // a round badge with the picker's letter standing in the middle of a place's flight, always
  // facing the camera (a sprite: readable whichever way she and the camera look, and from 布置's
  // view from above); one small sprite each, only while picking
  function badge(t, bg, sp) {
    const b = sp.body;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex(t, bg), transparent: true, depthWrite: false, depthTest: false }));
    m.center.set(0.5, 0);
    m.scale.set(1.4, 1.4, 1);
    m.position.set((b[0] + b[1]) / 2, 2.3, (b[2] + b[3]) / 2); // (above the cat's head: at floor height it hid her when she stood on a place)
    m.renderOrder = 11;
    group.add(m);
  }
  // a plate on the wall behind a site (under the window sill, over most furniture)
  function wallPlate(sp, text, bg, rosette, b) {
    const f = frameOf(sp);
    const u = f.len / 2;
    const ry = Math.atan2(f.vx, f.vz);
    sign(text, bg, 3.0, toX(f, u, -0.12), 3.3, toZ(f, u, -0.12), ry);
    if (rosette) {
      // 完工: a red rosette pinned on the plate's corner, two ribbon tails
      const x = toX(f, u + 1.5, -0.06);
      const z = toZ(f, u + 1.5, -0.06);
      const rot = [Math.PI / 2, 0, 0];
      const turn = Math.abs(f.vx) ? [0, 0, Math.PI / 2] : rot; // (flat against whichever wall it is)
      b.cyl(0.36, 0.36, 0.06, x, 3.85, z, C.red, 14, turn);
      b.cyl(0.17, 0.17, 0.08, x, 3.85, z, C.gold, 12, turn);
      const tw = Math.abs(f.dx) * 0.14 + Math.abs(f.vx) * 0.04;
      const td = Math.abs(f.dz) * 0.14 + Math.abs(f.vz) * 0.04;
      b.box(tw, 0.6, td, x - f.dx * 0.13, 3.38, z - f.dz * 0.13, C.red);
      b.box(tw, 0.5, td, x + f.dx * 0.13, 3.42, z + f.dz * 0.13, C.red);
    }
  }

  function clear() {
    for (const s of solids) city.solids.remove(s, s.min.x, s.min.z, s.max.x, s.max.z);
    solids = [];
    flight = null;
    for (const c of [...group.children]) { group.remove(c); if (!c.isSprite) c.geometry?.dispose(); if (c.material?.map) c.material.dispose(); } // (the textures are kept: texCache; a sprite's geometry is three's shared one)
  }
  const codeNow = () => { const j = job2(); return j ? (Object.keys(STAIR_SPOTS).indexOf(j.stair) + 1) * 2 + (j.ready ? 1 : 0) : 0; };
  function redraw() {
    clear();
    lastCode = codeNow();
    const a = realty.active;
    if (a === 'home') {
      const sp = built() ? flightSpot() : null;
      if (sp) {
        drawFlight(sp);
        city.addColliders(solids);
        return;
      }
      const j = job2();
      const picking = spotsShown !== undefined;
      if (!j && !picking) return;
      const b = bag();
      const wb = bag();
      let wn = 0;
      if (j) {
        const s = STAIR_SPOTS[j.stair];
        chalk(b, s, C.chalk, true);
        wallPlate(s, j.ready ? '二樓完工囉' : '樓梯預定地', j.ready ? '#a8322a' : '#5f7f9a', !!j.ready, wb);
        if (j.ready) wn++;
      } else {
        // the picker: all three outlined, the chosen one amber with 「樓梯」 on its wall, each with
        // its letter 甲 乙 丙 (the picker's names) on the floor, over the furniture
        Object.values(STAIR_SPOTS).forEach((s, i) => {
          const on = s.id === spotsShown;
          chalk(b, s, on ? C.amber : C.blue, on, 0.32); // (bold: they are looked at from across the room)
          if (on) wallPlate(s, '樓梯', '#c77a1c', false, wb);
          badge(PICK_LETTER[i], on ? '#a45f10' : '#3d6f9e', s);
        });
      }
      const m = b.mesh(j ? chalkMat : pickMat);
      m.renderOrder = j ? 2 : 10;
      group.add(m);
      if (wn) { const r = wb.mesh(wellMat); group.add(r); }
      return;
    }
    if (a === 'home:up') {
      const h = save.data.house;
      const sh = shellOf(h);
      const b = bag();
      const sp = wellSpot();
      if (sp) { drawWell(sp, b); city.addColliders(solids); }
      for (const e of h?.exits || []) if (NAMES[e.room]) drawDoorway(e, sh, b);
      const m = b.mesh(wellMat);
      m.castShadow = false;
      m.receiveShadow = false;
      group.add(m);
    }
  }

  // ---------------------------------------------------------------- the flight between the camera and the cat
  // A partition is hidden when it stands in the way (main.js updateFlatOccluders); the flight is
  // only made see-through, and only when the line from her to the camera really passes through it:
  // she is often ON it, and it must never vanish from under her feet.
  function setGhost(k) {
    const t = k < 0.995;
    if (flightMat.transparent !== t) { flightMat.transparent = t; flightMat.needsUpdate = true; }
    flightMat.opacity = t ? k : 1;
  }
  function between() {
    if (!flight || !camera || home.editing) return false;
    const f = flight.f;
    const px = player.pos.x - H;
    const py = player.pos.y + 0.8;
    const pz = player.pos.z;
    const cx = camera.position.x - H - px;
    const cy = camera.position.y - py;
    const cz = camera.position.z - pz;
    const L = Math.hypot(cx, cy, cz) || 1;
    for (let t = 0.9; t < L; t += 0.6) {
      const x = px + (cx * t) / L - f.ox;
      const z = pz + (cz * t) / L - f.oz;
      const u = x * f.dx + z * f.dz;
      const v = x * f.vx + z * f.vz;
      if (u < -0.2 || u > f.len + 0.2 || v < -0.3 || v > WIDTH + 0.3) continue;
      const y = py + (cy * t) / L;
      const top = Math.min(TREADS, Math.max(1, Math.ceil(u / f.depth))) * RISE + 1.0; // (the rail is part of it)
      if (y < top) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- travel
  // The layout is switched inside the dark. `at` is asked AFTER the switch, about the house that is
  // then showing. A room that is missing: realty.switchTo does nothing, and she ends at the 正身's
  // door instead of being left where there is no way on.
  const steps = (n) => { for (let i = 0; i < n; i++) setTimeout(() => play('step', false), i * 130); };
  // until when (performance.now(), ms) no travel begins, walked or pressed: from the moment the
  // layout is switched until ARRIVE wall-clock seconds after the fade has cleared
  let restUntil = 0;
  const resting = () => performance.now() < restUntil;
  const go = (id, at, line, sound = 4) => {
    // (lead's ruling 1: no travel within ARRIVE seconds of arriving, pressed or walked: a second tap
    // on 「上二樓」 / 「下樓」 just after the fade sent her straight back. Review round 1, James
    // 2026-12-06 三合院擴建)
    if (resting()) return false;
    const ok = fade(() => {
      realty.switchTo(id);
      if (realty.active !== id) { if (realty.active !== 'home') realty.switchTo('home'); land(world.places.flat); return; }
      const [x, z, face] = at();
      land({ pos: new THREE.Vector3(H + x, 0, z), heading: face });
      restUntil = Infinity; // (in the dark and while the picture comes back: nothing sends her straight back)
      if (line) thoughts.say(line);
    }, () => { if (restUntil === Infinity) restUntil = performance.now() + ARRIVE * 1000; }); // (the rest counts from when she can see the floor she came onto: a slow phone's fade-in took most of it)
    if (ok !== false) steps(sound);
    return ok;
  };
  const goUp = () => go('home:up', () => { const s = wellSpot(); return s ? [s.at2[0], s.at2[1], facing(s.dir[0], s.dir[1])] : DOOR; }, '二樓到了，木地板還有新木頭的味道。');
  const goDown = () => go('home', () => { const s = flightSpot(); return s ? [s.at1[0], s.at1[1], facing(-s.dir[0], -s.dir[1])] : DOOR; }, '回到樓下。');
  const enter = (k) => go(`home:${k}`, () => DOOR, `${NAMES[k]}。`, 2);
  // out of a wing room's own door, back beside the doorway she went through
  function leave() {
    const from = realty.room;
    return go('home:up', () => {
      const h = save.data.house;
      const sh = shellOf(h);
      const x = (h?.exits || []).find((e) => e.room === from);
      const east = x?.wall !== 'w';
      return x ? [east ? sh.x1 - 2.4 : sh.x0 + 2.4, x.at, east ? -Math.PI / 2 : Math.PI / 2] : DOOR;
    }, '回到正身二樓。', 2);
  }

  // ---------------------------------------------------------------- things to press
  // 「上二樓」: at the foot, on every tread and at the top. A `test`, not a radius: main.js skips an
  // ordinary interactable more than 1.6 above or below her, and she climbs to 4.4.
  //
  // `first` (review round 1, James 2026-12-06 三合院擴建; main.js nearestInteractable asks it before
  // anything else): on a tread and on the floor in front of the first step the stairs are THE thing
  // to press, whatever stands beside them. A lamp or a cat bed next to the flight counts as nearer
  // than anything (main.js: inside a furniture's rect is distance 0) and took the button on the
  // foot and the low treads; it still has every other side of itself. Round the foot zone (within
  // 2.2 of the first step) the stairs are offered by the ordinary rule, as before.
  const inRect = (p, r, pad) => { const x = p.x - H; return x > r[0] - pad && x < r[1] + pad && p.z > r[2] - pad && p.z < r[3] + pad; };
  const onFlight = (p, sp) => inRect(p, sp.body, REACH);
  const nearFoot = (p, sp) => { const f = frame(sp); return Math.hypot(p.x - H - toX(f, 0, WIDTH / 2), p.z - toZ(f, 0, WIDTH / 2)) < 2.2; };
  const atFoot = (p, sp) => { const f = frame(sp); const x = p.x - H - f.ox; const z = p.z - f.oz; const u = x * f.dx + z * f.dz; const v = x * f.vx + z * f.vz; return u > -FOOT_DEEP - FOOT_PAD && u < FOOT_PAD && v > -FOOT_PAD && v < WIDTH + FOOT_PAD; };
  const flightHere = (p) => (realty.active === 'home' && world.isFlat(p) && built() ? flightSpot() : null);
  // the strip in front of the first step, while she faces up the flight (`heading`: the cat's, from
  // main.js; without it the strip alone decides)
  const frontOf = (p, sp) => {
    const f = frame(sp); const x = p.x - H - f.ox; const z = p.z - f.oz; const u = x * f.dx + z * f.dz; const v = x * f.vx + z * f.vz;
    if (!(u > -FRONT && u < FOOT_PAD && v > FRONT_IN && v < WIDTH - FRONT_IN)) return false;
    if (!heading) return true;
    const a = heading();
    return Math.sin(a) * f.dx + Math.cos(a) * f.dz > 0.3;
  };
  world.interactables.push({
    name: 'stairUp', label: '上二樓', y: 0,
    enabled: () => !resting(), // (just arrived: no button rather than one that does nothing)
    get x() { const s = flightSpot(); return H + (s ? s.at1[0] : 0); },
    get z() { const s = flightSpot(); return s ? s.at1[1] : 0; },
    test: (p) => { const sp = flightHere(p); return !!sp && (onFlight(p, sp) || (p.y < 1.6 && (nearFoot(p, sp) || atFoot(p, sp)))); },
    first: (p) => { const sp = flightHere(p); return !!sp && (p.y > 0.2 ? onFlight(p, sp) : frontOf(p, sp)); },
    run: goUp,
  });
  // 「下樓」: whenever 正身二樓 is showing, whatever state the 正身 is in (the house door does
  // nothing up here, so this is the only way out). With no stairwell (a damaged room): by the door.
  world.interactables.push({
    name: 'stairDown', label: '下樓（客廳）', y: 0, r: 2.6,
    get x() { const s = wellSpot(); return H + (s ? s.at2[0] : DOOR[0]); },
    get z() { const s = wellSpot(); return s ? s.at2[1] : DOOR[1]; },
    enabled: () => realty.active === 'home:up' && world.isFlat(player.pos) && !resting(),
    // (on the landing and anywhere over the stairwell this is THE thing to press: a cat bed beside
    // the landing took the button, and inside the well there was none at all)
    first: (p) => { const s = wellSpot(); return !!s && p.y < 1.6 && (inRect(p, s.top, FOOT_PAD) || inRect(p, s.body, 0)); },
    run: goDown,
  });
  const exitTo = (k) => { const ex = save.data.house?.exits; if (ex) for (let i = 0; i < ex.length; i++) if (ex[i].room === k) return ex[i]; return null; };
  let shOf; let shNow = null; // (the shell of the house showing, worked out once a house)
  const shell = () => { const h = save.data.house; if (h !== shOf) { shOf = h; shNow = shellOf(h); } return shNow; };
  for (const k of ['upR', 'upL']) {
    world.interactables.push({
      name: `up_${k}`, y: 0, r: 2.8, label: `進${NAMES[k]}`,
      get x() { const sh = shell(); return H + (exitTo(k)?.wall === 'w' ? sh.x0 + 1.6 : sh.x1 - 1.6); },
      get z() { return exitTo(k)?.at ?? 0; },
      enabled: () => realty.active === 'home:up' && world.isFlat(player.pos) && !!exitTo(k),
      run: () => enter(k),
    });
  }
  // the chalked site while the crew builds: progress, and 「看看二樓」 once they are done. Pressed
  // anywhere on the chalk or within two steps of it (a `test`, as the flight is). A piece of
  // furniture still standing in the site keeps its own thing to press round itself (main.js: a
  // furniture's rect comes first), which is why the zone reaches past the chalk: a site full of
  // furniture can still be pressed from beside it.
  const SITE_NEAR = 2;
  const siteSpot = () => { const j = job2(); return j ? STAIR_SPOTS[j.stair] : null; };
  const onSite = (p, sp) => { const b = sp.body; const f = sp.foot || b; const x = p.x - H; return x > Math.min(b[0], f[0]) - SITE_NEAR && x < Math.max(b[1], f[1]) + SITE_NEAR && p.z > Math.min(b[2], f[2]) - SITE_NEAR && p.z < Math.max(b[3], f[3]) + SITE_NEAR; };
  world.interactables.push({
    name: 'stairSite', y: 0,
    get x() { const s = siteSpot(); return H + (s ? s.at1[0] : 0); },
    get z() { const s = siteSpot(); return s ? s.at1[1] : 0; },
    get label() { return job2()?.ready ? reno()?.openLabel?.() || '看看二樓' : '二樓施工中（看進度）'; },
    test: (p) => { if (realty.active !== 'home' || !world.isFlat(p) || p.y > 1.6 || built()) return false; const sp = siteSpot(); return !!sp && onSite(p, sp); },
    // Once the floor is finished, on the chalk itself (body and foot, and as far round as her feet
    // reach) the site is THE thing to press: the line and the phone send her there to press
    // 「看看二樓」, and a lamp or a chair standing on the chalk took the button (review round 1,
    // James 2026-12-06 三合院擴建). While the crew is still at work, a piece standing there keeps its
    // own button (the house is lived in as usual; the progress is also at the crew).
    first: (p) => { if (!job2()?.ready || realty.active !== 'home' || !world.isFlat(p) || p.y > 1.6 || built()) return false; const sp = siteSpot(); return !!sp && (inRect(p, sp.body, REACH) || (!!sp.foot && inRect(p, sp.foot, REACH))); },
    run: () => { const r = reno(); if (job2()?.ready && r?.seeNewHome) r.seeNewHome(); else r?.showProgress?.(); },
  });

  // ---------------------------------------------------------------- every frame
  // Walking carries her between floors (lead's ruling 1, James 2026-12-06 三合院擴建).
  //  up    she stands on the top tread with the stick still pushed up the flight: the fade to
  //        正身二樓 begins by itself (the balustrade across the high end is where the way on is);
  //  down  upstairs, her middle WELL_IN inside the stairwell's opening: the fade down begins, so
  //        she never stands over the dark of the opening.
  // Never while a fade runs (fade() refuses a second one, and main.js gives no stick input then),
  // never within ARRIVE seconds of coming onto a floor, never in 布置 or while she rests. Pressing
  // 「上二樓」 anywhere on the flight and 「下樓（客廳）」 work as before.
  function carry(dt, inp) {
    if (resting()) return;
    const p = player.pos;
    if (home.editing || player.isBusy() || !world.isFlat(p)) return;
    if (flight && realty.active === 'home') {
      if (!inp || !player.isGrounded() || p.y < TREADS * RISE - 0.05) return;
      const f = flight.f;
      if (inp.x * f.dx - inp.y * f.dz < 0.3) return; // (the stick, as player.update reads it: x east, -y south)
      const x = p.x - H - f.ox; const z = p.z - f.oz;
      const u = x * f.dx + z * f.dz; const v = x * f.vx + z * f.vz;
      // (at the top tread's height already; the solid across the high end keeps her middle about a
      // body short of the body's end, so "on the last two treads" is where the way on is.
      // James 2026-12-06 三合院擴建)
      if (u > f.len - 2 * f.depth && u < f.len + REACH && v > -REACH && v < WIDTH + REACH) goUp();
    } else if (realty.active === 'home:up') {
      const s = wellSpot();
      if (s && p.y < 1 && inRect(p, s.body, -WELL_IN)) goDown();
    }
  }
  let tick = 0;
  function update(dt, inp = null) {
    carry(dt, inp);
    if (flight) {
      const want = between() ? GHOST : 1;
      if (ghost !== want) {
        ghost += (want - ghost) * (1 - Math.exp(-dt * 9));
        if (Math.abs(ghost - want) < 0.01) ghost = want;
        setGhost(ghost);
      }
    }
    tick -= dt;
    if (tick > 0) return;
    tick = 0.5;
    if (codeNow() !== lastCode) redraw(); // (the crew started, finished, or the floor was opened)
  }

  redraw();
  return {
    update, redraw, isUp, leave,
    // what the house door is called in a wing room upstairs (null anywhere else)
    backLabel: () => (realty.active === 'home:upL' || realty.active === 'home:upR' ? '回正身二樓' : null),
    // where she stands when the game opens upstairs: the landing in 正身二樓 (kept clear by
    // house.stairs); null = the usual spot inside the door (a wing room's is always clear)
    bootSpot() {
      if (realty.active !== 'home:up') return null;
      const s = wellSpot();
      return s ? { pos: new THREE.Vector3(H + s.at2[0], 0, s.at2[1]), heading: facing(s.dir[0], s.dir[1]) } : null;
    },
    // the crew's picker (reno.js): the three places outlined on the 正身's floor, `id` the chosen
    // one; null takes them away. Nothing solid.
    showSpots(id) { const v = id === null || id === undefined ? undefined : (spotBy(id) ? id : null); if (v === spotsShown) return; spotsShown = v; redraw(); },
    names: NAMES,
    debug: {
      flightSpot, wellSpot, built, goUp, goDown, enter,
      resting, // (no travel begins just now: she has only just arrived)
      group, flightMat,
      solids: () => solids.filter((s) => s.stair).map((s) => ({ k: s.stair, x0: s.min.x - H, x1: s.max.x - H, z0: s.min.z, z1: s.max.z, top: s.max.y })), // the treads
      others: () => solids.filter((s) => !s.stair).map((s) => ({ kind: s.stop ? 'stop' : 'rail', x0: s.min.x - H, x1: s.max.x - H, z0: s.min.z, z1: s.max.z, top: s.max.y })), // the stop at the high end; the stairwell's rail
      GHOST,
      ghost: () => ghost,
      between,
      setJob(j) { fakeJob = j; redraw(); }, // (tests: { stair, ready? } as a running job; undefined = the save's own)
    },
  };
}
