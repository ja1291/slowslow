/* global __BUILD__ */
// 開機守衛 (James 2026-12-05). The night a mistake in one module stopped the game half-way through
// starting up, everything after it never ran: no update reminder, no menu, no 卡點回歸, and on a
// phone's home-screen app the broken page stayed open, so the fix never reached the player by
// itself. This small script is loaded on its own (an error in the game can't stop it): if the game
// has not finished starting, it looks for a newer version and reloads into it, or else offers a
// reload button. It never touches the save.
const MINE = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';
const started = () => !!window.__game;
let asked = false;
let box = null;
async function look() {
  if (started()) { box?.remove(); box = null; return; } // (a slow phone that got there in the end)
  if (MINE === 'dev') return;
  let build = null;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) build = (await r.json()).build;
  } catch { /* offline: ask below */ }
  if (started()) return;
  // a newer version is out: go to it (once per version, so a version that is broken too can't loop)
  let tried = '';
  try { tried = sessionStorage.getItem('slowslow-guard') || ''; } catch { /* private mode */ }
  if (build && build !== MINE && tried !== build) {
    try { sessionStorage.setItem('slowslow-guard', build); } catch { /* fine */ }
    location.reload();
    return;
  }
  if (asked) return;
  asked = true;
  box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99999;background:#fffaf0;color:#4a3b2a;border-radius:16px;padding:18px 20px;box-shadow:0 6px 24px rgba(0,0,0,.25);font:16px/1.6 system-ui,sans-serif;text-align:center;max-width:80vw';
  box.innerHTML = '<div>遊戲沒有順利啟動 🙇<br>進度都還在，請重新載入一次。</div>';
  const b = document.createElement('button');
  b.textContent = '重新載入';
  b.style.cssText = 'margin-top:12px;padding:10px 22px;border:0;border-radius:999px;background:#f2a65a;color:#fff;font:inherit';
  b.onclick = () => location.reload();
  box.appendChild(b);
  document.body.appendChild(box);
}
setTimeout(look, 25000);
setInterval(look, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(look, 3000); });
