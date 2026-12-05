// 貓咪股市 (James 2026-12-04/05): a small stock market in the menu. The mechanic is the board-game
// kind (prices jump once a day, news pushes one share for a few days, payouts come round often),
// the names are the cat world's own, and the numbers are set so it never beats going to work:
//
//   * 8 shares, 20–120 條 a share. One price a game day, set at 09:00: usually within ±3%,
//     never more than ±10% (漲跌停). Prices come from the save's own seed and the day number,
//     so reloading the page cannot reroll them.
//   * Each share drifts back toward its own fair value, which grows 0.2% a day. News (a new item
//     on about two days in five) moves one share 4–7% on the day it breaks and usually a little
//     more for a day or two; by the time it is in the paper most of the move is done.
//   * 配息 every 7 days, 0.5–1.2% of the price (by share). 配股 every 28 days: the two shares that
//     have done best give 2% in stock and the price is marked down to match (除權), so it is not
//     free money. Odd lots are paid in cash.
//   * 1% fee on every buy and every sell. Total holdings are capped at CAP 條 when buying.
//
// What that comes to (sim over many seeds, see docs/DESIGN.md): fully invested and just holding,
// about 12 條 a game day on average with losing weeks; buying dips carefully, about twice that.
// A day at work is about 50.

// (James 2026-12-05: 「股市的收益如何提升 30% 左右」, he picked 「股息 ×1.6」 from three ways: the
// dividends were 0.5–1.2% a week, now 0.8–1.9%. Holding 5000 條 goes from about 13 to 17 條 a game
// day, with fewer losing weeks; trading well goes from about 24 to 28.)
// (James 2026-12-05 again: 「股票收益我覺得要再高一點」. Fair value now grows 0.2% a day (was 0.1%)
// and dividends are ×1.2 again (about 1–2.3% a week). Same holding sim: about 15 → 23 條 a game day,
// losing weeks 21% → 12%. Still under half a day at work.)
// (James 2026-12-05, third time: 「股市的收入可以再增加一倍速度 然後下跌的虧損增加0.5倍就好」. Each day's
// rise is ×2 (RULES.up) and each fall ×1.5 (RULES.down), dividends ×2 (about 2–4.6% a week). Same sim:
// about 23 → 47 條 a game day, losing weeks 12% → 10%, but a losing week costs about 129 條 (was 68),
// worst week about −690. Close to a day at work now, his call.)
// (James 2026-12-05, picked on a card: holdings cap 5000 → 20000. Rates unchanged; a full holding
// now averages about 188 條 a game day, a losing week about −520.)
// (James 2026-12-05: 「每天報酬率提升到1.8%」. Only the dividends move (×2.5, about 5–11.5% a week), so
// daily price moves, their losses and the gold price (stock moves ×3) stay as they were. 20000 held:
// about 194 → 361 條 a game day; weeks that end down 10% → 1%, a losing week about −380.)
export const STOCKS = [
  { id: 'tjd', name: '台雞電', what: '晶片', base: 100, vol: 0.022, div: 0.0086 },
  { id: 'hh', name: '紅海', what: '代工', base: 40, vol: 0.024, div: 0.0114 },
  { id: 'lhk', name: '聯花科', what: '手機晶片', base: 90, vol: 0.03, div: 0.0071 },
  { id: 'tdd', name: '台達店', what: '電源', base: 60, vol: 0.022, div: 0.0093 },
  { id: 'fbj', name: '富幫金', what: '金融', base: 30, vol: 0.015, div: 0.0136 },
  { id: 'chd', name: '中花電', what: '電信', base: 50, vol: 0.012, div: 0.0164 },
  { id: 'cr', name: '常榮', what: '航運', base: 45, vol: 0.034, div: 0.0086 },
  { id: 'ty', name: '桶一', what: '食品', base: 35, vol: 0.014, div: 0.0136 },
];
export const RULES = { cap: 20000, fee: 0.01, limit: 0.1, growth: 0.002, up: 2, down: 1.5, pull: 0.02, divEvery: 1, splitEvery: 28, split: 0.02, newsChance: 0.4, open: 9 * 60 };

const GOOD = [
  (n) => `${n}的新產品大賣，訂單排到明年`,
  (n) => `${n}接到大遠百的大訂單`,
  (n) => `${n}上一季賺得比預期多`,
  (n) => `高市長參觀${n}，說要大力支持`,
  (n) => `${n}宣布加薪，員工士氣大振`,
  (n) => `傳出${n}要蓋新廠，買盤湧進`,
];
const BAD = [
  (n) => `${n}的工廠被貓毛卡住，停工檢修`,
  (n) => `${n}上一季賺得比預期少`,
  (n) => `${n}的貨櫃在港口塞住了`,
  (n) => `傳出${n}的大客戶砍單`,
  (n) => `${n}的總經理請長假去釣魚`,
  (n) => `颱風打亂${n}的出貨`,
];

// ---- the engine: no DOM, no clock, no Math.random (so it can be run in a test) ----
// a number in [0, 1) from the seed and a few integers
export function rnd(seed, a, b = 0, c = 0) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const v of [a, b, c]) {
    h = Math.imul(h ^ (v + 0x7f4a7c15), 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}
const fair = (s, m) => s.base * (1 + RULES.growth) ** m;
const round1 = (v) => Math.round(v * 10) / 10;

export function freshMarket(seed, m = 0) {
  const px = {};
  const hist = {};
  STOCKS.forEach((s, i) => { px[s.id] = round1(s.base * (0.92 + 0.16 * rnd(seed, 7, i))); hist[s.id] = [px[s.id]]; });
  return { seed, m, px, hist, hold: {}, news: [], paper: [] };
}
// one market day forward. Returns what happened to the holder: { cash, lines }
export function stepMarket(S, m) {
  const out = { cash: 0, over: 0, lines: [] };
  // news: what is already running carries on (usually), then maybe something new breaks
  const push = {};
  S.news = (S.news || []).filter((n) => n.left > 0);
  for (const n of S.news) {
    n.left -= 1;
    if (rnd(S.seed, m, 31, n.k) < 0.7) push[n.id] = (push[n.id] || 0) + n.sign * (0.01 + 0.02 * rnd(S.seed, m, 32, n.k));
  }
  if (S.news.length < 2 && rnd(S.seed, m, 11) < RULES.newsChance) {
    const i = Math.floor(rnd(S.seed, m, 12) * STOCKS.length);
    const s = STOCKS[i];
    const sign = rnd(S.seed, m, 13) < 0.5 ? 1 : -1;
    const list = sign > 0 ? GOOD : BAD;
    const text = list[Math.floor(rnd(S.seed, m, 14) * list.length)](s.name);
    const n = { id: s.id, sign, left: 1 + Math.floor(rnd(S.seed, m, 15) * 2), k: m, text };
    S.news.push(n);
    push[s.id] = (push[s.id] || 0) + sign * (0.04 + 0.03 * rnd(S.seed, m, 16));
    S.paper = [{ m, text, sign, id: s.id }, ...(S.paper || [])].slice(0, 6);
  }
  let idx = 0; // the day's average move (before any 除權), which 貓貓金鋪 multiplies (gold.js)
  STOCKS.forEach((s, i) => {
    const p0 = S.px[s.id];
    // (three uniforms make a bell near enough; its width is `vol`)
    const z = (rnd(S.seed, m, 1, i) + rnd(S.seed, m, 2, i) + rnd(S.seed, m, 3, i) - 1.5) * 2;
    let r = s.vol * z - RULES.pull * Math.log(p0 / fair(s, m)) + RULES.growth + (push[s.id] || 0);
    r *= r > 0 ? RULES.up : RULES.down;
    r = Math.max(-RULES.limit, Math.min(RULES.limit, r));
    S.px[s.id] = Math.max(1, round1(p0 * (1 + r)));
    idx += r / STOCKS.length;
  });
  S.idx = [...(S.idx || []), [m, Math.round(idx * 1e5) / 1e5]].slice(-90);
  // 配息 (James 2026-12-05 picked 「每天配息，利率不變」: the weekly rate ÷ 7, paid and reinvested every
  // market day, so 5000 compounds to the 20000 cap in about 100 days instead of about 105 at a
  // week's pace; at the cap about 300 條 a day go out by letter. No thought bubble for it each day:
  // the panel shows 已領配息.)
  if (m > 0 && m % RULES.divEvery === 0) {
    let sum = 0;
    for (const s of STOCKS) {
      const h = S.hold[s.id];
      if (!h?.n) continue;
      const v = h.n * S.px[s.id] * s.div;
      sum += v;
      h.div = (h.div || 0) + v; // (James 2026-12-05: show what the holding has paid, not just its price)
    }
    // (James 2026-12-05: 「股市都是以複利的方式進行 不用強制玩家領出」) 配息 is reinvested as more shares
    // of the same stock at today's price (no fee), so it compounds. Only up to the holdings cap: what
    // would go over it, and odd lots, still come as 小魚乾.
    let room = Math.max(0, RULES.cap - worth(S));
    let cash = 0;
    let more = 0;
    for (const s of STOCKS) {
      const h = S.hold[s.id];
      if (!h?.n) continue;
      const p = S.px[s.id];
      // the part too small for a whole share waits in the holding (h.pend) for the next payout
      const v = h.n * p * s.div + (h.pend || 0);
      const n = Math.floor(Math.min(v, room) / p);
      h.pend = room - n * p >= p ? v - n * p : 0;
      h.n += n;
      h.cost += n * p; // a reinvested share counts as bought, so 價差 does not count the 配息 twice
      room -= n * p;
      more += n * p;
      cash += v - n * p - h.pend;
    }
    cash = Math.round(cash);
    more = Math.round(more);
    if (cash > 0) out.over += cash;
  }
  // 配股: the two furthest above their fair value; the price is marked down to match
  if (m > 0 && m % RULES.splitEvery === 0) {
    const best = [...STOCKS].sort((a, b) => S.px[b.id] / fair(b, m) - S.px[a.id] / fair(a, m)).slice(0, 2);
    for (const s of best) {
      S.px[s.id] = round1(S.px[s.id] / (1 + RULES.split));
      S.hist[s.id] = (S.hist[s.id] || []).map((v) => round1(v / (1 + RULES.split)));
      const h = S.hold[s.id];
      if (!h?.n) continue;
      const extra = h.n * RULES.split;
      const whole = Math.floor(extra);
      const odd = Math.round((extra - whole) * S.px[s.id]);
      h.n += whole;
      out.cash += odd;
      out.lines.push(`${s.name}配股：多了 ${whole} 股${odd ? `，零股換成 ${odd} 條` : ''}。`);
    }
  }
  // (James 2026-12-05: 「最高就是2萬 超過後每天會自動把多餘的金額寄信到玩家信件」) once the holdings are
  // worth more than the cap (prices went up, or 配股), the part over it is sold at today's price, no fee,
  // a slice of every share alike, and the 小魚乾 go out in the day's letter (createStocks' tick).
  const w = worth(S);
  if (w > RULES.cap) {
    const f = 1 - RULES.cap / w;
    let got = 0;
    for (const s of STOCKS) {
      const h = S.hold[s.id];
      if (!h?.n) continue;
      const n = Math.min(h.n, Math.ceil(h.n * f));
      if (!n) continue;
      got += n * S.px[s.id];
      h.cost -= (h.cost * n) / h.n;
      if (h.div) h.div -= (h.div * n) / h.n;
      h.n -= n;
      if (!h.n) { got += h.pend || 0; delete S.hold[s.id]; }
    }
    got = Math.round(got);
    if (got > 0) out.over += got;
  }
  for (const s of STOCKS) S.hist[s.id] = [...(S.hist[s.id] || []), S.px[s.id]].slice(-15);
  S.m = m;
  return out;
}
export const worth = (S) => STOCKS.reduce((a, s) => a + (S.hold[s.id]?.n || 0) * S.px[s.id], 0);
export const feeOf = (amount) => Math.max(1, Math.round(amount * RULES.fee));
// how many more of this share the cap (and the purse) allows
export function room(S, id, fish) {
  const p = S.px[id];
  const byCap = Math.floor((RULES.cap - worth(S)) / p);
  let n = Math.max(0, Math.min(byCap, Math.floor(fish / (p * (1 + RULES.fee)))));
  while (n > 0 && Math.round(n * p) + feeOf(n * p) > fish) n -= 1;
  return n;
}
// buying and selling: return the 小魚乾 that change hands (negative = paid), or null
export function buy(S, id, n, fish) {
  n = Math.min(Math.floor(n), room(S, id, fish));
  if (!(n > 0)) return null;
  const cost = Math.round(n * S.px[id]);
  const fee = feeOf(cost);
  const h = S.hold[id] || (S.hold[id] = { n: 0, cost: 0 });
  h.n += n;
  h.cost += cost + fee;
  return { n, fish: -(cost + fee), fee };
}
export function sell(S, id, n) {
  const h = S.hold[id];
  n = Math.min(Math.floor(n), h?.n || 0);
  if (!(n > 0)) return null;
  const got = Math.round(n * S.px[id]);
  const fee = feeOf(got);
  const part = (h.cost * n) / h.n;
  if (h.div) h.div -= (h.div * n) / h.n;
  h.cost -= part;
  h.n -= n;
  const left = !h.n ? Math.round(h.pend || 0) : 0; // 配息 still waiting to be reinvested
  if (!h.n) delete S.hold[id];
  return { n, fish: got - fee + left, fee, gain: Math.round(got - fee - part + left) };
}

const OVER_MAIL = /^stock-over-/;
// ---- the menu box ----
export function createStocks({ save, clock, thoughts, mail, onChange }) {
  const dayNow = () => Math.floor((clock.total - RULES.open) / 1440);
  const S = () => {
    if (!save.data.stocks) save.update({ stocks: freshMarket((Math.random() * 2 ** 31) | 0, dayNow()) });
    return save.data.stocks;
  };
  let box = null;
  let block = () => ''; // 阿咪銀行: no buying while a loan is out (bank.js)
  let open = null; // the share whose buttons are showing
  function persist() { save.update({ stocks: S() }); save.flush(); onChange?.(); if (box?.classList.contains('show')) render(box); }
  // catch up to today (a market that was never looked at has still been trading)
  function tick() {
    const s = S();
    const m = dayNow();
    if (m <= s.m) return;
    const lines = [];
    let cash = 0;
    let over = 0;
    const from = Math.max(s.m + 1, m - 60);
    for (let d = from; d <= m; d++) { const o = stepMarket(s, d); cash += o.cash; over += o.over; lines.push(...o.lines); }
    if (cash) save.addFish(cash);
    over = Math.round(over);
    if (over > 0 && mail) {
      // one letter a day; what is still unclaimed in the box rolls into the new one
      const waiting = Math.round(mail.drop((x) => OVER_MAIL.test(x.id)).reduce((a, o) => a + (o.claimed ? 0 : o.letter.gifts?.find((g) => g.kind === 'fish')?.n || 0), 0));
      const n = over + waiting;
      const when = from < m ? `第 ${from + 1}～${m + 1} 天` : `第 ${m + 1} 天`;
      mail.post({ id: `stock-over-${m}`, title: `股市超額（${when}）`, from: '貓咪股市', date: `第 ${clock.day} 天`,
        body: [`持股市值最高 ${RULES.cap} 條。${when}超過的部分（漲價、配息）已照當天股價賣出，不收手續費：${over} 條。`,
          waiting ? `信箱裡還沒領的 ${waiting} 條也一起放進這封信。` : '', `一共 ${n} 條小魚乾，按「領取」收下。`].filter(Boolean).join('<br>'),
        gifts: [{ kind: 'fish', n }] });
      lines.push(`持股超過 ${RULES.cap}，多出的 ${over} 條寄到信箱了。`);
    } else if (over > 0) save.addFish(over);
    persist();
    if (lines.length) thoughts.say(lines.slice(-2).join(' '));
  }
  const spark = (h, up) => {
    if (!h || h.length < 2) return '';
    const lo = Math.min(...h);
    const hi = Math.max(...h);
    const pts = h.map((v, i) => `${((i / (h.length - 1)) * 58 + 1).toFixed(1)},${(19 - ((v - lo) / (hi - lo || 1)) * 18).toFixed(1)}`).join(' ');
    return `<svg class="st-spark" viewBox="0 0 60 20" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${up ? '#d0402f' : '#2f8f5b'}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };
  function render(el) {
    box = el;
    tick();
    const s = S();
    const fish = save.data.fish;
    const total = Math.round(worth(s));
    const paid = Math.round(Object.values(s.hold).reduce((a, h) => a + h.cost, 0));
    // 配息 goes straight into the wallet, so the price gain alone looked tiny (James 2026-12-05:
    // 「放一千塊過了25天才轉14塊？」 was the price only). Show the dividends the holdings have paid too.
    const divs = Math.round(Object.values(s.hold).reduce((a, h) => a + (h.div || 0), 0));
    const sign = (v) => `${v >= 0 ? '+' : ''}${v}`;
    const rows = STOCKS.map((k) => {
      const p = s.px[k.id];
      const h = s.hist[k.id] || [];
      const prev = h.length > 1 ? h[h.length - 2] : p;
      const ch = prev ? ((p - prev) / prev) * 100 : 0;
      const up = ch >= 0;
      const mine = s.hold[k.id];
      const can = block() ? 0 : room(s, k.id, fish);
      const isOpen = open === k.id;
      return `<div class="st-row${isOpen ? ' on' : ''}" data-id="${k.id}">
        <button class="st-head" data-open="${k.id}"><span class="st-name"><b>${k.name}</b><small>${k.what}${mine ? `・持有 ${mine.n} 股` : ''}</small></span>${spark(h, h.length > 1 ? p >= h[0] : true)}<span class="st-px ${up ? 'up' : 'down'}"><b>${p.toFixed(1)}</b><small>${up ? '▲' : '▼'}${Math.abs(ch).toFixed(1)}%</small></span></button>
        ${isOpen ? `<div class="st-trade">${mine ? `<small>平均成本 ${(mine.cost / mine.n).toFixed(1)}・現值 ${Math.round(mine.n * p)} 條（價差 ${sign(Math.round(mine.n * p - mine.cost))}・已領配息 ${Math.round(mine.div || 0)}・合計 <b class="${mine.n * p - mine.cost + (mine.div || 0) >= 0 ? 'up' : 'down'}">${sign(Math.round(mine.n * p - mine.cost + (mine.div || 0)))}</b>）</small>` : `<small>每天配息約 ${(k.div * 100).toFixed(2)}%（自動買回）・買賣各收 1% 手續費</small>`}
          <span>${[1, 10].map((n) => `<button class="chip" data-buy="${n}" ${can >= n ? '' : 'disabled'}>買 ${n}</button>`).join('')}<button class="chip" data-buy="${can}" ${can > 0 ? '' : 'disabled'}>買到滿${can > 0 ? `（${can}）` : ''}</button></span>
          <span>${[1, 10].map((n) => `<button class="chip" data-sell="${n}" ${(mine?.n || 0) >= n ? '' : 'disabled'}>賣 ${n}</button>`).join('')}<button class="chip" data-sell="${mine?.n || 0}" ${mine?.n ? '' : 'disabled'}>全賣</button></span></div>` : ''}
      </div>`;
    }).join('');
    el.innerHTML = `<p class="side-head"><b>貓咪股市</b><small>每天早上 9 點開盤跳一次價。有賺有賠，別把飯錢都放進來。</small></p>
      <p class="st-sum"><span>持股市值 <b>${total}</b> / ${RULES.cap}</span><span>價差 ${sign(total - paid)}・已領配息 ${divs}・合計 <b class="${total - paid + divs >= 0 ? 'up' : 'down'}">${sign(total - paid + divs)}</b></span><span>每天配息・自動複利</span></p>
      ${block() ? `<p class="st-news">🏦 ${block()}</p>` : ''}
      ${(s.paper || []).slice(0, 2).map((n) => `<p class="st-news ${n.sign > 0 ? 'up' : 'down'}">${n.sign > 0 ? '📈' : '📉'} ${n.text}<small>${s.m - n.m === 0 ? '今天' : `${s.m - n.m} 天前`}</small></p>`).join('') || '<p class="st-news">📰 今天沒有什麼大新聞。</p>'}
      ${rows}`;
    el.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => { open = open === b.dataset.open ? null : b.dataset.open; render(el); }; });
    el.querySelectorAll('[data-buy]').forEach((b) => { b.onclick = () => trade('buy', b.closest('.st-row').dataset.id, Number(b.dataset.buy)); });
    el.querySelectorAll('[data-sell]').forEach((b) => { b.onclick = () => trade('sell', b.closest('.st-row').dataset.id, Number(b.dataset.sell)); });
  }
  function trade(kind, id, n) {
    const s = S();
    const name = STOCKS.find((k) => k.id === id).name;
    if (kind === 'buy' && block()) { thoughts.say(block()); return; }
    const r = kind === 'buy' ? buy(s, id, n, save.data.fish) : sell(s, id, n);
    if (!r) return;
    save.addFish(r.fish);
    persist();
    thoughts.say(kind === 'buy' ? `買進${name} ${r.n} 股，花了 ${-r.fish} 條（含手續費 ${r.fee}）。` : `賣出${name} ${r.n} 股，拿回 ${r.fish} 條（${r.gain >= 0 ? `賺 ${r.gain}` : `賠 ${-r.gain}`}）。`);
  }
  let wait = 0;
  return {
    render,
    tick: () => tick(),
    setBlock: (f) => { block = f; },
    update(dt) { wait -= dt; if (wait > 0) return; wait = 3; if (save.data.stocks) tick(); },
    get state() { return S(); },
  };
}
