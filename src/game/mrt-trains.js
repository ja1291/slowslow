// 慢慢捷運的列車 (James 2026-12-12「開始製作: 真的列車、在高架上走，以及小地圖上的捷運線」).
//
// Trains you can see: on every raised stretch that runs (mrt-viaduct.js draws the deck once both
// stops are built; a train comes once the stretch has opened at 07:00), three-car trains go to and
// fro along the deck, pulling up at the raised platforms and waiting a little. Underground stretches
// stay unseen. Where a stretch dives under the street the train runs down the slope and on into the
// ground, out of sight, and comes back the other way.
//
// Cheap on phones: all cars of all trains are three InstancedMeshes (body, window band, colour
// stripe), the movement is a little arithmetic per train, and cars far from the cat are left out.
// Riding is still the teleport from the entrances (mrt.js).
//
// Up on the deck the cat can walk the tracks (在高架上走): a train that has 小咪 on its track in front of
// it slows and waits until she steps aside; nothing is ever pushed.
import * as THREE from 'three';
import { toon } from '../parts.js';
import { MRT_LINES, MRT_RAISED } from './mrt-data.js';
import { play as sfx } from './sfx.js';

const CAR = 11; // a car's length
const GAP = 0.7;
const CARS = 3;
const LEN = CARS * CAR + (CARS - 1) * GAP;
const TRACK = 1.8; // each track's distance from the deck's middle
const VMAX = 20;
const ACC = 3.2;
const DEC = 4;
const MAX_CARS = 60;
const SEEN = 1100; // cars further than this from the cat are not drawn

export function createMrtTrains(root, viaducts) {
  const top = viaducts.top;
  const W = 2.6;
  const H = 3.1;
  const body = new THREE.BoxGeometry(CAR, H, W).translate(0, 0.45 + H / 2, 0);
  const band = new THREE.BoxGeometry(CAR - 0.8, 0.95, W + 0.06).translate(0, 0.45 + H * 0.62, 0);
  const stripe = new THREE.BoxGeometry(CAR + 0.04, 0.34, W + 0.08).translate(0, 0.45 + H * 0.3, 0);
  const mk = (geo, mat, shadow) => {
    const im = new THREE.InstancedMesh(geo, mat, MAX_CARS);
    im.count = 0;
    im.castShadow = shadow;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(im);
    return im;
  };
  const mBody = mk(body, toon('#f2f3f1'), true);
  const mBand = mk(band, toon('#2d3947'), false);
  const mStripe = mk(stripe, toon('#ffffff'), false);
  // (each stripe in its own line's colour)
  for (let i = 0; i < MAX_CARS; i++) mStripe.setColorAt(i, new THREE.Color('#ffffff'));

  // ---- the runs: unbroken chains of running raised stretches of one line ----
  let chains = [];
  let chainKey = '';
  function buildChain(ln, parts) {
    const pts = [];
    const cum = [];
    const stops = [];
    for (const [, a, b, dive] of parts) {
      const P = viaducts.profile(ln, a, b, dive);
      if (P.length < 2) continue;
      const base = cum.length ? cum[cum.length - 1] : 0;
      // (the stops on this stretch, measured along the flat course; close enough on the deck)
      for (const k of [a, b]) {
        if (!viaducts.PLATFORMS.some(([l, s]) => l === ln && s === k)) continue;
        // (measured along the flat course: the profile samples the same course, so nearly equal)
        stops.push(base + viaducts.stopAlong(ln, a, b, dive, k));
      }
      P.forEach((p, i) => {
        if (pts.length && i === 0) return;
        if (pts.length) {
          const q = pts[pts.length - 1];
          cum.push(cum[cum.length - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
        } else cum.push(0);
        pts.push(p);
      });
    }
    const L = cum[cum.length - 1] || 0;
    if (L < LEN + 20) return null;
    const lo = LEN / 2 + 1;
    const hi = L - LEN / 2 - 1;
    const st = [...new Set(stops.map((s) => Math.round(Math.max(lo, Math.min(hi, s)))))].sort((x, y) => x - y).filter((s, i, a) => !i || s - a[i - 1] > 8);
    return { ln, key: parts.map((p) => `${p[1]}-${p[2]}`).join('|'), pts, cum, L, lo, hi, stops: st, color: new THREE.Color(MRT_LINES[ln].color), trains: [] };
  }
  function rebuild(running) {
    const out = [];
    for (const ln of Object.keys(MRT_LINES)) {
      let cur = [];
      const flush = () => { if (cur.length) { const c = buildChain(ln, cur); if (c) out.push(c); } cur = []; };
      for (const st of MRT_RAISED) {
        if (st[0] !== ln) continue;
        if (running(ln, st[1], st[2]) && viaducts.drawn.has(`${ln}:${st[1]}-${st[2]}`)) {
          if (cur.length && cur[cur.length - 1][2] !== st[1]) flush();
          cur.push(st);
        } else flush();
      }
      flush();
    }
    // keep the trains of a run that did not change; a new or longer run gets fresh ones
    for (const c of out) {
      const old = chains.find((o) => o.ln === c.ln && o.key === c.key);
      if (old) { c.trains = old.trains; continue; }
      c.trains.push(train(c, c.lo, 1, Math.random() * 8));
      if (c.L > 260) c.trains.push(train(c, c.hi, -1, 4 + Math.random() * 8));
    }
    chains = out;
  }
  const train = (c, s, dir, dwell) => ({ s, dir, v: 0, dwell, o: dir * TRACK, oFrom: dir * TRACK, oLeft: 0, end: false, chimed: false });

  // a point along a run: x, y, z and the way forward (flat)
  const tmp = { x: 0, y: 0, z: 0, ux: 1, uz: 0 };
  function at(c, s, o = tmp) {
    const { cum, pts } = c;
    const q = Math.max(0, Math.min(c.L, s));
    let lo = 0;
    let hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < q) lo = m; else hi = m; }
    const a = pts[lo];
    const b = pts[hi];
    const t = (q - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
    o.x = a[0] + (b[0] - a[0]) * t;
    o.y = a[1] + (b[1] - a[1]) * t;
    o.z = a[2] + (b[2] - a[2]) * t;
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    o.ux = (b[0] - a[0]) / l;
    o.uz = (b[2] - a[2]) / l;
    return o;
  }
  // where the cat is along a run when she is up on it: { s, side } or null
  function catOn(c, p) {
    if (Math.abs(p.y - top) > 2) return null;
    let best = null;
    let bd = 6 * 6;
    const { pts, cum } = c;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (a[1] < top - 0.5 || b[1] < top - 0.5) continue;
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[2]) * dz) / L2));
      const qx = a[0] + dx * t;
      const qz = a[2] + dz * t;
      const d = (p.x - qx) ** 2 + (p.z - qz) ** 2;
      if (d >= bd) continue;
      bd = d;
      const l = Math.sqrt(L2);
      // (the side: + is to the right of the run's forward way, like the train's offset)
      best = { s: cum[i] + (cum[i + 1] - cum[i]) * t, side: ((p.x - qx) * (-dz / l) + (p.z - qz) * (dx / l)) };
    }
    return best;
  }

  function step(c, tr, dt, cat) {
    if (tr.dwell > 0) {
      tr.dwell -= dt;
      if (tr.dwell > 0) return;
      if (tr.end) {
        // turn back: over a crossover onto the other track while pulling out
        tr.dir = -tr.dir;
        tr.oFrom = tr.o;
        tr.oLeft = 30;
      }
      tr.end = false;
      tr.chimed = false;
    }
    // the next place to stop: a platform ahead, or the end of the run
    let target = tr.dir > 0 ? c.hi : c.lo;
    for (const s of c.stops) {
      if (tr.dir > 0 ? s > tr.s + 0.5 && s < target : s < tr.s - 0.5 && s > target) target = s;
    }
    let room = Math.abs(target - tr.s);
    // 小咪 on this track in front of the train: it waits behind her
    let held = false;
    if (cat && Math.abs(cat.side - tr.o) < 2.4) {
      const ahead = (cat.s - tr.s) * tr.dir - LEN / 2;
      if (ahead > -2 && ahead < 70) { const r = Math.max(0, ahead - 6); if (r < room) { room = r; held = true; } }
    }
    const vt = Math.min(VMAX, Math.sqrt(2 * DEC * Math.max(0, room - 0.1)));
    tr.v = tr.v < vt ? Math.min(vt, tr.v + ACC * dt) : vt;
    const move = Math.min(tr.v * dt, room);
    tr.s += tr.dir * move;
    if (tr.oLeft > 0) {
      tr.oLeft = Math.max(0, tr.oLeft - move);
      const k = 1 - tr.oLeft / 30;
      const e = k * k * (3 - 2 * k);
      tr.o = tr.oFrom + (tr.dir * TRACK - tr.oFrom) * e;
    }
    if (!held && Math.abs(target - tr.s) < 0.3) {
      tr.s = target;
      tr.v = 0;
      tr.end = target === c.lo || target === c.hi;
      tr.dwell = tr.end ? 12 : 9;
      tr.arrived = true;
    }
  }

  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const X = new THREE.Vector3(1, 0, 0);
  const dirV = new THREE.Vector3();
  const pf = { x: 0, y: 0, z: 0, ux: 1, uz: 0 };
  const pb = { x: 0, y: 0, z: 0, ux: 1, uz: 0 };
  let failed = false;
  let keyT = 0;
  function update(dt, { running, cat } = {}) {
    if (failed) return;
    try {
      // (which stretches run is looked at once a second, not every frame)
      keyT -= dt;
      if (keyT <= 0) {
        keyT = 1;
        const key = MRT_RAISED.filter((st) => running(st[0], st[1], st[2]) && viaducts.drawn.has(`${st[0]}:${st[1]}-${st[2]}`)).map((st) => `${st[0]}${st[1]}`).join(',');
        if (key !== chainKey) { chainKey = key; rebuild(running); }
      }
      let n = 0;
      const d = Math.min(0.1, dt);
      for (const c of chains) {
        const on = cat ? catOn(c, cat) : null;
        for (const tr of c.trains) {
          step(c, tr, d, on);
          // the platform chime when 小咪 is near enough to hear it
          if (tr.arrived) {
            tr.arrived = false;
            if (cat && !tr.chimed) {
              const p = at(c, tr.s);
              if (p.y > 5 && Math.hypot(p.x - cat.x, p.z - cat.z) < 70) { sfx('arrive'); tr.chimed = true; }
            }
          }
          for (let i = 0; i < CARS && n < MAX_CARS; i++) {
            const mid = tr.s + tr.dir * (1 - i) * (CAR + GAP);
            at(c, mid + CAR / 2, pf);
            at(c, mid - CAR / 2, pb);
            const y = (pf.y + pb.y) / 2;
            const x = (pf.x + pb.x) / 2;
            const z = (pf.z + pb.z) / 2;
            if (y < -3.6) continue; // (in the tunnel)
            if (cat && Math.abs(x - cat.x) + Math.abs(z - cat.z) > SEEN) continue;
            const ux = (pf.ux + pb.ux) / 2;
            const uz = (pf.uz + pb.uz) / 2;
            const ul = Math.hypot(ux, uz) || 1;
            dirV.set(pf.x - pb.x, pf.y - pb.y, pf.z - pb.z).normalize();
            q4.setFromUnitVectors(X, dirV);
            v3.set(x + (-uz / ul) * tr.o, y, z + (ux / ul) * tr.o);
            m4.compose(v3, q4, one);
            mBody.setMatrixAt(n, m4);
            mBand.setMatrixAt(n, m4);
            mStripe.setMatrixAt(n, m4);
            mStripe.setColorAt(n, c.color);
            n += 1;
          }
        }
      }
      for (const m of [mBody, mBand, mStripe]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
      if (mStripe.instanceColor) mStripe.instanceColor.needsUpdate = true;
    } catch (e) {
      // (per-frame code must never throw into the game loop: the trains just stop being drawn)
      failed = true;
      for (const m of [mBody, mBand, mStripe]) m.count = 0;
      console.warn('mrt trains stopped', e);
    }
  }
  return {
    update,
    debug: { chains: () => chains, at: (c, s) => ({ ...at(c, s) }) },
  };
}
