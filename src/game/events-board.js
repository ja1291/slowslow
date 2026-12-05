import { play } from './sfx.js';

// 節慶活動 (James 2026-12-05): "新增一顆主畫面的小按鈕(禮物ICON)節慶活動，是節慶的時候我們做時效型
// 活動用的". A 🎁 button at the top of the main screen opens a board of the events running now.
// The events are a file on the site (public/events.json), like the mailbox's mail.json, so an
// event is added by a deploy with no code change:
//
//   { "events": [ {
//       "id": "2026-xmas",                 // unique, never reused (a reward is claimed once per id)
//       "title": "聖誕交換禮物",
//       "icon": "🎄",                       // shown on the card
//       "since": "2026-12-20", "until": "2026-12-26",   // real dates (inclusive), optional
//       "fest": "xmas",                     // optional: only during this game festival's three 旬
//       "body": "活動說明（可用 <br>、<b>）",
//       "gifts": [ { "kind": "fish", "n": 100 } ]       // optional reward, same kinds as mail
//   } ] }
//
// save.data.events = { seen: [ids], claimed: [ids] }. The red dot shows while a running event is
// unseen or still has its reward in it.

export function createEventsBoard({ save, clock, decoFor, give, giftName, dom }) {
  let events = [];
  const S = () => save.data.events || (save.data.events = { seen: [], claimed: [] });
  const today = () => new Date().toISOString().slice(0, 10);
  const running = () => events.filter((e) => e.id && (!e.since || e.since <= today()) && (!e.until || e.until >= today()) && (!e.fest || decoFor(clock.day) === e.fest || clock.festival === e.fest));
  const waiting = () => running().filter((e) => !S().seen.includes(e.id) || (e.gifts?.length && !S().claimed.includes(e.id))).length;
  function badge() {
    const n = waiting();
    dom.badge.textContent = n ? String(n) : '';
    dom.button.classList.toggle('has', running().length > 0);
  }
  async function fetchEvents() {
    if (!navigator.onLine) return;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}events.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      events = Array.isArray(j.events) ? j.events : [];
      badge();
      if (dom.panel.classList.contains('show')) render();
    } catch { /* offline: keep what we had */ }
  }
  const range = (e) => (e.since || e.until ? `${(e.since || '').slice(5).replace('-', '/')}${e.until ? ` ～ ${e.until.slice(5).replace('-', '/')}` : ' 起'}` : '');
  function render() {
    const list = running();
    if (!list.length) {
      dom.list.innerHTML = '<li class="empty ev-empty"><span class="ev-big">🎁</span>現在沒有進行中的節慶活動。<br>節日快到的時候再來看看！</li>';
      return;
    }
    dom.list.innerHTML = list.map((e) => {
      const claimed = S().claimed.includes(e.id);
      const gifts = e.gifts?.length ? `<div class="gifts">🎁 ${e.gifts.map(giftName).join('、')}</div><button class="chip ${claimed ? '' : 'buy'}" data-claim="${e.id}" ${claimed ? 'disabled' : ''}>${claimed ? '已領取' : '領取'}</button>` : '';
      return `<li class="ev-card"><div class="ev-ic">${e.icon || '🎉'}</div><div class="ev-main"><b>${e.title || ''}</b>${range(e) ? `<small>${range(e)}</small>` : ''}<p>${e.body || ''}</p>${gifts}</div></li>`;
    }).join('');
    dom.list.querySelectorAll('[data-claim]').forEach((b) => {
      b.onclick = () => {
        const e = events.find((x) => x.id === b.dataset.claim);
        if (!e || S().claimed.includes(e.id)) return;
        for (const g of e.gifts || []) give(g);
        S().claimed.push(e.id);
        save.update({ events: S() });
        save.flush?.();
        play('mail');
        badge();
        render();
      };
    });
    // opening the board counts as having seen what's on it
    for (const e of list) if (!S().seen.includes(e.id)) S().seen.push(e.id);
    save.update({ events: S() });
    badge();
  }
  function show() { render(); dom.panel.classList.add('show'); fetchEvents(); }
  dom.button.onclick = () => (dom.panel.classList.contains('show') ? dom.panel.classList.remove('show') : show());
  dom.close.onclick = () => dom.panel.classList.remove('show');
  fetchEvents();
  setInterval(fetchEvents, 5 * 60 * 1000);
  setInterval(badge, 30 * 1000); // a festival window can open while playing
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchEvents(); });
  return { show, refresh: fetchEvents, running, get events() { return events; } };
}
