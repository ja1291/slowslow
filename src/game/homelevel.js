// 家的等級 (James 2026-12-05, "可以 上面的都不錯／舒適度夠高後的好感增加可以改為2-5隨機"): the family
// house's 舒適度 turned into a level you can see, each one unlocking something that isn't 小魚乾.
// The level follows the comfort of the family house's main room (read whenever the cat is in it, so
// dirty dishes, hungry or unwashed family pull it down again). The 匾額 and the 圖鑑 badges keep the
// best level ever reached.
//
//   Lv1 小窩       0
//   Lv2 溫馨小窩   30   sleeping at home restores 精神 10% faster
//   Lv3 舒服的家   70   every morning 心情 +5; 拉拉／高市長 好感 +2～5 each a day
//   Lv4 慢慢之家  120   sleep +20%; they cook at ♥3 (not ♥4) and more often; say yes to the dishes
//                       more (拉拉 1/8, 高市長 60%); 窩在一起看電視; street cats drop by; 高級家具 (≥400 條)
//   Lv5 幸福小屋  180   心情 +10 a morning; a neighbour visits with a gift; new wishes; 頂級家具 (≥700 條)
//   Lv6 理想之家  260   sleep +30%; 心情 +15 a morning
import { EASE } from './ui.js';
import { LALA_FOOD, CATALOG } from './furniture.js';
import { STRAYS } from './explore.js';

export const HOME_LEVELS = [
  { need: 0, name: '小窩', perks: ['剛開始的家'] },
  { need: 30, name: '溫馨小窩', perks: ['在家睡覺精神恢復快 15%'] },
  { need: 70, name: '舒服的家', perks: ['每天早上心情 +5', '拉拉、高市長每天好感 +3～5'] },
  { need: 120, name: '慢慢之家', perks: ['在家睡覺精神恢復快 25%', '每天好感 +4～6', '家人 ♥3 就會下廚、更常煮', '請家人洗碗比較容易答應', '可以窩在一起看電視', '街貓常來家裡串門（好感 +1）', '高級家具（400 條以上）開賣'] },
  { need: 180, name: '幸福小屋', perks: ['每天早上心情 +10', '每天好感 +5～8', '鄰居常來拜訪送三份禮', '家人有新的心願', '頂級家具（700 條以上）開賣'] },
  { need: 260, name: '理想之家', perks: ['在家睡覺精神恢復快 40%', '每天早上心情 +15', '每天好感 +6～10'] },
];
const levelOf = (c) => HOME_LEVELS.reduce((lv, L, i) => (c >= L.need ? i + 1 : lv), 1);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// which furniture waits for the level (functional kitchen and bath pieces never do)
export function levelReq(id) {
  const it = CATALOG[id];
  if (!it || (it.sold || []).some((s) => s === 'kitchen' || s === 'bath')) return 1;
  return it.price >= 700 ? 5 : it.price >= 400 ? 4 : 1;
}

export function createHomeLevel({ save, clock, home, realty, needs, affinity, thoughts, phone, bubbles, lala, gao, game, isHome }) {
  const S = () => {
    if (!save.data.homeLevel) save.update({ homeLevel: { c: 0, best: 1, day: 0, cat: 0, visit: 0 } });
    return save.data.homeLevel;
  };
  const persist = () => save.update({ homeLevel: S() });
  const inMain = () => isHome() && (realty?.active || 'home') === (realty?.family || 'home');
  const level = () => levelOf(S().c);

  function read() {
    if (!inMain()) return;
    const s = S();
    const c = Math.round(home.comfort());
    if (c === s.c) return;
    s.c = c;
    const lv = levelOf(c);
    if (lv > s.best) {
      s.best = lv;
      const L = HOME_LEVELS[lv - 1];
      thoughts.say(`家的等級升到 Lv${lv}「${L.name}」！${L.perks.join('、')}。`);
      setTimeout(() => phone.receive('lala', pick([`我們家變成「${L.name}」了耶🏠 門口要掛新的匾額！`, `家越來越像家了～「${L.name}」🥹`])), 1500);
    }
    persist();
  }
  setInterval(read, 3000);

  clock.onHour(() => {
    const s = S();
    const lv = level();
    const h = clock.hour;
    // mornings: the mood of a nice home, and the family's fondness for it
    if (h === 7 && s.day !== clock.day) {
      s.day = clock.day;
      const mood = lv >= 6 ? 15 : lv >= 5 ? 10 : lv >= 3 ? 5 : 0;
      if (mood) needs.bump('fun', mood);
      if (lv >= 3) {
        // (James 2026-12-06「舒適度的獎勵也要增加」, with 家電保養: more the higher the level)
        const [lo, hi] = lv >= 6 ? [6, 10] : lv >= 5 ? [5, 8] : lv >= 4 ? [4, 6] : [3, 5];
        const got = ['lala', 'gao'].map((w) => { const n = lo + Math.floor(Math.random() * (hi - lo + 1)); affinity.add(w, n, '', true); return n; });
        thoughts.say(`住在「${HOME_LEVELS[lv - 1].name}」，早上起來心情好${mood ? `（心情 +${mood}）` : ''}。拉拉好感 +${got[0]}、高市長好感 +${got[1]}。`);
      }
      persist();
    }
    // Lv4: a street cat drops by in the afternoon
    if (lv >= 4 && h === 15 && s.cat !== clock.day && isHome() && Math.random() < 0.6) {
      s.cat = clock.day;
      persist();
      // (a friend of 小咪's when there is one: its bond +1, James 2026-12-06)
      const ex = save.data.explore || {};
      const friends = STRAYS.filter((d) => ex.cats?.[d.id]?.friend);
      const c = pick(friends.length ? friends : STRAYS);
      const fs = ex.cats?.[c.id];
      if (fs?.friend) { fs.bond = (fs.bond || 0) + 1; save.update({ explore: ex }); }
      needs.bump('fun', 8);
      save.addItem(pick(['瓶蓋', '羽毛', '小石頭']), 1);
      thoughts.say(`街貓「${c.name}」從門口探頭進來串門，在家裡繞了一圈，留下一個小禮物（放進背包了）。心情 +8${fs?.friend ? '，牠的好感 +1' : ''}。`);
    }
    // Lv5: a neighbour comes round with something
    if (lv >= 5 && h === 17 && s.visit !== clock.day && isHome() && Math.random() < 0.5) {
      s.visit = clock.day;
      persist();
      const foods = Object.values(LALA_FOOD).filter((f) => f.price > 0 && !f.home);
      const f = pick(foods);
      save.addItem(f.name, 3);
      thoughts.say(`隔壁的阿姨來按門鈴：「你們家布置得好漂亮！」送了三份${f.name}（放進背包了）。`);
    }
  });

  // 窩在一起看電視 (Lv4)
  function tvOption(who) {
    const p = who === 'lala' ? lala : gao;
    if (level() < 4 || p.asleep || p.away || p.activity !== 'tv') return [];
    return [{ label: '🛋️ 窩在一起看電視', run: () => {
      const x = p.item.x + 1.2;
      const z = p.item.z + 0.6;
      bubbles.show(p.item, who === 'lala' ? pick(['來，靠過來～', '這集超好看！', '小咪也要看喔？']) : pick(['新聞看完換你選台。', '坐好，市長講解國際局勢。']), 5.2, 3);
      game.rest({ x, y: 0, z, action: 'loaf', mood: 'smile', line: who === 'lala' ? '窩在拉拉旁邊看電視，暖呼呼的。' : '靠著高市長看新聞，聽不懂但很安心。', kind: 'play' });
      affinity.add(who, 1);
    } }];
  }

  function open() {
    const s = S();
    const lv = level();
    const L = HOME_LEVELS[lv - 1];
    const next = HOME_LEVELS[lv];
    const pct = next ? Math.min(100, Math.round(((s.c - L.need) / (next.need - L.need)) * 100)) : 100;
    const scrim = document.createElement('div');
    scrim.className = 'ui-scrim side-scrim';
    const card = document.createElement('section');
    card.className = 'side-run guide-card homelv-card';
    card.innerHTML = `<header><b>🏠 家的等級</b><small>舒適度越高，家越好住</small></header>
      <div class="homelv-plaque"><span>${HOME_LEVELS[s.best - 1].name}</span></div>
      <p class="guide-lead">現在 Lv${lv}「${L.name}」・舒適度 ${s.c}${next ? `・到 ${next.need} 升 Lv${lv + 1}` : '・已經是最高級'}</p>
      <div class="homelv-bar"><i style="width:${pct}%"></i></div>
      <ul class="homelv-list">${HOME_LEVELS.map((x, i) => `<li class="${i + 1 <= lv ? 'on' : ''}"><b>Lv${i + 1} ${x.name}</b><small>舒適度 ${x.need}</small><span>${x.perks.join('・')}</span></li>`).join('')}</ul>
      <p class="guide-lead">等級看主屋的舒適度（在家裡時更新）。堆了髒碗、家人肚子餓或沒洗澡，舒適度會降，等級也會跟著掉；匾額和成就留著最高的。</p>
      <div class="side-foot"><span></span><button class="chip buy" data-x>知道了</button></div>`;
    document.body.append(scrim, card);
    const close = () => {
      const a = card.animate([{ opacity: 1, transform: 'translate(-50%, -50%)' }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.96)' }], { duration: 220, easing: EASE });
      scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
      a.onfinish = () => { card.remove(); scrim.remove(); };
    };
    scrim.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); close(); });
    card.addEventListener('pointerdown', (e) => e.stopPropagation());
    card.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(0.94)' }, { opacity: 1, transform: 'translate(-50%, -50%)' }], { duration: 380, easing: EASE });
    card.querySelector('[data-x]').onclick = close;
  }

  return {
    level, read, open, tvOption,
    get best() { return S().best; },
    get comfort() { return S().c; },
    name: () => HOME_LEVELS[level() - 1].name,
    next: () => HOME_LEVELS[level()] || null,
    sleepMult: () => { const lv = level(); return lv >= 6 ? 1.4 : lv >= 4 ? 1.25 : lv >= 2 ? 1.15 : 1; },
    cookHearts: () => (level() >= 4 ? 3 : 4),
    cookChance: () => (level() >= 4 ? 0.05 : 0.03),
    askYes: (who) => (level() >= 4 ? { lala: 1 / 8, gao: 0.6 }[who] : null),
  };
}
