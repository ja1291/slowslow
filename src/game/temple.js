import * as THREE from 'three';
import { toon } from '../parts.js';
import { play } from './sfx.js';
import { grantBuffUntil, BUFFS } from './buffs.js';

// 福德宮・添香油錢・求籤 (James 2026-12-06 picked it from five daily 小魚乾 ideas: 「廟裡添香油錢、求籤
// 每天 5–20 條，求到的籤給當天的小好運…籤詩也可以收集成圖鑑」; his rule that every activity needs a
// real landmark). A small 土地公廟 in every district (city.js lots `temple_<area>`, between the
// district's two gas stations), with a pin on the map.
//
//   * 拜拜 is free: once a day at each temple, 心情 +3, and the temple counts as visited.
//   * 求籤 once a day in all (any temple): say what it is about (漁獲 / 財運 / 家和), put 5, 10 or 20
//     條 in the 香油錢 box (more = better odds of a good fortune), shake the 籤筒, then throw the 筊:
//     a 聖筊 (one up, one down) says the stick is right; otherwise draw another one.
//   * The fortune's tier gives the day's luck (buffs.js, until midnight):
//       上上 all three + 心情 +10; 上吉 the one asked + one more + 心情 +6; 中吉 the one asked + 心情 +4;
//       小吉 the one asked + 心情 +2; 平 no luck but 平安 (心情 +5).
//     漁獲: rare fish ×2, no rubbish (fishing.js); 財運: one more 刮刮樂 today (luck.js);
//     家和: 拉拉 and 高市長 get half as much 好感 again, outside the daily cap (affinity.js).
//   * 24 籤詩 (original verses) collect in the 圖鑑 page 籤詩.

export const OPEN = [6 * 60, 21 * 60];
export const OFFER = [5, 10, 20];
const TIERS = ['上上', '上吉', '中吉', '小吉', '平'];
// odds of each tier by the offering
const ODDS = { 5: [0.05, 0.2, 0.35, 0.25, 0.15], 10: [0.1, 0.28, 0.35, 0.19, 0.08], 20: [0.18, 0.35, 0.3, 0.14, 0.03] };
export const TOPICS = [
  { key: 'fish', icon: '🎣', name: '問漁獲', buff: 'luckFish', good: '今天去河邊，稀有的魚比較願意上鉤，也不會釣到垃圾。' },
  { key: 'money', icon: '🎫', name: '問財運', buff: 'luckScratch', good: '今天手氣不錯，刮刮樂可以多刮一張。' },
  { key: 'family', icon: '💕', name: '問家和', buff: 'luckHeart', good: '今天對拉拉、高市長好，他們會加倍感受到（好感多五成，不算每日上限）。' },
];
// [tier index, the verse (four lines)]
export const FORTUNES = [
  [0, ['春風吹過老街口', '貓兒伸腰曬日頭', '所求之事皆如意', '一碗熱湯暖心頭']],
  [0, ['河上月明照小舟', '網中魚躍水長流', '家人笑語滿庭院', '福氣自來不用求']],
  [0, ['屋前花開屋後晴', '鄰里相逢喚小名', '一步一步慢慢走', '路長也有好風景']],
  [1, ['細雨初停見彩虹', '樹梢鳥語各不同', '手中小事先做好', '好運自然在途中']],
  [1, ['燈籠點亮巷子深', '有人等你一盞燈', '回家路上莫心急', '熱茶已經泡三分']],
  [1, ['竹竿一放水波平', '靜心等候不須驚', '魚兒自有來時候', '耐得住時事便成']],
  [1, ['小小種子埋土中', '日日澆水待春風', '今朝看似無動靜', '來日滿園綠蔥蔥']],
  [1, ['鈴聲響過午後窗', '懶貓翻身又一場', '夢裡吃到小魚乾', '醒來真的在身旁']],
  [2, ['雲遮半月光未全', '莫嫌今夜少團圓', '明朝雲散天自亮', '該來的人在眼前']],
  [2, ['路口紅燈停一停', '看看身邊好風景', '急行未必先到達', '慢慢走也是前進']],
  [2, ['鍋裡湯頭火慢熬', '多放時間少放勞', '滋味要等到最後', '一口暖過千句好']],
  [2, ['傘下兩人肩並肩', '雨聲滴滴不覺煩', '有人同撐這把傘', '風雨也成小樂園']],
  [2, ['舊衣洗淨曬陽光', '抖抖還有花皂香', '平常日子細細過', '就是最好的時光']],
  [2, ['老樹開花不怕遲', '枝頭新芽正當時', '別人走快由他去', '你的花期你自知']],
  [2, ['早市菜香人聲多', '阿姨多送一把蔥', '小小好意記心上', '日子就會甜甜過']],
  [3, ['風箏線短飛不高', '再放一些莫心焦', '等到風來順著走', '自然越過屋簷梢']],
  [3, ['杯中茶涼再添熱', '一回不成兩回得', '做事不必一次好', '多試幾次就會了']],
  [3, ['雨天出門鞋沾泥', '回到家裡擦乾淨', '小小麻煩不要緊', '明天又是好天氣']],
  [3, ['街角小貓怕生人', '慢慢靠近莫出聲', '放下零食退一步', '下回牠會等在門']],
  [3, ['月初錢包有點薄', '省下一杯手搖茶', '積少成多慢慢存', '小魚乾會長成堆']],
  [3, ['鐘聲遠遠報時辰', '事情一件接一件', '先做最小那一樁', '其他就會跟著順']],
  [4, ['雲淡風輕無大事', '日子平平也安然', '無事便是好消息', '喝杯熱茶看藍天']],
  [4, ['河水靜靜往前流', '不快不慢不回頭', '今天不求大運到', '平安回家就足夠']],
  [4, ['燈下一碗白米飯', '家人圍坐話家常', '不求山珍與海味', '粗茶淡飯也飄香']],
];
const NUM = '〇一二三四五六七八九十';
export const numText = (n) => (n <= 10 ? NUM[n] : n < 20 ? `十${NUM[n - 10]}` : `${NUM[Math.floor(n / 10)]}十${n % 10 ? NUM[n % 10] : ''}`);
export const fortuneName = (i) => `第${numText(i + 1)}籤・${TIERS[FORTUNES[i][0]]}`;
const AREA = { home: '金門街', banxin: '板橋', sanchong: '三重', shilin: '士林', luzhou: '蘆洲', tamsui: '淡水', datong: '大同', zhongshan: '中山', yonghe: '永和', zhonghe: '中和', xindian: '新店', zhongzheng: '中正', daan: '大安', jingmei: '景美', muzha: '木柵', shenkeng: '深坑', wanhua: '萬華', beitou: '北投', xinyi: '信義' };
export const templeName = (purpose) => `${AREA[purpose.split('_')[1]] || ''}福德宮`;
export const TEMPLE_COUNT = Object.keys(AREA).length;

// the paper slip, for the 圖鑑 and the reveal (a drawn card, cached)
const slipCache = {};
export function slipPic(i) {
  if (slipCache[i]) return slipCache[i];
  const c = document.createElement('canvas');
  c.width = 120;
  c.height = 120;
  const g = c.getContext('2d');
  const tier = FORTUNES[i][0];
  g.fillStyle = '#f6e7b8';
  g.fillRect(30, 6, 60, 108);
  g.strokeStyle = '#c0392b';
  g.lineWidth = 3;
  g.strokeRect(34, 10, 52, 100);
  g.fillStyle = '#b8322a';
  g.font = 'bold 15px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  const t = `第${numText(i + 1)}籤`;
  [...t].forEach((ch, k) => g.fillText(ch, 60, 30 + k * 16));
  g.fillStyle = ['#d4a017', '#c0392b', '#c0392b', '#8a5a2e', '#6a6a6a'][tier];
  g.font = 'bold 17px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  [...TIERS[tier]].forEach((ch, k) => g.fillText(ch, 60, 30 + t.length * 16 + 8 + k * 18));
  slipCache[i] = c.toDataURL();
  return slipCache[i];
}

const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function plaque(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = '#2a1e1a';
  g.fillRect(0, 0, 256, 72);
  g.strokeStyle = '#d4a017';
  g.lineWidth = 5;
  g.strokeRect(4, 4, 248, 64);
  g.fillStyle = '#e8c04a';
  g.font = 'bold 40px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 38);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// the temple: a raised stone base, red walls, a swallow-tail roof, an incense burner and lanterns
function drawTemple(scene, city, world, l, door, smokes) {
  const g = new THREE.Group();
  g.position.set(l.x, 0, l.z);
  g.rotation.y = Math.atan2(-l.nx, -l.nz); // local +z faces the road
  scene.add(g);
  const stone = toon('#b9b2a6');
  const red = toon('#b8322a');
  const dark = toon('#7a1f1a');
  const gold = toon('#d4a017');
  const tile = toon('#c8692e');
  const zc = -1.5;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#cfc8bc' }));
  ground.position.y = 0.03;
  g.add(ground);
  add(g, B(9, 0.6, 7), stone, 0, 0.3, zc);
  add(g, B(4, 0.3, 0.8), stone, 0, 0.15, zc + 3.9);
  // the hall: back and side walls, open at the front between two pillars
  const [W, D, H] = [7, 5, 3.4];
  const y0 = 0.6;
  add(g, B(W, H, 0.35), red, 0, y0 + H / 2, zc - D / 2);
  for (const sx of [-1, 1]) add(g, B(0.35, H, D), red, sx * (W / 2 - 0.17), y0 + H / 2, zc);
  for (const sx of [-1, 1]) {
    add(g, B(1.4, H, 0.35), red, sx * (W / 2 - 0.7), y0 + H / 2, zc + D / 2);
    add(g, new THREE.CylinderGeometry(0.22, 0.25, H, 10), dark, sx * 1.6, y0 + H / 2, zc + D / 2 + 0.3);
  }
  add(g, B(W, 0.6, 0.4), red, 0, y0 + H - 0.3, zc + D / 2);
  // the altar inside with a small golden figure
  add(g, B(3.2, 1.1, 1.2), dark, 0, y0 + 0.55, zc - 1.3);
  add(g, B(3.3, 0.1, 1.3), gold, 0, y0 + 1.12, zc - 1.3);
  const fig = new THREE.Group();
  add(fig, B(0.6, 0.5, 0.45), gold, 0, 0.25, 0);
  add(fig, new THREE.SphereGeometry(0.2, 10, 8), toon('#e8c890'), 0, 0.7, 0.02);
  add(fig, new THREE.ConeGeometry(0.16, 0.3, 8), toon('#f4f0e8'), 0, 0.5, 0.18).rotation.x = Math.PI; // the white beard
  add(fig, new THREE.CylinderGeometry(0.16, 0.2, 0.22, 8), toon('#2a2a2a'), 0, 0.9, 0);
  fig.position.set(0, y0 + 1.17, zc - 1.5);
  g.add(fig);
  // the roof: two slopes, a ridge with up-turned swallow tails
  for (const s of [-1, 1]) {
    const r = add(g, B(W + 1.2, 0.22, D / 2 + 0.8), tile, 0, y0 + H + 0.75, zc + s * (D / 4 + 0.3));
    r.rotation.x = s * 0.42;
  }
  add(g, B(W + 0.8, 0.4, 0.45), toon('#2f7a5a'), 0, y0 + H + 1.35, zc); // the green-glazed ridge
  for (const s of [-1, 1]) {
    const tail = add(g, new THREE.ConeGeometry(0.22, 1.5, 6), toon('#2f7a5a'), s * (W / 2 + 0.75), y0 + H + 1.8, zc);
    tail.rotation.z = -s * 0.6;
  }
  add(g, new THREE.SphereGeometry(0.28, 10, 8), gold, 0, y0 + H + 1.8, zc); // the pearl on the ridge
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.84), new THREE.MeshBasicMaterial({ map: plaque(templeName(l.purpose)) }));
  sign.position.set(0, y0 + H - 0.35, zc + D / 2 + 0.22);
  g.add(sign);
  // red lanterns under the eaves
  const lanternMat = new THREE.MeshLambertMaterial({ color: '#e23a2e', emissive: '#7a1a10' });
  for (const sx of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4), dark, sx * 2.6, y0 + H - 0.3, zc + D / 2 + 0.6);
    add(g, new THREE.SphereGeometry(0.32, 12, 10), lanternMat, sx * 2.6, y0 + H - 0.75, zc + D / 2 + 0.6).scale.y = 1.25;
  }
  // the incense burner in front, on three legs, with sticks; a little smoke rises from it
  const burner = new THREE.Group();
  for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3; add(burner, new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), toon('#5a4a2a'), Math.cos(a) * 0.4, 0.25, Math.sin(a) * 0.4); }
  add(burner, new THREE.CylinderGeometry(0.62, 0.5, 0.6, 14), toon('#7a6230'), 0, 0.75, 0);
  add(burner, new THREE.TorusGeometry(0.62, 0.06, 6, 16), gold, 0, 1.05, 0).rotation.x = Math.PI / 2;
  for (let k = 0; k < 5; k++) add(burner, new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4), toon('#b0483a'), -0.2 + k * 0.1, 1.3, (k % 2) * 0.1 - 0.05);
  burner.position.set(0, 0, zc + D / 2 + 2.4);
  g.add(burner);
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#eeeeee', transparent: true, opacity: 0.35, depthWrite: false });
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), smokeMat.clone());
    m.position.set(0, 1.6, zc + D / 2 + 2.4);
    m.userData.t = k / 4;
    g.add(m);
    smokes.push(m);
  }
  // the offering table at the front with the 籤筒
  add(g, B(1.8, 0.9, 0.8), dark, 2.2, 0.6 + 0.45, zc + D / 2 + 0.9);
  add(g, new THREE.CylinderGeometry(0.2, 0.18, 0.5, 10), toon('#8a5a2e'), 2.0, 1.75, zc + D / 2 + 0.9);
  for (let k = 0; k < 6; k++) add(g, B(0.03, 0.5, 0.015), toon('#d8b46a'), 1.92 + (k % 3) * 0.08, 2.05, zc + D / 2 + 0.85 + Math.floor(k / 3) * 0.1);
  for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.12, 8, 6), red, 2.6 + s * 0.15, 1.6, zc + D / 2 + 0.9).scale.set(1, 0.4, 1.6); // the 筊
  g.updateMatrixWorld(true);
  const solid = (x, z, w, d, h) => {
    const c = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld);
    const ex = Math.abs(Math.cos(g.rotation.y)) * w / 2 + Math.abs(Math.sin(g.rotation.y)) * d / 2;
    const ez = Math.abs(Math.sin(g.rotation.y)) * w / 2 + Math.abs(Math.cos(g.rotation.y)) * d / 2;
    city.addColliders([{ min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, h, c.z + ez), enabled: true }]);
  };
  solid(0, zc - 0.3, W, D - 0.6, 5);
  solid(0, zc + D / 2 + 2.4, 1.3, 1.3, 1.2);
  const front = new THREE.Vector3(0, 0, zc + D / 2 + 4.2).applyMatrix4(g.matrixWorld);
  const name = templeName(l.purpose);
  world.interactables.push({ name: l.purpose, x: front.x, z: front.z, y: 0, r: 4.5, get label() { return door.label(l.purpose); }, run: () => door.open(l.purpose) });
  return { name, x: front.x, z: front.z, kind: 'shop', major: false, purpose: l.purpose };
}

const css = `
.temple { position: fixed; inset: 0; z-index: 45; display: none; align-items: center; justify-content: center; background: rgba(43,45,51,0.28); }
.temple.show { display: flex; }
.temple .card { width: min(420px, calc(94vw / var(--vz, 1))); max-height: calc(88vh / var(--vz, 1)); overflow: auto; background: #fff8ee; border-radius: 20px; padding: 14px 16px 16px; box-shadow: 0 12px 34px rgba(43,45,51,0.25); font-size: 14px; color: #4a3226; }
.temple h3 { margin: 0 0 2px; font-size: 18px; display: flex; justify-content: space-between; align-items: center; }
.temple .sub { font-size: 12px; opacity: 0.75; margin-bottom: 10px; line-height: 1.45; }
.temple .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.temple .grid button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 6px; border-radius: 14px; border: 0; background: #f8e3d6; font: inherit; color: inherit; cursor: pointer; }
.temple .grid button.on { background: #e9a08f; color: #fff; }
.temple .grid button:disabled { opacity: 0.45; cursor: default; }
.temple .grid b { font-size: 22px; }
.temple .row { display: flex; gap: 10px; align-items: center; background: #fbecd8; border-radius: 14px; padding: 8px 10px; margin-bottom: 10px; }
.temple .row img { width: 60px; height: 60px; }
.temple .poem { text-align: center; font-size: 17px; line-height: 1.9; letter-spacing: 2px; margin: 6px 0; color: #7a2a1e; }
.temple .tier { text-align: center; font-size: 22px; font-weight: bold; color: #c0392b; }
.temple .big { display: block; margin: 12px auto 0; min-width: 160px; min-height: 46px; font-size: 17px; }
.temple .jiao { text-align: center; font-size: 34px; letter-spacing: 10px; margin: 8px 0; }
.temple .luck { background: #fff1c9; border-radius: 12px; padding: 8px 10px; margin-top: 8px; font-size: 13px; line-height: 1.5; }
.temple .shake { display: inline-block; animation: tpshake 0.12s 7 alternate; }
@keyframes tpshake { from { transform: rotate(-12deg); } to { transform: rotate(12deg); } }
`;

export function createTemple(scene, { city, world, save, clock, needs, thoughts, onChange }) {
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const el = document.createElement('div');
  el.className = 'temple';
  document.body.appendChild(el);
  const S = () => {
    if (!save.data.temple) save.update({ temple: { day: 0, today: null, prayed: {}, visited: [], seen: [], draws: 0, paid: 0 } });
    const s = save.data.temple;
    s.prayed = s.prayed || {};
    s.visited = s.visited || [];
    s.seen = s.seen || [];
    return s;
  };
  const persist = () => { save.update({ temple: S() }); onChange?.(); };
  const drawnToday = () => (S().day === clock.day ? S().today : null);
  const openNow = () => clock.dayMin >= OPEN[0] && clock.dayMin < OPEN[1];
  const prayedHere = (p) => S().prayed[p] === clock.day;
  let cur = null; // the temple whose panel is open
  let flow = null; // { topic, amt, stick, throws }

  const door = {
    label(p) {
      const n = templeName(p);
      if (!openNow()) return `${n}（06:00～21:00）`;
      return drawnToday() ? `${n}・今天的籤（拜拜）` : `${n}・添香油錢、求籤`;
    },
    open: (p) => { cur = p; flow = null; show(); },
  };
  const close = () => { el.classList.remove('show'); flow = null; };

  function visit(p) {
    const s = S();
    if (!s.visited.includes(p)) s.visited.push(p);
  }

  function show() {
    const s = S();
    const name = templeName(cur);
    const t = drawnToday();
    const fish = save.data.fish || 0;
    const closed = !openNow();
    el.innerHTML = `<div class="card"><h3><span>🏮 ${name}</span><button class="chip" data-x>關閉</button></h3>
      <div class="sub">土地公保佑街坊平安。每天可以在任何一間福德宮求一支籤，香油錢放得越多，越容易抽到好籤。籤的好運到今天午夜。${closed ? '<br><b style="color:#c0392b">廟裡 06:00～21:00 開放。</b>' : ''}</div>
      <button class="chip big" data-pray ${closed || prayedHere(cur) ? 'disabled' : ''} style="margin:0 auto 10px">${prayedHere(cur) ? '🙏 今天在這裡拜過了' : '🙏 拜拜（免費，心情 +3）'}</button>
      ${t ? `<div class="row"><img src="${slipPic(t.n)}" alt=""><span><b>今天求到 ${fortuneName(t.n)}</b><br><small>${TOPICS.find((q) => q.key === t.topic)?.name}・香油錢 ${t.amt} 條</small></span><button class="chip" data-see style="margin-left:auto">看籤詩</button></div>`
        : `<b>想問什麼？</b><div class="grid" style="margin:6px 0 10px">${TOPICS.map((q) => `<button data-t="${q.key}" ${closed ? 'disabled' : ''}><b>${q.icon}</b>${q.name}</button>`).join('')}</div>
      <div class="sub">${TOPICS.map((q) => `${q.icon} ${BUFFS[q.buff].text}`).join('<br>')}</div>`}
      <div class="sub" style="text-align:center">籤詩圖鑑 ${s.seen.length}/${FORTUNES.length}・拜過 ${s.visited.length}/${TEMPLE_COUNT} 間福德宮・持有 ${fish} 條</div></div>`;
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-pray]')?.addEventListener('click', () => pray());
    el.querySelector('[data-see]')?.addEventListener('click', () => reveal(t, false));
    el.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => offer(b.dataset.t); });
    el.classList.add('show');
  }

  function pray() {
    if (!openNow() || prayedHere(cur)) return;
    const s = S();
    s.prayed[cur] = clock.day;
    // (only today's entries are kept)
    for (const k of Object.keys(s.prayed)) if (s.prayed[k] !== clock.day) delete s.prayed[k];
    visit(cur);
    persist();
    needs?.bump('fun', 3);
    play('templeBell');
    thoughts?.say('雙手合十拜了拜。香的味道淡淡的，心靜下來了。');
    show();
  }

  function offer(topic) {
    const q = TOPICS.find((x) => x.key === topic);
    const fish = save.data.fish || 0;
    el.innerHTML = `<div class="card"><h3><span>${q.icon} ${q.name}</span><button class="chip" data-x>返回</button></h3>
      <div class="sub">先添香油錢，再到籤筒抽一支籤。${q.good}</div>
      <div class="grid">${OFFER.map((a) => `<button data-a="${a}" ${fish < a ? 'disabled' : ''}><b>🪙</b>${a} 條<small style="font-size:11px;opacity:.75">上上籤 ${Math.round(ODDS[a][0] * 100)}%</small></button>`).join('')}</div>
      <div class="sub" style="margin-top:10px">香油錢越多，抽到上上籤、上吉籤的機會越高。持有 ${fish} 條。</div></div>`;
    el.querySelector('[data-x]').onclick = () => show();
    el.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => pay(topic, +b.dataset.a); });
  }

  // which stick: the tier by the offering's odds, then a verse of that tier (one not seen yet, more often)
  function drawStick(amt) {
    let r = Math.random();
    let tier = 4;
    for (let i = 0; i < 5; i++) { if (r < ODDS[amt][i]) { tier = i; break; } r -= ODDS[amt][i]; }
    const of = FORTUNES.map((f, i) => [f, i]).filter(([f]) => f[0] === tier).map(([, i]) => i);
    const fresh = of.filter((i) => !S().seen.includes(i));
    const pool = fresh.length && Math.random() < 0.6 ? fresh : of;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function pay(topic, amt) {
    if (drawnToday() || !openNow() || (save.data.fish || 0) < amt) { show(); return; }
    save.addFish(-amt);
    const s = S();
    s.paid = (s.paid || 0) + amt;
    visit(cur);
    persist();
    play('pay');
    play('templeBell');
    flow = { topic, amt, stick: drawStick(amt), throws: 0, sticks: 1 };
    shake();
  }

  function shake() {
    el.innerHTML = `<div class="card"><h3><span>🏮 求籤</span></h3>
      <div class="jiao"><span class="shake">🎋</span></div>
      <p style="text-align:center">雙手捧著籤筒，心裡默念想問的事……</p></div>`;
    play('sticks');
    setTimeout(() => {
      if (!flow) return;
      el.innerHTML = `<div class="card"><h3><span>🏮 抽到第${numText(flow.stick + 1)}籤</span></h3>
        <p style="text-align:center">要擲筊問土地公：是這一支嗎？<br><small>一正一反是「聖筊」，代表就是這支籤。</small></p>
        <div class="jiao" data-j>🌙 🌙</div>
        <button class="chip buy big" data-throw>擲筊</button></div>`;
      el.querySelector('[data-throw]').onclick = () => toss();
    }, 1000);
  }

  function toss() {
    if (!flow) return;
    const btn = el.querySelector('[data-throw]');
    if (btn) btn.disabled = true;
    play('jiao');
    flow.throws++;
    // 聖筊 half the time; the third stick is always the one, so it never drags on
    const r = flow.sticks >= 3 ? 0 : Math.random();
    const kind = r < 0.5 ? 'yes' : r < 0.75 ? 'laugh' : 'no';
    setTimeout(() => {
      if (!flow) return;
      const j = el.querySelector('[data-j]');
      j.textContent = kind === 'yes' ? '🌓 🌗' : kind === 'laugh' ? '🌕 🌕' : '🌑 🌑';
      const p = j.nextElementSibling;
      if (kind === 'yes') {
        p.outerHTML = '<p style="text-align:center"><b style="color:#c0392b;font-size:18px">聖筊！</b><br>就是這一支，去拿籤詩吧。</p><button class="chip buy big" data-ok>拿籤詩</button>';
        el.querySelector('[data-ok]').onclick = () => done();
        play('ding');
      } else {
        p.outerHTML = `<p style="text-align:center"><b>${kind === 'laugh' ? '笑筊' : '陰筊'}</b><br>${kind === 'laugh' ? '土地公笑了笑，好像不是這一支。' : '不是這一支，再抽一次吧。'}</p><button class="chip big" data-again>再抽一支</button>`;
        el.querySelector('[data-again]').onclick = () => { flow.stick = drawStick(flow.amt); flow.sticks++; shake(); };
      }
    }, 450);
  }

  function done() {
    const f = flow;
    flow = null;
    const s = S();
    const tier = FORTUNES[f.stick][0];
    const topic = TOPICS.find((q) => q.key === f.topic);
    const end = clock.day * 1440;
    const keys = tier === 0 ? TOPICS.map((q) => q.buff) : tier <= 3 ? [topic.buff] : [];
    if (tier === 1) { const others = TOPICS.filter((q) => q !== topic); keys.push(others[Math.floor(Math.random() * others.length)].buff); }
    for (const k of keys) grantBuffUntil(k, end);
    const mood = [10, 6, 4, 2, 5][tier];
    needs?.bump('fun', mood);
    s.day = clock.day;
    s.today = { n: f.stick, topic: f.topic, amt: f.amt, keys };
    s.draws = (s.draws || 0) + 1;
    if (!s.seen.includes(f.stick)) s.seen.push(f.stick);
    if (tier === 0) s.top = (s.top || 0) + 1;
    persist();
    reveal(s.today, true);
    play(tier <= 1 ? 'chime' : 'paper');
    thoughts?.say(tier === 0 ? '上上籤！今天做什麼都會很順吧。' : tier === 4 ? '平籤。平平安安，也很好。' : `求到${TIERS[tier]}籤，好像有點好運。`);
  }

  function reveal(t, fresh) {
    const tier = FORTUNES[t.n][0];
    const verse = FORTUNES[t.n][1];
    const topic = TOPICS.find((q) => q.key === t.topic);
    const luck = (t.keys || []).map((k) => `${BUFFS[k].icon} ${BUFFS[k].text}`);
    const say = tier === 0 ? '大吉大利，問什麼都好。' : tier === 4 ? '沒有特別的好運，平安就是福。' : `${topic.name.replace('問', '')}：${topic.good}`;
    el.innerHTML = `<div class="card"><h3><span>📜 ${fortuneName(t.n)}</span>${fresh ? '' : '<button class="chip" data-x>返回</button>'}</h3>
      <div style="text-align:center"><img src="${slipPic(t.n)}" alt="" style="width:90px;height:90px"></div>
      <div class="poem">${verse.join('<br>')}</div>
      <div class="sub" style="text-align:center">${say}</div>
      <div class="luck"><b>今天的好運（到午夜）</b><br>${luck.length ? luck.join('<br>') : '🙏 平安符：心情 +5'}</div>
      ${fresh ? '<button class="chip buy big" data-ok>收好籤詩</button>' : ''}</div>`;
    el.querySelector('[data-x]')?.addEventListener('click', () => show());
    el.querySelector('[data-ok]')?.addEventListener('click', () => show());
  }

  const smokes = [];
  const places = city.lots.filter((q) => q.purpose.startsWith('temple_')).map((l) => drawTemple(scene, city, world, l, door, smokes));
  // the smoke: a few puffs rising from each burner, slowly
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const m of smokes) {
      if (!m.parent?.visible) continue;
      m.userData.t = (m.userData.t + dt * 0.25) % 1;
      const t = m.userData.t;
      m.position.y = 1.6 + t * 2.4;
      m.position.x = Math.sin(t * 6 + m.id) * 0.25;
      m.scale.setScalar(0.6 + t * 1.6);
      m.material.opacity = 0.35 * (1 - t);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {
    places: () => places, close, get open() { return el.classList.contains('show'); },
    debug: { S, door, show: (p) => door.open(p || places[0]?.purpose), drawStick, done: (topic = 'fish', amt = 10, stick = null) => { flow = { topic, amt, stick: stick ?? drawStick(amt), throws: 1, sticks: 1 }; done(); } },
  };
}
