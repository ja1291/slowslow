import { play } from './sfx.js';
import { freeFurniture } from './audit.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG, SHOPS } from './furniture.js';
import { EASE } from './ui.js';

// 大遠百 new counters (James 2026-12-04, picked from a list; all names made up):
//   1F 家電館      big TV, oven, robot vacuum, air purifier, fan (and the fridge)
//   1F 美妝香氛    candles, diffusers, an aroma lamp, dried flowers, a scent shelf: small things
//                  with good 舒適度 for their price
//   2F 慢慢影城    watch a film with 拉拉: 精神 and 心情 back, 拉拉's 好感度 up, once a day
//   2F 扭蛋區      10 條 a go, 3 a day: a capsule with a little figure for the house; 1 in 20 rare
// Prices at 1 條 ≈ NT$45 like the 廚具設備行.

const M = (c) => toon(c);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function add(g, geo, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const glow = (c) => new THREE.MeshBasicMaterial({ color: c });

// ---- 家電館 ----
Object.assign(CATALOG, {
  bigTv: {
    name: '55 吋大電視', price: 220, sold: ['appliance'], cat: 'furniture', points: 8, w: 1.4, d: 4.6, desc: '超薄大螢幕配木頭矮櫃，週末全家一起追劇。',
    build(g) {
      add(g, B(1.4, 1.0, 4.6), M('#a57a52'), 0, 0.5, 0);
      add(g, B(0.16, 2.5, 4.2), M('#1e2026'), -0.1, 2.35, 0);
      add(g, B(0.02, 2.3, 4.0), glow('#3d5a78'), -0.01, 2.35, 0);
    },
    solids: [[-0.7, 0.7, -2.3, 2.3, 0, 1.0], [-0.2, 0, -2.1, 2.1, 1.0, 3.6]],
    use: { label: '坐在電視前', kind: 'rest', y: 0, action: 'sit', mood: 'curious', line: '螢幕裡有鳥在飛……抓得到嗎？', near: 1.6 },
  },
  oven: {
    name: '小烤箱', price: 60, sold: ['appliance'], cat: 'small', small: true, points: 4, w: 1.2, d: 0.9, desc: '烤吐司、烤地瓜，叮一聲就好。',
    build(g) {
      add(g, B(1.2, 0.8, 0.9), M('#d8433a'), 0, 0.4, 0);
      add(g, B(0.75, 0.55, 0.02), glow('#ffb35c'), -0.15, 0.42, 0.46);
      add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2), M('#2b2d33'), 0.42, 0.55, 0.47);
      add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2), M('#2b2d33'), 0.42, 0.3, 0.47);
    },
    solids: [],
  },
  robotVac: {
    name: '掃地機器人', price: 150, sold: ['appliance'], cat: 'furniture', points: 6, w: 1.3, d: 1.3, desc: '每天自己繞一圈，貓最喜歡坐在上面。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.62, 0.62, 0.22, 24), M('#2f3036'), 0, 0.11, 0);
      add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), M('#55585f'), 0, 0.24, -0.15);
      add(g, B(0.12, 0.02, 0.06), glow('#6fcf97'), 0.25, 0.23, 0.3);
    },
    solids: [[-0.62, 0.62, -0.62, 0.62, 0, 0.22]],
    use: { label: '坐上掃地機器人', kind: 'play', y: 0.22, action: 'loaf', mood: 'smile', line: '出發！（被載著繞客廳一圈）', hop: true },
  },
  purifier: {
    name: '空氣清淨機', price: 110, sold: ['appliance'], cat: 'furniture', points: 5, w: 1.0, d: 1.0, desc: '安靜地呼呼轉，貓毛也吸得走。',
    build(g) {
      add(g, B(1.0, 2.2, 1.0), M('#f2f0eb'), 0, 1.1, 0);
      add(g, new THREE.CylinderGeometry(0.36, 0.36, 0.04, 20), M('#c9ccd2'), 0, 2.22, 0);
      add(g, B(0.3, 0.06, 0.02), glow('#7cc4f2'), 0, 1.8, 0.51);
    },
    solids: [[-0.5, 0.5, -0.5, 0.5, 0, 2.2]],
  },
  // 分離式冷氣 (James 2026-12-06「冷氣可以賣」, with 家電保養: its filter wants washing now and then)
  splitAC: {
    name: '分離式冷氣', price: 260, sold: ['appliance'], cat: 'wall', wall: true, wallY: 5.4, points: 7, w: 2.4, d: 0.2, desc: '掛在牆上的變頻冷氣，夏天全家都窩在這間。濾網要記得洗。',
    build(g) {
      add(g, B(2.4, 0.75, 0.55), M('#f4f3ef'), 0, 0, 0.18);
      add(g, B(2.3, 0.08, 0.3), M('#dcdad4'), 0, -0.4, 0.3);
      add(g, B(2.1, 0.05, 0.02), M('#c9c7c0'), 0, -0.28, 0.46);
      add(g, B(0.22, 0.1, 0.02), glow('#7cc4f2'), 0.85, 0.15, 0.46);
      add(g, B(0.06, 0.06, 0.02), glow('#6fcf97'), 1.05, 0.15, 0.46);
    },
  },
  fan: {
    name: '電風扇', price: 40, sold: ['appliance'], cat: 'furniture', points: 3, w: 1.0, d: 1.0, desc: '夏天的好朋友，貓咪對著它講話會變機器人聲。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.45, 0.5, 0.12, 16), M('#e9e6df'), 0, 0.06, 0);
      add(g, new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), M('#e9e6df'), 0, 0.95, 0);
      add(g, new THREE.CylinderGeometry(0.55, 0.55, 0.22, 20).rotateX(Math.PI / 2), M('#9cc3de'), 0, 2.0, 0.08);
      add(g, new THREE.TorusGeometry(0.55, 0.04, 6, 24), M('#e9e6df'), 0, 2.0, 0.2);
    },
    solids: [[-0.45, 0.45, -0.45, 0.45, 0, 2.4]],
    use: { label: '對著電風扇說話', kind: 'play', y: 0, action: 'sit', mood: 'smile', line: '啊～～～～（聲音變成機器人）', near: 1.3 },
  },
});
// the fridge is sold here too (same item as at the 廚具設備行)
if (CATALOG.fridge && !CATALOG.fridge.sold.includes('appliance')) CATALOG.fridge.sold.push('appliance');

// ---- 美妝香氛 ----
const jar = (g, glass, wax, h = 0.5) => {
  add(g, new THREE.CylinderGeometry(0.28, 0.28, h, 16), M(glass), 0, h / 2, 0);
  add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.04, 16), M(wax), 0, h - 0.04, 0);
};
Object.assign(CATALOG, {
  candle: {
    name: '香氛蠟燭', price: 25, sold: ['scent'], cat: 'small', small: true, points: 4, w: 0.6, d: 0.6, desc: '無花果和木頭的味道，點起來整個房間都暖了。',
    build(g) { jar(g, '#e8d9c4', '#f7f1e6'); add(g, new THREE.ConeGeometry(0.06, 0.16, 8), glow('#ffb347'), 0, 0.58, 0); },
    solids: [],
  },
  diffuser: {
    name: '擴香瓶', price: 35, sold: ['scent'], cat: 'small', small: true, points: 5, w: 0.6, d: 0.6, desc: '白茶香，插幾根籐枝慢慢散開。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.22, 0.28, 0.55, 14), M('#a8c8c0'), 0, 0.28, 0);
      for (const [x, z, r] of [[0.05, 0, 0.18], [-0.05, 0.04, -0.2], [0, -0.05, 0.05]]) {
        const s = add(g, new THREE.CylinderGeometry(0.015, 0.015, 1.0, 5), M('#3b2a1e'), x, 0.95, z);
        s.rotation.z = r;
      }
    },
    solids: [],
  },
  aromaLamp: {
    name: '香氛燈', price: 60, sold: ['scent'], cat: 'small', small: true, points: 6, w: 0.7, d: 0.7, desc: '陶瓷燈罩，燈泡的熱度把精油慢慢烘香。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.3, 0.36, 0.5, 16), M('#f1e6d6'), 0, 0.25, 0);
      add(g, new THREE.SphereGeometry(0.22, 12, 10), glow('#ffd59a'), 0, 0.62, 0);
      add(g, new THREE.CylinderGeometry(0.26, 0.2, 0.08, 16), M('#d9c4a8'), 0, 0.86, 0);
    },
    solids: [],
  },
  lavender: {
    name: '薰衣草乾燥花', price: 30, sold: ['scent'], cat: 'small', small: true, points: 4, w: 0.6, d: 0.6, desc: '一小束插在玻璃瓶裡，放床頭好睡。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.16, 0.2, 0.45, 12), M('#d8e6ea'), 0, 0.22, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4), M('#6a8a4a'), Math.cos(a) * 0.05, 0.75, Math.sin(a) * 0.05);
        add(g, new THREE.CapsuleGeometry(0.04, 0.16, 4, 6), M('#8f7ad1'), Math.cos(a) * 0.08, 1.12, Math.sin(a) * 0.08);
      }
    },
    solids: [],
  },
  scentShelf: {
    name: '香氛展示架', price: 120, sold: ['scent'], cat: 'furniture', points: 9, w: 2.4, d: 1.0, surface: { y: 2.9, w: 2.2, d: 0.9 }, desc: '三層木架擺滿蠟燭和小瓶子，像一間小香氛店。',
    build(g) {
      for (const y of [0.1, 1.0, 1.9, 2.8]) add(g, B(2.4, 0.1, 1.0), M('#c79a68'), 0, y, 0);
      for (const x of [-1.15, 1.15]) add(g, B(0.1, 2.9, 1.0), M('#a57a52'), x, 1.45, 0);
      const cols = ['#e8d9c4', '#a8c8c0', '#e7b7c0', '#f1e6d6'];
      for (const [i, y] of [0.15, 1.05, 1.95].entries()) for (let k = 0; k < 4; k++) add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.4, 12), M(cols[(k + i) % 4]), -0.8 + k * 0.53, y + 0.25, 0);
    },
    solids: [[-1.2, 1.2, -0.5, 0.5, 0, 2.9]],
    use: { label: '聞聞香氛', kind: 'play', y: 0, action: 'sit', mood: 'curious', line: '這瓶……是罐罐的味道嗎？（不是）', near: 1.4 },
  },
});

// ---- 扭蛋: little figures, sold nowhere else; 10 條 a go so the 倉庫 sells them back for 5 ----
const figure = (body, head, extra) => (g) => {
  add(g, new THREE.CylinderGeometry(0.32, 0.36, 0.12, 14), M('#f2f0eb'), 0, 0.06, 0);
  add(g, new THREE.SphereGeometry(0.28, 14, 10), M(body), 0, 0.42, 0);
  add(g, new THREE.SphereGeometry(0.22, 14, 10), M(head), 0, 0.82, 0);
  extra?.(g);
};
const ears = (c) => (g) => { for (const x of [-0.13, 0.13]) add(g, new THREE.ConeGeometry(0.08, 0.16, 6), M(c), x, 1.02, 0); };
export const GACHA = [
  // [id, name, emoji, rarity (1 common, 2 uncommon, 3 rare), desc, build]
  ['gLucky', '招財貓公仔', '🐱', 1, '舉著手的小招財貓，擺門口。', figure('#f7f3ea', '#f7f3ea', (g) => { ears('#f7f3ea')(g); add(g, new THREE.SphereGeometry(0.07, 8, 6), M('#d8433a'), 0.22, 0.95, 0.05); })],
  ['gBoba', '珍奶公仔', '🧋', 1, '一杯有臉的珍珠奶茶，吸管在頭上。', (g) => { add(g, new THREE.CylinderGeometry(0.26, 0.2, 0.7, 14), M('#d9b28a'), 0, 0.35, 0); add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), M('#e85a8a'), 0.05, 0.85, 0); }],
  ['gBao', '小籠包公仔', '🥟', 1, '捏了十八摺的小籠包，熱熱的表情。', (g) => { add(g, new THREE.SphereGeometry(0.34, 14, 10), M('#f4ead8'), 0, 0.28, 0); add(g, new THREE.ConeGeometry(0.12, 0.18, 10), M('#f4ead8'), 0, 0.6, 0); }],
  ['gPine', '鳳梨酥公仔', '🍍', 1, '金黃色方方的鳳梨酥，切面有內餡。', (g) => { add(g, B(0.6, 0.3, 0.45), M('#e8b65a'), 0, 0.15, 0); add(g, B(0.5, 0.2, 0.02), M('#c98a2a'), 0, 0.15, 0.23); }],
  ['gPudding', '布丁公仔', '🍮', 1, '搖一搖會晃的布丁（其實是塑膠）。', (g) => { add(g, new THREE.CylinderGeometry(0.22, 0.32, 0.45, 16), M('#f2cf6a'), 0, 0.22, 0); add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16), M('#7a4a22'), 0, 0.48, 0); }],
  ['gMimi', '小咪公仔', '😺', 2, '小咪本貓的公仔，厭世眼神做得很像。', figure('#2f3036', '#f2f0eb', ears('#2f3036'))],
  ['gLala', '拉拉公仔', '👩', 2, '拉拉的公仔，綁著馬尾在笑。', figure('#7aa6c2', '#f1d3b8', (g) => add(g, new THREE.SphereGeometry(0.2, 10, 8), M('#2b2120'), 0, 0.9, -0.06))],
  ['gGao', '高市長公仔', '🧑‍💼', 2, '穿西裝的高市長，手上拿著回收袋。', figure('#3b4a6a', '#f1d3b8', (g) => add(g, B(0.16, 0.18, 0.1), M('#6fcf97'), 0.3, 0.42, 0.05))],
  ['gStar', '星空小咪', '🌌', 3, '稀有！深藍色身體閃著星星的小咪。', figure('#2a3a7a', '#2a3a7a', (g) => { ears('#2a3a7a')(g); for (let i = 0; i < 6; i++) add(g, new THREE.SphereGeometry(0.03, 6, 4), glow('#fff6c2'), Math.cos(i) * 0.25, 0.3 + (i % 3) * 0.25, Math.sin(i) * 0.25); })],
  ['gGold', '金色招財小咪', '✨', 3, '超稀有！全身金色的小咪，聽說會帶來小魚乾。', figure('#e8c04a', '#f2d36a', ears('#e8c04a'))],
];
for (const [id, name, , rarity, desc, build] of GACHA) {
  CATALOG[id] = { name, price: 10, sold: [], gacha: rarity, cat: 'small', small: true, points: 2 + rarity * 2, w: 0.7, d: 0.7, desc: `扭蛋${'★'.repeat(rarity)}・${desc}`, build, solids: [] };
}

Object.assign(SHOPS, {
  appliance: { name: '大遠百・家電館', greet: '店員：電視、烤箱、掃地機器人，冰箱也有喔。' },
  scent: { name: '大遠百・美妝香氛', greet: '店員：要不要聞聞看？香香的家住起來心情會好。' },
});

// ---- the 2F counters' own scenes: a cinema screen with seats, a row of gacha machines ----
export function buildCinema(root, x, z) {
  const scr = add(root, B(14, 6, 0.3), M('#1e2026'), x, 4.2, z - 9.5);
  void scr;
  add(root, B(13, 5.4, 0.05), glow('#334a66'), x, 4.2, z - 9.3);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const sx = x - 7.5 + i * 2.2;
    const sz = z + 1 + r * 3;
    add(root, B(1.7, 0.9, 1.6), M('#b03a3a'), sx, 0.45, sz);
    add(root, B(1.7, 1.4, 0.3), M('#b03a3a'), sx, 1.1, sz + 0.8);
  }
}
export function buildGacha(root, x, z) {
  const cols = ['#e85a8a', '#5b9bd5', '#6fcf97', '#f2c94c', '#9b7ad1'];
  for (let i = 0; i < 5; i++) {
    const gx = x - 10 + i * 4;
    const gz = z - 6;
    add(root, B(2.2, 2.6, 2.0), M(cols[i]), gx, 1.3, gz);
    const dome = add(root, new THREE.SphereGeometry(1.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e8f4f8', transparent: true, opacity: 0.55 }), gx, 2.6, gz);
    void dome;
    for (let k = 0; k < 7; k++) add(root, new THREE.SphereGeometry(0.24, 8, 6), M(cols[(i + k) % 5]), gx + Math.cos(k * 1.7) * 0.5, 2.8 + (k % 3) * 0.2, gz + Math.sin(k * 1.7) * 0.5);
    add(root, new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12).rotateX(Math.PI / 2), M('#f2f0eb'), gx, 1.6, gz + 1.02);
  }
}

// ---- a modal card in the side-job style (shared by the cinema and the gacha) ----
function modal(title) {
  const scrim = document.createElement('div');
  scrim.className = 'ui-scrim';
  const card = document.createElement('section');
  card.className = 'side-run';
  card.innerHTML = `<header><b></b></header><div class="luck-body"></div><div class="side-foot"></div>`;
  card.querySelector('header b').textContent = title;
  document.body.append(scrim, card);
  scrim.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); });
  card.addEventListener('pointerdown', (e) => e.stopPropagation());
  card.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(0.94)' }, { opacity: 1, transform: 'translate(-50%, -50%)' }], { duration: 380, easing: EASE });
  const close = () => {
    const a = card.animate([{ opacity: 1, transform: 'translate(-50%, -50%)' }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.96)' }], { duration: 220, easing: EASE });
    scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
    a.onfinish = () => { card.remove(); scrim.remove(); };
  };
  return { body: card.querySelector('.luck-body'), foot: card.querySelector('.side-foot'), close };
}

// ---- 慢慢影城 ----
const FILMS = [
  { name: '月光下的魚市場', kind: '動畫', line: '一隻流浪貓在漁港長大的故事。', scenes: ['🌙', '🐟', '🐈', '🚢', '🌅'] },
  { name: '颱風天的便當店', kind: '溫馨喜劇', line: '停電的夜晚，整條街的人擠在一家便當店。', scenes: ['🌀', '🍱', '🕯️', '😂', '🌈'] },
  { name: '外雙溪的夏天', kind: '青春', line: '大學最後一個暑假，一群人騎車上陽明山。', scenes: ['🛵', '⛰️', '🎆', '🌻', '📸'] },
  { name: '貓咪太空站', kind: '科幻冒險', line: '太空站上唯一的乘客，是一隻橘貓。', scenes: ['🚀', '🛰️', '🐈', '🪐', '🌍'] },
  { name: '阿嬤的菜園', kind: '紀錄片', line: '九十歲的阿嬤每天四點起床澆菜。', scenes: ['🌄', '🥬', '🍅', '👵', '🍲'] },
];
const TICKET = 12; // two tickets and a popcorn
export function createCinema({ save, clock, needs, thoughts, affinity }) {
  const C = () => { if (!save.data.cinema) save.update({ cinema: { day: 0, seen: 0 } }); return save.data.cinema; };
  return {
    open() {
      const c = C();
      const { body, foot, close } = modal('🎬 慢慢影城');
      if (c.day === clock.day) {
        body.innerHTML = '<p class="mg-note">今天已經和拉拉看過電影了，明天再來吧。</p>';
        foot.innerHTML = '<button class="chip" data-x>好</button>';
        foot.querySelector('[data-x]').onclick = close;
        return;
      }
      const film = FILMS[(clock.day + (c.seen || 0)) % FILMS.length];
      const shows = [film, FILMS[(clock.day + (c.seen || 0) + 2) % FILMS.length]];
      body.innerHTML = `<p class="mg-note">和拉拉一起看一場電影：兩張票加一桶爆米花 ${TICKET} 條。看完精神、心情都會回來，拉拉的好感度也會上升（一天一次）。</p>`
        + shows.map((f, i) => `<button class="chip side-job" data-i="${i}" ${save.data.fish >= TICKET ? '' : 'disabled'}><span class="ic">🎞️</span><span class="t"><b>${f.name}</b><small>${f.kind}・${f.line}</small></span><span class="pay">🐟 ${TICKET}<small>兩人</small></span></button>`).join('');
      foot.innerHTML = '<button class="chip" data-x>不看了</button>';
      foot.querySelector('[data-x]').onclick = close;
      body.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => watch(shows[Number(b.dataset.i)]); });
      function watch(f) {
        if (save.data.fish < TICKET) return;
        save.addFish(-TICKET);
        body.innerHTML = `<div class="film"><div class="film-screen"><span></span></div><div class="film-seats">🍿 🐈‍⬛ 👩</div></div><p class="side-line"></p><div class="side-bar"><i></i></div>`;
        foot.innerHTML = '';
        const scr = body.querySelector('.film-screen span');
        const line = body.querySelector('.side-line');
        const fill = body.querySelector('.side-bar i');
        const LINES = ['燈暗了，拉拉把爆米花放中間。', '開場了。', '拉拉偷偷拿了好幾顆爆米花。', '這段好好笑！', '拉拉看到哭了，小咪把頭靠過去。', '片尾曲，兩個都坐著沒動。'];
        const T = 15000;
        const t0 = performance.now();
        let k0 = -1;
        const tick = () => {
          const k = Math.min(1, (performance.now() - t0) / T);
          fill.style.width = `${k * 100}%`;
          const si = Math.min(f.scenes.length - 1, Math.floor(k * f.scenes.length));
          if (si !== k0) { k0 = si; scr.textContent = f.scenes[si]; scr.animate([{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: EASE }); }
          line.textContent = LINES[Math.min(LINES.length - 1, Math.floor(k * LINES.length))];
          if (k < 1) requestAnimationFrame(tick); else done();
        };
        requestAnimationFrame(tick);
        function done() {
          c.day = clock.day;
          c.seen = (c.seen || 0) + 1;
          save.data.clock.min += 120; // two hours at the cinema
          needs.bump('energy', 25);
          needs.bump('fun', 30);
          save.update({ cinema: c, clock: save.data.clock });
          const hearts = affinity?.add('lala', 6, '一起看電影');
          foot.innerHTML = `<p class="pay">《${f.name}》看完了。精神 +25、心情 +30${hearts ? `・拉拉好感度 +6` : ''}</p><button class="chip buy" data-x>回家</button>`;
          foot.querySelector('[data-x]').onclick = () => { close(); thoughts.say(`拉拉：「${pick(['下次還要一起來！', '我都哭了，你不准笑。', '爆米花我吃比較多，對不起。'])}」`); };
          save.flush();
        }
      }
    },
  };
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---- 扭蛋區 ----
const GACHA_COST = 10;
const GACHA_PER_DAY = 3;
export function createGachaCounter({ save, clock, thoughts }) {
  const G = () => { if (!save.data.gacha) save.update({ gacha: { day: 0, n: 0, got: {} } }); return save.data.gacha; };
  const left = () => GACHA_PER_DAY - (G().day === clock.day ? G().n : 0);
  function roll() {
    const r = Math.random();
    const tier = r < 0.05 ? 3 : r < 0.3 ? 2 : 1; // 5% rare, 25% uncommon, 70% common
    const pool = GACHA.filter((x) => x[3] === tier);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return {
    open() {
      const { body, foot, close } = modal('🎰 扭蛋區');
      const draw = () => {
        const g = G();
        const have = Object.keys(g.got || {}).length;
        body.innerHTML = `<p class="mg-note">一次 ${GACHA_COST} 條，一天 ${GACHA_PER_DAY} 次（今天還剩 ${Math.max(0, left())} 次）・收集 ${have}/${GACHA.length}・抽到的公仔放進倉庫，可以擺在家裡</p>
          <div class="gacha-shelf">${GACHA.map(([id, , emo, r]) => `<span class="${g.got?.[id] ? 'got' : ''} r${r}" title="">${g.got?.[id] ? emo : '？'}</span>`).join('')}</div>
          <div class="gacha-stage"><span class="capsule"></span></div>`;
        foot.innerHTML = `<button class="chip" data-x>離開</button><button class="chip buy" data-go ${left() > 0 && save.data.fish >= GACHA_COST ? '' : 'disabled'}>轉一次（${GACHA_COST} 條）</button>`;
        foot.querySelector('[data-x]').onclick = close;
        foot.querySelector('[data-go]').onclick = spin;
      };
      function spin() {
        if (left() <= 0 || save.data.fish < GACHA_COST) return;
        const g = G();
        if (g.day !== clock.day) { g.day = clock.day; g.n = 0; }
        g.n++;
        save.addFish(-GACHA_COST);
        const [id, name, emo, rarity] = roll();
        const isNew = !g.got[id];
        g.got[id] = (g.got[id] || 0) + 1;
        save.data.storage[id] = (save.data.storage[id] || 0) + 1;
        freeFurniture(id); // 對帳: a capsule costs the same whatever comes out
        save.update({ gacha: g, storage: save.data.storage });
        save.flush();
        foot.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        const cap = body.querySelector('.capsule');
        play('gacha'); // the handle's ratchet, the capsule dropping, the pop (James 2026-12-05)
        cap.style.background = ['', '#9cc3de', '#e7b7c0', '#f2c94c'][rarity];
        // the capsule wobbles, drops, pops open
        const a = cap.animate([
          { transform: 'translateY(-60px) rotate(0)', opacity: 0 },
          { transform: 'translateY(0) rotate(-12deg)', opacity: 1, offset: 0.35 },
          { transform: 'translateY(0) rotate(12deg)', offset: 0.55 },
          { transform: 'translateY(0) rotate(-8deg)', offset: 0.7 },
          { transform: 'translateY(0) rotate(0) scale(1.15)', offset: 0.9 },
          { transform: 'translateY(0) scale(0)', opacity: 0 },
        ], { duration: 1400, easing: 'ease-in-out', fill: 'forwards' });
        a.onfinish = () => {
          const stage = body.querySelector('.gacha-stage');
          stage.innerHTML = `<span class="prize r${rarity}">${emo}</span><b>${name}</b><small>${'★'.repeat(rarity)}${isNew ? '・新的！' : '・重複了（放倉庫，賣回 5 條）'}</small>`;
          stage.querySelector('.prize').animate([{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1 }, { transform: 'scale(1)' }], { duration: 520, easing: EASE });
          if (rarity === 3) thoughts.say(`抽到稀有的${name}了！！`);
          foot.innerHTML = `<button class="chip" data-x>離開</button><button class="chip buy" data-again ${left() > 0 && save.data.fish >= GACHA_COST ? '' : 'disabled'}>再轉一次</button>`;
          foot.querySelector('[data-x]').onclick = close;
          foot.querySelector('[data-again]').onclick = () => { draw(); spin(); };
        };
      }
      draw();
    },
  };
}
