import { buffOn } from './buffs.js';
import * as THREE from 'three';

// 河堤釣魚 (James 2026-12-05): at the three riverbank secret places (explore.js) 小咪 can sit on
// the deck and fish. A cast: wait for the float to bob, pull in time when a fish bites, then reel
// it in by tapping while the marker is in the green (bigger fish: a faster marker, a smaller green).
// Which fish bite depends on the water: 大漢溪 at 浮洲 and 新莊 (slow, wide), 外雙溪 (a clear
// mountain stream). Every species goes in the 圖鑑, the biggest of each is remembered, and fish
// go in the backpack by name to cook (furniture.js DISHES) or hand in. Now and then: rubbish.
//
// save.data.fishing = { casts, caught: { name: n }, best: { name: cm } }

// w: how often it bites (relative), cm: [min, max], hard: 1 easy .. 3 hard
export const FISH = [
  { id: 'tilapia', name: '吳郭魚', where: ['home', 'xinzhuang', 'sanchong', 'datong', 'xindian', 'jingmei'], w: 10, cm: [12, 30], hard: 1, color: '#7f8a7a', belly: '#c9cfc0', desc: '大漢溪最常見的魚，很會吃，也很好煮。' },
  { id: 'crucian', name: '鯽魚', where: ['home', 'xinzhuang', 'sanchong'], w: 8, cm: [8, 22], hard: 1, color: '#9a9068', belly: '#d9d2b0', desc: '圓圓扁扁，煮湯很鮮。' },
  { id: 'mosquito', name: '大肚魚', where: ['home', 'xinzhuang', 'scu'], w: 6, cm: [2, 5], hard: 1, color: '#9aa39a', belly: '#dfe4dc', desc: '小到差點看不見，放回去吧……還是留著？' },
  { id: 'carp', name: '鯉魚', where: ['home', 'xinzhuang', 'sanchong'], w: 4, cm: [25, 60], hard: 2, color: '#b88a3a', belly: '#e8d090', desc: '力氣很大，拉起來手好痠。' },
  { id: 'grass', name: '草魚', where: ['home', 'xinzhuang'], w: 3, cm: [30, 70], hard: 2, color: '#6f7a5a', belly: '#c4c8a8', desc: '長長的，吃水草長大。' },
  { id: 'loach', name: '泥鰍', where: ['home', 'xinzhuang'], w: 3, cm: [8, 18], hard: 2, color: '#7a6a4a', belly: '#b8a880', long: true, desc: '滑溜溜的，抓不住！' },
  { id: 'catfish', name: '鯰魚', where: ['home', 'xinzhuang'], w: 1.5, cm: [30, 80], hard: 3, color: '#4f4a44', belly: '#8a847a', whiskers: true, desc: '有長長的鬍鬚，跟我一樣。' },
  { id: 'eel', name: '白鰻', where: ['xinzhuang', 'tamsui'], w: 1, cm: [40, 90], hard: 3, color: '#5a6a5a', belly: '#c8d0c0', long: true, desc: '新莊河濱才釣得到的鰻魚，很少見。' },
  { id: 'zacco', name: '溪哥', where: ['scu', 'xindian', 'jingmei'], w: 9, cm: [8, 18], hard: 1, color: '#8a9aa8', belly: '#e0e6ea', fin: '#d8604a', desc: '外雙溪最多的魚，公的身上有漂亮的橘紅色。' },
  { id: 'shrimp', name: '溪蝦', where: ['scu', 'xindian', 'jingmei'], w: 7, cm: [3, 8], hard: 1, color: '#a8a088', belly: '#d8d0b8', shrimp: true, desc: '躲在石頭縫裡的小蝦子。' },
  { id: 'opsariichthys', name: '馬口魚', where: ['scu', 'xindian', 'jingmei'], w: 4, cm: [10, 22], hard: 2, color: '#6a7a8a', belly: '#d8dee4', fin: '#4a7ab0', desc: '嘴巴大大的，身上有藍色的條紋。' },
  { id: 'kuhua', name: '苦花', where: ['scu', 'xindian'], w: 3, cm: [15, 30], hard: 2, color: '#5a6a70', belly: '#c8d0d4', desc: '只住在乾淨的溪水裡，學名叫鯝魚。' },
  // 三重 (James 2026-12-05 中期規劃書): the 疏洪道 bank, where the river starts to taste of the sea
  { id: 'smallMullet', name: '豆仔魚', where: ['sanchong', 'luzhou', 'datong'], w: 9, cm: [10, 22], hard: 1, color: '#8a96a0', belly: '#e4e8ea', desc: '三重河堤成群游的小烏魚，阿伯都叫牠豆仔魚。' },
  { id: 'mullet', name: '烏魚', where: ['sanchong', 'datong'], w: 3, cm: [30, 60], hard: 2, color: '#5a6670', belly: '#d8dcdc', desc: '冬天從海裡游上來，力氣很大。烏魚子就是牠的。' },
  // 蘆洲 (fifth stage): the 疏洪道 by the old ferry, where the sea fish come up on the tide
  { id: 'seaBass', name: '鱸魚', where: ['luzhou'], w: 4, cm: [25, 60], hard: 2, color: '#8a96a0', belly: '#eef0f0', desc: '漲潮時從河口游上來的鱸魚，一咬就往外衝。' },
  { id: 'yellowfinBream', name: '黃鰭鯛', where: ['luzhou'], w: 3, cm: [15, 35], hard: 2, color: '#a8aab0', belly: '#e8e8e0', fin: '#e8c040', desc: '鰭是黃色的，阿伯叫牠「黃錫鯛」，很會偷吃餌。' },
  // 淡水 (sixth stage): the river mouth, salt water on the tide
  { id: 'mudskipper', name: '花跳', where: ['tamsui'], w: 8, cm: [8, 15], hard: 1, color: '#6f6a52', belly: '#c9c2a0', desc: '在泥灘上跳來跳去的彈塗魚，眼睛長在頭頂上。' },
  { id: 'blackBream', name: '黑鯛', where: ['tamsui'], w: 3, cm: [20, 45], hard: 3, color: '#4a4f56', belly: '#b8bcc0', desc: '釣客都叫牠「黑格」，很聰明，很難釣。' },
  { id: 'sandShrimp', name: '沙蝦', where: ['tamsui'], w: 6, cm: [6, 12], hard: 1, color: '#c9b89a', belly: '#e8dcc4', shrimp: true, desc: '河口沙地裡的蝦子，透明透明的。' },
  // 大同 (James 2026-12-05): the 大稻埕 quay on the 淡水河
  { id: 'goby', name: '鰕虎', where: ['datong'], w: 6, cm: [5, 12], hard: 1, color: '#8a7a5a', belly: '#d8ccaa', desc: '趴在碼頭石頭上的小鰕虎，大大的頭，胸鰭像吸盤。' },
  // 新店 碧潭 (永和起始線, James 2026-12-05): the clear upper 新店溪 under the 吊橋
  { id: 'shibin', name: '石𩼧', where: ['xindian', 'jingmei'], w: 4, cm: [12, 28], hard: 2, color: '#7a7f6a', belly: '#d8dcc8', fin: '#c87040', desc: '碧潭的石頭縫裡最常見，身上有一條一條的黑紋，阿伯叫牠「石斑仔」。' },
  { id: 'ayu', name: '香魚', where: ['scu'], w: 1, cm: [15, 25], hard: 3, color: '#a8a070', belly: '#ece6c8', fin: '#e0c040', desc: '身上有淡淡的西瓜香，溪裡的寶石。' },
];
const JUNK = [
  { name: '寶特瓶', w: 2, line: '……寶特瓶。帶回去給高市長回收。' },
  { name: '舊拖鞋', w: 1.5, line: '一隻舊拖鞋。另一隻在哪裡？' },
];
const PLACE = { riverHome: 'home', riverXinzhuang: 'xinzhuang', riverSCU: 'scu', riverSanchong: 'sanchong', riverLuzhou: 'luzhou', riverTamsui: 'tamsui', riverDatong: 'datong' };
const PLACE_NAME = { home: '浮洲大漢溪', xinzhuang: '新莊河濱', scu: '外雙溪', sanchong: '三重疏洪道河堤', luzhou: '蘆洲老渡口', datong: '大稻埕碼頭', tamsui: '淡水河口', xindian: '碧潭吊橋下', jingmei: '景美溪' };

// the fish drawn for the 圖鑑, the backpack and the dishes (icons.js)
export function fishModel(g, f, toon) {
  const m = (geo, color, p, s = null, r = null) => { const o = new THREE.Mesh(geo, toon(color)); o.position.set(...p); if (s) o.scale.set(...s); if (r) o.rotation.set(...r); g.add(o); return o; };
  if (f.shrimp) {
    for (let k = 0; k < 5; k++) m(new THREE.SphereGeometry(0.22 - k * 0.025, 10, 8), k % 2 ? f.belly : f.color, [0.45 - k * 0.24, 0.3 + Math.sin(k * 0.7) * 0.15, 0], [1.1, 0.9, 0.9]);
    m(new THREE.ConeGeometry(0.16, 0.3, 6), f.color, [-0.75, 0.42, 0], null, [0, 0, 1.8]);
    for (const s of [-1, 1]) m(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 4), '#5a4a3a', [0.85, 0.45, 0.06 * s], null, [0, 0, -1.1]);
    m(new THREE.SphereGeometry(0.04, 6, 5), '#1f1f1f', [0.6, 0.45, 0.12]);
    return;
  }
  const L = f.long ? [1.35, 0.32, 0.34] : [1, 0.5, 0.32];
  m(new THREE.SphereGeometry(0.6, 16, 10), f.color, [0, 0.4, 0], L);
  m(new THREE.SphereGeometry(0.55, 14, 8), f.belly, [0.02, 0.31, 0], [L[0] * 0.92, L[1] * 0.62, L[2] * 0.95]);
  m(new THREE.ConeGeometry(0.28, 0.42, 4), f.fin || f.color, [-0.6 * L[0] - 0.12, 0.4, 0], [1, 1, 0.3], [0, 0, Math.PI / 2]);
  m(new THREE.ConeGeometry(0.12, 0.3, 4), f.fin || f.color, [-0.05, 0.4 + L[1] * 0.6, 0], [1, 1, 0.3]);
  for (const s of [-1, 1]) m(new THREE.SphereGeometry(0.06, 8, 6), '#1f1f1f', [0.42 * L[0], 0.47, 0.17 * s]);
  if (f.whiskers) for (const s of [-1, 1]) m(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), '#2f2b2a', [0.75, 0.33, 0.1 * s], null, [0, 0.3 * s, 1.3]);
}

export function createFishing({ explore, world, save, clock, game, player, needs, thoughts, sfx }) {
  const F = () => {
    const f = save.data.fishing || (save.data.fishing = {});
    f.casts = f.casts || 0;
    f.caught = f.caught || {};
    f.best = f.best || {};
    return f;
  };
  const persist = () => save.update({ fishing: F() });

  // ---- the panel ----
  const css = document.createElement('style');
  css.textContent = `
  .fishing { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(10px + env(safe-area-inset-bottom)); width: min(340px, calc(94vw / var(--vz, 1))); background: #fffdf8; border-radius: 18px; padding: 10px 14px 12px; z-index: 40; display: none; text-align: center; box-shadow: 0 10px 30px rgba(43,45,51,0.22); font-size: 14px; }
  .fishing.show { display: block; }
  .fishing .where { font-size: 12px; opacity: 0.6; }
  .fishing .msg { font-weight: 700; font-size: 16px; margin: 4px 0 8px; min-height: 22px; }
  .fishing .water { position: relative; height: 54px; border-radius: 12px; background: linear-gradient(#bfe0ef, #8fc0d8); overflow: hidden; margin-bottom: 10px; }
  .fishing .float { position: absolute; left: 50%; top: 16px; width: 14px; height: 22px; margin-left: -7px; border-radius: 7px 7px 5px 5px; background: linear-gradient(#e0533a 50%, #fff 50%); transition: top 0.12s; }
  .fishing .float.bite { top: 28px; animation: fbob 0.18s infinite alternate; }
  @keyframes fbob { to { top: 34px; } }
  .fishing .ripple { position: absolute; left: 50%; top: 34px; width: 40px; height: 10px; margin-left: -20px; border: 2px solid rgba(255,255,255,0.7); border-radius: 50%; }
  .fishing .bar { position: relative; height: 26px; border-radius: 13px; background: #e6e1d6; overflow: hidden; margin-bottom: 10px; }
  .fishing .zone { position: absolute; top: 0; bottom: 0; background: #8cc063; }
  .fishing .mark { position: absolute; top: -2px; bottom: -2px; width: 6px; margin-left: -3px; background: #2b2d33; border-radius: 3px; }
  .fishing .pips { margin-bottom: 8px; letter-spacing: 4px; }
  .fishing .got img { width: 64px; height: 64px; }
  .fishing p.muted { margin: 0 0 8px; font-size: 13px; }
  .fishing .row { display: flex; gap: 8px; justify-content: center; }
  .fishing .big { font-size: 18px; padding: 10px 26px; }
  `;
  document.head.appendChild(css);
  const el = document.createElement('div');
  el.className = 'fishing';
  document.body.appendChild(el);

  let game0 = null; // the cast in progress
  let raf = 0;
  let iconOf = null; // set from main (icons.js)
  const pickBy = (list) => {
    const tot = list.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * tot;
    for (const x of list) { r -= x.w; if (r <= 0) return x; }
    return list[list.length - 1];
  };
  function close(line) {
    cancelAnimationFrame(raf);
    game0 = null;
    el.classList.remove('show');
    if (line) thoughts.say(line);
  }
  function cast(place) {
    cancelAnimationFrame(raf);
    const f = F();
    f.casts++;
    persist();
    needs?.bump('energy', -2);
    const g = { place, stage: 'wait', t: 0, biteAt: 2 + Math.random() * 4.5, window: 1.4, hits: 0, misses: 0 };
    game0 = g;
    sfx?.cast?.(); // the swing, the reel paying out, the float landing (James 2026-12-05)
    // what's on the line is decided when it bites
    el.innerHTML = `<div class="where">${PLACE_NAME[place]}・第 ${f.casts} 竿</div><div class="msg">等魚上鉤……</div>
      <div class="water"><div class="ripple"></div><div class="float"></div></div>
      <div class="row"><button class="chip big" data-a="pull">拉！</button><button class="chip" data-a="stop">收竿</button></div>`;
    el.classList.add('show');
    el.querySelector('[data-a=stop]').onclick = () => close('收竿。今天的河水也很平靜。');
    el.querySelector('[data-a=pull]').onclick = () => pull();
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (game0 !== g) return;
      g.t += dt;
      if (g.stage === 'wait' && g.t >= g.biteAt) {
        g.stage = 'bite';
        g.t = 0;
        el.querySelector('.float')?.classList.add('bite');
        el.querySelector('.msg').textContent = '有魚上鉤了！快拉！';
        sfx?.bite?.();
      } else if (g.stage === 'bite' && g.t > g.window) {
        g.stage = 'gone';
        el.querySelector('.float')?.classList.remove('bite');
        result(null, '太慢了，魚跑掉了。');
        return;
      } else if (g.stage === 'reel') reelTick(g, dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function pull() {
    const g = game0;
    if (!g) return;
    if (g.stage === 'wait') {
      // too early: the float wasn't down yet
      g.stage = 'gone';
      result(null, '太早拉了，什麼都沒有。');
      return;
    }
    if (g.stage === 'bite') {
      // what is it? rubbish now and then, otherwise a fish of this water
      const fishHere = FISH.filter((f) => f.where.includes(g.place));
      // 籤：漁獲 (James 2026-12-06, temple.js): no rubbish, the rarer fish (w ≤ 4) twice as likely
      const lucky = buffOn('luckFish');
      const pool = lucky ? fishHere.map((f) => (f.w <= 4 ? { ...f, w: f.w * 2, base: f } : f)) : fishHere;
      const pf = pickBy(pool);
      g.catch = !lucky && Math.random() < 0.08 ? { junk: pickBy(JUNK) } : { fish: pf.base || pf };
      const hard = g.catch.fish?.hard || 1;
      g.stage = 'reel';
      g.pos = 0;
      g.dir = 1;
      // 收線 marker 40% slower (James 2026-12-06: 「釣魚收線的速度減慢40%」): was 0.7 + hard*0.35
      g.speed = (0.7 + hard * 0.35) * 0.6; // bar widths a second
      g.zone = [0.5 - (0.22 - hard * 0.045), 0.5 + (0.22 - hard * 0.045)];
      g.need = hard + 1;
      g.allow = 2;
      el.querySelector('.msg').textContent = hard >= 3 ? '好重！是大傢伙！' : hard === 2 ? '在掙扎！' : '上鉤了！';
      el.querySelector('.water').outerHTML = `<div class="pips">${'○'.repeat(g.need)}</div><div class="bar"><div class="zone" style="left:${g.zone[0] * 100}%;width:${(g.zone[1] - g.zone[0]) * 100}%"></div><div class="mark"></div></div>`;
      const b = el.querySelector('[data-a=pull]');
      b.textContent = '收線！';
      return;
    }
    if (g.stage === 'reel') {
      const ok = g.pos >= g.zone[0] && g.pos <= g.zone[1];
      if (ok) g.hits++; else g.misses++;
      if (ok) sfx?.reel?.(); else sfx?.bump?.();
      el.querySelector('.pips').textContent = '●'.repeat(g.hits) + '○'.repeat(Math.max(0, g.need - g.hits));
      el.querySelector('.msg').textContent = ok ? (g.hits >= g.need ? '拉上來了！' : '好！再一下！') : `線鬆了……（再錯 ${Math.max(0, g.allow - g.misses)} 次就跑了）`;
      if (g.hits >= g.need) { g.stage = 'done'; land(g); } else if (g.misses > g.allow) { g.stage = 'gone'; result(null, '線斷了，魚跑掉了。'); }
    }
  }
  function reelTick(g, dt) {
    g.pos += g.dir * g.speed * dt;
    if (g.pos > 1) { g.pos = 1; g.dir = -1; }
    if (g.pos < 0) { g.pos = 0; g.dir = 1; }
    const mk = el.querySelector('.mark');
    if (mk) mk.style.left = `${g.pos * 100}%`;
  }
  function land(g) {
    const f = F();
    sfx?.catch?.();
    if (g.catch.junk) {
      save.addItem(g.catch.junk.name, 1);
      result(null, g.catch.junk.line, g.catch.junk.name);
      return;
    }
    const fish = g.catch.fish;
    const cm = Math.round(fish.cm[0] + (fish.cm[1] - fish.cm[0]) * Math.random() ** 1.6);
    const first = !f.caught[fish.name];
    const record = !first && cm > (f.best[fish.name] || 0);
    f.caught[fish.name] = (f.caught[fish.name] || 0) + 1;
    if (cm > (f.best[fish.name] || 0)) f.best[fish.name] = cm;
    persist();
    save.addItem(fish.name, 1);
    needs?.bump('fun', fish.hard * 5);
    player.setMood('smile', 3);
    hooks.onCatch?.(fish, cm);
    result(fish, `${fish.name}，${cm} 公分！${first ? '第一次釣到，記進圖鑑了。' : record ? '比上次的還大，新紀錄！' : fish.hard >= 3 ? '好大一條！' : ''}`, fish.name);
  }
  function result(fish, line, name = null) {
    const g = game0;
    if (!fish && !name && g?.stage === 'gone') sfx?.escape?.();
    cancelAnimationFrame(raf);
    const pic = name && iconOf ? iconOf(name) : '';
    el.innerHTML = `<div class="where">${PLACE_NAME[g.place]}</div><div class="got">${pic ? `<img src="${pic}" alt="">` : ''}</div><div class="msg">${line}</div>
      ${fish ? `<p class="muted">${fish.desc}</p>` : ''}
      <div class="row"><button class="chip buy big" data-a="again">再釣一竿</button><button class="chip" data-a="stop">收竿</button></div>`;
    el.querySelector('[data-a=again]').onclick = () => cast(g.place);
    el.querySelector('[data-a=stop]').onclick = () => close(fish ? `今天釣到${fish.name}，回家煮！` : '收竿。下次再來。');
    if (fish) thoughts.say(line);
  }

  // ---- where: each riverbank deck, by the rail ----
  const hooks = { onCatch: null };
  const mapSpots = []; // for the big map (James 2026-12-06): only once the spot has been found
  for (const sp of explore.spots.filter((s) => PLACE[s.def.id])) {
    const place = PLACE[sp.def.id];
    sp.g.updateMatrixWorld(true);
    // the rod someone left leaning on the rail, and a bucket
    const rod = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 3.4, 6), new THREE.MeshLambertMaterial({ color: '#3a3a3a' }));
    stick.position.y = 1.7;
    rod.add(stick);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), new THREE.MeshLambertMaterial({ color: '#d8432f' }));
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.1, 0.6, 0);
    rod.add(reel);
    rod.position.set(-3.2, 0.4, -3.6);
    rod.rotation.x = -0.35;
    sp.g.add(rod);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.55, 12), new THREE.MeshLambertMaterial({ color: '#4f8fd8' }));
    bucket.position.set(-3.1, 0.68, -2.6);
    sp.g.add(bucket);
    const at = new THREE.Vector3(-2, 0, -2.6).applyMatrix4(sp.g.matrixWorld);
    const seat = new THREE.Vector3(-2, 0, -3.2).applyMatrix4(sp.g.matrixWorld);
    mapSpots.push({ name: PLACE_NAME[place], x: at.x, z: at.z, ok: () => sp.found() });
    world.interactables.push({
      name: `fish_${place}`, x: at.x, z: at.z, y: 0.4, r: 2.4, label: '釣魚',
      enabled: () => !game0 && sp.found(),
      run: () => {
        game.rest({ x: seat.x, y: 0.42, z: seat.z, action: 'sit', mood: 'smile', line: F().casts ? '甩竿！' : '河堤有人留了一支釣竿……借來用一下。', hop: false, kind: 'rest', face: sp.g.rotation.y + Math.PI });
        cast(place);
      },
    });
  }
  return {
    hooks,
    setIcons(fn) { iconOf = fn; },
    // 大地圖的釣竿圖示 (James 2026-12-06): riverbank spots the cat has found (found ⇒ district open)
    mapSpots: () => mapSpots.filter((m) => m.ok()).map(({ name, x, z }) => ({ name, x, z })),
    placeName: (place) => PLACE_NAME[place],
    get active() { return !!game0; },
    close,
    // the cat walked off (stick moved): put the rod down
    update() { if (game0 && !player.isBusy?.()) close('先不釣了。'); },
    // 城市建設 (James 2026-12-05): a fishing deck built by the player (civic.js) fishes the same water
    fishFrom(place, seat, face) {
      if (game0) return;
      game.rest({ x: seat.x, y: 0.42, z: seat.z, action: 'sit', mood: 'smile', line: '新的釣魚平台，甩竿！', hop: false, kind: 'rest', face });
      cast(place);
    },
    debug: { cast, pull, get g() { return game0; } },
  };
}
