/* global __BUILD__ */
// 回報問題 (James 2026-12-04). Two ways a report reaches the Firebase console (collection `reports`):
// - by itself: the first time each kind of error happens in a session (an error in a frame, or one
//   the page didn't catch), at most 6 a session, with what the cat was doing at that moment;
// - by the player: 選單 → 🐞 回報問題, a few words about what happened, with the same context and
//   the errors seen so far.
// Nothing personal goes in: the account id (not the e-mail), the device's browser line, the screen.
// Each report is also passed to Discord through the relay Worker (relay/report-relay.js) so James
// hears about it right away; a player's report can carry a small screenshot, which only goes to
// Discord (Firestore keeps the words and the context).
import { REPORT_RELAY } from './cloud-config.js';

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
    const r = { ...base('auto'), where, msg, stack };
    cloud.report(r);
    relay(r);
  }
  // to Discord; true when the Worker says it went through
  async function relay(r) {
    if (!REPORT_RELAY) return false;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 12000);
      // text/plain keeps it a simple request (no CORS preflight)
      const res = await fetch(REPORT_RELAY, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ ...r, uid: cloud.user?.uid || '' }), signal: ctl.signal });
      clearTimeout(t);
      return res.ok;
    } catch { return false; }
  }
  window.addEventListener('error', (ev) => error(ev.error || ev.message, 'page'));
  window.addEventListener('unhandledrejection', (ev) => error(ev.reason, 'promise'));

  async function send(text, shot) {
    const r = { ...base('user'), text: trim(text, 600), errors: JSON.stringify(seen.slice(-8)).slice(0, 6000) };
    // done as soon as either one says it arrived (Firestore can take its time on a slow line)
    const ok = await new Promise((res) => {
      let left = 2;
      const one = (v) => { if (v) res(true); else if (--left === 0) res(false); };
      cloud.report(r).then(one, () => one(false));
      relay(shot ? { ...r, shot } : r).then(one, () => one(false));
    });
    say?.(ok ? '回報送出了，謝謝你！' : '回報沒送出去（網路不穩？），等一下再試一次。');
    return ok;
  }
  // 對帳異常 (James 2026-12-05): the game's books do not add up. Sent quietly, like an automatic
  // error (the relay posts it to Discord); the player is not told. The log goes in `errors`
  // (the reports rules only take the fields a report already has), newest first.
  function audit({ title, detail, lines }) {
    const recent = (lines || []).slice().reverse();
    let log = '';
    for (const l of recent) { if (log.length + l.length + 1 > 5900) break; log += `${l}\n`; }
    const r = { ...base('auto'), where: 'audit', msg: trim(title, 200), stack: trim(`${detail}\n— 最近的紀錄（新→舊）—\n${log}`, 1200), errors: log };
    cloud.report(r);
    relay(r);
  }
  return { error, send, audit, get errors() { return seen.slice(); } };
}

// the game picture as a small JPEG (longest side 960 px), taken when the report panel opens so the
// panel itself isn't in it. The renderer keeps its drawing buffer, so the canvas can be read any time.
export function snapshot(canvas, max = 960) {
  try {
    const k = Math.min(1, max / Math.max(canvas.width, canvas.height));
    const c = document.createElement('canvas');
    c.width = Math.round(canvas.width * k);
    c.height = Math.round(canvas.height * k);
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } catch { return null; }
}
