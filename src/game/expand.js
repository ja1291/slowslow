import { play } from './sfx.js';
import * as THREE from 'three';
import { toon } from '../parts.js';
import { HOME } from './world.js';
import { freshHouse, GRID, shellOf, exitRect, EXIT_HALF } from './build.js';
import { HOUSE_GRADES } from './realty.js';
import { CATALOG, BUILD_COST, MATERIALS, footprintOf } from './furniture.js';
import { interiorSpec, migrateLayout, oldGeom, posMap } from './sanheyuan.js';

// Adding rooms to a house (James 2026-12-04). The 三合院's two 護龍 wings are not handed to the
// player: the cat pays a crew in 小魚乾 to fit one out, and a few days later there is a doorway in
// the side wall of the 正身 and a new room behind it. The offer comes up when the cat walks up to
// the place where the wing joins on (it is marked on the wall), or from 布置 → 施工 → 擴建.
//
// A room is a layout of its own (see realty.js: `${house}:${room}`), smaller than the main one,
// built and furnished like the rest of the house. The crew leaves it tiled and painted, windows in.
//
// EXPANSIONS[house][room]: fish = the crew's price (materials included), days = how long it
// takes, exit = where the doorway goes (in the main layout, or in the layout of the room `via`),
// room = the new room's size on the grid.
//
// The left side (James 2026-12-05: "原本護龍內的儲藏室改為浴室空間好了。變成那一側的護龍有一條走廊，
// 會先經過浴室，然後後面才是收藏室"): the doorway in the left wall leads into a wing with a corridor
// down its right-hand side. The 浴室 is the first door off the corridor, and the doorway at the
// far end of the corridor is the 收藏室. The 儲藏室 that used to be there is gone; its shelves (a
// box for every few things put away) now run along the corridor. Saves that had built it are
// moved over when they load (see migrateWing).
const WING = { x0: -6, x1: 6, z1: 4 }; // 12 × 14: a hall inside the door, the 浴室 8 × 10, the corridor 4 wide
const bathWing = (where, from, how) => ({
  name: '浴室', where, from, fish: 1200, days: 2,
  exit: { wall: 'w', at: 3 }, room: { ...WING }, floor: 't', plan: 'wing', wall: 'retroTile', winSpec: { w: [-3, 1] }, windows: ['w'], decor: 'storage',
  desc: `${how}，進門是一條走廊，第一扇門就是浴室。浴室大約 5 坪，鋪好磁磚、貼好小方磚牆、裝好窗；馬桶、洗手台、浴缸要自己去慢慢房屋附近的衛浴設備行買。走廊的牆上有三層置物架（收起來的家具越多，架上的紙箱越多），走到底可以再擴建收藏室。`,
});
const collectionRoom = (where, how) => ({
  name: '收藏室', where, from: '走廊', via: 'bath', fish: 1400, days: 2,
  exit: { wall: 'e', at: 2 }, room: { x0: -6, x1: 6, z1: 2 }, floor: 'w', noWindows: true, decor: 'collection',
  desc: `${how}，從走廊底的門進去（要先有浴室那條走廊）。大約 8 坪，鋪木地板。一面牆是圖鑑展示板（每一類收集到多少、最近收到什麼），另一面是獎盃架，每達成一個成就多一座獎盃。`,
});
export const EXPANSIONS = {
  home: {
    kitchen: {
      name: '廚房', where: '右護龍', fish: 1600, days: 2,
      exit: { wall: 'e', at: 2 }, room: { x0: -6, x1: 6, z1: 4 }, floor: 't', windows: ['w', 'e'],
      from: '客廳',
      desc: '把右邊的護龍整理成廚房，從客廳右邊的牆開一扇門進去。大約 10 坪，鋪好磁磚、刷好牆、裝好窗，瓦斯爐、流理台、冰箱要自己去廚具設備行買。',
    },
    bath: bathWing('左護龍前段', '大房間', '把左邊的護龍整理出來，從大房間左邊的牆開一扇門進去'),
    collection: collectionRoom('左護龍後段', '左邊護龍靠後的一半隔成收藏室'),
  },
};
// The houses bought at 慢慢房屋 (and the ones built on bought land) take the same rooms. A better
// house comes with some or all of them already built (realty.js HOUSE_GRADES); every one that is
// sold as a house has the 浴室.
const houseRooms = () => ({
  kitchen: {
    name: '廚房', where: '屋子右側前段', from: '屋裡', fish: 1600, days: 2,
    exit: { wall: 'e', at: 2 }, room: { x0: -6, x1: 6, z1: 4 }, floor: 't', windows: ['w', 'e'],
    desc: '在屋子右邊加蓋一間廚房，從右邊的牆開一扇門進去。大約 10 坪，鋪好磁磚、刷好牆、裝好窗，瓦斯爐、流理台、冰箱要自己去廚具設備行買。',
  },
  living: {
    name: '客廳', where: '屋子右側後段', from: '屋裡', fish: 1500, days: 2,
    exit: { wall: 'e', at: 7 }, room: { x0: -6, x1: 6, z1: 4 }, floor: 'w', windows: ['w', 'e'],
    desc: '在屋子右邊再加蓋一間客廳，和廚房隔一道牆。大約 10 坪，鋪木地板、刷好牆、裝好窗，沙發電視自己擺。',
  },
  bath: bathWing('屋子左側前段', '屋裡', '在屋子左邊加蓋'),
  collection: collectionRoom('屋子左側後段', '在屋子左邊再往後加蓋一間收藏室'),
});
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

export function createExpand(scene, { world, save, game, thoughts, realty, home, build, player, clock, dom, album = () => null, mail = null }) {
  if (!save.data.expand) save.update({ expand: {} });
  const E = () => save.data.expand;
  for (const p of realty.props) if (!EXPANSIONS[p.id]) EXPANSIONS[p.id] = houseRooms();
  const gradeOf = (base) => HOUSE_GRADES[realty.props.find((p) => p.id === base)?.grade] || {};
  const comesWith = (base) => gradeOf(base).rooms || [];
  // the layout a room's doorway is in: the main one, or the room it opens off
  const parentOf = (base, k) => (EXPANSIONS[base][k].via ? `${base}:${EXPANSIONS[base][k].via}` : base);
  const list = (base) => Object.entries(EXPANSIONS[base] || {});
  // Where a room's doorway is (James 2026-12-06 三合院擴建). The tables above are the 28 × 20
  // house's; in the enlarged 三合院 the doorways sit further along the walls (sanheyuan.js
  // interiorSpec: 廚房 e@8, 浴室 w@9, 收藏室 e@8). Asked of the HOUSE the doorway is in: a 正身 that
  // carries `size` has the new places, any other house the table's. exitOf() makes nothing new (it
  // is read every frame by the things to press at the doorways); specOf() is the whole entry.
  const T1_EXITS = { home: interiorSpec(1, 'home').exits, 'home:bath': interiorSpec(1, 'home:bath').exits };
  const exitOf = (base, k) => {
    const x = EXPANSIONS[base]?.[k];
    if (!x) return null;
    if (base !== 'home') return x.exit;
    const pid = parentOf(base, k);
    return (realty.houseOf(pid)?.size && T1_EXITS[pid]?.[k]) || x.exit;
  };
  const specOf = (base, k) => { const x = EXPANSIONS[base]?.[k]; const e = exitOf(base, k); return x && e !== x.exit ? { ...x, exit: e } : x; };
  // a room of the 三合院 made after the house was enlarged is already in the new geometry: say so
  // (sanheyuan.js: house.size is the house's marker, sanheyuan.done[id] the furniture's)
  function markDone(id, house) {
    if (!house?.size) return;
    const sy = save.data.sanheyuan || {};
    if (sy.done?.[id]) return;
    save.update({ sanheyuan: { ...sy, done: { ...(sy.done || {}), [id]: 1 } } });
  }
  for (const rooms of Object.values(EXPANSIONS)) for (const [k, x] of Object.entries(rooms)) realty.roomNames[k] = x.name;
  // 'none' | 'busy' | 'built'
  const stateOf = (base, k) => (realty.hasRoom(base, k) ? 'built' : E()[base]?.[k]?.done != null ? 'busy' : 'none');
  // 三合院整體擴建 (James 2026-12-06 三合院擴建, reno.js): the job on the whole house. It is made
  // after this file, so it is handed over (setReno); its card heads the quote, and while it runs
  // the crew takes no other job on the 三合院 (one job at a time).
  let reno = null;
  const RENO_JOB = ['sanheyuan', { name: '三合院整體擴建' }];
  // (the job's own name: 三合院整體擴建, or 三合院加蓋二樓. James 2026-12-06 三合院擴建)
  const busyOne = (base) => list(base).find(([k]) => stateOf(base, k) === 'busy') || (base === 'home' && reno?.busy() ? [RENO_JOB[0], { name: reno.jobName?.() || RENO_JOB[1].name }] : undefined);
  // The crew counts days the way the clock on screen does (James 2026-12-05: "為什麼我的廚房過了
  // 遊戲日 2 日還在維修？" It was counting 48 hours from the minute of the order, so an evening order
  // on 第 3 天 was still "施工中" all through 第 5 天). Now: ordered on 第 N 天, any time of day, a
  // 2-day job is finished when 第 N+2 天 starts at 07:00.
  const READY_AT = 7 * 60;
  const dueOf = (startMin, days) => (Math.floor(startMin / 1440) + days) * 1440 + READY_AT;
  // when a job that is done at game minute `done` will be finished, in words (the wings' jobs and the
  // job on the whole house say it the same way. James 2026-12-06 三合院擴建)
  const whenText = (done) => {
    const d = Math.floor(done / 1440) + 1;
    const hh = Math.ceil((done % 1440) / 60);
    return `${d <= clock.day ? '今天' : d === clock.day + 1 ? `明天（第 ${d} 天）` : `第 ${d} 天`}${hh === 0 ? '半夜 12' : `${hh < 5 ? '凌晨' : hh < 12 ? '早上' : hh < 18 ? '下午' : '晚上'} ${hh > 12 ? hh - 12 : hh}`} 點`; // (a rush can end at midnight: not 「早上 0 點」)
  };
  const leftText = (base, k) => whenText(E()[base][k].done);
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
  // where the crew is working right now, so the game can play their hammering and sawing near it
  // (James 2026-12-05: 建造敲打聲)
  let busyMarks = [];
  const stripes = stripeTex();
  // the rooms a house was sold with: there from the first time the cat walks in (and for a house
  // bought before houses had grades, the next time)
  let fitting = false;
  function fitOut() {
    const base = realty.active;
    if (fitting || !EXPANSIONS[base] || !realty.built?.(base) || !realty.houseOf(base)) return;
    const todo = comesWith(base).filter((k) => stateOf(base, k) !== 'built');
    if (!todo.length) return;
    fitting = true;
    for (const k of todo) finish(base, k, true);
    fitting = false;
    thoughts.say(`這間房子買來就附${todo.map((k) => EXPANSIONS[base][k].name).join('、')}，牆上的門可以直接走進去${todo.includes('collection') ? '（收藏室在浴室那條走廊的底）' : ''}。`);
  }
  function redraw() {
    fitOut();
    // a doorway that 復原 in 蓋房子 took back out of the layout (it restores the house as it was
    // before the crew came) is put back, and whatever stands in a doorway goes into storage
    const hs = save.data.house;
    for (const [k] of list(realty.base)) {
      if (parentOf(realty.base, k) !== realty.active || stateOf(realty.base, k) === 'none' || !hs) continue;
      if (!(hs.exits || []).some((e) => e.room === k)) hs.exits = [...(hs.exits || []), { ...exitOf(realty.base, k), room: k }];
    }
    const moved = clearExits();
    if (moved) thoughts.say(`門口要留著走路，那邊的 ${moved} 樣東西先收進倉庫了。`);
    drawDecor();
    for (const c of [...marks.children]) { marks.remove(c); c.traverse?.((o) => { o.geometry?.dispose(); o.material?.map?.dispose?.(); }); }
    const base = realty.base;
    busyMarks = [];
    if (!EXPANSIONS[base]) return;
    const sh = shellOf(save.data.house);
    for (const [k] of list(base)) {
      if (parentOf(base, k) !== realty.active) continue; // the doorways of the layout the cat is in
      const x = specOf(base, k);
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
        busyMarks.push(g);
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

  // ---- what the crew fits in a room (and what fills it afterwards) ----
  // 儲藏室: three shelves along one wall; a box on them for every few things put away.
  // 收藏室: a board for each page of the 圖鑑 along one wall, a cup for every 成就 along the other.
  const decor = new THREE.Group();
  scene.add(decor);
  let decorSig = '';
  const woodM = toon('#8a5a3a');
  const boxM = [toon('#c9a26b'), toon('#b88d57'), toon('#d6b47f')];
  const goldM = toon('#e2b23a');
  const greyM = toon('#b9b4aa');
  const bronzeM = toon('#b87333');
  const ribbonM = toon('#3a6aa8');
  const stored = () => Object.values(save.data.storage || {}).reduce((a, n) => a + (n || 0), 0);
  const seenOf = (key) => save.data.album?.seen?.[key] || [];
  // cups count the 成就 only; the 徽章 hang under the boards (James 2026-12-05)
  const achDone = () => { const a = save.data.album?.ach || {}; const ids = album()?.achievements?.map((r) => r[0]); return ids ? ids.filter((id) => a[id] != null).length : Object.keys(a).length; };
  const badgeTier = (key) => { const a = save.data.album?.ach || {}; return a[`badge:${key}:all`] != null ? 'gold' : a[`badge:${key}:half`] != null ? 'bronze' : ''; };
  const decorKind = () => { const x = EXPANSIONS[realty.base]?.[realty.room]; return x?.decor || ''; };
  const sigNow = () => { const k = decorKind(); return !k ? '' : k === 'storage' ? `s${Math.min(27, Math.ceil(stored() / 2))}` : `c${achDone()}|${(album()?.pages || []).map((p) => `${seenOf(p.key).length}${badgeTier(p.key)}`).join(',')}`; };
  function boardTex(page) {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 256;
    const g = c.getContext('2d');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const seen = seenOf(page.key);
    const all = page.list.length;
    g.fillStyle = '#f7f0dc';
    g.fillRect(0, 0, 192, 256);
    g.fillStyle = '#3a2a1e';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 30px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
    g.fillText(page.name, 96, 26);
    g.font = 'bold 20px "Noto Sans TC", sans-serif';
    g.fillStyle = seen.length >= all ? '#b8860b' : '#6b5545';
    g.fillText(`${seen.length} / ${all}`, 96, 56);
    g.fillStyle = 'rgba(58,42,30,0.15)';
    g.fillRect(24, 72, 144, 8);
    g.fillStyle = '#e0a528';
    g.fillRect(24, 72, 144 * (all ? seen.length / all : 0), 8);
    // the nine newest, as pictures where the 圖鑑 has one
    const got = page.list.filter((e) => seen.includes(e.id));
    const show = seen.slice(-9).map((id) => got.find((e) => e.id === id)).filter(Boolean);
    for (let i = 0; i < 9; i++) {
      const x = 22 + (i % 3) * 52;
      const y = 92 + Math.floor(i / 3) * 52;
      g.fillStyle = 'rgba(58,42,30,0.07)';
      g.fillRect(x, y, 46, 46);
      const e = show[i];
      if (!e) { if (i < Math.min(9, all)) { g.fillStyle = 'rgba(58,42,30,0.3)'; g.font = 'bold 24px sans-serif'; g.fillText('？', x + 23, y + 25); } continue; }
      let url = '';
      try { url = e.pic ? e.pic() : ''; } catch { url = ''; }
      if (url) {
        const im = new Image();
        im.onload = () => { g.drawImage(im, x + 1, y + 1, 44, 44); t.needsUpdate = true; };
        im.src = url;
      } else {
        g.fillStyle = '#3a2a1e';
        g.font = 'bold 11px "Noto Sans TC", sans-serif';
        g.fillText(e.name.slice(0, 4), x + 23, y + 17);
        g.fillText(e.name.slice(4, 8), x + 23, y + 32);
      }
    }
    return t;
  }
  function drawDecor() {
    decorSig = sigNow();
    for (const c of [...decor.children]) { decor.remove(c); c.traverse?.((o) => { o.geometry?.dispose(); o.material?.map?.dispose?.(); }); }
    const kind = decorKind();
    if (!kind) return;
    const sh = shellOf(save.data.house);
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(H + x, y, z); m.castShadow = true; decor.add(m); return m; };
    const planks = (x, sd, z0, z1) => { // three shelves on a side wall; sd: which way they stand out (+1 = +x)
      for (const y of [1.5, 2.6, 3.7]) {
        add(new THREE.BoxGeometry(0.7, 0.1, z1 - z0), woodM, x + sd * 0.35, y, (z0 + z1) / 2);
        for (let z = z0 + 0.3; z <= z1 - 0.2; z += 2.2) add(new THREE.BoxGeometry(0.5, 0.36, 0.08), woodM, x + sd * 0.25, y - 0.22, z);
      }
    };
    if (kind === 'storage') {
      // (along the corridor: the shelves stop short of the doorway at its far end)
      const z0 = sh.z0 + 1.2;
      const z1 = Math.min(sh.z1 - 0.6, ...list(realty.base).filter(([k, x]) => x.via === realty.room && exitOf(realty.base, k).wall === 'e').map(([k]) => exitOf(realty.base, k).at - EXIT_HALF - 0.4));
      planks(sh.x1, -1, z0, z1);
      const n = Math.min(27, Math.ceil(stored() / 2));
      const per = 9;
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / per);
        const k = i % per;
        const w = 0.5 + ((i * 7) % 3) * 0.08;
        const hgt = 0.42 + ((i * 5) % 3) * 0.1;
        const b = add(new THREE.BoxGeometry(0.5, hgt, w), boxM[i % 3], sh.x1 - 0.36, [1.5, 2.6, 3.7][row] + 0.05 + hgt / 2, z0 + 0.5 + (k * (z1 - z0 - 1)) / (per - 1));
        b.rotation.y = (((i * 13) % 5) - 2) * 0.04;
      }
      return;
    }
    // 收藏室: the album boards on the west wall
    const pages = album()?.pages || [];
    const zA = sh.z0 + 1.3;
    const stepZ = (sh.z1 - 0.5 - zA) / Math.max(1, pages.length - 1);
    pages.forEach((p, i) => {
      const z = zA + i * stepZ;
      // the boards shrink to fit once there are many pages (15 by 2026-12-05), so they don't overlap
      const bw = Math.min(1.5, stepZ - 0.1);
      const k = bw / 1.5;
      add(new THREE.BoxGeometry(0.08, 2.0 * k, bw), woodM, sh.x0 + 0.05, 2.7, z);
      const m = add(new THREE.PlaneGeometry(1.36 * k, 1.82 * k), new THREE.MeshBasicMaterial({ map: boardTex(p) }), sh.x0 + 0.1, 2.7, z);
      m.rotation.y = Math.PI / 2;
      m.castShadow = false;
      // its 徽章 under the board: bronze at half, gold when the page is full (James 2026-12-05)
      const tier = badgeTier(p.key);
      if (tier) {
        const metal = tier === 'gold' ? goldM : bronzeM;
        add(new THREE.BoxGeometry(0.04, 0.32, 0.08), ribbonM, sh.x0 + 0.1, 2.7 - k - 0.2, z - 0.07).rotation.x = 0.35;
        add(new THREE.BoxGeometry(0.04, 0.32, 0.08), ribbonM, sh.x0 + 0.1, 2.7 - k - 0.2, z + 0.07).rotation.x = -0.35;
        const medal = add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 18), metal, sh.x0 + 0.14, 2.7 - k - 0.45, z);
        medal.rotation.z = Math.PI / 2;
        const star = add(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 5), tier === 'gold' ? toon('#fff2b0') : toon('#e8b48a'), sh.x0 + 0.18, 2.7 - k - 0.45, z);
        star.rotation.z = Math.PI / 2;
      }
    });
    // ...and the cups on the east wall: gold for each 成就 reached, an empty stand for the rest
    const ach = album()?.achievements || [];
    const done = achDone();
    const z0 = sh.z0 + 1.2;
    const z1 = sh.z1 - 0.6;
    planks(sh.x1, -1, z0, z1);
    const per = Math.max(1, Math.ceil(ach.length / 3));
    for (let i = 0; i < ach.length; i++) {
      const y = [3.7, 2.6, 1.5][Math.floor(i / per)] + 0.05;
      const z = z0 + 0.4 + ((i % per) * (z1 - z0 - 0.8)) / Math.max(1, per - 1);
      const x = sh.x1 - 0.36;
      add(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 10), i < done ? woodM : greyM, x, y + 0.04, z);
      if (i >= done) continue;
      add(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8), goldM, x, y + 0.16, z);
      add(new THREE.CylinderGeometry(0.15, 0.06, 0.24, 12), goldM, x, y + 0.36, z);
      for (const sd of [-1, 1]) { const h2 = add(new THREE.TorusGeometry(0.07, 0.018, 5, 10), goldM, x, y + 0.38, z + sd * 0.16); h2.rotation.y = Math.PI / 2; }
    }
    const tag = add(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshBasicMaterial({ map: textTex(`成就 ${done} / ${ach.length}`, '#8a3a2a') }), sh.x1 - 0.06, 4.45, (z0 + z1) / 2);
    tag.rotation.y = -Math.PI / 2;
    tag.castShadow = false;
  }

  // ---- the crew's quote ----
  const pick = dom.panel;
  function openQuote(base = realty.base) {
    if (reno?.closing) return; // (the crew has just started on the whole house: nothing opens in those seconds)
    const all = list(base);
    // the whole-house job heads the list in the 三合院 (and is all there is to offer in its basement)
    const card = (base === 'home' || base === 'basement') && reno ? reno.cardHtml() : '';
    if (!all.length && !card) { thoughts.say('這間房子沒有可以再擴建的地方。'); return; }
    const busy = busyOne(base);
    let html = card + (all.length ? `<p>施工隊：${card ? '護龍' : '可以擴建的地方'}和報價如下，工錢含材料，一次做一項。</p>` : '');
    for (const [k, x] of all) {
      const st = stateOf(base, k);
      const first = x.via && stateOf(base, x.via) !== 'built' ? EXPANSIONS[base][x.via].name : ''; // the room it opens off comes first
      const can = st === 'none' && !busy && !first && save.data.fish >= x.fish;
      html += `<div class="quote"><b>${x.where}・${x.name}${st === 'built' ? '（已完成）' : st === 'busy' ? '（施工中）' : ''}</b><small>${x.desc}</small><small>工錢 ${x.fish} 條小魚乾・工期 ${x.days} 天${st === 'none' ? `（現在請的話，第 ${clock.day + x.days} 天早上 7 點完工）` : ''}</small>${st === 'busy' ? `<small>${leftText(base, k)}完工。</small>` : ''}${st === 'none' && save.data.fish < x.fish ? `<small class="warn">小魚乾持有 ${save.data.fish}，還差 ${x.fish - save.data.fish}</small>` : ''}${st === 'busy' ? rushHtml(wingJob(base, k)) : `<button class="chip ${can ? 'buy' : ''}" data-k="${k}" ${can ? '' : 'disabled'}>${st === 'built' ? '已完成' : busy ? '等另一項做完' : first ? `要先蓋好${first}` : `請工人開工（${x.fish} 條）`}</button>`}</div>`;
    }
    html += '<button class="chip" data-k="">再想想</button>';
    pick.innerHTML = html;
    pick.classList.add('show');
    pick.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.rush) { rush(wingJob(base, b.dataset.rush), Number(b.dataset.h)); if (stateOf(base, b.dataset.rush) === 'busy') openQuote(base); else pick.classList.remove('show'); return; }
        pick.classList.remove('show');
        if (b.dataset.k) start(base, b.dataset.k);
      };
    });
    reno?.wire(pick, () => openQuote(base)); // (its own buttons, after the ones above)
  }
  // 加班費 (James 2026-12-05): 小魚乾 for the crew makes them work faster, RUSH_FISH for each game
  // hour taken off. One hour, six, or the whole of what is left.
  // (James 2026-12-06 三合院擴建: the same rule, the same words and the same buttons for the job on
  // the whole house, so both go through a `job`: { key, name, done (get / set, in game minutes),
  // persist() writes it, onDone() when nothing is left, worker: who is paid }. reno.js makes its own.)
  const wingJob = (base, k) => ({
    key: k, name: EXPANSIONS[base]?.[k]?.name || '', worker: '工人',
    get done() { return E()[base]?.[k]?.done; },
    set done(v) { E()[base][k].done = v; },
    persist: () => save.update({ expand: E() }),
    onDone: () => finish(base, k),
  });
  const hoursLeftOf = (job) => Math.max(0, Math.ceil((job.done - clock.total) / 60));
  function rushHtml(job) {
    const left = hoursLeftOf(job);
    const fish = save.data.fish;
    const who = job.worker || '工人';
    const btn = (h, label) => `<button class="chip ${fish >= h * RUSH_FISH ? 'buy' : ''}" data-rush="${job.key}" data-h="${h}" ${fish >= h * RUSH_FISH ? '' : 'disabled'}>${label}（${h * RUSH_FISH} 條）</button>`;
    const steps = [...new Set([1, 6].filter((h) => h < left))];
    return `<small>還要 ${left} 個小時。給${who}小魚乾當加班費可以趕工：每 ${RUSH_FISH} 條快 1 小時。</small><span class="rush">${steps.map((h) => btn(h, `快 ${h} 小時`)).join('')}${btn(left, '馬上完工')}</span>${fish < RUSH_FISH ? `<small class="warn">小魚乾持有 ${fish}，不夠付加班費</small>` : ''}`;
  }
  function rush(job, hours) {
    if (!job || job.done == null) return false;
    const h = Math.min(Math.max(1, Math.floor(hours) || 1), hoursLeftOf(job));
    const cost = h * RUSH_FISH;
    if (h <= 0 || save.data.fish < cost) return false;
    save.addFish(-cost);
    job.done -= h * 60;
    job.persist();
    save.flush();
    if (clock.total >= job.done) job.onDone();
    else { setTimeout(() => play('hammer', 4), 500); thoughts.say(`${job.worker || '工人'}收下 ${cost} 條小魚乾，加緊趕工！${job.name}還要 ${hoursLeftOf(job)} 個小時。`); }
    return true;
  }
  // the doorway's place is kept clear from the day work starts: whatever stands or hangs there
  // goes into storage, a partition there comes down (materials back). That can only be done in the
  // layout the cat is standing in, so a doorway in another one waits for the next visit (e.clear).
  function clearExits() {
    const h = save.data.house;
    let moved = 0;
    let changed = false;
    for (const e of h?.exits || []) {
      if (e.clear) continue;
      const r = exitRect(h, e);
      home.applyRoom();
      moved += home.clearRect(r) + home.clearWallSpan(e.wall, e.at - EXIT_HALF, e.at + EXIT_HALF) + build.clearRect(r);
      e.clear = 1;
      changed = true;
    }
    if (changed) save.update({ house: h });
    return moved;
  }
  function reserve(base, k) {
    const x = specOf(base, k);
    const pid = parentOf(base, k);
    const h = realty.houseOf(pid);
    if (!h) return 0;
    if (!(h.exits || []).some((e) => e.room === k)) h.exits = [...(h.exits || []), { ...x.exit, room: k }];
    return realty.active === pid ? clearExits() : 0;
  }
  function start(base, k) {
    const x = EXPANSIONS[base]?.[k];
    // (the crew is on the whole house: said, since a wing can be asked for while the second floor
    // is built, the house being open. James 2026-12-06 三合院擴建)
    if (x && stateOf(base, k) === 'none' && base === 'home' && reno?.busy()) { thoughts.say(`師傅還在忙${busyOne(base)[1].name}，等那邊完工再來。`); return; }
    if (!x || stateOf(base, k) !== 'none' || busyOne(base) || save.data.fish < x.fish) return;
    if (x.via && stateOf(base, x.via) !== 'built') return;
    if (!realty.houseOf(parentOf(base, k))) return;
    save.addFish(-x.fish);
    if (!E()[base]) E()[base] = {};
    E()[base][k] = { done: dueOf(clock.total, x.days), byDay: true };
    const moved = reserve(base, k);
    save.update({ expand: E(), realty: save.data.realty });
    save.flush();
    redraw();
    play('saw', 3);
    setTimeout(() => play('hammer', 3), 1200);
    thoughts.say(`工人開工了！${x.name}第 ${clock.day + x.days} 天早上 7 點完成。${moved ? `門口那邊的 ${moved} 樣東西先收起來了。` : ''}`);
  }
  // what the crew hands over: the room's shell, floored and painted; for the wing, the corridor
  // and the bathroom's partition with its door; in a house that was sold fitted, the fittings
  const cellI = (x) => (x - GRID.x0) / GRID.cell;
  const cellJ = (z) => (z - GRID.z0) / GRID.cell;
  function layoutFor(base, k) {
    const x = EXPANSIONS[base][k];
    const gr = gradeOf(base);
    const h = freshHouse();
    Object.assign(h, { noFixed: true, painted: true, room: { ...x.room }, windows: [...(x.windows || [])], ...(x.noWindows ? { noWindows: true } : {}), ...(x.winSpec ? { winSpec: { ...x.winSpec } } : {}) });
    const f = h.floor.split('');
    const lay = (x0, x1, z0, z1, c) => { for (let j = cellJ(z0); j < cellJ(z1); j++) for (let i = cellI(x0); i < cellI(x1); i++) f[j * GRID.nx + i] = c; };
    lay(x.room.x0, x.room.x1, GRID.z0, x.room.z1, gr.floors?.[k] || x.floor || 'r');
    if (x.plan === 'wing') {
      // the hall inside the door (z -10..-6) and the corridor (x 2..6) in wood; the 浴室 is x -6..2,
      // z -6..4, behind a wall along z = -6 and one along x = 2 with the door in it
      lay(x.room.x0, x.room.x1, GRID.z0, -6, 'w');
      lay(2, x.room.x1, -6, x.room.z1, 'w');
      for (let i = cellI(x.room.x0); i < cellI(2); i++) h.walls.push(`h,${i},${cellJ(-6)}`);
      for (let j = cellJ(-6); j < cellJ(x.room.z1); j++) h.walls.push(`v,${cellI(2)},${j}`);
      h.doors.push(`v,${cellI(2)},${cellJ(-2)}`);
    }
    h.floor = f.join('');
    // every 浴室 comes with a toilet and a basin, a self-built one too (James 2026-12-05: 新房子都要有基礎的衛浴設備)
    const items = (gr.fit?.[k] || (k === 'bath' ? HOUSE_GRADES.basic.fit.bath : [])).filter(([id]) => CATALOG[id]).map(([id, px, pz, q], n) => ({ uid: n + 1, id, x: px, z: pz, q, y: 0, on: false }));
    const out = { house: h, homeItems: items, wall: gr.wall || x.wall || 'plain' };
    // A wing of the 三合院 built after the house was enlarged (James 2026-12-06 三合院擴建): what
    // the crew hands over is the same room put through the same move as every other room of the
    // house, so it is exactly what a wing built before would have become (the corridor, the 浴室's
    // partition and door, the toilet and basin in their places, the floor).
    if (base === 'home' && realty.houseOf(parentOf(base, k))?.size) return migrateLayout(out, oldGeom(out.house), interiorSpec(1, `${base}:${k}`), { fp: footprintOf }).layout;
    return out;
  }
  // bathrooms built before that rule: the toilet and basin go in now, where the plumbing is; if
  // something already stands there, they go into storage instead (James 2026-12-05)
  function plumbOldBaths() {
    const rooms = save.data.realty?.rooms || {};
    const BASIC = HOUSE_GRADES.basic.fit.bath;
    const kinds = { toilet: ['toilet', 'washlet'], basin: ['basin', 'vanity'] };
    let placed = 0;
    let stored = 0;
    for (const [base, rs] of Object.entries(rooms)) {
      const d = rs?.bath;
      const done = save.data.plumbed || (save.data.plumbed = []);
      if (!d || done.includes(base)) continue;
      const active = realty.active === `${base}:bath`;
      const list = active ? save.data.homeItems : (d.homeItems = d.homeItems || []);
      // (in an enlarged wing the plumbing is where the room's move put it. James 2026-12-06 三合院擴建)
      const big = (active ? save.data.house : d.house)?.size ? posMap(WING, interiorSpec(1, 'home:bath')) : null;
      for (const [id, x0, z0, q] of BASIC) {
        const [x, z] = big ? big.P(x0, z0) : [x0, z0];
        if (!CATALOG[id]) continue;
        const kind = Object.values(kinds).find((ids) => ids.includes(id)) || [id];
        if (list.some((r) => kind.includes(r.id))) continue;
        const blocked = list.some((r) => !CATALOG[r.id]?.wall && Math.hypot(r.x - x, r.z - z) < 1.6);
        if (blocked) { save.data.storage[id] = (save.data.storage[id] || 0) + 1; stored++; continue; }
        list.push({ uid: list.reduce((m, r) => Math.max(m, r.uid || 0), 0) + 1, id, x, z, q, y: 0, on: false });
        placed++;
      }
      done.push(base);
      if (active && placed) home.reload?.();
    }
    if (placed || stored) {
      save.update({ realty: save.data.realty, storage: save.data.storage, homeItems: save.data.homeItems, plumbed: save.data.plumbed });
      setTimeout(() => thoughts.say(`浴室裝好基本的衛浴設備了：${placed ? '馬桶和洗手台已經擺進去' : ''}${placed && stored ? '，' : ''}${stored ? `有 ${stored} 件因為位置被占用，先放進倉庫` : ''}。`), 6000);
    }
  }
  plumbOldBaths();
  function finish(base, k, quiet = false) {
    const x = EXPANSIONS[base][k];
    reserve(base, k);
    realty.addRoom(base, k, layoutFor(base, k));
    markDone(`${base}:${k}`, realty.houseOf(`${base}:${k}`));
    if (E()[base]) delete E()[base][k];
    save.update({ expand: E() });
    save.flush();
    if (quiet) return;
    redraw();
    play('chime');
    thoughts.say(`${x.where}的${x.name}蓋好了！從${x.from || '屋裡'}牆上的新門進去，裡面可以自己布置。`);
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
    const x0 = EXPANSIONS[base]?.[k];
    realty.switchTo(x0?.via ? `${base}:${x0.via}` : base);
    const x = specOf(base, k); // (the doorway in the layout she comes back into)
    const sh = shellOf(save.data.house);
    const east = x?.exit.wall !== 'w';
    world.places.roomDoor = { pos: new THREE.Vector3(H + (east ? sh.x1 - 2.4 : sh.x0 + 2.4), 0, x ? x.exit.at : 0), heading: east ? -Math.PI / 2 : Math.PI / 2 };
    game.travel2('roomDoor', `回到${x?.from || '屋裡'}。`);
  }

  // the join: walking up to it brings the offer (or the way in)
  for (const [base, rooms] of Object.entries(EXPANSIONS)) for (const [k, x] of Object.entries(rooms)) {
    world.interactables.push({
      name: `expand_${base}_${k}`, y: 0, r: 2.8,
      get x() { const sh = shellOf(save.data.house); return H + (x.exit.wall === 'e' ? sh.x1 - 1.6 : sh.x0 + 1.6); },
      get z() { return exitOf(base, k).at; },
      get label() { const st = stateOf(base, k); return st === 'built' ? `進${x.name}` : st === 'busy' ? `${x.name}施工中` : `擴建${x.where}（${x.name}）`; },
      enabled: () => realty.active === parentOf(base, k) && world.isFlat(player.pos),
      run: () => {
        const st = stateOf(base, k);
        if (st === 'built') enter(base, k);
        else if (st === 'none' && x.via && stateOf(base, x.via) !== 'built') thoughts.say(`要先蓋好${EXPANSIONS[base][x.via].name}。`);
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
    if (sigNow() !== decorSig) drawDecor();
    for (const [base, rooms] of Object.entries(E())) for (const [k, s] of Object.entries(rooms)) if (EXPANSIONS[base]?.[k] && s.done != null && clock.total >= s.done) finish(base, k);
  }
  // ---- saves from before the wing (James 2026-12-05) ----
  // A 儲藏室 that was built becomes the wing (its things go back into storage; the door in the main
  // layout stays where it was), one being built carries on as the wing, and a 收藏室 whose door was
  // in the main layout is now reached from the end of the corridor (the wing is put in for free
  // if it was not there). Told by the shape of the save, so it is safe to run on every load.
  function migrateWing() {
    const R = save.data.realty;
    let back = 0;
    let reload = false;
    let refund = 0;
    const mats = {};
    const was = { storage: false, job: false, collection: false };
    const done = [];
    for (const base of Object.keys(EXPANSIONS)) {
      const main = realty.houseOf(base);
      if (!main) continue;
      const rooms = R.rooms?.[base];
      const jobs = E()[base];
      // (the doorway keeps its place; only in an enlarged 正身, where the 浴室's doorway has a place of
      // its own, is it re-seated there and cleared again on the next visit. James 2026-12-06 三合院擴建)
      const rename = () => { for (const e of main.exits || []) if (e.room === 'storage') { e.room = 'bath'; const at = exitOf(base, 'bath').at; if (main.size && e.at !== at) { e.at = at; delete e.clear; } } };
      let touched = false;
      // a 基本款 / 附廚房客廳 house is now sold with its 浴室, so the 900 條 paid there for a
      // 儲藏室 bought nothing: it comes back (the 三合院 and self-built houses got a 1200 條 wing
      // for it, 全配 houses never paid)
      const free = comesWith(base).includes('bath') && !comesWith(base).includes('collection');
      if (rooms?.storage) {
        was.storage = true;
        const live = realty.active === `${base}:storage`;
        for (const r of (live ? save.data.homeItems : rooms.storage.homeItems) || []) { if (!CATALOG[r.id]) continue; save.data.storage[r.id] = (save.data.storage[r.id] || 0) + 1; back++; }
        // partitions and doors the player put up in there: the materials come back
        const old = live ? save.data.house : rooms.storage.house;
        for (const [list2, cost] of [[old?.walls, BUILD_COST.wall], [old?.doors, BUILD_COST.door]]) for (const _ of list2 || []) for (const [m, n] of Object.entries(cost)) mats[m] = (mats[m] || 0) + n;
        if (free) refund += 900;
        const d = layoutFor(base, 'bath');
        delete rooms.storage;
        rooms.bath = d;
        markDone(`${base}:bath`, d.house);
        rename();
        if (live) { R.active = `${base}:bath`; save.data.house = d.house; save.data.homeItems = d.homeItems; if (save.data.styles) save.data.styles.wall = d.wall; reload = true; }
        touched = true;
      }
      if (jobs?.storage) {
        if (free) { refund += 900; was.dropped = true; } // the 浴室 is there the next time the cat walks in (fitOut)
        else if (!rooms?.bath && !jobs.bath) jobs.bath = jobs.storage;
        delete jobs.storage;
        rename();
        was.job = true;
        touched = true;
      }
      const at = (main.exits || []).findIndex((e) => e.room === 'collection');
      if (at >= 0) {
        was.collection = true;
        main.exits.splice(at, 1);
        if (!realty.hasRoom(base, 'bath')) {
          if (!main.exits.some((e) => e.room === 'bath')) main.exits.push({ ...exitOf(base, 'bath'), room: 'bath' });
          realty.addRoom(base, 'bath', layoutFor(base, 'bath'));
          markDone(`${base}:bath`, realty.houseOf(`${base}:bath`));
          if (jobs) delete jobs.bath;
        }
        const wing = realty.houseOf(`${base}:bath`);
        if (!(wing.exits || []).some((e) => e.room === 'collection')) wing.exits = [...(wing.exits || []), { ...exitOf(base, 'collection'), room: 'collection', clear: 1 }];
        touched = true;
      }
      if (touched) done.push(realty.nameOf(base));
    }
    if (!done.length) return;
    if (Object.keys(mats).length) { if (!save.data.mats) save.data.mats = {}; for (const [m, n] of Object.entries(mats)) save.data.mats[m] = (save.data.mats[m] || 0) + n; }
    if (refund) save.addFish(refund);
    const matText = Object.entries(mats).map(([m, n]) => `${MATERIALS[m]?.name || m} ${n}`).join('、');
    save.update({ mats: save.data.mats, realty: R, expand: E(), storage: save.data.storage, house: save.data.house, homeItems: save.data.homeItems, styles: save.data.styles });
    save.flush();
    if (reload) { home.reload(); build.reload(); }
    else if (realty.houseOf(realty.active)?.size) home.applyRoom(); // (a doorway re-seated in the layout that is showing)
    mail?.post({
      id: 'wing-2026-12-05', title: '家裡左邊重新隔好了', from: '施工隊', date: `第 ${clock.day} 天`,
      body: `${done.join('、')}左邊那一側重新隔過了：從牆上的門進去是一條走廊，第一扇門是浴室，${was.collection ? '走到底是收藏室' : '走到底可以再擴建收藏室'}。${was.storage ? `原本的儲藏室改成浴室${back ? `，裡面的 ${back} 樣東西都收進倉庫了` : ''}，置物架搬到走廊的牆上。` : was.dropped ? '施工中的儲藏室不用蓋了，走廊和浴室已經在裡面。' : was.job && !was.collection ? '施工中的儲藏室會直接蓋成走廊和浴室，完工時間不變。' : '走廊的牆上有置物架。'}${matText ? `你在儲藏室裡隔的牆和門拆下來的材料（${matText}）都還給你了。` : ''}馬桶、洗手台、浴缸可以到慢慢房屋附近的衛浴設備行買。這次改建不收錢${refund ? `，而且這間房子現在本來就附浴室，之前付的儲藏室工錢 ${refund} 條小魚乾已經退還給你` : ''}。`,
      gifts: [],
    });
  }
  migrateWing();
  redraw();
  const backLabel = () => `回${EXPANSIONS[realty.base]?.[realty.room]?.from || '屋裡'}`;
  return {
    backLabel,
    update, redraw, openQuote, leave, stateOf, enter,
    // for the job on the whole house (James 2026-12-06 三合院擴建, reno.js): the crew's calendar, the
    // overtime rule, and who is busy on a house
    dueOf, whenText, rushHtml, rush, hoursLeftOf, busyOne,
    setReno: (r) => { reno = r; },
    sites: () => busyMarks.map((g) => g.getWorldPosition(new THREE.Vector3())),
    // for tests
    debug: {
      start, rush: (base, k, hours) => rush(wingJob(base, k), hours), finish: (base, k) => { if (!E()[base]) E()[base] = {}; E()[base][k] = { done: 0 }; finish(base, k); },
      // (James 2026-12-06 三合院擴建) the enlarged house without the job: the next start moves everything
      tier1: () => { save.update({ sanheyuan: { ...(save.data.sanheyuan || {}), tier: 1, job: null } }); save.flush(); location.reload(); },
      specOf, layoutFor,
    },
  };
}
