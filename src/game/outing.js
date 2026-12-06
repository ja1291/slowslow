import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG } from './furniture.js';
import { play } from './sfx.js';

// 帶家人出門約會吃飯 (James 2026-12-06 picked it from five daily 小魚乾 ideas: 「帶拉拉或高市長去城裡的
// 餐廳、咖啡廳…60–200 條。好感度會加成，而且不算進每天的上限，還會留一張合照放進收藏室」; his rule that
// every activity needs a real landmark). The city had no restaurant, so: 慢其林三星餐酒館, a small corner
// restaurant near each home (city.js lots `dine` / `dineY`), pin on the map.
//
//   * Walk up to its door and call 拉拉 or 高市長 out (they must be free: not away, not asleep, not
//     at work). One outing a day.
//   * Three menus: ☕ 下午茶 60 條 (14–17, 1.5 h, 好感 +12), 🍱 家常晚餐 120 條 (17–21, 2 h, +25,
//     飽足), 🥂 紀念套餐 200 條 (18–21, 2.5 h, +40, 飽足、心情). 好感 outside the daily cap.
//   * Each outing leaves a 合照 (a framed photo for the house, a piece per person and menu: 6 in all)
//     in storage — 擺進收藏室 or anywhere — and in the 圖鑑 page 合照. Same pair and menu again: no
//     second frame, the photo just goes to the phone.
export const MENUS = [
  { k: 'tea', icon: '☕', name: '下午茶', price: 60, from: 14 * 60, to: 17 * 60, hours: 1.5, heart: 12, food: 15, fun: 10, bg: ['#f6e3c8', '#e8c9a0'], dish: '鬆餅和拿鐵' },
  { k: 'dinner', icon: '🍱', name: '家常晚餐', price: 120, from: 17 * 60, to: 21 * 60, hours: 2, heart: 25, food: 45, fun: 12, bg: ['#f3d7b6', '#d9a878'], dish: '三杯雞、炒青菜和一鍋湯' },
  { k: 'feast', icon: '🥂', name: '紀念套餐', price: 200, from: 18 * 60, to: 21 * 60, hours: 2.5, heart: 40, food: 60, fun: 20, bg: ['#3b3256', '#7a5a7e'], dish: '牛排、甜點和一杯氣泡飲', night: true },
];
export const WHO = { lala: { name: '拉拉', hair: '#2f2622', top: '#30483a', long: true }, gao: { name: '高市長', hair: '#3a3a3a', top: '#d8d4cd', glasses: true } };
export const photoId = (who, menu) => `date_${who}_${menu}`;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LINES = {
  lala: { tea: ['拉拉把鬆餅切一半給小咪。', '「這間的拿鐵拉花是貓臉耶！」'], dinner: ['拉拉說：「這個三杯雞比我煮的好吃……不要跟市長說。」', '拉拉一直夾菜給小咪。'], feast: ['燭光下，拉拉舉杯：「謝謝你當我的家人。」', '拉拉吃甜點吃到眼睛都瞇起來。'] },
  gao: { tea: ['高市長點了一壺烏龍茶，說咖啡是年輕人的東西。', '市長把鬆餅上的奶油全部刮給小咪。'], dinner: ['高市長吃到一半開始講市政，講到湯都冷了。', '「這間的白飯可以續，很有良心。」市長說。'], feast: ['高市長穿了西裝來，還打了領帶。', '市長舉杯：「敬我們家最努力的成員。」'] },
};

// the photo: the two of them at the table (drawn, cached by person and menu)
const pics = {};
export function datePhoto(who, menuKey) {
  const key = `${who}_${menuKey}`;
  if (pics[key]) return pics[key];
  const M = MENUS.find((m) => m.k === menuKey);
  const P = WHO[who];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 200;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 200);
  grd.addColorStop(0, M.bg[0]);
  grd.addColorStop(1, M.bg[1]);
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 200);
  // a window / string lights behind
  if (M.night) { for (let i = 0; i < 12; i++) { g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(14 + i * 21, 22 + Math.sin(i) * 6, 3, 0, Math.PI * 2); g.fill(); } }
  else { g.fillStyle = '#ffffff66'; g.fillRect(150, 18, 80, 60); g.strokeStyle = '#a0805a'; g.lineWidth = 3; g.strokeRect(150, 18, 80, 60); g.beginPath(); g.moveTo(190, 18); g.lineTo(190, 78); g.stroke(); }
  // the person
  g.fillStyle = P.top;
  g.beginPath(); g.ellipse(80, 168, 38, 44, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = P.hair;
  if (P.long) { g.beginPath(); g.ellipse(80, 88, 30, 30, 0, 0, Math.PI * 2); g.fill(); g.fillRect(50, 88, 11, 42); g.fillRect(99, 88, 11, 42); } // long hair down both sides
  g.fillStyle = '#f2d4bd';
  g.beginPath(); g.arc(80, 94, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = P.hair;
  g.beginPath(); g.arc(80, 86, 24, Math.PI * 1.05, Math.PI * 1.95); g.fill();
  g.fillStyle = '#2a2222';
  for (const x of [72, 88]) { g.beginPath(); g.arc(x, 96, 2.4, 0, Math.PI * 2); g.fill(); }
  if (P.glasses) { g.strokeStyle = '#2a2222'; g.lineWidth = 1.6; for (const x of [72, 88]) { g.beginPath(); g.arc(x, 96, 6, 0, Math.PI * 2); g.stroke(); } }
  g.strokeStyle = '#c0605a'; g.lineWidth = 2; g.beginPath(); g.arc(80, 102, 6, 0.2, Math.PI - 0.2); g.stroke();
  g.fillStyle = '#efa8a0aa'; for (const x of [64, 96]) { g.beginPath(); g.arc(x, 103, 4, 0, Math.PI * 2); g.fill(); }
  // 小咪 (grey tabby) beside
  g.fillStyle = '#a8a8ae';
  g.beginPath(); g.ellipse(172, 160, 30, 26, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(172, 122, 22, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(172 + s * 20, 112); g.lineTo(172 + s * 14, 94); g.lineTo(172 + s * 6, 106); g.fill(); }
  g.strokeStyle = '#5a5a60'; g.lineWidth = 3; for (const y of [114, 120]) { g.beginPath(); g.moveTo(162, y - 8); g.lineTo(166, y); g.stroke(); g.beginPath(); g.moveTo(182, y - 8); g.lineTo(178, y); g.stroke(); }
  g.fillStyle = '#2a2222'; for (const x of [165, 179]) { g.beginPath(); g.arc(x, 124, 2.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#e88a9a'; g.beginPath(); g.arc(172, 130, 2.4, 0, Math.PI * 2); g.fill();
  // the table and the food
  g.fillStyle = '#8a5a3a';
  g.fillRect(0, 170, 256, 30);
  g.font = '26px sans-serif';
  g.textAlign = 'center';
  g.fillText({ tea: '🥞☕', dinner: '🍗🥬🍲', feast: '🥩🍰🥂' }[menuKey], 128, 188);
  g.fillStyle = '#ffffffcc';
  g.font = 'bold 13px "Noto Sans TC", "PingFang TC", sans-serif';
  g.textAlign = 'right';
  g.fillText(`慢其林三星餐酒館・${M.name}`, 248, 14);
  pics[key] = c;
  return c;
}

// the 合照 frames (decor; only from an outing)
for (const who of Object.keys(WHO)) {
  for (const m of MENUS) {
    CATALOG[photoId(who, m.k)] = {
      name: `和${WHO[who].name}的${m.name}合照`, price: 0, sold: [], gift: true, date: true, cat: 'small', small: true, points: m.k === 'feast' ? 12 : 8, w: 1.0, d: 0.5,
      desc: `在慢其林三星餐酒館吃${m.name}那天拍的。${m.dish}。`,
      build(g) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.82, 0.08), toon(m.k === 'feast' ? '#c9a440' : '#b88a5c'));
        f.position.set(0, 0.5, 0);
        f.rotation.x = -0.15;
        f.castShadow = true;
        g.add(f);
        const tex = new THREE.CanvasTexture(datePhoto(who, m.k));
        tex.colorSpace = THREE.SRGBColorSpace;
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.67), new THREE.MeshBasicMaterial({ map: tex }));
        p.position.set(0, 0.5 + 0.006, 0.045);
        p.rotation.x = -0.15;
        g.add(p);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.35), toon('#8a6a4a'));
        leg.position.set(0, 0.25, -0.2);
        leg.rotation.x = 0.4;
        g.add(leg);
      },
      solids: [], use: null,
    };
  }
}
export const DATE_PHOTOS = Object.keys(WHO).flatMap((who) => MENUS.map((m) => ({ who, menu: m, id: photoId(who, m.k) })));

const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function signTex(text) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#6a3f2e'; g.fillRect(0, 0, 384, 96);
  g.fillStyle = '#ffe9c2';
  g.font = 'bold 40px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 192, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a warm corner restaurant: big windows, a wooden awning, tables outside with an umbrella, warm lights
function drawShop(scene, city, world, l, door) {
  const g = new THREE.Group();
  g.position.set(l.x, 0, l.z);
  g.rotation.y = Math.atan2(-l.nx, -l.nz);
  scene.add(g);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9cdb8' }));
  ground.position.y = 0.03;
  g.add(ground);
  const brick = toon('#b8664a');
  const wood = toon('#7a4e32');
  const cream = toon('#f4ead8');
  const [W, D, H] = [14, 8, 5.8];
  const zc = -1.5;
  add(g, B(W, H, 0.4), brick, 0, H / 2, zc - D / 2 + 0.2);
  for (const sx of [-1, 1]) add(g, B(0.4, H, D), brick, sx * (W / 2 - 0.2), H / 2, zc);
  add(g, B(W + 0.6, 0.45, D + 0.6), wood, 0, H + 0.22, zc);
  add(g, B(W, 1.6, 0.4), brick, 0, H - 0.8, zc + D / 2 - 0.2);
  add(g, B(W - 0.8, 0.1, D - 0.8), toon('#a98a68'), 0, 0.08, zc);
  const glass = new THREE.MeshLambertMaterial({ color: '#ffe2a8', transparent: true, opacity: 0.45, emissive: '#5a3a10' });
  for (const sx of [-1, 1]) { const m = add(g, B(5, H - 2.6, 0.1), glass, sx * 4.2, (H - 2.4) / 2 + 0.2, zc + D / 2 - 0.1); m.castShadow = false; }
  for (const x of [-6.8, -1.6, 1.6, 6.8]) add(g, B(0.3, H - 1.6, 0.3), wood, x, (H - 1.6) / 2, zc + D / 2 - 0.1);
  const awn = add(g, B(W + 0.4, 0.15, 1.8), toon('#2f5a46'), 0, H - 1.9, zc + D / 2 + 0.8);
  awn.rotation.x = 0.3;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.3), new THREE.MeshBasicMaterial({ map: signTex('慢其林三星餐酒館') }));
  sign.position.set(0, H - 0.8, zc + D / 2 + 0.02);
  g.add(sign);
  // inside: two tables with lamps
  for (const x of [-4.2, 4.2]) {
    add(g, new THREE.CylinderGeometry(0.9, 0.9, 0.1, 16), cream, x, 1.5, zc + 1);
    add(g, new THREE.CylinderGeometry(0.12, 0.2, 1.45, 8), wood, x, 0.75, zc + 1);
    add(g, new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd98a' }), x, 3.4, zc + 1);
  }
  // outside: a table with an umbrella and two chairs
  const ox = 4.6;
  const oz = zc + D / 2 + 2.6;
  add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.08, 16), cream, ox, 1.4, oz);
  add(g, new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), wood, ox, 1.6, oz);
  add(g, new THREE.ConeGeometry(1.8, 0.7, 10), toon('#e6d2a8'), ox, 3.3, oz);
  for (const s of [-1, 1]) add(g, B(0.6, 0.9, 0.6), wood, ox + s * 1.2, 0.45, oz);
  // a menu board
  const board = add(g, B(1.0, 1.4, 0.1), toon('#2f3a34'), -2.6, 0.85, zc + D / 2 + 1.3);
  board.rotation.x = -0.2;
  g.updateMatrixWorld(true);
  const c = new THREE.Vector3(0, 0, zc).applyMatrix4(g.matrixWorld);
  const ex = Math.abs(Math.cos(g.rotation.y)) * W / 2 + Math.abs(Math.sin(g.rotation.y)) * D / 2;
  const ez = Math.abs(Math.sin(g.rotation.y)) * W / 2 + Math.abs(Math.cos(g.rotation.y)) * D / 2;
  city.addColliders([{ min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, H, c.z + ez), enabled: true }]);
  const front = new THREE.Vector3(-0.5, 0, zc + D / 2 + 2).applyMatrix4(g.matrixWorld);
  world.interactables.push({ name: l.purpose, x: front.x, z: front.z, y: 0, r: 4, get label() { return door.label(); }, run: () => door.open() });
  return { name: '慢其林三星餐酒館', x: front.x, z: front.z, kind: 'food', major: false };
}

const css = `
.outing { position: fixed; inset: 0; z-index: 45; display: none; align-items: center; justify-content: center; background: rgba(43,45,51,0.28); }
.outing.show { display: flex; }
.outing .card { width: min(430px, calc(94vw / var(--vz, 1))); max-height: calc(88vh / var(--vz, 1)); overflow: auto; background: #fff8f0; border-radius: 20px; padding: 14px 16px 16px; box-shadow: 0 12px 34px rgba(43,45,51,0.25); font-size: 14px; color: #4a3226; }
.outing h3 { margin: 0 0 2px; font-size: 18px; display: flex; justify-content: space-between; align-items: center; }
.outing .sub { font-size: 12px; opacity: 0.75; margin-bottom: 8px; line-height: 1.45; }
.outing .who { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
.outing .who button { border: 0; border-radius: 14px; padding: 10px; font: inherit; color: inherit; background: #f6e2d2; cursor: pointer; }
.outing .who button.on { background: #e39a7a; color: #fff; }
.outing .who button:disabled { opacity: 0.45; cursor: default; }
.outing .menu { display: flex; align-items: center; gap: 10px; width: 100%; border: 0; border-radius: 14px; padding: 8px 10px; margin-bottom: 6px; font: inherit; color: inherit; background: #f8eadc; cursor: pointer; text-align: left; }
.outing .menu:disabled { opacity: 0.45; cursor: default; }
.outing .menu .ic { font-size: 28px; }
.outing .menu span.t { flex: 1; line-height: 1.35; }
.outing .menu small { opacity: 0.75; }
.outing .menu b.p { white-space: nowrap; }
.outing .photo { display: block; margin: 8px auto; width: 256px; max-width: 100%; border: 6px solid #fff; border-radius: 6px; box-shadow: 0 4px 14px #0003; transform: rotate(-2deg); }
.outing .big { display: block; margin: 10px auto 0; min-width: 160px; min-height: 44px; font-size: 16px; }
.outing .bar { height: 10px; border-radius: 5px; background: #efe3d6; overflow: hidden; margin: 10px 0; }
.outing .bar i { display: block; height: 100%; width: 0; background: #e39a7a; }
`;

export function createOuting(scene, { city, world, save, clock, needs, thoughts, affinity, phone, lala, gao, give, onChange }) {
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const el = document.createElement('div');
  el.className = 'outing';
  document.body.appendChild(el);
  const S = () => {
    if (!save.data.outing) save.update({ outing: { day: 0, n: 0, photos: [], spent: 0 } });
    const s = save.data.outing;
    s.photos = s.photos || [];
    return s;
  };
  const persist = () => { save.update({ outing: S() }); onChange?.(); };
  const people = { lala, gao };
  const doneToday = () => S().day === clock.day;
  // why someone can't come out now ('' = free)
  const busy = (who) => { const p = people[who]; if (!p) return '不在'; if (p.away) return who === 'gao' ? '在上班或出門了' : '出門了'; if (p.asleep) return '在睡覺'; return ''; };
  const menuOpen = (m) => clock.dayMin >= m.from && clock.dayMin < m.to;
  let chosen = 'lala';
  let busyNow = false;

  const door = {
    label: () => (doneToday() ? '慢其林三星餐酒館（今天已經約過了）' : '慢其林三星餐酒館・約家人出來吃飯'),
    open: () => show(),
  };
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  function show() {
    if (busyNow) return;
    const fish = save.data.fish || 0;
    const done = doneToday();
    if (busy(chosen) && !busy(chosen === 'lala' ? 'gao' : 'lala')) chosen = chosen === 'lala' ? 'gao' : 'lala';
    el.innerHTML = `<div class="card"><h3><span>🍽️ 慢其林三星餐酒館</span><button class="chip" data-x>關閉</button></h3>
      <div class="sub">打電話約家人出來吃一頓。一起吃飯的好感度不算每天的上限，每次都會拍一張合照（相框放進倉庫，可以擺在收藏室）。一天約一次。${done ? '<br><b style="color:#c0504d">今天已經約過了，明天再來。</b>' : ''}</div>
      <div class="who">${Object.entries(WHO).map(([k, p]) => { const b = busy(k); return `<button data-w="${k}" class="${chosen === k ? 'on' : ''}" ${b || done ? 'disabled' : ''}>${k === 'lala' ? '👩' : '👨'} 約${p.name}<br><small>${b || `好感 ♥${affinity.heartsOf?.(k) ?? ''}`}</small></button>`; }).join('')}</div>
      ${MENUS.map((m) => { const ok = !done && !busy(chosen) && menuOpen(m) && fish >= m.price; const have = S().photos.includes(photoId(chosen, m.k)); return `<button class="menu" data-m="${m.k}" ${ok ? '' : 'disabled'}><span class="ic">${m.icon}</span><span class="t"><b>${m.name}</b>・${m.dish}<br><small>${hhmm(m.from)}～${hhmm(m.to)}・${m.hours} 小時・好感 +${m.heart}${have ? '・合照已收集' : '・新合照'}</small></span><b class="p">🐟 ${m.price}</b></button>`; }).join('')}
      <div class="sub" style="text-align:center;margin-top:6px">現在 ${hhmm(Math.floor(clock.dayMin))}・持有 ${fish} 條・合照 ${S().photos.length}/${DATE_PHOTOS.length}</div></div>`;
    el.querySelector('[data-x]').onclick = () => el.classList.remove('show');
    el.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { chosen = b.dataset.w; show(); }; });
    el.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => go(MENUS.find((m) => m.k === b.dataset.m)); });
    el.classList.add('show');
  }

  function go(m) {
    const who = chosen;
    if (doneToday() || busy(who) || !menuOpen(m) || (save.data.fish || 0) < m.price) { show(); return; }
    save.addFish(-m.price);
    play('pay');
    const s = S();
    s.day = clock.day;
    s.spent = (s.spent || 0) + m.price;
    persist();
    busyNow = true;
    const P = WHO[who];
    const lines = [`打電話給${P.name}：「出來吃飯！我請客！」`, `${P.name}到了，找了靠窗的位子。`, ...LINES[who][m.k], '吃飽了，請服務生幫忙拍一張合照。'];
    el.innerHTML = `<div class="card"><h3><span>${m.icon} 和${P.name}的${m.name}</span></h3>
      <p class="sub" style="text-align:center;font-size:14px;min-height:42px" data-l></p><div class="bar"><i></i></div></div>`;
    play('doorbell');
    const line = el.querySelector('[data-l]');
    const fill = el.querySelector('.bar i');
    const T = 9000;
    const t0 = performance.now();
    let k0 = -1;
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / T);
      fill.style.width = `${k * 100}%`;
      const i = Math.min(lines.length - 1, Math.floor(k * lines.length));
      if (i !== k0) { k0 = i; line.textContent = lines[i]; if (i === 2) play('eat'); }
      if (k < 1) requestAnimationFrame(tick); else finish(who, m);
    };
    requestAnimationFrame(tick);
  }

  function finish(who, m) {
    const s = S();
    const P = WHO[who];
    save.data.clock.min += Math.round(m.hours * 60);
    const got = affinity.add(who, m.heart, '', true);
    needs?.bump('food', m.food);
    needs?.bump('fun', m.fun);
    s.n = (s.n || 0) + 1;
    const id = photoId(who, m.k);
    const fresh = !s.photos.includes(id);
    if (fresh) { s.photos.push(id); give?.({ kind: 'furniture', key: id, n: 1 }); }
    persist();
    busyNow = false;
    play('shutter');
    setTimeout(() => play('love'), 300);
    const url = datePhoto(who, m.k).toDataURL();
    el.innerHTML = `<div class="card"><h3><span>📸 合照</span></h3>
      <img class="photo" src="${url}" alt="">
      <p style="text-align:center"><b>和${P.name}的${m.name}</b><br>${P.name}好感 +${got}（不算每日上限）・飽足 +${m.food}・心情 +${m.fun}</p>
      <p class="sub" style="text-align:center">${fresh ? `「${CATALOG[id].name}」放進倉庫了，布置的時候可以擺在收藏室或家裡任何地方。圖鑑「合照」新增一張。` : '這張合照已經有相框了，照片傳到手機裡。'}</p>
      <button class="chip buy big" data-ok>好</button></div>`;
    el.querySelector('[data-ok]').onclick = () => el.classList.remove('show');
    thoughts?.say(pick([`和${P.name}吃得好飽。`, `今天跟${P.name}出來吃飯，好開心。`]));
    setTimeout(() => phone?.receive?.(who, who === 'lala' ? pick(['今天好開心🥹 下次換我請！', '照片拍得好可愛，設成桌布了📸', '吃太飽了……要散步回家']) : pick(['今天的飯不錯。下次再約。', '照片洗出來了，市長很上相。', '謝謝招待，市府會記得你的貢獻。'])), 4000);
    onChange?.();
  }

  const places = city.lots.filter((q) => q.purpose === 'dine' || q.purpose === 'dineY').map((l) => drawShop(scene, city, world, l, door));
  return { places: () => places, show, get open() { return el.classList.contains('show'); }, debug: { S, busy, finish: (who = 'lala', k = 'tea') => finish(who, MENUS.find((m) => m.k === k)) } };
}

