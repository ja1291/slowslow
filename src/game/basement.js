import { offerErrand } from './errand.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { HOME } from './world.js';
import { freshHouse } from './build.js';
import { specFor } from './sanheyuan.js';

// Digging a basement under the 三合院 (James 2026-12-04). It isn't in any shop: the cat asks a
// building crew (at the 正身's door) to look at it, and they quote a price. Two jobs, one at a
// time, each priced on its own:
//  - 地下室房間: stairs go down from the corner of the 客廳 into a room as big as the house, bare
//    concrete, no windows, to build and furnish like upstairs.
//  - 地下停車場: a ramp down beside the 三合院 for the car and the scooter, a garage below, and
//    the stairs (the same ones) to walk up into the house.
// The dig takes a few game days. Then the vehicles can be told to park down there (選單 → 停車位置).

export const QUOTES = {
  room: { name: '地下室房間', fish: 1800, mats: { brick: 220, cement: 280, wood: 90 }, days: 2, desc: '從客廳角落挖樓梯下去，一整層和房子一樣大的地下室，可以自己隔間、擺家具。' },
  garage: { name: '地下停車場', fish: 2600, mats: { cement: 420, brick: 160, wood: 40, glass: 6 }, days: 3, desc: '三合院左邊挖一條車道斜坡下去，車子和機車都停得進去，裡面有樓梯走上客廳。' },
};
const MAT_NAME = { brick: '磚塊', cement: '水泥', wood: '木板', glass: '玻璃', paint: '油漆' };
// the stairwell, in flat-local coordinates: the back-right corner of the 客廳 by the front door
export const STAIR = [9.4, 13.6, -9.8, -6.6];
// ...and in the 正身 itself: the same corner of whatever size the house in front of us is (the
// enlarged 正身's east wall is at x 22, so its stairwell is 8 further out. James 2026-12-06 三合院擴建)
const homeStair = (h) => specFor(h, 'home')?.stair || STAIR;
export const GARAGE = new THREE.Vector3(HOME.x - 600, 0, 0);
const GW = 64;
const GD = 44;

export function createBasement(scene, { world, city, save, game, thoughts, realty, home, build, player, clock, dom }) {
  if (!save.data.basement) save.update({ basement: { room: false, garage: false, roomData: null, busy: null } });
  const B = () => save.data.basement;
  const H = HOME.x;
  // The stair of the layout that is showing (James 2026-12-06 三合院擴建): the 正身 and the basement
  // room can be different sizes now, and both ends use the same spot to arrive at and the same
  // thing to press, so it is read from the house every time, never kept.
  const st = () => save.data.house?.stair || STAIR;
  const sx = () => (st()[0] + st()[1]) / 2;
  const sz = () => (st()[2] + st()[3]) / 2;
  const any = () => B().room || B().garage;
  // 三合院整體擴建 (James 2026-12-06 三合院擴建, reno.js): made after this file and handed over. Its
  // card heads the crew's quote; while it runs the crew digs nothing, and the garage's stairs do
  // not lead up into the house (it is closed) but out by the ramp.
  let reno = null;

  // ---- the stairwell in the flat: down in the 三合院, up in the basement room ----
  const stairs = new THREE.Group();
  scene.add(stairs);
  function drawStairs() {
    for (const c of [...stairs.children]) stairs.remove(c);
    const a = realty.active;
    stairs.visible = any() && (a === 'home' || a === 'basement');
    setStairTop();
    if (!stairs.visible) return;
    const STAIR = st(); // (of the layout being drawn: the 正身's, or the basement room's own)
    const sx = (STAIR[0] + STAIR[1]) / 2;
    const sz = (STAIR[2] + STAIR[3]) / 2;
    const w = STAIR[1] - STAIR[0];
    const d = STAIR[3] - STAIR[2];
    const box = (bw, bh, bd, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(H + x, y, z); m.receiveShadow = true; stairs.add(m); return m; };
    const wood = toon('#8a5a3a');
    if (a === 'home') {
      // a dark opening with steps going down and a rail round it
      box(w, 0.05, d, sx, 0.02, sz, new THREE.MeshBasicMaterial({ color: '#1c1a18' }));
      for (let k = 0; k < 5; k++) box(w - 0.6, 0.08, 0.6, sx, 0.05 - k * 0.01, STAIR[2] + 0.4 + k * 0.6, toon(k % 2 ? '#6e4628' : '#7a5232'));
      for (const x of [STAIR[0], STAIR[1]]) box(0.12, 1.4, d, x, 0.7, sz, wood);
      box(w, 1.4, 0.12, sx, 0.7, STAIR[3], wood);
    } else {
      // steps climbing up to a hatch in the ceiling
      for (let k = 0; k < 7; k++) box(w - 0.4, 0.6 + k * 0.6, 0.45, sx, (0.6 + k * 0.6) / 2, STAIR[3] - 0.25 - k * 0.45, toon(k % 2 ? '#9a9a96' : '#a8a8a4'));
    }
  }

  // ---- the garage: a concrete hall far from the city, with a ramp at one end ----
  const gar = new THREE.Group();
  gar.position.copy(GARAGE);
  scene.add(gar);
  const garSolids = [];
  const gbox = (w, h, d, x, y, z, mat, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = true;
    gar.add(m);
    if (solid) garSolids.push({ min: new THREE.Vector3(GARAGE.x + x - w / 2, y - h / 2, GARAGE.z + z - d / 2), max: new THREE.Vector3(GARAGE.x + x + w / 2, y + h / 2, GARAGE.z + z + d / 2), enabled: true, occluder: h > 3 });
    return m;
  };
  {
    const fc = document.createElement('canvas');
    fc.width = fc.height = 64;
    const g = fc.getContext('2d');
    g.fillStyle = '#9c9b96';
    g.fillRect(0, 0, 64, 64);
    for (let k = 0; k < 60; k++) { g.fillStyle = k % 2 ? '#94938e' : '#a6a59f'; g.fillRect((k * 23) % 64, (k * 37) % 64, 2, 1); }
    const t = new THREE.CanvasTexture(fc);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(GW / 8, GD / 8);
    t.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t }));
    floor.position.y = 0.01;
    gar.add(floor);
    const wallMat = toon('#c9c7c0');
    gbox(GW, 7, 1, 0, 3.5, -GD / 2, wallMat);
    gbox(1, 7, GD, -GW / 2, 3.5, 0, wallMat);
    gbox(1, 7, GD, GW / 2, 3.5, 0, wallMat);
    gbox(GW / 2 - 6, 7, 1, -GW / 4 - 3, 3.5, GD / 2, wallMat);
    gbox(GW / 2 - 6, 7, 1, GW / 4 + 3, 3.5, GD / 2, wallMat);
    // the ramp going up and out, between the two front walls
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(11, 0.6, 16), toon('#8e8d88'));
    ramp.position.set(0, 3, GD / 2 + 7);
    ramp.rotation.x = -0.38;
    gar.add(ramp);
    for (const x of [-5.8, 5.8]) gbox(0.6, 7, 16, x, 3.5, GD / 2 + 7, wallMat);
    gbox(12, 7, 1, 0, 3.5, GD / 2 + 15.5, wallMat);
    // pillars, bay lines, lights
    for (const x of [-16, 0, 16]) for (const z of [-6, 8]) gbox(1.4, 7, 1.4, x, 3.5, z, toon('#d8d6cf'));
    for (let k = -3; k <= 3; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2f0e8' })); l.position.set(k * 8, 0.02, -GD / 2 + 6); gar.add(l); }
    for (let k = -3; k <= 3; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2f0e8' })); l.position.set(k * 8, 0.02, GD / 2 - 9); gar.add(l); }
    for (const x of [-20, 0, 20]) { const lt = new THREE.PointLight('#fff3d8', 30, 40, 1.5); lt.position.set(x, 6, 0); gar.add(lt); }
    // the stair door up to the house
    gbox(3, 4.2, 0.4, -GW / 2 + 6, 2.1, -GD / 2 + 0.7, toon('#3f7a5a'), false);
    city.addColliders(garSolids);
    world.colliders.push(...garSolids.filter((s) => s.occluder));
  }
  gar.visible = false;
  const garageIn = { pos: new THREE.Vector3(GARAGE.x, 0, GARAGE.z + GD / 2 - 16), heading: Math.PI };
  const garageStair = { pos: new THREE.Vector3(GARAGE.x - GW / 2 + 6, 0, GARAGE.z - GD / 2 + 3.5), heading: 0 };
  realty.extraSpots.garage = { car: { pos: new THREE.Vector3(GARAGE.x - 8, 0, GARAGE.z - GD / 2 + 6), heading: Math.PI }, moto: { pos: new THREE.Vector3(GARAGE.x + 8, 0, GARAGE.z - GD / 2 + 6), heading: Math.PI } };
  world.places.garageStair = garageStair;
  world.places.stairTop = { pos: new THREE.Vector3(H + sx() - 3.2, 0, sz() + 2.4), heading: Math.PI / 2 };
  // where the cat steps off the stairs, in the layout that is showing now
  function setStairTop() { world.places.stairTop?.pos.set(H + sx() - 3.2, 0, sz() + 2.4); }

  // ---- the ramp outside, on the left of the 三合院 ----
  // (James 2026-12-05: centred at x -19.2, not -21, so its walls (x -23.9..-14.5) clear the shop row at x -24 and the 護龍 at -14;
  // the 動物區 behind it moved back to start at z 15.5)
  // (James 2026-12-06 三合院擴建: once the house is enlarged the wing comes out to x -18.2, so the
  // ramp is narrowed to x -23.8..-18.4 with thin walls and a 5-wide slope: sanheyuan.js homeDims
  // `ramp`. It is meshes only, nothing to collide with; driving down is the fade below.)
  const fr = world.homeFrame;
  const RD = fr?.dims?.ramp || { RX: -19.2, slope: 8, wallAt: 4.4, wallT: 0.6, back: 8.8, door: 7, fenceAt: 4.5, pit: 8.6, gate: null };
  const RX = RD.RX;
  const outside = new THREE.Group();
  scene.add(outside);
  let rampTop = null;
  let rampOut = null;
  // Enlarged house: the slot between the 五金行 and the wing is too tight to steer into, so the
  // autopilot parks on the open apron in front of the left wing's gable instead (rampGate) and
  // 「開進地下停車場」 is offered there as well as at the top of the ramp
  let rampGate = null;
  function drawOutside() {
    for (const c of [...outside.children]) outside.remove(c);
    if (!fr) return;
    const busy = B().busy;
    const show = B().garage || busy?.kind === 'garage';
    if (!show) return;
    const [ax, az] = fr.at(RX, fr.front + 2);
    const [bx, bz] = fr.at(RX, fr.front + 14);
    const ang = Math.atan2(bx - ax, bz - az);
    const g = new THREE.Group();
    g.position.set((ax + bx) / 2, 0, (az + bz) / 2);
    g.rotation.y = ang;
    outside.add(g);
    if (busy && !B().garage) {
      // a construction fence round the hole while they dig
      const fence = toon('#f2c230');
      for (const [x, z, w, d] of [[-RD.fenceAt, 0, 0.3, 12], [RD.fenceAt, 0, 0.3, 12], [0, -6, RD.fenceAt * 2, 0.3], [0, 6, RD.fenceAt * 2, 0.3]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, d), fence); m.position.set(x, 0.8, z); g.add(m); }
      const pit = new THREE.Mesh(new THREE.PlaneGeometry(RD.pit, 11.4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#6b5a44' }));
      pit.position.y = 0.04;
      g.add(pit);
      return;
    }
    // the ramp: a dark slope going down, low walls either side, a sign
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(RD.slope, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3b3a37' }));
    slope.position.y = 0.05;
    g.add(slope);
    for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(RD.slope, 0.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2c230' })); s.position.set(0, 0.06, -5 + k * 2); g.add(s); }
    for (const x of [-RD.wallAt, RD.wallAt]) { const w = new THREE.Mesh(new THREE.BoxGeometry(RD.wallT, 1, 12), toon('#c9c7c0')); w.position.set(x, 0.5, 0); g.add(w); }
    const back = new THREE.Mesh(new THREE.BoxGeometry(RD.back, 3.6, 0.6), toon('#c9c7c0'));
    back.position.set(0, 1.8, 6.3);
    g.add(back);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(RD.door, 3), new THREE.MeshBasicMaterial({ color: '#141414' }));
    door.position.set(0, 1.6, 5.95);
    door.rotation.y = Math.PI;
    g.add(door);
    rampTop = new THREE.Vector3(ax, 0, az);
    const [ox, oz] = fr.at(RX, fr.front - 12);
    rampOut = { pos: new THREE.Vector3(ox, 0, oz), heading: ang + Math.PI };
    if (RD.gate) { const [gx, gz] = fr.at(RD.gate[0], fr.front + RD.gate[1]); rampGate = new THREE.Vector3(gx, 0, gz); }
  }

  // ---- the crew's quote ----
  const pick = dom.panel;
  function lackOf(q) {
    const m = save.data.mats || {};
    return Object.entries(q.mats).filter(([k, n]) => (m[k] || 0) < n).map(([k, n]) => `${MAT_NAME[k]} ${n - (m[k] || 0)}`);
  }
  function openQuote() {
    if (reno?.closing) return; // (the crew has just started on the whole house: nothing opens in those seconds)
    const busy = B().busy || (reno?.busy() ? { kind: 'sanheyuan' } : null);
    // (the crew's greeting first, then the 三合院's card, then the dig quotes. James 2026-12-06 三合院擴建)
    // (while the second floor is built the greeting names it; once it is finished, it says to open it first. James 2026-12-06 三合院擴建)
    const card = reno?.cardHtml() || '';
    let html = card ? `<p>施工隊：${reno.busy() ? (reno.jobName?.() === '三合院加蓋二樓' ? (reno.crewLabel?.() ? '二樓已經蓋好了，先看看二樓，地下室再接著做。' : '三合院正在加蓋二樓，地下室要等這邊做完。') : '三合院這邊還在忙，地下室要等這邊做完。') : '三合院和地下室我們都看過了，報價如下。'}一次只能做一項喔。</p>${card}<p><b>地下室</b></p>` : `<p>施工隊：${reno ? '地下室' : ''}我們看過了，報價如下。一次只能做一項喔。</p>`;
    for (const [k, q] of Object.entries(QUOTES)) {
      const done = B()[k];
      const lack = lackOf(q);
      const can = !done && !busy && save.data.fish >= q.fish; // short of materials → 跑跑腿 (James 2026-12-05)
      html += `<div class="quote"><b>${q.name}${done ? '（已完成）' : busy?.kind === k ? '（施工中）' : ''}</b><small>${q.desc}</small><small>售價 ${q.fish} 條・消耗 ${Object.entries(q.mats).map(([m, n]) => `${MAT_NAME[m]} ${n}`).join('、')}・工期 ${q.days} 天</small>${!done && lack.length ? `<small class="warn">材料還差：${lack.join('、')}</small>` : ''}${!done && save.data.fish < q.fish ? `<small class="warn">小魚乾持有 ${save.data.fish}，還差 ${q.fish - save.data.fish}</small>` : ''}<button class="chip ${can ? 'buy' : ''}" data-k="${k}" ${can ? '' : 'disabled'}>${done ? '已完成' : busy ? (busy.kind === k ? '施工中' : '等另一項做完') : '開工'}</button></div>`;
    }
    html += '<button class="chip" data-k="x">再想想</button>';
    pick.innerHTML = html;
    pick.classList.add('show');
    pick.querySelectorAll('button').forEach((b) => { b.onclick = () => { pick.classList.remove('show'); if (b.dataset.k !== 'x') start(b.dataset.k); }; });
    reno?.wire(pick, openQuote); // (its own buttons, after the ones above)
  }
  function start(k) {
    const q = QUOTES[k];
    if (reno?.busy()) { thoughts.say(`師傅還在忙${reno.jobName?.() || '三合院整體擴建'}，等那邊完工再來。`); return; } // (加蓋二樓 as well. James 2026-12-06 三合院擴建)
    if (B().busy || B()[k] || save.data.fish < q.fish) return;
    if (lackOf(q).length) { offerErrand(q.mats, { then: () => start(k) }); return; }
    save.addFish(-q.fish);
    const m = save.data.mats;
    for (const [mk, n] of Object.entries(q.mats)) m[mk] -= n;
    B().busy = { kind: k, done: clock.total + q.days * 1440 };
    save.update({ basement: B(), mats: m });
    save.flush();
    drawOutside();
    thoughts.say(`施工隊開工了！${q.name}大概 ${q.days} 天後完成。`);
  }
  function finish() {
    const k = B().busy.kind;
    B().busy = null;
    B()[k] = true;
    // the stairwell in the 三合院: anything standing there goes into storage
    const hh = realty.homeHouse();
    if (hh) hh.stair = homeStair(hh);
    if (realty.active === 'home') { const n = home.clearRect(hh?.stair || STAIR); build.reload(); if (n) thoughts.say(`樓梯口那邊的 ${n} 件家具先收進倉庫了。`); }
    if (k === 'room' && !B().roomData) {
      const h = freshHouse();
      Object.assign(h, { noFixed: true, noWindows: true, noDoor: true, stair: STAIR });
      B().roomData = { house: h, homeItems: [], wall: 'plain' };
    }
    save.update({ basement: B() });
    drawOutside();
    drawStairs();
    thoughts.say(k === 'room' ? '地下室挖好了！客廳角落的樓梯可以走下去。' : '地下停車場完工了！三合院左邊的車道開下去就是。選單「停車位置」可以設定停在地下室。');
  }

  // ---- interactions ----
  // the crew: at the 正身's door outside
  if (fr) {
    const [cx0, cz0] = fr.dims?.crew || [-5, 10]; // (by the 正身's door, wherever that is at this size)
    const [qx, qz] = fr.at(cx0, fr.front + cz0);
    // (the second floor finished and not yet opened: the crew's label says so. James 2026-12-06 三合院擴建)
    world.interactables.push({ name: 'basementCrew', x: qx, z: qz, y: 0, r: 2.6, get label() { return reno?.crewLabel?.() || '找施工隊（擴建、地下室）'; }, run: openQuote });
  }
  // the stairs inside: down from the 三合院, up from the basement
  function chooseDown() {
    const opts = [];
    if (B().room) opts.push(['地下室房間', () => goDown('room')]);
    if (B().garage) opts.push(['地下停車場', () => goDown('garage')]);
    if (opts.length === 1) { opts[0][1](); return; }
    pick.innerHTML = `<p>要去哪裡？</p>${opts.map(([n], i) => `<button class="chip buy" data-i="${i}">${n}</button>`).join('')}<button class="chip" data-i="x">算了</button>`;
    pick.classList.add('show');
    pick.querySelectorAll('button').forEach((b) => { b.onclick = () => { pick.classList.remove('show'); if (b.dataset.i !== 'x') opts[+b.dataset.i][1](); }; });
  }
  function goDown(where) {
    if (where === 'room') {
      realty.switchTo('basement');
      drawStairs(); // (also moves stairTop to the basement's own stair, before the fade lands there)
      game.travel('stairTop', '地下室，涼涼的。');
    } else {
      game.travel('garageStair', '地下停車場。');
    }
  }
  function goUp() {
    if (realty.active !== 'home') realty.switchTo('home');
    drawStairs();
    game.travel('stairTop', '回到客廳。');
  }
  world.interactables.push({
    name: 'stairs', get x() { return H + sx(); }, get z() { return sz() + 2.6; }, y: 0, r: 2.4,
    get label() { return realty.active === 'basement' ? '上樓（客廳）' : '下樓（地下室）'; },
    enabled: () => any() && world.isFlat(player.pos) && (realty.active === 'home' || realty.active === 'basement'),
    run: () => (realty.active === 'basement' ? goUp() : chooseDown()),
  });
  // (while the whole house is being enlarged the stairs come out by the ramp, at the house's door:
  // world.places.homeOut is reno.js's. James 2026-12-06 三合院擴建)
  world.interactables.push({
    name: 'garageUp', x: garageStair.pos.x, z: garageStair.pos.z - 1.5, y: 0, r: 2.6,
    get label() { return reno?.closed() ? '走車道上去（樓上施工中）' : '走樓梯上樓（客廳）'; }, // (closed: the tier-1 job only; while the second floor is built the stairs lead up as usual)
    enabled: () => B().garage,
    run: () => (reno?.closed() && world.places.homeOut ? game.travel('homeOut', '樓上在施工，從車道走上去。') : goUp()),
  });

  // driving: down the ramp from outside, up the ramp from the garage
  const driveItem = { name: 'ramp', label: '', run: null };
  function rampItem(ride) {
    if (!ride || !B().garage) return null;
    const p = ride.object.position;
    if ((rampTop && Math.hypot(p.x - rampTop.x, p.z - rampTop.z) < 7) || (rampGate && Math.hypot(p.x - rampGate.x, p.z - rampGate.z) < 7)) {
      driveItem.label = '開進地下停車場';
      driveItem.run = () => { game.fade?.(() => { ride.place(garageIn.pos.x, garageIn.pos.z, garageIn.heading); }) ?? ride.place(garageIn.pos.x, garageIn.pos.z, garageIn.heading); thoughts.say('開下斜坡，進地下停車場。'); };
      return driveItem;
    }
    if (Math.abs(p.x - GARAGE.x) < GW && Math.hypot(p.x - GARAGE.x, p.z - (GARAGE.z + GD / 2 - 4)) < 7) {
      driveItem.label = '開上地面';
      driveItem.run = () => { const o = rampOut; if (!o) return; game.fade?.(() => { ride.place(o.pos.x, o.pos.z, o.heading); }) ?? ride.place(o.pos.x, o.pos.z, o.heading); thoughts.say('開上地面，出發！'); };
      return driveItem;
    }
    return null;
  }

  let tick = 0;
  function update(dt) {
    gar.visible = B().garage && Math.abs(player.pos.x - GARAGE.x) < 200 && Math.abs(player.pos.z - GARAGE.z) < 200;
    tick -= dt;
    if (tick > 0) return;
    tick = 2;
    if (B().busy && clock.total >= B().busy.done) finish();
  }
  // a garage counts as indoors-but-drivable: show it while the cat (or its car) is there
  drawOutside();
  drawStairs();
  // the 三合院's stairwell is reserved even before the layout is next swapped in
  if (any()) { const hh = realty.homeHouse(); if (hh) hh.stair = homeStair(hh); }
  return {
    update, rampItem, drawStairs, openQuote,
    setReno: (r) => { reno = r; },
    names: Object.fromEntries(Object.entries(QUOTES).map(([k, q]) => [k, q.name])), // (what a dig is called, for 「師傅還在忙○○」)
    get rampTop() { return rampTop; },
    get rampGate() { return rampGate; }, // where the autopilot parks for the garage once the house is enlarged (else null)
    get rampOut() { return rampOut; },
    get state() { return B(); },
    inGarage: (p) => Math.abs(p.x - GARAGE.x) < GW && Math.abs(p.z - GARAGE.z) < GD + 20,
    debugFinish: (k) => { B().busy = { kind: k, done: 0 }; finish(); },
  };
}
