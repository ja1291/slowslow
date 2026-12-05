// Side-job mini-games (James 2026-12-04, picked from a list): each runs inside the side-job card
// for the shift's one real minute and returns a score from 0 to 1, which sets the pay inside the
// job's range (0 → the bottom of the range, 1 → the top). Plain DOM buttons, big enough for a
// thumb, nothing that needs a keyboard.
//
//   drinks   飲料店：照單選茶底、加料，再按節奏搖杯（綠色區間按「搖」），出杯拿小費
//   bakery   麵包店：麵包一個個出爐，點對應名字的架子放上去；放對一個 1 條，10% 爆擊 ×2、3% 爆擊 ×5
//   homework 家教・改作業：一張五題，點出算錯的題目圈起來，改好換下一張
//   hints    家教・出題配對：學生卡住了，選一個讓他自己想通的提示（直接給答案只算一點點）

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const pop = (el) => el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
const shake = (el) => el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 240 });

export const MINIGAMES = { drinks, bakery, homework, hints };

// ---- 飲料店 ----------------------------------------------------------------------
function drinks(root, say) {
  const BASES = ['紅茶', '綠茶', '奶茶'];
  const TOPS = [['珍珠', '⚫'], ['椰果', '⬜'], ['布丁', '🟨'], ['仙草', '🟫'], ['芋圓', '🟪']];
  let total = 0;
  let served = 0;
  let order;
  let cup;
  let phase;
  let hits;
  let presses;
  let raf = 0;
  const t0 = performance.now();
  root.innerHTML = '';
  const ticket = h('div', 'mg-ticket');
  const cupEl = h('div', 'mg-cup');
  const tray = h('div', 'mg-btns');
  root.append(ticket, cupEl, tray);
  function next() {
    order = { base: pick(BASES), tops: shuffle(TOPS.map((t) => t[0])).slice(0, 1 + Math.floor(Math.random() * 2)).sort() };
    cup = { base: null, tops: [] };
    phase = 'make';
    ticket.textContent = `🧾 ${order.base}＋${order.tops.join('＋')}`;
    pop(ticket);
    drawCup();
    drawMake();
  }
  function drawCup() {
    cupEl.innerHTML = '';
    cupEl.append(h('span', 'mg-cup-in', `🥤 ${cup.base || '（空杯）'}${cup.tops.length ? `＋${cup.tops.join('＋')}` : ''}`));
  }
  function drawMake() {
    tray.innerHTML = '';
    for (const b of BASES) {
      const btn = h('button', `chip mg-b ${cup.base === b ? 'on' : ''}`, b);
      btn.onclick = () => { cup.base = b; drawCup(); drawMake(); };
      tray.appendChild(btn);
    }
    for (const [t, ic] of TOPS) {
      const btn = h('button', `chip mg-b ${cup.tops.includes(t) ? 'on' : ''}`, `${ic} ${t}`);
      btn.onclick = () => { cup.tops = cup.tops.includes(t) ? cup.tops.filter((x) => x !== t) : [...cup.tops, t].sort(); drawCup(); drawMake(); };
      tray.appendChild(btn);
    }
    const go = h('button', 'chip buy mg-wide', '封膜，去搖 ▶');
    go.disabled = !cup.base;
    go.onclick = startShake;
    tray.appendChild(go);
  }
  function startShake() {
    phase = 'shake';
    hits = 0;
    presses = 0;
    tray.innerHTML = '';
    const bar = h('div', 'mg-rhythm');
    const zone = h('i', 'mg-zone');
    const mark = h('b', 'mg-mark');
    bar.append(zone, mark);
    const info = h('p', 'mg-note', '指針走到綠色時按「搖！」（3 下）');
    const btn = h('button', 'chip buy mg-wide mg-shake', '搖！');
    tray.append(bar, info, btn);
    const s0 = performance.now();
    let pos = 0;
    const run = () => {
      pos = (Math.sin((performance.now() - s0) / 1000 * 3.2) + 1) / 2; // swings back and forth
      mark.style.left = `${(pos * 100).toFixed(1)}%`;
      raf = requestAnimationFrame(run);
    };
    run();
    btn.onclick = () => {
      presses++;
      const ok = pos > 0.38 && pos < 0.62;
      if (ok) hits++;
      info.textContent = ok ? `咚！好節奏（${presses}/3）` : `歪了一點（${presses}/3）`;
      (ok ? pop : shake)(cupEl);
      if (presses >= 3) { cancelAnimationFrame(raf); serve(); }
    };
  }
  function serve() {
    const q = ((cup.base === order.base ? 1 : 0) + (cup.tops.join() === order.tops.join() ? 1 : 0) + hits / 3) / 3;
    total += q;
    served++;
    say(q > 0.9 ? '客人：「完美！」小費 +' : q > 0.5 ? '客人：「謝謝～」' : '客人：「嗯……好像不太對。」');
    setTimeout(next, 450);
  }
  next();
  return { score: () => clamp01(total / 5), stop: () => cancelAnimationFrame(raf), get detail() { return `做了 ${served} 杯`; }, t0 };
}

// ---- 麵包店 ----------------------------------------------------------------------
// James 2026-12-05 「一分鐘內 按幾個就拿到幾個小魚 …爆擊*2 的機率10% *5的機率3%」, then 「麵包店都改成類似
// 配對式的工作方式」: bread comes out of the oven one at a time and goes on the shelf with its name (the
// shelves move every 6). Every bread put on the right shelf is 1 條, and each one on its own can come
// out ×2 (10%) or ×5 (3%). The wrong shelf earns nothing.
export const BAKERY_CRIT = [[0.03, 5], [0.10, 2]];
function bakery(root, say) {
  const BREAD = [['🥐', '可頌'], ['🍞', '吐司'], ['🥖', '法國麵包'], ['🥯', '貝果'], ['🧁', '杯子蛋糕'], ['🍩', '甜甜圈']];
  let good = 0;
  let bad = 0;
  let fish = 0;
  let crits = 0;
  let on = true;
  let item;
  root.innerHTML = '';
  const count = h('p', 'mg-bake-count', '0 條');
  const show = h('div', 'mg-bread');
  const fx = h('div', 'mg-bake-fx');
  const shelves = h('div', 'mg-shelves');
  root.append(h('p', 'mg-note', '把麵包放到對的架子：放對一個 1 條，有機會爆擊 ×2、×5！'), count, show, fx, shelves);
  let order = shuffle(BREAD);
  function drawShelves() {
    shelves.innerHTML = '';
    for (const [, name] of order) {
      const b = h('button', 'chip mg-shelf', name);
      b.onclick = () => put(name, b);
      shelves.appendChild(b);
    }
  }
  function next() {
    let n;
    do n = pick(BREAD); while (item && n[0] === item[0] && Math.random() < 0.7);
    item = n;
    show.textContent = item[0];
    show.animate([{ transform: 'translateY(-14px) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
  }
  function float(text, cls) {
    const f = h('span', cls, text);
    f.style.left = `${30 + Math.random() * 40}%`;
    fx.appendChild(f);
    f.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-46px)', opacity: 0 }], { duration: 700, easing: 'ease-out' }).onfinish = () => f.remove();
  }
  function put(name, btn) {
    if (!on) return;
    if (name === item[1]) {
      good++;
      let r = Math.random();
      let mult = 1;
      for (const [p, m] of BAKERY_CRIT) { if (r < p) { mult = m; break; } r -= p; }
      fish += mult;
      if (mult > 1) crits++;
      if (mult === 5) say('老闆：「這爐烤得太完美了！」');
      count.textContent = `${fish} 條`;
      float(mult > 1 ? `+${mult}！×${mult}` : '+1', mult === 5 ? 'big' : mult === 2 ? 'mid' : '');
      pop(btn);
      if (good % 6 === 0) { order = shuffle(BREAD); drawShelves(); if (mult < 5) say('老闆：「架子換一下位置喔！」'); }
    } else {
      bad++;
      shake(btn);
      say(`那是${item[1]}，不是${name}。`);
    }
    next();
  }
  drawShelves();
  next();
  return {
    score: () => clamp01((good - bad) / 30),
    fish: () => fish, // pay is what was shelved, not a place in the range
    stop() { on = false; },
    get detail() { return `擺對 ${good} 個${bad ? `、放錯 ${bad} 個` : ''}${crits ? `、爆擊 ${crits} 次` : ''}`; },
  };
}

// ---- 家教・改作業 -------------------------------------------------------------------
function homework(root, say) {
  let pts = 0;
  let caught = 0;
  let pages = 0;
  root.innerHTML = '';
  const sheet = h('ol', 'mg-sheet');
  const btn = h('button', 'chip buy mg-wide', '改好了，下一張 ▶');
  root.append(h('p', 'mg-note', '點算錯的題目把它圈起來'), sheet, btn);
  let lines = [];
  function line() {
    const op = pick(['+', '−', '×']);
    let a = 2 + Math.floor(Math.random() * (op === '×' ? 11 : 60));
    let b = 2 + Math.floor(Math.random() * (op === '×' ? 9 : 40));
    if (op === '−' && b > a) [a, b] = [b, a];
    const right = op === '+' ? a + b : op === '−' ? a - b : a * b;
    return { a, b, op, right, shown: right, wrong: false, circled: false };
  }
  function page() {
    pages++;
    lines = Array.from({ length: 5 }, line);
    const nWrong = 1 + Math.floor(Math.random() * 3);
    for (const l of shuffle(lines).slice(0, nWrong)) {
      l.wrong = true;
      l.shown = l.right + pick([-10, -2, -1, 1, 2, 10]);
      if (l.shown < 0) l.shown = l.right + 1;
    }
    draw();
  }
  function draw() {
    sheet.innerHTML = '';
    for (const l of lines) {
      const li = h('li', `mg-line ${l.circled ? 'circled' : ''}`, `${l.a} ${l.op} ${l.b} = ${l.shown}`);
      li.onclick = () => { l.circled = !l.circled; draw(); };
      sheet.appendChild(li);
    }
  }
  btn.onclick = () => {
    let p = 0;
    let miss = 0;
    for (const l of lines) {
      if (l.circled && l.wrong) { p++; caught++; } else if (l.circled && !l.wrong) p--; else if (l.wrong) miss++;
    }
    pts += p;
    say(miss ? `還有 ${miss} 題錯的沒抓到。` : p > 0 ? '全部抓到，學生說：「原來我錯在這！」' : '這張全對嗎？再看仔細一點。');
    page();
  };
  page();
  return { score: () => clamp01(pts / 9), stop() {}, get detail() { return `改了 ${pages - 1} 張、抓到 ${caught} 個錯`; } };
}

// ---- 家教・出題配對 -----------------------------------------------------------------
const HINTS = [
  ['x + 3 = 7，x 是多少？', '兩邊同時減 3，會變成什麼？', 'x = 4，抄下來。', '先把課本收起來休息吧。'],
  ['三角形三個角加起來是多少？', '把三個角撕下來拼在一起，會變成什麼形狀？', '180 度，背起來。', '三角形的英文是 triangle。'],
  ['負負為什麼得正？', '別人欠你的錢被取消了，你是變多還是變少？', '規定就是這樣。', '我們先寫英文作業好了。'],
  ['長方形面積怎麼算？', '數數看一排有幾格、總共有幾排？', '長乘寬。', '長方形跟正方形很像喔。'],
  ['怎麼快速看出是不是 3 的倍數？', '把每一位數字加起來，看看有什麼規律？', '各位數和是 3 的倍數就是。', '3 是我的幸運數字。'],
  ['圓周長跟直徑有什麼關係？', '拿繩子繞杯子一圈，再跟直徑比比看大概幾倍？', '周長 = 直徑 × π。', '圓圓的很可愛。'],
  ['為什麼 0 不能當除數？', '12 顆糖分給 0 個人，每個人幾顆？說得通嗎？', '數學規定不行。', '0 長得像甜甜圈。'],
  ['速度、時間、距離怎麼換算？', '一小時走 4 公里，走 3 小時會走多遠？你是怎麼算的？', '距離 = 速度 × 時間。', '走路比騎車健康。'],
  ['2/4 跟 1/2 為什麼一樣大？', '披薩切 4 塊拿 2 塊，跟切 2 塊拿 1 塊，吃到的一樣多嗎？', '因為它們相等。', '我比較喜歡吃披薩。'],
  ['平行線的同位角為什麼相等？', '把一條線沿著另一條平移過去，角度會變嗎？', '課本說相等。', '平行線永遠不會相遇，好浪漫。'],
  ['一元一次方程式要怎麼開始解？', '想想看要讓 x 自己一邊，要先把什麼移走？', '移項變號就好。', '先吃個點心再說。'],
  ['百分之二十打折是打幾折？', '原本 100 元，便宜 20 元，現在要付原本的幾成？', '八折。', '我最喜歡週年慶。'],
];
function hints(root, say) {
  let pts = 0;
  let asked = 0;
  let good = 0;
  let bank = shuffle(HINTS);
  root.innerHTML = '';
  const kid = h('div', 'mg-kid');
  const opts = h('div', 'mg-opts');
  root.append(kid, opts);
  function next() {
    if (!bank.length) bank = shuffle(HINTS);
    const [q, hint, answer, off] = bank.pop();
    kid.innerHTML = '';
    kid.append(h('span', 'mg-face', '🧒'), h('span', 'mg-q', `「${q}」`));
    kid.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260 });
    opts.innerHTML = '';
    for (const [text, kind] of shuffle([[hint, 'hint'], [answer, 'answer'], [off, 'off']])) {
      const b = h('button', 'chip mg-opt', text);
      b.onclick = () => {
        asked++;
        if (kind === 'hint') { pts += 1; good++; say(pick(['學生想了一下：「啊！我懂了！」', '學生自己算出來了，眼睛亮亮的。', '「喔～原來是這樣。」'])); pop(b); }
        else if (kind === 'answer') { pts += 0.3; say('學生抄下答案……但好像沒有真的懂。'); }
        else { say('學生一臉疑惑：「老師，我是問數學耶。」'); shake(b); }
        setTimeout(next, 380);
      };
      opts.appendChild(b);
    }
  }
  next();
  return { score: () => clamp01(pts / 8), stop() {}, get detail() { return `回答了 ${asked} 題、${good} 題讓學生自己想通`; } };
}
