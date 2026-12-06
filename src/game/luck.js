import { buffOn } from './buffs.js';
import { ui } from './uiscale.js';
// 幸運彩券 (James 2026-12-04): its own corner of the menu, 刮刮樂 and 樂透. Small daily fun, never a
// way to earn a living: both about break even on average (James: not a loss) and both are capped.
//
//   刮刮樂  5 條一張，一天最多 2 張。刮開六格，三個一樣就中那個獎。
//           獎項 🐟2（22%）、🍬3（14%）、🍀4（10%）、⭐6（7%）、🔔10（4%）、🎁20（2%）、💎50（0.8%）、
//           (James later the same day: at least break even) 🐟3、🍬5、🍀7、⭐8、🔔15、🎁30、💎80、👑300，
//           同樣約六成會中。平均每張拿回約 5.06 條（花 5 條），大約打平。
//           (James 2026-12-05: 中獎率再提高) 約 74% 會中：🐟3 30%、🍬5 23%、🍀7 10%、⭐10 6%、🔔15 3%、
//           🎁30 1.5%、💎80 0.6%、👑300 0.2%。平均每張拿回約 5.33 條，略賺一點。
//   樂透    5 條一注，1～20 選 4 個號碼，每週最多 3 注；每週日 20:00 開獎（第 1 天是星期一）。
//           中 1 個 2 條、2 個 14 條、3 個 120 條、4 個全中 2000 條（機率約 1/4845）。平均每注拿回約 5 條，打平。
// Prizes go straight into the 🐟 counter (and fly there, see gains.js).
import { play } from './sfx.js';
import { EASE } from './ui.js';

const SCRATCH_COST = 5;
const SCRATCH_BASE = 2; // James 2026-12-04: two a day
// 籤：財運 (James 2026-12-06, temple.js): one more card on a lucky day
const perDay = () => SCRATCH_BASE + (buffOn('luckScratch') ? 1 : 0);
// James 2026-12-04: wins more often (about 60%) and more prize tiers; still under the 5 it costs on average
// James 2026-12-04 (later): not a small loss — at least break even. Average payout ≈ 5.06 per 5 spent.
// James 2026-12-05: win more often still — about 74%, average ≈ 5.33 per 5 spent
// James 2026-12-05 (later) 「刮刮樂中獎率再提升一倍」: 74% can't double, so every card wins and every prize
// above 🐟3 is twice as likely; average ≈ 9.2 per 5 spent (no longer break even, his call)
// James 2026-12-05 (again) 「再提升2倍…長期期望值最少要是一倍的投資 (花5元賺10元)」, then 「但不能每次都是拿到10條／要有
// 時候虧 有時候賺」: about half the cards lose (35% nothing, 15% only 🐟3), the average comes from the bigger prizes:
// 64% win something, average ≈ 11.8 per 5 spent
const PRIZES = [[0.01, '👑', 300], [0.03, '💎', 80], [0.08, '🎁', 30], [0.10, '🔔', 15], [0.10, '⭐', 10], [0.08, '🍀', 7], [0.10, '🍬', 5], [0.15, '🐟', 3]];
const SYMBOLS = PRIZES.map((p) => p[1]);
const LOTTO_COST = 5;
const LOTTO_PER_WEEK = 3;
const LOTTO_MAX = 20;
const LOTTO_PICK = 4;
const LOTTO_PAY = { 1: 2, 2: 14, 3: 120, 4: 2000 }; // break even on average (≈ 5.0 per 5 spent)
const DRAW_AT = 20 * 60; // Sunday 20:00
const DAYS = ['一', '二', '三', '四', '五', '六', '日'];

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function createLuck({ save, clock, thoughts, onChange }) {
  const L = () => {
    if (!save.data.luck) save.update({ luck: { day: 0, scratched: 0, tickets: [], last: null } });
    return save.data.luck;
  };
  const week = (day = clock.day) => Math.floor((day - 1) / 7);
  const scratchedToday = () => (L().day === clock.day ? L().scratched : 0);
  const ticketsThisWeek = () => L().tickets.filter((t) => t.week === week()).length;
  const drawn = (w) => w < week() || (w === week() && (clock.day - 1) % 7 === 6 && clock.dayMin >= DRAW_AT);
  let box = null;

  function persist() { save.update({ luck: L() }); save.flush(); onChange?.(); if (box?.classList.contains('show')) render(box); }

  // ---- the menu box ----
  function render(el) {
    box = el;
    const l = L();
    const sLeft = perDay() - scratchedToday();
    const tLeft = LOTTO_PER_WEEK - ticketsThisWeek();
    const fish = save.data.fish;
    const mine = l.tickets.filter((t) => t.week === week());
    const dayLeft = 6 - ((clock.day - 1) % 7);
    const when = dayLeft === 0 ? (clock.dayMin < DRAW_AT ? '今天 20:00 開獎' : '本週已開獎') : `星期日 20:00 開獎（再 ${dayLeft} 天）`;
    el.innerHTML = `<p class="side-head"><b>幸運彩券</b><small>小小試手氣，平均大約打平，輸贏看運氣。</small></p>
      <button class="chip side-job" data-k="scratch" ${sLeft > 0 && fish >= SCRATCH_COST ? '' : 'disabled'}><span class="ic">🎫</span><span class="t"><b>刮刮樂</b><small>約六成會中，有賺有賠，最高 300 條・今天還能買 ${Math.max(0, sLeft)} 張</small></span><span class="pay">🐟 ${SCRATCH_COST}<small>一張</small></span></button>
      <button class="chip side-job" data-k="lotto" ${tLeft > 0 && fish >= LOTTO_COST ? '' : 'disabled'}><span class="ic">🎱</span><span class="t"><b>樂透</b><small>1～${LOTTO_MAX} 選 ${LOTTO_PICK} 個，全中 ${LOTTO_PAY[4]} 條・${when}・本週還能買 ${Math.max(0, tLeft)} 注</small></span><span class="pay">🐟 ${LOTTO_COST}<small>一注</small></span></button>
      ${mine.length ? `<p class="luck-mine">本週的號碼：${mine.map((t) => `<span>${t.nums.join('・')}</span>`).join('')}</p>` : ''}
      ${l.last ? `<p class="luck-last">上期（第 ${l.last.week + 1} 週）開獎：<b>${l.last.nums.join('・')}</b>${l.last.note ? `<br><small>${l.last.note}</small>` : ''}</p>` : ''}`;
    el.querySelector('[data-k="scratch"]').onclick = scratch;
    el.querySelector('[data-k="lotto"]').onclick = pickLotto;
  }

  // ---- a modal card (same look as the side jobs) ----
  function modal(title, cls) {
    const scrim = document.createElement('div');
    scrim.className = 'ui-scrim';
    const card = document.createElement('section');
    card.className = `side-run ${cls}`;
    card.innerHTML = `<header><b>${title}</b></header><div class="luck-body"></div><div class="side-foot"></div>`;
    document.body.append(scrim, card);
    scrim.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); });
    card.addEventListener('pointerdown', (e) => e.stopPropagation());
    card.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(0.94)' }, { opacity: 1, transform: 'translate(-50%, -50%)' }], { duration: 380, easing: EASE });
    const close = () => {
      const a = card.animate([{ opacity: 1, transform: 'translate(-50%, -50%)' }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.96)' }], { duration: 220, easing: EASE });
      scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
      a.onfinish = () => { card.remove(); scrim.remove(); };
    };
    return { card, body: card.querySelector('.luck-body'), foot: card.querySelector('.side-foot'), close };
  }

  // ---- 刮刮樂 ----
  function scratch() {
    if (scratchedToday() >= perDay() || save.data.fish < SCRATCH_COST) return;
    const l = L();
    if (l.day !== clock.day) { l.day = clock.day; l.scratched = 0; }
    l.scratched++;
    save.addFish(-SCRATCH_COST);
    persist();
    // decide first, then lay out the six cells to match
    let r = Math.random();
    let prize = null;
    for (const p of PRIZES) { if (r < p[0]) { prize = p; break; } r -= p[0]; }
    let cells;
    if (prize) {
      const others = shuffle(SYMBOLS.filter((s) => s !== prize[1])).slice(0, 3);
      cells = shuffle([prize[1], prize[1], prize[1], ...others]);
    } else {
      const two = shuffle(SYMBOLS).slice(0, 3); // three symbols twice each: no three alike
      cells = shuffle([...two, ...two]);
    }
    const { body, foot, close } = modal('🎫 刮刮樂', 'luck-scratch');
    body.innerHTML = `<p class="mg-note">用手指刮開銀色的地方（三個一樣就中獎）</p><div class="scratch"><div class="scratch-grid">${cells.map((c) => `<span>${c}</span>`).join('')}</div><canvas></canvas></div>`;
    foot.innerHTML = '<button class="chip" data-all>一次刮開</button>';
    const wrap = body.querySelector('.scratch');
    const cv = body.querySelector('canvas');
    let revealed = false;
    const touched = new Set();
    requestAnimationFrame(() => {
      const W = wrap.clientWidth;
      const H = wrap.clientHeight;
      const dpr = Math.min(4, (devicePixelRatio || 1) * ui());
      cv.width = W * dpr;
      cv.height = H * dpr;
      const g = cv.getContext('2d');
      g.scale(dpr, dpr);
      const grad = g.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#c9ccd1');
      grad.addColorStop(0.5, '#eceef1');
      grad.addColorStop(1, '#b8bcc3');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(80, 84, 92, 0.5)';
      g.font = '700 15px "Noto Sans TC", sans-serif';
      g.textAlign = 'center';
      for (let i = 0; i < 6; i++) g.fillText('刮刮看', (i % 3 + 0.5) * W / 3, (Math.floor(i / 3) + 0.55) * H / 2);
      g.globalCompositeOperation = 'destination-out';
      let down = false;
      const at = (e) => { const b = cv.getBoundingClientRect(); const k = W / Math.max(1, b.width); return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; }; // b is on-screen px (the card is zoomed by the UI size)
      const rub = (e) => {
        if (!down || revealed) return;
        const [x, y] = at(e);
        g.beginPath();
        g.arc(x, y, 18, 0, Math.PI * 2);
        g.fill();
        touched.add(Math.min(2, Math.floor(x / (W / 3))) + 3 * Math.min(1, Math.floor(y / (H / 2))));
        play('scratch'); // a fingernail on the silver (James 2026-12-05)
        if (touched.size >= 6) setTimeout(reveal, 250);
      };
      cv.addEventListener('pointerdown', (e) => { down = true; cv.setPointerCapture(e.pointerId); rub(e); e.preventDefault(); });
      cv.addEventListener('pointermove', rub);
      cv.addEventListener('pointerup', () => { down = false; });
    });
    function reveal() {
      if (revealed) return;
      revealed = true;
      cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      if (prize) body.querySelectorAll('.scratch-grid span').forEach((s) => { if (s.textContent === prize[1]) s.classList.add('win'); });
      foot.innerHTML = prize
        ? `<p class="pay">中獎！三個 ${prize[1]}，拿到 <b>${prize[2]}</b> 條小魚乾</p><button class="chip buy" data-ok>收下</button>`
        : '<p class="pay lose">沒中……下次再試試。</p><button class="chip" data-ok>好</button>';
      foot.querySelector('[data-ok]').onclick = () => {
        close();
        if (prize) { save.addFish(prize[2]); save.flush(); thoughts.say(prize[2] >= 50 ? '中大獎了！！手在抖。' : '中了一點點，開心。'); } else thoughts.say('果然沒那麼好運。');
        onChange?.();
        if (box?.classList.contains('show')) render(box);
      };
    }
    foot.querySelector('[data-all]').onclick = reveal;
  }

  // ---- 樂透 ----
  function pickLotto() {
    if (ticketsThisWeek() >= LOTTO_PER_WEEK || save.data.fish < LOTTO_COST) return;
    const { body, foot, close } = modal('🎱 樂透', 'luck-lotto');
    const chosen = new Set();
    body.innerHTML = `<p class="mg-note">選 ${LOTTO_PICK} 個號碼・星期日 20:00 開獎・中 1 個 ${LOTTO_PAY[1]} 條、2 個 ${LOTTO_PAY[2]} 條、3 個 ${LOTTO_PAY[3]} 條、全中 ${LOTTO_PAY[4]} 條</p><div class="lotto-grid"></div>`;
    const grid = body.querySelector('.lotto-grid');
    foot.innerHTML = `<button class="chip" data-x>取消</button><button class="chip" data-auto>電腦選號</button><button class="chip buy" data-buy disabled>買一注（${LOTTO_COST} 條）</button>`;
    const buyBtn = foot.querySelector('[data-buy]');
    const draw = () => {
      grid.innerHTML = '';
      for (let n = 1; n <= LOTTO_MAX; n++) {
        const b = document.createElement('button');
        b.className = `chip lotto-n ${chosen.has(n) ? 'on' : ''}`;
        b.textContent = n;
        b.onclick = () => { if (chosen.has(n)) chosen.delete(n); else if (chosen.size < LOTTO_PICK) chosen.add(n); draw(); };
        grid.appendChild(b);
      }
      buyBtn.disabled = chosen.size !== LOTTO_PICK;
    };
    draw();
    foot.querySelector('[data-x]').onclick = close;
    foot.querySelector('[data-auto]').onclick = () => { chosen.clear(); for (const n of shuffle(Array.from({ length: LOTTO_MAX }, (_, i) => i + 1)).slice(0, LOTTO_PICK)) chosen.add(n); draw(); };
    buyBtn.onclick = () => {
      if (chosen.size !== LOTTO_PICK || save.data.fish < LOTTO_COST || ticketsThisWeek() >= LOTTO_PER_WEEK) return;
      save.addFish(-LOTTO_COST);
      L().tickets.push({ week: week(), nums: [...chosen].sort((a, b) => a - b) });
      persist();
      close();
      thoughts.say(`買了一注樂透：${[...chosen].sort((a, b) => a - b).join('、')}。星期日晚上開獎。`);
    };
  }

  // ---- the weekly draw: checked every couple of seconds; settles any week that is due ----
  function settle() {
    const l = L();
    const due = [...new Set(l.tickets.map((t) => t.week))].filter(drawn).sort((a, b) => a - b);
    for (const w of due) {
      const nums = shuffle(Array.from({ length: LOTTO_MAX }, (_, i) => i + 1)).slice(0, LOTTO_PICK).sort((a, b) => a - b);
      const mine = l.tickets.filter((t) => t.week === w);
      let won = 0;
      const lines = mine.map((t) => {
        const hit = t.nums.filter((n) => nums.includes(n)).length;
        const pay = LOTTO_PAY[hit] || 0;
        won += pay;
        return `${t.nums.join('・')}：中 ${hit} 個${pay ? `，${pay} 條` : ''}`;
      });
      l.tickets = l.tickets.filter((t) => t.week !== w);
      l.last = { week: w, nums, note: lines.join('／') };
      if (won) save.addFish(won);
      thoughts.say(won ? `樂透開獎：${nums.join('、')}！中了 ${won} 條小魚乾！` : `樂透開獎：${nums.join('、')}。沒中……`);
    }
    if (due.length) persist();
  }
  setInterval(settle, 2000);

  return { render, settle, get state() { return L(); }, weekday: () => DAYS[(clock.day - 1) % 7] };
}
