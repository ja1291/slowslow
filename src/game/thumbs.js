import * as THREE from 'three';

// Item thumbnails (James 2026-12-04): each piece's real 3D model rendered once in a small
// offscreen view, turned into an image and cached, so shop lists and storage show what a thing
// looks like. One tiny renderer of its own, made the first time a thumbnail is asked for.

const SIZE = 112;
let r = null;
let scene = null;
let cam = null;
const cache = new Map();

function init() {
  if (r) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(SIZE, SIZE, false);
  r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9b2a6', 2.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(3, 6, 5);
  scene.add(sun);
  cam = new THREE.PerspectiveCamera(30, 1, 0.01, 200);
}

// render `obj` (or just the `focus` part of it) from three-quarters above, return a data URL.
// `px`: the picture's pixels (default SIZE; the second floor's card asks for a bigger one, so its
// two-storey house is sharp at the size it is shown. James 2026-12-06 三合院擴建)
export function snap(key, make, { focus = null, angle = 0.55, tilt = 0.45, pad = 1.25, px = SIZE } = {}) {
  if (cache.has(key)) return cache.get(key);
  let url = '';
  try {
    init();
    if (px !== SIZE) r.setSize(px, px, false);
    const obj = make();
    obj.traverse((o) => { if (o.isLight) o.intensity = 0; });
    scene.add(obj);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const o of [].concat(focus ? focus(obj) : obj)) box.expandByObject(o); // (a one-piece: torso and legs)
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const rad = Math.max(0.2, size.length() / 2) * pad;
    const dist = rad / Math.sin((cam.fov * Math.PI) / 360);
    cam.position.set(c.x + Math.sin(angle) * Math.cos(tilt) * dist, c.y + Math.sin(tilt) * dist, c.z + Math.cos(angle) * Math.cos(tilt) * dist);
    cam.lookAt(c);
    cam.near = dist / 50;
    cam.far = dist * 4;
    cam.updateProjectionMatrix();
    r.render(scene, cam);
    url = r.domElement.toDataURL('image/png');
    scene.remove(obj);
    obj.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  } catch {
    url = '';
  }
  if (px !== SIZE && r) r.setSize(SIZE, SIZE, false);
  cache.set(key, url);
  return url;
}

export const img = (url, cls = 'thumb') => (url ? `<img class="${cls}" src="${url}" alt="">` : '<span class="thumb none"></span>');
