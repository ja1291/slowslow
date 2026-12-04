/* global __BUILD__ */
// 回報問題 (James 2026-12-04). Two ways a report reaches the Firebase console (collection `reports`):
// - by itself: the first time each kind of error happens in a session (an error in a frame, or one
//   the page didn't catch), at most 6 a session, with what the cat was doing at that moment;
// - by the player: 選單 → 🐞 回報問題, a few words about what happened, with the same context and
//   the errors seen so far.
// Nothing personal goes in: the account id (not the e-mail), the device's browser line, the screen.

const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';
const MAX_AUTO = 6;

export function createReporter({ cloud, context, say }) {
  const seen = [];
  const sent = new Set();
  let autoN = 0;
  const trim = (t, n) => String(t || '').slice(0, n);
  function base(kind) {
    let ctx = {};
    try { ctx = context(); } catch (e) { ctx = { contextError: trim(e?.message, 200) }; }
    return {
      kind,
      build: BUILD,
      ua: trim(navigator.userAgent, 160),
      screen: `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio || 1}`,
      standalone: !!(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone),
      ctx: JSON.stringify(ctx).slice(0, 3000),
    };
  }
  // an error from anywhere: remembered, and sent once per kind
  function error(e, where = 'frame') {
    const msg = trim(e?.message || e, 300);
    const key = `${where}:${msg}`;
    const stack = trim(e?.stack, 1200);
    if (!seen.some((s) => s.key === key)) {
      seen.push({ key, where, msg, stack, t: Date.now() });
      if (seen.length > 20) seen.shift();
    }
    if (sent.has(key) || autoN >= MAX_AUTO) return;
    sent.add(key);
    autoN++;
    cloud.report({ ...base('auto'), where, msg, stack });
  }
  window.addEventListener('error', (ev) => error(ev.error || ev.message, 'page'));
  window.addEventListener('unhandledrejection', (ev) => error(ev.reason, 'promise'));

  async function send(text) {
    const r = { ...base('user'), text: trim(text, 600), errors: JSON.stringify(seen.slice(-8)).slice(0, 6000) };
    const ok = await cloud.report(r);
    say?.(ok ? '回報送出了，謝謝你！' : '回報沒送出去（網路不穩？），等一下再試一次。');
    return ok;
  }
  return { error, send, get errors() { return seen.slice(); } };
}
