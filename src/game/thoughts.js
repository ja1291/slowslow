import { ui } from './uiscale.js';
// 林慢慢's inner monologue (OS): a thought bubble that floats above her head,
// types itself out, then fades. A new line replaces the current one.

export function createThoughts(el) {
  const text = el.querySelector('.os-text');
  let full = '';
  let shown = 0;
  let typeT = 0;
  let life = 0;
  let visible = false;

  // James 2026-12-06「選擇失敗或無法建造時是由小咪說話 但介面擋住對話導致玩家不知道 改為直接顯示文字框在最上層
  // 淡入淡出效果」: while a panel (menu, 城市建設, a shop…) is open, the line also shows in a box at the
  // very top of the screen, over everything, fading in and out
  let toastEl = null;
  let toastT = 0;
  function toast(line) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'top-toast';
      toastEl.setAttribute('role', 'status');
      Object.assign(toastEl.style, {
        position: 'fixed', left: '50%', top: 'calc(env(safe-area-inset-top, 0px) + 14px)', transform: 'translate(-50%, -8px)',
        zIndex: '2147483000', maxWidth: 'min(calc(88vw / var(--vz, 1)), 520px)', padding: '10px 16px', borderRadius: '14px',
        background: 'rgba(255, 250, 240, 0.97)', color: '#4a3a2c', boxShadow: '0 6px 24px rgba(0,0,0,0.22)',
        font: '600 15px/1.45 "Noto Sans TC", "PingFang TC", sans-serif', textAlign: 'center',
        opacity: '0', transition: 'opacity 0.35s ease, transform 0.35s ease', pointerEvents: 'none',
      });
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = `🐱 ${line}`;
    requestAnimationFrame(() => { toastEl.style.opacity = '1'; toastEl.style.transform = 'translate(-50%, 0)'; });
    clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.style.opacity = '0'; toastEl.style.transform = 'translate(-50%, -8px)'; }, (2.2 + line.length * 0.12) * 1000);
  }
  const panelOpen = () => !!document.querySelector('.panel.show, .sheet.show, .modal.show');

  function say(line) {
    if (panelOpen()) toast(line);
    full = line;
    shown = 0;
    typeT = 0;
    life = 2.2 + line.length * 0.16;
    visible = true;
    text.textContent = '';
    el.classList.add('show');
  }

  function hide() {
    visible = false;
    el.classList.remove('show');
  }

  // screen: {x, y} in CSS pixels of the point above the cat's head
  function update(dt, screen) {
    if (!visible) return;
    typeT += dt;
    const n = Math.min(full.length, Math.floor(typeT / 0.045));
    if (n !== shown) {
      shown = n;
      text.textContent = full.slice(0, n);
    }
    if (n >= full.length) {
      life -= dt;
      if (life <= 0) hide();
    }
    if (screen) {
      const z = ui(); // the bubble layer is zoomed by the UI size (uiscale.js)
      el.style.transform = `translate(${Math.round(screen.x / z)}px, ${Math.round(screen.y / z)}px) translate(-50%, -100%)`;
    }
  }

  return { say, hide, update, isShowing: () => visible };
}
