import * as THREE from 'three';
import { createCat } from '../cat.js';
import { PALETTE as P } from '../palette.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createInput } from './input.js';
import { createThoughts } from './thoughts.js';
import { createCar } from './car.js';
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

const settings = { pixel: q.get('pixel') !== '0', pixelSize: Number(q.get('size')) || 2 };
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 700);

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
scene.fog = new THREE.Fog('#cfe3ec', 140, 320);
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
const car = createCar(world, scene);

// ---- OS bubble, input, player --------------------------------------------------
const thoughts = createThoughts($('os'));
const input = createInput({
  stick: $('stick'), knob: $('knob'), jumpBtn: $('btn-jump'), actBtn: $('btn-act'), runBtn: $('btn-run'), zoomTarget: app,
});
// fade to black and back, for the elevator
const fadeEl = $('fade');
let fading = null;
function fade(mid) {
  if (fading) return;
  fading = { t: 0, mid, done: false };
}
function updateFade(dt) {
  if (!fading) return;
  fading.t += dt;
  const T = 0.35;
  if (!fading.done && fading.t >= T) { fading.done = true; fading.mid(); }
  const k = fading.t < T ? fading.t / T : Math.max(0, 1 - (fading.t - T - 0.25) / T);
  fadeEl.style.opacity = k.toFixed(3);
  if (fading.t > T * 2 + 0.25) { fading = null; fadeEl.style.opacity = 0; }
}

const game = {
  say: (line) => thoughts.say(line),
  onExhausted: () => input.setRun(false),
  setMood: (name, seconds) => player.setMood(name, seconds),
  rest: (opts) => player.rest(opts),
  travel(place, line) {
    const p = world.places[place];
    fade(() => {
      player.teleport(p.pos, p.heading);
      placeCamera(0, true);
      if (line) thoughts.say(line);
    });
  },
};
const player = createPlayer(cat, world, game);

// ---- the car ---------------------------------------------------------------------
const seatTmp = new THREE.Vector3();
function getIn() {
  car.enter();
  player.drive({ seat: (out) => car.seat(out), heading: () => car.heading });
  thoughts.say(['出發！先開去金門街轉轉。', '安全帶繫好了。肉球放在方向盤上。', '今天去河濱吹風好了。'][Math.floor(Math.random() * 3)]);
}
function getOut() {
  const p = car.exit((pt) => player.isFree(pt));
  player.stopDriving(p, car.heading);
  thoughts.say('停好了。我的車技越來越好了。');
}
world.interactables.push({
  name: 'car', label: '開車', x: 0, z: 0, y: 0, r: 0,
  test: (p) => !car.driving && car.near(p, 2.6),
  run: () => getIn(),
});
const exitItem = { name: 'carExit', label: '下車', run: () => getOut() };

const spawnAt = q.get('spawn');
if (spawnAt === 'street' || spawnAt === 'car') player.teleport(world.places.lobbyOut.pos, world.places.lobbyOut.heading);
if (spawnAt === 'car') getIn();

// ---- camera: A Short Hike style, fixed angle, eased follow -----------------------
// zoom: 1 = default distance, up to 4x further out for a sense of direction
const CAM_OFFSET = new THREE.Vector3(0, 15, 19);
const LOOK_OFFSET = new THREE.Vector3(0, 1.2, -3);
const ZOOM_MIN = 1;
const ZOOM_MAX = 4;
let zoom = Number(q.get('zoom')) || 1;
let zoomShown = zoom;
const camTarget = new THREE.Vector3();
const look = new THREE.Vector3();
const offset = new THREE.Vector3();
const lead = new THREE.Vector3();
let driveMul = 1;
function placeCamera(dt, snap = false) {
  // the camera pulls back while driving (and looks ahead of the car); indoors it stays close
  const indoors = world.isIndoors(player.pos);
  const maxZ = indoors ? 1.6 : ZOOM_MAX;
  if (zoom > maxZ) zoom = maxZ;
  driveMul += ((car.driving ? 1.7 : 1) - driveMul) * (snap ? 1 : 1 - Math.exp(-dt * 2));
  const want = Math.min(zoom * driveMul, 5);
  zoomShown += (want - zoomShown) * (snap ? 1 : 1 - Math.exp(-dt * 8));
  offset.copy(CAM_OFFSET).multiplyScalar(zoomShown);
  const ls = car.driving ? car.speed * 0.45 : 0;
  lead.lerp(seatTmp.set(Math.sin(car.heading) * ls, 0, Math.cos(car.heading) * ls), snap ? 1 : 1 - Math.exp(-dt * 2));
  camTarget.copy(player.pos).add(lead).add(offset);
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  camera.position.lerp(camTarget, k);
  look.copy(camera.position).sub(offset).add(LOOK_OFFSET);
  camera.lookAt(look);
  // keep the shadow area big enough for what is on screen
  const sc = sun.shadow.camera;
  const ext = Math.min(24 * zoomShown, 80);
  scene.fog.near = 100 + 40 * zoomShown;
  scene.fog.far = 280 + 60 * zoomShown;
  if (Math.abs(sc.right - ext) > 1) {
    Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, far: 80 + 40 * zoomShown });
    sc.updateProjectionMatrix();
  }
  sun.position.copy(player.pos).add(lead).add(new THREE.Vector3(-8, 20, 10).multiplyScalar(Math.max(1, zoomShown * 0.8)));
  sun.target.position.copy(player.pos).add(lead);
}
function setZoom(z) { zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)); }
$('btn-zoom-in').onclick = () => setZoom(zoom - 0.75);
$('btn-zoom-out').onclick = () => setZoom(zoom + 0.75);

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
const runBtn = $('btn-run');
const staminaEl = $('stamina');
const staminaFill = $('stamina-fill');
let current = null;
function nearestInteractable() {
  if (player.isDriving()) return Math.abs(car.speed) < 1.5 ? exitItem : null;
  if (player.isBusy() || !player.isGrounded()) return null;
  let best = null;
  let bestD = Infinity;
  for (const it of world.interactables) {
    if (it.enabled && !it.enabled()) continue;
    if (it.test) {
      if (it.test(player.pos) && bestD > 0.5) { best = it; bestD = 0.5; }
      continue;
    }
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
const SIZES = [2, 3, 4, 5, 0];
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
const NO_INPUT = { x: 0, y: 0, jump: false, act: false, run: false, zoom: 0 };
const timer = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 1 / 20);
  const t = timer.getElapsed();
  const inp = input.poll();
  if (inp.zoom) setZoom(zoom + inp.zoom);
  if (fading) { inp.x = 0; inp.y = 0; inp.jump = false; inp.act = false; }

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

  if (player.isDriving()) {
    if (inp.jump) { thoughts.say('叭叭！'); player.setMood('meow', 0.8); }
    car.update(dt, inp);
    player.update(dt, NO_INPUT);
  } else {
    car.update(dt, NO_INPUT);
    player.update(dt, inp);
  }
  updateFade(dt);
  // stamina bar: shown while running or refilling; grey while empty and locked
  const st = player.stamina();
  staminaFill.style.transform = `scaleX(${st.value.toFixed(3)})`;
  staminaEl.classList.toggle('show', !player.isDriving() && (st.value < 0.999 || inp.run));
  staminaEl.classList.toggle('empty', st.exhausted);
  runBtn.classList.toggle('locked', st.exhausted);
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

window.__game = { player, cat, world, camera, car, game };
