import { buffOn } from './buffs.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG, DISHES } from './furniture.js';

// 好感度 (James 2026-12-04, picked "每人 10 顆心＋分段獎勵"): 拉拉 and 高市長 each have ten hearts.
//
// How it grows (at most DAILY points a person a day, so it's a slow, steady thing):
//   拉拉    caring for her (the existing 親密度 care actions count one for one), a film together
//           at 慢慢影城 (+6), a gift (+5 if she likes it, +2 otherwise), a chat (+2)
//   高市長  handing him recyclables for his draw (+2), a gift, a chat
// One gift and one chat per person per day.
//
// What each heart brings (a letter in the mailbox, the gift attached):
//   拉拉    food and treats; ♥3 a handwritten letter; ♥5 unlocks 撒嬌 (once a day: 心情 and 精神
//           back); ♥7 拉拉的合照相框 for the house; ♥10 a 便當 from her every morning
//   高市長  building materials; ♥3 a letter; ♥5 unlocks 市長散步 (once a day: 心情 and a seed
//           packet); ♥7 市長感謝狀 for the wall; ♥10 three 木板 every morning
// Level-ups also say so on screen. The menu tile 💕 好感度 shows the hearts and what's next.

// points for heart 1…10. Widened (James 2026-12-05): ♥10 at 2000, the gaps growing heart by heart.
// James 2026-12-06「減少家人1-3階親密度的花費」「減少3-4成」: ♥1–♥3 about 35% fewer points (40/110/210 →
// 26/70/135); from ♥4 on as before. Someone already between the new and the old line gets that heart
// (and its letter) the next time their 好感度 goes up.
export const HEARTS = [26, 70, 135, 340, 500, 700, 940, 1220, 1580, 2000];
const OLD_HEARTS = [8, 20, 36, 56, 80, 108, 140, 176, 216, 260];
// a save from before: the same hearts, the same way along to the next one (no gifts sent again)
function widen(p) {
  const h = OLD_HEARTS.filter((x) => p >= x).length;
  if (h >= 10) return HEARTS[9] + (p - OLD_HEARTS[9]);
  const lo0 = h ? OLD_HEARTS[h - 1] : 0;
  const lo = h ? HEARTS[h - 1] : 0;
  return Math.round(lo + ((p - lo0) / (OLD_HEARTS[h] - lo0)) * (HEARTS[h] - lo));
}
const DAILY = 20;

const M = (c) => toon(c);
function add(g, geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }
Object.assign(CATALOG, {
  lalaPhoto: {
    name: '拉拉的合照相框', price: 0, sold: [], cat: 'small', small: true, points: 10, w: 0.9, d: 0.5, desc: '好感度 ♥7・拉拉送的：去看電影那天拍的合照，小咪被抱著一臉不情願。',
    build(g) {
      const f = add(g, new THREE.BoxGeometry(0.9, 1.1, 0.1), M('#c79a68'), 0, 0.6, 0);
      f.rotation.x = -0.15;
      const p = add(g, new THREE.BoxGeometry(0.72, 0.9, 0.02), M('#f4e1c8'), 0, 0.6, 0.06);
      p.rotation.x = -0.15;
      add(g, new THREE.SphereGeometry(0.14, 10, 8), M('#2f3036'), -0.12, 0.5, 0.1);
      add(g, new THREE.SphereGeometry(0.16, 10, 8), M('#f1d3b8'), 0.14, 0.72, 0.08);
    },
    solids: [],
  },
  gaoCert: {
    name: '市長感謝狀', price: 0, sold: [], cat: 'wall', wall: true, wallY: 4.4, points: 10, w: 1.6, d: 0.2, desc: '好感度 ♥7・高市長頒發：「感謝林慢慢同學熱心參與資源回收」。',
    build(g) {
      add(g, new THREE.BoxGeometry(1.6, 1.2, 0.1), M('#8a5a2e'), 0, 0, 0);
      add(g, new THREE.BoxGeometry(1.4, 1.0, 0.04), M('#fbf4e2'), 0, 0, 0.06);
      add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.04, 14).rotateX(Math.PI / 2), M('#d8433a'), 0.45, -0.3, 0.09);
    },
    solids: [],
  },
});

const LIKES = {
  lala: ['珍珠奶茶', '草莓', '西瓜', '雞排', '鍋貼', '便當', ...Object.values(DISHES || {}).map((d) => d.name)],
  gao: ['綠茶', '地瓜', '玉米', '高麗菜', '飯糰', '紙箱', '瓶蓋', '自助餐便當'],
};
const NOT_GIFTS = /種子$|^肥料$/;
const mat = (key, n) => ({ kind: 'mat', key, n });
const item = (key, n) => ({ kind: 'item', key, n });
const furn = (key) => ({ kind: 'furniture', key, n: 1 });
export const PEOPLE = {
  lala: {
    name: '拉拉', icon: '👩',
    rewards: [
      [item('肉泥', 2)], [item('珍珠奶茶', 2)], [item('草莓種子', 3), item('肉泥', 2)], [item('罐罐', 3)], [item('便當', 2)],
      [furn('candle')], [furn('lalaPhoto')], [furn('lavender'), item('肉泥', 3)], [furn('diffuser'), item('罐罐', 3)], [item('便當', 2), item('珍珠奶茶', 2)],
    ],
    letters: [
      '小咪，今天回家看到你在門口等，好開心。', '你最近好像比較黏我了，是錯覺嗎？', '寫信給貓好像有點奇怪，但我想說：謝謝你每天陪我。草莓種子給你，我們一起種。',
      '昨天你睡在我腳邊，我一動都不敢動。', '你會撒嬌了耶！以後累了就來找我。', '房間點個香香的蠟燭，我們一起放空。', '那天看電影拍的照片洗出來了，你的表情超好笑，放家裡吧。',
      '最近工作比較累，但回家看到你就好了。', '你是我最重要的家人。', '從今天開始，每天早上都幫你準備便當（你吃一半我吃一半）。',
    ],
    perk5: { label: '撒嬌', desc: '心情 +20、精神 +10', line: ['拉拉摸摸頭：「好啦好啦，最可愛了。」', '拉拉把小咪抱起來轉一圈。', '拉拉：「今天也辛苦了。」'] },
    perk10: { desc: '每天早上拉拉準備一個便當', gift: [item('便當', 1)], line: '拉拉留了一個便當在桌上：「記得吃喔！」' },
  },
  gao: {
    name: '高市長', icon: '🧑‍💼',
    rewards: [
      [mat('wood', 5)], [mat('brick', 10)], [mat('cement', 5)], [mat('glass', 3)], [mat('paint', 2)],
      [mat('wood', 15)], [furn('gaoCert')], [mat('brick', 20)], [mat('glass', 6), mat('paint', 4)], [mat('wood', 10), mat('cement', 10)],
    ],
    letters: [
      '林慢慢同學：回收做得很好，市府感謝你。（附上一點木板）', '最近巷口很乾淨，是你撿的吧？', '高某人親筆。你是本市最認真的居民（之一）。水泥拿去蓋房子。',
      '玻璃是回收的，但很亮，裝窗戶剛好。', '週末有空跟我去散步吧，我知道哪裡有好東西。', '聽說你在蓋房子，市長私人贊助一批木板。', '頒發感謝狀一張，請掛在家裡最顯眼的地方。',
      '磚塊管夠，蓋大一點沒關係。', '本市有你真好。', '以後每天早上，市長的回收車會順便幫你送木板。',
    ],
    perk5: { label: '市長散步', desc: '心情 +15、撿到一包種子', line: ['高市長：「這條小路，觀光客都不知道。」', '高市長邊走邊撿瓶蓋。', '高市長：「當市長最好的地方，是可以散步不用理由。」'] },
    perk10: { desc: '每天早上 3 塊木板', gift: [mat('wood', 3)], line: '市長的回收車經過，放下三塊木板。' },
  },
};
const SEEDS = ['小白菜種子', '青蔥種子', '番茄種子', '萬壽菊種子', '九層塔種子'];
export const heartsOf = (p) => HEARTS.filter((h) => p >= h).length;
const describeGift = (g) => (g.kind === 'mat' ? `${{ wood: '木板', brick: '磚塊', cement: '水泥', glass: '玻璃', paint: '油漆' }[g.key]} ×${g.n}` : g.kind === 'furniture' ? CATALOG[g.key]?.name : `${g.key} ×${g.n}`);

export function createAffinity({ save, clock, needs, thoughts, mail, give }) {
  const A = () => {
    if (!save.data.affinity) save.update({ affinity: { lala: { p: 0, day: 0, today: 0, gift: 0, chat: 0, perk: 0 }, gao: { p: 0, day: 0, today: 0, gift: 0, chat: 0, perk: 0 }, love: needs.state.love || 0, perkDay: 0 } });
    const a = save.data.affinity;
    if (!a.v2) { for (const k of ['lala', 'gao']) if (a[k]) a[k].p = widen(a[k].p || 0); a.v2 = true; save.update({ affinity: a }); }
    return a;
  };
  let box = null;
  let giftFor = null;
  const P = (who) => {
    const s = A()[who];
    if (s.day !== clock.day) { s.day = clock.day; s.today = 0; }
    return s;
  };
  function persist() { save.update({ affinity: A() }); save.flush(); if (box?.classList.contains('show')) render(box); }

  // returns the points actually added (the daily cap may cut it)
  // free: outside the daily cap (a wish come true, James 2026-12-05)
  function add(who, n, why = '', free = false) {
    const s = P(who);
    if (!free) n = Math.ceil(n * gainMult(who)); // 肚子餓 (James 2026-12-05): hungry, it counts for less
    const room = free ? n : Math.max(0, DAILY - s.today);
    const got = Math.min(n, room);
    if (!got) { if (why) thoughts.say(`${PEOPLE[who].name}今天已經很開心了，明天再說。`); return 0; }
    const before = heartsOf(s.p);
    s.p += got;
    if (!free) s.today += got;
    // 籤：家和 (James 2026-12-06, temple.js): half as much again, outside the daily cap
    let extra = 0;
    if (!free && buffOn('luckHeart')) { extra = Math.ceil(got / 2); s.p += extra; }
    const after = heartsOf(s.p);
    for (let lv = before + 1; lv <= after; lv++) levelUp(who, lv);
    persist();
    onChange?.(who, got + extra);
    return got + extra;
  }
  // (James 2026-12-06, the cheaper ♥1–♥3 above) once per save: a heart the new lines already give
  // but the old ones didn't gets its letter now (only those: a letter already sent isn't sent again)
  const V3_OLD = [40, 110, 210, 340, 500, 700, 940, 1220, 1580, 2000];
  setTimeout(() => {
    const a = A();
    if (a.v3) return;
    for (const who of ['lala', 'gao']) {
      const p = a[who]?.p || 0;
      const was = V3_OLD.filter((h) => p >= h).length;
      for (let lv = was + 1; lv <= heartsOf(p); lv++) levelUp(who, lv);
    }
    a.v3 = true;
    persist();
  }, 0);
  function levelUp(who, lv) {
    const per = PEOPLE[who];
    const gifts = per.rewards[lv - 1] || [];
    mail.post({ id: `aff-${who}-${lv}`, title: `${per.name}的信（好感度 ♥${lv}）`, from: per.name, date: `第 ${clock.day} 天`, body: per.letters[lv - 1] + (lv === 5 ? `\n\n（解鎖：${per.perk5.label}）` : lv === 10 ? `\n\n（解鎖：${per.perk10.desc}）` : ''), gifts });
    thoughts.say(`${per.name}的好感度 ♥${lv}！信箱裡有一封信${gifts.length ? '和禮物' : ''}。`);
  }

  // 拉拉's existing 親密度 care actions count toward her hearts; daily perks at ♥10
  function tick() {
    const a = A();
    const love = needs.state.love || 0;
    if (love > a.love) { const d = love - a.love; a.love = love; add('lala', d); } else a.love = love;
    if (a.perkDay !== clock.day && clock.dayMin >= 7 * 60) {
      a.perkDay = clock.day;
      for (const who of ['lala', 'gao']) {
        if (heartsOf(a[who].p) >= 10) { for (const g of PEOPLE[who].perk10.gift) give(g); thoughts.say(PEOPLE[who].perk10.line); }
      }
      persist();
    }
  }
  setInterval(tick, 3000);

  function chat(who) {
    const s = P(who);
    if (s.chat === clock.day) return;
    s.chat = clock.day;
    const lines = who === 'lala' ? ['拉拉：「今天在學校怎樣？」', '拉拉：「晚餐想吃什麼？」', '拉拉：「你的毛好軟。」'] : ['高市長：「最近回收量上升了，好事。」', '高市長：「市長也是會累的。」', '高市長：「要不要喝茶？」'];
    thoughts.say(lines[Math.floor(Math.random() * lines.length)]);
    add(who, 2);
  }
  function perk(who) {
    const s = P(who);
    if (heartsOf(s.p) < 5 || s.perk === clock.day) return;
    s.perk = clock.day;
    const per = PEOPLE[who].perk5;
    if (who === 'lala') { needs.bump('fun', 20); needs.bump('energy', 10); } else { needs.bump('fun', 15); give(item(SEEDS[Math.floor(Math.random() * SEEDS.length)], 1)); }
    thoughts.say(per.line[Math.floor(Math.random() * per.line.length)]);
    persist();
  }
  function gift(who, name) {
    const s = P(who);
    const bag = save.data.bag;
    if (s.gift === clock.day || !(bag[name] > 0)) return;
    bag[name] -= 1;
    if (bag[name] <= 0) delete bag[name];
    save.update({ bag });
    s.gift = clock.day;
    const liked = LIKES[who].includes(name);
    giftFor = null;
    thoughts.say(liked ? `${PEOPLE[who].name}：「是${name}！你怎麼知道我喜歡？」` : `${PEOPLE[who].name}：「謝謝你的${name}。」`);
    if (!add(who, liked ? 5 : 2)) onChange?.(who, 1); // (a present is a present, the day's points full or not)
  }

  function render(el) {
    box = el;
    const a = A();
    el.innerHTML = '<p class="side-head"><b>好感度</b><small>聊天、送禮、一起看電影、照顧拉拉都會增加；每人每天最多 +20。每升一顆心，對方會寄信和禮物來。</small></p>';
    for (const who of ['lala', 'gao']) {
      const s = P(who);
      const per = PEOPLE[who];
      const h = heartsOf(s.p);
      const lo = h ? HEARTS[h - 1] : 0;
      const hi = HEARTS[h];
      const next = h < 10 ? per.rewards[h].map(describeGift).join('、') : '';
      const card = document.createElement('div');
      card.className = 'aff-card';
      card.innerHTML = `<div class="aff-top"><span class="aff-ic">${per.icon}</span><b>${per.name}</b><span class="aff-hearts">${'♥'.repeat(h)}<i>${'♡'.repeat(10 - h)}</i></span></div>
        <div class="aff-bar"><i style="width:${h < 10 ? Math.round(((s.p - lo) / (hi - lo)) * 100) : 100}%"></i></div>
        <small class="aff-next">${h < 10 ? `下一顆心 ${s.p}/${hi}・禮物：${next}${h + 1 === 5 ? `・解鎖「${per.perk5.label}」` : h + 1 === 10 ? `・解鎖每天的小福利` : ''}` : `♥ 滿了！${per.perk10.desc}`}・今天 +${s.today}/${DAILY}</small>
        ${wishText(who) ? `<small class="aff-wish">🌟 ${wishText(who)}</small>` : ''}
        <div class="aff-btns"></div><div class="aff-gift"></div>`;
      const btns = card.querySelector('.aff-btns');
      const b = (label, on, fn) => { const x = document.createElement('button'); x.className = 'chip'; x.textContent = label; x.disabled = !on; x.onclick = fn; btns.appendChild(x); };
      b(s.chat === clock.day ? '聊過了' : '💬 聊聊天', s.chat !== clock.day, () => chat(who));
      b(s.gift === clock.day ? '送過禮了' : '🎁 送禮', s.gift !== clock.day, () => { giftFor = giftFor === who ? null : who; render(el); });
      if (h >= 5) b(s.perk === clock.day ? `${per.perk5.label}（明天再來）` : `✨ ${per.perk5.label}`, s.perk !== clock.day, () => perk(who));
      if (giftFor === who) {
        const g = card.querySelector('.aff-gift');
        const items = Object.entries(save.data.bag).filter(([n, c]) => c > 0 && !NOT_GIFTS.test(n));
        g.innerHTML = items.length ? `<small>送一樣背包裡的東西（❤ 是${per.name}喜歡的）</small>` : `<small>背包裡沒有可以送的東西。</small>`;
        for (const [n] of items.sort(([x], [y]) => LIKES[who].includes(y) - LIKES[who].includes(x))) {
          const x = document.createElement('button');
          x.className = 'chip aff-item';
          x.textContent = `${LIKES[who].includes(n) ? '❤ ' : ''}${n}`;
          x.onclick = () => gift(who, n);
          g.appendChild(x);
        }
      }
      el.appendChild(card);
    }
  }

  // the same things from the little menu that opens when the cat walks up to 拉拉 / 高市長
  function familyOptions(who, openGift) {
    const s = P(who);
    const per = PEOPLE[who];
    const o = [{ label: s.chat === clock.day ? '💬 今天聊過了' : '💬 聊聊天（好感度）', disabled: s.chat === clock.day, run: () => chat(who) }];
    if (s.gift !== clock.day) o.push({ label: '🎁 送禮物', run: () => { giftFor = who; openGift(); } });
    if (heartsOf(s.p) >= 5 && s.perk !== clock.day) o.push({ label: `✨ ${per.perk5.label}`, run: () => perk(who) });
    return o;
  }

  let gainMult = () => 1;
  // 肚子餓 (James 2026-12-05): a little off, never below the heart they're at
  function lose(who, n) { const s = P(who); const h = heartsOf(s.p); s.p = Math.max(h ? HEARTS[h - 1] : 0, s.p - n); persist(); onChange?.(who, -n); }
  // somebody's 好感度 went up (n > 0; a present counts even when the day's points are full) or down:
  // main.js shows it on that person's face (James 2026-12-05 建模)
  let onChange = null;
  let wishText = () => ''; // 心願 (James 2026-12-05, wishes.js)
  return { setGainMult: (f) => { gainMult = f; }, setOnChange: (f) => { onChange = f; }, lose, setWishText: (f) => { wishText = f; }, render, add, familyOptions, heartsOf: (who) => heartsOf(A()[who].p), get state() { return A(); } };
}
