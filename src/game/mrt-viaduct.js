// 慢慢捷運的高架橋 (James 2026-12-06「捷運高架、快速道路可留 但再架高一點」, and on the card:
// 「現實高架的路段畫高架橋」). Only a look: the stretches that run above the street in reality
// (淡水信義線 north of 圓山, 文湖線, 環狀線) get a raised deck on pillars along the real course
// (src/data/mrt.json), with a little platform roof where a station is. Since James 2026-12-12 the
// trains run on it (mrt-trains.js) and the cat can walk it (deckAt below; up and down by the lift
// at a raised station, mrt.js). Riding is still the teleport from the street entrance (mrt.js).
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
const TRACK_AT = 1.8; // each track's middle from the deck's (the same in mrt-trains.js)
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
  const trackMat = toon('#8d8f94');
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const X = new THREE.Vector3(1, 0, 0);
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const boxes = (list, mat, shadow = false, into = root, receive = true) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(unit, mat, list.length);
    list.forEach((b, i) => im.setMatrixAt(i, b));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = shadow;
    im.receiveShadow = receive;
    im.frustumCulled = false; // (kilometres long: its own bounds would be the whole line anyway)
    into.add(im);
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
  const roofs = new THREE.Group();
  root.add(roofs);
  // 在高架上走 (James 2026-12-12「在高架上走」): the decks at full height and the platforms, for the cat
  // on foot only (player.js through world.extraDecks; cars and traffic never come up here)
  const walk = new Map(); // grid cell → [{ ax, az, bx, bz, w }]
  const CELL = 40;
  const platforms = []; // [{ ln, k, x, z, ux, uz, lift }]
  function addWalk(ax, az, bx, bz, w) {
    const sg = { ax, az, bx, bz, w };
    for (let i = Math.floor((Math.min(ax, bx) - w) / CELL); i <= Math.floor((Math.max(ax, bx) + w) / CELL); i++) {
      for (let j = Math.floor((Math.min(az, bz) - w) / CELL); j <= Math.floor((Math.max(az, bz) + w) / CELL); j++) {
        const k = `${i},${j}`;
        if (!walk.has(k)) walk.set(k, []);
        walk.get(k).push(sg);
      }
    }
  }
  // like city.deckAt: { h, slope, ux, uz } of the walkable 捷運 deck under (x, z) near height y, or null
  function deckAt(x, z, y, reach = 2.5, edge = 0) {
    if (Math.abs(TOP - y) > reach || !walk.size) return null;
    const list = walk.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
    if (!list) return null;
    for (const g of list) {
      const dx = g.bx - g.ax;
      const dz = g.bz - g.az;
      const L2 = dx * dx + dz * dz || 1;
      const t = ((x - g.ax) * dx + (z - g.az) * dz) / L2;
      if (t < -0.01 || t > 1.01) continue;
      const qx = g.ax + dx * t;
      const qz = g.az + dz * t;
      const in2 = g.w - 0.55 + edge;
      if ((x - qx) ** 2 + (z - qz) ** 2 > in2 * in2) continue;
      const L = Math.sqrt(L2);
      return { h: TOP, slope: 0, ux: dx / L, uz: dz / L, mrt: true };
    }
    return null;
  }
  // a stretch's run along the line at its own heights, for the trains: [[x, y, z], …] from a to b
  // (a stretch that goes underground goes on a little under the street, where a train can vanish)
  function profile(ln, a, b, dive) {
    const C = courseOf(ln, a, b, dive);
    if (C.pts.length < 2) return [];
    const total = C.cum[C.cum.length - 1];
    let down = null;
    if (dive === 'past') down = [Math.max(0, total - RAMP), total];
    else if (dive === 'b') down = [Math.max(0, total - 30 - RAMP), total - 30];
    const end = down ? down[1] : total;
    const out = [];
    const n = Math.max(1, Math.ceil(end / 6));
    for (let i = 0; i <= n; i++) {
      const u = (end * i) / n;
      const [x, z] = pointAt(C, u);
      out.push([x, down && u > down[0] ? TOP * Math.max(0, 1 - (u - down[0]) / (down[1] - down[0])) : TOP, z]);
    }
    if (down && out.length > 1) {
      // on into the tunnel: 60 more, sinking out of sight
      const [x0, , z0] = out[out.length - 2];
      const [x1, , z1] = out[out.length - 1];
      const l = Math.hypot(x1 - x0, z1 - z0) || 1;
      for (let i = 1; i <= 10; i++) out.push([x1 + ((x1 - x0) / l) * 6 * i, -Math.min(9, i * 1.5), z1 + ((z1 - z0) / l) * 6 * i]);
    }
    return out;
  }
  // where a stop sits along its stretch (game units from a), for the trains to pull up at
  function stopAlong(ln, a, b, dive, k) {
    const C = courseOf(ln, a, b, dive);
    const total = C.cum[C.cum.length - 1];
    return k === a ? 0 : total - (dive === 'past' ? PAST : 0);
  }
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
    const decks = []; // a skin on the slab's top that takes shadows (trains, the cat, buildings)
    const tracks = [];
    const rails = [];
    const pillars = [];
    const caps = [];
    let lastPillar = -99;
    for (let i = 0; i < n; i++) {
      const p = P[i];
      const q = P[i + 1];
      if (Math.max(p[1], q[1]) < 0.3) continue;
      slab.push(span(p, q, HALF * 2, THICK));
      decks.push(span(p, q, (HALF - 0.3) * 2, 0.02, 0, 0.02)); // (just inside the parapets)
      // (the two tracks the trains run on, mrt-trains.js: a darker bed each, a finger above the slab)
      tracks.push(span(p, q, 2.3, 0.1, TRACK_AT, 0.12), span(p, q, 2.3, 0.1, -TRACK_AT, 0.12));
      // (their outer face 0.05 proud of the slab's side: flush to 0.005 the two fought in a dotted line)
      rails.push(span(p, q, 0.35, RAIL + 0.2, HALF - 0.12, RAIL), span(p, q, 0.35, RAIL + 0.2, -(HALF - 0.12), RAIL));
      city.addSightDeck?.({ x: p[0], z: p[2], h: p[1] }, { x: q[0], z: q[2], h: q[1] }, HALF, THICK, RAIL);
      // (walkable where it is at full height: the slope down into the ground is not, see deckAt)
      if (Math.min(p[1], q[1]) > TOP - 0.01) addWalk(p[0], p[2], q[0], q[2], HALF);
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
    // (the slab and its parapets cast shadows but take none, like the road
    // viaducts' concrete in city.js: the slab's long sides caught the edge of its own shadow as a
    // row of saw teeth under the coloured parapet; James 2026-12-14「橋梁…側邊會有此鋸齒狀」.
    // A thin skin on its top, inside the parapets, takes them: trains, the cat, buildings.)
    boxes(slab, concrete, true, root, false);
    boxes(decks, concrete);
    boxes(tracks, trackMat);
    boxes(rails, toon(MRT_LINES[ln].color), false, root, false);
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
    // (the roof on its own: hidden while the cat is up on the decks, or the camera would look at its top)
    boxes([span(A, B, W * 2 + 1, 0.5, 0, 5.6)], toon(MRT_LINES[ln].color), true, roofs);
    const posts = [];
    for (const t of [0.08, 0.36, 0.64, 0.92]) for (const side of [-1, 1]) {
      const m = [a[0] + (b[0] - a[0]) * t, TOP, a[1] + (b[1] - a[1]) * t];
      posts.push(span(m, [m[0] + (b[0] - a[0]) * 0.008, TOP, m[2] + (b[1] - a[1]) * 0.008], 0.35, 5.2, side * (W - 0.4), 5.2));
    }
    boxes(posts, toon('#eef0f2'));
    boxes([span(A, B, 0.3, 1.5, W - 0.15, 1.5), span(A, B, 0.3, 1.5, -(W - 0.15), 1.5)], toon('#eef0f2'));
    city.addSightDeck?.({ x: a[0], z: a[1], h: TOP }, { x: b[0], z: b[1], h: TOP }, W, THICK + 0.3, 6);
    addWalk(a[0], a[1], b[0], b[1], W);
    // the lift up from the street lands on the platform's edge, beside the tracks (mrt.js)
    if (!platforms.some((p) => p.ln === ln && p.k === k)) {
      const [x, z] = pointAt(C, s);
      const [x2, z2] = pointAt(C, s + (s < total / 2 ? 6 : -6));
      const ux = (x2 - x) / (Math.hypot(x2 - x, z2 - z) || 1);
      const uz = (z2 - z) / (Math.hypot(x2 - x, z2 - z) || 1);
      platforms.push({ ln, k, x, z, ux, uz, lift: { x: x - uz * (HALF + 1.3), z: z + ux * (HALF + 1.3) } });
    }
  }

  // The end of a stretch where the line goes on but the next stretch is not built yet (or the
  // line's last stop up on the deck): it used to stop dead in mid-air (James 2026-12-08「這個空中
  // 消失的快速道路是怎麼回事」, 淡水信義線). Now it ends like a viaduct still being built: a last
  // pillar under the far end, an end wall in the line's colour and a row of orange barriers. It
  // goes away by itself when the next stretch is drawn on from there.
  const caps = new Map(); // `${ln}:${a}-${b}:${end}` → group
  const capMat = toon('#f08a24');
  function drawCap(ln, a, b, dive, end) {
    const C = courseOf(ln, a, b, dive);
    const total = C.cum[C.cum.length - 1];
    if (total < 10) return null;
    const s = end ? total : 0;
    const back = end ? total - 6 : 6;
    const [x, z] = pointAt(C, s);
    const [bx, bz] = pointAt(C, back);
    const ux = (x - bx) / 6;
    const uz = (z - bz) / 6;
    const nx = -uz;
    const nz = ux;
    const g = new THREE.Group();
    // (the wall a touch past the slab's own end and the colour band a touch past the wall, so no
    // two faces lie in one plane)
    const A = [x - ux * 0.5, TOP, z - uz * 0.5];
    const B = [x + ux * 0.25, TOP, z + uz * 0.25];
    boxes([span(A, B, HALF * 2, THICK + RAIL + 0.6, 0, RAIL + 0.6)], concrete, true, g);
    boxes([span([A[0] - ux * 0.1, TOP, A[2] - uz * 0.1], [B[0] + ux * 0.1, TOP, B[2] + uz * 0.1], HALF * 2 + 0.1, 0.5, 0, RAIL + 0.2)], toon(MRT_LINES[ln].color), false, g);
    // barriers a little back from the wall, square to the deck
    const bar = [];
    q4.setFromUnitVectors(X, new THREE.Vector3(ux, 0, uz).normalize());
    for (let k = -2; k <= 2; k++) bar.push(m4.clone().compose(new THREE.Vector3(x - ux * 3 + nx * k * 1.3, TOP + 0.45, z - uz * 3 + nz * k * 1.3), q4, new THREE.Vector3(0.9, 0.9, 0.9)));
    boxes(bar, capMat, false, g);
    // the far end has no pillar of its own near it (the stretch's pillars start from its first
    // end): one as close under the end as the street allows. Only a look, and it goes with the
    // cap: when the line goes on, the next stretch stands its own first pillar right there.
    if (end === 1) {
      for (const d of [2, 5, 9, 14, 20]) {
        let done = false;
        for (const off of [0, 2.6, -2.6, 5, -5]) {
          const px = x - ux * d + nx * off;
          const pz = z - uz * d + nz * off;
          if (city.roadAt(px, pz, 2.2) || city.inWater?.(px, pz)) continue;
          const h = TOP - THICK;
          boxes([m4.clone().compose(new THREE.Vector3(px, (h - 1) / 2, pz), q4.identity(), new THREE.Vector3(2.2, h - 1, 2.2))], pillarMat, true, g);
          q4.setFromUnitVectors(X, new THREE.Vector3(nx, 0, nz).normalize());
          boxes([m4.clone().compose(new THREE.Vector3(x - ux * d + nx * off * 0.5, h - 0.5, z - uz * d + nz * off * 0.5), q4, new THREE.Vector3(HALF * 2 - 1 + Math.abs(off), 1, 2.4))], pillarMat, false, g);
          done = true;
          break;
        }
        if (done) break;
      }
    }
    root.add(g);
    return g;
  }

  // draws whatever became built since the last time (built: station → bool)
  function sync(built) {
    let changed = false;
    for (const [ln, a, b, dive] of MRT_RAISED) {
      const key = `${ln}:${a}-${b}`;
      if (drawn.has(key) || !built(a) || !built(b)) continue;
      drawn.add(key);
      drawStretch(ln, a, b, dive);
      changed = true;
    }
    if (changed) {
      for (const [ln, a, b, dive] of MRT_RAISED) {
        if (!drawn.has(`${ln}:${a}-${b}`)) continue;
        [[0, a], [1, b]].forEach(([end, k]) => {
          // (an end that dives under the street is not open)
          if (end === 1 && (dive === 'past' || dive === 'b')) return;
          const goesOn = MRT_RAISED.some((o) => o[0] === ln && `${o[1]}-${o[2]}` !== `${a}-${b}` && (o[1] === k || o[2] === k) && drawn.has(`${o[0]}:${o[1]}-${o[2]}`));
          const ck = `${ln}:${a}-${b}:${end}`;
          if (goesOn) { const g = caps.get(ck); if (g) { root.remove(g); caps.delete(ck); } return; }
          if (!caps.has(ck)) { const g = drawCap(ln, a, b, dive, end); if (g) caps.set(ck, g); }
        });
      }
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
  return { sync, drawn, top: TOP, roofs, deckAt, platforms, profile, stopAlong, PLATFORMS };
}
