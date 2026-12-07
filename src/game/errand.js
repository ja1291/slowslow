import { play } from './sfx.js';
import { MATERIALS } from './furniture.js';

// 跑跑腿 (James 2026-12-05): 「蓋房子或建設缺材料的時候 列出缺項後會問玩家要不要請「跑跑腿」幫他買，
// 服務費是花費的5%。跑跑腿只要等待5秒就會抵達」. Anywhere building work is short of materials
// (walls / doors / floors, the 施工預覽, courtyard, farm, basement, a new house's shell) calls
// offerErrand(need): it lists what is missing at the 五金行's price, adds 5%, and asks. Yes pays
// 小魚乾 now and the materials arrive 5 real seconds later. A run in progress is kept in the save
// (save.data.errand) so closing the game in those seconds doesn't lose it.

export const ERRAND_FEE = 0.05;
export const ERRAND_WAIT = 5000; // ms
let ctx = null;
let timer = 0;

export function initErrand(c) {
  ctx = c;
  const e = ctx.save.data.errand;
  if (e) arriveIn(Math.max(300, e.at - Date.now()));
}

// what is missing of `need` ({ wood: 4, … }) and what the run would cost
export function errandQuote(need) {
  const m = ctx?.save.data.mats || {};
  const lack = Object.entries(need || {}).filter(([k, n]) => MATERIALS[k] && (m[k] || 0) < n).map(([k, n]) => [k, n - (m[k] || 0)]);
  const goods = lack.reduce((a, [k, n]) => a + n * MATERIALS[k].price, 0);
  const fee = goods ? Math.max(1, Math.ceil(goods * ERRAND_FEE)) : 0;
  return { lack, goods, fee, total: goods + fee };
}

// returns true when it asked (the caller has nothing more to say).
// `then` is called when the materials arrive while the page is still open. `resume` ({ kind, … },
// plain data) is kept in the save with the run, for a page reloaded before they arrive: then the
// function registered with onErrandResume(kind, fn) is called with it instead. A run without
// `resume` is saved exactly as before. (James 2026-12-06 三合院擴建: the second floor's start, with
// the chosen stair place, survives a reload.)
export function offerErrand(need, { then, resume } = {}) {
  if (!ctx) return false;
  const q = errandQuote(need);
  if (!q.lack.length) return false;
  if (ctx.save.data.errand) { ctx.say('跑跑腿還在路上，等一下下就到！'); return true; }
  const list = q.lack.map(([k, n]) => `${MATERIALS[k].name} ${n}（${n * MATERIALS[k].price} 條）`).join('、');
  const fish = ctx.save.data.fish;
  const text = `🛵 材料不夠，還差：<br><b>${list}</b><br>要請「跑跑腿」幫你去五金行買嗎？<br>材料 ${q.goods} 條＋服務費 ${q.fee} 條（5%）＝ <b>${q.total} 條</b>，5 秒就送到。${fish < q.total ? `<br><span class="warn">小魚乾持有 ${fish} 條，不夠付。</span>` : ''}`;
  ctx.confirm(text, () => run(q, then, resume), null, { yes: fish < q.total ? '小魚乾不夠' : `請跑跑腿（${q.total} 條）`, no: '不用了' });
  return true;
}

function run(q, then, resume) {
  const { save } = ctx;
  if (save.data.errand) return;
  if (save.data.fish < q.total) { ctx.say(`小魚乾不夠，跑跑腿要 ${q.total} 條。`); return; }
  save.addFish(-q.total);
  save.data.errand = { at: Date.now() + ERRAND_WAIT, mats: Object.fromEntries(q.lack), ...(resume ? { resume } : {}) };
  save.update({ errand: save.data.errand });
  save.flush?.();
  ctx.onChange?.();
  play('pay', q.total);
  ctx.say('跑跑腿出發了！5 秒後送到 🛵');
  pendingThen = then;
  arriveIn(ERRAND_WAIT);
}

let pendingThen = null;
const resumers = new Map(); // kind → fn(resume)
let orphan = null; // a resume that arrived before its kind was registered
export function onErrandResume(kind, fn) {
  resumers.set(kind, fn);
  if (orphan?.kind === kind) { const r = orphan; orphan = null; fn(r); }
}
function arriveIn(ms) {
  clearTimeout(timer);
  timer = setTimeout(arrive, ms);
}
function arrive() {
  const { save } = ctx;
  const e = save.data.errand;
  if (!e) return;
  const m = save.data.mats || (save.data.mats = {});
  for (const [k, n] of Object.entries(e.mats)) m[k] = (m[k] || 0) + n;
  save.data.errand = null;
  save.update({ mats: m, errand: null });
  save.flush?.();
  play('doorbell');
  ctx.say(`跑跑腿送到了：${Object.entries(e.mats).map(([k, n]) => `${MATERIALS[k].name} ${n}`).join('、')}。可以繼續施工了！`);
  ctx.onChange?.();
  const t = pendingThen;
  pendingThen = null;
  if (t) t();
  else if (e.resume) { const fn = resumers.get(e.resume.kind); if (fn) fn(e.resume); else orphan = e.resume; }
}
