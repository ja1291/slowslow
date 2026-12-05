import { play } from './sfx.js';
import { activeBuffs, buffLeft } from './buffs.js';
import { festYear } from './festcity.js';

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
// More fields (聖誕老人亂送禮, James 2026-12-05):
//   "festFrom": 0, "festTo": 1     // only on these days of the festival's decoration window
//                                  // (0 = first decorated day; the festival day is 2 for xmas)
//   "perYear": true                // claimable again next game year (key `${id}@${year}`)
//   "choices": [ { "label": "給我錢!!", "sub": "…", "line": "…", "gifts": [...] } ]
//                                  // pick ONE; picking claims the event
// Gifts may also be { "kind": "buff", "key": "outdoorSpeed" | "familyHunger", "days": 5 }
// (buffs.js). Buffs still running are listed under the events with a countdown (James: 「前面的
// BUFF尚未消退前 會顯示在節慶活動介面的下方 並顯示倒計時」).
//
// save.data.events = { seen: [ids], claimed: [keys], picked: { key: choice index } }. The red dot shows while a running event is
// unseen or still has its reward in it.

export function createEventsBoard({ save, clock, decoFor, festIndex, give, giftName, say, notify, dom }) {
  let events = [];
  const S = () => save.data.events || (save.data.events = { seen: [], claimed: [] });
  const today = () => new Date().toISOString().slice(0, 10);
  const inWindow = (e) => {
    if (!e.fest) return true;
    if (e.festFrom == null && e.festTo == null) return decoFor(clock.day) === e.fest || clock.festival === e.fest;
    const i = festIndex(clock.day, e.fest);
    return i != null && i >= (e.festFrom ?? 0) && i <= (e.festTo ?? 99);
  };
  const running = () => events.filter((e) => e.id && (!e.since || e.since <= today()) && (!e.until || e.until >= today()) && inWindow(e));
  const keyOf = (e) => (e.perYear ? `${e.id}@${(e.fest && festYear(clock.day, e.fest)) || clock.date.year}` : e.id);
  const claimed = (e) => S().claimed.includes(keyOf(e));
  const hasReward = (e) => e.gifts?.length || e.choices?.length || e.packs?.length || e.hunt;
  // 大撒幣 (James 2026-12-05): "packs": [66, 66, 66, 666, 666, 6666], "pick": 3 — face-down 紅包,
  // open `pick` of them, each pays its 小魚乾. The shuffle is made once and kept in the save
  // (S().packs[key] = { order, opened }) so reloading cannot reroll it.
  const packOf = (e) => {
    const all = S().packs || (S().packs = {});
    const k = keyOf(e);
    if (!all[k]) {
      const order = e.packs.slice();
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      all[k] = { order, opened: [] };
      save.update({ events: S() });
    }
    return all[k];
  };
  const waiting = () => running().filter((e) => !S().seen.includes(keyOf(e)) || (hasReward(e) && !claimed(e))).length;
  // 活動開跑通知 (James 2026-12-05: 「節慶活動可以點選時 請跳信件通知」): the first time an event
  // with something to claim or pick is running for this save (once per key, so a perYear event
  // writes again next year), a letter goes in the mailbox.
  function tell() {
    if (!notify) return;
    const s = S();
    const told = s.told || (s.told = []);
    const fresh = running().filter((e) => hasReward(e) && !claimed(e) && !told.includes(keyOf(e)));
    if (!fresh.length) return;
    for (const e of fresh) { told.push(keyOf(e)); notify(e, keyOf(e)); }
    save.update({ events: s });
  }
  function badge() {
    tell();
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
  // buffs still running, under the list, counting down in game time
  function drawBuffs() {
    if (!dom.buffs) return;
    const on = activeBuffs();
    dom.buffs.innerHTML = on.length ? `<b>✨ 加成中</b>${on.map((b) => {
      const m = Math.ceil(buffLeft(b.key));
      const d = Math.floor(m / 1440);
      const hm = m % 1440;
      const t = `${d ? `${d} 天 ` : ''}${String(Math.floor(hm / 60)).padStart(2, '0')}:${String(hm % 60).padStart(2, '0')}`;
      return `<div class="ev-buff"><span>${b.icon} ${b.name}：${b.text}</span><time>剩 ${t}</time></div>`;
    }).join('')}` : '';
  }
  function render() {
    drawBuffs();
    const list = running();
    if (!list.length) {
      dom.list.innerHTML = '<li class="empty ev-empty"><span class="ev-big">🎁</span>現在沒有進行中的節慶活動。<br>節日快到的時候再來看看！</li>';
      return;
    }
    dom.list.innerHTML = list.map((e) => {
      const done = claimed(e);
      let reward = '';
      if (e.hunt) {
        // 趕年獸 (nian.js does the chasing; this card just shows how far along it is)
        const hits = save.data.nian?.year === (festYear(clock.day, e.fest) ?? -1) ? save.data.nian.hits : 0;
        reward = `<div class="ev-done">${done ? `🎉 今年已經把年獸趕跑了！（獲得 ${e.prize || 888} 條）` : `🐲 年獸出沒中！到戶外找找牠，靠近按「放鞭炮」。<br>進度：<b>${hits} / ${e.hits || 5}</b>`}</div>`;
      } else if (e.packs?.length) {
        const pk = packOf(e);
        const left = (e.pick || 3) - pk.opened.length;
        const got = pk.opened.reduce((a, i) => a + pk.order[i], 0);
        reward = `<div class="ev-packs">${pk.order.map((n, i) => {
          const op = pk.opened.includes(i);
          return op ? `<div class="pack open"><span>🧧</span><b>${n}</b></div>`
            : done ? `<div class="pack shown"><span>🧧</span><b>${n}</b></div>`
            : `<button class="pack" data-pack="${e.id}" data-i="${i}"><span>🧧</span><b>?</b></button>`;
        }).join('')}</div><div class="ev-done">${done ? `🧧 今年抽到 <b>${got}</b> 條小魚乾！其他紅包裡面是什麼，也掀開給你看了。` : `還可以抽 <b>${left}</b> 個${got ? `・已經抽到 ${got} 條` : ''}`}</div>`;
      } else if (e.choices?.length) {
        const p = S().picked?.[keyOf(e)];
        reward = done
          ? `<div class="ev-done">🎅 你許的願：<b>${e.choices[p]?.label || '已許願'}</b>（今年已經許過了）</div>`
          : `<div class="ev-wishes">${e.choices.map((c, i) => `<button class="chip buy" data-wish="${e.id}" data-i="${i}">${c.label}${c.sub ? `<small>${c.sub}</small>` : ''}</button>`).join('')}</div>`;
      } else if (e.gifts?.length) {
        reward = `<div class="gifts">🎁 ${e.gifts.map(giftName).join('、')}</div><button class="chip ${done ? '' : 'buy'}" data-claim="${e.id}" ${done ? 'disabled' : ''}>${done ? '已領取' : '領取'}</button>`;
      }
      return `<li class="ev-card"><div class="ev-ic">${e.icon || '🎉'}</div><div class="ev-main"><b>${e.title || ''}</b>${range(e) ? `<small>${range(e)}</small>` : ''}<p>${e.body || ''}</p>${reward}</div></li>`;
    }).join('');
    const finish = (e, gifts, pick) => {
      if (!e || claimed(e)) return;
      for (const g of gifts || []) give(g);
      S().claimed.push(keyOf(e));
      if (pick != null) (S().picked || (S().picked = {}))[keyOf(e)] = pick;
      save.update({ events: S() });
      save.flush?.();
      play('mail');
      badge();
      render();
    };
    dom.list.querySelectorAll('[data-claim]').forEach((b) => {
      b.onclick = () => { const e = events.find((x) => x.id === b.dataset.claim); finish(e, e?.gifts); };
    });
    dom.list.querySelectorAll('[data-pack]').forEach((b) => {
      b.onclick = () => {
        const e = events.find((x) => x.id === b.dataset.pack);
        if (!e || claimed(e)) return;
        const pk = packOf(e);
        const i = +b.dataset.i;
        if (pk.opened.includes(i) || pk.opened.length >= (e.pick || 3)) return;
        pk.opened.push(i);
        const n = pk.order[i];
        give({ kind: 'fish', n });
        say?.(n >= 6666 ? `🧧 哇！${n} 條！大獎！` : n >= 666 ? `🧧 ${n} 條，六六大順！` : `🧧 ${n} 條，新年快樂！`);
        if (pk.opened.length >= (e.pick || 3)) finish(e, []);
        else { save.update({ events: S() }); save.flush?.(); play('coin'); render(); }
      };
    });
    dom.list.querySelectorAll('[data-wish]').forEach((b) => {
      b.onclick = () => {
        const e = events.find((x) => x.id === b.dataset.wish);
        const c = e?.choices?.[+b.dataset.i];
        if (!c) return;
        finish(e, c.gifts, +b.dataset.i);
        if (c.line) say?.(c.line);
      };
    });
    // opening the board counts as having seen what's on it
    for (const e of list) if (!S().seen.includes(keyOf(e))) S().seen.push(keyOf(e));
    save.update({ events: S() });
    badge();
  }
  function show() { render(); dom.panel.classList.add('show'); fetchEvents(); }
  dom.button.onclick = () => (dom.panel.classList.contains('show') ? dom.panel.classList.remove('show') : show());
  dom.close.onclick = () => dom.panel.classList.remove('show');
  fetchEvents();
  setInterval(fetchEvents, 5 * 60 * 1000);
  setInterval(() => { if (dom.panel.classList.contains('show')) drawBuffs(); }, 1000); // the countdown
  setInterval(badge, 30 * 1000); // a festival window can open while playing
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchEvents(); });
  return { show, refreshBadge: () => { badge(); if (dom.panel.classList.contains('show')) render(); }, refresh: fetchEvents, running, get events() { return events; } };
}
