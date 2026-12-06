// 貓貓金鋪 (James 2026-12-05: 「新增兩個建設：貓貓金鋪…金鋪是可以買賣黃金（漲跌是股市放大3倍）」).
// A city build in 板橋新莊 (civic.js lot `gold`); once it is built, walking in opens this counter.
//
//   * Gold is sold by the 錢 (3.75 g), about 100 條 a 錢 to begin with. Its price moves once a game
//     day, at the stock market's 09:00 open, by three times that day's average move of the eight
//     shares (stocks.js keeps the average in S.idx). So it follows the market, only louder: a good
//     day for shares is a very good day for gold and the other way round. ±30% a day at most
//     (the market's 漲跌停 ×3).
//   * No dividends, no 配股: just the price.
//   * Like a real 銀樓 the shop buys back a little under the board price and sells a little over
//     (1.5% each way), so trading every day loses money.
//   * Holdings are capped at CAP 條 (by price, when buying), lower than the stock market's 5000
//     because the swings are three times as big.
//
// What that comes to (sim, 400 seeds, docs/DESIGN.md): the price grows about 1% a game day on
// average (more in the first two months), so a full 3000 條 held comes to roughly 30 條 a day, but
// about one week in four is a losing week and the worst weeks lose a third.
import { play } from './sfx.js';
import { rnd } from './stocks.js';

// (James 2026-12-05 「漲幅太小，要賺錢等待太久」, chose 「漲幅 4.5 倍＋價差 0.5%」: rises ×4.5, falls
// still ×3, spread 1.5% → 0.5%. Sim: 1000 for a week ≈ +169 (was 53), losing weeks 18% (was 36%),
// 3000 held ≈ 66 條 a day.) Then 「上限是5000」: cap 3000 → 5000, full ≈ 111 條 a day.
// James 2026-12-06 「黃金儲蓄擴增到一萬」: cap 5000 → 10000, full ≈ 222 條 a day; other rules unchanged.
export const GOLD = { cap: 10000, spread: 0.005, mult: 3, up: 4.5, limit: 0.3, start: 100 };
const round1 = (v) => Math.round(v * 10) / 10;

export function freshGold(seed, m) {
  const px = round1(GOLD.start * (0.95 + 0.1 * rnd(seed, 77)));
  return { m, px, hist: [px], n: 0, cost: 0 };
}
// move the price forward to market day `m`, using the stock market's daily averages
export function stepGold(G, idx, m) {
  const byDay = new Map(idx || []);
  for (let d = G.m + 1; d <= m; d++) {
    const r = Math.max(-GOLD.limit, Math.min(GOLD.limit, (byDay.get(d) || 0) * ((byDay.get(d) || 0) > 0 ? GOLD.up : GOLD.mult)));
    G.px = Math.max(5, round1(G.px * (1 + r)));
    G.hist = [...(G.hist || []), G.px].slice(-15);
  }
  if (m > G.m) G.m = m;
}
export const buyPx = (G) => round1(G.px * (1 + GOLD.spread));
export const sellPx = (G) => round1(G.px * (1 - GOLD.spread));
export function goldRoom(G, fish) {
  const p = buyPx(G);
  const byCap = Math.floor((GOLD.cap - G.n * G.px) / G.px);
  return Math.max(0, Math.min(byCap, Math.floor(fish / p)));
}

export function createGold({ save, stocks, thoughts, panel, onChange, post = null, day = () => '' }) {
  const G = () => save.data.gold || null;
  const body = panel.querySelector('.gold-body');
  let block = () => ''; // 阿咪銀行: no buying while a loan is out (bank.js)
  panel.querySelector('.close').onclick = () => close();
  function persist() { save.update({ gold: G() }); save.flush(); onChange?.(); }
  // catch the price up with the stock market (which keeps itself up to date)
  function tick() {
    stocks.tick();
    const S = stocks.state;
    if (!G()) save.update({ gold: freshGold(S.seed, S.m) });
    const g = G();
    if (S.m > g.m) { stepGold(g, S.idx, S.m); overflow(g); persist(); if (panel.classList.contains('show')) render(); }
  }
  // James 2026-12-06「金價因漲價超過無法存回帳戶裡的話直接寄信給玩家」: when the price carries what is held
  // past the cap, the part over it is bought back at the shop's price and the 小魚乾 come by letter
  function overflow(g) {
    if (!post || !(g.n > 0) || g.n * g.px <= GOLD.cap) return;
    const n = Math.min(g.n, Math.ceil((g.n * g.px - GOLD.cap) / g.px));
    const got = Math.round(n * sellPx(g));
    const part = (g.cost * n) / g.n;
    g.cost -= part;
    g.n -= n;
    if (!g.n) g.cost = 0;
    const gain = Math.round(got - part);
    post({
      id: `gold-over-${g.m}`, title: `金價大漲！超過上限的黃金換成 ${got} 條 🐟`, from: '貓貓金鋪', date: day(),
      body: `您好：\n\n今天金價漲到每錢 ${g.px} 條，您存的黃金超過了 ${GOLD.cap} 條的上限。超過的 ${n} 錢已經照收購價 ${sellPx(g)} 條幫您賣出，共 ${got} 條（${gain >= 0 ? `賺 ${gain}` : `賠 ${-gain}`}），請收下。\n\n剩下 ${g.n} 錢還放在金鋪裡。\n\n貓貓金鋪 敬上`,
      gifts: [{ kind: 'fish', n: got }],
    });
  }
  const spark = (h) => {
    if (!h || h.length < 2) return '';
    const lo = Math.min(...h);
    const hi = Math.max(...h);
    const pts = h.map((v, i) => `${((i / (h.length - 1)) * 118 + 1).toFixed(1)},${(29 - ((v - lo) / (hi - lo || 1)) * 27).toFixed(1)}`).join(' ');
    return `<svg class="gd-spark" viewBox="0 0 120 30" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${h[h.length - 1] >= h[0] ? '#d0402f' : '#2f8f5b'}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };
  function render() {
    const g = G();
    const fish = save.data.fish || 0;
    const h = g.hist || [];
    const prev = h.length > 1 ? h[h.length - 2] : g.px;
    const ch = prev ? ((g.px - prev) / prev) * 100 : 0;
    const up = ch >= 0;
    const can = block() ? 0 : goldRoom(g, fish);
    const worth = Math.round(g.n * sellPx(g));
    const gain = Math.round(worth - g.cost);
    const S = stocks.state;
    const last = (S.idx || []).at(-1);
    body.innerHTML = `
      <div class="gd-board"><span>今日金價（每錢）</span><b class="${up ? 'up' : 'down'}">${g.px.toFixed(1)} <small>${up ? '▲' : '▼'}${Math.abs(ch).toFixed(1)}%</small></b>${spark(h)}</div>
      <p class="gd-why">金價跟著貓咪股市走：股市漲，金價漲 4.5 倍；股市跌，金價跌 3 倍。${last && last[0] === S.m ? `今天股市平均${last[1] >= 0 ? '漲' : '跌'} ${Math.abs(last[1] * 100).toFixed(1)}%。` : ''}每天早上 9 點跟股市一起換價。</p>
      <p class="gd-prices"><span>我們賣出 <b>${buyPx(g).toFixed(1)}</b> 條</span><span>我們收購 <b>${sellPx(g).toFixed(1)}</b> 條</span></p>
      <p class="gd-mine"><span>${g.n ? `你有 <b>${g.n}</b> 錢黃金・賣掉可拿 ${worth} 條（<b class="${gain >= 0 ? 'up' : 'down'}">${gain >= 0 ? '+' : ''}${gain}</b>）` : '你還沒有黃金。'}</span><small>最多存 ${GOLD.cap} 條的黃金</small></p>
      <div class="gd-btns"><span>${[1, 5].map((n) => `<button class="chip" data-buy="${n}" ${can >= n ? '' : 'disabled'}>買 ${n} 錢</button>`).join('')}<button class="chip" data-buy="${can}" ${can > 0 ? '' : 'disabled'}>買到滿${can > 0 ? `（${can}）` : ''}</button></span>
      <span>${[1, 5].map((n) => `<button class="chip" data-sell="${n}" ${g.n >= n ? '' : 'disabled'}>賣 ${n} 錢</button>`).join('')}<button class="chip" data-sell="${g.n}" ${g.n ? '' : 'disabled'}>全賣</button></span></div>
      ${block() ? `<p class="gd-why">🏦 ${block()}</p>` : ''}
      <p class="gd-note">黃金沒有配息，起伏很大，賺得快也賠得快。別把飯錢放進來喔。</p>`;
    body.querySelectorAll('[data-buy]').forEach((b) => { b.onclick = () => trade('buy', Number(b.dataset.buy)); });
    body.querySelectorAll('[data-sell]').forEach((b) => { b.onclick = () => trade('sell', Number(b.dataset.sell)); });
  }
  function trade(kind, n) {
    const g = G();
    if (kind === 'buy') {
      if (block()) { thoughts.say(block()); return; }
      n = Math.min(Math.floor(n), goldRoom(g, save.data.fish || 0));
      if (!(n > 0)) return;
      const cost = Math.round(n * buyPx(g));
      g.n += n;
      g.cost += cost;
      save.addFish(-cost);
      play('pay', cost);
      thoughts.say(`買了 ${n} 錢黃金，花了 ${cost} 條。金光閃閃！`);
    } else {
      n = Math.min(Math.floor(n), g.n);
      if (!(n > 0)) return;
      const got = Math.round(n * sellPx(g));
      const part = (g.cost * n) / g.n;
      g.cost -= part;
      g.n -= n;
      if (!g.n) g.cost = 0;
      save.addFish(got);
      play('coin', 3);
      const gain = Math.round(got - part);
      thoughts.say(`賣了 ${n} 錢黃金，拿回 ${got} 條（${gain >= 0 ? `賺 ${gain}` : `賠 ${-gain}`}）。`);
    }
    persist();
    render();
  }
  function open() { tick(); panel.classList.add('show'); render(); }
  function close() { panel.classList.remove('show'); }
  let wait = 0;
  return {
    open,
    close,
    setBlock: (f) => { block = f; },
    update(dt) { wait -= dt; if (wait > 0) return; wait = 3; if (G()) tick(); },
    get state() { return G(); },
  };
}
