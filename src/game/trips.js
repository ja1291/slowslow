import { freeFurniture } from './audit.js';
import { dressLook } from './wardrobe.js';
import { closedJob } from './sanheyuan.js';

// Trips (James 2026-12-04, after 旅行青蛙): now and then 拉拉 and 高市長 go off somewhere — a day
// out in Taiwan, or abroad for a few days to one of 30 places. While they're gone the house is
// quiet; they send group photos in front of the famous sight (drawn here, the two of them in
// whatever the cat dressed them in) and chat about the trip. When they come home they bring a
// souvenir — a piece of decor you can't buy anywhere — and sometimes a snack.
// Smaller outings too: 夜市, 看電影, 爬山 … a few hours, back the same day.
//
// 三合院擴建 (James 2026-12-06 三合院擴建): while the crew enlarges the 三合院 the two of them are away
// on a trip like any other, marked `active.reno`: startReno(job) sends them off the moment the crew
// is paid (state only, so it is written in one go with the payment: reno.js), endReno({ seen })
// brings them back once the cat has been in the new house for a few seconds, or at 20:00 (reno.js
// decides from the save, never from a one-off event). Everything that already asks "are they on a
// trip?" behaves as on any trip. `end` is a number far ahead and never Infinity (that is written to
// the save as null, and `clock.total >= null` is true: they would be home at the next start).

// ---- the places ----
// land: the sight in the photo; food: what they eat there; gift: the souvenir's CATALOG id
export const PLACES = {
  // 國內 (day trips, weekends)
  tainan: { name: '台南', land: '赤崁樓', food: '牛肉湯', days: 0, gift: 'sv_tainan', home: true, sky: ['#9fd3f0', '#f7e7c4'] },
  hualien: { name: '花蓮', land: '清水斷崖', food: '扁食', days: 0, gift: 'sv_hualien', home: true, sky: ['#8cc8f0', '#e3f2fb'] },
  jiufen: { name: '九份', land: '老街燈籠', food: '芋圓', days: 0, gift: 'sv_jiufen', home: true, sky: ['#3a3f6b', '#d98c5f'], dusk: true },
  kenting: { name: '墾丁', land: '鵝鑾鼻燈塔', food: '烤小卷', days: 0, gift: 'sv_kenting', home: true, sky: ['#6cc4f2', '#dff4fd'] },
  sunmoon: { name: '日月潭', land: '日月潭的湖', food: '總統魚', days: 0, gift: 'sv_sunmoon', home: true, sky: ['#a9d6ee', '#eef6f2'] },
  alishan: { name: '阿里山', land: '阿里山雲海', food: '高山茶', days: 0, gift: 'sv_alishan', home: true, sky: ['#f2b27a', '#fbe3c2'], dusk: true },
  // 國外
  tokyo: { name: '日本・東京', land: '東京鐵塔', food: '拉麵', days: 2, gift: 'sv_tokyo', sky: ['#8ec5ee', '#e8f3fb'] },
  kyoto: { name: '日本・京都', land: '千本鳥居', food: '抹茶冰淇淋', days: 2, gift: 'sv_kyoto', sky: ['#a7d3ef', '#f6eadf'] },
  fuji: { name: '日本・富士山', land: '富士山', food: '餺飥麵', days: 2, gift: 'sv_fuji', sky: ['#7fbde8', '#e1f0fa'] },
  seoul: { name: '韓國・首爾', land: '景福宮', food: '韓式炸雞', days: 2, gift: 'sv_seoul', sky: ['#9cc8ec', '#eef3f8'] },
  hongkong: { name: '香港', land: '維多利亞港夜景', food: '燒鵝', days: 2, gift: 'sv_hongkong', sky: ['#1d2348', '#5a3d6e'], night: true },
  bangkok: { name: '泰國・曼谷', land: '金色佛塔', food: '芒果糯米飯', days: 2, gift: 'sv_bangkok', sky: ['#8fd0f0', '#fbeed2'] },
  halong: { name: '越南・下龍灣', land: '下龍灣', food: '越南河粉', days: 3, gift: 'sv_halong', sky: ['#b9dbe8', '#e9f2ec'] },
  singapore: { name: '新加坡', land: '濱海灣', food: '海南雞飯', days: 2, gift: 'sv_singapore', sky: ['#88c6ef', '#e9f5fb'] },
  bali: { name: '印尼・峇里島', land: '梯田', food: '印尼炒飯', days: 3, gift: 'sv_bali', sky: ['#8ecff2', '#f5f0d8'] },
  india: { name: '印度・阿格拉', land: '泰姬瑪哈陵', food: '咖哩', days: 3, gift: 'sv_india', sky: ['#f4c992', '#fbeedd'] },
  egypt: { name: '埃及・開羅', land: '金字塔', food: '烤餅', days: 4, gift: 'sv_egypt', sky: ['#f6c98a', '#fdf0d6'] },
  turkey: { name: '土耳其・卡帕多奇亞', land: '熱氣球', food: '土耳其烤肉', days: 4, gift: 'sv_turkey', sky: ['#f4b48a', '#fde7cf'], dusk: true },
  greece: { name: '希臘・聖托里尼', land: '藍頂白屋', food: '希臘沙拉', days: 4, gift: 'sv_greece', sky: ['#5fb2ea', '#d9eefa'] },
  italy: { name: '義大利・比薩', land: '比薩斜塔', food: '披薩', days: 4, gift: 'sv_italy', sky: ['#8cc6ee', '#f3efe2'] },
  rome: { name: '義大利・羅馬', land: '羅馬競技場', food: '義大利冰淇淋', days: 4, gift: 'sv_rome', sky: ['#9ccbec', '#f6ead6'] },
  paris: { name: '法國・巴黎', land: '艾菲爾鐵塔', food: '可頌', days: 4, gift: 'sv_paris', sky: ['#a6cdee', '#f7ecef'] },
  london: { name: '英國・倫敦', land: '大笨鐘', food: '炸魚薯條', days: 4, gift: 'sv_london', sky: ['#b6c4d2', '#e6e9ee'] },
  holland: { name: '荷蘭', land: '風車', food: '起司', days: 4, gift: 'sv_holland', sky: ['#8fc4ec', '#eef5fb'] },
  germany: { name: '德國', land: '新天鵝堡', food: '德國豬腳', days: 4, gift: 'sv_germany', sky: ['#9fcbec', '#eaf3f6'] },
  spain: { name: '西班牙・巴塞隆納', land: '聖家堂', food: '西班牙海鮮飯', days: 4, gift: 'sv_spain', sky: ['#8ec8f2', '#fbefd8'] },
  swiss: { name: '瑞士', land: '阿爾卑斯山', food: '起司鍋', days: 4, gift: 'sv_swiss', sky: ['#78b8ea', '#e6f2fb'] },
  iceland: { name: '冰島', land: '極光', food: '熱狗堡', days: 4, gift: 'sv_iceland', sky: ['#0d1a33', '#1f3b52'], night: true },
  nyc: { name: '美國・紐約', land: '自由女神像', food: '貝果', days: 4, gift: 'sv_nyc', sky: ['#9cc9ee', '#eef3f8'] },
  sf: { name: '美國・舊金山', land: '金門大橋', food: '酸麵包巧達湯', days: 4, gift: 'sv_sf', sky: ['#c9d8e4', '#f1ece4'] },
  canada: { name: '加拿大・洛磯山脈', land: '冰河湖', food: '楓糖鬆餅', days: 4, gift: 'sv_canada', sky: ['#7dbbe8', '#e4f1fa'] },
  peru: { name: '秘魯', land: '馬丘比丘', food: '烤玉米', days: 4, gift: 'sv_peru', sky: ['#9ccae8', '#eef1ea'] },
  sydney: { name: '澳洲・雪梨', land: '雪梨歌劇院', food: '肉派', days: 4, gift: 'sv_sydney', sky: ['#75bdee', '#e2f2fb'] },
  nz: { name: '紐西蘭', land: '綠色山丘和羊', food: '奇異果', days: 4, gift: 'sv_nz', sky: ['#88c8f0', '#eaf6fb'] },
  rio: { name: '巴西・里約', land: '糖麵包山', food: '巴西烤肉', days: 4, gift: 'sv_rio', sky: ['#7cc2ee', '#fbe9cf'] },
};
export const ABROAD = Object.keys(PLACES).filter((k) => !PLACES[k].home);
export const DOMESTIC = Object.keys(PLACES).filter((k) => PLACES[k].home);

// half-day outings: what they bring back (bag items / a random cheap decor piece)
const OUTINGS = [
  { key: 'market', name: '逛夜市', hours: 3, from: 18, bring: { bag: '雞排' }, lines: ['去逛夜市！幫你帶雞排回來🐔', '夜市人好多，我們有買你的份～'] },
  { key: 'movie', name: '看電影', hours: 3, from: 14, bring: null, lines: ['我們去看電影，晚點回來🎬', '電影院冷氣好強，市長在偷吃爆米花'] },
  { key: 'hike', name: '去爬象山', hours: 4, from: 8, bring: null, photo: 'hike', lines: ['去爬山了！山上風好大', '市長爬到一半說要搭纜車（沒有纜車）'] },
  { key: 'expo', name: '逛家具展', hours: 4, from: 10, bring: { item: true }, lines: ['去逛家具展，看到一個很適合你的東西👀', '家具展好多漂亮的東西！'] },
  { key: 'bakery', name: '去買麵包', hours: 2, from: 9, bring: { bag: '飯糰' }, lines: ['去買早餐，順便帶一個給你', '麵包店新出了貓咪造型的麵包！'] },
];

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function createTrips({ save, clock, phone, lala, gao, home, bubbles, isHome, game, booked = () => 0, wishes = () => null, festivals = () => null }) {
  const S = () => {
    if (!save.data.trips) save.data.trips = { last: -9999, rolled: 0, history: [], active: null, plan: null };
    return save.data.trips;
  };
  const persist = () => save.update({ trips: S() });
  const place = () => (S().active ? PLACES[S().active.key] || null : null);
  const outing = () => (S().active?.outing ? OUTINGS.find((o) => o.key === S().active.outing) : null);

  // what they look like in the photos: the clothes the cat put them in
  function figures() {
    const w = save.data.wardrobe?.wear || {};
    const lk = dressLook({}, w.lala || {});
    const gk = dressLook({ pants: true, colors: { top: '#d8d4cd', skirt: '#232428' } }, w.gao || {});
    return [
      { hair: 'long', top: lk.colors.top || '#30483a', bottom: lk.colors.skirt || '#25252a', skirt: !lk.pants, hat: lk.hat?.color || null, face: lk.face },
      { hair: 'short', top: gk.colors.top, bottom: gk.colors.skirt, skirt: false, glasses: !gk.face, hat: gk.hat?.color || null, face: gk.face },
    ];
  }
  function photo(from, key, caption, variant = 0) {
    const seed = Math.floor(Math.random() * 1e6);
    const h = clock.hour;
    phone.receive(from, caption, [{ text: '好漂亮！', then: pick(['對吧！下次一起來', '你也要來啦～', '拍了好多張，回去給你看']) }, { text: '我也想去😿', then: pick(['下次帶你！（如果你能上飛機）', '有買禮物給你喔', S().active?.reno ? '乖乖住旅社，很快就回去了' : '乖乖在家，很快就回去了']) }], { card: { k: key, s: seed, v: variant, n: h >= 18 || h < 6 ? 1 : 0, f: figures() }, caption: `${PLACES[key]?.name || ''}・${PLACES[key]?.land || ''}` });
  }

  // ---- deciding to go ----
  function roll() {
    const st = S();
    const m = clock.dayMin;
    const weekend = ((clock.day - 1) % 7) >= 5;
    if (st.active || st.plan) return;
    if (closedJob(save.data)) return; // (James 2026-12-06 三合院擴建: the crew has the house closed, nobody plans anything new; not while the second floor is built, the house is lived in then)
    if (st.rolled === clock.day) return;
    if (m < 455 || m > 560) return;
    st.rolled = clock.day;
    if (lala.asleep && m < 470) { st.rolled = 0; return; } // wait till she's up
    // 便當小舖 (James 2026-12-05 「拉拉一直出門不顧店」): booked to mind the shop today, she stays
    // home all day; booked for a later day, no trip abroad that would still be on then
    const bk = booked();
    if (bk === clock.day) return;
    const noAbroad = bk > clock.day;
    const since = clock.total - st.last;
    let r = Math.random();
    // a long trip abroad: not too often (every 4–5 game days at the most)
    if (!noAbroad && since > 4 * 1440 && r < 0.18) {
      const fresh = ABROAD.filter((k) => !st.history.slice(-8).includes(k));
      const key = pick(fresh.length ? fresh : ABROAD);
      st.plan = { key, at: clock.total - m + 9 * 60 + 30, kind: 'trip' };
      phone.receive('lala', pick([`小咪！我們今天要去${PLACES[key].name}🧳 早上九點半出發！`, `突然決定要去${PLACES[key].name}了！市長請好假了😆`, `驚喜！我們要去${PLACES[key].name}玩 ${PLACES[key].days} 天✈️`]), [{ text: '帶我去！', then: pick(['你要顧家啦～會帶禮物回來', '飛機不能載貓啦😂 乖乖等我們']) }, { text: '玩得開心！', then: '會每天傳照片給你❤️' }]);
      persist();
      return;
    }
    r = Math.random();
    // a day out in Taiwan, mostly at the weekend
    if (since > 1440 && r < (weekend ? 0.35 : 0.06)) {
      const fresh = DOMESTIC.filter((k) => !st.history.slice(-4).includes(k));
      const key = pick(fresh.length ? fresh : DOMESTIC);
      st.plan = { key, at: clock.total - m + 9 * 60, kind: 'trip' };
      phone.receive('gao', pick([`今天去${PLACES[key].name}一日遊。家裡交給你。`, `週末出巡：${PLACES[key].name}。晚上回來。`, `拉拉說要去${PLACES[key].name}，我負責開車。`]), [{ text: '好！', then: '收到。門窗鎖好。' }]);
      persist();
      return;
    }
    // a small outing later today
    r = Math.random();
    if (r < (weekend ? 0.5 : 0.25)) {
      const o = pick(OUTINGS.filter((x) => weekend || x.from >= 18));
      st.plan = { outing: o.key, at: clock.total - m + o.from * 60 + Math.floor(Math.random() * 30), kind: 'outing' };
      persist();
    }
  }

  function leave() {
    const st = S();
    const p = st.plan;
    st.plan = null;
    if (p.outing) {
      const o = OUTINGS.find((x) => x.key === p.outing);
      st.active = { outing: o.key, start: clock.total, end: clock.total + o.hours * 60, photos: 0, next: clock.total + 60 };
      phone.receive('lala', pick(o.lines));
    } else {
      const P = PLACES[p.key];
      const days = P.days;
      const end = P.home ? clock.total - clock.dayMin + 20 * 60 : clock.total - clock.dayMin + days * 1440 + 17 * 60 + Math.floor(Math.random() * 120);
      st.active = { key: p.key, start: clock.total, end, photos: 0, next: clock.total + (P.home ? 90 : 240), day: clock.day, today: 0 };
    }
    lala.setTrip(st.active);
    gao.setTrip(st.active);
    if (isHome()) bubbles.show(lala.item, st.active.outing ? '我們出門一下喔～' : '出發囉！小咪乖乖顧家～', 5.2, 3);
    persist();
  }

  function comeHome() {
    const st = S();
    const a = st.active;
    st.active = null;
    st.last = clock.total;
    lala.setTrip(null);
    gao.setTrip(null);
    let got = '';
    if (a.outing) {
      const o = OUTINGS.find((x) => x.key === a.outing);
      if (o.bring?.bag) { save.addItem(o.bring.bag, 1); got = `${o.bring.bag}放進你的背包了`; }
      if (o.bring?.item) {
        const id = home.randomCheap?.();
        if (id) { save.data.storage[id] = (save.data.storage[id] || 0) + 1; freeFurniture(id); save.update({ storage: save.data.storage }); got = `買了一個小東西給你，在倉庫裡`; }
      }
      phone.receive('lala', got ? `我們回來了！${got}🎁` : pick(['我們回來囉～', '到家了！好累但好開心']));
    } else {
      const P = PLACES[a.key];
      st.history.push(a.key);
      st.history = st.history.slice(-20);
      const gift = P.gift;
      save.data.storage[gift] = (save.data.storage[gift] || 0) + 1;
      freeFurniture(gift);
      save.update({ storage: save.data.storage });
      const seen = (st.collected = st.collected || []);
      if (!seen.includes(a.key)) seen.push(a.key);
      phone.receive('lala', pick([`我們回來了！帶了${P.name}的紀念品給你，放在倉庫，去「布置」看看🎁`, `到家了～${P.name}的禮物在倉庫裡，擺出來吧！`, `回來囉！好想你😭 有${P.name}的伴手禮喔`]));
      if (Math.random() < 0.6) { save.addItem('肉泥', 1); setTimeout(() => phone.receive('gao', '另外，機場買了肉泥。給你的，不是給拉拉的。'), 4000); }
    }
    persist();
  }

  // ======================================================================== 三合院擴建
  // (James 2026-12-06 三合院擴建) The words that ask after home ask after the inn instead; once the
  // crew is done (the job is gone, they are on their way back) they ask about the new house.
  function renoAsk(gao = false) {
    if (!closedJob(save.data)) return gao ? '新家驗收過了嗎？回去市長要親自看看。' : '聽說完工了！新家漂不漂亮？我們快到家了～';
    return gao ? pick(['師傅有沒有準時來？', '旅社的沙發不要抓喔。']) : pick(['旅社住得習慣嗎？', '師傅有沒有準時來？', '旅社的沙發不要抓喔。']);
  }
  // They leave because of the work, the moment the crew is paid. Only the save and the two walkers
  // are touched before the lines are sent, and no line can stop it: reno.js writes the save right
  // after this returns, in one go with the payment.
  //   where to   the trip announced this morning (「我們今天要去東京」 stays true); else a place one
  //              of them wished for (the wish comes true); else somewhere two days abroad they have
  //              not been to lately. Always a place with photos: a half-day outing has none.
  //   away already (abroad, or out for the evening): the same trip goes on, now for the work
  function startReno(job) {
    const st = S();
    const a = st.active;
    const end = job.done + 30 * 1440; // (far ahead, and a number: see the top of the file)
    let how = 'go';
    let granted = null;
    if (a) {
      how = 'stay';
      if (a.outing) {
        // an outing has no place and no photos, and coming back from one hands over its own little
        // thing: the same object (拉拉 and 高市長 hold it) becomes a trip to a place
        delete a.outing;
        a.key = pickPlace(st);
        a.day = clock.day;
        a.today = 0;
        a.photos = 0;
        a.next = clock.total + 240;
      }
      a.reno = true;
      a.end = Math.max(Number.isFinite(a.end) ? a.end : 0, end);
    } else {
      let key = st.plan?.key && PLACES[st.plan.key] ? st.plan.key : null;
      if (!key) {
        const w = wishes();
        const who = ['lala', 'gao'].find((k) => { const x = w?.state?.[k]?.w; return x?.kind === 'trip' && PLACES[x.key]; });
        if (who) { key = w.state[who].w.key; granted = who; }
      }
      if (!key) key = pickPlace(st);
      st.active = { key, reno: true, start: clock.total, end, photos: 0, next: clock.total + 240, day: clock.day, today: 0 };
      const late = clock.hour >= 21 || clock.hour < 5 || lala.asleep || gao.asleep;
      if (late) how = 'late';
    }
    st.plan = null;
    const seen = isHome() && !lala.away && lala.group.visible; // (asked before they start for the door)
    if (how !== 'stay') { lala.setTrip(st.active); gao.setTrip(st.active); }
    persist();
    // ---- from here on only words ----
    try {
      const P = PLACES[st.active.key];
      if (granted) wishes()?.grant?.(granted, P.name);
      if (how === 'stay') {
        phone.receive('lala', '家裡要施工？那我們多玩兩天再回去～小咪這兩天住屋後的慢慢旅社喔，繞過屋子旁邊就到了。');
        phone.receive('gao', '施工期間，家裡交給師傅。旅社一晚 100 條，不夠的話大廳沙發可以躺。');
      } else if (how === 'late') {
        phone.receive('lala', `家裡要施工，這麼晚了，我們先去住溫泉旅館，明天再出發去${P.name}～小咪這兩天住屋後的慢慢旅社喔，繞過屋子旁邊就到了。`);
        phone.receive('gao', '施工期間，家裡交給師傅。旅社一晚 100 條，不夠的話大廳沙發可以躺。');
        if (seen) bubbles.show(lala.item, '這麼晚了，我們先去住溫泉旅館，明天再出發～', 5.2, 4);
      } else {
        phone.receive('lala', `家裡要施工兩天，我跟市長去${P.name}走走～小咪這兩天住屋後的慢慢旅社喔，繞過屋子旁邊就到了。`);
        phone.receive('gao', '施工期間，家裡交給師傅。旅社一晚 100 條，不夠的話大廳沙發可以躺。照片會傳給你。');
        if (seen) bubbles.show(lala.item, '家裡要施工，我們出門走走～小咪記得去旅社住喔！', 5.2, 4);
      }
    } catch { /* a line that could not be sent changes nothing: they are away, and it is saved */ }
    return st.active;
  }
  function pickPlace(st) {
    const two = ABROAD.filter((k) => PLACES[k].days === 2);
    const fresh = two.filter((k) => !st.history.includes(k));
    return pick(fresh.length ? fresh : two);
  }
  // Home again after the work: comeHome() with three differences. What she says walking in is about
  // the house (`line` when the caller knows better); away under three game hours (the crew was paid
  // to finish at once) there is no souvenir, only a joke; `seen: false` = the cat is not there to
  // see them walk in, so it is the usual message on the phone.
  function endReno({ seen = false, line = null } = {}) {
    const st = S();
    const a = st.active;
    if (!a?.reno) return false;
    st.active = null;
    st.last = clock.total;
    const short = clock.total - a.start < 180;
    const P = PLACES[a.key];
    const JOKE = '才剛到機場師傅就說好了……下次再去啦。';
    lala.setTrip(null, short ? JOKE : line || '哇，家變好大！');
    gao.setTrip(null);
    if (short || !P) {
      if (!seen) phone.receive('lala', `我們回來了！${JOKE}`);
    } else {
      st.history.push(a.key);
      st.history = st.history.slice(-20);
      save.data.storage[P.gift] = (save.data.storage[P.gift] || 0) + 1;
      freeFurniture(P.gift);
      save.update({ storage: save.data.storage });
      const got = (st.collected = st.collected || []);
      if (!got.includes(a.key)) got.push(a.key);
      phone.receive('lala', seen
        ? pick([`${P.name}的紀念品放在倉庫囉，去「布置」看看🎁 新家要怎麼擺，一起想～`, `有${P.name}的伴手禮喔，在倉庫裡！擺在新家哪裡好呢🎁`])
        : pick([`我們回來了！帶了${P.name}的紀念品給你，放在倉庫，去「布置」看看🎁 快回來看新家～`, `到家了～哇，家變好大！${P.name}的禮物在倉庫裡，擺出來吧！`]));
      if (Math.random() < 0.6) { save.addItem('肉泥', 1); setTimeout(() => phone.receive('gao', '另外，機場買了肉泥。給你的，不是給拉拉的。'), 4000); }
    }
    // a wish they made before the work has a whole day left, a festival's job that had to wait is today's
    try { wishes()?.floor?.(); } catch { /* (their wishes are not what brings them home) */ }
    try { festivals()?.returned?.(); } catch { /* likewise */ }
    persist();
    return true;
  }

  // ---- while they're away: photos and a word now and then ----
  function away() {
    const st = S();
    const a = st.active;
    const m = clock.dayMin;
    // (三合院擴建: a trip for the work ends when reno.js says so; its far-off `end` is only a last net)
    // (while the job is still in the save, finished or not, the house is closed: the net waits a day
    // more, and reno.js brings them home after the door. James 2026-12-06 三合院擴建)
    if (clock.total >= a.end && a.reno && closedJob(save.data)) { a.end = clock.total + 1440; persist(); return; } // (closedJob: a second-floor job begun before they are back does not keep them away)
    if (clock.total >= a.end) { if (a.reno) endReno({ seen: false }); else comeHome(); return; }
    if (a.outing) {
      const o = outing();
      if (o?.photo && !a.photos && clock.total >= a.next) { a.photos = 1; photo('lala', 'hike', '山頂！你看市長喘成這樣😂'); persist(); }
      return;
    }
    if (a.day !== clock.day) { a.day = clock.day; a.today = 0; }
    const P = place();
    if (m < 9 * 60 || m > 22 * 60) return;
    if (a.today < 2 && clock.total >= a.next) {
      a.today++;
      a.photos++;
      a.next = clock.total + 180 + Math.floor(Math.random() * 240);
      const from = a.photos % 2 ? 'lala' : 'gao';
      const lines = from === 'lala'
        ? [`我們在${P.land}！`, `${P.land}本人好漂亮😍`, `合照！背景是${P.land}`, `市長說要擺帥，結果眼睛閉起來了😂`, `今天天氣超好，${P.land}超美`]
        : [`${P.land}。已到。`, `與${P.land}合影，市長出訪紀錄。`, `拉拉拍了一百張，這張最好。`, `${P.land}，比照片上大。`];
      photo(from, a.key, pick(lines), a.photos);
      if (Math.random() < 0.5) setTimeout(() => phone.receive(from === 'lala' ? 'gao' : 'lala', from === 'lala' ? pick([`這裡的${P.food}很好吃。幫你吃了一份。`, `剛吃了${P.food}，市長給五顆星。`]) : pick([`我們剛吃了${P.food}！好想讓你也吃吃看🥹`, a.reno ? `${P.food}好好吃～${renoAsk()}` : `${P.food}好好吃～你在家有乖乖吃飯嗎？`])), 6000);
      persist();
    }
  }

  // chat replies while they're out
  function reply(who, kind) {
    const a = S().active;
    if (!a) return null;
    const o = outing();
    if (o) return { text: who === 'lala' ? pick([`我們在${o.name}～`, `${o.name}中！很快回家`, '晚點回去，你乖乖的']) : pick([`${o.name}中，稍候回覆。`, '外出中。', '快到家了。']), delay: 1500 + Math.random() * 2000 };
    const P = place();
    const L = {
      lala: {
        what: [`在${P.land}附近散步～`, `在吃${P.food}！`, '在逛紀念品店，在想要買什麼給你', '在飯店休息，腳好痠', '在等市長拍照，他好慢'],
        eat: [`吃了${P.food}！`, `剛吃完${P.food}，好飽`, '還沒～市長在找餐廳'],
        miss: ['好想你😭 這裡什麼都好，就是沒有小咪', `我也想你！${P.name}很漂亮，但少了你`, '每天都在看你的照片🥹'],
        any: a.reno ? ['好好玩喔！', `${P.name}好漂亮～`, renoAsk(), '我們很快就回去了💕'] : ['好好玩喔！', `${P.name}好漂亮～`, '有好好吃飯嗎？', '家裡還好嗎？', '我們很快就回去了💕'],
      },
      gao: {
        what: [`在${P.land}，人很多。`, `在吃${P.food}。`, '在幫拉拉提購物袋。', '在研究地圖，沒有迷路（有一點）。'],
        eat: [`吃了。${P.food}，五顆星。`, '吃了，拉拉吃了兩份。'],
        miss: ['嗯。我也是。', '再忍一下，很快回去。', '拉拉一直在說想你。'],
        any: a.reno ? ['收到。', '玩得很好，報告完畢。', renoAsk(true)] : ['收到。', '玩得很好，報告完畢。', '家裡一切正常嗎？', '記得鎖門。'],
      },
    }[who];
    const pool = L[kind] || L.any;
    return { text: pick(pool), delay: 2000 + Math.random() * 3000 };
  }

  let tick = 0;
  function update(dt) {
    tick -= dt;
    if (tick > 0) return;
    tick = 2;
    const st = S();
    if (st.active) { away(); return; }
    if (st.plan) { if (clock.total >= st.plan.at && !lala.asleep && !gao.asleep) leave(); return; }
    roll();
  }

  // restore after a reload
  if (S().active) { lala.setTrip(S().active, null, true); gao.setTrip(S().active, true); } // (gone already: nobody walks out again. James 2026-12-06 三合院擴建)

  return {
    update, reply, startReno, endReno,
    get active() { return S().active; },
    get place() { return place(); },
    debugPlan: (key, outingKey) => { const st = S(); st.plan = outingKey ? { outing: outingKey, at: clock.total, kind: 'outing' } : { key, at: clock.total, kind: 'trip' }; persist(); leave(); },
    debugEnd: () => { const st = S(); if (st.active) { st.active.end = clock.total; comeHome(); } },
    debugPhoto: () => { const st = S(); if (st.active) st.active.next = 0; },
  };
}

// ======================================================================== the photos
// a 4:3 card: the sky, the sight, the two of them in front, a little caption strip
const cache = new Map();
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function drawPhoto(card) {
  const key = JSON.stringify(card);
  if (cache.has(key)) return cache.get(key);
  const W = 360;
  const H = 270;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const r = rng(card.s);
  const P = PLACES[card.k] || { sky: ['#9fd3f0', '#eef6fb'] };
  const night = P.night || card.n;
  const sky = g.createLinearGradient(0, 0, 0, H * 0.7);
  sky.addColorStop(0, night && !P.night ? '#243058' : P.sky[0]);
  sky.addColorStop(1, night && !P.night ? '#7a5a7a' : P.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  if (night) for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; g.fillRect(r() * W, r() * H * 0.5, 1.5, 1.5); }
  else { g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 3; i++) cloud(g, 30 + r() * 300, 20 + r() * 60, 18 + r() * 14); }
  const horizon = H * 0.68;
  (LAND[card.k] || LAND.default)(g, W, H, horizon, r, night);
  // the two of them, front and a little off-centre
  const f = card.f || [];
  const off = r() < 0.5 ? -1 : 1;
  const cx = W / 2 + off * 70;
  if (f[0]) person(g, cx - 26, H - 18, f[0], 1);
  if (f[1]) person(g, cx + 26, H - 14, f[1], 1.08);
  // a soft vignette and the date strip
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  const url = c.toDataURL('image/jpeg', 0.85);
  cache.set(key, url);
  return url;
}

function cloud(g, x, y, s) {
  g.beginPath();
  g.arc(x, y, s, 0, Math.PI * 2);
  g.arc(x + s, y + 4, s * 0.8, 0, Math.PI * 2);
  g.arc(x - s, y + 5, s * 0.7, 0, Math.PI * 2);
  g.fill();
}
function ground(g, W, H, y, col) { g.fillStyle = col; g.fillRect(0, y, W, H - y); }
function mountain(g, x, y, w, h, col, snow) {
  g.fillStyle = col;
  g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x, y - h); g.lineTo(x + w / 2, y); g.fill();
  if (snow) { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x - w * 0.14, y - h * 0.72); g.lineTo(x, y - h); g.lineTo(x + w * 0.14, y - h * 0.72); g.lineTo(x + w * 0.05, y - h * 0.66); g.lineTo(x - w * 0.04, y - h * 0.7); g.fill(); }
}
function rect(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
function tri(g, x1, y1, x2, y2, x3, y3, col) { g.fillStyle = col; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.fill(); }
function circle(g, x, y, rr, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
function lattice(g, x, base, top, wBase, wTop, col) {
  g.strokeStyle = col;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x - wBase / 2, base); g.lineTo(x - wTop / 2, top); g.moveTo(x + wBase / 2, base); g.lineTo(x + wTop / 2, top);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = base + ((top - base) * i) / n;
    const b = base + ((top - base) * (i + 1)) / n;
    const wa = wBase + ((wTop - wBase) * i) / n;
    const wb = wBase + ((wTop - wBase) * (i + 1)) / n;
    g.moveTo(x - wa / 2, a); g.lineTo(x + wb / 2, b); g.moveTo(x + wa / 2, a); g.lineTo(x - wb / 2, b);
  }
  g.stroke();
}

// the sights
const LAND = {
  default(g, W, H, y) { ground(g, W, H, y, '#8dbf6a'); },
  hike(g, W, H, y) { mountain(g, 90, y + 10, 260, 120, '#5f8f55'); mountain(g, 280, y + 10, 240, 90, '#6fa060'); ground(g, W, H, y, '#7fae5f'); for (let i = 0; i < 12; i++) rect(g, 20 + i * 30, y - 6, 3, 10, '#4a6a3a'); },
  tainan(g, W, H, y) { ground(g, W, H, y, '#c9b89a'); rect(g, 110, y - 70, 140, 70, '#b8473a'); tri(g, 90, y - 70, 180, y - 110, 270, y - 70, '#5a3a30'); rect(g, 140, y - 120, 80, 30, '#b8473a'); tri(g, 125, y - 120, 180, y - 150, 235, y - 120, '#5a3a30'); for (let i = 0; i < 5; i++) rect(g, 122 + i * 28, y - 50, 10, 50, '#f2e6c8'); },
  hualien(g, W, H, y) { rect(g, 0, y - 10, W, H, '#2f8fbf'); g.fillStyle = '#5c7a5a'; g.beginPath(); g.moveTo(0, y - 140); g.lineTo(140, y - 100); g.lineTo(220, y - 10); g.lineTo(0, y - 10); g.fill(); rect(g, 0, y + 30, W, H, '#e2d6bc'); },
  jiufen(g, W, H, y) { ground(g, W, H, y, '#6a5a4a'); for (let i = 0; i < 4; i++) { rect(g, 30 + i * 80, y - 90 + i * 8, 70, 90, ['#4a3a32', '#5a463a'][i % 2]); tri(g, 24 + i * 80, y - 90 + i * 8, 65 + i * 80, y - 110 + i * 8, 106 + i * 80, y - 90 + i * 8, '#2a2622'); } for (let i = 0; i < 9; i++) { circle(g, 30 + i * 38, y - 60 + (i % 2) * 10, 9, '#e04a2a'); circle(g, 30 + i * 38, y - 60 + (i % 2) * 10, 5, '#ffcf6a'); } },
  kenting(g, W, H, y) { rect(g, 0, y - 20, W, 30, '#2aa0d8'); rect(g, 0, y + 10, W, H, '#f2e2b8'); rect(g, 240, y - 120, 26, 110, '#f4f4f0'); rect(g, 236, y - 132, 34, 14, '#2f3036'); tri(g, 236, y - 132, 253, y - 150, 270, y - 132, '#2f3036'); },
  sunmoon(g, W, H, y) { mountain(g, 80, y, 220, 70, '#4f7f5a'); mountain(g, 290, y, 260, 90, '#5f8f66'); rect(g, 0, y - 6, W, H, '#5fa4b8'); rect(g, 260, y - 90, 18, 70, '#b8473a'); for (let i = 0; i < 4; i++) tri(g, 250, y - 90 - i * 18, 269, y - 104 - i * 18, 288, y - 90 - i * 18, '#5a3a30'); },
  alishan(g, W, H, y) { circle(g, 270, 80, 22, '#ffd27a'); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,0.85)'; cloud(g, 40 + i * 60, y - 20 + (i % 2) * 8, 26); } ground(g, W, H, y + 20, '#476b48'); for (let i = 0; i < 5; i++) tri(g, 20 + i * 30, y + 20, 32 + i * 30, y - 40, 44 + i * 30, y + 20, '#2f4a35'); },
  tokyo(g, W, H, y) { ground(g, W, H, y, '#9aa0a8'); for (let i = 0; i < 8; i++) rect(g, i * 46, y - 30 - (i * 17 % 40), 40, 30 + (i * 17 % 40), '#c9ccd2'); lattice(g, 180, y, y - 165, 120, 10, '#e2462e'); rect(g, 150, y - 90, 60, 10, '#e2462e'); rect(g, 165, y - 145, 30, 8, '#f4f4f0'); },
  kyoto(g, W, H, y) { ground(g, W, H, y, '#c9b48a'); for (let k = 0; k < 4; k++) { const s = 1 - k * 0.18; const cx = 180; const w = 200 * s; rect(g, cx - w / 2, y - 150 * s, w, 12 * s, '#e0502e'); rect(g, cx - w * 0.42, y - 128 * s, w * 0.84, 8 * s, '#e0502e'); rect(g, cx - w * 0.36, y - 140 * s, 12 * s, 140 * s, '#d8472a'); rect(g, cx + w * 0.36 - 12 * s, y - 140 * s, 12 * s, 140 * s, '#d8472a'); } },
  fuji(g, W, H, y) { mountain(g, 200, y, 360, 170, '#5b74a8', true); rect(g, 0, y - 4, W, H, '#7aa0c8'); for (let i = 0; i < 7; i++) circle(g, 20 + i * 18, y - 10, 10, '#f3a6b8'); },
  seoul(g, W, H, y) { ground(g, W, H, y, '#cbbf9e'); rect(g, 90, y - 70, 180, 70, '#c04a3a'); g.fillStyle = '#3a4a3a'; g.beginPath(); g.moveTo(60, y - 70); g.quadraticCurveTo(180, y - 120, 300, y - 70); g.lineTo(270, y - 90); g.lineTo(90, y - 90); g.fill(); for (let i = 0; i < 6; i++) rect(g, 100 + i * 30, y - 60, 8, 60, '#3a6a5a'); mountain(g, 300, y - 70, 160, 60, '#7a9a7a'); },
  hongkong(g, W, H, y) { rect(g, 0, y - 6, W, H, '#1b2a52'); for (let i = 0; i < 14; i++) { const h = 40 + ((i * 37) % 110); rect(g, i * 26, y - h, 22, h, '#2a3466'); for (let j = 0; j < h / 10; j++) for (let k = 0; k < 2; k++) if ((i + j + k) % 3) rect(g, i * 26 + 4 + k * 9, y - h + 4 + j * 10, 4, 4, '#ffd27a'); } for (let i = 0; i < 14; i++) rect(g, i * 26, y + 4, 22, 3, 'rgba(255,210,122,0.4)'); },
  bangkok(g, W, H, y) { ground(g, W, H, y, '#d8c49c'); for (const [x, s] of [[110, 0.8], [180, 1.1], [250, 0.8]]) { g.fillStyle = '#e6b422'; g.beginPath(); g.moveTo(x - 40 * s, y); g.quadraticCurveTo(x - 30 * s, y - 80 * s, x, y - 170 * s); g.quadraticCurveTo(x + 30 * s, y - 80 * s, x + 40 * s, y); g.fill(); } },
  halong(g, W, H, y) { rect(g, 0, y - 10, W, H, '#5fa0a0'); for (const [x, w, h] of [[60, 70, 130], [150, 50, 90], [240, 80, 150], [320, 50, 80]]) { g.fillStyle = '#4f7a5a'; g.beginPath(); g.ellipse(x, y - 10, w / 2, h, 0, Math.PI, 0); g.fill(); } rect(g, 120, y + 10, 70, 14, '#8a5a3a'); tri(g, 150, y + 10, 150, y - 30, 175, y + 10, '#e0c48a'); },
  singapore(g, W, H, y) { rect(g, 0, y - 6, W, H, '#4a8ab0'); for (const x of [120, 180, 240]) rect(g, x - 14, y - 150, 28, 150, '#c9ccd2'); rect(g, 92, y - 162, 176, 14, '#8a9098'); for (let i = 0; i < 6; i++) rect(g, 10 + i * 18, y - 40 - i * 6, 14, 40 + i * 6, '#9aa4b0'); },
  bali(g, W, H, y) { for (let i = 0; i < 6; i++) { g.fillStyle = ['#7cb34a', '#8fc25a', '#6aa23f'][i % 3]; g.beginPath(); g.ellipse(180, y + 40 - i * 22, 260 - i * 20, 24, 0, Math.PI, 0); g.fill(); } for (let i = 0; i < 3; i++) { rect(g, 40 + i * 120, y - 140, 6, 80, '#7a5a3a'); circle(g, 43 + i * 120, y - 140, 22, '#3f7a3a'); } },
  india(g, W, H, y) { ground(g, W, H, y, '#cbbf9e'); rect(g, 0, y - 4, W, 10, '#7aa8c8'); rect(g, 110, y - 90, 140, 90, '#f6f1e6'); circle(g, 180, y - 110, 42, '#f6f1e6'); tri(g, 172, y - 150, 180, y - 172, 188, y - 150, '#e6dcc6'); for (const x of [80, 280]) { rect(g, x - 6, y - 150, 12, 150, '#f6f1e6'); circle(g, x, y - 152, 9, '#f6f1e6'); } rect(g, 165, y - 60, 30, 60, '#c9bfa8'); },
  egypt(g, W, H, y) { ground(g, W, H, y, '#e6c47a'); tri(g, 40, y, 150, y - 140, 260, y, '#d6a85a'); tri(g, 150, y - 140, 260, y, 200, y, '#b8893f'); tri(g, 200, y, 290, y - 90, 380, y, '#d6a85a'); },
  turkey(g, W, H, y) { ground(g, W, H, y, '#d8a878'); for (let i = 0; i < 6; i++) { rect(g, 20 + i * 60, y - 40 - (i % 3) * 15, 24, 40 + (i % 3) * 15, '#c99a6a'); tri(g, 14 + i * 60, y - 40 - (i % 3) * 15, 32 + i * 60, y - 70 - (i % 3) * 15, 50 + i * 60, y - 40 - (i % 3) * 15, '#b88a5a'); } for (const [x, yy, s, col] of [[80, 70, 22, '#e0502e'], [200, 50, 30, '#f2c230'], [300, 90, 18, '#5a8ac8'], [250, 140, 14, '#7ab04a']]) { circle(g, x, yy, s, col); rect(g, x - s * 0.3, yy + s * 1.1, s * 0.6, s * 0.4, '#7a5a3a'); } },
  greece(g, W, H, y) { rect(g, 0, y - 10, W, H, '#2a7ab8'); for (let i = 0; i < 6; i++) { rect(g, 20 + i * 56, y - 70 - (i % 2) * 30, 50, 70 + (i % 2) * 30, '#fafafa'); if (i % 2) { g.fillStyle = '#2a6ac8'; g.beginPath(); g.arc(45 + i * 56, y - 100, 22, Math.PI, 0); g.fill(); } } },
  italy(g, W, H, y) { ground(g, W, H, y, '#8ebf6a'); g.save(); g.translate(200, y); g.rotate(0.09); rect(g, -26, -150, 52, 150, '#f2ece0'); for (let i = 0; i < 6; i++) rect(g, -28, -140 + i * 24, 56, 3, '#d8cfbc'); rect(g, -20, -166, 40, 16, '#f2ece0'); g.restore(); },
  rome(g, W, H, y) { ground(g, W, H, y, '#c9b48a'); g.fillStyle = '#d8b48a'; g.beginPath(); g.moveTo(40, y); g.lineTo(40, y - 110); g.quadraticCurveTo(180, y - 140, 320, y - 80); g.lineTo(320, y); g.fill(); for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < 9; i++) { g.fillStyle = '#7a5a3a'; g.beginPath(); g.arc(58 + i * 30, y - 14 - r2 * 34, 9, Math.PI, 0); g.fillRect(49 + i * 30, y - 14 - r2 * 34, 18, 12); g.fill(); } },
  paris(g, W, H, y) { ground(g, W, H, y, '#9cc06a'); lattice(g, 180, y, y - 168, 150, 8, '#8a6a4a'); rect(g, 140, y - 70, 80, 8, '#8a6a4a'); rect(g, 160, y - 130, 40, 6, '#8a6a4a'); g.strokeStyle = '#8a6a4a'; g.lineWidth = 3; g.beginPath(); g.arc(180, y, 40, Math.PI, 0); g.stroke(); },
  london(g, W, H, y) { ground(g, W, H, y, '#8a9a8a'); rect(g, 160, y - 170, 40, 170, '#c8a878'); rect(g, 155, y - 175, 50, 12, '#a88858'); circle(g, 180, y - 140, 15, '#f6f1e2'); g.strokeStyle = '#2f3036'; g.lineWidth = 2; g.beginPath(); g.moveTo(180, y - 140); g.lineTo(180, y - 150); g.moveTo(180, y - 140); g.lineTo(188, y - 140); g.stroke(); tri(g, 160, y - 175, 180, y - 210, 200, y - 175, '#4a5a5a'); rect(g, 60, y - 60, 30, 34, '#c0392b'); rect(g, 220, y - 70, 120, 70, '#b8986a'); },
  holland(g, W, H, y) { ground(g, W, H, y, '#7cb04a'); for (let i = 0; i < 8; i++) rect(g, i * 45, y + 10, 30, 30, ['#e0383e', '#f2c230', '#f3a6b8'][i % 3]); rect(g, 170, y - 110, 40, 110, '#8a5a3a'); tri(g, 160, y - 110, 190, y - 140, 220, y - 110, '#5a3a2a'); g.save(); g.translate(190, y - 115); g.rotate(0.4); for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); rect(g, -6, 0, 12, 80, '#f2ece0'); } g.restore(); },
  germany(g, W, H, y) { mountain(g, 80, y, 220, 120, '#5a7a5a'); mountain(g, 300, y, 220, 140, '#4f6f50'); ground(g, W, H, y, '#4f7a4a'); rect(g, 140, y - 120, 90, 120, '#f2ece0'); for (const [x, h] of [[140, 160], [200, 190], [230, 140]]) { rect(g, x - 10, y - h, 20, h, '#f2ece0'); tri(g, x - 13, y - h, x, y - h - 30, x + 13, y - h, '#4a6a9a'); } },
  spain(g, W, H, y) { ground(g, W, H, y, '#d8c49c'); for (const [x, h] of [[120, 160], [150, 200], [180, 230], [210, 200], [240, 160]]) { rect(g, x - 9, y - h, 18, h, '#c9a87a'); tri(g, x - 9, y - h, x, y - h - 30, x + 9, y - h, '#b8986a'); circle(g, x, y - h - 30, 4, '#e6b422'); } rect(g, 100, y - 60, 160, 60, '#b8986a'); },
  swiss(g, W, H, y) { mountain(g, 100, y, 280, 170, '#7a8aa8', true); mountain(g, 280, y, 240, 140, '#8a9ab8', true); ground(g, W, H, y, '#7ab04a'); rect(g, 250, y - 40, 60, 40, '#8a5a3a'); tri(g, 240, y - 40, 280, y - 66, 320, y - 40, '#5a3a2a'); },
  iceland(g, W, H, y) { for (let k = 0; k < 3; k++) { g.strokeStyle = ['rgba(90,240,160,0.55)', 'rgba(120,200,255,0.45)', 'rgba(170,120,255,0.35)'][k]; g.lineWidth = 18 - k * 4; g.beginPath(); g.moveTo(-10, 120 + k * 16); g.bezierCurveTo(100, 30 + k * 10, 220, 160 - k * 8, 380, 60 + k * 12); g.stroke(); } mountain(g, 180, y, 400, 70, '#1a2a38', true); ground(g, W, H, y, '#2a3a40'); },
  nyc(g, W, H, y) { rect(g, 0, y - 6, W, H, '#5a8ab0'); for (let i = 0; i < 10; i++) rect(g, 230 + i * 14, y - 40 - (i * 23 % 60), 12, 40 + (i * 23 % 60), '#9aa4b0'); rect(g, 90, y - 50, 50, 50, '#8a8a7a'); rect(g, 106, y - 140, 18, 90, '#6fa89a'); circle(g, 115, y - 150, 12, '#6fa89a'); rect(g, 124, y - 190, 6, 60, '#6fa89a'); tri(g, 120, y - 196, 127, y - 212, 134, y - 196, '#f2c230'); for (let k = 0; k < 5; k++) tri(g, 108 + k * 4, y - 160, 112 + k * 4, y - 172, 116 + k * 4, y - 160, '#6fa89a'); },
  sf(g, W, H, y) { rect(g, 0, y - 6, W, H, '#4a7aa0'); g.fillStyle = 'rgba(240,240,240,0.6)'; cloud(g, 300, y - 40, 30); for (const x of [90, 270]) { rect(g, x - 8, y - 170, 16, 170, '#c0442a'); rect(g, x - 14, y - 120, 28, 6, '#c0442a'); } rect(g, 0, y - 40, W, 8, '#c0442a'); g.strokeStyle = '#c0442a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y - 110); g.quadraticCurveTo(45, y - 50, 90, y - 170); g.quadraticCurveTo(180, y - 40, 270, y - 170); g.quadraticCurveTo(315, y - 50, W, y - 110); g.stroke(); },
  canada(g, W, H, y) { mountain(g, 90, y, 260, 160, '#6a7a92', true); mountain(g, 270, y, 260, 130, '#7a8aa2', true); rect(g, 0, y - 4, W, H, '#3fb0c0'); for (let i = 0; i < 9; i++) tri(g, i * 42, y + 20, i * 42 + 12, y - 40, i * 42 + 24, y + 20, '#2f5a3a'); },
  peru(g, W, H, y) { mountain(g, 250, y, 180, 190, '#4f7a4a'); mountain(g, 90, y, 240, 110, '#6a8f5a'); ground(g, W, H, y, '#7aa05a'); for (let r2 = 0; r2 < 4; r2++) for (let i = 0; i < 6; i++) rect(g, 40 + i * 34 + r2 * 6, y - 14 - r2 * 16, 26, 12, '#b8ab94'); },
  sydney(g, W, H, y) { rect(g, 0, y - 10, W, H, '#2a8ac8'); rect(g, 80, y - 14, 220, 14, '#d8c49c'); for (const [x, s] of [[120, 1], [170, 1.2], [220, 1], [260, 0.8]]) { g.fillStyle = '#f6f4ee'; g.beginPath(); g.moveTo(x - 30 * s, y - 14); g.quadraticCurveTo(x - 20 * s, y - 100 * s, x + 30 * s, y - 110 * s); g.quadraticCurveTo(x + 10 * s, y - 50 * s, x + 20 * s, y - 14); g.fill(); } },
  nz(g, W, H, y) { for (let i = 0; i < 4; i++) { g.fillStyle = ['#7cc04a', '#6ab03f', '#8fd05a', '#5aa03a'][i]; g.beginPath(); g.ellipse(i * 120, y + 30, 160, 90 - i * 10, 0, Math.PI, 0); g.fill(); } for (let i = 0; i < 8; i++) { const x = 30 + i * 42; const yy = y - 10 + (i % 3) * 14; circle(g, x, yy, 9, '#f6f4ee'); circle(g, x + 8, yy - 2, 4, '#2f3036'); } },
  rio(g, W, H, y) { rect(g, 0, y - 8, W, H, '#2a90c0'); g.fillStyle = '#4f7a4a'; g.beginPath(); g.ellipse(240, y - 8, 70, 170, 0, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(120, y - 8, 60, 70, 0, Math.PI, 0); g.fill(); rect(g, 0, y + 20, W, H, '#f2e2b8'); g.strokeStyle = '#2f3036'; g.lineWidth = 1; g.beginPath(); g.moveTo(130, y - 70); g.lineTo(240, y - 175); g.stroke(); },
};

// the little people in the photo: big heads, the clothes they had on
function person(g, x, foot, f, s) {
  const u = 22 * s;
  const skin = '#f5d9c6';
  // legs / skirt
  if (f.skirt) { tri(g, x - u * 0.7, foot - u * 0.9, x, foot - u * 2.0, x + u * 0.7, foot - u * 0.9, f.bottom); rect(g, x - u * 0.35, foot - u * 0.9, u * 0.22, u * 0.8, skin); rect(g, x + u * 0.13, foot - u * 0.9, u * 0.22, u * 0.8, skin); } else { rect(g, x - u * 0.42, foot - u * 1.5, u * 0.36, u * 1.4, f.bottom); rect(g, x + u * 0.06, foot - u * 1.5, u * 0.36, u * 1.4, f.bottom); }
  rect(g, x - u * 0.5, foot - u * 0.12, u * 0.44, u * 0.16, '#2f3036');
  rect(g, x + u * 0.06, foot - u * 0.12, u * 0.44, u * 0.16, '#2f3036');
  // body and arms (one waving)
  g.fillStyle = f.top;
  g.beginPath();
  g.roundRect?.(x - u * 0.6, foot - u * 2.6, u * 1.2, u * 1.2, u * 0.3);
  if (!g.roundRect) g.rect(x - u * 0.6, foot - u * 2.6, u * 1.2, u * 1.2);
  g.fill();
  g.save(); g.translate(x + u * 0.55, foot - u * 2.4); g.rotate(-2.4); rect(g, -u * 0.13, 0, u * 0.26, u * 0.8, f.top); circle(g, 0, u * 0.85, u * 0.14, skin); g.restore();
  rect(g, x - u * 0.75, foot - u * 2.45, u * 0.24, u * 0.85, f.top);
  // head
  const hy = foot - u * 3.35;
  if (f.hair === 'long') { g.fillStyle = '#2b211e'; g.beginPath(); g.ellipse(x, hy + u * 0.35, u * 0.92, u * 1.05, 0, 0, Math.PI * 2); g.fill(); }
  circle(g, x, hy, u * 0.82, skin);
  g.fillStyle = f.hair === 'long' ? '#2b211e' : '#1c1a1a';
  g.beginPath(); g.arc(x, hy - u * 0.05, u * 0.86, Math.PI * 1.02, Math.PI * 1.98); g.fill();
  if (f.hair === 'short') for (let k = -2; k <= 2; k++) tri(g, x + k * u * 0.3 - u * 0.15, hy - u * 0.6, x + k * u * 0.3, hy - u * 1.05, x + k * u * 0.3 + u * 0.15, hy - u * 0.6, '#1c1a1a');
  if (f.hat) { g.fillStyle = f.hat; g.beginPath(); g.arc(x, hy - u * 0.25, u * 0.88, Math.PI, 0); g.fill(); rect(g, x - u * 1.0, hy - u * 0.3, u * 2.0, u * 0.14, f.hat); }
  circle(g, x - u * 0.28, hy + u * 0.05, u * 0.09, '#1d1b1b');
  circle(g, x + u * 0.28, hy + u * 0.05, u * 0.09, '#1d1b1b');
  if (f.glasses) { g.strokeStyle = '#9aa0a6'; g.lineWidth = 1.5; g.beginPath(); g.arc(x - u * 0.28, hy + u * 0.05, u * 0.2, 0, Math.PI * 2); g.moveTo(x + u * 0.48, hy + u * 0.05); g.arc(x + u * 0.28, hy + u * 0.05, u * 0.2, 0, Math.PI * 2); g.stroke(); }
  // what they bought at 慢慢眼鏡行 (James 2026-12-05): tinted lenses filled, frames drawn
  if (f.face) {
    const tinted = f.face.kind === 'shades' || f.face.kind === 'heart';
    for (const sd of [-1, 1]) { g.beginPath(); g.arc(x + sd * u * 0.28, hy + u * 0.05, u * 0.2, 0, Math.PI * 2); if (tinted) { g.fillStyle = f.face.color; g.fill(); } else { g.strokeStyle = f.face.color; g.lineWidth = 2; g.stroke(); } }
    rect(g, x - u * 0.1, hy + (tinted ? -u * 0.06 : u * 0.03), u * 0.2, u * 0.05, f.face.color);
  }
  circle(g, x - u * 0.45, hy + u * 0.28, u * 0.11, 'rgba(240,150,140,0.7)');
  circle(g, x + u * 0.45, hy + u * 0.28, u * 0.11, 'rgba(240,150,140,0.7)');
  g.strokeStyle = '#7a3b33'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, hy + u * 0.3, u * 0.14, 0.1, Math.PI - 0.1); g.stroke();
}
