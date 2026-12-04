// Walking somewhere on its own (James 2026-12-04): picked on the big map while on foot. The way
// is planned on the street network (the same planner the car uses), moved over to the pavement
// on the right, then the cat follows it by "pushing the stick" itself, running on the long
// stretches while it has the breath. Touching the stick stops it.

export function createWalkPilot({ planner }) {
  let route = null;
  let idx = 0;
  let dest = null;
  let stuckT = 0;
  let lastD = Infinity;
  const hooks = { onArrive: null, onFail: null };

  function start(d, from, heading) {
    const plan = planner.plan(from.x, from.z, heading, d.x, d.z, true);
    if (!plan || plan.pts.length < 2) {
      // no street to follow (very close, or off the map): straight there
      if (Math.hypot(d.x - from.x, d.z - from.z) < 120) { route = [{ x: d.x, z: d.z }]; idx = 0; dest = d; return true; }
      hooks.onFail?.(d);
      return false;
    }
    // the car's lane points, shifted over to the pavement on the right-hand side
    const pts = plan.pts;
    route = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let fx = b.x - a.x;
      let fz = b.z - a.z;
      const L = Math.hypot(fx, fz) || 1;
      fx /= L;
      fz /= L;
      const side = p.off ? 0 : Math.max(2, (p.r?.half || 6) * 0.45 + 1.5);
      return { x: p.x + fz * side, z: p.z - fx * side };
    });
    route.push({ x: d.x, z: d.z });
    idx = 0;
    dest = d;
    stuckT = 0;
    lastD = Infinity;
    return true;
  }
  function stop() { route = null; dest = null; }

  // the stick to push this frame (world space: x east, y = -z), or null when done
  function update(dt, pos) {
    if (!route) return null;
    // skip ahead to the furthest point already close by
    while (idx < route.length - 1 && Math.hypot(route[idx].x - pos.x, route[idx].z - pos.z) < 3) idx++;
    const p = route[idx];
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (idx === route.length - 1 && d < 2.5) {
      const was = dest;
      stop();
      hooks.onArrive?.(was);
      return null;
    }
    // not getting any closer (a wall, a parked car): give up on this point and take the next
    if (d > lastD - 0.02) stuckT += dt; else stuckT = Math.max(0, stuckT - dt);
    lastD = d;
    if (stuckT > 2.5 && idx < route.length - 1) { idx++; stuckT = 0; lastD = Infinity; }
    let left = d;
    for (let i = idx; i < route.length - 1; i++) left += Math.hypot(route[i + 1].x - route[i].x, route[i + 1].z - route[i].z);
    return { x: dx / d, y: -dz / d, run: left > 40, left };
  }
  return {
    start, stop, update, hooks,
    get active() { return !!route; },
    get dest() { return dest; },
    path: () => (route ? route.slice(idx) : null),
  };
}
