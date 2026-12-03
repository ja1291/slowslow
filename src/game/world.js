import * as THREE from 'three';
import { toon } from '../parts.js';

// 林慢慢's world, v0.2: the 溪崑 corner of 板橋 (新北市).
// Loosely follows the area around 金門街 (no lane or house number is used anywhere):
//   - home is a flat upstairs in an elevator apartment block on the lane; the flat is its own set
//     (far west of the map) and the elevator links it to the lobby on the lane
//   - the lane runs north to 金門街: breakfast shop, snack shop, drinks stand, supermarket
//   - across 金門街: the primary school (溪洲國小) with its running track
//   - south end of the lane: a small neighbourhood park
//   - west along 金門街: the levee, and beyond it the riverside park on 大漢溪
// Blockout only. Toy scale: the cat is ~1.75 units tall, a scooter ~7, lane ~12 wide, 金門街 ~22.
// Axes: +x east, -z north. The camera sits to the south.

const C = {
  tile: '#eeeae2', grout: '#d2ccc0', wall: '#efe9dd', wallTrim: '#d8cfbf',
  bed: '#b78f6a', duvet: '#f3efe6', rug: '#c9c9c7', wood: '#c79a68', bag: '#c4a074', door: '#8a6a4a',
  road: '#6e6f73', lane: '#f2f2ee', laneYellow: '#e8c84a', curb: '#bdb8ae', sidewalk: '#cfcac0',
  arcadeTile: '#c9a99a', arcadeGrout: '#b1907f', pillar: '#e6dfd2', grass: '#9fbf7a', grassDark: '#86a865',
  track: '#c4644f', water: '#7fb2c9', levee: '#b9b4a8', tree: '#6f9a55', trunk: '#7a5a3e',
  scooterA: '#d8564c', scooterB: '#4f86c6', seat: '#2f3036',
  breakfast: '#f0c35a', drinks: '#7bc0a3', market: '#5aa0d8', snack: '#e7b48a', counter: '#ffffff',
  lobbyGlass: '#a9cbd8', marble: '#d9d4cb', fence: '#4f6d5a',
};

function tileTexture(base, grout, rx, ry) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = grout;
  g.fillRect(0, 0, 32, 1);
  g.fillRect(0, 0, 1, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.magFilter = THREE.NearestFilter;
  return t;
}

// apartment facade: rows of windows with little balcony ledges
const facadeCanvas = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#5d6b78';
  g.fillRect(10, 14, 18, 22);
  g.fillRect(36, 14, 18, 22);
  g.fillStyle = '#9aa1a6';
  g.fillRect(8, 36, 22, 4);
  g.fillRect(34, 36, 22, 4);
  return c;
})();

function facadeTexture(w, h) {
  const t = new THREE.CanvasTexture(facadeCanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(Math.max(1, Math.round(w / 9)), Math.max(1, Math.round(h / 5)));
  t.magFilter = THREE.NearestFilter;
  return t;
}

function signTexture(text, bg, fg = '#ffffff', w = 256, h = 64) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${Math.round(h * 0.56)}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const HOME = new THREE.Vector3(-700, 0, 0); // where the flat's set lives

export function createWorld(scene) {
  const colliders = [];
  const interactables = [];
  const zones = [];
  const root = new THREE.Group();
  scene.add(root);
  const matCache = new Map();
  const mat = (color) => {
    if (!matCache.has(color)) matCache.set(color, toon(color));
    return matCache.get(color);
  };
  let OX = 0; // offset applied while building a set
  let OZ = 0;

  function box(x, z, w, d, h, color, opts = {}) {
    x += OX;
    z += OZ;
    const y = opts.y ?? 0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material ?? mat(color));
    m.position.set(x, y + h / 2, z);
    m.castShadow = opts.shadow !== false;
    m.receiveShadow = true;
    root.add(m);
    let col = null;
    const min = new THREE.Vector3(x - w / 2, y, z - d / 2);
    const max = new THREE.Vector3(x + w / 2, y + h, z + d / 2);
    if (opts.solid !== false) {
      col = { min, max, occluder: !!opts.occluder, mesh: m, enabled: true, name: opts.name };
      colliders.push(col);
    } else if (opts.occluder) {
      colliders.push({ min, max, occluder: true, mesh: m, enabled: false });
    }
    return { mesh: m, col };
  }

  function floor(x, z, w, d, material, y = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x + OX, y + 0.001, z + OZ);
    m.receiveShadow = true;
    root.add(m);
    return m;
  }

  function rect(x0, x1, z0, z1, color, y = 0) {
    return floor((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, new THREE.MeshLambertMaterial({ color }), y);
  }

  function sign(text, x, y, z, w, h, bg, fg, rotY = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg) }));
    m.position.set(x + OX, y, z + OZ);
    m.rotation.y = rotY;
    root.add(m);
    return m;
  }

  // apartment block with a window facade; hidden when it stands between camera and cat
  function building(x0, x1, z0, z1, h, tint, opts = {}) {
    const w = x1 - x0;
    const d = z1 - z0;
    const material = new THREE.MeshLambertMaterial({ color: tint, map: facadeTexture(Math.max(w, d), h) });
    const b = box((x0 + x1) / 2, (z0 + z1) / 2, w, d, h, tint, { material, occluder: true, shadow: false, ...opts });
    if (opts.tank !== false && h > 20) box((x0 + x1) / 2 + w * 0.2, (z0 + z1) / 2, 3, 3, 3, '#d9d9d6', { y: h, solid: false, shadow: false });
    return b;
  }

  function tree(x, z, s = 1) {
    box(x, z, 0.8 * s, 0.8 * s, 3 * s, C.trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6 * s, 0), mat(C.tree));
    crown.position.set(x + OX, 4.4 * s, z + OZ);
    crown.castShadow = true;
    root.add(crown);
  }

  // parked scooter, lying along z; the seat is a sunny spot to lie on
  function scooter(x, z, color) {
    box(x, z, 2, 6.5, 2.4, color, { name: 'scooter' });
    box(x, z + 0.6, 1.6, 3.2, 0.6, C.seat, { y: 2.4, name: 'scooterSeat' });
    box(x, z - 3.1, 1.4, 0.6, 4.2, color);
    return { x: x + OX, z: z + 0.6 + OZ };
  }

  const zone = (name, x0, x1, z0, z1, line) => zones.push({ name, x0: x0 + OX, x1: x1 + OX, z0: z0 + OZ, z1: z1 + OZ, line, seen: false });
  const add = (o) => {
    const it = { y: 0, r: 2.4, ...o, x: o.x + OX, z: o.z + OZ };
    if (o.rect) it.rect = [o.rect[0] + OX, o.rect[1] + OX, o.rect[2] + OZ, o.rect[3] + OZ];
    interactables.push(it);
    return it;
  };
  const bound = (x0, x1, z0, z1) => colliders.push({
    min: new THREE.Vector3(x0 + OX, 0, z0 + OZ), max: new THREE.Vector3(x1 + OX, 60, z1 + OZ), enabled: true,
  });

  // ======================= THE FLAT (upstairs) =======================
  OX = HOME.x;
  OZ = HOME.z;
  const H = HOME.x;
  floor(0, 0, 28, 20, new THREE.MeshLambertMaterial({ map: tileTexture(C.tile, C.grout, 7, 5) }));
  rect(-60, 60, -50, 50, '#d9d4ca', -0.05); // the building's floor slab around the flat
  const wall = (x, z, w, d, h, opts = {}) => box(x, z, w, d, h, C.wall, { occluder: true, ...opts });
  wall(-14.5, 0, 1, 21, 9);
  wall(14.5, 0, 1, 21, 9);
  wall(-8.5, -10.5, 12, 1, 9);
  wall(8.5, -10.5, 12, 1, 9);
  wall(0, -10.5, 5, 1, 3, { y: 6 });
  box(0, -10.4, 5, 0.6, 6, C.door, { occluder: true, name: 'flatDoor' });
  // window looking down on the lane, with the hammock under it
  box(9, -10.05, 6, 0.2, 4, '#bfe0f2', { y: 4.5, solid: false, shadow: false });
  box(9, -10, 6.6, 0.3, 0.3, C.wallTrim, { y: 4.3, solid: false });
  box(9, -8.9, 4.4, 2.2, 0.3, '#9b7b5f', { y: 5.8, name: 'hammock' });
  box(9, -8.9, 4.6, 2.3, 0.15, C.wood, { y: 5.65, solid: false });
  box(9.5, -5.5, 3, 2.2, 3.1, C.wood, { name: 'cabinet' });
  box(-8.5, -5.2, 10, 9, 2.6, C.bed, { name: 'bed' });
  box(-8.5, -5.4, 9.6, 8.2, 0.7, C.duvet, { y: 2.6, name: 'duvet' });
  box(-8.5, -9.2, 9.6, 1.4, 1.2, C.duvet, { y: 2.6, solid: false });
  floor(-4, 3.5, 7, 5, new THREE.MeshLambertMaterial({ color: C.rug }), 0.01);
  box(4.5, 4, 2.4, 1.8, 2.2, C.bag, { solid: false, name: 'bag' });
  box(11.5, 6.5, 1.6, 1.6, 0.5, '#e8e2d6', { solid: false });
  box(11.5, 6.5, 1.1, 1.1, 0.55, '#a0764a', { solid: false });
  bound(-15, 15, 10.2, 11.5);
  bound(-15, 15, -11.5, -10.2);

  zone('home', -14, 14, -10, 10, '家裡的磁磚，夏天躺起來涼涼的。');
  add({
    name: 'elevatorDown', x: 0, z: -9.2, r: 3, label: '搭電梯下樓',
    run: (g) => g.travel('lobbyOut', '電梯好安靜，按鈕好高。'),
  });
  add({
    name: 'bed', x: -8.5, z: -5, y: 3.3, rect: [-13.3, -3.7, -9.5, -1.3], label: '鑽進被子',
    run: (g) => g.rest({ x: H - 8.5, y: 3.3, z: -5, action: 'loaf', mood: 'asleep', line: '被窩是世界上最安全的地方。' }),
  });
  add({
    name: 'hammock', x: 9.5, z: -5.5, y: 3.1, r: 2.6, label: '跳上吊床曬太陽',
    run: (g) => g.rest({ x: H + 9, y: 6.1, z: -8.9, action: 'loaf', mood: 'smile', line: '從窗戶看得到巷子，誰回家都知道。', hop: true }),
  });
  add({
    name: 'bag', x: 4.5, z: 4, r: 2.6, label: '坐進紙袋',
    run: (g) => g.rest({ x: H + 4.5, y: 0.6, z: 4, action: 'sit', mood: 'smile', line: '這個袋子剛剛好是我的尺寸。', hop: true }),
  });
  add({
    name: 'bowl', x: 11.5, z: 6.5, r: 2.2, label: '吃飯',
    run: (g) => g.rest({ x: H + 11.5, y: 0, z: 4.6, action: 'loaf', mood: 'smile', line: '今天也是乾乾。好吃。', face: 0 }),
  });
  const flatSpawn = new THREE.Vector3(H + 1, 0, 3);
  const flatDoorInside = new THREE.Vector3(H, 0, -7.5);
  OX = 0;
  OZ = 0;

  // ======================= THE NEIGHBOURHOOD =======================
  rect(-330, 230, -260, 140, '#b9b8b2', -0.02);

  // ---- roads ----
  // the lane: x 14..26, from 金門街 (z -150) south to the park road (z 70)
  rect(14, 26, -150, 70, C.road);
  for (let z = -140; z < 64; z += 9) box(20, z, 0.3, 4, 0.02, C.lane, { solid: false, shadow: false });
  // 金門街: z -172..-150
  rect(-213, 200, -172, -150, C.road);
  for (let x = -205; x < 200; x += 9) box(x, -161, 4.5, 0.4, 0.02, C.laneYellow, { solid: false, shadow: false });
  for (let x = 14; x <= 26; x += 2.4) box(x, -175, 1.2, 5, 0.02, C.lane, { solid: false, shadow: false }); // zebra crossing to the school
  // park road along the south, and the road inside the levee
  rect(-205, 120, 70, 82, C.road);
  rect(-205, -193, -150, 70, C.road);

  // arcade along the south side of 金門街; north sidewalk by the school
  floor(-93.5, -144.75, 213, 10.5, new THREE.MeshLambertMaterial({ map: tileTexture(C.arcadeTile, C.arcadeGrout, 106, 5) }));
  rect(28, 200, -150, -139.5, C.sidewalk);
  rect(-213, 200, -178, -172, C.sidewalk);
  box(-95, -150.3, 182, 0.6, 0.3, C.curb);   // curb, with gaps at the lane and the levee road
  box(113, -150.3, 174, 0.6, 0.3, C.curb);

  // ---- home block: elevator building on the west side of the lane ----
  const homeBlock = building(-14, 13, -48, -12, 55, '#e4ddd0', { name: 'homeBlock' });
  box(13.3, -30, 0.4, 8, 6, C.lobbyGlass, { solid: false, shadow: false });
  box(15.5, -30, 3.4, 10, 0.3, '#cfc8bb', { y: 6.5, solid: false });
  sign('林慢慢的家', 13.55, 8.2, -30, 7, 1.6, '#3b3e46', '#ffffff', Math.PI / 2);
  // the cat's parking spot, painted on the lane
  box(23.5, -31, 4.2, 0.25, 0.02, C.lane, { solid: false, shadow: false });
  box(23.5, -20.5, 4.2, 0.25, 0.02, C.lane, { solid: false, shadow: false });

  // ---- 金門街 shops (ground floor, flats above) ----
  const shop = (x0, x1, color, name, signColor) => {
    building(x0, x1, -139.5, -124, 24, color, { tank: false });
    box((x0 + x1) / 2, -139.7, x1 - x0 - 1.5, 0.3, 6, '#f6f3ec', { solid: false, shadow: false });
    sign(name, (x0 + x1) / 2, 8.2, -139.8, Math.min(10, x1 - x0 - 2), 2.2, signColor);
    return box((x0 + x1) / 2, -141.2, Math.min(8, x1 - x0 - 3), 1.4, 2.4, C.counter, { name });
  };
  shop(-40, -15, C.snack, '小吃店', '#a4452a');
  shop(-13, 12, C.breakfast, '早餐店', '#d9452f');
  shop(28, 44, C.drinks, '手搖飲', '#2f7d5f');
  shop(46, 70, C.market, '超市', '#2f5f9a');
  [-40, -14, 12, 28, 45, 70].forEach((x) => box(x, -149, 1.2, 1.2, 9, C.pillar));
  building(-90, -42, -139.5, -100, 26, '#d0c8ba');

  // ---- the lane: walk-ups on both sides, scooters along the east kerb ----
  building(-14, 13, -122, -50, 28, '#d9d2c4');
  building(-14, 13, -10, 24, 30, '#d6cfc3');
  building(-14, 13, 26, 66, 25, '#e3dccd');
  [[-122, -100], [-98, -52], [-50, -4], [-2, 40], [42, 66]].forEach(([z0, z1], i) => {
    building(28, 70, z0, z1, 20 + (i % 3) * 7, ['#e3dccd', '#cfc6b6', '#d8d0c2', '#e8e1d3', '#c8beb0'][i]);
  });
  const scooters = [];
  [[-128, C.scooterA], [-112, C.scooterB], [-90, '#e0c45c'], [-4, C.scooterB], [14, C.scooterA], [36, '#7fb07a']].forEach(([z, c]) => {
    scooters.push(scooter(24.6, z, c));
  });

  // ---- across 金門街: 溪洲國小 ----
  rect(-20, 120, -250, -178, '#d9d3c4');
  box(-0.5, -178.5, 39, 0.6, 3, C.fence); // fence; the school gate (x 19..23) is cat-sized, not car-sized
  box(71.5, -178.5, 97, 0.6, 3, C.fence);
  const ring = (inner, outer, color, y) => {
    const m = new THREE.Mesh(inner ? new THREE.RingGeometry(inner, outer, 40, 1) : new THREE.CircleGeometry(outer, 40), new THREE.MeshLambertMaterial({ color }));
    m.rotation.x = -Math.PI / 2;
    m.scale.set(1.6, 1, 1);
    m.position.set(40, y, -214);
    root.add(m);
  };
  ring(18, 26, C.track, 0.01);
  ring(0, 18, C.grass, 0.012);
  building(90, 120, -250, -190, 24, '#e9e2d2', { tank: false });
  sign('溪洲國小', 50, 6, -178.1, 12, 2.2, '#3d6b52');

  // ---- south: neighbourhood park ----
  rect(-60, 110, 82, 130, C.grass);
  [[-40, 95], [-20, 115], [5, 100], [40, 120], [70, 96], [95, 112]].forEach(([x, z]) => tree(x, z, 1.1));
  box(25, 104, 6, 3, 3.2, '#e6b85c', { name: 'slide' });
  box(25, 108.5, 2, 6, 0.4, '#e6b85c', { y: 1.4, solid: false });
  box(55, 100, 8, 2, 1.6, C.wood);
  sign('社區公園', 0, 5, 83, 8, 1.8, '#5e8a4a');

  // ---- west: levee and the riverside park on 大漢溪 ----
  box(-210, -201, 6, 58, 7, C.levee);   // z -230..-172
  box(-210, -33, 6, 234, 7, C.levee);   // z -150..84; the gap is the gate at 金門街
  rect(-300, -213, -230, 84, C.grassDark);
  rect(-260, -250, -230, 84, '#d2c6b0');  // bike path
  rect(-330, -300, -230, 84, C.water);
  [[-240, -200], [-235, -120], [-280, -60], [-240, 10], [-275, 50]].forEach(([x, z]) => tree(x, z, 1.3));
  sign('河濱公園', -206.9, 9, -161, 9, 2, '#3f7aa0', '#ffffff', Math.PI / 2);

  // ---- the rest of the city, as backdrop ----
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const TINTS = ['#e3dccd', '#d6d3cc', '#cfc6b6', '#e8e1d3', '#bfc3c4', '#d9cfbd', '#c8beb0'];
  const pick = () => TINTS[Math.floor(rand() * TINTS.length)];
  for (let x = -190; x <= 190; x += 26) {
    if (x > -30 && x < 130) continue;
    building(x - 10, x + 10, -250, -184, 20 + Math.floor(rand() * 5) * 8, pick());
  }
  for (let z = -112; z <= 56; z += 28) {
    building(-190, -150, z - 12, z + 12, 20 + Math.floor(rand() * 4) * 8, pick());
    building(-140, -100, z - 12, z + 12, 20 + Math.floor(rand() * 4) * 8, pick());
    building(80, 120, z - 12, z + 12, 20 + Math.floor(rand() * 4) * 8, pick());
    building(130, 190, z - 12, z + 12, 26 + Math.floor(rand() * 4) * 8, pick());
  }
  building(-90, -20, -95, -20, 30, '#e2dace');
  building(-90, -20, -15, 66, 24, '#d8d1c4');
  // edges of the playable area
  bound(-335, 235, -262, -258);
  bound(-335, 235, 136, 140);
  bound(-338, -330, -262, 140);
  bound(230, 236, -262, 140);
  bound(-302, -298, -230, 84); // the river bank

  // ---- zones (OS on first visit) ----
  zone('lobby', 13, 27, -40, -20, '這裡是我住的大樓。我的車就停在門口。');
  zone('lane', 14, 27, -150, 70, '我們這條巷子，每天都停滿機車。');
  zone('jinmen', -213, 200, -172, -139, '金門街好熱鬧，早餐店阿姨好早就開了。');
  zone('school', -20, 120, -250, -179, '小學生下課好吵，可是會有人偷偷摸我。');
  zone('park', -60, 110, 82, 130, '公園的溜滑梯，是我的瞭望台。');
  zone('river', -300, -213, -230, 84, '大漢溪的風好大，鬍鬚都被吹歪了。');

  // ---- interactables (outside) ----
  add({
    name: 'lobbyIn', x: 15.5, z: -30, r: 3.5, label: '搭電梯回家',
    run: (g) => g.travel('flat', '回家囉。'),
  });
  add({
    name: 'breakfast', x: -0.5, z: -143.5, r: 4, label: '聞一聞',
    run: (g) => { g.say('老闆說：「貓咪不能吃蛋餅喔。」好吧。'); g.setMood('curious', 3.5); },
  });
  add({
    name: 'snack', x: -27.5, z: -143.5, r: 4, label: '看菜單',
    run: (g) => { g.say('滷肉飯、燙青菜……我只看得懂「魚丸湯」。'); g.setMood('curious', 3.5); },
  });
  add({
    name: 'drinks', x: 36, z: -143.5, r: 3.6, label: '點一杯',
    run: (g) => { g.say('店員說貓不能喝珍奶。我只是想看看而已。'); g.setMood('grumpy', 3.5); },
  });
  add({
    name: 'market', x: 58, z: -143.5, r: 4, label: '逛超市',
    run: (g) => { g.say('罐罐放在最下面一排，剛好是我的高度。'); g.setMood('curious', 3.5); },
  });
  add({
    name: 'slide', x: 25, z: 104, y: 3.2, rect: [22, 28, 102.5, 105.5], label: '眺望',
    run: (g) => g.rest({ x: 25, y: 3.2, z: 104, action: 'sit', mood: 'smile', line: '從這裡看得到整條巷子。' }),
  });
  scooters.forEach((s) => add({
    name: 'scooter', x: s.x, z: s.z, y: 3.0, rect: [s.x - 1, s.x + 1, s.z - 1.8, s.z + 1.8], label: '趴在座墊上',
    run: (g) => g.rest({ x: s.x, y: 3.0, z: s.z, action: 'loaf', mood: 'smile', line: '機車座墊被太陽曬得暖暖的。' }),
  }));

  return {
    root, colliders, interactables, zones,
    spawn: flatSpawn,
    places: {
      flat: { pos: flatDoorInside, heading: 0 },
      lobbyOut: { pos: new THREE.Vector3(17.5, 0, -27), heading: Math.PI / 2 },
    },
    carSpot: { pos: new THREE.Vector3(23.5, 0, -25.8), heading: Math.PI },
    isIndoors: (p) => p.x < HOME.x + 100,
    homeBlock,
  };
}
