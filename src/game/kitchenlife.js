// 在家開伙、飯後碗盤 (James 2026-12-05)
//
// 1. 拉拉 and 高市長 sometimes cook for themselves: once they are fond enough of the cat (♥4) and the
//    kitchen has a 瓦斯爐, a 流理台 and a 冰箱, at lunch (weekends) or dinner they may walk to the
//    stove, cook, and the cat gets a small bowl too.
// 2. Every meal made or eaten at home leaves dirty dishes. They pile up on the floor by the stove,
//    or sit in the sink if there is a 流理台. From the third day a pile makes the home less
//    comfortable, a little more every few hours (flies show up too).
// 3. Washing needs a sink (流理台) or a 洗碗機. The cat can do it (about 5 game minutes), or ask:
//    拉拉 says yes about 1 time in 20, 高市長 about 1 in 2–3; they take about 10 game minutes.
import { play } from './sfx.js';
import { closedJob } from './sanheyuan.js';
import * as THREE from 'three';
import { HOME } from './world.js';
import { rotPoint } from './furniture.js';
import { toon } from '../parts.js';

const H = HOME.x;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const MEALS = ['番茄炒蛋', '咖哩飯', '三杯雞', '蛋炒飯', '味噌湯配飯', '滷肉飯', '蔥爆牛肉', '炒青菜和荷包蛋'];
const ASK_YES = { lala: 1 / 20, gao: 0.4 };
const LINES = {
  lala: {
    cookStart: ['今天我來煮！', '冰箱有菜，我來弄晚餐～', '小咪，等我一下，馬上好。'],
    noSink: ['家裡沒有水槽要怎麼洗啦～先去廚具行買一個嘛。', '沒有水槽……要拿去浴室洗嗎？不要啦。'],
    no: ['等一下再洗～', '我在忙（滑手機）', '剪刀石頭布輸的洗！……啊你沒有手。', '明天洗，明天一定洗。', '再讓它泡一下比較好洗啦。', '小咪幫我洗好不好🥺', '嗯……好啊……（完全沒有要動）'],
    yes: ['好啦好啦，我去洗。', '唉，看在小咪的份上。'],
    done: '拉拉把碗盤都洗好了，手好冰。',
  },
  gao: {
    cookStart: ['晚餐市長來煮。', '今天自己煮，便當吃膩了。', '看好，這是市長的拿手菜。'],
    noSink: ['沒有水槽，市長也變不出水來。', '先買流理台或洗碗機，再來談洗碗。'],
    no: ['市長剛下班，等等。', '公文先批完再說。', '這個……交給拉拉？'],
    yes: ['好，市長來洗。', '洗碗也是為民服務。', '交給我，十分鐘。'],
    done: '高市長把碗盤都洗好了，排得很整齊。',
  },
};

let onCatWash = null; // 孝親費 (James 2026-12-05, allowance.js) counts the cat's washing-up
export const setOnCatWash = (f) => { onCatWash = f; };
export function createKitchenLife({ scene, save, clock, home, lala, gao, affinity, needs, thoughts, bubbles, player, game, interactables, isHome, familyHouse = () => true, onComfort, hungry = () => false, realty = null, homeLevel = null }) {
  const S = () => {
    if (!save.data.dishes) save.update({ dishes: { n: 0, day: 0, meals: {} } });
    return save.data.dishes;
  };
  const first = (id) => home.placedOf(id)[0] || null;
  // The kitchen can be a room of its own (the 護龍 wing, 'home:kitchen'): only one layout is in the
  // scene at a time, so the family house's furniture is looked up in every one of its layouts
  // (James 2026-12-05: a player's sink in the kitchen wing wasn't found from the living room).
  const active = () => realty?.active || 'home';
  const fam = () => realty?.family || 'home';
  function layouts() {
    const R = save.data.realty || {};
    const f = fam();
    const now = active();
    const mainData = f === 'home' ? R.homeData : f === 'basement' ? save.data.basement?.roomData : R.owned?.[f]?.data;
    const out = [{ id: f, items: now === f ? save.data.homeItems : mainData?.homeItems }];
    for (const [room, d] of Object.entries(R.rooms?.[f] || {})) { const id = `${f}:${room}`; out.push({ id, items: now === id ? save.data.homeItems : d?.homeItems }); }
    return out;
  }
  function find(id) {
    // the layout showing now first, so what's in this room wins
    const all = layouts().sort((a, b) => (b.id === active()) - (a.id === active()));
    for (const L of all) { const rec = (L.items || []).find((h) => h.id === id && !h.preview); if (rec) return { rec, room: L.id }; }
    return null;
  }
  const sink = () => find('kitchenCounter');
  const canWash = () => !!(sink() || find('dishwasher'));
  const kitchenReady = () => !!(find('gasStove') && find('kitchenCounter') && find('fridge'));
  const tableRoom = (t) => t.room || fam();
  const inFam = (id) => id === fam() || String(id).startsWith(`${fam()}:`);
  // 看不到的碗盤 (James 2026-12-06, a player lost comfort to dishes nowhere to be found): a meal
  // eaten while the cat was in another house left its pile tagged with that house, where it was
  // never drawn and could never be picked up, yet it kept counting. Piles now always belong to the
  // family's house, and any pile left outside it (old saves, after moving house) goes to the
  // kitchen pile, by the sink or the stove, where it can be seen and washed.
  // 碗盤卡在櫃子上 (James 2026-12-06 「家人把碗盤丟在櫃子裝飾 導致卡住無法運走」): they put the dishes
  // down a step in front of where they sat, which can be on top of (inside) a cabinet or an ornament
  // the cat can't get round. A pile now goes on the nearest open floor, clear of every piece of
  // furniture by a cat's width and inside the room's walls.
  function clearSpot(x, z) {
    const rects = [...(home.floorRects?.() || []), ...(home.fixedRects?.() || [])];
    const R = home.room?.();
    const pad = 0.6;
    const free = (px, pz) => (!R || (px > R.x0 + pad && px < R.x1 - pad && pz > R.z0 + pad && pz < R.z1 - pad)) && !rects.some((r) => px > r[0] - pad && px < r[1] + pad && pz > r[2] - pad && pz < r[3] + pad);
    if (free(x, z)) return { x, z };
    for (let d = 0.5; d <= 6; d += 0.5) {
      const n = Math.max(8, Math.round(d * 10));
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const px = x + Math.cos(a) * d; const pz = z + Math.sin(a) * d; if (free(px, pz)) return { x: px, z: pz }; }
    }
    return { x, z };
  }
  // piles already sitting on furniture in the room showing now: moved down onto the floor
  function unstick() {
    let moved = false;
    for (const t of T()) {
      if (tableRoom(t) !== active()) continue;
      const c = clearSpot(t.x, t.z);
      if (c.x !== t.x || c.z !== t.z) { t.x = c.x; t.z = c.z; moved = true; }
    }
    if (moved) save.update({ dishes: S() });
    return moved;
  }
  function rescue() {
    const s = S();
    const lost = T().filter((t) => !inFam(tableRoom(t)));
    if (!lost.length) return false;
    s.table = T().filter((t) => inFam(tableRoom(t)));
    s.n = Math.min(40, s.n + lost.reduce((a, t) => a + t.n, 0));
    save.update({ dishes: s });
    return true;
  }
  const people = { lala, gao };
  const nameOf = { lala: '拉拉', gao: '高市長' };

  // ---- the pile ----
  // 客廳的碗盤 (James 2026-12-05): a meal eaten in the living room leaves its dishes right there
  // (s.table, flat-local spots). The cat stacks them on her back and carries them to the kitchen
  // (put down by themselves once she's there), or 拉拉／高市長 collect them on their way to the sink.
  const T = () => (S().table || (S().table = []));
  const total = () => S().n + T().reduce((a, t) => a + t.n, 0) + (S().carry || 0);
  function add(n, at = null) {
    const s = S();
    if (!total()) s.day = clock.day; // the oldest dirty dish sets how long it's been
    if (at) {
      const room0 = inFam(active()) ? active() : fam();
      const { x, z } = room0 === active() ? clearSpot(at.x - H, at.z) : { x: at.x - H, z: at.z };
      const room = inFam(active()) ? active() : fam();
      const t = T().find((q) => tableRoom(q) === room && Math.hypot(q.x - x, q.z - z) < 2.5) || (T().length >= 4 ? T()[T().length - 1] : null);
      if (t) t.n = Math.min(12, t.n + n); else T().push({ x, z, n, room });
    } else s.n = Math.min(40, s.n + n);
    save.update({ dishes: s });
    refresh();
  }
  function clear() {
    const s = S();
    s.n = 0;
    s.table = [];
    s.carry = 0;
    s.day = 0;
    s.nagged = 0;
    save.update({ dishes: s });
    save.flush();
    refresh();
  }
  // the cat's own washing: what's in the kitchen and on her back; any left in the living room stay
  function washKitchen() {
    const s = S();
    s.n = 0;
    s.carry = 0;
    if (!total()) { s.day = 0; s.nagged = 0; }
    save.update({ dishes: s });
    save.flush();
    refresh();
  }
  const nearestTable = (pp, r) => {
    let best = null;
    for (const t of T()) { if (tableRoom(t) !== active()) continue; const d = Math.hypot(pp.x - (H + t.x), pp.z - t.z); if (d < r && (!best || d < best.d)) best = { t, d }; }
    return best?.t || null;
  };
  function takeTable(t) {
    const s = S();
    s.table = T().filter((q) => q !== t);
    save.update({ dishes: s });
    refresh();
    return t.n;
  }
  // 施工期間碗盤不變老 (James 2026-12-06 三合院擴建): while the crew has the 三合院 closed nobody can
  // get in to wash up, so a pile left before the work neither smells nor costs comfort, and the
  // days the house was closed are taken off its age when the family comes back (s.held = the last
  // day already taken off; kept in the save because the new house is moved into by a reload).
  // (closedJob: the tier-1 job only. While the second floor is built the family is at home and the dishes go on as usual)
  const closed = () => !!closedJob(save.data) && fam() === 'home';
  function hold() {
    const s = S();
    const c = closed();
    if (c ? s.held === clock.day : !s.held) return;
    if (s.held && total() && s.day) s.day += Math.max(0, clock.day - s.held);
    if (c) s.held = clock.day; else delete s.held;
    save.update({ dishes: s });
  }
  // from the third day: -2 at once, then one more every 4 game hours, bigger piles faster (max -40)
  function penalty() {
    const s = S();
    const n = total();
    if (!n) return 0;
    if (closed()) return 0;
    const from = (s.day + 1) * 1440; // the start of the third day (day 1 starts at 0)
    if (clock.total < from) return 0;
    const steps = 2 + Math.floor((clock.total - from) / 240);
    return Math.min(40, steps * (1 + Math.floor(n / 6)));
  }
  const stinky = () => penalty() > 0;

  // ---- the look: a stack of plates and bowls (and flies once it's old) ----
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const plateGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.07, 16);
  const bowlGeo = new THREE.CylinderGeometry(0.3, 0.2, 0.24, 14);
  const white = toon('#f4f2ec');
  const dirty = toon('#b08a5a');
  const flyMat = new THREE.MeshBasicMaterial({ color: '#222' });
  const flies = [];
  let shown = '';
  const spot = { x: 0, y: 0, z: 0 };
  function where() {
    const sk = sink();
    if (sk) { // in the sink, on the counter
      const [x, z] = rotPoint(-0.7, 0, sk.rec.q);
      return { x: sk.rec.x + x, y: 2.5 + (sk.rec.y || 0), z: sk.rec.z + z, q: sk.rec.q, inSink: true, piece: sk, room: sk.room };
    }
    const by = find('gasStove') || find('dishwasher') || find('fridge') || find('catBowl');
    if (by) { // on the floor beside it
      const [x, z] = rotPoint((by.rec.id === 'catBowl' ? 1.2 : 1.8), (by.rec.id === 'catBowl' ? 0.7 : 1.6), by.rec.q); // out in front, by the corner
      return { x: by.rec.x + x, y: 0, z: by.rec.z + z, q: by.rec.q, room: by.room };
    }
    return { x: 2, y: 0, z: 3, q: 0, room: fam() };
  }
  // the living-room piles, and the stack on the cat's back
  const tableGroup = new THREE.Group();
  const carryGroup = new THREE.Group();
  scene.add(tableGroup, carryGroup);
  const tableFlies = [];
  let tableShown = '';
  function smallStack(g, n, old, fliesTo) {
    const k = Math.min(6, n);
    for (let i = 0; i < k; i++) { const m = new THREE.Mesh(plateGeo, i % 3 === 2 && old ? dirty : white); m.position.set((Math.random() - 0.5) * 0.06, 0.04 + i * 0.075, 0); g.add(m); }
    if (n > 1) { const b = new THREE.Mesh(bowlGeo, old ? dirty : white); b.position.set(0.55, 0.12, 0.15); g.add(b); }
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.03), toon('#c79a68')); c.position.set(0.05, 0.08 + k * 0.075, 0); c.rotation.y = 0.4; g.add(c);
    if (old && fliesTo) for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), flyMat); f.userData.a = i * Math.PI; f.userData.h = 0.5 + k * 0.075 + i * 0.12; g.add(f); fliesTo.push(f); }
  }
  function refreshTable() {
    const s = S();
    const old = stinky();
    const key = `${familyHouse()}|${active()}|${JSON.stringify(T())}|${s.carry || 0}|${old}`;
    if (key === tableShown) return;
    tableShown = key;
    tableGroup.clear();
    carryGroup.clear();
    for (const f of tableFlies) flies.splice(flies.indexOf(f), 1);
    tableFlies.length = 0;
    tableGroup.visible = familyHouse();
    for (const t of T()) {
      if (tableRoom(t) !== active()) continue; // only the room they were left in
      const g = new THREE.Group();
      g.position.set(H + t.x, 0, t.z);
      g.scale.setScalar(1.25);
      smallStack(g, t.n, old, tableFlies);
      tableGroup.add(g);
    }
    flies.push(...tableFlies);
    if (s.carry) smallStack(carryGroup, s.carry, false, null);
    carryGroup.scale.setScalar(0.95);
  }
  function refresh() {
    refreshTable();
    const s = S();
    const w = where();
    Object.assign(spot, w);
    item.x = H + w.x; item.z = w.z; item.y = w.y > 1 ? 0 : w.y; // asked from the floor
    const key = `${familyHouse()}|${active()}|${w.room}|${s.n}|${w.x.toFixed(2)}|${w.y}|${w.z.toFixed(2)}|${stinky()}`;
    if (key === shown) return;
    shown = key;
    group.clear();
    flies.length = 0;
    group.visible = s.n > 0 && familyHouse() && w.room === active();
    if (!s.n) { onComfort?.(); return; }
    group.position.set(H + w.x, w.y, w.z);
    group.scale.setScalar(w.inSink ? 1 : 1.3);
    group.rotation.y = (w.q * Math.PI) / 2;
    const old = stinky();
    // two stacks: plates, then bowls on the side
    const plates = Math.min(12, Math.ceil(s.n * 0.6));
    const bowls = Math.min(8, s.n - Math.ceil(s.n * 0.6));
    for (let i = 0; i < plates; i++) {
      const m = new THREE.Mesh(plateGeo, i % 3 === 2 && old ? dirty : white);
      m.position.set((Math.random() - 0.5) * 0.08, 0.04 + i * 0.075, (Math.random() - 0.5) * 0.08);
      group.add(m);
    }
    for (let i = 0; i < bowls; i++) {
      const m = new THREE.Mesh(bowlGeo, i % 2 && old ? dirty : white);
      m.position.set(0.62 + (Math.random() - 0.5) * 0.06, 0.12 + i * 0.16, 0.1);
      group.add(m);
    }
    // chopsticks across the top
    const top = 0.1 + plates * 0.075;
    for (const dz of [-0.05, 0.05]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.03), toon('#c79a68')); c.position.set(0.1, top, dz); c.rotation.y = 0.3; group.add(c); }
    if (old) for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), flyMat); f.userData.a = (i * Math.PI * 2) / 3; f.userData.h = top + 0.4 + i * 0.12; group.add(f); flies.push(f); }
    onComfort?.();
  }
  (function buzz() {
    const t = performance.now() / 1000;
    for (const f of flies) { const a = f.userData.a + t * 3.1; f.position.set(Math.cos(a) * 0.55, f.userData.h + Math.sin(t * 7 + a) * 0.12, Math.sin(a * 1.3) * 0.45); }
    // the stack rides on the cat's back
    const s = S();
    carryGroup.visible = !!s.carry;
    if (s.carry) {
      carryGroup.position.set(player.pos.x, player.pos.y + 1.35 + Math.abs(Math.sin(t * 9)) * 0.04, player.pos.z);
      carryGroup.rotation.y = player.heading ?? 0;
      // James 2026-12-06「如果持有碗盤 靠近洗碗機將會自動把送去洗」: walking up to a dishwasher with
      // the stack on her back, it goes straight in and washes itself (the cat doesn't have to stay)
      const dw = isHome() && !washing ? find('dishwasher') : null;
      if (dw && dw.room === active() && Math.hypot(player.pos.x - (H + dw.rec.x), player.pos.z - dw.rec.z) < 2.6) {
        const n = s.carry;
        s.carry = 0;
        if (!total()) { s.day = 0; s.nagged = 0; }
        save.update({ dishes: s });
        save.flush();
        refresh();
        play('dishes');
        setTimeout(() => play('dishwasher', 9), 500);
        needs.bump('fun', 2);
        thoughts.say(`把 ${n} 個碗盤推進洗碗機，按下開關……它自己會洗乾淨！`);
        onCatWash?.();
      }
      // in the kitchen: put them down by the sink (or on the floor by the stove)
      else if (isHome() && spot.room === active() && Math.hypot(player.pos.x - (H + spot.x), player.pos.z - spot.z) < 3.6) {
        s.n = Math.min(40, s.n + s.carry);
        s.carry = 0;
        save.update({ dishes: s });
        refresh();
        play('dishes');
        thoughts.say(sink() ? '碗盤放進水槽了。要洗的話按「洗碗盤」。' : '放到廚房地上了……沒有水槽，洗不了。');
      }
    }
    requestAnimationFrame(buzz);
  })();

  // ---- the cat washes them (about 5 game minutes = 10 s) ----
  let washing = null; // 'cat' | 'lala' | 'gao'
  const item = {
    name: 'dishes', label: '洗碗盤', x: 0, z: 0, y: 0, r: 3.2,
    enabled: () => (S().n > 0 || (S().carry || 0) > 0) && !washing && isHome() && spot.room === active(),
    run: () => catWash(),
    // close to the pile, washing comes before the stove's or the fridge's own prompt
    test: (pp) => item.enabled() && Math.abs(pp.y - item.y) < 1.6 && Math.hypot(pp.x - item.x, pp.z - item.z) < item.r,
  };
  interactables.push(item);
  // a pile in the living room: stack it up and carry it to the kitchen
  const pickItem = {
    name: 'dishesTable', label: '收碗盤（拿去廚房）', x: 0, z: 0, y: 0, r: 0,
    test: (pp) => !washing && isHome() && familyHouse() && Math.abs(pp.y) < 1.6 && !!nearestTable(pp, 3.4),
    run: () => {
      const t = nearestTable(player.pos, 3.4);
      if (!t) return;
      const s = S();
      s.carry = Math.min(24, (s.carry || 0) + takeTable(t));
      save.update({ dishes: s });
      refresh();
      play('dishes');
      thoughts.say(`把碗盤疊起來背在背上（${s.carry} 個）……走到廚房就會放下。`);
    },
  };
  interactables.push(pickItem);
  function catWash() {
    if (!canWash()) { thoughts.say('沒有水槽，洗不了……大遠百廚具設備行有流理台和洗碗機。'); return; }
    washing = 'cat';
    const sk = sink();
    const piece = sk || find('dishwasher');
    const [fx, fz] = rotPoint(sk ? -0.2 : 0.4, sk ? 0.1 : 0.2, piece.rec.q);
    game.rest({ x: H + piece.rec.x + fx, y: 2.5 + (piece.rec.y || 0), z: piece.rec.z + fz, action: 'sit', mood: 'curious', hop: true, kind: 'play', face: (piece.rec.q * Math.PI) / 2 + Math.PI, line: sk ? '跳上流理台，用肉球洗碗……（約 5 分鐘）' : '把碗盤一個一個推進洗碗機……（約 5 分鐘）' });
    // the tap running and plates knocking (James 2026-12-05); a dishwasher hums instead
    setTimeout(() => (sk ? play('wash', 9) : play('dishwasher', 9)), 700);
    setTimeout(() => {
      washing = null;
      washKitchen();
      play('dishes');
      needs.bump('fun', 4);
      thoughts.say('碗盤洗好了！雖然毛都濕了，家裡乾淨多了。');
      onCatWash?.();
    }, 10_000);
  }

  // ---- asking 拉拉 or 高市長 ----
  function askOption(who) {
    const n = total();
    if (!n || washing) return [];
    const p = people[who];
    if (p.asleep || p.away || p.choring) return [];
    return [{ label: `🧽 請${who === 'lala' ? '她' : '他'}去洗碗（${n} 個）`, run: () => ask(who) }];
  }
  function ask(who) {
    const p = people[who];
    const L = LINES[who];
    if (!canWash()) { bubbles.show(p.item, pick(L.noSink), 5.2, 3); return; }
    if (hungry(who)) { bubbles.show(p.item, who === 'lala' ? '我餓到沒力氣洗碗了……先給我吃的🥺' : '肚子空空，市長罷工。先吃飯。', 5.2, 3); return; }
    // 家的等級 Lv4: more willing (James 2026-12-05)
    if (Math.random() >= (homeLevel?.askYes(who) ?? ASK_YES[who])) { bubbles.show(p.item, pick(L.no), 5.2, 3); return; }
    bubbles.show(p.item, pick(L.yes), 5.2, 3);
    washing = who;
    let over = false;
    const finish = () => { if (over) return; over = true; washing = null; clear(); thoughts.say(L.done); affinity?.add(who, 1); };
    // first round the living room for what was left there, then to the sink
    const next = () => {
      if (over) return;
      const t = T()[0];
      if (t) {
        let got = false;
        const take = () => { if (over || got) return; got = true; const s = S(); if (T().includes(t)) { s.n += takeTable(t); save.update({ dishes: s }); refresh(); play('dishes'); } next(); };
        if (tableRoom(t) !== active() || !p.chore('collect', take, { x: H + t.x, z: t.z })) take(); // a pile in another room: picked up on the way
        else setTimeout(take, 15_000); // couldn't get round to it (furniture, the cat in the way): picked up all the same
        return;
      }
      // the sink is in another room (the kitchen wing): off they go, back when it's done
      if (!p.chore('wash', finish)) { bubbles.show(p.item, who === 'lala' ? '我去廚房洗～' : '市長去廚房洗碗。', 5.2, 3); setTimeout(finish, 20_000); }
    };
    next();
    setTimeout(finish, 90_000); // walking there got stuck: the dishes still get done
  }

  // 自己收碗 (James 2026-12-05 「拉拉跟高市長偶爾還是要自己收一下碗盤 大概4成機率會自己收」): after a meal,
  // 4 in 10 times they take their own bowl and plate (2) from where they ate to the sink and wash them
  // (walking over and standing at the sink, the same chore animations as when asked)
  function selfClear(who, at) {
    if (Math.random() >= 0.4) return;
    setTimeout(() => {
      const p = people[who];
      if (washing || p.asleep || p.away || p.choring || hungry(who)) return;
      const x = at ? at.x - H : null;
      const t = at ? T().find((q) => tableRoom(q) === active() && Math.hypot(q.x - x, q.z - at.z) < 2.5) : null;
      if (!t && !S().n) return;
      washing = who;
      let over = false;
      const finish = () => {
        if (over) return;
        over = true;
        washing = null;
        const s = S();
        s.n = Math.max(0, s.n - 2);
        if (!total()) s.day = 0;
        save.update({ dishes: s });
        refresh();
        onComfort?.();
        if (isHome()) thoughts.say(`${nameOf[who]}吃完自己把碗盤收去洗了。`);
      };
      const wash = () => {
        if (over) return;
        if (!canWash()) { over = true; washing = null; return; } // carried to the sink corner, no sink to wash in
        if (!p.chore('wash', finish)) setTimeout(finish, 12_000);
      };
      const take = () => {
        if (over) return;
        const s = S();
        if (t && T().includes(t)) { const n = Math.min(2, t.n); t.n -= n; if (t.n <= 0) takeTable(t); s.n += n; save.update({ dishes: s }); refresh(); play('dishes'); }
        wash();
      };
      bubbles.show(p.item, who === 'lala' ? pick(['我自己收～', '吃飽了，碗我拿去洗。']) : pick(['自己的碗自己洗。', '市長以身作則。']), 5.2, 3);
      if (t) { if (!p.chore('collect', take, { x: H + t.x, z: t.z })) take(); else setTimeout(take, 15_000); } else wash();
      setTimeout(finish, 60_000);
    }, 20_000); // once they've finished eating
  }

  // ---- they cook for themselves ----
  let cooking = null;
  function tryCook() {
    if (cooking || washing || !isHome() || !kitchenReady()) return;
    const m = clock.dayMin;
    const weekend = (clock.day - 1) % 7 >= 5;
    const slot = m >= 17 * 60 + 30 && m < 19 * 60 + 30 ? 'dinner' : weekend && m >= 11 * 60 + 30 && m < 13 * 60 ? 'lunch' : null;
    if (!slot) return;
    const s = S();
    if (s.meals.day !== clock.day) s.meals = { day: clock.day };
    if (s.meals[slot]) return;
    if (Math.random() > (homeLevel?.cookChance() ?? 0.03)) return; // checked every 3 s: most meal windows, not all
    const who = ['lala', 'gao'].filter((k) => (affinity?.heartsOf(k) || 0) >= (homeLevel?.cookHearts() ?? 4) && !people[k].asleep && !people[k].away && !people[k].choring && !hungry(k));
    if (!who.length) return;
    const k = pick(who);
    s.meals[slot] = k;
    save.update({ dishes: s });
    const p = people[k];
    const dish = pick(MEALS);
    cooking = k;
    bubbles.show(p.item, pick(LINES[k].cookStart), 5.2, 3);
    let over = false;
    const done = () => {
      if (over) return;
      over = true;
      cooking = null;
      add(3); // the pot, their bowl, the cat's
      if (isHome()) {
        needs.bump('food', 25);
        needs.bump('fun', 5);
        thoughts.say(`${nameOf[k]}煮了${dish}，小咪也分到一小碗。好香。`);
      }
    };
    if (!p.chore('cook', done)) setTimeout(done, 24_000); // the stove is in the kitchen wing: cooking out of sight
    setTimeout(done, 70_000);
  }

  // 拉拉 / 高市長 at the stove or the sink: frying and running water while they are at it, when the
  // cat is home to hear it (James 2026-12-05)
  setInterval(() => {
    if (!isHome()) return;
    for (const k of ['lala', 'gao']) {
      const act = people[k]?.choreAct;
      if (act === 'cook') play('sizzle', 4.5);
      else if (act === 'wash') play(sink() ? 'wash' : 'dishwasher', 4.5);
    }
  }, 4000);

  // dishes in the sink or on the floor: reminders as it starts to smell
  let lastPen = 0;
  setInterval(() => {
    hold();
    tryCook();
    rescue();
    if (isHome()) unstick();
    refresh();
    const pen = penalty();
    if (pen !== lastPen) { lastPen = pen; onComfort?.(); }
    const s = S();
    if (pen > 0 && s.nagged !== clock.day && isHome()) {
      s.nagged = clock.day;
      save.update({ dishes: s });
      // (James 2026-12-06) say where they are, so they can be found
      const tn = T().reduce((a, t) => a + t.n, 0);
      const far = s.n && spot.room !== active(); // (James 2026-12-06: the sink is in the kitchen wing, out of sight from here)
      const at = [s.n ? `${sink() ? '廚房水槽' : '廚房地上'} ${s.n} 個${far ? '，在隔壁廚房，走過去按「洗碗盤」' : ''}` : '', tn ? `客廳 ${tn} 個` : '', s.carry ? `背上 ${s.carry} 個` : ''].filter(Boolean).join('、');
      thoughts.say(canWash() ? `碗盤堆了好幾天，開始有味道了（舒適度 -${pen}；${at}）。自己洗，或請高市長幫忙。` : `碗盤堆到第三天，蒼蠅來了（舒適度 -${pen}；${at}）。要先買流理台或洗碗機才能洗。`);
    }
  }, 3000);
  hold();
  rescue();
  refresh();

  return { find, selfClear, add, clear, penalty, askOption, get n() { return S().n; }, get total() { return total(); }, get table() { return T(); }, canWash, kitchenReady, tryCook, catWash, ask, refresh };
}
