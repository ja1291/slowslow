// New version reminder (James 2026-12-04): the page checks version.json every few minutes and
// whenever it comes back to the foreground. If the deploy is newer than what's running, a banner
// asks the player to reload; the button saves first.

/* global __BUILD__ */
const MINE = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';

export function startUpdateCheck({ banner, button, later, beforeReload }) {
  if (MINE === 'dev') return;
  let shown = false;
  let snoozeUntil = 0;
  async function check() {
    if (shown || Date.now() < snoozeUntil || !navigator.onLine) return;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const { build } = await r.json();
      if (build && build !== MINE) {
        shown = true;
        banner.classList.add('show');
      }
    } catch { /* offline: try again later */ }
  }
  button.onclick = async () => {
    button.disabled = true;
    button.textContent = '存檔中…';
    try { await beforeReload?.(); } catch { /* reload anyway */ }
    location.reload();
  };
  later.onclick = () => { banner.classList.remove('show'); shown = false; snoozeUntil = Date.now() + 15 * 60 * 1000; };
  setInterval(check, 3 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('online', check);
  setTimeout(check, 20 * 1000);
  return { check };
}
