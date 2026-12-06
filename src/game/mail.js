import { ui } from './uiscale.js';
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
  if (g.kind === 'fish') return `小魚乾 ×${Math.round(g.n)}`;
  if (g.kind === 'item') return `${g.key} ×${g.n || 1}`;
  if (g.kind === 'furniture') return `${CATALOG[g.key]?.name || g.key} ×${g.n || 1}`;
  if (g.kind === 'clothes') return `${(CLOTHES[g.key] || CAT_WEAR[g.key])?.name || g.key}`;
  if (g.kind === 'buff') return `${BUFFS[g.key]?.text || g.key}（${g.days} 個遊戲日）`;
  return g.key;
}

export function createMail({ save, clock, give, onChange, dom }) {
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
  // 信件順序 (James 2026-12-05: 「新的信跑到中間了」): letters used to be the player's own ones
  // first, then the ones sent to everybody, so a new letter to everybody landed below old rent
  // slips. Now every letter carries when it reached this save (own: letter.at; to everybody:
  // M().at[id]) and the box is newest first across both. Letters from before this change get a
  // best guess once (migrate()).
  const atOf = (x) => (x.at ?? M().at?.[x.id] ?? 0);
  const hidden = () => M().hidden || [];
  const all = () => [...own(), ...sent.filter((x) => !hidden().includes(x.id))].sort((a, b) => atOf(b) - atOf(a));
  const unread = () => all().filter((m) => !M().read.includes(m.id) || (m.gifts?.length && !M().claimed.includes(m.id))).length;
  function post(letter) {
    const m = M();
    m.own = [{ ...letter, at: Date.now() }, ...(m.own || []).filter((x) => x.id !== letter.id)];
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
  // a letter this save gets one time only, whatever becomes of it afterwards (thrown away, pushed
  // out by newer ones): the crew's offer to enlarge the 三合院 (James 2026-12-06 三合院擴建). true = sent
  function postOnce(letter) {
    const m = M();
    if ((m.once || []).includes(letter.id)) return false;
    m.once = [...(m.once || []), letter.id];
    post(letter);
    return true;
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
    onChange?.(unread()); // (the red dot: James 2026-12-06 三合院擴建)
    return out;
  }
  async function fetchMail() {
    if (!navigator.onLine) return;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}mail.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      const today = new Date().toISOString().slice(0, 10);
      const list = j.mails || [];
      // a player who joined a friend's 共享世界 gets every letter ever sent, past date windows too
      // (James 2026-12-05「收到邀請馬進去的玩家 會收到所有先前發過的郵件」)
      const invited = !!save.data.invitedAt;
      sent = list.filter((m) => m.id && (invited || ((!m.until || m.until >= today) && (!m.since || m.since <= today))));
      // when each reached this save; several new at once keep the file's order (the last one in the
      // file is the newest, on top)
      const m = M();
      const at = m.at || (m.at = {});
      const now = Date.now();
      const legacy = !m.ordered; // first run of the ordered box: guess for letters already here
      const seen = new Set([...(m.told || []), ...m.read]);
      sent.forEach((x) => {
        if (at[x.id]) return;
        const i = list.indexOf(x);
        if (legacy && seen.has(x.id)) at[x.id] = x.date === today ? now - 1000 * (list.length - i) : Date.parse(`${x.date}T23:00:00+08:00`) - 1000 * (list.length - i);
        else at[x.id] = now + i;
      });
      if (legacy) {
        // the player's own old letters: about 48 real minutes a game day back from now
        const day = clock?.day;
        (m.own || []).forEach((x, i) => {
          if (x.at) return;
          const n = +(String(x.date || '').match(/\d+/)?.[0] ?? NaN);
          x.at = now - 5000 - i - (day && n ? Math.max(0, day - n) * 48 * 60000 : 0);
        });
        m.ordered = true;
      }
      save.update({ mail: m });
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
        el.style.transform = `translate(-50%, -50%) translate(${dx / ui()}px, ${dy / ui()}px) scale(0.12)`;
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

  function claim(m, quiet) {
    if (!m.gifts?.length || M().claimed.includes(m.id)) return;
    for (const g of m.gifts) give(g, quiet);
    M().claimed.push(m.id);
    if (!M().read.includes(m.id)) M().read.push(m.id);
    save.update({ mail: M() });
    save.flush();
    onChange?.(unread());
  }
  // 一鍵領取 (James 2026-12-06: 「信件內增加一鍵領取功能」): opens every letter that still has a
  // gift in it (letters to everybody, rent, 回饋金, 配息, return gifts…) and takes them all at once,
  // through the same claim() as the single 領取 button, so each letter is still claimed once per
  // save. A letter that ever asks the player to choose (`choice` / `pick`) is left for them to open.
  // Afterwards a summary card at the top of the box adds up what came in.
  const waiting = () => mails.filter((x) => x.gifts?.length && !M().claimed.includes(x.id) && !x.choice && !x.pick);
  let summary = null;
  function claimAll() {
    const todo = waiting();
    if (!todo.length) return;
    const sum = new Map();
    for (const m of todo) {
      for (const g of m.gifts) {
        const key = `${g.kind}:${g.key || ''}`;
        const n = g.kind === 'clothes' || g.kind === 'buff' ? 1 : (g.n || 1);
        const s = sum.get(key);
        if (s && g.kind !== 'clothes' && g.kind !== 'buff') s.n += n;
        else sum.set(s ? `${key}#${sum.size}` : key, { ...g, n });
      }
      claim(m, true);
    }
    play('paper');
    give?.quietDone?.();
    summary = { n: todo.length, text: [...sum.values()].map(GIFT_NAME).join('、') };
    render();
  }
  function allBtn() {
    if (!dom.all) return;
    const n = waiting().length;
    dom.all.disabled = !n;
    dom.all.textContent = n ? `🎁 一鍵領取全部禮物（${n} 封）` : '沒有待領取的禮物';
  }
  if (dom.all) dom.all.onclick = claimAll;
  function render() {
    const list = dom.list;
    clearBtn();
    allBtn();
    const card = summary ? `<li class="mail-sum"><b>🎁 一次領取了 ${summary.n} 封信的禮物</b><span></span><button class="chip" data-sum-x>好</button></li>` : '';
    if (!mails.length) { list.innerHTML = card + '<li class="empty">信箱是空的。</li>'; sumWire(list); return; }
    list.innerHTML = card + mails.map((m) => {
      const isOpen = open === m.id;
      const read = M().read.includes(m.id);
      const claimed = M().claimed.includes(m.id);
      const gifts = m.gifts?.length ? `<div class="gifts">🎁 ${m.gifts.map(GIFT_NAME).join('、')}</div>` : '';
      return `<li class="mail ${read ? 'read' : 'new'}" data-id="${m.id}">
        <div class="head"><b>${read ? '' : '● '}${m.title}</b><small>${m.from || ''}・${m.date || ''}</small></div>
        ${isOpen ? `<p>${m.body || ''}</p>${gifts}${m.gifts?.length ? `<button class="chip ${claimed ? '' : 'buy'}" data-claim="${m.id}" ${claimed ? 'disabled' : ''}>${claimed ? '已領取' : '領取'}</button>` : ''}` : gifts ? (claimed ? '<small class="has-gift">✓ 已領取</small>' : '<small class="has-gift">🎁 有附件</small>') : ''}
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
    sumWire(list);
  }
  function sumWire(list) {
    const el = list.querySelector('.mail-sum');
    if (!el) return;
    el.querySelector('span').textContent = summary.text;
    el.querySelector('[data-sum-x]').onclick = () => { summary = null; render(); };
  }
  // 刪除已讀 (James 2026-12-05: 「設計一個刪除已領取的按鈕給玩家使用」): throws away every letter
  // that is read and has nothing left to claim. The player's own letters leave the save; letters
  // sent to everybody are only hidden (their ids stay in claimed, so a gift is never given twice).
  // Two taps: the first says how many, the second deletes.
  const spentRead = () => mails.filter((x) => M().read.includes(x.id) && (!x.gifts?.length || M().claimed.includes(x.id)));
  let armed = 0;
  function clearBtn() {
    if (!dom.clear) return;
    const n = spentRead().length;
    dom.clear.disabled = !n;
    dom.clear.textContent = armed ? `再按一次，刪除 ${n} 封` : '🗑 刪除已讀';
    dom.clear.classList.toggle('warn', !!armed);
  }
  if (dom.clear) dom.clear.onclick = () => {
    const gone = spentRead();
    if (!gone.length) return;
    if (!armed) { armed = setTimeout(() => { armed = 0; clearBtn(); }, 3000); clearBtn(); return; }
    clearTimeout(armed); armed = 0;
    const m = M();
    const ids = new Set(gone.map((x) => x.id));
    m.own = (m.own || []).filter((x) => !ids.has(x.id));
    m.hidden = [...new Set([...(m.hidden || []), ...gone.filter((x) => sent.includes(x)).map((x) => x.id)])];
    if (ids.has(open)) open = null;
    save.update({ mail: m });
    save.flush?.();
    mails = all();
    play('paper');
    onChange?.(unread());
    render();
  };
  function show() { render(); dom.panel.classList.add('show'); fetchMail().then(render); }
  dom.close.onclick = () => { summary = null; dom.panel.classList.remove('show'); };
  mails = all();
  setTimeout(() => onChange?.(unread()), 0);
  fetchMail();
  setInterval(fetchMail, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchMail(); });
  return { show, unread, post, postOnce, drop, refresh: fetchMail, get mails() { return mails; } };
}
