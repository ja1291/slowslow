import * as THREE from 'three';
import { dateOf } from './clock.js';

// 節日的城市佈置 (James 2026-12-05): "因應不同快要到的節日 會在前1-2周出現城市中的佈置". A game
// day is one 旬 (about ten days), so the decorations go up the game day before a festival and
// stay through the festival day: about one to two weeks of calendar. All over the city, every
// district: poles with lanterns along the bigger streets, and a centrepiece in front of each
// landmark. (Festival events in town come later.)
//
//  - 春節: red lanterns on the street poles, a big red lantern and a 福 board at each landmark
//  - 端午: strings of colourful 香包 on the poles, a little dragon boat at each landmark
//  - 中秋: round orange and yellow lanterns on the poles, a full moon with a rabbit at each landmark
//  - 聖誕節: a wreath and coloured bulbs on the poles, a big Christmas tree with presents at each landmark
//
// For phones: every kind of part is one InstancedMesh (a dozen draw calls for the whole city),
// no shadows, built the first time it's needed and only shown in its window.

const STREETS = new Set(['primary', 'secondary', 'trunk']);
const MAX_POLES = 1100;

// the festival whose decorations are up on game day `day`, if any
// (James 2026-12-05, final: "裝飾改成維持三旬，大節日再裝飾就好") Up for three 旬: the two game days
// before the festival and the festival day itself, for the big festivals only.
// 聖誕節 (James 2026-12-05 "聖誕節也要"): 12月中旬 (12月下旬 is already 年前大掃除, the day before
// 春節). Christmas and 春節 are back to back, so Christmas keeps its three 旬 (11月下旬 to 12月中旬)
// and 春節 gets two (12月下旬, the 大掃除 day, and 1月上旬): the next festival takes over the day
// after the one before.
const BEFORE = { xmas: 2, cny: 1, duanwu: 2, moon: 2 }; // game days up ahead of the day itself
const KINDS = Object.keys(BEFORE);
export const LEAD = 2;
export function decoFor(day) {
  for (let d = day; d <= day + LEAD; d++) {
    const f = dateOf(d).fest;
    if (KINDS.includes(f) && d - day <= BEFORE[f]) return f;
  }
  return null;
}

// which day of a festival's decoration window `day` is: 0 = the first decorated day, BEFORE[kind] =
// the festival day itself; null outside the window (聖誕老人亂送禮 runs on 0..1, James 2026-12-05)
export function festIndex(day, kind) {
  if (decoFor(day) !== kind) return null;
  for (let d = day; d <= day + LEAD; d++) if (dateOf(d).fest === kind) return BEFORE[kind] - (d - day);
  return null;
}
// the game year a festival window belongs to: 春節's window starts in 12月下旬, before the year
// turns, so a once-a-year event keys on the festival day's year, not today's
export function festYear(day, kind) {
  if (decoFor(day) !== kind) return null;
  for (let d = day; d <= day + LEAD; d++) if (dateOf(d).fest === kind) return dateOf(d).year;
  return null;
}
export function createFestCity(scene, { city, clock }) {
  // ---- where things go (worked out once) ----
  let spots = null;
  function places() {
    if (spots) return spots;
    const segs = [];
    let total = 0;
    for (const r of city.roads) {
      if (!STREETS.has(r.kind) || r.elevated || r.bridge) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 4) continue;
        segs.push({ r, ax, az, bx, bz, L });
        total += L;
      }
    }
    const step = Math.max(42, total / MAX_POLES);
    const poles = [];
    let carry = step / 2;
    let side = 1;
    for (const s of segs) {
      const ux = (s.bx - s.ax) / s.L;
      const uz = (s.bz - s.az) / s.L;
      let t = carry;
      for (; t < s.L; t += step) {
        side = -side;
        const off = s.r.half + 2.0;
        const x = s.ax + ux * t - uz * off * side;
        const z = s.az + uz * t + ux * off * side;
        if (city.inWater?.(x, z)) continue;
        poles.push({ x, z, a: Math.atan2(ux, uz) });
      }
      carry = t - s.L; // on along the street into the next piece
    }
    // in front of each landmark: just off its south face, at the middle
    const marks = [];
    for (const lm of city.landmarks) {
      if (!lm.poly?.length || lm.open) continue;
      const xs = lm.poly.map((p) => p[0]);
      const zs = lm.poly.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      // just outside the building (just inside a park or campus), off the road: try the south
      // face first (the side the camera sees), then round the others
      const d = lm.area ? -7 : 6;
      const tries = [[cx, z1 + d], [x1 + d, cz], [x0 - d, cz], [cx, z0 - d], [cx - 8, z1 + d], [cx + 8, z1 + d]];
      const ok = tries.find(([x, z]) => !city.roadAt?.(x, z, 4.5) && !city.inWater?.(x, z));
      if (ok) marks.push({ x: ok[0], z: ok[1] });
    }
    spots = { poles, marks };
    return spots;
  }

  // ---- one InstancedMesh per part ----
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  function batch(geo, mat, list) {
    // list: [{ x, y, z, a, s: [sx, sy, sz], c }]
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    m.count = list.length;
    list.forEach((it, i) => {
      tmpQ.setFromAxisAngle(up, it.a || 0);
      if (it.tilt) tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), it.tilt));
      tmpS.set(...(it.s || [1, 1, 1]));
      tmpP.set(it.x, it.y, it.z);
      tmpM.compose(tmpP, tmpQ, tmpS);
      m.setMatrixAt(i, tmpM);
      if (it.c) m.setColorAt(i, new THREE.Color(it.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.castShadow = false;
    m.receiveShadow = false;
    m.computeBoundingSphere();
    return m;
  }
  const lit = []; // lantern materials that glow at night
  const glowMat = (c = '#ffffff') => { const m = new THREE.MeshLambertMaterial({ color: c, emissive: '#000000' }); lit.push(m); return m; };
  const flat = (c = '#ffffff') => new THREE.MeshLambertMaterial({ color: c });
  // where along a pole's arm (local x) a hanging thing goes, turned into the world
  const at = (p, dx, y, dz = 0) => ({ x: p.x + Math.cos(p.a) * dx + Math.sin(p.a) * dz, y, z: p.z - Math.sin(p.a) * dx + Math.cos(p.a) * dz });

  function buildKind(kind) {
    const { poles, marks } = places();
    const g = new THREE.Group();
    g.name = `festcity-${kind}`;
    const P = (geo, mat, list) => { if (list.length) g.add(batch(geo, mat, list)); };
    // the poles and their arms are the same for every festival
    P(new THREE.CylinderGeometry(0.09, 0.11, 1, 6), flat('#5b4636'), poles.map((p) => ({ x: p.x, y: 2.6, z: p.z, s: [1, 5.2, 1] })));
    P(new THREE.BoxGeometry(1, 0.1, 0.1), flat('#5b4636'), poles.map((p) => ({ ...at(p, 0, 5.1), a: p.a + Math.PI / 2, s: [2.6, 1, 1] })));
    const hang = []; // [pole, dx]
    for (const p of poles) for (const dx of [-1.05, 1.05]) hang.push([p, dx]);
    if (kind === 'cny') {
      P(new THREE.SphereGeometry(0.42, 10, 8), glowMat('#ffffff'), hang.map(([p, dx]) => ({ ...at(p, dx, 4.35), s: [1, 1.25, 1], c: '#d0342c' })));
      P(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 8), flat('#e2b23a'), hang.flatMap(([p, dx]) => [{ ...at(p, dx, 4.92) }, { ...at(p, dx, 3.8) }]));
      P(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 4), flat('#e2b23a'), hang.map(([p, dx]) => ({ ...at(p, dx, 3.5) })));
      // landmarks: a big red lantern on a stand, and a 福 board turned on its corner
      P(new THREE.CylinderGeometry(0.15, 0.18, 1, 6), flat('#6b2a20'), marks.map((m) => ({ x: m.x, y: 2.5, z: m.z, s: [1, 5, 1] })));
      P(new THREE.SphereGeometry(1.4, 14, 10), glowMat('#ffffff'), marks.map((m) => ({ x: m.x, y: 5.4, z: m.z, s: [1, 1.2, 1], c: '#d0342c' })));
      P(new THREE.CylinderGeometry(0.7, 0.7, 0.25, 10), flat('#e2b23a'), marks.flatMap((m) => [{ x: m.x, y: 7.1, z: m.z }, { x: m.x, y: 3.7, z: m.z }]));
      P(new THREE.BoxGeometry(1.8, 1.8, 0.1), flat('#d0342c'), marks.map((m) => ({ x: m.x + 2.6, y: 2.2, z: m.z, a: 0, s: [1, 1, 1], tilt: 0 })).map((o) => ({ ...o, a: 0 })));
      P(new THREE.BoxGeometry(0.9, 0.9, 0.12), flat('#f0c040'), marks.map((m) => ({ x: m.x + 2.6, y: 2.2, z: m.z + 0.02 })));
    } else if (kind === 'duanwu') {
      // strings of 香包: little bright pouches one under another, with a tassel
      const SACHET = ['#e0484c', '#f2b630', '#3f9a5a', '#3f86d8', '#c05aa8'];
      const pouches = [];
      hang.forEach(([p, dx], k) => { for (let n = 0; n < 3; n++) pouches.push({ ...at(p, dx, 4.6 - n * 0.55), a: p.a + n, s: [1, 1, 1], c: SACHET[(k + n) % SACHET.length] }); });
      P(new THREE.OctahedronGeometry(0.22, 0), flat('#ffffff'), pouches);
      P(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 3), flat('#c0392b'), hang.map(([p, dx]) => ({ ...at(p, dx, 4.2) })));
      // landmarks: a small dragon boat on a low stand, red hull, green dragon head, a row of paddles
      P(new THREE.BoxGeometry(1, 1, 1), flat('#6b5040'), marks.map((m) => ({ x: m.x, y: 0.35, z: m.z, s: [7, 0.7, 1.6] })));
      P(new THREE.BoxGeometry(1, 1, 1), flat('#d0342c'), marks.map((m) => ({ x: m.x, y: 1.1, z: m.z, s: [7.5, 0.8, 1.5] })));
      P(new THREE.BoxGeometry(1, 1, 1), flat('#f2c94c'), marks.map((m) => ({ x: m.x, y: 1.52, z: m.z, s: [7.6, 0.08, 1.56] })));
      P(new THREE.ConeGeometry(0.55, 1.6, 6), flat('#3f9a5a'), marks.map((m) => ({ x: m.x + 4.3, y: 2.1, z: m.z, a: 0, s: [1, 1, 1], tilt: 0 })).map((o) => ({ ...o })));
      P(new THREE.SphereGeometry(0.16, 6, 4), flat('#1d1d1d'), marks.flatMap((m) => [{ x: m.x + 4.35, y: 2.3, z: m.z + 0.42 }, { x: m.x + 4.35, y: 2.3, z: m.z - 0.42 }]));
      P(new THREE.BoxGeometry(0.08, 1.4, 0.25), flat('#a7784a'), marks.flatMap((m) => [-2.4, -1.2, 0, 1.2, 2.4].flatMap((dx) => [{ x: m.x + dx, y: 1.3, z: m.z + 0.95 }, { x: m.x + dx, y: 1.3, z: m.z - 0.95 }])));
      P(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 10), flat('#c0392b'), marks.map((m) => ({ x: m.x - 3.2, y: 1.9, z: m.z }))); // the drum
    } else if (kind === 'xmas') {
      // on the poles: a wreath with a red bow on the arm, and a short string of coloured bulbs
      const BULB = ['#e0484c', '#3f9a5a', '#f2c94c', '#3f86d8'];
      P(new THREE.TorusGeometry(0.55, 0.18, 6, 14), flat('#2f7a45'), poles.map((p) => ({ ...at(p, 0, 4.4), a: p.a + Math.PI / 2 })));
      P(new THREE.BoxGeometry(0.42, 0.24, 0.12), flat('#d0342c'), poles.map((p) => ({ ...at(p, 0, 3.95), a: p.a + Math.PI / 2 })));
      const bulbs = [];
      hang.forEach(([p, dx], k) => { for (let n = 0; n < 4; n++) bulbs.push({ ...at(p, dx * (0.35 + n * 0.22), 4.95 - Math.sin((n / 3) * Math.PI) * 0.25), c: BULB[(k + n) % BULB.length] }); });
      P(new THREE.SphereGeometry(0.12, 6, 5), glowMat('#ffffff'), bulbs);
      // landmarks: a big tree with baubles and a star, presents underneath
      P(new THREE.CylinderGeometry(0.35, 0.45, 1.2, 8), flat('#6b4a32'), marks.map((m) => ({ x: m.x, y: 0.6, z: m.z })));
      const tiers = [[3.0, 3.2, 2.4], [2.4, 2.8, 4.0], [1.7, 2.4, 5.5]];
      tiers.forEach(([r, h, y], k) => P(new THREE.ConeGeometry(r, h, 10), flat(k % 2 ? '#2a6e40' : '#2f7a45'), marks.map((m) => ({ x: m.x, y, z: m.z }))));
      P(new THREE.OctahedronGeometry(0.5, 0), glowMat('#ffffff'), marks.map((m) => ({ x: m.x, y: 7.05, z: m.z, s: [1, 1.2, 0.5], c: '#f2c94c' })));
      const balls = [];
      marks.forEach((m, k) => { for (let n = 0; n < 14; n++) { const a = n * 2.4 + k; const y = 1.6 + (n % 7) * 0.62; const r = 2.9 - (y - 1.4) * 0.45; balls.push({ x: m.x + Math.cos(a) * r, y, z: m.z + Math.sin(a) * r, c: BULB[n % BULB.length] }); } });
      P(new THREE.SphereGeometry(0.2, 8, 6), glowMat('#ffffff'), balls);
      const gifts = [];
      marks.forEach((m) => { [[1.9, 1.6, '#d0342c'], [-1.8, 1.4, '#3f86d8'], [0.4, 2.4, '#f2c94c']].forEach(([dx, dz, c]) => gifts.push({ x: m.x + dx, y: 0.4, z: m.z + dz, a: dx, s: [0.9, 0.8, 0.9], c })); });
      P(new THREE.BoxGeometry(1, 1, 1), flat('#ffffff'), gifts);
      P(new THREE.BoxGeometry(1, 1, 1), flat('#f6f1e6'), gifts.map((o) => ({ ...o, y: 0.42, s: [0.95, 0.84, 0.18] })));
    } else if (kind === 'moon') {
      const ROUND = ['#f29a3a', '#f2c94c', '#f4d9a0'];
      P(new THREE.SphereGeometry(0.4, 10, 8), glowMat('#ffffff'), hang.map(([p, dx], k) => ({ ...at(p, dx, 4.4), c: ROUND[k % ROUND.length] })));
      P(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4), flat('#7a5a3e'), hang.map(([p, dx]) => ({ ...at(p, dx, 4.95) })));
      // landmarks: a big full moon on a stand, a white rabbit at its foot
      P(new THREE.CylinderGeometry(0.15, 0.18, 1, 6), flat('#5b4636'), marks.map((m) => ({ x: m.x, y: 2.2, z: m.z, s: [1, 4.4, 1] })));
      P(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 24), glowMat('#ffffff'), marks.map((m) => ({ x: m.x, y: 6.2, z: m.z, tilt: Math.PI / 2, c: '#f6d878' })));
      P(new THREE.SphereGeometry(0.6, 10, 8), flat('#f8f6f0'), marks.map((m) => ({ x: m.x + 2.2, y: 0.6, z: m.z + 0.8, s: [1, 0.9, 1.2] })));
      P(new THREE.SphereGeometry(0.42, 10, 8), flat('#f8f6f0'), marks.map((m) => ({ x: m.x + 2.2, y: 1.35, z: m.z + 1.25 })));
      P(new THREE.CylinderGeometry(0.1, 0.13, 0.8, 6), flat('#f8f6f0'), marks.flatMap((m) => [{ x: m.x + 2.05, y: 2.0, z: m.z + 1.2 }, { x: m.x + 2.35, y: 2.0, z: m.z + 1.2 }]));
      P(new THREE.SphereGeometry(0.06, 6, 4), flat('#d04a5a'), marks.flatMap((m) => [{ x: m.x + 2.05, y: 1.42, z: m.z + 1.62 }, { x: m.x + 2.35, y: 1.42, z: m.z + 1.62 }]));
    }
    scene.add(g);
    return g;
  }

  const built = {};
  let shown = null;
  let tick = 0;
  function show(kind) {
    if (kind === shown) return;
    if (shown && built[shown]) built[shown].visible = false;
    shown = kind;
    if (!kind) return;
    if (!built[kind]) built[kind] = buildKind(kind);
    built[kind].visible = true;
  }
  function update(dt) {
    tick -= dt;
    if (tick > 0) return;
    tick = 3;
    show(decoFor(clock.day));
    // lanterns glow from dusk
    const h = clock.hour;
    const night = h >= 18 || h < 6;
    for (const m of lit) m.emissive.set(night ? '#7a4a20' : '#000000');
  }
  update(3);
  return { update, show, get shown() { return shown; }, places };
}
