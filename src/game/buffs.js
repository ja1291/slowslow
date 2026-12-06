// 限時加成 (James 2026-12-05, 聖誕老人亂送禮): a wish to 聖誕老公公 can grant a buff that lasts a
// few game days. save.data.buffs = { key: game minute it ends }. Any module asks buffOn(key);
// main.js calls initBuffs once the clock exists and shows what's running next to the clock.
//   outdoorSpeed  — 小咪 moves twice as fast outdoors (needs.js)
//   familyHunger  — 拉拉 and 高市長 get hungry half as fast (lala.js, gao.js)

export const BUFFS = {
  outdoorSpeed: { icon: '🏃', name: '身體健康', text: '室外移動速度 ×2' },
  familyHunger: { icon: '🤫', name: '家人別吵', text: '家人肚子餓的速度減半' },
  // 求籤 (James 2026-12-06, temple.js): a good fortune lasts until midnight that day
  luckFish: { icon: '🎣', name: '籤：漁獲', text: '稀有魚上鉤的機會 ×2，不會釣到垃圾' },
  luckScratch: { icon: '🎫', name: '籤：財運', text: '今天刮刮樂可以多刮一張' },
  luckHeart: { icon: '💕', name: '籤：家和', text: '拉拉、高市長的好感多加五成（不算每日上限）' },
};

let save = null;
let clock = null;
export function initBuffs(s, c) { save = s; clock = c; }

const ends = () => save?.data.buffs || {};
export function buffLeft(key) {
  if (!clock) return 0;
  return Math.max(0, (ends()[key] || 0) - clock.total); // game minutes
}
export const buffOn = (key) => buffLeft(key) > 0;

// a second wish for the same buff adds to what is left
export function grantBuff(key, days) {
  if (!save || !clock || !BUFFS[key]) return;
  const b = save.data.buffs || (save.data.buffs = {});
  b[key] = Math.max(b[key] || 0, clock.total) + days * 1440;
  save.update({ buffs: b });
}

// until a given game minute (a same-day buff ends at midnight: clock.day * 1440)
export function grantBuffUntil(key, end) {
  if (!save || !clock || !BUFFS[key]) return;
  const b = save.data.buffs || (save.data.buffs = {});
  b[key] = Math.max(b[key] || 0, end);
  save.update({ buffs: b });
}

// what's running, for the HUD: [{ key, icon, name, text, days }] where days is rounded up
export function activeBuffs() {
  return Object.keys(BUFFS).filter(buffOn).map((key) => ({ key, ...BUFFS[key], days: Math.ceil(buffLeft(key) / 1440) }));
}
