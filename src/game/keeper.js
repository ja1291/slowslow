// 管家 (James 2026-12-06): 芳姐, a tidy auntie housekeeper (first 福伯, an old gentleman; James renamed her and made her a woman), takes the menu's place of
// 角色檢視. She is hired by the day, service by service, and works every morning at 07:00:
//
//   1. 菜園   pick what's ripe (into the bag, never sold), plant every empty plot, 肥料, water.
//             Seeds and 肥料 come out of the bag first; when there are none she buys them at the
//             shop price with 小咪's 小魚乾. 2 條 a plot a day.
//   2. 街貓街犬 visits the friends living nearest home (at most 10): their bond grows as when 小咪
//             visits (one a day each). 2 條 a friend she saw.
//   3. 打掃   拉拉 and 高市長 each +10 好感度, outside the daily 20 cap. She washes the dishes too
//             (with a 流理台 or a 洗碗機); with a 洗碗機 at home they each get +2 more, outside the cap.
//             15 條 a day.
//   All three at once: 10% off each.
// The money comes out at 07:00 (or as soon as a service is switched on, for today). If there isn't
// enough, she doesn't come that day and leaves a letter; once there is enough she comes after all.
// She is seen walking in through the gate to the garden and the house while the cat is near home.
import * as THREE from 'three';
import { toon, withOutline } from '../parts.js';
import { buildPerson } from './lala.js';
import { CROPS, seedName } from './furniture.js';
import { iconOf } from './icons.js';
import { snap } from './thumbs.js';
import { play } from './sfx.js';

export const KEEPER = {
  name: '芳姐',
  at: 7 * 60, // the working day starts at 07:00
  fee: { farm: 2, pets: 2, clean: 15 }, // farm: a plot; pets: a friend visited; clean: the day
  bundle: 0.9, // all three switched on
  maxPets: 10,
  petRange: 400,
  plus: { clean: 10, dishwasher: 2 },
};
const SERVICES = [
  { k: 'farm', ic: '🌱', name: '照顧菜園', what: '收成（放進背包，不幫忙賣）、每一格都種滿、施肥、澆水。背包沒有種子或肥料時，照商店價格用小魚乾買。' },
  { k: 'pets', ic: '🐾', name: '摸摸街貓街犬', what: `去看家附近已經是朋友的街貓街犬（最多 ${KEEPER.maxPets} 隻），好感跟小咪自己去一樣會增加，一天一次。` },
  { k: 'clean', ic: '🧹', name: '打掃家裡', what: `拉拉、高市長好感度各 +${KEEPER.plus.clean}（不算在每天的上限裡）。順便洗碗盤；家裡有洗碗機的話，兩人再各 +${KEEPER.plus.dishwasher}。` },
];
// (James 2026-12-06: first an old gentleman 福伯, then renamed 芳姐 and 「改為女性」: a tidy auntie in
// a navy housekeeper's dress with a white apron, grey hair, reading glasses)
const LOOK = {
  glasses: true, topPrint: { kind: 'placket', ink: '#f2ede4' },
  colors: { skin: '#f2d8c6', hair: '#a8a29c', top: '#34506b', skirt: '#2f4258', shoe: '#2a2524', shoeAccent: '#6a4a3a', blush: '#efb0a8', sock: '#e9e2d6' },
};
const LINES = {
  hello: ['早安，小咪小姐。今天也交給芳姐吧。', '早。天氣不錯，適合做事。', '芳姐來上班了。'],
  farm: ['菜都喝飽水了。', '這一格可以收了，放進背包囉。', '肥料撒好，明天會長得快一點。'],
  clean: ['地板擦好了，碗盤也洗了。', '家裡亮晶晶的，拉拉小姐會開心的。', '灰塵都掃乾淨了。'],
  pets: ['我去巷子裡看看那些毛孩子。', '帶了梳子，去找街上的朋友。'],
  bye: ['今天的工作做完了，芳姐先走一步。', '明天見。'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function createKeeper(scene, { save, clock, world, player, bubbles, thoughts, mail, farm, explore, affinity, kitchen = () => null, homeAt = () => null, panel, onChange }) {
  const S = () => {
    const d = save.data;
    if (!d.keeper) d.keeper = { on: { farm: false, pets: false, clean: false }, crop: 'bokchoy', done: { farm: -9, pets: -9, clean: -9 }, miss: -9, log: null };
    return d.keeper;
  };
  const persist = () => { save.update({ keeper: S() }); onChange?.(); };
  const dayNow = () => Math.floor((clock.total - KEEPER.at) / 1440);
  const allOn = () => SERVICES.every((s) => S().on[s.k]);
  const cut = (n) => (allOn() ? Math.floor(n * KEEPER.bundle) : n); // (rounded down: the discount is always felt)
  const fish = () => save.data.fish || 0;
  const home = () => homeAt() || null;

  // what each service costs today (pets: only the friends he'd really see)
  function petsToday() {
    const h = home();
    if (!h) return [];
    return explore.nearFriends(h.x, h.z, KEEPER.maxPets, KEEPER.petRange);
  }
  function feeOf(k, count = null) {
    if (k === 'farm') return cut(KEEPER.fee.farm * farm.plotCount());
    if (k === 'pets') return cut(KEEPER.fee.pets * (count ?? petsToday().length));
    return cut(KEEPER.fee.clean);
  }
  const dueNow = () => SERVICES.filter((s) => S().on[s.k] && S().done[s.k] < dayNow()).map((s) => s.k);

  // ---- the work ----
  function work() {
    const due = dueNow();
    if (!due.length) return null;
    const day = dayNow();
    const st = S();
    const friendsLeft = due.includes('pets') && home() ? explore.nearFriends(home().x, home().z, KEEPER.maxPets, KEEPER.petRange, true) : [];
    const need = due.reduce((a, k) => a + feeOf(k, k === 'pets' ? friendsLeft.length : null), 0);
    if (fish() < need) {
      if (st.miss !== day) {
        st.miss = day;
        persist();
        mail?.post({
          id: `keeper-miss-${day}`, title: `${KEEPER.name}：今天先休息`, from: KEEPER.name, date: `第 ${clock.day} 天`,
          body: `小咪小姐：\n\n今天的工錢是 ${need} 條，芳姐算了一下小魚乾還不太夠，今天就先不打擾了。\n等小魚乾夠了，芳姐當天就會過來把事情做完，不用另外叫我。\n\n${KEEPER.name}`,
        });
        thoughts.say(`${KEEPER.name}今天沒來：工錢 ${need} 條，小魚乾不夠。`);
      }
      return null;
    }
    const log = { day: clock.day, lines: [], paid: 0 };
    const pay = (n) => { if (n > 0) { save.addFish(-n); log.paid += n; } };
    for (const k of due) {
      if (k === 'farm') {
        const fee = feeOf('farm');
        pay(fee);
        const r = farm.keeper({ crop: st.crop, buy: (price) => { if (fish() < price) return false; save.addFish(-price); return true; } });
        log.paid += r.spent;
        const got = Object.entries(r.got).map(([n, c]) => `${n} ${c}`).join('、');
        log.lines.push(`🌱 菜園（${fee} 條）：${got ? `收成 ${got}；` : ''}種下 ${r.planted} 格、施肥 ${r.fert} 格、澆水 ${r.watered} 格${r.spent ? `；買種子和肥料 ${r.spent} 條` : ''}${r.short ? `；小魚乾不夠，${r.short} 樣沒買到` : ''}。`);
      } else if (k === 'pets') {
        const h = home();
        const seen = h ? explore.keeperVisit(h.x, h.z, KEEPER.maxPets, KEEPER.petRange) : [];
        const fee = feeOf('pets', seen.length);
        pay(fee);
        log.lines.push(seen.length ? `🐾 街貓街犬（${fee} 條）：陪了${seen.map((c) => `${c.name}（♥${c.bond}）`).join('、')}。` : '🐾 街貓街犬：家附近還沒有街貓街犬朋友，或是今天小咪都陪過了，不收錢。');
        const home2 = seen.find((c) => c.visits);
        if (home2) setTimeout(() => thoughts.say(`${home2.name}好像把我們家當自己家了。說不定哪天會來家裡找小咪。`), 3200);
      } else if (k === 'clean') {
        const fee = feeOf('clean');
        pay(fee);
        const got = ['lala', 'gao'].map((w) => affinity.add(w, KEEPER.plus.clean, '', true));
        const kl = kitchen();
        let dish = '';
        let extra = 0;
        if (kl) {
          const n = kl.total;
          if (n && kl.canWash()) { kl.clear(); dish = `洗好 ${n} 個碗盤`; } else if (n) dish = '碗盤沒洗：家裡還沒有流理台或洗碗機';
          if (kl.find('dishwasher')) { for (const w of ['lala', 'gao']) extra += affinity.add(w, KEEPER.plus.dishwasher, '', true); }
        }
        log.lines.push(`🧹 打掃（${fee} 條）：拉拉 +${got[0]}、高市長 +${got[1]} 好感度${extra ? `，用洗碗機再各 +${KEEPER.plus.dishwasher}` : ''}${dish ? `；${dish}` : ''}。`);
      }
      st.done[k] = day;
    }
    st.log = log.day === st.log?.day ? { ...log, lines: [...st.log.lines, ...log.lines], paid: st.log.paid + log.paid } : log;
    persist();
    save.flush?.();
    play('coin', 2);
    thoughts.say(`${KEEPER.name}做完今天的工作了（${log.paid} 條）。詳細在選單的「管家」。`);
    show(due);
    if (shown()) render();
    return log;
  }

  // ---- the housekeeper herself: in through the gate, round the garden and the house, out again ----
  const F = world.homeFrame;
  let root = null;
  let L = null;
  const me = { on: false, x: 0, z: 0, heading: 0, path: [], phase: 0, wait: 0, line: null, busy: 0 };
  const say = { x: 0, z: 0 };
  let toWorld = (x, z) => ({ x, z });
  let toLocal = (x, z) => ({ x, z });
  if (F) {
    root = new THREE.Group();
    const [ox, oz] = F.at(0, F.front);
    root.matrixAutoUpdate = false;
    root.matrix.set(F.u[0], 0, F.n[0], ox, 0, 1, 0, 0, F.u[1], 0, F.n[1], oz, 0, 0, 0, 1);
    scene.add(root);
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    toWorld = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(root.matrixWorld); return { x: v.x, z: v.z }; };
    toLocal = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(inv); return { x: v.x, z: v.z }; };
    L = buildPerson(LOOK);
    // a white apron over the dress (bib and skirt) and its pocket
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.04), toon('#f6f3ec'));
    withOutline(shirt, 0.012);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.8, 0.04), toon('#f6f3ec'));
    withOutline(tie, 0.012);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.02), toon('#e8dfd0'));
    pocket.position.set(0, -0.1, 0.03);
    tie.add(pocket);
    L.group.add(shirt, tie);
    L.group.userData.keeperFront = { shirt, tie };
    L.group.visible = false;
    root.add(L.group);
  }
  // where the apron sits: bib on the chest, skirt from the waist (measured once)
  let fitted = false;
  function fitFront() {
    if (fitted || !L) return;
    fitted = true;
    const box = new THREE.Box3();
    L.group.updateMatrixWorld(true);
    const t = L.torso || L.model;
    if (!t) return;
    box.setFromObject(t);
    const inv = new THREE.Matrix4().copy(L.group.matrixWorld).invert();
    const a = box.min.clone().applyMatrix4(inv);
    const b = box.max.clone().applyMatrix4(inv);
    const top = Math.max(a.y, b.y);
    const front = Math.max(a.z, b.z);
    const { shirt, tie } = L.group.userData.keeperFront;
    shirt.position.set(0, top - 0.45, front + 0.01); // the bib
    tie.position.set(0, top - 1.1, front + 0.05); // the apron skirt, from the waist down
  }
  const near = () => !!F && !world.isIndoors(player.pos) && Math.hypot(player.pos.x - toWorld(0, 0).x, player.pos.z - toWorld(0, 0).z) < 120;
  function gate() {
    const p = world.places?.lobbyOut?.pos;
    return p ? toLocal(p.x, p.z) : { x: 0, z: 2 };
  }
  let shownDay = -9;
  function show(did = SERVICES.filter((s) => S().done[s.k] === dayNow()).map((s) => s.k)) {
    if (!L || me.on || !did.length || !near()) return;
    const h = clock.total % 1440;
    if (h < KEEPER.at || h > 10 * 60) return; // only in the morning
    shownDay = dayNow();
    // (local frame: x along the street, z from the front of the 埕 in toward the hall; the street's
    // pavement at z -10. She comes along the pavement, works the garden beside the right wing from the
    // apron side, walking between the beds, then crosses the 埕 to the hall door, and leaves.)
    const g = gate();
    const P = [{ x: 34, z: -10 }];
    const spots = did.includes('farm') ? (farm.plotSpots?.() || []).map((p) => toLocal(p.x, p.z)).filter((p) => p.z > -2 && Math.abs(p.x) < 45 && p.z < 30).sort((a, b) => a.z - b.z).slice(0, 3) : [];
    if (spots.length) {
      // (the beds run front to back inside a low bamboo fence: she stops at the front corner, then
      // goes along each bed in turn, a moment at each)
      const s0 = spots[0];
      P.push({ x: s0.x, z: -9.5 }, { x: s0.x, z: -1.7, say: pick(LINES.hello), wait: 1.6 });
      spots.forEach((q, i) => P.push({ x: q.x, z: q.z, wait: 2.4, busy: true, say: i === spots.length - 1 ? pick(LINES.farm) : null }));
      P.push({ x: s0.x, z: -1.7 }, { x: s0.x, z: -4 }, { x: 1.5, z: -4 });
    } else P.push({ x: 4, z: -9.5 });
    if (did.includes('clean')) P.push({ x: 1.5, z: -1.5 }, { x: g.x + 1.2, z: g.z - 2, say: spots.length ? pick(LINES.clean) : pick(LINES.hello), wait: 3.6, busy: true }, { x: 1.5, z: 1 });
    P.push({ x: 0, z: -2, say: did.includes('pets') ? pick(LINES.pets) : pick(LINES.bye), wait: 1.5 });
    P.push({ x: -2, z: -9.5 }, { x: -34, z: -10 });
    me.on = true;
    me.x = P[0].x;
    me.z = P[0].z;
    me.path = P.slice(1);
    me.wait = 0;
    L.group.visible = true;
    fitFront();
  }
  function hide() { me.on = false; me.path = []; if (L) L.group.visible = false; bubbles?.drop?.(say); }
  const swing = (k) => { if (L?.legL) { L.legL.rotation.x = k; L.legR.rotation.x = -k; } };
  function animate(dt) {
    if (!me.on) return;
    if (!near()) { hide(); return; }
    if (me.wait > 0) {
      me.wait -= dt;
      swing(0);
      const k = me.busy ? 1 : 0;
      if (L.arms) for (const [i, a] of L.arms.entries()) a.rotation.x += ((k ? -0.9 + Math.sin(performance.now() / 160 + i * 2) * 0.35 : 0) - a.rotation.x) * Math.min(1, dt * 8);
    } else if (me.path.length) {
      const t = me.path[0];
      const dx = t.x - me.x;
      const dz = t.z - me.z;
      const d = Math.hypot(dx, dz);
      const s = 3.2 * dt;
      if (d <= s) {
        me.x = t.x; me.z = t.z; me.path.shift();
        if (t.say) bubbles?.show(say, t.say, 6, 3);
        me.wait = t.wait || 0;
        me.busy = !!t.busy;
      } else { me.x += (dx / d) * s; me.z += (dz / d) * s; }
      if (d > 0.01) { let a = Math.atan2(dx, dz) - me.heading; a = Math.atan2(Math.sin(a), Math.cos(a)); me.heading += a * Math.min(1, dt * 8); }
      me.phase += dt * 3.2 * 2.4;
      swing(Math.sin(me.phase) * 0.45);
      if (L.arms) for (const a of L.arms) a.rotation.x += (0 - a.rotation.x) * Math.min(1, dt * 8);
    } else { hide(); return; }
    L.group.position.set(me.x, 0, me.z);
    L.group.rotation.y = me.heading;
    const w = toWorld(me.x, me.z);
    say.x = w.x;
    say.z = w.z;
  }

  // ---- the panel ----
  const body = panel.querySelector('.keeper-body');
  panel.querySelector('.close').onclick = () => close();
  const shown = () => panel.classList.contains('show');
  let portrait = '';
  function face() {
    if (portrait) return portrait;
    portrait = snap('keeper:fubo', () => buildPerson({ ...LOOK, still: true }).group, { angle: 0.35, tilt: 0.15, pad: 1.15 });
    return portrait;
  }
  function render() {
    const st = S();
    const day = dayNow();
    const pets = petsToday();
    const rows = SERVICES.map((s) => {
      const on = !!st.on[s.k];
      const fee = s.k === 'farm' ? `${farm.plotCount()} 格 × ${KEEPER.fee.farm} 條` : s.k === 'pets' ? `${pets.length} 隻 × ${KEEPER.fee.pets} 條` : `${KEEPER.fee.clean} 條`;
      const today = st.done[s.k] === day ? '<em class="kp-done">今天做好了 ✓</em>' : on && st.miss === day ? '<em>小魚乾不夠，等夠了今天就來</em>' : on ? '<em>等早上 7 點</em>' : '';
      let extra = '';
      if (s.k === 'farm') {
        const bag = save.data.bag || {};
        const keys = Object.keys(CROPS).filter((k) => !CROPS[k].rare || (bag[seedName(k)] || 0) > 0);
        extra = `<div class="kp-crop"><small>空的菜圃（之前沒種過的）要種：</small><div class="kp-seeds">${keys.map((k) => `<button class="chip${st.crop === k ? ' on' : ''}" data-crop="${k}"><img src="${iconOf('seed', k)}" alt="">${CROPS[k].name}<small>${CROPS[k].days} 天・${CROPS[k].seed} 條</small></button>`).join('')}</div></div>`;
      }
      return `<div class="kp-card${on ? ' on' : ''}"><div class="kp-top"><b>${s.ic} ${s.name}</b><button class="chip${on ? ' buy' : ''}" data-tog="${s.k}">${on ? '已僱用' : '僱用'}</button></div>
        <small>${s.what}</small><small class="kp-fee">每天 ${feeOf(s.k, s.k === 'pets' ? pets.length : null)} 條（${fee}${allOn() ? '，全包 9 折' : ''}）${today}</small>${extra}</div>`;
    }).join('');
    const total = SERVICES.filter((s) => st.on[s.k]).reduce((a, s) => a + feeOf(s.k, s.k === 'pets' ? pets.length : null), 0);
    const log = st.log && st.log.day === clock.day ? `<div class="kp-log"><b>今天的工作（${st.log.paid} 條）</b>${st.log.lines.map((l) => `<small>${l}</small>`).join('')}</div>` : '';
    body.innerHTML = `<div class="kp-head"><img src="${face()}" alt=""><div><b>${KEEPER.name}</b><small>灰白頭髮、深藍制服配白圍裙，說話溫溫的、做事很俐落。每天早上 7 點來上班，按天收工錢；三樣都請有 9 折。工錢不夠那天她會留信，等小魚乾夠了當天再來。</small></div></div>
      ${rows}<div class="kp-total">每天大約 <b>${total}</b> 條${allOn() ? '（全包 9 折）' : ''}，種子、肥料不夠時另外照商店價格算。</div>${log}`;
    body.querySelectorAll('[data-tog]').forEach((b) => { b.onclick = () => { const k = b.dataset.tog; st.on[k] = !st.on[k]; persist(); render(); if (st.on[k]) setTimeout(() => work(), 400); }; });
    body.querySelectorAll('[data-crop]').forEach((b) => { b.onclick = () => { st.crop = b.dataset.crop; persist(); render(); }; });
  }
  function open() { panel.classList.add('show'); render(); }
  function close() { panel.classList.remove('show'); }

  let t = 0;
  function update(dt) {
    animate(dt);
    if ((t -= dt) > 0) return;
    t = 2;
    work();
    // the cat comes home in the morning after he's been: he's still about
    if (!me.on && shownDay !== dayNow()) show();
  }
  return { update, open, close, work, render, get state() { return S(); }, fee: feeOf, debug: { show, hide, me, L: () => L } };
}
