// Sound (James 2026-12-04). Everything is made on the fly with the Web Audio API: no recordings,
// nothing to download, nothing anyone else owns. Short, soft, cute sounds for the things the cat
// does, plus a quiet engine while driving and a little life in the background (birds by day,
// crickets at night). Muted until the first tap (browsers insist), and can be turned off in 選單.

export function createSfx({ enabled = true } = {}) {
  let ctx = null;
  let master = null;
  let on = enabled;
  let noiseBuf = null;
  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = on ? 0.55 : 0;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  const unlock = () => { if (init() && ctx.state === 'suspended') ctx.resume(); };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  const ready = () => on && ctx && ctx.state === 'running';
  const now = () => ctx.currentTime;

  // ---- building blocks ----
  function tone({ type = 'sine', f = 440, f2 = null, t = 0, dur = 0.15, vol = 0.3, attack = 0.005, out = master, curve = 'exp' }) {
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
    g.connect(out);
    o.start(s);
    o.stop(s + dur + 0.05);
    return o;
  }
  function noise({ t = 0, dur = 0.1, vol = 0.2, type = 'lowpass', f = 1200, f2 = null, q = 0.7, out = master }) {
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
    g.gain.exponentialRampToValueAtTime(vol, s + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(out);
    src.start(s, Math.random() * 0.5);
    src.stop(s + dur + 0.05);
  }
  // don't fire the same sound in a burst
  const last = {};
  const gate = (k, gap) => { const t = performance.now(); if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; };

  // ---- the sounds ----
  const S = {
    click() { if (!ready() || !gate('click', 40)) return; tone({ type: 'triangle', f: 660, f2: 520, dur: 0.06, vol: 0.12 }); },
    coin(n = 1) {
      if (!ready() || !gate('coin', 120)) return;
      const k = Math.min(4, 1 + Math.floor(Math.log2(Math.max(1, n))));
      for (let i = 0; i < k; i++) { tone({ type: 'square', f: 988, t: i * 0.07, dur: 0.07, vol: 0.06 }); tone({ type: 'square', f: 1319, t: i * 0.07 + 0.035, dur: 0.12, vol: 0.06 }); }
    },
    spend() { if (!ready() || !gate('spend', 120)) return; tone({ type: 'triangle', f: 880, dur: 0.05, vol: 0.12 }); tone({ type: 'triangle', f: 1175, t: 0.05, dur: 0.12, vol: 0.12 }); noise({ t: 0.02, dur: 0.12, vol: 0.05, type: 'highpass', f: 5000 }); },
    pickup() { if (!ready() || !gate('pickup', 100)) return; for (let i = 0; i < 3; i++) tone({ type: 'sine', f: 1200 + i * 400, t: i * 0.05, dur: 0.12, vol: 0.12 }); },
    ding() { if (!ready() || !gate('ding', 300)) return; tone({ type: 'sine', f: 1568, dur: 0.35, vol: 0.18 }); tone({ type: 'sine', f: 2093, t: 0.12, dur: 0.5, vol: 0.14 }); },
    ring() {
      if (!ready() || !gate('ring', 1500)) return;
      for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) tone({ type: 'sine', f: i % 2 ? 1320 : 1100, t: r * 0.7 + i * 0.05, dur: 0.05, vol: 0.12 });
    },
    meow(pitch = 1) {
      if (!ready() || !gate('meow', 250)) return;
      // a small cartoon meow: a voiced sweep up then down through a vowel-ish filter
      const out = ctx.createBiquadFilter();
      out.type = 'bandpass';
      out.frequency.value = 1400;
      out.Q.value = 1.2;
      out.connect(master);
      const s = now();
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(520 * pitch, s);
      o.frequency.exponentialRampToValueAtTime(820 * pitch, s + 0.12);
      o.frequency.exponentialRampToValueAtTime(480 * pitch, s + 0.42);
      out.frequency.setValueAtTime(900, s);
      out.frequency.linearRampToValueAtTime(1800, s + 0.15);
      out.frequency.linearRampToValueAtTime(1000, s + 0.42);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.22, s + 0.04);
      g.gain.setValueAtTime(0.22, s + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.45);
      o.connect(g);
      g.connect(out);
      o.start(s);
      o.stop(s + 0.5);
    },
    purr(sec = 3) {
      if (!ready() || !gate('purr', 1000)) return;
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
      env.gain.exponentialRampToValueAtTime(0.9, s + 0.4);
      env.gain.setValueAtTime(0.9, s + Math.max(0.5, sec - 0.6));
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
    jump() { if (!ready() || !gate('jump', 150)) return; tone({ type: 'sine', f: 300, f2: 620, dur: 0.14, vol: 0.12 }); },
    land() { if (!ready() || !gate('land', 150)) return; noise({ dur: 0.08, vol: 0.12, f: 400 }); },
    step(run) { if (!ready()) return; noise({ dur: 0.04, vol: run ? 0.05 : 0.035, f: run ? 900 : 700, type: 'bandpass', q: 1.5 }); },
    horn(kind) {
      if (!ready() || !gate('horn', 350)) return;
      if (kind === 'moto') { tone({ type: 'square', f: 880, dur: 0.12, vol: 0.08 }); tone({ type: 'square', f: 880, t: 0.16, dur: 0.12, vol: 0.08 }); return; }
      for (const f of [392, 494]) { tone({ type: 'sawtooth', f, dur: 0.22, vol: 0.06 }); tone({ type: 'sawtooth', f, t: 0.28, dur: 0.3, vol: 0.06 }); }
    },
    door() { if (!ready() || !gate('door', 300)) return; noise({ dur: 0.05, vol: 0.12, type: 'bandpass', f: 2500, q: 3 }); tone({ type: 'triangle', f: 180, f2: 140, t: 0.03, dur: 0.18, vol: 0.06 }); noise({ t: 0.05, dur: 0.35, vol: 0.04, f: 600 }); },
    hammer() { if (!ready() || !gate('hammer', 120)) return; for (let i = 0; i < 2; i++) { tone({ type: 'triangle', f: 320, f2: 180, t: i * 0.14, dur: 0.08, vol: 0.18 }); noise({ t: i * 0.14, dur: 0.05, vol: 0.12, type: 'bandpass', f: 1800, q: 2 }); } },
    crash() { if (!ready() || !gate('crash', 300)) return; noise({ dur: 0.5, vol: 0.25, f: 2500, f2: 300 }); tone({ type: 'triangle', f: 120, f2: 60, dur: 0.4, vol: 0.15 }); },
    love() { if (!ready() || !gate('love', 600)) return; [784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'sine', f, t: i * 0.09, dur: 0.3, vol: 0.12 })); },
    mail() { if (!ready() || !gate('mail', 800)) return; [1047, 1319, 1568].forEach((f, i) => tone({ type: 'triangle', f, t: i * 0.11, dur: 0.35, vol: 0.12 })); },
    // the school chime (the Westminster quarters, as Taiwanese schools play it)
    bell() {
      if (!ready() || !gate('bell', 3000)) return;
      const E = 659; const C = 523; const D = 587; const G = 392;
      [[E, C, D, G], [G, D, E, C]].flat().forEach((f, i) => { tone({ type: 'sine', f, t: i * 0.45, dur: 1.1, vol: 0.12 }); tone({ type: 'sine', f: f * 2.01, t: i * 0.45, dur: 0.6, vol: 0.03 }); });
    },
    pump() { if (!ready() || !gate('pump', 1500)) return; noise({ dur: 1.4, vol: 0.06, f: 300, q: 1 }); tone({ type: 'square', f: 1760, t: 1.45, dur: 0.08, vol: 0.06 }); tone({ type: 'square', f: 1760, t: 1.6, dur: 0.08, vol: 0.06 }); },
    alarm() { if (!ready() || !gate('alarm', 4000)) return; for (let i = 0; i < 6; i++) tone({ type: 'square', f: i % 2 ? 784 : 988, t: i * 0.22, dur: 0.2, vol: 0.06 }); },
  };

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
    const k = Math.min(1, v / 40);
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
    if (night) {
      ambT = 0.8 + Math.random() * 1.6;
      const f = 4200 + Math.random() * 600;
      for (let i = 0; i < 3; i++) tone({ type: 'sine', f, t: i * 0.06, dur: 0.04, vol: 0.02 });
    } else {
      ambT = 3 + Math.random() * 6;
      const f = 2400 + Math.random() * 1500;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) tone({ type: 'sine', f: f * (1 + (i % 2) * 0.12), f2: f * 1.25, t: i * 0.12, dur: 0.09, vol: 0.025 });
    }
  }

  return {
    ...S, engine, ambient,
    get on() { return on; },
    setOn(v) { on = v; if (master) master.gain.setTargetAtTime(v ? 0.55 : 0, now(), 0.05); if (!v) engine(null); },
  };
}
