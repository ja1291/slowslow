import * as THREE from 'three';
import { toon } from '../parts.js';
import { CROPS, seedName, FERTILIZER } from './furniture.js';

// The 三合院's vegetable garden (James 2026-12-04): three plots by the house. Plant a seed, water
// it every game day it grows (unwatered days don't count, like Stardew Valley), 肥料 makes it a
// day quicker and gives one more; vegetables take 1–3 game days and sell at the 蔬果行, flowers
// come up as a potted plant for the house. Seeds and 肥料 are bought at the 植栽店 / 蔬果行, or
// picked up free in the parks (new packets at 06:00 and 15:00 every game day).

const YIELD = { veg: 3, flower: 1 };

export function createFarm(scene, { world, city, save, clock, game, player, dom }) {
  if (!save.data.farm) save.update({ farm: { plots: [0, 1, 2].map(() => ({ crop: null, grown: 0, watered: -1, fert: false })), tick: clock.day, park: { day: 0, got: [] } } });
  const F = () => save.data.farm;
  const plots = world.farm?.plots || [];
  const root = new THREE.Group();
  scene.add(root);
  const soil = toon('#6b4a33');
  const wet = toon('#4a3222');
  const groups = plots.map((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.angle;
    root.add(g);
    // (the plot's long side runs along the street: local x across, local z along)
    const bed = new THREE.Mesh(new THREE.BoxGeometry(p.d, 0.35, p.w), soil);
    bed.position.y = 0.17;
    bed.receiveShadow = true;
    g.add(bed);
    for (const x of [-0.9, 0, 0.9]) {
      const row = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, p.w - 0.6), toon('#7d5a40'));
      row.position.set(x, 0.38, 0);
      g.add(row);
    }
    const plants = new THREE.Group();
    g.add(plants);
    return { g, bed, plants, key: null };
  });

  // ---- what grows looks like (stage 0 seeded, 1 sprouting, 2 growing, 3 ready) ----
  function plantMesh(key, stage) {
    const c = CROPS[key];
    const m = new THREE.Group();
    const leaf = toon(c.kind === 'flower' ? '#4f8a3a' : '#5f9e4b');
    const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; m.add(o); return o; };
    if (stage === 0) { add(new THREE.SphereGeometry(0.08, 6, 4), toon('#3e2a1c'), 0, 0.42, 0); return m; }
    if (stage === 1) { for (const a of [0.5, -0.5]) add(new THREE.SphereGeometry(0.12, 6, 4), leaf, a * 0.15, 0.5, 0).scale.set(1, 0.4, 1.6); return m; }
    const s = stage === 2 ? 0.6 : 1;
    if (c.kind === 'flower') {
      add(new THREE.CylinderGeometry(0.04, 0.04, 1.2 * s + (key === 'sunflower' ? 0.8 * s : 0), 6), leaf, 0, 0.4 + (0.6 * s + (key === 'sunflower' ? 0.4 * s : 0)), 0);
      for (const a of [0, 2.1, 4.2]) add(new THREE.SphereGeometry(0.16 * s, 6, 4), leaf, Math.cos(a) * 0.15, 0.7, Math.sin(a) * 0.15).scale.set(1, 0.4, 1.6);
      if (stage === 3) {
        const top = 0.4 + 1.2 + (key === 'sunflower' ? 0.8 : 0);
        if (key === 'sunflower') { const f = add(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14), toon(c.color), 0, top, 0); f.rotation.x = 1.2; const d = add(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10), toon('#6b4423'), 0, top, 0.03); d.rotation.x = 1.2; } else for (let i = 0; i < (key === 'rose' ? 3 : 5); i++) add(new THREE.SphereGeometry(key === 'rose' ? 0.16 : 0.12, 8, 6), toon(c.color), Math.cos(i * 2) * 0.15, top - (i % 2) * 0.1, Math.sin(i * 2) * 0.15);
      }
      return m;
    }
    // vegetables
    if (key === 'cabbage' || key === 'bokchoy') {
      const r = (key === 'cabbage' ? 0.42 : 0.28) * s;
      add(new THREE.SphereGeometry(r, 10, 8), toon(c.color), 0, 0.4 + r * 0.8, 0).scale.set(1, key === 'bokchoy' ? 1.6 : 0.9, 1);
      if (stage === 3 && key === 'cabbage') add(new THREE.SphereGeometry(r * 0.7, 10, 8), toon('#e4f0c6'), 0, 0.4 + r, 0);
      return m;
    }
    if (key === 'scallion') { for (const a of [-0.08, 0, 0.08]) add(new THREE.CylinderGeometry(0.04, 0.05, 1.1 * s, 6), toon(c.color), a, 0.4 + 0.55 * s, a); return m; }
    if (key === 'sweetpotato') { for (const a of [0, 1.6, 3.2, 4.8]) add(new THREE.SphereGeometry(0.2 * s, 6, 4), leaf, Math.cos(a) * 0.22, 0.55, Math.sin(a) * 0.22).scale.set(1.3, 0.4, 1); if (stage === 3) add(new THREE.SphereGeometry(0.16, 8, 6), toon(c.color), 0.2, 0.42, 0).scale.set(1.6, 0.8, 0.9); return m; }
    if (key === 'corn') {
      add(new THREE.CylinderGeometry(0.05, 0.06, 1.8 * s, 6), leaf, 0, 0.4 + 0.9 * s, 0);
      for (const a of [0, 2.1, 4.2]) { const l = add(new THREE.BoxGeometry(0.06, 0.7 * s, 0.16), leaf, Math.cos(a) * 0.15, 0.4 + 0.8 * s, Math.sin(a) * 0.15); l.rotation.z = 0.5 * Math.cos(a); l.rotation.x = 0.5 * Math.sin(a); }
      if (stage === 3) add(new THREE.CylinderGeometry(0.09, 0.07, 0.38, 8), toon(c.color), 0.12, 1.35, 0).rotation.z = -0.3;
      return m;
    }
    if (key === 'pumpkin' || key === 'watermelon') {
      for (const a of [0, 1.3, 2.6, 3.9, 5.2]) add(new THREE.SphereGeometry(0.2 * s, 6, 4), leaf, Math.cos(a) * 0.4, 0.46, Math.sin(a) * 0.4).scale.set(1.4, 0.35, 1);
      if (stage >= 2) {
        const r = (key === 'pumpkin' ? 0.32 : 0.36) * s;
        const f = add(new THREE.SphereGeometry(r, 12, 8), toon(c.color), 0.1, 0.4 + r * 0.75, 0.05);
        f.scale.set(key === 'watermelon' ? 1.35 : 1.1, key === 'pumpkin' ? 0.75 : 0.9, 1);
      }
      return m;
    }
    if (key === 'basil') { for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.13 * s + 0.04, 6, 4), toon(c.color), Math.cos(i) * 0.15, 0.5 + (i % 3) * 0.12 * s, Math.sin(i) * 0.15).scale.set(1, 0.6, 1.3); return m; }
    // tomato / strawberry / eggplant / chili / cucumber: a bushy plant with its fruit when ready
    add(new THREE.SphereGeometry(0.35 * s, 8, 6), leaf, 0, 0.4 + 0.4 * s, 0).scale.set(1, key === 'tomato' ? 1.4 : 0.6, 1);
    if (key === 'tomato') add(new THREE.CylinderGeometry(0.03, 0.03, 1.6 * s, 4), toon('#b48c62'), 0.2, 0.4 + 0.8 * s, 0);
    if (stage === 3) {
      const long = key === 'eggplant' || key === 'chili' || key === 'cucumber';
      for (let i = 0; i < 4; i++) {
        const f = add(new THREE.SphereGeometry(key === 'tomato' ? 0.13 : long ? 0.07 : 0.09, 8, 6), toon(c.color), Math.cos(i * 1.6) * 0.3, key === 'tomato' ? 0.8 + (i % 2) * 0.3 : long ? 0.62 : 0.48, Math.sin(i * 1.6) * 0.3);
        if (long) f.scale.set(1, key === 'chili' ? 2.4 : 3.2, 1);
      }
    }
    return m;
  }
  function stageOf(p) {
    if (!p.crop) return -1;
    const d = CROPS[p.crop].days;
    if (p.grown >= d) return 3;
    if (p.grown === 0) return p.watered === clock.day ? 1 : 0;
    return p.grown / d < 0.5 ? 1 : 2;
  }
  function draw() {
    F().plots.forEach((p, i) => {
      const G = groups[i];
      if (!G) return;
      G.bed.material = p.crop && p.watered === clock.day ? wet : soil;
      const key = `${p.crop}:${stageOf(p)}`;
      if (G.key === key) return;
      G.key = key;
      for (const c of [...G.plants.children]) { G.plants.remove(c); c.traverse((o) => o.geometry?.dispose()); }
      if (!p.crop) return;
      const st = stageOf(p);
      const P = plots[i];
      for (const x of [-0.9, 0, 0.9]) for (let z = -P.w / 2 + 1.1; z < P.w / 2 - 0.5; z += 1.6) {
        const m = plantMesh(p.crop, st);
        m.position.set(x, 0, z);
        m.rotation.y = (x * 3 + z) % 6;
        G.plants.add(m);
      }
    });
  }

  // ---- the days: each new game day, every watered plot grows one day ----
  function tick() {
    const f = F();
    while (f.tick < clock.day) {
      for (const p of f.plots) {
        if (!p.crop || p.grown >= CROPS[p.crop].days) continue;
        if (p.watered === f.tick) p.grown += 1 + (p.fert && !p.fertUsed ? 1 : 0);
        if (p.fert && p.watered === f.tick) p.fertUsed = true;
      }
      f.tick++;
    }
    save.update({ farm: f });
  }
  tick();
  draw();

  // ---- the panel: plant / water / fertilise / clear ----
  const panel = dom.panel;
  let open = -1;
  function close() { panel.classList.remove('show'); open = -1; }
  function show(i) {
    open = i;
    const p = F().plots[i];
    const bag = save.data.bag || {};
    let html = '';
    if (!p.crop) {
      const seeds = Object.keys(CROPS).filter((k) => (bag[seedName(k)] || 0) > 0);
      html = `<p>第 ${i + 1} 塊菜圃，空著。要種什麼？</p>`;
      html += seeds.length ? seeds.map((k) => `<button class="chip" data-a="plant" data-k="${k}">${CROPS[k].name}（${CROPS[k].days} 天・種子 ${bag[seedName(k)]}）</button>`).join('') : '<p class="muted">背包沒有種子。花花植栽店、阿嬤蔬果行有賣，公園有時撿得到。</p>';
    } else {
      const c = CROPS[p.crop];
      const left = Math.max(0, c.days - p.grown);
      html = `<p>${c.name}：${left ? `還要 ${left} 天（每天澆水才會長）` : '可以收成了！'}${p.fert ? '・有施肥' : ''}</p>`;
      if (left && p.watered !== clock.day) html += '<button class="chip buy" data-a="water">澆水</button>';
      else if (left) html += '<p class="muted">今天澆過水了。</p>';
      if (left && !p.fert) html += `<button class="chip" data-a="fert" ${(bag[FERTILIZER.name] || 0) > 0 ? '' : 'disabled'}>施肥（肥料 ${bag[FERTILIZER.name] || 0}）</button>`;
      html += '<button class="chip" data-a="clear">拔掉</button>';
    }
    html += '<button class="chip" data-a="close">關閉</button>';
    panel.innerHTML = html;
    panel.classList.add('show');
    panel.querySelectorAll('button').forEach((b) => { b.onclick = () => act(i, b.dataset.a, b.dataset.k); });
  }
  function useItem(name) {
    const bag = save.data.bag;
    bag[name] -= 1;
    if (bag[name] <= 0) delete bag[name];
    save.update({ bag });
  }
  function act(i, a, k) {
    const p = F().plots[i];
    if (a === 'close') { close(); return; }
    if (a === 'plant') {
      useItem(seedName(k));
      Object.assign(p, { crop: k, grown: 0, watered: -1, fert: false, fertUsed: false });
      game.say(`種下${CROPS[k].name}。記得每天澆水。`);
      save.update({ farm: F() });
      draw();
      show(i);
      return;
    }
    if (a === 'water') { water(i); show(i); return; }
    if (a === 'fert') {
      useItem(FERTILIZER.name);
      p.fert = true;
      game.say('撒了肥料，明天會長得特別快。');
    }
    if (a === 'clear') {
      Object.assign(p, { crop: null, grown: 0, watered: -1, fert: false });
      game.say('拔掉了。');
    }
    save.update({ farm: F() });
    draw();
    if (a === 'clear') close(); else show(i);
  }
  function water(i) {
    const p = F().plots[i];
    p.watered = clock.day;
    save.update({ farm: F() });
    draw();
    player.setMood?.('smile', 1.5);
    game.say(['澆水～咕嚕咕嚕。', '土變深色了，喝飽了。', `${CROPS[p.crop].name}，快快長大。`][Math.floor(Math.random() * 3)]);
  }
  function harvest(i) {
    const p = F().plots[i];
    const c = CROPS[p.crop];
    const n = YIELD[c.kind] + (p.fert ? 1 : 0);
    if (c.kind === 'flower') {
      save.data.storage[c.pot] = (save.data.storage[c.pot] || 0) + n;
      save.update({ storage: save.data.storage });
      game.say(`收成 ${n} 盆${c.name}！放進倉庫了，回家可以擺出來。`);
    } else {
      save.addItem(c.name, n);
      game.say(`收成 ${n} 份${c.name}！可以拿去阿嬤蔬果行賣。`);
    }
    Object.assign(p, { crop: null, grown: 0, watered: -1, fert: false });
    save.update({ farm: F() });
    save.flush();
    draw();
  }

  // ---- standing by a plot ----
  const near = (p, P) => {
    const dx = p.x - P.x;
    const dz = p.z - P.z;
    // plot frame: local z along the street (w), local x away from it (d)
    const along = dx * Math.sin(P.angle) + dz * Math.cos(P.angle);
    const across = dx * Math.cos(P.angle) - dz * Math.sin(P.angle);
    return Math.abs(along) < P.w / 2 + 1.4 && Math.abs(across) < P.d / 2 + 1.4 && p.y < 1.5;
  };
  const items = plots.map((P, i) => ({
    name: 'plot', x: P.x, z: P.z, y: 0, r: 0,
    test: (p) => near(p, P),
    get label() {
      const p = F().plots[i];
      if (!p.crop) return `第 ${i + 1} 塊菜圃：種東西`;
      if (stageOf(p) === 3) return `收成${CROPS[p.crop].name}`;
      if (p.watered !== clock.day) return `幫${CROPS[p.crop].name}澆水`;
      return `看看${CROPS[p.crop].name}`;
    },
    run: () => {
      const p = F().plots[i];
      if (p.crop && stageOf(p) === 3) { harvest(i); return; }
      if (p.crop && p.watered !== clock.day) { water(i); return; }
      show(i);
    },
  }));
  dom.close?.addEventListener?.('click', close);

  // ---- free seed packets in the parks, a fresh lot every game day ----
  const parks = (city.parkPolys || []).map((poly, n) => {
    let x = 0;
    let z = 0;
    for (const [a, b] of poly) { x += a; z += b; }
    return { poly, x: x / poly.length, z: z / poly.length, name: city.parkNames?.[n] || '' };
  }).filter((p) => !city.roadAt(p.x, p.z, 1) && !city.inWater(p.x, p.z));
  const packGeo = new THREE.BoxGeometry(0.7, 0.12, 0.9);
  const packMat = toon('#e9d27a');
  // (James 2026-12-04: more often, more kinds) a new lot twice a game day, at 06:00 and 15:00;
  // about three parks in four get a packet and the bigger ones sometimes a second
  const PER = 2;
  const packs = new THREE.InstancedMesh(packGeo, packMat, Math.max(1, parks.length * PER));
  packs.castShadow = true;
  scene.add(packs);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c8f0a0', transparent: true, opacity: 0.8 }));
  ring.visible = false;
  scene.add(ring);
  const m4 = new THREE.Matrix4();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  let packSlot = -1;
  let live = [];
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const slotNow = () => clock.day * 2 + (clock.hour >= 15 ? 1 : 0) - (clock.hour < 6 ? 1 : 0);
  const area = (poly) => { let a = 0; for (let k = 0; k < poly.length; k++) { const [x1, z1] = poly[k]; const [x2, z2] = poly[(k + 1) % poly.length]; a += x1 * z2 - x2 * z1; } return Math.abs(a / 2); };
  const big = parks.map((p) => area(p.poly) > 3000);
  function lay() {
    const slot = slotNow();
    packSlot = slot;
    const f = F();
    if (f.park.slot !== slot) f.park = { slot, day: clock.day, got: [] };
    live = [];
    const keys = Object.keys(CROPS);
    parks.forEach((p, i) => {
      for (let n = 0; n < PER; n++) {
        const id = i * PER + n;
        const chance = n === 0 ? 0.75 : big[i] ? 0.35 : 0;
        const on = hash(slot, id) < chance && !f.park.got.includes(id);
        if (!on) { packs.setMatrixAt(id, zero); continue; }
        const r = hash(id, slot * 7);
        const k = r < 0.12 ? 'fert' : keys[Math.floor(hash(slot + 3, id) * keys.length)];
        const n2 = hash(id, slot + 11) < 0.2 ? 2 : 1; // now and then a packet with two
        const L = { i, id, x: p.x + (hash(id, 5 + slot) - 0.5) * 8, z: p.z + (hash(id, 9 + slot) - 0.5) * 8, k, n: n2 };
        live.push(L);
        m4.makeTranslation(L.x, 0.1, L.z);
        packs.setMatrixAt(id, m4);
      }
    });
    packs.instanceMatrix.needsUpdate = true;
  }
  let t = 0;
  function update(dt) {
    t += dt;
    if (F().tick < clock.day) { tick(); draw(); }
    if (packSlot !== slotNow()) lay();
    // nearest packet: glow ring; walk over it to pick it up
    const pos = player.pos;
    let best = null;
    let bd = 60;
    for (const L of live) {
      const d = Math.abs(L.x - pos.x) + Math.abs(L.z - pos.z);
      if (d < bd) { bd = d; best = L; }
    }
    ring.visible = !!best;
    if (best) {
      ring.position.set(best.x, 0.06, best.z);
      ring.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
      if (!player.isDriving?.() && Math.hypot(best.x - pos.x, best.z - pos.z) < 1.8 && pos.y < 1.5) {
        const f = F();
        f.park.got.push(best.id);
        live = live.filter((L) => L !== best);
        packs.setMatrixAt(best.id, zero);
        packs.instanceMatrix.needsUpdate = true;
        const name = best.k === 'fert' ? FERTILIZER.name : seedName(best.k);
        save.addItem(name, best.n);
        save.update({ farm: f });
        game.say(best.n > 1 ? `在公園撿到兩包${name}！今天運氣真好。` : `在公園撿到一包${name}！`);
      }
    }
    // walked off: the plot's panel closes
    if (open >= 0 && plots[open] && !near(player.pos, plots[open])) close();
    // keep the watered look honest across midnight
    if (Math.floor(t) % 5 === 0) draw();
  }

  return {
    items, update, harvest, water,
    get state() { return F(); },
    // parks with a packet lying in them today (for the map)
    packetParks: () => live.filter((l, k) => live.findIndex((m) => m.i === l.i) === k).map((l) => ({ name: `${parks[l.i].name || '公園'} 🌱`, x: l.x, z: l.z, kind: 'park' })),
    debug: { tick, draw, act, parks: () => parks.length, live: () => live, areas: () => parks.map((p) => Math.round(area(p.poly))), lay },
  };
}
