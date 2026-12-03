// Input: on-screen joystick + buttons for phones, WASD / arrows / Space / E for keyboards.
// Produces a move vector in screen terms (x right, y up, length 0..1) and button edges.

export function createInput({ stick, knob, jumpBtn, actBtn, runBtn, zoomTarget }) {
  const keys = new Set();
  const state = { x: 0, y: 0, jump: false, act: false, run: false, zoom: 0 };
  let runToggle = false;
  let zoomDelta = 0;
  let jumpEdge = false;
  let actEdge = false;

  // ---- keyboard ----
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'run', ShiftRight: 'run',
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
    if (e.code === 'Space') { jumpEdge = true; e.preventDefault(); }
    if (e.code === 'KeyE' || e.code === 'Enter') actEdge = true;
    if (e.code === 'KeyR') setRun(!runToggle);
    if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomDelta -= 0.5;
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomDelta += 0.5;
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

  // run: a toggle on the phone, hold Shift (or press R) on a keyboard
  function setRun(on) {
    runToggle = on;
    runBtn.classList.toggle('on', on);
  }
  runBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); setRun(!runToggle); });

  // zoom: mouse wheel, or pinch with two fingers anywhere on the game view
  zoomTarget.addEventListener('wheel', (e) => { zoomDelta += Math.sign(e.deltaY) * 0.25; e.preventDefault(); }, { passive: false });
  const pts = new Map();
  let pinchD = 0;
  zoomTarget.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); });
  zoomTarget.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinchD) zoomDelta += (pinchD - d) * 0.01;
      pinchD = d;
    }
  });
  const lift = (e) => { pts.delete(e.pointerId); pinchD = 0; };
  zoomTarget.addEventListener('pointerup', lift);
  zoomTarget.addEventListener('pointercancel', lift);
  actBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); actEdge = true; });

  function poll() {
    let x = sx;
    let y = sy;
    if (keys.size) {
      x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      y = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
      const len = Math.hypot(x, y);
      if (len > 0) {
        x /= len;
        y /= len;
      }
    }
    // small dead zone
    const len = Math.hypot(x, y);
    if (len < 0.12) { x = 0; y = 0; }
    state.x = x;
    state.y = y;
    state.jump = jumpEdge;
    state.act = actEdge;
    state.run = runToggle || keys.has('run');
    state.zoom = zoomDelta;
    jumpEdge = false;
    actEdge = false;
    zoomDelta = 0;
    return state;
  }

  // lets scripted tests drive the cat: window.__input.set(x, y) / .jump() / .act()
  window.__input = {
    set(x, y) { sx = x; sy = y; },
    run(on) { setRun(on); },
    zoom(d) { zoomDelta += d; },
    jump() { jumpEdge = true; },
    act() { actEdge = true; },
  };

  return { poll, setRun };
}
