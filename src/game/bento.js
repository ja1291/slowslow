// 便當小舖 (James 2026-12-05 「先做2就好」: 賣自己煮的菜): 拉拉 helps run a little bento shop
// from home. The player puts dishes from the backpack on the shelf (cooked at the 瓦斯爐, the
// fish dishes from fishing.js too); through the day neighbours, and coworkers on their way home,
// come by and buy them. The money goes in the 錢筒 to be collected from the menu.
//
// Balance (kept beside 上班 ~40–80 a day, 兼差 40–50 a shift, 股市 ~47 a day on 5000):
//   - a serving sells for 5–16 條 by what went into it (rarer fish, dearer vegetables cost more),
//     about twice what the raw harvest sells for, so cooking is worth the trouble;
//   - 3 customers a day to start, 4/5/6 as the shop gets known (15/40/80 servings sold);
//     one in five takes two; their favourite dish brings a 30% tip;
//   - so about 25–35 條 a day at first, 55–75 at the top, and only while the shelf is stocked.
// Regulars: every customer counts their visits; at 3/10/25 they write with a return gift.
// 拉拉: when the cat is home she walks to the stove to pack each order (a transition, never an
// instant change); when it's out she texts the first sale and the day's takings at closing (19:00).
// The day's first sale also counts as time together: 拉拉 好感 +2.
import { DISHES, CROPS } from './furniture.js';
import { FISH } from './fishing.js';
import { STAFF } from './office.js';
import { iconOf } from './icons.js';
import { img } from './thumbs.js';

// shop hours (James 2026-12-05 「拉拉顧店時間改為早上10點到下午1點，下午4點到晚上7點」)
const HOURS = [[10 * 60, 13 * 60], [16 * 60, 19 * 60]];
const OPEN = HOURS[0][0];
const CLOSE = HOURS[1][1];
const isOpen = (m) => HOURS.some(([a, b]) => m >= a && m < b);
// a random minute inside the opening hours
const openMinute = () => { let r = Math.random() * HOURS.reduce((a, [x, y]) => a + y - x, 0); for (const [a, b] of HOURS) { if (r < b - a) return a + r; r -= b - a; } return OPEN; };
const SHELF_MAX = 10;
export const LEVELS = [
  { need: 0, name: '巷口小攤', guests: 3 },
  { need: 15, name: '街坊口碑', guests: 4 },
  { need: 40, name: '排隊名店', guests: 5 },
  { need: 80, name: '慢慢家的便當', guests: 6 },
];
const REG = [3, 10, 25]; // visits for a regular's ♥1 / ♥2 / ♥3

// ---- prices: what went into the pot, per serving ----
const SELL = Object.fromEntries(Object.values(CROPS).filter((c) => c.sell).map((c) => [c.name, c.sell]));
const FISHV = Object.fromEntries(FISH.map((f) => [f.name, f]));
export function priceOf(key) {
  const d = DISHES[key];
  if (!d) return 0;
  let v = 0;
  for (const [n, k] of Object.entries(d.uses)) {
    if (SELL[n]) v += SELL[n] * k;
    else if (FISHV[n]) { const f = FISHV[n]; v += k ** 0.6 * (4 + 18 / Math.sqrt(f.w) + f.hard * 3); } // the rarer and harder, the dearer
  }
  // in proportion to what went in (James 2026-12-05 「依照菜價的比例調整…魚跟蛋居然差不多價格 範圍可以從3-20元」):
  // 蔥油餅 3, 番茄炒蛋 5, 水果盤 13, 清蒸吳郭魚 9, 鯽魚湯 13, 紅燒草魚 16, 三杯鰻魚／鹽烤香魚 20
  return Math.min(20, Math.max(3, Math.round(0.64 * v)));
}
// 「貴的不能賣太多」: dishes from PRICY up sell at most PRICY_DAY servings a day, one at a time;
// after that customers find them too dear
export const PRICY = 14;
const PRICY_DAY = 2;
const keyByName = Object.fromEntries(Object.entries(DISHES).map(([k, d]) => [d.name, k]));

// ---- the customers ----
const item = (key, n) => ({ kind: 'item', key, n });
const mat = (key, n) => ({ kind: 'mat', key, n });
const NEIGHBOURS = [
  { id: 'chenAma', name: '隔壁陳阿嬤', icon: '👵', likes: ['地瓜粥', '小白菜湯', '鯽魚湯', '泥鰍湯'],
    lines: ['阿嬤牙齒不好，軟軟的最好。', '跟我年輕時煮的一樣好吃。', '拉拉啊，你們家的菜有媽媽的味道。'],
    gifts: [[item('番茄種子', 3)], [item('草莓種子', 3), item('肥料', 3)], [item('西瓜種子', 3), item('南瓜種子', 3), item('肥料', 5)]],
    letters: ['小咪，阿嬤自己留的種子，種種看。', '你們的菜讓阿嬤想起以前在鄉下的灶腳。', '阿嬤每天中午都在等你們的便當，這些拿去種，以後煮給更多人吃。'] },
  { id: 'wangBobo', name: '巷口王伯伯', icon: '👴', likes: ['紅燒草魚', '三杯鰻魚', '薑絲鯰魚湯', '炒高麗菜'],
    lines: ['配高粱……不對，配茶。', '這個魚，河邊釣的齁？', '下次多放一點辣。'],
    gifts: [[mat('wood', 5)], [mat('wood', 10), mat('brick', 5)], [mat('wood', 15), mat('cement', 10)]],
    letters: ['伯伯以前做木工的，剩下的木板給你們。', '聽說你們在擴建房子，這些拿去用。', '吃你們的便當吃到胖了，伯伯再送一批材料，房子蓋大一點。'] },
  { id: 'linTaitai', name: '樓上林太太', icon: '👩', likes: ['南瓜濃湯', '番茄炒蛋', '清蒸鱸魚', '水果盤'],
    lines: ['小孩說這個比我煮的好吃……', '幫我先生也帶一份。', '湯好香，整棟樓都聞到了。'],
    gifts: [[item('肉泥', 2)], [item('罐罐', 2), item('肉泥', 2)], [item('罐罐', 4), item('肉泥', 3)]],
    letters: ['謝謝你們的便當，這是給小咪的點心。', '我家小孩每天都問今天有沒有便當。', '有你們真好，晚餐不用煩惱了。小咪多吃一點！'] },
  { id: 'xiaomei', name: '對面的小美', icon: '👧', likes: ['蔥油餅', '玉米濃湯', '水果盤', '酥炸豆仔魚'],
    lines: ['好可愛的便當！先拍照。', '補習前來一份～', '拉拉姐姐，小咪可以摸嗎？'],
    gifts: [[item('珍珠奶茶', 1)], [item('珍珠奶茶', 2)], [item('珍珠奶茶', 2), item('草莓', 3)]],
    letters: ['請拉拉姐姐和小咪喝珍奶！', '我把你們的便當放上 IG 了，好多人按讚。', '我長大也要開一間便當店，跟你們一樣。'] },
  { id: 'ade', name: '送報的阿德', icon: '🧑', likes: ['糖醋鯉魚', '胡椒蝦', '椒鹽溪蝦', '塔香茄子'],
    lines: ['送完報剛好餓了。', '騎車騎到一半聞到香味。', '這個份量很實在！'],
    gifts: [[item('罐罐', 2)], [item('罐罐', 3)], [item('罐罐', 4), item('肉泥', 2)]],
    letters: ['送報順路，給小咪的罐罐。', '每天騎過你們家都想停下來。', '我跟整個送報站都說了，你們的便當最好吃。'] },
  { id: 'zhangAyi', name: '菜市場張阿姨', icon: '👩‍🦳', likes: ['涼拌小黃瓜', '清蒸吳郭魚', '香煎烏魚', '鹽烤香魚'],
    lines: ['菜很新鮮，自己種的齁？', '收攤了，買個便當回家。', '阿姨賣菜的都說好，那就是真的好。'],
    gifts: [[item('番茄', 3), item('青蔥', 3)], [item('高麗菜', 2), item('茄子', 3), item('九層塔', 3)], [item('南瓜', 2), item('玉米', 4), item('辣椒', 3)]],
    letters: ['今天賣剩的菜，拿去煮。', '阿姨的菜配你們的手藝剛好。', '以後菜不夠就說，阿姨幫你們留最好的。'] },
];
// coworkers from the 健諮中心 (office.js): weekdays only, on their way home (from 17:00)
const CO_LIKES = {
  mianhua: ['水果盤', '南瓜濃湯', '清蒸鱸魚'], achai: ['三杯鰻魚', '紅燒草魚', '蔥油餅'],
  duoduo: ['糖醋鯉魚', '水果盤'], yuyuan: ['玉米濃湯', '胡椒蝦'], mantou: ['紅燒草魚', '酥炸馬口魚'], dabao: ['番茄炒蛋', '鹽烤黑鯛'],
  zhuren: ['薑絲鯰魚湯', '鹽烤香魚', '地瓜粥'],
};
const PIG_LINES = ['（嫌太鹹，但是吃光了）', '「普普通通啦。」（又買了一份）', '「你上班都在煮菜喔？」', '「這個……還可以。」'];
const coworkers = (boss) => STAFF.map((s) => {
  const pig = s.species === 'pig' && !s.old;
  const name = s.old ? boss() : s.name;
  return {
    id: s.id, name, co: true, icon: s.species === 'shiba' ? '🐕' : '🐷', likes: CO_LIKES[s.id] || [],
    lines: pig ? PIG_LINES : s.old ? ['「主任請客，大家一人一份！」', '「這個好，下次開會訂你們的。」', '「年輕人會煮菜，很好很好。」'] : ['下班剛好來拿！', '中午就在期待了。', '同事都說好吃。'],
    gifts: pig ? [[item('瓶蓋', 3)], [item('罐罐', 2)], [item('罐罐', 3), item('珍珠奶茶', 1)]] : [[item('罐罐', 2)], [item('珍珠奶茶', 2)], [item('罐罐', 3), item('肉泥', 3)]],
    letters: pig
      ? ['……路上撿的瓶蓋，不要拉倒。', '其實你們的便當還不錯啦，不要跟別人說。', '好啦，是全辦公室最好吃的。給你，不要說是我送的。']
      : s.old ? ['主任代表健諮中心謝謝你們。', '開會的便當以後就交給你們了。', '健諮中心全體同仁敬上：謝謝你們的便當。']
        : ['謝謝你們的便當，加班都不怕了。', '分給小咪的點心，上班一起加油。', '有你這個同事真好（還有拉拉的手藝）。'],
  };
});

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

export function createBento({ trips = null, save, clock, lala, bubbles, phone, mail, affinity, thoughts, sfx, isHome, boss = () => '老豬任', onChange }) {
  const CO = coworkers(boss);
  const ALL = [...NEIGHBOURS, ...CO];
  const S = () => {
    if (!save.data.bento) save.update({ bento: { shelf: {}, till: 0, sold: 0, earned: 0, regs: {}, log: [], day: 0, plan: [], pi: 0, today: { n: 0, fish: 0, missed: 0 } } });
    return save.data.bento;
  };
  const persist = () => { save.update({ bento: S() }); onChange?.(); if (box?.isConnected && box.classList.contains('show')) render(box); };
  const level = () => { const s = S().sold; let i = 0; LEVELS.forEach((l, k) => { if (s >= l.need) i = k; }); return i; };
  const weekday = (day) => (day - 1) % 7 < 5;
  const shelfCount = () => Object.values(S().shelf).reduce((a, b) => a + b, 0);
  // 便當攤 (James 2026-12-05): in shop hours, with something on the shelf, 拉拉 is out at the stall
  // in front of the 三合院 (bento-stall.js); indoors she's "away" meanwhile (lala.setTrip)
  let stall = null;
  let atStall = false;
  const lalaHere = () => atStall;
  const stallSees = () => !!stall && atStall && stall.near();

  // the day's customers: their times are drawn in the morning, who comes is chosen on arrival
  function newDay(day) {
    const s = S();
    const n = LEVELS[level()].guests;
    s.day = day;
    s.plan = Array.from({ length: n }, openMinute).sort((a, b) => a - b);
    s.pi = 0;
    s.today = { n: 0, fish: 0, missed: 0 };
    s.closed = false;
  }
  function closeDay(late) {
    const s = S();
    if (s.closed) return;
    s.closed = true;
    const t = s.today;
    if (t.n && !late) {
      if (stallSees()) stall.lalaLine(`收攤囉！今天賣了 ${t.n} 份，${t.fish} 條在錢筒裡～`, 4);
      else if (isHome()) bubbles.show(lala.item, `今天賣了 ${t.n} 份，${t.fish} 條在錢筒裡～`, 5.2, 3.5);
      else phone.receive('lala', pick([`便當小舖打烊囉！今天賣了 ${t.n} 份，錢筒裡有 ${s.till} 條🍱`, `收攤～賣了 ${t.n} 份，大家都說好吃😋 錢放錢筒了`]), null);
    } else if (!t.n && t.missed && !late && isHome()) bubbles.show(lala.item, '今天有客人來，可是架上沒便當了……', 5.2, 3);
  }

  const chooseCust = (at) => pick(ALL.filter((c) => !c.co || (weekday(S().day) && at >= 17 * 60)));
  function sell(at, late, cust = chooseCust(at)) {
    const s = S();
    const have = Object.entries(s.shelf).filter(([, n]) => n > 0).map(([k]) => k);
    if (!have.length || !lalaHere()) { s.today.missed += 1; return null; }
    const pricyLeft = PRICY_DAY - (s.today.pricy || 0);
    const can = have.filter((k) => priceOf(k) < PRICY || pricyLeft > 0);
    if (!can.length) { s.today.missed += 1; return { none: true, said: pick(['「今天的都好貴喔……下次再買。」', '「嗯……有沒有便宜一點的？」', '「荷包扁扁的，改天吧。」']), lala: '下次準備便宜一點的菜～' }; }
    const fav = can.filter((k) => cust.likes.includes(DISHES[k].name));
    // most people go for the cheaper ones (their favourite aside)
    const wpick = (list) => { const ws = list.map((k) => 1 / priceOf(k)); let r = Math.random() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < list.length; i++) { if ((r -= ws[i]) <= 0) return list[i]; } return list[0]; };
    const k = fav.length ? pick(fav) : wpick(can);
    const pricy = priceOf(k) >= PRICY;
    const qty = !pricy && Math.random() < 0.2 && s.shelf[k] >= 2 ? 2 : 1;
    if (pricy) s.today.pricy = (s.today.pricy || 0) + 1;
    const base = priceOf(k) * qty;
    const tip = fav.length ? Math.round(base * 0.3) : 0;
    const total = base + tip;
    s.shelf[k] -= qty;
    if (s.shelf[k] <= 0) delete s.shelf[k];
    s.till += total;
    s.sold += qty;
    s.earned = (s.earned || 0) + total;
    const lvBefore = LEVELS.filter((l) => S().sold - qty >= l.need).length;
    const first = !s.today.n;
    s.today.n += qty;
    s.today.fish += total;
    const name = DISHES[k].name;
    const said = pick(cust.lines);
    s.log = [{ t: `${hhmm(at)} ${cust.name}買了${qty > 1 ? '兩份' : ''}${name}`, f: total, tip: !!tip, said }, ...(s.log || [])].slice(0, 6);
    // a regular
    const c = (s.regs[cust.id] = (s.regs[cust.id] || 0) + 1);
    const ri = REG.indexOf(c);
    if (ri >= 0) {
      mail.post({ id: `bento-${cust.id}-${ri + 1}`, title: `${cust.name}的信（熟客 ♥${ri + 1}）`, from: cust.name, date: `第 ${clock.day} 天`, body: cust.letters[ri], gifts: cust.gifts[ri] });
      if (!late) thoughts.say(`${cust.name}變成熟客 ♥${ri + 1}！信箱裡有回禮。`);
    }
    if (first && !late) affinity?.add('lala', 2); // a shop kept together
    const lvAfter = LEVELS.filter((l) => S().sold >= l.need).length;
    if (lvAfter > lvBefore && !late) thoughts.say(`便當小舖升級「${LEVELS[lvAfter - 1].name}」！以後每天有 ${LEVELS[lvAfter - 1].guests} 位客人。`);
    stall?.setStock(shelfCount());
    const out = { none: false, said: /^[「（]/.test(said) ? said : `「${said}」`, lala: `${name}${qty > 1 ? '兩份' : ''}，謝謝光臨！+${total} 條${tip ? ' 💝' : ''}` };
    if (late) return out;
    // what the cat sees: the customer at the stall, 拉拉 packing it (bento-stall.js)
    if (stallSees()) {
      sfx?.bento?.();
      setTimeout(() => sfx?.coin?.(1), 700);
      thoughts.say(`${cust.name}買了${qty > 1 ? '兩份' : ''}${name}${tip ? '（是最愛，還給了小費）' : ''}！`);
    } else if (first) {
      phone.receive('lala', pick([`便當開張囉！${cust.name}買了${name}🍱 +${total} 條`, `第一位客人是${cust.name}，買了${name}～`, `${cust.name}說${name}好好吃😆`]), null);
    }
    return out;
  }

  // 拉拉 out to the stall and back: shop hours, something on the shelf, not off on a trip/asleep
  function stallState() {
    if (!stall) return;
    const m = clock.dayMin;
    const want = isOpen(m) && shelfCount() > 0 && !trips?.active;
    // (James 2026-12-06 三合院擴建: sent off because the crew starts, with the cat perhaps right there in
    // the 埕: she walks back in through the gate as at closing time, she does not vanish)
    if (atStall && trips?.active) { atStall = false; stall.setOpen(false, !!trips.active.reno); return; } // off on a trip from the stall (trips.js owns her now)
    if (want && !atStall && !lala.away && !lala.asleep) {
      atStall = true;
      if (isHome()) bubbles.show(lala.item, pick(['我去門口顧便當攤～', '開店囉！我在門口～', '便當攤開張！']), 5.2, 3);
      lala.setTrip({ stall: true });
      stall.setOpen(true);
    } else if (!want && atStall && !stall.busy) {
      atStall = false;
      if (stall.near()) stall.lalaLine(shelfCount() ? '時間到了，收攤！' : '賣完了！收攤～', 3);
      stall.setOpen(false);
      setTimeout(() => { if (!atStall && !trips?.active) lala.setTrip(null, pick(['顧完攤子回來了～', '收攤了！腳好痠', '今天的便當攤結束囉'])); }, stall.near() ? 4000 : 0);
    }
  }

  function tick() {
    const s = S();
    const day = clock.day;
    if (s.day && s.day !== day) {
      // slept through the rest of the day: those who came still came
      while (s.pi < s.plan.length) sell(s.plan[s.pi++], true);
      closeDay(true);
      newDay(day);
      persist();
    } else if (!s.day) { newDay(day); persist(); }
    stallState();
    let changed = false;
    while (s.pi < s.plan.length && s.plan[s.pi] <= clock.dayMin) {
      const at = s.plan[s.pi++];
      changed = true;
      // the cat is by the stall: the customer really walks up, and buys at the counter
      if (stallSees() && shelfCount()) { const cust = chooseCust(at); stall.customer(cust, () => { const r = sell(at, false, cust); persist(); return r; }); } else sell(at, false);
    }
    if (!s.closed && clock.dayMin >= CLOSE) { closeDay(false); changed = true; }
    if (changed) persist();
  }
  setInterval(tick, 1000);

  // ---- the shelf ----
  function stock(k, n) {
    const s = S();
    const name = DISHES[k].name;
    const bag = save.data.bag;
    const can = Math.min(n, bag[name] || 0, SHELF_MAX - shelfCount());
    if (can <= 0) { if (shelfCount() >= SHELF_MAX) thoughts.say(`架上最多放 ${SHELF_MAX} 份。`); return; }
    bag[name] -= can;
    if (bag[name] <= 0) delete bag[name];
    save.update({ bag });
    s.shelf[k] = (s.shelf[k] || 0) + can;
    sfx?.bento?.();
    stall?.setStock(shelfCount());
    if (stallSees()) stall.lalaLine(pick([`${name}，我來擺上去！`, '補貨了，等客人來～', '寫個價錢牌……好了！']), 2.6);
    else if (isHome() && !lala.away && !lala.asleep) bubbles.show(lala.item, pick([`${name}，我來裝盒！`, '擺好了，等客人來～', '寫個價錢牌……好了！']), 5.2, 2.6);
    persist();
  }
  function unstock(k) {
    const s = S();
    const n = s.shelf[k] || 0;
    if (!n) return;
    delete s.shelf[k];
    save.addItem(DISHES[k].name, n);
    stall?.setStock(shelfCount());
    persist();
  }
  function collect() {
    const s = S();
    if (!s.till) return;
    const n = s.till;
    s.till = 0;
    persist();
    save.addFish(n);
    save.flush();
    thoughts.say(`錢筒倒出來，${n} 條小魚乾！`);
  }

  // 預約顧店 (James 2026-12-05 「拉拉一直出門不顧店 讓小咪可以在互動時跟他預約明天請他顧店」): from
  // her little menu, the cat asks 拉拉 to mind the shop tomorrow; that day she makes no trips or
  // outings (trips.js `booked`), and no trip abroad starts before it
  function book() {
    const s = S();
    const t = trips?.active;
    if ((lala.away && !atStall) || t) { thoughts.say('拉拉現在不在家，等她回來再約。'); return; }
    s.book = clock.day + 1;
    persist();
    sfx?.love?.();
    bubbles.show(lala.item, pick(['好呀！明天我整天在家顧店，哪裡都不去～', '沒問題，明天便當小舖交給我！', '明天不出門了，陪你賣便當😊']), 5.2, 3.5);
    thoughts.say('跟拉拉約好了：明天她在家顧便當小舖，不會出門。');
  }
  // 三合院擴建 (James 2026-12-06 三合院擴建): the family is away for the days of the work, so a promise
  // to mind the shop on one of those days is taken back when the crew is paid (reno.js start; it
  // writes the save itself, in one go with the payment). true = there was one
  function unbook(fromDay, toDay) {
    const s = S();
    if (!(s.book >= fromDay && s.book <= toDay)) return false;
    s.book = 0;
    persist();
    return true;
  }
  function bookOption() {
    if (lala.asleep || (lala.away && !atStall)) return [];
    if (S().book === clock.day + 1) return [{ label: '🍱 已約好明天顧店', disabled: true, run: () => {} }];
    return [{ label: '🍱 請拉拉明天顧店', run: book }];
  }

  let box = null;
  function render(el) {
    box = el;
    const s = S();
    const lv = level();
    const L = LEVELS[lv];
    const nx = LEVELS[lv + 1];
    const bag = save.data.bag || {};
    const inBag = Object.entries(bag).filter(([n, c]) => c > 0 && keyByName[n]).map(([n, c]) => [keyByName[n], c]).sort(([a], [b]) => priceOf(b) - priceOf(a));
    const shelf = Object.entries(s.shelf).filter(([, n]) => n > 0);
    const m = clock.dayMin;
    const open = isOpen(m);
    const left = Math.max(0, s.plan.length - s.pi);
    const booked = s.book === clock.day ? '今天約好了，拉拉整天在家顧店。' : s.book === clock.day + 1 ? '明天已經跟拉拉約好顧店。' : '拉拉常常出門，想確定她在家，可以點拉拉「請拉拉明天顧店」。';
    const hours = open ? `營業中（10:00～13:00、16:00～19:00）・今天還會來大約 ${left} 位客人` : m < OPEN ? '10:00 開店' : m < HOURS[1][0] ? `午休中，16:00 再開・今天還會來大約 ${left} 位客人` : '打烊了，明天 10:00 再開';
    const where = trips?.active ? '拉拉出門了，今天沒人顧店。' : atStall ? '拉拉在三合院門口的便當攤顧店。' : open && !shelfCount() ? '架上沒有菜，拉拉在家等你補貨。' : '';
    const state = `${hours}${where ? `・${where}` : ''}`;
    el.innerHTML = `<p class="side-head"><b>🍱 便當小舖・${L.name}</b><small>拉拉在三合院門口擺便當攤：把自己煮的菜擺上架，鄰居和下班的同事會走過來買。${state}</small><small>${booked}</small></p>
      <div class="bt-sum"><span>今天賣出 <b>${s.today.n}</b> 份・<b>${s.today.fish}</b> 條</span><span>一共賣出 ${s.sold} 份${nx ? `・再 ${nx.need - s.sold} 份升「${nx.name}」（每天 ${nx.guests} 位客人）` : '・最高等級'}</span></div>
      <button class="chip ${s.till ? 'buy' : ''} bt-till" ${s.till ? '' : 'disabled'}>🪙 錢筒 ${s.till} 條${s.till ? '・倒出來' : ''}</button>
      <p class="bt-h">架上（${shelfCount()}/${SHELF_MAX}）<small class="bt-note">${PRICY} 條以上的高價菜一天最多賣 ${PRICY_DAY} 份（今天 ${s.today.pricy || 0}/${PRICY_DAY}）</small></p>
      ${shelf.length ? shelf.map(([k, n]) => `<div class="bt-row">${img(iconOf('food', k))}<span class="t"><b>${DISHES[k].name} ×${n}</b><small>一份 ${priceOf(k)} 條${priceOf(k) >= PRICY ? '・高價菜' : ''}</small></span><button class="chip" data-un="${k}">收回</button></div>`).join('') : '<small class="bt-empty">架上空空的。下面挑背包裡煮好的菜擺上去。</small>'}
      <p class="bt-h">背包裡煮好的菜</p>
      ${inBag.length ? inBag.map(([k, c]) => `<div class="bt-row">${img(iconOf('food', k))}<span class="t"><b>${DISHES[k].name}</b><small>持有 ${c}・一份 ${priceOf(k)} 條${DISHES[k].fish ? '・魚料理' : ''}${priceOf(k) >= PRICY ? '・高價菜' : ''}</small></span><button class="chip buy" data-up="${k}" data-n="1">上架 1</button>${c > 1 ? `<button class="chip" data-up="${k}" data-n="${c}">全部</button>` : ''}</div>`).join('') : '<small class="bt-empty">背包裡沒有自己煮的菜。在家裡的瓦斯爐煮菜（一鍋 2 份），釣到的魚也能煮。</small>'}
      ${s.log?.length ? `<p class="bt-h">今天的客人</p>${s.log.map((x) => `<small class="bt-log">${x.t}・+${x.f}${x.tip ? ' 💝' : ''}<i>${/^[「（]/.test(x.said) ? x.said : `「${x.said}」`}</i></small>`).join('')}` : ''}
      <details class="bt-regs"><summary>熟客（來 3／10／25 次會寄回禮）</summary>${ALL.map((c) => { const n = s.regs[c.id] || 0; const h = REG.filter((r) => n >= r).length; return `<small>${c.icon} ${c.name}${c.co ? '（同事・平日下班）' : ''}・來過 ${n} 次 ${'♥'.repeat(h)}${'♡'.repeat(3 - h)}${n ? `・最愛：${c.likes.join('、')}` : ''}</small>`; }).join('')}</details>`;
    el.querySelector('.bt-till').onclick = collect;
    el.querySelectorAll('[data-up]').forEach((b) => { b.onclick = () => stock(b.dataset.up, Number(b.dataset.n)); });
    el.querySelectorAll('[data-un]').forEach((b) => { b.onclick = () => unstock(b.dataset.un); });
  }

  return { setStall: (st) => { stall = st; st?.setStock(shelfCount()); }, get atStall() { return atStall; }, bookOption, book, unbook, render, stock, unstock, collect, tick, level, priceOf, get state() { return S(); } };
}
