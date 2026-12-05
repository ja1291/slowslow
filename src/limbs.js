import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Leg and paw shapes for the cat. Everything here is built once, with its proportions
// baked into the geometry (no mesh scale), so the normal-pushed outline (parts.js
// withNormalOutline) keeps the same thickness all round.

// A tapered limb: a rounded bone along y, `len` between its two joint centres (the joints sit
// at y = ±len/2), radius rTop at the upper joint and rBot at the lower one. `mid` adds shaft
// points [t, r] (t = 0 lower joint .. 1 upper joint) for a bulge; sx / sz flatten it.
// UVs: u round the limb (0 = +z, 0.25 = +x), v by height (0 = lowest point).
export function limbGeo(len, rTop, rBot, { sx = 1, sz = 1, radial = 10, mid = [], cap = 3 } = {}) {
  const pts = [];
  const yb = -len / 2;
  const yt = len / 2;
  for (let i = 0; i <= cap; i++) {
    const a = (-1 + i / cap) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.max(rBot * Math.cos(a), 1e-4), yb + rBot * Math.sin(a)));
  }
  mid.forEach(([t, r]) => pts.push(new THREE.Vector2(r, yb + len * t)));
  for (let i = 0; i <= cap; i++) {
    const a = (i / cap) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.max(rTop * Math.cos(a), 1e-4), yt + rTop * Math.sin(a)));
  }
  const geo = new THREE.LatheGeometry(pts, radial);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const y0 = yb - rBot;
  const h = len + rBot + rTop;
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) - y0) / h);
  geo.scale(sx, 1, sz);
  return geo;
}

const ball = (rx, ry, rz, x, y, z, w = 10, h = 7) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);

// A paw: the pad of the foot with three toe bumps across the front. The origin is the ankle /
// wrist (where the leg bone ends), the sole is at y = -0.065, the toes point along +z.
// [radii x y z, centre x y z, segments round and down]
const PAW = [
  [0.092, 0.064, 0.105, 0, -0.001, 0.02, 12, 8],
  [0.04, 0.044, 0.05, -0.058, -0.019, 0.112, 8, 6],
  [0.042, 0.047, 0.054, 0, -0.016, 0.128, 8, 6],
  [0.04, 0.044, 0.05, 0.058, -0.019, 0.112, 8, 6],
];
export function pawGeo() {
  return mergeGeometries(PAW.map((b) => ball(...b)));
}

// The shape a paw's outline is drawn from: the paw's convex hull, one smooth skin stretched over
// the pad and the three toes. Pushing out the normals of the four balls themselves gave four
// overlapping shells, and their inner faces showed through as dark specks on the white paw and
// ragged ticks along its edge (James 2026-12-05 建模). Each direction of a ball of directions is
// sent to the paw's furthest point that way; the direction itself is the normal there.
export function pawHullGeo() {
  const geo = new THREE.SphereGeometry(1, 14, 9);
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(nor, i).normalize();
    let best = -Infinity;
    for (const [rx, ry, rz, x, y, z] of PAW) {
      const r = Math.hypot(rx * d.x, ry * d.y, rz * d.z);
      const reach = x * d.x + y * d.y + z * d.z + r;
      if (reach > best) {
        best = reach;
        pos.setXYZ(i, x + (rx * rx * d.x) / r, y + (ry * ry * d.y) / r, z + (rz * rz * d.z) / r);
      }
    }
    nor.setXYZ(i, d.x, d.y, d.z);
  }
  geo.deleteAttribute('uv');
  return geo;
}

// The pink pads under a paw: the big one and a bean under each toe. They lie flush with the
// sole (nothing of them reaches past the edge of a toe), and the rig only shows them when the
// paw is off the ground, so a planted paw never has pink specks along its bottom edge.
export function padGeo() {
  return mergeGeometries([
    ball(0.044, 0.009, 0.037, 0, -0.0575, 0.012, 8, 4),
    ball(0.019, 0.009, 0.022, -0.056, -0.0555, 0.112, 6, 4),
    ball(0.02, 0.009, 0.023, 0, -0.0555, 0.129, 6, 4),
    ball(0.019, 0.009, 0.022, 0.056, -0.0555, 0.112, 6, 4),
  ]);
}
