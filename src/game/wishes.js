// 拉拉、高市長的心願 (James 2026-12-05): every two or three days each of them says they'd like
// something — a snack, a piece of furniture for the house, or somewhere to go. Making it come true
// within three days gives +10 好感度 (outside the daily cap). Letting it pass costs nothing.
//
//   想吃／喝  → bring it in the backpack, then 「🌟 完成心願」 in their little menu
//   想要家具  → buy it and put it out at home (checked by itself)
//   想看電影  → watch a film with 拉拉 at 慢慢影城 (checked by itself)
//   想去哪裡  → 「🌟 好啊，去吧！」 in their menu: they set off (now, or the next morning)
//
// 三合院擴建 (James 2026-12-06 三合院擴建): while the crew enlarges the house nobody is home and a wish
// cannot be met (no furniture can be put out, nothing can be handed over). hold(days) gives every
// open wish the days of the work back, no wish runs out while they are away for the work, and when
// they are home again floor() makes sure each still has one whole day. A wish for a place they
// then go to because of the work comes true by itself: grant(who).
import { CATALOG, LALA_FOOD, SHOPS, CROPS } from './furniture.js';
import { PLACES } from './trips.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const REWARD = 10;
const WISHES = {
  lala: [
    { kind: 'item', key: '珍珠奶茶', say: '好想喝珍珠奶茶喔……全糖去冰🧋' },
    { kind: 'item', key: '雞排', say: '突然好想吃雞排，要切要辣的那種🐔' },
    { kind: 'item', key: '草莓', say: '草莓季到了欸～想吃草莓🍓' },
    { kind: 'item', key: '鍋貼', say: '晚餐想吃鍋貼……有人要幫我買嗎👀' },
    { kind: 'furniture', key: 'candle', say: '家裡如果有香氛蠟燭，晚上一定很放鬆🕯️' },
    { kind: 'furniture', key: 'diffuser', say: '想在家裡放一瓶擴香，大遠百美妝香氛那邊有賣～' },
    { kind: 'furniture', key: 'robotVac', say: '小咪的毛好多……好想要一台掃地機器人🥲' },
    { kind: 'furniture', key: 'bigTv', say: '要是有大電視，追劇一定超爽📺' },
    { kind: 'cinema', say: '好想看電影喔，小咪陪我去慢慢影城好不好🎬' },
    { kind: 'trip', key: 'jiufen', say: '好想去九份吃芋圓，看燈籠🏮' },
    { kind: 'trip', key: 'sunmoon', say: '想去日月潭騎腳踏車～' },
    { kind: 'outing', key: 'market', name: '逛夜市', say: '今天好想去逛夜市！' },
  ],
  gao: [
    { kind: 'item', key: '綠茶', say: '來杯綠茶就好，無糖。' },
    { kind: 'item', key: '飯糰', say: '明天早餐想吃飯糰。' },
    { kind: 'item', key: '地瓜', say: '想吃烤地瓜，冬天就是要吃這個。' },
    { kind: 'furniture', key: 'fan', say: '家裡熱，市長需要一台電風扇。' },
    { kind: 'furniture', key: 'purifier', say: '空氣品質很重要，家裡該有台空氣清淨機。' },
    { kind: 'furniture', key: 'rattanChair', say: '想要一張藤椅，下班坐著看報紙。' },
    { kind: 'furniture', key: 'bonsai', say: '想在家裡養一盆盆栽，修剪很療癒。' },
    { kind: 'trip', key: 'alishan', say: '好久沒看雲海了，想去阿里山。' },
    { kind: 'trip', key: 'tainan', say: '想去台南喝牛肉湯，早上那一碗。' },
    { kind: 'outing', key: 'hike', name: '去爬象山', say: '週末想去爬象山，運動一下。' },
  ],
};
// 家的等級 Lv5 (James 2026-12-05, homelevel.js): a lovely home, bigger dreams
const WISHES_MORE = {
  lala: [
    { kind: 'furniture', key: 'gramophone', say: '家裡這麼漂亮，好想放一台老唱機，晚上聽黑膠🎶' },
    { kind: 'trip', key: 'hualien', say: '想去花蓮看海，清水斷崖那邊🌊' },
    { kind: 'item', key: '便當', say: '想念排骨便當的味道，巷口那家的～' },
  ],
  gao: [
    { kind: 'furniture', key: 'taishiChair', say: '家裡有這個格局，該配一張太師椅。' },
    { kind: 'furniture', key: 'grandClock', say: '客廳缺一座古董座鐘，整點會噹噹響的那種。' },
    { kind: 'trip', key: 'kenting', say: '市長想去墾丁曬太陽，不看公文。' },
  ],
};
const NAME = { lala: '拉拉', gao: '高市長' };
const THANKS = {
  lala: ['小咪最懂我了！謝謝🥹', '哇！真的嗎？愛你❤️', '小咪你怎麼知道的！'],
  gao: ['嗯，很好。市長很感動。', '你記得啊……謝謝。', '這個，市長收下了。'],
};

export function createWishes({ save, clock, affinity, thoughts, bubbles, phone, home, lala, gao, trips, isHome, familyHouse, hungry = () => false, more = () => false }) {
  const people = { lala, gao };
  const S = () => {
    if (!save.data.wishes) save.update({ wishes: { lala: { w: null, next: 1 }, gao: { w: null, next: 2 } } });
    return save.data.wishes;
  };
  const persist = () => save.update({ wishes: S() });
  const what = (w) => {
    if (w.kind === 'item') { const at = whereToGet(w.key); return `想要${w.key}（${at ? `${at}有，` : ''}放在背包裡，到旁邊按「完成心願」或直接拿給他們）`; }
    if (w.kind === 'furniture') return `想要家裡有${CATALOG[w.key]?.name || w.key}（買來擺出來）`;
    if (w.kind === 'cinema') return '想跟小咪去慢慢影城看電影（大遠百 2F）';
    if (w.kind === 'trip') return `想去${PLACES[w.key]?.name || w.key}（到旁邊按「好啊，去吧」）`;
    return `想${w.name}（到旁邊按「好啊，去吧」）`;
  };
  // where a wished-for food can be had (James 2026-12-05: 拉拉 wanted 雞排 and nobody knew where)
  function whereToGet(name) {
    const f = Object.values(LALA_FOOD).find((x) => x.name === name && x.sold?.length);
    if (f) return [...new Set(f.sold.map((k) => (k === 'shop' ? '巷口居家雜貨' : SHOPS[k]?.name)).filter(Boolean))].join('、');
    if (Object.values(CROPS).some((c) => c.name === name)) return '陽台種出來';
    return '';
  }
  const left = (w) => Math.max(0, w.until - clock.day);
  function text(who) {
    const w = S()[who].w;
    return w ? `心願：${what(w)}・${left(w) ? `還有 ${left(w) + 1} 天` : '今天最後一天'}・達成好感 +${REWARD}` : '';
  }
  affinity.setWishText(text);

  function make(who) {
    const st = S()[who];
    const recent = st.recent || [];
    const all = [...WISHES[who], ...(more() ? WISHES_MORE[who] : [])];
    const pool = all.filter((w) => !recent.includes(w.kind + (w.key || '')) && !(w.kind === 'furniture' && home.placedOf(w.key).length));
    const w = { ...pick(pool.length ? pool : all), day: clock.day, until: clock.day + 2 };
    if (w.kind === 'cinema') w.seen0 = save.data.cinema?.seen || 0;
    st.w = w;
    st.recent = [...recent, w.kind + (w.key || '')].slice(-5);
    persist();
    phone.receive(who, w.say);
    if (isHome() && familyHouse()) bubbles.show(people[who].item, w.say, 5.2, 3.5);
  }
  function done(who, how = '') {
    const st = S()[who];
    if (!st.w) return;
    st.w = null;
    st.next = clock.day + 2 + Math.floor(Math.random() * 2);
    st.count = (st.count || 0) + 1;
    persist();
    affinity.add(who, REWARD, '', true);
    thoughts.say(`${NAME[who]}的心願達成了${how}！好感度 +${REWARD}`);
    const line = pick(THANKS[who]);
    if (isHome() && familyHouse() && !people[who].away) bubbles.show(people[who].item, line, 5.2, 3.5);
    else phone.receive(who, line);
  }

  // in the family menu
  function options(who) {
    const w = S()[who].w;
    if (!w) return [];
    if (w.kind === 'item') {
      const have = (save.data.bag?.[w.key] || 0) > 0;
      return [{ label: have ? `🌟 完成心願：給${who === 'lala' ? '她' : '他'}${w.key}` : `🌟 心願：想要${w.key}（背包裡沒有${whereToGet(w.key) ? `，${whereToGet(w.key)}有` : ''}）`, disabled: !have, run: () => {
        const bag = save.data.bag;
        bag[w.key] -= 1;
        if (bag[w.key] <= 0) delete bag[w.key];
        save.update({ bag });
        done(who);
      } }];
    }
    if (w.kind === 'trip' || w.kind === 'outing') {
      const name = w.kind === 'trip' ? PLACES[w.key]?.name : w.name;
      if (trips.active) return [];
      return [{ label: `🌟 好啊，${name}去吧！`, run: () => go(who, w, name) }];
    }
    return [];
  }
  // they set off: now in the daytime, else the next morning
  function go(who, w, name) {
    void trips.active; // (makes sure the trips save is there)
    const st = save.data.trips;
    const m = clock.dayMin;
    const start0 = clock.total - m;
    if (w.kind === 'trip') {
      if (m >= 8 * 60 && m < 15 * 60) trips.debugPlan(w.key);
      else { st.plan = { key: w.key, at: start0 + 1440 + 9 * 60 + 30, kind: 'trip' }; save.update({ trips: st }); }
    } else {
      const from = { market: 18, hike: 8 }[w.key] ?? 10;
      if (m >= from * 60 && m < (from + 3) * 60) trips.debugPlan(null, w.key);
      else { st.plan = { outing: w.key, at: start0 + (m < from * 60 ? 0 : 1440) + from * 60, kind: 'outing' }; save.update({ trips: st }); }
    }
    done(who, `，要去${name}了`);
  }

  setInterval(() => {
    const all = S();
    const h = clock.hour;
    for (const who of ['lala', 'gao']) {
      const st = all[who];
      const w = st.w;
      if (w) {
        if (w.kind === 'furniture' && familyHouse() && home.placedOf(w.key).length) { done(who); continue; }
        if (w.kind === 'cinema' && (save.data.cinema?.seen || 0) > (w.seen0 || 0)) { done(who); continue; }
        if (clock.day > w.until && !trips.active?.reno) { // (三合院擴建: not while they are away for the work)
          st.w = null;
          st.next = clock.day + 1;
          persist();
          phone.receive(who, who === 'lala' ? '之前說想要的那個……算了沒關係啦～' : '上次說的那件事，算了，不用麻煩。');
        }
        continue;
      }
      const p = people[who];
      if (clock.day >= (st.next || 0) && h >= 8 && h < 21 && !p.asleep && !p.away && !trips.active && !hungry(who) && Math.random() < 0.05) make(who);
    }
  }, 4000);

  // ---- 三合院擴建 (James 2026-12-06 三合院擴建): see the top of the file ----
  function hold(days) {
    const all = S();
    let n = 0;
    for (const who of ['lala', 'gao']) { const w = all[who].w; if (w) { w.until += days; n++; } }
    if (n) persist();
    return n;
  }
  function floor() {
    const all = S();
    let n = 0;
    for (const who of ['lala', 'gao']) { const w = all[who].w; if (w && w.until < clock.day + 1) { w.until = clock.day + 1; n++; } }
    if (n) persist();
    return n;
  }
  // they are going where one of them wished to go (trips.js startReno)
  function grant(who, name = '') {
    const w = S()[who]?.w;
    if (!w) return false;
    done(who, name ? `，要去${name}了` : '');
    return true;
  }

  // handing over the very food they wished for counts as the wish (any way it's given)
  function gave(who, name) {
    const w = S()[who]?.w;
    if (w?.kind === 'item' && w.key === name) done(who);
  }
  lala.setOnGive?.((name) => gave('lala', name));
  gao.setOnGive?.((name) => gave('gao', name));
  return { options, text, make, done, gave, whereToGet, hold, floor, grant, get state() { return S(); } };
}
