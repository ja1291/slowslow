// 林慢慢's phone (James 2026-12-04): the chat with 拉拉 (and 校安中心 at work). A 📱 button in the
// top bar with an unread badge; new messages slide down as a banner; a call shows a ringing card.
// In the chat: 拉拉's messages and photos, "輸入中…" while she types, 已讀 under the cat's
// messages once she's seen them, quick replies to whatever she just asked, and a row of things
// the cat can send any time (messages and stickers). Kept in the save.

const MAX = 50;
// what the cat can send any time: [kind, what it says]
export const SENDS = [
  ['out', '我出門囉 🐾'],
  ['home', '我要回家了～'],
  ['what', '你在幹嘛？'],
  ['eat', '吃飽了沒？'],
  ['miss', '想你 💕'],
  ['love', '最喜歡拉拉了'],
  ['tired', '今天好累……'],
  ['happy', '今天超開心！'],
  ['pic', '（傳了一張自拍）📸'],
  ['sticker', '🐱👍'],
  ['sticker', '😽💤'],
  ['sticker', '🐟❓'],
];

export function createPhone({ save, dom, onOpen, clock }) {
  const { btn, panel, banner, call } = dom;
  if (!save.data.phone) save.update({ phone: { msgs: [], unread: 0 } });
  const P = () => save.data.phone;
  // game time when we have it (第2天 12:05), else the real time
  const time = (m) => {
    if (m.g === undefined) return new Date(m.t).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const d = Math.floor(m.g / 1440) + 1;
    const h = Math.floor((m.g % 1440) / 60);
    return `第${d}天 ${String(h).padStart(2, '0')}:${String(Math.floor(m.g % 60)).padStart(2, '0')}`;
  };
  const NAMES = { lala: '拉拉', me: '我', safety: '校安中心' };
  let replies = null; // quick replies offered for the latest message
  let actionFn = null; // a standing action shown in the chat while it applies
  let chatFn = null; // who answers the cat's messages (拉拉): (kind, text) => { text, photo, delay } | null
  let typing = false;

  // 拉拉 answers after a moment of "輸入中…"; what the cat sent before gets 已讀. A reply can
  // come in several bubbles (`more`), and can ask something back (`quick`: the cat's options)
  function reply(r, delay = 1400) {
    if (!r) return;
    typing = true;
    if (panel.classList.contains('show')) render();
    setTimeout(() => {
      typing = false;
      for (const m of P().msgs) if (m.from === 'me') m.read = true;
      push('lala', r.text, r.photo);
      if (r.quick && !r.more?.length) replies = r.quick;
      if (panel.classList.contains('show')) { P().unread = 0; render(); } else notify('lala', r.text);
      save.update({ phone: P() });
      badge();
      if (r.more?.length) {
        const [next, ...rest] = r.more;
        const n = typeof next === 'string' ? { text: next } : next;
        reply({ ...n, more: rest, quick: r.quick, delay: n.delay ?? 900 + n.text.length * 60 });
      }
    }, r.delay ?? delay);
  }
  const later = (text) => reply({ text });

  function badge() {
    const n = P().unread;
    btn.innerHTML = `📱${n ? `<i>${n}</i>` : ''}`;
    btn.classList.toggle('ring', n > 0);
  }
  const bubble = (m) => {
    const photo = m.photo ? `<div class="photo"><span>${m.photo.pic}</span><em>${m.photo.caption}</em></div>` : '';
    const read = m.from === 'me' && m.read ? '已讀・' : '';
    return `<div class="msg ${m.from === 'me' ? 'me' : 'them'}">${photo}${m.text ? `<p>${m.text}</p>` : ''}<small>${read}${time(m)}</small></div>`;
  };
  function render() {
    const msgs = P().msgs;
    panel.querySelector('.msgs').innerHTML = (msgs.length ? msgs.map(bubble).join('') : '<p class="empty">還沒有訊息。</p>')
      + (typing ? '<div class="msg them typing"><p>拉拉輸入中<b>…</b></p></div>' : '');
    const box = panel.querySelector('.msgs');
    box.scrollTop = box.scrollHeight;
    const rp = panel.querySelector('.replies');
    // a standing action (e.g. order 拉拉's food delivered), the quick replies to the last message,
    // then the things the cat can send any time
    const act = actionFn?.();
    const special = [...(act ? [{ text: act.label, act: act.run }] : []), ...(replies || []).filter((r) => !(act && r.act))];
    const free = chatFn ? SENDS.map(([kind, text]) => ({ text, kind, free: true })) : [];
    const list = [...special, ...free];
    rp.innerHTML = list.map((r, i) => `<button class="chip ${r.act ? 'buy' : ''} ${r.free ? 'free' : 'quick'} ${r.kind === 'sticker' ? 'sticker' : ''}" data-i="${i}">${r.text}</button>`).join('');
    rp.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const r = list[Number(b.dataset.i)];
        if (!r.free) replies = null;
        if (r.act) {
          const res = r.act();
          const me = typeof res === 'string' ? res : res?.me;
          if (me) push('me', me);
          render();
          if (res?.them) later(res.them);
          return;
        }
        push('me', r.text);
        render();
        if (r.then) reply(typeof r.then === 'string' ? { text: r.then } : r.then);
        else if (r.free) reply(chatFn(r.kind, r.text));
      };
    });
  }
  function push(from, text, photo) {
    const p = P();
    p.msgs.push({ from, text, photo, t: Date.now(), g: clock ? clock.total : undefined });
    if (p.msgs.length > MAX) p.msgs.splice(0, p.msgs.length - MAX);
    save.update({ phone: p });
  }
  let bannerT = null;
  function notify(from, text) {
    P().unread += 1;
    banner.innerHTML = `<b>${NAMES[from] || from}</b> ${text}`;
    banner.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => banner.classList.remove('show'), 5000);
  }
  // a message (optionally a photo { pic, caption }) arriving
  function receive(from, text, quick = null, photo = null) {
    push(from, text, photo);
    replies = quick;
    if (from === 'lala') for (const m of P().msgs) if (m.from === 'me') m.read = true;
    if (panel.classList.contains('show')) render();
    else notify(from, photo ? `📷 ${text || '傳了一張照片'}` : text);
    save.update({ phone: P() });
    badge();
  }
  function open() {
    panel.classList.add('show');
    banner.classList.remove('show');
    P().unread = 0;
    save.update({ phone: P() });
    badge();
    render();
    onOpen?.();
  }
  btn.onclick = () => (panel.classList.contains('show') ? panel.classList.remove('show') : open());
  banner.onclick = open;
  panel.querySelector('.close').onclick = () => panel.classList.remove('show');

  // a phone call: rings until picked up, then the lines one by one
  function ring(from, lines, after) {
    call.innerHTML = `<p class="who">${NAMES[from] || from}</p><p class="state">來電中……</p><button class="chip buy pick">接聽</button>`;
    call.classList.add('show');
    call.querySelector('.pick').onclick = () => {
      let i = 0;
      const next = () => {
        if (i >= lines.length) { call.classList.remove('show'); after?.(); return; }
        call.innerHTML = `<p class="who">${NAMES[from] || from}</p><p class="line">「${lines[i]}」</p><button class="chip buy">${i === lines.length - 1 ? '掛斷' : '嗯嗯'}</button>`;
        call.querySelector('button').onclick = next;
        i++;
      };
      next();
    };
  }
  badge();
  return {
    receive, open, ring,
    setAction: (f) => { actionFn = f; },
    setChat: (f) => { chatFn = f; },
    get unread() { return P().unread; },
  };
}
