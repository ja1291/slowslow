// Sound (James 2026-12-04). Everything is made on the fly with the Web Audio API: no recordings,
// nothing to download, nothing anyone else owns. Muted until the first tap (browsers insist), and
// can be turned off in 選單.
//
// James 2026-12-05: 「全部都盡量避免 8bits 風格」. The first set was beeps: square and triangle
// waves at fixed pitches, which is exactly what old game consoles sound like. This set is built the
// way real things make sound instead:
// - things that are struck (coins, dishes, glass, nails, wood, bricks) ring at a few pitches that
//   are NOT whole multiples of each other, each fading at its own rate ("modal" sound: strike());
// - things that rub, pour, fry or rustle are noise through filters (paper, water, oil, saws, cloth);
// - a creak is a fast row of tiny catches through a narrow filter (stick-slip, as a real hinge does);
// - everything goes through one small room (a short generated reverb) and a soft limiter, so the
//   sounds sit in the same space and nothing jumps out. Volumes are kept low: it is a cozy game.
// Only the phone, the school chime and the little "達成" tunes are still notes, and those use bell /
// marimba tones (sines with fast-fading overtones), not chip waves.

// any module can make a sound without being handed sfx: import { play } from './sfx.js'
let current = null;
export function play(name, ...a) { try { current?.[name]?.(...a); } catch { /* sound must never break the game */ } }

export function createSfx({ enabled = true } = {}) {
  let ctx = null;
  let master = null; // everything ends here (then a soft limiter, then the speakers)
  let mix = null; // short sounds go here: dry to master plus a little of the room
  let on = enabled;
  let noiseBuf = null;
  // James 2026-12-05「目前音效好像消失了？」: the 12-05 set was mixed too quiet for phone speakers
  // (taps, paws, doors, furniture 3-5x under the old beeps). Louder overall, and the quiet ones boosted below.
  const LEVEL = 0.75;
  function chain(c) {
    // the limiter: catches the odd pile-up of sounds, otherwise does nothing
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 14;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    comp.connect(c.destination);
    const m = c.createGain();
    m.gain.value = on ? LEVEL : 0;
    m.connect(comp);
    // the room: 0.9 s of fading, darkened noise, a little louder on the left then the right
    const len = Math.floor(c.sampleRate * 0.9);
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * (1 - i / len) ** 3.2; }
    }
    const verb = c.createConvolver();
    verb.buffer = ir;
    const send = c.createGain();
    send.gain.value = 0.22;
    const x = c.createGain();
    x.connect(m);
    x.connect(send);
    send.connect(verb);
    verb.connect(m);
    return { master: m, mix: x };
  }
  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    ({ master, mix } = chain(ctx));
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  // iPhone Safari: audio only starts from a touchend / click, and after the app has been in the
  // background the context is left "interrupted" (not "suspended"), so resume whenever it is not running
  const unlock = () => { if (init() && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); });
  let offline = false; // true while a test renders a sound offline (see debug below)
  const ready = () => offline || (on && ctx && ctx.state === 'running');
  const now = () => ctx.currentTime;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---- building blocks ----
  function panned(out, pan) {
    if (!pan || !ctx.createStereoPanner) return out;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(out);
    return p;
  }
  // a plain tone: only sines and triangles, and only for the musical bits
  function tone({ type = 'sine', f = 440, f2 = null, t = 0, dur = 0.15, vol = 0.3, attack = 0.005, out = mix, curve = 'exp', pan = 0 }) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    const s = now() + t;
    o.frequency.setValueAtTime(f, s);
    if (f2) (curve === 'lin' ? o.frequency.linearRampToValueAtTime(f2, s + dur) : o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), s + dur));
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(vol, s + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g);
    g.connect(panned(out, pan));
    o.start(s);
    o.stop(s + dur + 0.05);
    return o;
  }
  // filtered noise with an envelope: rubbing, pouring, frying, thuds
  function noise({ t = 0, dur = 0.1, vol = 0.2, type = 'lowpass', f = 1200, f2 = null, q = 0.7, out = mix, attack = 0.005, pan = 0, hold = 0 }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    const s = now() + t;
    fl.frequency.setValueAtTime(f, s);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, s + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(vol, s + attack);
    if (hold) g.gain.setValueAtTime(vol, s + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(panned(out, pan));
    src.start(s, Math.random() * 1.5);
    src.stop(s + dur + 0.05);
    return { fl, g, src };
  }
  // something struck: a few inharmonic partials, each [ratio, loudness, seconds to fade], plus the
  // tick of the contact itself
  function strike({ t = 0, f = 1000, partials, vol = 0.1, out = mix, pan = 0, tick = 0.4, tickF = null }) {
    const s = now() + t;
    const g = ctx.createGain();
    g.gain.value = vol;
    g.connect(panned(out, pan));
    for (const [r, a, d] of partials) {
      const o = ctx.createOscillator();
      o.frequency.value = f * r * (1 + (Math.random() - 0.5) * 0.006);
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, s);
      e.gain.exponentialRampToValueAtTime(a, s + 0.0015);
      e.gain.exponentialRampToValueAtTime(0.0001, s + d);
      o.connect(e);
      e.connect(g);
      o.start(s);
      o.stop(s + d + 0.05);
    }
    if (tick) noise({ t, dur: 0.014, vol: vol * tick, type: 'bandpass', f: tickF || Math.min(9000, f * 1.6), q: 0.9, out, pan, attack: 0.001 });
  }
  // what things are made of
  const MAT = {
    coin: [[1, 1, 0.35], [2.76, 0.5, 0.2], [5.4, 0.3, 0.1], [8.93, 0.15, 0.05]],
    dullCoin: [[1, 1, 0.09], [2.76, 0.4, 0.05], [5.4, 0.2, 0.03]],
    ceramic: [[1, 1, 0.22], [2.32, 0.5, 0.12], [3.95, 0.3, 0.07], [6.1, 0.12, 0.04]],
    glass: [[1, 1, 0.6], [2.32, 0.45, 0.35], [4.25, 0.25, 0.18], [6.8, 0.1, 0.1]],
    wood: [[1, 1, 0.07], [2.57, 0.45, 0.04], [4.1, 0.2, 0.025]],
    nail: [[1, 1, 0.16], [2.43, 0.6, 0.1], [5.1, 0.3, 0.05], [7.9, 0.12, 0.03]],
    brick: [[1, 1, 0.05], [2.1, 0.5, 0.035], [3.3, 0.3, 0.02]],
    plastic: [[1, 1, 0.05], [1.9, 0.4, 0.03], [3.1, 0.2, 0.02]],
    // bar instruments, for the phone and the little tunes
    marimba: [[1, 1, 0.45], [3.93, 0.18, 0.09], [9.2, 0.05, 0.025]],
    celesta: [[1, 1, 0.9], [2, 0.18, 0.35], [3, 0.08, 0.15], [5.2, 0.03, 0.06]],
    tubular: [[1, 1, 2.2], [2.0, 0.45, 1.4], [3.0, 0.3, 0.9], [4.16, 0.22, 0.6], [5.43, 0.1, 0.4]],
  };
  // a row of tiny catches through narrow filters: a hinge, a floorboard, a stool leg
  function creak({ t = 0, dur = 0.5, rate = 45, f = 750, vol = 0.05, out = mix }) {
    const s = now() + t;
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; // only as a train of clicks; the filters below leave no buzz of it
    o.frequency.setValueAtTime(rate * rnd(0.8, 1.1), s);
    o.frequency.linearRampToValueAtTime(rate * rnd(1.2, 1.7), s + dur * 0.6);
    o.frequency.linearRampToValueAtTime(rate * rnd(0.7, 1), s + dur);
    const b1 = ctx.createBiquadFilter();
    b1.type = 'bandpass';
    b1.frequency.value = f;
    b1.Q.value = 7;
    const b2 = ctx.createBiquadFilter();
    b2.type = 'bandpass';
    b2.frequency.value = f * 2.3;
    b2.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(vol, s + dur * 0.2);
    g.gain.exponentialRampToValueAtTime(vol * 0.6, s + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(b1);
    o.connect(b2);
    b1.connect(g);
    b2.connect(g);
    g.connect(out);
    o.start(s);
    o.stop(s + dur + 0.05);
  }
  // a small air bubble closing: the sound of water (a sine that rises as it fades)
  function bubble({ t = 0, f = rnd(500, 1400), vol = 0.04, out = mix, pan = 0 }) {
    tone({ f, f2: f * rnd(1.4, 2.2), t, dur: rnd(0.025, 0.06), vol, attack: 0.002, out, pan });
  }
  // short grains of crisp noise: paper, a bag, a scratch card
  function rustle({ t = 0, n = 8, span = 0.35, f = [2000, 5000], vol = 0.04, out = mix }) {
    for (let i = 0; i < n; i++) noise({ t: t + Math.random() * span, dur: rnd(0.015, 0.05), vol: vol * rnd(0.5, 1), type: 'bandpass', f: rnd(f[0], f[1]), q: 1.2, attack: 0.002, out, pan: rnd(-0.3, 0.3) });
  }
  // something set down: weight 0 (a mug) .. 1 (a wardrobe)
  function thud({ t = 0, w = 0.5, vol = 0.14, out = mix }) {
    noise({ t, dur: 0.1 + w * 0.18, vol: vol * (0.6 + w * 0.5), f: 900 - w * 650, q: 0.6, out, attack: 0.003 });
    tone({ f: 150 - w * 80, f2: 60 - w * 20, t, dur: 0.12 + w * 0.15, vol: vol * (0.5 + w * 0.6), attack: 0.003, out });
    if (w < 0.6) strike({ t, f: rnd(380, 620) / (0.6 + w), partials: MAT.wood, vol: vol * 0.5 * (1 - w), out });
  }
  function splash({ t = 0, size = 0.5, out = mix }) {
    noise({ t, dur: 0.25 + size * 0.45, vol: 0.05 + size * 0.07, f: 2600, f2: 500, q: 0.5, attack: 0.004, out });
    for (let i = 0; i < 4 + size * 10; i++) bubble({ t: t + 0.03 + Math.random() * (0.2 + size * 0.4), vol: 0.02 + size * 0.02, out });
  }
  // don't fire the same sound in a burst
  const last = {};
  const gate = (k, gap) => { if (offline) return true; const t = performance.now(); if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; };
  const ok = (k, gap) => ready() && gate(k, gap);

  // ---- the sounds ----
  const S = {
    // a phone camera's shutter (縫合計畫 調查, James 2026-12-05): two soft mechanical clicks
    shutter() { if (!ok('shutter', 200)) return; noise({ dur: 0.03, vol: 0.05, type: 'bandpass', f: 3200, q: 1.5, attack: 0.001 }); noise({ t: 0.07, dur: 0.04, vol: 0.04, type: 'bandpass', f: 2400, q: 1.5, attack: 0.001 }); },
    // a soft tap on a button: a fingertip on a wooden key
    click() { if (!ok('click', 40)) return; strike({ f: rnd(1700, 1900), partials: MAT.wood, vol: 0.045, tick: 0.6, tickF: 3500 }); },
    // 小魚乾 coming in: a few coins tumbling into a purse (more coins, more clinks)
    coin(n = 1) {
      if (!ok('coin', 120)) return;
      const k = Math.min(7, 2 + Math.floor(Math.log2(Math.max(1, n))));
      for (let i = 0; i < k; i++) strike({ t: i * rnd(0.04, 0.08) + Math.random() * 0.02, f: rnd(2900, 4300), partials: MAT.coin, vol: 0.05, pan: rnd(-0.3, 0.3) });
      noise({ t: 0.02, dur: 0.18, vol: 0.012, type: 'highpass', f: 4000 });
    },
    // paying (James 2026-12-05: 付錢要有付錢的音效): coins counted out onto a counter, a short
    // slide across it, and the drawer bell of the till
    spend() { S.pay(); },
    pay(n = 0) {
      if (!ok('pay', 150)) return;
      const k = n >= 200 ? 4 : n >= 30 ? 3 : 2;
      for (let i = 0; i < k; i++) {
        const t = i * 0.085;
        strike({ t, f: rnd(2300, 2700), partials: MAT.dullCoin, vol: 0.06, pan: rnd(-0.15, 0.15) });
        strike({ t: t + 0.03, f: rnd(2500, 3100), partials: MAT.dullCoin, vol: 0.025 }); // the little bounce
      }
      const end = k * 0.085;
      noise({ t: end, dur: 0.14, vol: 0.02, type: 'bandpass', f: 3000, q: 0.8, attack: 0.02 });
      strike({ t: end + 0.12, f: 2350, partials: MAT.celesta, vol: 0.03, tick: 0.2 });
    },
    // into the bag: cloth and paper, then a soft settle
    pickup() { if (!ok('pickup', 100)) return; rustle({ n: 6, span: 0.16, f: [1500, 3500], vol: 0.035 }); thud({ t: 0.15, w: 0.1, vol: 0.05 }); },
    // the phone: a marimba, as phones sound now
    ding() { if (!ok('ding', 300)) return; strike({ f: 1047, partials: MAT.marimba, vol: 0.1, tick: 0.1 }); strike({ t: 0.12, f: 1568, partials: MAT.marimba, vol: 0.09, tick: 0.1 }); },
    // the doorbell (James 2026-12-05, a street-cat friend at the door): 叮—咚, twice the old way
    doorbell() {
      if (!ok('doorbell', 1500)) return;
      for (const [t0, f] of [[0, 784], [0.42, 622]]) strike({ t: t0, f, partials: MAT.celesta || MAT.marimba, vol: 0.12, tick: 0.15 });
    },
    ring() {
      if (!ok('ring', 1500)) return;
      const notes = [1319, 1568, 2093, 1568, 1760, 1568];
      for (let r = 0; r < 2; r++) notes.forEach((f, i) => strike({ t: r * 1.1 + i * 0.13, f, partials: MAT.marimba, vol: 0.075, tick: 0.1 }));
    },
    meow(pitch = 1) {
      if (!ok('meow', 250)) return;
      // a small meow: a voice (a sweep up then down) through two mouth resonances that move as
      // the mouth opens and closes, a little vibrato and breath
      const s = now();
      const dur = 0.42 * rnd(0.85, 1.15);
      const p = pitch * rnd(0.92, 1.08);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(480 * p, s);
      o.frequency.exponentialRampToValueAtTime(760 * p, s + dur * 0.3);
      o.frequency.exponentialRampToValueAtTime(440 * p, s + dur);
      const vib = ctx.createOscillator();
      vib.frequency.value = 6;
      const vg = ctx.createGain();
      vg.gain.value = 9 * p;
      vib.connect(vg);
      vg.connect(o.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.16, s + 0.05);
      g.gain.setValueAtTime(0.14, s + dur * 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      const smooth = ctx.createBiquadFilter();
      smooth.type = 'lowpass';
      smooth.frequency.value = 3200;
      o.connect(smooth);
      smooth.connect(g);
      const out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(mix);
      // "m" (closed) -> "ee-ah" (open) -> "ow" (rounding)
      for (const [a, b, c, q] of [[700, 1700, 900, 5], [1500, 2600, 1300, 7]]) {
        const fl = ctx.createBiquadFilter();
        fl.type = 'bandpass';
        fl.Q.value = q;
        fl.frequency.setValueAtTime(a * p, s);
        fl.frequency.linearRampToValueAtTime(b * p, s + dur * 0.35);
        fl.frequency.linearRampToValueAtTime(c * p, s + dur);
        g.connect(fl);
        fl.connect(out);
      }
      noise({ dur, vol: 0.006, type: 'bandpass', f: 3000, q: 1, attack: 0.05 });
      o.start(s);
      vib.start(s);
      o.stop(s + dur + 0.05);
      vib.stop(s + dur + 0.05);
    },
    // a street dog's bark (James 2026-12-05 street-animal play): a short, dull voice drop plus breath
    woof(n = 2) {
      if (!ok('woof', 400)) return;
      for (let i = 0; i < n; i++) {
        const t = i * rnd(0.22, 0.3);
        const f = rnd(300, 380);
        tone({ type: 'sawtooth', f, f2: f * 0.55, t, dur: 0.13, vol: 0.05, attack: 0.008 });
        noise({ t, dur: 0.12, vol: 0.05, type: 'bandpass', f: 900, f2: 500, q: 1.2, attack: 0.006 });
      }
    },
    purr(sec = 3) {
      if (!ok('purr', 1000)) return;
      // a low rumble pulsing about 25 times a second
      const s = now();
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      const g = ctx.createGain();
      g.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 25;
      const lg = ctx.createGain();
      lg.gain.value = 0.35;
      lfo.connect(lg);
      lg.connect(g.gain);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, s);
      env.gain.exponentialRampToValueAtTime(0.8, s + 0.4);
      env.gain.setValueAtTime(0.8, s + Math.max(0.5, sec - 0.6));
      env.gain.exponentialRampToValueAtTime(0.0001, s + sec);
      src.connect(lp);
      lp.connect(g);
      g.connect(env);
      env.connect(master);
      src.start(s);
      lfo.start(s);
      src.stop(s + sec + 0.1);
      lfo.stop(s + sec + 0.1);
    },
    // a jump is the push of the back legs and the air past the fur, not a rising "boing"
    jump() { if (!ok('jump', 150)) return; noise({ dur: 0.05, vol: 0.06, f: 500 }); noise({ t: 0.02, dur: 0.16, vol: 0.045, type: 'bandpass', f: 700, f2: 1800, q: 0.8, attack: 0.04 }); },
    land() { if (!ok('land', 150)) return; thud({ w: 0.25, vol: 0.07 }); },
    // paws are soft (James 2026-12-05: 「貓咪走路的聲音改一下 現在太刺耳太假」): the hissy bursts of noise
    // are gone. A pad landing is a low, rounded pat with no click at the start (it swells in over
    // 15 ms) and nothing above about 400 Hz; outside, a breath of grit under it, much quieter.
    step(run, outdoors = false) {
      if (!ready()) return;
      const v = (run ? 0.05 : 0.035) * rnd(0.8, 1.1);
      noise({ dur: 0.09, vol: v, f: rnd(260, 360), q: 0.5, attack: 0.015, pan: rnd(-0.08, 0.08) });
      if (outdoors) noise({ t: 0.01, dur: 0.06, vol: v * 0.12, type: 'bandpass', f: rnd(1800, 2400), q: 0.7, attack: 0.02 });
    },
    horn(kind) {
      if (!ok('horn', 350)) return;
      // a real horn is a metal disc buzzing a reed-like note through a small trumpet: a rich wave,
      // a resonance near 2.5 kHz, and for a car two notes a third apart, a little out of tune
      const s = now();
      const out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(mix);
      const horn = ctx.createBiquadFilter();
      horn.type = 'peaking';
      horn.frequency.value = kind === 'moto' ? 1800 : 2400;
      horn.Q.value = 2;
      horn.gain.value = 8;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3800;
      horn.connect(lp);
      lp.connect(out);
      const beeps = kind === 'moto' ? [[0, 0.13], [0.18, 0.15]] : [[0, 0.2], [0.27, 0.32]];
      const notes = kind === 'moto' ? [455] : [405, 512];
      for (const [t0, d] of beeps) {
        for (const f of notes) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f * rnd(0.995, 1.005);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, s + t0);
          g.gain.exponentialRampToValueAtTime(kind === 'moto' ? 0.05 : 0.035, s + t0 + 0.015);
          g.gain.setValueAtTime(kind === 'moto' ? 0.05 : 0.035, s + t0 + d - 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, s + t0 + d);
          o.connect(g);
          g.connect(horn);
          o.start(s + t0);
          o.stop(s + t0 + d + 0.05);
        }
      }
    },
    // a door: the latch, the hinge, the air moving
    door() {
      if (!ok('door', 300)) return;
      strike({ f: rnd(2600, 3000), partials: MAT.nail, vol: 0.035, tick: 0.8 });
      strike({ t: 0.05, f: 1900, partials: MAT.dullCoin, vol: 0.02 });
      creak({ t: 0.08, dur: rnd(0.45, 0.7), rate: rnd(35, 55), f: rnd(650, 900), vol: 0.06 });
      noise({ t: 0.1, dur: 0.5, vol: 0.015, f: 500, attack: 0.15 });
    },
    // the car door shutting (getting in or out); the scooter: the seat taking the weight
    carDoor(kind) {
      if (!ok('carDoor', 400)) return;
      if (kind === 'moto') { noise({ dur: 0.1, vol: 0.04, f: 500 }); strike({ t: 0.02, f: 1500, partials: MAT.plastic, vol: 0.02 }); return; }
      noise({ dur: 0.16, vol: 0.09, f: 350, q: 0.6, attack: 0.002 });
      tone({ f: 95, f2: 55, dur: 0.18, vol: 0.08, attack: 0.002 });
      strike({ t: 0.005, f: 2100, partials: MAT.dullCoin, vol: 0.025 });
    },
    // ---- building ----
    // a nail going in: the hammer's face on the nail head, the board taking it
    hammer(n = 2) {
      if (!ok('hammer', 120)) return;
      for (let i = 0; i < n; i++) {
        const t = i * rnd(0.3, 0.38);
        strike({ t, f: rnd(2000, 2500) * (1 + i * 0.03), partials: MAT.nail, vol: 0.05, tick: 0.6 });
        noise({ t, dur: 0.09, vol: 0.06, f: 300, q: 0.7, attack: 0.002 });
        strike({ t, f: rnd(170, 210), partials: MAT.wood, vol: 0.05, tick: 0 });
      }
    },
    // laying bricks: the trowel scraping mortar, a brick tapped into place
    brick() {
      if (!ok('brick', 200)) return;
      noise({ dur: 0.28, vol: 0.03, type: 'bandpass', f: 1800, f2: 1100, q: 1.6, attack: 0.03 });
      strike({ t: 0.3, f: rnd(1000, 1300), partials: MAT.brick, vol: 0.05 });
      strike({ t: 0.48, f: rnd(1000, 1300), partials: MAT.brick, vol: 0.045 });
    },
    // a window going in: the pane set into the frame, two screws
    window() {
      if (!ok('window', 200)) return;
      strike({ f: rnd(3200, 3800), partials: MAT.glass, vol: 0.035 });
      thud({ t: 0.02, w: 0.2, vol: 0.05 });
      for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) noise({ t: 0.35 + k * 0.4 + i * 0.045, dur: 0.02, vol: 0.02, type: 'bandpass', f: 3500, q: 2, attack: 0.002 });
    },
    // painting: a roller going up and down the wall
    paint() {
      if (!ok('paint', 300)) return;
      for (let i = 0; i < 3; i++) noise({ t: i * 0.42, dur: 0.38, vol: 0.03, type: 'bandpass', f: i % 2 ? 900 : 1200, f2: i % 2 ? 1200 : 900, q: 0.7, attack: 0.08 });
    },
    // a tile or a slab laid down
    tile() { if (!ok('tile', 150)) return; strike({ f: rnd(1400, 1800), partials: MAT.ceramic, vol: 0.04 }); thud({ t: 0.01, w: 0.3, vol: 0.05 }); },
    // a hand saw: strokes of rough noise, higher on the push
    saw(strokes = 3) {
      if (!ok('saw', 300)) return;
      for (let i = 0; i < strokes; i++) {
        const push = i % 2 === 0;
        noise({ t: i * 0.36, dur: 0.32, vol: 0.03, type: 'bandpass', f: push ? 2600 : 1900, f2: push ? 3200 : 1500, q: 1.4, attack: 0.06 });
        noise({ t: i * 0.36, dur: 0.32, vol: 0.012, type: 'highpass', f: 5000, attack: 0.06 });
      }
    },
    // knocking something down: a scatter of bricks and a low rumble
    crash() {
      if (!ok('crash', 300)) return;
      noise({ dur: 0.7, vol: 0.09, f: 1200, f2: 200, q: 0.5, attack: 0.01 });
      tone({ f: 80, f2: 45, dur: 0.5, vol: 0.06 });
      for (let i = 0; i < 12; i++) strike({ t: 0.03 + Math.random() ** 1.6 * 0.7, f: rnd(700, 1600), partials: MAT.brick, vol: 0.05 * rnd(0.4, 1), pan: rnd(-0.4, 0.4) });
    },
    // workers on a job, heard from the room next door (vol by distance)
    site(vol = 1) {
      if (!ready() || vol < 0.03) return;
      const out = ctx.createGain();
      out.gain.value = Math.min(1, vol) * 0.7;
      // muffled through the boarding
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      out.connect(lp);
      lp.connect(mix);
      const r = Math.random();
      const keep = mix;
      mix = out; // route this one sound through the wall
      try {
        if (r < 0.55) { last.hammer = 0; S.hammer(2 + Math.floor(Math.random() * 3)); } else if (r < 0.85) { last.saw = 0; S.saw(3 + Math.floor(Math.random() * 3)); } else { last.brick = 0; S.brick(); }
      } finally { mix = keep; }
    },
    // ---- furniture (James 2026-12-05: 家具擺放) ----
    // lifting: a little scrape as it leaves the floor
    lift() { if (!ok('lift', 150)) return; noise({ dur: 0.16, vol: 0.08, type: 'bandpass', f: 700, f2: 500, q: 1.2, attack: 0.03 }); },
    // set down: heavier things thump lower; wall things are hung on a nail
    place(w = 0.4, wall = false) {
      if (!ok('place', 120)) return;
      if (wall) { strike({ f: rnd(2100, 2400), partials: MAT.nail, vol: 0.03 }); strike({ t: 0.18, f: rnd(2200, 2500), partials: MAT.nail, vol: 0.03 }); thud({ t: 0.32, w: 0.1, vol: 0.04 }); return; }
      thud({ w, vol: 0.12 });
    },
    // turned a quarter: dragged round on the floor
    turn() { if (!ok('turn', 150)) return; noise({ dur: 0.22, vol: 0.07, type: 'bandpass', f: 600, f2: 850, q: 1.4, attack: 0.04 }); creak({ t: 0.02, dur: 0.18, rate: 70, f: 500, vol: 0.03 }); },
    // into storage: wrapped in cloth, into a box
    stow() { if (!ok('stow', 150)) return; rustle({ n: 5, span: 0.15, f: [1200, 2600], vol: 0.03 }); thud({ t: 0.18, w: 0.35, vol: 0.06 }); },
    // doesn't fit: a soft bump
    bump() { if (!ok('bump', 200)) return; strike({ f: 260, partials: MAT.wood, vol: 0.07, tick: 0.3 }); },
    // ---- the kitchen ----
    // 便當小舖 (James 2026-12-05): a plastic lid snapped shut, the bento slid into a paper bag
    bento() { if (!ok('bento', 400)) return; strike({ f: rnd(1900, 2300), partials: MAT.plastic, vol: 0.05, tick: 0.5 }); strike({ t: 0.06, f: rnd(1500, 1800), partials: MAT.plastic, vol: 0.04, tick: 0.4 }); rustle({ t: 0.22, n: 7, span: 0.3, f: [1400, 3600], vol: 0.04 }); thud({ t: 0.5, w: 0.3, vol: 0.04 }); },
    // the gas stove: the igniter ticking, the flame catching with a soft "whump", then frying
    stove(sec = 3) {
      if (!ok('stove', 800)) return;
      for (let i = 0; i < 3; i++) { noise({ t: i * 0.12, dur: 0.008, vol: 0.05, type: 'bandpass', f: 4200, q: 2, attack: 0.001 }); strike({ t: i * 0.12, f: 3300, partials: MAT.plastic, vol: 0.012, tick: 0 }); }
      noise({ t: 0.34, dur: 0.45, vol: 0.05, f: 180, f2: 900, q: 0.8, attack: 0.03 });
      S.sizzle(sec, 0.7);
    },
    sizzle(sec = 3, t0 = 0) {
      if (!ready()) return;
      noise({ t: t0, dur: sec, vol: 0.022, type: 'highpass', f: 3500, attack: 0.4, hold: Math.max(0, sec - 1.2) });
      for (let i = 0; i < sec * 22; i++) noise({ t: t0 + 0.2 + Math.random() * (sec - 0.4), dur: 0.006, vol: rnd(0.01, 0.035), type: 'highpass', f: rnd(2500, 6000), attack: 0.001, pan: rnd(-0.3, 0.3) });
    },
    // washing up: the tap running, bubbles, plates knocking together now and then
    wash(sec = 6) {
      if (!ok('wash', 1000)) return;
      noise({ dur: sec, vol: 0.03, type: 'bandpass', f: 1300, q: 0.5, attack: 0.3, hold: Math.max(0, sec - 0.8) });
      noise({ dur: sec, vol: 0.012, type: 'highpass', f: 4500, attack: 0.3, hold: Math.max(0, sec - 0.8) });
      for (let i = 0; i < sec * 14; i++) bubble({ t: Math.random() * sec, vol: 0.012 });
      for (let i = 0; i < sec * 0.9; i++) { const t = 0.4 + Math.random() * (sec - 0.8); strike({ t, f: rnd(1700, 2500), partials: MAT.ceramic, vol: 0.035, pan: rnd(-0.3, 0.3) }); strike({ t: t + rnd(0.04, 0.09), f: rnd(1800, 2600), partials: MAT.ceramic, vol: 0.018 }); }
    },
    // a dishwasher: a low motor hum and water sloshing round behind the door
    dishwasher(sec = 6) {
      if (!ok('wash', 1000)) return;
      noise({ dur: sec, vol: 0.03, f: 380, q: 0.9, attack: 0.5, hold: Math.max(0, sec - 1.2) });
      tone({ f: 100, dur: sec, vol: 0.012, attack: 0.5 });
      for (let i = 0; i < sec / 0.8; i++) noise({ t: i * 0.8 + rnd(0, 0.3), dur: 0.5, vol: 0.018, type: 'bandpass', f: rnd(700, 1100), q: 0.8, attack: 0.15 });
    },
    // dishes stacked away
    dishes() { if (!ok('dishes', 500)) return; for (let i = 0; i < 4; i++) strike({ t: i * rnd(0.09, 0.14), f: rnd(1600, 2400), partials: MAT.ceramic, vol: 0.035 }); },
    // eating: a few crunches
    eat() { if (!ok('eat', 800)) return; for (let i = 0; i < 5; i++) noise({ t: i * rnd(0.16, 0.22), dur: 0.06, vol: 0.045, type: 'bandpass', f: rnd(1500, 2600), q: 0.9, attack: 0.003 }); },
    // licking 肉泥 off a spoon
    lick() { if (!ok('eat', 800)) return; for (let i = 0; i < 6; i++) noise({ t: i * rnd(0.14, 0.2), dur: 0.05, vol: 0.035, type: 'bandpass', f: rnd(2200, 3200), q: 1.4, attack: 0.01 }); },
    // ---- fishing ----
    cast() {
      if (!ok('cast', 600)) return;
      noise({ dur: 0.3, vol: 0.035, type: 'bandpass', f: 500, f2: 2600, q: 0.9, attack: 0.08 }); // the swing
      for (let i = 0; i < 14; i++) strike({ t: 0.12 + i * 0.03, f: 3800, partials: MAT.plastic, vol: 0.012, tick: 0.3 }); // the reel paying out
      bubble({ t: 0.75, f: 380, vol: 0.05 }); // the float landing
      splash({ t: 0.75, size: 0.1 });
    },
    bite() { if (!ok('bite', 300)) return; bubble({ f: 420, vol: 0.06 }); bubble({ t: 0.16, f: 520, vol: 0.05 }); splash({ t: 0.02, size: 0.15 }); },
    reel() { if (!ok('reel', 80)) return; for (let i = 0; i < 5; i++) strike({ t: i * 0.028, f: 3200, partials: MAT.plastic, vol: 0.02, tick: 0.4 }); },
    catch() { if (!ok('catch', 400)) return; splash({ size: 0.8 }); for (let i = 0; i < 3; i++) noise({ t: 0.45 + i * 0.13, dur: 0.05, vol: 0.04, type: 'bandpass', f: 900, q: 1, attack: 0.002 }); },
    escape() { if (!ok('escape', 300)) return; splash({ size: 0.35 }); },
    // ---- paper and post ----
    paper() { if (!ok('paper', 200)) return; rustle({ n: 10, span: 0.35, vol: 0.07 }); },
    // the little cards: rubbing silver off with a fingernail
    scratch() { if (!ok('scratch', 60)) return; noise({ dur: 0.06, vol: 0.03, type: 'highpass', f: rnd(3000, 4500), attack: 0.01 }); },
    // the gacha machine: the handle's ratchet, the capsule dropping and rolling, the pop
    gacha() {
      if (!ok('gacha', 800)) return;
      for (let i = 0; i < 8; i++) strike({ t: i * 0.06, f: 1700, partials: MAT.plastic, vol: 0.03, tick: 0.5 });
      [0.55, 0.7, 0.8].forEach((t, i) => strike({ t, f: rnd(800, 1000), partials: MAT.plastic, vol: 0.06 / (i + 1) }));
      noise({ t: 1.25, dur: 0.06, vol: 0.05, f: 900, q: 1, attack: 0.002 });
      tone({ t: 1.25, f: 320, f2: 160, dur: 0.08, vol: 0.05 });
    },
    // 趕年獸 (James 2026-12-05): a string of firecrackers, a ragged run of sharp cracks (filtered
    // noise, no tones), loud ones and soft ones, over about a second, kept gentle
    firecracker() {
      if (!ok('firecracker', 400)) return;
      let t = 0;
      for (let i = 0; i < 26; i++) {
        t += rnd(0.02, 0.07);
        const v = rnd(0.25, 1);
        noise({ t, dur: rnd(0.02, 0.05), vol: 0.07 * v, type: 'bandpass', f: rnd(1800, 3800), q: 0.8, attack: 0.001, pan: rnd(-0.4, 0.4) });
        noise({ t, dur: 0.08, vol: 0.03 * v, f: 500, q: 0.6, attack: 0.002 });
      }
      noise({ t: t + 0.05, dur: 0.6, vol: 0.01, type: 'highpass', f: 3000, attack: 0.05 }); // the hiss after
    },
    // ---- little tunes: soft bars and bells, not chip beeps ----
    love() { if (!ok('love', 600)) return; [784, 988, 1175, 1568].forEach((f, i) => strike({ t: i * 0.09, f, partials: MAT.celesta, vol: 0.06, tick: 0 })); },
    mail() { if (!ok('mail', 800)) return; [1047, 1319, 1568].forEach((f, i) => strike({ t: i * 0.12, f, partials: MAT.celesta, vol: 0.06, tick: 0 })); },
    chime() { if (!ok('chime', 800)) return; [784, 1047, 1319, 1568, 2093].forEach((f, i) => strike({ t: i * 0.08, f, partials: MAT.marimba, vol: 0.06, tick: 0.1 })); },
    // the school chime (the Westminster quarters, as Taiwanese schools play it), on tubular bells
    bell() {
      if (!ok('bell', 3000)) return;
      const E = 659; const C = 523; const D = 587; const G = 392;
      [[E, C, D, G], [G, D, E, C]].flat().forEach((f, i) => strike({ t: i * 0.5, f, partials: MAT.tubular, vol: 0.05, tick: 0.05 }));
    },
    // the fuel nozzle: the click into the filler, fuel running, the pump's two soft beeps at the end
    pump() {
      if (!ok('pump', 1500)) return;
      strike({ f: 1600, partials: MAT.nail, vol: 0.03 });
      noise({ t: 0.1, dur: 1.3, vol: 0.035, f: 420, q: 1.2, attack: 0.15, hold: 0.9 });
      for (let i = 0; i < 6; i++) bubble({ t: 0.25 + Math.random() * 1, f: rnd(250, 500), vol: 0.015 });
      strike({ t: 1.45, f: 2093, partials: MAT.marimba, vol: 0.03, tick: 0 });
      strike({ t: 1.62, f: 2093, partials: MAT.marimba, vol: 0.03, tick: 0 });
    },
    // 福德宮 (James 2026-12-06, temple.js): the bronze bell by the altar (one low, long stroke),
    // the 籤筒 shaken (a rattle of bamboo sticks) and the two 筊 landing on the stone floor
    templeBell() { if (!ok('templeBell', 1500)) return; strike({ f: 196, partials: MAT.tubular, vol: 0.07, tick: 0.15, tickF: 900 }); strike({ t: 0.01, f: 392.5, partials: MAT.tubular, vol: 0.025, tick: 0 }); },
    sticks() {
      if (!ok('sticks', 900)) return;
      for (let i = 0; i < 16; i++) strike({ t: i * 0.045 + rnd(0, 0.02), f: rnd(1500, 2300), partials: MAT.wood, vol: 0.03 * rnd(0.5, 1), tick: 0.6, pan: rnd(-0.2, 0.2) });
      strike({ t: 0.85, f: 1300, partials: MAT.wood, vol: 0.05, tick: 0.8 }); // the one that falls out
    },
    jiao() {
      if (!ok('jiao', 600)) return;
      [[0, 900], [0.06, 820], [0.18, 950], [0.24, 860], [0.33, 900]].forEach(([t, f], i) => strike({ t, f, partials: MAT.wood, vol: 0.07 / (1 + i * 0.4), tick: 0.7, pan: i % 2 ? 0.15 : -0.15 }));
    },
    // a camera shutter (慢其林三星餐酒館's 合照, James 2026-12-06): the mirror's click and the curtain
    shutter() { if (!ok('shutter', 400)) return; noise({ dur: 0.03, vol: 0.08, type: 'bandpass', f: 3200, q: 1.5, attack: 0.001 }); strike({ t: 0.005, f: 1900, partials: MAT.plastic, vol: 0.05, tick: 0.6 }); noise({ t: 0.07, dur: 0.05, vol: 0.06, type: 'bandpass', f: 2400, q: 1.2, attack: 0.002 }); },
    // trouble in class: two low bells, falling, not a beeping alarm
    alarm() { if (!ok('alarm', 4000)) return; strike({ f: 523, partials: MAT.tubular, vol: 0.05 }); strike({ t: 0.5, f: 415, partials: MAT.tubular, vol: 0.05 }); },
    // the lift arriving
    // 慢慢捷運 (James 2026-12-06): the card on the gate (one soft glassy tap), and the three notes on arriving
    gate() { if (!ok('gate', 300)) return; strike({ f: 1568, partials: MAT.celesta, vol: 0.055, tick: 0 }); strike({ t: 0.07, f: 2093, partials: MAT.celesta, vol: 0.035, tick: 0 }); },
    arrive() { if (!ok('arrive', 1500)) return; [659, 784, 988].forEach((f, i) => strike({ t: i * 0.22, f, partials: MAT.marimba, vol: 0.06, tick: 0.05 })); },
    elevator() { if (!ok('elevator', 1000)) return; strike({ f: 1319, partials: MAT.celesta, vol: 0.05, tick: 0 }); },
  };
  // sounds were turned on in a hurry once; keep the old name "pop" (fishing called it) meaning a bite
  S.pop = S.bite;
  // the quiet ones, brought up to be heard on a phone (multiplier on that sound alone)
  const BOOST = { click: 3, step: 2.5, jump: 2.6, land: 2.2, door: 2.6, lift: 4.5, turn: 3, place: 2.2, bump: 2.3, paper: 1.7, scratch: 3, eat: 2.5, lick: 3.5, tile: 2.6, paint: 2.8, window: 1.9, saw: 1.9, carDoor: 2, elevator: 2.4, dishwasher: 2, reel: 1.8, pickup: 1.3 };
  for (const [k, b] of Object.entries(BOOST)) {
    const f = S[k];
    S[k] = (...a) => {
      if (!ready()) return undefined;
      const g = ctx.createGain();
      g.gain.value = b;
      g.connect(mix);
      const keep = mix;
      mix = g;
      try { return f(...a); } finally { mix = keep; }
    };
  }

  // ---- continuous: the engine while driving ----
  // James 2026-12-04: the first engine was two buzzing oscillators, loud and 8-bit. A real engine
  // is not a note: it is a row of small bangs, and at city speeds most of what you hear is tyres
  // and air. So this one is made of noise. "Bangs": low-passed noise switched on and off at the
  // firing rate (a car's four cylinders 27 to 95 times a second, a scooter's one cylinder 13 to
  // 60), which the ear hears as a rumble or a putter instead of a pitch. "Road": a band of noise
  // that grows with speed. The car changes gear (the revs fall back four times on the way up);
  // the scooter has a belt drive, so its revs jump up and stay while the speed catches up. Both
  // are louder pulling away than coasting, and a good deal quieter than before (a fifth to a half of the measured level).
  let eng = null;
  let engLast = null; // { speed, t }
  let engLoad = 0;
  function pulseCurve(floor, sharp) {
    const c = new Float32Array(257);
    for (let i = 0; i < 257; i++) { const x = (i / 128) - 1; c[i] = floor + (1 - floor) * Math.max(0, x) ** sharp; }
    return c;
  }
  function buildEngine(kind) {
    const moto = kind === 'moto';
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(master);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    // the bangs
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = moto ? 520 : 300;
    body.Q.value = moto ? 1.6 : 0.8;
    const pulse = ctx.createGain();
    pulse.gain.value = 0;
    const fire = ctx.createOscillator();
    fire.type = 'sine';
    fire.frequency.value = moto ? 14 : 27;
    const shape = ctx.createWaveShaper();
    shape.curve = moto ? pulseCurve(0.06, 3.5) : pulseCurve(0.3, 1.6);
    fire.connect(shape);
    shape.connect(pulse.gain);
    const engGain = ctx.createGain();
    engGain.gain.value = 0;
    src.connect(body);
    body.connect(pulse);
    pulse.connect(engGain);
    engGain.connect(out);
    // a soft hum underneath at the firing rate (felt more than heard)
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    const humGain = ctx.createGain();
    humGain.gain.value = 0;
    hum.connect(humGain);
    humGain.connect(out);
    // tyres and air
    const road = ctx.createBiquadFilter();
    road.type = 'bandpass';
    road.frequency.value = 500;
    road.Q.value = 1.1;
    const roadGain = ctx.createGain();
    roadGain.gain.value = 0;
    src.connect(road);
    road.connect(roadGain);
    roadGain.connect(out);
    src.start();
    fire.start();
    hum.start();
    return {
      kind, out, fire, hum, body, engGain, humGain, road, roadGain,
      stop() { try { src.stop(); fire.stop(); hum.stop(); out.disconnect(); } catch { /* already stopped */ } },
    };
  }
  const GEARS = [0, 0.16, 0.36, 0.62, 1.001];
  function engine(speed, kind) {
    if (!ctx) return;
    if (!on || speed == null) {
      if (eng) eng.out.gain.setTargetAtTime(0, now(), 0.12);
      engLast = null;
      return;
    }
    if (!eng || eng.kind !== kind) {
      if (eng) { const old = eng; old.out.gain.setTargetAtTime(0, now(), 0.05); setTimeout(() => old.stop(), 500); }
      eng = buildEngine(kind);
    }
    const t = now();
    const v = Math.abs(speed);
    // pulling away or coasting?
    if (engLast && t > engLast.t) {
      const a = (v - engLast.speed) / (t - engLast.t);
      const want = Math.max(0, Math.min(1, a / 6));
      engLoad += (want - engLoad) * Math.min(1, (t - engLast.t) * 5);
    }
    engLast = { speed: v, t };
    const k = Math.min(1, v / (eng.kind === 'moto' ? 40 : 52)); // cars' top speed is 52 now (James 2026-12-06)
    const moto = eng.kind === 'moto';
    let rev; // 0 idling .. 1 flat out
    if (moto) rev = k < 0.01 ? 0 : Math.min(1, 0.35 + engLoad * 0.25 + k * 0.5);
    else {
      let g = 0;
      while (g < 3 && k >= GEARS[g + 1]) g++;
      const f = (k - GEARS[g]) / (GEARS[g + 1] - GEARS[g]);
      rev = k < 0.005 ? 0 : (g === 0 ? 0.1 : 0.3) + f * (g === 0 ? 0.6 : 0.42);
    }
    const hz = moto ? 13 + rev * 47 : 27 + rev * 68;
    eng.fire.frequency.setTargetAtTime(hz, t, 0.08);
    eng.hum.frequency.setTargetAtTime(hz * (moto ? 2 : 1), t, 0.08);
    eng.body.frequency.setTargetAtTime((moto ? 420 : 240) + rev * (moto ? 380 : 260), t, 0.1);
    eng.engGain.gain.setTargetAtTime((moto ? 0.4 : 0.5) * (0.45 + 0.55 * engLoad) * (0.6 + 0.4 * rev), t, 0.12);
    eng.humGain.gain.setTargetAtTime(0.02 * (0.5 + 0.5 * engLoad), t, 0.12);
    eng.road.frequency.setTargetAtTime(340 + k * 380, t, 0.2);
    eng.roadGain.gain.setTargetAtTime(k * k * (moto ? 0.09 : 0.075) + k * 0.012, t, 0.2);
    eng.out.gain.setTargetAtTime(1, t, 0.15);
  }

  // ---- the background: birds by day, crickets at night (outdoors only) ----
  let ambT = 2;
  function ambient(dt, { outdoors, hour }) {
    if (!ready() || !outdoors) return;
    ambT -= dt;
    if (ambT > 0) return;
    const night = hour >= 19 || hour < 5;
    const pan = rnd(-0.7, 0.7);
    if (night) {
      // a cricket: a high carrier switched on and off in quick pulses
      ambT = 0.8 + Math.random() * 1.6;
      const f = 4200 + Math.random() * 600;
      for (let i = 0; i < 3; i++) tone({ f, t: i * 0.055, dur: 0.035, vol: 0.012, attack: 0.004, pan });
    } else {
      // a sparrow: quick falling-then-rising slurs at different pitches
      ambT = 3 + Math.random() * 6;
      const f = 2800 + Math.random() * 1600;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const fi = f * rnd(0.9, 1.15);
        tone({ f: fi * 1.2, f2: fi * 0.8, t: i * rnd(0.1, 0.16), dur: 0.05, vol: 0.016, attack: 0.004, pan });
        tone({ f: fi * 0.85, f2: fi * 1.25, t: i * rnd(0.1, 0.16) + 0.05, dur: 0.045, vol: 0.012, attack: 0.004, pan });
      }
    }
  }

  // for tests: render one sound offline and measure it (peak and loudness, 0..1)
  async function measure(name, args = [], sec = 2) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const keep = { ctx, master, mix };
    const oc = new OC(2, Math.floor(44100 * sec), 44100);
    if (!noiseBuf) {
      noiseBuf = oc.createBuffer(1, 44100 * 2, 44100);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    ctx = oc;
    ({ master, mix } = chain(oc));
    master.gain.value = LEVEL;
    offline = true;
    try { S[name](...args); } finally { offline = false; ctx = keep.ctx; master = keep.master; mix = keep.mix; }
    const buf = await oc.startRendering();
    let peak = 0; let sum = 0; let n = 0;
    for (let c = 0; c < 2; c++) for (const v of buf.getChannelData(c)) { const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; n++; }
    // loudness over the part that sounds (above a hundredth of the peak)
    let on2 = 0; let cnt = 0;
    for (const v of buf.getChannelData(0)) if (Math.abs(v) > peak * 0.01) { on2 += v * v; cnt++; }
    return { peak: +peak.toFixed(4), rms: +Math.sqrt(on2 / Math.max(1, cnt)).toFixed(4), seconds: +(cnt / 44100).toFixed(2) };
  }

  const api = {
    ...S, engine, ambient,
    get on() { return on; },
    setOn(v) { on = v; if (master) master.gain.setTargetAtTime(v ? LEVEL : 0, now(), 0.05); if (!v) engine(null); },
    debug: { measure, names: () => Object.keys(S) },
  };
  current = api;
  return api;
}
