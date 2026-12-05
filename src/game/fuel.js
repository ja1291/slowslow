import * as THREE from 'three';
import { toon } from '../parts.js';

// Fuel (James 2026-12-04): a full tank does seven round trips between home and 東吳, whatever the
// vehicle. Two gas stations sit on the commute, one just out of 金門街 and one near the school.
// Drive up to a pump, stop, and fill up; the price depends on how empty the tank is.
//
// Price, from the game's money and real money: a counsellor makes roughly NT$2,000 a working day
// and the cat makes about 40–55 小魚乾 a day, so one 小魚乾 ≈ NT$40–50. 95 unleaded was about
// NT$33 a litre in late 2026. A small car's 40 L tank ≈ NT$1,300 ≈ 28 條; a scooter's 5.5 L ≈
// NT$180 ≈ 4 條. Bigger engines cost more to fill; the electric scooter charges for 2.
export const FILL_PRICE = {
  car: { hatch: 28, gt: 34, trail: 38, rally: 46 },
  moto: { basic: 4, city: 4, electric: 2, sport: 6 },
};
const ROUND_TRIPS = 7;

function signTex(text, bg, fg = '#fff', w = 256, h = 64, size = 30) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${size}px "Noto Sans TC", "PingFang TC", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a station on a lot: canopy over two pump islands by the kerb, a little shop at the back
function buildStation(scene, lot, name) {
  const g = new THREE.Group();
  g.position.set(lot.x, 0, lot.z);
  // local frame: +z toward the road, x along it
  g.rotation.y = Math.atan2(-lot.nx, -lot.nz);
  scene.add(g);
  const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#cfcac0' }));
  pave.position.y = 0.03;
  g.add(pave);
  const white = toon('#f4f2ec');
  const brand = toon('#2f8f5f');
  const cz = lot.d / 2 - 8;
  for (const x of [-9, 9]) for (const z of [cz - 5, cz + 4]) box(0.7, 7, 0.7, x, 3.5, z, white);
  box(24, 1.1, 13, 0, 7.4, cz - 0.5, white);
  box(24.2, 0.5, 13.2, 0, 6.8, cz - 0.5, brand);
  const pumps = [];
  for (const x of [-5, 5]) {
    box(2.2, 0.35, 7, x, 0.18, cz - 0.5, toon('#d8d4cc'));
    box(1.2, 2.4, 0.9, x, 1.55, cz - 0.5, brand);
    box(1.0, 0.7, 0.05, x, 2.1, cz - 0.04, toon('#1f2a24'));
    pumps.push([x, cz - 0.5]);
  }
  // the shop at the back
  box(12, 5, 7, -6, 2.5, -lot.d / 2 + 4.5, toon('#e9e4d8'));
  box(6, 3, 0.1, -6, 1.8, -lot.d / 2 + 8.05, new THREE.MeshLambertMaterial({ color: '#bcd8e6', transparent: true, opacity: 0.6 }));
  // sign on a pole by the road
  box(0.6, 9, 0.6, lot.w / 2 - 2, 4.5, lot.d / 2 - 1.5, toon('#8a8f96'));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), new THREE.MeshBasicMaterial({ map: signTex(name, '#2f8f5f'), side: THREE.DoubleSide }));
  sign.position.set(lot.w / 2 - 2, 9, lot.d / 2 - 1.5);
  g.add(sign);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.4), new THREE.MeshBasicMaterial({ map: signTex('95 無鉛　加滿約 28 條', '#1f2a24', '#f2c230', 320, 64, 26), side: THREE.DoubleSide }));
  board.position.set(lot.w / 2 - 2, 7.3, lot.d / 2 - 1.5);
  g.add(board);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshBasicMaterial({ map: signTex(name, '#ffffff', '#2f8f5f', 320, 64, 30) }));
  label.position.set(0, 7.4, cz + 6.05);
  g.add(label);
  g.updateMatrixWorld(true);
  const world = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld);
  // the solid bits: the shop and the pump islands (the canopy pillars are thin, skip them)
  const solids = [];
  const solidAt = (x, z, w, d, h) => {
    const c = world(x, z);
    const ex = Math.abs(Math.cos(g.rotation.y)) * w / 2 + Math.abs(Math.sin(g.rotation.y)) * d / 2;
    const ez = Math.abs(Math.sin(g.rotation.y)) * w / 2 + Math.abs(Math.cos(g.rotation.y)) * d / 2;
    solids.push({ min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, h, c.z + ez), enabled: true });
  };
  solidAt(-6, -lot.d / 2 + 4.5, 12, 7, 5);
  for (const [x, z] of pumps) solidAt(x, z, 1.4, 1.2, 2.8);
  return { group: g, pumps: pumps.map(([x, z]) => world(x, z)), centre: world(0, cz - 0.5), solids };
}

export function createFuel(scene, { city, save, game, garage, thoughts, dom, onFill = null }) {
  const range = Math.max(400, city.routeLen * 2 * ROUND_TRIPS);
  if (!save.data.fuel) save.update({ fuel: { car: 1, moto: 1 } });
  const F = () => save.data.fuel;
  const stations = [];
  const NAMES = { gasHome: '慢慢加油站 金門店', gasSchool: '慢慢加油站 外雙溪店' };
  // (James 2026-12-05 「廣設加油站 每區至少兩個」: city.js adds gas_<area>_<i> in every district,
  // named after the street they're on)
  const AREA = { home: '本里', banxin: '板橋新莊', sanchong: '三重', shilin: '士林', luzhou: '蘆洲', tamsui: '淡水', datong: '大同', zhongshan: '中山', yonghe: '永和', zhonghe: '中和', xindian: '新店', zhongzheng: '中正', daan: '大安', jingmei: '景美', muzha: '木柵', shenkeng: '深坑', wanhua: '萬華', beitou: '北投', xinyi: '信義' };
  const used = new Set(Object.values(NAMES));
  const nameOf = (lot) => {
    if (NAMES[lot.purpose]) return NAMES[lot.purpose];
    const [, area, i] = lot.purpose.split('_');
    const road = (lot.road || '').replace(/[0-9０-９]+段$|[一二三四五六七八九十]+段$/, '');
    let n = road ? `慢慢加油站 ${road}店` : `慢慢加油站 ${AREA[area] || ''}${+i + 1}號店`;
    if (used.has(n)) n = `慢慢加油站 ${AREA[area] || road}${+i + 1}號店`;
    used.add(n);
    return n;
  };
  for (const lot of city.lots.filter((l) => l.purpose.startsWith('gas'))) {
    const full = nameOf(lot);
    const st = buildStation(scene, lot, full.split(' ')[0]);
    st.name = full;
    st.purpose = lot.purpose;
    city.addColliders(st.solids);
    stations.push(st);
  }
  const kindOf = (ride) => (ride?.name === 'scooter' ? 'moto' : 'car');
  const priceFor = (kind) => { const tbl = FILL_PRICE[kind]; const m = garage?.current(kind) || Object.keys(tbl)[0]; return tbl[m] ?? Object.values(tbl)[0]; };
  const fillCost = (kind) => Math.max(1, Math.ceil((1 - F()[kind]) * priceFor(kind)));
  let last = null;
  let warned = { car: false, moto: false };
  // a pump within reach of the vehicle?
  function nearPump(p) {
    for (const st of stations) for (const q of st.pumps) if (Math.hypot(q.x - p.x, q.z - p.z) < 7) return st;
    return null;
  }
  function refuel(ride) {
    const kind = kindOf(ride);
    const cost = fillCost(kind);
    if (F()[kind] > 0.97) { thoughts.say('油還是滿的。'); return; }
    if (save.data.fish < cost) { thoughts.say(`小魚乾不夠……加滿要 ${cost} 條，持有 ${save.data.fish} 條。`); return; }
    save.addFish(-cost);
    onFill?.();
    F()[kind] = 1;
    warned[kind] = false;
    save.update({ fuel: F() });
    const ev = kind === 'moto' && garage?.current('moto') === 'electric';
    thoughts.say(ev ? `充飽電了，花了 ${cost} 條小魚乾。` : `加滿了，花了 ${cost} 條小魚乾。店員還送了一包面紙。`);
  }
  // the item the act button shows while stopped at a pump
  const item = { name: 'refuel', label: '加油', run: () => {} };
  function pumpItem(ride) {
    if (!ride) return null;
    const st = nearPump(ride.object.position);
    if (!st) return null;
    const kind = kindOf(ride);
    if (F()[kind] > 0.97) return null; // full: the button stays 下車
    const ev = kind === 'moto' && garage?.current('moto') === 'electric';
    item.label = `${ev ? '充電' : '加滿'}（售價 ${fillCost(kind)} 條）`;
    item.run = () => refuel(ride);
    return item;
  }
  function update(ride) {
    const show = !!ride;
    dom.gauge.classList.toggle('show', show);
    if (!ride) { last = null; return; }
    const kind = kindOf(ride);
    const p = ride.object.position;
    if (last && last.ride === ride) {
      const d = Math.hypot(p.x - last.x, p.z - last.z);
      if (d < 40) { // teleports (being called over, hops) don't burn fuel
        F()[kind] = Math.max(0, F()[kind] - d / range);
      }
    }
    last = { ride, x: p.x, z: p.z };
    const f = F()[kind];
    ride.fuelMul = f <= 0 ? 0.18 : 1;
    if (f < 0.15 && !warned[kind] && f > 0) { warned[kind] = true; thoughts.say(kind === 'moto' ? '油快沒了，找個加油站吧。' : '油表快見底了，每一區都有加油站，看一下大地圖。'); }
    if (f <= 0 && warned[kind] !== 'empty') { warned[kind] = 'empty'; thoughts.say('沒油了……只能慢慢滑到加油站。'); }
    const ev = kind === 'moto' && garage?.current('moto') === 'electric';
    dom.fill.style.height = `${Math.round(f * 100)}%`;
    dom.fill.style.background = f < 0.15 ? '#e0533a' : f < 0.35 ? '#f2c230' : '#5fb26a';
    dom.text.textContent = `${ev ? '🔋' : '⛽'} ${Math.round(f * 100)}%`;
  }
  return {
    update, pumpItem, stations, range,
    places: () => stations.map((s) => ({ name: s.name, x: s.centre.x, z: s.centre.z, kind: 'shop', major: false })),
    get fuel() { return F(); },
    debugSet: (kind, v) => { F()[kind] = v; },
  };
}
