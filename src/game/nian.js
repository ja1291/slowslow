import * as THREE from 'three';
import { toon } from '../parts.js';
import { play } from './sfx.js';
import { decoFor, festYear } from './festcity.js';

// 迎新春，亂放砲：趕年獸 (James 2026-12-05, chose 「趕年獸」 on the design card). While the city is
// dressed for 春節 (12月下旬・1月上旬), a round, fluffy, not-at-all-scary 年獸 turns up on a road
// near 小咪 whenever she is outdoors. Walk up and 放鞭炮 (the act button) five times: each string
// of firecrackers makes it jump and scamper off a little way; the fifth sends it running for good,
// and pays 888 小魚乾. Once a year (keyed on the festival's year, like the events board's perYear).
// State: save.data.nian = { year, hits }; when chased off, `cny-nian@${year}` goes into
// save.data.events.claimed so the 節慶活動 card shows it done.

export const NIAN_ID = 'cny-nian';
export const NIAN_HITS = 5;
export const NIAN_PRIZE = 888;

function makeNian() {
  const g = new THREE.Group();
  const red = toon('#d8382c');
  const gold = toon('#f4c542');
  const cream = toon('#fff1d6');
  const dark = toon('#2b2d33');
  const white = toon('#ffffff');
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), red);
  body.scale.set(1.05, 0.9, 1.2);
  body.position.y = 1.15;
  body.castShadow = true;
  g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), cream);
  belly.scale.set(0.9, 0.75, 0.6);
  belly.position.set(0, 0.95, 0.75);
  g.add(belly);
  const head = new THREE.Group();
  head.position.set(0, 2.05, 0.75);
  g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 12), red);
  skull.castShadow = true;
  head.add(skull);
  // the golden mane, a ring of puffs round the face
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), gold);
    puff.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.72 + 0.05, -0.12);
    head.add(puff);
  }
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 9), cream);
  snout.scale.set(1.1, 0.7, 0.7);
  snout.position.set(0, -0.22, 0.62);
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), dark);
  nose.position.set(0, -0.08, 0.92);
  head.add(nose);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), white);
    eye.position.set(s * 0.3, 0.2, 0.66);
    head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), dark);
    pupil.position.set(s * 0.3, 0.2, 0.8);
    head.add(pupil);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.45, 8), gold);
    horn.position.set(s * 0.38, 0.78, 0.05);
    horn.rotation.z = -s * 0.35;
    head.add(horn);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), toon('#ff8f8f'));
    cheek.position.set(s * 0.48, -0.15, 0.6);
    head.add(cheek);
  }
  const legs = [];
  for (const [x, z] of [[-0.55, 0.55], [0.55, 0.55], [-0.55, -0.55], [0.55, -0.55]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.6, 10), red);
    leg.position.set(x, 0.3, z);
    g.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), gold);
    paw.scale.y = 0.5;
    paw.position.set(x, 0.05, z + 0.05);
    g.add(paw);
    legs.push(leg);
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), gold);
  tail.position.set(0, 1.5, -1.25);
  g.add(tail);
  g.userData = { head, legs, body };
  return g;
}

// a string of firecrackers going off: red bits and yellow flashes flying out, then gone
function makeBurst(scene, at) {
  const grp = new THREE.Group();
  grp.position.copy(at);
  const bits = [];
  const mats = [new THREE.MeshBasicMaterial({ color: '#e23b2e' }), new THREE.MeshBasicMaterial({ color: '#ffd23f' }), new THREE.MeshBasicMaterial({ color: '#fff7d0' })];
  const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(geo, mats[i % 3]);
    m.position.set((Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.6);
    const v = new THREE.Vector3((Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9);
    bits.push({ m, v, delay: Math.random() * 0.9 });
    m.visible = false;
    grp.add(m);
  }
  scene.add(grp);
  let t = 0;
  return (dt) => {
    t += dt;
    for (const b of bits) {
      if (t < b.delay) continue;
      b.m.visible = true;
      b.v.y -= 14 * dt;
      b.m.position.addScaledVector(b.v, dt);
      if (b.m.position.y < 0.05) { b.m.position.y = 0.05; b.v.set(0, 0, 0); }
      b.m.rotation.x += dt * 8;
    }
    if (t > 2.2) { scene.remove(grp); geo.dispose(); mats.forEach((m) => m.dispose()); return false; }
    return true;
  };
}

export function createNian(scene, { world, city, player, clock, save, give, say, onChange }) {
  const nian = makeNian();
  nian.visible = false;
  scene.add(nian);
  const bursts = [];
  let target = null; // where it's trotting to
  let flee = 0; // seconds left running off (after a firecracker)
  let leaving = 0; // the fifth firecracker: running off for good
  let hop = 0;
  let walkT = 0;
  let idle = 0;

  const yearNow = () => festYear(clock.day, 'cny');
  const key = () => `${NIAN_ID}@${yearNow()}`;
  const N = () => {
    const y = yearNow();
    if (!save.data.nian || save.data.nian.year !== y) save.data.nian = { year: y, hits: 0 };
    return save.data.nian;
  };
  const done = () => (save.data.events?.claimed || []).includes(key());
  const season = () => decoFor(clock.day) === 'cny';
  const active = () => season() && !done();

  // a point on a road `min`–`max` away from (x, z), roughly in direction `dir` if given
  function roadPoint(x, z, min, max, dir = null) {
    for (let i = 0; i < 40; i++) {
      const a = dir == null ? Math.random() * Math.PI * 2 : dir + (Math.random() - 0.5) * 1.4;
      const d = min + Math.random() * (max - min);
      const px = x + Math.sin(a) * d;
      const pz = z + Math.cos(a) * d;
      if (city.roadAt(px, pz, 0) && !city.inWater?.(px, pz)) return new THREE.Vector3(px, 0, pz);
    }
    return null;
  }
  // where 小咪 last was outdoors: indoors (home, a shop, the office) the 年獸 waits out there, so
  // the map can show it (James 2026-12-06: 「現在一月上旬了啊」, it never showed while indoors)
  let lastOut = null;
  function spawn(quiet = false) {
    const from = lastOut || city.home;
    let p = null;
    for (const [a, b] of [[16, 34], [30, 70], [60, 140]]) if ((p = roadPoint(from.x, from.z, a, b))) break;
    if (!p) return;
    nian.position.copy(p);
    nian.visible = true;
    target = null;
    flee = 0;
    if (!quiet) say('（遠遠的有一團紅紅毛毛的東西……是年獸！）');
  }

  const item = {
    name: 'nian', y: 0, r: 7,
    get x() { return nian.position.x; },
    get z() { return nian.position.z; },
    get label() { return `🧨 放鞭炮趕年獸（${N().hits}/${NIAN_HITS}）`; },
    enabled: () => nian.visible && !leaving && flee <= 0.3 && active(),
    run: () => {
      const n = N();
      if (n.hits >= NIAN_HITS || done()) return;
      n.hits++;
      save.update({ nian: n });
      bursts.push(makeBurst(scene, nian.position.clone().lerp(player.pos, 0.35)));
      play('firecracker');
      hop = 0.6;
      const away = Math.atan2(nian.position.x - player.pos.x, nian.position.z - player.pos.z);
      if (n.hits >= NIAN_HITS) {
        leaving = 3;
        target = roadPoint(nian.position.x, nian.position.z, 40, 70, away) || nian.position.clone().add(new THREE.Vector3(Math.sin(away) * 50, 0, Math.cos(away) * 50));
        const ev = save.data.events || (save.data.events = { seen: [], claimed: [] });
        ev.claimed.push(key());
        save.update({ events: ev });
        give({ kind: 'fish', n: NIAN_PRIZE });
        save.flush?.();
        setTimeout(() => say(`年獸被嚇跑了！新年快樂～獲得 ${NIAN_PRIZE} 條小魚乾 🧧`), 900);
      } else {
        flee = 2.2;
        target = roadPoint(nian.position.x, nian.position.z, 9, 16, away);
        say(['砰砰砰！年獸嚇得跳起來！', '劈哩啪啦——年獸躲遠了一點。', '年獸摀著耳朵跑走，又偷偷回頭看。', '再一下下就能把牠趕跑了！'][Math.min(3, n.hits - 1)]);
      }
      onChange?.();
    },
  };
  world.interactables.push(item);

  let check = 0;
  function update(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) if (!bursts[i](dt)) bursts.splice(i, 1);
    const outdoors = !world.isIndoors(player.pos);
    if (leaving > 0) {
      leaving -= dt;
      step(dt, 16);
      if (leaving <= 0) { nian.visible = false; target = null; }
      animate(dt, 16);
      return;
    }
    check -= dt;
    if (check <= 0) {
      check = 1;
      if (outdoors) lastOut = { x: player.pos.x, z: player.pos.z };
      if (!active()) nian.visible = false;
      else if (!outdoors) { if (!nian.visible) spawn(true); }
      else if (!nian.visible || nian.position.distanceTo(player.pos) > 140) spawn();
    }
    if (!nian.visible) return;
    if (flee > 0) { flee -= dt; step(dt, 11); animate(dt, 11); return; }
    // wandering: trot to a nearby road point, stop a while, pick another; keeps its distance
    if (!target || nian.position.distanceTo(target) < 0.8) {
      idle -= dt;
      if (idle <= 0) { target = roadPoint(nian.position.x, nian.position.z, 5, 12); idle = 1.5 + Math.random() * 2.5; }
      animate(dt, 0);
      // looks at 小咪 while standing about
      const a = Math.atan2(player.pos.x - nian.position.x, player.pos.z - nian.position.z);
      nian.rotation.y += Math.atan2(Math.sin(a - nian.rotation.y), Math.cos(a - nian.rotation.y)) * Math.min(1, dt * 3);
      return;
    }
    step(dt, 3.2);
    animate(dt, 3.2);
  }
  function step(dt, speed) {
    if (!target) return;
    const dx = target.x - nian.position.x;
    const dz = target.z - nian.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.2) return;
    const s = Math.min(d, speed * dt);
    nian.position.x += (dx / d) * s;
    nian.position.z += (dz / d) * s;
    const a = Math.atan2(dx, dz);
    nian.rotation.y += Math.atan2(Math.sin(a - nian.rotation.y), Math.cos(a - nian.rotation.y)) * Math.min(1, dt * 8);
  }
  function animate(dt, speed) {
    const u = nian.userData;
    walkT += dt * (speed ? 4 + speed * 0.8 : 1.5);
    u.legs.forEach((l, i) => { l.rotation.x = speed ? Math.sin(walkT + (i % 2 ? Math.PI : 0)) * 0.6 : 0; });
    u.head.rotation.z = Math.sin(walkT * 0.5) * (speed ? 0.08 : 0.04);
    if (hop > 0) hop = Math.max(0, hop - dt);
    nian.position.y = hop > 0 ? Math.sin((1 - hop / 0.6) * Math.PI) * 1.6 : speed ? Math.abs(Math.sin(walkT)) * 0.15 : 0;
  }
  return { update, active, done, get hits() { return N().hits; }, object: nian, spawn };
}
