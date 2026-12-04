import * as THREE from 'three';
import { toon } from '../parts.js';
import { makePerson } from './npc.js';
import { mulberry } from './city.js';

// 林慢慢's job (James 2026-12-04): a contract lecturer at 東吳大學, paid by the day.
// Walk into 第二教研大樓 and you're in the classroom (a set of its own, like the flat and the
// mall). At the lectern, start the day's class. A class is a short, busy round (45 s) in the
// spirit of the busy-room mini games (Overcooked, Diner Dash, WarioWare): students doze off,
// sneak a look at their phones, chat, put a hand up with a question, and every so often the
// board needs writing on. Walk over and deal with each before its timer runs out. Each class
// gets 1–3 stars. Two classes make a working day; at the end of it the day's pay comes in:
// a fixed daily wage plus a bonus for the stars. One working day per real day (it's a day rate).

export const CLASS = new THREE.Vector3(-16000, 0, 0);
const W = 52; // x
const D = 40; // z
export const DAY_WAGE = 40;
const CLASS_LEN = 45; // short and busy (James 2026-12-04: 80 s felt long)
const CLASSES_PER_DAY = 2;
const COURSE = ['通識：貓咪行為學', '通識：慢活的藝術'];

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
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export function createClassroom(scene, { save, bubbles, game, player, needs, dom }) {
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
  const exitSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('出口', '#3f7d55', '#ffffff', 160, 64).t }));
  exitSign.scale.set(3.2, 1.3, 1);
  exitSign.position.set(X - W / 2 + 7, 7.8, Z + D / 2 - 0.6);
  root.add(exitSign);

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
  if (!save.data.job || save.data.job.day !== today()) save.update({ job: { day: today(), done: 0, stars: 0, paid: false, days: save.data.job?.days || 0 } });
  const job = () => save.data.job;
  let cls = null; // the class in progress
  const hud = dom.hud;
  const quiz = dom.quiz;
  const summary = dom.summary;

  function startClass() {
    const n = job().done;
    cls = { t: 0, score: 0, handled: 0, missed: 0, combo: 0, best: 0, spawn: 1.5, boardDue: 12 + rand() * 8, boardOn: false, lines: [COURSE[n % COURSE.length]], n };
    drawBoard(cls.lines);
    hud.classList.add('show');
    game.say(n === 0 ? '上課囉。今天也慢慢來。' : '第二節，再撐一下。');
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
    needs.bump('energy', -10);
    if (stars === 3) needs.bump('fun', 8);
    const last = job().done >= CLASSES_PER_DAY;
    let pay = '';
    if (last && !job().paid) {
      const bonus = job().stars * 5;
      const total = DAY_WAGE + bonus;
      save.addFish(total);
      save.update({ job: { ...job(), paid: true, days: (job().days || 0) + 1 } });
      pay = `<p class="pay">今日薪資 <b>${DAY_WAGE}</b> ＋ 獎金 <b>${bonus}</b> ＝ <b>${total}</b> 條小魚乾</p>`;
    }
    summary.innerHTML = `<h3>${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}　下課！</h3>
      <p>處理了 ${c.handled} 件事，漏掉 ${c.missed} 件，最高連擊 ${c.best}，得分 ${c.score}</p>${pay}
      <p class="muted">${last ? '今天的課上完了，明天見。' : '休息一下，再到講台開始下一節。'}</p><button class="chip buy" id="sum-ok">好</button>`;
    summary.classList.add('show');
    summary.querySelector('#sum-ok').onclick = () => summary.classList.remove('show');
    game.say(stars === 3 ? '學生都好認真。今天很順。' : stars === 2 ? '還可以。下次更好。' : '好累……學生比貓還難管。');
  }
  function spawnEvent() {
    const free = students.filter((s) => !s.ev);
    if (!free.length) return;
    const st = free[Math.floor(rand() * free.length)];
    const r = rand();
    const kind = r < 0.3 ? 'sleep' : r < 0.55 ? 'phone' : r < 0.75 ? 'chat' : 'hand';
    st.ev = kind;
    st.t = kind === 'hand' ? 10 : 8.5;
    setIcon(st, EVENTS[kind].icon, kind === 'hand' ? '#ffe9a8' : '#ffffff');
    if (kind === 'hand') bubbles.show(st.sp, '老師！我有問題！', 6.5, 1.6);
  }
  function resolve(st, good, pts) {
    if (good) {
      // quick hands keep a combo going: each one in a row is worth a little more
      cls.combo++;
      cls.best = Math.max(cls.best, cls.combo);
      const fast = st.t > 5 ? 3 : 0;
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
      if (job().done >= CLASSES_PER_DAY) return '今天的課上完了';
      return `開始上課（第 ${job().done + 1} 節，共 ${CLASSES_PER_DAY} 節）`;
    },
    enabled: () => !cls,
    run: () => {
      if (job().done >= CLASSES_PER_DAY) { game.say('今天的課都上完了，薪水也領了。明天再來。'); return; }
      startClass();
    },
  });
  items.push({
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
  });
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
  items.push({ name: 'classExit', x: X - W / 2 + 7, z: Z + D / 2 - 3, y: 0, r: 3.5, label: '離開教室', enabled: () => !cls, run: () => game.travel('classOut', '下課了，出去走走。') });

  function update(dt, t) {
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
    hud.innerHTML = `<b>第 ${cls.n + 1} 節</b><span>⏱ ${Math.ceil(left)}</span><span>⭐ ${cls.score}</span>${cls.combo > 1 ? `<span class="combo">連擊 ${cls.combo}</span>` : ''}`;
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
    inside: (p) => Math.abs(p.x - X) < W && Math.abs(p.z - Z) < D,
    entrance: { pos: new THREE.Vector3(X - W / 2 + 7, 0, Z + D / 2 - 4), heading: Math.PI },
    get busy() { return !!cls; },
    get today() { return job(); },
  };
}
