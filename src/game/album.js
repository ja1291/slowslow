import { LOTS as CIVIC_LOTS, modelOf as civicModel, bare as civicBare, DISTRICTS as CIVIC_DISTRICTS } from './civic.js';
import { STAR_LIST, starModel } from './shelter.js';
import { CATALOG, CROPS, DISHES, LALA_FOOD, FOOD, SHOPS, seedName, FERTILIZER } from './furniture.js';
import { FIXED_DOORS } from './build.js';
import { giftName } from './mail.js';
import { iconByName } from './icons.js';
import { FINDS } from './pickups.js';
import { iconOf } from './icons.js';
import { img } from './thumbs.js';
import { thumbOf } from './shop.js';
import { CLOTHES, CAT_WEAR, SLOT_NAMES, shopOf } from './wardrobe.js';
import { SPOTS, STRAYS, STRAY_DOGS, makeStray, BUSKERS, SPOT_MILESTONES, AREA_SPOTS, SPOT_LOOT } from './explore.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { snap } from './thumbs.js';
import { swatchOf } from './icons.js';
import { FISH } from './fishing.js';
import { MRT_STAMPS, drawStamp } from './mrt.js';
import { NAP_SPOTS, napSpotOf, napProp } from './nap.js';
import { CRAFT_ITEMS } from './craft.js';
import { FORTUNES, fortuneName, slipPic, TEMPLE_COUNT } from './temple.js';
import { DATE_PHOTOS } from './outing.js';
import { MRT_STATIONS, MRT_LINES } from './mrt-data.js';

// 圖鑑與成就 (James 2026-12-04): a record of everything the cat has had in its paws, and the
// milestones it has reached. Nothing else in the game has to report here: the album looks at the
// save every couple of seconds (the backpack, the storeroom, what's out in the house, the job, the
// houses) and lights up whatever is new. Entries never go dark again once seen.
//
// save.data.album = { seen: { crop: [...], dish: [...], ... }, ach: { id: game day reached },
//                     claimed: [ids], count: { sessions: n }, last: { sessions: n, day: d } }

const shopNames = (sold) => (sold || []).map((s) => SHOPS[s]?.name).filter(Boolean).join('、');

// ---- pictures for the 圖鑑 pages that had none (James 2026-12-05: 需要用圖片示意的再加) ----
// street cats and dogs: their own model from explore.js
const strayPic = (c) => snap('stray:' + c.id, () => makeStray(c).group, { angle: 0.75, tilt: 0.3, pad: 1.1 });
// things picked up off the pavement: a small model of each
function findModel(name, color) {
  const g = new THREE.Group();
  const m = toon(color);
  const add = (geo, mat = m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  if (name === '紙箱') {
    add(new THREE.BoxGeometry(1.4, 1, 1.2), m, 0, 0.5, 0);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.4, 0.04, 0.5), toon('#b88a5c'), 0, 1.12, 0.42 * s).rotation.x = 0.6 * s;
    add(new THREE.BoxGeometry(0.2, 0.02, 1.22), toon('#d9c08a'), 0, 1.01, 0);
  } else if (name === '樹枝') {
    add(new THREE.CylinderGeometry(0.07, 0.1, 1.8, 6)).rotation.x = Math.PI / 2;
    const t = add(new THREE.CylinderGeometry(0.04, 0.06, 0.7, 5), m, 0.22, 0, 0.2); t.rotation.z = -1.0; t.rotation.x = 0.5;
    add(new THREE.SphereGeometry(0.16, 6, 4), toon('#7fae5a'), 0.48, 0.12, 0.38).scale.set(1, 0.4, 1.6);
  } else if (name === '瓶蓋') {
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 18), m, 0, 0.11, 0);
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 16), toon('#f0e6d8'), 0, 0.23, 0);
  } else if (name === '落葉') {
    const l = add(new THREE.SphereGeometry(0.5, 10, 6), m, 0, 0.05, 0); l.scale.set(0.6, 0.08, 1);
    add(new THREE.BoxGeometry(0.03, 0.03, 1.2), toon('#a8742a'), 0, 0.1, 0.1);
  } else if (name === '毛線球') {
    add(new THREE.SphereGeometry(0.4, 14, 10), m, 0, 0.4, 0);
    for (let k = 0; k < 3; k++) { const r = add(new THREE.TorusGeometry(0.4, 0.03, 4, 20), toon('#a8609a'), 0, 0.4, 0); r.rotation.set(k * 1.0, k * 0.7, 0); }
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 4), toon('#c27ab0'), 0.5, 0.05, 0.2).rotation.z = Math.PI / 2;
  } else if (name === '彈珠') {
    add(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.8 }), 0, 0.3, 0);
    add(new THREE.SphereGeometry(0.12, 8, 6), toon('#f2c94c'), 0.05, 0.3, 0.05).scale.set(1, 0.4, 1.4);
  } else {
    const r = add(new THREE.DodecahedronGeometry(0.32, 0), m, 0, 0.2, 0); r.scale.set(1.2, 0.65, 1);
  }
  return g;
}
const findPic = (f) => snap('find:' + f.name, () => findModel(f.name, f.color), { tilt: 0.6 });
// secret places: a little picture card of the place (a lane garden, a roof, a riverbank)
function spotPic(s) {
  return swatchOf('spot:' + s.id, (g, n) => {
    const r = (a) => a * n;
    let seed = [...s.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const sunset = s.id === 'riverHome';
    const sky = g.createLinearGradient(0, 0, 0, r(0.6));
    sky.addColorStop(0, sunset ? '#f4a36a' : '#9fd0ee');
    sky.addColorStop(1, sunset ? '#fbe0a8' : '#e6f3fa');
    g.fillStyle = sky; g.fillRect(0, 0, n, n);
    if (s.kind === 'garden') {
      g.fillStyle = '#d9cbb4'; g.fillRect(0, 0, r(0.16), r(0.7)); g.fillRect(r(0.84), 0, r(0.16), r(0.7)); // the walls either side
      g.fillStyle = '#c4b49a'; for (let y = 0.08; y < 0.7; y += 0.14) { g.fillRect(r(0.03), r(y), r(0.08), r(0.07)); g.fillRect(r(0.88), r(y), r(0.08), r(0.07)); }
      g.fillStyle = '#5f8f4e'; g.beginPath(); g.arc(r(0.5), r(0.42), r(0.2), 0, 7); g.fill(); // a tree
      g.fillStyle = '#7a5a3e'; g.fillRect(r(0.47), r(0.5), r(0.06), r(0.2));
      g.fillStyle = '#8fc070'; g.fillRect(0, r(0.68), n, r(0.32));
      g.fillStyle = '#9a6a42'; g.fillRect(r(0.3), r(0.72), r(0.4), r(0.05)); g.fillRect(r(0.33), r(0.77), r(0.03), r(0.08)); g.fillRect(r(0.64), r(0.77), r(0.03), r(0.08)); // bench
      const fl = { marigold: '#f2a33a', rose: '#e0607a', sunflower: '#f5cf3a' }[s.seed] || '#f08aa8';
      for (let k = 0; k < 14; k++) { g.fillStyle = k % 3 ? fl : '#ffffff'; g.beginPath(); g.arc(r(0.05 + rnd() * 0.9), r(0.86 + rnd() * 0.12), r(0.025), 0, 7); g.fill(); }
      if (s.style === 'pond') { g.fillStyle = '#6fa8c8'; g.beginPath(); g.ellipse(r(0.25), r(0.86), r(0.18), r(0.07), 0, 0, 7); g.fill(); g.fillStyle = '#f08a3a'; g.fillRect(r(0.22), r(0.85), r(0.05), r(0.02)); }
      if (s.style === 'shrine') { g.fillStyle = '#c8463a'; g.fillRect(r(0.7), r(0.6), r(0.14), r(0.12)); g.fillStyle = '#6f4a3a'; g.fillRect(r(0.68), r(0.57), r(0.18), r(0.04)); }
    } else if (s.kind === 'roof') {
      for (let k = 0; k < 6; k++) { const h = 0.2 + rnd() * 0.25; g.fillStyle = ['#b9c2cc', '#a9b3bd', '#c8cfd6'][k % 3]; g.fillRect(r(k * 0.17), r(0.62 - h), r(0.15), r(h + 0.1)); g.fillStyle = '#f6e7a8'; g.fillRect(r(k * 0.17 + 0.04), r(0.66 - h), r(0.03), r(0.03)); }
      g.fillStyle = '#7f9aa8'; g.beginPath(); g.moveTo(0, r(0.62)); g.lineTo(n, r(0.55)); g.lineTo(n, n); g.lineTo(0, n); g.fill(); // tin roof
      g.strokeStyle = '#6a8594'; g.lineWidth = r(0.015); for (let x = -0.4; x < 1.2; x += 0.1) { g.beginPath(); g.moveTo(r(x + 0.3), r(0.6)); g.lineTo(r(x), n); g.stroke(); }
      g.fillStyle = '#e8e4dc'; g.fillRect(r(0.66), r(0.66), r(0.22), r(0.14)); g.fillStyle = '#b8b2a6'; g.beginPath(); g.arc(r(0.77), r(0.73), r(0.05), 0, 7); g.fill(); // an air-con unit
      if (s.id === 'roofStation') { g.fillStyle = '#e2e2e2'; g.fillRect(r(0.05), r(0.44), r(0.5), r(0.06)); g.fillStyle = '#3f86d8'; g.fillRect(r(0.05), r(0.47), r(0.5), r(0.015)); }
    } else {
      if (sunset) { g.fillStyle = '#f7c36a'; g.beginPath(); g.arc(r(0.68), r(0.46), r(0.1), 0, 7); g.fill(); }
      g.fillStyle = s.id === 'riverSCU' ? '#5f8f4e' : '#8aa89a'; g.beginPath(); g.moveTo(0, r(0.5)); g.quadraticCurveTo(r(0.3), r(0.32), r(0.6), r(0.48)); g.quadraticCurveTo(r(0.8), r(0.4), n, r(0.5)); g.lineTo(n, r(0.56)); g.lineTo(0, r(0.56)); g.fill(); // hills
      g.fillStyle = sunset ? '#e0a070' : '#6fa8c8'; g.fillRect(0, r(0.55), n, r(0.25)); // the river
      g.fillStyle = 'rgba(255,255,255,0.55)'; for (let k = 0; k < 6; k++) g.fillRect(r(rnd() * 0.85), r(0.58 + rnd() * 0.18), r(0.12), r(0.012));
      g.fillStyle = '#9cbf6a'; g.fillRect(0, r(0.78), n, r(0.22));
      if (s.id === 'riverHome') { g.fillStyle = '#a7784a'; g.fillRect(r(0.12), r(0.74), r(0.42), r(0.07)); for (const x of [0.15, 0.5]) g.fillRect(r(x), r(0.8), r(0.03), r(0.1)); }
      if (s.id === 'riverXinzhuang') { g.strokeStyle = '#c9b27a'; g.lineWidth = r(0.015); for (let k = 0; k < 22; k++) { const x = r(rnd()); g.beginPath(); g.moveTo(x, n); g.lineTo(x + r(0.03), r(0.6 + rnd() * 0.15)); g.stroke(); } }
      if (s.id === 'riverSCU') { g.fillStyle = '#b5aea2'; g.beginPath(); g.ellipse(r(0.5), r(0.8), r(0.28), r(0.12), 0, 0, 7); g.fill(); g.fillStyle = '#cfc8bc'; g.beginPath(); g.ellipse(r(0.46), r(0.76), r(0.2), r(0.06), 0, 0, 7); g.fill(); }
    }
  });
}

// ---- what can be collected ----
function buildPages() {
  const crops = Object.entries(CROPS).map(([k, c]) => ({
    id: k, name: c.name, pic: () => iconOf('crop', k),
    // vegetables turn up in the backpack by name; flowers come up as a potted plant (furniture)
    bag: c.kind === 'flower' ? null : c.name, item: c.pot || null,
    hint: `${c.kind === 'flower' ? '花' : '蔬果'}・種 ${c.days} 天。種子在花花植栽店、阿嬤蔬果行，公園也撿得到。`,
  }));
  const dishes = Object.entries(DISHES).map(([k, d]) => ({
    id: k, name: d.name, bag: d.name, pic: () => iconOf('food', k),
    hint: `用瓦斯爐煮。材料：${Object.entries(d.uses).map(([n, c]) => `${n} ${c}`).join('、')}`,
    desc: d.desc,
  }));
  const foods = [
    ...Object.entries(LALA_FOOD).filter(([, f]) => !f.home || f.festival).map(([k, f]) => ({ id: k, name: f.name, bag: f.name, pic: () => iconOf('food', k), hint: f.festival ? `${f.festival}限定。` : `${shopNames(f.sold) || '店裡'}有賣。`, desc: f.desc })),
    ...Object.entries(FOOD).map(([k, f]) => ({ id: `cat:${k}`, name: f.name, bag: f.name, pic: () => iconOf('food', k), hint: `${shopNames(f.sold) || '店裡'}有賣。`, desc: f.desc })),
  ];
  const finds = FINDS.map((f) => ({ id: f.name, name: f.name, bag: f.name, hint: '路邊的人行道上撿得到。', pic: () => findPic(f) }));
  const souvenirs = Object.entries(CATALOG).filter(([, it]) => it.souvenir).map(([k, it]) => ({ id: k, name: it.name, item: k, pic: () => thumbOf('item', k), hint: '和拉拉、高市長去旅行帶回來的。', desc: it.desc }));
  const potIds = new Set(Object.values(CROPS).map((c) => c.pot).filter(Boolean));
  const furniture = Object.entries(CATALOG).filter(([k, it]) => !it.souvenir && !it.craft && !it.date && !potIds.has(k)).map(([k, it]) => ({
    id: k, name: it.name, item: k, desc: it.desc, pic: () => thumbOf('item', k),
    hint: (it.sold || []).length ? `${shopNames(it.sold) || '大遠百的專櫃'}有賣。` : it.spot ? '限定裝飾。店裡買不到，偶爾會在祕密景點撿到。' : it.starter ? '一開始就有。' : '不是買來的，要靠別的方式得到。',
  }));
  // clothes and the cat's accessories (James 2026-12-04, with the 學士帽): counted once they're in
  // the wardrobe
  const wear = [
    ...Object.entries(CAT_WEAR).map(([k, c]) => ({ id: k, name: c.name, worn: k, desc: c.desc, pic: () => thumbOf('catWear', k), hint: c.spot ? '小咪的限定配件。店裡買不到，偶爾會在祕密景點撿到。' : c.gift ? '小咪的配件。店裡買不到，只在信箱的禮物裡出現過。' : c.slot === 'face' ? '小咪的面部配件。大遠百 2F「慢慢眼鏡行」和「小咪的衣櫥」有賣。' : '小咪的配件。大遠百 2F「小咪的衣櫥」有賣。' })),
    ...Object.entries(CLOTHES).map(([k, c]) => ({ id: k, name: c.name, worn: k, desc: c.desc, pic: () => thumbOf('clothes', k), hint: c.spot ? `${c.onepiece ? '連身（衣服＋褲裙）' : SLOT_NAMES[c.slot]}。限定款，店裡買不到，偶爾會在祕密景點撿到。` : `${c.onepiece ? '連身（衣服＋褲裙）' : SLOT_NAMES[c.slot]}。大遠百 2F 的${shopOf(c)}有賣。` })),
  ];
  // 探索 (James 2026-12-05): the secret places found, and the street cats made friends with
  const KIND = { garden: '藏在巷子裡的小地方', roof: '要爬上去才看得到', river: '在河邊' };
  const spots = SPOTS.map((s) => ({ id: s.id, name: s.name, desc: s.desc, flag: (ex) => (ex.spots || []).includes(s.id), pic: () => spotPic(s), hint: `${KIND[s.kind]}。街貓朋友會帶路。` }));
  const AREA = (id) => ({ gardenHome: '金門街', roofHome: '金門街', riverHome: '浮洲河堤', gardenLin: '林家花園', roofStation: '板橋車站', gardenTemple: '新莊老街', roofXinzhuang: '新莊體育館', riverXinzhuang: '新莊河濱', gardenSCU: '外雙溪', riverSCU: '外雙溪', riverSanchong: '三重疏洪道', gardenSanchong: '三重老廟', roofSanchong: '三重', riverShilin: '基隆河畔', gardenShilin: '芝山岩', roofShilin: '士林夜市', riverLuzhou: '蘆洲老渡口', gardenLuzhou: '李宅古厝', roofLuzhou: '蘆洲老街', riverTamsui: '淡水河岸', gardenTamsui: '紅毛城', roofTamsui: '淡水老街' }[id] || '街上');
  const strays = STRAYS.map((c) => ({ id: c.id, name: `街貓・${c.name}`, desc: c.desc, flag: (ex) => !!ex.cats?.[c.id]?.friend, pic: () => strayPic(c), hint: `常在${AREA(c.near)}一帶出沒。餵牠三天就會變成朋友。` }));
  const dogs = STRAY_DOGS.map((c) => ({ id: c.id, name: `街犬・${c.name}`, desc: c.desc, flag: (ex) => !!ex.cats?.[c.id]?.friend, pic: () => strayPic(c), hint: `常在${AREA(c.near)}一帶出沒。分牠三天吃的就會變成朋友。` }));
  // 魚種圖鑑 (James 2026-12-05 河堤釣魚): every species once it's been caught (fishing.js)
  const WATER = { home: '浮洲大漢溪', xinzhuang: '新莊河濱', scu: '外雙溪', sanchong: '三重疏洪道', luzhou: '蘆洲老渡口', tamsui: '淡水河口', datong: '大稻埕碼頭', xindian: '新店碧潭', jingmei: '景美溪' };
  const fish = FISH.map((f) => ({
    id: f.id, name: f.name, fished: f.name, pic: () => iconOf('fish', f.id),
    desc: `${f.desc}（${f.where.map((w) => WATER[w]).join('、')}・${f.cm[0]}–${f.cm[1]} 公分）`,
    hint: `在${f.where.map((w) => WATER[w]).join('、')}的河堤釣得到。${f.hard >= 3 ? '很少見，力氣也很大。' : ''}`,
  }));
  // 街頭藝人的回禮 (James 2026-12-05): tipping a busker (explore.js) gets something back
  const busker = BUSKERS.map((b) => ({ id: b.prop, name: b.gift.name, desc: `${b.name}送的。${b.gift.desc}`, flag: (ex) => (ex.gifts || []).includes(b.prop), pic: () => iconByName(b.gift.name), hint: `遇到${b.name}的時候，聽完表演打賞一條小魚乾。` }));
  // the secret places by kind, for the achievements
  const spotsOf = (kind) => SPOTS.filter((s) => s.kind === kind).map((s) => s.id);
  // 城市建設 (James 2026-12-05): each lot once it has been built (civic.js)
  // (捷運 stations have their own page of stamps, James 2026-12-06: not in this one)
  const civic = CIVIC_LOTS.filter((l) => l.kind !== 'mrt').map((l) => ({
    id: l.id, name: l.name, civic: l.id, desc: `${l.effect}`,
    pic: () => snap(`civic:${l.id}:${Object.keys(l.opts)[0]}`, () => civicBare(civicModel(l.id, Object.keys(l.opts)[0], 'brick', false)), { angle: 0.6, tilt: 0.45, pad: 1.1 }),
    hint: `選單「城市建設」，捐小魚乾蓋${l.name}（${l.fish} 條，有 ${Object.keys(l.opts).length} 種樣子可以挑）。`,
  }));
  // 祕密寶物 (James 2026-12-05): the limited things found in the secret places
  const loot = SPOT_LOOT.map((l) => ({
    id: `loot_${l.key}`, name: l.name, desc: l.desc, flag: (ex) => (ex.loot || []).includes(l.key),
    pic: () => thumbOf(l.kind === 'furniture' ? 'item' : l.kind, l.key),
    hint: `限定${l.kind === 'furniture' ? '裝飾' : l.kind === 'catWear' ? '的小咪配件' : '服裝'}。祕密景點偶爾會出現閃閃發亮的東西，撿起來看看。`,
  }));
  // 動物之家 (James 2026-12-05): each district's 招牌動物, once played with (shelter.js)
  const shelter = STAR_LIST.map((st) => ({
    id: `star_${st.id}`, name: st.name, shelter: st.id, desc: st.desc,
    pic: () => snap(`star:${st.id}`, () => starModel(st).group, { angle: 0.7, tilt: 0.3, pad: 1.2 }),
    hint: `${CIVIC_DISTRICTS[st.district].name}動物之家擴建成醫療站之後會住進來。`,
  }));
  // 捷運集章 (James 2026-12-06): one stamp a station, pressed when 小咪 comes out there (mrt.js)
  const mrt = Object.keys(MRT_STATIONS).map((k) => ({
    id: `mrt_${k}`, name: `${MRT_STATIONS[k].name}站`, mrt: k, desc: `${MRT_STAMPS[k]?.[1] || ''}（${MRT_STATIONS[k].lines.map((l) => MRT_LINES[l].name).join('、')}）`,
    pic: () => swatchOf('mrtStamp:' + k, (g, n) => drawStamp(g, n, k)),
    hint: `搭慢慢捷運到${MRT_STATIONS[k].name}站，出站就會蓋章。`,
  }));
  // 午睡地點 (James 2026-12-06): where 小咪 has napped with a street friend (explore.js 一起午睡)
  const napFans = (sp) => [...STRAYS, ...STRAY_DOGS].filter((d) => napSpotOf(d, d.dog ? STRAY_DOGS : STRAYS).id === sp.id).slice(0, 3).map((d) => d.name).join('、');
  const naps = NAP_SPOTS.map((sp) => ({
    id: `nap_${sp.id}`, name: sp.name, desc: sp.desc, flag: (ex) => (ex.naps || []).includes(sp.id),
    pic: () => snap(`nap:${sp.id}`, () => napProp(sp.id).group, { angle: 0.7, tilt: 0.45, pad: 1.15 }),
    hint: `中午 12:00～15:00，跟喜歡睡在這裡的${sp.dog ? '街犬' : '街貓'}朋友一起午睡（像是${napFans(sp)}）。`,
  }));
  // 手作作品 (James 2026-12-06): what 小咪 has made in the 慢慢手作工坊 (craft.js)
  const crafts = CRAFT_ITEMS.map(({ cls, look, id }) => ({
    id, name: CATALOG[id].name, item: id, desc: CATALOG[id].desc, pic: () => thumbOf('item', id), flag: (ex, d) => (d?.craft?.made || []).includes(id),
    hint: look[3] ? `${cls.name}課的稀有花樣。選「？隨機」才有機會做出來，星星越多機會越大。` : `慢慢手作工坊的${cls.name}課（12:00～18:00），選「${look[1]}」。`,
  }));
  // 籤詩 (James 2026-12-06, temple.js): the verses drawn at the 福德宮
  const fortunes = FORTUNES.map((f, i) => ({
    id: `fortune_${i}`, name: fortuneName(i), desc: f[1].join('，') + '。', pic: () => slipPic(i), flag: (ex, d) => (d?.temple?.seen || []).includes(i),
    hint: '到任何一間福德宮（06:00～21:00）添香油錢求籤，一天一支。香油錢越多，好籤越多。',
  }));
  // 合照 (James 2026-12-06, outing.js): the photos from 慢其林三星餐酒館
  const dates = DATE_PHOTOS.map(({ who, menu, id }) => ({
    id, name: CATALOG[id].name, item: id, desc: CATALOG[id].desc, pic: () => thumbOf('item', id), flag: (ex, d) => (d?.outing?.photos || []).includes(id),
    hint: `到慢其林三星餐酒館約${who === 'lala' ? '拉拉' : '高市長'}吃「${menu.name}」（${menu.price} 條）。`,
  }));
  return [
    { key: 'civic', name: '城市建設', list: civic },
    { key: 'mrt', name: '捷運集章', list: mrt },
    { key: 'shelter', name: '動物之家', list: shelter },
    { key: 'spot', name: '祕密景點', list: spots },
    { key: 'loot', name: '祕密寶物', list: loot },
    { key: 'fish', name: '魚種', list: fish },
    { key: 'busker', name: '藝人回禮', list: busker },
    { key: 'stray', name: '街貓朋友', list: strays },
    { key: 'dog', name: '街犬朋友', list: dogs },
    { key: 'nap', name: '午睡地點', list: naps },
    { key: 'craft', name: '手作作品', list: crafts },
    { key: 'fortune', name: '籤詩', list: fortunes },
    { key: 'date', name: '合照', list: dates },
    { key: 'crop', name: '作物', list: crops },
    { key: 'dish', name: '料理', list: dishes },
    { key: 'food', name: '小吃', list: foods },
    { key: 'find', name: '撿到的', list: finds },
    { key: 'souvenir', name: '伴手禮', list: souvenirs },
    { key: 'furniture', name: '家具', list: furniture },
    { key: 'wear', name: '衣服配件', list: wear },
  ];
}

export function createAlbum({ save, clock, home, say, sfx, panel, badge, give, onDots }) {
  const PAGES = buildPages();
  const fresh = !save.data.album;
  if (fresh) save.update({ album: { seen: {}, ach: {}, claimed: [], count: {}, last: {} } });
  const A = () => {
    const a = save.data.album;
    a.seen = a.seen || {}; a.ach = a.ach || {}; a.claimed = a.claimed || []; a.count = a.count || {}; a.last = a.last || {};
    return a;
  };
  const seenOf = (key) => A().seen[key] || (A().seen[key] = []);
  const countSeen = (key) => seenOf(key).length;
  const total = (key) => PAGES.find((p) => p.key === key).list.length;
  const kindSeen = (kind) => seenOf('spot').filter((id) => SPOTS.find((s) => s.id === id)?.kind === kind).length;
  const spotsOf = (kind) => SPOTS.filter((s) => s.kind === kind);

  // ---- milestones: [id, name, what to do, reward in 小魚乾, reached?] ----
  const job = () => save.data.job || {};
  // 升職 (career.js): the rank once its card has been closed (pending = the 主任 is still handing it over)
  const rankShown = () => { const c = save.data.career || {}; return c.pending ? c.pending.from : c.rank || 0; };
  const houses = () => {
    const out = [save.data.house];
    const r = save.data.realty;
    if (r?.homeData?.house) out.push(r.homeData.house);
    for (const o of Object.values(r?.owned || {})) if (o?.data?.house) out.push(o.data.house);
    if (save.data.basement?.roomData?.house) out.push(save.data.basement.roomData.house);
    return out.filter(Boolean);
  };
  // (a 施工預覽 in progress is not built yet: look at the house as it stood before the preview)
  const real = (h) => { if (!h?.draftOf) return h; try { return JSON.parse(h.draftOf); } catch { return h; } };
  const most = (f) => Math.max(0, ...houses().map((h) => f(real(h))));
  // the 三合院 comes with one doorway of its own (FIXED_DOORS): that is a door too
  const doorsOf = (h) => (h.doors || []).length + (h.noFixed ? 0 : FIXED_DOORS.length);
  // 門、窗、粉刷 of the house that is furthest along
  const homeParts = () => {
    let best = [false, false, false];
    for (const h0 of houses()) {
      const h = real(h0);
      const parts = [doorsOf(h) >= 1, (h.windows || []).length >= 1, !!h.painted];
      if (parts.filter(Boolean).length > best.filter(Boolean).length) best = parts;
    }
    return best;
  };
  const days = () => job().days || 0;
  const civicIn = (d) => CIVIC_LOTS.filter((l) => l.district === d && save.data.civic?.lots?.[l.id]?.built).length;
  const setsDone = () => save.data.setsDone || [];
  // rewards fit the field (James 2026-12-04): building and decorating give building materials,
  // planting gives seeds and fertiliser, cooking and eating give vegetables and fruit; work, travel
  // and saving stay 小魚乾
  const mat = (key, n) => ({ kind: 'mat', key, n });
  const item = (key, n) => ({ kind: 'item', key, n });
  const seed = (k, n) => item(seedName(k), n);
  const crop = (k, n) => item(CROPS[k].name, n);
  // [id, name, what to do, 小魚乾, progress: () => [now, goal, what is still missing?], other rewards]
  const ACH = [
    ['firstPay', '第一份薪水', '完成一天的工作，領到薪水', 10, () => [days(), 1]],
    ['work7', '全勤一週', '累計上班 7 天', 40, () => [days(), 7]],
    ['work30', '滿月的輔導老師', '累計上班 30 天', 120, () => [days(), 30]],
    ['promo1', '轉正了', '升上專任輔導老師', 20, () => [Math.min(rankShown(), 1), 1]],
    ['promoTop', '組長小咪', '升到諮商輔導組組長', 100, () => [Math.min(rankShown(), 4), 4]],
    ['promoBoss', '小咪主任', '當上健諮中心主任', 150, () => [Math.min(rankShown(), 5), 5]],
    ['talk10', '傾聽者', '完成 10 場個別晤談', 30, () => [A().count.sessions || 0, 10]],
    ['talk50', '學生的靠山', '完成 50 場個別晤談', 100, () => [A().count.sessions || 0, 50]],
    ['firstWall', '第一面牆', '在家裡自己砌一段牆', 0, () => [most((h) => (h.walls || []).length), 1], [mat('brick', 10), mat('cement', 5)]],
    ['likeHome', '像個家了', '同一間房子有門、有窗，牆也粉刷好', 0, () => {
      const parts = homeParts();
      return [parts.filter(Boolean).length, 3, ['門', '窗戶', '粉刷'].filter((_, k) => !parts[k]).join('、')];
    }, [mat('wood', 15), mat('glass', 4), mat('cement', 10)]],
    ['comfort60', '住得舒服', '舒適度到 60', 0, () => [Math.round(home.comfort()), 60], [mat('wood', 20), mat('brick', 10)]],
    ['comfort150', '捨不得出門', '舒適度到 150', 0, () => [Math.round(home.comfort()), 150], [mat('wood', 30), mat('brick', 30), mat('cement', 20)]],
    // 家的等級 (James 2026-12-05): badges for the collection room, kept at the best level reached
    ['homeLv3', '舒服的家', '家的等級到 Lv3', 0, () => [Math.min(save.data.homeLevel?.best || 1, 3), 3], [mat('wood', 20), mat('paint', 5)]],
    ['homeLv6', '理想之家', '家的等級到 Lv6', 0, () => [Math.min(save.data.homeLevel?.best || 1, 6), 6], [mat('wood', 40), mat('brick', 30), mat('glass', 10)]],
    // 主題套組 (James 2026-12-04): a whole series out in one room
    ['setRetro', '阿嬤家的味道', '湊齊「復古台味套組」', 0, () => [setsDone().includes('retro') ? 1 : 0, 1], [mat('wood', 15), mat('brick', 10)]],
    ['setWafu', '和室時光', '湊齊「和室套組」', 0, () => [setsDone().includes('wafu') ? 1 : 0, 1], [mat('wood', 25), mat('paint', 5)]],
    ['setCat', '貓咪遊樂場', '湊齊「貓咪遊樂場」套組', 0, () => [setsDone().includes('catPark') ? 1 : 0, 1], [mat('wood', 15), mat('cement', 5)]],
    ['setHeritage', '古厝的午後', '湊齊「閩南古厝套組」', 0, () => [setsDone().includes('heritage') ? 1 : 0, 1], [mat('wood', 25), mat('brick', 15)]],
    ['setAntique', '老街的時光', '湊齊「老街古董套組」', 0, () => [setsDone().includes('antique') ? 1 : 0, 1], [mat('wood', 25), mat('glass', 10)]],
    ['setEuro', '小咪的宮殿', '湊齊「歐式宮廷套組」', 0, () => [setsDone().includes('euro') ? 1 : 0, 1], [mat('glass', 15), mat('cement', 20), mat('paint', 10)]],
    ['crops6', '小農夫', '收成過 6 種作物', 0, () => [countSeen('crop'), 6], [seed('tomato', 3), seed('corn', 3), item(FERTILIZER.name, 3)]],
    ['cropsAll', '綠手指', '每一種作物都收成過', 0, () => [countSeen('crop'), total('crop')], [seed('strawberry', 4), seed('pumpkin', 4), seed('watermelon', 4), item(FERTILIZER.name, 6)]],
    ['cook3', '開伙了', '煮過 3 道菜', 0, () => [countSeen('dish'), 3], [crop('tomato', 4), crop('scallion', 4), crop('cabbage', 2)]],
    ['cookAll', '家常菜大師', '每一道菜都煮過', 0, () => [countSeen('dish'), total('dish')], [crop('pumpkin', 3), crop('corn', 4), crop('eggplant', 4), crop('strawberry', 3), crop('watermelon', 3)]],
    ['food8', '巷口美食家', '吃過 8 種小吃', 0, () => [countSeen('food'), 8], [crop('strawberry', 2), crop('watermelon', 1)]],
    ['foodAll', '什麼都吃過', '每一種小吃都買過', 20, () => [countSeen('food'), total('food')], [crop('strawberry', 4), crop('watermelon', 2), crop('corn', 4)]],
    ['spot3', '小小探險家', '找到 3 個祕密景點', 15, () => [countSeen('spot'), 3]],
    // 收集 (James 2026-12-05: 「再配上成就或圖鑑系統的解鎖」)
    ...SPOT_MILESTONES.map((n) => [`spot${n}`, `祕密景點 ${n} 個`, `找到 ${n} 個祕密景點`, Math.round(n * 4 + 10), () => [countSeen('spot'), n]]),
    ['spotAll', '城市的祕密', '每一個祕密景點都找到了', 500, () => [countSeen('spot'), total('spot')]],
    ...Object.entries({ home: '本里', banxin: '板橋新莊', sanchong: '三重', shilin: '士林', luzhou: '蘆洲', tamsui: '淡水', datong: '大同', zhongshan: '中山', yonghe: '永和', wanhua: '萬華', beitou: '北投', xinyi: '信義', zhonghe: '中和', xindian: '新店', zhongzheng: '中正', daan: '大安', jingmei: '景美', muzha: '木柵', shenkeng: '深坑' }).map(([area, name]) => [`spotArea_${area}`, `${name}的祕密`, `找到${name}每一個祕密景點`, 80, () => [seenOf('spot').filter((id) => AREA_SPOTS[area].includes(id)).length, AREA_SPOTS[area].length]]),
    ['spotGarden', '巷弄裡的花園', '找到每一個藏在巷子裡的小花園', 20, () => [kindSeen('garden'), spotsOf('garden').length]],
    ['spotRoof', '屋頂上的貓', '爬上每一個老屋頂', 25, () => [kindSeen('roof'), spotsOf('roof').length]],
    ['spotRiver', '河堤散步', '找到每一個河邊的祕密景點', 20, () => [kindSeen('river'), spotsOf('river').length]],
    ['stray1', '第一個街貓朋友', '和一隻街貓變成朋友', 10, () => [countSeen('stray'), 1]],
    ['stray5', '貓緣很好', '和 5 隻街貓變成朋友', 25, () => [countSeen('stray'), 5]],
    ['strayAll', '街貓的老大', '每一隻街貓都是朋友', 150, () => [countSeen('stray'), total('stray')]],
    ['dog1', '第一個街犬朋友', '和一隻街犬變成朋友', 10, () => [countSeen('dog'), 1]],
    ['dog4', '狗狗也喜歡我', '和 4 隻街犬變成朋友', 25, () => [countSeen('dog'), 4]],
    ['stray20', '街貓都認識我', '和 20 隻街貓變成朋友', 50, () => [countSeen('stray'), 20]],
    ['dog12', '街犬的好朋友', '和 12 隻街犬變成朋友', 45, () => [countSeen('dog'), 12]],
    ['dogAll', '貓狗一家親', '每一隻街犬都是朋友', 120, () => [countSeen('dog'), total('dog')]],
    // 河堤釣魚 (James 2026-12-05)
    ['fish1', '第一條魚', '在河堤釣到一條魚', 10, () => [countSeen('fish'), 1]],
    ['fish6', '小小釣手', '釣到 6 種不同的魚', 25, () => [countSeen('fish'), 6]],
    ['fishAll', '河川博物學家', '魚種圖鑑全部集滿', 60, () => [countSeen('fish'), total('fish')]],
    ['fish30', '釣魚達人', '總共釣到 30 條魚', 30, () => [Object.values(save.data.fishing?.caught || {}).reduce((a, b) => a + b, 0), 30]],
    // 便當小舖 (James 2026-12-05): cooking-side rewards, vegetables and seeds
    ['bento10', '開張大吉', '便當小舖賣出 10 份', 0, () => [save.data.bento?.sold || 0, 10], [crop('tomato', 4), crop('cabbage', 2), seed('pumpkin', 3)]],
    ['bento80', '慢慢家的便當', '便當小舖賣出 80 份', 0, () => [save.data.bento?.sold || 0, 80], [crop('pumpkin', 3), crop('watermelon', 2), seed('strawberry', 4), item(FERTILIZER.name, 5)]],
    ['bentoRegs', '老主顧', '有 5 位熟客來過 10 次以上', 0, () => [Object.values(save.data.bento?.regs || {}).filter((n) => n >= 10).length, 5], [crop('corn', 4), crop('strawberry', 3), seed('watermelon', 4)]],
    // 慢慢捷運 (James 2026-12-06)
    ['mrtRide1', '第一次搭捷運', '搭一次慢慢捷運', 10, () => [Math.min(save.data.mrt?.rides || 0, 1), 1]],
    ['mrtOpen1', '第一段通車', '有一段慢慢捷運通車了', 30, () => [Math.min(Object.keys(save.data.mrt?.open || {}).length, 1), 1]],
    ...Object.entries(MRT_LINES).map(([ln, L]) => [`mrtLine_${ln}`, `${L.name}全線通車`, `${L.name}每一站都蓋好、全線通車`, 80, () => [Object.keys(save.data.mrt?.open || {}).filter((k) => k.startsWith(ln + ':')).length, L.stops.length - 1], [mat('cement', 30), mat('glass', 15)]]),
    ['mrtDay10', '捷運通勤族', '同一天搭 10 次慢慢捷運', 30, () => [Math.min(save.data.mrt?.best || 0, 10), 10]],
    ['mrtEnd', '坐到底站', '搭到任何一條線的終點站', 15, () => [Math.min(save.data.mrt?.end || 0, 1), 1]],
    ['mrtStampAll', '集章達人', '捷運集章本每一站都蓋到了', 200, () => [countSeen('mrt'), total('mrt')]],
    // 城市建設 (James 2026-12-05): rewards are building materials, like the other building ones
    ['civic1', '一點心意', '捐錢蓋好第一個城市建設', 20, () => [countSeen('civic'), 1]],
    ['civic3', '熱心里民', '蓋好 3 個城市建設', 0, () => [countSeen('civic'), 3], [mat('brick', 15), mat('wood', 15)]],
    ['civicHome', '本里的好鄰居', '本里 6 個建設預定地都蓋好了', 50, () => [civicIn('home'), 6], [mat('brick', 25), mat('cement', 25), mat('wood', 25)]],
    ['civicBanxin', '板橋新莊的推手', '板橋新莊 3 個建設預定地都蓋好了', 60, () => [civicIn('banxin'), 3], [mat('brick', 30), mat('cement', 30), mat('glass', 10)]],
    ['civicShilin', '士林的老朋友', '士林 3 個建設預定地都蓋好了', 60, () => [civicIn('shilin'), 3], [mat('wood', 30), mat('glass', 15), mat('paint', 10)]],
    ['civicLuzhou', '蘆洲的老街坊', '蘆洲 3 個建設預定地都蓋好了', 70, () => [civicIn('luzhou'), 3], [mat('brick', 40), mat('wood', 40), mat('paint', 15)]],
    ['civicTamsui', '淡水的夕陽', '淡水 3 個建設預定地都蓋好了', 100, () => [civicIn('tamsui'), 3], [mat('glass', 30), mat('wood', 50), mat('paint', 20)]],
    ['civicDatong', '大稻埕的老店家', '大同 5 個建設預定地都蓋好了', 110, () => [civicIn('datong'), 5], [mat('brick', 40), mat('wood', 40), mat('paint', 20)]],
    ['civicZhongshan', '中山北路的樟樹', '中山 5 個建設預定地都蓋好了', 120, () => [civicIn('zhongshan'), 5], [mat('glass', 40), mat('wood', 40), mat('paint', 20)]],
    ['civicYonghe', '永和的豆漿香', '永和 8 個建設預定地都蓋好了', 100, () => [civicIn('yonghe'), 8], [mat('wood', 40), mat('brick', 30), mat('paint', 20)]],
    ['civicWanhua', '艋舺的紅磚', '萬華 5 個建設預定地都蓋好了', 110, () => [civicIn('wanhua'), 5], [mat('brick', 50), mat('wood', 30), mat('paint', 20)]],
    ['civicBeitou', '北投的溫泉煙', '北投 5 個建設預定地都蓋好了', 120, () => [civicIn('beitou'), 5], [mat('wood', 50), mat('glass', 20), mat('paint', 20)]],
    ['civicXinyi', '101 腳下的城市', '信義 6 個建設預定地都蓋好了', 160, () => [civicIn('xinyi'), 6], [mat('glass', 60), mat('wood', 30), mat('paint', 30)]],
    // 永和起始線 (James 2026-12-05)
    ['civicZhonghe', '烘爐地的燈籠', '中和 5 個建設預定地都蓋好了', 100, () => [civicIn('zhonghe'), 5], [mat('brick', 40), mat('wood', 30), mat('paint', 20)]],
    ['civicXindian', '碧潭的吊橋', '新店 5 個建設預定地都蓋好了', 110, () => [civicIn('xindian'), 5], [mat('wood', 50), mat('cement', 30), mat('paint', 20)]],
    ['civicZhongzheng', '公館的河岸', '中正 5 個建設預定地都蓋好了', 130, () => [civicIn('zhongzheng'), 5], [mat('brick', 40), mat('glass', 30), mat('paint', 20)]],
    ['civicDaan', '森林公園的樹蔭', '大安 5 個建設預定地都蓋好了', 140, () => [civicIn('daan'), 5], [mat('wood', 50), mat('glass', 30), mat('paint', 20)]],
    // 永和線的支線 (James 2026-12-05)
    ['civicJingmei', '景美溪的白鷺鷥', '景美 5 個建設預定地都蓋好了', 110, () => [civicIn('jingmei'), 5], [mat('wood', 40), mat('cement', 30), mat('paint', 20)]],
    ['civicMuzha', '貓纜上的夜景', '木柵 5 個建設預定地都蓋好了', 130, () => [civicIn('muzha'), 5], [mat('wood', 40), mat('glass', 30), mat('paint', 20)]],
    ['civicShenkeng', '老街的豆腐香', '深坑 5 個建設預定地都蓋好了', 130, () => [civicIn('shenkeng'), 5], [mat('brick', 50), mat('wood', 30), mat('paint', 20)]],
    ['shelter1', '動物之家', '蓋好第一間動物之家', 30, () => [CIVIC_LOTS.filter((l) => l.kind === 'shelter' && save.data.civic?.lots?.[l.id]?.built).length, 1], [mat('wood', 20)]],
    ['shelterAll', '每一區都有家', '六區的動物之家都蓋好了', 200, () => [CIVIC_LOTS.filter((l) => l.kind === 'shelter' && save.data.civic?.lots?.[l.id]?.built).length, 6], [mat('wood', 50), mat('brick', 50), mat('glass', 20)]],
    ['rescue10', '小小獸醫', '在動物之家照顧 10 隻受傷生病的小動物', 80, () => [save.data.shelter?.rescued || 0, 10], [mat('wood', 20), mat('cement', 20)]],
    ['adopt1', '帶你回家', '從動物之家認養第一隻動物', 50, () => [(save.data.shelter?.ever || []).length, 1]],
    ['adoptAll', '動物之家的好朋友', '六隻招牌動物都認養過', 300, () => [(save.data.shelter?.ever || []).length, 6], [mat('wood', 60), mat('glass', 30), mat('paint', 20)]],
    ['civicSanchong', '三重的好朋友', '三重 4 個建設預定地都蓋好了', 70, () => [civicIn('sanchong'), 4], [mat('brick', 40), mat('cement', 30), mat('wood', 30)]],
    ['findAll', '撿寶達人', '路邊的每一種東西都撿過', 20, () => [countSeen('find'), total('find')], [item(FERTILIZER.name, 4)]],
    ['furn20', '布置控', '擁有過 20 種家具', 0, () => [countSeen('furniture'), 20], [mat('wood', 30), mat('glass', 6)]],
    ['trip1', '第一次全家旅行', '帶回第一個伴手禮', 20, () => [countSeen('souvenir'), 1]],
    ['trip5', '旅行達人', '收集 5 個伴手禮', 60, () => [countSeen('souvenir'), 5]],
    ['landlord', '有殼一族', '買下一間房子或一塊地', 0, () => [Object.keys(save.data.realty?.owned || {}).length, 1], [mat('brick', 40), mat('cement', 30)]],
    ['basement', '地下王國', '蓋好地下室房間或地下停車場', 0, () => [save.data.basement?.room || save.data.basement?.garage ? 1 : 0, 1], [mat('cement', 30), mat('wood', 20)]],
    ['dresser', '衣櫃滿滿', '擁有 6 件衣服', 20, () => [(save.data.wardrobe?.owned || []).length, 6]],
    ['saver', '小富翁', '身上有 500 條小魚乾', 20, () => [Math.floor(save.data.fish || 0), 500]],
    ['busker1', '捧場的觀眾', '打賞街頭藝人，收到第一份回禮', 10, () => [countSeen('busker'), 1]],
    ['craft1', '第一件手作', '在慢慢手作工坊做好第一件作品', 10, () => [countSeen('craft'), 1]],
    ['craftRare', '窯變驚喜', '做出一件稀有花樣的手作作品', 30, () => [CRAFT_ITEMS.filter((c) => c.look[3] && seenOf('craft').includes(c.id)).length, 1]],
    ['nap1', '一起睡午覺', '第一次陪街貓或街犬朋友睡午覺', 10, () => [countSeen('nap'), 1]],
    ['nap5', '午睡專家', '在 5 種不同的地方睡過午覺', 40, () => [countSeen('nap'), 5]],
    ['fortune1', '第一支籤', '在福德宮求到第一支籤', 10, () => [save.data.temple?.draws || 0, 1]],
    ['fortuneTop', '上上大吉', '求到一支上上籤', 30, () => [save.data.temple?.top || 0, 1]],
    ['temple5', '拜拜走透透', '在 5 間不同的福德宮拜過拜', 40, () => [(save.data.temple?.visited || []).length, 5]],
    ['templeAll', '土地公都認識我', `${TEMPLE_COUNT} 間福德宮全部拜過`, 150, () => [(save.data.temple?.visited || []).length, TEMPLE_COUNT]],
    ['date1', '第一次約吃飯', '在慢其林三星餐酒館約家人吃一頓', 10, () => [save.data.outing?.n || 0, 1]],
    ['date10', '常常一起吃飯', '在慢其林三星餐酒館約家人吃 10 次', 50, () => [save.data.outing?.n || 0, 10]],
    ['buskerAll', '街頭藝術的朋友', '4 種街頭藝人的回禮都收到了', 40, () => [countSeen('busker'), total('busker')]],
  ];
  // 圖鑑徽章 (James 2026-12-05: 圖鑑收集的獎勵加好一點，吸引玩家去蒐集；徽章可以放在收藏室). Every page of
  // the 圖鑑 has a 銅徽章 at half and a 金徽章 when it's full. The 金徽章 pays 10 條 for every two
  // entries (50 at least, 300 at most: a workday is about 50), the 銅徽章 about a third of that.
  // They are rows like the 成就 (claimed the same way) with a 7th field, shown on their own tab
  // and hung under the page's board in the 收藏室 (expand.js).
  const goldOf = (n) => Math.min(300, Math.max(50, Math.round(n / 2) * 10));
  for (const p of PAGES) {
    const n = p.list.length;
    if (n < 2) continue;
    const gold = goldOf(n);
    const half = Math.ceil(n / 2);
    ACH.push([`badge:${p.key}:half`, `${p.name}・銅徽章`, `${p.name}圖鑑收集到一半（${half} 樣）`, Math.max(15, Math.round((gold * 0.35) / 5) * 5), () => [countSeen(p.key), half], null, { page: p.key, tier: 'bronze' }]);
    ACH.push([`badge:${p.key}:all`, `${p.name}・金徽章`, `${p.name}圖鑑全部集滿（${n} 樣）`, gold, () => [countSeen(p.key), n], null, { page: p.key, tier: 'gold' }]);
  }
  const isBadge = (row) => !!row[6];
  const rewardsOf = (row) => [...(row[3] ? [{ kind: 'fish', n: row[3] }] : []), ...(row[5] || [])];
  const rewardText = (row) => rewardsOf(row).map(giftName).join('、');
  const rewardHtml = (row) => rewardsOf(row).map((g) => {
    const name = giftName(g);
    const pic = g.kind === 'fish' ? '' : iconByName(name.replace(/ ×\d+$/, ''));
    return `<span class="rw">${pic ? `<img class="thumb mini" src="${pic}" alt="">` : g.kind === 'fish' ? '🐟' : ''}${name}</span>`;
  }).join('');
  const progress = (row) => {
    try { const [now, goal, miss] = row[4](); return [Math.max(0, Math.min(goal, now || 0)), goal, miss || '']; } catch { return [0, 1, '']; }
  };
  const unclaimed = () => ACH.filter(([id]) => A().ach[id] != null && !A().claimed.includes(id)).length;

  // 紅點 (James 2026-12-06: 「成就圖鑑因為分類眾多，可以領取的小分類應該要有紅點」). The 成就 tab is
  // split into small categories; every category, tab and the menu entry that leads to something
  // waiting to be claimed shows a red dot with how many, the same pill as the 城市建設 overview.
  const ACH_CATS = [
    ['work', '工作', /^(firstPay|work|promo|talk)/],
    ['home', '家與布置', /^(firstWall|likeHome|comfort|homeLv|set|furn|landlord|basement|craft|date)/],
    ['farm', '種田料理', /^(crops|cook|food|bento)/],
    ['explore', '探索旅行', /^(spot|find|busker|trip|fortune|temple)/],
    ['animal', '街貓街犬', /^(stray|dog|nap)/],
    ['fish', '釣魚', /^fish/],
    ['mrt', '捷運', /^mrt/],
    ['civic', '城市建設', /^(civic|shelter|rescue|adopt)/],
    ['other', '其他', /./],
  ];
  const catOf = (row) => ACH_CATS.find(([, , re]) => re.test(row[0]))[0];
  const waiting = (row) => A().ach[row[0]] != null && !A().claimed.includes(row[0]);
  const waitIn = (rows) => rows.filter(waiting).length;
  const dot = (n) => (n ? `<i class="dot">${n}</i>` : '');
  // claimable badges of one 圖鑑 page (its 銅徽章 / 金徽章)
  const pageWait = (key) => ACH.filter((r) => r[6]?.page === key && waiting(r));
  const setBadge = () => { const n = unclaimed(); badge.textContent = n ? String(n) : ''; onDots?.(n); };

  // ---- look at the save: anything new? ----
  function scan(quiet = false) {
    const a = A();
    const bag = save.data.bag || {};
    const own = new Set([...Object.keys(save.data.storage || {}).filter((k) => save.data.storage[k] > 0), ...(save.data.homeItems || []).filter((i) => !i.preview).map((i) => i.id)]);
    const worn = new Set(save.data.wardrobe?.owned || []);
    const fresh2 = [];
    for (const page of PAGES) {
      const seen = seenOf(page.key);
      for (const e of page.list) {
        if (seen.includes(e.id)) continue;
        if ((e.bag && bag[e.bag] > 0) || (e.item && own.has(e.item)) || (e.worn && worn.has(e.worn)) || (e.flag && e.flag(save.data.explore || {}, save.data)) || (e.fished && save.data.fishing?.caught?.[e.fished] > 0) || (e.civic && save.data.civic?.lots?.[e.civic]?.built) || (e.mrt && save.data.mrt?.stamps?.includes(e.mrt)) || (e.shelter && save.data.shelter?.met?.includes(e.shelter))) { seen.push(e.id); fresh2.push(e.name); }
      }
    }
    // individual sessions finished (the job only keeps today's count)
    const j = job();
    if (j.day != null) {
      if (a.last.day === j.day && j.sessions > (a.last.sessions || 0)) a.count.sessions = (a.count.sessions || 0) + (j.sessions - a.last.sessions);
      a.last.day = j.day;
      a.last.sessions = j.sessions || 0;
    }
    const got = [];
    for (const row of ACH) {
      const [id, name] = row;
      if (a.ach[id] != null) continue;
      const [now, goal] = progress(row);
      if (now >= goal) { a.ach[id] = clock.day; got.push(name); }
    }
    if (fresh2.length || got.length) {
      save.update({ album: a });
      setBadge();
      if (panel.classList.contains('show')) render();
      if (!quiet) {
        if (got.length) { sfx?.ding?.(); say(`達成成就「${got.join('」「')}」！到選單的「圖鑑與成就」領獎勵。`); }
        else say(`圖鑑新增：${fresh2.slice(0, 3).join('、')}${fresh2.length > 3 ? ` 等 ${fresh2.length} 樣` : ''}。`);
      }
    }
  }

  // ---- the panel ----
  let tab = 'ach';
  let achCat = 'all';
  const tabsEl = panel.querySelector('.tabs');
  const listEl = panel.querySelector('.list');
  const footEl = panel.querySelector('footer');
  function claim(id) {
    const a = A();
    const row = ACH.find((r) => r[0] === id);
    if (!row || a.ach[id] == null || a.claimed.includes(id)) return;
    a.claimed.push(id);
    save.update({ album: a });
    for (const g of rewardsOf(row)) give(g);
    sfx?.ding?.();
    say(`「${row[1]}」的獎勵：${rewardText(row)}。`);
    setBadge();
    render();
  }
  function render() {
    const a = A();
    const tabRows = ACH.filter((r) => (tab === 'badge') === isBadge(r));
    const rows = tab === 'ach' && achCat !== 'all' ? tabRows.filter((r) => catOf(r) === achCat) : tabRows;
    const doneOf = (list) => list.filter(([id]) => a.ach[id] != null).length;
    const done = doneOf(rows);
    const achRows = ACH.filter((r) => !isBadge(r));
    const badgeRows = ACH.filter(isBadge);
    const tabs = [['ach', `成就 ${doneOf(achRows)}/${achRows.length}`, waitIn(achRows)], ['badge', `徽章 ${doneOf(badgeRows)}/${badgeRows.length}`, waitIn(badgeRows)], ...PAGES.map((p) => [p.key, `${p.name} ${countSeen(p.key)}/${p.list.length}`, pageWait(p.key).length])];
    tabsEl.innerHTML = tabs.map(([k, n, w]) => `<button class="chip tab${k === tab ? ' on' : ''}" data-k="${k}">${n}${dot(w)}</button>`).join('');
    tabsEl.querySelectorAll('button').forEach((b) => { b.onclick = () => { tab = b.dataset.k; render(); listEl.scrollTop = 0; }; });
    if (tab === 'ach' || tab === 'badge') {
      // waiting to be claimed first, then still to do, then claimed
      const rank = ([id]) => (a.ach[id] == null ? 1 : a.claimed.includes(id) ? 2 : 0);
      const wait = rows.filter(([id]) => a.ach[id] != null && !a.claimed.includes(id)).length;
      const head = `<li class="ach-sum"><b>${tab === 'badge' ? '徽章' : '已完成'} ${done} / ${rows.length}</b><span class="bar"><i style="width:${Math.round((done / rows.length) * 100)}%"></i></span><small>${wait ? `有 ${wait} 個獎勵還沒領` : done === rows.length ? '全部達成了！' : tab === 'badge' ? '每一頁圖鑑收集到一半得銅徽章、集滿得金徽章，會掛在收藏室' : `還有 ${rows.length - done} 個等你完成`}</small></li>`;
      // the 成就 tab's small categories, each with its own red dot
      const cats = tab !== 'ach' ? '' : `<li class="ach-cats">${[['all', '全部', achRows], ...ACH_CATS.map(([k, n]) => [k, n, achRows.filter((r) => catOf(r) === k)])].filter(([, , list]) => list.length).map(([k, n, list]) => `<button class="chip tab${k === achCat ? ' on' : ''}" data-c="${k}">${n} ${doneOf(list)}/${list.length}${k === 'all' ? '' : dot(waitIn(list))}</button>`).join('')}</li>`;
      listEl.innerHTML = cats + head + [...rows].sort((x, y) => rank(x) - rank(y)).map((row) => {
        const [id, name, how] = row;
        const got = a.ach[id] != null;
        const claimed = a.claimed.includes(id);
        // how far along: 已完成／總數 (James 2026-12-04)
        const [now, goal, miss] = got ? [0, 0, ''] : progress(row);
        const prog = got || goal <= 1 ? '' : `<small class="prog"><span class="bar"><i style="width:${Math.round((now / goal) * 100)}%"></i></span>${now} / ${goal}${miss ? `・還差${miss}` : ''}</small>`;
        const mark = row[6] ? (got ? (row[6].tier === 'gold' ? '🥇' : '🥉') : '▫️') : got ? '🏅' : '▫️';
        return `<li class="shop-item ach${got ? ' got' : ''}"><div><b>${mark} ${name}</b><small>${how}${got ? `・第 ${a.ach[id]} 天達成` : ''}</small>${prog}${claimed ? '' : `<small class="rws">獎勵：${rewardHtml(row)}</small>`}</div>${got && !claimed ? `<button class="chip buy" data-id="${id}">領取</button>` : `<span class="muted">${claimed ? '已領' : ''}</span>`}</li>`;
      }).join('');
      listEl.querySelectorAll('button[data-id]').forEach((b) => { b.onclick = () => claim(b.dataset.id); });
      listEl.querySelectorAll('button[data-c]').forEach((b) => { b.onclick = () => { achCat = b.dataset.c; render(); listEl.scrollTop = 0; }; });
      footEl.textContent = '達成後按「領取」拿獎勵。之前就做到的事，也會自動算進來。';
      return;
    }
    const page = PAGES.find((p) => p.key === tab);
    const seen = seenOf(page.key);
    // this page's 徽章 waiting to be claimed sit on top, so the red dot on the tab can be cleared here
    const ready = pageWait(page.key).map((row) => `<li class="shop-item ach got badge-ready"><div><b>${row[6].tier === 'gold' ? '🥇' : '🥉'} ${row[1]}</b><small>${row[2]}</small><small class="rws">獎勵：${rewardHtml(row)}</small></div><button class="chip buy" data-id="${row[0]}">領取</button></li>`).join('');
    listEl.innerHTML = ready + page.list.map((e) => (seen.includes(e.id)
      ? `<li class="shop-item entry got${e.pic ? ' with-thumb' : ''}">${e.pic ? img(e.pic()) : ''}<div><b>${e.name}</b>${e.desc ? `<small>${e.desc}</small>` : ''}</div></li>`
      : `<li class="shop-item entry${e.pic ? ' with-thumb' : ''}">${e.pic ? '<span class="thumb none unknown">？</span>' : ''}<div><b>？？？</b><small>${e.hint}</small></div></li>`)).join('');
    listEl.querySelectorAll('button[data-id]').forEach((b) => { b.onclick = () => claim(b.dataset.id); });
    footEl.textContent = `第一次拿到就會記進圖鑑。${page.name}：${seen.length} / ${page.list.length}`;
  }
  function show() { scan(true); render(); panel.classList.add('show'); }
  panel.querySelector('.close').onclick = () => panel.classList.remove('show');

  // what the save already holds counts from the start, without a pile of announcements
  scan(true);
  setBadge();
  save.onChange(() => scan());
  setInterval(() => scan(), 2500);

  return { show, scan, unclaimed, pages: PAGES, achievements: ACH.filter((r) => !isBadge(r)), badges: ACH.filter(isBadge) };
}
