import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '../parts.js';

// 慢慢旅社 (James 2026-12-06 三合院擴建): a small two-storey inn behind the 三合院, where 小咪 stays
// while the house is being enlarged. It stands there for every save; a room is only offered during
// the work. This file is the BUILDING: meshes, solids, the lit sign, the signpost, the map place.
// What happens there (the clerk, the stay, the sofa, the bowl, the litter tray) is hooked on
// through the things `createHotel` returns:
//
//   hotel.spots      world positions, each { x, y, z, face } (face = the heading to stand with):
//                      door   in front of the entrance, facing in: where the clerk is spoken to,
//                             where 帶我去慢慢旅社 leads, and where she is put back after a night
//                      clerk  behind the counter, facing the lobby (for a figure to stand at)
//                      sofa   on the sofa's seat (the free nap): player.rest({ ...spots.sofa, … })
//                      eat    standing at the food bowl: needs.feed({ at: spots.eat })
//                      tray   standing at the litter tray
//                      room   the middle of the upstairs room (inside the building: for a camera
//                             target or a hidden rest)
//   hotel.interact(spot, def)   adds an interactable at spots[spot] to world.interactables and
//                      returns it; def = { name, label, run, enabled?, r? } (label may be a getter).
//                      Nothing is added by this file itself.
//   hotel.setRoomLit(on)        one upstairs window lit warm (someone is sleeping in the room)
//   hotel.petCorner             the bowl + tray mesh (shown by default; `.visible` to hide it)
//   hotel.shell                 the group of walls, roof, windows and sign (hidden by view() when
//                      the building is between the camera and the cat, or she is under the upper
//                      floor; the lobby's floor and furniture stay, so the cat is never lost)
//   hotel.view(pos, cam)        every frame outdoors: shows or hides the shell
//   hotel.rect / hotel.lobby    [x0, x1, z0, z1] in the compound's frame (world.homeFrame.local)
//   hotel.inLobby(p)            is this world position on the open porch?
//   hotel.places()              the minimap / 前往 place
//   hotel.update(dt)            the sign and windows light up from 17:00 to 06:00 (checked every 2 s)
//
// Everything is in the compound's frame (x along the street, z from the front of the 埕): the
// building is x -10..10, z 35..47, its open front faces the back of the 正身, a paved apron lies in
// front (z 30..35). No brand names. About 8 draw calls with the signpost.

const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
const NAME = '慢慢旅社';
const H1 = 4.2; // the lobby's ceiling
const H2 = 7.7; // the eaves
const RISE = 1.8; // 9.5 at the ridge: it shows over the 正身 from the 埕 and the street

// ---- merged, vertex-coloured geometry: one draw call per mesh ----
const tmpC = new THREE.Color();
function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  tmpC.set(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = tmpC.r; a[i * 3 + 1] = tmpC.g; a[i * 3 + 2] = tmpC.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// (exported: upstairs.js builds the flight up to the second floor the same way. James 2026-12-06 三合院擴建)
export function bag() {
  const list = [];
  const put = (geo, color, x, y, z, rot) => {
    if (rot) geo.rotateX(rot[0] || 0).rotateY(rot[1] || 0).rotateZ(rot[2] || 0);
    geo.translate(x, y, z);
    list.push(paint(geo, color));
  };
  return {
    box: (w, h, d, x, y, z, color, rot) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rot),
    cyl: (r0, r1, h, x, y, z, color, seg = 10, rot) => put(new THREE.CylinderGeometry(r0, r1, h, seg), color, x, y, z, rot),
    ball: (r, x, y, z, color, sy = 1) => put(new THREE.SphereGeometry(r, 8, 6).scale(1, sy, 1), color, x, y, z),
    plane: (w, h, x, y, z, color, rot) => put(new THREE.PlaneGeometry(w, h), color, x, y, z, rot),
    geo: (g, color, x, y, z, rot) => put(g, color, x, y, z, rot),
    mesh(material) { const g = mergeGeometries(list); for (const q of list) q.dispose(); list.length = 0; return new THREE.Mesh(g, material); },
  };
}

function signCanvas(glow) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = glow ? '#000000' : '#a8322a';
  g.fillRect(0, 0, 512, 112);
  if (!glow) { g.strokeStyle = '#e8c36a'; g.lineWidth = 4; g.strokeRect(7, 7, 498, 98); }
  // a row of bulbs along the top and the bottom
  for (let k = 0; k < 20; k++) for (const y of [15, 97]) {
    g.fillStyle = glow ? '#ffffff' : '#f6dc9a';
    g.beginPath(); g.arc(26 + k * 24.2, y, 4.2, 0, 7); g.fill();
  }
  g.fillStyle = glow ? '#ffffff' : '#fbe9bd';
  g.font = `900 68px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(NAME, 256, 59);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// the signpost's four faces in one strip: 旅社 with an arrow up / down / right / left
function postCanvas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d');
  ['↑', '↓', '→', '←'].forEach((ar, k) => {
    const x = k * 128;
    g.fillStyle = '#f3e3bf';
    g.fillRect(x, 0, 128, 96);
    g.strokeStyle = '#8a5a3a';
    g.lineWidth = 5;
    g.strokeRect(x + 4, 4, 120, 88);
    g.fillStyle = '#a8322a';
    g.font = `900 40px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('旅社', x + 50, 50);
    g.font = `900 44px ${FONT}`;
    g.fillText(ar, x + 104, 48);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createHotel(scene, { world, city, clock = null }) {
  const F = world.homeFrame;
  const D = F?.dims;
  if (!F || !D?.hotel) return { places: () => [], update() {}, spots: {}, interact: () => null, setRoomLit() {}, inLobby: () => false, solids: [] };
  const [X0, X1, Z0, Z1] = D.hotel.rect;
  const LOBBY_Z = D.hotel.lobbyZ; // the porch runs from the front back to here
  const LOBBY = [X0 + D.hotel.wallT, X1 - D.hotel.wallT, Z0, LOBBY_Z];
  const mirrored = F.u[0] * F.n[1] - F.n[0] * F.u[1] < 0;
  // the compound's frame as one group (it can come out mirrored: the matrix copes, text is turned back)
  const root = new THREE.Group();
  root.name = 'hotel';
  const [ox, oz] = F.at(0, F.front);
  root.matrixAutoUpdate = false;
  root.matrix.set(F.u[0], 0, F.n[0], ox, 0, 1, 0, 0, F.u[1], 0, F.n[1], oz, 0, 0, 0, 1);
  scene.add(root);
  const W = (x, z) => F.at(x, F.front + z);
  const faceOf = (dx, dz) => Math.atan2(F.u[0] * dx + F.n[0] * dz, F.u[1] * dx + F.n[1] * dz); // a frame direction as a heading

  const painted = toon('#ffffff');
  painted.vertexColors = true;
  const C = {
    wall: '#f3e2c2', wall2: '#ecd3a8', base: '#b8614a', beam: '#8a5a3a', trim: '#fbf1dc', roof: '#b5553a', ridge: '#8a3b28',
    floor: '#d2a878', rug: '#b5553a', paving: '#ddd3c2', kerb: '#c9bda8', wood: '#a06a42', top: '#f1dfc0', sofa: '#d98a4e', cushion: '#f6e7c4',
    leaf: '#5f9a4f', pot: '#b8674a', gold: '#e2b23a', dark: '#3a2a20', sand: '#e6d7b3', tray: '#7fb0b8', bowl: '#e9695a', kibble: '#9a6a3a', flower: '#e86a8a',
  };
  const cx = (X0 + X1) / 2;
  const w = X1 - X0;

  // ---- the shell: walls, the upper floor, the roof (one mesh) ----
  const shell = new THREE.Group();
  root.add(shell);
  const s = bag();
  // the back block of the ground floor (the lobby's back wall is its face) and the two side walls
  s.box(w, H1, Z1 - LOBBY_Z, cx, H1 / 2, (LOBBY_Z + Z1) / 2, C.wall);
  for (const sd of [-1, 1]) s.box(0.6, H1, LOBBY_Z - Z0, sd * (w / 2 - 0.3), H1 / 2, (Z0 + LOBBY_Z) / 2, C.wall);
  s.box(w + 0.1, 0.9, Z1 - LOBBY_Z + 0.1, cx, 0.45, (LOBBY_Z + Z1) / 2, C.base); // a brick-red skirt, as the 三合院 has a plaster one
  for (const sd of [-1, 1]) s.box(0.7, 0.9, LOBBY_Z - Z0 + 0.1, sd * (w / 2 - 0.3), 0.45, (Z0 + LOBBY_Z) / 2, C.base);
  // two pillars in the open front
  for (const sd of [-1, 1]) { s.box(0.7, H1, 0.7, sd * 3.4, H1 / 2, Z0 + 0.35, C.trim); s.box(0.9, 0.5, 0.9, sd * 3.4, 0.25, Z0 + 0.35, C.base); }
  // the lobby's back wall: a door to the rooms, the key board behind the counter, a picture
  s.box(1.9, 3.2, 0.12, -1.2, 1.6, LOBBY_Z - 0.06, C.beam);
  s.box(1.5, 2.8, 0.14, -1.2, 1.5, LOBBY_Z - 0.07, C.wood);
  s.ball(0.09, -0.65, 1.45, LOBBY_Z - 0.18, C.gold);
  s.box(3.0, 1.5, 0.1, 4.8, 2.7, LOBBY_Z - 0.05, C.beam);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) s.box(0.14, 0.3, 0.06, 3.7 + k * 0.55, 3.0 - r * 0.6, LOBBY_Z - 0.12, C.gold); // the room keys
  s.box(1.5, 1.1, 0.08, -5.6, 2.8, LOBBY_Z - 0.04, C.beam);
  s.box(1.3, 0.9, 0.1, -5.6, 2.8, LOBBY_Z - 0.05, '#9fc7b8');
  // the beam the upper floor sits on, and the upper floor itself (a hand's width proud all round)
  s.box(w + 0.7, 0.4, Z1 - Z0 + 0.7, cx, H1 + 0.2, (Z0 + Z1) / 2, C.beam);
  s.box(w + 0.5, H2 - H1 - 0.4, Z1 - Z0 + 0.5, cx, (H1 + 0.4 + H2) / 2, (Z0 + Z1) / 2, C.wall2);
  // window frames and flower boxes on the front, frames on the sides
  const WINS = [-7.2, -2.5, 2.5, 7.2];
  const wy = 6.05;
  const zf = Z0 - 0.25;
  for (const x of WINS) {
    s.box(2.3, 1.9, 0.12, x, wy, zf - 0.03, C.trim);
    s.box(2.3, 0.3, 0.5, x, wy - 1.15, zf - 0.25, C.wood);
    for (const k of [-0.7, 0, 0.7]) { s.ball(0.26, x + k, wy - 0.92, zf - 0.25, C.leaf, 0.8); s.ball(0.12, x + k + 0.1, wy - 0.74, zf - 0.33, k ? C.flower : '#f2c94c'); }
  }
  for (const sd of [-1, 1]) for (const z of [38.2, 43.8]) s.box(0.12, 1.9, 2.3, sd * (w / 2 + 0.28), wy, z, C.trim);
  // the back, toward the street behind: the same windows upstairs, two small ones and a back door
  // below, a trim band under the upper floor (James 2026-12-06 三合院擴建: it was a blank box)
  const zb = Z1 + 0.25;
  for (const x of WINS) s.box(2.3, 1.9, 0.12, x, wy, zb + 0.03, C.trim);
  for (const x of [-5.6, 5.6]) s.box(1.7, 1.3, 0.12, x, 2.4, Z1 + 0.03, C.trim);
  s.box(1.6, 2.7, 0.12, 0, 1.35, Z1 + 0.03, C.beam);
  s.box(1.3, 2.5, 0.14, 0, 1.25, Z1 + 0.05, C.wood);
  s.box(w + 0.5, 0.22, 0.14, cx, H1 + 0.55, zb + 0.02, C.trim);
  // the roof: two slopes, a ridge, the gables
  const span = Z1 - Z0 + 0.5;
  const len = w + 0.5 + 1.2;
  const slope = Math.hypot(span / 2 + 0.8, RISE);
  const tilt = Math.atan2(RISE, span / 2 + 0.8);
  const zc = (Z0 + Z1) / 2;
  for (const sd of [-1, 1]) s.box(len, 0.3, slope, cx, H2 + RISE / 2, zc + sd * (span / 4 + 0.2), C.roof, [sd * tilt, 0, 0]);
  s.box(len + 0.3, 0.4, 0.55, cx, H2 + RISE + 0.05, zc, C.ridge);
  {
    const half = span / 2;
    const gy = (RISE * 0.6) / (half + 0.8) - 0.05;
    for (const sd of [-1, 1]) {
      const gs = new THREE.Shape();
      gs.moveTo(-half, -0.01); gs.lineTo(-half, gy); gs.lineTo(0, RISE - 0.14); gs.lineTo(half, gy); gs.lineTo(half, -0.01); gs.closePath();
      s.geo(new THREE.ExtrudeGeometry(gs, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1), C.wall2, sd * (w / 2 + 0.15), H2, zc, [0, Math.PI / 2, 0]);
    }
  }
  // the sign's frame, standing on the front slope of the roof
  const SW = 9.4;
  const SH = 2.05;
  const sy = H2 + 0.2 + SH / 2;
  const sz = Z0 - 0.15;
  s.box(SW + 0.3, SH + 0.3, 0.22, 0, sy, sz, C.dark);
  for (const sd of [-1, 1]) s.box(0.2, 1.4, 1.2, sd * 3.6, sy - 0.3, sz + 0.6, C.dark, [0.5, 0, 0]);
  const shellMesh = s.mesh(painted);
  shellMesh.castShadow = true; // (it does not take shadows: the coarse shadow map stripes a big plain wall, and the shop row takes none either)
  shell.add(shellMesh);

  // ---- windows and the lobby's lanterns: one mesh that glows after dark ----
  const glowMat = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, emissive: '#000000' });
  const gl = bag();
  for (const x of WINS) { gl.box(1.9, 1.5, 0.1, x, wy, zf - 0.08, '#a9c7d3'); gl.box(0.1, 1.5, 0.12, x, wy, zf - 0.09, C.trim); }
  for (const sd of [-1, 1]) for (const z of [38.2, 43.8]) gl.box(0.1, 1.5, 1.9, sd * (w / 2 + 0.33), wy, z, '#a9c7d3');
  for (const x of WINS) gl.box(1.9, 1.5, 0.1, x, wy, zb + 0.08, '#a9c7d3');
  for (const x of [-5.6, 5.6]) gl.box(1.4, 1.0, 0.1, x, 2.4, Z1 + 0.08, '#a9c7d3');
  for (const x of [-6.4, 0, 6.4]) { gl.ball(0.36, x, H1 - 0.75, Z0 + 0.6, '#f6e2a8', 1.15); gl.cyl(0.02, 0.02, 0.5, x, H1 - 0.2, Z0 + 0.6, C.dark, 5); gl.cyl(0.16, 0.16, 0.08, x, H1 - 0.36, Z0 + 0.6, C.gold, 8); gl.cyl(0.16, 0.16, 0.08, x, H1 - 1.14, Z0 + 0.6, C.gold, 8); }
  const glowMesh = gl.mesh(glowMat);
  shell.add(glowMesh);
  // one upstairs window lit by itself: someone is asleep in the room (hidden until asked for)
  const roomWin = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd98a' }));
  roomWin.position.set(WINS[0], wy, zf - 0.14);
  roomWin.visible = false;
  shell.add(roomWin);

  // ---- the sign: on the roof's edge toward the house and the street, and a small one on each side wall ----
  const flipU = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); return g; };
  const signGeo = mergeGeometries([
    new THREE.PlaneGeometry(SW, SH).rotateY(Math.PI).translate(0, sy, sz - 0.12),
    new THREE.PlaneGeometry(4.8, 1.05).rotateY(-Math.PI / 2).translate(-(w / 2 + 0.02), 3.1, Z0 + 2.8),
    new THREE.PlaneGeometry(4.8, 1.05).rotateY(Math.PI / 2).translate(w / 2 + 0.02, 3.1, Z0 + 2.8),
  ]);
  if (mirrored) flipU(signGeo); // (the frame is mirrored on this street: turn the writing back round)
  const signMat = new THREE.MeshLambertMaterial({ map: signCanvas(false), emissiveMap: signCanvas(true), emissive: '#000000' });
  const signMesh = new THREE.Mesh(signGeo, signMat);
  shell.add(signMesh);

  // ---- the ground: the apron, the lobby's floor and its furniture (one mesh, always shown) ----
  const g = bag();
  const [A0, A1, AZ0, AZ1] = D.hotel.apron;
  g.box(A1 - A0, 0.06, AZ1 - AZ0, (A0 + A1) / 2, 0.0, (AZ0 + AZ1) / 2, C.paving);
  g.box(A1 - A0 + 0.3, 0.05, 0.3, (A0 + A1) / 2, 0.0, AZ0 - 0.15, C.kerb);
  g.box(LOBBY[1] - LOBBY[0], 0.1, LOBBY_Z - Z0, cx, 0.0, (Z0 + LOBBY_Z) / 2, C.floor);
  g.box(4.4, 0.03, 2.6, 0, 0.055, Z0 + 2.6, C.rug);
  g.box(3.8, 0.03, 2.0, 0, 0.06, Z0 + 2.6, '#c9735a');
  g.box(2.6, 0.04, 1.0, 0, 0.05, Z0 - 0.7, C.wood); // the doormat on the apron
  // the counter (on the +x side, in front of the key board), a bell and a plant on it
  const CT = { x: 4.8, z: 39.0, w: 5.0, d: 1.1, h: 1.25 };
  g.box(CT.w, CT.h, CT.d, CT.x, CT.h / 2, CT.z, C.wood);
  g.box(CT.w + 0.2, 0.1, CT.d + 0.2, CT.x, CT.h + 0.05, CT.z, C.top);
  g.box(CT.w - 0.4, 0.5, 0.05, CT.x, 0.75, CT.z - CT.d / 2 - 0.02, C.beam);
  g.cyl(0.16, 0.2, 0.08, CT.x - 1.6, CT.h + 0.14, CT.z, C.gold, 10);
  g.ball(0.14, CT.x - 1.6, CT.h + 0.2, CT.z, C.gold, 0.8);
  g.cyl(0.2, 0.15, 0.3, CT.x + 1.9, CT.h + 0.25, CT.z, C.pot, 8);
  g.ball(0.34, CT.x + 1.9, CT.h + 0.66, CT.z, C.leaf, 1.1);
  // the sofa (on the −x side, its back to the side wall), cushions, a low table
  const SF = { x: -8.6, z: 38.4, len: 3.4, d: 1.5, h: 0.7 };
  g.box(SF.d, SF.h, SF.len, SF.x, SF.h / 2, SF.z, C.sofa);
  g.box(0.4, 1.5, SF.len, SF.x - SF.d / 2 + 0.2, 0.75, SF.z, C.sofa);
  for (const k of [-1, 1]) g.box(SF.d, 1.05, 0.35, SF.x, 0.52, SF.z + k * (SF.len / 2 - 0.17), C.sofa);
  for (const k of [-0.75, 0.75]) g.box(0.25, 0.6, 0.9, SF.x - 0.35, SF.h + 0.3, SF.z + k, C.cushion, [0, 0, -0.2]);
  g.cyl(0.6, 0.6, 0.1, -6.6, 0.55, SF.z, C.top, 12);
  g.cyl(0.1, 0.16, 0.5, -6.6, 0.25, SF.z, C.wood, 8);
  // a potted plant by each front corner
  for (const sd of [-1, 1]) { g.cyl(0.42, 0.32, 0.7, sd * 8.6, 0.35, Z0 + 0.75, C.pot, 10); g.ball(0.62, sd * 8.6, 1.25, Z0 + 0.75, C.leaf, 1.25); }
  const groundMesh = g.mesh(painted);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // ---- the pet corner: a food bowl and a litter tray by the counter's end (one mesh) ----
  const BOWL = [7.0, 36.3];
  const TRAY = [8.3, 37.5];
  const p = bag();
  p.cyl(0.36, 0.28, 0.2, BOWL[0], 0.15, BOWL[1], C.bowl, 12);
  p.cyl(0.29, 0.29, 0.04, BOWL[0], 0.25, BOWL[1], C.kibble, 12);
  p.box(0.9, 0.04, 0.7, BOWL[0], 0.07, BOWL[1], C.cushion);
  p.box(1.1, 0.28, 1.5, TRAY[0], 0.19, TRAY[1], C.tray);
  p.box(0.9, 0.04, 1.3, TRAY[0], 0.34, TRAY[1], C.sand);
  const petCorner = p.mesh(painted);
  petCorner.receiveShadow = true;
  root.add(petCorner);

  // ---- the signpost by the house: a wooden post with a board on each of its four sides, the
  // arrow on each pointing to the hotel as seen from that side ----
  const [PX, PZ] = D.signpost;
  const post = bag();
  post.box(0.22, 3.2, 0.22, PX, 1.6, PZ, C.wood);
  post.box(1.5, 1.1, 1.5, PX, 2.75, PZ, C.beam);
  post.box(1.8, 0.14, 1.8, PX, 3.37, PZ, C.roof);
  const postMesh = post.mesh(painted);
  root.add(postMesh);
  {
    // which arrow on which face: toward +z (the back) is "up" seen from the street, "down" seen
    // from behind, and sideways from the sides (which side depends on the frame's handedness)
    const cell = (geo, k) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (k + (mirrored ? 1 - uv.getX(i) : uv.getX(i))) / 4); return geo; };
    const R = mirrored ? 3 : 2; // → / ←
    const L = mirrored ? 2 : 3;
    const faces = mergeGeometries([
      cell(new THREE.PlaneGeometry(1.4, 1.0).rotateY(Math.PI).translate(PX, 2.75, PZ - 0.76), 0),
      cell(new THREE.PlaneGeometry(1.4, 1.0).translate(PX, 2.75, PZ + 0.76), 1),
      cell(new THREE.PlaneGeometry(1.4, 1.0).rotateY(-Math.PI / 2).translate(PX - 0.76, 2.75, PZ), R),
      cell(new THREE.PlaneGeometry(1.4, 1.0).rotateY(Math.PI / 2).translate(PX + 0.76, 2.75, PZ), L),
    ]);
    root.add(new THREE.Mesh(faces, new THREE.MeshLambertMaterial({ map: postCanvas() })));
  }
  root.updateMatrixWorld(true);

  // ---- solids: the back block and the side walls keep the cat out; the porch stays open ----
  const solidOf = ([x0, x1, z0, z1], h, extra = {}) => {
    const pp = [W(x0, z0), W(x1, z0), W(x1, z1), W(x0, z1)];
    return { poly: pp, min: new THREE.Vector3(Math.min(...pp.map((q) => q[0])), 0, Math.min(...pp.map((q) => q[1]))), max: new THREE.Vector3(Math.max(...pp.map((q) => q[0])), h, Math.max(...pp.map((q) => q[1]))), enabled: true, hotel: true, ...extra };
  };
  const solids = [
    solidOf([X0, X1, LOBBY_Z, Z1], D.hotel.h),
    solidOf([X0, X0 + 0.6, Z0, LOBBY_Z], D.hotel.h),
    solidOf([X1 - 0.6, X1, Z0, LOBBY_Z], D.hotel.h),
    solidOf([-3.75, -3.05, Z0, Z0 + 0.7], H1),
    solidOf([3.05, 3.75, Z0, Z0 + 0.7], H1),
    solidOf([CT.x - CT.w / 2, CT.x + CT.w / 2, CT.z - CT.d / 2, CT.z + CT.d / 2], CT.h + 0.1),
    solidOf([SF.x - SF.d / 2, SF.x + SF.d / 2, SF.z - SF.len / 2, SF.z + SF.len / 2], SF.h),
    solidOf([SF.x - SF.d / 2, SF.x - SF.d / 2 + 0.4, SF.z - SF.len / 2, SF.z + SF.len / 2], 1.5),
  ];
  city.addColliders(solids);

  // ---- where things are (world), for whoever adds the interactions ----
  const spot = (x, z, dx, dz, y = 0) => { const [wx, wz] = W(x, z); return { x: wx, y, z: wz, face: faceOf(dx, dz) }; };
  const spots = {
    door: spot(0, Z0 - 0.6, 0, 1),
    clerk: spot(CT.x, CT.z + 1.0, 0, -1),
    sofa: spot(SF.x + 0.15, SF.z, 1, 0, SF.h),
    eat: spot(BOWL[0] - 1.1, BOWL[1] + 0.2, 1, 0),
    tray: spot(TRAY[0] - 1.3, TRAY[1], 1, 0),
    room: spot(WINS[0], Z0 + 3, 0, -1, H1 + 0.4),
  };
  const interact = (name, def) => {
    const at = spots[name];
    if (!at) return null;
    const it = def; // (kept as given: a `label` getter must stay a getter)
    it.x = at.x;
    it.z = at.z;
    it.y ??= 0;
    it.r ??= 2.6;
    world.interactables.push(it);
    return it;
  };
  const inLobby = (pos) => { const [lx, lz] = F.toLocal(pos.x, pos.z); return lx > LOBBY[0] && lx < LOBBY[1] && lz > LOBBY[2] && lz < LOBBY[3]; };

  // ---- the shell out of the picture (called every frame outdoors, after city.js updateOccluders) ----
  // (James 2026-12-06 三合院擴建: as a city occluder, the whole footprint, the shell was cut away
  // whenever she stood at the door.) Hidden when she is under the upper floor, more than a step in
  // from the open front, or when the line from her to the camera runs through the building from a
  // little behind its front (the same three sight lines, every 2 units, as city.js), so at the door
  // and on the porch's front edge the inn stays in the picture. Allocation-free.
  const det = F.u[0] * F.n[1] - F.n[0] * F.u[1];
  const lxOf = (x, z) => ((x - ox) * F.n[1] - (z - oz) * F.n[0]) / det;
  const lzOf = (x, z) => ((z - oz) * F.u[0] - (x - ox) * F.u[1]) / det;
  const ZB = Z0 + 2.6;
  function view(pos, cam) {
    const ax = lxOf(pos.x, pos.z);
    const az = lzOf(pos.x, pos.z);
    let hide = false;
    if (ax > X0 - 40 && ax < X1 + 40 && az > Z0 - 40 && az < Z1 + 40) {
      hide = ax > LOBBY[0] && ax < LOBBY[1] && az > Z0 + 1.2 && az < LOBBY_Z;
      if (!hide) {
        const bx = lxOf(cam.x, cam.z);
        const bz = lzOf(cam.x, cam.z);
        const L = Math.hypot(bx - ax, bz - az) || 1;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        for (let t = 2; t < L && !hide; t += 2) {
          for (let o = -1.8; o <= 1.8; o += 1.8) {
            const x = ax + ux * t - uz * o;
            const z = az + uz * t + ux * o;
            if (x > X0 && x < X1 && z > ZB && z < Z1) { hide = true; break; }
          }
        }
      }
    }
    if (shell.visible === hide) shell.visible = !hide;
  }

  // ---- lit after dark: an emissive swap on the game hour, no light source ----
  let lit = null;
  let tick = 0;
  function setLit(on) {
    if (on === lit) return;
    lit = on;
    signMat.emissive.set(on ? '#ffc77a' : '#000000');
    // (the panes are a cool blue by day: tint them warm as well, or the glow only turns them grey)
    glowMat.color.set(on ? '#ffe2a0' : '#ffffff');
    glowMat.emissive.set(on ? '#9a7024' : '#000000');
  }
  function update(dt) {
    tick -= dt;
    if (tick > 0) return;
    tick = 2;
    const h = clock ? clock.hour : 12;
    setLit(h >= 17 || h < 6);
  }
  update(0);

  return {
    root, shell, petCorner, spots, interact, inLobby, solids, update, view,
    rect: D.hotel.rect, lobby: LOBBY,
    setRoomLit(on) { roomWin.visible = !!on; },
    get lit() { return !!lit; },
    places: () => [{ name: NAME, x: spots.door.x, z: spots.door.z, kind: 'shop', major: false }],
  };
}
