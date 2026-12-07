import { buffOn } from './buffs.js';
import { play } from './sfx.js';
import * as THREE from 'three';
import { FOOD, rotPoint } from './furniture.js';
import { homeP, closedJob, UP_IDS } from './sanheyuan.js';

// 林慢慢's daily needs, tamagotchi style. Four meters run down in real time, also while the game
// is closed (gently: they never drop below a floor while you're away, and nothing bad ever
// happens to the cat, she just gets hungry, sleepy, bored or smelly and says so):
//   飽足 food    eat at the bowl at home (乾乾, 罐罐, 肉泥 from the backpack)
//   精神 energy  sleep: bed, cardboard box, sofa, pet bed (pet bed is fastest)
//   心情 fun     play: ball, scratcher, cat tower, fish tank, going out, being seen by people
//   乾淨 clean   the litter box (or, without one, the floor) needs cleaning after she goes
// Caring for her builds 親密度 (bond); bond levels pay out 小魚乾 and unlock titles. She also
// grows older by the real day.

const PER_HOUR = { food: 12, energy: 9, fun: 10 };
const OFFLINE_FLOOR = 15;
const POOP_EVERY_H = 3;
const LEVELS = [0, 10, 25, 45, 70, 100, 140, 190, 250, 320];
const TITLES = ['新室友', '熟悉的貓', '會撒嬌', '跟屁貓', '家人', '心肝寶貝', '一家之主', '傳說中的貓', '林家的驕傲', '永遠的小咪'];

export function createNeeds({ save, player, cat, home, world, scene, game, isHome }) {
  const d = save.data;
  const now = () => Date.now();
  d.needs = { food: 80, energy: 85, fun: 70, clean: 90, love: 0, level: 1, poops: 0, poopClock: 0, born: now(), last: now(), ...(d.needs || {}) };
  const N = d.needs;
  if (!d.bag['乾乾'] && !d.needs.starter) { d.bag['乾乾'] = 3; N.starter = true; } // a little food to start
  const clamp = (v) => Math.max(0, Math.min(100, v));

  // ---- what happened while the game was closed ----
  const away = Math.max(0, (now() - N.last) / 3600000);
  if (away > 0.05) {
    for (const k of ['food', 'energy', 'fun']) {
      const v = N[k] - PER_HOUR[k] * away;
      N[k] = Math.min(N[k], Math.max(OFFLINE_FLOOR, v));
    }
    N.poopClock += away;
    while (N.poopClock >= POOP_EVERY_H && N.poops < 3) { N.poopClock -= POOP_EVERY_H; N.poops += 1; }
    N.clean = Math.max(OFFLINE_FLOOR, N.clean - N.poops * 8 * Math.min(away, 6));
  }
  N.last = now();

  // ---- poops on the floor (when there's no litter box) ----
  const H = world.flatOrigin;
  const poopMeshes = [];
  const poopItems = [];
  const poopGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const poopMat = new THREE.MeshLambertMaterial({ color: '#7a5a3e' });
  // (James 2026-12-06 三合院擴建) the same three spots in the enlarged 正身: where the room's own
  // move puts them, worked out once. Every other layout keeps the numbers it always had.
  const SPOTS0 = [[6, 7], [-2, 8], [12, 2]];
  const SPOTS1 = SPOTS0.map(([x, z]) => homeP(x, z));
  const bigHome = () => save.data.house?.size?.nx === 22;
  const spotsNow = () => (bigHome() ? SPOTS1 : SPOTS0);
  let SPOTS = spotsNow();
  // Nothing is ever on the floor upstairs (James 2026-12-06 三合院擴建): the three spots are
  // downstairs in the 正身, so in a room of the second floor she goes down for it, or into a litter
  // box in the room she is in. Always false for a save without a second floor.
  const up = () => UP_IDS.includes(save.data.realty?.active);
  let wasUp = up();
  function syncPoops() {
    wasUp = up();
    const onFloor = home.has('litter') || wasUp ? 0 : N.poops;
    home.setLitter(home.has('litter') ? N.poops : 0);
    SPOTS = spotsNow();
    for (let i = 0; i < 3; i++) {
      if (!poopMeshes[i]) {
        const m = new THREE.Mesh(poopGeo, poopMat);
        m.scale.set(1, 0.7, 1.3);
        scene.add(m);
        poopMeshes[i] = m;
        const it = { name: 'poop', label: '清掉便便', get x() { return H + SPOTS[i][0]; }, get z() { return SPOTS[i][1]; }, y: 0, r: 2, enabled: () => i < (home.has('litter') || up() ? 0 : N.poops), run: () => cleanLitter() };
        poopItems.push(it);
        world.interactables.push(it);
      }
      poopMeshes[i].position.set(H + SPOTS[i][0], 0.18, SPOTS[i][1]);
      poopMeshes[i].visible = i < onFloor;
    }
  }

  // ---- bond ----
  function love(n) {
    N.love += n;
    const lv = LEVELS.filter((x) => N.love >= x).length;
    if (lv > N.level) {
      N.level = lv;
      // (no free 小魚乾 any more, James 2026-12-04: a treat instead)
      save.addItem(FOOD.treat.name, 2);
      game.say(`親密度升級：${TITLES[lv - 1]}！拉拉給了兩包${FOOD.treat.name}。`);
    }
  }

  // ---- care actions ----
  // Where she settles to eat. Always the old spot (11.5, 4.6), in front of where the bowl first
  // stood, in a layout that is not enlarged. In an enlarged one (James 2026-12-06 三合院擴建: the
  // bowl moved with the room, the old spot would be twelve units from it) 1.9 in front of the bowl
  // itself, whichever way it is turned. `at` = somewhere else altogether (the hotel's bowl).
  function eatSpot(at) {
    if (at) return { x: at.x, z: at.z, face: at.face ?? 0 };
    if (!save.data.house?.size) return { x: H + 11.5, z: 4.6, face: 0 };
    const bowl = home.placedOf('catBowl')[0]?.rec;
    if (bowl) { const [ox, oz] = rotPoint(0, -1.9, bowl.q || 0); return { x: H + bowl.x + ox, z: bowl.z + oz, face: Math.atan2(-ox, -oz) }; }
    if (bigHome()) { const [x, z] = homeP(11.5, 4.6); return { x: H + x, z, face: 0 }; }
    return { x: player.pos.x, z: player.pos.z, face: 0 };
  }
  function feed({ at = null } = {}) {
    const spot = eatSpot(at);
    const key = ['can', 'treat', 'kibble'].find((k) => (d.bag[FOOD[k].name] || 0) > 0);
    if (!key && N.food < 60) {
      // 免費乾乾 (James 2026-12-05): never stuck hungry with an empty backpack and no money
      N.food = clamp(N.food + 15);
      game.rest({ x: spot.x, y: 0, z: spot.z, action: 'loaf', mood: 'curious', line: '碗底還有一點點乾乾……吃了，飽一點點。（背包的乾乾、罐罐吃起來比較飽）', face: spot.face, kind: 'eat' });
      persist();
      return true;
    }
    if (!key) {
      game.say('碗是空的……要去巷口雜貨或大遠百買乾乾。');
      player.setMood('grumpy', 3);
      return false;
    }
    if (N.food > 92 && key !== 'treat') { game.say('還很飽，吃不下了。'); return false; }
    const f = FOOD[key];
    d.bag[f.name] -= 1;
    if (!d.bag[f.name]) delete d.bag[f.name];
    save.update({ bag: d.bag });
    N.food = clamp(N.food + f.food);
    N.fun = clamp(N.fun + (f.fun || 0));
    N.poopClock += 0.6; // what goes in ...
    love(f.love || 1);
    play(key === 'treat' ? 'lick' : 'eat');
    game.rest({ x: spot.x, y: 0, z: spot.z, action: 'loaf', mood: 'smile', line: { kibble: '喀滋喀滋。今天也是乾乾。', can: '罐罐！！（狼吞虎嚥）', treat: '肉泥……人生的意義。' }[key], face: spot.face, kind: 'eat' });
    persist();
    return true;
  }
  // `line`: said instead of the words about the litter at home (慢慢旅社's tray, James 2026-12-06 三合院擴建)
  function cleanLitter({ line = '' } = {}) {
    if (!N.poops) { game.say('已經很乾淨了。'); return; }
    N.poops = 0;
    N.clean = clamp(N.clean + 45);
    love(2);
    game.say(line || (home.has('litter') ? '貓砂清好了，神清氣爽。' : '清乾淨了……下次要記得買貓砂盆。'));
    syncPoops();
    persist();
  }
  // a night paid for at 慢慢旅社 (James 2026-12-06 三合院擴建): a cleaned room, nothing to clear up
  function freshen() {
    N.poops = 0;
    N.clean = clamp(N.clean + 45);
    syncPoops();
    persist();
  }
  function bump(k, v) { N[k] = clamp(N[k] + v); }

  // ---- ticking ----
  let saveT = 0;
  let nagT = 30;
  let lastKind = null;
  let sleepMult = () => 1; // 家的等級 (James 2026-12-05, homelevel.js): a nicer home, a better sleep
  let outMult = () => 1; // away from home (James 2026-12-06 三合院擴建, hotel-stay.js): 1 as always, half on 慢慢旅社's free sofa
  function update(dt, { running, driving, outside }) {
    const h = dt / 3600;
    N.food = clamp(N.food - PER_HOUR.food * h * (running ? 3 : 1));
    N.fun = clamp(N.fun - PER_HOUR.fun * h * (outside ? 0.3 : 1)); // going out is fun in itself
    const kind = player.restKind();
    if (kind === 'sleep' || kind === 'deepsleep' || kind === 'cuddle') {
      const was = N.energy;
      // curled up against 拉拉 under her blanket is the best sleep there is
      N.energy = clamp(N.energy + (kind === 'cuddle' ? 3.4 : kind === 'deepsleep' ? 2.2 : 1.3) * dt * (isHome?.() ? sleepMult() : outMult()));
      if (kind === 'cuddle' && lastKind !== 'cuddle') love(2);
      if (was < 100 && N.energy >= 100) game.say('睡飽了！');
    } else {
      // 有點餓 (James 2026-12-05): running on an empty stomach tires her out faster
      N.energy = clamp(N.energy - PER_HOUR.energy * h * (running ? (N.food < 30 ? 6 : 4) : driving ? 0.5 : 1));
    }
    // a play spot pays once per visit
    if (kind === 'play' && lastKind !== 'play') { N.fun = clamp(N.fun + 18); N.energy = clamp(N.energy - 4); love(1); }
    // a soak in the tub (James 2026-12-05, bath.js): once per bath
    if (kind === 'bath' && lastKind !== 'bath') { N.clean = clamp(N.clean + 30); N.fun = clamp(N.fun + 6); N.energy = clamp(N.energy + 4); love(1); }
    lastKind = kind;
    // she goes when she needs to
    N.poopClock += h;
    if (N.poopClock >= POOP_EVERY_H && N.poops < 3) {
      N.poopClock -= POOP_EVERY_H;
      N.poops += 1;
      if (isHome()) game.say(home.has('litter') ? '（去貓砂盆上了個廁所）' : up() ? '……（跑下樓上了廁所）' : '……（地上多了一坨）');
      syncPoops();
    }
    N.clean = clamp(N.clean - N.poops * 6 * h + (N.poops ? 0 : 3 * h));
    if (spotsNow() !== SPOTS || up() !== wasUp) syncPoops(); // (another layout is showing: its own spots; up or down a floor)

    // what it does to her
    // 很餓 (James 2026-12-05): no running and a little slower under 10
    player.limits.noRun = N.food < 10;
    player.limits.speed = (N.energy < 12 ? 0.75 : 1) * (N.food < 10 ? 0.85 : 1)
      * (buffOn('outdoorSpeed') && outside ? 2 : 1); // 身體健康!! (James 2026-12-05, buffs.js)
    nagT -= dt;
    if (nagT <= 0) {
      nagT = 45 + Math.random() * 30;
      // (James 2026-12-06 三合院擴建: while the crew has the house, home is 慢慢旅社: its bowl, its sofa, its tray)
      const inn = !!closedJob(save.data); // (the tier-1 job only: while the second floor is built home is home)
      const low = [['food', 30, ['肚子好餓……', '好想吃罐罐。', '咕嚕咕嚕（肚子在叫）', inn ? '有點餓了，旅社大廳有碗可以吃飯。' : '有點餓了，回家碗裡應該還有乾乾。']], ['energy', 20, inn ? ['好睏……', '想回旅社睡一下。'] : ['好睏……', '想找個紙箱睡一下。']], ['fun', 25, ['好無聊喔。', '想玩毛線球。']], ['clean', 35, inn ? ['身上有點臭……', '旅社大廳有貓砂可以借用。'] : ['家裡有點臭……', '貓砂該清了。']]]
        .filter(([k, lim]) => N[k] < lim);
      if (low.length) {
        const [, , lines] = low[Math.floor(Math.random() * low.length)];
        game.say(lines[Math.floor(Math.random() * lines.length)]);
        player.setMood(N.energy < 20 ? 'sleepy' : 'grumpy', 3);
      }
    }
    saveT += dt;
    if (saveT > 5) { saveT = 0; N.last = now(); save.update({ needs: N }); }
  }
  function persist() { N.last = now(); save.update({ needs: N }); save.flush(); }

  syncPoops();
  return {
    update, feed, cleanLitter, freshen, bump, love, syncPoops, setSleepMult: (f) => { sleepMult = f; }, setOutMult: (f) => { outMult = f; },
    debugNag: () => { nagT = 0; }, // (for tests: the next frame says what she is short of)
    get state() { return N; },
    title: () => TITLES[N.level - 1],
    nextLevel: () => LEVELS[N.level] ?? null,
    ageDays: () => Math.floor((now() - N.born) / 86400000),
  };
}
