// 林慢慢's phone (James 2026-12-04): one chat room per person (拉拉, 高市長, and 校安中心 when work
// calls), tabs along the top. A 📱 button in the top bar with an unread badge; new messages slide
// down as a banner; a call shows a ringing card. In a chat: their messages and photos, "輸入中…"
// while they type, 已讀 under the cat's messages once seen, quick replies to whatever they just
// asked, and a row of things the cat can send any time (messages and stickers). Kept in the save.

const MAX = 60; // per room
// what the cat can send any time: [kind, what it says]
export const SENDS = [
  ['out', '我出門囉 🐾'],
  ['home', '我要回家了～'],
  ['what', '你在幹嘛？'],
  ['eat', '吃飽了沒？'],
  ['miss', '想你 💕'],
  ['love', '最喜歡你了'],
  ['tired', '今天好累……'],
  ['happy', '今天超開心！'],
  ['pic', '（傳了一張自拍）📸'],
  ['sticker', '🐱👍'],
  ['sticker', '😽💤'],
  ['sticker', '🐟❓'],
];
const NAMES = { lala: '拉拉', gao: '高市長', me: '我', safety: '校安中心' };
const ROOMS = ['lala', 'gao', 'safety'];

export function createPhone({ save, dom, onOpen, clock }) {
  const { btn, panel, banner, call } = dom;
  if (!save.data.phone) save.update({ phone: { msgs: [], unread: 0 } });
  const P = () => save.data.phone;
  // older saves: one list for everything; sort it into rooms
  if (!P().rooms) {
    const rooms = { lala: [], gao: [], safety: [] };
    for (const m of P().msgs || []) (rooms[m.from === 'me' ? 'lala' : m.from] || rooms.lala).push(m);
    P().rooms = rooms;
    P().un = { lala: P().unread || 0, gao: 0, safety: 0 };
    delete P().msgs;
    save.update({ phone: P() });
  }
  const R = (th) => (P().rooms[th] ||= []);
  let room = 'lala';
  // game time when we have it (第2天 12:05), else the real time
  const time = (m) => {
    if (m.g === undefined) return new Date(m.t).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const d = Math.floor(m.g / 1440) + 1;
    const h = Math.floor((m.g % 1440) / 60);
    return `第${d}天 ${String(h).padStart(2, '0')}:${String(Math.floor(m.g % 60)).padStart(2, '0')}`;
  };
  const replies = {}; // quick replies offered for the latest message, per room
  const actions = {}; // a standing action shown in a room while it applies
  const chats = {}; // who answers the cat's messages in each room: (kind, text) => reply | null
  const typing = {};
  let photoRender = null; // draws a photo card ({ card }) into an image

  // they answer after a moment of "輸入中…"; what the cat sent before gets 已讀. A reply can come
  // in several bubbles (`more`), and can ask something back (`quick`: the cat's options)
  function reply(th, r, delay = 1400) {
    if (!r) return;
    typing[th] = true;
    if (isOpen()) render();
    setTimeout(() => {
      typing[th] = false;
      for (const m of R(th)) if (m.from === 'me') m.read = true;
      push(th, th, r.text, r.photo);
      if (r.quick && !r.more?.length) replies[th] = r.quick;
      if (isOpen() && room === th) { P().un[th] = 0; render(); } else notify(th, r.photo ? `📷 ${r.text || '傳了一張照片'}` : r.text);
      save.update({ phone: P() });
      badge();
      if (r.more?.length) {
        const [next, ...rest] = r.more;
        const n = typeof next === 'string' ? { text: next } : next;
        reply(th, { ...n, more: rest, quick: r.quick, delay: n.delay ?? 900 + (n.text || '').length * 60 });
      }
    }, r.delay ?? delay);
  }
  const isOpen = () => panel.classList.contains('show');
  const total = () => Object.values(P().un).reduce((a, b) => a + b, 0);
  function badge() {
    const n = total();
    btn.innerHTML = `📱${n ? `<i>${n}</i>` : ''}`;
    btn.classList.toggle('ring', n > 0);
  }
  const bubble = (m) => {
    let photo = '';
    if (m.photo?.card && photoRender) photo = `<div class="photo card"><img src="${photoRender(m.photo.card)}" alt=""><em>${m.photo.caption || ''}</em></div>`;
    else if (m.photo) photo = `<div class="photo"><span>${m.photo.pic || '📷'}</span><em>${m.photo.caption || ''}</em></div>`;
    const read = m.from === 'me' && m.read ? '已讀・' : '';
    return `<div class="msg ${m.from === 'me' ? 'me' : 'them'}">${photo}${m.text ? `<p>${m.text}</p>` : ''}<small>${read}${time(m)}</small></div>`;
  };
  function render() {
    // tabs: the people, and 校安中心 once it has called
    const tabs = ROOMS.filter((t) => t !== 'safety' || R('safety').length);
    panel.querySelector('.tabs').innerHTML = tabs.map((t) => `<button class="chip ${t === room ? 'on' : ''}" data-t="${t}">${NAMES[t]}${P().un[t] && t !== room ? `<i>${P().un[t]}</i>` : ''}</button>`).join('');
    panel.querySelectorAll('.tabs button').forEach((b) => { b.onclick = () => { room = b.dataset.t; P().un[room] = 0; save.update({ phone: P() }); badge(); render(); }; });
    const msgs = R(room);
    panel.querySelector('.msgs').innerHTML = (msgs.length ? msgs.map(bubble).join('') : '<p class="empty">還沒有訊息。</p>')
      + (typing[room] ? `<div class="msg them typing"><p>${NAMES[room]}輸入中<b>…</b></p></div>` : '');
    const box = panel.querySelector('.msgs');
    box.scrollTop = box.scrollHeight;
    const rp = panel.querySelector('.replies');
    // a standing action (e.g. order 拉拉's food delivered), the quick replies to the last message,
    // then the things the cat can send any time
    const act = actions[room]?.();
    const special = [...(act ? [{ text: act.label, act: act.run }] : []), ...(replies[room] || []).filter((r) => !(act && r.act))];
    const free = chats[room] ? SENDS.map(([kind, text]) => ({ text: kind === 'love' ? `最喜歡${NAMES[room]}了` : text, kind, free: true })) : [];
    const list = [...special, ...free];
    rp.innerHTML = list.map((r, i) => `<button class="chip ${r.act ? 'buy' : ''} ${r.free ? 'free' : 'quick'} ${r.kind === 'sticker' ? 'sticker' : ''}" data-i="${i}">${r.text}</button>`).join('');
    const th = room;
    rp.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const r = list[Number(b.dataset.i)];
        if (!r.free) replies[th] = null;
        if (r.act) {
          const res = r.act();
          const me = typeof res === 'string' ? res : res?.me;
          if (me) push(th, 'me', me);
          render();
          if (res?.them) reply(th, { text: res.them });
          return;
        }
        push(th, 'me', r.text);
        render();
        if (r.then) reply(th, typeof r.then === 'string' ? { text: r.then } : r.then);
        else if (r.free) reply(th, chats[th](r.kind, r.text));
      };
    });
  }
  function push(th, from, text, photo) {
    const list = R(th);
    list.push({ from, text, photo, t: Date.now(), g: clock ? clock.total : undefined });
    if (list.length > MAX) list.splice(0, list.length - MAX);
    save.update({ phone: P() });
  }
  let bannerT = null;
  function notify(from, text) {
    P().un[from] = (P().un[from] || 0) + 1;
    banner.innerHTML = `<b>${NAMES[from] || from}</b> ${text}`;
    banner.dataset.room = from;
    banner.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => banner.classList.remove('show'), 5000);
  }
  // a message (optionally a photo { pic, caption } or { card, caption }) arriving
  function receive(from, text, quick = null, photo = null) {
    push(from, from, text, photo);
    replies[from] = quick;
    for (const m of R(from)) if (m.from === 'me') m.read = true;
    if (isOpen() && room === from) render();
    else notify(from, photo ? `📷 ${text || '傳了一張照片'}` : text);
    save.update({ phone: P() });
    badge();
  }
  function open(th) {
    if (th) room = th;
    else if (!P().un[room]) room = ROOMS.find((t) => P().un[t]) || room;
    panel.classList.add('show');
    banner.classList.remove('show');
    P().un[room] = 0;
    save.update({ phone: P() });
    badge();
    render();
    onOpen?.();
  }
  btn.onclick = () => (isOpen() ? panel.classList.remove('show') : open());
  banner.onclick = () => open(banner.dataset.room);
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
    // (the room is 拉拉's unless said otherwise)
    setAction: (f, th = 'lala') => { actions[th] = f; },
    setChat: (f, th = 'lala') => { chats[th] = f; },
    setPhotoRenderer: (f) => { photoRender = f; },
    get unread() { return total(); },
  };
}
