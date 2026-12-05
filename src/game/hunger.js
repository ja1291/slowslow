// 肚子餓 (James 2026-12-05, "好 一起做"): going hungry costs a little, never blocks anything, and one
// meal puts it right.
//
// 小咪 (飽足 from needs.js)
//   有點餓 < 30   tummy rumbles, she says so more often; running tires her out faster
//   很餓   < 10   no running, a little slower; side jobs pay 8 成, 好感度 gains count half; 心情
//                 slowly drops; the edges of the screen darken
//   餓扁   = 0    she lies down: 拉拉／高市長 pick her up and feed her (at home), or a kind passer-by
//                 does (outside). Two hours go by and it costs 3 條小魚乾 (or some 心情 if she has
//                 none). Nothing is lost.
//   At home the bowl always has a little free 乾乾 when the backpack is empty (see needs.js).
//
// 拉拉／高市長
//   有點餓 (a meal missed)       好感度 from chats and gifts counts half
//   很餓   (two meals missed)    they won't cook or wash up, no new wishes, 高市長's recycling draw
//                                gives no 好感度, home comfort -5 each
//   餓一整天                      they order a delivery themselves, paid from 小咪's 小魚乾, with a
//                                message. It costs the 小魚乾 and nothing else (James 2026-12-05
//                                「家人自己叫外賣應該不扣好感度 扣小魚乾就好」; it used to be 好感度 -10 too);
//                                not enough 小魚乾: instant noodles instead, which only costs 心情
//   Fed by the cat, it's all gone at once; a meal the cat cooked while they were hungry: +5 好感度.
import { LALA_FOOD } from './furniture.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// a line that is not the one said last time (James 2026-12-05: the same complaint came up again and again)
const said = {};
const fresh = (key, pool) => { let i = Math.floor(Math.random() * pool.length); if (pool.length > 1 && i === said[key]) i = (i + 1) % pool.length; said[key] = i; return pool[i]; };
const NAME = { lala: '拉拉', gao: '高市長' };

export function createHunger({ save, clock, needs, player, thoughts, game, phone, affinity, lala, gao, isHome }) {
  const people = { lala, gao };
  const S = () => {
    if (!save.data.hunger) save.update({ hunger: { lala: { since: null }, gao: { missed: 0 }, faint: 0 } });
    return save.data.hunger;
  };
  const persist = () => save.update({ hunger: S() });

  // ---- 小咪 ----
  const food = () => needs.state.food;
  const catStage = () => (food() <= 0 ? 3 : food() < 10 ? 2 : food() < 30 ? 1 : 0);

  // ---- the family ----
  function stageOf(who) {
    const h = S();
    if (who === 'lala') {
      if (h.lala.since == null) return 0;
      const hrs = (clock.total - h.lala.since) / 60;
      return hrs >= 16 ? 3 : hrs >= 7 ? 2 : hrs >= 2 ? 1 : 0;
    }
    return Math.min(3, h.gao.missed || 0);
  }
  function fed(who, f) {
    const h = S();
    const was = stageOf(who);
    if (who === 'lala') h.lala.since = null; else h.gao.missed = 0;
    persist();
    if (was && f?.home) { affinity.add(who, 5, '', true); thoughts.say(`${NAME[who]}餓了好久，吃到小咪煮的飯，好感度 +5。`); }
  }
  gao.setOnMissed(() => { const h = S(); h.gao.missed = (h.gao.missed || 0) + 1; persist(); });

  // when hungry, what they get from the cat counts for less (and the cat's own hunger too)
  affinity.setGainMult((who) => (stageOf(who) >= 1 ? 0.5 : 1) * (catStage() >= 2 ? 0.5 : 1));

  // a whole day without: they sort it out themselves, on the cat's 小魚乾
  function orderSelf(who) {
    const st = who === 'lala' ? lala.mealState : gao.mealState;
    const key = st.want || pick(Object.keys(LALA_FOOD).filter((k) => LALA_FOOD[k].price > 0 && LALA_FOOD[k].fill >= 35));
    const f = LALA_FOOD[key];
    const cost = f.price + 3;
    if (save.data.fish >= cost) {
      save.addFish(-cost);
      if (who === 'lala') { st.want = key; st.delivery = { key, at: clock.total + 30 }; save.update({ lala: st }); }
      else { st.hunger = 90; save.update({ gao: st }); }
      phone.receive(who, who === 'lala'
        ? fresh('orderL', [`餓一整天了……我自己叫了${f.name}外送，從你的小魚乾扣喔🥲`, `等不到你，我叫外送了（${f.name}，${cost} 條）……下次記得我嘛😢`, `撐不住了，叫了${f.name}外送，${cost} 條先跟你借～`, `外送到了！${f.name}。從你的小魚乾扣了 ${cost} 條，不要生氣嘛🙏`, `今天你好忙喔，我自己叫了${f.name}（${cost} 條）。你也要記得吃飯。`, `肚子投降了，點了${f.name}外送，${cost} 條記在小咪帳上😋`])
        : fresh('orderG', [`一整天沒吃，市長自己叫了${f.name}外送，${cost} 條記你帳上。`, `餓到批不了公文。叫了外送，錢從你那邊扣。`, `市長授權自己叫外送：${f.name}，${cost} 條，由小咪基金支付。`, `等了一天，叫了${f.name}。${cost} 條，下次我請你（用你的小魚乾）。`, `${f.name}外送到了，${cost} 條。你今天很忙吧，記得吃飯。`]));
      thoughts.say(`${NAME[who]}自己叫了外送，扣了 ${cost} 條小魚乾。`);
    } else {
      if (who === 'lala') { st.want = null; st.hunger = 60; st.called = false; save.update({ lala: st }); }
      needs.bump('fun', -10);
      phone.receive(who, who === 'lala' ? fresh('noodL', ['家裡只剩泡麵了……我吃泡麵就好🥲', '小魚乾不夠叫外送，我煮泡麵加蛋了，沒關係啦', '泡麵也不錯，只是有點想念便當🥲']) : fresh('noodG', ['泡麵，又是泡麵。市長很好，不用擔心。', '財政吃緊，市長以泡麵共體時艱。', '泡麵加蛋，也是一餐。小魚乾要省著用。']));
      thoughts.say(`${NAME[who]}只好吃泡麵，心情 -10。`);
    }
    if (who === 'lala') S().lala.since = null; else S().gao.missed = 0;
    persist();
  }

  // ---- the darker edges when very hungry ----
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;transition:opacity 1.2s;box-shadow:inset 0 0 120px 40px rgba(30,20,10,0.55)';
  document.body.appendChild(veil);

  // 餓扁: someone looks after her
  function faint() {
    const h = S();
    h.faint = clock.total;
    const home = isHome();
    const helper = home && !lala.away && !lala.asleep ? 'lala' : home && !gao.away && !gao.asleep ? 'gao' : null;
    const N = needs.state;
    N.food = helper ? 45 : 30;
    save.data.clock.min += 120;
    let cost = '';
    if (save.data.fish >= 3) { save.addFish(-3); cost = '（花了 3 條小魚乾）'; } else { needs.bump('fun', -15); cost = '（心情 -15）'; }
    save.update({ clock: save.data.clock, needs: N });
    persist();
    const line = helper === 'lala' ? `餓扁了……拉拉把小咪抱起來，餵了一大碗飯。睡了兩個小時。${cost}` : helper === 'gao' ? `餓扁了……高市長把小咪抱到碗前，倒了滿滿一碗。睡了兩個小時。${cost}` : `餓扁了，趴在路邊……好心的路人餵了小咪一點東西。休息了兩個小時。${cost}`;
    if (game.rest) game.rest({ x: player.pos.x, y: player.pos.y, z: player.pos.z, action: 'loaf', mood: 'asleep', line, kind: 'play' });
    else thoughts.say(line);
  }

  let nag = 20;
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    // 小咪
    const cs = catStage();
    veil.style.opacity = cs >= 2 ? '1' : '0';
    if (cs >= 2) needs.bump('fun', -dt * (8 / 120)); // about -8 an in-game hour
    nag -= dt;
    if (cs >= 2 && nag <= 0) { nag = 35; thoughts.say(fresh('cat', ['好餓……走不動了……', '眼前好像有罐罐在飄……', '再不吃東西要餓扁了。', '肚子咕嚕咕嚕……', '好想吃罐罐……', '腳軟軟的，先找東西吃吧。', '餓到連蝴蝶都不想追了。', '背包裡有吃的嗎……'])); }
    if (cs === 3 && clock.total - (S().faint || -9999) > 60 && !player.isBusy?.()) faint();

    // the family
    const h = S();
    const lst = lala.mealState;
    if (lala.away && h.lala.since != null) { h.lala.since = null; persist(); } // eating out (James 2026-12-05)
    if (lst.want && !lala.away) { if (h.lala.since == null) { h.lala.since = clock.total; persist(); } } else if (!lst.want && h.lala.since != null) fed('lala');
    for (const who of ['lala', 'gao']) if (stageOf(who) >= 3 && !people[who].away) orderSelf(who);
  }, 2000);

  return {
    catStage, stageOf, fed,
    payMult: () => (catStage() >= 2 ? 0.8 : 1),
    comfort: () => ['lala', 'gao'].filter((w) => stageOf(w) >= 2).length * 5,
    busyHungry: (who) => stageOf(who) >= 2, // won't cook, wash up, or wish for things
    get state() { return S(); },
  };
}
