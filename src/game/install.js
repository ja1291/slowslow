// "加到主畫面" (James 2026-12-04): the game installs as an app with 小咪's face as the icon.
// Chrome / Edge / Android: the browser's own install prompt. iPhone / iPad (Safari has no
// prompt): how to do it from the share menu. Already running as an app: say so.

export function setupInstall({ button, help, fold = (on) => help.classList.toggle('show', on) }) {
  let deferred = null;
  const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', () => { deferred = null; show('裝好了！主畫面上有小咪的臉，點它就能玩。'); });
  function show(html) {
    help.innerHTML = `<p>${html}</p><button class="chip" data-x>好</button>`;
    fold(true);
    help.querySelector('[data-x]').onclick = () => fold(false);
  }
  button.onclick = async () => {
    if (help.classList.contains('show') && !help._folding) { fold(false); return; } // a second tap folds it (James 2026-12-04)
    if (standalone()) { show('現在就是 App 模式了。'); return; }
    if (deferred) {
      deferred.prompt();
      const r = await deferred.userChoice.catch(() => null);
      deferred = null;
      if (r?.outcome === 'accepted') show('裝好了！主畫面上有小咪的臉。');
      return;
    }
    if (ios) { show('iPhone / iPad：用 Safari 打開這頁，點下方的「分享」按鈕 <b>⬆︎</b>，往下找「加入主畫面」，再按「加入」。'); return; }
    show('瀏覽器網址列右邊如果有「安裝」圖示，按它就能裝。Android 的 Chrome：右上角 ⋮ →「加到主畫面」或「安裝應用程式」。');
  };
}
