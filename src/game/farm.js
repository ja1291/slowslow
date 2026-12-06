import { offerErrand } from './errand.js';
import { freeFurniture } from './audit.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { CROPS, seedName, FERTILIZER } from './furniture.js';

// The 三合院's vegetable garden (James 2026-12-04): three plots by the house. Plant a seed, water
// it every game day it grows (unwatered days don't count, like Stardew Valley), 肥料 makes it a
// day quicker and gives one more; vegetables take 1–3 game days and sell at the 蔬果行, flowers
// come up as a potted plant for the house. Seeds and 肥料 are bought at the 植栽店 / 蔬果行, or
// picked up free in the parks (new packets at 06:00 and 15:00 every game day).

const YIELD = { veg: 3, flower: 1 };

// More ground (James 2026-12-04): the 三合院 garden can be made twice as big (three more plots
// to the right, behind a longer bamboo fence), and every house the cat owns can have a small
// garden of its own (two plots, one each side of the house). Each plot in the save says where it
// is: { site: 'home', k } or { site: 'house2', k }; the first three (no site) are the 三合院's.
export const EXPAND = {
  home: { fish: 80, mats: { wood: 12, cement: 6 }, label: '擴建菜圃（再 3 塊）' },
  house: { fish: 50, mats: { wood: 8, cement: 4 }, label: '在這裡開菜圃（2 塊）' },
};
const MAT_NAME = { wood: '木板', brick: '磚塊', cement: '水泥', glass: '玻璃', paint: '油漆' };

export function createFarm(scene, { world, city, save, clock, game, player, dom, interactables = null }) {
  if (!save.data.farm) save.update({ farm: { plots: [0, 1, 2].map(() => ({ crop: null, grown: 0, watered: -1, fert: false })), tick: clock.day, park: { day: 0, got: [] } } });
  const F = () => save.data.farm;
  const homeFrame = world.homeFrame;
  const basePlots = world.farm?.plots || [];
  const angleHome = basePlots[0]?.angle || 0;
  // where a plot is, from what the save says about it
  function lotFrame(id) {
    const l = (city.lots || []).find((q) => q.purpose === id);
    if (!l) return null;
    const rot = Math.atan2(-l.nx, -l.nz);
    const W = (x, z) => [l.x + x * Math.cos(rot) + z * Math.sin(rot), l.z - x * Math.sin(rot) + z * Math.cos(rot)];
    return { l, rot, W };
  }
  // the 擴建菜圃 behind the grocery: plot centres, and its fence (x 27.5..41.5, z 6.5..21)
  const HOME_EXT = { x: 34.5, zs: [9, 13.5, 18] };
  function geomOf(st, i) {
    const site = st.site || 'home';
    const k = st.k ?? i;
    if (site === 'home') {
      if (k < 3) return basePlots[k];
      // (James 2026-12-05: the first version sat on top of the 巷口居家雜貨 next door, which covers
      // x 29..43 up to z 5. The extension now sits behind the shop: x 27.5..41.5, z 6.5..21)
      const [x, z] = homeFrame.at(HOME_EXT.x, homeFrame.front + HOME_EXT.zs[k - 3]);
      return { x, z, w: 9, d: 3.6, angle: angleHome };
    }
    const fr = lotFrame(site);
    if (!fr) return null;
    // the side yards of a 26 x 22 lot: 4 wide beside the 18-wide house, plots run front to back
    const [x, z] = fr.W(k === 0 ? -11 : 11, -2.5);
    return { x, z, w: 9, d: 3.2, angle: fr.rot };
  }
  const plots = F().plots.map((st, i) => geomOf(st, i));
  const root = new THREE.Group();
  scene.add(root);
  const soil = toon('#6b4a33');
  const wet = toon('#4a3222');
  const bamboo = toon('#c9b26a');
  function fence(points) {
    // a bamboo fence along a list of [x, z] world points
    for (let n = 0; n < points.length - 1; n++) {
      const [x0, z0] = points[n];
      const [x1, z1] = points[n + 1];
      const L = Math.hypot(x1 - x0, z1 - z0);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, L), bamboo);
      rail.position.set((x0 + x1) / 2, 1.0, (z0 + z1) / 2);
      rail.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      root.add(rail);
      for (let t = 0; t <= L; t += 1.4) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 6), bamboo);
        post.position.set(x0 + ((x1 - x0) * t) / L, 0.7, z0 + ((z1 - z0) * t) / L);
        post.castShadow = true;
        root.add(post);
      }
    }
  }
  function fencesFor(site) {
    if (site === 'home') {
      const A = (x, z) => homeFrame.at(x, homeFrame.front + z);
      // behind the grocery (James 2026-12-05): the old fence's right side (x 27.5) stays as a divider; the new
      // bit runs out to x 41.5 and back to z 21, open at its front-right corner to walk in from beside the shop
      fence([A(37.5, 6.5), A(27.5, 6.5)]);
      fence([A(41.5, 10), A(41.5, 21), A(27.5, 21), A(27.5, 16)]);
      // James 2026-12-06 三合院擴建: once the house is enlarged the base 菜圃 stands behind this one, so
      // its old fence is no longer the divider on x 27.5: close that side, with a gate (z 10..12.5)
      // onto the passage beside the house
      if ((homeFrame.dims?.tier || 0) >= 1) { fence([A(27.5, 6.5), A(27.5, 10)]); fence([A(27.5, 12.5), A(27.5, 16)]); }
      return;
    }
    const fr = lotFrame(site);
    if (!fr) return;
    for (const sx of [-1, 1]) fence([fr.W(sx * 9.3, -7.5), fr.W(sx * 12.8, -7.5), fr.W(sx * 12.8, 2.5), fr.W(sx * 9.3, 2.5)]);
  }
  const G0 = F().sites || {};
  for (const site of Object.keys(G0)) fencesFor(site);
  const groups = plots.map((p) => makeGroup(p));
  function makeGroup(p) {
    if (!p) return null;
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
  }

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
      if (!G || !plots[i]) return;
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
    if (!(p.site && p.site !== 'home') && !sites().home) html += `<p class="muted small">菜圃不夠用？${EXPAND.home.label}：${costLine('home')}</p><button class="chip" data-a="expand">${EXPAND.home.label}</button>`;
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
    if (a === 'expand') { close(); expandHome.run(); return; }
    if (a === 'plant') {
      useItem(seedName(k));
      Object.assign(p, { crop: k, last: k, grown: 0, watered: -1, fert: false, fertUsed: false });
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
  function harvest(i, quiet = false) {
    const p = F().plots[i];
    const c = CROPS[p.crop];
    const n = YIELD[c.kind] + (p.fert ? 1 : 0);
    if (c.kind === 'flower') {
      save.data.storage[c.pot] = (save.data.storage[c.pot] || 0) + n;
      freeFurniture(c.pot, n);
      save.update({ storage: save.data.storage });
      if (!quiet) game.say(`收成 ${n} 盆${c.name}！放進倉庫了，回家可以擺出來。`);
    } else {
      save.addItem(c.name, n);
      if (!quiet) game.say(`收成 ${n} 份${c.name}！可以拿去阿嬤蔬果行賣。`);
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
  const plotItem = (P, i) => ({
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
  });
  const items = plots.map((P, i) => (P ? plotItem(P, i) : null)).filter(Boolean);

  // ---- more ground ----
  const sites = () => (F().sites ||= {});
  function pay(kind) {
    const c = EXPAND[kind];
    const m = save.data.mats || {};
    const lack = Object.entries(c.mats).filter(([k, n]) => (m[k] || 0) < n).map(([k, n]) => `${MAT_NAME[k]} ${n - (m[k] || 0)}`);
    if (save.data.fish < c.fish) lack.unshift(`小魚乾 ${c.fish - save.data.fish}`);
    if (lack.length) {
      // 跑跑腿 (James 2026-12-05): short only of materials → offer to fetch them
      if (save.data.fish >= c.fish && offerErrand(c.mats)) return false;
      game.say(`還差：${lack.join('、')}。材料在巷口五金行買。`);
      return false;
    }
    for (const [k, n] of Object.entries(c.mats)) m[k] -= n;
    save.addFish(-c.fish);
    save.update({ mats: m });
    return true;
  }
  function addPlots(site, ks) {
    for (const k of ks) {
      const st = { site, k, crop: null, grown: 0, watered: -1, fert: false };
      F().plots.push(st);
      const i = F().plots.length - 1;
      const P = geomOf(st, i);
      plots.push(P);
      groups.push(makeGroup(P));
      const it = plotItem(P, i);
      items.push(it);
      interactables?.push(it);
    }
    sites()[site] = true;
    fencesFor(site);
    save.update({ farm: F() });
    save.flush();
    draw();
  }
  const costLine = (kind) => `小魚乾 ${EXPAND[kind].fish}、${Object.entries(EXPAND[kind].mats).map(([k, n]) => `${MAT_NAME[k]} ${n}`).join('、')}`;
  const [hx, hz] = homeFrame ? homeFrame.at(HOME_EXT.x, homeFrame.front + 13.5) : [0, 0];
  const expandHome = {
    name: 'farmExpand', x: hx, z: hz, y: 0, r: 0,
    test: (p) => !sites().home && Math.hypot(p.x - hx, p.z - hz) < 7.5 && p.y < 1.5,
    get label() { return `${EXPAND.home.label}・${costLine('home')}`; },
    run: () => { if (pay('home')) { addPlots('home', [3, 4, 5]); game.say('菜圃擴建好了！多了 3 塊地，竹籬笆也圍好了。'); } },
  };
  items.push(expandHome);
  // owned houses and land: a garden each side of the house
  for (const l of (city.lots || []).filter((q) => /^(house|land)\d$/.test(q.purpose))) {
    const fr = lotFrame(l.purpose);
    const spots = [fr.W(-11, -2.5), fr.W(11, -2.5)];
    items.push({
      name: 'farmNew', x: spots[0][0], z: spots[0][1], y: 0, r: 0,
      test: (p) => !!save.data.realty?.owned?.[l.purpose] && !sites()[l.purpose] && p.y < 1.5 && spots.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 5),
      get label() { return `${EXPAND.house.label}・${costLine('house')}`; },
      run: () => { if (pay('house')) { addPlots(l.purpose, [0, 1]); game.say('房子兩邊各開了一塊菜圃，可以種東西了。'); } },
    });
  }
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
    const keys = Object.keys(CROPS).filter((k) => !CROPS[k].rare); // 士林花市 only (James 2026-12-05)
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

  // ---- 管家 (James 2026-12-06, keeper.js): the whole garden in one go, every morning ----
  // Ripe crops are picked into the bag (or the storeroom, for flowers), never sold. Every empty plot
  // is planted with a seed picked completely at random (James 2026-12-06 「沒有規則 完全隨機 這樣長期比較
  // 均衡」): one of the kinds in the bag when there are any, else any kind the shops sell. Seeds and 肥料
  // come out of the bag first; when there are none, `buy(price)` pays the shop price from 小咪's
  // 小魚乾 (it says no when she can't). Then 肥料 on whatever has none yet, and water for all.
  function keeper({ buy }) {
    tick();
    const r = { got: {}, planted: 0, fert: 0, watered: 0, spent: 0, short: 0 };
    const bag = () => save.data.bag || (save.data.bag = {});
    const take = (name, price) => {
      if ((bag()[name] || 0) > 0) { useItem(name); return true; }
      if (buy(price)) { r.spent += price; return true; }
      r.short += 1;
      return false;
    };
    F().plots.forEach((p, i) => {
      if (p.crop && p.grown >= CROPS[p.crop].days) {
        const c = CROPS[p.crop];
        const n = YIELD[c.kind] + (p.fert ? 1 : 0);
        r.got[c.name] = (r.got[c.name] || 0) + n;
        p.last = p.crop;
        harvest(i, true);
      }
      if (!p.crop) {
        const inBag = Object.keys(CROPS).filter((q) => (bag()[seedName(q)] || 0) > 0);
        // (花市-only seeds are never bought; with too few 小魚乾 for the one drawn, another is drawn)
        const pool = inBag.length ? inBag : Object.keys(CROPS).filter((q) => !CROPS[q].rare && (save.data.fish || 0) >= CROPS[q].seed);
        const k = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
        if (!k) r.short += 1;
        if (k && take(seedName(k), CROPS[k].seed)) {
          Object.assign(p, { crop: k, last: k, grown: 0, watered: -1, fert: false, fertUsed: false });
          r.planted += 1;
        }
      }
      if (!p.crop || p.grown >= CROPS[p.crop].days) return;
      if (!p.fert && take(FERTILIZER.name, FERTILIZER.price)) { p.fert = true; r.fert += 1; }
      if (p.watered !== clock.day) { p.watered = clock.day; r.watered += 1; }
    });
    save.update({ farm: F() });
    draw();
    return r;
  }

  return {
    items, update, harvest, water, keeper,
    plotCount: () => F().plots.length,
    plotSpots: () => plots.filter(Boolean).map((p) => ({ x: p.x, z: p.z })), // (where the 管家 walks to)
    livePackets: () => live, // seed / 肥料 packets lying in the parks now (collect.js)
    get state() { return F(); },
    // parks with a packet lying in them today (for the map)
    packetParks: () => live.filter((l, k) => live.findIndex((m) => m.i === l.i) === k).map((l) => ({ name: `${parks[l.i].name || '公園'} 🌱`, x: l.x, z: l.z, kind: 'park' })),
    debug: { tick, draw, act, parks: () => parks.length, live: () => live, areas: () => parks.map((p) => Math.round(area(p.poly))), lay },
  };
}
