import * as THREE from 'three';
import { toon } from '../parts.js';
import { makePerson } from './npc.js';
import { mulberry } from './city.js';
import { SESSIONS, CRISES, runTalk } from './counsel.js';

// 林慢慢's job (James 2026-12-04): a contract lecturer at 東吳大學, paid by the day.
// Walk into 愛徒樓 and you're in the classroom (a set of its own, like the flat and the
// mall). At the lectern, start the day's class. A class is a short, busy round (45 s) in the
// spirit of the busy-room mini games (Overcooked, Diner Dash, WarioWare): students doze off,
// sneak a look at their phones, chat, put a hand up with a question, and every so often the
// board needs writing on. Walk over and deal with each before its timer runs out. Each class
// gets 1–3 stars. Two classes make a working day; at the end of it the day's pay comes in:
// a fixed daily wage plus a bonus for the stars. One working day per real day (it's a day rate).

export const CLASS = new THREE.Vector3(-16000, 0, 0);
const W = 52; // x
const D = 40; // z
// the 晤談室, a room of its own next to the classroom (James 2026-12-04)
export const COUNSEL = new THREE.Vector3(CLASS.x + 120, 0, 0);
const TW = 28; // x
const TD = 22; // z
export const DAY_WAGE = 40;
const CLASS_LEN = 45; // short and busy (James 2026-12-04: 80 s felt long)
// a workday (James 2026-12-04: the cat is a 輔導老師): one 班級輔導 class, then two
// individual sessions in the 晤談室 corner; every 2–3 game days a crisis on top
const CLASSES_PER_DAY = 1;
const SESSIONS_PER_DAY = 2;
const WORK_FROM = 8 * 60;
const WORK_TO = 18 * 60;
const COURSE = ['班級輔導：壓力調適', '班級輔導：生涯探索', '班級輔導：人際溝通', '班級輔導：情緒照顧'];

// a student's question: one right answer of three
const QUESTIONS = [
  ['貓一天大概睡幾個小時？', ['12～16 小時', '4 小時', '24 小時'], 0],
  ['貓咪的鬍鬚主要用來做什麼？', ['感覺空間和氣流', '好看而已', '聽聲音'], 0],
  ['貓慢慢眨眼代表什麼？', ['放鬆、信任你', '眼睛痛', '想打架'], 0],
  ['東吳大學外雙溪校區在哪一區？', ['士林區', '板橋區', '信義區'], 0],
  ['貓咪呼嚕呼嚕通常代表？', ['舒服，有時也是安撫自己', '生氣', '肚子餓到不行'], 0],
  ['老師，期中考會考嗎？', ['會，回去複習', '不會', '老師也不知道'], 0],
  ['貓為什麼喜歡紙箱？', ['躲起來有安全感', '想吃紙', '因為是方的'], 0],
  ['報告可以晚交嗎？', ['先來找老師談', '可以，隨便', '不行，零分'], 0],
  ['貓咪尾巴豎直走過來是？', ['打招呼，很開心', '要攻擊', '尾巴抽筋'], 0],
  ['下課可以摸老師嗎？', ['輕輕摸頭可以', '不行', '要付小魚乾'], 2],
];
const EVENTS = {
  sleep: { label: '叫醒', icon: 'Zzz', pts: 10, line: ['啊！老師對不起！', '我沒睡…我在思考。'] },
  phone: { label: '提醒收手機', icon: '📱', pts: 10, line: ['好啦，收起來了。', '我在查資料啦…'] },
  chat: { label: '請他們安靜', icon: '…', pts: 8, line: ['噓～', '不好意思。'] },
  hand: { label: '回答問題', icon: '？', pts: 15, line: ['原來如此！', '謝謝老師！'] },
};

function tex(text, bg, fg, w = 320, h = 64, size = 34) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${size}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { t, c, g };
}
// the n-th pick from a list, going through the whole list in a shuffled order before any repeats
function pickFrom(list, n, seed) {
  const cycle = Math.floor(n / list.length);
  const r = mulberry(seed * 1000 + cycle);
  const order = list.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; }
  return list[order[n % list.length]];
}
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export function createClassroom(scene, { save, bubbles, game, player, needs, dom, clock, phone, atWork, onEvent = () => {}, onTalk = null, career = null }) {
  const root = new THREE.Group();
  scene.add(root);
  const X = CLASS.x;
  const Z = CLASS.z;
  const rand = mulberry(31);
  const colliders = [];
  const box = (w, h, d, x, y, z, color, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? toon(color) : color);
    m.position.set(X + x, y + h / 2, Z + z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    if (solid) colliders.push({ min: new THREE.Vector3(X + x - w / 2, y, Z + z - d / 2), max: new THREE.Vector3(X + x + w / 2, y + h, Z + z + d / 2), enabled: true, mesh: m });
    return m;
  };

  // ---- the room: wood floor, cream walls, windows on the east side, blackboard at the front ----
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#cfa77a' }));
  floor.position.set(X, 0.001, Z);
  floor.receiveShadow = true;
  root.add(floor);
  for (let i = -W / 2 + 4; i < W / 2; i += 4) {
    const seam = new THREE.Mesh(new THREE.PlaneGeometry(0.06, D).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b88f64' }));
    seam.position.set(X + i, 0.004, Z);
    root.add(seam);
  }
  const wall = new THREE.MeshLambertMaterial({ color: '#efe8da' });
  const wallH = 9;
  const walls = [
    box(W + 1, wallH, 1, 0, 0, -D / 2 - 0.5, wall), // front (blackboard)
    box(W + 1, wallH, 1, 0, 0, D / 2 + 0.5, wall), // back (door)
    box(1, wallH, D, -W / 2 - 0.5, 0, 0, wall), // west
    box(1, wallH, D, W / 2 + 0.5, 0, 0, wall), // east (windows)
  ];
  for (const w of walls) { const c = colliders.find((k) => k.mesh === w); if (c) c.occluder = true; }
  for (let z = -D / 2 + 6; z < D / 2 - 4; z += 9) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ color: '#bfe0ef' }));
    win.position.set(X + W / 2 - 0.01, 4.5, Z + z);
    win.rotation.y = -Math.PI / 2;
    root.add(win);
  }
  // blackboard with today's course on it, written as the class goes
  const boardTex = tex('', '#2f4a3c', '#f2efe6', 512, 160, 40);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(22, 6.5), new THREE.MeshBasicMaterial({ map: boardTex.t }));
  board.position.set(X, 4.6, Z - D / 2 + 0.02);
  root.add(board);
  box(23, 0.3, 0.6, 0, 1.2, -D / 2 + 0.3, '#8a6a4a', false); // chalk ledge
  function drawBoard(lines) {
    const g = boardTex.g;
    g.fillStyle = '#2f4a3c';
    g.fillRect(0, 0, 512, 160);
    g.fillStyle = '#f2efe6';
    g.font = 'bold 30px "Noto Sans TC", "PingFang TC", sans-serif';
    g.textAlign = 'left';
    lines.forEach((l, i) => g.fillText(l, 24, 40 + i * 40));
    boardTex.t.needsUpdate = true;
  }
  drawBoard(['今天的課', '']);
  // lectern
  box(4, 2.6, 2.2, 0, 0, -D / 2 + 6, '#8a6a4a');
  // the door at the back
  box(5, 7, 0.3, -W / 2 + 7, 0, D / 2 - 0.1, '#9c7b58', false);
  const exitSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('辦公室', '#3f7d55', '#ffffff', 160, 64).t }));
  exitSign.scale.set(3.2, 1.3, 1);
  exitSign.position.set(X - W / 2 + 7, 7.8, Z + D / 2 - 0.6);
  root.add(exitSign);

  // the door at the back right: through to the 晤談室 next door (James 2026-12-04: the classroom
  // and the 晤談室 are separate rooms; teach first, then go over for the one-to-one sessions)
  box(5, 7, 0.3, W / 2 - 7, 0, D / 2 - 0.1, '#9c7b58', false);
  const toTalkSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('晤談室', '#7fa39a', '#ffffff', 192, 64).t }));
  toTalkSign.scale.set(3.6, 1.2, 1);
  toTalkSign.position.set(X + W / 2 - 7, 7.8, Z + D / 2 - 0.6);
  root.add(toTalkSign);

  // ---- 晤談室: its own small, quiet room (a set of its own, next to the classroom's) ----
  const TX = COUNSEL.x;
  const TZ = COUNSEL.z;
  const tbox = (w, h, d, x, y, z, color, solid = true) => box(w, h, d, x + TX - X, y, z + TZ - Z, color, solid);
  {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d8bb94' }));
    fl.position.set(TX, 0.001, TZ);
    fl.receiveShadow = true;
    root.add(fl);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(6.5, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c98f7a' }));
    rug.position.set(TX + 1, 0.006, TZ - 1);
    root.add(rug);
    const rug2 = new THREE.Mesh(new THREE.RingGeometry(5.6, 6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f1dcc8' }));
    rug2.position.set(TX + 1, 0.008, TZ - 1);
    root.add(rug2);
    const twall = new THREE.MeshLambertMaterial({ color: '#e7efe6' });
    const tw = [
      tbox(TW + 1, wallH, 1, 0, 0, -TD / 2 - 0.5, twall),
      tbox(TW + 1, wallH, 1, 0, 0, TD / 2 + 0.5, twall),
      tbox(1, wallH, TD, -TW / 2 - 0.5, 0, 0, twall),
      tbox(1, wallH, TD, TW / 2 + 0.5, 0, 0, twall),
    ];
    for (const w of tw) { const c = colliders.find((k) => k.mesh === w); if (c) c.occluder = true; }
    // a window with curtains on the north wall, a picture, a clock
    const win = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), new THREE.MeshBasicMaterial({ color: '#cfe8d8' }));
    win.position.set(TX + 3, 4.8, TZ - TD / 2 + 0.02);
    root.add(win);
    tbox(1.4, 5, 0.2, -1.2, 2.2, -TD / 2 + 0.15, '#e9c7a2', false);
    tbox(1.4, 5, 0.2, 7.2, 2.2, -TD / 2 + 0.15, '#e9c7a2', false);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ map: tex('🌿', '#f6efe1', '#6f9a55', 128, 96, 60).t }));
    pic.position.set(TX - TW / 2 + 0.02, 4.8, TZ - 2);
    pic.rotation.y = Math.PI / 2;
    root.add(pic);
    const clk = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ map: tex('🕰', '#fffaf0', '#5a4a3a', 96, 96, 60).t }));
    clk.position.set(TX - 6, 6.6, TZ - TD / 2 + 0.02);
    root.add(clk);
    // two armchairs angled a little toward each other, a low round table with tissues and tea
    tbox(3.4, 1.6, 3.4, -3.5, 0, -1, '#e0a458', false); // the cat's
    tbox(3.4, 2.6, 0.7, -3.5, 1.6, -2.4, '#d39448', false);
    tbox(3.4, 1.6, 3.4, 5.5, 0, -1, '#7fa39a'); // the student's
    tbox(0.7, 2.6, 3.4, 7.0, 1.6, -1, '#6f9389', false);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.2, 20), toon('#a37b55'));
    table.position.set(TX + 1, 1.3, TZ - 1);
    root.add(table);
    tbox(0.4, 1.2, 0.4, 1, 0, -1, '#8a6a4a', false);
    tbox(0.9, 0.5, 0.6, 0.4, 1.4, -1.3, '#f4f4f0', false); // tissues
    tbox(0.35, 0.45, 0.35, 1.6, 1.4, -0.6, '#f2d3b4', false); // tea
    tbox(0.35, 0.45, 0.35, 0.9, 1.4, -0.2, '#b9d6e6', false);
    // bookshelf (west), floor lamp, plants, a little sand tray on the side table, a sofa by the door
    tbox(1.4, 6, 6, -TW / 2 + 0.9, 0, 4, '#9c7b58');
    for (const y of [1.6, 3.2, 4.8]) for (let k = 0; k < 5; k++) tbox(0.9, 1.1, 0.4, -TW / 2 + 1.5, y, 2 + k * 1, ['#d77f6a', '#6f8fb5', '#e0c060', '#7fa39a', '#b88fc0'][k], false);
    tbox(0.3, 6, 0.3, -7, 0, -6, '#5a5045', false);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff1c9', side: THREE.DoubleSide }));
    shade.position.set(TX - 7, 6.4, TZ - 6);
    root.add(shade);
    for (const [x, z] of [[TW / 2 - 1.8, -TD / 2 + 1.8], [TW / 2 - 1.8, TD / 2 - 1.8]]) {
      tbox(1.3, 1.3, 1.3, x, 0, z, '#b48c62');
      const p = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), toon('#6f9a55'));
      p.position.set(TX + x, 2.5, TZ + z);
      root.add(p);
    }
    tbox(2.6, 1.6, 1.8, 10, 0, 6, '#c9b48f'); // side table
    tbox(2.0, 0.3, 1.3, 10, 1.6, 6, '#e8d6a8', false); // sand tray
    tbox(6, 1.5, 2.6, 3, 0, TD / 2 - 2, '#bfa3c9'); // sofa for whoever's waiting
    tbox(6, 2.2, 0.6, 3, 1.5, TD / 2 - 1, '#a98bb5', false);
    // doors on the south wall: back to the classroom, over to the office
    tbox(5, 7, 0.3, -TW / 2 + 5, 0, TD / 2 - 0.1, '#9c7b58', false);
    tbox(5, 7, 0.3, TW / 2 - 4, 0, TD / 2 - 0.1, '#9c7b58', false);
    for (const [label, x] of [['教室', -TW / 2 + 5], ['辦公室', TW / 2 - 4]]) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(label, '#3f7d55', '#ffffff', 160, 64).t }));
      sp.scale.set(3.2, 1.3, 1);
      sp.position.set(TX + x, 7.8, TZ + TD / 2 - 0.6);
      root.add(sp);
    }
  }
  // the student who's come to talk (hidden when nobody's waiting)
  const visitor = makePerson(mulberry(5), false);
  visitor.group.position.set(TX + 5.5, -0.3, TZ - 1);
  visitor.group.rotation.y = -Math.PI / 2 - 0.25;
  for (const l of visitor.legs) l.rotation.x = Math.PI / 2.2;
  visitor.group.visible = false;
  root.add(visitor.group);
  const visitorSp = { x: TX + 5.5, z: TZ - 1 };

  // ---- desks and students ----
  const seats = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = -16 + col * 10.5;
      const z = -6 + row * 7;
      box(4.2, 1.9, 2, x, 0, z, '#b9925f'); // desk
      box(2, 1.2, 1.6, x, 0, z + 2.3, '#6f6a64', false); // chair
      seats.push({ x, z, row, col });
    }
  }
  const students = [];
  for (const s of seats) {
    if (rand() < 0.2) continue; // a few empty seats
    const p = makePerson(rand, false);
    p.group.position.set(X + s.x, -1.1, Z + s.z + 2.2);
    p.group.rotation.y = Math.PI; // facing the board (-z)
    for (const l of p.legs) l.rotation.x = Math.PI / 2.2; // knees under the desk
    root.add(p.group);
    const st = { ...s, p, ev: null, t: 0, wx: X + s.x, wz: Z + s.z + 2.2, icon: null, bob: rand() * 6 };
    st.sp = { x: st.wx, z: st.wz }; // where their speech bubbles come from
    // the icon over a student's head while something's going on
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('', '#ffffff', '#2f3440', 128, 128, 70).t, depthTest: false }));
    icon.scale.set(1.8, 1.8, 1);
    icon.position.set(st.wx, 5.6, st.wz);
    icon.visible = false;
    icon.renderOrder = 6;
    root.add(icon);
    st.icon = icon;
    students.push(st);
  }
  const setIcon = (st, text, bg) => {
    const m = st.icon.material;
    m.map.dispose();
    m.map = tex(text, bg, '#2f3440', 128, 128, text.length > 2 ? 40 : 70).t;
    m.needsUpdate = true;
    st.icon.visible = true;
  };

  // ---- the day and the class ----
  function newDay() {
    const old = save.data.job || {};
    save.update({ job: {
      day: clock.day, done: 0, sessions: 0, stars: 0, talk: 0, paid: false, days: old.days || 0,
      // the next crisis: two or three days on from the last one
      // (a crisis day she was not at work for carries over to the next day she is: it used to be
      // pushed 2-3 days on every time, so a cat who finished her work in the morning and went home
      // almost never got a call, and 升職 now counts them. 2026-12-05)
      crisisDay: old.crisisDay ? Math.max(old.crisisDay, clock.day) : clock.day + 2 + Math.floor(rand() * 2),
      // when: 10-60 minutes after she gets to work that day (rolled on arrival, see update)
      crisisAt: null,
    } });
  }
  if (!save.data.job || save.data.job.day !== clock.day) newDay();
  const job = () => { if (save.data.job.day !== clock.day) newDay(); return save.data.job; };
  const working = () => clock.dayMin >= WORK_FROM && clock.dayMin < WORK_TO;
  let talking = false;
  let crisis = null; // { script, due }
  let cls = null; // the class in progress
  const hud = dom.hud;
  const inTalkRoom = (p) => Math.abs(p.x - TX) < TW / 2 + 3 && Math.abs(p.z - TZ) < TD / 2 + 3;
  const quiz = dom.quiz;
  const summary = dom.summary;

  // 自動模式 (James 2026-12-06): a switch on the class bar. While it's on, 小咪 runs (at running
  // speed, without tiring) to whichever student has something going on, the most urgent first, and
  // deals with it; the board too. A raised hand still opens the question card and the player picks
  // the answer: the cat waits there until they do. Pushing the stick takes over for as long as it's
  // held, then the auto mode carries on. Rewards are the same as playing by hand.
  let hudStats = null;
  let autoBtn = null;
  const autoOn = () => !!save.data.classAuto;
  function buildHud() {
    if (hudStats) return;
    hud.innerHTML = '<span class="ch-stats"></span><button class="ch-auto" type="button"></button>';
    hudStats = hud.querySelector('.ch-stats');
    autoBtn = hud.querySelector('.ch-auto');
    autoBtn.onclick = (e) => {
      e.stopPropagation();
      autoBtn.blur(); // Enter / Space are the action keys
      save.update({ classAuto: !autoOn() });
      auto.target = null;
      paintAuto();
      game.say(autoOn() ? '自動模式：我自己跑去處理，學生提問再請你選答案。' : '自動模式關掉，換你帶我走。');
    };
    paintAuto();
  }
  function paintAuto() {
    if (!autoBtn) return;
    autoBtn.textContent = autoOn() ? '🐾 自動：開' : '🐾 自動：關';
    autoBtn.classList.toggle('on', autoOn());
  }
  // the aisles between the desk columns (and along the walls); rows of desks sit at z = -6 + 7·row
  const AISLES = [-22, -10.75, -0.25, 10.25, 21.8].map((a) => X + a);
  const auto = { target: null, path: [], stuckT: 0, lastD: Infinity, tries: 0, skip: new Set() };
  // where to stand for a student: just behind their chair, in the gap between two desk rows
  const spotOf = (st) => ({ x: st.wx, z: st.wz + 1.4 });
  const BOARD_SPOT = { x: X + 3, z: Z - D / 2 + 3.7 }; // between the lectern and the board, to its right
  function planTo(from, to) {
    // the board: round the lectern on its right-hand side
    if (to === BOARD_SPOT) return [...planTo(from, { x: X + 5.5, z: Z - 9 }), { x: X + 5.5, z: to.z }, to];
    // same gap between rows (or the open front): straight there; otherwise along the nearest aisle
    const band = (z) => (z < Z - 7.5 ? -1 : Math.floor((z - Z + 5) / 7));
    if (band(from.z) === band(to.z)) return [to];
    let ax = AISLES[0];
    for (const a of AISLES) if (Math.abs(a - from.x) + Math.abs(a - to.x) < Math.abs(ax - from.x) + Math.abs(ax - to.x)) ax = a;
    return [{ x: ax, z: from.z }, { x: ax, z: to.z }, to];
  }
  function pickTarget(pos) {
    let best = null;
    let bestK = Infinity;
    for (const st of students) {
      if (!st.ev || st.t > 50 || auto.skip.has(st)) continue;
      const sp = spotOf(st);
      const eta = (Math.abs(sp.x - pos.x) + Math.abs(sp.z - pos.z)) / 17;
      const left = st.t - eta;
      // the most urgent one that can still be reached in time; any one if none can
      const k = left > 0.3 ? left : 100 + eta;
      if (k < bestK) { bestK = k; best = st; }
    }
    if (cls.boardOn && !auto.skip.has('board')) {
      const eta = (Math.abs(BOARD_SPOT.x - pos.x) + Math.abs(BOARD_SPOT.z - pos.z)) / 17;
      // the board doesn't run out, so it waits unless nothing else is going on
      if (!best || bestK > 60) return { board: true, spot: BOARD_SPOT, eta };
    }
    return best ? { st: best, spot: spotOf(best) } : null;
  }
  // called by main.js each frame while on foot: where to push the stick, or null to stand still
  function autoSteer(dt, pos) {
    if (!cls || !autoOn() || quiz.classList.contains('show')) return null;
    const t = auto.target;
    if (t && ((t.st && !t.st.ev) || (t.board && !cls.boardOn))) auto.target = null;
    if (!auto.target) {
      auto.target = pickTarget(pos);
      if (!auto.target) return null;
      auto.path = planTo(pos, auto.target.spot);
      auto.stuckT = 0;
      auto.lastD = Infinity;
      auto.tries = 0;
    }
    const tg = auto.target;
    // close enough: deal with it, as if the action button were pressed
    const reach = tg.board ? Math.hypot(pos.x - X, pos.z - (Z - D / 2 + 3)) < 4.2 : Math.hypot(pos.x - tg.st.wx, pos.z - tg.st.wz) < 2.9;
    if (reach) {
      auto.target = null;
      if (tg.board) boardItem.run();
      else if (tg.st.ev === 'hand') askQuestion(tg.st);
      else resolve(tg.st, true, EVENTS[tg.st.ev].pts);
      return null;
    }
    let wp = auto.path[0];
    while (wp && auto.path.length > 1 && Math.hypot(wp.x - pos.x, wp.z - pos.z) < 1.2) { auto.path.shift(); wp = auto.path[0]; auto.lastD = Infinity; }
    if (!wp) { auto.target = null; return null; }
    const dx = wp.x - pos.x;
    const dz = wp.z - pos.z;
    const d = Math.hypot(dx, dz) || 1;
    // not getting any closer (a desk in the way): plan again from here
    if (d < auto.lastD - 0.05) { auto.lastD = d; auto.stuckT = 0; } else if ((auto.stuckT += dt) > 0.8) {
      // still stuck after a few tries: leave that one to the player for a few seconds
      if (++auto.tries > 3) { const k = tg.board ? 'board' : tg.st; auto.skip.add(k); setTimeout(() => auto.skip.delete(k), 4000); auto.target = null; return null; }
      auto.path = planTo(pos, tg.spot);
      auto.stuckT = 0;
      auto.lastD = Infinity;
    }
    // ease off at the very end so she doesn't overshoot
    const m = auto.path.length === 1 && d < 2 ? Math.max(0.35, d / 2) : 1;
    return { x: (dx / d) * m, y: (-dz / d) * m, run: true, tireless: true };
  }

  function startClass() {
    buildHud();
    paintAuto();
    auto.target = null;
    const n = job().done;
    cls = { t: 0, score: 0, handled: 0, missed: 0, combo: 0, best: 0, spawn: 1.5, boardDue: 12 + rand() * 8, boardOn: false, lines: [COURSE[clock.day % COURSE.length]], n };
    drawBoard(cls.lines);
    hud.classList.add('show');
    game.say('上課囉。今天也慢慢來。');
    for (const st of students.slice(0, 6)) bubbles.show(st.sp, '到！', 6.5, 1.2);
  }
  function endClass() {
    const c = cls;
    cls = null;
    for (const st of students) { st.ev = null; st.icon.visible = false; }
    hud.classList.remove('show');
    const stars = c.score >= 110 ? 3 : c.score >= 55 ? 2 : 1;
    const j = job();
    save.update({ job: { ...j, done: j.done + 1, stars: j.stars + stars } });
    career?.add('stars', stars); // 升職 (career.js)
    needs.bump('energy', -10);
    if (stars === 3) needs.bump('fun', 8);
    const pay = payday();
    summary.innerHTML = `<h3>${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}　下課！</h3>
      <p>處理了 ${c.handled} 件事，漏掉 ${c.missed} 件，最高連擊 ${c.best}，得分 ${c.score}</p>${pay}
      <p class="muted">${pay ? '今天的工作完成了，辛苦了。' : '接下來從後門去隔壁的晤談室，有學生預約了。'}</p><button class="chip buy" id="sum-ok">好</button>`;
    summary.classList.add('show');
    summary.querySelector('#sum-ok').onclick = () => summary.classList.remove('show');
    game.say(stars === 3 ? '學生都好認真。今天很順。' : stars === 2 ? '還可以。下次更好。' : '好累……學生比貓還難管。');
  }
  // everything for the day done (class + sessions): the day's pay
  function payday() {
    const j = job();
    if (j.paid || j.done < CLASSES_PER_DAY || j.sessions < SESSIONS_PER_DAY) return '';
    const bonus = j.stars * 5 + j.talk;
    // the day wage goes by rank (升職, career.js, James 2026-12-05)
    const wage = career ? career.wage() : DAY_WAGE;
    const total = wage + bonus;
    save.addFish(total);
    save.update({ job: { ...j, paid: true, days: (j.days || 0) + 1 } });
    onEvent('paid');
    // one quiet line on the card that is shown anyway: a promotion waiting, or what is still short
    const short = career?.missing();
    // (the office empties at 18:15: after about 18:00 it is tomorrow's errand)
    const step = !career ? '' : career.waiting() ? `<p class="muted">${clock.dayMin >= 18 * 60 ? '主任說明天上班時間到辦公室找他，好像是好消息。' : '主任請你到辦公室找他，好像是好消息。'}</p>` : short ? `<p class="muted">離「${career.next().title}」還差：${short}</p>` : '';
    return `${career ? `<p class="muted">${career.title()}</p>` : ''}<p class="pay">今日薪資 <b>${wage}</b> ＋ 獎金 <b>${bonus}</b> ＝ <b>${total}</b> 條小魚乾</p>${step}`;
  }
  function showSummary(html) {
    summary.innerHTML = `${html}<button class="chip buy" id="sum-ok">好</button>`;
    summary.classList.add('show');
    summary.querySelector('#sum-ok').onclick = () => summary.classList.remove('show');
  }
  // who's waiting in the 晤談室 right now
  const sessionDue = () => !crisis && job().done >= CLASSES_PER_DAY && job().sessions < SESSIONS_PER_DAY && working();
  function startTalk() {
    talking = true;
    bubbles.show(visitorSp, crisis ? '……' : '老師好……', 5, 1.5);
    if (crisis) {
      const c = crisis;
      runTalk(quiz, c.script, (score, max) => {
        talking = false;
        crisis = null;
        visitor.group.visible = false;
        const good = score >= max * 0.75;
        const ok = score >= max * 0.4;
        // handled well: 10–30 條, random (James 2026-12-04); handled so-so: a little
        const reward = good ? 10 + Math.floor(Math.random() * 21) : ok ? 4 + Math.floor(Math.random() * 5) : 0;
        if (reward) save.addFish(reward);
        needs.bump('energy', -12);
        if (good) needs.love?.(2);
        onTalk?.(c.script, good ? 'good' : ok ? 'ok' : 'poor', true);
        if (good || ok) career?.add('crisis');
        const j = job();
        save.update({ job: { ...j, crisisDay: clock.day + 2 + Math.floor(rand() * 2) } });
        showSummary(`<h3>突發事件：${c.script.topic}</h3>
          <p>${good ? '你穩穩地接住了這位學生，心理師也到了。之後會持續追蹤關懷。' : ok ? '學生安全了，心理師接手後續。有幾句話可以說得更好。' : '校安和心理師趕到接手，學生安全了。下次記得：先陪伴、直接問、不保密、找人一起幫忙。'}</p>
          ${reward ? `<p class="pay">危機處理加給 <b>${reward}</b> 條小魚乾</p>` : ''}<p class="muted">${c.script.note}</p>`);
        game.say(good ? '……呼。還好有趕到。' : '心跳好快。學生沒事就好。');
        onEvent('crisis');
      });
      return;
    }
    const j = job();
    const script = pickFrom(SESSIONS, clock.day * SESSIONS_PER_DAY + j.sessions, 11);
    runTalk(quiz, script, (score, max) => {
      talking = false;
      visitor.group.visible = false;
      const pts = score >= max * 0.8 ? 10 : score >= max * 0.5 ? 5 : 1;
      const jj = job();
      save.update({ job: { ...jj, sessions: jj.sessions + 1, talk: jj.talk + pts } });
      if (pts >= 10) career?.add('good');
      needs.bump('energy', -5);
      onTalk?.(script, pts >= 10 ? 'good' : pts >= 5 ? 'ok' : 'poor', false);
      const pay = payday();
      showSummary(`<h3>晤談結束：${script.topic}</h3><p>${pts >= 10 ? '學生帶著一點力氣離開了，約了下週再談。' : pts >= 5 ? '學生說好一點了。' : '學生好像沒被接住……下次先聽完再說。'}</p><p class="muted">晤談表現 +${pts}</p>${pay}${pay ? '' : `<p class="muted">還有 ${SESSIONS_PER_DAY - job().sessions} 位學生預約。</p>`}`);
    });
  }

  function spawnEvent() {
    const free = students.filter((s) => !s.ev);
    if (!free.length) return;
    const st = free[Math.floor(rand() * free.length)];
    const r = rand();
    const kind = r < 0.3 ? 'sleep' : r < 0.55 ? 'phone' : r < 0.75 ? 'chat' : 'hand';
    st.ev = kind;
    // a hand up waits 15 s (James 2026-12-04: +50%, a cat doesn't walk that fast)
    st.t = kind === 'hand' ? 15 : 8.5;
    st.t0 = st.t;
    setIcon(st, EVENTS[kind].icon, kind === 'hand' ? '#ffe9a8' : '#ffffff');
    if (kind === 'hand') bubbles.show(st.sp, '老師！我有問題！', 6.5, 1.6);
  }
  function resolve(st, good, pts) {
    if (good) {
      // quick hands keep a combo going: each one in a row is worth a little more
      cls.combo++;
      cls.best = Math.max(cls.best, cls.combo);
      const fast = st.t > st.t0 * 0.55 && st.t < 50 ? 3 : 0;
      const gain = pts + fast + Math.min(10, (cls.combo - 1) * 2);
      cls.score += gain;
      cls.handled++;
      bubbles.show(st.sp, `${EVENTS[st.ev].line[Math.floor(rand() * 2)]}（+${gain}${cls.combo > 1 ? `・連擊 ${cls.combo}` : ''}）`, 6.5, 1.4);
    } else {
      cls.missed++;
      cls.combo = 0;
      cls.score = Math.max(0, cls.score - 5);
      bubbles.show(st.sp, st.ev === 'hand' ? '……算了，不問了。' : '（-5）', 6.5, 1.2);
    }
    st.ev = null;
    st.icon.visible = false;
  }
  function askQuestion(st) {
    const [q, opts, right] = QUESTIONS[Math.floor(rand() * QUESTIONS.length)];
    const order = [0, 1, 2].sort(() => rand() - 0.5);
    quiz.innerHTML = `<p class="q">「${q}」</p>${order.map((i) => `<button class="chip" data-i="${i}">${opts[i]}</button>`).join('')}`;
    quiz.classList.add('show');
    st.t = 99; // the clock stops while you answer
    quiz.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        quiz.classList.remove('show');
        if (!cls) return;
        const ok = Number(b.dataset.i) === right;
        resolve(st, true, ok ? EVENTS.hand.pts : 5);
        if (!ok) game.say('嗯……好像講錯了。');
      };
    });
  }

  // ---- interactions ----
  const items = [];
  items.push({
    name: 'lectern', x: X, z: Z - D / 2 + 8.5, y: 0, r: 3.5,
    get label() {
      if (cls) return '上課中…';
      if (job().done >= CLASSES_PER_DAY) return job().paid ? '今天的工作完成了' : '課上完了，從後門去晤談室';
      if (!working()) return '上班時間是 08:00～18:00';
      return `開始${COURSE[clock.day % COURSE.length]}`;
    },
    enabled: () => !cls && !talking,
    run: () => {
      if (job().done >= CLASSES_PER_DAY) { game.say(job().paid ? '今天的工作都做完了，明天見。' : '隔壁晤談室有學生在等，從後門過去。'); return; }
      if (!working()) { game.say('現在不是上班時間。'); return; }
      startClass();
    },
  });
  const boardItem = {
    name: 'board', x: X, z: Z - D / 2 + 3, y: 0, r: 4.5, label: '寫黑板重點',
    enabled: () => !!cls && cls.boardOn,
    run: () => {
      cls.boardOn = false;
      cls.combo++;
      cls.best = Math.max(cls.best, cls.combo);
      cls.score += 12 + Math.min(10, (cls.combo - 1) * 2);
      cls.handled++;
      const notes = ['重點一：睡飽很重要', '重點二：慢慢來比較快', '重點三：肚子餓就去吃'];
      cls.lines.push(notes[(cls.lines.length - 1) % notes.length]);
      drawBoard(cls.lines.slice(-3));
      player.setMood('smile', 1.5);
      game.say('寫好了。粉筆灰好嗆。');
    },
  };
  items.push(boardItem);
  for (const st of students) {
    items.push({
      name: 'student', y: 0, r: 3.2,
      get x() { return st.wx; },
      get z() { return st.wz; },
      get label() { return st.ev ? EVENTS[st.ev].label : ''; },
      enabled: () => !!cls && !!st.ev,
      run: () => {
        if (!cls || !st.ev) return;
        if (st.ev === 'hand') return askQuestion(st);
        resolve(st, true, EVENTS[st.ev].pts);
      },
    });
  }
  items.push({
    name: 'counsel', x: TX - 3.5, z: TZ + 1.2, y: 0, r: 4.5,
    get label() { return crisis ? `緊急晤談（${crisis.script.topic}）` : '開始晤談'; },
    enabled: () => !cls && !talking && (!!crisis || sessionDue()),
    run: () => startTalk(),
  });
  items.push({ name: 'classExit', x: X - W / 2 + 7, z: Z + D / 2 - 3, y: 0, r: 3.5, label: '回辦公室', enabled: () => !cls, run: () => game.travel('officeIn', '回辦公室。') });
  items.push({
    name: 'toCounsel', x: X + W / 2 - 7, z: Z + D / 2 - 3, y: 0, r: 3.5,
    get label() { return crisis ? '快去晤談室！' : sessionDue() ? '去晤談室（有學生在等）' : '去晤談室'; },
    enabled: () => !cls,
    run: () => game.travel('counselIn', crisis ? '趕快過去。' : sessionDue() ? '去晤談室，學生已經在等了。' : '去晤談室看看。'),
  });
  items.push({ name: 'counselToClass', x: TX - TW / 2 + 5, z: TZ + TD / 2 - 3, y: 0, r: 3.2, label: '回教室', enabled: () => !talking, run: () => game.travel('classFromCounsel', '回教室。') });
  items.push({ name: 'counselToOffice', x: TX + TW / 2 - 4, z: TZ + TD / 2 - 3, y: 0, r: 3.2, label: '回辦公室', enabled: () => !talking, run: () => game.travel('officeFromCounsel', '回辦公室。') });

  function update(dt, t) {
    // the 晤談室: someone waiting?
    visitor.group.visible = talking || !!crisis || sessionDue();
    // a crisis today, at its time, if the cat's at work (on campus or in here)
    const j = job();
    if (!crisis && !talking && clock.day >= j.crisisDay && working() && atWork() && j.crisisAt == null) save.update({ job: { ...j, crisisAt: clock.dayMin + 10 + Math.floor(rand() * 50) } });
    else if (!crisis && !talking && clock.day >= j.crisisDay && clock.dayMin >= j.crisisAt && working() && atWork()) {
      const script = pickFrom(CRISES, j.days + clock.day, 23);
      crisis = { script, due: clock.total + 60 };
      phone.ring('safety', script.call, () => {
        // already in the building and not mid-class: straight over to the 晤談室
        const p = player.pos;
        if (!cls && !talking && p.x > CLASS.x - 250 && p.x < COUNSEL.x + 40 && !inTalkRoom(p)) game.travel('counselIn', '馬上趕去晤談室！');
        else game.say('馬上去晤談室！');
      });
    }
    if (crisis && !talking && clock.total > crisis.due) {
      // too late: colleagues took over; the student is safe
      const c = crisis;
      crisis = null;
      save.update({ job: { ...job(), crisisDay: clock.day + 2 + Math.floor(rand() * 2) } });
      phone.receive('safety', `校安中心：${c.script.topic}的同學已由心理師接手，人很安全。之後請老師一起追蹤關懷。`);
    }
    // students fidget
    for (const st of students) {
      const b = st.ev === 'sleep' ? -0.35 : st.ev === 'phone' ? -0.2 : 0;
      st.p.group.rotation.x += (b - st.p.group.rotation.x) * Math.min(1, dt * 4);
      st.p.group.position.y = -1.1 + (st.ev === 'chat' ? Math.abs(Math.sin(t * 6 + st.bob)) * 0.15 : 0);
      if (st.ev === 'hand') st.icon.position.y = 5.6 + Math.sin(t * 5) * 0.15;
    }
    if (!cls) return;
    cls.t += dt;
    const left = Math.max(0, CLASS_LEN - cls.t);
    hudStats.innerHTML = `<b>${COURSE[clock.day % COURSE.length].replace('班級輔導：', '')}</b><span>⏱ ${Math.ceil(left)}</span><span>⭐ ${cls.score}</span>${cls.combo > 1 ? `<span class="combo">連擊 ${cls.combo}</span>` : ''}`;
    cls.spawn -= dt;
    if (cls.spawn <= 0 && cls.t < CLASS_LEN - 5) {
      spawnEvent();
      // it gets busier as the class goes on
      cls.spawn = Math.max(1.4, 2.8 - cls.t / 25) + rand() * 1.2;
    }
    if (!cls.boardOn && cls.t > cls.boardDue && cls.t < CLASS_LEN - 6) {
      cls.boardOn = true;
      cls.boardDue = cls.t + 14 + rand() * 6;
      game.say('該寫黑板了。');
    }
    for (const st of students) {
      if (!st.ev || st.t > 50) continue;
      st.t -= dt;
      if (st.t <= 0) resolve(st, false, 0);
    }
    if (cls.t >= CLASS_LEN) {
      quiz.classList.remove('show');
      endClass();
    }
  }

  return {
    update, colliders, items,
    // the classroom or the 晤談室
    inside: (p) => (Math.abs(p.x - X) < W && Math.abs(p.z - Z) < D) || inTalkRoom(p),
    inTalkRoom,
    entrance: { pos: new THREE.Vector3(X - W / 2 + 7, 0, Z + D / 2 - 4), heading: Math.PI },
    backDoor: { pos: new THREE.Vector3(X + W / 2 - 7, 0, Z + D / 2 - 4), heading: Math.PI },
    talkEntrance: { pos: new THREE.Vector3(TX - TW / 2 + 5, 0, TZ + TD / 2 - 4), heading: Math.PI },
    get busy() { return !!cls; },
    autoSteer,
    get autoActive() { return !!cls && autoOn(); },
    // the camera during a class (James 2026-12-05): pulled back and up behind the back row so the
    // whole class, the lectern and the board are on screen at once, whatever the screen's shape
    overview(aspect, fovDeg, out) {
      const pitch = 0.98; // about 56° down
      const halfW = 21; // the desks and the students, side to side
      const near = -17; // the lectern / board end
      const far = 19; // behind the back row
      const tanV = Math.tan((fovDeg * Math.PI) / 360);
      const tanH = tanV * aspect;
      const depth = far - near;
      // distance so the width fits across, and the depth (foreshortened) fits up and down; a bit of
      // room for the bars at the top and the buttons at the bottom
      const d = Math.max((halfW / tanH) * 1.18, (((depth * Math.sin(pitch)) / 2) / tanV) * 1.6);
      const cz = Z + (near + far) / 2 + 1.5;
      out.look.set(X, 0, cz);
      out.pos.set(X, Math.sin(pitch) * d, cz + Math.cos(pitch) * d);
      return out;
    },
    get today() { return job(); },
    get crisis() { return crisis; },
    // testing: a crisis now
    debugCrisis: () => { const j = job(); save.update({ job: { ...j, crisisDay: clock.day, crisisAt: 0 } }); },
  };
}
