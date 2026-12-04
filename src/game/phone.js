// 林慢慢's phone (James 2026-12-04): messages from 拉拉 (and later others). A 📱 button in the
// top bar with an unread badge; tapping it opens the chat. Incoming messages also pop up as a
// banner; a phone call shows a full ringing card you pick up. Kept in the save.

const MAX = 40;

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
  const later = (text) => setTimeout(() => { push('lala', text); if (panel.classList.contains('show')) { P().unread = 0; render(); } badge(); }, 1400);

  function badge() {
    const n = P().unread;
    btn.innerHTML = `📱${n ? `<i>${n}</i>` : ''}`;
    btn.classList.toggle('ring', n > 0);
  }
  function render() {
    const msgs = P().msgs;
    panel.querySelector('.msgs').innerHTML = msgs.length
      ? msgs.map((m) => `<div class="msg ${m.from === 'me' ? 'me' : 'them'}"><p>${m.text}</p><small>${time(m)}</small></div>`).join('')
      : '<p class="empty">還沒有訊息。</p>';
    const box = panel.querySelector('.msgs');
    box.scrollTop = box.scrollHeight;
    const rp = panel.querySelector('.replies');
    // a standing action (e.g. order 拉拉's food delivered) plus the quick replies to the last message
    const act = actionFn?.();
    const list = [...(act ? [{ text: act.label, act: act.run, standing: true }] : []), ...(replies || []).filter((r) => !(act && r.act))];
    rp.innerHTML = list.map((r, i) => `<button class="chip ${r.act ? 'buy' : ''}" data-i="${i}">${r.text}</button>`).join('');
    rp.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const r = list[Number(b.dataset.i)];
        replies = null;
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
        if (r.then) later(r.then);
      };
    });
  }
  function push(from, text) {
    const p = P();
    p.msgs.push({ from, text, t: Date.now(), g: clock ? clock.total : undefined });
    if (p.msgs.length > MAX) p.msgs.splice(0, p.msgs.length - MAX);
    save.update({ phone: p });
  }
  let bannerT = null;
  function receive(from, text, quick = null) {
    push(from, text);
    replies = quick;
    if (panel.classList.contains('show')) render();
    else {
      P().unread += 1;
      banner.innerHTML = `<b>${NAMES[from] || from}</b> ${text}`;
      banner.classList.add('show');
      clearTimeout(bannerT);
      bannerT = setTimeout(() => banner.classList.remove('show'), 5000);
    }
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
  return { receive, open, ring, setAction: (f) => { actionFn = f; }, get unread() { return P().unread; } };
}
