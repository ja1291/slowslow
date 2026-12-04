import * as THREE from 'three';
import { toon } from '../parts.js';
import { HOME } from './world.js';
import { freshHouse, GRID, shellOf, exitRect, EXIT_HALF } from './build.js';

// Adding rooms to a house (James 2026-12-04). The 三合院's two 護龍 wings are not handed to the
// player: the cat pays a crew in 小魚乾 to fit one out, and a few days later there is a doorway in
// the side wall of the 正身 and a new room behind it. The offer comes up when the cat walks up to
// the place where the wing joins on (it is marked on the wall), or from 布置 → 施工 → 擴建.
//
// A room is a layout of its own (see realty.js: `${house}:${room}`), smaller than the main one,
// built and furnished like the rest of the house. The crew leaves it tiled and painted, windows in.
//
// EXPANSIONS[house][room]: fish = the crew's price (materials included), days = how long it
// takes, exit = where the doorway goes in the main layout, room = the new room's size on the grid.
export const EXPANSIONS = {
  home: {
    kitchen: {
      name: '廚房', where: '右護龍', fish: 1600, days: 2,
      exit: { wall: 'e', at: 2 }, room: { x0: -6, x1: 6, z1: 4 }, floor: 't', windows: ['w', 'e'],
      desc: '把右邊的護龍整理成廚房，從客廳右邊的牆開一扇門進去。大約 10 坪，鋪好磁磚、刷好牆、裝好窗，瓦斯爐、流理台、冰箱要自己去廚具設備行買。',
    },
  },
};
const H = HOME.x;
export const RUSH_FISH = 10; // 小魚乾 for each game hour the crew makes up

function textTex(text, bg, fg = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 80);
  g.fillStyle = fg;
  g.font = 'bold 40px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 43);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function stripeTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f2c230';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#2f3036';
  for (let k = -64; k < 128; k += 32) { g.beginPath(); g.moveTo(k, 64); g.lineTo(k + 16, 64); g.lineTo(k + 80, 0); g.lineTo(k + 64, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createExpand(scene, { world, save, game, thoughts, realty, home, build, player, clock, dom }) {
  if (!save.data.expand) save.update({ expand: {} });
  const E = () => save.data.expand;
  const list = (base) => Object.entries(EXPANSIONS[base] || {});
  for (const rooms of Object.values(EXPANSIONS)) for (const [k, x] of Object.entries(rooms)) realty.roomNames[k] = x.name;
  // 'none' | 'busy' | 'built'
  const stateOf = (base, k) => (realty.hasRoom(base, k) ? 'built' : E()[base]?.[k]?.done != null ? 'busy' : 'none');
  const busyOne = (base) => list(base).find(([k]) => stateOf(base, k) === 'busy');
  // The crew counts days the way the clock on screen does (James 2026-12-05: "為什麼我的廚房過了
  // 遊戲日 2 日還在維修？" It was counting 48 hours from the minute of the order, so an evening order
  // on 第 3 天 was still "施工中" all through 第 5 天). Now: ordered on 第 N 天, any time of day, a
  // 2-day job is finished when 第 N+2 天 starts at 07:00.
  const READY_AT = 7 * 60;
  const dueOf = (startMin, days) => (Math.floor(startMin / 1440) + days) * 1440 + READY_AT;
  const dueDay = (base, k) => Math.floor(E()[base][k].done / 1440) + 1;
  const leftText = (base, k) => {
    const d = dueDay(base, k);
    const hh = Math.ceil((E()[base][k].done % 1440) / 60);
    return `${d <= clock.day ? '今天' : d === clock.day + 1 ? `明天（第 ${d} 天）` : `第 ${d} 天`}${hh < 12 ? '早上' : hh < 18 ? '下午' : '晚上'} ${hh > 12 ? hh - 12 : hh} 點`;
  };
  // jobs ordered under the old count: never later than they were promised, usually earlier
  for (const [base, rooms] of Object.entries(E())) for (const [k, s] of Object.entries(rooms)) {
    const x = EXPANSIONS[base]?.[k];
    if (!x || s.done == null || s.byDay) continue;
    s.done = Math.min(s.done, dueOf(s.done - x.days * 1440, x.days));
    s.byDay = true;
  }

  // ---- what stands at the join, in the main layout ----
  const marks = new THREE.Group();
  scene.add(marks);
  const stripes = stripeTex();
  function redraw() {
    for (const c of [...marks.children]) { marks.remove(c); c.traverse?.((o) => { o.geometry?.dispose(); o.material?.map?.dispose?.(); }); }
    const base = realty.active; // the main layout of a house only (a room's id has a ':' in it)
    if (!EXPANSIONS[base]) return;
    const sh = shellOf(save.data.house);
    for (const [k, x] of list(base)) {
      const st = stateOf(base, k);
      const g = new THREE.Group();
      const east = x.exit.wall === 'e';
      g.position.set(H + (east ? sh.x1 : sh.x0), 0, x.exit.at);
      g.rotation.y = east ? -Math.PI / 2 : Math.PI / 2; // local +z points into the room
      marks.add(g);
      const box = (w, h, d, px, py, pz, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m; };
      const sign = (text, bg, w, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3125), new THREE.MeshBasicMaterial({ map: textTex(text, bg) })); m.position.set(0, y, 0.12); g.add(m); };
      if (st === 'built') {
        // a doorway: wooden frame, the dark of the next room, its name over it
        const wood = toon('#8a5a3a');
        const dark = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2), new THREE.MeshBasicMaterial({ color: '#2b2622' }));
        dark.position.set(0, 2.1, 0.05);
        g.add(dark);
        for (const sx of [-1.45, 1.45]) box(0.3, 4.5, 0.3, sx, 2.25, 0.1, wood);
        box(3.2, 0.3, 0.3, 0, 4.4, 0.1, wood);
        sign(x.name, '#8a3a2a', 2.4, 5.2);
      } else if (st === 'busy') {
        // boarded off while the crew works
        box(3.6, 4.4, 0.15, 0, 2.2, 0.12, new THREE.MeshLambertMaterial({ map: stripes }));
        sign('施工中', '#2f3036', 2.6, 5.2);
        for (const sx of [-1.3, 1.3]) { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 10), toon('#e8642c')); cone.position.set(sx, 0.45, 1.6); cone.castShadow = true; g.add(cone); }
      } else {
        // not built yet: the outline of a doorway chalked on the wall
        const chalk = new THREE.MeshBasicMaterial({ color: '#f4e7b0' });
        for (let y = 0.2; y < 4.2; y += 0.7) for (const sx of [-1.4, 1.4]) box(0.1, 0.4, 0.04, sx, y + 0.2, 0.04, chalk);
        for (let px = -1.2; px <= 1.2; px += 0.6) box(0.36, 0.1, 0.04, px, 4.3, 0.04, chalk);
        sign(`可擴建：${x.name}`, '#5f7f9a', 3.0, 5.1);
      }
    }
  }

  // ---- the crew's quote ----
  const pick = dom.panel;
  function openQuote(base = realty.base) {
    const all = list(base);
    if (!all.length || realty.room) { thoughts.say(realty.room ? '要擴建的話，回主屋找牆上畫著門框的地方。' : '這間房子沒有可以再擴建的地方。'); return; }
    const busy = busyOne(base);
    let html = '<p>施工隊：可以擴建的地方和報價如下，工錢含材料，一次做一項。</p>';
    for (const [k, x] of all) {
      const st = stateOf(base, k);
      const can = st === 'none' && !busy && save.data.fish >= x.fish;
      html += `<div class="quote"><b>${x.where}・${x.name}${st === 'built' ? '（已完成）' : st === 'busy' ? '（施工中）' : ''}</b><small>${x.desc}</small><small>工錢 ${x.fish} 條小魚乾・工期 ${x.days} 天${st === 'none' ? `（現在請的話，第 ${clock.day + x.days} 天早上 7 點完工）` : ''}</small>${st === 'busy' ? `<small>${leftText(base, k)}完工。</small>` : ''}${st === 'none' && save.data.fish < x.fish ? `<small class="warn">小魚乾持有 ${save.data.fish}，還差 ${x.fish - save.data.fish}</small>` : ''}${st === 'busy' ? rushHtml(base, k) : `<button class="chip ${can ? 'buy' : ''}" data-k="${k}" ${can ? '' : 'disabled'}>${st === 'built' ? '已完成' : busy ? '等另一項做完' : `請工人開工（${x.fish} 條）`}</button>`}</div>`;
    }
    html += '<button class="chip" data-k="">再想想</button>';
    pick.innerHTML = html;
    pick.classList.add('show');
    pick.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.rush) { rush(base, b.dataset.rush, Number(b.dataset.h)); if (stateOf(base, b.dataset.rush) === 'busy') openQuote(base); else pick.classList.remove('show'); return; }
        pick.classList.remove('show');
        if (b.dataset.k) start(base, b.dataset.k);
      };
    });
  }
  // 加班費 (James 2026-12-05): 小魚乾 for the crew makes them work faster, RUSH_FISH for each game
  // hour taken off. One hour, six, or the whole of what is left.
  const hoursLeft = (base, k) => Math.max(0, Math.ceil((E()[base][k].done - clock.total) / 60));
  function rushHtml(base, k) {
    const left = hoursLeft(base, k);
    const fish = save.data.fish;
    const btn = (h, label) => `<button class="chip ${fish >= h * RUSH_FISH ? 'buy' : ''}" data-rush="${k}" data-h="${h}" ${fish >= h * RUSH_FISH ? '' : 'disabled'}>${label}（${h * RUSH_FISH} 條）</button>`;
    const steps = [...new Set([1, 6].filter((h) => h < left))];
    return `<small>還要 ${left} 個小時。給工人小魚乾當加班費可以趕工：每 ${RUSH_FISH} 條快 1 小時。</small><span class="rush">${steps.map((h) => btn(h, `快 ${h} 小時`)).join('')}${btn(left, '馬上完工')}</span>${fish < RUSH_FISH ? `<small class="warn">小魚乾持有 ${fish}，不夠付加班費</small>` : ''}`;
  }
  function rush(base, k, hours) {
    const s = E()[base]?.[k];
    if (!s || s.done == null) return;
    const h = Math.min(Math.max(1, Math.floor(hours) || 1), hoursLeft(base, k));
    const cost = h * RUSH_FISH;
    if (h <= 0 || save.data.fish < cost) return;
    save.addFish(-cost);
    s.done -= h * 60;
    save.update({ expand: E() });
    save.flush();
    if (clock.total >= s.done) finish(base, k);
    else thoughts.say(`工人收下 ${cost} 條小魚乾，加緊趕工！${EXPANSIONS[base][k].name}還要 ${hoursLeft(base, k)} 個小時。`);
  }
  // the doorway's place in the main layout is kept clear from the day work starts: whatever
  // stands or hangs there goes into storage, a partition there comes down (materials back)
  function reserve(base, k) {
    const x = EXPANSIONS[base][k];
    const h = realty.houseOf(base);
    if (!h || (h.exits || []).some((e) => e.room === k)) return 0;
    h.exits = [...(h.exits || []), { ...x.exit, room: k }];
    let moved = 0;
    if (realty.active === base) {
      const r = exitRect(h, x.exit);
      home.applyRoom();
      moved += home.clearRect(r) + home.clearWallSpan(x.exit.wall, x.exit.at - EXIT_HALF, x.exit.at + EXIT_HALF) + build.clearRect(r);
      save.update({ house: h });
    }
    return moved;
  }
  function start(base, k) {
    const x = EXPANSIONS[base]?.[k];
    if (!x || stateOf(base, k) !== 'none' || busyOne(base) || save.data.fish < x.fish) return;
    const h = realty.houseOf(base);
    if (!h) return;
    save.addFish(-x.fish);
    if (!E()[base]) E()[base] = {};
    E()[base][k] = { done: dueOf(clock.total, x.days), byDay: true };
    const moved = reserve(base, k);
    save.update({ expand: E(), realty: save.data.realty });
    save.flush();
    redraw();
    thoughts.say(`工人開工了！${x.name}第 ${clock.day + x.days} 天早上 7 點完成。${moved ? `門口那邊的 ${moved} 樣東西先收起來了。` : ''}`);
  }
  function finish(base, k) {
    const x = EXPANSIONS[base][k];
    reserve(base, k);
    const h = freshHouse();
    Object.assign(h, { noFixed: true, painted: true, room: { ...x.room }, windows: [...(x.windows || [])] });
    const f = h.floor.split('');
    for (let j = 0; j < (x.room.z1 - GRID.z0) / GRID.cell; j++) for (let i = (x.room.x0 - GRID.x0) / GRID.cell; i < (x.room.x1 - GRID.x0) / GRID.cell; i++) f[j * GRID.nx + i] = x.floor || 'r';
    h.floor = f.join('');
    realty.addRoom(base, k, { house: h, homeItems: [], wall: 'plain' });
    delete E()[base][k];
    save.update({ expand: E() });
    save.flush();
    redraw();
    thoughts.say(`${x.where}的${x.name}蓋好了！${base === 'home' ? '從客廳牆上的新門進去' : '從屋裡的新門進去'}，裡面可以自己布置。`);
  }

  // ---- going in and out ----
  function enter(base, k) {
    const x = EXPANSIONS[base][k];
    realty.switchTo(`${base}:${k}`);
    game.travel2('flat', `${x.name}。`);
  }
  // back through the door into the main layout, beside the doorway
  function leave() {
    const base = realty.base;
    const k = realty.room;
    const x = EXPANSIONS[base]?.[k];
    realty.switchTo(base);
    const sh = shellOf(save.data.house);
    const east = x?.exit.wall !== 'w';
    world.places.roomDoor = { pos: new THREE.Vector3(H + (east ? sh.x1 - 2.4 : sh.x0 + 2.4), 0, x ? x.exit.at : 0), heading: east ? -Math.PI / 2 : Math.PI / 2 };
    game.travel2('roomDoor', base === 'home' ? '回到客廳。' : '回到屋裡。');
  }

  // the join: walking up to it brings the offer (or the way in)
  for (const [base, rooms] of Object.entries(EXPANSIONS)) for (const [k, x] of Object.entries(rooms)) {
    world.interactables.push({
      name: `expand_${base}_${k}`, y: 0, r: 2.8,
      get x() { const sh = shellOf(save.data.house); return H + (x.exit.wall === 'e' ? sh.x1 - 1.6 : sh.x0 + 1.6); },
      z: x.exit.at,
      get label() { const st = stateOf(base, k); return st === 'built' ? `進${x.name}` : st === 'busy' ? `${x.name}施工中` : `擴建${x.where}（${x.name}）`; },
      enabled: () => realty.active === base && world.isFlat(player.pos),
      run: () => {
        const st = stateOf(base, k);
        if (st === 'built') enter(base, k);
        else if (st === 'busy') { thoughts.say(`工人還在趕工，${x.name}${leftText(base, k)}完成。`); openQuote(base); }
        else openQuote(base);
      },
    });
  }

  let tick = 0;
  function update(dt) {
    tick -= dt;
    if (tick > 0) return;
    tick = 2;
    for (const [base, rooms] of Object.entries(E())) for (const [k, s] of Object.entries(rooms)) if (s.done != null && clock.total >= s.done) finish(base, k);
  }
  redraw();
  return {
    update, redraw, openQuote, leave, stateOf, enter,
    // for tests
    debug: { start, rush, finish: (base, k) => { if (!E()[base]) E()[base] = {}; E()[base][k] = { done: 0 }; finish(base, k); } },
  };
}
