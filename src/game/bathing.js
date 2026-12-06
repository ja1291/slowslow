// 家人洗澡 (James 2026-12-05, "家人不洗澡會不開心 超過五天 好感度會降低").
// 拉拉 and 高市長 bathe themselves in the evening (19:00–22:00) when the family house has a 浴缸,
// 檜木浴桶, 按摩浴缸 or 淋浴間 in any of its rooms (the 浴室 is a room of its own, so the whole house
// is searched, like the kitchen). Away for the night (a trip, a late shift) counts as washed there.
//   2 days without   they say so now and then; home comfort -3 each
//   more than 5      好感度 -5 a day (never below the heart they're on), and they tell you
// Nothing to wash in: one hint a day, where to buy one (慢慢衛浴設備行).
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const NAME = { lala: '拉拉', gao: '高市長' };
const FIX = ['bathtub', 'hinokiTub', 'jacuzzi', 'showerBooth'];
const LINES = {
  lala: {
    go: ['我去洗澡囉～', '泡個熱水澡，今天好累。', '洗香香去～小咪不准偷看！'],
    smelly: ['好想洗澡……身上黏黏的🥲', '幾天沒洗澡了，頭好癢。', '我是不是有點臭……不要聞！'],
    none: '家裡沒有浴缸也沒有淋浴間，怎麼洗澡啦🥲 慢慢衛浴設備行有賣～',
    upset: '已經好幾天沒洗澡了……心情好差。',
  },
  gao: {
    go: ['市長去沖個澡。', '洗澡，然後看新聞。', '熱水澡是一天的句點。'],
    smelly: ['市長需要洗澡。很需要。', '這樣出門會被記者拍。', '頭皮在抗議了。'],
    none: '沒有淋浴間或浴缸，市長也沒辦法洗澡。衛浴設備行去看看。',
    upset: '好幾天沒洗澡，市長心情很不好。',
  },
};

export function createBathing({ save, clock, affinity, thoughts, bubbles, phone, lala, gao, find, isHome, familyHouse }) {
  const people = { lala, gao };
  const S = () => {
    if (!save.data.bathing) save.update({ bathing: { lala: clock.day, gao: clock.day, hint: 0, lost: {} } });
    return save.data.bathing;
  };
  const persist = () => save.update({ bathing: S() });
  const fixture = () => FIX.some((id) => find(id));
  const days = (who) => clock.day - (S()[who] ?? clock.day);
  const here = () => isHome() && familyHouse();
  const say = (who, line) => { if (here() && !people[who].away) bubbles.show(people[who].item, line, 5.2, 3.5); else phone.receive(who, line); };

  clock.onHour(() => {
    const s = S();
    const h = clock.hour;
    for (const who of ['lala', 'gao']) {
      const p = people[who];
      if (s[who] === clock.day) continue;
      if (h >= 19 && h <= 22) {
        if (p.away) { if (h === 22) { s[who] = clock.day; persist(); } continue; } // washed wherever they are
        if (p.asleep || !fixture()) continue;
        if (Math.random() < 0.5 && h < 22) continue; // some time in the evening
        s[who] = clock.day;
        persist();
        if (here()) bubbles.show(p.item, pick(LINES[who].go), 5.2, 3);
      }
    }
    // (James 2026-12-06 三合院擴建: away because the crew has the house, they wash where they are staying:
    // no hint about a tub at home, no grumbling, nothing lost, until they are back)
    if (save.data.trips?.active?.reno) return;
    if (h === 20 && !fixture() && s.hint !== clock.day) { s.hint = clock.day; persist(); say('lala', LINES.lala.none); }
    if (h === 21) for (const who of ['lala', 'gao']) {
      const d = days(who);
      if (d > 5 && s.lost[who] !== clock.day) {
        s.lost[who] = clock.day;
        persist();
        affinity.lose(who, 5);
        say(who, LINES[who].upset);
        thoughts.say(`${NAME[who]}${d} 天沒洗澡，好感度 -5。`);
      } else if (d >= 2 && Math.random() < 0.5) say(who, pick(LINES[who].smelly));
    }
  });

  return {
    days, fixture,
    comfort: () => ['lala', 'gao'].filter((w) => days(w) >= 2).length * 3,
    get state() { return S(); },
  };
}
