// 當房東 (James 2026-12-04/05): a house the cat owns but nobody lives in can be let. Small, steady,
// never more than a day at work:
//
//   * rent a game day = RENT.rate (0.4%) of what the house is worth: its price (the 三合院 counts as
//     RENT.homeValue, a house built on bought land as the land + RENT.shell) plus the rooms the
//     cat paid to add. 2900 → 12 條, 8600 → 34 條.
//   * paid every morning at 07:00 while the game runs (the clock stops when it is closed).
//   * about one day in ten the tenant reports something broken: 20–60 條 off that morning.
//   * a let house cannot be walked into. Asking for it back takes until the next morning.
//   * not the house the family lives in, not one still being built, not one the cat is standing in.
import { EXPANSIONS } from './expand.js';
import { HOUSE_GRADES } from './realty.js';
import { rnd } from './stocks.js';

export const RENT = { rate: 0.004, homeValue: 3000, shell: 1200, repairChance: 0.1, repair: [20, 60], at: 7 * 60 };
const BROKEN = ['水龍頭在漏水', '冷氣不冷了', '紗窗被貓抓破', '馬桶塞住了', '電燈一直閃', '門鎖卡住了', '熱水器點不著'];

export function createLandlord({ save, clock, realty, world, thoughts, onChange }) {
  const R = () => save.data.realty;
  const L = () => { const r = R(); if (!r.rent) r.rent = {}; if (r.rentSeed == null) r.rentSeed = (Math.random() * 2 ** 31) | 0; return r.rent; };
  const dayNow = () => Math.floor((clock.total - RENT.at) / 1440);
  const prop = (id) => realty.props.find((p) => p.id === id);
  const all = () => ['home', ...realty.props.map((p) => p.id)].filter((id) => realty.owned(id) && realty.built(id));
  function valueOf(id) {
    const p = prop(id);
    const came = p ? HOUSE_GRADES[p.grade]?.rooms || [] : [];
    let v = p ? p.price + (p.type === 'land' ? RENT.shell : 0) : RENT.homeValue;
    for (const [k, x] of Object.entries(EXPANSIONS[id] || {})) if (realty.hasRoom(id, k) && !came.includes(k)) v += x.fish;
    return v;
  }
  const rentOf = (id) => Math.round(valueOf(id) * RENT.rate);
  const isLet = (id) => !!L()[id];
  // why this house cannot be let just now ('' = it can)
  const why = (id) => (!realty.built(id) ? '還沒蓋好' : id === R().family ? '家人住在這裡，要先請他們搬到別間' : realty.base === id ? '小咪還在屋裡' : '');
  function persist() { save.update({ realty: R() }); save.flush(); onChange?.(); }
  function start(id) {
    if (isLet(id) || why(id)) return false;
    L()[id] = { since: dayNow(), last: dayNow() };
    persist();
    thoughts.say(`${realty.nameOf(id)}租出去了！每天早上 7 點收 ${rentOf(id)} 條房租。`);
    return true;
  }
  // the tenant moves out the next morning (that morning's rent is still paid)
  function end(id) {
    const l = L()[id];
    if (!l || l.ending != null) return false;
    l.ending = dayNow() + 1;
    persist();
    thoughts.say(`跟${realty.nameOf(id)}的房客說好了，明天早上 7 點搬走，之後就能進去。`);
    return true;
  }
  function settle() {
    const today = dayNow();
    let income = 0;
    let cost = 0;
    const from = [];
    const notes = [];
    for (const [id, l] of Object.entries(L())) {
      if (!realty.owned(id)) { delete L()[id]; continue; }
      const rent = rentOf(id);
      let got = 0;
      for (let d = l.last + 1; d <= today; d++) {
        got += rent;
        if (rnd(R().rentSeed, d, id.length * 131 + id.charCodeAt(id.length - 1)) < RENT.repairChance) {
          const fix = RENT.repair[0] + Math.floor(rnd(R().rentSeed, d, 77, id.charCodeAt(id.length - 1)) * (RENT.repair[1] - RENT.repair[0] + 1));
          cost += fix;
          notes.push(`${realty.nameOf(id)}的房客說${BROKEN[Math.floor(rnd(R().rentSeed, d, 78) * BROKEN.length)]}，修理花了 ${fix} 條。`);
        }
        l.last = d;
        if (l.ending != null && d >= l.ending) { delete L()[id]; notes.push(`${realty.nameOf(id)}的房客搬走了，房子收回來了。`); break; }
      }
      if (got) { income += got; from.push(realty.nameOf(id)); }
    }
    if (!income && !cost && !notes.length) return;
    cost = Math.min(cost, save.data.fish + income); // (never into debt over a tap)
    if (income - cost) save.addFish(income - cost);
    persist();
    thoughts.say(`${income ? `收到房租 ${income} 條（${from.join('、')}）。` : ''}${notes.slice(-2).join('')}`);
  }
  // the doors: a let house does not open; a second press within a few seconds asks for it back
  let asked = { id: '', t: 0 };
  function atDoor(id) {
    const l = L()[id];
    if (l.ending != null) { thoughts.say('房客明天早上 7 點搬走，到時候就能進去了。'); return; }
    if (asked.id === id && performance.now() - asked.t < 8000) { asked = { id: '', t: 0 }; end(id); return; }
    asked = { id, t: performance.now() };
    thoughts.say(`${realty.nameOf(id)}出租中，日租 ${rentOf(id)} 條。想收回來的話，再按一次「收回房子」。`);
  }
  for (const id of ['home', ...realty.props.map((p) => p.id)]) {
    const it = world.interactables.find((i) => i.name === (id === 'home' ? 'lobbyIn' : `door_${id}`));
    if (!it) continue;
    const run = it.run;
    const d = Object.getOwnPropertyDescriptor(it, 'label');
    const label = () => (d?.get ? d.get.call(it) : d?.value);
    Object.defineProperty(it, 'label', { configurable: true, get: () => (isLet(id) ? (L()[id].ending != null ? '出租中（明早收回）' : '出租中・收回房子') : label()), set: (v) => { if (d && !d.get) d.value = v; } });
    it.run = (g) => (isLet(id) ? atDoor(id) : run(g));
  }
  let wait = 0;
  return {
    update(dt) { wait -= dt; if (wait > 0) return; wait = 3; if (Object.keys(L()).length) settle(); },
    all, rentOf, isLet, why, start, end,
    ending: (id) => L()[id]?.ending != null,
    total: () => Object.keys(L()).reduce((a, id) => a + rentOf(id), 0),
  };
}
