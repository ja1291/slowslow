import * as THREE from 'three';
import { toon } from '../parts.js';
import { CATALOG } from './furniture.js';
import { thumbOf } from './shop.js';
import { play } from './sfx.js';

// 家電保養 (James 2026-12-06 picked it from five daily 小魚乾 ideas, asked 「家電保養頻率請評估如何設計合理」
// and took the proposal as it was, 「好 冷氣可以賣」):
//
//   * Only the appliances placed in the family's house count (every room of it; a let house has the
//     landlord's repairs instead). Each kind counts once.
//   * Each has its own cycle, ±30% so they don't all go on one day: 7–10 days for the busy ones,
//     12–14 for the middling, 20 for the quiet ones. A newly seen one has 7 days of 保固 first.
//   * A fix costs 8% of its price, 5–25 條. At most 3 waiting at once and 80 條 of new issues a week
//     (a week = game days 1–7, 8–14, …); one that would go over waits a day.
//   * A new issue: 拉拉 texts about it and a 🔧 shows over the appliance. 2 days of grace, then 舒適度
//     −1 a day, at most −6 each and −20 in all. Fixing gives it back at once. Nothing stops working.
//   * Nothing waiting (and at least one appliance at home): 舒適度 +5「家電都很順」(James: the comfort
//     rewards went up with it).
//   * Fix it at the appliance (walk up: 保養), or all at once at 慢慢水電行 (a shop near each home);
//     there 芳姐 can also be asked to call the 師傅 every morning at 07:00 (the money comes out the same).
export const UPKEEP = { warranty: 7, grace: 2, each: 6, total: 20, bonus: 5, maxOpen: 3, weekCap: 80, rate: 0.08, min: 5, max: 25 };
export const APPLIANCES = {
  robotVac: { cycle: 7, issue: '毛刷纏滿貓毛', line: '掃地機器人卡住了，刷子上全是小咪的毛😂', done: '毛刷清乾淨，又開始嗡嗡轉了。' },
  purifier: { cycle: 8, issue: '濾網該換了', line: '空氣清淨機的燈變紅色了，好像要換濾網。', done: '換上新濾網，空氣香香的。' },
  splitAC: { cycle: 9, issue: '濾網要清洗', line: '冷氣吹起來有點霉味……該洗冷氣了吧？', done: '冷氣洗好了，吹出來的風乾乾淨淨。' },
  dishwasher: { cycle: 9, issue: '濾網卡了菜渣', line: '洗碗機洗不乾淨，碗上還有飯粒。', done: '濾網清好，碗洗得亮晶晶。' },
  washer: { cycle: 10, issue: '洗衣槽要清潔', line: '洗衣機洗完的衣服有怪味道😣', done: '洗衣槽清乾淨了，衣服香香的。' },
  gasStove: { cycle: 12, issue: '爐頭不太好點火', line: '瓦斯爐要按好幾次才點得起來。', done: '爐頭通好了，一點就著。' },
  fridge: { cycle: 13, issue: '冷凍庫結霜', line: '冰箱冷凍庫都結冰了，門快關不起來。', done: '除霜好了，冰箱安靜下來了。' },
  waterHeater: { cycle: 14, issue: '洗澡水不太熱', line: '熱水器好像怪怪的，洗澡水不太熱🥶', done: '熱水器換了電池，熱水又來了。' },
  oven: { cycle: 14, issue: '烤盤有焦垢', line: '小烤箱一開就有焦味……', done: '烤箱刷乾淨了，不會再冒煙。' },
  bigTv: { cycle: 20, issue: '畫面有點閃', line: '電視畫面一直閃，市長說要拍兩下。', done: '電視接頭重新插好，畫面清楚了。' },
  fan: { cycle: 20, issue: '轉起來喀喀響', line: '電風扇轉起來喀喀喀的。', done: '電風扇上了油，安安靜靜地轉。' },
  riceCooker: { cycle: 20, issue: '開關跳不起來', line: '電鍋的開關跳不起來，飯差點燒焦。', done: '電鍋的開關修好了。' },
};
export const fixCost = (id) => Math.max(UPKEEP.min, Math.min(UPKEEP.max, Math.round((CATALOG[id]?.price || 0) * UPKEEP.rate)));
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function signTex(text, bg, fg = '#fff') {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 384, 96);
  g.fillStyle = fg;
  g.font = 'bold 46px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 192, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// the shop: an old-style 水電行 with a roller shutter half up, pipes and a water heater in the front
function drawShop(scene, city, world, l, door) {
  const g = new THREE.Group();
  g.position.set(l.x, 0, l.z);
  g.rotation.y = Math.atan2(-l.nx, -l.nz);
  scene.add(g);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d2cdc4' }));
  ground.position.y = 0.03;
  g.add(ground);
  const wall = toon('#dfe3e6');
  const blue = toon('#3f78b5');
  const [W, D, H] = [12, 8, 5.6];
  const zc = -1;
  add(g, B(W, H, 0.4), wall, 0, H / 2, zc - D / 2 + 0.2);
  for (const sx of [-1, 1]) add(g, B(0.4, H, D), wall, sx * (W / 2 - 0.2), H / 2, zc);
  add(g, B(W + 0.4, 0.4, D + 0.4), toon('#9aa3ab'), 0, H + 0.2, zc);
  add(g, B(W, 1.5, 0.4), wall, 0, H - 0.75, zc + D / 2 - 0.2);
  add(g, B(W - 0.8, 0.1, D - 0.8), toon('#c9c4ba'), 0, 0.08, zc);
  // the shutter, rolled half up
  for (let i = 0; i < 6; i++) add(g, B(W - 0.9, 0.22, 0.08), toon(i % 2 ? '#b9c0c6' : '#aab2b9'), 0, H - 1.6 - i * 0.24, zc + D / 2 - 0.1);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.3), new THREE.MeshBasicMaterial({ map: signTex('慢慢水電行', '#3f78b5') }));
  sign.position.set(0, H - 0.75, zc + D / 2 + 0.02);
  g.add(sign);
  // a rack of pipes, a water heater and a coil of hose out front
  for (let i = 0; i < 5; i++) { const p = add(g, new THREE.CylinderGeometry(0.1, 0.1, 3, 8), toon(i % 2 ? '#e6e6e6' : '#d8d2c0'), -4 + i * 0.3, 1.5, zc + D / 2 + 0.6); p.rotation.x = 0.15; }
  add(g, B(1.0, 1.6, 0.45), toon('#f2f2ef'), -1.6, 2.2, zc + D / 2 - 0.4);
  add(g, B(0.5, 0.25, 0.02), new THREE.MeshBasicMaterial({ color: '#ffb35c' }), -1.6, 2.0, zc + D / 2 - 0.16);
  add(g, new THREE.TorusGeometry(0.45, 0.12, 8, 18), blue, 3.2, 0.25, zc + D / 2 + 0.7).rotation.x = Math.PI / 2;
  add(g, B(1.6, 1.0, 1.0), toon('#8a6a4a'), 1.4, 0.5, zc + D / 2 - 1); // the counter
  g.updateMatrixWorld(true);
  const c = new THREE.Vector3(0, 0, zc).applyMatrix4(g.matrixWorld);
  const ex = Math.abs(Math.cos(g.rotation.y)) * W / 2 + Math.abs(Math.sin(g.rotation.y)) * D / 2;
  const ez = Math.abs(Math.sin(g.rotation.y)) * W / 2 + Math.abs(Math.cos(g.rotation.y)) * D / 2;
  city.addColliders([{ min: new THREE.Vector3(c.x - ex, 0, c.z - ez), max: new THREE.Vector3(c.x + ex, H, c.z + ez), enabled: true }]);
  const front = new THREE.Vector3(0, 0, zc + D / 2 + 2).applyMatrix4(g.matrixWorld);
  world.interactables.push({ name: l.purpose, x: front.x, z: front.z, y: 0, r: 4, get label() { return door.label(); }, run: () => door.open() });
  return { name: '慢慢水電行', x: front.x, z: front.z, kind: 'shop', major: false };
}

const css = `
.upkeep { position: fixed; inset: 0; z-index: 45; display: none; align-items: center; justify-content: center; background: rgba(43,45,51,0.28); }
.upkeep.show { display: flex; }
.upkeep .card { width: min(430px, calc(94vw / var(--vz, 1))); max-height: calc(88vh / var(--vz, 1)); overflow: auto; background: #f6f9fc; border-radius: 20px; padding: 14px 16px 16px; box-shadow: 0 12px 34px rgba(43,45,51,0.25); font-size: 14px; color: #2f3b47; }
.upkeep h3 { margin: 0 0 2px; font-size: 18px; display: flex; justify-content: space-between; align-items: center; }
.upkeep .sub { font-size: 12px; opacity: 0.75; margin-bottom: 8px; line-height: 1.45; }
.upkeep .it { display: flex; align-items: center; gap: 10px; background: #e6eef6; border-radius: 14px; padding: 6px 10px; margin-bottom: 6px; }
.upkeep .it img { width: 46px; height: 46px; }
.upkeep .it span { flex: 1; line-height: 1.35; }
.upkeep .it small { opacity: 0.75; }
.upkeep .it .bad { color: #c0504d; }
.upkeep .big { display: block; margin: 10px auto 0; min-width: 170px; min-height: 44px; font-size: 16px; }
.upkeep label { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; margin-top: 10px; background: #eef2e6; border-radius: 12px; padding: 8px 10px; }
`;

export function createUpkeep(scene, { city, world, save, clock, home, realty, phone, thoughts, inFamily, onComfort, onChange }) {
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const el = document.createElement('div');
  el.className = 'upkeep';
  document.body.appendChild(el);
  const S = () => {
    if (!save.data.upkeep) save.update({ upkeep: { next: {}, open: {}, week: -1, spent: 0, day: 0, auto: false, fixed: 0, paid: 0 } });
    const s = save.data.upkeep;
    s.next = s.next || {};
    s.open = s.open || {};
    return s;
  };
  const persist = () => { save.update({ upkeep: S() }); onChange?.(); };

  // the family house's layouts (every room of it), as kitchenlife.js finds them
  function layouts() {
    const R = save.data.realty || {};
    const f = realty?.family || 'home';
    const now = realty?.active || 'home';
    const mainData = f === 'home' ? R.homeData : f === 'basement' ? save.data.basement?.roomData : R.owned?.[f]?.data;
    const out = [{ id: f, items: now === f ? save.data.homeItems : mainData?.homeItems }];
    for (const [room, d] of Object.entries(R.rooms?.[f] || {})) { const id = `${f}:${room}`; out.push({ id, items: now === id ? save.data.homeItems : d?.homeItems }); }
    return out;
  }
  const atHome = () => { const kinds = new Set(); for (const L of layouts()) for (const r of L.items || []) if (!r.preview && APPLIANCES[r.id]) kinds.add(r.id); return [...kinds]; };
  const week = () => Math.floor((clock.day - 1) / 7);
  const openList = () => Object.entries(S().open).map(([id, o]) => ({ id, ...o, name: CATALOG[id]?.name || id, ...APPLIANCES[id] }));

  // 舒適度: −1 a day after the grace, −6 each, −20 in all; +5 with nothing waiting
  function comfort() {
    const have = atHome();
    if (!have.length) return 0;
    const open = openList().filter((o) => have.includes(o.id));
    if (!open.length) return UPKEEP.bonus;
    const pen = open.reduce((a, o) => a + Math.min(UPKEEP.each, Math.max(0, clock.day - o.day - UPKEEP.grace)), 0);
    return -Math.min(UPKEEP.total, pen);
  }

  // the morning round (07:00, or the first hour after it the game sees)
  function daily() {
    const s = S();
    if (s.day === clock.day) return;
    s.day = clock.day;
    if (s.week !== week()) { s.week = week(); s.spent = 0; }
    const have = atHome();
    // appliances that left the house take their issue along
    for (const id of Object.keys(s.open)) if (!have.includes(id)) delete s.open[id];
    const born = [];
    for (const id of have) {
      const A = APPLIANCES[id];
      if (s.next[id] == null) {
        // first seen: the 保固 week, then somewhere in its first cycle (an old save's appliances spread out)
        s.next[id] = clock.day + UPKEEP.warranty + Math.floor(Math.random() * A.cycle);
        continue;
      }
      if (clock.day < s.next[id] || s.open[id]) continue;
      const cost = fixCost(id);
      if (Object.keys(s.open).length >= UPKEEP.maxOpen || s.spent + cost > UPKEEP.weekCap) { s.next[id] = clock.day + 1; continue; }
      s.open[id] = { day: clock.day, cost };
      s.spent += cost;
      s.next[id] = clock.day + Math.max(3, Math.round(A.cycle * (0.7 + Math.random() * 0.6)));
      born.push(id);
    }
    persist();
    // 芳姐 calls the 師傅 (when asked to, and when there's the money)
    if (s.auto && Object.keys(s.open).length) {
      const got = fixAll(true);
      if (got.length) { phone?.receive?.('lala', `芳姐一早就叫師傅來修好了${got.map((o) => o.name).join('、')}，花了 ${got.reduce((a, o) => a + o.cost, 0)} 條。`); return; }
    }
    if (born.length) {
      const o = APPLIANCES[born[0]];
      setTimeout(() => phone?.receive?.('lala', born.length > 1 ? `${o.line}還有${born.slice(1).map((id) => CATALOG[id]?.name).join('、')}也怪怪的。` : o.line), 2500);
    }
    onComfort?.();
  }
  clock.onHour(() => { if (clock.hour >= 7) daily(); });
  setTimeout(() => { if (clock.hour >= 7) daily(); }, 4000);

  function fix(id, quiet = false) {
    const s = S();
    const o = s.open[id];
    if (!o) return false;
    if ((save.data.fish || 0) < o.cost) { if (!quiet) thoughts.say(`修${CATALOG[id]?.name}要 ${o.cost} 條，小魚乾不夠。`); return false; }
    save.addFish(-o.cost);
    delete s.open[id];
    s.fixed = (s.fixed || 0) + 1;
    s.paid = (s.paid || 0) + o.cost;
    persist();
    onComfort?.();
    if (!quiet) { play('hammer', 2); play('pay'); thoughts.say(`${APPLIANCES[id].done}（${o.cost} 條）`); }
    return true;
  }
  function fixAll(quiet = false) {
    const got = [];
    for (const o of openList().sort((a, b) => a.day - b.day)) if (fix(o.id, true)) got.push(o);
    if (got.length && !quiet) { play('hammer', 3); play('pay'); thoughts.say(`師傅一次修好了${got.map((o) => o.name).join('、')}，一共 ${got.reduce((a, o) => a + o.cost, 0)} 條。`); }
    return got;
  }

  // ---- 🔧 over an appliance waiting for a fix, in the room the cat is in; walk up to fix it ----
  const wrenchTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e08a2a'; g.lineWidth = 4; g.stroke();
    g.font = '34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🔧', 32, 35);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const marks = new Map(); // id → { sprite, item }
  const tmp = new THREE.Vector3();
  function syncMarks() {
    const want = new Map();
    if (inFamily()) for (const o of openList()) { const p = home.placedOf(o.id)[0]; if (p) want.set(o.id, p); }
    for (const [id, m] of marks) {
      if (want.has(id) && want.get(id) === m.p) continue;
      m.sprite.removeFromParent();
      const i = world.interactables.indexOf(m.item);
      if (i >= 0) world.interactables.splice(i, 1);
      marks.delete(id);
    }
    for (const [id, p] of want) {
      if (marks.has(id)) continue;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: wrenchTex, depthTest: false }));
      sp.scale.setScalar(0.9);
      sp.renderOrder = 10;
      const box = new THREE.Box3().setFromObject(p.group);
      sp.position.set(0, box.max.y - p.group.position.y + 0.7, 0);
      p.group.add(sp);
      p.group.getWorldPosition(tmp);
      const item = { name: 'upkeep', x: tmp.x, z: tmp.z, y: 0, r: 2.8, get label() { const o = S().open[id]; return o ? `🔧 保養${CATALOG[id]?.name}（${o.cost} 條）` : ''; }, enabled: () => !!S().open[id] && !home.editing, run: () => fix(id) };
      world.interactables.push(item);
      marks.set(id, { sprite: sp, item, p });
    }
  }
  setInterval(syncMarks, 700);

  // ---- 慢慢水電行 ----
  const door = {
    label: () => { const n = Object.keys(S().open).length; return n ? `慢慢水電行・叫師傅（${n} 件待修）` : '慢慢水電行（家電保養）'; },
    open: () => show(),
  };
  function show() {
    const s = S();
    const have = atHome();
    const open = openList().filter((o) => have.includes(o.id));
    const total = open.reduce((a, o) => a + o.cost, 0);
    const pen = -Math.min(0, comfort());
    el.innerHTML = `<div class="card"><h3><span>🔧 慢慢水電行</span><button class="chip" data-x>關閉</button></h3>
      <div class="sub">老闆：「家電用久了總會有點小毛病，早點修，住得舒服。」<br>家裡的家電 ${have.length} 台・本週保養 ${s.week === week() ? s.spent : 0}/${UPKEEP.weekCap} 條・${open.length ? `舒適度 −${pen}` : have.length ? `都很順，舒適度 +${UPKEEP.bonus}` : '家裡還沒有家電'}</div>
      ${open.length ? open.map((o) => { const late = clock.day - o.day; return `<div class="it"><img src="${thumbOf('item', o.id)}" alt=""><span><b>${o.name}</b>：${o.issue}<br><small class="${late > UPKEEP.grace ? 'bad' : ''}">${late > UPKEEP.grace ? `已經 ${late} 天，舒適度 −${Math.min(UPKEEP.each, late - UPKEEP.grace)}` : `${UPKEEP.grace - late + 1} 天內修好不會扣舒適度`}</small></span><button class="chip buy" data-f="${o.id}">${o.cost} 條</button></div>`; }).join('')
        + `<button class="chip buy big" data-all>全部修好（${total} 條）</button>`
        : '<div class="sub" style="text-align:center;font-size:14px">家裡的家電都好好的 👍</div>'}
      <label><input type="checkbox" data-auto ${s.auto ? 'checked' : ''}><span>請芳姐每天早上 07:00 幫忙叫師傅（有待修的就修，費用照算）</span></label>
      <div class="sub" style="margin-top:8px">也可以走到家裡那台家電旁邊直接保養。每台家電大約 7～20 天要保養一次，新買的有 7 天保固。</div></div>`;
    el.querySelector('[data-x]').onclick = () => el.classList.remove('show');
    el.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { fix(b.dataset.f); show(); }; });
    el.querySelector('[data-all]')?.addEventListener('click', () => { fixAll(); show(); });
    el.querySelector('[data-auto]').onchange = (e) => { S().auto = e.target.checked; persist(); };
    el.classList.add('show');
  }

  const places = city.lots.filter((q) => q.purpose === 'plumber' || q.purpose === 'plumberY').map((l) => drawShop(scene, city, world, l, door));
  return {
    places: () => places, comfort, show, fix, fixAll, atHome, openList,
    debug: { S, daily, force: (id) => { const s = S(); s.open[id] = { day: clock.day, cost: fixCost(id) }; persist(); onComfort?.(); }, age: (n) => { for (const o of Object.values(S().open)) o.day -= n; persist(); onComfort?.(); } },
  };
}
