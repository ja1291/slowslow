// Input: on-screen joystick + buttons for phones, WASD / arrows / Space / E for keyboards.
// Produces a move vector in screen terms (x right, y up, length 0..1) and button edges.

export function createInput({ stick, knob, jumpBtn, actBtn }) {
  const keys = new Set();
  const state = { x: 0, y: 0, jump: false, act: false };
  let jumpEdge = false;
  let actEdge = false;

  // ---- keyboard ----
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'slow', ShiftRight: 'slow',
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
    if (e.code === 'Space') { jumpEdge = true; e.preventDefault(); }
    if (e.code === 'KeyE' || e.code === 'Enter') actEdge = true;
  });
  window.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
  window.addEventListener('blur', () => keys.clear());

  // ---- joystick ----
  let touchId = null;
  let cx = 0;
  let cy = 0;
  const R = 46;
  let sx = 0;
  let sy = 0;
  function setKnob(dx, dy) {
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  stick.addEventListener('pointerdown', (e) => {
    touchId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    const r = stick.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    move(e);
  });
  function move(e) {
    if (e.pointerId !== touchId) return;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    setKnob(dx, dy);
    sx = dx / R;
    sy = -dy / R;
  }
  stick.addEventListener('pointermove', move);
  const end = (e) => {
    if (e.pointerId !== touchId) return;
    touchId = null;
    sx = 0;
    sy = 0;
    setKnob(0, 0);
  };
  stick.addEventListener('pointerup', end);
  stick.addEventListener('pointercancel', end);

  jumpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); jumpEdge = true; });
  actBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); actEdge = true; });

  function poll() {
    let x = sx;
    let y = sy;
    if (keys.size) {
      x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      y = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
      const len = Math.hypot(x, y);
      if (len > 0) {
        const mag = keys.has('slow') ? 0.4 : 1;
        x = (x / len) * mag;
        y = (y / len) * mag;
      }
    }
    // small dead zone
    const len = Math.hypot(x, y);
    if (len < 0.12) { x = 0; y = 0; }
    state.x = x;
    state.y = y;
    state.jump = jumpEdge;
    state.act = actEdge;
    jumpEdge = false;
    actEdge = false;
    return state;
  }

  // lets scripted tests drive the cat: window.__input.set(x, y) / .jump() / .act()
  window.__input = {
    set(x, y) { sx = x; sy = y; },
    jump() { jumpEdge = true; },
    act() { actEdge = true; },
  };

  return { poll };
}
