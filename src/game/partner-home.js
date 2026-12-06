// 共享世界・對方的家 (James 2026-12-06「我什麼時候可以到金門街的時候是看到對方共享世界的家」): when the
// other player's 三合院 stands somewhere this save's doesn't (one at 金門街, one in 永和), its
// outside is drawn there, at their tier, with their name on the 匾額. Only the shell (no door to go
// in, no garden, no car): it is their home. The halls are solid, so cats and cars go round it.
// The other player publishes home: { at, tier } in worlds/{wid}/players/{uid} (shared.js); a
// missing key means 金門街, tier 0.
import * as THREE from 'three';
import { buildSanheyuanShell } from './sanheyuan-shell.js';

export function createPartnerHome({ scene, city, shared, myHomeAt }) {
  const group = new THREE.Group();
  group.name = 'partner-home';
  scene.add(group);
  let key = '';
  let solids = [];

  function frameOf(H) {
    const u = [H.ux, H.uz];
    const n = [H.nx, H.nz];
    const at = (a, b) => [H.x + u[0] * a + n[0] * b, H.z + u[1] * a + n[1] * b];
    const edge = H.half + 3.2; // the same numbers as world.js
    const front = edge + 9;
    const det = u[0] * n[1] - u[1] * n[0];
    const [fox, foz] = at(0, front);
    const toLocal = (x, z) => [((x - fox) * n[1] - (z - foz) * n[0]) / det, ((z - foz) * u[0] - (x - fox) * u[1]) / det];
    return { at, front, u, n, edge, local: (x, z) => at(x, front + z), toLocal };
  }
  function clear() {
    for (const s of solids) city.solids.remove(s, s.min.x, s.min.z, s.max.x, s.max.z);
    solids = [];
    for (const c of [...group.children]) {
      group.remove(c);
      c.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
  }
  function build(at, tier, name) {
    const H = city.homes?.[at];
    if (!H) return;
    const frame = frameOf(H);
    const shell = buildSanheyuanShell(group, frame, tier, { plaque: `${name}的家` });
    shell.root.updateMatrixWorld(true);
    const D = shell.dims;
    const solidOf = ([x0, x1, z0, z1], h) => {
      const pp = [frame.at(x0, frame.front + z0), frame.at(x1, frame.front + z0), frame.at(x1, frame.front + z1), frame.at(x0, frame.front + z1)];
      return { poly: pp, min: { x: Math.min(...pp.map((q) => q[0])), y: 0, z: Math.min(...pp.map((q) => q[1])) }, max: { x: Math.max(...pp.map((q) => q[0])), y: h, z: Math.max(...pp.map((q) => q[1])) }, enabled: true, occluder: true };
    };
    solids = [solidOf(D.MAIN, D.solidH.main), solidOf(D.WL, D.solidH.wing), solidOf(D.WR, D.solidH.wing)];
    city.addColliders(solids);
  }
  // cheap: called every frame, rebuilds only when the other player's home changes
  function sync() {
    const p = shared.active ? shared.partner : null;
    const at = p ? p.home?.at || 'kinmen' : null;
    const tier = p ? Math.max(0, Math.min(2, p.home?.tier | 0)) : 0;
    const want = p && at !== myHomeAt && city.homes?.[at] ? `${p.uid}|${at}|${tier}|${p.name}` : '';
    if (want === key) return;
    key = want;
    clear();
    if (want) build(at, tier, p.name || '朋友');
  }
  return { sync, get shown() { return !!key; }, group };
}
