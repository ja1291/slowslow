import * as THREE from 'three';
import { createCat } from '../cat.js';
import { PALETTE as P } from '../palette.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createInput } from './input.js';
import { createThoughts } from './thoughts.js';
import './game.css';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);

// ---- renderer with the pixel filter ----------------------------------------------
const app = $('app');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const settings = { pixel: q.get('pixel') !== '0', pixelSize: Number(q.get('size')) || 4 };
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 250);

function resize() {
  const w = app.clientWidth;
  const h = app.clientHeight;
  if (settings.pixel) {
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(1, Math.round(w / settings.pixelSize)), Math.max(1, Math.round(h / settings.pixelSize)), false);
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

// ---- scene ---------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfe3ec');
scene.add(new THREE.HemisphereLight('#ffffff', '#b8b4aa', 1.5));
const sun = new THREE.DirectionalLight('#fff6ea', 2.0);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 });
scene.add(sun, sun.target);

const world = createWorld(scene);
const cat = createCat();
scene.add(cat.object);

// ---- OS bubble, input, player --------------------------------------------------
const thoughts = createThoughts($('os'));
const input = createInput({ stick: $('stick'), knob: $('knob'), jumpBtn: $('btn-jump'), actBtn: $('btn-act') });
const game = {
  say: (line) => thoughts.say(line),
  setMood: (name, seconds) => player.setMood(name, seconds),
  rest: (opts) => player.rest(opts),
};
const player = createPlayer(cat, world, game);
if (q.get('spawn') === 'street') player.pos.set(0, 0, -14);

// ---- camera: A Short Hike style, fixed angle, eased follow -----------------------
const CAM_OFFSET = new THREE.Vector3(0, 15, 19);
const LOOK_OFFSET = new THREE.Vector3(0, 1.2, -3);
const camTarget = new THREE.Vector3();
const look = new THREE.Vector3();
function placeCamera(dt, snap = false) {
  camTarget.copy(player.pos).add(CAM_OFFSET);
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  camera.position.lerp(camTarget, k);
  look.copy(camera.position).sub(CAM_OFFSET).add(LOOK_OFFSET);
  camera.lookAt(look);
  sun.position.copy(player.pos).add(new THREE.Vector3(-8, 20, 10));
  sun.target.position.copy(player.pos);
}

// hide walls that stand between the camera and the cat
function updateOccluders() {
  for (const c of world.colliders) {
    if (!c.occluder || !c.mesh) continue;
    const between = c.max.z > player.pos.z + 0.8 && c.min.z < camera.position.z
      && c.max.x > Math.min(player.pos.x, camera.position.x) - 6 && c.min.x < Math.max(player.pos.x, camera.position.x) + 6;
    c.mesh.visible = !between;
  }
}

// ---- interactions & zones ------------------------------------------------------
const actBtn = $('btn-act');
let current = null;
function nearestInteractable() {
  if (player.isBusy() || !player.isGrounded()) return null;
  let best = null;
  let bestD = Infinity;
  for (const it of world.interactables) {
    if (it.enabled && !it.enabled()) continue;
    if (Math.abs(player.pos.y - it.y) > 1.6) continue;
    let d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z);
    if (it.rect) {
      const [x0, x1, z0, z1] = it.rect;
      const inside = player.pos.x > x0 && player.pos.x < x1 && player.pos.z > z0 && player.pos.z < z1;
      if (!inside) continue;
      d = 0;
    } else if (d >= it.r) continue;
    if (d < bestD) { best = it; bestD = d; }
  }
  return best;
}

let zoneDelay = 0.8;
function checkZones(dt) {
  zoneDelay -= dt;
  if (zoneDelay > 0) return;
  for (const z of world.zones) {
    if (z.seen) continue;
    if (player.pos.x > z.x0 && player.pos.x < z.x1 && player.pos.z > z.z0 && player.pos.z < z.z1) {
      z.seen = true;
      thoughts.say(z.line);
      zoneDelay = 2.5;
      break;
    }
  }
}

// ---- settings ------------------------------------------------------------------
const pixelBtn = $('btn-pixel');
const SIZES = [3, 4, 5, 6, 0];
function syncPixel() { pixelBtn.textContent = settings.pixel ? `像素 ${settings.pixelSize}` : '像素 關'; }
pixelBtn.onclick = () => {
  const i = SIZES.indexOf(settings.pixel ? settings.pixelSize : 0);
  const next = SIZES[(i + 1) % SIZES.length];
  settings.pixel = next !== 0;
  if (next) settings.pixelSize = next;
  resize();
  syncPixel();
};
syncPixel();
resize();
placeCamera(0, true);

// ---- loop ----------------------------------------------------------------------
const head = new THREE.Vector3();
const timer = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 1 / 20);
  const t = timer.getElapsed();
  const inp = input.poll();

  current = nearestInteractable();
  if (current) {
    actBtn.textContent = current.label;
    actBtn.classList.add('show');
    if (inp.act) {
      player.wake();
      current.run(game);
      current = null;
      actBtn.classList.remove('show');
    }
  } else {
    actBtn.classList.remove('show');
  }

  player.update(dt, inp);
  cat.update(t, dt);
  checkZones(dt);
  placeCamera(dt);
  updateOccluders();

  head.copy(player.pos);
  head.y += 2.6;
  head.project(camera);
  thoughts.update(dt, { x: (head.x * 0.5 + 0.5) * app.clientWidth, y: (-head.y * 0.5 + 0.5) * app.clientHeight + app.offsetTop });

  renderer.render(scene, camera);
});

window.__game = { player, cat, world, camera };
