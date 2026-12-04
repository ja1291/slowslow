// 打工兼差 (James 2026-12-04): side jobs from the menu. The first kind is 假日兼差 — on the weekend
// the cat can work a shift at a shop, tutor a student, or give a workshop at another university
// (counselling / special education). Each one takes about one real minute, shown as a small
// animated scene with a progress bar, then the pay comes in.
//
// Pay is kept in line with the regular job (a workday pays about 80–120 小魚乾): a shift moves the
// game clock on by its hours, uses some 精神, and at most two shifts fit in one day, so a full
// weekend day of side jobs earns about what a weekday does.
import { EASE } from './ui.js';

export const SIDE_JOBS = [
  {
    id: 'shop', icon: '🏪', name: '店家打工', hours: 4, pay: [32, 40], energy: 14,
    desc: '到街角的咖啡店顧櫃台、補貨、幫客人結帳。',
    stage: 'shop',
    lines: ['綁好圍裙，開店囉。', '「歡迎光臨～」', '幫客人結帳，嗶。', '把架上的貓罐罐補滿。', '擦桌子，順便偷看窗外的鳥。', '午餐尖峰，有點忙！', '最後一位客人，謝謝光臨。'],
  },
  {
    id: 'tutor', icon: '✏️', name: '當家教', hours: 2, pay: [26, 32], energy: 10,
    desc: '幫國中生複習數學，順便聽他說學校的事。',
    stage: 'tutor',
    lines: ['先看看上次的作業。', '這題的關鍵是……先畫圖。', '「喔～原來是這樣！」', '休息五分鐘，聊聊最近好不好。', '再練三題就好。', '這次自己寫出來了，很棒。'],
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
// weekday evenings (James 2026-12-04): 19:00–21:00, one hour a time, half the weekend pay
const EVENING = [19 * 60, 21 * 60];
// what a job is in the current mode: weekends as listed, weekday evenings 1 hour at half pay
export function shiftOf(job, evening) {
  if (!evening) return job;
  return { ...job, hours: 1, pay: job.pay.map((n) => Math.round(n / 2)), energy: Math.round(job.energy / 2) };
}
const SHIFT_MS = 60_000;

export function createSideJobs({ save, clock, needs, thoughts, canGo, onStart, onEnd }) {
  const S = () => {
    if (!save.data.sidejob) save.update({ sidejob: { day: 0, done: 0, total: 0 } });
    return save.data.sidejob;
  };
  const doneToday = () => (S().day === clock.day ? S().done : 0);
  let running = null;

  function status() {
    const day = clock.day;
    const wd = DAYS[weekdayOf(day)];
    const m = clock.dayMin;
    const used = doneToday() >= PER_DAY;
    if (!isWeekend(day)) {
      // a one-hour shift has to finish by 21:00, so the last one starts at 20:00
      const head = '平日晚上兼差';
      if (m < EVENING[0]) return { ok: false, evening: true, head, why: `星期${wd}，平日晚上 19:00～21:00 才能接（每次 1 小時，薪水是假日的一半）。` };
      if (m > EVENING[1] - 60) return { ok: false, evening: true, head, why: `星期${wd}，今晚的兼差時間過了，明天 19:00 再來。` };
      if (used) return { ok: false, evening: true, head, why: `星期${wd}，今晚已經兼差 ${PER_DAY} 次了，休息一下吧。` };
      return { ok: true, evening: true, head, why: `星期${wd}晚上・每次 1 小時、薪水是假日的一半・今晚還能接 ${PER_DAY - doneToday()} 次` };
    }
    const head = '假日兼差';
    if (m < OPEN[0] || m >= OPEN[1]) return { ok: false, head, why: `星期${wd}，現在店家和學校都還沒開（08:00～20:00 才能接）。` };
    if (used) return { ok: false, head, why: `星期${wd}，今天已經兼差 ${PER_DAY} 次了，休息一下吧。` };
    return { ok: true, head, why: `星期${wd}・今天還能接 ${PER_DAY - doneToday()} 次` };
  }

  // the menu's expanding box
  function render(box) {
    const st = status();
    box.innerHTML = `<p class="side-head"><b>${st.head}</b><small>${st.why}</small></p>`
      + SIDE_JOBS.map((j0) => shiftOf(j0, st.evening)).map((j) => `<button class="chip side-job" data-id="${j.id}" ${st.ok ? '' : 'disabled'}><span class="ic">${j.icon}</span><span class="t"><b>${j.name}</b><small>${j.desc}</small></span><span class="pay">🐟 ${j.pay[0]}～${j.pay[1]}<small>${j.hours} 小時</small></span></button>`).join('');
    box.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => start(SIDE_JOBS.find((j) => j.id === b.dataset.id)); });
  }

  function start(job0) {
    if (running) return;
    const st = status();
    if (!st.ok) { thoughts.say(st.why); return; }
    const job = shiftOf(job0, st.evening);
    const why = canGo();
    if (why) { thoughts.say(why); return; }
    onStart?.();
    const topic = job.topics ? job.topics[Math.floor(Math.random() * job.topics.length)] : '';
    const lines = job.lines.map((l) => l.replace('{t}', topic));
    const card = document.createElement('section');
    card.className = 'side-run';
    card.innerHTML = `<header><b>${job.icon} ${job.name}</b><small>${topic ? `主題：${topic}` : `${job.hours} 小時`}</small></header>
      <div class="side-stage st-${job.stage}">${stage(job.stage)}</div>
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
    let li = -1;
    const setLine = (i) => {
      if (i === li) return;
      li = i;
      lineEl.textContent = lines[i];
      lineEl.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
    };
    running = { job };
    const tick = () => {
      if (!running) return;
      const k = Math.min(1, (performance.now() - t0) / SHIFT_MS);
      fill.style.width = `${(k * 100).toFixed(1)}%`;
      setLine(Math.min(lines.length - 1, Math.floor(k * lines.length)));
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
      const pay = job.pay[0] + Math.floor(Math.random() * (job.pay[1] - job.pay[0] + 1));
      const s = S();
      if (s.day !== clock.day) { s.day = clock.day; s.done = 0; }
      s.done += 1;
      s.total = (s.total || 0) + 1;
      save.data.clock.min += job.hours * 60; // the shift's hours pass
      needs?.bump('energy', -job.energy);
      save.update({ sidejob: s, clock: save.data.clock });
      card.querySelector('.side-foot').innerHTML = `<p class="pay">辛苦了！拿到 <b>${pay}</b> 條小魚乾</p><button class="chip buy" data-ok>好</button>`;
      card.querySelector('[data-ok]').onclick = () => {
        close();
        save.addFish(pay); // flies into the 🐟 counter
        save.flush();
        thoughts.say(job.id === 'talk' ? '講完了，喉嚨有點乾。' : job.id === 'tutor' ? '學生今天有進步，開心。' : '腳好痠，但是很充實。');
        onEnd?.();
      };
    };
    card.querySelector('[data-quit]').onclick = () => {
      cancelAnimationFrame(running?.raf);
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
