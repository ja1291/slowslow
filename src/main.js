import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createCat } from './cat.js';
import { PALETTE as P } from './palette.js';
import './style.css';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(P.bg);

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.85, -0.1);
controls.enableDamping = true;
controls.minDistance = 2.5;
controls.maxDistance = 9;
controls.enablePan = false;

// light: warm sun from the front-left, soft sky fill
scene.add(new THREE.HemisphereLight('#ffffff', '#b8b8b4', 1.6));
const sun = new THREE.DirectionalLight('#fffaf3', 2.2);
sun.position.set(-2.5, 5, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(512, 512);
sun.shadow.camera.left = -2;
sun.shadow.camera.right = 2;
sun.shadow.camera.top = 2;
sun.shadow.camera.bottom = -2;
scene.add(sun);

// floor: white tiles like the floor in James's photos. While walking it slides under the
// cat at the stance speed, so the planted paws stay put instead of skating.
const FLOOR_R = 1.6;
const TILE_REPEAT = 4;
function tileTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#eeeae2';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#d2ccc0';
  g.fillRect(0, 0, 64, 2);
  g.fillRect(0, 0, 2, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(TILE_REPEAT, TILE_REPEAT);
  t.magFilter = THREE.NearestFilter;
  return t;
}
const floorTex = tileTexture();
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(FLOOR_R, FLOOR_R, 0.06, 40),
  [
    new THREE.MeshLambertMaterial({ color: '#d8d2c6' }),
    new THREE.MeshLambertMaterial({ map: floorTex }),
    new THREE.MeshLambertMaterial({ color: '#d8d2c6' }),
  ],
);
floor.position.y = -0.03;
floor.receiveShadow = true;
scene.add(floor);

const cat = createCat();
scene.add(cat.object);

// ---- views ----------------------------------------------------------------
const VIEWS = {
  oblique: [2.0, 2.8, 4.6],
  front: [0, 1.0, 5.2],
  face: [0, 1.3, 2.6],
  back: [0, 1.0, -5.2],
  left: [5.2, 1.0, -0.1],
  right: [-5.2, 1.0, -0.1],
  top: [0, 5.6, 0.25],
  bottom: [0, -4.6, 0.6],
};
let tween = null;
function goTo(name) {
  const to = new THREE.Vector3(...VIEWS[name]);
  tween = { from: camera.position.clone(), to, t: 0 };
  floor.visible = name !== 'bottom';
}
camera.position.set(...VIEWS.oblique);

// ---- pixel filter -----------------------------------------------------------
const state = { pixel: true, pixelSize: 4, outline: true, spin: false };

function resize() {
  const w = app.clientWidth;
  const h = app.clientHeight;
  if (state.pixel) {
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(1, Math.round(w / state.pixelSize)), Math.max(1, Math.round(h / state.pixelSize)), false);
    renderer.domElement.classList.add('pixelated');
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    renderer.domElement.classList.remove('pixelated');
  }
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---- UI ---------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
function syncButtons() {
  $('btn-pixel').classList.toggle('on', state.pixel);
  $('btn-outline').classList.toggle('on', state.outline);
  $('btn-spin').classList.toggle('on', state.spin);
  $('pixel-size').disabled = !state.pixel;
  $('pixel-size-label').textContent = state.pixel ? `像素 ${state.pixelSize}` : '像素 關';
}
$('btn-pixel').onclick = () => { state.pixel = !state.pixel; resize(); syncButtons(); };
$('btn-outline').onclick = () => { state.outline = !state.outline; cat.setOutline(state.outline); syncButtons(); };
$('btn-spin').onclick = () => { state.spin = !state.spin; controls.autoRotate = state.spin; syncButtons(); };
$('pixel-size').oninput = (e) => { state.pixelSize = Number(e.target.value); resize(); syncButtons(); };
document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => goTo(b.dataset.view); });
function setMood(name) {
  cat.setMood(name);
  document.querySelectorAll('[data-mood]').forEach((b) => b.classList.toggle('on', b.dataset.mood === name));
}
document.querySelectorAll('[data-mood]').forEach((b) => { b.onclick = () => setMood(b.dataset.mood); });
function syncActions() {
  const a = cat.getAction();
  document.querySelectorAll('[data-action]').forEach((b) => b.classList.toggle('on', b.dataset.action === a));
}
document.querySelectorAll('[data-action]').forEach((b) => {
  b.onclick = () => { cat.setAction(b.dataset.action); syncActions(); };
});
controls.autoRotateSpeed = 2.5;

// allow ?view=front&pixel=0 for quick links and screenshots
const q = new URLSearchParams(location.search);
if (q.get('pixel') === '0') state.pixel = false;
if (q.get('size')) state.pixelSize = Number(q.get('size'));
if (q.get('outline') === '0') { state.outline = false; cat.setOutline(false); }
if (q.get('view') && VIEWS[q.get('view')]) {
  camera.position.set(...VIEWS[q.get('view')]);
  floor.visible = q.get('view') !== 'bottom';
}
setMood(q.get('mood') || 'neutral');
// ?at=0.6 freezes the animation that many seconds into the action (for checking poses);
// a jump is started from standing so it is judged from its usual starting point
const at = q.get('at') !== null ? parseFloat(q.get('at')) : null;
if (q.get('action')) {
  if (at !== null) {
    if (q.get('action') === 'jump') {
      cat.setAction('stand');
      for (let i = 0; i < 120; i++) cat.update(i / 60, 1 / 60);
    }
    cat.setAction(q.get('action'));
    for (let i = 0; i < Math.round(at * 60); i++) cat.update(2 + i / 60, 1 / 60);
  } else {
    cat.setAction(q.get('action'));
  }
}
syncActions();
$('pixel-size').value = state.pixelSize;
syncButtons();
resize();

// ---- loop -------------------------------------------------------------------
const timer = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  if (tween) {
    tween.t = Math.min(tween.t + dt / 0.6, 1);
    const k = 1 - (1 - tween.t) ** 3;
    camera.position.lerpVectors(tween.from, tween.to, k);
    if (tween.t >= 1) tween = null;
  }
  if (at === null) cat.update(t, dt);
  // cylinder cap UVs: u follows z across the disc, so sliding toward -z means u offset grows
  floorTex.offset.x += (cat.groundSpeed() * dt * TILE_REPEAT) / (2 * FLOOR_R);
  if (t % 0.25 < dt) syncActions(); // jump returns to the previous action by itself
  controls.update();
  renderer.render(scene, camera);
});
