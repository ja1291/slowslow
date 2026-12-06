// Input: on-screen joystick + buttons for phones, WASD / arrows / Space / E / F / Esc for keyboards.
import { closeTop, layerOpen } from './esc.js';
import { ui } from './uiscale.js';
// Produces a move vector in screen terms (x right, y up, length 0..1) and button edges.

// Fingers on the screen are counted from pointerdown / pointerup, and a phone does not always
// send the "up": a system gesture, a notification pulled down, switching apps, a palm on the
// glass. One finger that never "lifted" made every later one-finger drag count as a two-finger
// pinch, so the view would not turn any more and zoomed by itself until the page was reloaded
// (James 2026-12-04: 室內視角很容易被鎖定). Whoever counts fingers registers here and forgets
// them all whenever the screen is known to be empty: the first finger of a new touch going down,
// the last one lifting, or the page losing focus.
const touchResets = [];
let touchResetReady = false;
export function onTouchReset(fn) {
  touchResets.push(fn);
  if (touchResetReady) return;
  touchResetReady = true;
  const all = () => { for (const f of touchResets) f(); };
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && e.isPrimary) all(); }, true);
  const none = (e) => { if (!e.touches || e.touches.length === 0) all(); };
  window.addEventListener('touchend', none, { capture: true, passive: true });
  window.addEventListener('touchcancel', none, { capture: true, passive: true });
  window.addEventListener('blur', all);
  window.addEventListener('pagehide', all);
  document.addEventListener('visibilitychange', () => { if (document.hidden) all(); });
}

export function createInput({ stick, knob, jumpBtn, actBtn, runBtn, zoomTarget }) {
  const keys = new Set();
  const state = { x: 0, y: 0, jump: false, act: false, run: false, zoom: 0, lookX: 0, lookY: 0, resetView: false };
  let lookX = 0; // camera turn, accumulated between polls (radians-ish units, see main)
  let lookY = 0;
  let resetEdge = false;
  let runToggle = false;
  let zoomDelta = 0;
  let jumpEdge = false;
  let actEdge = false;

  // ---- keyboard ----
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };
  // (James 2026-12-06: 單擊 Shift 是「切換」跑步, like R; it used to be hold-to-run)
  // typing in a text box (從頭開始 confirmation): the keys are for the box, not the cat
  const typing = (e) => e.isComposing || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
  window.addEventListener('keydown', (e) => {
    // Esc: close the topmost open panel, one layer a press (James 2026-12-06, esc.js);
    // in a text box it only lets go of the box
    if (e.code === 'Escape' && !e.repeat) {
      if (typing(e)) { e.target.blur?.(); return; }
      if (closeTop()) e.preventDefault();
      return;
    }
    if (e.repeat || typing(e)) return;
    if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
    if (e.code === 'Space') { jumpEdge = true; e.preventDefault(); }
    // F (and E / Enter): the on-screen action button, whatever it says now (出門, 開車, 下車, 交談…)
    // (James 2026-12-06); not while a panel is open, so it can't reach the cat behind the panel
    if ((e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Enter') && !layerOpen()) actEdge = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setRun(!runToggle);
    if (e.code === 'KeyR') setRun(!runToggle);
    if (e.code === 'KeyC') resetEdge = true;
    if (e.code === 'KeyQ') lookX -= 0.35;
    if (e.code === 'KeyZ') lookX += 0.35;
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
    let dx = (e.clientX - cx) / ui(); // the stick is zoomed by the UI size (uiscale.js)
    let dy = (e.clientY - cy) / ui();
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

  // camera: on a computer, hold the right mouse button and drag to turn the view (up/down tilts);
  // on a phone, drag one finger on the open view (not the joystick or buttons) to turn it, and
  // with two fingers pinch to zoom or twist to turn. Wheel zooms.
  zoomTarget.addEventListener('wheel', (e) => { zoomDelta += Math.sign(e.deltaY) * 0.25; e.preventDefault(); }, { passive: false });
  zoomTarget.addEventListener('contextmenu', (e) => e.preventDefault());
  const pts = new Map();
  let pinchD = 0;
  let twistA = null;
  let twistSum = 0;
  let twisting = false;
  let mouseLook = null;
  // after two fingers (a pinch), one finger left on the glass does nothing until it lifts too:
  // the fingers never leave at the same moment, and the last one sliding off used to turn and
  // tilt the view a little with every pinch
  let wasMulti = false;
  onTouchReset(() => { pts.clear(); pinchD = 0; twistA = null; mouseLook = null; wasMulti = false; });
  zoomTarget.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      // (the left button turns the view as well: nothing else uses a drag on the open view)
      // (no pointer capture for it: 布置 and 施工 listen for the same drag on the canvas)
      if (e.button === 2 || e.button === 0) { mouseLook = [e.clientX, e.clientY]; if (e.button === 2) zoomTarget.setPointerCapture?.(e.pointerId); }
      return;
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size > 1) wasMulti = true;
    pinchD = 0;
    twistA = null;
    twistSum = 0;
    twisting = false;
  });
  zoomTarget.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      if (mouseLook && e.buttons & 3) {
        lookX += (e.clientX - mouseLook[0]) * 0.006;
        lookY += (e.clientY - mouseLook[1]) * 0.004;
        mouseLook = [e.clientX, e.clientY];
      }
      return;
    }
    const prev = pts.get(e.pointerId);
    if (!prev) return;
    const cur = [e.clientX, e.clientY];
    pts.set(e.pointerId, cur);
    if (pts.size === 1) {
      if (wasMulti) return;
      lookX += (cur[0] - prev[0]) * 0.008;
      lookY += (cur[1] - prev[1]) * 0.005;
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinchD) zoomDelta += (pinchD - d) * 0.01;
      pinchD = d;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (twistA !== null) {
        let dA = ang - twistA;
        dA = Math.atan2(Math.sin(dA), Math.cos(dA));
        // (a pinch always wobbles a little: it only counts as a twist once it clearly is one)
        twistSum += dA;
        if (twisting || Math.abs(twistSum) > 0.2) { twisting = true; lookX -= dA; }
      }
      twistA = ang;
    }
  });
  const lift = (e) => {
    if (e.pointerType === 'mouse') { if (!(e.buttons & 3)) mouseLook = null; return; }
    pts.delete(e.pointerId);
    if (!pts.size) wasMulti = false;
    pinchD = 0;
    twistA = null;
    twistSum = 0;
    twisting = false;
  };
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
    state.lookX = lookX;
    state.lookY = lookY;
    state.resetView = resetEdge;
    lookX = 0;
    lookY = 0;
    resetEdge = false;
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
    look(dx, dy = 0) { lookX += dx; lookY += dy; },
    jump() { jumpEdge = true; },
    act() { actEdge = true; },
  };

  return { poll, setRun, resetView() { resetEdge = true; } };
}
