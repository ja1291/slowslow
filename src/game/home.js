import * as THREE from 'three';
import { CATALOG, rotPoint, footprint } from './furniture.js';
import { HOME } from './world.js';

// Decorating the flat: furniture bought with 小魚乾 waits in storage; in 布置 mode the cat picks a
// piece up (it hovers in front of her), walks it to a spot, turns it, and puts it down. Placed
// pieces are solid (the cat can jump onto sofas, shelves, the cat tower) and have their own use
// ("躺沙發", "看魚", ...). Everything is saved.

const H = HOME.x;
const ROOM = { x0: -13.9, x1: 13.9, z0: -9.9, z1: 9.9 };
// built-in things in the flat (local coords): bed, cabinet, paper bag, bowl, the space by the door
const FIXED = [[-13.5, -3.5, -9.7, -0.7], [8, 11, -6.6, -4.4], [3.3, 5.7, 3.1, 4.9], [10.7, 12.3, 5.7, 7.3], [-3, 3, -10, -6.5]];

export function createHome(scene, { city, world, save, player, cat, game }) {
  const placed = []; // { uid, id, x, z, q, on, group, solids, items }
  let uidNext = 1 + Math.max(0, ...(save.data.homeItems || []).map((h) => h.uid || 0));
  let deco = false;
  let carry = null; // { id, q, from (placed record or null), ghost }
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#7fd38a', transparent: true, opacity: 0.5, depthWrite: false });

  function build(id) {
    const g = new THREE.Group();
    CATALOG[id].build(g);
    return g;
  }

  function boxesOf(id, x, z, q) {
    // world-space solid boxes of a piece at local (x, z), rotated q quarter turns
    return CATALOG[id].solids.map(([x0, x1, z0, z1, y0, y1]) => {
      const a = rotPoint(x0, z0, q);
      const b = rotPoint(x1, z1, q);
      return {
        min: new THREE.Vector3(H + x + Math.min(a[0], b[0]), y0, z + Math.min(a[1], b[1])),
        max: new THREE.Vector3(H + x + Math.max(a[0], b[0]), y1, z + Math.max(a[1], b[1])),
        enabled: true, furniture: true,
        // thin shelves up in the air (the cat tower's platforms) are floors only: you can jump
        // up through them from below and land on top
        platform: y1 - y0 <= 0.5 && y0 > 0.5,
      };
    });
  }

  function rectOf(id, x, z, q) {
    const [w, d] = footprint(id, q);
    return [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
  }

  function fits(id, x, z, q, ignore) {
    const [x0, x1, z0, z1] = rectOf(id, x, z, q);
    if (x0 < ROOM.x0 || x1 > ROOM.x1 || z0 < ROOM.z0 || z1 > ROOM.z1) return false;
    if (CATALOG[id].flat) return true; // a rug can go under things
    const hit = (r) => x0 < r[1] && x1 > r[0] && z0 < r[3] && z1 > r[2];
    if (FIXED.some(hit)) return false;
    for (const p of placed) {
      if (p === ignore || CATALOG[p.id].flat) continue;
      if (hit(rectOf(p.id, p.x, p.z, p.q))) return false;
    }
    return true;
  }

  function addInteractions(p) {
    const it = CATALOG[p.id];
    const [x0, x1, z0, z1] = rectOf(p.id, p.x, p.z, p.q);
    const pad = it.use?.near ?? 1.3;
    const rect = [H + x0 - pad, H + x1 + pad, z0 - pad, z1 + pad];
    p.items = [];
    // move (布置 mode only)
    p.items.push({
      name: 'move', label: `移動${it.name}`, x: H + p.x, z: p.z, y: 0, rect,
      enabled: () => deco && !carry,
      run: () => pickUp(p),
    });
    if (it.use) {
      const u = it.use;
      const [ax, az] = u.at ? rotPoint(u.at[0], u.at[1], p.q) : [0, 0];
      p.items.push({
        name: 'use', label: u.label, x: H + p.x, z: p.z, y: u.from ?? 0, rect,
        enabled: () => !deco,
        run: (g) => {
          if (u.toggle) {
            p.on = !p.on;
            p.group.userData.light.intensity = p.on ? 60 : 0;
            g.say(p.on ? '開燈了，暖暖的。' : '關燈。');
            persist();
            return;
          }
          g.rest({ x: H + p.x + ax, y: u.y, z: p.z + az, action: u.action, mood: u.mood, line: u.line, hop: !!u.hop });
        },
      });
    }
    world.interactables.push(...p.items);
  }

  function removeInteractions(p) {
    for (const it of p.items || []) {
      const i = world.interactables.indexOf(it);
      if (i >= 0) world.interactables.splice(i, 1);
    }
    p.items = [];
  }

  function put(rec) {
    const p = { ...rec, group: build(rec.id) };
    p.group.position.set(H + p.x, 0, p.z);
    p.group.rotation.y = (p.q * Math.PI) / 2;
    if (p.group.userData.light) p.group.userData.light.intensity = p.on ? 60 : 0;
    scene.add(p.group);
    p.solids = boxesOf(p.id, p.x, p.z, p.q);
    city.addColliders(p.solids);
    addInteractions(p);
    placed.push(p);
    return p;
  }

  function take(p) {
    scene.remove(p.group);
    for (const s of p.solids) city.solids.remove(s, s.min.x, s.min.z, s.max.x, s.max.z);
    removeInteractions(p);
    placed.splice(placed.indexOf(p), 1);
  }

  function persist() {
    save.update({ homeItems: placed.map(({ uid, id, x, z, q, on }) => ({ uid, id, x, z, q, on: !!on })) });
    save.flush();
  }

  // ---- carrying ----
  function startCarry(id, from) {
    const ghost = build(id);
    ghost.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } if (o.isLight) o.intensity = 0; });
    scene.add(ghost);
    carry = { id, q: from ? from.q : 0, from, ghost, x: 0, z: 0, ok: false };
    hooks.onChange?.();
  }
  function pickUp(p) {
    const rec = { uid: p.uid, id: p.id, x: p.x, z: p.z, q: p.q, on: p.on };
    take(p);
    startCarry(p.id, rec);
    game.say(`把${CATALOG[p.id].name}抬起來了。`);
  }
  function fromStorage(id) {
    if (!(save.data.storage[id] > 0)) return;
    if (carry) stow();
    save.data.storage[id] -= 1;
    if (!save.data.storage[id]) delete save.data.storage[id];
    save.update({ storage: save.data.storage });
    startCarry(id, null);
    game.say(`把${CATALOG[id].name}拿出來了，要放哪裡呢？`);
  }
  function rotate() { if (carry) carry.q = (carry.q + 1) % 4; }
  function drop() {
    if (!carry) return false;
    if (!carry.ok) { game.say('這裡放不下……換個地方。'); return false; }
    const rec = { uid: carry.from?.uid ?? uidNext++, id: carry.id, x: carry.x, z: carry.z, q: carry.q, on: carry.from?.on ?? false };
    scene.remove(carry.ghost);
    carry = null;
    put(rec);
    persist();
    game.say(['放好了。', '嗯，這樣比較好看。', '完美。（自己覺得）'][Math.floor(Math.random() * 3)]);
    hooks.onChange?.();
    return true;
  }
  function stow() {
    // back into storage (a piece that was already placed goes back too)
    if (!carry) return;
    save.data.storage[carry.id] = (save.data.storage[carry.id] || 0) + 1;
    save.update({ storage: save.data.storage });
    scene.remove(carry.ghost);
    game.say(`把${CATALOG[carry.id].name}收起來了。`);
    carry = null;
    persist();
    hooks.onChange?.();
  }

  function update() {
    if (!carry) return;
    const h = cat.object.rotation.y;
    const [w, d] = footprint(carry.id, carry.q);
    const reach = 1.1 + Math.max(w, d) / 2;
    const snap = (v) => Math.round(v * 4) / 4;
    carry.x = snap(player.pos.x - H + Math.sin(h) * reach);
    carry.z = snap(player.pos.z + Math.cos(h) * reach);
    carry.ok = fits(carry.id, carry.x, carry.z, carry.q, null);
    carry.ghost.position.set(H + carry.x, 0.02, carry.z);
    carry.ghost.rotation.y = (carry.q * Math.PI) / 2;
    ghostMat.color.set(carry.ok ? '#7fd38a' : '#e5675b');
  }

  const hooks = { onChange: null };

  // restore
  for (const rec of save.data.homeItems || []) if (CATALOG[rec.id]) put(rec);

  return {
    update, rotate, drop, stow, fromStorage,
    get deco() { return deco; },
    setDeco(on) {
      deco = on;
      if (!on && carry) stow();
      hooks.onChange?.();
    },
    get carrying() { return carry; },
    storage: () => save.data.storage,
    hooks,
    count: (id) => (save.data.storage[id] || 0) + placed.filter((p) => p.id === id).length,
    // drive the aquarium's fish etc.
    animate(t) {
      for (const p of placed) {
        const f = p.group.userData.fish;
        if (!f) continue;
        f.forEach((m, i) => {
          m.position.x = Math.sin(t * (0.6 + i * 0.3) + i * 2) * 1.1;
          m.position.y = 2.3 + Math.sin(t * 0.9 + i) * 0.35;
          m.rotation.y = Math.cos(t * (0.6 + i * 0.3) + i * 2) > 0 ? 0 : Math.PI;
        });
      }
    },
  };
}
