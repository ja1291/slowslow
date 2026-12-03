import * as THREE from 'three';
import { PALETTE as P } from './palette.js';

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
  return { c, g };
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  return t;
}

function vline(g, x, y0, y1, w) {
  g.fillRect(Math.round(x - w / 2), y0, w, y1 - y0);
}

export function headTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.face);
  // darker crown, dropping lower on the back of the head
  g.fillStyle = P.silver;
  g.fillRect(0, 0, W, Math.round(H * 0.3));
  g.fillRect(W * 0.45, 0, W * 0.6, Math.round(H * 0.55));
  g.fillRect(0, 0, W * 0.05, Math.round(H * 0.55));
  // forehead stripes (front = x 128)
  g.fillStyle = P.stripe;
  const fx = W * 0.25;
  [[-20, 0.14, 0.33], [-12, 0.1, 0.38], [-4, 0.08, 0.42], [4, 0.08, 0.42], [12, 0.1, 0.38], [20, 0.14, 0.33]]
    .forEach(([dx, a, b]) => vline(g, fx + dx, H * a, H * b, 4));
  // stripes running down the back of the head (back = x 384)
  const bx = W * 0.75;
  [-30, -18, -6, 6, 18, 30].forEach((dx, i) => {
    const len = i === 0 || i === 5 ? 0.5 : 0.7;
    vline(g, bx + dx, H * 0.05, H * len, 5);
  });
  // cheek stripes on both sides of the face
  [W * 0.12, W * 0.38].forEach((cx) => {
    g.fillRect(cx - 14, H * 0.5, 28, 4);
    g.fillRect(cx - 12, H * 0.58, 24, 4);
  });
  return toTexture(c);
}

function bullseye(g, cx, cy, W) {
  // draw twice so the ring wraps around the u = 0 seam
  [cx, cx + W, cx - W].forEach((x) => {
    g.lineWidth = 8;
    g.beginPath();
    g.ellipse(x, cy, 46, 34, 0, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(x, cy, 22, 16, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(x, cy, 6, 5, 0, 0, Math.PI * 2);
    g.fill();
  });
}

export function haunchTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.body);
  g.strokeStyle = P.stripe;
  g.fillStyle = P.stripe;
  bullseye(g, 0, H * 0.5, W);
  bullseye(g, W * 0.5, H * 0.5, W);
  // spine stripe + two side stripes on the back
  vline(g, W * 0.75, 0, H * 0.62, 10);
  vline(g, W * 0.75 - 22, H * 0.05, H * 0.5, 5);
  vline(g, W * 0.75 + 22, H * 0.05, H * 0.5, 5);
  // lighter underside
  g.fillStyle = P.silver;
  g.fillRect(0, H * 0.82, W, H * 0.18);
  return toTexture(c);
}

export function torsoTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.body);
  g.fillStyle = P.stripe;
  vline(g, W * 0.75, 0, H, 10);
  // shoulder stripes curving down the sides
  [W * 0.06, W * 0.44, W * 0.56, W * 0.94].forEach((x) => vline(g, x, H * 0.15, H * 0.7, 6));
  [W * 0.14, W * 0.36].forEach((x) => vline(g, x, H * 0.3, H * 0.6, 5));
  return toTexture(c);
}

export function legTexture() {
  const W = 64, H = 64;
  const { c, g } = makeCanvas(W, H, P.face);
  g.fillStyle = P.silver;
  [0.35, 0.55].forEach((y) => g.fillRect(0, H * y, W, 4));
  return toTexture(c);
}

export function tailTexture() {
  // TubeGeometry: u runs along the tail (x), v around it (y)
  const W = 256, H = 16;
  const { c, g } = makeCanvas(W, H, P.body);
  g.fillStyle = P.stripe;
  const rings = 6;
  for (let i = 1; i <= rings; i++) {
    g.fillRect((W * i) / (rings + 1.5), 0, 14, H);
  }
  g.fillRect(W * 0.9, 0, W * 0.1, H);
  return toTexture(c);
}

export function toonGradient() {
  const data = new Uint8Array([90, 175, 255]);
  const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
