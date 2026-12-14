import { createNian } from './nian.js';
import { initErrand } from './errand.js';
import { initBuffs, grantBuff } from './buffs.js';
import * as THREE from 'three';
import { createCat } from '../cat.js';
import { createWorld } from './world.js';
import { createCity } from './city.js';
import { createPlayer } from './player.js';
import { createInput } from './input.js';
import { createThoughts } from './thoughts.js';
import { createCar, HATCH } from './car.js';
import { SCOOTER } from './scooter.js';
import { createTraffic } from './traffic.js';
import { createPeople, createBubbles } from './npc.js';
import { createPickups } from './pickups.js';
import { createCollect } from './collect.js';
import { createSave, fresh, describe, when, SNAP_NAMES } from './save.js';
import { createCloud } from './cloud.js';
import { createShared } from './shared.js';
import { createSharedPanel } from './shared-panel.js';
import { createPresence } from './presence.js';
import { createPartnerHome } from './partner-home.js';
import { createReporter, snapshot } from './report.js';
import { createAudit, freeFurniture } from './audit.js';
import { createCooking } from './cooking.js';
import { createKitchenLife, setOnCatWash } from './kitchenlife.js';
import { createWishes } from './wishes.js';
import { createBathing } from './bathing.js';
import { createHomeLevel } from './homelevel.js';
import { createAllowance } from './allowance.js';
import { openGuide } from './guide.js';
import { createHunger } from './hunger.js';
import { createAlbum } from './album.js';
import { iconByName } from './icons.js';
import { createAlumni } from './alumni.js';
import { createMinimap } from './minimap.js';
import { createEvents } from './events.js';
import { createHome } from './home.js';
import { createNeeds } from './needs.js';
import { createLala } from './lala.js';
import { createGao } from './gao.js';
import { startUpdateCheck } from './update-check.js';
import { createGuard } from './guard.js';
import { setupInstall } from './install.js';
import { createWalkPilot } from './walkpilot.js';
import { hingeDoor, through, pairDoor } from './doors.js';
import { createMail, giftName } from './mail.js';
import { createSfx } from './sfx.js';
import { createTrips, drawPhoto } from './trips.js';
import { createFuel } from './fuel.js';
import { createStalls } from './stalls.js';
import { createParks } from './parks.js';
import { createExplore } from './explore.js';
import { createFishing } from './fishing.js';
import { createRealty } from './realty.js';
import { createBasement } from './basement.js';
import { createExpand } from './expand.js';
import { createReno } from './reno.js';
import { createUpstairs } from './upstairs.js';
import { CLOTHES, CAT_WEAR, PERSON_SLOTS, CAT_SLOTS, SLOT_NAMES, STYLE_NAMES, catWear, putOn } from './wardrobe.js';
import { thumbOf } from './shop.js';
import { LALA_FOOD, MATERIALS, STYLES } from './furniture.js';
import { createBuild, MAT_KEYS, FLOOR_TYPES } from './build.js';
import { HOME } from './world.js';
import { MODELS, modelOf, carKit, scooterKit, buildDisplay } from './vehicles.js';
import { createPhone } from './phone.js';
import { createClock, dateOf, FESTIVALS } from './clock.js';
import { createMall } from './mall.js';
import { createMallFront } from './mallfront.js';
import { loadCityCache, saveCityCache } from './citycache.js';
import { createClassroom } from './classroom.js';
import { createCareer, RANKS } from './career.js';
import { createFarm } from './farm.js';
import { createCourtyard } from './courtyard.js';
import { createShelter } from './shelter.js';
import { createFestivals } from './festivals.js';
import { createFestCity, decoFor, festIndex } from './festcity.js';
import { createEventsBoard } from './events-board.js';
import { createOffice } from './office.js';
import { inCampus } from './campus.js';
import { CATALOG, footprintOf, BUILD_COST } from './furniture.js';
import { applySanheyuan, wantsApply, jobOf } from './sanheyuan.js';
const CATALOG_NAME = (id) => CATALOG[id].name;
import { createAutopilot } from './autopilot.js';
import { createShop, createDrawer } from './shop.js';
import { pointInPoly, overFootprint } from './collide.js';
import './game.css';
import { ui as uiZ, manualScale, setManual as setUiManual } from './uiscale.js';
// 思源黑體 (James 2026-12-04): signs and labels drawn into canvases need the font loaded first;
// wait for it briefly (never more than 2.5 s, so a slow network doesn't hold the game up)
await Promise.race([document.fonts?.load('700 40px "Noto Sans TC"', '林慢慢').then(() => document.fonts.ready), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
import { expand, accordion, popIn, popOut, confirmBox } from './ui.js';
import { createGains } from './gains.js';
import { createSideJobs } from './sidejob.js';
import { createBento } from './bento.js';
import { createBentoStall } from './bento-stall.js';
import { createLuck } from './luck.js';
import { createCinema, createGachaCounter } from './mallplus.js';
import { createBathShop } from './bathshop.js';
import { createCraft } from './craft.js';
import { createTemple } from './temple.js';
import { createUpkeep } from './upkeep.js';
import { createOuting } from './outing.js';
import { createHotel } from './hotel.js';
import { createHotelStay } from './hotel-stay.js';
import { createAffinity } from './affinity.js';
import { createStocks, STOCKS } from './stocks.js';
import { createGold, sellPx as goldSellPx } from './gold.js';
import { createBank } from './bank.js';
import { createKeeper } from './keeper.js';
import { createLandlord } from './landlord.js';
import { createCivic } from './civic.js';
import { createVisitors } from './visitors.js';
import { createStitch } from './stitch.js';
import { createMrt } from './mrt.js';
import { createHeadlines } from './headlines.js';
import { createSell } from './sell.js';
import { MRT_STATIONS } from './mrt-data.js';
const mrtName = (k) => MRT_STATIONS[k].name;

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);

// ---- renderer with the pixel filter ----------------------------------------------
const app = $('app');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

// 像素 (James 2026-12-04): just 有 / 無. 有 = one canvas pixel per screen point (setPixelRatio 1)
const settings = { pixel: q.get('pixel') !== '0', pixelSize: Number(q.get('size')) || 1 };
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 900);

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

const save = createSave();
// cloud saves (Google sign-in); the menu shows the state
const cloud = createCloud({ save, onStatus: () => cloudUi() });
// 共享世界 (James 2026-12-05): see shared.js
const shared = createShared({ cloud, save, onChange: () => { sharedPanel?.render(); syncHouses(); } });
// 三合院擴建 (James 2026-12-06, sanheyuan.js): which size the house is, read once, here. A finished
// job the player has opened the door on (job.apply), or an enlarged house with a room still in the
// old size, is applied now: every room and everything in them moved into the bigger rooms on a
// copy, then written in one go, or nothing is written at all and the game starts as it was.
// AFTER createCloud (it has noted when this save was last written, so this fix-up cannot make an
// old save look newer than the account's copy) and BEFORE the city, the world, home and build are
// made (they read the house as they start). A save without the key: nothing happens here.
function bootSanheyuan() {
  // (only on the first try, and without the door's apply flag: a failed door pressed again must not
  // push the six 重要 slots out, and going back to this copy must give the old house with the ribbon
  // up, not enlarge it again. James 2026-12-06 三合院擴建)
  if (wantsApply(save.data) === 'apply' && !save.data.sanheyuan.fail) {
    const pre = JSON.parse(JSON.stringify(save.data));
    delete pre.sanheyuan.job.apply;
    // (the second floor has its own label. James 2026-12-06 三合院擴建)
    save.snapshot('mark', jobOf(save.data)?.tier === 2 ? '加蓋二樓前（完工未開放）' : '三合院擴建前（完工未入住）', pre);
  }
  // (cost: what a partition the staircase takes down gives back. James 2026-12-06 三合院擴建)
  const r = applySanheyuan(save.data, { fp: footprintOf, cost: BUILD_COST, now: save.data.clock?.min ?? 0 });
  if (r.patch) { save.update(r.patch); save.flush(); } // (update first: flush alone writes nothing)
  return r; // { tier, from?, applied?, healed?, failed? }
}
const sanheyuanBoot = bootSanheyuan();
let sharedPanel = null;
let syncHouses = () => {}; // 共享世界: whose the houses are (set up with the real estate below)
let presence = null; // 線上看到對方 (presence.js), set up further down
let partnerHome = null; // 對方的家 (partner-home.js), set up further down
function cloudUi() {
  const el = document.getElementById('cloud-status');
  if (!el) return;
  el.textContent = cloud.user ? `${cloud.user.displayName || cloud.user.email}・${cloud.status}` : cloud.status;
  document.getElementById('cloud-login').style.display = cloud.enabled && !cloud.user ? '' : 'none';
  document.getElementById('cloud-sync').style.display = cloud.user ? '' : 'none';
  document.getElementById('cloud-logout').style.display = cloud.user ? '' : 'none';
}
// 讀取加速 (James 2026-12-05): lots and buildings as worked out last time on this build (citycache.js)
const city = createCity(scene, { cache: await loadCityCache() });
if (city.toCache) setTimeout(() => saveCityCache(city.toCache), 5000);
// 起始地 (James 2026-12-06「以後新玩家也可以自選起始地」): the 三合院 and its street of shops stand
// at 金門街 (板橋) or on a street in 永和 (city.homes), as the save says (save.data.homeAt)
const HOME_AT = city.homes?.[save.data.homeAt] ? save.data.homeAt : 'kinmen';
if (HOME_AT !== 'kinmen') city.home = city.homes[HOME_AT];
const world = createWorld(scene, city.home, { tier: sanheyuanBoot.tier });
// moved house (起始地 changed): the cat, the car and the scooter start at the new home
// (homeSpot: the 永和 street itself moved once, James 2026-12-06, off the second carriageway of 環河東路二段)
const HOME_SPOT = `${Math.round(city.home.x)},${Math.round(city.home.z)}`;
const homeMoved = (save.data.homeFrom && save.data.homeFrom !== HOME_AT) || (save.data.homeSpot ? save.data.homeSpot !== HOME_SPOT : HOME_AT !== 'kinmen');
if (homeMoved) save.update({ place: 'flat', pos: null, driving: false, car: null, moto: null });
save.update({ homeFrom: HOME_AT, homeSpot: HOME_SPOT });
city.addColliders(world.colliders);
city.addColliders([world.homeSolid, world.shopSolid, ...(world.rowSolids || [])].filter(Boolean));
const zones = [...world.zones, ...city.zones];
for (const z of zones) if (save.data.seen.includes(z.name)) z.seen = true;
const cat = createCat();
scene.add(cat.object);

// the environment the cat and the car collide with
let traffic = null;
let people = null;
const SIDEWALK = 3.2;
let lala = null; // 拉拉 (created once the home is set up)
let gaoRef = null; // 高市長
let extraPlaces = []; // more named map places added by other systems (stalls, gas stations)
let realtyRef = null;
let renoRef = null; // 三合院整體擴建 (James 2026-12-06 三合院擴建, reno.js), made with the crews further down
let officeRef = null;
let walkPilotRef = null;
let collectRef = null;
const mallRefs = [];
let hungerRef = null; // 肚子餓 (James 2026-12-05, hunger.js)
let bathingRef = null; // 家人洗澡 (James 2026-12-05, bathing.js)
let allowanceRef = null; // 孝親費 (James 2026-12-05, allowance.js)
let upkeepRef = null; // 家電保養 (James 2026-12-06, upkeep.js)
let homeLevelRef = null; // 家的等級 (James 2026-12-05, homelevel.js)
let wishesRef = null; // 拉拉、高市長的心願 (James 2026-12-05, wishes.js)
let keeperRef = null; // 管家 芳姐 (James 2026-12-06, keeper.js)
let kitchenRef = null; // 在家開伙、飯後碗盤 (James 2026-12-05, kitchenlife.js)
let atFamilyHome = () => true; // real estate: is the interior showing the house the family lives in?
const env = {
  spawn: world.spawn,
  carSpot: world.carSpot,
  solids: city.solids,
  near(x, z, r) {
    const out = city.solids.query(x - r, z - r, x + r, z + r).slice();
    if (traffic) for (const v of traffic.near(x, z, r)) out.push(v);
    if (officeRef && officeRef.inside({ x, z })) out.push(...officeRef.solids());
    if (mallRefs.length) for (const m of mallRefs) if (m.inside({ x, z })) out.push(...m.solids());
    for (const who of [lala, gaoRef]) if (who?.solid.enabled && Math.abs(who.solid.min.x - x) < r + 3 && Math.abs(who.solid.min.z - z) < r + 3) out.push(who.solid);
    // someone walking across the street is solid too
    if (people) {
      for (const p of people.people) {
        if (Math.abs(p.x - x) > r + 2 || Math.abs(p.z - z) > r + 2) continue; // everyone on foot is solid (James 2026-12-04)
        p.solid = p.solid || { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 4, z: 0 }, enabled: true };
        Object.assign(p.solid.min, { x: p.x - 0.8, z: p.z - 0.8 });
        Object.assign(p.solid.max, { x: p.x + 0.8, z: p.z + 0.8 });
        p.solid.ped = true;
        out.push(p.solid);
      }
    }
    return out;
  },
  blocked: (x, z) => x > -5000 && city.inWater(x, z) && !city.roadAt(x, z, SIDEWALK),
  // the top of a road viaduct under (x, z) near height y (James 2026-12-06 上快速道路, city.deckAt)
  deckAt: (x, z, y, reach, edge, prefer) => city.deckAt(x, z, y, reach, edge, prefer),
  // the cat on foot also walks decks that cars never use: the 捷運 viaducts (James 2026-12-12「在高架上走」,
  // main.js adds mrt.deckAt here). The nearest in height wins.
  extraDecks: [],
  footDeckAt(x, z, y, reach, edge) {
    let d = city.deckAt(x, z, y, reach, edge);
    for (const f of this.extraDecks) {
      const e = f(x, z, y, reach, edge);
      if (e && (!d || Math.abs(e.h - y) < Math.abs(d.h - y))) d = e;
    }
    return d;
  },
};

// ---- OS bubble, input, player --------------------------------------------------
const thoughts = createThoughts($('os'));
// 對帳 (James 2026-12-05): the game keeps its own books of 小魚乾 and furniture and quietly tells
// James when they do not add up (audit.js); it never changes the save
const audit = createAudit({ save, report: (p) => { try { reporter.audit(p); } catch { /* not ready yet */ } } });
window.__audit = audit;
{
  const say0 = thoughts.say.bind(thoughts);
  thoughts.say = (t, ...a) => { audit.say(t); return say0(t, ...a); };
}
// ---- sound (James 2026-12-04): made on the fly, see sfx.js ----
const sfx = createSfx({ enabled: save.data.settings?.sound !== false });
{
  const addFish0 = save.addFish.bind(save);
  save.addFish = (n) => { const was = save.data.fish; addFish0(n); try { audit.fish(save.data.fish - was, was); } catch { /* books only */ } if (n > 0) sfx.coin(n); else if (n < 0) sfx.pay(-n); }; // paying has its own sound (James 2026-12-05)
  const addItem0 = save.addItem.bind(save);
  save.addItem = (...a) => { addItem0(...a); sfx.pickup(); };
}
const bubbles = createBubbles($('npc'), camera, app);
const input = createInput({
  stick: $('stick'), knob: $('knob'), jumpBtn: $('btn-jump'), actBtn: $('btn-act'), runBtn: $('btn-run'), zoomTarget: app,
});

// fade to black and back, for the elevator
const fadeEl = $('fade');
let fading = null;
// `end` (optional): called once the picture is back (James 2026-12-06 三合院擴建: the stairs count
// her rest from when she can see the floor she came onto)
function fade(mid, end = null) {
  if (fading) return;
  fading = { t: 0, mid, done: false, end };
}
function updateFade(dt) {
  if (!fading) return;
  fading.t += dt;
  const T = 0.35;
  if (!fading.done && fading.t >= T) { fading.done = true; fading.mid(); }
  const k = fading.t < T ? fading.t / T : Math.max(0, 1 - (fading.t - T - 0.25) / T);
  fadeEl.style.opacity = k.toFixed(3);
  if (fading.t > T * 2 + 0.25) { const end = fading.end; fading = null; fadeEl.style.opacity = 0; end?.(); }
}

let cookingRef = null;
const game = {
  cook: (stove) => cookingRef?.open(stove),
  // each kind of building job has its own sound (James 2026-12-05: 建造敲打聲)
  say: (line) => {
    if (/^砌了/.test(line)) { sfx.brick(); setTimeout(() => sfx.hammer(1), 500); } else if (/^開了一扇門/.test(line)) { sfx.saw(2); setTimeout(() => sfx.hammer(3), 750); } else if (/^窗戶裝好/.test(line)) sfx.window();
    else if (/鋪好/.test(line)) sfx.tile(); else if (/^整間都粉刷/.test(line)) sfx.paint(); else if (/^(拆掉了|把 \d+ 格地板拆回|牆拆掉了)/.test(line)) sfx.crash();
    else if (/放好了。$/.test(line)) sfx.place(0.5);
    thoughts.say(line);
  },
  sfx,
  onExhausted: () => input.setRun(false),
  setMood: (name, seconds) => player.setMood(name, seconds),
  rest: (opts) => player.rest(opts),
  focus: (sec) => { focusT = sec; sfx.purr(sec); },
  travel(place, line) {
    if (renoRef?.closing) return; // (三合院擴建: reno.js moves her itself)
    const p = world.places[place];
    // a door in the way opens first (James 2026-12-04)
    const door = doorFor(place);
    if (door && !fading) { through(door, () => game.travel2(place, line)); return; }
    game.travel2(place, line);
  },
  travel2(place, line) {
    const p = world.places[place];
    fade(() => {
      player.teleport(p.pos, p.heading);
      placeCamera(0, true);
      if (line) thoughts.say(line);
      persist(true);
    });
  },
};
const player = createPlayer(cat, env, game);
cookingRef = createCooking({ save, game, player, panel: $('cook'), sfx, onCook: () => kitchenRef?.add(1) });
// ---- doors on hinges (James 2026-12-04): the flat's front door, the 三合院's main door ----
const doors = {
  flat: world.doorMeshes?.flat ? hingeDoor(world.doorMeshes.flat.mesh, { axis: 'x', width: world.doorMeshes.flat.width, side: -1, swing: -1 }) : null,
  main: world.doorMeshes?.main ? pairDoor(world.doorMeshes.main.leaves, { axis: world.doorMeshes.main.axis, width: world.doorMeshes.main.width, swing: 1 }) : null,
};
for (const d of Object.values(doors)) if (d) { const o = d.open; d.open = (...a) => { if (!d.isOpen) sfx.door(); o(...a); }; }
function doorFor(place) {
  const p = player.pos;
  if (world.isFlat(p) && Math.hypot(p.x - (HOME.x), p.z + 9) < 6 && (place === 'lobbyOut')) return doors.flat;
  if (place === 'flat' && doors.main) {
    const it = world.interactables.find((i) => i.name === 'lobbyIn');
    if (it && Math.hypot(p.x - it.x, p.z - it.z) < 6) return doors.main;
  }
  return null;
}
game.openShop = (key) => shop.open(key);
game.inspect = (kind, key) => shop.inspect(kind, key);
const buyCard = $('buy-card');

// ---- the car and the scooter -------------------------------------------------------
const car = createCar(env, scene, HATCH);
const moto = createCar(env, scene, { ...SCOOTER, spot: world.motoSpot });
const rides = [car, moto];
let ride = null; // the vehicle the cat is on, if any
const EXPRESS = 1.8; // top speed on the commute's expressway (James 2026-12-04)
let expressSaid = false;
const seatTmp = new THREE.Vector3();
const LINES_IN = {
  car: ['出發！今天走環漢路。', '安全帶繫好了。肉球放在方向盤上。', '去東吳的路我閉著眼睛都會開。（不行，要張開）'],
  scooter: ['安全帽戴好了，耳朵有點擠。', '騎車吹風最舒服了。', '小白，出發！'],
};
const LINES_OUT = { car: '停好了。我的車技越來越好了。', scooter: '機車停好，腳架放下。' };
const rideTmp = new THREE.Vector3();
function getIn(v) {
  if (walkPilotRef?.active) walkPilotRef.stop(); // walking somewhere on its own ends when it gets on
  if (collectRef?.active) collectRef.stop();
  v.enter();
  sfx.carDoor(v === moto ? 'moto' : 'car');
  ride = v;
  player.drive({ seat: (out) => v.seat(out), heading: () => v.heading, tilt: v.tilt, pose: v.pose });
  const l = LINES_IN[v.name];
  thoughts.say(l[Math.floor(Math.random() * l.length)]);
}
function getOut() {
  const v = ride;
  if (autopilot?.active) autopilot.stop();
  const p = v.exit((pt) => player.isFree(pt));
  ride = null;
  sfx.carDoor(v === moto ? 'moto' : 'car');
  player.stopDriving(p, v.heading);
  thoughts.say(LINES_OUT[v.name]);
  persist(true);
}
world.interactables.push({
  name: 'car', label: '開車', x: 0, z: 0, y: 0, r: 0,
  test: (p) => !car.driving && car.near(p, 2.6),
  run: () => getIn(car),
}, {
  name: 'scooter', label: '騎機車', x: 0, z: 0, y: 0, r: 0,
  test: (p) => !moto.driving && moto.near(p, 1.6),
  run: () => getIn(moto),
});
const exitItem = { name: 'carExit', label: '下車', run: () => getOut() };
let workExit = null; // 下車 + straight into 愛徒樓, set up with the campus below

// ---- vehicle colours (menu) ---------------------------------------------------------
const PAINTS = [
  ['薄荷綠', '#a9cbb8'], ['奶油黃', '#efd9a7'], ['天空藍', '#9cc3de'], ['磚紅', '#c0645a'], ['珍珠白', '#f4f3ee'],
  ['石墨灰', '#5b5f66'], ['櫻花粉', '#ebb3bf'], ['橄欖綠', '#8f9a62'], ['海軍藍', '#36507a'], ['橘子', '#e8945a'],
];
// a drop-down per vehicle (James 2026-12-04: saves room in the menu), with a dot of the colour
function paintRow(el, key, vehicle) {
  const dot = $(`dot-${key}`);
  const cur = save.data.colors[key];
  el.innerHTML = (PAINTS.some(([, h]) => h === cur) ? '' : '<option value="" selected>原廠色</option>')
    + PAINTS.map(([name, hex]) => `<option value="${hex}" ${cur === hex ? 'selected' : ''}>${name}</option>`).join('');
  if (dot) dot.style.background = cur || '#ccc';
  el.onchange = () => {
    const hex = el.value;
    const name = PAINTS.find(([, h]) => h === hex)?.[0];
    if (!name) return;
    save.data.colors[key] = hex;
    save.update({ colors: save.data.colors });
    save.flush();
    vehicle.setColor(hex);
    paintRow(el, key, vehicle);
    dot?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
    thoughts.say(`${key === 'car' ? '車子' : '機車'}換成${name}了。`);
  };
}
car.setColor(save.data.colors.car);
moto.setColor(save.data.colors.scooter);
// ---- the garage: which models the cat owns and which one it uses (James 2026-12-04, 車行) ----
if (!save.data.garage) save.update({ garage: { car: { owned: ['hatch'], use: 'hatch' }, moto: { owned: ['basic'], use: 'basic' } } });
const KITS = { car: carKit, moto: scooterKit };
const vehicleOf = (kind) => (kind === 'car' ? car : moto);
function applyModel(kind) { vehicleOf(kind).setModel(modelOf(kind, save.data.garage[kind].use), KITS[kind]); }
applyModel('car');
applyModel('moto');
// showroom models out front of the 機車行 and the 汽車展示中心
{
  const shows = { moto: ['city', 'electric', 'sport'], car: ['gt', 'rally'] };
  const colours = ['#d8352f', '#2f6db5', '#f2c230'];
  const solids = [];
  for (const kind of ['moto', 'car']) {
    (world.dealers?.[kind]?.show || []).forEach(([x, z, h], i) => {
      const g = buildDisplay(kind, shows[kind][i % shows[kind].length], colours[i % colours.length]);
      g.position.set(x, 0, z);
      g.rotation.y = h;
      scene.add(g);
      const [hl, hw] = kind === 'car' ? [4.5, 2.3] : [1.7, 0.5];
      const c = Math.cos(h);
      const s2 = Math.sin(h);
      const poly = [[hl, hw], [hl, -hw], [-hl, -hw], [-hl, hw]].map(([a, b]) => [x + s2 * a + c * b, z + c * a - s2 * b]);
      solids.push({ poly, min: { x: Math.min(...poly.map((p) => p[0])), y: 0, z: Math.min(...poly.map((p) => p[1])) }, max: { x: Math.max(...poly.map((p) => p[0])), y: kind === 'car' ? 2.6 : 1.4, z: Math.max(...poly.map((p) => p[1])) }, enabled: true });
    });
  }
  city.addColliders(solids);
}
paintRow($('sw-car'), 'car', car);
paintRow($('sw-scooter'), 'scooter', moto);

// ---- traffic, people, things to pick up -------------------------------------------
traffic = createTraffic(scene, city);
traffic.setClock(() => clock.dayMin);
people = createPeople(scene, city, bubbles);
const pickups = createPickups(scene, city, save);
const HONK = ['叭！', '叭叭！', '小貓咪讓一下喔～', '（輕輕按了一下喇叭）'];
const DRIVER = ['旁邊那台……是貓在開？', '欸！貓咪開車！', '我要跟拍', '牠比我還會開……'];
traffic.hooks.onHonk = (v) => {
  bubbles.show(v, HONK[Math.floor(Math.random() * HONK.length)], 6, 1.6);
  if (Math.random() < 0.35) setTimeout(() => thoughts.say('好啦好啦，我走快一點。'), 900);
};
const ANGRY = ['喂！會不會開車啊！', '叭叭叭叭！', '撞到了啦！看路！', '你、你是貓？……還是很生氣！', '我的新車欸！'];
const SORRY = ['對不起對不起……肉球滑了一下。', '是它先停下來的……好啦是我。', '喵（裝可愛）'];
const onBump = (v, impact) => {
  if (!traffic.bump(v)) return;
  bubbles.show(v, ANGRY[Math.floor(Math.random() * ANGRY.length)], v.type === 'scooter' ? 5 : 6.5, 2.8);
  player.setMood(impact > 12 ? 'grumpy' : 'curious', 2.5);
  setTimeout(() => thoughts.say(SORRY[Math.floor(Math.random() * SORRY.length)]), 1100);
};
car.hooks.onBump = onBump;
moto.hooks.onBump = onBump;
traffic.hooks.onSeeDriver = (v) => bubbles.show(v, DRIVER[Math.floor(Math.random() * DRIVER.length)], 6.5, 2.4);
people.hooks.say = (line) => thoughts.say(line);
const flash = $('flash');
people.hooks.photo = () => {
  flash.classList.remove('go');
  void flash.offsetWidth;
  flash.classList.add('go');
};
pickups.hooks.onPick = (p) => {
  thoughts.say(p.item.fish ? `撿到小魚乾 ×${p.amount}！` : `撿到${p.item.name}，帶回家。`);
  hud();
};

// ---- furniture, the shops, decorating the flat ------------------------------------
const home = createHome(scene, { city, world, save, game, camera, dom: renderer.domElement });
const shop = createShop({
  panel: $('shop'), list: $('shop-list'), title: $('shop-title'), balance: $('shop-fish'), close: $('shop-close'),
  save, home, say: (l) => thoughts.say(l),
  homeLevel: { level: () => homeLevelRef?.level() ?? 1 },
  garage: {
    owned: (kind) => save.data.garage[kind].owned,
    current: (kind) => save.data.garage[kind].use,
    topSpeed: (kind) => vehicleOf(kind).maxSpeed / (modelOf(kind, save.data.garage[kind].use).speed || 1),
    buy(kind, id) {
      const m = modelOf(kind, id);
      if (save.data.fish < m.price) return false;
      save.addFish(-m.price);
      save.data.garage[kind].owned.push(id);
      switchTo(kind, id, true);
      return true;
    },
    use: (kind, id) => switchTo(kind, id, false),
  },
});
// a new (or another owned) model: it's brought round to the shop door; the old one goes to the garage
function switchTo(kind, id, bought) {
  const v = vehicleOf(kind);
  if (v === ride) { thoughts.say('先下車再換。'); return; }
  if (summon?.v === v) { summonPilot.stop(); v.remote(false); summon = null; }
  save.data.garage[kind].use = id;
  save.update({ garage: save.data.garage });
  applyModel(kind);
  v.setColor(save.data.colors[kind === 'car' ? 'car' : 'scooter']);
  parkBeside(v);
  save.flush();
  const m = modelOf(kind, id);
  thoughts.say(bought ? `買了${m.name}！已經停在門口了。${kind === 'car' ? '開開看吧。' : '騎騎看吧。'}` : `換成${m.name}，停在門口了。`);
  persist(true);
}
const drawer = createDrawer({ panel: $('drawer'), tabs: $('drawer-tabs'), list: $('drawer-list'), home, save });
// 施工: building the flat up from a bare shell (walls, doors, windows, floors, paint)
const build = createBuild(scene, { city, world, save, game, camera, dom: renderer.domElement, home, player, lalaPos: () => (lala?.group.visible ? { x: lala.group.position.x - HOME.x, z: lala.group.position.z } : null) });
home.setBlockers((r) => build.blocks(r), (ax, az, bx, bz) => build.crossesWall(ax, az, bx, bz));
home.setPartitionFaces(() => build.wallFaces());
home.setExtraComfort(() => { const st = build.stats(); return st.floorPts + st.doors * 2 + st.windows * 3 + (st.painted ? 5 : 0) - (atFamilyHome() ? kitchenRef?.penalty() || 0 : 0) - (hungerRef?.comfort() || 0) - (bathingRef?.comfort() || 0) + (atFamilyHome() ? upkeepRef?.comfort() || 0 : 0); }); // 家電保養 (James 2026-12-06): −1 a day per appliance left waiting, +5 with none // old dishes count against it (James 2026-12-05), only in the family's own house (2026-12-06)
home.setReward((v) => { const got = { wood: Math.ceil(v / 5), cement: Math.ceil(v / 10), paint: Math.max(1, Math.floor(v / 30)) }; build.give(got); return build.costText(got); });
home.recheck();
// ---- 林慢慢's needs (tamagotchi) and 大遠百's inside -------------------------------------
const needs = createNeeds({ save, player, cat, home, world, scene, game, isHome: () => world.isFlat(player.pos) && atFamilyHome() });
// 拉拉, the cat's human, at home
const clock = createClock({ save });
initBuffs(save, clock); // 限時加成 (James 2026-12-05), buffs.js
const clockEl = $('clock');
const phone = createPhone({ save, clock, dom: { btn: $('btn-phone'), panel: $('phone'), banner: $('phone-banner'), call: $('phone-call') } });
lala = createLala(scene, { door: doors.flat, city, home, bubbles, needs, player, game, save, phone, clock, isHome: () => world.isFlat(player.pos) && atFamilyHome(), atWork: () => atWorkNow(), walls: () => build.blockRects(), gift: (c) => { build.give(c); hud(); }, bedWhere: () => ({ stored: (save.data.storage?.bigBed || 0) > 0, room: realtyRef?.roomsWith(realtyRef.family, 'bigBed')[0] || null }) });
world.interactables.push(lala.item);
// 高市長, 拉拉's husband (James 2026-12-04)
const gao = createGao(scene, { door: doors.flat, home, bubbles, needs, player, game, save, phone, clock, isHome: () => world.isFlat(player.pos) && atFamilyHome(), atWork: () => atWorkNow(), walls: () => build.blockRects() });
world.interactables.push(gao.item);
gaoRef = gao;
// talking to either of them: a little menu (討摸摸, 該睡覺了, 一起吃飯 …)
const familyPick = $('family-pick');
let familyWho = null;
function openFamily(who) {
  const opts = who.options();
  if (!who.asleep && !who.away) opts.push({ label: `幫${who === lala ? '拉拉' : '高市長'}換衣服`, run: () => openDress(who === lala ? 'lala' : 'gao') });
  if (who === gao && !who.asleep && !who.away && hasRecyclables()) {
    opts.unshift({ label: '把回收物交給高市長（抽獎）', run: () => {
      const r = recycleDraw();
      if (!r) return;
      if (!hungerRef?.busyHungry('gao')) affinity.add('gao', 2); // 好感度 (James 2026-12-04); not when he's very hungry
      bubbles.show(gao.item, r.jackpots ? `中獎了！！${r.jackpots} 件抽到十倍！` : pick2(['回收完成，市長核發獎金。', '分類得很好，嘉獎。', '環保局長（我）頒發獎金。']), 5.2, 3.5);
      thoughts.say(`回收抽獎：${r.lines.join('、')}，一共 ${r.total} 條小魚乾${r.jackpots ? '（有十倍大獎！）' : ''}。`);
      if (r.jackpots) player.setMood('smile', 3);
      hud();
    } });
  }
  // 好感度 (James 2026-12-04): chat, gifts and the ♥5 treat from the same little menu
  if (!who.asleep && !who.away) opts.push(...affinity.familyOptions(who === lala ? 'lala' : 'gao', openAffinity));
  if (wishesRef && !who.asleep && !who.away) opts.unshift(...wishesRef.options(who === lala ? 'lala' : 'gao'));
  if (homeLevelRef) opts.push(...homeLevelRef.tvOption(who === lala ? 'lala' : 'gao')); // 家的等級 Lv4
  if (kitchenRef) opts.push(...kitchenRef.askOption(who === lala ? 'lala' : 'gao')); // 請他們洗碗 (James 2026-12-05)
  if (who === lala && bentoRef) opts.push(...bentoRef.bookOption()); // 預約明天顧店 (James 2026-12-05)
  if (!opts.length) return;
  familyWho = who;
  familyPick.innerHTML = `<p>${who === lala ? '拉拉' : '高市長'}</p>` + opts.map((o, i) => `<button class="chip ${i === 0 ? 'buy' : ''}" data-i="${i}" ${o.disabled ? 'disabled' : ''}>${o.label}</button>`).join('') + '<button class="chip" data-i="x">算了</button>';
  familyPick.classList.add('show');
  familyPick.querySelectorAll('button').forEach((b) => { b.onclick = () => { familyPick.classList.remove('show'); familyWho = null; if (b.dataset.i !== 'x') opts[Number(b.dataset.i)].run(); }; });
}
// the same little menu for anything else (動物之家, the animals adopted home)
function pickMenu(title, opts) {
  if (!opts.length) return;
  familyWho = null;
  familyPick.innerHTML = `<p>${title}</p>` + opts.map((o, i) => `<button class="chip ${i === 0 ? 'buy' : ''}" data-i="${i}" ${o.disabled ? 'disabled' : ''}>${o.label}</button>`).join('') + '<button class="chip" data-i="x">算了</button>';
  familyPick.classList.add('show');
  familyPick.querySelectorAll('button').forEach((b) => { b.onclick = () => { familyPick.classList.remove('show'); if (b.dataset.i !== 'x') opts[Number(b.dataset.i)].run(); }; });
}
// ---- clothes (James 2026-12-04): what everyone's wearing, and the dress-up panel ----
const catWearer = catWear(cat.head);
const WARD = () => {
  const w = save.data.wardrobe || (save.data.wardrobe = {});
  w.owned = w.owned || [];
  w.wear = { lala: {}, gao: {}, cat: {}, ...(w.wear || {}) };
  return w;
};
function applyWear() {
  const w = WARD().wear;
  lala.dress(w.lala);
  gao.dress(w.gao);
  catWearer.set(w.cat);
}
applyWear();
const WHO = { cat: '小咪', lala: '拉拉', gao: '高市長' };
let dressWho = 'cat';
function renderDress() {
  const w = WARD();
  $('dress-tabs').innerHTML = Object.entries(WHO).map(([k, n]) => `<button class="chip tab${k === dressWho ? ' on' : ''}" data-w="${k}">${n}</button>`).join('');
  $('dress-tabs').querySelectorAll('button').forEach((b) => { b.onclick = () => { dressWho = b.dataset.w; renderDress(); }; });
  const list = $('dress-list');
  list.innerHTML = '';
  const isCat = dressWho === 'cat';
  for (const slot of isCat ? CAT_SLOTS : PERSON_SLOTS) {
    const owned = w.owned.filter((id) => (isCat ? CAT_WEAR[id]?.slot === slot : CLOTHES[id]?.slot === slot && !(CLOTHES[id].fit === 'f' && dressWho !== 'lala')));
    const cur = w.wear[dressWho][slot] || null;
    // 連身 (James 2026-12-05): the one-piece on top fills the 褲子（裙子） region as well
    const one = !isCat && slot === 'bottom' && CLOTHES[w.wear[dressWho].top]?.onepiece ? CLOTHES[w.wear[dressWho].top] : null;
    const li = document.createElement('li');
    li.className = 'dress-slot';
    const btn = (id, label, thumb) => `<button class="chip${cur === id && !one ? ' on' : ''}" data-id="${id || ''}">${thumb ? `<img class="thumb" src="${thumb}" alt="">` : ''}${label}</button>`;
    let html = `<p>${SLOT_NAMES[slot]}${one ? `：穿著「${one.name}」，連身的，這一區也算它。選別件會把它換下來。` : ''}</p>` + btn(null, slot === 'face' && dressWho === 'gao' ? '原本的眼鏡' : isCat || slot === 'face' || slot === 'hat' ? '不戴' : '原本的', null);
    for (const id of owned) {
      const it = isCat ? CAT_WEAR[id] : CLOTHES[id];
      const other = !isCat && Object.entries(w.wear).find(([k, v]) => k !== dressWho && k !== 'cat' && v[slot] === id);
      html += btn(id, `${it.name}${other ? `（${WHO[other[0]]}${slot === 'face' || slot === 'hat' ? '戴著' : '穿著'}）` : isCat ? '' : it.onepiece ? '・連身' : it.style ? `・${STYLE_NAMES[it.style]}` : ''}`, thumbOf(isCat ? 'catWear' : 'clothes', id));
    }
    if (!owned.length) html += `<small class="muted">還沒有，去大遠百 2F ${slot === 'face' ? '慢慢眼鏡行' : ''}買。</small>`;
    li.innerHTML = html;
    li.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.id || null;
        // one piece, one person at a time
        if (id && !isCat) for (const [k, v] of Object.entries(w.wear)) if (k !== 'cat' && v[slot] === id) delete v[slot];
        if (isCat) { if (id) w.wear.cat[slot] = id; else delete w.wear.cat[slot]; } else putOn(w.wear[dressWho], slot, id);
        save.update({ wardrobe: w });
        applyWear();
        renderDress();
        if (dressWho !== 'cat' && id) bubbles.show(dressWho === 'lala' ? lala.item : gao.item, dressWho === 'lala' ? ['好看嗎？', '小咪眼光不錯喔！', '這件好舒服～'][Math.floor(Math.random() * 3)] : ['還行，市長穿什麼都帥。', '嗯，可以。', '這件我喜歡。'][Math.floor(Math.random() * 3)], 5.2, 3);
        else if (dressWho === 'cat' && id) player.setMood('smile', 2);
      };
    });
    list.appendChild(li);
  }
}
function openDress(who) {
  dressWho = who;
  renderDress();
  $('dress').classList.add('show');
}
$('btn-dress').onclick = () => { $('menu').classList.remove('show'); openDress('cat'); };
$('dress-close').onclick = () => $('dress').classList.remove('show');
// trips (James 2026-12-04): 拉拉 and 高市長 go away now and then, send photos, bring souvenirs
phone.setPhotoRenderer(drawPhoto);
const trips = createTrips({ save, clock, phone, lala, gao, home, bubbles, isHome: () => world.isFlat(player.pos) && atFamilyHome(), game, booked: () => save.data.bento?.book || 0, wishes: () => wishesRef, festivals: () => festivals }); // (wishes, festivals: made further down, asked when the family leaves for / comes back from 三合院擴建)
let bentoRef = null; // 便當小舖 (bento.js), made further down
let bentoStall = null; // its stall in front of the 三合院 (bento-stall.js)
// 便當攤 (James 2026-12-05): out at the stall she still answers, from there
lala.setTripReply((who, kind) => (bentoRef?.atStall ? { text: pick2(['在門口顧便當攤～', '客人好多！晚點聊', '剛賣掉一份！你要不要也來吃一個？', '在攤子這邊，抬頭就看到我了😆']), delay: 1500 + Math.random() * 2000 } : trips.reply(who, kind)));
gao.setTripReply(trips.reply);
lala.item.run = () => openFamily(lala);
gao.item.run = () => openFamily(gao);
// while 拉拉 sleeps in the bed, the bed is hers: the cat gets in with her (her item)
home.setBedBusy(() => lala.asleep);
game.feed = () => needs.feed();
game.cleanLitter = () => needs.cleanLitter();
const mallInside = createMall(scene, { world, bubbles, game, onBuilt: (m) => city.addColliders(m.colliders) });
world.places.mallIn = mallInside.entrance;
const mall2 = createMall(scene, { world, bubbles, game, floor: '2F', onBuilt: (m) => city.addColliders(m.colliders) });
mallRefs.push(mallInside, mall2);
world.places.mall2In = mall2.escalator;
world.places.mall1Esc = mallInside.escalator;
const inMallAny = (p) => mallInside.inside(p) || mall2.inside(p);
world.places.mallOut = { pos: world.carSpot.pos.clone(), heading: 0 };
// 東吳: the cat's workplace (classroom + 晤談室), entered through 愛徒樓
let alumniRef = null; // the students who may write back one day (alumni.js)
// 升職 (James 2026-12-05, career.js): the rank decides the day wage; the 主任 hands promotions over
const career = createCareer({ save, clock, post: (l) => mail.post(l) });
// the card after the hand-over: what changed; the 聘書 goes to the mailbox once it is closed, so the
// new-letter envelope does not fly over the card
function showPromotion(res) {
  const el = $('class-sum');
  const a = RANKS[res.from];
  const b = RANKS[res.to];
  el.innerHTML = `<h3>🎉 升職了！</h3><p><b>${a.title}</b> → <b>${b.title}</b></p><p class="said">老豬任：「${res.line}」</p><p class="pay">日薪 <b>${a.wage}</b> → <b>${b.wage}</b> 條小魚乾</p><p class="muted">聘書和升等獎金 ${res.bonus} 條會寄到信箱。${career.next() ? `下一階是「${career.next().title}」，條件在選單的「上班」裡。` : '這是健諮中心最高的位子了。老豬任轉任顧問，桌牌換回本名「王假玲」。'}</p><button class="chip buy" id="sum-ok">好</button>`;
  popIn(el);
  sfx.chime();
  // her own thought once the card is out of the way; the 聘書 follows (and if another card takes
  // this one's place first, the check below posts it)
  el.querySelector('#sum-ok').onclick = () => { popOut(el); thoughts.say(res.think); setTimeout(() => career.deliver(), 2600); };
  lala?.notice('promoted');
  persist('quiet');
}
const classroom = createClassroom(scene, { save, bubbles, game, player, needs, clock, phone, career, atWork: () => atWorkNow(), onTalk: (script, score, crisis) => alumniRef?.met(script, score, crisis), onEvent: (e) => { lala.notice(e); if (e === 'paid') payMaterials(); if (e === 'paid') setTimeout(() => { persist('quiet'); cloud.pushSnap(save.snapshot('mark', '領薪水後')); }, 500); }, dom: { hud: $('class-hud'), quiz: $('quiz'), summary: $('class-sum') } });
city.addColliders(classroom.colliders);
world.colliders.push(...classroom.colliders);
world.interactables.push(...classroom.items);
world.places.classIn = classroom.entrance;
world.places.counselIn = classroom.talkEntrance; // the 晤談室, its own room (James 2026-12-04)
world.places.classFromCounsel = classroom.backDoor;
// the vegetable garden by the 三合院
const farm = createFarm(scene, { world, city, save, clock, game, player, dom: { panel: $('farm-pick') }, interactables: world.interactables });
// 庭院布置 (James 2026-12-04): paving and pieces for the 埕
const courtyard = createCourtyard(scene, { world, city, save, game, clock, interactables: world.interactables, panel: $('courtyard'), player });
// 季節與節日 (James 2026-12-05)
const festivals = createFestivals(scene, { world, save, clock, phone, game, needs, player, build, interactables: world.interactables, isFamilyHome: () => atFamilyHome() });
// 節日前的城市佈置 (James 2026-12-05): see festcity.js
const festCity = createFestCity(scene, { city, clock });
world.interactables.push(...farm.items);
// 健諮中心辦公室: through 愛徒樓's door you're here first; the classroom and 晤談室 are next door
const office = createOffice(scene, { save, bubbles, game, player, clock, needs, career, onPromote: showPromotion });
officeRef = office;
city.addColliders(office.colliders);
world.colliders.push(...office.colliders);
world.interactables.push(...office.items);
world.places.officeIn = office.entrance;
world.places.officeFromCounsel = office.fromCounsel;
const atWorkNow = () => classroom.inside(player.pos) || office.inside(player.pos) || inCampus(player.pos.x, player.pos.z, 40);
{
  const d = city.campus.door;
  world.places.classOut = { pos: new THREE.Vector3(d.x, 0, d.z), heading: Math.atan2(d.x - d.wx, d.z - d.wz) };
  // anywhere along 愛徒樓's walls (James 2026-12-04: walked right up to it and nothing came up)
  const poly = city.campus.teach?.poly || [];
  // and from where the commute parks (the nearest street can be a walk away, behind other
  // buildings): the classroom is its own set anyway, so you can head in from the kerb
  let kerb = null;
  const nearWall = (p) => {
    if (Math.abs(p.y) > 1.6) return false;
    if (!kerb) kerb = autopilot.nearestRoad(d.x, d.z, 200) || { x: d.x, z: d.z };
    if (Math.hypot(p.x - kerb.x, p.z - kerb.z) < 14) return true;
    if (Math.hypot(p.x - d.x, p.z - d.z) < 6) return true;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[(i + 1) % poly.length];
      const L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / L2));
      if (Math.hypot(p.x - (ax + (bx - ax) * t), p.z - (az + (bz - az) * t)) < 5) return true;
    }
    return false;
  };
  const enterWork = () => game.travel('officeIn', '進愛徒樓。健諮中心今天也很熱鬧。');
  world.interactables.push({ name: 'classDoor', label: '進愛徒樓上班', x: d.x, z: d.z, y: 0, r: 6, test: nearWall, run: enterWork });
  // pulled up outside: get off and go straight in
  workExit = { name: 'workExit', label: '下車・進愛徒樓上班', test: (p) => nearWall({ x: p.x, y: 0, z: p.z }), run: () => { getOut(); enterWork(); } };
}
// payday: the school's leftover building materials come home with the cat (James 2026-12-04)
function payMaterials() {
  const keys = [...MAT_KEYS].sort(() => Math.random() - 0.5).slice(0, 2);
  const got = {};
  for (const k of keys) got[k] = 3 + Math.floor(Math.random() * 3);
  build.give(got);
  hud();
  setTimeout(() => thoughts.say(`總務處說學校修繕剩的材料可以帶回家：${build.costText(got)}。`), 3500);
}
const NEED_KEYS = ['food', 'energy', 'fun', 'clean'];
const NEED_NAMES = { food: '飽足', energy: '精神', fun: '心情', clean: '乾淨' };
let needsT = 0;
const ringCol = (v) => (v < 25 ? '#e5675b' : v < 50 ? '#e8c46a' : '#7fb07a');
function setRing(id, v) {
  const el = $(id);
  el.style.setProperty('--p', v.toFixed(0));
  el.style.setProperty('--c', ringCol(v));
  el.classList.toggle('alert', v < 25);
}
function needsHud() {
  const N = needs.state;
  for (const k of NEED_KEYS) setRing('r-' + k, N[k]);
  if (lala) setRing('r-lala', lala.hunger);
  if ($('status').classList.contains('show')) statusPanel();
}
// the exact date, at the top of the status panel (James 2026-12-05): a game day is one 旬 (10 days
// of the calendar), so the day of the month moves on every 2.4 game hours
function dateBlock() {
  const d = clock.date;
  const dom = d.part * 10 + 1 + Math.min(9, Math.floor(clock.dayMin / 144));
  const wk = '一二三四五六日'[(clock.day - 1) % 7];
  const f = d.fest ? FESTIVALS[d.fest] : null;
  // the next festival, in game days
  let next = null;
  for (let k = 1; k <= 36 && !next; k++) { const x = dateOf(clock.day + k).fest; if (x) next = [x, k]; }
  const nx = next ? `下一個節日：${FESTIVALS[next[0]].icon} ${FESTIVALS[next[0]].name}，${next[1] === 1 ? "就是明天" : `${next[1]} 天後`}` : '';
  return `<div class="meta date"><b>第 ${d.year} 年 ${d.month} 月 ${dom} 日（${d.month}月${d.partName}）・星期${wk}</b><br>${clock.seasonName()}天・${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}・遊戲第 ${clock.day} 天${f ? `<br>今天是 ${f.icon} ${f.name}` : ''}${nx ? `<br>${nx}` : ''}</div>`;
}
function statusPanel() {
  const N = needs.state;
  const tips = [];
  // (James 2026-12-06 三合院擴建: while the crew has the house, home is 慢慢旅社 behind it)
  const inn = !!renoRef?.closed(); // (not while the second floor is built: the house is lived in)
  if (N.food < 50) tips.push(inn ? '肚子餓：旅社大廳有碗可以吃飯（背包沒有食物也有一點免費乾乾）。' : '肚子餓：回家在碗那邊吃飯（背包要有乾乾、罐罐或肉泥）。');
  if (N.energy < 50) tips.push(inn ? '想睡：到屋後的慢慢旅社住一晚（100 條，住到隔天中午），或在大廳沙發免費瞇一下。' : '想睡：去床、紙箱、沙發或貓窩墊睡一下。');
  if (N.fun < 50) tips.push('無聊：玩毛線球、貓抓板、爬貓跳台、看魚缸，或出門逛逛。');
  if (N.clean < 60 || N.poops) tips.push(inn ? '要清理：旅社大廳有貓砂可以借用。' : `要清理：${home.has('litter') ? '貓砂盆' : '地上的便便（買個貓砂盆比較方便）'}。`);
  const next = needs.nextLevel();
  $('status-body').innerHTML = dateBlock() + NEED_KEYS.map((k) => `<div class="row"><span>${NEED_NAMES[k]}</span><b><em style="width:${N[k].toFixed(0)}%;background:${N[k] < 25 ? '#e5675b' : N[k] < 50 ? '#e8c46a' : '#7fb07a'}"></em></b><small>${N[k].toFixed(0)}</small></div>`).join('')
    + `<div class="meta">親密度 ${N.love}${next ? ` / ${next}` : ''}・${needs.title()}<br>來家裡第 ${needs.ageDays() + 1} 天</div>`
    + (lala ? `<div class="row"><span>拉拉</span><b><em style="width:${lala.hunger.toFixed(0)}%;background:${ringCol(lala.hunger)}"></em></b><small>${lala.hunger.toFixed(0)}</small></div>`
      + `<div class="tips">${save.data.lala?.want ? `拉拉肚子餓，想吃${LALA_FOOD[save.data.lala.want].name}（巷口居家雜貨有賣）。` : lala.hunger < 50 ? '拉拉快餓了。' : '拉拉吃飽了。'}・${{ sleep: '在睡覺', tv: '在看電視', pc: '在用電腦', phone: '在滑手機', wander: '在家裡晃', walk: '走來走去', settle: '坐下來', getup: '起身' }[lala.activity] || ''}</div>` : '')
    + `<div class="tips">${tips.length ? tips.join('<br>') : '現在什麼都不缺，很滿足。'}</div>`;
}
$('needs').onclick = () => { statusPanel(); $('status').classList.add('show'); };
$('status-close').onclick = () => $('status').classList.remove('show');
needsHud();

const decoBtn = $('btn-deco');
const selBar = $('sel-bar');
function setEditing(on) {
  if (on && renoRef?.closing) return; // (the crew has just started on the whole house: out first)
  if (!on && build.drafting) {
    // a 施工預覽 still open: settle it first
    confirmCard('施工預覽還沒確認。要現在施工，還是放棄這次的預覽？', () => { if (build.confirmDraft()) setEditing(false); }, () => { build.cancelDraft(); setEditing(false); }, { yes: '確認施工', no: '放棄預覽' });
    return;
  }
  if (!on) { const n = home.clearPreviews(); if (n) thoughts.say(`試擺的 ${n} 件收起來了。`); tryBar(); }
  home.setEditing(on);
  document.body.classList.toggle('editing', on);
  if (!on) { drawer.close(); selBar.classList.remove('show'); setBuildMode(false); }
  if (on) thoughts.say('來布置一下。');
}
// ---- 施工 (build mode) toolbar ----
const buildBar = $('build-bar');
const TOOLS = [['look', '移動'], ['wall', '砌牆'], ['door', '開門'], ['window', '裝窗'], ['floor', '鋪地板'], ['demolish', '拆除']];
const TOOL_HINT = {
  look: '拖曳移動畫面。選一個工具開始蓋。',
  wall: '在格線上拖曳，從一個交點拉到另一個。一段牆消耗：磚塊 2、水泥 1',
  door: '點一段牆，變成門口。一扇門消耗：木板 4',
  window: '點外牆上灰色的窗洞。一扇窗消耗：玻璃 3、木板 2',
  floor: '點一個房間整間鋪，或拖曳選一塊。每坪（4 格）消耗 1 份材料',
  demolish: '點牆或門拆掉，收回一半材料',
};
function setBuildMode(on) {
  home.setMode(on ? 'build' : 'furniture');
  build.setActive(on);
  document.body.classList.toggle('building', on);
  $('edit-build').textContent = on ? '回到家具' : '施工';
  if (on) { selBar.classList.remove('show'); drawer.close(); setTool('look'); }
  buildHud();
}
function setTool(t) {
  build.setTool(t);
  $('build-tools').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  $('build-floors').hidden = t !== 'floor';
  $('build-hint').textContent = TOOL_HINT[t];
}
$('build-tools').innerHTML = TOOLS.map(([t, n]) => `<button class="chip" data-t="${t}">${n}</button>`).join('');
$('build-tools').querySelectorAll('button').forEach((b) => { b.onclick = () => setTool(b.dataset.t); });
function floorChips() {
  const owned = save.data.styles.ownedFloor;
  const types = [...FLOOR_TYPES.filter((t) => owned.includes(t)), 'raw'];
  if (!types.includes(build.floorType)) build.setFloor(types[0]);
  $('build-floors').innerHTML = types.map((t) => `<button class="chip${t === build.floorType ? ' on' : ''}" data-f="${t}">${t === 'raw' ? '拆回水泥' : STYLES.floor[t].name}</button>`).join('');
  $('build-floors').querySelectorAll('button').forEach((b) => { b.onclick = () => { build.setFloor(b.dataset.f); floorChips(); }; });
}
function buildHud() {
  const m = build.mats();
  $('build-mats').innerHTML = '<span>持有：</span>' + MAT_KEYS.map((k) => `<span>${MATERIALS[k].name} <b>${m[k] || 0}</b></span>`).join('');
  $('build-paint').textContent = build.painted ? '已粉刷' : '粉刷牆面（消耗油漆 8）';
  $('build-paint').disabled = build.painted;
  floorChips();
}
build.hooks.onChange = () => { buildHud(); hud(); home.dropOrphans(); };
build.hooks.onHint = (t) => { $('build-hint').textContent = t; };
$('edit-build').onclick = () => setBuildMode(home.mode !== 'build');
// zoom while editing: buttons, not pinching (James 2026-12-04)
$('edit-turn').onclick = () => home.turnEdit(1);
$('edit-zoom-in').onclick = () => home.zoomEdit(-1);
$('edit-zoom-out').onclick = () => home.zoomEdit(1);
// 拆除 asks first
function confirmCard(text, yes, no, labels = {}) {
  const c = $('confirm-card');
  c.innerHTML = `<p>${text}</p><div class="bc-row"><button class="chip" data-n>${labels.no || '取消'}</button><button class="chip buy ${labels.yes ? '' : 'danger'}" data-y>${labels.yes || '確定拆除'}</button></div>`;
  c.classList.add('show');
  c.querySelector('[data-y]').onclick = () => { c.classList.remove('show'); yes(); };
  c.querySelector('[data-n]').onclick = () => { c.classList.remove('show'); no?.(); };
}
build.setConfirm(confirmCard);
// 跑跑腿 (James 2026-12-05): buys missing building materials for 5%, see errand.js
initErrand({ save, confirm: confirmCard, say: (t) => thoughts.say(t), onChange: () => build.hooks.onChange?.() });

// ---- 預覽 (James 2026-12-04): try before committing ----
// 施工預覽: build for free, see it, then 確認施工 (charged) or 取消預覽 (all undone)
function draftRow(info = build.draftInfo()) {
  const row = $('draft-row');
  if (!info) { row.innerHTML = '<button id="draft-start" class="chip">🔍 施工預覽（先蓋蓋看，不扣材料）</button>'; $('draft-start').onclick = () => { build.startDraft(); thoughts.say('施工預覽：先蓋蓋看，新蓋的牆是半透明藍色，確認了才扣材料。'); }; return; }
  const need = build.costText(info.need) || '沒有';
  const back = build.costText(info.back);
  const lack = build.costText(info.lack);
  row.innerHTML = `<p class="draft-cost">預覽中・預計消耗：${need}${back ? `・退回：${back}` : ''}${lack ? `<br><b class="warn">還差：${lack}</b>` : ''}</p><div class="btns"><button class="chip" id="draft-cancel">取消預覽</button><button class="chip buy" id="draft-ok">${info.ok ? '確認施工' : '🛵 缺料，請跑跑腿'}</button></div>`;
  $('draft-cancel').onclick = () => build.cancelDraft();
  $('draft-ok').onclick = () => build.confirmDraft();
}
build.hooks.onDraft = (info) => { draftRow(info); buildHud(); };
draftRow();
// 試擺: shop furniture shown in the room before buying it
const TRY_TABS = [['furniture', '家具'], ['small', '小東西'], ['wall', '牆上'], ['wafu', '和風'], ['euro', '歐風']];
let tryTab = 'furniture';
function renderTryCat() {
  $('trycat-tabs').innerHTML = TRY_TABS.map(([k, n]) => `<button class="chip tab${k === tryTab ? ' on' : ''}" data-k="${k}">${n}</button>`).join('');
  $('trycat-tabs').querySelectorAll('button').forEach((b) => { b.onclick = () => { tryTab = b.dataset.k; renderTryCat(); }; });
  const items = Object.entries(CATALOG).filter(([, it]) => (it.sold || []).length && !it.souvenir && ((tryTab === 'wafu' || tryTab === 'euro') ? it.sold.includes(tryTab) : !it.sold.every((s) => s === 'wafu' || s === 'euro') && (it.cat || 'furniture') === tryTab));
  $('trycat-list').innerHTML = items.map(([id, it]) => `<li class="shop-item with-thumb"><img class="thumb" src="${thumbOf('item', id)}" alt=""><div><b>${it.name}</b><small>售價 ${it.price} 條・舒適度 +${it.points || 0}</small></div><button class="chip buy" data-id="${id}">試擺</button></li>`).join('');
  $('trycat-list').querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { if (home.tryOn(b.dataset.id)) { $('trycat').classList.remove('show'); tryBar(); } }; });
}
function tryBar() {
  const list = home.previews();
  const bar = $('try-bar');
  bar.classList.toggle('show', !!list.length && home.editing);
  if (!list.length) return;
  const total = list.reduce((a, p) => a + p.price, 0);
  bar.innerHTML = `<span>試擺 ${list.length} 件・共 ${total} 條（持有 ${save.data.fish}）</span><button class="chip" id="try-clear">全部移除</button><button class="chip buy" id="try-buy" ${save.data.fish >= total ? '' : 'disabled'}>全部買下</button>`;
  $('try-clear').onclick = () => { home.clearPreviews(); tryBar(); };
  $('try-buy').onclick = () => { home.buyAllPreviews(); tryBar(); hud(); };
}
$('edit-try').onclick = () => { renderTryCat(); $('trycat').classList.add('show'); };
$('trycat-close').onclick = () => $('trycat').classList.remove('show');
$('sel-buy').onclick = () => { home.buySelected(); tryBar(); hud(); };
// 👁 預覽: leave the overhead view and walk round the room as it is now (drafts and 試擺 included)
let previewing = false;
$('edit-preview').onclick = () => {
  previewing = true;
  const wasBuild = home.mode === 'build';
  previewing = { wasBuild };
  home.setEditing(false);
  build.setActive(false);
  document.body.classList.remove('editing', 'building');
  document.body.classList.add('previewing');
  selBar.classList.remove('show');
  $('try-bar').classList.remove('show');
  thoughts.say('預覽模式：走一圈看看。按「回到布置」繼續改。');
};
$('preview-exit').onclick = () => {
  const was = previewing;
  previewing = false;
  document.body.classList.remove('previewing');
  home.setEditing(true);
  document.body.classList.add('editing');
  if (was?.wasBuild) setBuildMode(true);
  tryBar();
};

// ---- 信箱 (James 2026-12-04): letters and gifts to every player ----
// a gift lands where it belongs: materials, 小魚乾, the bag, the storeroom or the wardrobe
function giveGift(g) {
  if (g.kind === 'mat') build.give({ [g.key]: g.n });
  else if (g.kind === 'fish') save.addFish(g.n);
  else if (g.kind === 'item') save.addItem(g.key, g.n || 1);
  else if (g.kind === 'furniture') { save.data.storage[g.key] = (save.data.storage[g.key] || 0) + (g.n || 1); freeFurniture(g.key, g.n || 1); save.update({ storage: save.data.storage }); }
  else if (g.kind === 'buff') grantBuff(g.key, g.days || 1); // 聖誕老人亂送禮 (James 2026-12-05)
  else if (g.kind === 'clothes') { const w = save.data.wardrobe || (save.data.wardrobe = { owned: [], wear: { lala: {}, gao: {}, cat: {} } }); w.owned = w.owned || []; if (!w.owned.includes(g.key)) w.owned.push(g.key); save.update({ wardrobe: w }); }
  hud();
}
// the 選單 button's red dot: unread mail plus 圖鑑成就 rewards waiting to be claimed (James 2026-12-06)
const menuCount = { mail: 0, album: 0, news: 0 };
function menuBadge() { const n = menuCount.mail + menuCount.album + (menuCount.news || 0); $('menu-badge').textContent = n ? String(n) : ''; }
const mail = createMail({
  save,
  clock,
  dom: { panel: $('mailbox'), list: $('mail-list'), close: $('mail-close'), clear: $('mail-clear'), all: $('mail-all'), target: $('btn-menu') },
  give: Object.assign((g, quiet) => { giveGift(g); if (!quiet) thoughts.say('收到禮物了！'); }, { quietDone: () => thoughts.say('信箱的禮物全部收下了！') }),
  onChange: (n) => { $('mail-badge').textContent = n ? String(n) : ''; menuCount.mail = n; menuBadge(); mailFlags.forEach((f) => { f.rotation.z = n ? 0 : -Math.PI / 2; }); },
});
// 節慶活動 (James 2026-12-05): the 🎁 button on the main screen, see events-board.js
const eventsBoard = createEventsBoard({
  save, clock, decoFor, festIndex, giftName,
  give: (g) => { giveGift(g); thoughts.say('收到活動獎勵了！'); },
  say: (t) => setTimeout(() => thoughts.say(t), 1200),
  notify: (e, key) => mail.post({ id: `ev-${key}`, title: `${e.icon || '🎁'} 節慶活動開始了：${e.title}`, from: '林慢慢營運團隊', date: `第 ${clock.day} 天`, body: `「${e.title}」現在可以參加了！\n\n點畫面上方的 🎁 節慶活動就能看到。${e.choices?.length ? '\n記得去許願喔～' : '\n記得去領獎勵喔～'}` }),
  dom: { button: $('btn-events'), badge: $('events-badge'), panel: $('events'), list: $('events-list'), close: $('events-close'), buffs: $('events-buffs') },
});
// 趕年獸 (James 2026-12-05): see nian.js
const nian = createNian(scene, { world, city, player, clock, save, give: (g) => giveGift(g), say: (t) => thoughts.say(t), onChange: () => eventsBoard.refreshBadge?.() });
$('btn-mail').onclick = () => { $('menu').classList.remove('show'); mail.show(); };
// ---- 學生的感謝信 (James 2026-12-04): see alumni.js ----
alumniRef = createAlumni({ save, clock, mail, say: (t) => thoughts.say(t) });
// a 聘書 the game was closed on before it was posted (once everything below exists: posting a
// letter touches the mailbox flags and the menu badge)
setTimeout(() => { if (career.owed()) career.deliver(); }, 1500);
setInterval(() => { if (career.owed() && !career.fresh() && !$('class-sum').classList.contains('show')) career.deliver(); }, 5000);
// ---- 圖鑑與成就 (James 2026-12-04): see album.js ----
const album = createAlbum({ save, clock, home, say: (t) => thoughts.say(t), sfx, panel: $('album'), badge: $('album-badge'), give: giveGift, onDots: (n) => { menuCount.album = n; menuBadge(); } });
$('btn-album').onclick = () => { $('menu').classList.remove('show'); album.show(); };
// a mailbox by the front door of every home: the 三合院, and the houses the cat buys
const mailFlags = [];
function mailboxAt(x, z, ang) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ang;
  scene.add(g);
  const m = (geo, c, px, py, pz) => { const o = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c })); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  m(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), '#5b5e63', 0, 1.2, 0);
  m(new THREE.BoxGeometry(1.0, 0.8, 1.3), '#2f8f5f', 0, 2.7, 0);
  const top = m(new THREE.CylinderGeometry(0.5, 0.5, 1.3, 12, 1, false, 0, Math.PI), '#2f8f5f', 0, 3.1, 0);
  top.rotation.x = Math.PI / 2;
  top.rotation.z = Math.PI / 2;
  const flag = new THREE.Group();
  flag.position.set(0.55, 2.7, -0.3);
  g.add(flag);
  const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.08), new THREE.MeshLambertMaterial({ color: '#e0533a' }));
  f.position.y = 0.45;
  flag.add(f);
  const fh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.4), new THREE.MeshLambertMaterial({ color: '#e0533a' }));
  fh.position.set(0, 0.8, 0.2);
  flag.add(fh);
  mailFlags.push(flag);
  world.interactables.push({ name: 'mailbox', x, z, y: 0, r: 2.6, get label() { const n = mail.unread(); return n ? `看信箱（${n} 封新信）` : '看信箱'; }, run: () => mail.show() });
  return g;
}
if (world.homeFrame) {
  const [mx, mz] = world.homeFrame.at(-9.5, world.homeFrame.front - 1.5);
  mailboxAt(mx, mz, Math.atan2(world.homeFrame.u[0], world.homeFrame.u[1]));
}
$('build-paint').onclick = () => build.paintWalls();
decoBtn.onclick = () => setEditing(true);
$('edit-done').onclick = () => setEditing(false);
$('edit-drawer').onclick = () => drawer.open();
$('edit-styles').onclick = () => { drawer.open(); $('drawer-tabs').querySelector('[data-tab="wallpaper"]').click(); };
$('edit-undo').onclick = () => (home.mode === 'build' ? build.undo() : home.undo());
$('drawer-close').onclick = () => drawer.close();
$('sel-rotate').onclick = () => home.rotateSelected();
// 細調 (James 2026-12-04 自由擺放): line things up by a tenth of a square instead of half
$('edit-fine').onclick = () => { home.setFine(!home.fine); $('edit-fine').textContent = `細調：${home.fine ? '開' : '關'}`; $('edit-fine').classList.toggle('on', home.fine); };
$('sel-stow').onclick = () => home.stowSelected();
function editHud() {
  const c = home.comfort();
  const next = home.nextReward();
  const lv = homeLevelRef?.level(); // 家的等級 (James 2026-12-05)
  $('edit-comfort').textContent = `舒適度 ${c}${lv ? `・Lv${lv} ${homeLevelRef.name()}` : ''}${next ? `・到 ${next[0]} 拉拉會送材料` : ''}`;
}
home.hooks.onChange = editHud;
home.hooks.onSelect = (p) => {
  selBar.classList.toggle('show', !!p);
  if (p) $('sel-name').textContent = CATALOG_NAME(p.rec.id);
  $('sel-buy').style.display = p?.rec.preview ? '' : 'none';
  if (p?.rec.preview) $('sel-buy').textContent = `買下（${CATALOG[p.rec.id].price} 條）`;
  $('sel-stow').textContent = p?.rec.preview ? '移除' : '收回';
  tryBar();
};
editHud();
// 大遠百: walk up to it to shop (its home-goods floor)
const mall = city.landmarks.find((l) => l.name === '大遠百');
// 大遠百正門 (James 2026-12-06): a real glass entrance on the street side instead of a blank wall
const mallFront = mall ? createMallFront(scene, { poly: mall.poly, roadAt: city.roadAt }) : null;
if (mallFront) world.places.mallOut = { pos: mallFront.doorPos.clone(), heading: mallFront.heading };
if (mall) {
  world.interactables.push({
    name: 'mall', label: '進入大遠百', x: 0, z: 0, y: 0, r: 0,
    test: (p) => {
      if (p.x > -5000 && Math.abs(p.x - mall.b[0]) < 400) {
        for (let i = 0, j = mall.poly.length - 1; i < mall.poly.length; j = i++) {
          const [ax, az] = mall.poly[j];
          const [bx, bz] = mall.poly[i];
          const dx = bx - ax;
          const dz = bz - az;
          const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(p.x - ax - dx * t, p.z - az - dz * t) < 3.5) return true;
        }
      }
      return false;
    },
    run: () => {
      // step inside; come back out where you went in
      world.places.mallOut = { pos: player.pos.clone(), heading: cat.object.rotation.y + Math.PI };
      game.travel('mallIn', '進去大遠百逛逛。');
    },
  });
}

// ---- places with something to do: the self-driving destinations ---------------------
// (anything new with a purpose registers itself here and shows up in the list)
const destinations = [];
const addDestination = (d) => destinations.push(d);
addDestination({ id: 'home', name: '家', desc: '金門街旁的大樓，車停門口', x: world.carSpot.pos.x, z: world.carSpot.pos.z, park: true });
{
  const it = world.interactables.find((i) => i.name === 'shop');
  addDestination({ id: 'shop', name: '巷口居家雜貨', desc: '便宜的小家具', x: it.x, z: it.z });
}
if (mall) {
  const cx = mall.poly.reduce((a, p) => a + p[0], 0) / mall.poly.length;
  const cz = mall.poly.reduce((a, p) => a + p[1], 0) / mall.poly.length;
  // drive to the front doors, not the middle of the block (James 2026-12-06)
  addDestination({ id: 'mall', name: '大遠百', desc: '生活家居樓層：沙發、貓跳台、魚缸', x: mallFront ? mallFront.doorPos.x : cx, z: mallFront ? mallFront.doorPos.z : cz });
}
{
  // to the door of 愛徒樓 (where the cat works), parked right by it
  const d = city.campus.door;
  addDestination({ id: 'scu', name: '東吳大學（外雙溪）', desc: '上班：停在愛徒樓門口', x: d.x, z: d.z, park: true });
}

// ---- self-driving ---------------------------------------------------------------------
const autopilot = createAutopilot({ city, car, traffic, people });

// ---- calling the car / scooter over (James 2026-12-04) ----
// Left somewhere, or lost? Call it: it drives itself (empty) to the nearest street by the cat.
// If it can't get there (no way through, stuck too long, fell off the map) it just turns up by
// the kerb next to the cat.
const summonPilot = createAutopilot({ city, car, traffic, people });
let summon = null; // { v, t, name }
const VNAME = (v) => (v === moto ? '機車' : '車子');
function parkBeside(v) {
  const p = player.pos;
  // (the cat up on a viaduct: the deck she is on; James 2026-12-06「兩個都處理」)
  const at = summonPilot.nearestRoad(p.x, p.z, 400, p.y);
  if (!at) { v.place(p.x + 6, p.z, 0); return; }
  // on the right-hand side of the street, facing along it
  const side = Math.max(0, (at.half || 5) - (v.halfW || 2) - 0.6);
  v.place(at.x - Math.cos(at.heading) * side, at.z + Math.sin(at.heading) * side, at.heading, at.y || 0);
}
function callVehicle(v) {
  if (ride || (summon && summon.v === v)) return;
  const p = player.pos;
  if (world.isIndoors(p)) { thoughts.say('在屋子裡叫不到車，先出去。'); return; }
  // 公車亭 (James 2026-12-05 城市建設): from the bus stop the car comes straight there
  if (civicRef?.busStopNear(p)) { parkBeside(v); thoughts.say(`在公車亭等一下……${VNAME(v)}到了！`); return; }
  const vp = v.object.position;
  const lost = !isFinite(vp.x) || !isFinite(vp.z) || Math.abs(vp.x) > 20000 || (vp.y < 0.3 && env.blocked(vp.x, vp.z));
  const at = summonPilot.nearestRoad(p.x, p.z, 400, p.y);
  if (lost || !at) { parkBeside(v); thoughts.say(`${VNAME(v)}不知道跑去哪了……咦，在這裡。`); return; }
  if (summon) { thoughts.say(`等${VNAME(summon.v)}先到。`); return; }
  if (Math.hypot(vp.x - at.x, vp.z - at.z) < 25) { thoughts.say(`${VNAME(v)}就在旁邊啊。`); return; }
  v.remote(true);
  if (!summonPilot.start({ id: 'summon', name: '小咪這裡', x: at.x, z: at.z, y: at.y || 0 }, v)) {
    v.remote(false);
    parkBeside(v);
    thoughts.say(`${VNAME(v)}開不過來，我叫它直接過來了。`);
    return;
  }
  summon = { v, t: 0, best: Infinity, since: 0 };
  thoughts.say(v === moto ? '機車～過來～（嗶）' : '車子，自己開過來！');
}
function summonDrive(dt) {
  if (!summon) return NO_INPUT;
  summon.t += dt;
  const out = summonPilot.update(dt);
  // (right by the cat already, at her level: here. Up on a viaduct the way to the very spot can
  // go on round the next interchange from the other carriageway; James 2026-12-06)
  const vp = summon.v.object.position;
  if (summonPilot.active && summon.t > 2 && Math.hypot(vp.x - player.pos.x, vp.z - player.pos.z) < 14 && Math.abs(vp.y - player.pos.y) < 3 && Math.abs(summon.v.speed) < 30) summonPilot.stop();
  const done = !summonPilot.active;
  // making no headway (boxed in, a jam, a dead end) for a while: give up driving
  const rem = summonPilot.remaining();
  if (rem < summon.best - 8) { summon.best = rem; summon.since = 0; } else summon.since += dt;
  if (done || summon.t > 90 || summon.since > 15) {
    const v = summon.v;
    if (!done) { summonPilot.stop(); parkBeside(v); thoughts.say(`${VNAME(v)}塞在路上……算了，直接過來。`); }
    else thoughts.say(`${VNAME(v)}來了！`);
    v.remote(false);
    summon = null;
    return NO_INPUT;
  }
  return out || NO_INPUT;
}
const summonBtn = $('btn-summon');
const summonPanel = $('summon-panel');
let summonScan = 0;
function summonUi(dt) {
  summonScan -= dt;
  if (summonScan > 0) return;
  summonScan = 0.5;
  const p = player.pos;
  const far = (v) => Math.hypot(v.object.position.x - p.x, v.object.position.z - p.z);
  const show = !ride && !world.isIndoors(p) && !summon && (far(car) > 30 || far(moto) > 30);
  summonBtn.classList.toggle('show', show);
  summonBtn.textContent = summon ? `${VNAME(summon.v)}在路上…` : '叫車';
  if (!show) summonPanel.classList.remove('show');
  else summonPanel.innerHTML = rides.map((v, i) => `<button class="chip" data-i="${i}">${v === moto ? '🛵 機車' : '🚗 汽車'}<small>${(far(v) / 400).toFixed(1)} 公里</small></button>`).join('');
  summonPanel.querySelectorAll('button').forEach((b) => { b.onclick = () => { summonPanel.classList.remove('show'); callVehicle(rides[Number(b.dataset.i)]); }; });
}
summonBtn.onclick = () => summonPanel.classList.toggle('show');

// ---- 上班: one tap from the menu, by car or scooter, straight to the classroom door ----
function goToWork(v) {
  if (renoRef?.closing) return; // (三合院擴建: she is on her way out of the house)
  $('menu').classList.remove('show');
  $('work-pick').classList.remove('show');
  if (classroom.inside(player.pos) || office.inside(player.pos)) { thoughts.say('已經在上班的地方了。'); return; }
  const work = destinations.find((d) => d.id === 'scu');
  const startDrive = () => {
    if (ride && ride !== v) getOut();
    if (!ride) {
      const p = player.pos;
      const vp = v.object.position;
      if (!isFinite(vp.x) || Math.hypot(vp.x - p.x, vp.z - p.z) > 40) parkBeside(v);
      getIn(v);
    }
    if (autopilot.start(work, v)) thoughts.say(v === moto ? '騎車上班！今天也要準時。' : '開車上班，路上慢慢看風景。');
    else thoughts.say('路線找不到……自己開吧。');
  };
  if (world.isIndoors(player.pos)) {
    // out of the flat / the mall first, to where the vehicle can pick the cat up
    const out = inMallAny(player.pos) ? world.places.mallOut : world.places.lobbyOut;
    fade(() => {
      player.teleport(out.pos, out.heading);
      placeCamera(0, true);
      startDrive();
    });
  } else startDrive();
}
$('btn-work').onclick = () => {
  if ($('work-pick').classList.contains('show') && !$('work-pick')._folding) { menuFold($('work-pick'), false); return; }
  const done = classroom.today.paid;
  // 升職: the rank, the pay and what the next step asks for (career.js)
  const nx = career.next();
  const ladder = `<div class="career"><p><b>${career.title()}</b>・日薪 ${career.wage()} 條</p>${nx ? `<p class="muted">下一階：${nx.title}（日薪 ${nx.wage}・升等獎金 ${nx.bonus}）</p><ul>${career.rows().map((r) => `<li class="${r.ok ? 'ok' : ''}">${r.ok ? '✓' : '○'} ${r.text}</li>`).join('')}</ul>${career.waiting() ? '<p class="go">條件都達成了，上班時間到辦公室找主任。</p>' : career.rows().some((r) => r.key === 'letters' && !r.ok) ? '<p class="muted">感謝信是學生自己想寄才寄的，急不來；晤談接住的學生越多，信越多。</p>' : ''}` : '<p class="muted">已經是主任了。再往上是校長，校長沒有時間睡午覺，算了。</p>'}</div>`;
  $('work-pick').innerHTML = `${ladder}<p>${done ? '今天的工作做完了，還是要去學校？' : `上班時間 08:00～18:00（現在 ${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}），怎麼去？`}</p><button class="chip" data-v="car">🚗 開車</button><button class="chip" data-v="moto">🛵 騎機車</button>`;
  menuFold($('work-pick'), true);
  $('work-pick').querySelectorAll('button').forEach((b) => { b.onclick = () => goToWork(b.dataset.v === 'moto' ? moto : car); });
};
const autoBtn = $('btn-auto');
const autoStatus = $('auto-status');
const autoText = $('auto-text');
const destPanel = $('dest');
const km = (u) => (u / 0.4 / 1000).toFixed(1); // game units -> real kilometres
function openDest() {
  const list = $('dest-list');
  list.innerHTML = '';
  const p = (ride || car).object.position;
  for (const d of destinations) {
    const li = document.createElement('li');
    li.className = 'shop-item dest-item';
    const straight = Math.hypot(d.x - p.x, d.z - p.z);
    li.innerHTML = `<div><b>${d.name}</b></div>`; // (James 2026-12-05: just the place and the button, no description)
    const b = document.createElement('button');
    b.className = 'chip buy';
    b.textContent = '出發';
    b.onclick = () => {
      destPanel.classList.remove('show');
      if (straight < 25) { thoughts.say('已經在這裡了啦。'); return; }
      if (ride && autopilot.start(d, ride)) thoughts.say(ride === moto ? `自動騎乘，目的地：${d.name}。風好舒服。` : `自動駕駛，目的地：${d.name}。我負責看風景。`);
    };
    li.appendChild(b);
    list.appendChild(li);
  }
  destPanel.classList.add('show');
}
autoBtn.onclick = openDest;
$('dest-close').onclick = () => destPanel.classList.remove('show');
// 跳過車程 (James 2026-12-04): on the way to 東吳 by autopilot, skip the drive. A fade, and the
// vehicle is on the last stretch before the campus (it parks itself from there as usual); the
// clock moves on 20 game minutes and the tank pays for the distance skipped.
// 回家都能快速抵達 (James 2026-12-05: 「只要是回家的自動尋路 都提供快速抵達的按鈕」): any trip the
// game drives or walks by itself towards home gets the button, however short, whichever way it
// was picked (自動駕駛「家」, the big map, a 🏠 house on the map); on foot it reads 快速到家.
// The clock moves on by the distance skipped (20 game minutes for the whole 東吳 commute).
const homeSpots = () => {
  const out = [];
  const h = destinations.find((d) => d.id === 'home');
  if (h) out.push(h);
  const fam = realty.props.find((p) => p.id === realty.family);
  if (fam?.door) out.push(fam.door);
  return out;
};
const homeish = (d) => !!d && (d.id === 'home' || homeSpots().some((h) => Math.hypot(h.x - d.x, h.z - d.z) < 80));
// 自己持有的資產都能快速抵達 (James 2026-12-05: 「如果是自己持有的資產 都開放快速抵達」): houses, land and
// flats bought at 慢慢房屋 (let ones too) and the city buildings the cat paid for (civic.js) count too
const assetSpots = () => {
  const out = realty.props.filter((p) => realty.owned(p.id) && p.door).map((p) => ({ x: p.door.x, z: p.door.z, name: p.name }));
  for (const s of Object.values(civicRef?.sites || {})) if (civicRef.built(s.lot.id)) out.push({ x: s.x, z: s.z, name: s.lot.name });
  return out;
};
const assetOf = (d) => (d ? assetSpots().find((a) => Math.hypot(a.x - d.x, a.z - d.z) < 40) || null : null);
const ownedDest = (d) => homeish(d) || !!assetOf(d);
const pathLeft = (pts) => (pts ? pts.reduce((a, p, i, arr) => a + (i ? Math.hypot(p.x - arr[i - 1].x, p.z - arr[i - 1].z) : 0), 0) : 0);
const canSkipDrive = () => autopilot.active && ride === autopilot.vehicle && (ownedDest(autopilot.dest) ? autopilot.remaining() > 150 : ['scu', 'civic'].includes(autopilot.dest?.id) && autopilot.remaining() > 500);
const canSkipWalk = () => walkPilot.active && !ride && ownedDest(walkPilot.dest) && pathLeft(walkPilot.path()) + Math.hypot(walkPilot.path()[0].x - player.pos.x, walkPilot.path()[0].z - player.pos.z) > 40;
const canSkip = () => canSkipDrive() || canSkipWalk();
const skipMinutes = (dist, perMin) => Math.max(1, Math.min(20, Math.round(dist / perMin)));
$('auto-skip').onclick = () => {
  if (!canSkip() || fading) return;
  if (canSkipWalk()) {
    fade(() => {
      if (!canSkipWalk()) return;
      const pts = walkPilot.path();
      const left = pathLeft(pts) + Math.hypot(pts[0].x - player.pos.x, pts[0].z - player.pos.z);
      const end = pts[pts.length - 1];
      const prev = pts.length > 1 ? pts[pts.length - 2] : player.pos;
      player.teleport(new THREE.Vector3(end.x, 0, end.z), Math.atan2(end.x - prev.x, end.z - prev.z));
      const m = clock.total + skipMinutes(left, 90);
      clock.set(Math.floor(m / 1440) + 1, Math.floor((m % 1440) / 60), Math.floor(m % 60));
      // a street friend out on a walk comes too
      for (const c of explore.cats) if (c.walk) { c.x = end.x - 1.2; c.z = end.z - 1.2; if (c.sp) { c.sp.x = c.x; c.sp.z = c.z; } }
      placeCamera(0, true);
      // there: the end point can be where the car is parked, so don't leave it to the pilot
      const was = walkPilot.dest;
      walkPilot.stop();
      walkPilot.hooks.onArrive?.(was);
    });
    return;
  }
  fade(() => {
    if (!canSkipDrive()) return;
    const v = autopilot.vehicle;
    const d = autopilot.dest;
    const r = autopilot.route;
    const pts = r.pts;
    const back = Math.min(90, Math.max(40, autopilot.remaining() * 0.3)); // the last stretch, parked from there as usual
    const s = r.length - back;
    let k = pts.findIndex((q) => q.s >= s);
    if (k < 1) k = pts.length - 1;
    const a = pts[k - 1];
    const b = pts[k];
    const t = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1)));
    const skipped = autopilot.remaining() - back;
    v.place(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, Math.atan2(b.x - a.x, b.z - a.z));
    const kind = v === moto ? 'moto' : 'car';
    fuel.debugSet(kind, Math.max(0.02, fuel.fuel[kind] - skipped / fuel.range));
    const m = clock.total + skipMinutes(skipped, 390);
    clock.set(Math.floor(m / 1440) + 1, Math.floor((m % 1440) / 60), Math.floor(m % 60));
    autopilot.start(d, v);
    placeCamera(0, true);
    const there = homeish(d) ? '快到家了' : d.id === 'scu' ? '快到東吳了' : `快到${assetOf(d)?.name || d.name}了`;
    thoughts.say(v === moto ? `一路順風，${there}。` : `一路順暢，${there}。`);
  });
};
$('auto-cancel').onclick = () => { if (collectRef?.active) { collectRef.stop(`好，先撿到這裡。這趟撿了 ${collectRef.got} 個。`); input.setRun(false); return; } if (explore.leadFollow?.active) { explore.leadFollow.stop(); thoughts.say('好，我自己跟上去。'); return; } if (walkPilot.active) { walkPilot.stop(); input.setRun(false); thoughts.say('好，我自己走。'); return; } autopilot.stop(); thoughts.say('好，我自己開。'); };
autopilot.hooks.onArrive = (d) => { thoughts.say(d.id === 'scu' ? '到學校了！下車就能進愛徒樓上班。' : `到了，${d.name}！`); player.setMood('smile', 3); if (d.id === 'scu') lala.notice('arrive'); };
autopilot.hooks.onFail = () => thoughts.say('咦，找不到路過去……');
// ---- tap a place on the big map (James 2026-12-04): go there however the cat is travelling ----
const walkPilot = createWalkPilot({ planner: summonPilot, city });
walkPilotRef = walkPilot;
// 收集 (James 2026-12-05): a button on the left while 小咪 is out on foot by herself (collect.js)
const collect = createCollect({ city, planner: summonPilot, player, pickups, farm, say: (t) => thoughts.say(t) });
collectRef = collect;
const collectBtn = $('btn-collect');
collectBtn.onclick = () => { if (walkPilot.active) walkPilot.stop(); collect.start(); };
walkPilot.hooks.onArrive = (d) => {
  // (on the way somewhere by 捷運: through the gate, and walk on from the other end)
  if (d.mrt && mrtRef?.rideTo(d.mrt.plan, () => setTimeout(() => goByMap(d.mrt.then, true), 2800))) return;
  thoughts.say(`走到了，${d.name}！`); player.setMood('smile', 2.5); input.setRun(false);
  // (at 慢慢旅社: the camera turns round to the inn's front, the sign first. James 2026-12-06 三合院擴建)
  if (d.inn) { const F = world.homeFrame; const a = Math.atan2(-F.n[0], -F.n[1]); view.yaw = view.yawShown + Math.atan2(Math.sin(a - view.yawShown), Math.cos(a - view.yawShown)); view.easing = true; }
};
walkPilot.hooks.onFail = () => thoughts.say('這裡走不過去耶……');
function goByMap(d, viaMrt = false) {
  if (renoRef?.closing) return; // (三合院擴建: she is on her way out of the house)
  const dest = { id: 'map', name: d.name, desc: '', x: d.x, z: d.z, park: true, inn: !!d.inn };
  const begin = () => {
    if (ride) {
      if (Math.hypot(d.x - ride.object.position.x, d.z - ride.object.position.z) < 25) { thoughts.say('已經在這裡了啦。'); return; }
      walkPilot.stop();
      if (autopilot.start(dest, ride)) thoughts.say(ride === moto ? `自動騎乘，目的地：${d.name}。` : `自動駕駛，目的地：${d.name}。`);
      return;
    }
    if (Math.hypot(d.x - player.pos.x, d.z - player.pos.z) < 6) { thoughts.say('已經在這裡了啦。'); return; }
    // 慢慢捷運 (James 2026-12-06): far, and a running stop at both ends → 走路去 or 搭捷運
    const plan = !viaMrt && mrtRef?.planTo(player.pos, d);
    if (plan) {
      pickMenu(`去${d.name}`, [
        { label: `🚇 搭捷運（約 ${plan.min} 分）`, run: () => {
          const stop = { id: 'mrtStop', name: `捷運${mrtName(plan.a)}站`, desc: '', x: plan.from.x, z: plan.from.z, park: true, mrt: { plan, then: d } };
          if (Math.hypot(stop.x - player.pos.x, stop.z - player.pos.z) < 5) mrtRef.rideTo(plan, () => setTimeout(() => goByMap(d, true), 2800));
          else if (walkPilot.start(stop, player.pos, cat.object.rotation.y)) thoughts.say(`先走到捷運${mrtName(plan.a)}站，坐到${mrtName(plan.b)}站。`);
        } },
        { label: '🐾 走路去', run: () => goByMap(d, true) },
      ]);
      return;
    }
    if (walkPilot.start(dest, player.pos, cat.object.rotation.y)) {
      const far = walkPilot.path() ? walkPilot.path().reduce((a, p, i, arr) => a + (i ? Math.hypot(p.x - arr[i - 1].x, p.z - arr[i - 1].z) : 0), 0) : 0;
      thoughts.say(far > 1500 ? `走路去${d.name}……有點遠喔，要不要騎車？（推一下搖桿就停）` : `走路去${d.name}。`);
    }
  };
  // inside somewhere: out of the door first
  if (world.isIndoors(player.pos) && !ride) {
    const out = inMallAny(player.pos) ? world.places.mallOut : world.places.lobbyOut;
    fade(() => { player.teleport(out.pos, out.heading); placeCamera(0, true); begin(); });
  } else begin();
}
// 城市建設「前往」 (James 2026-12-05: a quick way to get to a lot, without making the menu
// harder to use): close by, walk; further than ~1 km on foot, get in the car (or the scooter
// already underneath) and drive on autopilot, which shows the usual 跳過車程 button.
function goToLot(d) {
  if (renoRef?.closing) return;
  $('menu')?.classList.remove('show');
  const near = !ride && !world.isIndoors(player.pos) && Math.hypot(d.x - player.pos.x, d.z - player.pos.z) < 400;
  if (ride || near) { goByMap(d); return; }
  const dest = { id: 'civic', name: d.name, desc: '', x: d.x, z: d.z, park: true };
  const drive = () => {
    const v = car;
    const vp = v.object.position;
    if (!isFinite(vp.x) || Math.hypot(vp.x - player.pos.x, vp.z - player.pos.z) > 40) parkBeside(v);
    getIn(v);
    if (autopilot.start(dest, v)) thoughts.say(`開車去${d.name}，可以按「跳過車程」。`);
    else thoughts.say('路線找不到……自己開吧。');
  };
  if (world.isIndoors(player.pos)) {
    const out = inMallAny(player.pos) ? world.places.mallOut : world.places.lobbyOut;
    fade(() => { player.teleport(out.pos, out.heading); placeCamera(0, true); drive(); });
  } else drive();
}
// boxed in on the way (James 2026-12-04): say what's going on while it sorts itself out
autopilot.hooks.onStuck = (lvl) => thoughts.say(lvl === 1 ? '前面卡住了，叭一下請他們讓讓。' : '這條路過不去，換一條走。');
autopilot.hooks.onHop = () => thoughts.say('塞死了……我從旁邊鑽過去。');

// things that happen on the road while driving
const rideProxy = {
  get object() { return (ride || car).object; },
  get heading() { return (ride || car).heading; },
  get speed() { return (ride || car).speed; },
};
const events = createEvents(scene, { car: rideProxy, traffic, people, city, thoughts, bubbles, sky: scene });

// traffic lights near the cat (James 2026-12-14: poles stood in the middle of the crossing): one
// per way into a lit junction, on the right-hand corner off the carriageway, an arm out over the
// lanes and a three-lamp head facing the traffic it is for; a stop line across those lanes.
// Instanced, rebuilt when the cat has moved on a bit, lamps recoloured every frame.
const SIG_MAX = 96;
const sigMats = {
  pole: new THREE.MeshLambertMaterial({ color: '#4f5358' }),
  box: new THREE.MeshLambertMaterial({ color: '#2b2d31' }),
  lamp: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  line: new THREE.MeshBasicMaterial({ color: '#ecebe6', polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -32 }),
};
const sigGeo = {
  pole: new THREE.CylinderGeometry(0.22, 0.26, 6.6, 6).translate(0, 3.3, 0),
  arm: new THREE.BoxGeometry(1, 0.22, 0.22).translate(0.5, 0, 0), // (scaled out to the arm's length)
  box: new THREE.BoxGeometry(0.75, 2.3, 0.55),
  lamp: new THREE.CircleGeometry(0.27, 12),
  line: new THREE.PlaneGeometry(1, 0.55).rotateX(-Math.PI / 2).translate(0.5, 0, 0),
};
const sig = {};
for (const k of ['pole', 'arm', 'box', 'line']) {
  sig[k] = new THREE.InstancedMesh(sigGeo[k], k === 'arm' ? sigMats.pole : sigMats[k], SIG_MAX);
  sig[k].count = 0;
  sig[k].frustumCulled = false;
  scene.add(sig[k]);
}
sig.lamp = new THREE.InstancedMesh(sigGeo.lamp, sigMats.lamp, SIG_MAX * 3);
sig.lamp.count = 0;
sig.lamp.frustumCulled = false;
scene.add(sig.lamp);
for (const k of ['pole', 'arm', 'box']) sig[k].castShadow = true;
const SIG_ON = [new THREE.Color('#e5463b'), new THREE.Color('#f2c230'), new THREE.Color('#3fd46b')]; // (top to bottom: red, yellow, green)
const SIG_OFF = new THREE.Color('#3a3b3f');
const sigList = [];
const sigAt = { x: Infinity, z: Infinity };
const sigM = new THREE.Matrix4();
const sigQ = new THREE.Quaternion();
const sigV = new THREE.Vector3();
const sigS = new THREE.Vector3();
const sigE = new THREE.Euler();
function updateLights() {
  const px = player.pos.x;
  const pz = player.pos.z;
  if (Math.hypot(px - sigAt.x, pz - sigAt.z) > 25) {
    sigAt.x = px;
    sigAt.z = pz;
    traffic.signalsNear(px, pz, 220, sigList);
    sigList.sort((a, b) => Math.hypot(a.sx - px, a.sz - pz) - Math.hypot(b.sx - px, b.sz - pz));
    if (sigList.length > SIG_MAX) sigList.length = SIG_MAX;
    let np = 0;
    let nl = 0;
    for (const a of sigList) {
      const L = a.stopLine;
      // stop line: from the inbound lanes' left edge to the kerb, square across the road
      const rx = -L.uz;
      const rz = L.ux;
      sigV.set(L.x + rx * L.from, 0.04, L.z + rz * L.from);
      sigQ.setFromEuler(sigE.set(0, Math.atan2(rx, rz) - Math.PI / 2, 0));
      sigS.set(L.to - L.from, 1, 1);
      sig.line.setMatrixAt(nl++, sigM.compose(sigV, sigQ, sigS));
      const P = a.pole;
      if (!P) continue;
      a.slot = np;
      sigV.set(P.x, 0, P.z);
      sigQ.setFromEuler(sigE.set(0, 0, 0));
      sigS.set(1, 1, 1);
      sig.pole.setMatrixAt(np, sigM.compose(sigV, sigQ, sigS));
      // the arm reaches from the pole to the left (over the lanes); its local +x points there
      const ang = Math.atan2(-P.rx, -P.rz) - Math.PI / 2;
      sigQ.setFromEuler(sigE.set(0, ang, 0));
      sigV.set(P.x, 6.4, P.z);
      sigS.set(P.arm, 1, 1);
      sig.arm.setMatrixAt(np, sigM.compose(sigV, sigQ, sigS));
      // the head at the arm's end, lamps on the side facing the oncoming traffic
      const hx = P.x - P.rx * P.arm;
      const hz = P.z - P.rz * P.arm;
      sigQ.setFromEuler(sigE.set(0, P.yaw, 0));
      sigS.set(1, 1, 1);
      sigV.set(hx, 5.4, hz);
      sig.box.setMatrixAt(np, sigM.compose(sigV, sigQ, sigS));
      for (let k = 0; k < 3; k++) {
        sigV.set(hx - a.ux * 0.29, 6.12 - k * 0.72, hz - a.uz * 0.29);
        sig.lamp.setMatrixAt(np * 3 + k, sigM.compose(sigV, sigQ, sigS));
      }
      np++;
    }
    for (const k of ['pole', 'arm', 'box']) { sig[k].count = np; sig[k].instanceMatrix.needsUpdate = true; }
    sig.lamp.count = np * 3;
    sig.lamp.instanceMatrix.needsUpdate = true;
    sig.line.count = nl;
    sig.line.instanceMatrix.needsUpdate = true;
  }
  for (const a of sigList) {
    if (!a.pole) continue;
    const st = traffic.signalOf(a); // 0 green, 1 yellow, 2 red
    const on = st === 2 ? 0 : st === 1 ? 1 : 2;
    for (let k = 0; k < 3; k++) sig.lamp.setColorAt(a.slot * 3 + k, k === on ? SIG_ON[k] : SIG_OFF);
  }
  if (sig.lamp.instanceColor) sig.lamp.instanceColor.needsUpdate = true;
}

// ---- restore the save ------------------------------------------------------------
const S = save.data;
// 三合院擴建 (James 2026-12-06): a saved position that now lies inside something that was not there
// when it was saved goes back to the door / the parking spots. Any boot: inside 慢慢旅社 (new for
// every save; its open porch is fine for the cat) or inside a hall's walls. The first boot after
// the enlargement was applied (sanheyuanBoot.applied): also anywhere in the bigger
// compound's outline (the 埕's trees and pond moved too) and in the moved 菜圃.
{
  const hf = world.homeFrame;
  // (this boot applied tier 1: the compound's outline grew. Tier 2 builds upward only, so a car
  // parked in the 埕 stays where it is. James 2026-12-06 三合院擴建)
  const reveal = !!sanheyuanBoot.applied && sanheyuanBoot.from === 0;
  const buried = (x, z, cat) => {
    if (hf.reserved(x, z, { farm: false, lobby: !cat })) return true;
    if (!reveal) return false;
    const [lx, lz] = hf.toLocal(x, z);
    const [x0, x1, z0, z1] = hf.dims.need.compound;
    return (lx > x0 && lx < x1 && lz > z0 && lz < z1) || hf.reserved(x, z);
  };
  if (S.car && buried(S.car[0], S.car[1])) S.car = null; // (null = at its parking spot)
  if (S.moto && buried(S.moto[0], S.moto[1])) S.moto = null;
  if (S.pos && S.place === 'city' && S.pos[1] < 3 && buried(S.pos[0], S.pos[2], true)) { const o = world.places.lobbyOut; S.pos = [o.pos.x, 0, o.pos.z]; S.heading = o.heading; }
}
if (S.car) car.place(S.car[0], S.car[1], S.car[2], S.car[3] || 0);
if (S.moto) moto.place(S.moto[0], S.moto[1], S.moto[2], S.moto[3] || 0);
if (S.pos && S.place === 'city') player.teleport(new THREE.Vector3(...S.pos), S.heading);
const spawnAt = q.get('spawn');
if (spawnAt === 'street' || spawnAt === 'car' || spawnAt === 'scooter') player.teleport(world.places.lobbyOut.pos, world.places.lobbyOut.heading);
if (spawnAt === 'car' || (S.driving && S.place === 'city' && !spawnAt)) getIn(S.driving === 'scooter' && spawnAt !== 'car' ? moto : car);
if (spawnAt === 'scooter') getIn(moto);

let saveT = 0;
const savedEl = $('saved');
function persist(now = false) {
  const indoors = world.isIndoors(player.pos);
  const inClass = classroom.inside(player.pos) || office.inside(player.pos);
  const inMall = inMallAny(player.pos) || inClass;
  const out = (inClass ? world.places.classOut : world.places.mallOut).pos;
  save.update({
    place: indoors && !inMall ? 'flat' : 'city',
    pos: inMall ? [out.x, 0, out.z] : indoors ? null : [player.pos.x, player.isDriving() ? 0 : player.pos.y, player.pos.z],
    heading: ride ? ride.heading : cat.object.rotation.y,
    driving: ride ? ride.name : false,
    car: [car.object.position.x, car.object.position.z, car.heading, Math.round(car.y * 100) / 100], // (y: parked up on a viaduct)
    moto: [moto.object.position.x, moto.object.position.z, moto.heading, Math.round(moto.y * 100) / 100],
    seen: zones.filter((z) => z.seen).map((z) => z.name),
  });
  if (save.flush() && now !== 'quiet') {
    savedEl.classList.remove('go');
    void savedEl.offsetWidth;
    savedEl.classList.add('go');
  }
}
window.addEventListener('pagehide', () => persist('quiet'));
// mobile browsers freeze background tabs (and may then discard them without another event)
document.addEventListener('freeze', () => persist('quiet'));
window.addEventListener('beforeunload', () => persist('quiet'));
document.addEventListener('visibilitychange', () => { if (document.hidden) persist('quiet'); });

// ---- HUD: 小魚乾 and the backpack ----------------------------------------------------
const fishEl = $('fish');
const bagBtn = $('btn-bag');
const bagPanel = $('bag');
const bagList = $('bag-list');
function hud() {
  // (James 2026-12-04: a fish and the number, not the words)
  fishEl.textContent = `🐟 ×${save.data.fish}`;
  fishEl.setAttribute('aria-label', `小魚乾 ${save.data.fish} 條`);
  const items = Object.entries(save.data.bag);
  // (James 2026-12-04) just the backpack icon, no count; what comes in flies into it (gains.js)
  const mats = MAT_KEYS.map((k) => [MATERIALS[k].name, save.data.mats?.[k] || 0]);
  bagList.innerHTML = (items.length
    ? items.map(([name, n]) => `<li>${iconByName(name) ? `<img class="thumb mini" src="${iconByName(name)}" alt="">` : ''}<span>${name}${RECYCLE[name] ? '<small class="use">回收物：回家交給高市長抽獎換小魚乾</small>' : ''}</span><b>×${n}</b></li>`).join('')
    : '<li class="empty">還是空的。出門逛逛，路邊常常有東西可以撿。</li>')
    + `<li class="mats-head">蓋房子的材料（放在家裡）</li><li class="mats">${mats.map(([n, c]) => `<span>${n} <b>${c}</b></span>`).join('')}</li>`;
}
// what the things picked up off the street are worth (James 2026-12-04): all of it goes to 高市長
// for his recycling draw. 落葉 and 小石頭 1 each; the rest 1–3 by how useful they are to recycle;
// every single piece has a 1% chance of coming up ten times over.
const RECYCLE = { 落葉: 1, 小石頭: 1, 樹枝: 1, 瓶蓋: 2, 彈珠: 2, 毛線球: 2, 紙箱: 3, 寶特瓶: 2, 舊拖鞋: 1 }; // 寶特瓶/舊拖鞋 from fishing (James 2026-12-05)
function recycleDraw() {
  const bag = save.data.bag;
  const lines = [];
  let total = 0;
  let jackpots = 0;
  let pieces = 0;
  for (const [name, value] of Object.entries(RECYCLE)) {
    const n = bag[name] || 0;
    if (!n) continue;
    let got = 0;
    for (let k = 0; k < n; k++) { if (Math.random() < 0.01) { got += value * 10; jackpots++; } else got += value; }
    total += got;
    pieces += n;
    lines.push(`${name} ×${n}：${got} 條`);
    delete bag[name];
  }
  if (!total) return null;
  save.addFish(total);
  // every piece counts toward 三重 (James 2026-12-05 中期規劃書: 回收物累計 150 件)
  save.update({ bag, recycled: (save.data.recycled || 0) + pieces });
  save.flush();
  return { total, jackpots, lines };
}
const hasRecyclables = () => Object.keys(RECYCLE).some((k) => (save.data.bag[k] || 0) > 0);
bagBtn.onclick = () => { hud(); bagPanel.classList.toggle('show'); };
$('bag-close').onclick = () => bagPanel.classList.remove('show');
// ---- the menu (James 2026-12-04): opens and closes with a soft pop; a tap anywhere outside it
// closes it (the tap is swallowed so it doesn't also do something in the game); its expanding
// rows are an accordion, a second tap folds the open one back
const menuEl = $('menu');
const menuScrim = $('menu-scrim');
const menuBoxes = ['work-pick', 'side-pick', 'bento-pick', 'luck-pick', 'aff-pick', 'stock-pick', 'park-pick', 'install-help'].map($);
const menuFold = accordion(menuBoxes);
// James 2026-12-06「選單內的內容展開後 如果點擊其他選項 比如說從城市建設換到幸運抽獎 則要自動收合前一個內容再展開下一個
// 內容」: a tap on any tile first puts away whatever the last one opened: another row's box folds (the
// accordion, now with 便當小舖 in it too), and a window it opened (城市建設, 信箱, 圖鑑…) closes
menuEl.querySelector('.tiles').addEventListener('click', (e) => {
  const tile = e.target.closest('.tile');
  if (!tile) return;
  const own = tile.nextElementSibling;
  for (const b of menuBoxes) if (b !== own && b.classList.contains('show') && !b._folding) menuFold(b, false);
  for (const p of document.querySelectorAll('.panel.show')) {
    if (p === menuEl) continue;
    if (p.id === 'civic' && civicRef) civicRef.close(); // (its own close also ends a 在現場看看 preview)
    else p.classList.remove('show');
  }
}, true);
const closeMenu = () => popOut(menuEl);
$('btn-menu').onclick = () => { if (menuEl.classList.contains('show')) closeMenu(); else popIn(menuEl); };
// every other place that hides the menu just drops .show: the scrim follows, open rows reset
let scrimHold = false; // keep the scrim up until the closing tap's finger lifts, so its click lands nowhere
const syncScrim = () => menuScrim.classList.toggle('show', scrimHold || menuEl.classList.contains('show'));
new MutationObserver(() => {
  syncScrim();
  if (!menuEl.classList.contains('show')) for (const b of menuBoxes) { b._anim?.cancel(); b._folding = false; b.classList.remove('show'); }
}).observe(menuEl, { attributes: true, attributeFilter: ['class'] });
const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
menuScrim.addEventListener('pointerdown', (e) => {
  swallow(e);
  scrimHold = true;
  const free = () => setTimeout(() => { scrimHold = false; syncScrim(); }, 80);
  window.addEventListener('pointerup', free, { once: true, capture: true });
  window.addEventListener('pointercancel', free, { once: true, capture: true });
  closeMenu();
});
for (const t of ['pointerup', 'click', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'wheel', 'contextmenu']) menuScrim.addEventListener(t, swallow, { passive: false });
$('cloud-login').onclick = () => cloud.login();
$('cloud-sync').onclick = () => cloud.upload();
$('cloud-logout').onclick = () => cloud.logout();
cloudUi();
$('btn-view-reset').onclick = () => { input.resetView(); if (home.editing) home.resetEditView?.(); healView(); placeCamera(0, true); $('menu').classList.remove('show'); };
// 卡點回歸 (James 2026-12-05): players slip through a wall into the empty space round the room.
// In the house: back to the middle of the room the cat is in (or the nearest room, from outside
// them all), on a spot no furniture stands on. In the mall or the classroom: back to where the cat
// walked in. Outdoors (2026-12-05): the nearest street's pavement; in a vehicle: the vehicle back on
// the nearest street. Safe to press any time.
const farZone = (p) => (Math.abs(p.x - MALL_X) < 1500 ? 'mall' : Math.abs(p.x - CLASS_X) < 1500 ? 'class' : null);
const MALL_X = -12000;
const CLASS_X = -16000;
let zoneNow = null;
let zoneEntry = null;
setInterval(() => {
  const z = farZone(player.pos);
  if (z !== zoneNow) { zoneNow = z; zoneEntry = z ? player.pos.clone() : null; }
}, 300);
$('btn-unstuck').onclick = () => {
  $('menu').classList.remove('show');
  const p = player.pos;
  if (ride) { unstuckRide(); return; }
  if (walkPilotRef?.active) walkPilotRef.stop();
  if (world.isFlat(p)) {
    const [x, z] = build.roomCenter(p.x - HOME.x, p.z - HOME.z);
    fade(() => { player.teleport(new THREE.Vector3(HOME.x + x, 0, HOME.z + z)); placeCamera(0, true); thoughts.say('呼，回到房間裡了。'); });
    return;
  }
  if (zoneNow && zoneEntry) {
    fade(() => { player.teleport(zoneEntry.clone()); placeCamera(0, true); thoughts.say('回到門口了。'); });
    return;
  }
  // 戶外也能用 (James 2026-12-05 「卡點回歸不僅限室內」): on a roof, in a hidden spot, behind a
  // building, wedged in a park: back onto the pavement of the nearest street, on a free spot.
  // Nowhere near a street (or lost off the map): back to the door of home.
  const spot = !world.isIndoors(p) && isFinite(p.x) && isFinite(p.z) ? streetSpot(p) : null;
  if (spot) {
    fade(() => { player.teleport(spot.pos, spot.heading); placeCamera(0, true); thoughts.say('呼，回到路邊了。'); });
    return;
  }
  const out = world.places.lobbyOut;
  fade(() => { player.teleport(out.pos.clone(), out.heading); placeCamera(0, true); thoughts.say('找不到路，先回家門口。'); });
};
// the nearest free spot on a street's pavement (either side), or on the road itself as a last try
function streetSpot(p) {
  const at = summonPilot.nearestRoad(p.x, p.z, 400);
  if (!at) return null;
  const half = at.road.half || 5;
  // across the street: (cos h, -sin h) is the right-hand side when facing along it
  const ax = Math.cos(at.heading);
  const az = -Math.sin(at.heading);
  const sides = [1, -1].sort((a, b) => Math.hypot(at.x + ax * a * half - p.x, at.z + az * a * half - p.z) - Math.hypot(at.x + ax * b * half - p.x, at.z + az * b * half - p.z));
  const fx = Math.sin(at.heading);
  const fz = Math.cos(at.heading);
  const tryAt = new THREE.Vector3();
  for (const off of [half + SIDEWALK / 2, half + 0.8, half - 1.5]) {
    for (const sd of sides) {
      for (const along of [0, 3, -3, 6, -6, 10, -10]) {
        tryAt.set(at.x + ax * sd * off + fx * along, 0, at.z + az * sd * off + fz * along);
        if (player.isFree(tryAt)) return { pos: tryAt.clone(), heading: Math.atan2(at.x - tryAt.x, at.z - tryAt.z) };
      }
    }
  }
  return null;
}
// in the car / on the scooter and wedged somewhere: the vehicle (with the cat in it) is set back
// on the nearest street, along the lane
function unstuckRide() {
  const v = ride;
  if (autopilot?.active) autopilot.stop();
  const vp = v.object.position;
  const at = isFinite(vp.x) && isFinite(vp.z) ? summonPilot.nearestRoad(vp.x, vp.z, 400) : null;
  fade(() => {
    if (at) {
      const side = (at.road.half || 5) - (v.halfW || 2) - 0.6;
      v.place(at.x - Math.cos(at.heading) * side, at.z + Math.sin(at.heading) * side, at.heading);
    } else {
      const s = v === moto ? world.motoSpot : world.carSpot;
      v.place(s.pos.x, s.pos.z, s.heading);
    }
    placeCamera(0, true);
    thoughts.say(at ? `${VNAME(v)}回到路上了。` : `${VNAME(v)}先回家門口。`);
  });
}
$('menu-close').onclick = closeMenu;
// ---- 從頭開始, with a safety net (James 2026-12-04: with a Google account linked, starting over
// wiped the account's save too). Type the words to confirm; the old save is backed up on this
// device and in the account first, and 復原備份 brings it back.
const resetCard = $('reset-card');
const resetType = $('reset-type');
const resetGo = $('reset-go');
const WORDS = '從頭開始';
$('btn-reset').onclick = () => {
  $('menu').classList.remove('show');
  $('reset-now').textContent = describe(save.data);
  $('reset-cloud').textContent = cloud.user ? `你已登入 Google 帳號${cloud.email ? `（${cloud.email}）` : ''}，帳號裡的雲端存檔也會一起變成新的開始。` : '';
  $('reset-msg').textContent = '';
  resetType.value = '';
  resetGo.disabled = true;
  resetCard.classList.add('show');
};
resetType.oninput = () => { resetGo.disabled = resetType.value.trim() !== WORDS; };
$('reset-cancel').onclick = () => resetCard.classList.remove('show');
resetGo.onclick = async () => {
  if (resetType.value.trim() !== WORDS) return;
  resetGo.disabled = true;
  $('reset-msg').textContent = '備份中……';
  persist('quiet');
  save.snapshot('mark', '從頭開始前');
  const next = { ...fresh(), savedAt: Date.now() };
  if (cloud.user && !(await cloud.replaceSave(next, '從頭開始前'))) {
    $('reset-msg').textContent = '雲端備份沒成功（網路？），這次先不重新開始，進度都還在。';
    resetGo.disabled = false;
    return;
  }
  save.replace(next);
  location.href = location.pathname;
};
// 起始地 (James 2026-12-06): a brand-new save picks where home is, once, before playing. 永和 also
// makes 永和 the starting district (open at once, builds half price: civic.js starter).
const START_PLACES = { kinmen: '板橋・金門街', yonghe: '永和・環河東路' };
function pickStart(key) {
  if (!city.homes?.[key]) key = 'kinmen';
  save.update({ homeAt: key, ...(key === 'yonghe' ? { starter: 'yonghe' } : {}) });
  save.flush();
  $('start-card').classList.remove('show');
  if (key !== HOME_AT) { location.href = location.pathname; return; }
  thoughts.say(`我家在${START_PLACES[key]}，出門逛逛吧！`);
}
if (!save.data.homeAt && (save.data.playtime || 0) < 120 && !save.data.invitedAt && city.homes?.yonghe) {
  const box = $('start-picks');
  box.innerHTML = '';
  for (const [k, name] of Object.entries(START_PLACES)) {
    if (!city.homes[k]) continue;
    const b = document.createElement('button');
    b.className = 'chip buy';
    b.textContent = name;
    b.onclick = () => pickStart(k);
    box.appendChild(b);
  }
  $('start-card').classList.add('show');
}
// 存檔紀錄: every snapshot on this device and in the account, newest first; pick one to go back to
const restoreCard = $('restore-card');
const restoreList = $('restore-list');
let restoreFrom = null;
async function listSnaps() {
  const local = save.snapshots.map((x) => ({ ...x, where: 'local' }));
  const remote = cloud.user ? await cloud.cloudSnaps() : [];
  // the same save in both places shows once
  const seen = new Set();
  return [...local, ...remote].sort((a, b) => b.at - a.at).filter((x) => {
    const k = `${x.data.savedAt}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
function showRestoreStep(x) {
  restoreFrom = x;
  $('restore-pick').hidden = !!x;
  $('restore-confirm').hidden = !x;
  if (!x) return;
  $('restore-what').textContent = `${describe(x.data)}（${when(x.at)}・${x.label || SNAP_NAMES[x.kind]}）`;
  $('restore-now').textContent = describe(save.data);
  $('restore-msg').textContent = '';
  $('restore-go').disabled = false;
}
$('btn-restore').onclick = async () => {
  $('menu').classList.remove('show');
  showRestoreStep(null);
  restoreList.innerHTML = '<li class="muted">讀取中……</li>';
  restoreCard.classList.add('show');
  persist('quiet');
  const list = await listSnaps();
  restoreList.innerHTML = '';
  if (!list.length) restoreList.innerHTML = '<li class="muted">還沒有紀錄。玩 5 分鐘後會開始自動留。</li>';
  for (const x of list) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'chip snap';
    b.innerHTML = `<b>${when(x.at)}</b><span class="tag ${x.kind}">${x.label || SNAP_NAMES[x.kind]}</span>${x.where === 'cloud' ? '<span class="tag cloud">雲端</span>' : ''}<small>${describe(x.data)}</small>`;
    b.onclick = () => showRestoreStep(x);
    li.appendChild(b);
    restoreList.appendChild(li);
  }
};
$('restore-back').onclick = () => showRestoreStep(null);
$('restore-cancel').onclick = () => restoreCard.classList.remove('show');
$('restore-go').onclick = async () => {
  if (!restoreFrom) return;
  // one more "are you sure" (James 2026-12-04)
  const sure = await confirmBox({
    title: '確定要回到這份存檔？',
    text: `${when(restoreFrom.at)}・${describe(restoreFrom.data)}\n\n現在的進度會先存成「復原前」，之後還能選回來。`,
    ok: '確定回到',
    cancel: '再想想',
  });
  if (!sure || !restoreFrom) return;
  $('restore-go').disabled = true;
  persist('quiet');
  save.snapshot('mark', '復原前');
  const next = { ...restoreFrom.data, savedAt: Date.now() };
  if (cloud.user && !(await cloud.replaceSave(next, '復原前'))) {
    $('restore-msg').textContent = '雲端寫入沒成功（網路？），先不復原。';
    $('restore-go').disabled = false;
    return;
  }
  save.replace(next);
  location.href = location.pathname;
};

// ---- automatic snapshots: every 5 minutes of play, every real hour, every game morning ----
let snapPlay = save.data.playtime || 0;
let lastHourSnap = save.snapshots.find((x) => x.kind === 'hour')?.at || 0;
function snapTick() {
  if (save.locked) return;
  if ((save.data.playtime || 0) - snapPlay >= 300) {
    snapPlay = save.data.playtime || 0;
    persist('quiet');
    save.snapshot('auto');
    if (Date.now() - lastHourSnap >= 3600000) {
      lastHourSnap = Date.now();
      cloud.pushSnap(save.snapshot('hour'));
    }
  }
}
clock.onHour((c) => {
  if (c.hour !== 7 || save.locked) return;
  persist('quiet');
  cloud.pushSnap(save.snapshot('day', `第 ${clock.day} 天早上`), clock.day);
});
// the save on this device was broken and got rebuilt from an earlier copy: say so
if (save.recovered) {
  const r = save.recovered;
  setTimeout(() => thoughts.say(r.from === 'prev' ? '上次的存檔沒寫完整，從前幾秒的紀錄接著玩。' : `上次的存檔壞掉了，從 ${when(r.at)} 的紀錄接著玩。`), 1500);
}
save.onChange(hud);
hud();

// ---- camera: A Short Hike style, fixed angle, eased follow -----------------------
const CAM_OFFSET = new THREE.Vector3(0, 15, 19);
const LOOK_OFFSET = new THREE.Vector3(0, 1.2, -3);
// the view can be turned (yaw) and tilted (pitch); default is the original fixed angle
const CAM_DIST = CAM_OFFSET.length();
const PITCH0 = Math.atan2(CAM_OFFSET.y, CAM_OFFSET.z);
// Turning is direct: the view moves exactly as far as the finger or mouse, no easing, no swing.
// Only "回正" eases back. Following the cat is smoothed separately (the pivot), so a turn never
// makes the camera cut across the circle and catch up.
const view = { yaw: 0, pitch: PITCH0, yawShown: 0, pitchShown: PITCH0, easing: false };
// indoors the view is fully 3D (James 2026-12-04): tilt down to eye level, come in close, and the
// camera stays inside the room (walls between it and the cat pull it in) instead of looking down
// over cut-away walls
const PITCH_MIN = 0.32;
const PITCH_MIN_IN = 0.04;
const PITCH_MAX = 1.35;
const PITCH_MAX_IN = 1.5;
let camIndoors = false;
// ---- FPP (James 2026-12-05): first person outdoors, see placeCamera ----
let fppOn = false;      // the box in 視野 is ticked
let fppT = 0;           // 0 the usual high camera .. 1 close behind the cat's back (eased both ways)
let fppPitch = 0;       // looking up (+) / down (-)
let fppYawOff = 0;      // on a vehicle: looking round, away from straight ahead
let fppLookT = 0;       // ...which swings back to the road a moment after the finger lifts
let fppZ = 1;           // how far back it follows (the 視野 slider, the wheel, a pinch)
const fppActive = () => fppOn && fppT > 0.5;
function turnView(dx, dy) {
  view.easing = false;
  if (fppActive()) {
    fppPitch = Math.max(-0.9, Math.min(0.9, fppPitch - dy));
    if (ride) { fppYawOff = Math.max(-2.2, Math.min(2.2, fppYawOff - dx)); fppLookT = 1.4; } else { view.yaw = view.yawShown - dx; view.yawShown = view.yaw; }
    return;
  }
  view.yaw = view.yawShown - dx;
  // Pulled back at home, the tilt belongs to the zoom (see farView): a drag there must not carry
  // the raised angle into the tilt the player chose, or the view stays top-down, flat, after
  // coming back in (James 2026-12-04: 縮放幾次後整個畫面被壓成扁平).
  const far = farT > 0;
  const tilt = far ? dy * Math.max(0, 1 - farT * 5) : dy;
  view.pitch = Math.min(camIndoors ? PITCH_MAX_IN : PITCH_MAX, Math.max(camIndoors ? PITCH_MIN_IN : PITCH_MIN, (far ? view.pitch : view.pitchShown) + tilt));
  view.yawShown = view.yaw;
  if (!far) view.pitchShown = view.pitch;
}
function resetView() { view.yaw = Math.round(view.yawShown / (Math.PI * 2)) * Math.PI * 2; view.pitch = PITCH0; view.easing = true; }
// stick input is relative to the screen: turn it into world directions for the current view
function toWorld(inp) {
  const c = Math.cos(view.yawShown);
  const s = Math.sin(view.yawShown);
  const x = inp.x;
  const y = inp.y;
  inp.x = c * x - s * y;
  inp.y = s * x + c * y;
  return inp;
}
const ZOOM_MIN = q.has('closeup') ? 0.2 : 1; // closeup: debugging only
const ZOOM_MIN_IN = 0.3;
const ZOOM_MAX = 4;
let zoom = Number(q.get('zoom')) || 1;
let zoomShown = zoom;
let focusT = 0;
const camTarget = new THREE.Vector3();
const look = new THREE.Vector3();
const offset = new THREE.Vector3();
const lead = new THREE.Vector3();
const sunAt = new THREE.Vector3(); // where the sun's shadow box is centred
const editLook = new THREE.Vector3();
const pivot = new THREE.Vector3();
let pivotSet = false;
const coverTmp = new THREE.Vector3();
const footTmp = new THREE.Vector3();
let saidShortLegs = false;
let camFree = 1;
const editLookTarget = new THREE.Vector3();
let driveMul = 1;
let zoomVel = 0;
let deckT = 0; // (> 0: a viaduct is, or just was, between the cat and the camera)
const DECK_ZOOM_MIN = 0.4; // (never closer than this under a deck, however low it is)
// walls between the cat and where the camera wants to be (indoors): how far along the line it can go
const rayO = new THREE.Vector3();
const rayD = new THREE.Vector3();
let wallRoom = Infinity;
function roomAlong(o, d, len, camY) {
  let best = len;
  for (const c of world.colliders) {
    if (!c.min || !c.max || !c.mesh || c.max.y < 4.5) continue; // visible walls only, not furniture or invisible fences
    // a camera up above the walls looks down into the room as before (those walls are cut away)
    if (c.max.y < camY) continue;
    if (Math.abs(c.min.x - o.x) > 80 && Math.abs(c.max.x - o.x) > 80) continue;
    if (Math.abs(c.min.z - o.z) > 80 && Math.abs(c.max.z - o.z) > 80) continue;
    let t0 = 0;
    let t1 = best;
    let hit = true;
    for (const ax of ['x', 'y', 'z']) {
      const lo = c.min[ax] - 0.35;
      const hi = c.max[ax] + 0.35;
      if (Math.abs(d[ax]) < 1e-9) { if (o[ax] < lo || o[ax] > hi) { hit = false; break; } continue; }
      let a = (lo - o[ax]) / d[ax];
      let b = (hi - o[ax]) / d[ax];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) { hit = false; break; }
    }
    // (a wall the cat itself stands in, t0 = 0, doesn't count)
    if (hit && t0 > 0.05 && t0 < best) best = t0;
  }
  return best;
}
// At home the view pulls back until the whole house fits (James 2026-12-04), as far as the 布置
// view goes on this screen. The further back, the less it turns: all the way round up close,
// down to a little either side of the front at the far end, and it tips up to look down over the
// walls, so the house is always seen from where its front is open. The pivot slides from the cat
// to the middle of the house on the way. Walls: the outside walls on the camera's side are taken
// away (a doll's house); the rest stay solid, low enough from up there to hide very little.
const FAR_FROM = 1;
let farT = 0;
let wasFar = false;
const FAR_YAW = 0.2; // how far either side of the front the far view still turns
const FAR_PITCH = 1.02;
const fitCam = new THREE.PerspectiveCamera();
const fitV = new THREE.Vector3();
const flatFit = { key: '', z: 1.6 };
// how far back the camera has to be for the whole house to fit this screen (worked out once per
// screen size): every corner of the house inside the picture, clear of the bars at the top and
// most of the buttons at the bottom, at both ends of the turn that is left
function flatZoomMax() {
  const B = home.bounds();
  const key = `${innerWidth}x${innerHeight}x${camera.fov}x${B.x0},${B.x1},${B.z0},${B.z1}`;
  if (flatFit.key === key) return flatFit.z;
  fitCam.fov = camera.fov;
  fitCam.aspect = camera.aspect;
  fitCam.near = 0.5;
  fitCam.far = 500;
  fitCam.updateProjectionMatrix();
  const top = 1 - (2 * 100) / Math.max(300, innerHeight);
  const fits = (d) => {
    for (const yaw of [-FAR_YAW, 0, FAR_YAW]) {
      const cx = (B.x0 + B.x1) / 2;
      const cz = (B.z0 + B.z1) / 2 + 0.4;
      fitCam.position.set(cx + Math.sin(yaw) * Math.cos(FAR_PITCH) * d, Math.sin(FAR_PITCH) * d, cz + Math.cos(yaw) * Math.cos(FAR_PITCH) * d);
      fitCam.lookAt(cx, LOOK_OFFSET.y, cz);
      fitCam.updateMatrixWorld(true);
      for (const x of [B.x0, B.x1]) for (const z of [B.z0, B.z1]) for (const y of [0, 5]) {
        fitV.set(x, y, z).project(fitCam);
        if (Math.abs(fitV.x) > 0.96 || fitV.y > top || fitV.y < -0.9) return false;
      }
    }
    return true;
  };
  let lo = 30;
  let hi = 400; // (no fixed ceiling: a bigger house is seen from further away)
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
  flatFit.key = key;
  // (a quarter further than the snug fit, so there is room round the house)
  flatFit.z = Math.max(1.6, (hi / CAM_DIST) * 1.25);
  return flatFit.z;
}
function farView() {
  const lim = Math.PI - (Math.PI - FAR_YAW) * farT;
  if (!view.easing) {
    const y = Math.atan2(Math.sin(view.yawShown), Math.cos(view.yawShown));
    const d = Math.max(-lim, Math.min(lim, y)) - y;
    if (d) { view.yawShown += d; view.yaw = view.yawShown; }
  }
  // (up over the walls straight away: pulling back must never end with the camera stuck against a wall)
  const low = PITCH_MIN_IN + (FAR_PITCH - PITCH_MIN_IN) * Math.min(1, farT * 5);
  // (only what is shown is held up: the tilt the player chose comes back on the way in)
  if (!view.easing) view.pitchShown = Math.max(view.pitch, low);
  else if (view.pitchShown < low) view.pitchShown = low;
}
let classCamT = 0;
const classCam = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
// A broken number in the view (a phone can hand over a touch with odd coordinates) used to make
// the camera NaN: the screen showed only the light-blue sky, and because the camera eases towards
// its target from where it is, it stayed lost for good and 視角回正 did nothing (James 2026-12-05:
// 「點擊要移動洗手台的時候會變藍屏卡住一下，然後重置視角沒有反應」). Now any such number is put
// back to the default and the camera is placed again at once.
const finite = (...v) => v.every((x) => Number.isFinite(x));
const lastGoodPos = new THREE.Vector3();
function healView() {
  let bad = false;
  const why = [];
  if (!finite(view.yaw, view.yawShown)) { view.yaw = 0; view.yawShown = 0; bad = true; why.push('yaw'); }
  if (!finite(view.pitch, view.pitchShown)) { view.pitch = PITCH0; view.pitchShown = PITCH0; bad = true; why.push('pitch'); }
  if (!finite(zoom, zoomShown, zoomVel)) { zoom = 1; zoomShown = 1; zoomVel = 0; bad = true; why.push('zoom'); }
  if (!finite(fppZ)) { fppZ = 1; bad = true; why.push('fpp'); }
  if (home.healEdit?.()) { bad = true; why.push('editCam'); }
  const c = camera.position;
  const qn = camera.quaternion;
  if (!finite(c.x, c.y, c.z, qn.x, qn.y, qn.z, qn.w, pivot.x, pivot.y, pivot.z, editLook.x, editLook.y, editLook.z)) { bad = true; why.push('camera'); }
  if (bad) {
    // sent once to the bug reports (Discord) so the cause can be found: which number broke, and where
    const e = new Error(`view healed: ${why.join(',')} edit=${home.editing ? (home.mode || 'on') : 'off'} sel=${home.selected?.rec.id || '-'} room=${realtyRef?.active || '?'} touch=${navigator.maxTouchPoints || 0}`);
    console.warn(e.message);
    try { reporter.error(e, 'heal'); } catch { /* reporter not ready yet */ }
  }
  return bad;
}
function placeCamera(dt, snap = false) {
  if (!snap && healView()) { pivot.copy(player.pos); editLook.set(0, 0, 0); camera.quaternion.identity(); camera.position.set(player.pos.x, player.pos.y + 10, player.pos.z + 10); snap = true; }
  // the camera pulls back while driving (and looks ahead of the car); indoors it stays close
  const indoors = world.isIndoors(player.pos);
  camIndoors = indoors && !home.editing;
  const inFlat = world.isFlat(player.pos);
  const maxZ = inFlat ? flatZoomMax() : indoors ? 2.6 : ZOOM_MAX;
  zoomMaxNow = maxZ;
  if (zoom > maxZ) zoom = maxZ;
  // back outside: the 2.5D limits again
  if (!indoors) {
    if (zoom < ZOOM_MIN) zoom = ZOOM_MIN;
    if (view.pitch < PITCH_MIN) { view.pitch = PITCH_MIN; view.easing = true; }
  }
  const R = ride;
  // FPP: outdoors only, never while something else has the camera (布置, 討摸摸). Going in and
  // out is a move of the camera, not a cut: fppT eases over about 0.7 s (a door fades anyway).
  const fppWant = fppOn && !indoors && !home.editing && focusT <= 0 ? 1 : 0;
  const fppStep = Math.max(0, dt) / 0.7; // (a first frame can come with a negative dt)
  fppT = snap ? fppWant : Math.min(1, Math.max(0, fppT + Math.max(-fppStep, Math.min(fppStep, fppWant - fppT))));
  if (fppWant) {
    // driving and riding: the view is fixed to the vehicle, so "stick up" is always straight
    // ahead and left/right steer; on foot it follows the cat only when something else is walking it
    const follow = R ? R.heading + Math.PI : walkPilot.active ? cat.object.rotation.y + Math.PI : null;
    if (follow != null) {
      const d = Math.atan2(Math.sin(follow - view.yawShown), Math.cos(follow - view.yawShown));
      view.yawShown += d * (snap ? 1 : 1 - Math.exp(-dt * (R ? 6 : 4)));
      view.yaw = view.yawShown;
      view.easing = false;
    }
    if (fppLookT > 0) fppLookT -= dt; else fppYawOff *= Math.exp(-dt * 4);
    if (!R) fppYawOff = 0;
  }
  const speedPull = R ? (R === moto ? 1.3 : 1.5) + Math.min(1, Math.abs(R.speed) / 40) * 0.6 : 1;
  driveMul += (speedPull - driveMul) * (snap ? 1 : 1 - Math.exp(-dt * 1.5));
  // 討摸摸: the camera comes in close for a while
  if (focusT > 0) focusT -= dt;
  let want = focusT > 0 ? 0.42 : Math.min(zoom * driveMul, Math.max(5.5, maxZ));
  // Under a viaduct (James 2026-12-06「走平面到高架下方時 視野距離自動拉近到高架下方以最遠狀態能
  // 顯現玩家的角色為主 離開高架時自動拉回原先的視野距離」): when a deck is between the cat and where
  // the camera would be, the camera comes in to the furthest place that still sees the cat, just
  // under the deck; the distance the player chose (zoom) is not touched, so it goes back by itself
  // once the deck is out of the way. Both ways gently (deckT keeps the slow pace a moment after).
  let deckNow = false;
  if (!indoors && !home.editing && focusT <= 0 && fppT < 1) {
    const cp = Math.cos(view.pitchShown);
    rayD.set(Math.sin(view.yawShown) * cp, Math.sin(view.pitchShown), Math.cos(view.yawShown) * cp);
    rayO.copy(pivotSet && !snap ? pivot : player.pos);
    rayO.y += 1;
    const room = city.sightRoom(rayO, rayD, CAM_DIST * want);
    if (room < Infinity) { want = Math.min(want, Math.max(DECK_ZOOM_MIN, (room - 1.6) / CAM_DIST)); deckT = 1.2; deckNow = true; }
  }
  if (deckT > 0) deckT -= Math.max(0, dt);
  // (a spring that starts and stops gently: on a ramp the car slips in and out under other decks,
  // and a plain ease jumped off at full pace each time; James 2026-12-06「上下匝道需要更滑順」)
  if (snap || !(dt > 0)) { zoomShown = snap ? want : zoomShown; zoomVel = 0; }
  else {
    const w = deckT > 0 ? 3.2 : 8;
    const h = Math.min(dt, 0.1);
    zoomVel += (w * w * (want - zoomShown) - 2 * w * zoomVel) * h;
    zoomShown += zoomVel * h;
    // (never further out than wanted while a deck is in the way)
    if (deckNow && want < zoomShown) { zoomShown = Math.max(want, zoomShown + (want - zoomShown) * (1 - Math.exp(-dt * 3))); zoomVel = Math.min(0, zoomVel); }
  }
  if (view.easing || snap) {
    const kv = snap ? 1 : 1 - Math.exp(-dt * 8);
    view.yawShown += (view.yaw - view.yawShown) * kv;
    view.pitchShown += (view.pitch - view.pitchShown) * kv;
    if (Math.abs(view.yaw - view.yawShown) < 1e-3 && Math.abs(view.pitch - view.pitchShown) < 1e-3) view.easing = false;
  }
  // at home, pulled right back: the whole house in view (see farView)
  farT = inFlat && !home.editing && focusT <= 0 ? Math.max(0, Math.min(1, (zoomShown - FAR_FROM) / (maxZ - FAR_FROM))) : 0;
  if (farT > 0) { farView(); wasFar = true; } else if (wasFar) { wasFar = false; if (Math.abs(view.pitchShown - view.pitch) > 1e-3) view.easing = true; } // (back in: the last of the raised tilt eases away)
  const dist = CAM_DIST * zoomShown;
  offset.set(
    Math.sin(view.yawShown) * Math.cos(view.pitchShown) * dist,
    Math.sin(view.pitchShown) * dist,
    Math.cos(view.yawShown) * Math.cos(view.pitchShown) * dist,
  );
  const ls = R ? Math.max(-6, Math.min(12, R.speed * 0.3)) : 0;
  const lh = R ? R.heading : 0;
  lead.lerp(seatTmp.set(Math.sin(lh) * ls, 0, Math.cos(lh) * ls), snap ? 1 : 1 - Math.exp(-dt * 2));
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  if (home.editing) {
    // 布置: overhead view of the room
    home.cameraFor(camTarget, editLookTarget, snap ? 0 : dt);
    camera.position.lerp(camTarget, k);
    camFree = 0;
    editLook.lerp(editLookTarget, k);
    camera.lookAt(editLook);
  } else {
    // the pivot follows the cat smoothly; the camera sits on the orbit around it exactly
    camTarget.copy(player.pos).add(lead);
    if (farT > 0) { const B = home.bounds(); camTarget.lerp(seatTmp.set(HOME.x + (B.x0 + B.x1) / 2, 0, HOME.z + (B.z0 + B.z1) / 2 + 0.4), farT * farT); }
    if (snap || !pivotSet) { pivot.copy(camTarget); pivotSet = true; } else pivot.lerp(camTarget, k);
    if (indoors) {
      // stay on this side of the walls: shorten the arm to just before the first wall in the way
      rayO.copy(pivot);
      rayO.y += 1.6;
      rayD.copy(pivot).add(offset).sub(rayO);
      const len = rayD.length() || 1;
      rayD.divideScalar(len);
      // (never a fixed minimum here: with the cat's back against a wall, "at least 2.2 away" put
      // the camera inside the wall or outside the house, James 2026-12-04)
      const room = Math.max(0.25, roomAlong(rayO, rayD, len, rayO.y + rayD.y * len) - 0.6);
      // in at once (never through a wall), back out gently
      wallRoom = snap || room < wallRoom ? room : wallRoom + (room - wallRoom) * (1 - Math.exp(-dt * 3));
      if (wallRoom < len - 1e-3) {
        camTarget.copy(rayO).addScaledVector(rayD, wallRoom);
        // too close to see the cat: stay on this side of the wall and rise straight up along it
        // instead, looking down over the cat's shoulder
        const flat = Math.hypot(rayD.x, rayD.z) * wallRoom;
        // (only when it is really tight, under 2.2: up to that the camera just comes closer along
        // its own line, as it always did, so zooming in near a wall does not tip the view over)
        const N = Math.min(2.2, len);
        if (wallRoom < N) { const far = N + (N - wallRoom) * 1.6; camTarget.y = Math.max(camTarget.y, rayO.y + Math.sqrt(Math.max(0, far * far - flat * flat))); }
      } else camTarget.copy(pivot).add(offset);
      if (camTarget.y < 0.9) camTarget.y = 0.9;
    } else {
      wallRoom = Infinity;
      camTarget.copy(pivot).add(offset);
    }
    // coming back from the 布置 overhead view: glide down once, then stay locked to the orbit
    camFree = snap ? 1 : Math.min(1, camFree + dt * 1.2);
    if (camFree < 1) camera.position.lerp(camTarget, k);
    else camera.position.copy(camTarget);
    // look a little ahead of the cat, in the direction the camera faces
    look.copy(pivot);
    look.y += LOOK_OFFSET.y;
    // (pulled in against a wall: look at the cat itself, or it slides off the bottom of the screen)
    const ahead = (indoors && wallRoom < 6 ? 3 * Math.max(0.1, wallRoom / 6) : 3) * (1 - farT);
    look.x -= Math.sin(view.yawShown) * ahead;
    look.z -= Math.cos(view.yawShown) * ahead;
    if (camFree < 1) editLook.lerp(look, k);
    else editLook.copy(look);
    camera.lookAt(editLook);
    // in class (James 2026-12-05): pull right back so every student is in view; eased in and out
    classCamT += ((classroom.busy ? 1 : 0) - classCamT) * (snap ? 1 : 1 - Math.exp(-dt * 2.2));
    if (classCamT > 0.001) {
      if (classroom.busy) { view.yaw = 0; view.easing = true; } // the stick's "up" is towards the board
      classroom.overview(camera.aspect, camera.fov, classCam);
      const e = classCamT * classCamT * (3 - 2 * classCamT);
      camera.position.lerp(classCam.pos, e);
      classCam.look.lerp(editLook, 1 - e);
      camera.lookAt(classCam.look);
    }
    if (fppT > 0) fppBlend(dt, snap);
  }
  const fov = 40 + 12 * fppEase(); // (close behind the cat a wider lens shows more of the street)
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const sc = sun.shadow.camera;
  let ext = Math.max(Math.min(24 * zoomShown, 90), 50 * classCamT); // (the whole classroom in class)
  // 三合院擴建 (James 2026-12-06): the box is 24 either side of the cat, made for the 28 × 20 room.
  // In an enlarged layout it is set on the middle of the room and reaches every wall, wherever the
  // cat stands (also in 布置, looking down on all of it).
  const bigRoom = save.data.house?.size && world.isFlat(player.pos) ? home.bounds() : null;
  if (bigRoom) ext = Math.max(ext, Math.hypot(bigRoom.x1 - bigRoom.x0, bigRoom.z1 - bigRoom.z0, 9) / 2 + 1);
  scene.fog.near = 110 + 40 * zoomShown + 200 * classCamT;
  scene.fog.far = 300 + 70 * zoomShown + 300 * classCamT;
  if (Math.abs(sc.right - ext) > 1) {
    Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, far: 120 + 40 * zoomShown });
    sc.updateProjectionMatrix();
    // (the map's texels grow with the box: the offset has to grow with them, or the viaducts' sides
    // and undersides came out in a fine dotted pattern, shadow acne, the far decks looking broken;
    // James 2026-12-12)
    sun.shadow.normalBias = 0.06 * Math.max(1, ext / 24);
  }
  if (bigRoom) sunAt.set(HOME.x + (bigRoom.x0 + bigRoom.x1) / 2, 0, HOME.z + (bigRoom.z0 + bigRoom.z1) / 2); else sunAt.copy(player.pos).add(lead);
  sun.position.copy(sunAt).add(new THREE.Vector3(-8, 20, 10).multiplyScalar(Math.max(1.5, zoomShown)));
  sun.target.position.copy(sunAt);
}
// ---- FPP: where the eyes are, and the move between the two views ----
// 走路: the cat's own eyes, a little ahead of its face; the view turns with a drag, the stick
//   walks forward / back and turns (left / right), so one thumb is enough.
// 騎車: the rider's eyes above the seat, the handlebars and mirrors in view below, leaning with
//   the scooter into the turns.
// 開車: the driver's eyes on the driver's side, the dash, the wheel and the pillars in view.
// On both vehicles the view stays pointing down the road; a drag looks round and it swings back.
const fppEye = new THREE.Vector3();
const fppDir = new THREE.Vector3();
const fppP3 = new THREE.Vector3();
const fppQ3 = new THREE.Quaternion();
const fppQ1 = new THREE.Quaternion();
const fppEase = () => fppT * fppT * (3 - 2 * fppT);
// FPP (James 2026-12-05, corrected the same night): not through the cat's eyes; a third person camera
// fixed behind the cat's back, low and close, the way Stray follows its cat. up: the height of the point
// it turns round (above the feet, or the vehicle's floor), dist: how far behind, tilt: how far above
// level it looks down from, ahead: how far in front of the cat it aims.
const FPP_CHASE = {
  walk: { up: 1.5, dist: 5.4, tilt: 0.3, ahead: 2.4 },
  moto: { up: 2.3, dist: 8, tilt: 0.3, ahead: 3.5 },
  car: { up: 3.3, dist: 13.5, tilt: 0.34, ahead: 5.5 },
};
const fppC = { ...FPP_CHASE.walk }; // (eased, so getting on and off is a pull back, not a jump)
function fppBlend(dt, snap) {
  const R = ride;
  const want = R === moto ? FPP_CHASE.moto : R ? FPP_CHASE.car : FPP_CHASE.walk;
  const k = snap ? 1 : 1 - Math.exp(-Math.max(0, dt) * 4);
  for (const key in fppC) fppC[key] += (want[key] - fppC[key]) * k;
  const h = view.yawShown + Math.PI + (R ? fppYawOff : 0); // the way the cat (the vehicle) faces
  if (R) fppEye.copy(R.object.position); else fppEye.copy(player.pos);
  fppEye.y += fppC.up;
  const tilt = Math.max(0.03, Math.min(1.15, fppC.tilt - fppPitch));
  // (a phone held upright: further back and aimed lower, so the cat sits above the stick and the buttons)
  const tall = camera.aspect < 1;
  const D = fppC.dist * fppZ * (tall ? 1.3 : 1);
  fppDir.set(fppEye.x + Math.sin(h) * fppC.ahead, fppEye.y - (tall ? fppC.up * 0.75 : 0), fppEye.z + Math.cos(h) * fppC.ahead);
  fppEye.x -= Math.sin(h) * Math.cos(tilt) * D;
  fppEye.z -= Math.cos(h) * Math.cos(tilt) * D;
  fppEye.y = Math.max(0.6, fppEye.y + Math.sin(tilt) * D);
  const e = fppEase();
  fppP3.copy(camera.position);
  fppQ3.copy(camera.quaternion);
  camera.position.copy(fppEye);
  camera.lookAt(fppDir);
  const roll = R === moto ? -(R.tilt?.()[1] || 0) * 0.3 : 0; // (leans a little with the scooter)
  if (roll) camera.rotateZ(roll);
  fppQ1.copy(camera.quaternion);
  camera.position.lerpVectors(fppP3, fppEye, e);
  camera.quaternion.slerpQuaternions(fppQ3, fppQ1, e);
}
const FPP_Z = [0.75, 2.4];
function setZoom(z) {
  if (!Number.isFinite(z)) return;
  if (fppActive()) { fppZ = Math.min(FPP_Z[1], Math.max(FPP_Z[0], fppZ * (z / zoom))); return; } // (behind the cat: nearer / further back)
  zoom = Math.min(Math.max(ZOOM_MAX, flatFit.z), Math.max(camIndoors ? ZOOM_MIN_IN : ZOOM_MIN, z));
}
// ---- 視野 (James 2026-12-05): one button; the zoom on a slider, and the FPP box ----
const viewPop = $('view-pop');
const viewZoom = $('view-zoom');
const viewFpp = $('view-fpp');
let zoomMaxNow = ZOOM_MAX;
const zoomMinNow = () => (camIndoors ? ZOOM_MIN_IN : ZOOM_MIN);
let sliding = false;
// (even steps of the slider are even steps of "how much bigger", so the near end is not cramped)
const zoomToSlider = (z) => { const a = zoomMinNow(); const b = Math.max(a * 1.01, zoomMaxNow); return Math.round((Math.log(Math.max(a, Math.min(b, z)) / a) / Math.log(b / a)) * 100); };
const sliderToZoom = (v) => { const a = zoomMinNow(); const b = Math.max(a * 1.01, zoomMaxNow); return a * (b / a) ** (v / 100); };
function syncViewPop() {
  if (!viewPop.classList.contains('show')) return;
  if (!sliding) viewZoom.value = fppActive() ? Math.round((Math.log(fppZ / FPP_Z[0]) / Math.log(FPP_Z[1] / FPP_Z[0])) * 100) : zoomToSlider(zoom);
}
function openViewPop(on) {
  viewPop._pop?.cancel();
  if (on) {
    viewPop.classList.add('show');
    syncViewPop();
    viewPop._pop = viewPop.animate([{ opacity: 0, transform: 'translateY(-6px) scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
  } else if (viewPop.classList.contains('show')) {
    viewPop._pop = viewPop.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px) scale(0.95)' }], { duration: 200, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
    viewPop._pop.onfinish = () => viewPop.classList.remove('show');
  }
}
$('btn-view').onclick = () => openViewPop(!viewPop.classList.contains('show'));
document.addEventListener('pointerdown', (e) => { if (viewPop.classList.contains('show') && !viewPop.contains(e.target) && e.target !== $('btn-view')) openViewPop(false); }, true);
viewZoom.addEventListener('pointerdown', () => { sliding = true; });
// 介面大小 (James 2026-12-06): the slider multiplies the automatic size; the label shows the result
{
  const uiSize = $('ui-size');
  const uiSizeV = $('ui-size-v');
  const showUi = () => { uiSizeV.textContent = `${Math.round(uiZ() * 100)}%`; };
  uiSize.value = String(Math.round(manualScale() * 100));
  uiSize.oninput = () => { setUiManual(Number(uiSize.value) / 100); showUi(); };
  addEventListener('resize', showUi);
  showUi();
}
addEventListener('pointerup', () => { sliding = false; });
viewZoom.oninput = () => { const v = Number(viewZoom.value); if (fppActive()) fppZ = FPP_Z[0] * (FPP_Z[1] / FPP_Z[0]) ** (v / 100); else setZoom(sliderToZoom(v)); };
fppOn = !!save.data.settings?.fpp;
viewFpp.checked = fppOn;
viewFpp.onchange = () => {
  fppOn = viewFpp.checked;
  save.update({ settings: { ...(save.data.settings || {}), fpp: fppOn } });
  if (fppOn && world.isIndoors(player.pos)) thoughts.say('到室外鏡頭就會貼到我背後。');
  syncViewPop();
};

// walls of the flat that stand between the camera and the cat
// walls (flat, mall) that stand between the camera and the cat, from any direction
function updateFlatOccluders() {
  const ax = player.pos.x;
  const az = player.pos.z;
  const bx = camera.position.x;
  const bz = camera.position.z;
  const L = Math.hypot(bx - ax, bz - az) || 1;
  for (const c of world.colliders) {
    if (!c.occluder || !c.mesh) continue;
    let between = false;
    for (let t = 1.2; t < L; t += 1.5) {
      const x = ax + ((bx - ax) * t) / L;
      const z = az + ((bz - az) * t) / L;
      if (x > c.min.x - 1.5 && x < c.max.x + 1.5 && z > c.min.z - 1.5 && z < c.max.z + 1.5) { between = true; break; }
    }
    c.mesh.visible = !between;
  }
}

// 布置／施工 (James 2026-12-04): every corner of the house has to be visible from above. All the
// walls turn see-through, and the outside walls on the camera's side are taken away altogether;
// with the ⟳ button (a quarter turn at a time) any wall can be put at the back, where it is solid
// to look at and easy to hang things on.
let ghostOn = false;
function ghostWalls(on) {
  const mat = world.flat.wallMat;
  if (on !== ghostOn) {
    ghostOn = on;
    mat.transparent = on;
    mat.opacity = on ? 0.4 : 1;
    mat.depthWrite = !on;
    mat.needsUpdate = true;
    if (!on) return;
  }
  if (!on) return;
  openFront(home.editCam.yaw, true);
}
// the outside walls of the house on the side the camera looks from: out of the way
function openFront(yaw, showRest = false) {
  const sx = Math.sin(yaw);
  const sz = Math.cos(yaw);
  const B = home.bounds();
  const cx = (B.x0 + B.x1) / 2;
  const cz = (B.z0 + B.z1) / 2;
  for (const c of world.colliders) {
    if (!c.occluder || !c.mesh) continue;
    const x = (c.min.x + c.max.x) / 2 - HOME.x;
    const z = (c.min.z + c.max.z) / 2 - HOME.z;
    if (x < B.x0 - 20 || x > B.x1 + 20 || z < B.z0 - 20 || z > B.z1 + 20) continue;
    const outer = x < B.x0 + 1 || x > B.x1 - 1 || z < B.z0 + 1 || z > B.z1 - 1;
    if (outer && (x - cx) * sx + (z - cz) * sz >= 2) c.mesh.visible = false;
    else if (showRest) c.mesh.visible = true;
  }
}

// ---- interactions & zones ------------------------------------------------------
const actBtn = $('btn-act');
const runBtn = $('btn-run');
const staminaEl = $('stamina');
const staminaFill = $('stamina-fill');
let current = null;
function nearestInteractable() {
  if (player.isDriving()) {
    if (Math.abs(ride.speed) >= 1.5) return null;
    const pump = fuel.pumpItem(ride);
    if (pump) return pump;
    const ramp = basement.rampItem(ride);
    if (ramp) return ramp;
    return workExit && workExit.test(ride.object.position) ? workExit : exitItem;
  }
  if (home.editing) return null;
  if (renoRef?.closing) return null; // 三合院擴建: nothing to press in the seconds between paying the crew and standing outside
  if (player.isBusy() || !player.isGrounded()) return null;
  let best = null;
  let bestD = Infinity;
  for (const it of world.interactables) {
    if (it.enabled && !it.enabled()) continue;
    // (三合院二樓, James 2026-12-06 三合院擴建: on the stairs and on the floor kept clear in front of them the
    // stairs are what is pressed, whatever furniture stands beside them. Only upstairs.js gives a `first`.)
    if (it.first && it.first(player.pos)) return it;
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
let zoneScan = 0;
function checkZones(dt) {
  zoneDelay -= dt;
  zoneScan -= dt;
  if (zoneDelay > 0 || zoneScan > 0) return;
  zoneScan = 0.25;
  const { x, z } = player.pos;
  for (const zn of zones) {
    if (zn.seen) continue;
    if (x < zn.x0 || x > zn.x1 || z < zn.z0 || z > zn.z1) continue;
    if (zn.poly && !pointInPoly(x, z, zn.poly)) continue;
    zn.seen = true;
    thoughts.say(zn.line);
    zoneDelay = 3;
    persist('quiet');
    break;
  }
}

// ---- minimap ---------------------------------------------------------------------
const minimap = createMinimap($('minimap'), city, world);
minimap.onPick((d) => goByMap(d)); // tap the big map to go somewhere
// 我的最愛 on the map (James 2026-12-04)
minimap.setFavs({
  list: () => save.data.favs || [],
  add: (p) => { const f = save.data.favs || []; if (!f.some((q) => q.name === p.name)) f.push(p); save.update({ favs: f }); },
  remove: (name) => save.update({ favs: (save.data.favs || []).filter((q) => q.name !== name) }),
});
// fuel and the two gas stations (James 2026-12-04)
const fuel = createFuel(scene, { onFill: () => sfx.pump(), city, save, game, garage: { current: (kind) => save.data.garage[kind].use }, thoughts, dom: { gauge: $('fuel'), fill: $('fuel-fill'), text: $('fuel-text') } });
extraPlaces.push(...fuel.places());
// food stalls and the parks (James 2026-12-04)
const stalls = createStalls(scene, { city, world });
extraPlaces.push(...stalls.places());
// ---- 慢慢衛浴設備行 (James 2026-12-05, bathshop.js) ----
extraPlaces.push(...createBathShop(scene, { city, world }).places());
// ---- 慢慢手作工坊 (James 2026-12-06, craft.js): afternoon classes in a real shop near home ----
const craft = createCraft(scene, { city, world, save, clock, thoughts, needs, give: (g) => giveGift(g), onChange: () => hud() });
extraPlaces.push(...craft.places());
// ---- 福德宮 (James 2026-12-06, temple.js): 添香油錢・求籤 in every district ----
const temple = createTemple(scene, { city, world, save, clock, needs, thoughts, onChange: () => hud() });
extraPlaces.push(...temple.places());
// ---- 午後休憩 (James 2026-12-06): the menu tile for the things that make the afternoon pass (it took
// the 像素 tile's place). Each row says when it is on and where; picking one sends 小咪 there
// (「選定後將會前往目的地」: walk when close, drive on autopilot when far, via goToLot). New
// time-passing activities get a row here.
const aftEl = document.createElement('div');
aftEl.className = 'craft aft';
document.body.appendChild(aftEl);
function openAfternoon() {
  $('menu').classList.remove('show');
  const hm = clock.dayMin;
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const p = player.pos;
  const ex = save.data.explore || {};
  // the nearest street friend out in the open (its patch, if it's off somewhere)
  const friend = explore.cats.filter((c) => ex.cats?.[c.def.id]?.friend && c.m?.group.visible !== false).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
    || explore.cats.filter((c) => ex.cats?.[c.def.id]?.friend).sort((a, b) => Math.hypot(a.hx - p.x, a.hz - p.z) - Math.hypot(b.hx - p.x, b.hz - p.z))[0]
    // (any street animal can nap now, friend or not: James 2026-12-06)
    || explore.cats.filter((c) => c.m?.group.visible).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  const shop = craft.places().slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  const cs = save.data.craft || {};
  const kilnReady = (cs.kiln || []).filter((k) => clock.day >= k.ready).length;
  const left = 2 - (cs.day === clock.day ? cs.done || 0 : 0);
  const napOn = hm >= 720 && hm < 900;
  const craftOn = hm >= 720 && hm < 1080;
  const rows = [
    { k: 'nap', icon: '💤', name: '陪街貓街犬睡午覺', when: '12:00～15:00', on: napOn,
      sub: friend ? `${ex.cats?.[friend.def.id]?.friend ? '最近的朋友' : '最近的街貓街犬'}：${friend.def.name}。走到牠旁邊點牠，選「一起午睡」，可以睡 1、2 小時或睡到 18:00。` : '附近沒有街貓街犬，到街上走走看。',
      more: `午睡圖鑑 ${(ex.naps || []).length}/11`, ok: !!friend,
      go: () => friend && goToLot({ name: friend.def.name, x: friend.x, z: friend.z }) },
    { k: 'craft', icon: '🏺', name: '慢慢手作工坊', when: '12:00～18:00', on: craftOn,
      sub: '陶藝杯、羊毛氈小貓、香氛蠟燭、押花相框。每堂 1 小時，材料費 20 條，隔天回來領作品。',
      more: kilnReady ? `🎁 有 ${kilnReady} 件作品可以領` : `今天還能上 ${Math.max(0, left)} 堂${(cs.kiln || []).length ? `・窯裡 ${(cs.kiln || []).length} 件` : ''}`, ok: !!shop,
      go: () => shop && goToLot({ name: '慢慢手作工坊', x: shop.x, z: shop.z }) },
  ];
  aftEl.innerHTML = `<div class="card"><h3><span>☕ 午後休憩</span><button class="chip" data-x>關閉</button></h3>
    <div class="sub">現在 ${hhmm(Math.floor(hm))}。中午到傍晚可以做的事，選一個就會帶你過去。</div>
    ${rows.map((r) => `<button class="aft-row${r.on ? '' : ' off'}" data-k="${r.k}" ${r.ok ? '' : 'disabled'}><span class="ai">${r.icon}</span><span class="at"><b>${r.name}</b><small class="aw">${r.when}${r.on ? '・現在開放' : '・現在不是時間，可以先過去'}</small><small>${r.sub}</small><small class="am">${r.more}</small></span><span class="ag">前往 ›</span></button>`).join('')}
    <div class="sub" style="text-align:center;margin-top:8px">之後會有更多讓時間過得快一點的活動。</div></div>`;
  aftEl.querySelector('[data-x]').onclick = () => aftEl.classList.remove('show');
  aftEl.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { aftEl.classList.remove('show'); rows.find((r) => r.k === b.dataset.k)?.go(); }; });
  aftEl.classList.add('show');
}
$('btn-afternoon').onclick = () => openAfternoon();
// ---- 慢慢旅社 (James 2026-12-06 三合院擴建, hotel.js): the inn behind the 三合院. Made before 探索 so
// its solids are in the way when street cats, parcels and secret places look for free ground ----
const hotel = createHotel(scene, { city, world, clock });
extraPlaces.push(...hotel.places());
// (hotel-stay.js: the 老闆娘, a night's stay while the 三合院 is being enlarged, the free sofa, the bowl and the tray)
const hotelStay = createHotelStay({
  hotel, world, save, clock, game, player, cat, needs, bubbles,
  dom: { panel: $('basement-pick') },
  fade: (mid) => { if (fading) return false; fade(mid); return true; },
  land: (p) => { player.teleport(p.pos, p.heading); placeCamera(0, true); persist(true); },
  look: (z, yaw) => { zoom = z; view.yaw = view.yawShown + Math.atan2(Math.sin(yaw - view.yawShown), Math.cos(yaw - view.yawShown)); view.easing = true; }, // (turns the short way round)
});
needs.setOutMult(() => hotelStay.restMult());
const parks = createParks(scene, { city, world, home: world.carSpot.pos });
// 探索 (James 2026-12-05): secret places, street cats, each day's little happenings
const explore = createExplore(scene, { city, world, save, clock, game, player, needs, bubbles, thoughts, sfx, home: world.carSpot.pos, give: (g) => giveGift(g) });
// 河堤釣魚 (James 2026-12-05): on the three riverbank decks
const fishing = createFishing({ explore, world, save, clock, game, player, needs, thoughts, sfx });
fishing.setIcons(iconByName);

// ---- real estate (James 2026-12-04) ----
const realty = createRealty(scene, { city, world, save, game, home, build, player, thoughts });
realtyRef = realty;
// mailboxes at the doors of the houses the cat buys
for (const p of realty.props) {
  const box = mailboxAt(p.door.x + Math.cos(p.group.rotation.y) * 4, p.door.z - Math.sin(p.group.rotation.y) * 4, p.group.rotation.y);
  const it = world.interactables.at(-1);
  it.enabled = () => realty.owned(p.id);
  box.visible = realty.owned(p.id);
  const was = realty.buy;
  realty.buy = (id) => { const ok = was(id); if (ok && id === p.id) box.visible = true; return ok; };
}
shop.setRealty(realty);
// 共享世界 (James 2026-12-06「別人買過的房子應該也要同步」): a house or piece of land belongs to whoever
// bought it first in the shared world (a claim like a district's, worlds/{wid}/claims/house_<id>, so
// no rule change). The other player's are shown as theirs and are not for sale here. Houses bought
// before this are claimed the next time the world loads (the first to load gets a house both own)
const houseKey = (id) => `house_${id}`;
realty.setTaken((id) => (shared.active && shared.foreign(houseKey(id)) ? shared.nameOfUid(shared.owner(houseKey(id))) : null));
const houseTried = new Set();
syncHouses = () => {
  if (!realtyRef) return;
  realtyRef.syncTaken();
  if (!shared.active || !shared.signedIn) return;
  for (const id of Object.keys(save.data.realty?.owned || {})) {
    const k = houseKey(id);
    if (shared.owner(k) || houseTried.has(k)) continue;
    houseTried.add(k);
    shared.claim(k);
  }
};
{
  const was = realty.buy;
  realty.buy = (id) => { if (realty.takenBy(id)) return false; const ok = was(id); if (ok) syncHouses(); return ok; };
}
syncHouses();
atFamilyHome = () => realty.base === realty.family || (realty.active === 'basement' && realty.family === 'home');
const elevator = world.interactables.find((i) => i.name === 'elevatorDown');
// 三合院二樓 (James 2026-12-06 三合院擴建): the family lives downstairs and is not drawn in the three rooms
// upstairs, but several of their lines only ask "is the cat indoors?" (高市長's 「借過一下～」 and 「我回來了～」,
// the thank-yous…), so a bubble would hang in the empty room right above them. Up there nothing of theirs
// is shown. Everywhere else, and in a house without a second floor, every bubble shows as before.
const familySays = new Set([lala.item, lala.speaker, gao.item, gao.speaker]);
{
  const show = bubbles.show;
  bubbles.show = (owner, text, height, seconds) => { if (familySays.has(owner) && upstairsRef?.isUp(realty.active)) return; show(owner, text, height, seconds); };
}
function onHouse() {
  const here = realty.active === realty.family;
  lala.setPresent(here);
  gao.setPresent(here);
  if (upstairsRef?.isUp(realty.active)) for (const who of familySays) bubbles.drop(who); // (a line said on the way up does not follow the cat. James 2026-12-06 三合院擴建)
  // (a wing room upstairs goes back to 正身二樓, not to the room below it. James 2026-12-06 三合院擴建)
  if (elevator) elevator.label = upstairsRef?.backLabel() || (realty.room ? expandRef?.backLabel() || '回屋裡' : realty.active === 'home' ? '出門到埕' : `出門（${realty.nameOf(realty.active)}）`);
  basementRef?.drawStairs();
  upstairsRef?.redraw();
  expandRef?.redraw();
}
let basementRef = null;
let expandRef = null;
let upstairsRef = null; // 三合院二樓 (James 2026-12-06 三合院擴建, upstairs.js), made after the crews further down
let moneyRef = null; // { stocks, landlord }, made further down
let civicRef = null; // 城市建設 (civic.js), made further down
let visitorsRef = null;
let stitchRef = null;
let mrtRef = null;
let shelterRef = null; // 動物之家 (shelter.js)
// (正身二樓, like the basement room, has no way out by the house door: the stairs are. James 2026-12-06 三合院擴建)
if (elevator) elevator.enabled = () => realty.active !== 'basement' && realty.active !== 'home:up';
realty.hooks.onSwitch = onHouse;
onHouse();
// in a home the family doesn't live in: ask them to move here
world.interactables.push({
  // (James 2026-12-06 三合院擴建: a flight up to the second floor at the spot right of the door
  // stands over (4, -8.6); only then is this on the other side of the door)
  name: 'moveFamily', get x() { const b = save.data.house?.stairs?.[0]; return HOME.x + (b && b[0] < 4 && b[1] > 4 && b[2] < -8.6 && b[3] > -8.6 ? -4 : 4); }, z: -8.6, y: 0, r: 2.6,
  get label() { return `請拉拉和高市長搬來${realty.nameOf(realty.active)}住`; },
  enabled: () => world.isFlat(player.pos) && realty.active !== realty.family && realty.active !== 'basement' && !realty.room,
  run: () => { if (!realty.moveFamily(realty.active)) { thoughts.say(realty.active === 'home' && renoRef?.closed() ? '等三合院完工再搬。' : '這間房子出租中，要先到慢慢房屋收回來，家人才能搬進來。'); return; } thoughts.say(home.has('bigBed') ? '拉拉和高市長搬過來了！' : '拉拉和高市長搬過來了！……這個家還沒有床，要擺一張雙人床（倉庫，或大遠百 1F 家具館）。'); setTimeout(() => phone.receive('lala', pick2(['新家好漂亮！謝謝小咪❤️', '搬家完成～我們的新家！', '市長說他要睡靠窗那邊😂'])), 2500); },
});
const pick2 = (a) => a[Math.floor(Math.random() * a.length)];
// where the vehicles park
realty.parkHooks.onPark = (id, spot) => {
  const d = destinations.find((x) => x.id === 'home');
  if (d) { d.x = spot.car.pos.x; d.z = spot.car.pos.z; d.name = id === 'home' ? '家' : `家（${realty.nameOf(id)}）`; d.desc = '車停在家門口'; }
  // the garage is underground: the autopilot drives to the top of the ramp
  // (James 2026-12-06 三合院擴建: beside the enlarged house the ramp is too tight to steer into, so
  // the autopilot stops on the apron in front of it, basement.rampGate, and the fade down is offered there)
  const top = basementRef?.rampGate || basementRef?.rampTop;
  if (d && id === 'garage' && top) { d.x = top.x; d.z = top.z; d.desc = '開到地下停車場的車道口'; }
};
// ---- the basement (James 2026-12-04): a crew digs a room or a garage under the 三合院 ----
const basement = createBasement(scene, { world, city, save, game, thoughts, realty, home, build, player, clock, dom: { panel: $('basement-pick') } });
basementRef = basement;
// ---- rooms added to a house (James 2026-12-04): the 護龍 wings, paid for in 小魚乾 ----
const expansion = createExpand(scene, { world, save, game, thoughts, realty, home, build, player, clock, dom: { panel: $('basement-pick') }, album: () => album, mail });
expandRef = expansion;
// ---- 三合院整體擴建 (James 2026-12-06 三合院擴建, reno.js): the job on the whole house: the crew's
// card, the days the house is closed, the ribbon, 「看看新家」 and what she sees after the reload.
// After the two crews (its card heads both their quotes, and they ask it whether it is busy) and
// before landlord.js wraps the house door ----
const reno = createReno(scene, {
  world, save, clock, game, thoughts, phone, mail, audit, realty, home, build, player, expand: expansion, basement, trips, hotel, car, moto, lala, gao,
  wishes: () => wishesRef, landlord: () => landlord, bento: () => bento, // (made further down; asked only when the player does something)
  upstairs: () => upstairsRef, // (the stair picker's outlines on the 正身's floor)
  isFamilyHome: () => world.isFlat(player.pos) && atFamilyHome(),
  dom: { panel: $('basement-pick') },
  setEditing,
  fade: (mid) => { if (fading) return false; fade(mid); return true; },
  fading: () => !!fading,
  land: (p) => { player.teleport(p.pos, p.heading); placeCamera(0, true); persist(true); },
  look: (z, yaw) => { zoom = z; zoomShown = z; zoomVel = 0; view.yaw = yaw; view.yawShown = yaw; view.easing = false; },
  // 「帶我去慢慢旅社」: the walk the map would lead, to the inn's own place on it
  goHotel: () => { const d = hotel.places()[0]; if (d) goByMap({ ...d, inn: true }); },
  addColliders: (list) => city.addColliders(list),
  report: (e) => reporter.error(e, 'sanheyuan'),
});
renoRef = reno;
expansion.setReno(reno);
basement.setReno(reno);
// ---- 三合院二樓 (James 2026-12-06 三合院擴建, upstairs.js): the flight in the 正身, the stairwell and
// the two doorways upstairs, the travel between them. Keyed on the houses in the save, so a save
// without a second floor makes nothing. Before the onHouse() below, which draws it ----
const upstairs = createUpstairs(scene, {
  world, city, save, realty, home, build, player, thoughts, camera,
  reno: () => renoRef,
  fade: (mid, end) => { if (fading) return false; fade(mid, end); return true; },
  land: (p) => { player.teleport(p.pos, p.heading); placeCamera(0, true); persist(true); },
  heading: () => cat.object.rotation.y, // (which way she faces: the stairs take the button in front of the first step only when she faces them)
});
upstairsRef = upstairs;
// (a reload inside a room: the usual indoor spot is behind the back wall of the smaller rooms, and
// the way out was labelled before the rooms were known. In 正身二樓 she starts on the landing.)
if (realty.room && world.isFlat(player.pos)) { const p = upstairs.bootSpot() || world.places.flat; player.teleport(p.pos, p.heading); }
onHouse();
if (elevator) { const out = elevator.run; elevator.run = (g) => (upstairs.isUp(realty.active) ? upstairs.leave() : realty.room ? expansion.leave() : out(g)); }
{
  // 布置 → 施工 → 擴建: the same offer without walking up to the wall
  const b = document.createElement('button');
  b.className = 'chip';
  b.textContent = '擴建';
  b.onclick = () => expansion.openQuote();
  $('build-tools').appendChild(b);
}
realty.applyPark();
function renderParkPick() {
  const box = $('park-pick');
  box.innerHTML = '<p>車子和機車停在哪一個家門口？</p>' + [...realty.ownedList(), ...(basement.state.garage ? ['garage'] : [])].filter((id) => realty.built(id)).map((id) => `<button class="chip ${realty.park === id ? 'buy' : ''}" data-id="${id}">${realty.nameOf(id)}${realty.family === id ? '（家人住這）' : ''}</button>`).join('');
  box.querySelectorAll('button').forEach((b) => { b.onclick = () => { realty.setPark(b.dataset.id); renderParkPick(); thoughts.say(`之後車子都停在${realty.nameOf(b.dataset.id)}門口。`); }; });
}
$('btn-park').onclick = () => { const box = $('park-pick'); const on = !box.classList.contains('show') || box._folding; if (on) renderParkPick(); menuFold(box, on); };
// the map's names: only places with something to do
{
  const at = (n) => world.interactables.find((i) => i.name === n);
  const fixed = [
    ['家（三合院）', world.carSpot.pos, 'home', true],
    ['巷口居家雜貨', at('shop')], ['巷口五金行', at('hardware')], ['慢慢機車行', at('motoShop')], ['汽車展示中心', at('carShop')],
    ['阿嬤蔬果行', at('vegShop')], ['花花植栽店', at('plantShop')],
  ].filter(([, p]) => p).map(([name, p, kind = 'shop', major = false]) => ({ name, x: p.x, z: p.z, kind, major }));
  for (const d of destinations) if (d.id === 'mall') fixed.push({ name: '大遠百', x: d.x, z: d.z, kind: 'shop', major: true });
  fixed.push({ name: '東吳大學 愛徒樓（上班）', x: city.campus.door.x, z: city.campus.door.z, kind: 'work', major: true });
  minimap.setPlaces(() => [...fixed, ...farm.packetParks(), ...(extraPlaces || []), ...(realtyRef ? realtyRef.places() : []), ...(renoRef ? renoRef.places() : []), ...explore.places(), ...(civicRef ? civicRef.places() : []), ...(stitchRef ? stitchRef.places() : [])]);
  // 釣魚點 on the big map (James 2026-12-06): found riverbank spots + the decks the player built
  minimap.setFishSpots(() => [...fishing.mapSpots(), ...(civicRef ? civicRef.fishSpots().map((d) => ({ name: fishing.placeName(d.place), x: d.x, z: d.z })) : [])]);
}

// ---- settings ------------------------------------------------------------------
// (James 2026-12-06: the 像素 switch moved from the menu into 視野, a checkbox like FPP)
const pixelBox = $('view-pixel');
if (!q.has('pixel') && typeof save.data.settings?.pixel === 'boolean') settings.pixel = save.data.settings.pixel;
function syncPixel() { pixelBox.checked = !!settings.pixel; }
pixelBox.onchange = () => {
  settings.pixel = pixelBox.checked;
  save.update({ settings: { ...(save.data.settings || {}), pixel: settings.pixel } });
  resize();
  syncPixel();
};
syncPixel();
resize();
placeCamera(0, true);

// ---- loop ----------------------------------------------------------------------
const head = new THREE.Vector3();
const NO_INPUT = { x: 0, y: 0, jump: false, act: false, run: false, zoom: 0 };
// people on the pavement don't walk through cars (traffic, or the cat's car wherever it is)
const vehicleAt = (x, z) => {
  for (const c of env.near(x, z, 1)) {
    if (!(c.type || c.name === 'car') || !c.enabled) continue;
    if (overFootprint(x, z, 0.5, c)) return true;
  }
  if (ride) {
    const p = ride.object.position;
    const dx = x - p.x;
    const dz = z - p.z;
    const f = dx * Math.sin(ride.heading) + dz * Math.cos(ride.heading);
    const r = dx * Math.cos(ride.heading) - dz * Math.sin(ride.heading);
    if (Math.abs(f) < ride.halfL + 0.6 && Math.abs(r) < ride.halfW + 0.6) return true;
  }
  return false;
};
const catState = { x: 0, z: 0, driving: false, indoors: false, obstacles: [], blockedAt: vehicleAt };
const catObs = { x: 0, z: 0, r: 0.8, kind: 'cat' };
const carObs = { x: 0, z: 0, r: 2.4, kind: 'car' };
const motoObs = { x: 0, z: 0, r: 1.0, kind: 'car' };
const timer = new THREE.Timer();
function frame(now) {
  timer.update(now);
  // (never below 0: the first frame's time stamp can be from before the timer was made, after a long
  // start such as the bigger 三合院's, and a negative step throws every eased pose far off. James 2026-12-06 三合院擴建)
  const dt = Math.max(0, Math.min(timer.getDelta(), 1 / 20));
  const t = timer.getElapsed();
  const inp = input.poll();
  // a broken number from a touch never reaches the view or the cat (James 2026-12-05, see healView)
  for (const k of ['x', 'y', 'lookX', 'lookY', 'zoom']) if (!Number.isFinite(inp[k])) inp[k] = 0;
  if (healView()) placeCamera(0, true);
  if (finite(player.pos.x, player.pos.y, player.pos.z)) lastGoodPos.copy(player.pos); else { player.teleport(lastGoodPos.clone()); placeCamera(0, true); }
  // (布置/施工: the wheel, a pinch and + / − zoom the overhead view instead)
  if (inp.zoom) { if (home.editing) home.zoomEdit(inp.zoom, true); else setZoom(zoom + inp.zoom); }
  if (!home.editing && (inp.lookX || inp.lookY)) turnView(inp.lookX, inp.lookY);
  if (inp.resetView) resetView();
  // 布置/施工: the stick or the arrow keys slide the overhead view (screen directions), the cat stays put
  if (home.editing) { home.nudgeEdit(inp.x, inp.y, dt); inp.x = 0; inp.y = 0; inp.jump = false; inp.act = false; }
  // FPP on foot: left / right on the stick turn the view (and the cat with it), up / down walk
  if (fppActive() && !ride && !home.editing && inp.x) { view.yawShown -= inp.x * 2.0 * dt; view.yaw = view.yawShown; view.easing = false; inp.x = 0; }
  toWorld(inp);
  if (fading) { inp.x = 0; inp.y = 0; inp.jump = false; inp.act = false; }

  current = nearestInteractable();
  // walking away from a piece closes its card
  if (buyCard.classList.contains('show') && (!current || current.name !== 'goods')) buyCard.classList.remove('show');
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

  if (ride) {
    if (inp.jump) { sfx.horn(ride === moto ? 'moto' : 'car'); thoughts.say(ride === moto ? '嗶嗶！' : '叭叭！'); player.setMood('meow', 0.8); }
    let drive = inp;
    if (autopilot.active && ride === autopilot.vehicle) {
      // pushing the stick takes the wheel back
      if (Math.hypot(inp.x, inp.y) > 0.35) { autopilot.stop(); thoughts.say('好，換我開。'); }
      else drive = autopilot.update(dt) || inp;
    }
    for (const v of rides) v.streetOnly = autopilot.active && v === autopilot.vehicle ? autopilot.streetOnly : v === summon?.v ? summonPilot.streetOnly : false;
    for (const v of rides) v.update(dt, v === ride ? drive : v === summon?.v ? summonDrive(dt) : NO_INPUT);
    player.update(dt, NO_INPUT);
  } else {
    for (const v of rides) v.streetOnly = v === summon?.v ? summonPilot.streetOnly : false;
    for (const v of rides) v.update(dt, v === summon?.v ? summonDrive(dt) : NO_INPUT);
    if (collect.active) {
      if (Math.hypot(inp.x, inp.y) > 0.35 || home.editing) { collect.stop(`好，先撿到這裡。這趟撿了 ${collect.got} 個。`); input.setRun(false); } else {
        const w = collect.steer(dt, player.pos);
        if (w) { inp.x = w.x; inp.y = w.y; inp.run = w.run && !player.stamina().exhausted; }
      }
    }
    const lf = explore.leadFollow;
    if (lf?.active) {
      // following a street friend to a secret place by itself (explore.js); the stick takes over
      if (Math.hypot(inp.x, inp.y) > 0.35 || home.editing) { lf.stop(); thoughts.say('好，我自己跟上去。'); } else {
        const w = lf.steer(dt, player.pos);
        if (w) { inp.x = w.x; inp.y = w.y; inp.run = w.run && !player.stamina().exhausted; }
      }
    }
    if (classroom.autoActive) {
      // the lecture's 自動模式 (classroom.js): the stick overrides it only while it's held
      if (Math.hypot(inp.x, inp.y) <= 0.35 && !home.editing && !fading) {
        const w = classroom.autoSteer(dt, player.pos);
        if (w) { inp.x = w.x; inp.y = w.y; inp.run = w.run; inp.tireless = w.tireless; }
      }
    }
    if (walkPilot.active) {
      // pushing the stick yourself takes over
      if (Math.hypot(inp.x, inp.y) > 0.35 || home.editing) { walkPilot.stop(); input.setRun(false); thoughts.say('好，我自己走。'); } else {
        const w = walkPilot.update(dt, player.pos);
        if (w) { inp.x = w.x; inp.y = w.y; inp.run = w.run && !player.stamina().exhausted; }
      }
    }
    player.update(dt, inp);
  }
  summonUi(dt);
  updateFade(dt);

  // the world around the cat
  const indoors = world.isIndoors(player.pos);
  catState.x = player.pos.x;
  catState.z = player.pos.z;
  catState.driving = player.isDriving();
  catState.indoors = indoors;
  catObs.x = player.pos.x;
  catObs.z = player.pos.z;
  catObs.y = player.pos.y;
  carObs.x = car.object.position.x;
  carObs.z = car.object.position.z;
  carObs.y = car.object.position.y;
  motoObs.x = moto.object.position.x;
  motoObs.z = moto.object.position.z;
  motoObs.y = moto.object.position.y;
  catState.carX = (ride || car).object.position.x;
  catState.carZ = (ride || car).object.position.z;
  catState.obstacles = indoors || ride ? [carObs, motoObs] : [catObs, carObs, motoObs];
  const focus = indoors ? car.object.position : player.pos;
  catState.x = focus.x;
  catState.z = focus.z;
  // people crossing the street are obstacles for traffic too
  for (const p of people.people) if (p.crossing) catState.obstacles.push({ x: p.x, z: p.z, r: 1, kind: 'ped' });
  // traffic pulls over for the cat's car (or scooter) while it drives itself
  catState.yieldTo = autopilot.active && ride ? { x: ride.object.position.x, y: ride.object.position.y, z: ride.object.position.z, heading: ride.heading } : summon ? { x: summon.v.object.position.x, y: summon.v.object.position.y, z: summon.v.object.position.z, heading: summon.v.heading } : null;
  traffic.update(dt, catState);
  people.update(dt, catState);
  bentoStall?.update(dt); // 便當攤 (bento-stall.js)
  events.update(dt, { driving: player.isDriving(), focus, camera });
  if (!indoors) pickups.update(dt, catState);
  // a street friend out on a walk rides along: pillion on the scooter, the passenger seat in a car
  let rideSeat = null;
  if (ride) {
    const st = ride.seat(rideTmp);
    const h = ride.heading;
    rideSeat = ride === moto ? { x: st.x - Math.sin(h) * 1.3, y: st.y - 0.1, z: st.z - Math.cos(h) * 1.3, h, moto: true } : { x: st.x - Math.cos(h) * 1.6, y: st.y - 0.2, z: st.z + Math.sin(h) * 1.6, h, moto: false };
  }
  explore.update(dt, { indoors, ride: rideSeat });
  civicRef?.update(dt, { indoors });
  stitchRef?.update(dt);
  mrtRef?.update(dt, { indoors });
  city.wakeDistricts(player.pos.x, player.pos.z); // 分區載入: a district's streets are drawn as 小咪 nears it
  if (visitorsRef) { visitorsRef.update(dt, indoors); for (const o of visitorsRef.obstacles) catState.obstacles.push(o); }
  shelterRef?.update(dt);
  fishing.update();
  updateLights();
  autoBtn.classList.toggle('show', !!ride && !autopilot.active);
  autoStatus.classList.toggle('show', autopilot.active || walkPilot.active || !!explore.leadFollow?.active || collect.active);
  collectBtn.classList.toggle('show', !ride && !indoors && !collect.active && !walkPilot.active && !explore.leadFollow?.active && !home.editing && !player.restKind() && player.pos.y < 2);
  { const sk = $('auto-skip'); const on = canSkip(); sk.style.display = on ? '' : 'none'; const lb = on && !ride ? (homeish(walkPilot.dest) && !assetOf(walkPilot.dest) ? '快速到家' : '快速抵達') : '跳過車程'; if (sk.textContent !== lb) sk.textContent = lb; }
  if (autopilot.active) autoText.textContent = `${autopilot.vehicle === moto ? '🛵' : '🚗'} 往${autopilot.dest.name.replace(/（.*）/, '')}・${km(autopilot.remaining())} 公里`;
  else if (walkPilot.active) autoText.textContent = `🐾 走去${walkPilot.dest.name}`;
  else if (explore.leadFollow?.active) autoText.textContent = `🐾 跟著${explore.leadFollow.name}走`;
  else if (collect.active) autoText.textContent = `🧺 收集中・已撿 ${collect.got} 個`;
  minimap.setPath(autopilot.active ? autopilot.route.pts : walkPilot.active ? walkPilot.path() : collect.active ? collect.path() : null);
  home.animate(t);
  clock.update(dt, { sleeping: ['sleep', 'deepsleep', 'cuddle'].includes(player.restKind()) });
  clockEl.textContent = clock.label();
  lala.update(dt, t);
  doors.flat?.update(dt);
  doors.main?.update(dt);
  gao.update(dt, t);
  // 中式雙開門 (James 2026-12-04): the leaves open for whoever comes near; 拉拉 and 高市長 lift
  // their feet over the 門檻 (the cat steps onto it like any low step)
  build.updateDoors(dt, [player.pos, lala.away ? null : lala.group.position, gao.away ? null : gao.group.position]);
  for (const p of [lala, gao]) { const g = p.group.position; if (g.y < 0.05) g.y += build.sillAt(g.x, g.z); }
  trips.update(dt);
  // sound that runs along: the engine, footsteps, the background, a crisis bell at school
  sfx.engine(player.isDriving() && ride ? ride.speed : null, ride === moto ? 'moto' : 'car');
  {
    const p = player.pos;
    const moved = stepState.x == null ? 0 : Math.hypot(p.x - stepState.x, p.z - stepState.z) / Math.max(dt, 1e-3);
    stepState.x = p.x;
    stepState.z = p.z;
    if (!ride && player.isGrounded() && moved > 1 && moved < 40) {
      stepState.t -= dt;
      if (stepState.t <= 0) { stepState.t = moved > 10 ? 0.16 : 0.3; sfx.step(moved > 10, !world.isIndoors(p)); }
    }
    if (!ride && inp.jump && player.isGrounded()) sfx.jump();
    sfx.ambient(dt, { outdoors: !world.isIndoors(p), hour: clock.hour });
    // the crew at work on an expansion: hammering and sawing, louder the closer the cat is, muffled
    // through the boarding (James 2026-12-05: 建造敲打聲); workers keep daytime hours
    stepState.siteT = (stepState.siteT ?? 2) - dt;
    if (stepState.siteT <= 0) {
      stepState.siteT = 1.6 + Math.random() * 2.2;
      if (clock.hour >= 8 && clock.hour < 18) {
        let best = Infinity;
        for (const w of expansion.sites?.() || []) if (Math.abs(w.y - p.y) < 4) best = Math.min(best, Math.hypot(w.x - p.x, w.z - p.z));
        if (best < 40) sfx.site(1 / (1 + (best / 9) ** 2));
      }
    }
    const cr = !!classroom.crisis;
    if (cr && !stepState.crisis) sfx.alarm();
    stepState.crisis = cr;
  }
  fuel.update(player.isDriving() ? ride : null);
  // the commute's expressway (James 2026-12-04): ×1.8 top speed on it, eased in and out
  if (ride) {
    const rp = ride.object.position;
    // (never the last stretch up to 東吳 or the streets round home: those stay at town speed)
    const calm = destinations.some((d) => (d.id === 'scu' || d.id === 'home') && Math.hypot(rp.x - d.x, rp.z - d.z) < 300);
    const on = player.isDriving() && !calm && !!city.roadAt(rp.x, rp.z, 2)?.road?.express;
    const want = on ? EXPRESS : 1;
    ride.express = (ride.express ?? 1) + (want - (ride.express ?? 1)) * (1 - Math.exp(-dt * (on ? 0.8 : 2.5)));
    if (on && !expressSaid) { expressSaid = true; thoughts.say('上快速道路了，可以開快一點。'); }
    if (!on && ride.express < 1.05) expressSaid = false;
  }
  stalls.update(dt, catState);
  basement.update(dt);
  expansion.update(dt);
  reno.update(dt);
  upstairs.update(dt, inp); // (inp: walking up the flight carries her upstairs. James 2026-12-06 三合院擴建)
  moneyRef?.stocks.update(dt);
  moneyRef?.gold?.update(dt);
  moneyRef?.bank?.update(dt);
  keeperRef?.update(dt);
  moneyRef?.landlord.update(dt);
  moneyRef?.headlines?.update(dt);
  // walked away from them: the menu closes
  if (familyWho && Math.hypot(familyWho.item.x - player.pos.x, familyWho.item.z - player.pos.z) > 5) { familyPick.classList.remove('show'); familyWho = null; }
  if (home.editing && home.selected) {
    const v = home.selectedScreen(head);
    selBar.style.transform = `translate(-50%, -100%) translate(${((v.x * 0.5 + 0.5) * app.clientWidth) / uiZ()}px, ${((-v.y * 0.5 + 0.5) * app.clientHeight + app.offsetTop - 8) / uiZ()}px)`;
  }
  decoBtn.classList.toggle('show', world.isFlat(player.pos));
  // (catState follows the car while indoors; the shoppers need the cat itself)
  mallInside.update(dt, player.pos);
  mallFront?.update(dt, player.pos);
  mall2.update(dt, player.pos);
  classroom.update(dt, t);
  office.update(dt, t);
  farm.update(dt);
  courtyard?.update(dt, t);
  festivals.update(dt);
  hotel.update(dt);
  hotelStay.update(dt);
  festCity.update(dt);
  nian.update(dt);
  needs.update(dt, { running: inp.run && Math.hypot(inp.x, inp.y) > 0.3 && !ride, driving: !!ride, outside: !indoors });
  needsT += dt;
  if (needsT > 0.5) { needsT = 0; needsHud(); }
  if (!world.isFlat(player.pos) && home.editing) setEditing(false);

  const st = player.stamina();
  staminaFill.style.transform = `scaleX(${st.value.toFixed(3)})`;
  staminaEl.classList.toggle('show', !player.isDriving() && (st.value < 0.999 || inp.run));
  staminaEl.classList.toggle('empty', st.exhausted);
  runBtn.classList.toggle('locked', st.exhausted);
  // riding or driving, the front paws hold the handlebar / steering wheel (they turn with it)
  if (ride?.object.userData.grips && player.isDriving()) {
    ride.object.updateMatrixWorld(true);
    cat.object.updateMatrixWorld(true);
    const [ga, gb] = ride.object.userData.grips.map((g) => cat.object.worldToLocal(g.getWorldPosition(new THREE.Vector3())));
    cat.setReach(ga.x < gb.x ? [ga, gb] : [gb, ga]);
  } else cat.setReach(null);
  // on the scooter: wind in the ears at speed; at a stop the left hind paw reaches down toward
  // the road (it doesn't get there: the side stand holds the scooter up)
  const onMoto = ride === moto && player.isDriving();
  cat.setWind(onMoto ? Math.min(1, Math.max(0, (Math.abs(moto.speed) - 6) / 16)) : 0);
  cat.setHelmet(onMoto); // a white helmet with the ears out (James 2026-12-04)
  // in bed: the duvet goes over the cat (only its head peeks out)
  for (const b of home.placedOf('bigBed')) {
    const cv = b.group.userData.cover;
    if (!cv) continue;
    // (wherever under it the cat is: in the middle by itself, or tucked in beside 拉拉)
    const at = b.group.worldToLocal(coverTmp.copy(player.pos));
    cv.visible = player.isBusy() && Math.abs(at.x) < 4.6 && at.z > -2.4 && at.z < 3.6 && Math.abs(at.y - 2.75) < 0.6;
    if (cv.visible) cv.position.set(at.x, 3.0, at.z + 0.85);
  }
  if (onMoto && moto.stand > 0.6) {
    cat.setFoot(3, footTmp.set(0.42, -0.18 + Math.sin(t * 2.6) * 0.05, -0.12 + Math.sin(t * 1.3) * 0.06));
    if (!saidShortLegs && Math.abs(moto.speed) < 0.1 && t > 8) { saidShortLegs = true; thoughts.say('腳搆不到地……還好側柱會自己放下來。'); }
  } else cat.setFoot(3, null);
  cat.update(t, dt);
  checkZones(dt);
  placeCamera(dt);
  ghostWalls(home.editing);
  if (home.editing) { /* (the walls are see-through instead, see ghostWalls) */ } else if (indoors) { updateFlatOccluders(); if (farT > 0.3) openFront(view.yawShown); }
  else { city.updateOccluders(player.pos, camera.position); hotel.view?.(player.pos, camera.position); }
  // where the car and the scooter are (not the one the cat is on)
  {
    const vs = [];
    for (const [v, kind, label] of [[car, 'car', '車子'], [moto, 'moto', '機車']]) {
      if (v === ride) continue;
      const q = v.object.position;
      if (!Number.isFinite(q.x) || q.x < -5000) continue;
      vs.push({ kind, label: summon?.v === v ? `${label}（開過來中）` : label, x: q.x, z: q.z, color: save.data.colors?.[kind === 'car' ? 'car' : 'scooter'] || '#ffffff' });
    }
    // 年獸 while it's out (James 2026-12-05), see nian.js
    if (nian.object.visible && nian.active()) vs.push({ kind: 'nian', label: '年獸', x: nian.object.position.x, z: nian.object.position.z, color: '#d8382c' });
    minimap.setVehicles(vs);
  }
  minimap.update(player.pos, ride ? ride.heading : cat.object.rotation.y, indoors);

  head.copy(player.pos);
  head.y += 2.6;
  head.project(camera);
  // (close behind the cat its head is high on the screen: the bubble stays on it, never off the top)
  thoughts.update(dt, { x: (head.x * 0.5 + 0.5) * app.clientWidth, y: Math.max(fppT > 0.5 ? app.clientHeight * 0.3 : -1e9, (-head.y * 0.5 + 0.5) * app.clientHeight) + app.offsetTop });
  syncViewPop();
  presence?.update(dt);
  partnerHome?.sync();
  bubbles.update(dt);

  saveT += dt;
  snapTick();
  save.update({ playtime: save.data.playtime + dt });
  if (saveT > 6) { saveT = 0; persist('quiet'); }
}
// a bug in one part of the game must not freeze the picture (James 2026-12-04: riding on autopilot
// and opening the phone left a blue screen with only the buttons: the frame threw before drawing)
// 🐞 回報問題: errors go to the cloud by themselves, and the player can write a few words
const reporter = createReporter({
  cloud,
  say: (t) => thoughts.say(t),
  context: () => ({
    pos: [player.pos.x, player.pos.y, player.pos.z].map((v) => Math.round(v * 10) / 10),
    indoors: world.isIndoors(player.pos),
    place: classroom.inside(player.pos) ? 'classroom' : office.inside(player.pos) ? 'office' : world.isFlat(player.pos) ? 'flat' : world.isIndoors(player.pos) ? 'indoors' : 'city',
    ride: ride ? ride.name : null,
    speed: ride ? Math.round(ride.speed * 10) / 10 : 0,
    autopilot: autopilot.active, walkPilot: !!walkPilotRef?.active,
    editing: home.editing ? home.mode || true : false,
    busy: player.isBusy?.() || false,
    day: clock.day, hour: clock.hour,
    open: [...document.querySelectorAll('.panel.show, .phone.show, .show[id]')].map((e) => e.id).filter(Boolean).slice(0, 8),
    zoom: Math.round(zoom * 100) / 100, pitch: Math.round(view.pitch * 100) / 100,
    pixel: settings.pixel,
    fish: save.data.fish, level: save.data.needs?.level,
    viewport: window.visualViewport ? Math.round(window.visualViewport.scale * 100) / 100 : 1,
  }),
});
window.__reporter = reporter;
let reportShot = null;
$('btn-report').onclick = () => {
  $('menu').classList.remove('show');
  // the picture as it was just before the panel opened (the menu is HTML, not in the canvas)
  reportShot = snapshot(renderer.domElement);
  if (reportShot) $('report-shot').src = reportShot; else $('report-shot').removeAttribute('src');
  $('report-shot-on').parentElement.style.display = reportShot ? '' : 'none';
  $('report').classList.add('show');
};
$('report-close').onclick = () => $('report').classList.remove('show');
$('report-send').onclick = async () => {
  const box = $('report-text');
  const text = box.value.trim();
  if (!text) { box.focus(); return; }
  $('report-send').disabled = true;
  const ok = await reporter.send(text, $('report-shot-on').checked ? reportShot : null);
  $('report-send').disabled = false;
  if (ok) { box.value = ''; reportShot = null; $('report').classList.remove('show'); }
};
// 作息守護 (James 2026-12-07, guard.js): 禁玩時段 + 每日時數 on this device's clock. While it blocks,
// frame() is not called at all, so the game clock, rent, hunger and every timer in the world wait.
const guard = createGuard({
  save,
  say: (t) => thoughts.say(t),
  onWarn: () => { try { if (!player.restKind()) player.setMood('sleepy', 4); sfx.meow?.(); } catch { /* still loading */ } },
  onBlock: () => { try { persist(true); save.flush?.(); cloud.upload?.()?.catch?.(() => {}); } catch (e) { console.warn('guard save', e); } },
});
window.__guard = guard;
setTimeout(() => guard.firstRun(), 6000);
$('btn-guard').onclick = () => { $('menu').classList.remove('show'); guard.open(); };
const frameErrs = new Set();
renderer.setAnimationLoop((now) => {
  if (guard.blocked) { timer.update(now); return; } // asleep: nothing moves, nothing is drawn
  try {
    frame(now);
  } catch (e) {
    const k = String(e && e.message);
    if (!frameErrs.has(k)) { frameErrs.add(k); console.error('frame error', e); window.__frameErrors = [...frameErrs]; }
    reporter.error(e, 'frame');
    if (autopilot?.active) { try { autopilot.stop(); } catch { /* already broken */ } }
  }
  renderer.render(scene, camera);
});

setupInstall({ button: $('btn-install'), help: $('install-help'), fold: (on) => menuFold($('install-help'), on) });
// buttons sink when pressed, on phones too (iOS only honours :active with a touch listener)
document.addEventListener('touchstart', () => {}, { passive: true });
document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('button'); if (b && !b.disabled) { b.classList.add('pressed'); sfx.click(); } }, true);
const unpress = () => document.querySelectorAll('button.pressed').forEach((b) => b.classList.remove('pressed'));
document.addEventListener('pointerup', unpress, true);
document.addEventListener('pointercancel', unpress, true);
const updater = startUpdateCheck({ toast: (t) => thoughts.say(t), banner: $('update-banner'), button: $('update-go'), later: $('update-later'), beforeReload: async () => { persist(true); save.flush?.(); try { await cloud.upload?.(); } catch { /* local save is enough */ } } });
{
  const recv = phone.receive;
  phone.receive = (...a) => { sfx.ding(); return recv(...a); };
  const ring = phone.ring;
  phone.ring = (...a) => { sfx.ring(); return ring(...a); };
  const setMood0 = cat.setMood;
  cat.setMood = (name, ...a) => { if (name === 'meow') sfx.meow(); return setMood0(name, ...a); };
  const lect = world.interactables.find((i) => i.name === 'lectern') || classroom.items?.find?.((i) => i.name === 'lectern');
  if (lect) { const run0 = lect.run; lect.run = (...a) => { const r = run0(...a); if (classroom.inClass?.() ?? true) sfx.bell(); return r; }; }
}
let lastUnread = 0;
const stepState = { x: null, z: null, t: 0, crisis: false };
setInterval(() => { const n = mail.unread(); if (n > lastUnread) sfx.mail(); lastUnread = n; }, 3000);
// (James 2026-12-06: the switch sits next to 視野 now, a speaker with a red slash when off)
function soundUi() { const b = $('btn-sound'); b.classList.toggle('off', !sfx.on); b.title = sfx.on ? '音效開（點一下關掉）' : '音效關（點一下打開）'; b.setAttribute('aria-pressed', String(sfx.on)); }
$('btn-sound').onclick = () => { sfx.setOn(!sfx.on); save.update({ settings: { ...(save.data.settings || {}), sound: sfx.on } }); soundUi(); };
soundUi();
// ---- 打工兼差 (James 2026-12-04): the menu's side-job row, 假日兼差 on weekends ----
const sideJobs = createSideJobs({
  save, clock, needs, thoughts,
  canGo: () => (ride ? '先把車停好再去兼差。' : classroom.inside(player.pos) || office.inside(player.pos) ? '正在上班，下班再說。' : ''),
  onStart: () => closeMenu(),
  onEnd: () => hud(),
  payMult: () => hungerRef?.payMult() ?? 1, // 很餓: 8 成 (James 2026-12-05)
});
$('btn-side').onclick = () => {
  const box = $('side-pick');
  const on = !box.classList.contains('show') || box._folding;
  if (on) sideJobs.render(box);
  menuFold(box, on);
};
// ---- 幸運彩券 (James 2026-12-04): 刮刮樂 and 樂透, their own tile in the menu ----
const luck = createLuck({ save, clock, thoughts, onChange: () => hud() });
$('btn-luck').onclick = () => {
  const box = $('luck-pick');
  const on = !box.classList.contains('show') || box._folding;
  if (on) luck.render(box);
  menuFold(box, on);
};
// ---- 好感度 (James 2026-12-04): 拉拉 and 高市長, ten hearts each (affinity.js) ----
const affinity = createAffinity({ save, clock, needs, thoughts, mail, give: giveGift });
// on their faces (James 2026-12-05 建模): a smile for a moment when it goes up, a scowl when it drops
affinity.setOnChange((who, n) => (who === 'lala' ? lala : gao).react(n > 0 ? 'happy' : 'grumpy', n > 0 ? 2.5 : 3));
function openAffinity() {
  const box = $('aff-pick');
  if (!menuEl.classList.contains('show')) popIn(menuEl);
  affinity.render(box);
  menuFold(box, true);
  setTimeout(() => box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 120);
}
$('btn-aff').onclick = () => {
  const box = $('aff-pick');
  const on = !box.classList.contains('show') || box._folding;
  if (on) affinity.render(box);
  menuFold(box, on);
};
// ---- 大遠百 2F 慢慢影城 and 扭蛋區 (James 2026-12-04, mallplus.js) ----
const cinema = createCinema({ save, clock, needs, thoughts, affinity });
const gachaCounter = createGachaCounter({ save, clock, thoughts });
game.special = (k) => (k === 'cinema' ? cinema.open() : gachaCounter.open());
// ---- 遊戲說明 (James 2026-12-05): see guide.js ----
$('btn-guide').onclick = () => { closeMenu(); openGuide(); };
// ---- 在家開伙、飯後碗盤 (James 2026-12-05): see kitchenlife.js ----
homeLevelRef = createHomeLevel({ save, clock, home, realty, needs, affinity, thoughts, phone, bubbles, lala, gao, game, isHome: () => world.isFlat(player.pos) && atFamilyHome() });
needs.setSleepMult(() => homeLevelRef.sleepMult());
upkeepRef = createUpkeep(scene, { city, world, save, clock, home, realty, phone, thoughts, inFamily: () => world.isFlat(player.pos) && atFamilyHome(), onComfort: () => home.recheck(), onChange: () => hud() });
extraPlaces.push(...upkeepRef.places());
// 慢其林三星餐酒館 (James 2026-12-06, outing.js): take 拉拉 or 高市長 out for a meal
const outing = createOuting(scene, { city, world, save, clock, needs, thoughts, affinity, phone, lala, gao, give: (g) => giveGift(g), onChange: () => hud() });
extraPlaces.push(...outing.places());
$('btn-homelv').onclick = () => { closeMenu(); homeLevelRef.open(); };
kitchenRef = createKitchenLife({ scene, save, clock, home, lala, gao, affinity, needs, thoughts, bubbles, player, game, interactables: world.interactables, isHome: () => world.isFlat(player.pos) && atFamilyHome(), familyHouse: () => atFamilyHome(), onComfort: () => home.recheck(), hungry: (w) => !!hungerRef?.busyHungry(w), realty, homeLevel: homeLevelRef });
// ---- 管家 (James 2026-12-06): 芳姐 farms the garden, visits the street friends and cleans, by the day; replaces 角色檢視 in the menu ----
keeperRef = createKeeper(scene, { save, clock, world, player, bubbles, thoughts, mail, farm, explore, affinity, kitchen: () => kitchenRef,
  homeAt: () => { const h = homeSpots(); return h.length ? h[h.length - 1] : null; }, panel: $('keeper'), onChange: () => hud() });
$('btn-keeper').onclick = () => { $('menu').classList.remove('show'); keeperRef.open(); };
lala.setOnMeal((f, at) => { kitchenRef.add(2, at); hungerRef?.fed('lala', f); kitchenRef.selfClear('lala', at); }); // the dishes stay where they ate
gao.setOnMeal((f, at) => { kitchenRef.add(2, at); hungerRef?.fed('gao', f); kitchenRef.selfClear('gao', at); });
wishesRef = createWishes({ save, clock, affinity, thoughts, bubbles, phone, home, lala, gao, trips, isHome: () => world.isFlat(player.pos), familyHouse: () => atFamilyHome(), hungry: (w) => !!hungerRef?.busyHungry(w), more: () => (homeLevelRef?.level() || 0) >= 5 });
allowanceRef = createAllowance({ save, clock, thoughts, bubbles, phone, lala, gao, isHome: () => world.isFlat(player.pos), familyHouse: () => atFamilyHome(), onCatWash: setOnCatWash });
bathingRef = createBathing({ save, clock, affinity, thoughts, bubbles, phone, lala, gao, find: (id) => kitchenRef.find(id), isHome: () => world.isFlat(player.pos), familyHouse: () => atFamilyHome() });
hungerRef = createHunger({ save, clock, needs, player, thoughts, game, phone, affinity, lala, gao, isHome: () => world.isFlat(player.pos) && atFamilyHome() });
// ---- 便當小舖 (James 2026-12-05): 拉拉 sells the dishes cooked at home, see bento.js ----
const bento = createBento({ trips, save, clock, lala, bubbles, phone, mail, affinity, thoughts, sfx, isHome: () => world.isFlat(player.pos) && atFamilyHome(), boss: () => (career.rank >= 5 ? '王假玲顧問' : '老豬任主任'), onChange: () => hud() });
bentoRef = bento;
bentoStall = createBentoStall(scene, { world, player, bubbles, save });
bento.setStall(bentoStall);
$('btn-bento').onclick = () => {
  const box = $('bento-pick');
  const on = !box.classList.contains('show') || box._folding;
  if (on) bento.render(box);
  menuFold(box, on);
};
// ---- 貓咪股市 (James 2026-12-05): see stocks.js ----
const stocks = createStocks({ save, clock, thoughts, mail, onChange: () => hud() });
$('btn-stock').onclick = () => {
  const box = $('stock-pick');
  const on = !box.classList.contains('show') || box._folding;
  if (on) stocks.render(box);
  menuFold(box, on);
};
// ---- 當房東 (James 2026-12-05): see landlord.js; let and taken back at 慢慢房屋 or at the door ----
const landlord = createLandlord({ save, clock, realty, world, player, mail, thoughts, onChange: () => { hud(); realty.redraw?.(); } });
shop.setLandlord(landlord);
moneyRef = { stocks, landlord };
// ---- 城市建設 (James 2026-12-05, 中期規劃書): see civic.js ----
// ---- 貓貓金鋪 (James 2026-12-05): see gold.js; opened from the civic lot once it's built ----
const gold = createGold({ save, stocks, thoughts, panel: $('gold'), onChange: () => hud(), post: (l) => mail.post(l), day: () => `第 ${clock.day} 天` });
moneyRef.gold = gold;
// ---- 阿咪銀行 (James 2026-12-05): see bank.js; loans at the civic lot, 房貸 at 慢慢房屋 ----
const bank = createBank({ save, clock, mail, thoughts, wage: () => career.wage(),
  assets: () => {
    stocks.tick();
    const s = stocks.state;
    const rows = STOCKS.filter((k) => s.hold[k.id]?.n).map((k) => ({ name: k.name, n: s.hold[k.id].n, px: s.px[k.id], value: Math.round(s.hold[k.id].n * s.px[k.id]), cost: Math.round(s.hold[k.id].cost) }));
    const g = save.data.gold;
    return { stocks: rows, gold: g ? { n: g.n, px: goldSellPx(g), value: Math.round(g.n * goldSellPx(g)), cost: g.cost } : null };
  },
  panel: $('bank'), onChange: () => hud() });
moneyRef.bank = bank;
shop.setBank(bank);
landlord.setBank(bank);
bank.setRentOf((id) => landlord.baseRentOf(id)); // (not the 台北市 +20%: 房貸 amounts stay as they were)
stocks.setBlock(bank.blocked);
// ---- 賣房子 (James 2026-12-06, sell.js): 慢慢房屋 buys back at market less 4% and 轉手稅 ----
const seller = createSell({ save, clock, realty, bank, onSold: (id) => {
  if (shared.active) shared.unclaim(houseKey(id)).then(() => realty.syncTaken?.());
  hud();
} });
shop.setSell(seller);
moneyRef.sell = seller;
// James 2026-12-06 「股票有貸款不能買可以賣，黃金解除這個限制」: gold is no longer blocked by a loan
civicRef = createCivic(scene, { city, world, save, clock, game, player, needs, thoughts, affinity, phone, mail, explore, fishing, realty, go: (d) => goToLot(d), gold, bank, shared, panel: $('civic'), onChange: () => hud() });
bank.setBuilt(() => !!civicRef.built('bank')); // (the other player's 阿咪銀行 in a shared world counts too)
// 城市建設的人流＋公車 (James 2026-12-05, visitors.js)
const visitorsTravel = (pos, min, name, how = 'bus') => {
    if (ride) { thoughts.say(how === 'bike' ? '先下車才能騎 YouBike。' : '先下車才能搭公車。'); return; }
    fade(() => {
      player.teleport(new THREE.Vector3(pos.x, 0, pos.z));
      placeCamera(0, true);
      const m = clock.total + min;
      clock.set(Math.floor(m / 1440) + 1, Math.floor((m % 1440) / 60), Math.floor(m % 60));
      thoughts.say(how === 'bike' ? `騎了 ${min} 分鐘 YouBike，到${name}了。風好舒服。` : `坐了 ${min} 分鐘公車，到${name}了。`);
    });
  };
visitorsRef = createVisitors(scene, {
  civic: civicRef, city, clock, player, traffic, planner: autopilot, bubbles, world, pick: pickMenu,
  say: (t) => thoughts.say(t),
  travel: (...a) => visitorsTravel(...a),
});
// 縫合計畫・市長幕僚 (James 2026-12-05, stitch.js)
stitchRef = createStitch(scene, { civic: civicRef, city, save, clock, mail, affinity, player, world, visitors: visitorsRef, planner: autopilot, thoughts, bubbles, pick: pickMenu, travel: (...a) => visitorsTravel(...a), phone, gao: gaoRef });
// 慢慢捷運 (James 2026-12-06, mrt.js). ?mrt=1 draws every entrance as if built (to look at where they are)
// a ride is a teleport like the bus (visitorsTravel): fade, come out at the stop, the clock moves on (James 2026-12-06 「移動方式為傳送」)
const mrtTravel = (pos, heading, min, mid) => {
  if (fading || ride) return false;
  walkPilotRef?.stop?.();
  city.wakeDistricts(pos.x, pos.z);
  fade(() => {
    player.teleport(new THREE.Vector3(pos.x, pos.y || 0, pos.z), heading); // (y: the lift up to a raised platform)
    city.wakeDistricts(pos.x, pos.z);
    placeCamera(0, true);
    if (min > 0) { const m = clock.total + min; clock.set(Math.floor(m / 1440) + 1, Math.floor((m % 1440) / 60), Math.floor(m % 60)); }
    mid?.();
  });
  return true;
};
mrtRef = createMrt(scene, { city, civic: civicRef, save, clock, mail, phone, thoughts, player, world, needs, travel: mrtTravel, inVehicle: () => !!ride, panel: $('mrt-panel'), card: $('mrt-card'), previewAll: new URLSearchParams(location.search).get('mrt') === '1' });
if (mrtRef.deckAt) env.extraDecks.push(mrtRef.deckAt); // (在高架上走, James 2026-12-12)
minimap.setMrt(() => mrtRef.mapLines()); // (小地圖上的捷運線, James 2026-12-12)
// ---- 今日頭條 + 房價指數 (James 2026-12-06, headlines.js): the menu tile where 音效 was ----
const headlines = createHeadlines({ save, clock, civic: civicRef, stitch: stitchRef, mrt: mrtRef, stocks, gold, realty, thoughts, panel: $('news'), badge: $('news-badge'), onChange: () => { menuCount.news = headlines?.unread?.() || 0; menuBadge(); hud(); } });
moneyRef.headlines = headlines;
shop.setHeadlines?.(headlines);
$('btn-news').onclick = () => { $('menu').classList.remove('show'); headlines.open(); menuCount.news = 0; menuBadge(); };
menuCount.news = headlines.unread();
menuBadge();
visitorsRef.setStopNote((x, z) => { const s = mrtRef?.stationNear?.({ x, z }, 120); return s && mrtRef.stationRuns(s.station) ? `（捷運${mrtName(s.station)}站）` : ''; });
shelterRef = createShelter(scene, { civic: civicRef, world, city, save, clock, needs, thoughts, player, pick: pickMenu });
$('btn-civic').onclick = () => { $('menu').classList.remove('show'); civicRef.open(); };
shared.attach({ civic: civicRef, mail });
sharedPanel = createSharedPanel({ shared, civic: civicRef, save, panel: $('world'), say: (t) => thoughts.say(t), login: () => cloud.login(), homeMove: (d) => (d && d !== HOME_AT && city.homes?.[d] && START_PLACES[d] ? { name: START_PLACES[d], go: () => { persist('quiet'); save.snapshot('mark', '搬家前'); pickStart(d); } } : null) });
$('btn-world').onclick = () => { $('menu').classList.remove('show'); sharedPanel.open(); };
// 線上看到對方 (James 2026-12-06): the other player's cat in the city, see presence.js
presence = createPresence({
  shared, cloud, scene, createCat, carModel: car.object, motoModel: moto.object, player, rideOf: () => ride, catHeading: () => cat.object.rotation.y,
  isIndoors: (p) => world.isIndoors(p), thoughts, bubbles,
  onNear: (p) => { const el = $('world-emotes'); const on = !!p; if (el.classList.contains('show') !== on) el.classList.toggle('show', on); },
});
// 對方的家 (James 2026-12-06): the other player's 三合院 where theirs stands, if not where ours does
partnerHome = createPartnerHome({ scene, city, shared, myHomeAt: HOME_AT });
document.querySelectorAll('#world-emotes button').forEach((b) => { b.onclick = () => presence.emote(b.dataset.k); });
// ---- what the cat gets flies into the backpack / the 🐟 counter (James 2026-12-04) ----
const gains = createGains({ save, bagEl: bagBtn, fishEl, iconByName, matName: (k) => MATERIALS[k]?.name || k });
window.__game = { get partnerHome() { return partnerHome; }, hotel, reno, upstairs, craft, temple, outing, get upkeep() { return upkeepRef; }, get keeper() { return keeperRef; }, minimap, get mrt() { return mrtRef; }, shared, get presence() { return presence; }, get sharedPanel() { return sharedPanel; }, collect, nian, bento, get bentoStall() { return bentoStall; }, eventsBoard, get shelter() { return shelterRef; }, get visitors() { return visitorsRef; }, get stitch() { return stitchRef; }, career, get civic() { return civicRef; }, headlines, get sell() { return moneyRef?.sell; }, festivals, festCity, explore, fishing, stocks, gold, bank, landlord, courtyard, fppChase: FPP_CHASE, camera, getIn, getOut, setFpp: (on) => { viewFpp.checked = on; viewFpp.onchange(); }, get fppT() { return fppT; }, gains, sideJobs, luck, affinity, kitchen: kitchenRef, wishes: wishesRef, hunger: hungerRef, bathing: bathingRef, homeLevel: homeLevelRef, allowance: allowanceRef, cinema, gachaCounter, mallFront, THREE, scene, renderer, expand: expansion, album, alumni: alumniRef, mail, walkPilot, goByMap, basement, realty, parks, stalls, fuel, drawPhoto, trips, mall2, applyWear, openDress, gao, farm, office, build, clock, callVehicle, summonPilot, get summon() { return summon; }, phone, classroom, env, view, lala, player, cat, world, city, camera, car, moto, game, autopilot, destinations, needs, mallInside, traffic, people, save, pickups, events, home, shop };
// 檢查更新 in the menu (James 2026-12-05: 有沒有主動檢查版本更新的按鈕)
$('btn-update-check').onclick = async () => {
  $('menu').classList.remove('show');
  thoughts.say('檢查新版本中……');
  const r = await updater.check(true);
  if (r === 'latest') thoughts.say('已經是最新版本了！');
  else if (r === 'offline') thoughts.say('連不上網路，等一下再試試。');
};
