import * as THREE from 'three';
import { toon } from '../parts.js';
import { freshHouse } from './build.js';

// Real estate (James 2026-12-04): houses and empty land for sale round the city, sold at 慢慢房屋
// near home. A house comes ready to live in (walls painted, rooms, floors, windows); land is
// cheaper, but the cat hires a crew to put a shell up (materials + wages), then builds the inside
// like the 三合院. Every home the cat owns has its own layout and furniture, all shown in the one
// interior set: walking in through a home's door swaps that home's layout in. The family lives in
// one of them (ask them to move), and the vehicles park at one of them (menu → 停車位置).
//
// Prices, from the game's economy (1 條 ≈ NT$45, about 50 條 a working day): a real 透天 in 板橋
// costs tens of millions, far out of reach, so these are set as long goals instead: a house is
// 2–4 months of work, land 1–1½ months plus the build.

export const BUILD_SHELL = { cost: 400, mats: { brick: 120, cement: 80, wood: 60, glass: 12 } };
const HOUSE_NAMES = ['文化路透天', '民生路兩層樓', '中山路紅磚屋', '新海路小透天', '四維路邊間', '環河路河景屋'];
const LAND_NAMES = ['重陽路空地', '承德路空地', '中正路空地', '溪崑空地'];
const HOUSE_COL = ['#e8d9c0', '#d9c4a8', '#c97a5a', '#e6e2d6', '#cfd8d2', '#e9d2c2'];
// How well fitted a house comes (James 2026-12-04: "內部的格局依照該房子的高級程度，有的需要自行擴建
// 廚房、儲藏室、收藏間、客廳，有的是已經全部預設好，但是相對價格就會比較高"). The rooms a house
// does not come with can be added later like the 三合院's wings (expand.js: about 1600 + 1500 + 900 +
// 1400 條 for the four, and days of waiting), so a house that has them costs about that much more.
export const HOUSE_GRADES = {
  basic: { name: '基本款', rooms: [], text: '只有主屋，廚房、客廳、儲藏室、收藏室都要自己請工人擴建' },
  mid: { name: '附廚房客廳', rooms: ['kitchen', 'living'], text: '附廚房和客廳，儲藏室、收藏室可以自己請工人擴建' },
  full: { name: '全配', rooms: ['kitchen', 'living', 'storage', 'collection'], text: '廚房、客廳、儲藏室、收藏室全部蓋好' },
};
const HOUSE_GRADE = ['basic', 'mid', 'mid', 'basic', 'full', 'full'];
const HOUSE_PRICE = [3200, 4800, 5500, 2900, 7400, 8600];
const LAND_PRICE = [1500, 1800, 1300, 2200];

function signTex(text, bg, fg = '#fff') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 96);
  g.fillStyle = fg;
  g.font = 'bold 40px "Noto Sans TC", "PingFang TC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a lived-in layout for a house bought ready-made: a bedroom partition with a door, a little
// study, wooden floors, painted walls, all windows in
function readyHouse() {
  const h = freshHouse();
  h.noFixed = true;
  h.painted = true;
  h.windows = ['n', 'w', 'e'];
  h.walls = [];
  for (let j = 0; j < 10; j++) h.walls.push(`v,6,${j}`);
  h.doors = ['v,6,5'];
  for (let i = 0; i < 6; i++) h.walls.push(`h,${i},5`);
  h.doors.push('h,2,5');
  h.floor = 'w'.repeat(h.floor.length);
  return h;
}

export function createRealty(scene, { city, world, save, game, home, build, player, thoughts }) {
  const props = [];
  const lots = city.lots;
  lots.filter((l) => /^house\d$/.test(l.purpose)).forEach((l) => { const i = +l.purpose.slice(5); props.push({ id: l.purpose, lot: l, type: 'house', name: HOUSE_NAMES[i], price: HOUSE_PRICE[i], color: HOUSE_COL[i], grade: HOUSE_GRADE[i] }); });
  lots.filter((l) => /^land\d$/.test(l.purpose)).forEach((l) => { const i = +l.purpose.slice(4); props.push({ id: l.purpose, lot: l, type: 'land', name: LAND_NAMES[i], price: LAND_PRICE[i], color: '#e6e2d6', grade: 'basic' }); });
  const agency = { x: 0, z: 0 };
  const homeSpot = world.carSpot.pos.clone();
  const homeHeading = world.carSpot.heading;
  const homeMoto = world.motoSpot ? { pos: world.motoSpot.pos.clone(), heading: world.motoSpot.heading } : null;

  // ---- state ----
  if (!save.data.realty) save.update({ realty: { owned: {}, active: 'home', family: 'home', park: 'home' } });
  const R = () => save.data.realty;
  const owned = (id) => id === 'home' || !!R().owned[id];
  const built = (id) => id === 'home' || (id === 'basement' ? !!save.data.basement?.room : id === 'garage' ? !!save.data.basement?.garage : !!R().owned[id]?.built);
  // Rooms added to a house (James 2026-12-04: the 護龍 wings of the 三合院, the extra rooms of a
  // bought house) are layouts of their own, shown in the same interior set: the id of one is
  // `${house}:${room}`, e.g. 'home:kitchen'. Its data lives in R().rooms[house][room].
  const baseOf = (id) => String(id).split(':')[0];
  const roomOf = (id) => String(id).split(':')[1] || null;
  const roomNames = {};
  const nameOf = (id) => {
    const b = baseOf(id);
    const n = b === 'home' ? '三合院' : b === 'basement' ? '地下室' : b === 'garage' ? '地下停車場' : props.find((p) => p.id === b)?.name || b;
    const r = roomOf(id);
    return r ? `${n}・${roomNames[r] || r}` : n;
  };

  // ---- the buildings ----
  for (const p of props) {
    const l = p.lot;
    const g = new THREE.Group();
    g.position.set(l.x, 0, l.z);
    g.rotation.y = Math.atan2(-l.nx, -l.nz); // local +z faces the road
    scene.add(g);
    p.group = g;
    p.solids = [];
    g.updateMatrixWorld(true);
    const W = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld);
    p.door = W(0, l.d / 2 - 2.5);
    p.inside = W(0, l.d / 2 + 1.5);
    const kerb = W(6, l.d / 2 + 2.5);
    p.park = { pos: kerb, heading: g.rotation.y + Math.PI / 2 };
    p.motoPark = { pos: W(-7, l.d / 2 + 2.2), heading: g.rotation.y + Math.PI / 2 };
  }
  function solidBox(p, x, z, w, d, h) {
    const g = p.group;
    const c = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld);
    const ex = Math.abs(Math.cos(g.rotation.y)) * w / 2 + Math.abs(Math.sin(g.rotation.y)) * d / 2;
    const ez = Math.abs(Math.sin(g.rotation.y)) * w / 2 + Math.abs(Math.cos(g.rotation.y)) * d / 2;
    const s = { min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, h, c.z + ez), enabled: true };
    p.solids.push(s);
    city.addColliders([s]);
  }
  function clear(p) {
    for (const c of [...p.group.children]) { p.group.remove(c); c.traverse?.((o) => o.geometry?.dispose()); }
    for (const s of p.solids) city.solids.remove(s, s.min.x, s.min.z, s.max.x, s.max.z);
    p.solids = [];
  }
  function draw(p) {
    clear(p);
    const g = p.group;
    const l = p.lot;
    const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const mine = owned(p.id);
    const standing = p.type === 'house' || built(p.id);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: standing ? '#cfc9bd' : '#b8a27a' }));
    ground.position.y = 0.03;
    g.add(ground);
    if (standing) {
      // a two-storey 透天 with a roof terrace
      const wall = toon(p.color);
      const trim = toon('#8a8f96');
      box(18, 12, 14, 0, 6, -1, wall);
      box(18.4, 0.5, 14.4, 0, 6.1, -1, trim);
      box(18.6, 1.2, 14.6, 0, 12.6, -1, toon('#b8473a'));
      box(3, 4.2, 0.3, 0, 2.1, 6.05, toon('#6e4628'));
      for (const x of [-6, 6]) { box(3.6, 2.6, 0.2, x, 3.4, 6.05, new THREE.MeshLambertMaterial({ color: '#bcd8e6' })); box(3.6, 2.6, 0.2, x, 9, 6.05, new THREE.MeshLambertMaterial({ color: '#bcd8e6' })); }
      box(3.6, 2.6, 0.2, 0, 9, 6.05, new THREE.MeshLambertMaterial({ color: '#bcd8e6' }));
      box(18, 0.3, 3, 0, 6.6, 7.4, trim); // the little awning over the door
      solidBox(p, 0, -1, 18, 14, 12);
    } else {
      // bare land: a low fence round it
      for (const [x, z, w, d] of [[0, -l.d / 2 + 0.5, l.w - 2, 0.3], [-l.w / 2 + 0.5, 0, 0.3, l.d - 2], [l.w / 2 - 0.5, 0, 0.3, l.d - 2]]) box(w, 1.2, d, x, 0.6, z, toon('#9aa0a8'));
      if (mine) {
        for (const x of [-5, 5]) box(0.4, 4, 0.4, x, 2, 0, toon('#c9a24a'));
        box(10.4, 0.4, 0.4, 0, 4, 0, toon('#c9a24a'));
      }
    }
    // the sign: 售 (for sale) or whose it is
    const label = mine ? (R().rent?.[p.id] ? '出租中' : p.id === R().family ? '我們家' : '小咪的家') : p.type === 'house' ? `售 ${p.price}條` : `售 空地 ${p.price}條`;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), new THREE.MeshBasicMaterial({ map: signTex(label, mine ? '#5fa86a' : '#c0392b'), side: THREE.DoubleSide }));
    sign.position.set(l.w / 2 - 3, 3.6, l.d / 2 - 1);
    g.add(sign);
    box(0.25, 3, 0.25, l.w / 2 - 3, 1.5, l.d / 2 - 1.1, toon('#6b5a4a'));
  }
  props.forEach(draw);

  // ---- 慢慢房屋, the agency ----
  const agencyLot = lots.find((l) => l.purpose === 'agency');
  if (agencyLot) {
    const l = agencyLot;
    const g = new THREE.Group();
    g.position.set(l.x, 0, l.z);
    g.rotation.y = Math.atan2(-l.nx, -l.nz);
    scene.add(g);
    const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    box(14, 7, 9, 0, 3.5, -1, toon('#f1ece2'));
    box(14.4, 0.6, 9.4, 0, 7.2, -1, toon('#5fa86a'));
    box(9, 4, 0.2, 0, 2.4, 3.55, new THREE.MeshLambertMaterial({ color: '#bcd8e6', transparent: true, opacity: 0.7 }));
    for (let k = 0; k < 4; k++) box(1.6, 1.2, 0.05, -4.5 + k * 3, 3.0, 3.7, toon(['#f6f1e2', '#e8d9c0', '#f6f1e2', '#e8d9c0'][k]));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.8), new THREE.MeshBasicMaterial({ map: signTex('慢慢房屋', '#5fa86a') }));
    sign.position.set(0, 5.6, 3.65);
    g.add(sign);
    g.updateMatrixWorld(true);
    const front = new THREE.Vector3(0, 0, 5.5).applyMatrix4(g.matrixWorld);
    const fake = { group: g, solids: [] };
    solidBox(fake, 0, -1, 14, 9, 7);
    world.interactables.push({ name: 'realty', x: front.x, z: front.z, y: 0, r: 4, label: '逛慢慢房屋（買房子、買地）', run: (gm) => gm.openShop('realty') });
    agency.x = front.x;
    agency.z = front.z;
  }

  // ---- going in: the home's own layout is swapped into the interior ----
  function stash() {
    const id = R().active;
    const data = { house: save.data.house, homeItems: save.data.homeItems, wall: save.data.styles?.wall };
    if (roomOf(id)) R().rooms[baseOf(id)][roomOf(id)] = data;
    else if (id === 'home') R().homeData = data;
    else if (id === 'basement') save.data.basement.roomData = data;
    else R().owned[id].data = data;
  }
  function loadInto(id) {
    const d = roomOf(id) ? R().rooms?.[baseOf(id)]?.[roomOf(id)] : id === 'home' ? R().homeData : id === 'basement' ? save.data.basement?.roomData : R().owned[id].data;
    if (!d) return;
    save.data.house = d.house;
    save.data.homeItems = d.homeItems || [];
    if (save.data.styles) save.data.styles.wall = d.wall || 'plain';
  }
  const hooks = { onSwitch: null };
  function switchTo(id) {
    if (R().active === id) return;
    if (roomOf(id) && !R().rooms?.[baseOf(id)]?.[roomOf(id)]) return;
    stash();
    loadInto(id);
    R().active = id;
    save.update({ realty: R(), house: save.data.house, homeItems: save.data.homeItems, styles: save.data.styles, basement: save.data.basement });
    home.reload();
    build.reload();
    hooks.onSwitch?.(id);
  }
  function enter(id) {
    switchTo(id);
    const p = props.find((q) => q.id === id);
    world.places.lobbyOut = p ? { pos: p.inside.clone(), heading: p.group.rotation.y } : homeOut;
    game.travel('flat', id === R().family ? '回家囉。' : `${nameOf(id)}。`);
  }
  // a room of the house the cat is in: built (its layout made), walked into, walked back out of
  function addRoom(base, room, data) {
    if (!R().rooms) R().rooms = {};
    if (!R().rooms[base]) R().rooms[base] = {};
    if (!R().rooms[base][room]) R().rooms[base][room] = data;
    save.update({ realty: R() });
  }
  const hasRoom = (base, room) => !!R().rooms?.[base]?.[room];
  // a house's main layout, wherever it is right now (in the interior, or put away)
  const houseOf = (base) => (R().active === base ? save.data.house : base === 'home' ? R().homeData?.house : base === 'basement' ? save.data.basement?.roomData?.house : R().owned[base]?.data?.house);
  const homeOut = { ...world.places.lobbyOut };
  // the 三合院's own door: swap it back in first
  const lobbyIn = world.interactables.find((i) => i.name === 'lobbyIn');
  if (lobbyIn) lobbyIn.run = () => enter('home');

  // doors of the homes the cat owns, and the crew for land
  for (const p of props) {
    world.interactables.push({
      name: `door_${p.id}`, x: p.door.x, z: p.door.z, y: 0, r: 3.2,
      get label() { return built(p.id) ? `進屋（${p.name}）` : owned(p.id) ? `請施工隊蓋房子（${BUILD_SHELL.cost} 條＋材料）` : `${p.name}：到慢慢房屋買`; },
      enabled: () => owned(p.id),
      run: () => {
        if (built(p.id)) { enter(p.id); return; }
        buildShell(p);
      },
    });
  }
  function buildShell(p) {
    const m = save.data.mats || {};
    const lack = Object.entries(BUILD_SHELL.mats).filter(([k, n]) => (m[k] || 0) < n);
    if (save.data.fish < BUILD_SHELL.cost || lack.length) {
      thoughts.say(`施工隊說要 ${BUILD_SHELL.cost} 條工錢，加上磚塊 120、水泥 80、木板 60、玻璃 12。${lack.length ? `材料還差：${lack.map(([k, n]) => `${{ brick: '磚塊', cement: '水泥', wood: '木板', glass: '玻璃' }[k]} ${n - (m[k] || 0)}`).join('、')}。` : ''}${save.data.fish < BUILD_SHELL.cost ? `小魚乾持有 ${save.data.fish}。` : ''}`);
      return;
    }
    save.addFish(-BUILD_SHELL.cost);
    for (const [k, n] of Object.entries(BUILD_SHELL.mats)) m[k] -= n;
    R().owned[p.id].built = true;
    const h = freshHouse();
    h.noFixed = true;
    R().owned[p.id].data = { house: h, homeItems: [], wall: 'plain' };
    save.update({ realty: R(), mats: m });
    draw(p);
    thoughts.say('施工隊花了一天把外殼蓋好了！裡面是毛胚，進去用「布置→施工」慢慢蓋。');
  }

  // ---- buying ----
  function buy(id) {
    const p = props.find((q) => q.id === id);
    if (!p || owned(id) || save.data.fish < p.price) return false;
    save.addFish(-p.price);
    R().owned[id] = p.type === 'house' ? { built: true, data: { house: readyHouse(), homeItems: [], wall: 'milktea' } } : { built: false };
    save.update({ realty: R() });
    save.flush();
    draw(p);
    return true;
  }
  // ---- the family moves; the vehicles park ----
  function moveFamily(id) {
    if (!built(id)) return;
    R().family = id;
    save.update({ realty: R() });
    props.forEach(draw);
    hooks.onSwitch?.(R().active);
  }
  const extraSpots = {};
  function spotsOf(id) {
    if (extraSpots[id]) return extraSpots[id];
    if (id === 'home') return { car: { pos: homeSpot, heading: homeHeading }, moto: homeMoto };
    const p = props.find((q) => q.id === id);
    return { car: p.park, moto: p.motoPark };
  }
  function setPark(id) {
    if (!built(id)) return;
    R().park = id;
    save.update({ realty: R() });
    applyPark();
  }
  const parkHooks = { onPark: null };
  function applyPark() {
    const s = spotsOf(R().park);
    world.carSpot.pos.copy(s.car.pos);
    world.carSpot.heading = s.car.heading;
    if (world.motoSpot && s.moto) { world.motoSpot.pos.copy(s.moto.pos); world.motoSpot.heading = s.moto.heading; }
    parkHooks.onPark?.(R().park, s);
  }

  // restore after a reload: the right layout is already in save.data.house; the door out leads
  // to wherever the cat came in
  {
    const p = props.find((q) => q.id === baseOf(R().active));
    if (p) world.places.lobbyOut = { pos: p.inside.clone(), heading: p.group.rotation.y };
  }

  return {
    redraw: () => props.forEach(draw),
    props, buy, moveFamily, setPark, applyPark, switchTo, hooks, parkHooks, nameOf, owned, built,
    addRoom, hasRoom, houseOf, roomNames,
    get active() { return R().active; },
    // the house the cat is in (whichever of its rooms), and the room, if it is not the main one
    get base() { return baseOf(R().active); },
    get room() { return roomOf(R().active); },
    get family() { return R().family; },
    get park() { return R().park; },
    ownedList: () => ['home', ...Object.keys(R().owned)],
    homePos: () => homeSpot,
    extraSpots,
    // the 三合院's layout, wherever it is right now (in the interior, or put away)
    homeHouse: () => (R().active === 'home' ? save.data.house : R().homeData?.house),
    places: () => [
      ...(agency.x ? [{ name: '慢慢房屋', x: agency.x, z: agency.z, kind: 'shop', major: false }] : []),
      ...props.map((p) => ({ name: owned(p.id) ? `🏠 ${p.name}` : `售 ${p.name}`, x: p.door.x, z: p.door.z, kind: owned(p.id) ? 'home' : 'realty', major: owned(p.id) })),
    ],
  };
}
