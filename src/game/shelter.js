import * as THREE from 'three';
import { toon } from '../parts.js';
import { makeStray, STRAYS, STRAY_DOGS, AREA_SPOTS } from './explore.js';

// 動物之家 (James 2026-12-05: "街貓中心可以擴建成XX(地區)動物之家，因為玩家普遍喜歡小動物，思考如何把這個
// 當作建設其中一個亮點來吸引玩家完成其他地區的建設"; he chose the whole plan, adopting home included).
// The buildings are civic.js's (`shelter_<district>`, opened once the rest of that district is built,
// grown in three levels); this is what happens inside:
//
// Lv1 收容站: the district's street cats and 街犬 that are 小咪's friends are there, all in one place.
//   「看看大家」 once a day: 心情 +15, now and then one brings something.
// Lv2 動物醫療站: most days a hurt or poorly little animal is brought in (gently: a sore wing, a cold).
//   Looking after it gets it well and off home; how many are looked after counts in the 圖鑑.
//   The district's 招牌動物 moves in. Playing with it on three days makes it a friend.
// Lv3 認養廣場: a 招牌動物 that is a friend can be adopted; up to 3 live in the 三合院's yard, walk about
//   there and can be played with each day. Sent back to its 動物之家 to make room for another.
//
// save.data.shelter = { met: [star ids], bond: { id: n }, did: { key: day }, home: [ids], ever: [ids],
//                       patient: { district: { name, kind, day } }, rescued: n }

// one per district, only at its 動物之家
export const STARS = {
  home: { id: 'ayong', kind: 'cat', name: '阿勇', look: { coat: '#9a8468', belly: '#d9ccb6', stripes: '#5a4a3a' }, three: true, desc: '少了一隻後腳的虎斑貓，跑起來一跳一跳的，比誰都勇敢。', came: '金門街的阿姨在水溝邊撿到一隻受傷的虎斑貓，送來醫療站了。' },
  banxin: { id: 'fubo', kind: 'dog', name: '福伯', look: { coat: '#b8b2aa', belly: '#e0dad2' }, desc: '十四歲的老狗，眼睛有點霧了，最喜歡在門口曬太陽。', came: '新莊老街的廟公帶來一隻老狗，說牠的主人搬走了。' },
  sanchong: { id: 'daidai', kind: 'goose', name: '呆呆', desc: '在疏洪道撿到的小白鵝，把第一個看到的林慢慢當成媽媽。', came: '疏洪道草地上有一隻落單的小白鵝，被送來醫療站了。' },
  shilin: { id: 'mochi', kind: 'rabbit', name: '麻糬', desc: '花市角落被丟下的小白兔，一隻耳朵垂下來。', came: '花市的阿伯在花盆後面發現一隻小白兔，送來醫療站了。' },
  luzhou: { id: 'yaya', kind: 'duck', name: '鴨鴨', desc: '鴨母寮來的小黃鴨，走路搖搖擺擺，跟在人後面走。', came: '古厝後院的井邊有一隻迷路的小黃鴨，被送來醫療站了。' },
  tamsui: { id: 'xiaobai', kind: 'gull', name: '小白', desc: '翅膀受過傷的小海鷗，好了也不想飛走。', came: '漁人碼頭的漁夫抱來一隻翅膀受傷的小海鷗。' },
};
export const STAR_LIST = Object.entries(STARS).map(([d, s]) => ({ ...s, district: d }));
const PATIENTS = [
  { name: '翅膀受傷的綠繡眼', kind: 'bird', color: '#8fbf4a', well: '綠繡眼的翅膀好了，在窗邊唱了一首歌才飛走。' },
  { name: '淋雨感冒的小奶貓', kind: 'kitten', color: '#e6cfb0', well: '小奶貓不打噴嚏了，被一位姐姐接回家照顧。' },
  { name: '腳扭到的小黑狗', kind: 'puppy', color: '#2b2829', well: '小黑狗的腳好了，蹦蹦跳跳回到巷口。' },
  { name: '迷路的白頭翁', kind: 'bird', color: '#d8d4c8', well: '白頭翁吃飽睡飽，飛回公園的大樹上了。' },
  { name: '被魚線纏住的鴿子', kind: 'bird', color: '#9ea2a6', well: '鴿子腳上的魚線拆掉了，咕咕咕地飛走。' },
  { name: '肚子不舒服的小黃狗', kind: 'puppy', color: '#d6a45a', well: '小黃狗吃得下飯了，搖著尾巴回家。' },
];
const MAX_HOME = 3;
const BOND = 3;

// ---- the animals that aren't cats or dogs: small and simple ----
export function starModel(star, scale = 1) {
  let m;
  if (star.kind === 'cat' || star.kind === 'dog' || star.kind === 'kitten' || star.kind === 'puppy') {
    m = makeStray({ id: star.id, name: star.name, dog: star.kind === 'dog' || star.kind === 'puppy', ...(star.look || { coat: star.color, belly: '#f4efe6' }) });
    if (star.three && m.legs?.[3]) m.legs[3].visible = false;
  } else {
    const g = new THREE.Group();
    const part = (geo, c, x, y, z, s = null) => { const o = new THREE.Mesh(geo, toon(c)); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; g.add(o); return o; };
    const legs = [];
    if (star.kind === 'rabbit') {
      part(new THREE.SphereGeometry(0.42, 12, 9), '#f8f6f2', 0, 0.42, 0, [1, 0.9, 1.25]);
      part(new THREE.SphereGeometry(0.28, 12, 9), '#f8f6f2', 0, 0.78, 0.38);
      part(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), '#f8f6f2', -0.1, 1.18, 0.34).rotation.z = 0.15;
      const e = part(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), '#f8f6f2', 0.16, 1.02, 0.32);
      e.rotation.z = -1.0;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.04, 6, 5), '#3a2a2a', s * 0.11, 0.82, 0.62);
      part(new THREE.SphereGeometry(0.12, 8, 6), '#ffffff', 0, 0.5, -0.5);
    } else {
      // a bird: goose (white, long neck), duck (yellow), gull (white and grey)
      const body = star.kind === 'goose' ? '#fbfaf6' : star.kind === 'duck' ? '#f6d24a' : '#f4f4f2';
      const beak = star.kind === 'gull' ? '#f2c230' : '#f08a2a';
      const big = star.kind === 'goose' ? 1.2 : 1;
      part(new THREE.SphereGeometry(0.4 * big, 12, 9), body, 0, 0.55 * big, 0, [0.9, 0.8, 1.3]);
      const neck = star.kind === 'goose' ? 0.5 : 0.2;
      part(new THREE.CylinderGeometry(0.1, 0.13, neck, 8), body, 0, 0.8 * big + neck / 2, 0.32);
      part(new THREE.SphereGeometry(0.22, 10, 8), body, 0, 0.9 * big + neck, 0.36);
      part(new THREE.ConeGeometry(0.08, 0.26, 6), beak, 0, 0.88 * big + neck, 0.6).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.035, 6, 5), '#2a2a2a', s * 0.12, 0.95 * big + neck, 0.5);
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.26 * big, 8, 6), star.kind === 'gull' ? '#b8bcc0' : body, s * 0.3 * big, 0.6 * big, -0.05, [0.35, 0.7, 1.2]);
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), beak, s * 0.12, 0.15, 0.05));
    }
    m = { group: g, legs, tail: null };
  }
  m.group.scale.multiplyScalar(scale);
  return m;
}

export function createShelter(scene, { civic, world, save, clock, needs, thoughts, player, pick }) {
  const S = () => {
    const s = save.data.shelter || (save.data.shelter = {});
    s.met = s.met || [];
    s.bond = s.bond || {};
    s.did = s.did || {};
    s.home = s.home || [];
    s.ever = s.ever || [];
    s.patient = s.patient || {};
    s.rescued = s.rescued || 0;
    return s;
  };
  const persist = () => save.update({ shelter: S() });
  const say = (t) => thoughts.say(t);
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const doneToday = (key) => S().did[key] === clock.day;
  const mark = (key) => { S().did[key] = clock.day; persist(); };
  const areaOf = {};
  for (const [d, spots] of Object.entries(AREA_SPOTS)) for (const sp of spots) areaOf[sp] = d;
  const districtOf = (def) => def.district || areaOf[def.near] || 'home';
  const friendsIn = (d) => [...STRAYS, ...STRAY_DOGS].filter((c) => districtOf(c) === d && save.data.explore?.cats?.[c.id]?.friend);
  const starOf = (id) => STAR_LIST.find((q) => q.id === id);
  const lotId = (d) => `shelter_${d}`;
  const level = (d) => (civic.built(lotId(d)) ? civic.level(lotId(d)) : 0);
  const busy = (d) => civic.sites[lotId(d)] && save.data.civic?.lots?.[lotId(d)]?.due != null;

  // ---- what's at each 動物之家: the friends, the 招牌動物, today's patient ----
  const places = {};
  for (const d of Object.keys(STARS)) {
    const site = civic.sites[lotId(d)];
    if (!site) continue;
    const g = new THREE.Group();
    site.g.add(g);
    const P = { d, site, g, key: '' };
    places[d] = P;
    const door = site.W(0, -1.6);
    world.interactables.push({
      name: `shelter_${d}`, x: door.x, z: door.z, y: 0, r: 4,
      enabled: () => level(d) > 0 && !busy(d),
      get label() { return `進去${STARS[d] ? civic.lots.find((l) => l.id === lotId(d))?.name || '動物之家' : '動物之家'}`; },
      run: () => openPlace(d),
    });
  }
  // a fresh patient most days at a clinic (Lv2)
  function rollPatients() {
    const s = S();
    for (const d of Object.keys(places)) {
      if (level(d) < 2) continue;
      const p = s.patient[d];
      if (p && p.day === clock.day) continue;
      if (p && !p.cared && p.day === clock.day - 1) { p.day = clock.day; continue; } // still there, waiting
      if (s.did[`roll_${d}`] === clock.day) continue;
      s.did[`roll_${d}`] = clock.day;
      if (Math.random() < 0.6) { const q = pickOne(PATIENTS); s.patient[d] = { name: q.name, kind: q.kind, color: q.color, well: q.well, day: clock.day }; }
      else delete s.patient[d];
    }
    persist();
  }
  // draw who's there (only when it changes)
  function drawPlace(P) {
    const s = S();
    const lv = level(P.d);
    const star = STARS[P.d];
    const friends = lv ? friendsIn(P.d).slice(0, 6) : [];
    const pat = lv >= 2 ? s.patient[P.d] : null;
    const starHere = lv >= 2 && !s.home.includes(star.id);
    const key = [lv, busy(P.d), friends.map((f) => f.id).join(','), pat && !pat.cared ? pat.name : '', starHere].join('|');
    if (key === P.key) return;
    P.key = key;
    for (const o of [...P.g.children]) P.g.remove(o);
    if (!lv || busy(P.d)) return;
    const spots = [[-5, 1.5], [-3, 3.5], [-1, 1], [2, 2.8], [4.5, 1.2], [-6, 4.5]];
    friends.forEach((f, k) => {
      const m = makeStray(f);
      m.group.position.set(spots[k][0], 0, spots[k][1]);
      m.group.rotation.y = Math.PI + (k % 3 - 1) * 0.6;
      m.group.scale.multiplyScalar(f.dog ? 0.9 : 0.8);
      P.g.add(m.group);
    });
    if (starHere) {
      const m = starModel(star, star.kind === 'cat' || star.kind === 'dog' ? 0.85 : 1);
      m.group.position.set(1, 0, 5.2);
      m.group.rotation.y = Math.PI;
      P.g.add(m.group);
    }
    if (pat && !pat.cared) {
      const m = pat.kind === 'bird' ? starModel({ kind: 'gull' }, 0.45) : starModel({ id: 'patient', kind: pat.kind, color: pat.color }, 0.55);
      if (pat.kind === 'bird') m.group.children.forEach((o) => { if (o.material?.color && o.material.color.getHexString() === 'f4f4f2') o.material = toon(pat.color); });
      m.group.position.set(8, 0, -2.2);
      m.group.rotation.y = Math.PI;
      P.g.add(m.group);
      // a little basket
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.55, 0.35, 12), toon('#c9a46a'));
      basket.position.set(8, 0.17, -2.2);
      P.g.add(basket);
    }
  }

  // ---- inside: a little menu ----
  function openPlace(d) {
    const s = S();
    const lv = level(d);
    const star = STARS[d];
    const friends = friendsIn(d);
    const opts = [];
    if (!doneToday(`visit_${d}`)) opts.push({ label: friends.length ? `看看大家（${friends.length} 個朋友在這裡）` : '看看動物之家', run: () => visit(d) });
    const pat = s.patient[d];
    if (lv >= 2 && pat && !pat.cared) opts.push({ label: `照顧${pat.name}`, run: () => care(d) });
    const starHere = lv >= 2 && !s.home.includes(star.id);
    if (starHere && !doneToday(`star_${star.id}`)) opts.push({ label: `陪${star.name}玩${(s.bond[star.id] || 0) < BOND ? `（${s.bond[star.id] || 0}/${BOND}）` : ''}`, run: () => playStar(star) });
    if (starHere && lv >= 3 && (s.bond[star.id] || 0) >= BOND) opts.push({ label: `認養${star.name}回家`, run: () => adopt(star) });
    if (lv < 2) opts.push({ label: '（擴建成醫療站，招牌動物就會住進來）', run: () => civic.open(lotId(d)) });
    else if (lv < 3) opts.push({ label: '（擴建成認養廣場，就能認養回家）', run: () => civic.open(lotId(d)) });
    if (!opts.length || (opts.length === 1 && opts[0].label.startsWith('（'))) opts.unshift({ label: '今天大家都很好，明天再來', run: () => say('動物們都睡得好熟。') });
    pick(civic.lots.find((l) => l.id === lotId(d))?.name || '動物之家', opts);
  }
  function visit(d) {
    if (doneToday(`visit_${d}`)) return;
    mark(`visit_${d}`);
    const friends = friendsIn(d);
    needs?.bump('fun', 15);
    player.setMood?.('smile', 3);
    if (!friends.length) { say('動物之家還空空的。在這一區多交幾個街貓街犬朋友，牠們就會來這裡。'); return; }
    const f = pickOne(friends);
    if (Math.random() < 0.35) { const got = pickOne(['瓶蓋', '紙箱', '樹枝', '寶特瓶']); save.addItem(got, 1); say(`大家都圍過來了！${f.name}叼了一個${got}給我。`); }
    else say(pickOne([`${f.name}在窩裡睡得好香，肚子一起一伏的。`, `大家搶著要我摸，${f.name}擠在最前面。`, `幫大家添了飼料和水，${f.name}吃得好開心。`]));
  }
  function care(d) {
    const s = S();
    const p = s.patient[d];
    if (!p || p.cared) return;
    p.cared = true;
    s.rescued += 1;
    persist();
    needs?.bump('fun', 10);
    player.setMood?.('smile', 3);
    say(`輕輕幫${p.name.replace(/^(翅膀受傷的|淋雨感冒的|腳扭到的|迷路的|被魚線纏住的|肚子不舒服的)/, '')}擦乾淨、餵了一點東西……${p.well}（照顧過 ${s.rescued} 隻）`);
  }
  function playStar(star) {
    const s = S();
    if (doneToday(`star_${star.id}`)) return;
    mark(`star_${star.id}`);
    if (!s.met.includes(star.id)) s.met.push(star.id);
    s.bond[star.id] = Math.min(BOND, (s.bond[star.id] || 0) + 1);
    persist();
    needs?.bump('fun', 12);
    player.setMood?.('smile', 3);
    const lines = {
      cat: `${star.name}用三隻腳追著逗貓棒跑，一點都不輸別的貓！`,
      dog: `${star.name}慢慢走過來，把頭靠在我身上。`,
      goose: `${star.name}跟在我後面走來走去，叫得好大聲。`,
      rabbit: `${star.name}蹦到我旁邊，鼻子一直動。`,
      duck: `${star.name}在水盆裡洗澡，水都潑到我身上了！`,
      gull: `${star.name}拍拍翅膀，在我頭上繞了一圈又停回欄杆。`,
    };
    say(`${lines[star.kind] || `陪${star.name}玩了一下。`}${s.bond[star.id] >= BOND ? `（${star.name}把我當朋友了！${level(star.district) >= 3 ? '可以認養了。' : '動物之家擴建成認養廣場就能認養。'}）` : `（${s.bond[star.id]}/${BOND}）`}`);
  }
  function adopt(star) {
    const s = S();
    if (s.home.includes(star.id)) return;
    if (s.home.length >= MAX_HOME) { say(`家裡院子已經住了 ${MAX_HOME} 隻了。先把一隻送回牠的動物之家，才能接${star.name}回家。`); return; }
    s.home.push(star.id);
    if (!s.ever.includes(star.id)) s.ever.push(star.id);
    persist();
    needs?.bump('fun', 20);
    player.setMood?.('smile', 5);
    say(`認養了${star.name}！牠會住在家裡的院子，回家就看得到牠。`);
    drawHome();
  }

  // ---- at home: the adopted ones walk about the 三合院's yard ----
  const F = world.homeFrame;
  const pets = {}; // id -> { m, x, z, tx, tz, wait }
  const yard = (x, z) => { const [wx, wz] = F.at(x, F.front + z); return [wx, wz]; };
  const randYard = () => { let x = -7 + Math.random() * 14; if (Math.abs(x) < 1.6) x = Math.sign(x || 1) * (1.6 + Math.random() * 2); return [x, 1.5 + Math.random() * 9]; };
  function drawHome() {
    if (!F) return;
    const s = S();
    for (const id of Object.keys(pets)) if (!s.home.includes(id)) { scene.remove(pets[id].m.group); delete pets[id]; }
    for (const id of s.home) {
      if (pets[id]) continue;
      const star = starOf(id);
      if (!star) continue;
      const m = starModel(star, star.kind === 'cat' || star.kind === 'dog' ? 0.8 : 0.9);
      scene.add(m.group);
      const [x, z] = randYard();
      const pet = { m, star, x, z, tx: x, tz: z, wait: Math.random() * 3 };
      pets[id] = pet;
      world.interactables.push({
        name: `pet_${id}`, y: 0, r: 2.4,
        get x() { return pet.m.group.position.x; },
        get z() { return pet.m.group.position.z; },
        enabled: () => !!pets[id],
        get label() { return `${star.name}（認養的${{ cat: '貓', dog: '狗', goose: '鵝', rabbit: '兔子', duck: '鴨子', gull: '海鷗' }[star.kind]}）`; },
        run: () => petMenu(id),
      });
    }
  }
  function petMenu(id) {
    const pet = pets[id];
    if (!pet) return;
    const st = pet.star;
    const opts = [];
    if (!doneToday(`pet_${id}`)) opts.push({ label: `陪${st.name}玩`, run: () => { mark(`pet_${id}`); needs?.bump('fun', 12); player.setMood?.('smile', 3); say(pickOne([`${st.name}在院子裡跑來跑去，我追不到！`, `${st.name}窩在我旁邊曬太陽。`, `跟${st.name}在埕上玩了好久。`])); } });
    else opts.push({ label: `摸摸${st.name}`, run: () => say(`${st.name}很開心。今天已經玩過了，明天再一起玩。`) });
    opts.push({ label: `送${st.name}回${civic.lots.find((l) => l.id === lotId(st.district))?.name || '動物之家'}`, run: () => {
      const s = S();
      s.home = s.home.filter((q) => q !== id);
      persist();
      drawHome();
      say(`${st.name}回動物之家住了。想牠的時候去看看，隨時可以再接回來。`);
    } });
    pick(st.name, opts);
  }
  drawHome();
  // the 招牌動物 arrives with the clinic
  civic.setOnLevel((id, lv) => {
    const d = id.replace(/^shelter_/, '');
    if (!STARS[d]) return;
    if (lv === 1) say('動物之家蓋好了！這一區的街貓街犬朋友都會來這裡。');
    if (lv === 2) say(`${STARS[d].came}牠叫${STARS[d].name}，常去看牠吧。`);
    if (lv === 3) say(`認養廣場開好了！跟${STARS[d].name}變成好朋友，就能帶牠回家。`);
  });

  // ---- every frame / second ----
  let tick = 0;
  function update(dt) {
    tick -= dt;
    if (tick <= 0) {
      tick = 1;
      rollPatients();
      for (const P of Object.values(places)) drawPlace(P);
    }
    if (!F) return;
    const near = Object.keys(pets).length && Math.hypot(player.pos.x - yard(0, 6)[0], player.pos.z - yard(0, 6)[1]) < 120;
    for (const pet of Object.values(pets)) {
      pet.m.group.visible = !!near;
      if (!near) continue;
      if (pet.wait > 0) pet.wait -= dt;
      else {
        const dx = pet.tx - pet.x;
        const dz = pet.tz - pet.z;
        const L = Math.hypot(dx, dz);
        if (L < 0.2) { pet.wait = 2 + Math.random() * 5; [pet.tx, pet.tz] = randYard(); }
        else {
          const sp = Math.min(L, dt * 1.1);
          pet.x += (dx / L) * sp;
          pet.z += (dz / L) * sp;
        }
      }
      const [wx, wz] = yard(pet.x, pet.z);
      const [ax, az] = yard(pet.x + (pet.tx - pet.x) * 0.01 + 0.0001, pet.z + (pet.tz - pet.z) * 0.01);
      pet.m.group.position.set(wx, 0, wz);
      if (pet.wait <= 0) pet.m.group.rotation.y = Math.atan2(ax - wx, az - wz);
      const walk = pet.wait <= 0 ? Math.sin(performance.now() / 120) * 0.5 : 0;
      pet.m.legs?.forEach((l, k) => { l.rotation.x = (k % 2 ? 1 : -1) * walk; });
    }
  }
  return {
    update, open: openPlace,
    get state() { return S(); },
    debug: { places: () => places, pets: () => pets, roll: rollPatients },
  };
}
