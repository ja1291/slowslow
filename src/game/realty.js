import { offerErrand } from './errand.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { freshHouse } from './build.js';
import { closedJob } from './sanheyuan.js';
import BASE_MAP from '../data/map.json';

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

// James 2026-12-05「空地建設費改為200塊」(購屋後的建設): the crew's wage for the shell on bought land, 400 → 200
export const BUILD_SHELL = { cost: 200, mats: { brick: 120, cement: 80, wood: 60, glass: 12 } };
const HOUSE_NAMES = ['文化路透天', '民生路兩層樓', '中山路紅磚屋', '新海路小透天', '四維路邊間', '環河路河景屋', '三重重陽路透天', '三重三和路兩層樓', '士林文林路透天', '士林至善路山景屋', '蘆洲中正路透天', '蘆洲長安街老宅', '淡水河景房', '淡水老街透天', '大同迪化街洋樓', '大同延平北路透天', '中山北路老公寓', '中山雙城街透天', '永和竹林路透天', '永和中正路公寓', '萬華西園路老屋', '萬華廣州街透天', '北投溫泉路湯屋', '北投光明路透天', '信義松仁路景觀宅', '信義眷村改建屋', '中和景平路透天', '中和華新街公寓', '新店碧潭河景屋', '新店北新路透天', '中正牯嶺街老宅', '中正廈門街洋房', '大安溫州街日式宿舍', '大安永康街公寓', '景美夜市旁公寓', '景美溪河景屋', '木柵貓纜山景屋', '木柵政大河堤透天', '深坑老街紅磚屋', '深坑山邊小三合院'];
// 6, 7: 三重 (James 2026-12-05 中期規劃書: about a tenth cheaper than 板橋), for sale once 三重 opens
const HOUSE_DISTRICT = { 6: 'sanchong', 7: 'sanchong', 8: 'shilin', 9: 'shilin', 10: 'luzhou', 11: 'luzhou', 12: 'tamsui', 13: 'tamsui', 14: 'datong', 15: 'datong', 16: 'zhongshan', 17: 'zhongshan', 18: 'yonghe', 19: 'yonghe', 20: 'wanhua', 21: 'wanhua', 22: 'beitou', 23: 'beitou', 24: 'xinyi', 25: 'xinyi', 26: 'zhonghe', 27: 'zhonghe', 28: 'xindian', 29: 'xindian', 30: 'zhongzheng', 31: 'zhongzheng', 32: 'daan', 33: 'daan' , 34: 'jingmei', 35: 'jingmei', 36: 'muzha', 37: 'muzha', 38: 'shenkeng', 39: 'shenkeng' };
const LAND_NAMES = ['重陽路空地', '承德路空地', '中正路空地', '溪崑空地'];
const HOUSE_COL = ['#e8d9c0', '#d9c4a8', '#c97a5a', '#e6e2d6', '#cfd8d2', '#e9d2c2', '#d8d0c2', '#c9b8a0', '#e2dccf', '#cfd6c8', '#e6d4bc', '#c98a6a', '#f2f0ea', '#d9b89a', '#e6d2b0', '#d8c8b4', '#e9e5dc', '#d4c0a8', '#e8dcc4', '#d6d0c4', '#c98a6a', '#e2d2b8', '#d8c8a8', '#e6e0d4', '#eceae4', '#d8ccb8', '#e2d6c2', '#d8cfc0', '#cfdcd8', '#e6d8c2', '#d4c4ac', '#e9e2d2', '#c9b89a', '#e0d8cc', '#e6d6c0', '#d2dcd4', '#dcd4c4', '#e8dcc8', '#c9805a', '#d8c8a8'];
// How well fitted a house comes (James 2026-12-04: "內部的格局依照該房子的高級程度，有的需要自行擴建
// 廚房、儲藏室、收藏間、客廳，有的是已經全部預設好，但是相對價格就會比較高"). The rooms a house
// does not come with can be added later like the 三合院's wings (expand.js: about 1600 + 1500 + 1200 +
// 1400 條 for the four, and days of waiting), so a house that has them costs about that much more.
//
// (James 2026-12-05) Every house for sale has a 浴室 built in ("所有遊戲中販售的房屋物件都要有浴室這個
// 內建空間"), with the basics plumbed in; and the 電梯大樓 above the houses come with everything,
// finer floors and walls, and the kitchen and bathroom fitted ("越貴的可以有內建的華麗格局").
//   rooms: built from the first time the cat walks in (a room listed after the one it opens off)
//   fit:   what stands in a room already: [catalog id, x, z, quarter turns] on the room's own grid
//   floors / wall: the finish of those rooms where it is not the crew's usual; plan: the main layout
const BATH = {
  // (the wing's partitions are half a unit thick: pieces stand 0.25 clear of the lines z = -6 and x = 2)
  toilet: ['toilet', -5.1, -4.7, 0], washlet: ['washlet', -5.1, -4.7, 0],
  basin: ['basin', -2.2, -5.1, 0], vanity: ['vanity', -2.2, -5.0, 0],
  tub: ['bathtub', -4.9, 1.9, 0], spa: ['jacuzzi', -4.2, 2.1, 0],
  shower: ['showerBooth', 0.5, -4.5, 0], washer: ['washer', 0.9, 1.0, 3], shelf: ['toiletryShelf', 1.2, 2.8, 3], mat: ['bathMat', -2.6, 1.9, 1],
};
const KITCHEN = { stove: ['gasStove', -5.1, 0.5, 1], counter: ['kitchenCounter', 5.1, 0.7, 3], fridge: ['fridge', 4.8, -8.9, 0] };
const ALL_ROOMS = ['bath', 'kitchen', 'living', 'collection'];
export const HOUSE_GRADES = {
  shell: { name: '毛胚', rooms: [], short: '毛胚，房間都要自己擴建', text: '自己蓋的房子，每個房間都要請工人擴建' },
  basic: { name: '基本款', rooms: ['bath'], fit: { bath: [BATH.toilet, BATH.basin] }, short: '基本款，附浴室', text: '主屋加一間浴室（馬桶、洗手台裝好了），廚房、客廳、收藏室要自己請工人擴建' },
  mid: { name: '附廚房客廳', rooms: ['bath', 'kitchen', 'living'], fit: { bath: [BATH.toilet, BATH.basin, BATH.tub] }, short: '附浴室、廚房、客廳', text: '附浴室（有浴缸）、廚房和客廳，收藏室可以自己請工人擴建' },
  full: { name: '全配', rooms: ALL_ROOMS, fit: { bath: [BATH.toilet, BATH.vanity, BATH.tub, BATH.washer] }, short: '全配，四個房間都附', text: '浴室（浴櫃、浴缸、洗衣機）、廚房、客廳、收藏室全部蓋好' },
  // 電梯大樓
  suite: {
    name: '精裝兩房', rooms: ALL_ROOMS, plan: 'two', wall: 'washi', floors: { main: ['e', 'w'], living: 'e' },
    fit: { bath: [BATH.toilet, BATH.vanity, BATH.tub, BATH.washer, BATH.mat], kitchen: [KITCHEN.stove, KITCHEN.counter] },
    short: '精裝兩房，四個房間都附', text: '兩房一廳，客廳人字拼木地板、和紙牆；浴室、廚房、客廳、收藏室都有，瓦斯爐、流理台、浴缸、洗衣機裝好了',
  },
  deluxe: {
    name: '豪華三房', rooms: ALL_ROOMS, plan: 'three', wall: 'molding', floors: { main: ['e', 'h', 'm'], living: 'e', collection: 'e' },
    fit: { bath: [BATH.washlet, BATH.vanity, BATH.tub, BATH.shower, BATH.washer, BATH.mat], kitchen: [KITCHEN.stove, KITCHEN.counter, KITCHEN.fridge] },
    short: '豪華三房，歐式裝潢、淋浴間', text: '三房一廳，歐式線板牆、人字拼和檜木地板、一間和室；廚房三件式、免治馬桶、浴缸、淋浴間都裝好了',
  },
  grand: {
    name: '頂級三房', rooms: ALL_ROOMS, plan: 'three', wall: 'marbleWall', floors: { main: ['b', 'e', 'h'], bath: 'b', kitchen: 'b', living: 'e', collection: 'e' },
    fit: { bath: [BATH.washlet, BATH.vanity, BATH.spa, BATH.shower, BATH.washer, BATH.shelf], kitchen: [KITCHEN.stove, KITCHEN.counter, KITCHEN.fridge] },
    short: '頂級三房，大理石、按摩浴缸', text: '三房一廳，整層大理石牆和大理石地板，臥室人字拼、書房檜木；按摩浴缸、淋浴間、免治馬桶、廚房三件式全部裝好，買了直接住',
  },
};
const HOUSE_GRADE = ['basic', 'mid', 'mid', 'basic', 'full', 'full', 'basic', 'mid', 'mid', 'full', 'basic', 'mid', 'full', 'mid', 'mid', 'basic', 'full', 'mid', 'basic', 'mid', 'mid', 'basic', 'full', 'mid', 'full', 'mid', 'basic', 'mid', 'full', 'mid', 'mid', 'full', 'full', 'mid', 'basic', 'mid', 'full', 'mid', 'mid', 'full'];
// (James 2026-12-05 「其他地區的房租跟房價 幫我參考真實的市場相對價格」, chose 「照表改」: 淡水 is about half
// of 板橋 by 實價登錄, so its two houses 9200/4600 → 5100/2550; the rest already matched)
// 14–17 大同、中山 (James 2026-12-05): before the 台北市 factor below (大同 ×1.25, 中山 ×1.55 by 實價登錄)
// 18–25 永和、萬華、北投、信義 (James 2026-12-05「D好了」): before the area factor (永和 ×0.95, 萬華 ×1.2,
// 北投 ×1.3, 信義 ×2.0: 信義 the dearest, 永和 the cheapest way in)
// 34–39 景美、木柵、深坑 (永和線的支線, James 2026-12-05; 景美 ×1.2, 木柵 ×1.25, 深坑 ×0.9)
// 26–33 中和、新店、中正、大安 (永和起始線, James 2026-12-05): before the area factor (中和 ×0.9, 新店 ×1.0,
// 中正 ×1.5, 大安 ×1.8)
const HOUSE_PRICE = [3200, 4800, 5500, 2900, 7400, 8600, 2700, 4300, 5200, 7800, 2500, 3900, 5100, 2550, 4400, 3600, 6200, 4600, 2600, 3400, 3200, 4200, 6400, 4000, 7600, 4800, 2800, 3600, 4600, 3400, 3800, 5600, 6800, 4200, 3000, 3800, 4800, 3600, 3400, 5200];
// the plots by where they really are (same day): 中港路 新莊 ×0.8, 過圳街 三重 (base 1650 ≈ ×0.85), 中正路 士林 ×1.45,
// 溪崑 (by 樹林) ×0.7; `area` only prices them, it does not lock them behind a district
const LAND_PRICE = [2000, 1650, 1750, 2000];
const LAND_AREA = ['xinzhuang', 'sanchong', 'shilin', 'shulin'];
// 實價登錄 2025–26 relative to 板橋 (Ultra Advisor 成屋, 經濟日報 士林 82.6 萬/坪, 住展 預售)
// the list prices before 2026-12-05's repricing: a house or plot bought before keeps that value
const OLD_PRICE = { house12: 9200, house13: 4600, house8: 5200, house9: 7800, land0: 1500, land1: 1800, land2: 1300, land3: 2200 };
export const AREA_PRICE = { shilin: 1.45, xinzhuang: 0.8, shulin: 0.7, datong: 1.25, zhongshan: 1.55, yonghe: 0.95, wanhua: 1.2, beitou: 1.3, xinyi: 2.0, zhonghe: 0.9, xindian: 1.0, zhongzheng: 1.5, daan: 1.8, jingmei: 1.2, muzha: 1.25, shenkeng: 0.9 };
// the districts in 台北市 (the rest are 新北市): a 台北 tag, and 新北 land always cheaper
export const TAIPEI_AREAS = new Set(['shilin', 'datong', 'zhongshan', 'wanhua', 'beitou', 'xinyi', 'zhongzheng', 'daan', 'jingmei', 'muzha']);
// 電梯大樓 (James 2026-12-05: "目前可以買的房屋好像還沒有電梯大樓，再新增 4 到 5 個比較高級的大樓，
// 然後價格可以到 12000 左右"): one flat high up in each of five towers (names made up). floors: how
// tall the tower stands, at: the storey the flat is on.
export const TOWERS = [
  { name: '府中雅築', at: 8, floors: 12, price: 9200, grade: 'suite', color: '#d9cdbd', trim: '#8a7a66' },
  { name: '江翠水岸', at: 11, floors: 15, price: 9900, grade: 'suite', color: '#c9d6dc', trim: '#5f7f8a' },
  { name: '新板雲頂', at: 15, floors: 18, price: 10600, grade: 'deluxe', color: '#e2ddd2', trim: '#3d4a5a' },
  { name: '林園大苑', at: 18, floors: 21, price: 11300, grade: 'deluxe', color: '#d8c8b0', trim: '#6e4628' },
  { name: '慢城之星', at: 23, floors: 25, price: 12000, grade: 'grand', color: '#cfd4dc', trim: '#b8962e' },
];
const STOREY = 3.3;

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

// the face of a tower: a grid of windows a storey high, balconies under them; the storey `mine`
// (counted from the ground) is lit warm. cols: how many windows across.
function towerTex(t, mine = 0, cols = 5) {
  const rows = t.floors - 1; // the podium takes the ground floor
  const c = document.createElement('canvas');
  c.width = cols * 32;
  c.height = rows * 32;
  const g = c.getContext('2d');
  g.fillStyle = t.color;
  g.fillRect(0, 0, c.width, c.height);
  for (let r = 0; r < rows; r++) {
    const storey = t.floors - r; // the top row is the top storey
    const y = r * 32;
    for (let k = 0; k < cols; k++) {
      g.fillStyle = storey === mine ? '#ffd98a' : (r * 7 + k * 3) % 5 ? '#9fc0d4' : '#7fa6bf';
      g.fillRect(k * 32 + 6, y + 5, 20, 15);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(k * 32 + 6, y + 5, 20, 3);
    }
    g.fillStyle = t.trim;
    g.fillRect(0, y + 23, c.width, 4); // the balcony rail
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, y + 27, c.width, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

// The main layout of a flat in a 電梯大樓: the bedrooms along the west side behind a wall with two
// doors (clear of the front door), the rest one big living and dining room; 'three' adds a study
// in the north-east corner (the east wall further back has the doorways to the 廚房 and the 客廳). floors = [the living room, the bedrooms, the study] as floor codes.
function towerFlat(plan, floors) {
  const h = freshHouse();
  h.noFixed = true;
  h.painted = true;
  h.windows = ['n', 'w', 'e'];
  h.walls = [];
  h.doors = ['v,5,2', 'v,5,7'];
  for (let j = 0; j < 10; j++) h.walls.push(`v,5,${j}`); // x = -4, the whole depth
  for (let i = 0; i < 5; i++) h.walls.push(`h,${i},5`); // z = 0, between the two bedrooms
  const f = h.floor.split('');
  const lay = (i0, i1, j0, j1, c) => { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) f[j * 14 + i] = c; };
  lay(0, 14, 0, 10, floors[0]);
  lay(0, 5, 0, 10, floors[1]);
  if (plan === 'three') {
    for (let i = 10; i < 14; i++) h.walls.push(`h,${i},5`); // z = 0, x 6..14
    for (let j = 0; j < 5; j++) h.walls.push(`v,10,${j}`); // x = 6, z -10..0
    h.doors.push('v,10,2');
    lay(10, 14, 0, 5, floors[2] || floors[1]);
  }
  h.floor = f.join('');
  return h;
}
const FLOOR_NAME = { e: 'herring', h: 'hinoki', m: 'tatami', b: 'marble', w: 'wood', t: 'tile' };

export function createRealty(scene, { city, world, save, game, home, build, player, thoughts }) {
  const props = [];
  const lots = city.lots;
  lots.filter((l) => /^house\d+$/.test(l.purpose)).forEach((l) => { const i = +l.purpose.slice(5); props.push({ id: l.purpose, lot: l, type: 'house', name: HOUSE_NAMES[i], price: HOUSE_PRICE[i], color: HOUSE_COL[i], grade: HOUSE_GRADE[i], district: HOUSE_DISTRICT[i] || null }); });
  // a house in a district that hasn't opened yet isn't for sale (civic.js sets gate.open)
  const gate = { open: () => true, name: () => '' };
  // 共享世界 (James 2026-12-06「別人買過的房子應該也要同步」): a house the other player bought is theirs
  // in this city too: not for sale, its sign says whose. takenBy(id) → their name or null (main.js)
  let takenBy = () => null;
  const forSale = (p) => (!p.district || gate.open(p.district)) && !takenBy(p.id);
  lots.filter((l) => /^land\d$/.test(l.purpose)).forEach((l) => { const i = +l.purpose.slice(4); props.push({ id: l.purpose, lot: l, type: 'land', name: LAND_NAMES[i], price: LAND_PRICE[i], color: '#e6e2d6', grade: 'shell', area: LAND_AREA[i] }); });
  lots.filter((l) => /^apt\d$/.test(l.purpose)).forEach((l) => { const t = TOWERS[+l.purpose.slice(3)]; if (t) props.push({ id: l.purpose, lot: l, type: 'apt', name: `${t.name} ${t.at} 樓`, tower: t, price: t.price, color: t.color, grade: t.grade }); });
  // 地段 (James 2026-12-05:「士林的地價應該要比新北市高，提高售價以及租金」「房屋售價跟租金還是要稍微看地段」):
  // 士林 is in 台北市, ×1.4 on the list price; then each place is worth a little more or less by what
  // is round it: a wide main road in front +8% (a narrow lane −6%), the river in view +7%, a park next
  // door +4%, 板橋車站 within walking distance +6%. Kept between ×0.9 and ×1.2, rounded to 100.
  // Rent (landlord.js) follows the price, so a house already let gets the new rent; nothing is
  // charged to anyone who bought before.
  const STATION = (BASE_MAP.landmarks || []).find((l) => l.n === '板橋車站')?.at || null;
  const near = (test, x, z, r) => { for (let a = 0; a < 12; a++) for (const d of [r * 0.5, r]) if (test(x + Math.cos(a * 0.52) * d, z + Math.sin(a * 0.52) * d)) return true; return false; };
  for (const p of props) {
    const l = p.lot;
    const tags = [];
    let f = 1;
    if (l.roadHalf >= 8) { f += 0.08; tags.push('大馬路'); } else if (l.roadHalf <= 4.5) { f -= 0.06; tags.push('巷弄'); }
    if (near((x, z) => city.inWater(x, z), l.x, l.z, 90) || /河景|水岸/.test(p.name)) { f += 0.07; tags.push('河景'); }
    if (city.inPark && near((x, z) => city.inPark(x, z), l.x, l.z, 60)) { f += 0.04; tags.push('近公園'); }
    if (STATION && Math.hypot(l.x - STATION[0], l.z - STATION[1]) < 450) { f += 0.06; tags.push('近車站'); }
    f = Math.max(0.9, Math.min(1.2, f));
    const area = p.area || p.district;
    const city2 = AREA_PRICE[area] || 1; // (was ×1.4 for 士林 only)
    if (TAIPEI_AREAS.has(area)) tags.unshift('台北市');
    p.base = p.price;
    p.price = Math.round((p.price * city2 * f) / 100) * 100;
    // what it was worth before the 實價登錄 repricing (James 2026-12-05 「已購屋的不被影響」)
    const oldBase = OLD_PRICE[p.id];
    if (oldBase != null) p.oldPrice = Math.round((oldBase * (p.district === 'shilin' ? 1.4 : 1) * f) / 100) * 100;
    p.loc = tags;
  }
  // James 2026-12-05 「不應該有像是樹林空地比台北空地貴的情況」: whatever the street adds, a plot in 新北
  // always costs less than the cheapest one in 台北市
  {
    const tp = props.filter((p) => p.type === 'land' && TAIPEI_AREAS.has(p.area || p.district));
    const cap = tp.length ? Math.min(...tp.map((p) => p.price)) : Infinity;
    for (const p of props) if (p.type === 'land' && !TAIPEI_AREAS.has(p.area || p.district) && p.price >= cap) p.price = Math.floor((cap * 0.9) / 100) * 100;
  }
  // 房價指數 (James 2026-12-06「隨著地區 縫合 捷運的開發 該區域的房價以及房租會漲價」, headlines.js):
  // what a district has risen by so far multiplies the list price above. `list` keeps the price before
  // any rise; `price` is read live everywhere (signs, 慢慢房屋, 房貸), so it follows each 7AM step.
  let upOf = () => 0; // (p) → the rise so far, 0.12 = +12% (set by headlines.js)
  for (const p of props) {
    p.list = p.price;
    Object.defineProperty(p, 'price', { configurable: true, enumerable: true, get: () => priceNow(p) });
  }
  function priceNow(p) {
    let v = Math.round((p.list * (1 + (upOf(p) || 0))) / 100) * 100;
    // (still: a plot in 新北 always costs less than the cheapest one in 台北市, whatever has risen)
    if (p.type === 'land' && !TAIPEI_AREAS.has(p.area || p.district)) {
      const tp = props.filter((q) => q.type === 'land' && TAIPEI_AREAS.has(q.area || q.district));
      if (tp.length) { const cap = Math.min(...tp.map((q) => priceNow(q))); if (v >= cap) v = Math.floor((cap * 0.9) / 100) * 100; }
    }
    return v;
  }
  const agency = { x: 0, z: 0 };
  const homeSpot = world.carSpot.pos.clone();
  const homeHeading = world.carSpot.heading;
  const homeMoto = world.motoSpot ? { pos: world.motoSpot.pos.clone(), heading: world.motoSpot.heading } : null;

  // ---- state ----
  if (!save.data.realty) save.update({ realty: { owned: {}, active: 'home', family: 'home', park: 'home' } });
  const R = () => save.data.realty;
  // James 2026-12-05 「已購屋的不被影響」: what each owned place cost stays its value (rent, 房貸) after a
  // repricing; places owned before this rule get the old list price and keep the old rent rules
  for (const [id, o] of Object.entries(R().owned || {})) {
    if (o.paid != null) continue;
    const p = props.find((q) => q.id === id);
    if (!p) continue;
    o.paid = p.oldPrice ?? p.price;
    o.oldRent = true;
  }
  const paidFor = (id) => R().owned[id]?.paid ?? props.find((q) => q.id === id)?.price;
  const oldRent = (id) => !!R().owned[id]?.oldRent;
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
    // (the footprint itself, turned with the lot: the bounds alone are a bigger box on a lot that
    // is not square to the map, and swallowed the door of three of the towers)
    const poly = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => { const v = new THREE.Vector3(x + a, 0, z + b).applyMatrix4(g.matrixWorld); return [v.x, v.z]; });
    const s = { poly, min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, h, c.z + ez), enabled: true };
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
    const standing = p.type !== 'land' || built(p.id);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: standing ? '#cfc9bd' : '#b8a27a' }));
    ground.position.y = 0.03;
    g.add(ground);
    if (p.type === 'apt') {
      // a 電梯大樓: a stone podium with the lobby doors, the tower of flats above it (the cat's own
      // storey picked out once it is hers), a crown on the roof and the name over the door
      const t = p.tower;
      const H = t.floors * STOREY;
      const wall = toon(p.color);
      const trim = toon(t.trim);
      const [tw, td, tz] = [20, 14, -1.5];
      const face = towerTex(t, mine ? t.at : 0);
      const side = towerTex(t, 0, 3);
      const mats = [side, side, wall, wall, face, face].map((m) => (m.isTexture ? new THREE.MeshLambertMaterial({ map: m }) : m));
      const body = new THREE.Mesh(new THREE.BoxGeometry(tw, H - 5, td), mats);
      body.position.set(0, 5 + (H - 5) / 2, tz);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      box(tw + 1.2, 5, td + 1.2, 0, 2.5, tz, toon('#8f8a80')); // the podium
      box(tw + 1.6, 0.5, td + 1.6, 0, 5.1, tz, trim);
      box(6, 3.8, 0.3, 0, 1.9, tz + td / 2 + 0.65, new THREE.MeshLambertMaterial({ color: '#bcd8e6', transparent: true, opacity: 0.75 })); // glass lobby doors
      box(0.25, 3.8, 0.4, 0, 1.9, tz + td / 2 + 0.7, trim);
      box(8, 0.4, 3.4, 0, 4.2, tz + td / 2 + 2.2, trim); // the canopy
      for (const x of [-3.6, 3.6]) box(0.4, 4.2, 0.4, x, 2.1, tz + td / 2 + 3.6, trim);
      for (const x of [-7, 7]) { box(1.6, 0.9, 1.6, x, 0.45, tz + td / 2 + 2, toon('#8f8a80')); const bush = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), toon('#5f9a58')); bush.position.set(x, 1.5, tz + td / 2 + 2); g.add(bush); }
      box(tw + 0.8, 1.0, td + 0.8, 0, H + 0.5, tz, trim); // the parapet
      box(tw * 0.5, 3, td * 0.5, 0, H + 2.5, tz, wall); // the lift machine room
      box(tw * 0.5 + 0.6, 0.4, td * 0.5 + 0.6, 0, H + 4.2, tz, trim);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.5), new THREE.MeshBasicMaterial({ map: signTex(t.name, t.trim) }));
      plate.position.set(0, 5.9, tz + td / 2 + 0.95);
      g.add(plate);
      solidBox(p, 0, tz, tw + 1.2, td + 1.2, H);
    } else if (standing) {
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
    const other = !mine && takenBy(p.id);
    const label = mine ? (R().rent?.[p.id] ? '出租中' : p.id === R().family ? '我們家' : '小咪的家') : other ? `${other}的家` : !forSale(p) ? `${gate.name(p.district)}開放後出售` : p.type === 'land' ? `售 空地 ${p.price}條` : `售 ${p.price}條`;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), new THREE.MeshBasicMaterial({ map: signTex(label, mine ? '#5fa86a' : other ? '#6a7fa8' : '#c0392b'), side: THREE.DoubleSide }));
    sign.position.set(l.w / 2 - 3, 3.6, l.d / 2 - 1);
    g.add(sign);
    box(0.25, 3, 0.25, l.w / 2 - 3, 1.5, l.d / 2 - 1.1, toon('#6b5a4a'));
  }
  props.forEach(draw);

  // ---- 慢慢房屋, the agency ----
  // one by 金門街 and one round the 永和 home (agencyY, James 2026-12-05「然後永和也要有房屋相關的店面」)
  const agencies = [];
  for (const l of lots.filter((q) => q.purpose === 'agency' || q.purpose === 'agencyY')) {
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
    agencies.push({ x: front.x, z: front.z });
  }
  // `agency`: the branch nearest the city's home (the one this player starts from)
  {
    const h = city.home;
    const near = agencies.slice().sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    if (near) { agency.x = near.x; agency.z = near.z; }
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
  // (also a room's: houseOf('home:bath'))
  const houseOf = (id) => (R().active === id ? save.data.house : roomOf(id) ? R().rooms?.[baseOf(id)]?.[roomOf(id)]?.house : id === 'home' ? R().homeData?.house : id === 'basement' ? save.data.basement?.roomData?.house : R().owned[id]?.data?.house);
  const homeOut = { ...world.places.lobbyOut };
  // the 三合院's own door: swap it back in first
  const lobbyIn = world.interactables.find((i) => i.name === 'lobbyIn');
  if (lobbyIn) lobbyIn.run = () => enter('home');

  // doors of the homes the cat owns, and the crew for land
  for (const p of props) {
    world.interactables.push({
      name: `door_${p.id}`, x: p.door.x, z: p.door.z, y: 0, r: 3.2,
      get label() { return built(p.id) ? (p.type === 'apt' ? `搭電梯回家（${p.name}）` : `進屋（${p.name}）`) : owned(p.id) ? `請施工隊蓋房子（${BUILD_SHELL.cost} 條＋材料）` : `${p.name}：到慢慢房屋買`; },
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
    // 跑跑腿 (James 2026-12-05): enough 小魚乾 for the crew, short only of materials → offer to fetch them
    if (save.data.fish >= BUILD_SHELL.cost && lack.length && offerErrand(BUILD_SHELL.mats, { then: () => buildShell(p) })) return;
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
    if (!p || owned(id) || save.data.fish < p.price || !forSale(p)) return false;
    const cost = p.price;
    save.addFish(-cost);
    const gr = HOUSE_GRADES[p.grade] || {};
    const day = Math.floor((save.data.clock?.min ?? 0) / 1440) + 1; // (賣房子的轉手稅 counts days held)
    const upAt = upOf(p) || 0; // 房價指數 when bought: the rent rises only with what comes after (James 2026-12-06)
    R().owned[id] = p.type === 'land' ? { built: false, paid: cost, upAt, day } : { built: true, paid: cost, upAt, day, data: { house: gr.plan ? towerFlat(gr.plan, gr.floors.main) : readyHouse(), homeItems: [], wall: gr.wall || 'milktea' } };
    // the finishes a flat comes with are the cat's to use from then on
    if (gr.plan && save.data.styles) {
      const st = save.data.styles;
      st.ownedWall = [...new Set([...(st.ownedWall || []), gr.wall])];
      st.ownedFloor = [...new Set([...(st.ownedFloor || []), ...Object.values(gr.floors).flat().map((c) => FLOOR_NAME[c]).filter(Boolean)])];
      save.update({ styles: st });
    }
    save.update({ realty: R() });
    save.flush();
    draw(p);
    return true;
  }
  // ---- the family moves; the vehicles park ----
  function moveFamily(id) {
    if (!built(id)) return false;
    if (id === 'home' && closedJob(save.data)) return false; // 三合院 being enlarged and closed (= reno.closed()): 「等三合院完工再搬」; allowed while the second floor is built (James 2026-12-06 三合院擴建)
    if (R().rent?.[id]) return false; // let to a tenant: take it back at 慢慢房屋 first (James 2026-12-05)
    R().family = id;
    save.update({ realty: R() });
    props.forEach(draw);
    hooks.onSwitch?.(R().active);
    return true;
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
    redrawWhere: (f) => props.filter(f).forEach(draw),
    // 賣房子 (James 2026-12-06, sell.js): the place stops being the cat's. Its furniture (and the
    // furniture of the rooms added to it) goes into the 三合院's storage; any tenant leaves with it;
    // the cars park at home again. Returns how many pieces went into storage.
    release(id) {
      const o = R().owned[id];
      const p = props.find((q) => q.id === id);
      if (!o || !p) return -1;
      let n = 0;
      const st = save.data.storage || (save.data.storage = {});
      const stash1 = (list) => { for (const h of list || []) if (h && h.id && !h.preview) { st[h.id] = (st[h.id] || 0) + 1; n++; } };
      stash1(o.data?.homeItems);
      for (const d of Object.values(R().rooms?.[id] || {})) stash1(d?.homeItems);
      delete R().owned[id];
      if (R().rooms) delete R().rooms[id];
      if (R().rent) delete R().rent[id];
      if (R().park === id) R().park = 'home';
      save.update({ realty: R(), storage: st });
      save.flush();
      draw(p);
      return n;
    },
    boughtDay: (id) => R().owned[id]?.day ?? null,
    // 房價指數 (headlines.js): setUp(f) with f(p) → the rise so far; growOf(id) → how much an owned
    // place's value (its rent) has grown since it was bought (1 = not at all)
    setUp: (f) => { upOf = f; },
    upOf: (p) => upOf(p) || 0,
    growOf: (id) => { if (id === 'home') return 1 + (upOf({ id: 'home', type: 'house', district: null }) || 0); const p = props.find((q) => q.id === id); const o = R().owned[id]; return p && o ? (1 + (upOf(p) || 0)) / (1 + (o.upAt || 0)) : 1; },
    props, paidFor, oldRent, buy, forSale, gate, moveFamily, setPark, applyPark, switchTo, hooks, parkHooks, nameOf, owned, built,
    addRoom, hasRoom, houseOf, roomNames,
    // the rooms of a house (not its main one) where a piece of furniture stands: their names
    roomsWith(base, itemId) {
      const out = [];
      const has = (id, d) => (R().active === id ? save.data.homeItems : d?.homeItems || []).some((h) => h.id === itemId);
      for (const [r, d] of Object.entries(R().rooms?.[base] || {})) if (has(`${base}:${r}`, d)) out.push(roomNames[r] || r);
      if (base === 'home' && has('basement', save.data.basement?.roomData)) out.push('地下室');
      return out;
    },
    get active() { return R().active; },
    // the house the cat is in (whichever of its rooms), and the room, if it is not the main one
    get base() { return baseOf(R().active); },
    get room() { return roomOf(R().active); },
    get family() { return R().family; },
    get park() { return R().park; },
    ownedList: () => ['home', ...Object.keys(R().owned)],
    homePos: () => homeSpot,
    takenBy: (id) => (owned(id) ? null : takenBy(id)),
    // (main.js) who else owns what; redraw the signs whenever that changes
    setTaken(f) { takenBy = f; },
    syncTaken() { for (const p of props) { const k = owned(p.id) ? '' : takenBy(p.id) || ''; if (p.takenKey !== k) { p.takenKey = k; draw(p); } } },
    extraSpots, spotsOf,
    // the 三合院's layout, wherever it is right now (in the interior, or put away)
    homeHouse: () => (R().active === 'home' ? save.data.house : R().homeData?.house),
    places: () => [
      ...agencies.map((a) => ({ name: '慢慢房屋', x: a.x, z: a.z, kind: 'shop', major: false })),
      ...props.map((p) => ({ name: owned(p.id) ? `🏠 ${p.name}` : takenBy(p.id) ? `${takenBy(p.id)}的家・${p.name}` : `售 ${p.name}`, x: p.door.x, z: p.door.z, kind: owned(p.id) ? 'home' : 'realty', major: owned(p.id) })),
    ],
  };
}
