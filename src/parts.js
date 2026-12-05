import * as THREE from 'three';
import { PALETTE as P } from './palette.js';
import { toonGradient } from './textures.js';

// Shared mesh helpers: toon materials, inverted-hull outlines, ellipsoid blobs.

const gradient = toonGradient();
export const outlineMat = new THREE.MeshBasicMaterial({ color: P.outline, side: THREE.BackSide });
// Every outline hull carries this mark, so whoever wants to switch a character's outlines can find
// them under that character (cat.js setOutline). There used to be a module-level list of every
// hull ever made instead, and it kept each taken-off piece of clothing alive for good
// (James 2026-12-05 建模: the game must not get slower).
export const markOutline = (hull) => { hull.userData.outline = true; return hull; };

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
  mesh.add(markOutline(hull));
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
// body tube that is rebuilt every frame, where a scaled copy would not line up). Same colour as
// the scaled-copy outline above (the shader converts to the output colour space itself, which a
// plain ShaderMaterial does not do: without it the line came out near black next to the head's
// slate one).
// `push` moves the hull away from the camera by that distance without moving it on screen, so
// the line only shows where nothing of the cat lies that close behind it: on the silhouette, not
// where a part lies on the body. The cat's ears use it (a hairline only where the ear stands
// clear of the head); her legs have the same thing per vertex, see skinnedOutlineMaterial.
export function normalOutlineMaterial(thickness, push = 0) {
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(P.outline) }, thickness: { value: thickness }, push: { value: push } },
    vertexShader: `
      uniform float thickness;
      uniform float push;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position + normal * thickness, 1.0);
        mv.xyz += normalize(mv.xyz) * push;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
  });
  return m;
}

// The same outline as a child hull, for shapes a scaled copy cannot follow (tapered limbs,
// paws with toes, rings). Proportions belong in the geometry, not in the mesh's scale.
const normalOutlineMats = new Map();
export function withNormalOutline(mesh, thickness = 0.028) {
  if (!normalOutlineMats.has(thickness)) normalOutlineMats.set(thickness, normalOutlineMaterial(thickness));
  const hull = new THREE.Mesh(mesh.geometry, normalOutlineMats.get(thickness));
  hull.renderOrder = -1;
  mesh.add(markOutline(hull));
  return mesh;
}

// The same outline for a skinned mesh (the cat's legs: every rigid part of all four legs in one
// mesh, each vertex riding one bone). `push` is a vertex attribute here, as each part wants its
// own (James 2026-12-05 建模).
export function skinnedOutlineMaterial(thickness) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(P.outline) }, thickness: { value: thickness } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float thickness;
      attribute float push;
      void main() {
        #include <skinbase_vertex>
        vec3 transformed = position + normal * thickness;
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
        mv.xyz += normalize(mv.xyz) * push;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
  });
}
