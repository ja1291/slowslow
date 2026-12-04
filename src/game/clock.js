// Game time (James 2026-12-04). One game minute is two real seconds, so a game hour is two real
// minutes and a whole day is 48 real minutes (an in-game workday with a commute fits in about
// 20 real minutes). The clock only runs while the game is open, so nothing is missed while you're
// away. At night, while the cat sleeps, time runs 40× faster until 7:00. Lala's day (meals,
// bedtime) and the cat's workday follow this clock.

export const SEC_PER_MIN = 2; // real seconds per game minute
const START = 7 * 60 + 30; // day 1 starts at 07:30

export function createClock({ save }) {
  if (!save.data.clock) save.update({ clock: { min: START } });
  const C = () => save.data.clock;
  const listeners = [];
  let lastHour = Math.floor(C().min / 60);
  return {
    // dt real seconds; `sleeping`: the cat is asleep (fast-forward through the night)
    update(dt, { sleeping = false } = {}) {
      const h = this.hour;
      const night = h >= 21 || h < 7;
      const speed = sleeping && night ? 40 : 1;
      C().min += (dt / SEC_PER_MIN) * speed;
      const hr = Math.floor(C().min / 60);
      if (hr !== lastHour) {
        lastHour = hr;
        for (const f of listeners) f(this);
      }
    },
    onHour(f) { listeners.push(f); },
    get total() { return C().min; }, // game minutes since the start
    get day() { return Math.floor(C().min / 1440) + 1; }, // 1, 2, 3…
    get hour() { return Math.floor((C().min % 1440) / 60); },
    get minute() { return Math.floor(C().min % 60); },
    get dayMin() { return C().min % 1440; }, // minutes since midnight
    label() {
      const h = this.hour;
      const icon = h >= 6 && h < 17 ? '☀️' : h >= 17 && h < 19 ? '🌇' : '🌙';
      return `${icon} 第${this.day}天 ${String(h).padStart(2, '0')}:${String(this.minute).padStart(2, '0')}`;
    },
    // jump (testing)
    set(day, h, m = 0) { C().min = (day - 1) * 1440 + h * 60 + m; lastHour = Math.floor(C().min / 60); },
  };
}
