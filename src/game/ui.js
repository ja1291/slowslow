// Small UI motion helpers (James 2026-12-04: "參考 APPLE 的 UI 感覺"). Everything moves on the
// same soft spring-like curve iOS uses for sheets, short and quiet: things grow out of where they
// were tapped and fold back into it, nothing bounces around.
export const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const dur = (ms) => (reduced() ? 1 : ms);

// open / fold away a box that sits in the flow (the menu's 上班 / 打工兼差 / 停車位置 rows)
export function expand(el, on, { cls = 'show' } = {}) {
  const open = el.classList.contains(cls);
  if (on === open && !el._folding) return;
  el._anim?.cancel();
  el._folding = false;
  const cs = getComputedStyle(el);
  if (on) {
    el.classList.add(cls);
    const h = el.scrollHeight;
    el._anim = el.animate([
      { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0, transform: 'translateY(-6px) scale(0.98)', overflow: 'hidden' },
      { height: `${h}px`, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: 1, transform: 'none', overflow: 'hidden' },
    ], { duration: dur(420), easing: EASE });
  } else {
    const h = el.offsetHeight;
    el._folding = true;
    el._anim = el.animate([
      { height: `${h}px`, opacity: 1, transform: 'none', overflow: 'hidden' },
      { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0, transform: 'translateY(-6px) scale(0.98)', overflow: 'hidden' },
    ], { duration: dur(300), easing: EASE });
    el._anim.onfinish = () => { el._folding = false; el.classList.remove(cls); };
  }
}
// one open at a time inside a group (an accordion): opening one folds the others
export function accordion(boxes) {
  return (box, on = !box.classList.contains('show') || box._folding) => {
    for (const b of boxes) if (b !== box && b.classList.contains('show')) expand(b, false);
    expand(box, on);
    return on;
  };
}

// a centred panel pops in from slightly smaller and fades; closing reverses it
export function popIn(el, { cls = 'show', from = 'translate(-50%, -50%) scale(0.94)', to = 'translate(-50%, -50%)' } = {}) {
  el._pop?.cancel();
  el.classList.add(cls);
  el._pop = el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: to }], { duration: dur(380), easing: EASE });
}
export function popOut(el, { cls = 'show', from = 'translate(-50%, -50%)', to = 'translate(-50%, -50%) scale(0.95)' } = {}) {
  if (!el.classList.contains(cls)) return;
  el._pop?.cancel();
  el._pop = el.animate([{ opacity: 1, transform: from }, { opacity: 0, transform: to }], { duration: dur(220), easing: EASE });
  el._pop.onfinish = () => el.classList.remove(cls);
}

// an iOS-style alert: title, a line or two, 取消 / OK. Resolves true when OK is pressed.
export function confirmBox({ title, text = '', ok = '確定', cancel = '取消', danger = false }) {
  return new Promise((resolve) => {
    const scrim = document.createElement('div');
    scrim.className = 'ui-scrim';
    const box = document.createElement('div');
    box.className = 'ui-alert';
    box.setAttribute('role', 'alertdialog');
    box.innerHTML = `<b></b><p></p><div class="ui-alert-row"><button class="chip" data-no></button><button class="chip ${danger ? 'danger' : 'buy'}" data-ok></button></div>`;
    box.querySelector('b').textContent = title;
    box.querySelector('p').textContent = text; // plain text; line breaks show (pre-line)
    box.querySelector('[data-no]').textContent = cancel;
    box.querySelector('[data-ok]').textContent = ok;
    document.body.append(scrim, box);
    scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(240), easing: EASE });
    box.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(1.08)' }, { opacity: 1, transform: 'translate(-50%, -50%)' }], { duration: dur(320), easing: EASE });
    const done = (v) => {
      scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(180), easing: EASE });
      const a = box.animate([{ opacity: 1, transform: 'translate(-50%, -50%)' }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.96)' }], { duration: dur(180), easing: EASE });
      a.onfinish = () => { scrim.remove(); box.remove(); };
      resolve(v);
    };
    const stop = (e) => { e.stopPropagation(); };
    scrim.addEventListener('pointerdown', (e) => { stop(e); e.preventDefault(); done(false); });
    box.addEventListener('pointerdown', stop);
    box.querySelector('[data-no]').onclick = () => done(false);
    box.querySelector('[data-ok]').onclick = () => done(true);
  });
}
