import { buffOn } from './buffs.js';
import * as THREE from 'three';
import { HOME } from './world.js';
import { CATALOG, LALA_FOOD, rotPoint, BED_LIE, BED_TOP } from './furniture.js';
import { buildPerson, dresser, setFace, findPath, pathOut, freeCell, familyGrid, wanderBox, drawTv, screenOff, animateProps, bedMove, bedTime, SIT_EDGE, SIT_BED, bedEntries, pickNew, hungerPangs, BED_DOWN } from './lala.js';

// 高市長 (James 2026-12-04): 拉拉's husband, the cat's other human. Same chunky style as 拉拉,
// from his photos: short thick messy black hair, clear-framed glasses, a loose light grey tee,
// black trousers and trainers, a bead bracelet, a tattoo on his forearm, a big grin.
// A civil servant on nine to five: on weekdays he heads out to 市政府 at 08:30 and comes back at
// 17:00 give or take ten minutes; weekends (every 6th and 7th day) he's home. At home he watches
// films, scrolls his phone in bed, stretches, potters about; asleep 23:00–07:00 on his side of the
// bed. He texts the cat in his own way (dry, a bit official, soft underneath), and wants dinner.

const H = HOME.x;
const LOOK = {
  pants: true, shortHair: true, glasses: true, shortSleeves: true, tattoo: true, bracelet: true, grin: true,
  colors: { skin: '#f2d6c3', hair: '#1c1a1a', top: '#d8d4cd', skirt: '#232428', shoe: '#1f1f22', shoeAccent: '#3b3b3e', blush: '#efb2a6', duvet: '#9cc3de' },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const WORK_OUT = 8 * 60 + 30;
const WORK_BACK = 17 * 60;
const isWorkday = (day) => { const d = ((day - 1) % 7) + 1; return d <= 5; }; // day 1 is a Monday

// his messages: dry, a little 公文-speak, fond of the cat underneath
const CHAT = {
  out: { any: ['收到。出門注意安全，戴安全帽。', '好，記得帶鑰匙。上次你沒帶。', '路上小心，不要跟陌生人走。', '准了。', '幾點回來？要報備。', '出門前有沒有喝水？'], work: ['我在上班，市府很忙。你出門小心。'] },
  home: { any: ['好，門我幫你留著。', '收到，回來記得洗手。', '慢慢回來，不趕。', '回來剛好，我買了點心（不是給貓的）。', '回來陪我看片。'], work: ['我也快下班了，家裡見。', '收到。我晚點才到家，你先回去。'] },
  what: {
    work: ['在批公文。', '開會中，主管講了四十分鐘。', '在打字，民眾陳情好多。', '在看預算表，眼睛好花。', '午休，在吃排骨便當。', '在跑公文流程，三個章還沒蓋。'],
    tv: ['在看港片，警察跟臥底那種。', '看電影，劇情很燒腦。', '在看紀錄片，講城市規劃。'],
    phone: ['在滑手機，看新聞。', '躺著，在看哪裡有好吃的。', '在看機車評測，想換車（不要跟拉拉說）。'],
    any: ['在家發呆。', '在伸懶腰，腰好痠。', '在找遙控器。', '在想晚餐。'],
  },
  eat: { full: ['吃飽了，今天吃了雞腿飯。', '飽了，拉拉的零食我偷吃了一點。'], hungry: ['還沒，等你帶飯回來。', '餓了。燒臘便當，拜託。', '沒吃，公文比飯重要（騙你的，好餓）。'], mid: ['吃了一點，晚上再吃。'] },
  miss: { home: ['我就在家啊。過來，給你摸頭。', '轉頭就看到我了。'], away: ['嗯……我也是。', '早點回來。', '想你這件事，已閱。', '我也想你，拉拉也是。'] },
  love: { any: ['嗯，我也是。（不准說出去）', '知道了，最喜歡你了，好了吧。', '突然講這個，是不是又弄壞什麼東西？', '收到。我也最喜歡小咪。'] },
  tired: { work: ['辛苦了，下班帶你去吃好吃的。', '累的話跟主任說一聲，休息一下。', '上班就是這樣，撐過去。'], any: ['那就早點睡。', '過來，我幫你按摩。', '累就躺著，不要硬撐。'] },
  happy: { any: ['不錯，值得嘉獎。', '開心就好，記得跟拉拉分享。', '好，那今天加菜。', '什麼好事？說來聽聽。'] },
  pic: { any: ['帥。可以當市府吉祥物。', '這張可以，我存了。', '角度不錯，誰教你的？', '可愛到違規，開罰（給你一個罐罐）。'] },
  sticker: { any: ['👍', '收到。', '已讀。', '😎', '🐱👌', '（回了一個敬禮貼圖）🫡', '好。'] },
};

export function createGao(scene, { door = null, home, bubbles, needs, player, game, save, phone, clock, isHome, atWork = () => false, walls = () => [] }) {
  const L = buildPerson(LOOK);
  scene.add(L.group);
  if (!save.data.gao) save.update({ gao: { hunger: 80 } });
  const S = () => save.data.gao;
  const pos = new THREE.Vector3(H + 4, 0, 2);
  let heading = 0;
  let state = null;
  let stuck = 0; // tries in a row with no way through
  let last = null;
  let walkPhase = 0;
  let lineCool = 6;
  const speaker = { x: 0, z: 0 };
  const solid = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 3.9, z: 0 }, enabled: true, person: true };

  const P = {
    stand: { lie: 0, skirt: 0, legs: 0, armL: [0, 0.1], armR: [0, -0.1], head: [0, 0], eyes: 1 },
    // on the sofa (James 2026-12-05 建模: he sat down inside the cushion, his legs out of sight
    // in it): on top of it, his short legs out in front of him, the feet over the edge
    sitTv: { lie: 0, skirt: -1.35, legs: 0.75, armL: [-0.4, 0.5], armR: [-0.4, -0.5], head: [0.05, 0], eyes: 1 },
    standTv: { lie: 0, skirt: 0, legs: 0, armL: [-1.2, 0.9], armR: [-1.2, -0.9], head: [0.05, 0], eyes: 1 },
    lie: { lie: 1, skirt: 0, legs: 0, armL: [0, 0.15], armR: [0, -0.15], head: [0, 0], eyes: 0, blanket: true },
    phoneLie: { lie: 1, skirt: 0, legs: 0, armL: [-1.5, 0.36], armR: [-1.5, -0.36], head: [0.34, 0], eyes: 1, phone: true, blanket: true, cover: 0.8 },
    sitEdge: SIT_EDGE,
    sitBed: SIT_BED,
    // (James 2026-12-05 建模: the arms went straight up through the sides of his head; they go
    // up and out now, clear of it)
    stretch: { lie: 0, skirt: 0, legs: 0, armL: [-2.8, -0.5], armR: [-2.8, 0.5], head: [-0.25, 0], eyes: 1 },
    pet: { lie: 0, skirt: 0, legs: 0, armL: [-0.3, 0.2], armR: [-1.05, -0.15], head: [0.4, 0], eyes: 1 },
    eat: { lie: 0, skirt: 0, legs: 0, armL: [-1.2, 0.3], armR: [-1.9, -0.25], head: [0.1, 0], eyes: 1 },
  };
  P.lieOpen = { ...P.lie, blanket: false, eyes: 1 };
  const seatTmp = new THREE.Vector3();
  const BED_POSE = { stand: P.stand, edge: P.sitEdge, bed: P.sitBed, lie: P.lieOpen };
  // at the stove or the sink (James 2026-12-05): standing, hands on the work, looking down at it
  P.chore = { ...P.stand, armL: [-1.1, 0.35], armR: [-1.3, -0.3], head: [0.35, 0] };
  const cur = JSON.parse(JSON.stringify(P.stand));
  let target = P.stand;

  // ---- his face (James 2026-12-05 建模), the same way as 拉拉's: what he is doing -> a face, and
  // over that (first match wins) asleep, a reaction for a moment, with the cat, kept waiting for
  // a meal (in bursts: hungerPangs in lala.js; not on his way out on a trip), the small hours
  const FACE_FOR = { pet: 'content', eat: 'happy', stretch: 'content', cook: 'focus', tv: 'neutral', phone: 'neutral', wash: 'neutral', collect: 'neutral', wander: 'neutral' };
  const SAY_FACE = { tv: 'happy', phone: 'happy', wander: 'happy' };
  let reaction = null;
  let reactT = 0;
  const pangs = hungerPangs();
  function react(mood, secs = 2.5) { if (!(state?.kind === 'do' && state.act === 'sleep')) { reaction = mood; reactT = secs; } }
  function faceNow(dt) {
    if (reaction && (reactT -= dt) <= 0) reaction = null;
    if (target.eyes === 0) return 'asleep';
    if (reaction) return reaction;
    if (FACE_FOR[state.kind]) return FACE_FOR[state.kind];
    const g = S();
    if (pangs.on(dt, !!g.want && !trip)) return clock.total - g.asked > 60 ? 'grumpy' : 'hungry';
    const act = state.kind === 'do' ? state.act : state.act || state.then?.act;
    const h = clock.hour;
    if (h >= 23 || h < 6 || act === 'sleep' || (state.kind === 'getup' && state.bed)) return 'sleepy';
    return (state.kind === 'do' && FACE_FOR[act]) || 'neutral';
  }

  // (the same grid as 拉拉's, of the layout that is showing: lala.js familyGrid. He keeps ticking
  // while he is out of sight in another of the cat's houses, so it is asked for every time.)
  const blockedGrid = () => familyGrid(save.data.house, home.floorRects(), walls());
  const lx = () => pos.x - H;
  // somewhere to potter over to (the 客廳 side of the 正身's wall)
  function wanderTarget() { const [x0, x1, z0, z1] = wanderBox(save.data.house, 'gao', home.wallX); return [x0 + Math.random() * (x1 - x0), z0 + Math.random() * (z1 - z0)]; }
  const first = (id) => home.placedOf(id)[0] || null;
  function place(p, spot, pose) {
    const r = p.rec;
    const [ax, az] = rotPoint(spot.at[0], spot.at[1], r.q);
    const [sx, sz] = rotPoint(spot.seat[0], spot.seat[2], r.q);
    return { at: [r.x + ax, r.z + az], x: r.x + sx, y: spot.seat[1] + (r.y || 0), z: r.z + sz, face: spot.face + (r.q * Math.PI) / 2, pose };
  }
  // 做飯、洗碗 (James 2026-12-05): standing in front of the stove, or of the sink / dishwasher
  let choreDone = null;
  let onMeal = null;
  let onGive = null; // a 想吃 wish for this food comes true (James 2026-12-05)
  let onMissed = null;
  // 收碗盤 (James 2026-12-05): bending over the dishes left where they ate, from whichever side is free
  let collectAt = null;
  function collectSpot() {
    if (!collectAt) return null;
    const x = collectAt.x - H;
    const z = collectAt.z;
    const grid = blockedGrid();
    for (const [dx, dz] of [[0, 1.4], [0, -1.4], [1.4, 0], [-1.4, 0], [1, 1], [-1, -1]]) {
      if (!freeCell(grid, x + dx, z + dz)) continue;
      return { at: [x + dx, z + dz], x: x + dx, y: 0, z: z + dz, face: Math.atan2(-dx, -dz), pose: 'chore' };
    }
    return { at: [x, z + 1.4], x, y: 0, z: z + 1.4, face: Math.PI, pose: 'chore' };
  }
  function choreSpot(act) {
    const sink = first('kitchenCounter');
    const piece = act === 'cook' ? first('gasStove') : sink || first('dishwasher');
    if (!piece) return null;
    const x = act === 'wash' && piece === sink ? -0.7 : 0;
    return place(piece, { at: [x, 2.1], seat: [x, 0, 2.1], face: Math.PI }, 'chore');
  }
  function spotFor(act) {
    if (act === 'cook' || act === 'wash') return choreSpot(act);
    if (act === 'collect') return collectSpot();
    const bed = first('bigBed');
    if (act === 'sleep' || act === 'phone') {
      if (!bed) return act === 'sleep' ? { at: [8, 6], x: 8, y: 0.25, z: 4.2, face: 0, pose: 'lie' } : null;
      // his side of the bed: the mirror of 拉拉's. He gets in from his own side when there is floor
      // to stand on there, else round the other (the bed against a wall).
      const grid = blockedGrid();
      const onBed = pos.y > 0.5;
      let s = null;
      let fallback = null;
      for (const at of bedEntries(1.9)) {
        const t = place(bed, { at, seat: [1.9, BED_LIE, -0.4 + BED_DOWN], face: 0 }, act === 'sleep' ? 'lie' : 'phoneLie');
        fallback = fallback || t;
        if (!freeCell(grid, t.at[0], t.at[1])) continue;
        s = s || t;
        if (onBed || findPath(grid, lx(), pos.z, t.at[0], t.at[1])) { s = t; break; }
      }
      s = s || fallback;
      s.quilt = '#9cc3de'; // under the bed's blue duvet
      s.top = s.y + BED_TOP - BED_LIE; // sitting on it on the way in and out
      return s;
    }
    if (act === 'tv') {
      const tv = first('tvStand');
      if (!tv) return null;
      const sofa = first('sofa');
      if (sofa) { const s = place(sofa, { at: [0, 2.4], seat: [0.9, 1.62, 0.15], face: 0 }, 'sitTv'); s.face = Math.atan2(tv.rec.x - s.x, tv.rec.z - s.z); s.screen = tv.group.userData.screen; return s; }
      // standing a few steps in front of the screen
      const [fx, fz] = rotPoint(4.5, 2.2, tv.rec.q);
      const x = tv.rec.x + fx;
      const z = tv.rec.z + fz;
      return { at: [x, z], x, y: 0, z, face: Math.atan2(tv.rec.x - x, tv.rec.z - z), pose: 'standTv', screen: tv.group.userData.screen };
    }
    return null;
  }

  // ---- the day ----
  const D = () => {
    const g = S();
    if (!g.day || g.day.n !== clock.day) {
      // tonight's arrival: 17:00, give or take ten minutes
      g.day = { n: clock.day, back: WORK_BACK + Math.round(Math.random() * 20 - 10), out: false, home: false };
      save.update({ gao: g });
    }
    return g.day;
  };
  const sleepTime = () => { const m = clock.dayMin; return m >= 23 * 60 || m < 7 * 60 || (S().sleepUntil && clock.total < S().sleepUntil); };
  // on a trip with 拉拉 (James 2026-12-04): away like at work, however long it takes
  let trip = null;
  let present = true; // at another of the cat's houses: unseen
  let justBack = false;
  let tripReply = null;
  const atOffice = () => { if (trip) return true; const d = D(); const m = clock.dayMin; return isWorkday(clock.day) && m >= WORK_OUT && m < d.back; };

  function choose() {
    if (sleepTime()) return 'sleep';
    const w = { tv: 3, phone: 2, wander: 1.5, stretch: 0.6 };
    if (!first('tvStand')) delete w.tv;
    if (!first('bigBed')) w.wander += w.phone || 0, delete w.phone;
    if (last && w[last] && last !== 'wander') w[last] *= 0.3;
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) return k; }
    return 'wander';
  }
  const durFor = (act) => (act === 'cook' ? 24 : act === 'wash' ? 20 : act === 'collect' ? 3 : act === 'sleep' ? 30 : act === 'stretch' ? 5 : 40 + Math.random() * 60);
  // in bed: he gets up from there properly before anything else (James 2026-12-04)
  const seated = () => state.kind === 'do' && !!state.spot?.at && (pos.y > 0.5 || cur.lie > 0.5);
  const then = (next) => (typeof next === 'function' ? next() : go(next));
  function go(act, instant = false) {
    if (!instant && seated()) { if (!sameSpot(act)) getUp(act); return; }
    if (!instant && offBed(act)) return; // half way in or out: finish that first
    last = act;
    if (act === 'wander' || act === 'stretch') {
      const grid = blockedGrid();
      for (let k = 0; k < 30; k++) {
        const [tx, tz] = wanderTarget();
        const path = findPath(grid, lx(), pos.z, tx, tz);
        if (path) { state = { kind: 'walk', path, i: 0, then: { kind: 'do', act, t: 0, dur: durFor(act), spot: { pose: act === 'stretch' ? 'stretch' : 'stand' } } }; return; }
      }
      state = { kind: 'do', act, t: 0, dur: 5, spot: { pose: 'stand' } };
      return;
    }
    const s = spotFor(act);
    if (!s) return go('wander', instant);
    if (instant) {
      pos.set(H + s.x, s.y, s.z);
      heading = s.face;
      target = P[s.pose];
      Object.assign(cur, JSON.parse(JSON.stringify(target)));
      state = { kind: 'do', act, spot: s, t: 0, dur: durFor(act) };
      return;
    }
    const path = findPath(blockedGrid(), lx(), pos.z, s.at[0], s.at[1]);
    // no way there right now: wait and try again rather than popping across the room; only when
    // it stays shut (walled in) does he go anyway
    if (!path) {
      if (++stuck < 4) { state = { kind: 'do', act: 'wander', t: 0, dur: 3, retry: act }; return; }
      stuck = 0;
      // (James 2026-12-05: never popped across the room.) No way to the bed at all: he lies down
      // on the floor where he is; anything else he gives up on
      if (act === 'sleep') {
        const here = { x: lx(), y: 0.25, z: pos.z, face: heading, pose: 'lie' };
        state = { kind: 'settle', act, spot: here, t: 0, from: pos.clone(), fromH: heading };
        if (isHome()) bubbles.show(speaker, '走不到床那邊……今天睡地板。', 5.2, 3);
        return;
      }
      return go('wander');
    }
    stuck = 0;
    state = { kind: 'walk', path, i: 0, then: { kind: 'settle', act, spot: s, t: 0 } };
  }
  // In bed, or half way in or out of it: that move finishes first, then `f` (a function, or what
  // to do next). (James 2026-12-05: nobody steps off the bed through the air.)
  function offBed(f) {
    if (state.kind === 'getup') { state.next = f; return true; }
    if (state.kind === 'settle' && pos.y > 0.3) { state.after = f; return true; }
    if (seated()) { getUp(f); return true; }
    return false;
  }
  function getUp(next) {
    const s = state.spot?.at ? state.spot : { at: [lx(), pos.z] };
    const bed = cur.lie > 0.5 && pos.y > 1;
    state = { kind: 'getup', t: 0, from: pos.clone(), fromH: heading, to: new THREE.Vector3(H + s.at[0], 0, s.at[1]), next, bed, top: s.top };
    state.toH = Math.atan2(state.to.x - pos.x, state.to.z - pos.z);
    if (!bed) target = P.stand;
  }
  // asleep <-> on the phone in the same place in the bed: only the pose changes
  function sameSpot(next) {
    const a = state.spot;
    const b = a?.at && spotFor(next);
    if (!b || Math.hypot(a.x - b.x, a.z - b.z) > 0.2 || Math.abs(a.y - b.y) > 0.2) return false;
    b.at = a.at; // out the side he got in
    state = { kind: 'do', act: next, spot: b, t: 0, dur: durFor(next) };
    return true;
  }
  // off to work: out of the door (the lift corner by the entrance), and gone until the evening
  function leave() {
    if (present && offBed(leaveNow)) return; // out of bed properly first (James 2026-12-05)
    leaveNow();
  }
  function leaveNow() {
    const grid = blockedGrid();
    const path = pathOut(grid, lx(), pos.z, 0, -8.2); // (pathOut: also from a seat that is boxed in. James 2026-12-06 三合院擴建)
    // out through the front door: it opens, then he's gone
    state = path ? { kind: 'walk', path, i: 0, then: { kind: 'door', t: 0 } } : { kind: 'door', t: 0 };
    target = P.stand;
  }
  function arrive() {
    door?.open();
    pos.set(H, 0, -8.2);
    heading = 0;
    state = { kind: 'do', act: 'wander', t: 0, dur: 4, spot: { pose: 'stand' } };
    if (justBack) { justBack = false; return; }
    react('happy', 3);
    if (isHome()) bubbles.show(speaker, pick(['我回來了～', '市長下班了！', '回家囉，今天好累。']), 5.2, 3);
    else phone.receive('gao', pick(['到家了。你在哪？', '下班回家了，家裡沒人？', '我到家了，冰箱有布丁不准吃（是給拉拉的）。']));
  }

  // ---- meals: dinner (and lunch at the weekend); he asks the cat, else he gets by on his own ----
  const MEALS = [[12 * 60, '午餐', false], [18 * 60 + 40, '晚餐', true]];
  function mealTick() {
    const g = S();
    const m = clock.dayMin;
    if (!g.meals || g.meals.day !== clock.day) g.meals = { day: clock.day, done: [] };
    for (const [at, name, weekday] of MEALS) {
      if (!weekday && isWorkday(clock.day)) continue;
      // 家人別吵!! (James 2026-12-05, buffs.js): half the meals, so no weekend lunch request
      if (name !== '晚餐' && buffOn('familyHunger')) continue;
      // (!trip: the first moments after the game opens during a trip he is not "away" yet. James 2026-12-06 三合院擴建)
      if (m >= at && m < at + 180 && !g.meals.done.includes(name) && !g.want && state.kind !== 'away' && !trip) {
        const keys = Object.keys(LALA_FOOD).filter((k) => LALA_FOOD[k].fill >= 35 && !LALA_FOOD[k].home && !LALA_FOOD[k].festival);
        g.want = keys[Math.floor(Math.random() * keys.length)];
        g.meal = name;
        g.asked = clock.total;
        pangs.show(4);
        phone.receive('gao', pickNew('ask', [`${name}有著落了嗎？想吃${LALA_FOOD[g.want].name}。`, `小咪，${name}幫我帶${LALA_FOOD[g.want].name}好嗎？市長請客（小魚乾你出）。`, `餓了。${LALA_FOOD[g.want].name}，一份，謝謝。`, `${name}時間。${LALA_FOOD[g.want].name}，可以嗎？`, `報告小咪：市長的${name}還沒有著落，建議方案是${LALA_FOOD[g.want].name}。`, `肚子比議會還吵。${name}想吃${LALA_FOOD[g.want].name}。`]));
      }
    }
    // nobody brought anything: he sorts himself out (instant noodles)
    // out (work, a trip): he eats out, no noodles, no missed meal (James 2026-12-05)
    if (g.want && state.kind === 'away') { g.meals.done.push(g.meal); g.want = null; g.hunger = Math.max(g.hunger ?? 60, 70); }
    if (g.want && clock.total - g.asked > 120) {
      g.meals.done.push(g.meal);
      g.want = null;
      g.hunger = 70;
      phone.receive('gao', pickNew('gaveUp', ['算了，我自己泡麵了。', '不用了，我煮了泡麵加蛋。', '自己解決了，下次記得喔。', '等不到，先吃泡麵了。下一餐靠你了。', '我用泡麵解決了，加了兩顆蛋，算豪華版。', '冰箱只剩泡麵和你的罐罐，我選了泡麵。', '又是泡麵。沒事，市長習慣了。']));
      onMissed?.(); // 肚子餓 (James 2026-12-05): a meal nobody brought
    }
    const gm = Math.max(0, clock.total - (g.lastMin ?? clock.total));
    g.lastMin = clock.total;
    g.hunger = Math.max(5, (g.hunger ?? 80) - (gm / 60) * (state.kind === 'do' && state.act === 'sleep' ? 2 : 6) * (buffOn('familyHunger') ? 0.5 : 1));
    save.update({ gao: g });
  }
  const foodInBag = () => {
    const bag = save.data.bag || {};
    const g = S();
    if (g.want && (bag[LALA_FOOD[g.want].name] || 0) > 0) return g.want;
    return Object.keys(LALA_FOOD).find((k) => (bag[LALA_FOOD[k].name] || 0) > 0) || null;
  };

  // ---- his phone ----
  let picked = {};
  function chat(kind) {
    if (trip) return tripReply?.('gao', kind) || null;
    if (state.kind === 'do' && state.act === 'sleep') { S().unseen = true; return null; }
    const g = S();
    if (!g.chatGain || g.chatGain.day !== clock.day) g.chatGain = { day: clock.day, n: 0 };
    if (g.chatGain.n < 3) { g.chatGain.n++; needs.bump('fun', 3); }
    const L2 = CHAT[kind] || CHAT.sticker;
    const doing = state.kind === 'away' ? 'work' : state.kind === 'do' ? state.act : 'any';
    let pool = [];
    if (kind === 'what') pool = L2[doing] || L2.any;
    else if (kind === 'eat') pool = g.want ? L2.hungry : (g.hunger ?? 80) < 60 ? L2.mid : L2.full;
    else if (kind === 'miss') pool = isHome() && state.kind !== 'away' ? L2.home : L2.away;
    else pool = [...(doing === 'work' && L2.work ? L2.work : []), ...(L2.any || [])];
    const recent = picked[kind] || [];
    const fresh = pool.filter((x) => !recent.includes(x));
    const text = pick(fresh.length ? fresh : pool);
    picked[kind] = [...recent, text].slice(-3);
    const more = [];
    if (g.want && kind !== 'eat' && Math.random() < 0.5) more.push(`對了，${LALA_FOOD[g.want].name}別忘了。`);
    return { text, more, delay: doing === 'work' ? 2500 + Math.random() * 2500 : 1200 + Math.random() * 1500 };
  }
  phone.setChat(chat, 'gao');
  function schedule() {
    if (trip) return;
    const g = S();
    if (!g.chat || g.chat.day !== clock.day) g.chat = { day: clock.day, sent: [] };
    const sent = (k) => g.chat.sent.includes(k);
    const mark = (k) => g.chat.sent.push(k);
    const m = clock.dayMin;
    if (state.kind === 'do' && state.act === 'sleep') return;
    if (g.unseen) { g.unseen = false; phone.receive('gao', '昨天睡了。早。'); return; }
    if (isWorkday(clock.day)) {
      if (m >= 545 && m < 600 && !sent('clock')) { mark('clock'); phone.receive('gao', pick(['到市府了，打卡成功✅', '打卡。今天也是為市民服務的一天。', '到辦公室了，咖啡先來一杯☕'])); return; }
      if (m >= 735 && m < 800 && !sent('lunch')) { mark('lunch'); phone.receive('gao', pick(['午餐：排骨便當。又是排骨。', '午休，你吃了沒？', '今天員工餐廳是咖哩，還行。']), [{ text: '吃了！', then: '很好，已閱。' }, { text: '還沒', then: '快去吃，命令。' }]); return; }
      if (m >= 1010 && m < 1030 && !sent('off')) { mark('off'); phone.receive('gao', pick(['準備下班，公文明天再說。', '五點了，市長要下班了。', '收工。等等到家。'])); return; }
    } else if (m >= 600 && m < 700 && !sent('weekend')) { mark('weekend'); phone.receive('gao', pick(['週末不用上班，耶。', '今天放假，要不要一起去大遠百？', '週末，睡到自然醒。']), [{ text: '好啊！', then: '好，那等拉拉起床。' }, { text: '我想睡覺', then: '准了。' }]); return; }
    if (m >= 1380 && !sent('night')) { mark('night'); phone.receive('gao', pick(['我先睡了，晚安。', '晚安，明天還要上班。', '睡覺，關燈，晚安小咪。'])); }
    save.update({ gao: g });
  }

  // ---- what the cat can do with him ----
  let petCool = 0;
  function petMe() {
    if (state.kind === 'away' || (state.kind === 'do' && state.act === 'sleep')) return false;
    if (state.kind === 'getup' || state.kind === 'settle') return false;
    if (seated()) { getUp(startPet); return true; } // out of bed first, then the petting
    startPet();
    return true;
  }
  function startPet() {
    const dur = 10 + Math.random() * 10;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    // the cat sits in front of him and gets its head rubbed; the camera comes in close
    game.rest({ x: pos.x + fx * 1.7, y: 0, z: pos.z + fz * 1.7, action: 'sit', mood: 'smile', line: pick(['市長的手好大，好舒服。', '呼嚕呼嚕……再一下。', '頭頂被摸得好暖。']), face: heading + Math.PI, kind: 'play' });
    pos.y = 0;
    state = { kind: 'pet', t: 0, dur };
    target = P.pet;
    game.focus?.(dur);
    bubbles.show(speaker, pick(['好啦好啦，摸摸。', '誰是乖貓？你是乖貓。', '毛好軟，市長認證。', '就摸一下喔……好吧再一下。']), 5.2, 3);
    needs.bump('fun', 12);
    needs.love(2);
    petCool = 15;
  }
  // 縫合計畫 (James 2026-12-05): back from work, he walks over to the cat to talk; `done` once he's there
  let approachDone = null;
  function approach(done) {
    if (!present || state.kind !== 'do' || state.act === 'sleep' || state.act === 'cook' || state.act === 'wash') return false;
    const walkOver = () => {
      const tx = player.pos.x - H;
      const tz = player.pos.z;
      const dx = lx() - tx;
      const dz = pos.z - tz;
      const d = Math.hypot(dx, dz) || 1;
      const then = { kind: 'do', act: 'wander', t: 0, dur: 12, spot: { pose: 'stand' }, approach: true };
      const path = d < 3 ? null : findPath(blockedGrid(), lx(), pos.z, tx + (dx / d) * 2.2, tz + (dz / d) * 2.2);
      state = path ? { kind: 'walk', path, i: 0, then } : then; // no way through: he talks from where he stands
    };
    // on the sofa or in bed with his phone: get up first (a transition, never a jump), then walk over
    if (seated()) getUp(walkOver); else walkOver();
    approachDone = done;
    return true;
  }
  function goSleep() {
    const h = clock.hour;
    if (state.kind === 'do' && state.act === 'sleep') return '他已經睡了。';
    if (h >= 21 || h < 6) {
      S().sleepUntil = 0;
      bubbles.show(speaker, pick(['也對，明天還要上班。晚安。', '好啦好啦，去睡了。', '市長就寢。']), 5.2, 3);
      go('sleep');
      return null;
    }
    bubbles.show(speaker, pick([`現在才${h}點欸，睡什麼。`, '還早吧？公文還沒看完。', '小咪，你是不是想霸佔沙發？', '市長沒那麼早睡啦。']), 5.2, 3);
    react('surprised', 1.8);
    return null;
  }
  function eatWith(key) {
    const f = LALA_FOOD[key];
    const bag = save.data.bag;
    bag[f.name] -= 1;
    if (bag[f.name] <= 0) delete bag[f.name];
    onGive?.(f.name);
    const g = S();
    const wanted = g.want === key;
    if (g.meals && g.meal && !g.meals.done.includes(g.meal) && g.want) g.meals.done.push(g.meal);
    g.want = null;
    g.hunger = Math.min(100, (g.hunger ?? 60) + f.fill);
    save.update({ bag, gao: g });
    if (!offBed(() => startEat(f, wanted))) startEat(f, wanted); // out of bed first
    return true;
  }
  function startEat(f, wanted) {
    // they eat together: he stands with his bowl, the cat sits by him and has some too
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    game.rest({ x: pos.x + fx * 1.6, y: 0, z: pos.z + fz * 1.6, action: 'sit', mood: 'smile', line: wanted ? '一起吃飯最好吃了。' : '市長分我一口。', face: heading + Math.PI, kind: 'play' });
    state = { kind: 'eat', t: 0, dur: 16 };
    onMeal?.(f, { x: pos.x + fx * 0.8, z: pos.z + fz * 0.8 }); // the dishes stay where they ate (James 2026-12-05)
    target = P.eat;
    bubbles.show(speaker, wanted ? pick([`${f.name}！你最懂我。`, '一起吃吧，你也吃一點。', '開動。']) : pick([`${f.name}也行，謝啦。`, '雖然不是我點的，還是謝謝。']), 5.2, 3);
    if (!wanted) react('surprised', 1.4); // (then the happy face of eating)
    needs.bump('food', f.home ? 35 : 20);
    needs.bump('fun', 8);
    needs.love(f.home ? 4 : 2);
    if (f.home) { needs.bump('energy', 15); setTimeout(() => bubbles.show(speaker, pick(['自己煮的？比便當好吃多了。', '有家的味道。小咪，你很會。', '這個要常常煮。']), 5.2, 3.5), 3200); }
  }
  const options = () => {
    const out = [];
    const asleep = state.kind === 'do' && state.act === 'sleep';
    if (state.kind === 'away') return out;
    if (!asleep) {
      // everything in the backpack, what he asked for first (James 2026-12-05)
      const bag = save.data.bag || {};
      const first = foodInBag();
      const foods = first ? [first, ...Object.keys(LALA_FOOD).filter((k) => k !== first && (bag[LALA_FOOD[k].name] || 0) > 0)] : [];
      for (const food of foods.slice(0, 4)) out.push({ label: `跟高市長一起吃${LALA_FOOD[food].name}`, run: () => eatWith(food) });
      out.push({ label: '討摸摸', run: petMe, disabled: petCool > 0 });
      out.push({ label: '跟高市長說該睡覺了', run: goSleep });
    }
    return out;
  };

  go(choose(), true);

  let yieldT = 0;
  function stepWalk(dt) {
    if (pos.y > 0) pos.y = Math.max(0, pos.y - dt * 7); // never walking in the air (called away half out of bed)
    const p = state.path[state.i];
    const tx = H + p[0];
    const tz = p[1];
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const d = Math.hypot(dx, dz);
    const sp = 3.2;
    // the cat in the way: stop and wait a moment, then "借過" and squeeze past (James 2026-12-04)
    const cx = player.pos.x - pos.x;
    const cz = player.pos.z - pos.z;
    const cd = Math.hypot(cx, cz);
    if (d > 0.01 && cd < 1.6 && (cx * dx + cz * dz) / (d * (cd || 1)) > 0.5) {
      yieldT += dt;
      if (yieldT < 2.2) { heading = turn(heading, Math.atan2(cx, cz), dt * 6); return; }
      if (yieldT < 2.2 + dt * 1.5) bubbles.show(speaker, ['借過一下～', '小咪讓讓，謝謝。', '我要過去喔。'][Math.floor(Math.random() * 3)], 5.2, 2);
    } else yieldT = 0;
    if (d < sp * dt + 0.02) {
      pos.x = tx;
      pos.z = tz;
      state.i++;
      if (state.i >= state.path.length) {
        state = state.then;
        if (state.kind === 'settle') { state.from = pos.clone(); state.fromH = heading; }
      }
    } else {
      pos.x += (dx / d) * sp * dt;
      pos.z += (dz / d) * sp * dt;
      heading = turn(heading, Math.atan2(dx, dz), dt * 8);
    }
    walkPhase += dt * 7;
  }
  const turn = (a, b, k) => {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.min(1, k);
  };

  let tick = 0;
  let lastScreen = null;
  function update(dt, t) {
    lineCool -= dt;
    petCool -= dt;
    tick -= dt;
    if (tick <= 0) { tick = 2; mealTick(); schedule(); }
    // work: out in the morning on weekdays, back in the evening
    const d = D();
    if (atOffice() && state.kind !== 'away' && state.kind !== 'door' && !(state.kind === 'walk' && state.then?.kind === 'door')) {
      if (!d.out && !trip) { d.out = true; if (isHome()) bubbles.show(speaker, pick(['出門上班囉。', '市長出巡了。', '上班去，家裡交給你。']), 5.2, 3); }
      leave();
    }
    if (state.kind === 'away' && !atOffice()) { arrive(); }
    if (state.kind === 'door') {
      // at the front door: open it, step out
      state.t += dt;
      heading = turn(heading, Math.PI, dt * 8);
      if (state.t < 0.05) door?.open();
      if (state.t > 0.45) state = { kind: 'away' };
    }
    if (approachDone && state.kind === 'do' && state.approach) {
      // face the cat, then talk
      const want = Math.atan2(player.pos.x - pos.x, player.pos.z - pos.z);
      heading = turn(heading, want, dt * 6);
      if (Math.abs(Math.atan2(Math.sin(want - heading), Math.cos(want - heading))) < 0.15) { const f = approachDone; approachDone = null; f(); }
    } else if (approachDone && state.kind !== 'walk' && state.kind !== 'getup') approachDone = null;
    if (state.kind === 'walk') { target = P.stand; stepWalk(dt); } else if (state.kind === 'settle') {
      // (the same two moves into bed as 拉拉: sit on the edge, then lie back)
      const s = state.spot;
      const bed = P[s.pose].lie === 1 && s.y > 1;
      seatTmp.set(H + s.x, s.y, s.z);
      if (bed && !state.dur) state.dur = bedTime(state.from, seatTmp, s.face);
      state.t += dt / (bed ? state.dur : 0.9);
      const k = Math.min(1, state.t);
      if (bed) {
        const m = bedMove(pos, state.from, state.fromH, seatTmp, s.face, k, false, s.top ?? s.y, cur.lie);
        heading = m.heading;
        target = m.pose === 'lie' ? P[s.pose] : BED_POSE[m.pose];
        state.step = m.step;
      } else {
        const e = k * k * (3 - 2 * k);
        pos.lerpVectors(state.from, seatTmp.set(H + s.x, s.y, s.z), e);
        heading = turn(state.fromH, s.face, e);
        target = P[s.pose];
      }
      if (k >= 1) {
        const after = state.after;
        state = { kind: 'do', act: state.act, spot: s, t: 0, dur: durFor(state.act) };
        if (after) { if (typeof after === 'function') getUp(after); else go(after); } // called away on the way in
      }
    } else if (state.kind === 'getup') {
      if (state.bed) {
        if (cur.cover > 0.12 && state.t === 0) target = P.lieOpen;
        else {
          if (!state.dur) state.dur = bedTime(state.to, state.from, state.fromH) * 0.9;
          state.t += dt / state.dur;
          const k = Math.min(1, state.t);
          const m = bedMove(pos, state.to, state.toH, state.from, state.fromH, 1 - k, true, state.top ?? state.from.y, cur.lie);
          heading = m.heading;
          target = BED_POSE[m.pose];
          state.step = m.step;
          if (k >= 1) { const next = state.next; state = { kind: 'do', act: 'wander', t: 0, dur: 0, spot: { pose: 'stand' } }; then(next); }
        }
      } else {
        state.t += dt / 0.8;
        const k = Math.min(1, state.t);
        pos.lerpVectors(state.from, state.to, k * k * (3 - 2 * k));
        if (k >= 1) { const next = state.next; state = { kind: 'do', act: 'wander', t: 0, dur: 0, spot: { pose: 'stand' } }; then(next); }
      }
    } else if (state.kind === 'do') {
      state.t += dt;
      target = P[state.spot?.pose] || P.stand;
      if (state.act === 'wander') { const cdx = player.pos.x - pos.x; const cdz = player.pos.z - pos.z; if (Math.hypot(cdx, cdz) < 10) heading = turn(heading, Math.atan2(cdx, cdz), dt * 3); }
      const asleep = state.act === 'sleep';
      if ((state.act === 'cook' || state.act === 'wash' || state.act === 'collect') && state.t > state.dur && choreDone) { const f = choreDone; choreDone = null; f(); }
      if (state.retry && state.t > state.dur) go(state.retry);
      else if (asleep ? !sleepTime() : state.t > state.dur) {
        const next = choose();
        if (state.act === 'wander' || state.act === 'stretch') go(next);
        else if (next === state.act) state.t = 0;
        else if (!sameSpot(next)) getUp(next);
      }
    } else if (state.kind === 'pet' || state.kind === 'eat') {
      state.t += dt;
      const cdx = player.pos.x - pos.x;
      const cdz = player.pos.z - pos.z;
      heading = turn(heading, Math.atan2(cdx, cdz), dt * 5);
      if (state.t > state.dur) go(choose());
    }
    L.group.visible = state.kind !== 'away' && present;
    if (!L.group.visible) { reaction = null; L.popT = 0; } // (nothing waits for him to come back: as 拉拉)
    // pose blending (same rig as 拉拉)
    const k = 1 - Math.exp(-dt * 6);
    for (const key of ['lie', 'skirt', 'legs', 'eyes']) cur[key] += ((target[key] ?? 0) - cur[key]) * k;
    for (const key of ['armL', 'armR', 'head']) for (let i = 0; i < 2; i++) cur[key][i] += (target[key][i] - cur[key][i]) * k;
    // (walking across the bed moves the legs like any other walk, James 2026-12-05)
    const stepping = !!state.step && (state.kind === 'settle' || state.kind === 'getup');
    if (stepping) walkPhase += dt * 7;
    const walking = state.kind === 'walk' || stepping;
    const sw = walking ? Math.sin(walkPhase) : 0;
    // (a position that is not a number would leave them invisible for the rest of the session)
    if (!Number.isFinite(pos.x + pos.y + pos.z + heading)) { pos.set(H, 0, -8.2); heading = 0; state = { kind: 'do', act: 'wander', t: 0, dur: 1, spot: { pose: 'stand' } }; }
    L.group.position.copy(pos);
    L.group.rotation.y = heading;
    L.model.rotation.x = -cur.lie * Math.PI / 2;
    L.model.position.y = cur.lie * 0.5 + (walking ? Math.abs(Math.sin(walkPhase)) * 0.06 : 0);
    const sitK = Math.min(1, Math.abs(cur.skirt) / 1.35);
    L.model.position.y -= sitK * 1.3;
    L.waist.rotation.x = cur.skirt;
    L.legs.rotation.x = cur.legs;
    L.legL.rotation.x = sw * 0.45;
    L.legR.rotation.x = -sw * 0.45;
    const stroke = state.kind === 'pet' ? Math.sin(t * 5) * 0.25 : 0;
    const chew = state.kind === 'eat' ? Math.max(0, Math.sin(t * 4)) * 0.4 : 0;
    L.arms[0].rotation.set(cur.armL[0] + sw * 0.5, 0, cur.armL[1]);
    L.arms[1].rotation.set(cur.armR[0] - sw * 0.5 + stroke + chew, 0, cur.armR[1]);
    L.head.rotation.x = cur.head[0];
    const blink = cur.eyes > 0.5 && (t % 3.7) < 0.12 ? 0.1 : 1;
    for (const e of L.eyes) e.scale.y = Math.max(0.12, cur.eyes * blink);
    setFace(L, faceNow(dt)); // (animateProps eases it across)
    animateProps(L, cur, target, dt, { quilt: state.spot?.quilt || '#f3efe6', bed: !!state.spot?.top || !!state.top });
    // the TV, while he's watching
    const scr = state.kind === 'do' && state.act === 'tv' ? state.spot?.screen : null;
    if (scr) drawTv(scr, t + 3);
    if (lastScreen && lastScreen !== scr) screenOff(lastScreen);
    lastScreen = scr;
    // a line now and then when the cat is near
    speaker.x = pos.x;
    speaker.z = pos.z;
    const near = present && state.kind !== 'away' && Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z) < 7 && Math.abs(player.pos.x - H) < 40;
    if (near && lineCool < 0 && state.kind === 'do') {
      lineCool = 30 + Math.random() * 20;
      const L3 = { sleep: ['Zzz……公文……', '嗯……小咪……'], tv: ['這段好看，過來一起看。', '臥底身分快要曝光了……'], phone: ['你看這隻貓，跟你好像。', '新聞好多。'], wander: ['小咪，今天乖不乖？', '有沒有看到我的眼鏡布？'], stretch: ['腰……腰……'] }[state.act] || ['嗯。'];
      if (S().want) pangs.show(3.2); // (the complaint, and the face that goes with it)
      else if (SAY_FACE[state.act]) react(SAY_FACE[state.act], 2.6);
      bubbles.show(speaker, S().want ? pickNew('hungryBubble', [`${LALA_FOOD[S().want].name}呢？市長餓了。`, '肚子在開會，議題是吃飯。', `${LALA_FOOD[S().want].name}，拜託，市長快沒電了。`, '餓著肚子批公文，字都歪了。', '小咪，救救市長的胃。', '民以食為天，市長也是。']) : pick(L3), state.spot?.pose === 'lie' ? 4.6 : 5.2, 3);
    }
    solid.enabled = present && (state.kind === 'walk' || (state.kind === 'do' && state.act === 'wander') || state.kind === 'pet' || state.kind === 'eat');
    Object.assign(solid.min, { x: pos.x - 0.75, z: pos.z - 0.75 });
    Object.assign(solid.max, { x: pos.x + 0.75, z: pos.z + 0.75 });
    item.x = pos.x;
    item.z = pos.z;
    item.y = pos.y > 2 ? pos.y : 0;
  }

  const item = { name: 'family', who: 'gao', label: '跟高市長互動', x: 0, z: 0, y: 0, r: 3.4, enabled: () => present && state.kind !== 'away' && state.kind !== 'door' && state.kind !== 'walk' && state.kind !== 'pet' && state.kind !== 'eat' && state.kind !== 'getup' && state.kind !== 'settle' && options().length > 0, run: null };

  return {
    update, item, solid, group: L.group, options, petMe, goSleep, eatWith, approach,
    get present() { return present && state.kind !== 'away'; },
    get speaker() { return speaker; },
    // the cat is in this house (the same rooms), close enough to walk over to
    get catHome() { return Math.abs(player.pos.x - H) < 40 && Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z) < 30; },
    // 做飯、洗碗 (James 2026-12-05): off to the stove or the sink; `done` once it's finished there
    chore(kind, done, at = null) { collectAt = at; if (!(kind === 'collect' ? collectSpot() : choreSpot(kind))) return false; choreDone = done; go(kind); return true; },
    get choreAct() { return state.act === 'cook' || state.act === 'wash' ? state.act : null; },
    get choring() { return ['cook', 'wash', 'collect'].includes(state.act) || (state.kind === 'walk' && ['cook', 'wash', 'collect'].includes(state.then?.act)); },
    setOnMeal: (f) => { onMeal = f; },
    setOnGive: (f) => { const was = onGive; onGive = was ? (n) => { was(n); f(n); } : f; }, // several listeners (wishes, 孝親費)
    setOnMissed: (f) => { onMissed = f; },
    get mealState() { return S(); },
    dress: dresser(L, LOOK, react), // (the same as 拉拉's: lala.js)
    // a face for a moment: 'happy', 'surprised' … (the names in FACES, lala.js). main.js calls it
    // when his 好感度 goes up (happy) or down (grumpy)
    react,
    setTrip: (t, now = false) => { if (!t && trip) justBack = true; trip = t; if (t && now && state.kind !== 'away') state = { kind: 'away' }; }, // (now: the game opens during a trip, he is gone already. James 2026-12-06 三合院擴建)
    setTripReply: (f) => { tripReply = f; },
    setPresent: (on) => { if (on && !present && state.kind !== 'away') go(choose(), true); present = on; },
    get activity() { return state.kind === 'do' ? state.act : state.kind; },
    get asleep() { return state.kind === 'do' && state.act === 'sleep'; },
    get away() { return state.kind === 'away'; },
    get hunger() { return S().hunger ?? 80; },
    get wants() { return S().want; },
    rig: L, debugGo: (a, instant) => go(a, instant),
    debugWander: wanderTarget, debugGrid: blockedGrid, // (for tests)
    debugAt: (x, z) => { pos.set(H + x, 0, z); heading = 0; target = P.stand; Object.assign(cur, JSON.parse(JSON.stringify(target))); state = { kind: 'do', act: 'wander', t: 0, dur: 1, spot: { pose: 'stand' } }; }, // (for tests: standing there, on her / his feet)
    get debugState() { return { kind: state.kind, act: state.act, lie: cur.lie, cover: cur.cover, phoneK: cur.phoneK, y: L.group.position.y, x: L.group.position.x, z: L.group.position.z }; },
    debugLeave: leave,
    debugArrive: arrive,
  };
}
