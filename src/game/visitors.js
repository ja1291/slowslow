import * as THREE from 'three';
import { makePerson } from './npc.js';
import { makeVehicle } from './traffic.js';
import { mulberry } from './city.js';

// 城市建設的人流 (James 2026-12-05: "城市建設如果是一般民眾會使用的，應該要在建設完成啟用後有人流去使用
// 這個東西，比如說公車也會抵達公車站停靠載客"; he picked ① 使用點 and ② 公車 first, ③ 定期活動 after).
//
// ① 使用點: once a lot is built (and not being rebuilt), people from the street come in and use it
//   at the hours that fit: children on the playground after school, anglers on the deck in the
//   morning, old folk chatting on the 廟埕, readers in the library, shoppers going into the shops,
//   joggers on the riverside, someone watching the sunset from the bridge. Each walks in from the
//   kerb, does its thing for a while (sits, crouches, fishes, plays, chats, dances…) and walks out.
//   Only lots near 小咪 have anyone; nothing is simulated far away.
// ② 公車: with the 公車亭 built, a bus line runs from it through one built place in each open
//   district and back. A bus comes about every 15 game minutes, stops at each stop for a while,
//   people waiting get on and a few get off. 小咪 can ride it from any stop to any other.

const ACTS = {
  mrt: { hours: [[6, 24]], n: 3, acts: ['stroll', 'stand', 'stroll'] }, // (捷運出入口, James 2026-12-06)
  lamp: { hours: [[18, 23]], n: 2, acts: ['stroll'] },
  cats: { hours: [[7, 19]], n: 2, acts: ['crouch', 'stand'] },
  bus: { hours: [[6, 23]], n: 3, acts: ['wait'] },
  play: { hours: [[8, 18]], peak: [15, 18], n: 4, acts: ['kid', 'kid', 'kid', 'stand'] },
  garden: { hours: [[6, 10], [16, 18]], n: 2, acts: ['crouch', 'stand'] },
  garden2: { hours: [[6, 10], [15, 18]], n: 3, acts: ['crouch', 'stand', 'photo'] },
  shop: { hours: [[7, 21]], n: 3, acts: ['shopper'] },
  shelter: { hours: [[9, 18]], n: 2, acts: ['crouch', 'stand'] },
  river: { hours: [[6, 19]], n: 3, by: { deck: ['fish', 'fish', 'stand'], bike: ['jog', 'jog', 'sit'], flowers: ['sit', 'sit', 'stand'] } },
  center: { hours: [[8, 21]], n: 4, by: { plaza: ['chat', 'stand', 'sit'], hall: ['chat', 'stand'], library: ['sit', 'sit', 'stand'] }, evening: { plaza: 'dance', hall: 'dance' } },
  sanPark: { hours: [[7, 19]], n: 4, by: { court: ['hoop', 'hoop', 'stand'], picnic: ['sit', 'sit', 'kid'], dogs: ['dog', 'dog', 'stand'] } },
  temple: { hours: [[6, 20]], n: 3, acts: ['chat', 'pray', 'stand'] },
  creek: { hours: [[6, 18]], n: 3, acts: ['jog', 'sit', 'stand'] },
  ferry: { hours: [[7, 19]], n: 3, by: { dock: ['stand', 'photo', 'sit'], kite: ['kite', 'kite', 'kid'], steps: ['fish', 'sit'] } },
  heritage: { hours: [[9, 20]], n: 3, by: { teahouse: ['sit', 'sit', 'chat'], museum: ['stand', 'photo'], inn: ['stand', 'sit'] } },
  bridge: { hours: [[6, 21]], peak: [17, 19], n: 4, acts: ['jog', 'photo', 'stand'] },
  wharf: { hours: [[8, 22]], n: 4, by: { fishing: ['fish', 'fish', 'photo'], cafe: ['sit', 'sit', 'chat'], music: ['stand', 'stand', 'sit'] }, evening: { music: 'dance' } },
  // 大同、中山 (James 2026-12-05)
  tpBridge: { hours: [[6, 22]], peak: [17, 19], n: 3, acts: ['jog', 'photo', 'stand'] },
  dock: { hours: [[9, 22]], peak: [16, 19], n: 4, by: { market: ['shopper', 'chat', 'sit'], sunset: ['sit', 'sit', 'photo'], fishing: ['fish', 'fish', 'stand'] } },
  dihua: { hours: [[9, 19]], n: 3, by: { goods: ['shopper', 'stand'], tea: ['sit', 'sit', 'chat'], cloth: ['shopper', 'stand'] } },
  expo: { hours: [[7, 20]], n: 4, acts: ['photo', 'stand', 'kid'] },
  blvd: { hours: [[7, 22]], n: 3, by: { camphor: ['jog', 'stand'], cafe: ['sit', 'sit', 'chat'], arcade: ['stroll', 'stand'] } },
  yuanshan: { hours: [[9, 20]], n: 3, by: { platform: ['sit', 'sit', 'chat'], rail: ['stand', 'photo'], fair: ['shopper', 'chat'] } },
  artpark: { hours: [[8, 20]], n: 4, by: { sculpture: ['photo', 'stand', 'kid'], sketch: ['sit', 'sit', 'stand'], stage: ['stand', 'sit', 'sit'] } },
  // 北投、萬華、永和、信義 (James 2026-12-05)
  fuhe: { hours: [[6, 22]], peak: [17, 20], n: 4, by: { bike: ['jog', 'jog', 'stand'], picnic: ['sit', 'sit', 'kid'], night: ['sit', 'photo', 'stand'] } },
  park4: { hours: [[6, 21]], peak: [16, 18], n: 4, by: { library: ['sit', 'sit', 'stand'], skate: ['kid', 'kid', 'stand'], kids: ['kid', 'kid', 'stand'] } },
  lehua: { hours: [[17, 24]], peak: [19, 22], n: 5, acts: ['shopper', 'shopper', 'chat', 'sit'] },
  bopiliao: { hours: [[9, 20]], n: 3, by: { brick: ['stroll', 'photo'], books: ['stand', 'shopper'], candy: ['kid', 'shopper'] } },
  longshan: { hours: [[6, 22]], peak: [8, 10], n: 4, by: { pond: ['stand', 'photo', 'sit'], lantern: ['stroll', 'photo'], stage: ['watch', 'sit', 'sit'] } },
  ximen: { hours: [[11, 23]], peak: [18, 22], n: 5, by: { busker: ['watch', 'watch', 'stand'], poster: ['photo', 'photo', 'stand'], zebra: ['stroll', 'photo'] } },
  hotspring: { hours: [[7, 21]], n: 4, by: { footbath: ['sit', 'sit', 'chat'], egg: ['shopper', 'stand'], maple: ['stroll', 'photo'] } },
  bathhouse: { hours: [[9, 22]], n: 3, by: { wood: ['stand', 'chat'], museum: ['stand', 'photo'], tea: ['sit', 'sit', 'chat'] } },
  beitouPark: { hours: [[6, 20]], n: 3, by: { pavilion: ['sit', 'chat', 'stand'], reading: ['sit', 'sit'], creek: ['kid', 'kid', 'stand'] } },
  skywalk: { hours: [[7, 24]], peak: [17, 20], n: 5, acts: ['stroll', 'stroll', 'photo', 'stand'] },
  elephant: { hours: [[5, 21]], peak: [17, 19], n: 4, by: { stairs: ['jog', 'jog'], deck: ['photo', 'stand'], photo: ['photo', 'photo', 'stand'] } },
  village44: { hours: [[10, 20]], n: 4, by: { market: ['shopper', 'chat'], craft: ['shopper', 'stand'], story: ['stand', 'photo'] } },
  plaza: { hours: [[8, 23]], peak: [18, 21], n: 5, by: { stage: ['watch', 'watch', 'sit'], tree: ['photo', 'photo', 'stand'], fountain: ['watch', 'kid', 'photo'] } },
  // 永和起始線 (James 2026-12-05): 中和、新店、中正、大安
  hongludi: { hours: [[5, 22]], peak: [17, 20], n: 4, by: { stairs: ['jog', 'jog', 'stand'], tea: ['sit', 'sit', 'chat'], view: ['photo', 'stand', 'sit'] } },
  huaxin: { hours: [[7, 21]], peak: [8, 11], n: 4, by: { market: ['shopper', 'shopper', 'chat'], tea: ['sit', 'sit', 'chat'], water: ['kid', 'kid', 'photo'] } },
  zhPark: { hours: [[6, 21]], peak: [6, 8], n: 4, by: { dance: ['jog', 'jog', 'chat'], pond: ['stand', 'photo', 'kid'], kids: ['kid', 'kid', 'stand'] } },
  bitan: { hours: [[8, 23]], peak: [16, 20], n: 5, by: { lights: ['stroll', 'photo', 'stand'], swan: ['photo', 'stand', 'kid'], fishing: ['sit', 'sit', 'stand'] } },
  xdOld: { hours: [[9, 20]], n: 3, by: { tea: ['sit', 'sit', 'chat'], snack: ['shopper', 'stand'], ferry: ['stand', 'photo'] } },
  hemei: { hours: [[6, 19]], n: 3, by: { stairs: ['jog', 'jog'], deck: ['photo', 'stand'], bugs: ['kid', 'kid', 'stand'] } },
  gongguan: { hours: [[7, 23]], peak: [18, 21], n: 4, by: { deck: ['sit', 'sit', 'chat'], music: ['watch', 'watch', 'sit'], bike: ['stand', 'sit'] } },
  memorial: { hours: [[6, 22]], peak: [17, 20], n: 5, by: { stage: ['watch', 'watch', 'sit'], flowers: ['photo', 'photo', 'stroll'], kite: ['kid', 'kid', 'stand'] } },
  guling: { hours: [[10, 21]], n: 3, by: { books: ['shopper', 'stand'], theatre: ['watch', 'sit'], records: ['stand', 'chat'] } },
  forest: { hours: [[5, 23]], peak: [17, 20], n: 5, by: { amphi: ['watch', 'watch', 'sit'], pond: ['photo', 'stand', 'kid'], lawn: ['sit', 'sit', 'kid'] } },
  yongkang: { hours: [[10, 22]], peak: [13, 16], n: 4, by: { ice: ['sit', 'sit', 'chat'], dumpling: ['shopper', 'sit'], teahouse: ['sit', 'chat'] } },
  shida: { hours: [[16, 24]], peak: [19, 22], n: 5, acts: ['shopper', 'shopper', 'chat', 'sit'] },
  // 永和線的支線 (James 2026-12-05): 景美、木柵、深坑
  jmRiver: { hours: [[5, 22]], peak: [16, 19], n: 4, by: { egret: ['photo', 'stand', 'sit'], bike: ['stand', 'sit', 'chat'], fishing: ['sit', 'sit', 'stand'] } },
  jmNight: { hours: [[16, 24]], peak: [19, 22], n: 5, by: { stalls: ['shopper', 'shopper', 'chat'], games: ['kid', 'kid', 'watch'], lantern: ['stroll', 'photo', 'stand'] } },
  xianji: { hours: [[5, 19]], n: 3, by: { stairs: ['jog', 'jog'], rock: ['photo', 'stand', 'kid'], pavilion: ['sit', 'chat'] } },
  zoo: { hours: [[9, 22]], peak: [10, 15], n: 5, by: { panda: ['kid', 'kid', 'photo'], gondola: ['stand', 'photo', 'chat'], picnic: ['sit', 'sit', 'kid'] } },
  nccu: { hours: [[6, 22]], peak: [17, 19], n: 4, by: { run: ['jog', 'jog', 'jog'], dogs: ['stand', 'kid', 'photo'], read: ['sit', 'sit', 'chat'] } },
  mzMarket: { hours: [[6, 14]], peak: [7, 10], n: 4, by: { tea: ['sit', 'chat'], snack: ['shopper', 'sit', 'chat'], flowers: ['shopper', 'stand'] } },
  skOld: { hours: [[9, 20]], peak: [12, 16], n: 5, by: { tofu: ['shopper', 'shopper', 'sit'], brick: ['stroll', 'photo', 'stand'], tree: ['sit', 'sit', 'chat'] } },
  yonganju: { hours: [[9, 17]], n: 3, by: { yard: ['kid', 'kid', 'stand'], tea: ['sit', 'chat'], museum: ['stand', 'photo'] } },
  skRiver: { hours: [[7, 20]], n: 3, by: { steps: ['kid', 'kid', 'sit'], bamboo: ['stroll', 'stand'], bridge: ['photo', 'stand', 'stroll'] } },
};
// about how many people a day each kind of place sees (the 回饋金 letter says it)
export const DAILY_USE = { mrt: 180, mrtX: 320, mrtTPE: 400, lamp: 60, cats: 25, bus: 120, play: 70, garden: 20, garden2: 45, shop: 0, shelter: 40, river: 80, center: 110, sanPark: 140, temple: 90, creek: 60, ferry: 75, heritage: 85, bridge: 160, wharf: 150, gold: 55, bank: 70, tpBridge: 140, dock: 150, dihua: 110, expo: 170, blvd: 90, yuanshan: 100, artpark: 120, fuhe: 150, park4: 140, lehua: 180, bopiliao: 110, longshan: 170, ximen: 190, hotspring: 140, bathhouse: 100, beitouPark: 90, skywalk: 200, elephant: 150, village44: 120, plaza: 210, hongludi: 140, huaxin: 150, zhPark: 120, bitan: 180, xdOld: 100, hemei: 90, gongguan: 140, memorial: 200, guling: 90, forest: 220, yongkang: 160, shida: 190, jmRiver: 120, jmNight: 180, xianji: 70, zoo: 210, nccu: 110, mzMarket: 130, skOld: 170, yonganju: 90, skRiver: 80 };
const LINES = {
  chat: ['今天天氣不錯喔。', '你孫子考上了喔？', '這裡蓋得真好。', '晚上要不要來跳舞？', '菜價又漲了……'],
  kid: ['再玩一次！', '換我換我！', '媽媽你看！', '哈哈哈！'],
  photo: ['拍一張！', '好漂亮～', '這個角度不錯。'],
  fish: ['有咬了嗎……', '今天魚很乖。', '等一下就上鉤了。'],
  sit: ['好舒服。', '休息一下。'],
  dance: ['一、二、三、四～', '轉圈！'],
  shopper: ['好香喔。', '買兩個好了。'],
  pray: ['保佑全家平安。'],
  wait: ['公車怎麼還沒來……', '下一班幾分？'],
  watch: ['好精彩！', '（拍手）', '再來一個！'],
};
// ③ 定期活動 (James 2026-12-05: after ① and ② were live): some places hold something on certain days,
// and a crowd comes. days: 'daily', 'weekend', 'sat', 'sun', 'wed', or 'd15' (初一十五, every 15th day).
// A performer / teacher / guide stands at the back facing the street; everyone else watches them.
const DOW = { sat: 5, sun: 6, wed: 2 };
export const EVENTS = {
  temple: {
    stage: { days: 'weekend', from: 19, to: 21, name: '廟埕布袋戲', acts: ['watch', 'watch', 'sit'], n: 7, star: 'perform', lines: ['各位鄉親！', '看我的厲害！', '（鑼鼓聲）鏘鏘鏘！'] },
    paint: { days: 'd15', from: 6, to: 11, name: '初一十五拜拜', acts: ['pray', 'pray', 'chat'], n: 6 },
    pavilion: { days: 'd15', from: 6, to: 11, name: '初一十五拜拜', acts: ['pray', 'pray', 'sit'], n: 6 },
  },
  center: {
    plaza: { days: 'daily', from: 19, to: 21, name: '廣場舞', acts: ['dance'], n: 7, star: 'perform', lines: ['左手舉高～', '一、二、三、四！'] },
    hall: { days: 'wed', from: 14, to: 16, name: '社區書法課', acts: ['sit'], n: 6, star: 'teach', lines: ['這一撇要慢慢拉。', '寫得很好喔！'] },
    library: { days: 'sat', from: 10, to: 12, name: '繪本說故事時間', acts: ['kidsit'], n: 6, star: 'teach', lines: ['從前從前，有一隻小貓……', '你們猜後來怎麼了？'] },
  },
  wharf: {
    music: { days: 'daily', from: 18, to: 22, name: '碼頭街頭表演', acts: ['watch', 'watch', 'sit', 'dance'], n: 7, star: 'perform', lines: ['♪～', '下一首歌送給大家！', '謝謝你們！'] },
    cafe: { days: 'weekend', from: 14, to: 17, name: '碼頭咖啡市集', acts: ['stand', 'chat', 'sit'], n: 6 },
    fishing: { days: 'sun', from: 6, to: 10, name: '週日釣魚比賽', acts: ['fish'], n: 6 },
  },
  sanPark: {
    court: { days: 'sat', from: 9, to: 12, name: '社區籃球賽', acts: ['hoop', 'hoop', 'watch'], n: 7, star: 'teach', lines: ['好球！', '加油！'] },
    picnic: { days: 'sun', from: 11, to: 14, name: '草地野餐日', acts: ['sit', 'sit', 'kid'], n: 7 },
    dogs: { days: 'sat', from: 16, to: 18, name: '狗狗聚會', acts: ['dog', 'dog', 'stand'], n: 6 },
  },
  ferry: { kite: { days: 'sun', from: 14, to: 17, name: '風箏節', acts: ['kite', 'kite', 'kid'], n: 7 }, dock: { days: 'weekend', from: 16, to: 18, name: '渡口看夕陽', acts: ['photo', 'stand'], n: 5 }, steps: { days: 'sun', from: 6, to: 10, name: '親水階梯釣魚日', acts: ['fish', 'sit'], n: 5 } },
  play: { slide: { days: 'weekend', from: 10, to: 12, name: '親子遊戲日', acts: ['kid', 'kid', 'stand'], n: 6 }, swing: { days: 'weekend', from: 10, to: 12, name: '親子遊戲日', acts: ['kid', 'kid', 'stand'], n: 6 }, tower: { days: 'weekend', from: 10, to: 12, name: '親子遊戲日', acts: ['kid', 'kid', 'stand'], n: 6 } },
  dock: { market: { days: 'weekend', from: 16, to: 21, name: '貨櫃市集週末夜', acts: ['watch', 'chat', 'sit'], n: 7 } },
  artpark: { stage: { days: 'weekend', from: 15, to: 18, name: '草地音樂會', acts: ['watch', 'watch', 'sit', 'dance'], n: 7, star: 'perform', lines: ['♪～', '下一首是老歌！', '謝謝大家！'] } },
  lehua: { neon: { days: 'daily', from: 19, to: 23, name: '夜市人潮', acts: ['chat', 'chat', 'sit'], n: 7 } },
  longshan: { stage: { days: 'weekend', from: 18, to: 21, name: '廟口歌仔戲', acts: ['watch', 'watch', 'sit'], n: 7, star: 'perform', lines: ['♪～', '好戲上場！', '多謝大家！'] } },
  plaza: { stage: { days: 'weekend', from: 18, to: 21, name: '信義廣場演唱會', acts: ['watch', 'watch', 'dance', 'sit'], n: 8, star: 'perform', lines: ['大家好！', '♪～', '再一首！'] } },
  heritage: { teahouse: { days: 'sun', from: 14, to: 16, name: '古厝茶會', acts: ['sit', 'chat'], n: 6, star: 'teach', lines: ['這泡是高山烏龍。', '先聞香，再喝。'] }, museum: { days: 'sat', from: 10, to: 16, name: '古厝導覽', acts: ['watch', 'photo'], n: 6, star: 'teach', lines: ['這間古厝有一百多年了。', '大家看上面的木雕。'] }, inn: { days: 'weekend', from: 15, to: 18, name: '民宿入住人潮', acts: ['stand', 'photo'], n: 4 } },
  river: { bike: { days: 'sun', from: 7, to: 9, name: '河濱單車日', acts: ['jog'], n: 6 }, deck: { days: 'sun', from: 6, to: 9, name: '河濱釣魚日', acts: ['fish'], n: 5 }, flowers: { days: 'weekend', from: 15, to: 17, name: '草坡野餐', acts: ['sit'], n: 5 } },
  creek: { steps: { days: 'sat', from: 7, to: 10, name: '外雙溪健行團', acts: ['jog', 'stand'], n: 6 }, boardwalk: { days: 'sat', from: 7, to: 10, name: '外雙溪健行團', acts: ['jog', 'stand'], n: 6 }, rock: { days: 'sat', from: 7, to: 10, name: '溪邊寫生', acts: ['sit', 'photo'], n: 5 } },
  garden2: { roses: { days: 'sat', from: 8, to: 10, name: '玫瑰花開放參觀', acts: ['photo', 'stand'], n: 5 }, coop: { days: 'sat', from: 8, to: 10, name: '共耕採收日', acts: ['crouch', 'crouch', 'stand'], n: 5 }, butterfly: { days: 'sat', from: 8, to: 10, name: '蝴蝶觀察', acts: ['photo', 'kid'], n: 5 } },
  bridge: { sunset: { days: 'daily', from: 17, to: 19, name: '橋上看夕陽', acts: ['photo', 'stand'], n: 6 } },
};
const onDay = (days, day) => {
  const dow = (day - 1) % 7;
  if (days === 'daily') return true;
  if (days === 'weekend') return dow >= 5;
  if (days === 'd15') return day % 15 === 1;
  return dow === DOW[days];
};
export function eventOn(kind, opt, day) { const e = EVENTS[kind]?.[opt]; return e && onDay(e.days, day) ? e : null; }
export function eventAt(kind, opt, day, hour) { const e = eventOn(kind, opt, day); return e && hour >= e.from && hour < e.to ? e : null; }
const STOP_PREF = ['center', 'sanPark', 'creek', 'ferry', 'heritage', 'wharf', 'bridge', 'river', 'temple', 'garden2', 'play', 'shop', 'shop2', 'shop3', 'shop4', 'shop5', 'shop6', 'dihua', 'dock', 'tpBridge', 'expo', 'blvd', 'yuanshan', 'artpark', 'shop7', 'shop8', 'fuhe', 'park4', 'lehua', 'bopiliao', 'longshan', 'ximen', 'hotspring', 'bathhouse', 'beitouPark', 'skywalk', 'elephant', 'village44', 'plaza', 'shop9', 'shop10', 'shop11', 'shop12', 'hongludi', 'huaxin', 'zhPark', 'bitan', 'xdOld', 'hemei', 'gongguan', 'memorial', 'guling', 'forest', 'yongkang', 'shida', 'shop13', 'shop14', 'shop15', 'shop16', 'jmRiver', 'jmNight', 'xianji', 'zoo', 'nccu', 'mzMarket', 'skOld', 'yonganju', 'skRiver', 'shop17', 'shop18', 'shop19'];
const BUS_EVERY = 15; // game minutes between buses
const BUS_SPEED = 16;
const DWELL = 9; // seconds at a stop
const SEE = 170;

export function createVisitors(scene, { civic, city, clock, player, traffic, planner, bubbles = null, pick = null, say = () => {}, travel = null, world = null }) {
  const rand = mulberry(2026);
  const group = new THREE.Group();
  scene.add(group);
  const people = [];
  const rodMat = new THREE.MeshLambertMaterial({ color: '#5a4a3a' });
  const kiteMat = new THREE.MeshLambertMaterial({ color: '#e0574a', side: THREE.DoubleSide });
  const dogMat = new THREE.MeshLambertMaterial({ color: '#c89a6a' });
  const ballMat = new THREE.MeshLambertMaterial({ color: '#e07a30' });
  const pickOne = (a) => a[Math.floor(rand() * a.length)];
  const kindOf = (lot) => (lot.id.startsWith('shelter_') ? 'shelter' : lot.kind || lot.id);
  const live = (id) => !!civic.built(id) && !(civic.stateOf?.(id) === 'busy');

  function hourOpen(spec, h) { return spec.hours.some(([a, b]) => h >= a && h < b); }
  const evNow = (site) => eventAt(kindOf(site.lot), civic.built(site.lot.id), clock.day, clock.hour);
  function wantAt(site) {
    const spec = ACTS[kindOf(site.lot)];
    if (!spec) return 0;
    const h = clock.hour;
    const ev = evNow(site);
    if (ev) return ev.n + (ev.star ? 1 : 0);
    if (!hourOpen(spec, h)) return 0;
    let n = spec.n;
    if (spec.peak && h >= spec.peak[0] && h < spec.peak[1]) n += 2;
    else if (h < 8 || h >= 20) n = Math.max(1, n - 1);
    return n;
  }
  function actsFor(site) {
    const spec = ACTS[kindOf(site.lot)];
    const opt = civic.built(site.lot.id);
    const evt = evNow(site);
    if (evt) return evt.acts;
    const base = spec.by ? spec.by[opt] || Object.values(spec.by)[0] : spec.acts;
    const ev = spec.evening?.[opt];
    return ev && clock.hour >= 18 ? [...base, ev, ev] : base;
  }

  // free ground on a lot: no part of what's built that's standing up from the ground
  function freeSpots(site) {
    const key = `${civic.built(site.lot.id)}|${civic.level?.(site.lot.id) || 0}`;
    if (site.vKey === key && site.vFree) return site.vFree;
    site.vKey = key;
    const inv = new THREE.Matrix4().copy(site.g.matrixWorld).invert();
    const boxes = [];
    site.shown?.updateMatrixWorld(true);
    site.shown?.traverse((o) => {
      if (!o.isMesh) return;
      const b = new THREE.Box3().setFromObject(o);
      if (b.max.y - b.min.y < 0.35 || b.min.y > 2.6) return; // flat ground, or a roof overhead
      b.applyMatrix4(inv);
      boxes.push(b);
    });
    const { w, d } = site.lot;
    const out = [];
    const clear = (x, z, m) => !boxes.some((b) => x > b.min.x - m && x < b.max.x + m && z > b.min.z - m && z < b.max.z + m);
    for (let x = -w / 2 + 1; x <= w / 2 - 1; x += 1.2) {
      for (let z = -d / 2 + 1; z <= d / 2 - 0.6; z += 1.2) if (clear(x, z, 0.6)) out.push([x, z]);
    }
    // a crowded lot: the pavement in front of it is where people stand and watch
    if (out.length < 8) for (let x = -w / 2 + 1; x <= w / 2 - 1; x += 1.4) out.push([x, d / 2 + 0.9]);
    // a stage (something knee to chest high and big enough to stand on): performers go up there
    const st = boxes.filter((b) => b.max.y > 0.6 && b.max.y < 1.7 && b.min.y < 0.1 && (b.max.x - b.min.x) * (b.max.z - b.min.z) > 10).sort((a, b) => (b.max.x - b.min.x) * (b.max.z - b.min.z) - (a.max.x - a.min.x) * (a.max.z - a.min.z))[0];
    site.vStage = st ? { x: (st.min.x + st.max.x) / 2, z: (st.min.z * 0.6 + st.max.z * 0.4), y: st.max.y } : null;
    site.vFree = out;
    return out;
  }

  // ---------------------------------------------------------------- the people
  function addProp(p, act) {
    if (act === 'fish') {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 4.4, 5), rodMat);
      rod.position.set(0.7, p.height * 0.55, 1.6);
      rod.rotation.x = 1.0;
      p.group.add(rod);
    } else if (act === 'kite') {
      const k = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), kiteMat);
      k.rotation.z = Math.PI / 4;
      k.position.set(0, 13, 7);
      k.name = 'kite';
      p.group.add(k);
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 12, 3), rodMat);
      line.position.set(0, 7.5, 3.6);
      line.rotation.x = 0.53;
      p.group.add(line);
    } else if (act === 'hoop') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), ballMat);
      b.name = 'ball';
      b.position.set(0, 1, 1);
      p.group.add(b);
    }
  }
  function makeDog() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 1.5), dogMat);
    body.position.y = 0.75;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), dogMat);
    head.position.set(0, 1.25, 0.85);
    g.add(body, head);
    for (const [x, z] of [[0.25, 0.5], [-0.25, 0.5], [0.25, -0.5], [-0.25, -0.5]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.2), dogMat); l.position.set(x, 0.22, z); g.add(l); }
    group.add(g);
    return g;
  }
  function spawnVisitor(site, act, at = null) {
    const free = freeSpots(site);
    if (!free.length && !['shopper', 'wait', 'stroll', 'jog'].includes(act)) return null;
    const { w, d } = site.lot;
    const kid = act === 'kid' || act === 'kidsit';
    const p = makePerson(rand, false);
    if (kid) { p.group.scale.setScalar(0.62); p.height *= 0.62; }
    group.add(p.group);
    // where it does its thing (lot coordinates; +z is the street)
    let spot;
    if ((act === 'perform' || act === 'teach') && site.vStage) spot = [site.vStage.x, site.vStage.z];
    else if (act === 'perform' || act === 'teach') {
      const back = free.filter(([x, z]) => Math.abs(x) < w / 4 && z < 0);
      spot = back.length ? back.sort((a, b) => a[1] - b[1])[Math.floor(back.length / 3)] : [0, -d / 4];
    } else if (act === 'shopper') spot = [(rand() - 0.5) * 3, 2.6];
    else if (act === 'wait') spot = [(rand() - 0.5) * 5, -0.2 + rand() * 1.6];
    else if (act === 'fish' || act === 'photo' || act === 'pray') {
      const back = free.filter(([, z]) => z < -d / 2 + 3.2);
      spot = back.length ? pickOne(back) : pickOne(free);
    } else spot = free.length ? pickOne(free) : [0, 0];
    const kerb = at || [(rand() - 0.5) * (w - 2), d / 2 + 1.5];
    const v = {
      ...p, site, act, kid, lx: kerb[0], lz: kerb[1], tx: spot[0], tz: spot[1], spot, kerb,
      phase: rand() * 6, stage: 'in', timer: 25 + rand() * 45, heading: 0, sayT: 4 + rand() * 12,
      speed: act === 'jog' ? 3.6 : kid ? 2.4 : 1.6 + rand() * 0.5,
    };
    if (act === 'dog') v.dog = makeDog();
    if (act === 'jog' || act === 'stroll') { v.tx = -kerb[0] >= 0 ? w / 2 - 1 : -w / 2 + 1; v.tz = act === 'stroll' ? d / 2 + 0.3 : spot[1]; v.timer = 0; }
    addProp(v, act);
    people.push(v);
    site.vCount = (site.vCount || 0) + 1;
    return v;
  }
  function remove(i) {
    const v = people[i];
    if (v.site.star === v) v.site.star = null;
    group.remove(v.group);
    v.dispose();
    if (v.dog) group.remove(v.dog);
    bubbles?.drop(v);
    v.site.vCount = Math.max(0, (v.site.vCount || 1) - 1);
    people.splice(i, 1);
  }

  const POSE = { sit: 'sit', kidsit: 'sit', wait: 'stand', crouch: 'crouch' };
  function pose(v, dt, moving) {
    const legH = (v.height - 0.4) * 0.45 * (v.kid ? 1 : 1);
    let y = 0;
    let l0 = 0;
    let l1 = 0;
    if (moving) {
      v.phase += dt * v.speed * 3.2;
      l0 = Math.sin(v.phase) * (v.act === 'jog' ? 0.8 : 0.5);
      l1 = -l0;
      y = Math.abs(Math.sin(v.phase)) * 0.06;
    } else {
      const p = v.stage === 'do' ? (POSE[v.act] || (v.seat ? 'sit' : 'stand')) : 'stand';
      if (p === 'sit') { y = -(legH - 0.35) * (v.kid ? 0.62 : 1); l0 = l1 = -Math.PI / 2; }
      else if (p === 'crouch') { y = -legH * 0.42 * (v.kid ? 0.62 : 1); l0 = -1.25; l1 = -0.9; }
      if (v.stage === 'do') {
        v.phase += dt;
        if (v.act === 'kid') y += Math.max(0, Math.sin(v.phase * 6)) * 0.5;
        if (v.act === 'perform') y += Math.abs(Math.sin(v.phase * 4)) * 0.15;
        if (v.act === 'dance') v.group.rotation.y = v.heading + Math.sin(v.phase * 3) * 0.6;
        if (v.act === 'hoop') { const b = v.group.getObjectByName('ball'); if (b) b.position.y = 0.4 + Math.abs(Math.sin(v.phase * 5)) * 1.4; }
        if (v.act === 'kite') { const k = v.group.getObjectByName('kite'); if (k) k.position.x = Math.sin(v.phase * 0.9) * 1.5; }
      }
    }
    v.legs[0].rotation.x = l0;
    v.legs[1].rotation.x = l1;
    return y;
  }

  function stepVisitor(v, dt) {
    const S = v.site;
    if (v.stage === 'in' || v.stage === 'out' || v.stage === 'roam') {
      const dx = v.tx - v.lx;
      const dz = v.tz - v.lz;
      const L = Math.hypot(dx, dz);
      if (L < 0.15) {
        if (v.stage === 'out') { v.gone = true; return; }
        if (v.act === 'jog' || v.act === 'stroll') {
          // to the other end and back a couple of times, then out
          v.laps = (v.laps || 0) + 1;
          if (v.laps > 3) { v.stage = 'out'; [v.tx, v.tz] = v.kerb; }
          else v.tx = -v.tx;
        } else if (v.act === 'shopper' && v.stage === 'in') {
          v.stage = 'inside'; v.group.visible = false; v.timer = 12 + rand() * 25;
        } else if (v.act === 'kid' && v.stage === 'roam') {
          v.stage = 'do'; v.timer = 3 + rand() * 6;
        } else {
          v.stage = 'do';
          v.seat = ['sit', 'chat'].includes(v.act) ? v.act === 'sit' || rand() < 0.4 : false;
          // which way to face: the water, the temple, a friend, or just about
          if (['fish', 'photo', 'pray', 'kite'].includes(v.act)) v.heading = Math.PI + S.g.rotation.y;
          else if (v.act === 'wait' || v.act === 'perform' || v.act === 'teach') v.heading = S.g.rotation.y;
          else if (['watch', 'kidsit', 'sit', 'dance', 'hoop'].includes(v.act) && S.star && !S.star.gone) {
            v.heading = S.g.rotation.y + Math.atan2(S.star.lx - v.lx, S.star.lz - v.lz);
            if (v.act === 'sit' || v.act === 'kidsit') v.seat = true;
          }
          else v.heading = S.g.rotation.y + (rand() - 0.5) * Math.PI * 2;
          if (v.act === 'chat') {
            const mate = people.find((q) => q !== v && q.site === S && q.act === 'chat' && q.stage === 'do' && Math.hypot(q.lx - v.lx, q.lz - v.lz) < 5);
            if (mate) { const a = Math.atan2(mate.lx - v.lx, mate.lz - v.lz); v.heading = S.g.rotation.y + a; mate.heading = v.heading + Math.PI; }
          }
        }
      } else {
        const sp = Math.min(L, v.speed * dt);
        v.lx += (dx / L) * sp;
        v.lz += (dz / L) * sp;
        v.heading = S.g.rotation.y + Math.atan2(dx, dz);
      }
    } else if (v.stage === 'do') {
      v.timer -= dt;
      v.sayT -= dt;
      const lines = v.star ? v.lines : LINES[v.act];
      if (v.sayT <= 0 && bubbles && lines && Math.hypot(v.group.position.x - player.pos.x, v.group.position.z - player.pos.z) < 40) {
        v.sayT = 15 + rand() * 25;
        bubbles.show(v, pickOne(lines), v.height + 0.6, 2.4);
        if (v.star) v.sayT = 6 + rand() * 6;
      }
      if (v.act === 'kid' && v.timer <= 0 && (v.runs = (v.runs || 0) + 1) < 6) {
        const free = freeSpots(S);
        [v.tx, v.tz] = free.length ? pickOne(free) : [0, 0];
        v.stage = 'roam';
      } else if (v.timer <= 0 && v.act !== 'wait' && !(v.eventGuest && evNow(S))) { v.stage = 'out'; [v.tx, v.tz] = v.kerb; }
    } else if (v.stage === 'inside') {
      v.timer -= dt;
      if (v.timer <= 0) { v.group.visible = true; v.stage = 'out'; [v.tx, v.tz] = v.kerb; }
    }
  }

  function placeVisitor(v, dt) {
    const moving = v.stage === 'in' || v.stage === 'out' || v.stage === 'roam';
    const y = pose(v, dt, moving);
    const wp = v.site.W(v.lx, v.lz);
    v.x = wp.x;
    v.z = wp.z;
    // up on the stage once there
    const up = v.star && v.site.vStage && v.stage === 'do' ? v.site.vStage.y : 0;
    v.group.position.set(wp.x, y + up, wp.z);
    if (!(v.stage === 'do' && v.act === 'dance')) v.group.rotation.y = v.heading;
    if (v.dog) {
      // the dog trots a little ahead and to the side
      const a = v.heading + 0.6;
      v.dog.position.set(wp.x + Math.sin(a) * 1.6, 0, wp.z + Math.cos(a) * 1.6);
      v.dog.rotation.y = v.heading + (moving ? 0 : Math.sin(v.phase * 2) * 0.8);
    }
  }

  // ---------------------------------------------------------------- the bus
  // Lines: by default one (本里公車亭, two more 本里 places, one place in each open district). The
  // 縫合計畫's 公車路網 (stitch.js) replaces that with several lines that meet at shared stops, where
  // 小咪 can change.
  const lines = []; // { name, color, every, key, stops, route, legs, loopT, meshes, last: Map }
  let lineSpec = null; // () => [{ name, color, every, ids: [lot ids] }]
  function defaultSpec() {
    if (!live('bus') || !civic.sites.bus) return [];
    const ids = ['bus'];
    for (const id of ['play', 'garden', 'cats', 'shop', 'lamp']) if (ids.length < 3 && civic.sites[id] && live(id)) ids.push(id);
    for (const d of ['banxin', 'sanchong', 'shilin', 'luzhou', 'tamsui', 'datong', 'zhongshan', 'yonghe', 'wanhua', 'beitou', 'xinyi', 'zhonghe', 'xindian', 'zhongzheng', 'daan', 'jingmei', 'muzha', 'shenkeng']) {
      if (!civic.districtOpen(d)) continue;
      const id = STOP_PREF.find((q) => q !== 'bus' && civic.sites[q]?.lot.district === d && live(q));
      if (id) ids.push(id);
    }
    return [{ name: '慢慢公車', color: null, every: BUS_EVERY, ids }];
  }
  const stopCache = new Map();
  let stopNote = null;
  function kerbOf(site) {
    if (stopCache.has(site.lot.id)) return stopCache.get(site.lot.id);
    const f = site.W(0, site.lot.d / 2 + 2);
    const r = planner.nearestRoad(f.x, f.z, 120);
    const base = site.lot.id === 'bus' ? '本里公車亭' : site.lot.name;
    // (a stop beside a 捷運 station that runs says so, James 2026-12-06 慢慢捷運)
    const st = { x: r ? r.x : f.x, z: r ? r.z : f.z, site, id: site.lot.id, get name() { return base + (site.lot.kind === 'mrt' ? '' : stopNote?.(this.x, this.z) || ''); } };
    stopCache.set(site.lot.id, st);
    return st;
  }
  function buildLine(spec) {
    const L = { name: spec.name, color: spec.color, every: spec.every || BUS_EVERY, key: spec.ids.join(','), stops: [], route: null, legs: [], loopT: 0, meshes: [], last: new Map() };
    L.stops = spec.ids.map((id) => civic.sites[id]).filter(Boolean).map(kerbOf);
    if (L.stops.length < 2) return L;
    const pts = [];
    const stopAt = [];
    for (let i = 0; i < L.stops.length; i++) {
      const a = L.stops[i];
      const b = L.stops[(i + 1) % L.stops.length];
      const r = planner.plan(a.x, a.z, 0, b.x, b.z, false);
      if (!r) continue;
      stopAt.push({ stop: i, at: pts.length });
      for (const p of r.pts) pts.push({ x: p.x, z: p.z });
    }
    if (pts.length < 2) return L;
    let s = 0;
    pts.forEach((p, k) => { if (k) s += Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z); p.s = s; });
    const marks = stopAt.map((q) => ({ stop: q.stop, s: pts[q.at].s }));
    let t = 0;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      const next = marks[i + 1] ? marks[i + 1].s : s;
      L.legs.push({ kind: 'dwell', stop: m.stop, t0: t, t1: t + DWELL, s: m.s });
      t += DWELL;
      L.legs.push({ kind: 'drive', t0: t, t1: t + (next - m.s) / BUS_SPEED, s0: m.s, s1: next });
      t += (next - m.s) / BUS_SPEED;
    }
    L.route = pts;
    L.loopT = t;
    return L;
  }
  let specKey = '';
  function rebuildBus() {
    const spec = (lineSpec ? lineSpec() : null) || defaultSpec();
    const key = spec.map((q) => `${q.name}:${q.ids.join(',')}:${q.color}:${q.every}`).join('|');
    if (key === specKey) return;
    specKey = key;
    for (const L of lines) for (const m of L.meshes) if (m) group.remove(m);
    lines.length = 0;
    for (const sp of spec) { const L = buildLine(sp); if (L.route) lines.push(L); }
  }
  function pointAtS(L, s) {
    const pts = L.route;
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (pts[m].s <= s) lo = m; else hi = m; }
    const a = pts[lo];
    const b = pts[hi];
    const t = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1)));
    const ux = (b.x - a.x) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
    const uz = (b.z - a.z) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
    // keep right (−uz, ux is the right-hand side)
    return { x: a.x + (b.x - a.x) * t - uz * 2.6, z: a.z + (b.z - a.z) * t + ux * 2.6, heading: Math.atan2(ux, uz) };
  }
  let busT = 0;
  const countOf = (L) => Math.max(1, Math.round(L.loopT / (L.every * 2))); // SEC_PER_MIN = 2
  const phaseOf = (L, k) => (((busT + (k * L.loopT) / countOf(L)) % L.loopT) + L.loopT) % L.loopT;
  function busesOf(L) {
    const out = [];
    for (let k = 0; k < countOf(L); k++) {
      const tt = phaseOf(L, k);
      const leg = L.legs.find((l) => tt >= l.t0 && tt < l.t1) || L.legs[0];
      const s = leg.kind === 'dwell' ? leg.s : leg.s0 + (leg.s1 - leg.s0) * ((tt - leg.t0) / (leg.t1 - leg.t0 || 1));
      out.push({ k, L, ...pointAtS(L, s), dwell: leg.kind === 'dwell' ? leg.stop : null, left: leg.kind === 'dwell' ? leg.t1 - tt : 0 });
    }
    return out;
  }
  function nextAt(L, i) {
    const leg = L.legs.find((l) => l.kind === 'dwell' && l.stop === i);
    if (!leg) return Infinity;
    let best = Infinity;
    for (let k = 0; k < countOf(L); k++) best = Math.min(best, ((leg.t0 - phaseOf(L, k)) % L.loopT + L.loopT) % L.loopT);
    return best;
  }
  // seconds on board from stop i to stop j of one line
  function onBoard(L, i, j) {
    const a = L.legs.find((l) => l.kind === 'dwell' && l.stop === i);
    const b = L.legs.find((l) => l.kind === 'dwell' && l.stop === j);
    return (((b.t0 - a.t1) % L.loopT) + L.loopT) % L.loopT;
  }
  const busMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  function meshFor(L, k) {
    if (!L.meshes[k]) {
      // the line colour is the bus's livery (stripes and skirt), never a flat tint over the whole body (James 2026-12-06)
      const livery = !L.color ? '#3f7fc0' : L.color === '#f0b040' ? 'cat' : L.color === '#4a4a4a' ? 'panda' : L.color;
      const m = makeVehicle('bus', rand, { livery });
      const mesh = new THREE.Mesh(m.geo, busMat);
      mesh.castShadow = true;
      group.add(mesh);
      L.meshes[k] = mesh;
    }
    return L.meshes[k];
  }
  const obstacles = [];
  function updateBus(dt) {
    busT += dt;
    obstacles.length = 0;
    for (const L of lines) {
      for (const b of busesOf(L)) {
        const near = Math.hypot(b.x - player.pos.x, b.z - player.pos.z) < 320;
        const mesh = meshFor(L, b.k);
        mesh.visible = near;
        if (!near) continue;
        mesh.position.set(b.x, 0, b.z);
        mesh.rotation.y = b.heading;
        // the traffic stops behind it and makes way in front
        obstacles.push({ x: b.x, z: b.z, r: 2.6, kind: 'car' }, { x: b.x - Math.sin(b.heading) * 7, z: b.z - Math.cos(b.heading) * 7, r: 2.6, kind: 'car' });
        if (b.dwell == null) traffic?.makeWay?.(b.x, b.z, b.heading, 1);
        const was = L.last.get(b.k);
        if (b.dwell != null && was !== b.dwell) arrive(L.stops[b.dwell], b);
        L.last.set(b.k, b.dwell);
      }
    }
  }
  function arrive(stop, b) {
    if (!stop) return;
    const S = stop.site;
    const door = { x: b.x + Math.sin(b.heading) * 6 - Math.cos(b.heading) * 2.4, z: b.z + Math.cos(b.heading) * 6 + Math.sin(b.heading) * 2.4 };
    const inv = new THREE.Matrix4().copy(S.g.matrixWorld).invert();
    const dl = new THREE.Vector3(door.x, 0, door.z).applyMatrix4(inv);
    // on
    for (const v of people) if (v.site === S && (v.act === 'wait' || v.waitBus) && v.stage === 'do') { v.stage = 'out'; v.kerb = [dl.x, dl.z]; [v.tx, v.tz] = v.kerb; }
    // off
    if (!live(S.lot.id)) return;
    const n = Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const acts = ACTS[kindOf(S.lot)] ? actsFor(S) : ['stand'];
      const act = acts.includes('wait') ? 'stand' : pickOne(acts);
      if (act === 'shopper' || act === 'jog' || act === 'stroll') continue;
      const v = spawnVisitor(S, act, [dl.x + (rand() - 0.5) * 2, dl.z]);
      if (v) v.kerb = [(rand() - 0.5) * (S.lot.w - 2), S.lot.d / 2 + 1.5];
    }
  }

  // 小咪 rides: at a stop, a bus there → pick where to (changing lines where they meet); no bus →
  // when's the next one
  const allStops = () => { const m = new Map(); for (const L of lines) for (const s of L.stops) m.set(s.id, s); return [...m.values()]; };
  function nearStop() {
    let best = null;
    let bd = 16;
    for (const s of allStops()) { const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  const busHere = (st) => { for (const L of lines) { const i = L.stops.findIndex((q) => q.id === st.id); if (i >= 0 && busesOf(L).some((b) => b.dwell === i)) return L; } return null; };
  const waitMin = (st) => { let w = Infinity; for (const L of lines) { const i = L.stops.findIndex((q) => q.id === st.id); if (i >= 0) w = Math.min(w, nextAt(L, i)); } return Math.max(1, Math.round(w / 2)); };
  // fastest way from stop a to stop b: one line, or one change (5 minutes to wait at the change)
  function trip(a, b) {
    let best = null;
    for (const L of lines) {
      const i = L.stops.findIndex((q) => q.id === a);
      const j = L.stops.findIndex((q) => q.id === b);
      if (i >= 0 && j >= 0) { const m = onBoard(L, i, j) / 2; if (!best || m < best.min) best = { min: m, via: null, lines: [L.name] }; }
    }
    for (const A of lines) for (const B of lines) {
      if (A === B) continue;
      const i = A.stops.findIndex((q) => q.id === a);
      const j = B.stops.findIndex((q) => q.id === b);
      if (i < 0 || j < 0) continue;
      for (const x of A.stops) {
        const bx = B.stops.findIndex((q) => q.id === x.id);
        if (bx < 0 || x.id === a) continue;
        const m = onBoard(A, i, A.stops.indexOf(x)) / 2 + 5 + onBoard(B, bx, j) / 2;
        if (!best || m < best.min) best = { min: m, via: x.name, lines: [A.name, B.name] };
      }
    }
    return best;
  }
  if (world) {
    world.interactables.push({
      name: 'busRide', y: 0, r: 9,
      get x() { return nearStop()?.x ?? 1e9; },
      get z() { return nearStop()?.z ?? 1e9; },
      enabled: () => lines.length > 0 && !!nearStop(),
      get label() { const st = nearStop(); const L = st && busHere(st); return L ? `🚌 搭公車（${L.name}）` : `🚌 等公車（下一班約 ${st ? waitMin(st) : 0} 分鐘）`; },
      run: () => ride(),
    });
  }
  function ride() {
    const st = nearStop();
    if (!st) return;
    if (!busHere(st)) { say(`公車還沒來，下一班大約 ${waitMin(st)} 分鐘後到。`); return; }
    const opts = [];
    for (const s of allStops()) {
      if (s.id === st.id) continue;
      const t = trip(st.id, s.id);
      if (!t) continue;
      const min = Math.max(1, Math.round(t.min));
      opts.push({ min, label: `${s.name}（約 ${min} 分鐘${t.via ? `，在${t.via}轉${t.lines[1]}` : ''}）`, run: () => travel?.(s.site.W(s.site.lot.w / 2 - 3, s.site.lot.d / 2 + 1), min, s.name) });
    }
    opts.sort((a, b) => a.min - b.min);
    pick?.(`🚌 ${lines.length > 1 ? '公車路網' : '慢慢公車'}，要坐到哪一站？`, opts);
  }

  // ---------------------------------------------------------------- every frame
  let scan = 0;
  const told = new Set();
  function update(dt, indoors = false) {
    scan -= dt;
    if (scan <= 0) {
      scan = 2;
      rebuildBus();
      if (!indoors) {
        for (const site of Object.values(civic.sites)) {
          if (!live(site.lot.id)) continue;
          const d = Math.hypot(site.x - player.pos.x, site.z - player.pos.z);
          if (d > SEE) continue;
          const want = wantAt(site);
          const ev = evNow(site);
          if (ev?.star && (!site.star || site.star.gone)) {
            const st = spawnVisitor(site, ev.star);
            if (st) { st.star = true; st.lines = ev.lines || []; st.eventGuest = true; st.speed = 2.2; site.star = st; }
          }
          // a crowd comes in quicker for an event
          for (let k = 0; k < (ev ? 2 : 1); k++) {
            if ((site.vCount || 0) < want && people.length < 60 && rand() < (ev ? 0.9 : 0.6)) {
              const act = pickOne(actsFor(site));
              const v = spawnVisitor(site, act);
              if (v && ev) v.eventGuest = true;
              if (act === 'chat' && rand() < 0.7) spawnVisitor(site, 'chat');
            }
          }
          // tell 小咪 once, the first time she comes by while it's on
          const tag = ev && `${site.lot.id}|${clock.day}|${ev.name}`;
          if (ev && d < 70 && !told.has(tag)) { told.add(tag); say(`${ev.name}開始了！（${ev.from}:00～${ev.to}:00）`); }
        }
      }
      // closed for the day, or rebuilt: everyone heads off
      for (const v of people) {
        if (v.stage !== 'do') continue;
        if (!live(v.site.lot.id) || !wantAt(v.site) || (v.star && !evNow(v.site))) { v.stage = 'out'; [v.tx, v.tz] = v.kerb; }
      }
    }
    for (let i = people.length - 1; i >= 0; i--) {
      const v = people[i];
      if (v.gone || Math.hypot(v.site.x - player.pos.x, v.site.z - player.pos.z) > SEE + 40) { remove(i); continue; }
      stepVisitor(v, dt);
      if (v.gone) { remove(i); continue; }
      placeVisitor(v, dt);
    }
    updateBus(dt);
  }
  // about how many used each built place today (for the 回饋金 letter)
  const usedToday = (lot) => Math.round((DAILY_USE[kindOf(lot)] || 0) * (0.8 + rand() * 0.4));

  return {
    update, obstacles, usedToday, people, freeSpots: (id) => freeSpots(civic.sites[id]),
    setLines: (f) => { lineSpec = f; specKey = ''; },
    setStopNote: (f) => { stopNote = f; },
    stopIds: () => allStops().map((s) => s.id),
    get bus() { const L = lines[0]; return { lines, stops: L ? L.stops : [], loopT: L ? L.loopT : 0, buses: lines.flatMap(busesOf), route: L?.route || null }; },
  };
}
