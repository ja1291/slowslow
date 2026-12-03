// 林慢慢's inner monologue (OS): a thought bubble that floats above her head,
// types itself out, then fades. A new line replaces the current one.

export function createThoughts(el) {
  const text = el.querySelector('.os-text');
  let full = '';
  let shown = 0;
  let typeT = 0;
  let life = 0;
  let visible = false;

  function say(line) {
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
      el.style.transform = `translate(${Math.round(screen.x)}px, ${Math.round(screen.y)}px) translate(-50%, -100%)`;
    }
  }

  return { say, hide, update, isShowing: () => visible };
}
