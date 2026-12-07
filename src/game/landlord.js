// 當房東 (James 2026-12-04/05): a house the cat owns but nobody lives in can be let. Small and steady:
//
//   * rent a game day = RENT.rate (1.05%) of what the house is worth: its price (the 三合院 counts as
//     RENT.homeValue, a house built on bought land as the land + RENT.shell) plus the rooms the
//     cat paid to add. 2900 → 30 條, 8600 → 90 條. It was 0.4% (a house paid for itself in about
//     290 days); James 2026-12-05: 「我希望回本快一點」, so 0.7% (155 days), and then, shown what
//     another +50% would do, 「用這個最新的回本比例吧」: 1.05% with the repairs left as they were,
//     about 0.99% a day after repairs, a house pays for itself in about 100 days.
//   * every morning at 07:00 the agency puts the rent in the mailbox (James 2026-12-05: 「可以每天早上
//     7 點自動送到信箱嗎」): one 「房租」 letter with the 小魚乾 attached, taken out with 領取 like any
//     gift. Rent nobody has taken yet moves into the newest letter, so there is only ever one. (The
//     clock stops when the game is closed.)
//   * about one day in ten the tenant reports something broken. The repair is a share of what the
//     house is worth (James 2026-12-05: 「修繕費改為和房價成比例」): RENT.repair = 0.3–0.9%, so every
//     house keeps about 94% of its rent. 2900 → 9–26 條, 8600 → 26–77 條. It comes out of the rent in
//     the letter, never out of the cat's pocket; what one letter cannot cover waits for the next.
//   * a let house cannot be walked into. Asking for it back takes until the next morning.
//   * not the house the family lives in, not one still being built, not one the cat is standing in.
//   * James 2026-12-05: any other house can be let right at 慢慢房屋, also the moment it is bought,
//     without walking in first (the 出租 button sits on the house's own row in the listing). The
//     family cannot move into a let house: take it back first (the tenant leaves the next morning).
import { EXPANSIONS } from './expand.js';
import { HOUSE_GRADES } from './realty.js';
import { rnd } from './stocks.js';
import { TIERS, tierOf, jobOf } from './sanheyuan.js';

// (James 2026-12-05 later: 「房租是改為房價的1.8%」, then 「房租改為1.6好了」: about 65 days to pay back after repairs)
export const RENT = { rate: 0.016, homeValue: 3000, shell: 1200, repairChance: 0.1, repair: [0.003, 0.009], at: 7 * 60 };
const BROKEN = ['水龍頭在漏水', '冷氣不冷了', '紗窗被貓抓破', '馬桶塞住了', '電燈一直閃', '門鎖卡住了', '熱水器點不著'];

const RENT_MAIL = /^rent-/;

export function createLandlord({ save, clock, realty, world, player, mail, thoughts, onChange }) {
  let bank = null; // 阿咪銀行 (bank.js rentFor)
  const R = () => save.data.realty;
  const L = () => { const r = R(); if (!r.rent) r.rent = {}; if (r.rentSeed == null) r.rentSeed = (Math.random() * 2 ** 31) | 0; return r.rent; };
  const dayNow = () => Math.floor((clock.total - RENT.at) / 1440);
  const prop = (id) => realty.props.find((p) => p.id === id);
  const all = () => ['home', ...realty.props.map((p) => p.id)].filter((id) => realty.owned(id) && realty.built(id));
  function valueOf(id) {
    const p = prop(id);
    const came = p ? HOUSE_GRADES[p.grade]?.rooms || [] : [];
    let v = p ? (realty.paidFor?.(id) ?? p.price) + (p.type === 'land' ? RENT.shell : 0) : RENT.homeValue; // (an owned place: what it cost, James 「已購屋的不被影響」)
    for (const [k, x] of Object.entries(EXPANSIONS[id] || {})) if (realty.hasRoom(id, k) && !came.includes(k)) v += x.fish;
    // the 三合院 enlarged: what each finished tier cost is part of what it is worth (it only ever
    // raises the rent. James 2026-12-06 三合院擴建)
    if (id === 'home') for (let t = tierOf(save.data); t >= 1; t--) v += TIERS[t]?.fish || 0;
    // 房價指數 (James 2026-12-06): as the district develops after it was bought, the rent goes up with it
    return v * (realty.growOf?.(id) || 1);
  }
  // 台北市 (士林) rents about 20% more again on top of its higher price (James 2026-12-05:
  // 「北市地段房租可以再提高約2成」); the 房貸 instalment keeps using the plain rent (baseRentOf)
  const TAIPEI = 1.2;
  const baseRentOf = (id) => Math.round(valueOf(id) * RENT.rate);
  // (and 三重／蘆洲 +10%: their real rents are high for their prices, 實價雷達 2026; James chose 「照表改」)
  const RENT_AREA = { shilin: TAIPEI, sanchong: 1.1, luzhou: 1.1, datong: TAIPEI, zhongshan: TAIPEI, wanhua: TAIPEI, beitou: TAIPEI, xinyi: TAIPEI, zhongzheng: TAIPEI, daan: TAIPEI, jingmei: TAIPEI, muzha: TAIPEI };
  const rentOf = (id) => Math.round(valueOf(id) * RENT.rate * ((realty.oldRent?.(id) ? (prop(id)?.district === 'shilin' ? TAIPEI : 1) : RENT_AREA[prop(id)?.area || prop(id)?.district]) || 1));
  const repairOf = (id) => RENT.repair.map((r) => Math.max(1, Math.round(valueOf(id) * r))); // [least, most]
  const isLet = (id) => !!L()[id];
  // why this house cannot be let just now ('' = it can)
  // James 2026-12-05 「我要直接去房仲那邊出租新房子」: a house just bought (or only looked round) can be let
  // straight from 慢慢房屋. realty.base stays on the last house the cat walked into after she has left
  // it, so it only counts while she is really indoors.
  const indoors = () => (player ? world.isFlat(player.pos) : true);
  // (the 三合院 while the crew is enlarging it, = reno.busy(): one job at a time, and the family is
  // only away for the work. James 2026-12-06 三合院擴建; the second floor finished and not yet
  // opened says so, review round 1)
  const why = (id) => (!realty.built(id) ? '還沒蓋好' : id === 'home' && jobOf(save.data) ? (jobOf(save.data).tier === 2 ? (jobOf(save.data).ready ? '二樓蓋好了，先去看看二樓再出租' : '正在加蓋二樓，等完工再出租') : '施工中，等完工再出租') : id === R().family ? '家人住在這裡，要先請他們搬到別間' : realty.base === id && indoors() ? '小咪還在屋裡' : '');
  function persist() { save.update({ realty: R() }); save.flush(); onChange?.(); }
  function start(id) {
    if (isLet(id) || why(id)) return false;
    L()[id] = { since: dayNow(), last: dayNow() };
    persist();
    thoughts.say(`${realty.nameOf(id)}租出去了！每天早上 7 點會把 ${rentOf(id)} 條房租寄到信箱。`);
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
  // 07:00: one letter for the morning (or for every morning since the last one), rent less repairs
  function settle() {
    const today = dayNow();
    let income = 0;
    let cost = 0;
    let first = today;
    const lines = [];
    const notes = [];
    for (const [id, l] of Object.entries(L())) {
      if (!realty.owned(id)) { delete L()[id]; continue; }
      const rent = rentOf(id);
      const [lo, hi] = repairOf(id);
      let got = 0;
      let days = 0;
      for (let d = l.last + 1; d <= today; d++) {
        got += rent;
        days++;
        first = Math.min(first, d);
        if (rnd(R().rentSeed, d, id.length * 131 + id.charCodeAt(id.length - 1)) < RENT.repairChance) {
          const fix = lo + Math.floor(rnd(R().rentSeed, d, 77, id.charCodeAt(id.length - 1)) * (hi - lo + 1));
          cost += fix;
          notes.push(`${realty.nameOf(id)}的房客說${BROKEN[Math.floor(rnd(R().rentSeed, d, 78) * BROKEN.length)]}，修理花了 ${fix} 條。`);
        }
        l.last = d;
        if (l.ending != null && d >= l.ending) { delete L()[id]; notes.push(`${realty.nameOf(id)}的房客搬走了，房子收回來了。`); break; }
      }
      // 阿咪銀行 (James 2026-12-05): a house still under 房貸 pays that loan first
      const toLoan = got ? bank?.rentFor(id, got, days) || 0 : 0;
      if (got) { income += got - toLoan; lines.push(`${realty.nameOf(id)}：${days > 1 ? `${rent} 條 × ${days} 天＝` : ''}${got} 條${toLoan ? `（其中 ${toLoan} 條先拿去還房貸）` : ''}`); }
    }
    if (!income && !cost && !notes.length) return;
    // the rent still waiting in the box moves into this letter; a repair bigger than all of it is
    // carried to the next morning (forgotten once nothing is let any more)
    const waiting = mail.drop((m) => RENT_MAIL.test(m.id)).reduce((a, o) => a + (o.claimed ? 0 : o.letter.gifts?.find((g) => g.kind === 'fish')?.n || 0), 0);
    const owed = R().rentOwed || 0;
    const net = income - cost - owed + waiting;
    const n = Math.max(0, net);
    R().rentOwed = Object.keys(L()).length ? Math.max(0, -net) : 0;
    const day = (d) => d + 1; // the calendar day that 07:00 belongs to
    const when = first < today ? `第 ${day(first)}～${day(today)} 天` : `第 ${day(today)} 天`;
    const body = [
      `${when}早上的房租：`,
      ...lines,
      ...(notes.length > 5 ? [`這段時間修理和搬家的事有 ${notes.length} 件，修繕費一共 ${cost} 條。最近的：`, ...notes.slice(-3)] : notes),
      owed ? `上次沒扣完的修繕費 ${owed} 條，這次一起扣。` : '',
      waiting ? `信箱裡還沒領的 ${waiting} 條也一起放進這封信。` : '',
      R().rentOwed ? `這次的房租不夠付修繕費，還差 ${R().rentOwed} 條，會從之後的房租扣。` : '',
      n ? `這封信裡一共 ${n} 條小魚乾，按「領取」收下。` : '這次沒有小魚乾可以領。',
    ].filter(Boolean).join('<br>');
    mail.post({ id: `rent-${today}`, title: `房租（${when}）`, from: '慢慢房屋', date: `第 ${clock.day} 天`, body, gifts: n ? [{ kind: 'fish', n }] : [] });
    persist();
    thoughts.say(`${n ? `房租寄到信箱了，信箱裡現在有 ${n} 條可以領。` : '這次的房租都拿去付修繕費了。'}${notes.slice(-2).join('')}`);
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
    setBank: (b) => { bank = b; },
    update(dt) { wait -= dt; if (wait > 0) return; wait = 3; if (Object.keys(L()).length) settle(); },
    all, rentOf, baseRentOf, repairOf, isLet, why, start, end,
    ending: (id) => L()[id]?.ending != null,
    total: () => Object.keys(L()).reduce((a, id) => a + rentOf(id), 0),
  };
}
