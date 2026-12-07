// 作息守護 (James 2026-12-07 「那只單純做禁玩時段和每日時數上限好了」): protects sleep and young
// players with exactly two things, both on this device only (no accounts, no cloud locking):
//
//  1. 禁玩時段 — a night window (default 22:30–06:30). 15, 5 and 1 minutes before it 小咪 yawns and
//     拉拉 says it's nearly bedtime; when it starts the game saves, the screen turns into the family's
//     night (windows going dark, 小咪 curled up asleep) with 「明天見」 and when play opens again.
//  2. 每日時數 — optional daily play time (default 平日 1.5 h, 假日 3 h). Counted only while the page
//     is on screen and not blocked; reminders at 10, 3 and 1 minute left, then the same night screen.
//
// Settings live in localStorage under their own key, NOT in the save: restoring a cloud save, 從頭開始
// or a snapshot can't switch them off. A 4-digit 家長密碼 protects changing them and lets a parent
// give 15/30 more minutes from the night screen. The first time the game opens on a device it asks
// once who plays here; adults just tap 「我是大人」 and nothing changes for them.
//
// Clock: the device's own clock (James). The latest time ever seen is remembered; if the device time
// is set back more than 3 minutes while the guard is on, play stops until the clock is right again
// (or a parent enters the PIN). While blocked, main.js stops calling frame(), so the game clock, rent,
// hunger and everything else simply wait — no punishment for going to bed.

const KEY = 'slowslow.guard.v1';
const TOL = 3 * 60 * 1000; // clock set back further than this = rolled back
const DEF = () => ({
  on: false,
  asked: false,
  pin: null, // hash of the 4 digits
  curfew: { on: true, from: '22:30', to: '06:30' },
  cap: { on: false, weekday: 90, weekend: 180 }, // minutes
  used: { day: '', sec: 0, extra: 0 },
  maxSeen: 0,
  tz: null, // the family's time zone (minutes, as getTimezoneOffset) fixed when the parent saves
  setAt: 0, // when a parent last saved the settings: the newest copy wins (this device / the save)
  snooze: 0, // parent's 「再玩一下」 during the night window: until this time
  warned: {},
});

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const toMin = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return ((h || 0) * 60 + (m || 0)) % 1440; };
const nowMin = (d) => d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
export const inWindow = (m, from, to) => (from === to ? false : from < to ? m >= from && m < to : m >= from || m < to);
const weekend = (d) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
export const hm = (min) => { min = Math.max(0, Math.round(min)); const h = Math.floor(min / 60); const m = min % 60; return h ? (m ? `${h} 小時 ${m} 分` : `${h} 小時`) : `${m} 分鐘`; };
// not cryptography, just so the digits are not readable in storage
const hash = (pin) => { let h = 2166136261; for (const c of `slowslow:${pin}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && typeof d === 'object') {
      const b = DEF();
      const hhmm = (v, dv) => (/^\d{2}:\d{2}$/.test(v) ? v : dv);
      if (d.curfew) { d.curfew.from = hhmm(d.curfew.from, b.curfew.from); d.curfew.to = hhmm(d.curfew.to, b.curfew.to); }
      return { ...b, ...d, curfew: { ...b.curfew, ...d.curfew }, cap: { ...b.cap, ...d.cap }, used: { ...b.used, ...d.used }, warned: d.warned || {} };
    }
  } catch { /* private mode */ }
  return DEF();
}

const LALA_BED = (t) => [`拉拉：「快 ${t} 囉，該準備睡覺了～」`, '拉拉：「再玩一下下就要刷牙洗臉喔。」', '拉拉：「時間差不多了，明天再繼續好嗎？」'];
const CAP_LINES = ['拉拉：「今天玩得差不多囉，把手上的事收個尾吧。」', '拉拉：「眼睛要休息一下了，快收尾喔。」'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function createGuard({ save = null, onBlock = () => {}, onWarn = () => {}, say = () => {} } = {}) {
  let S = load();
  // ---------- 跟著存檔走 (James 2026-12-07 「跟著存檔走…主要是防止同一個帳號有漏洞可繞」) ----------
  // The parent's settings and today's used time are also kept in the save (`guard`, `guardUsed`),
  // so they travel with the Google account's cloud save: another phone, another browser or
  // clearing the site data brings the lock back as soon as the account's save is loaded. Whichever
  // copy a parent saved last (setAt) wins; used time is the larger of the two for the same day.
  const CONF = ['on', 'pin', 'curfew', 'cap', 'tz', 'setAt'];
  function absorb(d) {
    if (!d) return false;
    let changed = false;
    const g = d.guard;
    if (g && (g.setAt || 0) > (S.setAt || 0)) {
      for (const k of CONF) if (g[k] !== undefined) S[k] = JSON.parse(JSON.stringify(g[k]));
      S.asked = true;
      changed = true;
    }
    const u = d.guardUsed;
    if (u && u.day) {
      if (u.day > (S.used.day || '')) { S.used = { day: u.day, sec: u.sec || 0, extra: u.extra || 0 }; changed = true; }
      else if (u.day === S.used.day && ((u.sec || 0) > S.used.sec + 1 || (u.extra || 0) > (S.used.extra || 0))) {
        S.used.sec = Math.max(S.used.sec, u.sec || 0);
        S.used.extra = Math.max(S.used.extra || 0, u.extra || 0);
        changed = true;
      }
    }
    return changed;
  }
  function toSave() {
    if (!save) return;
    const g = {};
    for (const k of CONF) g[k] = S[k];
    const cur = save.data.guard;
    if (!cur || (cur.setAt || 0) < (S.setAt || 0)) save.update({ guard: JSON.parse(JSON.stringify(g)) });
    const u = save.data.guardUsed;
    if (S.used.day && (!u || u.day !== S.used.day || Math.abs((u.sec || 0) - S.used.sec) >= 10 || (u.extra || 0) !== (S.used.extra || 0))) save.update({ guardUsed: { day: S.used.day, sec: Math.round(S.used.sec), extra: S.used.extra || 0 } });
  }
  if (save) absorb(save.data);

  // ---------- 時間檢查 (James 2026-12-07 「時間檢查也需要」) ----------
  // When online, the time comes from the web server (the Date header of a tiny request to this
  // site), so setting the phone's clock forward or back no longer moves the curfew. The hours are
  // read in the time zone the parent saved, so changing the phone's time zone doesn't either.
  // Checked at start, every 10 minutes, when the page comes back, and right away when the phone's
  // clock jumps (Date.now() drifting away from performance.now()).
  // 沒網路就不能玩 (James 2026-12-07 「沒網路理論上本來就不能玩不是嗎」): the game itself opens
  // offline (sw.js keeps the last copy, and an open tab keeps running when the Wi-Fi drops), so with
  // 作息守護 on the time MUST come from the server: two failed checks in a row (a few seconds apart)
  // show 小咪 sleeping 「小咪在等網路」; it retries every 15 s and as soon as the phone is online.
  // A parent's PIN can let this session go on without a connection.
  let offset = 0; // server − device, ms
  let serverOk = false;
  let net = 'pending'; // 'pending' (first check running) | 'ok' | 'down'
  let netFails = 0;
  let retry = 0;
  let offlinePass = false;
  let checking = null;
  const drift0 = () => Date.now() - performance.now();
  let drift = drift0();
  async function checkTime() {
    if (checking) return checking;
    checking = (async () => {
      try {
        const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
        const t0 = Date.now();
        const p0 = performance.now();
        const ac = new AbortController();
        const kill = setTimeout(() => ac.abort(), 8000);
        const r = await fetch(`${base}mail.json?time=${t0}`, { method: 'HEAD', cache: 'no-store', signal: ac.signal }).finally(() => clearTimeout(kill));
        const half = (performance.now() - p0) / 2;
        const srv = Date.parse(r.headers.get('date') || '');
        if (!Number.isFinite(srv)) throw new Error('no server time');
        const off = srv + 500 - (t0 + half); // the header is whole seconds: aim for the middle
        offset = Math.abs(off) > 90000 ? off : 0; // within 1.5 min is just a slightly fast phone
        serverOk = true;
        net = 'ok';
        netFails = 0;
        drift = drift0();
        if ((S.maxSeen || 0) > Date.now() + offset) S.maxSeen = Date.now() + offset; // the server's time is right: forget a time from a clock set forward
      } catch {
        netFails++;
        if (netFails >= 2) net = 'down';
        clearTimeout(retry);
        if (S.on) retry = setTimeout(() => checkTime().then(() => tick()), netFails >= 2 ? 15000 : 3000);
      } finally { checking = null; }
    })();
    return checking;
  }
  const trusted = () => Date.now() + offset;
  const tzOf = () => (Number.isFinite(S.tz) ? S.tz : new Date().getTimezoneOffset());
  const wall = (t = trusted()) => new Date(t - tzOf() * 60000); // read with getUTC*: the family's wall clock

  let blocked = null; // null | 'curfew' | 'cap' | 'clock' | 'offline'
  let lastTick = performance.now();
  let dirty = 0;
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* full or private */ } dirty = 0; try { toSave(); } catch { /* save not ready */ } };

  const capMin = (d = wall()) => (weekend(d) ? S.cap.weekend : S.cap.weekday);
  const left = () => (S.cap.on ? capMin() * 60 + (S.used.extra || 0) - S.used.sec : Infinity); // seconds
  // when play opens again, as words
  function resumeText(reason) {
    const d = wall();
    const to = S.curfew.on ? S.curfew.to : '00:00';
    const at = (t) => `${toMin(t) < 720 ? '早上' : ''} ${t}`;
    if (reason === 'curfew') return `${nowMin(d) < toMin(S.curfew.to) ? '今天' : '明天'}${at(S.curfew.to)} 以後`;
    if (reason === 'cap') return S.curfew.on ? `明天${at(to)} 以後` : '明天';
    return '';
  }

  // ---------- the night screen ----------
  const night = document.createElement('div');
  night.id = 'guard-night';
  night.className = 'guard-night';
  night.innerHTML = `
    <div class="gn-sky"><i class="gn-moon"></i>${Array.from({ length: 14 }, (_, i) => `<i class="gn-star" style="left:${(i * 37) % 97}%;top:${(i * 23) % 45 + 3}%;animation-delay:${(i % 5) * 0.6}s"></i>`).join('')}</div>
    <svg class="gn-art" viewBox="0 0 320 170" aria-hidden="true">
      <rect x="0" y="150" width="320" height="20" fill="#1d2338"/>
      <g class="gn-house">
        <rect x="40" y="92" width="60" height="58" fill="#3b3550"/><path d="M34 94 L70 72 L106 94 Z" fill="#7a3a3a"/>
        <rect x="220" y="92" width="60" height="58" fill="#3b3550"/><path d="M214 94 L250 72 L286 94 Z" fill="#7a3a3a"/>
        <rect x="100" y="72" width="120" height="78" fill="#443d5c"/><path d="M90 76 L160 44 L230 76 Z" fill="#8a4040"/>
        <rect x="148" y="114" width="24" height="36" fill="#2a2638"/>
        <rect class="gn-win w1" x="58" y="108" width="24" height="18" rx="2"/>
        <rect class="gn-win w2" x="116" y="94" width="24" height="18" rx="2"/>
        <rect class="gn-win w3" x="180" y="94" width="24" height="18" rx="2"/>
        <rect class="gn-win w4" x="238" y="108" width="24" height="18" rx="2"/>
      </g>
      <g transform="translate(160 150)"><g class="gn-cat">
        <ellipse cx="0" cy="-3" rx="44" ry="9" fill="#e9b9a6"/>
        <ellipse cx="0" cy="-10" rx="26" ry="13" fill="#f4f1ea"/>
        <path d="M18 -12 Q34 -6 22 2 Q8 4 -4 0" fill="#f4f1ea" stroke="#d9d2c6" stroke-width="1"/>
        <circle cx="-18" cy="-14" r="10" fill="#f4f1ea"/>
        <path d="M-26 -20 L-25 -30 L-19 -23 Z M-14 -22 L-10 -31 L-8 -21 Z" fill="#f4f1ea"/>
        <path d="M-23 -14 q2 2 4 0 M-16 -14 q2 2 4 0" stroke="#5a5050" stroke-width="1.2" fill="none" stroke-linecap="round"/>
        <path d="M-40 -6 Q0 -22 40 -6 L42 -2 L-42 -2 Z" fill="#f6c98a" opacity="0.95"/>
      </g></g>
      <g class="gn-z" fill="#fff8e6" font-family="sans-serif" font-weight="700"><text x="140" y="120" font-size="10">z</text><text x="128" y="106" font-size="13">z</text><text x="114" y="90" font-size="16">Z</text></g>
    </svg>
    <div class="gn-card">
      <h2 class="gn-title"></h2>
      <p class="gn-line"></p>
      <p class="gn-when"></p>
      <p class="gn-saved">已經幫你存好檔了 ✓・遊戲裡的時間也會停下來等你</p>
      <button class="gn-parent" type="button">家長</button>
    </div>`;
  document.body.appendChild(night);
  const q = (s) => night.querySelector(s);

  function paint() {
    const r = blocked;
    if (r === 'curfew') {
      q('.gn-title').textContent = '晚安，明天見 🌙';
      q('.gn-line').textContent = '拉拉關了燈，高市長已經在打呼，小咪也窩進被窩裡睡著了。';
      q('.gn-when').textContent = `${resumeText('curfew')}再一起玩`;
    } else if (r === 'cap') {
      q('.gn-title').textContent = '今天玩得好開心！';
      q('.gn-line').textContent = `今天的遊戲時間（${hm(capMin() + (S.used.extra || 0) / 60)}）用完囉，小咪也累了，先去睡個好覺。`;
      q('.gn-when').textContent = `${resumeText('cap')}再來陪小咪`;
    } else if (r === 'offline') {
      q('.gn-title').textContent = '小咪在等網路';
      q('.gn-line').textContent = '開著作息守護的時候，要連上網路才能確認現在幾點。小咪先趴著打個盹，連上網路就會自動繼續。';
      q('.gn-when').textContent = '';
    } else if (r === 'clock') {
      q('.gn-title').textContent = '咦，時鐘怪怪的';
      q('.gn-line').textContent = '這台裝置的時間好像被調回去了，小咪搞不清楚現在幾點。把時間調回正確的就能繼續玩。';
      q('.gn-when').textContent = '';
    }
  }

  function setBlocked(r) {
    if (r === blocked) return;
    const was = blocked;
    blocked = r;
    if (r) {
      if (!was) { try { onBlock(r); } catch (e) { console.warn('guard save', e); } }
      paint();
      night.classList.remove('lit');
      void night.offsetWidth;
      night.classList.add('show', 'lit');
    } else {
      night.classList.remove('show', 'lit');
      closePin();
    }
    store();
  }

  // ---------- the clock check, once a second ----------
  function warnOnce(key, fn) { if (S.warned[key]) return; S.warned[key] = 1; dirty = 1; fn(); }
  function tick() {
    // (performance.now: changing the phone's clock never adds or takes away play time)
    const pn = performance.now();
    const step = Math.max(0, Math.min(3, (pn - lastTick) / 1000)); // a sleeping tab never counts
    lastTick = pn;
    if (save && absorb(save.data)) dirty = 1; // another device's copy came in with the cloud save
    if (!S.on) { if (blocked) setBlocked(null); if (dirty) { store(); toSave(); } return; }
    // the phone's clock jumped while playing: ask the server again
    if (Math.abs(drift0() - drift) > 60000) { drift = drift0(); checkTime().then(() => tick()); }
    const now = trusted();
    const d = wall(now);
    // the clock was set back (only matters when the server can't be asked)
    if (!serverOk && S.maxSeen && now < S.maxSeen - TOL) { setBlocked('clock'); return; }
    if (net === 'down' && !offlinePass) { setBlocked('offline'); return; }
    if (now > S.maxSeen) { S.maxSeen = now; dirty = 1; }
    const day = dayKey(d);
    if (S.used.day !== day) { S.used = { day, sec: 0, extra: 0 }; S.warned = {}; dirty = 1; }
    const m = nowMin(d);
    const from = toMin(S.curfew.from);
    const to = toMin(S.curfew.to);
    let r = null;
    if (S.curfew.on && inWindow(m, from, to) && now >= (S.snooze || 0)) r = 'curfew';
    else if (S.cap.on && left() <= 0) r = 'cap';
    if (!r && !document.hidden) { S.used.sec += step; dirty = 1; }
    // reminders before it happens
    if (!r && S.curfew.on && now >= (S.snooze || 0)) {
      const until = (from - m + 1440) % 1440;
      const k = `c${day}${S.curfew.from}`;
      if (until <= 1) warnOnce(`${k}1`, () => { say('小咪揉揉眼睛：「再一分鐘就要睡覺了……」'); onWarn('curfew', 1); });
      else if (until <= 5) warnOnce(`${k}5`, () => { say(`拉拉：「再五分鐘就熄燈囉，${S.curfew.from} 準時睡覺。」`); onWarn('curfew', 5); });
      else if (until <= 15) warnOnce(`${k}15`, () => { say(pick(LALA_BED(S.curfew.from))); onWarn('curfew', 15); });
    }
    if (!r && S.cap.on && !document.hidden) {
      const l = left() / 60;
      const k = `t${day}${capMin()}${S.used.extra || 0}`;
      if (l <= 1) warnOnce(`${k}1`, () => { say('今天的遊戲時間只剩一分鐘，跟小咪說晚安吧。'); onWarn('cap', 1); });
      else if (l <= 3) warnOnce(`${k}3`, () => { say(`今天的遊戲時間剩 3 分鐘。${pick(CAP_LINES)}`); onWarn('cap', 3); });
      else if (l <= 10) warnOnce(`${k}10`, () => { say(`今天的遊戲時間還有 10 分鐘。${pick(CAP_LINES)}`); onWarn('cap', 10); });
    }
    setBlocked(r);
    if (dirty && (Math.floor(now / 1000) % 10 === 0 || r)) { store(); toSave(); }
  }
  setInterval(tick, 1000);
  setInterval(() => { if (S.on) checkTime(); }, 10 * 60000);
  addEventListener('online', () => { if (S.on) checkTime().then(() => tick()); });
  addEventListener('offline', () => { if (S.on) checkTime().then(() => tick()); });
  if (S.on) checkTime().then(() => tick());
  addEventListener('pagehide', store);
  document.addEventListener('visibilitychange', () => { lastTick = performance.now(); if (document.hidden) { store(); toSave(); } else { if (S.on) checkTime().then(() => tick()); tick(); } });

  // ---------- the 4-digit PIN pad ----------
  let pinBox = null;
  function closePin() { if (pinBox) { pinBox.remove(); pinBox = null; } }
  let fails = 0;
  let lockUntil = 0;
  function askPin(title, sub = '') {
    closePin();
    return new Promise((done) => {
      const box = document.createElement('div');
      box.className = 'ui-scrim guard-scrim guard-pin-scrim';
      box.innerHTML = `<div class="guard-card guard-pin"><h3>${title}</h3><p class="gp-sub">${sub}</p><div class="gp-dots"><i></i><i></i><i></i><i></i></div>
        <div class="gp-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="chip" data-k="${n}">${n}</button>`).join('')}<button type="button" class="chip" data-no>取消</button><button type="button" class="chip" data-k="0">0</button><button type="button" class="chip" data-del>⌫</button></div></div>`;
      document.body.appendChild(box);
      pinBox = box;
      let v = '';
      const dots = box.querySelectorAll('.gp-dots i');
      const show = () => dots.forEach((dt, i) => dt.classList.toggle('on', i < v.length));
      const end = (r) => { if (pinBox === box) closePin(); else box.remove(); done(r); };
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) { if (e.target === box) end(null); return; }
        if (b.hasAttribute('data-no')) return end(null);
        if (b.hasAttribute('data-del')) { v = v.slice(0, -1); show(); return; }
        if (v.length < 4) { v += b.dataset.k; show(); }
        if (v.length === 4) setTimeout(() => end(v), 120);
      });
      const onKey = (e) => {
        if (!box.isConnected) { removeEventListener('keydown', onKey, true); return; }
        if (/^\d$/.test(e.key) && v.length < 4) { v += e.key; show(); if (v.length === 4) setTimeout(() => end(v), 120); e.stopPropagation(); }
        else if (e.key === 'Backspace') { v = v.slice(0, -1); show(); e.stopPropagation(); }
      };
      addEventListener('keydown', onKey, true);
    });
  }
  // asks for the parent's PIN; true when it was right
  async function checkPin(title = '請輸入家長密碼') {
    if (!S.pin) return true;
    if (Date.now() < lockUntil) { say('密碼錯太多次了，等一分鐘再試。'); return false; }
    const v = await askPin(title);
    if (v == null) return false;
    if (hash(v) === S.pin) { fails = 0; return true; }
    fails++;
    if (fails >= 5) { lockUntil = Date.now() + 60000; fails = 0; }
    say('密碼不對喔。');
    return false;
  }
  async function newPin() {
    const a = await askPin('設定 4 位數家長密碼', '孩子不知道的數字，改設定時要用');
    if (a == null) return false;
    const b = await askPin('再輸入一次確認');
    if (b == null) return false;
    if (a !== b) { say('兩次輸入的密碼不一樣，再試一次。'); return false; }
    S.pin = hash(a);
    S.setAt = trusted();
    store();
    return true;
  }

  // the night screen's 家長 button: a few more minutes, or unlock for today / tonight
  q('.gn-parent').onclick = async () => {
    if (!(await checkPin('家長解鎖'))) return;
    const r = blocked;
    if (!r) return;
    const box = document.createElement('div');
    box.className = 'ui-scrim guard-scrim';
    const opts = r === 'clock' ? [['ok', '時間沒問題，繼續玩']] : r === 'offline' ? [['net', '這次不用網路，繼續玩']] : [['15', '再玩 15 分鐘'], ['30', '再玩 30 分鐘'], ['all', r === 'curfew' ? '今晚不限制' : '今天不限制']];
    box.innerHTML = `<div class="guard-card"><h3>家長解鎖</h3><div class="guard-opts">${opts.map(([k, t]) => `<button type="button" class="chip buy" data-o="${k}">${t}</button>`).join('')}<button type="button" class="chip" data-x>關閉</button></div></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b && e.target !== box) return;
      const o = b?.dataset.o;
      box.remove();
      if (!o) return;
      const now = trusted();
      if (o === 'ok') S.maxSeen = now;
      else if (o === 'net') offlinePass = true;
      else if (r === 'curfew') {
        if (o === 'all') { const m = nowMin(wall(now)); const to = toMin(S.curfew.to); S.snooze = now + (((to - m + 1440) % 1440) || 1440) * 60000; } else S.snooze = now + Number(o) * 60000;
      } else if (r === 'cap') S.used.extra = (S.used.extra || 0) + (o === 'all' ? 24 * 3600 : Number(o) * 60);
      store();
      tick();
    });
  };

  // ---------- settings panel (選單 → 🌙 作息守護) ----------
  let panel = null;
  const capOpts = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720]; // up to 12 h (James 2026-12-07)
  const sel = (v) => capOpts.map((n) => `<option value="${n}"${n === v ? ' selected' : ''}>${hm(n)}</option>`).join('');
  function statusText() {
    if (!S.on) return '目前沒有開啟，可以隨時玩。';
    const bits = [];
    if (S.curfew.on) bits.push(`每天 ${S.curfew.from}～${S.curfew.to} 是睡覺時間`);
    if (S.cap.on) bits.push(`今天已玩 ${hm(S.used.sec / 60)}，還能玩 ${hm(Math.max(0, left()) / 60)}`);
    return bits.join('；') || '已開啟，但兩項都沒選。';
  }
  function render(edit) {
    const c = S;
    panel.innerHTML = `<div class="guard-card guard-panel">
      <header><b>🌙 作息守護</b><button type="button" class="chip" data-x>關閉</button></header>
      <p class="gs-status">${statusText()}</p>
      ${edit ? `
      <label class="gs-row gs-main"><input type="checkbox" data-f="on"${c.on ? ' checked' : ''}> 開啟作息守護（家長幫孩子設定）</label>
      <div class="gs-sec"><label class="gs-row"><input type="checkbox" data-f="curfew"${c.curfew.on ? ' checked' : ''}> <b>禁玩時段</b></label>
        <div class="gs-row gs-sub">從 <input type="time" data-f="from" value="${c.curfew.from}"> 到 <input type="time" data-f="to" value="${c.curfew.to}"></div>
        <p class="gs-note">前 15 分鐘小咪會打呵欠、拉拉會提醒去睡覺；時間到自動存檔、全家熄燈。</p></div>
      <div class="gs-sec"><label class="gs-row"><input type="checkbox" data-f="cap"${c.cap.on ? ' checked' : ''}> <b>每天可以玩多久</b></label>
        <div class="gs-row gs-sub">平日（一～五）<select data-f="weekday">${sel(c.cap.weekday)}</select></div><div class="gs-row gs-sub">假日（六、日）<select data-f="weekend">${sel(c.cap.weekend)}</select></div>
        <p class="gs-note">剩 10、3、1 分鐘時會提醒，讓孩子把手上的事收尾。</p></div>
      <p class="gs-note">會跟伺服器核對時間，改手機時間或時區都沒用；開著作息守護時要連上網路才能玩。有登入 Google 的話，設定和今天玩了多久會跟著雲端存檔走，換手機、換瀏覽器、清除資料都一樣有效。停下來的時候，遊戲裡的時間也一起暫停，不會被扣房租、不會餓肚子。</p>
      <div class="gs-foot"><button type="button" class="chip" data-pin>${c.pin ? '更改家長密碼' : '設定家長密碼'}</button><button type="button" class="chip buy" data-save>儲存</button></div>` : `
      <div class="gs-foot"><button type="button" class="chip buy" data-edit>${S.on ? '家長修改設定' : '開始設定'}</button></div>`}
    </div>`;
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; } }
  function open(edit = false) {
    closePanel();
    panel = document.createElement('div');
    panel.className = 'ui-scrim guard-scrim';
    document.body.appendChild(panel);
    render(edit);
    panel.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) { if (e.target === panel) closePanel(); return; }
      if (b.hasAttribute('data-x')) return closePanel();
      if (b.hasAttribute('data-edit')) { if (await checkPin('請輸入家長密碼')) render(true); return; }
      if (b.hasAttribute('data-pin')) { if (await newPin()) { say('家長密碼設好了。'); render(true); } return; }
      if (b.hasAttribute('data-save')) {
        const f = (k) => panel.querySelector(`[data-f="${k}"]`);
        const next = {
          on: f('on').checked,
          curfew: { on: f('curfew').checked, from: f('from').value || '22:30', to: f('to').value || '06:30' },
          cap: { on: f('cap').checked, weekday: Number(f('weekday').value) || 90, weekend: Number(f('weekend').value) || 180 },
        };
        if (next.on && !S.pin && !(await newPin())) { say('要先設定家長密碼，孩子才不能自己關掉。'); return; }
        Object.assign(S, next, { asked: true, snooze: 0, tz: new Date().getTimezoneOffset(), setAt: trusted() });
        if (S.on) { S.maxSeen = Math.max(S.maxSeen || 0, trusted()); checkTime(); }
        store();
        say(S.on ? '作息守護設定好了，晚安的時候小咪會提醒你。' : '作息守護關掉了。');
        closePanel();
        tick();
      }
    });
  }

  // ---------- asked once per device ----------
  function firstRun() {
    if (S.asked) return;
    const box = document.createElement('div');
    box.className = 'ui-scrim guard-scrim';
    box.innerHTML = `<div class="guard-card guard-ask"><h3>🌙 這台裝置是誰在玩呢？</h3>
      <p>如果是小朋友在玩，家長可以設定晚上不能玩的時段、每天能玩多久，保護睡眠。大人自己玩就什麼都不會變。</p>
      <div class="guard-opts"><button type="button" class="chip buy" data-a="kid">家長幫孩子設定</button><button type="button" class="chip" data-a="adult">我是大人，自己玩</button><button type="button" class="chip" data-a="later" data-x>之後再說</button></div>
      <p class="gs-note">之後隨時可以在 選單 → 🌙 作息守護 更改。</p></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      box.remove();
      S.asked = true;
      store();
      if (b.dataset.a === 'kid') open(true);
    });
  }

  tick();
  return {
    get blocked() { return blocked; },
    get settings() { return S; },
    open,
    firstRun,
    tick,
    left: () => left(),
    // tests: replace the settings, reset the clock memory
    _set(p) { S = { ...S, ...p }; store(); tick(); },
    _reload() { S = load(); tick(); },
    get timeInfo() { return { offset, serverOk, net, fails: netFails }; },
    checkTime,
  };
}
