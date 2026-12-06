// 賣房子 (James 2026-12-06:「房屋能買應該要能賣 但賣出去的金額要怎麼設定」; he picked 仲介費 4% +
// 短期轉手稅 on a card, then set the tax himself:「未滿7天50% 7-21 25% 21以上不扣」).
//
//   * Sold at today's market price: the 房價指數 rise and the house's own share of it included
//     (realty.js `price`), not what was paid. A plot with its shell built adds the shell (1200, the
//     same value 當房東 uses); rooms added to a house add 80% of what they cost.
//   * 仲介費: 4% of the price, always.
//   * 轉手稅 (like 房地合一稅, on the gain only): held under 7 game days 50%, 7–20 days 25%, 21 or
//     more nothing. Gain = price − what was paid (+ the shell and rooms at what they cost). Places
//     bought before selling existed have no purchase day: they count as held long.
//   * A 房貸 on the house is cleared first from the money (阿咪銀行's early-payoff rule), the rest
//     is the cat's. A let house is sold with its tenant (that morning's rent was already paid).
//   * Not the 三合院, not the house 拉拉 and 高市長 live in, not the house the cat is standing in.
//   * Furniture inside goes to the 三合院's storage. The place goes back on sale at 慢慢房屋.
import { EXPANSIONS } from './expand.js';
import { HOUSE_GRADES } from './realty.js';

export const SELL = { fee: 0.04, shell: 1200, rooms: 0.8, tax: [[7, 0.5], [21, 0.25]] };
export const taxRate = (held) => (held == null ? 0 : (SELL.tax.find(([d]) => held < d)?.[1] ?? 0));

export function createSell({ save, clock, realty, bank, onSold }) {
  const prop = (id) => realty.props.find((p) => p.id === id);
  // why this place cannot be sold now ('' = it can)
  function why(id) {
    const p = prop(id);
    if (!p || !realty.owned(id) || id === 'home') return '這裡不能賣';
    if (realty.family === id) return '拉拉和高市長住在這裡，先請他們搬家';
    if (String(realty.active).split(':')[0] === id) return '小咪還在屋裡，先出門再賣';
    return '';
  }
  function quote(id) {
    const p = prop(id);
    if (!p) return null;
    const o = save.data.realty?.owned?.[id] || {};
    const came = HOUSE_GRADES[p.grade]?.rooms || [];
    let rooms = 0;
    for (const [k, x] of Object.entries(EXPANSIONS[id] || {})) if (realty.hasRoom(id, k) && !came.includes(k)) rooms += x.fish || 0;
    const shell = p.type === 'land' && o.built ? SELL.shell : 0;
    const market = p.price;
    const value = market + shell + Math.round(rooms * SELL.rooms);
    const cost = (o.paid ?? p.price) + shell + rooms;
    const gain = Math.max(0, value - cost);
    const held = o.day != null ? clock.day - o.day : null;
    const rate = taxRate(held);
    const fee = Math.round(value * SELL.fee);
    const tax = Math.round(gain * rate);
    const debt = bank?.houseDebt?.(id) || 0;
    const net = Math.max(0, value - fee - tax - debt);
    return { id, name: p.name, market, shell, rooms: Math.round(rooms * SELL.rooms), value, paid: o.paid ?? null, gain, held, rate, fee, tax, debt, net, let: !!save.data.realty?.rent?.[id] };
  }
  function sell(id) {
    if (why(id)) return null;
    const q = quote(id);
    if (!q) return null;
    if (q.debt) bank.settleHouse(id);
    const moved = realty.release(id);
    if (moved < 0) return null;
    save.addFish(q.net);
    save.flush();
    q.moved = moved;
    onSold?.(id, q);
    return q;
  }
  return { why, quote, sell };
}
