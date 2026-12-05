// 打工兼差 (James 2026-12-04): side jobs from the menu. The first kind is 假日兼差 — on the weekend
// the cat can work a shift at a shop, tutor a student, or give a workshop at another university
// (counselling / special education). Each one takes about one real minute — a small mini-game
// (or, for the lecture, an animated scene) with a progress bar — then the pay comes in.
//
// Pay is kept in line with the regular job (a workday pays about 80–120 小魚乾): a shift moves the
// game clock on by its hours, uses some 精神, and at most two shifts fit in one day, so a full
// weekend day of side jobs earns about what a weekday does.
import { EASE } from './ui.js';
import { MINIGAMES } from './minigames.js';

// Mini-games (James 2026-12-04): the shop shift is 飲料店 or 麵包店, tutoring is 改作業 or
// 出題配對 (see minigames.js); how well it goes sets the pay inside the range. 研習講師 stays the
// watch-it scene.
// (James 2026-12-05 「家教改為30-40條 飲料麵包店改為40-50條」: were 26–32 and 32–40)
export const SIDE_JOBS = [
  {
    id: 'drinks', icon: '🧋', name: '飲料店', hours: 4, pay: [40, 50], energy: 14, game: 'drinks',
    desc: '照單做飲料：選茶底、加料、跟著節奏搖杯。做得好小費多。',
  },
  {
    id: 'bakery', icon: '🥐', name: '麵包店', hours: 4, pay: [40, 50], energy: 14, game: 'bakery',
    desc: '剛出爐的麵包放到對的架子上：放對一個 1 條，有機會爆擊 ×2、×5。',
    perTap: true, // James 2026-12-05: pay = what was baked, weekdays too
  },
  {
    id: 'homework', icon: '📝', name: '家教・改作業', hours: 2, pay: [30, 40], energy: 10, game: 'homework',
    desc: '幫國中生改數學作業，把算錯的圈出來。',
  },
  {
    id: 'hints', icon: '💡', name: '家教・出題配對', hours: 2, pay: [30, 40], energy: 10, game: 'hints',
    desc: '學生卡住了，給一個讓他自己想通的提示。',
  },
  {
    id: 'talk', icon: '🎤', name: '研習講師', hours: 3, pay: [44, 52], energy: 16,
    desc: '到其他大學的研習當講師，主題是輔導或特教。',
    stage: 'talk',
    topics: ['學生情緒支持的第一步', '特教學生的課堂調整', '傾聽與同理的練習', '危機辨識與轉介', '融合教育的日常', '和家長好好溝通'],
    lines: ['測試麥克風……喂喂。', '大家好，今天的主題是「{t}」。', '先請大家想一個印象深刻的學生。', '分組討論，聽到很多好點子。', '這張投影片是重點。', 'Q&A 時間，有老師舉手了。', '謝謝大家，辛苦了！'],
  },
];
const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
export const weekdayOf = (day) => (day - 1) % 7; // day 1 is a Monday (same as 高市長's week)
const isWeekend = (day) => weekdayOf(day) >= 5;
const PER_DAY = 2;
const OPEN = [8 * 60, 20 * 60]; // weekend shifts start between 08:00 and 20:00
// weekday evenings (James 2026-12-04): one hour a time, half the weekend pay;
// James 2026-12-05 「講師跟家教只限18:00-20:00 其他工作是18:00-24:00」 (was 19:00–21:00 for all)
const EVENING = [18 * 60, 24 * 60];
const TEACH = ['homework', 'hints', 'talk']; // 家教 and 研習講師: students and teachers go home early
const eveningOf = (job) => (job && TEACH.includes(job.id) ? [18 * 60, 20 * 60] : EVENING);
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// what a job is in the current mode: weekends as listed, weekday evenings 1 hour at half pay
export function shiftOf(job, evening) {
  if (!evening) return job;
  return { ...job, hours: 1, pay: job.pay.map((n) => Math.round(n / 2)), energy: Math.round(job.energy / 2) };
}
const SHIFT_MS = 60_000;

export function createSideJobs({ save, clock, needs, thoughts, canGo, onStart, onEnd, payMult }) {
  const S = () => {
    if (!save.data.sidejob) save.update({ sidejob: { day: 0, done: 0, total: 0 } });
    return save.data.sidejob;
  };
  const doneToday = () => (S().day === clock.day ? S().done : 0);
  let running = null;

  // `job`: that job's own evening hours on a weekday (without one: is anything open at all)
  function status(job = null) {
    const day = clock.day;
    const wd = DAYS[weekdayOf(day)];
    const m = clock.dayMin;
    const used = doneToday() >= PER_DAY;
    if (!isWeekend(day)) {
      // a one-hour shift has to finish by the end of its window: the last one starts 45 min before (a little slack for
      // the first shift's results card, James 2026-12-05, so two shifts from 18:00 always fit)
      const head = '平日晚上兼差';
      const E = eveningOf(job);
      if (m < E[0]) return { ok: false, evening: true, head, why: `星期${wd}，平日晚上 18:00 起才能接（家教、講師到 20:00，其他到 24:00；每次 1 小時，薪水是假日的一半）。` };
      if (m > E[1] - 45) return { ok: false, evening: true, head, why: job ? `${job.name}平日只到 ${hhmm(E[1])}，今晚過了。` : `星期${wd}，今晚的兼差時間過了，明天 18:00 再來。` };
      if (used) return { ok: false, evening: true, head, why: `星期${wd}，今晚已經兼差 ${PER_DAY} 次了，休息一下吧。` };
      return { ok: true, evening: true, head, why: `星期${wd}晚上・每次 1 小時、薪水是假日的一半・家教講師到 20:00、其他到 24:00・今晚還能接 ${PER_DAY - doneToday()} 次` };
    }
    const head = '假日兼差';
    if (m < OPEN[0] || m >= OPEN[1]) return { ok: false, head, why: `星期${wd}，現在店家和學校都還沒開（08:00～20:00 才能接）。` };
    if (used) return { ok: false, head, why: `星期${wd}，今天已經兼差 ${PER_DAY} 次了，休息一下吧。` };
    return { ok: true, head, why: `星期${wd}・今天還能接 ${PER_DAY - doneToday()} 次` };
  }

  // the menu's expanding box; kept up to date while it's open, so it greys out (and back) as the
  // clock moves, with the reason in the heading (James 2026-12-05)
  let shownBox = null;
  let shownWhy = '';
  setInterval(() => {
    if (!shownBox?.isConnected || !shownBox.classList.contains('show') || running) return;
    if (status().why + SIDE_JOBS.map((j) => status(j).ok).join() !== shownWhy) render(shownBox);
  }, 1500);
  function render(box) {
    const st = status();
    shownBox = box;
    shownWhy = st.why + SIDE_JOBS.map((j) => status(j).ok).join();
    box.innerHTML = `<p class="side-head"><b>${st.head}</b><small>${st.why}</small></p>`
      + SIDE_JOBS.map((j0) => shiftOf(j0, st.evening)).map((j) => `<button class="chip side-job" data-id="${j.id}" ${st.ok && status(j).ok ? '' : 'disabled'}><span class="ic">${j.icon}</span><span class="t"><b>${j.name}</b><small>${j.desc}</small></span><span class="pay">${j.perTap ? `🐟 放對一個 1 條${st.evening ? '' : '・假日 ×1.5'}` : `🐟 ${j.pay[0]}～${j.pay[1]}`}<small>${j.hours} 小時</small></span></button>`).join('');
    box.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => start(SIDE_JOBS.find((j) => j.id === b.dataset.id)); });
  }

  function start(job0) {
    if (running) return;
    const st = status(job0);
    if (!st.ok) { thoughts.say(st.why); return; }
    const job = shiftOf(job0, st.evening);
    const why = canGo();
    if (why) { thoughts.say(why); return; }
    onStart?.();
    const topic = job.topics ? job.topics[Math.floor(Math.random() * job.topics.length)] : '';
    const lines = (job.lines || []).map((l) => l.replace('{t}', topic));
    const card = document.createElement('section');
    card.className = 'side-run';
    card.innerHTML = `<header><b>${job.icon} ${job.name}</b><small>${topic ? `主題：${topic}` : `${job.hours} 小時`}</small></header>
      ${job.game ? '<div class="side-mg"></div>' : `<div class="side-stage st-${job.stage}">${stage(job.stage)}</div>`}
      <p class="side-line"></p>
      <div class="side-bar"><i></i></div>
      <div class="side-foot"><small class="side-time">約 1 分鐘</small><button class="chip" data-quit>先不做了</button></div>`;
    const scrim = document.createElement('div');
    scrim.className = 'ui-scrim side-scrim';
    document.body.append(scrim, card);
    scrim.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); });
    card.addEventListener('pointerdown', (e) => e.stopPropagation());
    card.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(0.94)' }, { opacity: 1, transform: 'translate(-50%, -50%)' }], { duration: 380, easing: EASE });
    const lineEl = card.querySelector('.side-line');
    const fill = card.querySelector('.side-bar i');
    const timeEl = card.querySelector('.side-time');
    const t0 = performance.now();
    const startMin = save.data.clock.min; // the shift is its own hours, not those plus the real minute it takes (James 2026-12-05)
    let li = -1;
    const setLine = (i) => {
      if (i === li) return;
      li = i;
      lineEl.textContent = lines[i];
      lineEl.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
    };
    running = { job };
    // a mini-game plays in the card; its remarks show on the line under it
    let mg = null;
    if (job.game) {
      let sayT = 0;
      mg = MINIGAMES[job.game](card.querySelector('.side-mg'), (t) => {
        lineEl.textContent = t;
        clearTimeout(sayT);
        lineEl.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 200 });
        sayT = setTimeout(() => { if (running) lineEl.textContent = ''; }, 2200);
      });
    }
    const tick = () => {
      if (!running) return;
      const k = Math.min(1, (performance.now() - t0) / SHIFT_MS);
      fill.style.width = `${(k * 100).toFixed(1)}%`;
      if (!mg) setLine(Math.min(lines.length - 1, Math.floor(k * lines.length)));
      timeEl.textContent = k < 1 ? `還有 ${Math.ceil((1 - k) * SHIFT_MS / 1000)} 秒` : '完成！';
      if (k >= 1) { finish(); return; }
      running.raf = requestAnimationFrame(tick);
    };
    const close = () => {
      const a = card.animate([{ opacity: 1, transform: 'translate(-50%, -50%)' }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.96)' }], { duration: 220, easing: EASE });
      scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
      a.onfinish = () => { card.remove(); scrim.remove(); };
    };
    const finish = () => {
      running = null;
      mg?.stop();
      // how it went sets where in the range the pay lands (the lecture: a good day or an ordinary one)
      const score = mg ? mg.score() : 0.4 + Math.random() * 0.6;
      // 很餓 (James 2026-12-05): a hungry cat earns 8 成
      // 麵包店 (James 2026-12-05): what was shelved; on a weekend ×1.5 「假日的話酬勞是點擊結果*1.5」
      const base = mg?.fish ? mg.fish() * (st.evening ? 1 : 1.5) : job.pay[0] + Math.round((job.pay[1] - job.pay[0]) * score);
      const pay = Math.round(base * (payMult?.() ?? 1));
      const stars = '★'.repeat(1 + Math.round(score * 2)).padEnd(3, '☆');
      card.querySelector(job.game ? '.side-mg' : '.side-stage').classList.add('done');
      card.querySelectorAll('.side-mg button').forEach((b) => { b.disabled = true; });
      const s = S();
      if (s.day !== clock.day) { s.day = clock.day; s.done = 0; }
      s.done += 1;
      s.total = (s.total || 0) + 1;
      save.data.clock.min = Math.max(save.data.clock.min, startMin + job.hours * 60); // the shift's hours pass (19:00 + 1 h = 20:00, so a second evening shift still fits)
      needs?.bump('energy', -job.energy);
      save.update({ sidejob: s, clock: save.data.clock });
      card.querySelector('.side-foot').innerHTML = `<p class="pay">辛苦了！表現 ${stars}${mg ? `<small>${mg.detail}</small>` : ''}拿到 <b>${pay}</b> 條小魚乾</p><button class="chip buy" data-ok>好</button>`;
      card.querySelector('[data-ok]').onclick = () => {
        close();
        save.addFish(pay); // flies into the 🐟 counter
        save.flush();
        thoughts.say(job.id === 'talk' ? '講完了，喉嚨有點乾。' : job.game === 'homework' || job.game === 'hints' ? '學生今天有進步，開心。' : '腳好痠，但是很充實。');
        onEnd?.();
      };
    };
    card.querySelector('[data-quit]').onclick = () => {
      cancelAnimationFrame(running?.raf);
      mg?.stop();
      running = null;
      close();
      thoughts.say('臨時請假了，下次再去。');
      onEnd?.();
    };
    running.raf = requestAnimationFrame(tick);
  }

  return { render, status, get busy() { return !!running; } };
}

// the little scenes: plain shapes and emoji moved with CSS (see .side-stage in game.css)
function stage(kind) {
  if (kind === 'shop') return '<span class="s-counter"></span><span class="s-cat">🐱</span><span class="s-belt"><i>☕</i><i>🥐</i><i>🍰</i><i>🧃</i><i>🥪</i><i>☕</i></span><span class="s-cust">🧑</span>';
  if (kind === 'tutor') return '<span class="s-board"><i>x + 3 = 7</i><i>x = 4 ✓</i></span><span class="s-cat">🐱</span><span class="s-kid">🧒</span><span class="s-pen">✏️</span>';
  return '<span class="s-slide"><i>📊</i><i>💬</i><i>🤝</i><i>📝</i></span><span class="s-cat">🐱</span><span class="s-mic">🎤</span><span class="s-aud"><i>🧑‍🏫</i><i>👩‍🏫</i><i>👨‍🏫</i><i>🧑‍🏫</i></span>';
}
