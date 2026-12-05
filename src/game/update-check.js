// New version reminder (James 2026-12-04): the page checks version.json every few minutes and
// whenever it comes back to the foreground. If the deploy is newer than what's running, a banner
// asks the player to reload; the button saves first.

/* global __BUILD__ */
const MINE = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';

export function startUpdateCheck({ banner, button, later, beforeReload, toast }) {
  if (MINE === 'dev') return { check: async () => 'latest' };
  let shown = false;
  let snoozeUntil = 0;
  // force: the 檢查更新 button (James 2026-12-05) looks even after 等一下, and says what it found:
  // 'new' | 'latest' | 'offline'
  async function check(force = false) {
    if (MINE === 'dev') return 'latest';
    if (!force && (shown || Date.now() < snoozeUntil)) return 'skip';
    if (!navigator.onLine) return 'offline';
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return 'offline';
      const { build } = await r.json();
      if (build && build !== MINE) {
        shown = true;
        banner.classList.add('show');
        return 'new';
      }
      return 'latest';
    } catch { return 'offline'; }
  }
  button.onclick = async () => {
    button.disabled = true;
    button.textContent = '存檔中…';
    try { await beforeReload?.(); } catch { /* reload anyway */ }
    location.reload();
  };
  later.onclick = () => { banner.classList.remove('show'); shown = false; snoozeUntil = Date.now() + 10 * 60 * 1000; };
  // (James 2026-12-05 「我怎麼都沒看到遊戲跳出更新提醒」: every minute now instead of every three,
  // the first look 8 seconds in, and again whenever the game comes back to the front)
  setInterval(() => check(), 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('focus', () => check());
  window.addEventListener('online', () => check());
  setTimeout(() => check(), 8 * 1000);
  // just reloaded into a newer version: say so, so the player knows the update came through
  try {
    const last = localStorage.getItem('slowslow-build');
    localStorage.setItem('slowslow-build', MINE);
    if (last && last !== MINE) setTimeout(() => toast?.('✨ 已更新到最新版本'), 2500);
  } catch { /* private mode: no note */ }
  return { check };
}
