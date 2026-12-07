import * as THREE from 'three';
import { toon } from '../parts.js';
import { HOME } from './world.js';
import { FESTIVALS } from './clock.js';

// 季節與節日 (James 2026-12-05). The game calendar (clock.js) has four festival days a year:
//  - 年前大掃除 (12月下旬): sweep the house with 拉拉 by the front door inside; she hands over some
//    building materials she found while tidying, and the cat comes out dusty
//  - 春節 (1月上旬): 拉拉 and 高市長 each send a 紅包 on the phone; red lanterns and 春聯 go up
//  - 端午節 (5月上旬): wrap 粽子 with 拉拉 by the front door; 艾草 and 菖蒲 hang by the door
//  - 中秋節 (8月中旬): a barbecue grill in the 埕, 月餅 and 柚子; round lanterns over the 埕
// The street in front of the house gets a string of lanterns on 春節 and 中秋. Each thing can be
// done once a festival (save.data.fest.done holds `${key}-${year}`).
//
// 三合院擴建 (James 2026-12-06 三合院擴建): while 拉拉 and 高市長 are away because the crew is enlarging
// the house (save.data.trips.active.reno), a festival that starts gets a message from the road
// instead of 「回家找我」, and the three things done together (大掃除, 包粽子, 烤肉) wait. The one that
// had to wait is carried to the day they come home: save.data.fest.carry = { f, y, day } makes it
// that day's job as well (the job only, not the decorations), once.

const M = (c) => toon(c);
function add(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// a string of lanterns between two points (local), sagging a little
function lanternString(g, [x0, z0], [x1, z1], y, n, colors, round) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  const rope = add(g, new THREE.CylinderGeometry(0.03, 0.03, L, 4), M('#3a2a20'), (x0 + x1) / 2, y, (z0 + z1) / 2);
  rope.rotation.z = Math.PI / 2;
  rope.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  rope.castShadow = false;
  for (let k = 1; k < n; k++) {
    const t = k / n;
    const sag = Math.sin(t * Math.PI) * 0.35;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const c = colors[k % colors.length];
    const body = add(g, new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshLambertMaterial({ color: c, emissive: '#000000' }), x, y - 0.55 - sag, z);
    body.scale.y = round ? 1 : 1.25;
    body.userData.lantern = true;
    add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8), M('#e2b23a'), x, y - 0.2 - sag, z);
    add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8), M('#e2b23a'), x, y - 0.95 - sag, z);
    if (!round) add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4), M('#e2b23a'), x, y - 1.2 - sag, z);
  }
}

export function createFestivals(scene, { world, save, clock, phone, game, needs, player, build, interactables, isFamilyHome }) {
  const F = world.homeFrame;
  const S = () => save.data.fest || (save.data.fest = { done: [] });
  const doneKey = (k) => `${k}-${clock.date.year}`;
  const done = (k) => S().done.includes(doneKey(k));
  const mark = (k) => { S().done.push(doneKey(k)); if (S().done.length > 60) S().done.splice(0, S().done.length - 60); save.update({ fest: S() }); };
  const now = () => clock.festival;
  // ---- 三合院擴建: away for the work, and the job that waits for them (see the top of the file) ----
  const TASKS = { sweep: '大掃除', duanwu: '包粽子', moon: '烤肉' };
  const renoAway = () => !!save.data.trips?.active?.reno;
  const carried = (k) => { const c = save.data.fest?.carry; /* reads only: no fest key made for a save without one */ return !!c && c.f === k && c.day === clock.day; };
  const due = (k) => !renoAway() && ((now() === k && !done(k)) || carried(k)); // today's own, or the one carried to today
  // done: the carried one under the year it belonged to (大掃除 is the last day of its year)
  const finish = (k) => {
    const c = S().carry;
    if (carried(k) && !(now() === k && !done(k))) {
      const key = `${k}-${c.y}`;
      if (!S().done.includes(key)) S().done.push(key);
      S().carry = null;
      save.update({ fest: S() });
      return true;
    }
    mark(k);
    return false;
  };
  // they are home again (trips.js endReno; update() below notices it too, within 2 s)
  function returned() {
    const st = S();
    const m = st.missed;
    if (!m || renoAway()) return false;
    st.missed = null;
    const key = `${m.f}-${m.y}`;
    // (still that festival's own day, or done after all: nothing to carry)
    if (st.done.includes(key) || (now() === m.f && clock.date.year === m.y)) { save.update({ fest: st }); return false; }
    st.carry = { f: m.f, y: m.y, day: clock.day };
    save.update({ fest: st });
    const line = { sweep: '說好的，大掃除今天補上！進門在門口找我～', duanwu: '說好的，端午的粽子今天補包！進門在門口找我～', moon: '說好的，中秋的烤肉今天補上！烤肉架擺在埕上了，過來找我們～' }[m.f];
    setTimeout(() => phone.receive('lala', line), 6000);
    show();
    return true;
  }

  // ---- the compound's own frame (as courtyard.js), for the outside decorations ----
  const out = {};
  let root = null;
  // the house's size (James 2026-12-06 三合院擴建; without dims: the original house)
  const FD = F?.dims;
  const ff = FD?.f || 1;
  const sc = (v) => (ff === 1 ? v : Math.round(v * ff * 1000) / 1000); // a spot in the 埕
  const PX = FD ? sc(14.5) : 14.5; // the street posts: just outside the compound's width
  const IN = FD ? FD.inner : 8; // the wings' faces on the 埕 (x = ±IN)
  const ZF = FD ? FD.ZF : 11.9; // the main door's face
  // two storeys (James 2026-12-06 三合院擴建): each wing carries a gallery over the 埕 (its floor at
  // wallH1.wing, standing out GAL.depth, a balustrade GAL.rail high on its edge). Three things that hang
  // on the wings' faces would pass through it, so they move: the 福 comes down under the slab, the
  // firecrackers and the 中秋 string hang on the gallery's rail, just outside it. One storey: as ever.
  const GAL = FD?.storeys === 2 ? FD.balcony : null;
  const FU_Y = GAL ? Math.round((FD.wallH1.wing - GAL.slab - 0.69) * 1000) / 1000 : 3.5; // (its tip 0.05 under the slab)
  const CRACK_X = GAL ? IN - GAL.depth - 0.15 : IN - 0.4;
  const MOON_X = GAL ? IN - GAL.depth - 0.05 : IN - 0.1;
  if (F) {
    root = new THREE.Group();
    const [ox, oz] = F.at(0, F.front);
    root.matrixAutoUpdate = false;
    root.matrix.set(F.u[0], 0, F.n[0], ox, 0, 1, 0, 0, F.u[1], 0, F.n[1], oz, 0, 0, 0, 1);
    scene.add(root);
    root.updateMatrixWorld(true); // (matrixAutoUpdate is off: work the world matrix out once now)
    const edge = F.front - 9; // back of the pavement, in from the street centre
    const street = -(F.front - edge) + 0.4; // just inside the pavement, local z
    // James 2026-12-06 三合院擴建: everything hangs on the house as it stands (F.dims): the street
    // posts at the compound's width, 福 and the firecrackers on the wings' inner faces, the bundles
    // and the wreath on the main door's face
    // 春節: red lanterns along the pavement, 福 on the two wing doors, firecracker strings by the gate
    {
      const g = new THREE.Group();
      for (const x of [-PX, PX]) add(g, new THREE.CylinderGeometry(0.1, 0.1, 5, 6), M('#6b5040'), x, 2.5, street);
      lanternString(g, [-PX, street], [PX, street], 4.9, 12, ['#d0342c'], false);
      for (const sd of [-1, 1]) {
        const fu = new THREE.Group();
        // (two storeys: the slab comes down to 0.12 over the door's lintel, so the 福 cannot sit over the
        // door any more without covering its frame; it hangs beside the door instead, centred on the wall
        // between the door's frame and the 正身's corner, under the gallery. James 2026-12-06 三合院擴建)
        fu.position.set(sd * (IN - 0.28), FU_Y, GAL && FD.wingDoor && FD.WL ? Math.round(((FD.wingDoor[1] + 1.72 + FD.WL[3]) / 2) * 1000) / 1000 : sc(9));
        fu.rotation.y = -sd * Math.PI / 2;
        g.add(fu);
        const d = add(fu, B(0.9, 0.9, 0.04), M('#d0342c'), 0, 0, 0);
        d.rotation.z = Math.PI / 4;
        add(fu, B(0.36, 0.07, 0.05), M('#1d1d1d'), 0, 0.12, 0.02);
        add(fu, B(0.07, 0.42, 0.05), M('#1d1d1d'), 0, -0.06, 0.02);
        add(fu, B(0.3, 0.07, 0.05), M('#1d1d1d'), 0, -0.12, 0.02);
        // firecrackers down the wing's corner
        for (let k = 0; k < 9; k++) add(g, B(0.14, 0.28, 0.14), M(k % 2 ? '#e8463a' : '#c8332c'), sd * CRACK_X, 4.6 - k * 0.32, sc(0.4));
        add(g, B(0.1, 0.4, 0.1), M('#e2b23a'), sd * CRACK_X, 1.6, sc(0.4));
      }
      root.add(g);
      out.cny = g;
    }
    // 端午: 艾草 and 菖蒲 bundles either side of the main door
    {
      const g = new THREE.Group();
      for (const sd of [-1, 1]) {
        const b = new THREE.Group();
        b.position.set(sd * 2.0, 3.2, ZF - 0.15);
        b.rotation.z = sd * 0.15;
        g.add(b);
        for (let k = 0; k < 6; k++) {
          const leaf = add(b, B(0.06, 1.8, 0.06), M(k % 2 ? '#5f8f45' : '#7aa84f'), (k - 2.5) * 0.06, -0.6, 0);
          leaf.rotation.z = (k - 2.5) * 0.06;
        }
        for (let k = 0; k < 4; k++) { const sw = add(b, B(0.05, 2.2, 0.03), M('#3f7a45'), (k - 1.5) * 0.08, -0.8, 0.05); sw.rotation.z = (k - 1.5) * 0.05; }
        add(b, B(0.4, 0.12, 0.14), M('#d0342c'), 0, 0.15, 0.04);
      }
      root.add(g);
      out.duanwu = g;
    }
    // 中秋: round lanterns over the 埕 and along the street, a grill for the barbecue
    {
      const g = new THREE.Group();
      lanternString(g, [-MOON_X, sc(7)], [MOON_X, sc(7)], 4.6, 10, ['#f2b134', '#e8632f', '#f6e27a', '#d6377a'], true);
      for (const x of [-PX, PX]) add(g, new THREE.CylinderGeometry(0.1, 0.1, 5, 6), M('#6b5040'), x, 2.5, street);
      lanternString(g, [-PX, street], [PX, street], 4.9, 12, ['#f2b134', '#e8632f', '#f6e27a'], true);
      const grill = new THREE.Group();
      grill.position.set(sc(-3.4), 0, sc(9.4));
      g.add(grill);
      for (const [x, z] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) add(grill, B(0.08, 1.0, 0.08), M('#3a3a3a'), x, 0.5, z);
      add(grill, B(1.7, 0.35, 0.9), M('#2f3036'), 0, 1.15, 0);
      add(grill, B(1.6, 0.05, 0.8), M('#e8632f'), 0, 1.3, 0); // the coals glowing
      for (let k = -3; k <= 3; k++) add(grill, B(0.03, 0.03, 0.85), M('#9aa3ab'), k * 0.22, 1.36, 0);
      for (const [x, c] of [[-0.45, '#b5482f'], [0, '#e9c890'], [0.45, '#6fae4f']]) add(grill, B(0.3, 0.08, 0.14), M(c), x, 1.42, 0.1);
      out.grillAt = F.at(sc(-3.4), F.front + sc(8.2));
      root.add(g);
      out.moon = g;
    }
  }

  // 聖誕節 (James 2026-12-05): a decorated tree in the 埕, a wreath on the main door and a string
  // of coloured lights along the street
  if (root) {
    const g = new THREE.Group();
    const edge = F.front - 9;
    const street = -(F.front - edge) + 0.4;
    for (const x of [-PX, PX]) add(g, new THREE.CylinderGeometry(0.1, 0.1, 5, 6), M('#6b5040'), x, 2.5, street);
    lanternString(g, [-PX, street], [PX, street], 4.9, 16, ['#e0484c', '#3f9a5a', '#f2c94c', '#3f86d8'], true);
    g.traverse((o) => { if (o.userData.lantern) o.scale.multiplyScalar(0.55); });
    const tree = new THREE.Group();
    tree.position.set(sc(3.4), 0, sc(9.0));
    g.add(tree);
    add(tree, new THREE.CylinderGeometry(0.22, 0.28, 0.8, 8), M('#6b4a32'), 0, 0.4, 0);
    add(tree, new THREE.CylinderGeometry(0.6, 0.5, 0.5, 10), M('#b5482f'), 0, 0.25, 0); // the pot
    [[1.5, 1.7, 1.4], [1.15, 1.5, 2.3], [0.8, 1.3, 3.1]].forEach(([r, h, y], k) => add(tree, new THREE.ConeGeometry(r, h, 10), M(k % 2 ? '#2a6e40' : '#2f7a45'), 0, y, 0));
    const star = add(tree, new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshLambertMaterial({ color: '#f2c94c', emissive: '#000000' }), 0, 3.9, 0);
    star.scale.set(1, 1.2, 0.5);
    star.userData.lantern = true;
    for (let n = 0; n < 12; n++) {
      const a = n * 2.4;
      const y = 1.0 + (n % 6) * 0.42;
      const r = 1.45 - (y - 0.9) * 0.45;
      const b = add(tree, new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshLambertMaterial({ color: ['#e0484c', '#f2c94c', '#3f86d8', '#f4f1ea'][n % 4], emissive: '#000000' }), Math.cos(a) * r, y, Math.sin(a) * r);
      b.userData.lantern = true;
    }
    for (const [x, z, c] of [[0.9, 0.7, '#d0342c'], [-0.8, 0.8, '#3f86d8']]) { add(tree, B(0.5, 0.42, 0.5), M(c), x, 0.21, z); add(tree, B(0.52, 0.44, 0.08), M('#f6f1e6'), x, 0.22, z); }
    // the wreath on the main door
    const wr = add(g, new THREE.TorusGeometry(0.5, 0.15, 6, 16), M('#2f7a45'), 0, 3.2, ZF);
    wr.castShadow = false;
    add(g, B(0.4, 0.22, 0.1), M('#d0342c'), 0, 2.78, ZF + 0.05);
    root.add(g);
    out.xmas = g;
  }

  // ---- inside the house, by the front door: a red 橫批 over the door on 春節 ----
  const H = HOME.x;
  const inside = new THREE.Group();
  inside.position.set(H, 0, -9.85);
  scene.add(inside);
  add(inside, B(4.2, 0.9, 0.06), M('#d0342c'), 0, 6.8, 0);
  for (let k = 0; k < 4; k++) add(inside, B(0.5, 0.5, 0.03), M('#1d1d1d'), -1.5 + k * 1.0, 6.8, 0.04);

  function show() {
    const f = now();
    // (三合院擴建: the barbecue carried to the day they come home needs its grill: 中秋's things are out that day too)
    for (const [k, g] of Object.entries(out)) if (g?.isObject3D) g.visible = k === f || (k === 'moon' && carried('moon'));
    inside.visible = f === 'cny' && isFamilyHome();
    if (out.moon?.visible && clock.hour >= 17) out.moon.traverse((o) => { if (o.userData.lantern) o.material.emissive.set('#6a4a10'); });
    if (out.xmas?.visible) { const lit = clock.hour >= 17 || clock.hour < 6; out.xmas.traverse((o) => { if (o.userData.lantern) o.material.emissive.set(lit ? '#5a4020' : '#000000'); }); }
  }

  // ---- what to do ----
  const doorIn = { x: H, z: -6.8 };
  const atHome = () => world.isFlat(player.pos) && isFamilyHome();
  interactables.push({
    name: 'festSweep', x: doorIn.x, z: doorIn.z, y: 0, r: 2.6,
    enabled: () => due('sweep') && atHome(),
    get label() { return carried('sweep') && now() !== 'sweep' ? '和拉拉一起補大掃除' : '和拉拉一起大掃除'; },
    run: () => {
      const late = finish('sweep');
      save.data.clock.min += 60; // an hour of sweeping
      needs.bump('clean', -30);
      needs.love(3);
      build?.give({ paint: 3, wood: 6 });
      game.setMood('smile', 3);
      game.say('掃地、擦窗、把沙發底下的毛線球全部挖出來。整個人（貓）都是灰塵，但是家裡亮晶晶。');
      setTimeout(() => phone.receive('lala', late ? '打掃的時候在倉庫翻到油漆 3 罐、木板 6 塊，都給你蓋房子用🧹 晚了幾天，新家一樣亮晶晶！' : '打掃的時候在倉庫翻到油漆 3 罐、木板 6 塊，都給你蓋房子用🧹 明天過年囉！'), 1500);
    },
  });
  interactables.push({
    name: 'festZongzi', x: doorIn.x, z: doorIn.z, y: 0, r: 2.6,
    enabled: () => due('duanwu') && atHome(),
    get label() { return carried('duanwu') && now() !== 'duanwu' ? '和拉拉一起補包粽子' : '和拉拉一起包粽子'; },
    run: () => {
      finish('duanwu');
      save.data.clock.min += 60;
      save.addItem('粽子', 4);
      needs.love(3);
      needs.bump('fun', 15);
      game.setMood('smile', 3);
      game.say('拉拉負責包，我負責把竹葉拍掉三次。包好 4 顆粽子，放進背包了。');
    },
  });
  if (out.grillAt) {
    const [gx, gz] = out.grillAt;
    interactables.push({
      name: 'festGrill', x: gx, z: gz, y: 0, r: 2.6,
      enabled: () => due('moon'),
      get label() { return carried('moon') && now() !== 'moon' ? '一起補烤肉' : clock.hour >= 17 ? '一起烤肉賞月' : '一起烤肉'; },
      run: () => {
        finish('moon');
        save.data.clock.min += 90;
        save.addItem('月餅', 2);
        save.addItem('柚子', 2);
        needs.love(4);
        needs.bump('fun', 25);
        needs.bump('food', 20);
        game.setMood('smile', 4);
        game.say(pick(['烤肉的煙一直往我這邊飄。高市長說那是因為我最可愛。拿到月餅和柚子各 2 個。', '月亮好圓。拉拉把柚子皮戴在我頭上，我決定原諒她。拿到月餅和柚子各 2 個。']));
        setTimeout(() => phone.receive('gao', '肉烤焦的那幾片是我的，不要說出去。中秋快樂。'), 2500);
      },
    });
  }

  // ---- 紅包 on 春節, and a message when a festival starts ----
  let tick = 0;
  let lastFest = null;
  function update(dt) {
    tick -= dt;
    if (tick > 0) return;
    tick = 2;
    const f = now();
    if (f !== lastFest) {
      lastFest = f;
      show();
      if (f && !S().done.includes(doneKey(`msg-${f}`))) {
        mark(`msg-${f}`);
        const lines = {
          sweep: '明天就過年了！今天要大掃除喔，回家到門口找我🧹',
          cny: '新年快樂🧧 今年也要一起慢慢過！',
          duanwu: '端午節快樂🐉 回家我們一起包粽子好不好？',
          moon: '中秋節快樂🥮 晚上在埕烤肉，記得回來！',
          xmas: '聖誕快樂🎄 市長在埕擺了一棵聖誕樹，晚上燈會亮喔！',
        };
        // (三合院擴建: they are away for the work: a word from the road, and the job waits for them)
        const road = {
          sweep: '明天就過年了！我們在外面過節，回去那天再一起大掃除喔🧹',
          cny: '新年快樂🧧 我們在外面過節，回去那天再一起好好過年喔！',
          duanwu: '端午節快樂🐉 我們在外面過節，回去那天再一起包粽子喔！',
          moon: '中秋節快樂🥮 我們在外面過節，回去那天再一起烤肉喔！',
          xmas: '聖誕快樂🎄 我們在外面過節，回去那天再一起看埕上的聖誕樹喔！',
        };
        const away = renoAway();
        setTimeout(() => phone.receive('lala', (away ? road : lines)[f]), 1200);
      }
    }
    // 三合院擴建: a festival's job that cannot be done because they are away for the work is noted,
    // and carried to the day they are back; a carried job is that one day's only (a save without
    // save.data.fest is left without one, as the game before the work left it)
    if (save.data.fest || (f && TASKS[f] && renoAway())) {
      const st = S();
      if (f && TASKS[f] && renoAway() && !done(f) && !(st.missed?.f === f && st.missed.y === clock.date.year)) { st.missed = { f, y: clock.date.year }; save.update({ fest: st }); }
      if (st.missed && !renoAway()) returned();
      if (st.carry && st.carry.day !== clock.day) { st.carry = null; save.update({ fest: st }); }
    }
    show();
    if (f === 'cny' && clock.hour >= 8 && !done('redpacket')) {
      mark('redpacket');
      save.addFish(66 + 88);
      setTimeout(() => phone.receive('lala', '🧧 給小咪的紅包，66 條小魚乾，祝你六六大順！'), 2500);
      setTimeout(() => phone.receive('gao', '🧧 紅包 88 條。市長發的，省著點花。'), 6000);
      setTimeout(() => game.say('收到兩個紅包，一共 154 條小魚乾！'), 6500);
    }
  }
  show();
  return { update, show, returned, FESTIVALS, debug: out };
}
