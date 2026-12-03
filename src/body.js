import * as THREE from 'three';
import { normalOutlineMaterial } from './parts.js';

// The cat's body as one continuous tube swept along the spine (rump -> hips -> waist ->
// shoulders -> chest), rebuilt every frame. One mesh means one outline and one coat
// pattern, so there are no seams between separate body parts.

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

export function createBody(material, outlineThickness = 0.028) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NS * (NA + 1) * 3);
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
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const outlineMat = normalOutlineMaterial(outlineThickness);
  const hull = new THREE.Mesh(geo, outlineMat);
  hull.frustumCulled = false;
  hull.renderOrder = -1;

  const c = new THREE.Vector3();
  const t = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);

  // spine: [rump, hip, waist, shoulder, chest front]; breath swells the ribcage a little
  function update(spine, breath = 0) {
    const curve = new THREE.CatmullRomCurve3(spine, false, 'centripetal');
    for (let i = 0; i < NS; i++) {
      const s = i / (NS - 1);
      curve.getPointAt(s, c);
      curve.getTangentAt(s, t);
      side.copy(X).addScaledVector(t, -t.x).normalize();
      up.crossVectors(t, side).normalize();
      const f = cap(s);
      const swell = 1 + breath * Math.max(0, 1 - Math.abs(s - 0.65) / 0.25);
      const rx = profile(RX, s) * f;
      const ry = profile(RY, s) * f * swell;
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * Math.PI * 2;
        const k = (i * (NA + 1) + j) * 3;
        pos[k] = c.x + side.x * rx * Math.sin(a) + up.x * ry * Math.cos(a);
        pos[k + 1] = c.y + side.y * rx * Math.sin(a) + up.y * ry * Math.cos(a);
        pos[k + 2] = c.z + side.z * rx * Math.sin(a) + up.z * ry * Math.cos(a);
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return { mesh, hull, outlineMat, update };
}
