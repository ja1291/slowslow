import { createWalkPilot } from './walkpilot.js';

// 收集 (James 2026-12-05: 「小咪獨自在街上沒有使用交通工具時 左側會有按鈕"收集" 會自動尋找並撿取最近的
// 回收物，但不會走很奇怪的路線一直來回折返」; 「回收物也包含種子跟肥料等等」).
// One press: 小咪 plans a round of the nearest things lying about (street finds from pickups.js, seed and
// 肥料 packets from farm.js) and walks it by herself, picking each up by walking over it as usual.
// The order is planned once for the round so it reads like a sweep: crossing the road costs extra
// (finish one pavement, then cross), doubling back costs extra, and a 2-opt pass takes out any
// crossings in the route. Each leg is walked with the same on-foot planner as the map's 走過去.
// Pushing the stick (or 取消) hands control back.
const RADIUS = 80; // how far round 小咪 a round reaches
const MAX = 14; // things in one round

export function createCollect({ city, planner, player, pickups, farm, say }) {
  const pilot = createWalkPilot({ planner, city });
  let active = false;
  let plan = [];
  let cur = null;
  let got = 0;
  let pushT = 0;
  let rounds = 0;
  const skipped = new Set();

  const things = () => [
    ...pickups.remaining().map((p) => ({ key: `p${p.id}`, x: p.x, z: p.z, alive: () => !pickups.isPicked(p.id) })),
    ...(farm?.livePackets?.() || []).map((L) => ({ key: `k${L.id}`, x: L.x, z: L.z, alive: () => farm.livePackets().includes(L) })),
  ];
  const crossesRoad = (a, b) => {
    for (const t of [0.25, 0.5, 0.75]) if (city.roadAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0)) return true;
    return false;
  };
  // the cost of one leg: its length, more for crossing a road, more for turning right back
  const legCost = (a, b, prev) => {
    let c = Math.hypot(b.x - a.x, b.z - a.z);
    if (crossesRoad(a, b)) c += 30;
    if (prev) {
      const ux = a.x - prev.x;
      const uz = a.z - prev.z;
      const vx = b.x - a.x;
      const vz = b.z - a.z;
      const cos = (ux * vx + uz * vz) / ((Math.hypot(ux, uz) * Math.hypot(vx, vz)) || 1);
      if (cos < -0.3) c += 15 * (-cos);
    }
    return c;
  };
  const routeCost = (start, r) => r.reduce((s, b, i) => s + legCost(i ? r[i - 1] : start, b, i > 1 ? r[i - 2] : i === 1 ? start : null), 0);
  function planFrom(pos) {
    const start = { x: pos.x, z: pos.z };
    const pool = things()
      .filter((q) => !skipped.has(q.key) && q.alive())
      .map((q) => ({ q, d: Math.hypot(q.x - pos.x, q.z - pos.z) }))
      .filter((o) => o.d < RADIUS)
      .sort((a, b) => a.d - b.d)
      .slice(0, MAX)
      .map((o) => o.q);
    // greedy: always the cheapest next leg
    const route = [];
    let at = start;
    let prev = null;
    const left = pool.slice();
    while (left.length) {
      let bi = 0;
      let bc = Infinity;
      left.forEach((q, i) => { const c = legCost(at, q, prev); if (c < bc) { bc = c; bi = i; } });
      const q = left.splice(bi, 1)[0];
      route.push(q);
      prev = at;
      at = q;
    }
    // 2-opt: reverse any stretch that makes the whole round cheaper (no crossing back and forth)
    let better = true;
    for (let pass = 0; better && pass < 6; pass++) {
      better = false;
      for (let i = 0; i < route.length - 1; i++) {
        for (let j = i + 1; j < route.length; j++) {
          const r2 = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)];
          if (routeCost(start, r2) < routeCost(start, route) - 0.5) { route.splice(0, route.length, ...r2); better = true; }
        }
      }
    }
    return route;
  }
  function next() {
    pushT = 0;
    cur = null;
    while (plan.length && !cur) { const q = plan.shift(); if (q.alive()) cur = q; }
    if (!cur) {
      // round done: another round from here, if there's anything left nearby
      plan = planFrom(player.pos);
      rounds++;
      cur = plan.shift() || null;
      if (!cur || rounds > 30) { stop(got ? `附近撿完了！這趟一共撿了 ${got} 個。` : '附近沒有可以撿的東西了。'); return; }
    }
    if (!pilot.start({ x: cur.x, z: cur.z, name: '回收物' }, player.pos, 0)) { skipped.add(cur.key); next(); }
  }
  function start() {
    skipped.clear();
    got = 0;
    rounds = 0;
    plan = planFrom(player.pos);
    if (!plan.length) { say('附近沒有可以撿的東西。走遠一點再試試看。'); return false; }
    active = true;
    say(`開始收集！附近有 ${plan.length} 個東西可以撿。（推搖桿就停下來）`);
    next();
    return active;
  }
  function stop(line) {
    if (!active) return;
    active = false;
    pilot.stop();
    plan = [];
    cur = null;
    if (line) say(line);
  }
  // the stick to push this frame, or null
  function steer(dt, pos) {
    if (!active) return null;
    if (cur && !cur.alive()) { got++; next(); }
    if (!active || !cur) return null;
    if (pilot.active) {
      const w = pilot.update(dt, pos);
      if (w) return { x: w.x, y: w.y, run: w.left > 30 };
    }
    // the last step onto it (the pilot stops a little short)
    pushT += dt;
    if (pushT > 2.5) { skipped.add(cur.key); next(); return null; }
    const dx = cur.x - pos.x;
    const dz = cur.z - pos.z;
    const d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, y: -dz / d, run: false };
  }
  return {
    start, stop, steer,
    get active() { return active; },
    get got() { return got; },
    get left() { return plan.length + (cur ? 1 : 0); },
    path: () => (active ? [player.pos, ...(cur ? [cur] : []), ...plan].map((q) => ({ x: q.x, z: q.z })) : null),
    debug: { planFrom },
  };
}
