import { BUFFS } from './buffs.js';
import { play } from './sfx.js';
import { MATERIALS, CATALOG } from './furniture.js';
import { CLOTHES, CAT_WEAR } from './wardrobe.js';

// The mailbox (James 2026-12-04): letters to every player at once, for news and gifts. The
// letters are a file on the site (mail.json), so sending one to everybody is a deploy: add a
// letter with a new id, push, and every game picks it up within a few minutes. Each player's own
// save remembers which letters they've read and which gifts they've taken, so a gift is claimed
// once per save. Read it at the mailbox by the front door of any of the cat's homes, or from the
// menu.

export const giftName = (g) => GIFT_NAME(g);
function GIFT_NAME(g) {
  if (g.kind === 'mat') return `${MATERIALS[g.key]?.name || g.key} ×${g.n}`;
  if (g.kind === 'fish') return `小魚乾 ×${g.n}`;
  if (g.kind === 'item') return `${g.key} ×${g.n || 1}`;
  if (g.kind === 'furniture') return `${CATALOG[g.key]?.name || g.key} ×${g.n || 1}`;
  if (g.kind === 'clothes') return `${(CLOTHES[g.key] || CAT_WEAR[g.key])?.name || g.key}`;
  if (g.kind === 'buff') return `${BUFFS[g.key]?.text || g.key}（${g.days} 個遊戲日）`;
  return g.key;
}

export function createMail({ save, give, onChange, dom }) {
  let mails = [];
  const M = () => {
    if (!save.data.mail) save.data.mail = { read: [], claimed: [] };
    return save.data.mail;
  };
  // letters written to this player alone (a student's thank-you, a neighbour's return gift) live
  // in the save, newest first, above the ones sent to everybody
  let sent = [];
  let open = null; // the letter unfolded in the panel
  const own = () => M().own || [];
  const all = () => [...own(), ...sent];
  const unread = () => all().filter((m) => !M().read.includes(m.id) || (m.gifts?.length && !M().claimed.includes(m.id))).length;
  function post(letter) {
    const m = M();
    m.own = [letter, ...(m.own || []).filter((x) => x.id !== letter.id)];
    // keep the last 40; older ones that are read and emptied go first
    // (a letter with a gift still in it is never thrown away: the box just holds one more)
    if (m.own.length > 40) {
      const spent = (x) => x.id !== letter.id && (!x.gifts?.length || m.claimed.includes(x.id));
      let i = m.own.findLastIndex((x) => m.read.includes(x.id) && spent(x));
      if (i < 0) i = m.own.findLastIndex(spent);
      if (i >= 0) m.own.splice(i, 1);
    }
    save.update({ mail: m });
    mails = all();
    onChange?.(unread());
    announce();
    if (dom.panel.classList.contains('show')) render();
  }
  // take the player's own letters that match out of the box (the daily rent letter replaces the one
  // before it); says which of them still had their gifts inside
  function drop(match) {
    const m = M();
    const out = (m.own || []).filter(match).map((letter) => ({ letter, claimed: m.claimed.includes(letter.id) }));
    if (!out.length) return out;
    const ids = out.map((o) => o.letter.id);
    m.own = m.own.filter((x) => !ids.includes(x.id));
    m.read = m.read.filter((id) => !ids.includes(id));
    m.claimed = m.claimed.filter((id) => !ids.includes(id));
    if (ids.includes(open)) open = null;
    save.update({ mail: m });
    mails = all();
    return out;
  }
  async function fetchMail() {
    if (!navigator.onLine) return;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}mail.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      const today = new Date().toISOString().slice(0, 10);
      sent = (j.mails || []).filter((m) => m.id && (!m.until || m.until >= today) && (!m.since || m.since <= today)).sort((a, b) => (a.date < b.date ? 1 : -1));
      mails = all();
      onChange?.(unread());
      announce();
    } catch { /* offline: keep what we had */ }
  }
  // 新信件提示 (James 2026-12-05): a letter that's new to this save pops up in the middle of the
  // screen, an envelope and its title, then flies up into the 選單 button (where the unread count
  // sits). Each letter is announced once (save.data.mail.told). Several at once: one card each,
  // up to three, then one card for the rest. Letters already read are never announced; nothing
  // pops until the game has been up a few seconds.
  const queue = [];
  let ready = false;
  setTimeout(() => { ready = true; announce(); }, 4000);
  let showing = false;
  function announce() {
    const m = M();
    if (!ready) return;
    if (!m.told) m.told = m.read.slice();
    const fresh = all().filter((x) => !m.told.includes(x.id) && !m.read.includes(x.id));
    if (!fresh.length) return;
    m.told.push(...fresh.map((x) => x.id));
    if (m.told.length > 300) m.told = m.told.slice(-300);
    save.update({ mail: m });
    const cards = fresh.slice(0, 3).map((x) => ({ title: x.title, from: x.from, gift: !!x.gifts?.length }));
    if (fresh.length > 3) cards.push({ title: `還有 ${fresh.length - 3} 封新信件`, from: '', gift: fresh.slice(3).some((x) => x.gifts?.length) });
    queue.push(...cards);
    if (!showing) next();
  }
  function next() {
    const c = queue.shift();
    if (!c) { showing = false; return; }
    showing = true;
    const el = document.createElement('div');
    el.className = 'mail-pop';
    el.innerHTML = `<div class="env">${c.gift ? '🎁' : '✉️'}</div><b>收到新信件</b><span class="t"></span>${c.from ? '<small></small>' : ''}`;
    el.querySelector('.t').textContent = c.title || '';
    if (c.from) el.querySelector('small').textContent = `寄件人：${c.from}`;
    document.body.appendChild(el);
    play('mail');
    requestAnimationFrame(() => el.classList.add('in'));
    // hold, then shrink and fly to the 選單 button
    setTimeout(() => {
      const to = dom.target?.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (to && to.width) {
        const dx = to.left + to.width / 2 - (r.left + r.width / 2);
        const dy = to.top + to.height / 2 - (r.top + r.height / 2);
        el.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.12)`;
      }
      el.classList.add('fly');
      setTimeout(() => {
        el.remove();
        dom.target?.classList.remove('mail-bump');
        void dom.target?.offsetWidth;
        dom.target?.classList.add('mail-bump');
        setTimeout(next, 250);
      }, 700);
    }, 2200);
  }

  function claim(m) {
    if (!m.gifts?.length || M().claimed.includes(m.id)) return;
    for (const g of m.gifts) give(g);
    M().claimed.push(m.id);
    if (!M().read.includes(m.id)) M().read.push(m.id);
    save.update({ mail: M() });
    save.flush();
    onChange?.(unread());
  }
  function render() {
    const list = dom.list;
    if (!mails.length) { list.innerHTML = '<li class="empty">信箱是空的。</li>'; return; }
    list.innerHTML = mails.map((m) => {
      const isOpen = open === m.id;
      const read = M().read.includes(m.id);
      const claimed = M().claimed.includes(m.id);
      const gifts = m.gifts?.length ? `<div class="gifts">🎁 ${m.gifts.map(GIFT_NAME).join('、')}</div>` : '';
      return `<li class="mail ${read ? 'read' : 'new'}" data-id="${m.id}">
        <div class="head"><b>${read ? '' : '● '}${m.title}</b><small>${m.from || ''}・${m.date || ''}</small></div>
        ${isOpen ? `<p>${m.body || ''}</p>${gifts}${m.gifts?.length ? `<button class="chip ${claimed ? '' : 'buy'}" data-claim="${m.id}" ${claimed ? 'disabled' : ''}>${claimed ? '已領取' : '領取'}</button>` : ''}` : gifts ? '<small class="has-gift">🎁 有附件</small>' : ''}
      </li>`;
    }).join('');
    list.querySelectorAll('li.mail').forEach((li) => {
      li.querySelector('.head').onclick = () => {
        const id = li.dataset.id;
        open = open === id ? null : id;
        if (!M().read.includes(id)) { M().read.push(id); save.update({ mail: M() }); onChange?.(unread()); }
        if (open === id) play('paper'); // the letter unfolding (James 2026-12-05)
        render();
      };
    });
    list.querySelectorAll('[data-claim]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); claim(mails.find((m) => m.id === b.dataset.claim)); render(); }; });
  }
  function show() { render(); dom.panel.classList.add('show'); fetchMail().then(render); }
  dom.close.onclick = () => dom.panel.classList.remove('show');
  mails = all();
  setTimeout(() => onChange?.(unread()), 0);
  fetchMail();
  setInterval(fetchMail, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchMail(); });
  return { show, unread, post, drop, refresh: fetchMail, get mails() { return mails; } };
}
