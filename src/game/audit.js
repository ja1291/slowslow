// 對帳 (James 2026-12-05). A player said they found a bug (furniture or 小魚乾) and would not say
// what it was, so the game now keeps its own books and tells James when they do not add up.
// Nothing here changes the save or the game: the log lives in its own localStorage key, and a
// problem is sent quietly to the report channel (Firestore `reports` + Discord), never shown to
// the player.
//
// - every change of 小魚乾 is logged with what the player last tapped and the game's last line
//   (「把沙發賣掉了，拿回 17 條」 says what happened better than any code name);
// - every couple of seconds the furniture is counted in every place it can be (the room the cat is
//   in, every other room and house, storage). A change is logged with the same context, and it is
//   checked: a piece that appears must have been paid for in the same moment (or come from a letter,
//   a finished room, a harvest, an achievement…); a piece that disappears must have been sold or
//   used. Anything else is reported with the last 40 log lines;
// - the count is kept between visits too, so a difference that happened while the page was closed
//   (a cloud copy, a restore, another device) shows up as one line when the game starts.
import { CATALOG } from './furniture.js';

const KEY = 'slowslow.audit.v1';
const KEEP = 300;
const MAX_REPORTS = 4; // per visit: one bug repeated many times needs one message, not a flood

// pieces handed out for free (a secret place's treasure, a gift from a letter or the family, a
// harvest, a capsule): the modules that give them say so here, and the next check takes them off
// what has to be paid for (James 2026-12-05: a 秘密基地 treasure showed up as 對帳異常)
const freebies = {};
export function freeFurniture(id, n = 1) { freebies[id] = (freebies[id] || 0) + n; }

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

// furniture in every place: id → { where: n }. The room the cat is in lives in save.data.homeItems;
// its own slot (realty.homeData / rooms / owned[].data / basement.roomData) still holds the copy
// from the last time she left it, so that one is skipped.
export function countFurniture(d) {
  const out = {};
  const add = (list, where) => { for (const it of list || []) { if (!it || it.preview) continue; (out[it.id] ||= {})[where] = (out[it.id][where] || 0) + 1; } };
  const R = d.realty || {};
  const act = R.active || 'home';
  add(d.homeItems, act);
  if (act !== 'home') add(R.homeData?.homeItems, 'home');
  for (const [h, rooms] of Object.entries(R.rooms || {})) for (const [r, v] of Object.entries(rooms || {})) if (`${h}:${r}` !== act) add(v?.homeItems, `${h}:${r}`);
  for (const [h, o] of Object.entries(R.owned || {})) if (h !== act) add(o?.data?.homeItems, h);
  if (act !== 'basement') add(d.basement?.roomData?.homeItems, 'basement');
  for (const [id, n] of Object.entries(d.storage || {})) if (n > 0) (out[id] ||= {}).store = (out[id].store || 0) + n;
  return out;
}
const total = (o) => Object.values(o || {}).reduce((a, n) => a + n, 0);
const price = (id) => Math.max(2, CATALOG[id]?.price || 0); // a free starter piece still counts: it must not appear twice

export function createAudit({ save, report }) {
  const old = read();
  const log = old?.log || [];
  let tap = '';
  let line = '';
  let sent = 0;
  let base = null; // { counts, fish, marks } at the last check
  let held = false;
  // things that hand out furniture for free; a change in any of them in the same moment makes a
  // new piece fine
  const marks = (d) => JSON.stringify([
    d.mail?.claimed?.length, d.album?.claimed?.length, Object.keys(d.realty?.rooms?.home || {}).length,
    Object.values(d.realty?.rooms || {}).reduce((a, r) => a + Object.keys(r || {}).length, 0), d.plumbed?.length,
    Object.keys(d.realty?.owned || {}).length, d.wishes?.lala?.count, d.wishes?.gao?.count, d.setsDone?.length, d.homeLevel?.best, d.explore?.loot?.length,
  ]);

  const stamp = () => {
    const m = save.data.clock?.min ?? 0; // as clock.js counts: day 1 starts at minute 0
    return `第${Math.floor(m / 1440) + 1}天${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  };
  const where = () => save.data.realty?.active || 'home';
  function write(kind, text) {
    log.push({ t: Date.now(), g: stamp(), k: kind, x: text, tap: tap.slice(0, 30), say: line.slice(0, 50), at: where() });
    if (log.length > KEEP) log.splice(0, log.length - KEEP);
    save_();
  }
  let pending = false;
  function save_() {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      try { localStorage.setItem(KEY, JSON.stringify({ log, counts: base?.counts, fish: base?.fish, savedAt: save.data.savedAt })); } catch { /* full: the log is only a help */ }
    }, 500);
  }
  const fmt = (e) => `${new Date(e.t).toTimeString().slice(0, 8)} ${e.g} [${e.k}] ${e.x}｜點:${e.tap || '-'}｜說:${e.say || '-'}｜在:${e.at}`;
  function flag(title, detail) {
    write('!!', `${title}：${detail}`);
    if (sent >= MAX_REPORTS) return;
    sent++;
    report?.({ title: `對帳異常：${title}`, detail, lines: log.slice(-40).map(fmt) });
  }

  // what the player last tapped (a button's words, or its id)
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target?.closest?.('button, .chip, [role=button], a, li, .card, .row');
    if (!el) { tap = ev.target?.tagName === 'CANVAS' ? '(畫面)' : tap; return; }
    tap = (el.innerText || el.id || el.className || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  }, true);

  // ---- the checks ----
  function check() {
    const d = save.data;
    const counts = countFurniture(d);
    const fish = d.fish;
    const m = marks(d);
    if (!base) { base = { counts, fish, marks: m }; return; }
    const ups = [];
    const downs = [];
    const moves = [];
    for (const id of new Set([...Object.keys(base.counts), ...Object.keys(counts)])) {
      const a = base.counts[id] || {};
      const b = counts[id] || {};
      const dn = total(b) - total(a);
      if (dn > 0) ups.push([id, dn]);
      else if (dn < 0) downs.push([id, -dn]);
      else if (Object.keys({ ...a, ...b }).some((w) => (a[w] || 0) !== (b[w] || 0))) moves.push(`${CATALOG[id]?.name || id} ${JSON.stringify(a)}→${JSON.stringify(b)}`);
    }
    const df = fish - base.fish;
    const free = m !== base.marks;
    // what was given away for free since the last check is not owed
    for (const u of ups) u[1] -= Math.min(u[1], freebies[u[0]] || 0);
    for (let i = ups.length - 1; i >= 0; i--) if (!ups[i][1]) ups.splice(i, 1);
    const name = (id) => CATALOG[id]?.name || id;
    const cost = ups.reduce((a, [id, n]) => a + price(id) * n, 0);
    const back = downs.reduce((a, [id, n]) => a + Math.floor(price(id) / 2) * n, 0);
    // appeared without being paid for: the cost of what appeared, less what was sold in the same
    // moment, must have come out of 小魚乾 (a sale pays half price)
    const unpaid = ups.length && !free && cost > 0 && -df < cost - back - 1;
    // disappeared without being sold: less than the half price came back for it
    // (other spending in the same seconds, a meal or a delivery, can make a sale look a bit short)
    // (a free starter piece sells for nothing, so that one can't be told from a lost one)
    const realBack = downs.reduce((a, [id, n]) => a + Math.floor((CATALOG[id]?.price || 0) / 2) * n, 0);
    const lost = downs.length && !ups.length && !free && realBack > 0 && (df <= 0 || df < realBack * 0.6);
    // a buy or a sale is two steps (the money, then the piece): one check can fall between them,
    // so a gap is only believed when it is still there at the next check
    if ((unpaid || lost) && !held) { held = true; return; }
    held = false;
    for (const k of Object.keys(freebies)) delete freebies[k];
    if (ups.length || downs.length) {
      write('家具', [...ups.map(([id, n]) => `+${n} ${name(id)}`), ...downs.map(([id, n]) => `-${n} ${name(id)}`)].join(' ') + `｜魚 ${df >= 0 ? '+' : ''}${df}${free ? '｜有信件/擴建/成就變動' : ''}`);
      if (unpaid) flag('家具憑空多出來', `${ups.map(([id, n]) => `${name(id)}×${n}`).join('、')}（價值 ${cost} 條）只扣了 ${Math.max(0, -df)} 條`);
      if (lost) flag('家具不見了', `${downs.map(([id, n]) => `${name(id)}×${n}`).join('、')}，拿回 ${Math.max(0, df)} 條（賣掉應拿回 ${realBack} 條）`);
      if (downs.length && !ups.length && df > back + 1 && !free) write('?', `賣出拿回 ${df} 條，照價應為 ${back} 條`);
    }
    if (moves.length) write('搬動', moves.join('；').slice(0, 200));
    base = { counts, fish, marks: m };
    save_();
  }

  // the count left at the end of the last visit against now: a gap means the save changed while
  // the game was closed (cloud, restore, another device). Logged, and reported when furniture
  // grew without 小魚乾 going down.
  if (old?.counts) {
    const now = countFurniture(save.data);
    const grew = [];
    for (const id of new Set([...Object.keys(old.counts), ...Object.keys(now)])) {
      const dn = total(now[id]) - total(old.counts[id]);
      if (dn) grew.push([id, dn]);
    }
    if (grew.length) {
      const df = save.data.fish - (old.fish ?? save.data.fish);
      write('開啟', `上次離開後存檔變了：${grew.map(([id, n]) => `${n > 0 ? '+' : ''}${n} ${CATALOG[id]?.name || id}`).join(' ')}｜魚 ${df >= 0 ? '+' : ''}${df}${old.savedAt !== save.data.savedAt ? '（換了一份存檔）' : ''}`);
    }
  }

  // every change of 小魚乾, with its context (wrapped around save.addFish by the game)
  // and money coming in faster than the game pays (a wage is 40–80 a day, rent a few dozen): more
  // than 600 in ten minutes, letters left out, is worth a look
  const gains = [];
  let rich = false;
  let mailSeen = save.data.mail?.claimed?.length || 0; // letters claimed as of the last check
  function fish(n, before) {
    if (!n) return;
    write('魚', `${n > 0 ? '+' : ''}${n}（${before}→${save.data.fish}）`);
    if (n <= 0) return;
    const now = Date.now();
    // a letter claimed since the last check: this gain is its gift
    if ((save.data.mail?.claimed?.length || 0) > mailSeen) return;
    gains.push({ t: now, n });
    while (gains.length && now - gains[0].t > 600000) gains.shift();
  }
  function richCheck() {
    mailSeen = save.data.mail?.claimed?.length || 0;
    const now = Date.now();
    while (gains.length && now - gains[0].t > 600000) gains.shift();
    const sum = gains.reduce((a, g) => a + g.n, 0);
    if (sum > 600 && !rich) { rich = true; flag('十分鐘內進帳很多', `不算信件，十分鐘內進帳 ${sum} 條`); }
    if (sum < 300) rich = false;
  }
  const timer = setInterval(() => { try { check(); richCheck(); } catch { /* the books must never break the game */ } }, 2000);

  return {
    fish,
    say(t) { line = String(t || ''); },
    note: (t) => write('記', t),
    check,
    flag,
    get log() { return log.slice(); },
    lines: (n = 40) => log.slice(-n).map(fmt),
    stop: () => clearInterval(timer),
  };
}
