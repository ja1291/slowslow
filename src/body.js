import * as THREE from 'three';
import { normalOutlineMaterial } from './parts.js';

// The cat's body as one continuous tube swept along the spine (rump -> hips -> waist ->
// shoulders -> chest), rebuilt every frame. One mesh means one outline and one coat
// pattern, so there are no seams between separate body parts.

// A curve through a few control points (a centripetal Catmull-Rom spline, the curve three's
// CatmullRomCurve3 draws), read by distance along it as three's getPointAt / getTangentAt do, but
// worked out here on its own arrays: this runs twice a frame (spine and tail) with some 260
// points read each time, and three's versions build a 200-step table and a pile of vectors per
// call, and even its bare getPoint leaves garbage behind on every call (James 2026-12-05 建模:
// the game must not get slower).
function curveReader(steps = 48) {
  let segs = 0;
  let poly = new Float64Array(0); // per segment: c0 .. c3 for x, then y, then z
  const len = new Float32Array(steps + 1);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const ends = [new THREE.Vector3(), new THREE.Vector3()];
  function set(points) {
    const n = points.length;
    segs = n - 1;
    if (poly.length < segs * 12) poly = new Float64Array(segs * 12);
    // (the ends carry on straight past the first and last point)
    ends[0].subVectors(points[0], points[1]).add(points[0]);
    ends[1].subVectors(points[n - 1], points[n - 2]).add(points[n - 1]);
    for (let i = 0; i < segs; i++) {
      const p0 = i > 0 ? points[i - 1] : ends[0];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = i + 2 < n ? points[i + 2] : ends[1];
      let dt0 = Math.pow(p0.distanceToSquared(p1), 0.25);
      let dt1 = Math.pow(p1.distanceToSquared(p2), 0.25);
      let dt2 = Math.pow(p2.distanceToSquared(p3), 0.25);
      // (repeated points)
      if (dt1 < 1e-4) dt1 = 1;
      if (dt0 < 1e-4) dt0 = dt1;
      if (dt2 < 1e-4) dt2 = dt1;
      for (let k = 0; k < 3; k++) {
        const x0 = p0.getComponent(k);
        const x1 = p1.getComponent(k);
        const x2 = p2.getComponent(k);
        const x3 = p3.getComponent(k);
        const t1 = ((x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1) * dt1;
        const t2 = ((x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2) * dt1;
        const o = i * 12 + k * 4;
        poly[o] = x1;
        poly[o + 1] = t1;
        poly[o + 2] = -3 * x1 + 3 * x2 - 2 * t1 - t2;
        poly[o + 3] = 2 * x1 - 2 * x2 + t1 + t2;
      }
    }
    point(0, a);
    for (let i = 1; i <= steps; i++) {
      point(i / steps, b);
      len[i] = len[i - 1] + a.distanceTo(b);
      a.copy(b);
    }
  }
  // t = 0 .. 1 through the control points
  function point(t, out) {
    const f = segs * t;
    const i = Math.min(Math.floor(f), segs - 1);
    const w = f - i;
    const o = i * 12;
    out.set(
      poly[o] + (poly[o + 1] + (poly[o + 2] + poly[o + 3] * w) * w) * w,
      poly[o + 4] + (poly[o + 5] + (poly[o + 6] + poly[o + 7] * w) * w) * w,
      poly[o + 8] + (poly[o + 9] + (poly[o + 10] + poly[o + 11] * w) * w) * w,
    );
  }
  // s = 0 .. 1 of the curve's length
  function at(s, out, tangent) {
    const want = s * len[steps];
    let i = 0;
    while (i < steps - 1 && len[i + 1] < want) i++;
    const t = (i + (want - len[i]) / (len[i + 1] - len[i] || 1)) / steps;
    point(t, out);
    point(Math.max(t - 1e-3, 0), a);
    point(Math.min(t + 1e-3, 1), b);
    tangent.subVectors(b, a).normalize();
  }
  return { set, at };
}

const NS = 28; // rings along the spine
const NA = 22; // vertices around each ring

// width (rx) and height (ry) of the body along the spine, s = 0 rump .. 1 chest front
const KNOTS = [0, 0.22, 0.5, 0.78, 1];
const RX = [0.44, 0.47, 0.4, 0.37, 0.33];
const RY = [0.4, 0.42, 0.38, 0.38, 0.33];

function profile(arr, s) {
  for (let i = 1; i < KNOTS.length; i++) {
    if (s <= KNOTS[i]) {
      const k = (s - KNOTS[i - 1]) / (KNOTS[i] - KNOTS[i - 1]);
      const e = k * k * (3 - 2 * k);
      return arr[i - 1] + (arr[i] - arr[i - 1]) * e;
    }
  }
  return arr[arr.length - 1];
}

// rounded ends: full radius through the middle, closing smoothly at both ends
function cap(s) {
  const x = Math.abs(2 * s - 1);
  return Math.max(0.04, Math.pow(1 - Math.pow(x, 2.4), 1 / 2.4));
}

// Where the rings sit and how the coat is laid on (James 2026-12-05 建模). The rings are spaced
// evenly along the body's surface from the tail root round to the chest front, not along the
// spine: the two rounded ends each used to be a single band of long thin faces, flat and with
// the texture pulled out over them (a blur where the player looks most, from behind). So
// texture u = share of that surface length, the same on every part of the body.
const LENGTH = 1.38; // the spine's length in the standing pose
const TABLE = 400;
const along = new Float32Array(TABLE + 1); // surface length from the rump up to spine position s
{
  const radius = (s) => 0.5 * (profile(RX, s) + profile(RY, s)) * cap(s);
  for (let i = 1; i <= TABLE; i++) {
    along[i] = along[i - 1] + Math.hypot(LENGTH / TABLE, radius(i / TABLE) - radius((i - 1) / TABLE));
  }
}
// spine position (0 rump .. 1 chest front) -> texture u; textures.js lays the coat out with it
export function bodyU(s) {
  const f = Math.min(Math.max(s, 0), 1) * TABLE;
  const i = Math.min(Math.floor(f), TABLE - 1);
  return (along[i] + (along[i + 1] - along[i]) * (f - i)) / along[TABLE];
}
const RING_S = Array.from({ length: NS }, (_, i) => {
  const want = (i / (NS - 1)) * along[TABLE];
  let k = 0;
  while (k < TABLE - 1 && along[k + 1] < want) k++;
  return (k + (want - along[k]) / (along[k + 1] - along[k])) / TABLE;
});

export function createBody(material, outlineThickness = 0.028) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NS * (NA + 1) * 3);
  const nor = new Float32Array(NS * (NA + 1) * 3);
  const uv = new Float32Array(NS * (NA + 1) * 2);
  const idx = [];
  for (let i = 0; i < NS; i++) {
    for (let j = 0; j <= NA; j++) {
      const k = i * (NA + 1) + j;
      uv[k * 2] = i / (NS - 1);
      uv[k * 2 + 1] = 1 - j / NA;
      if (i < NS - 1 && j < NA) {
        const a = k;
        const b = k + NA + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const hull = new THREE.Mesh(geo, normalOutlineMaterial(outlineThickness));
  hull.frustumCulled = false;
  hull.renderOrder = -1;

  const curve = curveReader();
  const c = new THREE.Vector3();
  const t = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  const sinA = Array.from({ length: NA + 1 }, (_, j) => Math.sin((j / NA) * Math.PI * 2));
  const cosA = Array.from({ length: NA + 1 }, (_, j) => Math.cos((j / NA) * Math.PI * 2));
  // per ring: centre, tangent, side, up (3 each), then rx, ry
  const ring = new Float32Array(NS * 14);

  // spine: [rump, hip, waist, shoulder, chest front]; breath swells the ribcage a little.
  // Positions and normals are written in place; the normals come straight from the ring's own
  // shape (out from the ellipse, leaning along the spine where the body narrows), which is
  // cheaper than averaging face normals every frame and leaves no shading seam along the back.
  function update(spine, breath = 0) {
    curve.set(spine);
    for (let i = 0; i < NS; i++) {
      const s = RING_S[i];
      curve.at(s, c, t);
      side.copy(X).addScaledVector(t, -t.x).normalize();
      up.crossVectors(t, side).normalize();
      const f = cap(s);
      const swell = 1 + breath * Math.max(0, 1 - Math.abs(s - 0.65) / 0.25);
      const o = i * 14;
      c.toArray(ring, o);
      t.toArray(ring, o + 3);
      side.toArray(ring, o + 6);
      up.toArray(ring, o + 9);
      ring[o + 12] = profile(RX, s) * f;
      ring[o + 13] = profile(RY, s) * f * swell;
    }
    for (let i = 0; i < NS; i++) {
      const o = i * 14;
      const p = Math.max(i - 1, 0) * 14;
      const n = Math.min(i + 1, NS - 1) * 14;
      // (square roots written out, here and below: Math.hypot leaves garbage on every call, and
      // there are some 1300 of them a frame)
      const gx = ring[n] - ring[p];
      const gy = ring[n + 1] - ring[p + 1];
      const gz = ring[n + 2] - ring[p + 2];
      const gap = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      // how fast the body widens along the spine here
      const dx = (ring[n + 12] - ring[p + 12]) / gap;
      const dy = (ring[n + 13] - ring[p + 13]) / gap;
      const rx = ring[o + 12];
      const ry = ring[o + 13];
      for (let j = 0; j <= NA; j++) {
        const k = (i * (NA + 1) + j) * 3;
        const sa = sinA[j];
        const ca = cosA[j];
        pos[k] = ring[o] + ring[o + 6] * rx * sa + ring[o + 9] * ry * ca;
        pos[k + 1] = ring[o + 1] + ring[o + 7] * rx * sa + ring[o + 10] * ry * ca;
        pos[k + 2] = ring[o + 2] + ring[o + 8] * rx * sa + ring[o + 11] * ry * ca;
        // out from the ellipse ...
        let ns = sa * ry;
        let nu = ca * rx;
        const len = Math.sqrt(ns * ns + nu * nu) || 1;
        ns /= len;
        nu /= len;
        // ... leaning back or forward by the slope of the surface
        const tl = -(dx * ns * ns + dy * nu * nu);
        const m = 1 / Math.sqrt(1 + tl * tl);
        nor[k] = (ring[o + 6] * ns + ring[o + 9] * nu + ring[o + 3] * tl) * m;
        nor[k + 1] = (ring[o + 7] * ns + ring[o + 10] * nu + ring[o + 4] * tl) * m;
        nor[k + 2] = (ring[o + 8] * ns + ring[o + 11] * nu + ring[o + 5] * tl) * m;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
  }

  // A point on the body as it is posed now, with the way out of the coat there, for what lies on
  // her back (wardrobe.js: the cape follows her spine instead of sticking out behind her as a
  // board; James 2026-12-05 建模). u = share of the way from the rump to the chest front along
  // the surface (the texture's u), a = angle round the body from the top of the back, lift = how
  // far off the coat. In the body's own space; allocates nothing.
  const at = new Float32Array(14);
  function surface(u, a, lift, point, normal) {
    const f = Math.min(Math.max(u, 0), 1) * (NS - 1);
    const i = Math.min(Math.floor(f), NS - 2);
    const k = f - i;
    const o = i * 14;
    for (let x = 0; x < 14; x++) at[x] = ring[o + x] + (ring[o + 14 + x] - ring[o + x]) * k;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    let ns = sa * at[13];
    let nu = ca * at[12];
    const len = Math.sqrt(ns * ns + nu * nu) || 1;
    ns /= len;
    nu /= len;
    normal.set(at[6] * ns + at[9] * nu, at[7] * ns + at[10] * nu, at[8] * ns + at[11] * nu).normalize();
    const x = at[12] * sa;
    const y = at[13] * ca;
    point.set(at[0] + at[6] * x + at[9] * y, at[1] + at[7] * x + at[10] * y, at[2] + at[8] * x + at[11] * y).addScaledVector(normal, lift);
  }

  return { mesh, hull, update, surface };
}

// The tail: a tube along a curve through its control points, rebuilt in place every frame. It
// starts a little inside the rump, thins toward the end and closes in a rounded tip (the dark
// tip itself is painted in the texture: u runs base -> tip).
const TS = 26; // rings along the tail
const TA = 12; // vertices around each ring
const TAIL_R0 = 0.094;
const TAIL_R1 = 0.07;
// where the rings sit along the tail: evenly, then bunched up to round off the tip
const TAIL_S = Array.from({ length: TS }, (_, i) => (i < TS - 5 ? (i / (TS - 6)) * 0.93 : [0.955, 0.975, 0.99, 0.998, 1][i - (TS - 5)]));

export function createTail(material, outlineThickness = 0.028) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(TS * (TA + 1) * 3);
  const nor = new Float32Array(TS * (TA + 1) * 3);
  const uv = new Float32Array(TS * (TA + 1) * 2);
  const idx = [];
  for (let i = 0; i < TS; i++) {
    for (let j = 0; j <= TA; j++) {
      const k = i * (TA + 1) + j;
      uv[k * 2] = 0.01 + TAIL_S[i] * 0.98; // (kept off the texture's wrap-around edge)
      uv[k * 2 + 1] = j / TA;
      if (i < TS - 1 && j < TA) {
        const a = k;
        const b = k + TA + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const hull = new THREE.Mesh(geo, normalOutlineMaterial(outlineThickness));
  hull.frustumCulled = false;
  hull.renderOrder = -1;

  const c = new THREE.Vector3();
  const t = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  const prevT = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const tipR = 0.07; // how much of the tail's length the rounded tip takes
  const curve = curveReader();

  function update(points) {
    curve.set(points);
    for (let i = 0; i < TS; i++) {
      const s = TAIL_S[i];
      curve.at(s, c, t);
      // carry the ring's frame along the curve without twisting (parallel transport)
      if (i === 0) {
        n.set(1, 0, 0).addScaledVector(t, -t.x).normalize();
      } else {
        axis.crossVectors(prevT, t);
        const sin = axis.length();
        if (sin > 1e-6) n.applyAxisAngle(axis.multiplyScalar(1 / sin), Math.asin(Math.min(sin, 1)));
        n.addScaledVector(t, -n.dot(t)).normalize();
      }
      prevT.copy(t);
      b.crossVectors(n, t);
      const x = Math.max(0, (s - (1 - tipR)) / tipR);
      const round = Math.sqrt(Math.max(0, 1 - x * x));
      // (the first tenth is inside the rump: it starts thin there and reaches its full width
      // only as it comes out, so that neither it nor its outline pokes back out through the coat
      // beside the root as slivers)
      const root = Math.min(s / 0.1, 1);
      const r = (TAIL_R0 + (TAIL_R1 - TAIL_R0) * s) * round * (0.4 + 0.6 * root * (2 - root));
      // the surface normal leans toward the tip as the end closes
      const lean = x;
      // (and is shorter than 1 over the root: the outline is pushed out along it, so the line
      // starts from nothing where the tail leaves the rump and is full a little way out, instead
      // of breaking through the coat round the root as a ring of specks. Never quite nothing:
      // the lighting takes the normal's direction.)
      const line = Math.min(Math.max((s - 0.07) / 0.07, 0.02), 1);
      for (let j = 0; j <= TA; j++) {
        const a = (j / TA) * Math.PI * 2;
        const k = (i * (TA + 1) + j) * 3;
        const cx = n.x * Math.cos(a) + b.x * Math.sin(a);
        const cy = n.y * Math.cos(a) + b.y * Math.sin(a);
        const cz = n.z * Math.cos(a) + b.z * Math.sin(a);
        pos[k] = c.x + cx * r;
        pos[k + 1] = c.y + cy * r;
        pos[k + 2] = c.z + cz * r;
        nor[k] = (cx * round + t.x * lean) * line;
        nor[k + 1] = (cy * round + t.y * lean) * line;
        nor[k + 2] = (cz * round + t.z * lean) * line;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
  }

  return { mesh, hull, update };
}
