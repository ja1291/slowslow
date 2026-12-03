import * as THREE from 'three';
import { PALETTE as P } from './palette.js';
import { toonGradient } from './textures.js';

// Shared mesh helpers: toon materials, inverted-hull outlines, ellipsoid blobs.

const gradient = toonGradient();
export const outlineMat = new THREE.MeshBasicMaterial({ color: P.outline, side: THREE.BackSide });
export const outlines = [];

export function toon(colorOrMap) {
  const opts = { gradientMap: gradient };
  if (typeof colorOrMap === 'string') opts.color = colorOrMap;
  else opts.map = colorOrMap;
  return new THREE.MeshToonMaterial(opts);
}

export const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
export const lowSphereGeo = new THREE.SphereGeometry(1, 10, 6);
// sphere whose poles point along ±z: the texture's "back" (u = 0.75) lands on top (+y),
// its "front" (u = 0.25) underneath, flanks on the sides. Used for the body segments.
export const bodySphereGeo = new THREE.SphereGeometry(1, 22, 16).rotateX(Math.PI / 2);

export function withOutline(mesh, thickness = 0.035) {
  // inverted-hull outline; thickness is in world units, converted per axis
  const hull = new THREE.Mesh(mesh.geometry, outlineMat);
  const s = mesh.scale;
  hull.scale.set(1 + thickness / s.x, 1 + thickness / s.y, 1 + thickness / s.z);
  hull.renderOrder = -1;
  mesh.add(hull);
  outlines.push(hull);
  return mesh;
}

export function blob(material, pos, radii, { outline = true, geo = sphereGeo, thickness } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  m.scale.set(...radii);
  m.castShadow = true;
  if (outline) withOutline(m, thickness);
  return m;
}

// Outline that pushes vertices out along their normals (works for any shape, including the
// body tube that is rebuilt every frame, where a scaled copy would not line up).
export function normalOutlineMaterial(thickness) {
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(P.outline) }, thickness: { value: thickness } },
    vertexShader: `
      uniform float thickness;
      void main() {
        vec3 p = position + normal * thickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 color;
      void main() { gl_FragColor = vec4(color, 1.0); }`,
    side: THREE.BackSide,
  });
  return m;
}
