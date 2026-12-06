// 今日頭條 + 房價指數 (James 2026-12-06).
//
// 房價指數:「隨著地區 縫合 捷運的開發 該區域的房價以及房租會漲價 … 最低不低於15% 最高不高於50%」,
// then「新北永遠不可能接近台北的價位，兩邊都要漲，漲多漲少參考現實」. Each district has a 發展分 0–100:
//   * 城市建設 50: the share of the district's city lots built (anybody's, like the district gates)
//   * 縫合計畫 20: the player's own missions that pass through it, 10 each (two fill it)
//   * 捷運     30: the share of its stations that are running
//   A district with no mission or no station spreads those points over the rest, so it can still reach 100.
// Fully developed (100) a district rises by its CAP: 台北市 30–50%, 新北市 15–25% (DIST_CAP below,
// reasoned from 實價登錄: 2016→2025 台北 68.9→104.2 萬/坪, 新北 33.9→59.3 萬/坪; 新北 rose more in
// percent but the gap in money grew, and the game's 新北–台北 gap is much smaller than the real one,
// so here 台北 always rises at least as much). A 新北 district never ends above 萬華's un-risen level.
//
// 何時漲:「房屋漲價前2天會在這邊通知」. Every morning at 07:00 the paper looks at each open district:
// when what it should have risen by is 1% or more above what it has (and nothing is waiting), a rise
// of up to 4% is announced for 07:00 two days later. Prices only go up. What a player paid stays what
// they paid; the rent of a place they own grows with what the district rose after they bought it
// (realty.growOf, landlord.js). 房貸 principal never changes; a higher rent only loosens its 80% cap.
//
// 今日頭條: the menu tile where 音效 was (the sound switch moved next to 視野 in the top bar). A small
// newspaper, one column per kind of news: 房市, 股市, 金價, 城市, and 選舉 waiting for later (James:
// 「未來會有選舉和競爭方式 也會用這邊播報」). 股市 / 金價 news is announced two days ahead too:
// the market is seeded by day, so the paper runs a copy of it forward to see what is coming. Share
// news comes true; 金價 forecasts are an analyst's view and right about three times in four.
import { stepMarket, STOCKS, rnd } from './stocks.js';
import { DISTRICTS } from './civic.js';
import { MRT_STATIONS } from './mrt-data.js';
import { AREA_PRICE, TAIPEI_AREAS } from './realty.js';
import { dateOf } from './clock.js';
import { play } from './sfx.js';

export const DIST_CAP = {
  // 台北市
  wanhua: 0.5, datong: 0.5, jingmei: 0.45, muzha: 0.45, shilin: 0.4, beitou: 0.4, zhongzheng: 0.35, zhongshan: 0.35, daan: 0.3, xinyi: 0.3,
  // 新北市
  home: 0.15, banxin: 0.2, sanchong: 0.15, luzhou: 0.15, tamsui: 0.15, xindian: 0.15, yonghe: 0.2, zhonghe: 0.25, shenkeng: 0.25,
};
// price areas that differ from their district (realty.js LAND_AREA, the 板橋 towers)
const AREA_CAP = { xinzhuang: 0.25, shulin: 0.25, banqiao: 0.15 };
const AREA_DEV = { xinzhuang: 'banxin', shulin: 'banxin', banqiao: 'banxin' };
const WANHUA_LEVEL = 1.2; // 萬華 before any rise (AREA_PRICE): no 新北 district climbs past it
// 縫合計畫 missions → the districts they pass through (stitch.js MISSIONS; 捷運路網規劃 is the MRT's own gate)
export const MISSION_DISTRICTS = {
  bus: ['home', 'banxin', 'sanchong'], bike1: ['banxin', 'sanchong'], wall: ['sanchong'], bike2: ['sanchong', 'luzhou'], bike3: ['luzhou', 'tamsui'],
  bike4: ['sanchong', 'datong'], mural: ['datong'], zyBus: ['yonghe', 'zhonghe'], xdBike: ['yonghe', 'xindian'], bitanWalk: ['xindian'],
  ggLink: ['xindian', 'zhongzheng'], forestGreen: ['zhongzheng', 'daan'], hzBike: ['yonghe', 'wanhua'], jmBike: ['yonghe', 'jingmei'],
  xianjiWalk: ['jingmei'], mzBus: ['muzha'], skWalk: ['shenkeng'],
};
export const HL = { at: 7 * 60, lead: 2, vary: [-0.035, 0.05], floor: 0.15, min: 0.01, keep: 80, hist: 30, goldOdds: 0.75, goldMin: 0.05, w: { civic: 50, stitch: 20, mrt: 30 } };
const CATS = [
  { k: 'house', name: '房市', icon: '🏠' },
  { k: 'stock', name: '股市', icon: '📈' },
  { k: 'gold', name: '金價', icon: '🪙' },
  { k: 'city', name: '城市', icon: '🏙️' },
  { k: 'vote', name: '選舉', icon: '🗳️' },
];
const pct = (v, d = 0) => `${(v * 100).toFixed(d)}%`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dname = (d) => DISTRICTS[d]?.name || d;
const capOf = (d) => DIST_CAP[d] ?? 0.15;
// how many rises take a district from nothing to its top: +15% → 5, +30% → 9, +50% → 15
export const riseCount = (d) => Math.round(5 + ((capOf(d) - 0.15) / 0.35) * 10);
const hashId = (t) => { let h = 7; for (const ch of String(t)) h = (h * 31 + ch.charCodeAt(0)) % 1000003; return h; };

// ---- the pictures (James: 「請設計漲跌的示意圖 以及各種新聞示意圖」). Red = up, green = down (台股). ----
const UP = '#d0402f';
const DOWN = '#2f8f5b';
export function arrowSvg(sign, size = 18) {
  const c = sign > 0 ? UP : sign < 0 ? DOWN : '#9a8f80';
  const path = sign > 0 ? 'M10 3 L17 12 H12.5 V17 H7.5 V12 H3 Z' : sign < 0 ? 'M10 17 L17 8 H12.5 V3 H7.5 V8 H3 Z' : 'M3 8 H17 V12 H3 Z';
  return `<svg class="hl-arrow" width="${size}" height="${size}" viewBox="0 0 20 20" aria-hidden="true"><path d="${path}" fill="${c}"/></svg>`;
}
// a pill: ▲ 3% red, ▼ 2% green
export const movePill = (sign, text) => `<span class="hl-move ${sign > 0 ? 'up' : sign < 0 ? 'down' : 'flat'}">${sign > 0 ? '▲' : sign < 0 ? '▼' : '－'} ${text}</span>`;
export function sparkSvg(vals, w = 64, h = 20) {
  if (!vals || vals.length < 2) return `<svg class="hl-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><line x1="1" y1="${h / 2}" x2="${w - 1}" y2="${h / 2}" stroke="#cfc6b8" stroke-width="1.5" stroke-dasharray="3 3"/></svg>`;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const up = vals[vals.length - 1] >= vals[0];
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * (w - 2) + 1).toFixed(1)},${(h - 2 - ((v - lo) / (hi - lo || 1)) * (h - 4)).toFixed(1)}`);
  const area = `1,${h} ${pts.join(' ')} ${w - 1},${h}`;
  const c = hi === lo ? '#9a8f80' : up ? UP : DOWN;
  return `<svg class="hl-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polygon points="${area}" fill="${c}" opacity="0.12"/><polyline points="${pts.join(' ')}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
// one small drawing per kind of story (all hand-drawn shapes, no outside pictures)
const PIC = {
  // a house with an arrow over the roof
  house: (sign) => `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#fbeee0"/><path d="M14 26 L30 13 L46 26 V41 H14 Z" fill="#f6d8b8" stroke="#b0733f" stroke-width="2" stroke-linejoin="round"/><path d="M10 27 L30 10 L50 27" fill="none" stroke="#b8473a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="26" y="30" width="8" height="11" rx="1" fill="#b0733f"/><rect x="17" y="29" width="6" height="5" fill="#fff" stroke="#b0733f"/><rect x="37" y="29" width="6" height="5" fill="#fff" stroke="#b0733f"/>${sign ? `<g transform="translate(44 3)">${sign > 0 ? `<path d="M9 0 L18 10 H12.5 V18 H5.5 V10 H0 Z" fill="${UP}"/>` : `<path d="M9 18 L18 8 H12.5 V0 H5.5 V8 H0 Z" fill="${DOWN}"/>`}</g>` : ''}</svg>`,
  // a calendar page saying 2 天後
  soon: () => `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#fff3d9"/><rect x="14" y="8" width="36" height="34" rx="5" fill="#fff" stroke="#c9a46a" stroke-width="2"/><rect x="14" y="8" width="36" height="10" rx="5" fill="#e8603a"/><rect x="14" y="14" width="36" height="4" fill="#e8603a"/><circle cx="23" cy="8" r="2.2" fill="#7a5a3a"/><circle cx="41" cy="8" r="2.2" fill="#7a5a3a"/><text x="32" y="36" text-anchor="middle" font-size="15" font-weight="800" fill="#b8473a" font-family="sans-serif">+2</text></svg>`,
  // candles going up or down
  stock: (sign) => {
    const c = sign >= 0 ? UP : DOWN;
    const bars = sign >= 0 ? [[12, 30, 8], [22, 26, 10], [32, 20, 12], [42, 12, 16]] : [[12, 12, 14], [22, 18, 12], [32, 24, 10], [42, 30, 8]];
    return `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#eef3f8"/><path d="M8 40 H56" stroke="#b9c4cf" stroke-width="1.5"/>${bars.map(([x, y, h]) => `<line x1="${x + 3}" y1="${y - 4}" x2="${x + 3}" y2="${y + h + 4}" stroke="${c}" stroke-width="1.5"/><rect x="${x}" y="${y}" width="6" height="${h}" rx="1" fill="${c}"/>`).join('')}<polyline points="${sign >= 0 ? '9,38 25,30 37,26 54,10' : '9,10 25,20 37,26 54,38'}" fill="none" stroke="#3d4a5a" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 4"/></svg>`;
  },
  // gold bars with a sparkle
  gold: (sign) => `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#fff6d6"/><path d="M10 38 L15 28 H31 L36 38 Z" fill="#f0c040" stroke="#b8862a" stroke-width="1.5" stroke-linejoin="round"/><path d="M28 38 L33 28 H49 L54 38 Z" fill="#f6cf55" stroke="#b8862a" stroke-width="1.5" stroke-linejoin="round"/><path d="M19 27 L24 17 H40 L45 27 Z" fill="#ffd86a" stroke="#b8862a" stroke-width="1.5" stroke-linejoin="round"/><path d="M50 6 L52 11 L57 13 L52 15 L50 20 L48 15 L43 13 L48 11 Z" fill="#fff" stroke="#e0b030"/>${sign ? `<g transform="translate(4 4)">${sign > 0 ? `<path d="M7 0 L14 8 H10 V14 H4 V8 H0 Z" fill="${UP}"/>` : `<path d="M7 14 L14 6 H10 V0 H4 V6 H0 Z" fill="${DOWN}"/>`}</g>` : ''}</svg>`,
  // a skyline with a crane
  build: () => `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#e9f2e4"/><rect x="8" y="22" width="10" height="20" fill="#9fb7c9"/><rect x="20" y="14" width="12" height="28" fill="#b8c9d6"/><rect x="34" y="26" width="9" height="16" fill="#9fb7c9"/><path d="M46 42 V10 M46 10 H60 M46 10 L40 14 M56 10 V20" stroke="#e0a030" stroke-width="2.5" stroke-linecap="round"/><rect x="53" y="20" width="6" height="5" fill="#e0a030"/><path d="M4 42 H60" stroke="#7bb36a" stroke-width="3"/></svg>`,
  // a little train at a platform
  mrt: () => `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#e6eef9"/><rect x="10" y="14" width="44" height="20" rx="7" fill="#fff" stroke="#3f7fd0" stroke-width="2"/><rect x="15" y="18" width="9" height="7" rx="2" fill="#bcd3f0"/><rect x="27" y="18" width="9" height="7" rx="2" fill="#bcd3f0"/><rect x="39" y="18" width="10" height="7" rx="2" fill="#bcd3f0"/><rect x="10" y="28" width="44" height="3" fill="#3f7fd0"/><circle cx="20" cy="36" r="3" fill="#3d4a5a"/><circle cx="44" cy="36" r="3" fill="#3d4a5a"/><path d="M4 41 H60" stroke="#8a96a6" stroke-width="2"/></svg>`,
  // a bike path along a river
  stitch: () => `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#e6f4f1"/><path d="M0 38 C16 32 30 42 64 34 V48 H0 Z" fill="#9ccbe0"/><path d="M0 30 C18 24 34 34 64 26" stroke="#e8c070" stroke-width="5" fill="none"/><circle cx="24" cy="20" r="5" fill="none" stroke="#3d4a5a" stroke-width="2"/><circle cx="38" cy="20" r="5" fill="none" stroke="#3d4a5a" stroke-width="2"/><path d="M24 20 L30 12 L38 20 M30 12 H35 M28 12 L26 9" stroke="#e8603a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  // a ballot box (選舉, later)
  vote: () => `<svg viewBox="0 0 64 48" class="hl-pic" aria-hidden="true"><rect x="0" y="0" width="64" height="48" rx="8" fill="#f3ecf8"/><rect x="16" y="20" width="32" height="22" rx="3" fill="#fff" stroke="#8a6fb0" stroke-width="2"/><rect x="26" y="19" width="12" height="3" rx="1" fill="#8a6fb0"/><path d="M27 4 H41 V20 H27 Z" fill="#fff" stroke="#b8a6d0" stroke-width="1.5" transform="rotate(8 34 12)"/><path d="M30 11 L33 14 L38 8" stroke="#e8603a" stroke-width="2" fill="none" transform="rotate(8 34 12)"/><text x="32" y="36" text-anchor="middle" font-size="9" font-weight="700" fill="#8a6fb0" font-family="sans-serif">選</text></svg>`,
};
export const picOf = (n) => (PIC[n.pic] || PIC[n.cat] || PIC.house)(n.sign || 0);

export function createHeadlines({ save, clock, civic, stitch, mrt, stocks, gold, realty, thoughts, panel, badge, onChange }) {
  const body = panel.querySelector('.news-body');
  let tab = 'all';
  const N = () => {
    const n = save.data.news || (save.data.news = {});
    if (n.seed == null) n.seed = (Math.random() * 2 ** 31) | 0; // this save's own luck for each house
    n.prog = n.prog || {};
    n.cool = n.cool || {}; // district → the first day the next rise may be announced // district → what it has risen by, as a share of its CAP (0–1)
    n.pend = n.pend || []; // [{ d, step, at, ann }]: a rise announced on day `ann`, applied at 07:00 of day `at`
    n.hist = n.hist || {}; // district → [[day, index]]
    n.parts = n.parts || {}; // district → { c, s, t } last seen (city news when they move)
    n.items = n.items || [];
    return n;
  };
  const today = () => Math.floor((clock.total - HL.at) / 1440); // paper day (changes at 07:00)
  const persist = () => { save.update({ news: N() }); };

  // ---- the 發展分 ----
  const openD = (d) => d === 'home' || !!civic.districtOpen?.(d);
  const lotsOf = (d) => civic.lots.filter((l) => l.district === d && !l.bonus);
  const stationsOf = (d) => Object.values(MRT_STATIONS).filter((s) => s.areas.includes(d));
  const missionsOf = (d) => Object.keys(MISSION_DISTRICTS).filter((m) => MISSION_DISTRICTS[m].includes(d));
  function partsOf(d) {
    const lots = lotsOf(d);
    const built = lots.filter((l) => civic.built(l.id)).length;
    const ms = missionsOf(d);
    const done = (stitch?.state?.done || []).filter((m) => ms.includes(m)).length;
    const st = stationsOf(d);
    const runs = st.filter((s) => mrt?.stationRuns?.(s.key)).length;
    return { built, lots: lots.length, done, ms: ms.length, runs, st: st.length };
  }
  function scoreOf(d) {
    if (!openD(d)) return { score: 0, c: 0, s: 0, t: 0, W: 1, p: partsOf(d) };
    const p = partsOf(d);
    const c = p.lots ? p.built / p.lots : 1;
    const s = p.ms ? Math.min(1, p.done / 2) : null;
    const t = p.st ? p.runs / p.st : null;
    const W = HL.w.civic + (s == null ? 0 : HL.w.stitch) + (t == null ? 0 : HL.w.mrt);
    const score = (HL.w.civic * c + (s == null ? 0 : HL.w.stitch * s) + (t == null ? 0 : HL.w.mrt * t)) / W;
    return { score, c, s, t, W, p };
  }
  const index = (d, prog = N().prog[d] || 0) => Math.round(100 * (1 + capOf(d) * prog) * 10) / 10;

  // what a house / plot has risen by (realty.js reads this through setUp)
  function devOf(p) { return p.type === 'apt' ? 'banxin' : p.district || AREA_DEV[p.area] || p.area || 'home'; }
  function upOf(p) {
    const d = devOf(p);
    const area = p.type === 'apt' ? 'banqiao' : p.area || p.district || 'home';
    const prog = N().prog[d] || 0;
    if (!prog) return 0;
    // (James 2026-12-06「房屋漲幅不能全都一樣 最大值的浮動在-3.5~5之間，期間的漲幅雖然小 但要是隨機」):
    // each place's own top rise is the area's ±(−3.5…+5) points, never under 15%; and it gets there on its
    // own curve (prog^k, k 0.75–1.35), so two houses in one district rise by different amounts each time
    const r1 = rnd(N().seed, hashId(p.id), 1);
    const r2 = rnd(N().seed, hashId(p.id), 2);
    const top = Math.max(HL.floor, (AREA_CAP[area] ?? capOf(d)) + HL.vary[0] + (HL.vary[1] - HL.vary[0]) * r1);
    let up = top * Math.pow(prog, 0.75 + 0.6 * r2);
    // 新北 never climbs past 萬華's level before it rose (James「新北永遠不可能接近台北的價位」)
    if (!TAIPEI_AREAS.has(area) && d !== 'wanhua') up = Math.min(up, Math.max(0, WANHUA_LEVEL / (AREA_PRICE[area] || 1) - 1));
    return up;
  }
  realty.setUp(upOf);

  // ---- a day of news ----
  function add(n, item) { n.items.unshift(item); if (n.items.length > HL.keep) n.items.length = HL.keep; }
  const dayName = (m) => `第 ${m + 1} 天`;
  // the market run forward on a copy: what breaks on market day `m` (the paper day and the market day
  // are the same calendar day: the paper comes at 07:00, the market opens at 09:00)
  function peek(m) {
    const S = stocks.state;
    if (!S || S.m >= m) return null;
    const c = JSON.parse(JSON.stringify(S));
    for (let d = c.m + 1; d <= m; d++) stepMarket(c, d);
    const news = (c.paper || []).filter((x) => x.m === m);
    const idx = (c.idx || []).find(([d]) => d === m)?.[1] || 0;
    return { news, idx, seed: S.seed };
  }
  function forecast(n, m, quiet, target = m + HL.lead) {
    if (n.items.some((x) => x.fc === target)) return;
    const f = peek(target);
    if (!f) return;
    for (const x of f.news) {
      const s = STOCKS.find((q) => q.id === x.id);
      add(n, { m, cat: 'stock', sign: x.sign, pre: target, fc: target, title: `${s?.name || ''}${x.sign > 0 ? '利多' : '利空'}消息`, body: `預告：${dayName(target)}開盤，${x.text}。`, quiet });
    }
    // 金價 = the day's share move ×3 (×4.5 up), gold.js; an analyst's view, right three times in four
    const r = Math.max(-0.3, Math.min(0.3, f.idx * (f.idx > 0 ? 4.5 : 3)));
    if (Math.abs(r) >= HL.goldMin) {
      const right = rnd(f.seed, target, 4242) < HL.goldOdds;
      const sign = (r > 0 ? 1 : -1) * (right ? 1 : -1);
      add(n, { m, cat: 'gold', sign, pre: target, fc: target, title: sign > 0 ? '分析師：金價看漲' : '分析師：金價看跌', body: `${dayName(target)}的金價，分析師認為會${sign > 0 ? '大漲' : '大跌'}（準確率大約七成五）。`, quiet });
    }
    if (!n.items.some((x) => x.fc === target)) n.items.push({ m, cat: 'none', fc: target, hidden: true }); // (looked: nothing)
  }
  function step(n, m, quiet) {
    // 1. rises announced two days ago take effect this morning
    const due = n.pend.filter((x) => x.at <= m);
    n.pend = n.pend.filter((x) => x.at > m);
    const moved = new Set();
    for (const x of due) {
      const before = index(x.d);
      n.prog[x.d] = Math.min(1, (n.prog[x.d] || 0) + x.step);
      const after = index(x.d);
      moved.add(x.d);
      add(n, { m, cat: 'house', sign: 1, d: x.d, title: `${dname(x.d)}房價今天起平均上漲 ${(after - before).toFixed(1)}%`, body: `${dname(x.d)}房價指數 ${before.toFixed(1)} → ${after.toFixed(1)}。每間房子漲多少不一樣；已經買的房子，房租跟著漲，買價不變。`, quiet });
    }
    // 2. what each district is worth now; announce what is coming
    for (const d of Object.keys(DIST_CAP)) {
      const sc = scoreOf(d);
      const last = n.parts[d] || { c: 0, s: 0, t: 0, built: 0, runs: 0, done: 0 };
      if (!quiet && openD(d)) {
        if (sc.p.built > (last.built || 0)) add(n, { m, cat: 'city', sign: 1, pic: 'build', d, title: `${dname(d)}又有 ${sc.p.built - (last.built || 0)} 項建設完工`, body: `${dname(d)}的城市建設已經蓋好 ${sc.p.built}／${sc.p.lots} 項。`, quiet });
        if (sc.p.runs > (last.runs || 0)) add(n, { m, cat: 'city', sign: 1, pic: 'mrt', d, title: `捷運通到${dname(d)}了`, body: `${dname(d)}有 ${sc.p.runs}／${sc.p.st} 個捷運站通車。`, quiet });
        if (sc.p.done > (last.done || 0)) add(n, { m, cat: 'city', sign: 1, pic: 'stitch', d, title: `縫合計畫接通${dname(d)}`, body: `經過${dname(d)}的縫合計畫完成 ${sc.p.done} 項。`, quiet });
      }
      n.parts[d] = { built: sc.p.built, runs: sc.p.runs, done: sc.p.done };
      const have = (n.prog[d] || 0) + n.pend.filter((x) => x.d === d).reduce((a, x) => a + x.step, 0);
      const gap = sc.score - have;
      if (n.pend.some((x) => x.d === d) || m < (n.cool[d] || 0) || gap * capOf(d) < HL.min - 1e-9) continue;
      // (James 2026-12-06「以建設完畢的也要分5-15次漲到頂」「期間的漲幅雖然小 但要是隨機」): the way to the
      // top is cut into 5 (a +15% district) … 15 (+50%) rises; each one is that share ×0.6–1.4 at random,
      // and after it lands the next waits 0–2 more days, so a rise comes every 2–4 days
      const steps = riseCount(d);
      const size = (1 / steps) * (0.6 + 0.8 * rnd(n.seed, m, hashId(d), 7));
      const stepP = gap - size < 0.25 / steps ? gap : size; // (no crumb left over at the end)
      n.pend.push({ d, step: stepP, at: m + HL.lead, ann: m });
      n.cool[d] = m + HL.lead + Math.floor(rnd(n.seed, m, hashId(d), 8) * 3);
      const to = index(d, have + stepP);
      add(n, { m, cat: 'house', sign: 1, pic: 'soon', d, pre: m + HL.lead, title: `${dname(d)}房價後天平均要漲 ${(to - index(d, have)).toFixed(1)}%`, body: `預告：${dayName(m + HL.lead)}早上 7 點起，${dname(d)}的房價和房租上漲，指數 ${index(d, have).toFixed(1)} → ${to.toFixed(1)}。想買${dname(d)}的房子，現在買比較便宜。`, quiet });
    }
    // 3. the index history (for the little lines)
    for (const d of Object.keys(DIST_CAP)) {
      const h = (n.hist[d] = n.hist[d] || []);
      if (!h.length || h[h.length - 1][0] !== m) h.push([m, index(d)]);
      if (h.length > HL.hist) h.splice(0, h.length - HL.hist);
    }
    // 4. 股市 / 金價 two days ahead (only for days still to come)
    stocks.tick?.();
    forecast(n, m, quiet);
    if (moved.size) realty.redrawWhere?.((p) => moved.has(devOf(p)));
  }
  function tick() {
    const n = N();
    const m = today();
    if (n.m == null) {
      // first paper: take stock without a flood of city news, then announce from today
      n.m = m - 1;
      for (const d of Object.keys(DIST_CAP)) { const p = scoreOf(d).p; n.parts[d] = { built: p.built, runs: p.runs, done: p.done }; }
      n.read = m - 1;
    }
    if (m <= n.m) return false;
    const from = Math.max(n.m + 1, m - 40);
    const before = n.items.length ? n.items[0] : null;
    for (let d = from; d <= m; d++) {
      step(n, d, d < m - 1);
    }
    // (tomorrow's market too, when yesterday's paper never came out)
    forecast(n, m, false, m + 1);
    n.m = m;
    persist();
    const fresh = n.items.filter((x) => x.m === m && !x.hidden);
    const head = fresh.find((x) => x.cat === 'house' && x.pre) || fresh.find((x) => x.cat === 'house') || null;
    if (head && head !== before) { thoughts?.say(`📰 今日頭條：${head.title}`); play?.('mail'); }
    refreshBadge();
    onChange?.();
    if (panel.classList.contains('show')) render();
    return true;
  }
  const unread = () => N().items.filter((x) => !x.hidden && x.m > (N().read ?? -1)).length;
  function refreshBadge() { if (badge) badge.textContent = unread() ? String(Math.min(99, unread())) : ''; }

  // ---- the paper ----
  const ago = (m) => { const k = today() - m; return k <= 0 ? '今天' : k === 1 ? '昨天' : `${k} 天前`; };
  function itemHtml(x, big = false) {
    const tag = x.pre != null && x.pre > today() ? `<em class="hl-pre">預告・${x.pre - today() === 1 ? '明天' : x.pre - today() === 2 ? '後天' : dayName(x.pre)}</em>` : '';
    return `<article class="hl-item ${big ? 'big' : ''} ${x.sign > 0 ? 'up' : x.sign < 0 ? 'down' : ''}">${picOf(x)}<div><b>${tag}${esc(x.title)}</b><p>${esc(x.body)}</p><small>${ago(x.m)}</small></div></article>`;
  }
  function houseBoard() {
    const ds = Object.keys(DIST_CAP).filter(openD);
    const rows = ds.map((d) => {
      const sc = scoreOf(d);
      const idx = index(d);
      const h = (N().hist[d] || []).slice(-14).map((x) => x[1]);
      const pend = N().pend.find((x) => x.d === d);
      const W = sc.W;
      const seg = (v, w, cls) => (v == null ? '' : `<i class="${cls}" style="width:${((w / W) * v * 100).toFixed(1)}%"></i>`);
      const room = (w, n) => ((capOf(d) * (w / W)) / n) * 100;
      const hint = [];
      if (sc.p.built < sc.p.lots) hint.push(`再蓋 1 項建設 +${room(HL.w.civic, sc.p.lots).toFixed(1)}%`);
      if (sc.p.st && sc.p.runs < sc.p.st) hint.push(`再通 1 站捷運 +${room(HL.w.mrt, sc.p.st).toFixed(1)}%`);
      if (sc.p.ms && sc.p.done < 2) hint.push(`完成 1 項縫合 +${room(HL.w.stitch, 2).toFixed(1)}%`);
      return `<li class="hl-dist"><div class="hl-drow"><b>${dname(d)}</b><span class="hl-city">${TAIPEI_AREAS.has(d) ? '台北' : '新北'}</span><span class="hl-idx">${idx.toFixed(1)}</span>${movePill(idx > 100 ? 1 : 0, `${(idx - 100).toFixed(1)}%`)}${sparkSvg(h)}</div>
        <div class="hl-bar" title="發展分 ${Math.round(sc.score * 100)}">${seg(sc.c, HL.w.civic, 'c')}${seg(sc.s, HL.w.stitch, 's')}${seg(sc.t, HL.w.mrt, 't')}</div>
        <small>發展 ${Math.round(sc.score * 100)} 分・最高 +${Math.round(capOf(d) * 100)}%${pend ? `・<span class="hl-soon">${pend.at - today() <= 1 ? '明天' : '後天'}再漲</span>` : ''}${hint.length ? `<br>${hint.join('・')}` : ''}</small></li>`;
    });
    return `<div class="hl-legend"><span><i class="c"></i>建設</span><span><i class="s"></i>縫合</span><span><i class="t"></i>捷運</span></div><ul class="hl-dists">${rows.join('')}</ul>`;
  }
  function stockBoard() {
    const S = stocks.state;
    if (!S) return '<p class="hl-none">還沒打開過貓咪股市。</p>';
    const rows = STOCKS.map((s) => { const h = (S.hist?.[s.id] || []).slice(-10); const p0 = h.length > 1 ? h[h.length - 2] : S.px[s.id]; const ch = p0 ? S.px[s.id] / p0 - 1 : 0; return `<li><b>${s.name}</b><span>${S.px[s.id]}</span>${movePill(Math.sign(Math.round(ch * 1000)), pct(Math.abs(ch), 1))}${sparkSvg(h, 48, 16)}</li>`; });
    return `<ul class="hl-ticks">${rows.join('')}</ul>`;
  }
  function goldBoard() {
    const G = save.data.gold;
    if (!G) return `<p class="hl-none">${civic.built?.('gold') ? '到貓貓金鋪看金價。' : '貓貓金鋪蓋好後才能買賣黃金。'}</p>`;
    const h = G.hist || [];
    const p0 = h.length > 1 ? h[h.length - 2] : G.px;
    const ch = p0 ? G.px / p0 - 1 : 0;
    return `<div class="hl-goldrow"><span>每錢</span><b>${G.px}</b>${movePill(Math.sign(Math.round(ch * 1000)), pct(Math.abs(ch), 1))}${sparkSvg(h.slice(-14), 72, 22)}</div>`;
  }
  function column(c) {
    const items = N().items.filter((x) => x.cat === c.k && !x.hidden).slice(0, c.k === 'house' ? 6 : 5);
    const board = c.k === 'house' ? houseBoard() : c.k === 'stock' ? stockBoard() : c.k === 'gold' ? goldBoard() : '';
    const empty = c.k === 'vote' ? `<article class="hl-item soon">${PIC.vote()}<div><b>敬請期待</b><p>之後的選舉和各種競賽，都會在這裡播報。</p></div></article>` : items.length ? '' : `<p class="hl-none">這幾天沒有${c.name}新聞。</p>`;
    return `<section class="hl-col hl-${c.k}"><h4>${c.icon} ${c.name}</h4>${board}${items.map((x) => itemHtml(x)).join('')}${empty}</section>`;
  }
  function render() {
    tick();
    const n = N();
    const m = today();
    const dt = dateOf(m + 1);
    const top = n.items.find((x) => !x.hidden && x.m === m && x.cat === 'house' && x.pre) || n.items.find((x) => !x.hidden && x.m === m) || null;
    const tabs = [{ k: 'all', name: '全部' }, ...CATS].map((c) => `<button class="tab ${tab === c.k ? 'on' : ''}" data-k="${c.k}">${c.icon ? `${c.icon} ` : ''}${c.name}</button>`).join('');
    body.innerHTML = `<div class="hl-mast"><b>慢慢日報</b><span>${dayName(m)}・${dt.month} 月${dt.partName}・早上 7 點出刊</span></div>
      ${top ? `<div class="hl-top">${itemHtml(top, true)}</div>` : '<p class="hl-none">今天風平浪靜，沒有頭條。</p>'}
      <div class="tabs hl-tabs">${tabs}</div>
      <div class="hl-cols">${CATS.filter((c) => tab === 'all' || tab === c.k).map(column).join('')}</div>`;
    body.querySelectorAll('.hl-tabs .tab').forEach((b) => { b.onclick = () => { tab = b.dataset.k; render(); }; });
  }
  function open(k = null) {
    if (k) tab = k;
    panel.classList.add('show');
    render();
    N().read = today();
    persist();
    refreshBadge();
  }
  function close() { panel.classList.remove('show'); }
  panel.querySelector('.close').onclick = () => close();
  let wait = 0;
  refreshBadge();
  return {
    update(dt) { wait -= dt; if (wait > 0) return; wait = 2; tick(); },
    open, close, render, tick, index, scoreOf, upOf, devOf, unread,
    get state() { return N(); },
    // for the 慢慢房屋 list: the district's index and whether a rise is coming
    indexOfProp: (p) => index(devOf(p)),
    districtOf: devOf,
    nameOf: dname,
    pendingOf: (d) => N().pend.find((x) => x.d === d) || null,
    openDistricts: () => Object.keys(DIST_CAP).filter(openD),
    debug: {
      // jump: run the paper for the next k mornings (the clock is not moved)
      days: (k = 1) => { const n = N(); for (let i = 0; i < k; i++) { n.m += 1; step(n, n.m, false); } persist(); refreshBadge(); if (panel.classList.contains('show')) render(); },
      peek,
    },
  };
}
