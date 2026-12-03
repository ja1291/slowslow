import * as THREE from 'three';
import { PALETTE as P } from './palette.js';

// Silver classic tabby, matched to James's photos:
// light silver base with bold charcoal markings (bullseye on the flanks, three
// lines down the spine, necklaces across the chest, bracelets on the legs, ringed tail),
// face lighter and warmer with a bold "M" on the forehead and lines running back from the eyes.
//
// SphereGeometry UV layout (three.js default):
//   u = 0.00 -> -x side, 0.25 -> front (+z), 0.50 -> +x side, 0.75 -> back (-z)
//   canvas y = 0 at the top of the sphere, H at the bottom

function makeCanvas(w, h, fill) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  return { c, g };
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  return t;
}

// draw something three times so it wraps across the u = 0 / u = 1 seam
function wrap(W, fn) {
  [-W, 0, W].forEach((dx) => fn(dx));
}

function soft(g, blur = 5) {
  g.shadowColor = P.stripe;
  g.shadowBlur = blur;
}

function hard(g) {
  g.shadowBlur = 0;
}

function stroke(g, pts, width) {
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last[0], last[1]);
  g.stroke();
}

export function headTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.face);
  const F = W * 0.25; // front
  const B = W * 0.75; // back
  // crown and back of head a touch darker than the face
  g.fillStyle = P.crown;
  g.fillRect(0, 0, W, H * 0.24);
  g.fillRect(W * 0.42, 0, W * 0.66, H * 0.6);
  g.fillRect(0, 0, W * 0.08, H * 0.6);
  // darker silver across the forehead, softly blended down toward the eyes
  g.shadowColor = P.brow;
  g.shadowBlur = 18;
  g.fillStyle = P.brow;
  g.beginPath();
  g.ellipse(F, H * 0.3, 64, 22, 0, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  // warm beige round the muzzle and under the eyes
  g.fillStyle = P.warm;
  g.beginPath();
  g.ellipse(F, H * 0.68, 48, 30, 0, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = P.stripe;
  soft(g, 3);
  // "M" on the forehead: a fine centre pair reaching between the eyes, two shorter lines either side
  stroke(g, [[F - 4, H * 0.05], [F - 4, H * 0.25], [F - 3, H * 0.42]], 5);
  stroke(g, [[F + 4, H * 0.05], [F + 4, H * 0.25], [F + 3, H * 0.42]], 5);
  stroke(g, [[F - 16, H * 0.08], [F - 17, H * 0.2], [F - 13, H * 0.3]], 4);
  stroke(g, [[F + 16, H * 0.08], [F + 17, H * 0.2], [F + 13, H * 0.3]], 4);
  // lines continuing over the crown and down the back of the neck
  [-36, -20, -7, 7, 20, 36].forEach((dx, i) => {
    const end = i === 0 || i === 5 ? 0.5 : 0.66;
    stroke(g, [[B + dx * 0.8, 0], [B + dx, H * 0.3], [B + dx * 1.1, H * end]], 8);
  });
  // "mascara" line from the outer eye corner sweeping back, plus a cheek line under it
  [-1, 1].forEach((s) => {
    stroke(g, [[F + s * 54, H * 0.53], [F + s * 68, H * 0.53], [F + s * 88, H * 0.5]], 6);
    stroke(g, [[F + s * 50, H * 0.65], [F + s * 66, H * 0.63], [F + s * 86, H * 0.58]], 5);
  });
  return toTexture(c);
}

function bullseye(g, cx, cy) {
  g.fillStyle = P.stripe;
  g.beginPath();
  g.ellipse(cx, cy, 30, 24, 0, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 20;
  g.beginPath();
  g.ellipse(cx, cy, 64, 50, 0, 0, Math.PI * 2);
  g.stroke();
  // outer swirl across the top of the haunch
  g.lineWidth = 18;
  g.beginPath();
  g.ellipse(cx, cy + 6, 100, 82, 0, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
}

export function haunchTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.body);
  g.strokeStyle = P.stripe;
  soft(g, 6);
  wrap(W, (dx) => bullseye(g, dx, H * 0.5));
  bullseye(g, W * 0.5, H * 0.5);
  // three lines down the spine
  const B = W * 0.75;
  stroke(g, [[B, 0], [B, H * 0.4], [B, H * 0.62]], 16);
  stroke(g, [[B - 36, H * 0.04], [B - 38, H * 0.25], [B - 34, H * 0.45]], 9);
  stroke(g, [[B + 36, H * 0.04], [B + 38, H * 0.25], [B + 34, H * 0.45]], 9);
  hard(g);
  // lighter underside
  g.fillStyle = P.light;
  g.fillRect(0, H * 0.84, W, H * 0.16);
  return toTexture(c);
}

export function torsoTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.body);
  const F = W * 0.25;
  const B = W * 0.75;
  // pale throat and chest
  g.fillStyle = P.light;
  g.beginPath();
  g.ellipse(F, H * 0.5, 74, H * 0.55, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = P.stripe;
  soft(g, 6);
  // necklaces across the chest
  stroke(g, [[F - 70, H * 0.42], [F, H * 0.52], [F + 70, H * 0.42]], 10);
  stroke(g, [[F - 60, H * 0.62], [F, H * 0.7], [F + 60, H * 0.62]], 7);
  // spine lines and shoulder "butterfly" blotches
  stroke(g, [[B, 0], [B, H]], 16);
  stroke(g, [[B - 36, 0], [B - 38, H * 0.8]], 9);
  stroke(g, [[B + 36, 0], [B + 38, H * 0.8]], 9);
  g.fillStyle = P.stripe;
  [B - 80, B + 80].forEach((x) => {
    g.beginPath();
    g.ellipse(x, H * 0.32, 22, 34, 0, 0, Math.PI * 2);
    g.fill();
  });
  // one wide band curving down each side
  wrap(W, (dx) => stroke(g, [[dx + 4, H * 0.12], [dx - 6, H * 0.45], [dx + 8, H * 0.85]], 26));
  stroke(g, [[W * 0.5 - 4, H * 0.12], [W * 0.5 + 6, H * 0.45], [W * 0.5 - 8, H * 0.85]], 26);
  hard(g);
  return toTexture(c);
}

export function legTexture() {
  // CapsuleGeometry: v runs bottom -> top, so canvas rows map to height
  const W = 64, H = 64;
  const { c, g } = makeCanvas(W, H, P.light);
  g.fillStyle = P.stripeSoft;
  [0.36, 0.56].forEach((y) => g.fillRect(0, H * y, W, 4));
  return toTexture(c);
}

export function tailTexture() {
  // TubeGeometry: u runs along the tail (x), v around it (y)
  const W = 256, H = 16;
  const { c, g } = makeCanvas(W, H, P.body);
  g.fillStyle = P.stripe;
  const rings = 6;
  for (let i = 1; i <= rings; i++) {
    g.fillRect((W * i) / (rings + 1.5), 0, 18, H);
  }
  g.fillRect(W * 0.88, 0, W * 0.12, H);
  return toTexture(c);
}

export function toonGradient() {
  const data = new Uint8Array([110, 190, 255]);
  const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

// One continuous coat for the body tube (see body.js).
//   x: along the spine, 0 = rump, W = chest front
//   y: around the body, 0 = top of the back, H/4 = right flank, H/2 = belly, 3H/4 = left flank
export function bodyTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.body);
  const top = 0;
  const right = H * 0.25;
  const belly = H * 0.5;
  const left = H * 0.75;
  // pale belly and chest underside
  g.fillStyle = P.light;
  g.fillRect(0, belly - H * 0.13, W, H * 0.26);
  g.fillRect(W * 0.72, belly - H * 0.2, W * 0.28, H * 0.4);
  g.strokeStyle = P.stripe;
  g.fillStyle = P.stripe;
  soft(g, 6);
  // three lines down the spine (wrap across y = 0 / H)
  [top, H].forEach((y0) => {
    stroke(g, [[W * 0.04, y0], [W * 0.5, y0], [W * 0.92, y0]], 16);
    stroke(g, [[W * 0.06, y0 - 15], [W * 0.5, y0 - 16], [W * 0.86, y0 - 14]], 9);
    stroke(g, [[W * 0.06, y0 + 15], [W * 0.5, y0 + 16], [W * 0.86, y0 + 14]], 9);
  });
  // bullseye on each flank over the hips
  [right, left].forEach((cy) => {
    const cx = W * 0.24;
    g.beginPath();
    g.ellipse(cx, cy, 26, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 15;
    g.beginPath();
    g.ellipse(cx, cy, 58, 38, 0, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 13;
    g.beginPath();
    g.ellipse(cx + 6, cy, 92, 56, 0, -Math.PI * 0.55, Math.PI * 0.55);
    g.stroke();
  });
  // two bands sweeping down and back from the spine toward the hips (no blotches that read as eyes)
  [right, left].forEach((cy) => {
    const s = cy === right ? 1 : -1;
    stroke(g, [[W * 0.66, cy - s * 60], [W * 0.6, cy - s * 20], [W * 0.5, cy + s * 18]], 12);
    stroke(g, [[W * 0.8, cy - s * 58], [W * 0.75, cy - s * 24], [W * 0.68, cy + s * 8]], 10);
  });
  // necklaces across the chest front
  stroke(g, [[W * 0.86, right + 10], [W * 0.9, belly], [W * 0.86, left - 10]], 9);
  stroke(g, [[W * 0.94, right + 18], [W * 0.97, belly], [W * 0.94, left - 18]], 7);
  hard(g);
  return toTexture(c);
}
