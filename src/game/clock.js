// Game time (James 2026-12-04). One game minute is two real seconds, so a game hour is two real
// minutes and a whole day is 48 real minutes (an in-game workday with a commute fits in about
// 20 real minutes). The clock only runs while the game is open, so nothing is missed while you're
// away. At night, while the cat sleeps, time runs 40× faster until 7:00. Lala's day (meals,
// bedtime) and the cat's workday follow this clock.

export const SEC_PER_MIN = 2; // real seconds per game minute
const START = 7 * 60 + 30; // day 1 starts at 07:30

// 季節與節日 (James 2026-12-05): a game calendar. A game day is one 旬 (上旬／中旬／下旬), so a
// month is 3 game days and a year 36 (about 29 hours of play): festivals come round often enough
// to see. Day 1 is 3月上旬 (spring). The festivals sit on their traditional (lunar) months.
const PARTS = ['上旬', '中旬', '下旬'];
export const FESTIVALS = {
  sweep: { name: '年前大掃除', month: 12, part: 2, icon: '🧹' },
  cny: { name: '春節', month: 1, part: 0, icon: '🧧' },
  duanwu: { name: '端午節', month: 5, part: 0, icon: '🐉' },
  moon: { name: '中秋節', month: 8, part: 1, icon: '🥮' },
  // (James 2026-12-05 聖誕節也要: 12月下旬 is 年前大掃除 already, so one 旬 earlier)
  xmas: { name: '聖誕節', month: 12, part: 1, icon: '🎄' },
};
export function dateOf(day) {
  const n = day - 1;
  const month = ((2 + Math.floor(n / 3)) % 12) + 1;
  const part = n % 3;
  const year = Math.floor((n + 6) / 36) + 1; // the year turns at 1月上旬 (春節)
  const season = month >= 2 && month <= 4 ? 'spring' : month >= 5 && month <= 7 ? 'summer' : month >= 8 && month <= 10 ? 'autumn' : 'winter';
  const fest = Object.entries(FESTIVALS).find(([, f]) => f.month === month && f.part === part)?.[0] || null;
  return { month, part, partName: PARTS[part], year, season, fest };
}
const SEASON_ICON = { spring: '🌸', summer: '🌻', autumn: '🍁', winter: '⛄' };
const SEASON_NAME = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };

export function createClock({ save }) {
  if (!save.data.clock) save.update({ clock: { min: START } });
  const C = () => save.data.clock;
  const listeners = [];
  let lastHour = Math.floor(C().min / 60);
  // 陪睡快轉 (James 2026-12-06, 午後陪街貓睡午覺): while set, time runs `speed`× until game minute `to`
  let ff = null;
  return {
    // dt real seconds; `sleeping`: the cat is asleep (fast-forward through the night)
    update(dt, { sleeping = false } = {}) {
      const h = this.hour;
      const night = h >= 21 || h < 7;
      if (ff && C().min >= ff.to) ff = null;
      const speed = ff ? ff.speed : sleeping && night ? 40 : 1;
      C().min += (dt / SEC_PER_MIN) * speed;
      if (ff && C().min > ff.to) C().min = ff.to;
      const hr = Math.floor(C().min / 60);
      if (hr !== lastHour) {
        lastHour = hr;
        for (const f of listeners) f(this);
      }
    },
    onHour(f) { listeners.push(f); },
    fastTo(to, speed = 40) { ff = to > C().min ? { to, speed } : null; },
    stopFast() { ff = null; },
    get fast() { return !!ff; },
    get total() { return C().min; }, // game minutes since the start
    get day() { return Math.floor(C().min / 1440) + 1; }, // 1, 2, 3…
    get hour() { return Math.floor((C().min % 1440) / 60); },
    get minute() { return Math.floor(C().min % 60); },
    get dayMin() { return C().min % 1440; }, // minutes since midnight
    get date() { return dateOf(this.day); },
    get festival() { return dateOf(this.day).fest; },
    // the date on the main screen (James 2026-12-05): season, month and 旬, the festival if one is
    // on, then the time of day
    label() {
      const h = this.hour;
      const icon = h >= 6 && h < 17 ? '☀️' : h >= 17 && h < 19 ? '🌇' : '🌙';
      const d = dateOf(this.day);
      const f = d.fest ? FESTIVALS[d.fest] : null;
      return `${f ? f.icon : SEASON_ICON[d.season]} ${d.month}月${d.partName}${f ? `・${f.name}` : ''} ${icon}${String(h).padStart(2, '0')}:${String(this.minute).padStart(2, '0')}`;
    },
    seasonName: () => SEASON_NAME[dateOf(Math.floor(C().min / 1440) + 1).season],
    // jump (testing)
    set(day, h, m = 0) { C().min = (day - 1) * 1440 + h * 60 + m; lastHour = Math.floor(C().min / 60); },
  };
}
