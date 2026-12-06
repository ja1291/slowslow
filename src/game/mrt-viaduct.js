// 慢慢捷運的高架橋 (James 2026-12-06「捷運高架、快速道路可留 但再架高一點」, and on the card:
// 「現實高架的路段畫高架橋」). Only a look: the stretches that run above the street in reality
// (淡水信義線 north of 圓山, 文湖線, 環狀線) get a raised deck on pillars along the real course
// (src/data/mrt.json), with a little platform roof where a station is. No tracks to walk on, no
// trains: riding is still the teleport from the street entrance (mrt.js).
//
// A stretch between two neighbouring stops appears when both are built, like the stretch itself
// starting to run. Every piece of deck is handed to city.addSightDeck, so the camera pulls in
// under it like under the road viaducts (city.js sightRoom, placeCamera in main.js).
import * as THREE from 'three';
import { toon } from '../parts.js';
import { MRT_LINES, MRT_RAISED, coursePart } from './mrt-data.js';

const GEO = 0.4; // (city.js: map metres → game units)
const HALF = 3.6; // half the deck's width
const THICK = 1.4;
const RAIL = 0.9;
const RAMP = 120; // a stretch that goes underground comes down over this far
// the stops that sit on a deck: [line, station]
const PLATFORMS = [['R', 'tamsui'], ['R', 'beitou'], ['R', 'shilin'], ['R', 'yuanshan'], ['BR', 'zoo'], ['BR', 'techbuilding'], ['BR', 'zxfx'], ['Y', 'xinbeiind'], ['Y', 'banqiao'], ['Y', 'zhonghe']];

export function createMrtViaducts(root, city) {
  // (a little above a road viaduct's first level, under its second: the two cross without touching)
  const TOP = (city.roadDeck || 24) + 3;
  const PAST = 25 + RAMP; // (game units past the last stop of a stretch that dives after it)
  const course = {};
  // a stretch's own course in game units: { pts, cum, len (a to b) }
  const courseOf = (ln, a, b, dive) => {
    const key = `${ln}:${a}-${b}`;
    if (!course[key]) {
      const pts = coursePart(ln, a, b, dive === 'past' ? PAST / GEO : 0).map((p) => [p[0] * GEO, p[1] * GEO]);
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      course[key] = { pts, cum };
    }
    return course[key];
  };
  function pointAt(C, s) {
    const total = C.cum[C.cum.length - 1];
    const q = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < C.cum.length - 1 && C.cum[i] < q) i++;
    const t = (q - C.cum[i - 1]) / ((C.cum[i] - C.cum[i - 1]) || 1);
    return [C.pts[i - 1][0] + (C.pts[i][0] - C.pts[i - 1][0]) * t, C.pts[i - 1][1] + (C.pts[i][1] - C.pts[i - 1][1]) * t];
  }

  const concrete = toon('#c3c4c6');
  const pillarMat = toon('#b4b5b8');
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const X = new THREE.Vector3(1, 0, 0);
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const boxes = (list, mat, shadow = false) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(unit, mat, list.length);
    list.forEach((b, i) => im.setMatrixAt(i, b));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = shadow;
    im.receiveShadow = true;
    im.frustumCulled = false; // (kilometres long: its own bounds would be the whole line anyway)
    root.add(im);
    return im;
  };
  // a box from a to b (points with y), `w` wide and `h` tall, its top on the line a–b, moved `side` sideways
  function span(a, b, w, h, side = 0, lift = 0) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length() || 1;
    d.divideScalar(len);
    q4.setFromUnitVectors(X, d);
    const nx = -d.z;
    const nz = d.x;
    const nl = Math.hypot(nx, nz) || 1;
    const mid = new THREE.Vector3((a[0] + b[0]) / 2 + (nx / nl) * side, (a[1] + b[1]) / 2 + lift - h / 2, (a[2] + b[2]) / 2 + (nz / nl) * side);
    return m4.clone().compose(mid, q4, new THREE.Vector3(len + 0.3, h, w));
  }

  const drawn = new Set();
  function drawStretch(ln, a, b, dive) {
    const C = courseOf(ln, a, b, dive);
    if (C.pts.length < 2) return;
    const total = C.cum[C.cum.length - 1];
    // where the height comes down to the street (in distance from a along the way)
    let len = total;
    let down = null; // [from, to]
    if (dive === 'past') down = [Math.max(0, total - RAMP), total];
    else if (dive === 'b') { down = [Math.max(0, total - 30 - RAMP), total - 30]; len = total - 30; }
    const s0 = 0;
    const dir = 1;
    const heightAt = (u) => (down && u > down[0] ? TOP * Math.max(0, 1 - (u - down[0]) / (down[1] - down[0])) : TOP);
    const n = Math.max(1, Math.ceil(len / 22));
    const P = [];
    for (let i = 0; i <= n; i++) {
      const u = (len * i) / n;
      const [x, z] = pointAt(C, s0 + dir * u);
      P.push([x, heightAt(u), z, u]);
    }
    const slab = [];
    const rails = [];
    const pillars = [];
    const caps = [];
    let lastPillar = -99;
    for (let i = 0; i < n; i++) {
      const p = P[i];
      const q = P[i + 1];
      if (Math.max(p[1], q[1]) < 0.3) continue;
      slab.push(span(p, q, HALF * 2, THICK));
      rails.push(span(p, q, 0.35, RAIL + 0.2, HALF - 0.17, RAIL), span(p, q, 0.35, RAIL + 0.2, -(HALF - 0.17), RAIL));
      city.addSightDeck?.({ x: p[0], z: p[2], h: p[1] }, { x: q[0], z: q[2], h: q[1] }, HALF, THICK, RAIL);
      // a pillar about every 30: under the deck, or a step to one side when a street is right below
      if (p[3] - lastPillar < 29 || p[1] < 5) continue;
      const ux = (q[0] - p[0]);
      const uz = (q[2] - p[2]);
      const ul = Math.hypot(ux, uz) || 1;
      const nx = -uz / ul;
      const nz = ux / ul;
      for (const off of [0, 2.6, -2.6, 5, -5]) {
        const x = p[0] + nx * off;
        const z = p[2] + nz * off;
        if (city.roadAt(x, z, 2.2) || city.inWater?.(x, z)) continue;
        const h = p[1] - THICK;
        pillars.push(m4.clone().compose(new THREE.Vector3(x, (h - 1) / 2, z), q4.identity(), new THREE.Vector3(2, h - 1, 2)));
        // (the head spreads out under the deck, as far as the pillar stands to one side)
        q4.setFromUnitVectors(X, new THREE.Vector3(nx, 0, nz));
        caps.push(m4.clone().compose(new THREE.Vector3(p[0] + nx * off * 0.5, h - 0.5, p[2] + nz * off * 0.5), q4, new THREE.Vector3(HALF * 2 - 1 + Math.abs(off), 1, 2.4)));
        city.addSolid?.([[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], 0, h);
        lastPillar = p[3];
        break;
      }
    }
    boxes(slab, concrete, true);
    boxes(rails, toon(MRT_LINES[ln].color));
    boxes(pillars, pillarMat, true);
    boxes(caps, pillarMat);
  }
  // the platform of a stop on a deck: a wider floor and a roof in the line's colour
  function drawPlatform(ln, k, st) {
    // (the part of it on stretch `st`: a stop between two stretches has half on each)
    const C = courseOf(ln, st[1], st[2], st[3]);
    const total = C.cum[C.cum.length - 1];
    const s = st[1] === k ? 0 : total - (st[3] === 'past' ? PAST : 0);
    const s0 = Math.max(0, s - 22);
    const s1 = Math.min(total, s + 22);
    if (s1 - s0 < 10) return;
    const a = pointAt(C, s0);
    const b = pointAt(C, s1);
    const A = [a[0], TOP, a[1]];
    const B = [b[0], TOP, b[1]];
    const W = HALF + 2.4;
    boxes([span(A, B, W * 2, THICK + 0.3, 0, 0.05)], concrete, true);
    boxes([span(A, B, W * 2 + 1, 0.5, 0, 5.6)], toon(MRT_LINES[ln].color), true);
    const posts = [];
    for (const t of [0.08, 0.36, 0.64, 0.92]) for (const side of [-1, 1]) {
      const m = [a[0] + (b[0] - a[0]) * t, TOP, a[1] + (b[1] - a[1]) * t];
      posts.push(span(m, [m[0] + (b[0] - a[0]) * 0.008, TOP, m[2] + (b[1] - a[1]) * 0.008], 0.35, 5.2, side * (W - 0.4), 5.2));
    }
    boxes(posts, toon('#eef0f2'));
    boxes([span(A, B, 0.3, 1.5, W - 0.15, 1.5), span(A, B, 0.3, 1.5, -(W - 0.15), 1.5)], toon('#eef0f2'));
    city.addSightDeck?.({ x: a[0], z: a[1], h: TOP }, { x: b[0], z: b[1], h: TOP }, W, THICK + 0.3, 6);
  }

  // draws whatever became built since the last time (built: station → bool)
  function sync(built) {
    for (const [ln, a, b, dive] of MRT_RAISED) {
      const key = `${ln}:${a}-${b}`;
      if (drawn.has(key) || !built(a) || !built(b)) continue;
      drawn.add(key);
      drawStretch(ln, a, b, dive);
    }
    for (const [ln, k] of PLATFORMS) {
      if (!built(k)) continue;
      for (const st of MRT_RAISED) {
        const key = `${ln}@${k}@${st[1]}-${st[2]}`;
        if (st[0] !== ln || (st[1] !== k && st[2] !== k) || drawn.has(key) || !drawn.has(`${ln}:${st[1]}-${st[2]}`)) continue;
        drawn.add(key);
        drawPlatform(ln, k, st);
      }
    }
  }
  return { sync, drawn, top: TOP };
}
