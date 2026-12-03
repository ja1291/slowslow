import * as THREE from 'three';
import { toon } from '../parts.js';

// Blockout world: 林慢慢's home, the arcade (騎樓) outside the door, the road, and a row of shops
// across the street. Everything is boxes for now; James will send photos to model the home later.
//
// Scale: the cat is ~1.75 units tall. The world is a "toy" scale, about half of real proportions,
// so the street stays walkable: a scooter is ~7 units long, the road ~14 units wide.
// Axes: +x east, -z north. The camera looks north, so "up" on the joystick walks north.

const COLORS = {
  tile: '#eeeae2', grout: '#d2ccc0', wall: '#efe9dd', wallTrim: '#d8cfbf',
  bed: '#b78f6a', duvet: '#f3efe6', rug: '#c9c9c7', wood: '#c79a68', bag: '#c4a074',
  arcadeTile: '#c9a99a', arcadeGrout: '#b1907f', pillar: '#e6dfd2', road: '#6e6f73', lane: '#f2f2ee',
  curb: '#bdb8ae', sidewalk: '#cfcac0', shutter: '#9fa4a8', facade: '#e3dccd',
  scooterA: '#d8564c', scooterB: '#4f86c6', seat: '#2f3036', tire: '#2b2b2b',
  breakfast: '#f0c35a', drinks: '#7bc0a3', mrt: '#3e6fb0', counter: '#ffffff', door: '#8a6a4a',
};

function tileTexture(base, grout, repeatX, repeatY) {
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
  t.repeat.set(repeatX, repeatY);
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

export function createWorld(scene) {
  const colliders = [];   // { min, max, occluder?, mesh?, enabled }
  const interactables = [];
  const zones = [];
  const root = new THREE.Group();
  scene.add(root);
  const matCache = new Map();
  const mat = (color) => {
    if (!matCache.has(color)) matCache.set(color, toon(color));
    return matCache.get(color);
  };

  // box with its bottom at y, centred on x/z; solid unless opts.solid === false
  function box(x, z, w, d, h, color, opts = {}) {
    const y = opts.y ?? 0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material ?? mat(color));
    m.position.set(x, y + h / 2, z);
    m.castShadow = opts.shadow !== false;
    m.receiveShadow = true;
    root.add(m);
    let col = null;
    if (opts.solid !== false) {
      col = {
        min: new THREE.Vector3(x - w / 2, y, z - d / 2),
        max: new THREE.Vector3(x + w / 2, y + h, z + d / 2),
        occluder: !!opts.occluder, mesh: m, enabled: true, name: opts.name,
      };
      colliders.push(col);
    } else if (opts.occluder) {
      colliders.push({ min: new THREE.Vector3(x - w / 2, y, z - d / 2), max: new THREE.Vector3(x + w / 2, y + h, z + d / 2), occluder: true, mesh: m, enabled: false });
    }
    return { mesh: m, col };
  }

  function floor(x, z, w, d, material, y = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.001, z);
    m.receiveShadow = true;
    root.add(m);
    return m;
  }

  function sign(text, x, y, z, w, h, bg, fg) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg) }));
    m.position.set(x, y, z);
    root.add(m);
    return m;
  }

  function wall(x, z, w, d, h, opts = {}) {
    return box(x, z, w, d, h, COLORS.wall, { occluder: true, ...opts });
  }

  // ======================= HOME =======================
  // interior x -14..14, z -10..10; no south wall so the camera can look in
  floor(0, 0, 28, 20, new THREE.MeshLambertMaterial({ map: tileTexture(COLORS.tile, COLORS.grout, 7, 5) }));
  wall(-14.5, 0, 1, 21, 9);
  wall(14.5, 0, 1, 21, 9);
  wall(-8.5, -10.5, 12, 1, 9);  // north wall, west of the door
  wall(8.5, -10.5, 12, 1, 9);   // north wall, east of the door
  wall(0, -10.5, 5, 1, 3, { y: 6 }); // lintel above the door
  // front door (closed until the cat asks to go out)
  const door = box(0, -10.4, 5, 0.6, 6, COLORS.door, { name: 'door', occluder: true });
  // window on the north wall, east side, with the hammock hooked under it
  box(9, -10.05, 6, 0.2, 4, '#bfe0f2', { y: 4.5, solid: false, shadow: false });
  box(9, -10, 6.6, 0.3, 0.3, COLORS.wallTrim, { y: 4.3, solid: false });
  const hammock = box(9, -8.9, 4.4, 2.2, 0.3, '#9b7b5f', { y: 5.8, name: 'hammock' });
  box(9, -8.9, 4.6, 2.3, 0.15, COLORS.wood, { y: 5.65, solid: false });
  // cabinet below the window: the step up to the hammock
  box(9.5, -5.5, 3, 2.2, 3.1, COLORS.wood, { name: 'cabinet' });
  // bed with a white duvet
  box(-8.5, -5.2, 10, 9, 2.6, COLORS.bed, { name: 'bed' });
  box(-8.5, -5.4, 9.6, 8.2, 0.7, COLORS.duvet, { y: 2.6, name: 'duvet' });
  box(-8.5, -9.2, 9.6, 1.4, 1.2, COLORS.duvet, { y: 2.6, solid: false });
  // grey fluffy rug, paper bag, food bowl
  floor(-4, 3.5, 7, 5, new THREE.MeshLambertMaterial({ color: COLORS.rug }), 0.01);
  const bag = box(4.5, 4, 2.4, 1.8, 2.2, COLORS.bag, { solid: false, name: 'bag' });
  box(11.5, 6.5, 1.6, 1.6, 0.5, '#e8e2d6', { solid: false });
  box(11.5, 6.5, 1.1, 1.1, 0.55, '#a0764a', { solid: false });

  // ======================= OUTSIDE =======================
  // arcade (騎樓) z -18..-11
  floor(0, -14.5, 76, 7, new THREE.MeshLambertMaterial({ map: tileTexture(COLORS.arcadeTile, COLORS.arcadeGrout, 38, 4) }));
  // neighbouring shopfronts along the same wall as the home, with roller shutters
  [[-26, '#a6aaad'], [26, '#9aa0a5']].forEach(([x, c]) => {
    wall(x, -10.5, 23, 1, 9, { material: mat(c) });
  });
  [-32, -20, -8, 8, 20, 32].forEach((x) => box(x, -17.2, 1.4, 1.4, 12, COLORS.pillar));
  // curb, road, lane markings
  box(0, -18.4, 76, 0.8, 0.35, COLORS.curb);
  floor(0, -25.5, 76, 13.4, new THREE.MeshLambertMaterial({ color: COLORS.road }), -0.0005);
  for (let x = -36; x < 38; x += 6) box(x, -25.5, 3, 0.4, 0.02, COLORS.lane, { solid: false, shadow: false });
  for (let z = -31; z <= -20; z += 1.6) box(0, z, 6, 0.8, 0.02, COLORS.lane, { solid: false, shadow: false });
  // far sidewalk z -32..-40
  box(0, -32.4, 76, 0.8, 0.35, COLORS.curb);
  floor(0, -36.5, 76, 8, new THREE.MeshLambertMaterial({ map: tileTexture(COLORS.sidewalk, '#b9b4aa', 38, 4) }));
  // shops along the far side
  box(0, -41, 76, 1, 16, COLORS.facade);
  box(-19, -40.4, 14, 0.4, 7, COLORS.breakfast, { solid: false });
  sign('早餐店', -19, 9, -40.2, 10, 2.5, '#d9452f');
  const breakfastCounter = box(-19, -38.6, 10, 1.6, 2.4, COLORS.counter, { name: 'breakfast' });
  box(-1, -40.4, 10, 0.4, 7, COLORS.drinks, { solid: false });
  sign('手搖飲', -1, 9, -40.2, 8, 2.5, '#2f7d5f');
  const drinkCounter = box(-1, -38.6, 7, 1.6, 2.4, COLORS.counter, { name: 'drinks' });
  // MRT entrance: a small kiosk with the stairs going down behind a dark opening
  box(20, -38.5, 12, 4, 0.3, '#7a7c80', { y: 7.5, solid: false });
  box(14.5, -38.5, 0.6, 4, 7.5, '#7a7c80');
  box(25.5, -38.5, 0.6, 4, 7.5, '#7a7c80');
  box(20, -40.2, 9, 0.4, 6, '#2b2d33', { solid: false });
  sign('捷運站', 20, 9, -38.3, 8, 2, COLORS.mrt);
  // parked scooters at the road edge (the seats are jumpable)
  const scooters = [];
  [[-28, COLORS.scooterA], [-15, COLORS.scooterB], [12, COLORS.scooterA], [27, '#e0c45c']].forEach(([x, c]) => {
    box(x, -20.2, 6.5, 2, 2.4, c, { name: 'scooter' });
    box(x - 0.6, -20.2, 3.2, 1.6, 0.6, COLORS.seat, { y: 2.4, name: 'scooterSeat' });
    box(x + 3.1, -20.2, 0.6, 1.4, 4.2, c);
    box(x + 2.8, -20.2, 0.3, 4, 0.3, COLORS.seat, { y: 4.2, solid: false });
    scooters.push({ x, z: -20.2, top: 3.0 });
  });
  // ---- surroundings: only for looking at when zoomed out (not walkable yet) ----
  // ground beyond the block, and a ring of apartment blocks so the city has a horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: '#b9b8b2' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.02, -15);
  ground.receiveShadow = true;
  root.add(ground);
  const FACADES = ['#e3dccd', '#d6d3cc', '#cfc6b6', '#e8e1d3', '#bfc3c4', '#d9cfbd', '#c8beb0'];
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const block = (x, z, w, d) => {
    const h = 14 + Math.floor(rand() * 5) * 7; // 4–8 storey walk-ups and a few taller blocks
    box(x, z, w, d, h, FACADES[Math.floor(rand() * FACADES.length)], { solid: false, shadow: false });
    // rooftop water tanks, very Taiwan
    if (rand() < 0.6) box(x + (rand() - 0.5) * w * 0.5, z + (rand() - 0.5) * d * 0.5, 3, 3, 3, '#d9d9d6', { y: h, solid: false, shadow: false });
  };
  for (let x = -110; x <= 110; x += 22) {
    block(x, -62, 18, 18);    // across the far side (nothing south: the camera lives there)
  }
  for (let z = -62; z <= -18; z += 22) {
    block(-70, z, 18, 18);
    block(70, z, 18, 18);
  }
  // the home block itself, upstairs from the ground floor
  box(0, 0, 76, 22, 18, '#ddd5c6', { y: 9.01, solid: false, occluder: true, shadow: false });

  // world bounds (invisible)
  const bound = (x, z, w, d) => colliders.push({ min: new THREE.Vector3(x - w / 2, 0, z - d / 2), max: new THREE.Vector3(x + w / 2, 50, z + d / 2), enabled: true });
  bound(-38.5, -15, 1, 60);
  bound(38.5, -15, 1, 60);
  bound(0, 10.6, 30, 1);
  bound(0, -42, 80, 1);
  // outside of the home block, below the neighbours' shops, is solid
  bound(-26, 0, 23, 20);
  bound(26, 0, 23, 20);

  // ======================= ZONES (OS on first entry) =======================
  const zone = (name, x0, x1, z0, z1, line) => zones.push({ name, x0, x1, z0, z1, line, seen: false });
  zone('home', -14, 14, -10, 10, '家裡的磁磚，夏天躺起來涼涼的。');
  zone('arcade', -38, 38, -18, -11, '騎樓好涼，下雨也不怕淋濕。');
  zone('road', -38, 38, -32, -18.8, '車子好多……過馬路要走斑馬線。');
  zone('breakfast', -26, -12, -40, -34, '是蛋餅的味道！');
  zone('drinks', -6, 4, -40, -34, '好多人在排隊，大家都好愛手搖飲。');
  zone('mrt', 14, 26, -40, -34, '聽說搭捷運可以一路到台北。');

  // ======================= INTERACTABLES =======================
  // { x, z, y (height the cat must be near), r (reach) or rect [x0, x1, z0, z1] (stand anywhere on it),
  //   label, enabled?(), run(game) }
  const add = (o) => interactables.push({ y: 0, r: 2.4, ...o });
  add({
    name: 'door', x: 0, z: -9.2, r: 3, label: '出門',
    enabled: () => door.col.enabled,
    run: (g) => {
      // sliding door: tucks into the wall beside the doorway
      door.col.enabled = false;
      door.mesh.position.x = -5.2;
      door.mesh.position.z = -10.75;
      g.say('今天要去哪裡呢？');
      g.setMood('curious', 3);
    },
  });
  add({
    name: 'bed', x: -8.5, z: -5, y: 3.3, rect: [-13.3, -3.7, -9.5, -1.3], label: '鑽進被子',
    run: (g) => g.rest({ x: -8.5, y: 3.3, z: -5, action: 'loaf', mood: 'asleep', line: '被窩是世界上最安全的地方。' }),
  });
  add({
    name: 'hammock', x: 9.5, z: -5.5, y: 3.1, r: 2.6, label: '跳上吊床曬太陽',
    run: (g) => g.rest({ x: 9, y: 6.1, z: -8.9, action: 'loaf', mood: 'smile', line: '窗邊的太陽，是今天最好的位置。', hop: true }),
  });
  add({
    name: 'bag', x: 4.5, z: 4, r: 2.6, label: '坐進紙袋',
    run: (g) => g.rest({ x: 4.5, y: 0.6, z: 4, action: 'sit', mood: 'smile', line: '這個袋子剛剛好是我的尺寸。', hop: true }),
  });
  add({
    name: 'bowl', x: 11.5, z: 6.5, r: 2.2, label: '吃飯',
    run: (g) => g.rest({ x: 11.5, y: 0, z: 4.6, action: 'loaf', mood: 'smile', line: '今天也是乾乾。好吃。', face: 0 }),
  });
  add({
    name: 'breakfast', x: -19, z: -36.5, r: 4, label: '聞一聞',
    run: (g) => { g.say('老闆說：「貓咪不能吃蛋餅喔。」好吧。'); g.setMood('curious', 3.5); },
  });
  add({
    name: 'drinks', x: -1, z: -36.5, r: 3.6, label: '點一杯',
    run: (g) => { g.say('店員說貓不能喝珍奶。我只是想看看而已。'); g.setMood('grumpy', 3.5); },
  });
  add({
    name: 'mrt', x: 20, z: -35.5, r: 3.6, label: '搭捷運',
    run: (g) => { g.say('下一站……好像還沒開通。下次再來。'); g.setMood('sleepy', 3); },
  });
  scooters.forEach((s) => add({
    name: 'scooter', x: s.x - 0.6, z: s.z, y: 3.0, rect: [s.x - 3.2, s.x + 3.2, s.z - 1, s.z + 1], label: '趴在座墊上',
    run: (g) => g.rest({ x: s.x - 0.6, y: 3.0, z: s.z, action: 'loaf', mood: 'smile', line: '機車座墊被太陽曬得暖暖的。' }),
  }));

  return {
    root, colliders, interactables, zones,
    spawn: new THREE.Vector3(1, 0, 3),
  };
}
