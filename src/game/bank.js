// 阿咪銀行 (James 2026-12-05: 「阿咪銀行是貸款用的（思考借錢如何還債，以及利率設置）」; he chose the
// proposed design 「照建議做」 the same day, then set the numbers himself). A city build in 板橋新莊
// next to 貓貓金鋪 (civic.js lot `bank`); walking in opens this counter. Warm, never harsh:
//
//   * 小額信貸: up to 22 days' wages (rank's day wage × 22, so 880–1760), paid back in 30 daily
//     instalments, a fixed 3.5% on top in all (borrow 1000, pay 1035). 「信貸本次還完後才能借下一次」.
//     (James: 「小額信貸是日薪的22倍 分30天還 固定利率是3.5%」; proposed was ×20 / 20 days / 5%.)
//   * 房貸: at 慢慢房屋 a house the cat cannot quite afford can be bought with 40% down; the bank
//     pays the rest (up to 60%), back in 30 daily instalments, a fixed 2.2% on top. One 房貸 at a time.
//     (James: 「房貸利率固定2.2% 上限是房屋總額的6成（自己付4成）」, 「房貸一次最多只能一筆 改為分30天還
//     不綁約 可以提前結清」; proposed was 30% down, 60 days, 8%.)
//   * So at most one of each at once. Every morning at 07:00 one instalment of each comes out of the
//     小魚乾; one 「還款明細」 letter says how they stand (replaced each morning, not piled up).
//   * No lock-in: paying a loan off early is always allowed and the interest not yet due is waived
//     (only what is left of the borrowed amount).
//   * Not enough 小魚乾 on the morning: no fine, no 好感度 lost, nothing taken; that instalment just
//     moves to the end and 阿咪 writes a kind note. Three mornings in a row: 「還款小幫手」 turns on,
//     and 30% of every 小魚乾 that comes in after that goes to the loan until the missed instalments
//     are made up. Houses and furniture are never taken.
//   * 信用星星: each loan paid off adds 10% to what the 信貸 can lend, up to twice as much.
//   * While a loan is out the cat cannot buy shares or gold (selling is fine): otherwise cheap money
//     goes into gold that makes about 1% a day, and the game is over too soon.
import { play } from './sfx.js';

export const BANK = {
  cash: { days: 30, rate: 0.035, wageX: 22 },
  house: { days: 30, rate: 0.022, down: 0.4 },
  at: 7 * 60, starDays: 10, minDays: 3, houseCap: 1.5, rentShare: 0.525, missLimit: 3, helper: 0.3, star: 0.1, maxStars: 10,
  // (rentShare: 80% of the old 1.05% rent = 52.5% of the 1.6% rent; James 2026-12-05 「維持金額 就按52%左右去做吧」)
};
const KIND = { cash: '小額信貸', house: '房貸' };
const KINDS = ['cash', 'house'];
const r1 = (v) => Math.round(v); // whole 小魚乾 (James 2026-12-07 「把小魚乾的小數點刪除」; was tenths)

export function createBank({ save, clock, mail, thoughts, wage, assets = () => ({ stocks: [], gold: null }), panel, onChange }) {
  const B = () => {
    if (!save.data.bank) save.data.bank = { loans: {}, stars: 0, paidOff: 0 };
    if (!save.data.bank.loans) save.data.bank.loans = {};
    return save.data.bank;
  };
  const dayNow = () => Math.floor((clock.total - BANK.at) / 1440);
  const body = panel.querySelector('.bank-body');
  panel.querySelector('.close').onclick = () => close();
  const shown = () => panel.classList.contains('show');
  function persist() { save.update({ bank: B() }); save.flush(); onChange?.(); if (shown()) render(); }
  const loan = (k) => B().loans[k] || null;
  const any = () => KINDS.some((k) => loan(k));
  const limit = () => Math.round(wage() * BANK.cash.wageX * (1 + BANK.star * Math.min(B().stars, BANK.maxStars)));
  // (James 2026-12-05 「照建議三個都補」: a 房貸 instalment is at most 1.5 days' wages; the term grows
  // to fit, the fixed rate stays the same)
  // (then, asked how to make it fairer, James chose: at most 80% of that house's rent too, so a let
  // house always pays its own 房貸 with a fifth of the rent left over)
  let rentOf = () => 0;
  const plan = (kind, principal, houseId = '') => {
    const P = BANK[kind];
    const total = Math.round(principal * (1 + P.rate));
    let per = Math.ceil(total / P.days);
    if (kind === 'house') {
      per = Math.min(per, Math.max(1, Math.ceil(wage() * BANK.houseCap)));
      const rent = houseId ? rentOf(houseId) : 0;
      if (rent > 0) per = Math.min(per, Math.max(1, Math.floor(rent * BANK.rentShare)));
    }
    return { total, per, days: Math.ceil(total / per) };
  };
  // what clears a loan today: what is left of the borrowed amount (interest not yet due is waived)
  // (James 2026-12-05 「照建議三個都補」): interest for the days the money was out, at least 3 days,
  // spread evenly over the term; less what has been paid (and any rent already set aside)
  const payoffOf = (l) => {
    const term = l.days || BANK[l.kind].days;
    const used = Math.min(term, Math.max(BANK.minDays, clock.day - (l.since || clock.day)));
    const interest = (l.total - l.principal) * (used / term);
    return Math.max(0, Math.min(Math.ceil(l.owed - (l.credit || 0)), Math.ceil(l.principal + interest - (l.total - l.owed) - (l.credit || 0))));
  };
  const blocked = () => (any() ? '有貸款的時候不能買股票（可以賣），還清就可以了。' : '');

  // money going in and out without the helper taking its share
  let quiet = false;
  const rawAdd = save.addFish.bind(save);
  const pay = (n) => { quiet = true; try { rawAdd(n); } finally { quiet = false; } };
  // 還款小幫手: 30% of every 小魚乾 that comes in, while missed instalments are being made up
  save.addFish = (n) => {
    const helped = KINDS.map(loan).filter((l) => l?.helper);
    if (quiet || !(n > 0) || !helped.length) { rawAdd(n); return; }
    let pot = r1(n * BANK.helper);
    let took = 0;
    for (const l of helped) {
      const take = Math.min(pot, l.behind, l.owed);
      pot = r1(pot - take);
      took = r1(took + take);
      l.owed = r1(l.owed - take);
      l.behind = r1(l.behind - take);
    }
    rawAdd(r1(n - took));
    for (const k of KINDS) {
      const l = loan(k);
      if (!l?.helper) continue;
      if (l.owed <= 0) finish(k, '還款小幫手幫你把最後一點也還完了！');
      else if (l.behind <= 0) { l.helper = false; l.behind = 0; l.misses = 0; statement({ [k]: '還款小幫手把之前沒扣到的都補上了，之後照原本每天扣一期就好。' }); }
    }
    save.update({ bank: B() });
  };

  function statement(notes = {}) {
    mail.drop((m) => /^bank-day-/.test(m.id));
    const parts = KINDS.filter(loan).map((k) => {
      const l = loan(k);
      return `【${KIND[k]}${l.house ? `・${l.house}` : ''}】借 ${l.principal} 條，連利息一共 ${l.total} 條。\n已經還了 ${Math.round(l.total - l.owed)} 條，還剩 ${Math.round(l.owed)} 條，大約再 ${Math.ceil(l.owed / l.per)} 天（每天早上 7 點扣 ${l.per} 條）。${l.misses ? `\n最近有 ${l.misses} 天沒扣到，沒關係，那幾期排到最後面了。` : ''}${l.helper ? `\n還款小幫手開著：之後收到的小魚乾，三成先拿來補之前沒扣到的（還差 ${Math.round(l.behind)} 條）。` : ''}${notes[k] ? `\n${notes[k]}` : ''}\n想一次還清隨時來銀行，今天還清只要 ${payoffOf(l)} 條（利息照借的天數算，最少 3 天）。`;
    });
    if (!parts.length) return;
    mail.post({ id: `bank-day-${dayNow()}`, title: '阿咪銀行：還款明細', from: '阿咪銀行', date: `第 ${clock.day} 天`, body: `林慢慢你好：\n\n${parts.join('\n\n')}\n\n阿咪` });
  }
  function finish(k, line) {
    const b = B();
    const l = b.loans[k];
    delete b.loans[k];
    if (l.credit > 0) pay(Math.round(l.credit)); // rent set aside but not needed comes back
    // (a star only for a loan kept at least BANK.starDays days: otherwise borrow-and-repay-at-once
    // would fill all ten stars in a minute)
    const earned = clock.day - (l.since || clock.day) >= BANK.starDays;
    if (earned) b.stars = Math.min(BANK.maxStars, b.stars + 1);
    b.paidOff += 1;
    mail.drop((m) => /^bank-day-/.test(m.id));
    if (any()) statement();
    mail.post({
      id: `bank-done-${b.paidOff}`, title: `阿咪銀行：${KIND[k]}還清了！`, from: '阿咪銀行', date: `第 ${clock.day} 天`,
      body: `林慢慢你好：\n\n${line}${KIND[k]}${l.house ? `（${l.house}）` : ''}已經全部還清，謝謝你！\n\n${earned ? `你的信用星星變成 ${'★'.repeat(b.stars)}，` : `（借滿 ${BANK.starDays} 天再還清才會加信用星星。）`}下次小額信貸最多可以借 ${limit()} 條。${any() ? '' : '股票也可以再買了。'}\n\n阿咪`,
    });
    save.update({ bank: b });
    save.flush();
    onChange?.();
    thoughts.say(`${KIND[k]}還清了！${earned ? '信用星星 +1。' : ''}`);
    play('coin', 3);
    if (shown()) render();
  }
  // the mornings since we last looked
  function tick() {
    const m = dayNow();
    const notes = {};
    let paid = 0;
    let missed = 0;
    let changed = false;
    for (const k of KINDS) {
      const l = loan(k);
      if (!l || m <= l.last) continue;
      changed = true;
      let miss = 0;
      for (let d = l.last + 1; d <= m && l.owed > 0; d++) {
        const due = Math.min(l.per, Math.ceil(l.owed));
        const fromRent = Math.min(l.credit || 0, due); // rent set aside from a mortgaged house that is let
        if (fromRent) l.credit = r1(l.credit - fromRent);
        if (fromRent >= due || (save.data.fish || 0) >= due - fromRent) { pay(-(due - fromRent)); l.owed = Math.max(0, r1(l.owed - due)); paid += due; if (!l.helper) l.misses = 0; }
        else { miss += 1; l.misses += 1; l.behind = r1(l.behind + due); if (l.misses >= BANK.missLimit) l.helper = true; }
      }
      l.last = m;
      missed += miss;
      if (l.owed <= 0) { finish(k, '最後一期也扣好了。'); continue; }
      if (miss) notes[k] = l.helper && l.misses === BANK.missLimit ? '已經連續 3 天沒扣到了。別擔心，房子和家具都不會被拿走，也不會罰錢。阿咪幫你開了「還款小幫手」：之後收到的小魚乾，三成先拿來還，補上就會自動關掉。' : '今天的小魚乾不夠扣這一期。沒關係，不罰錢，這一期排到最後面就好。';
    }
    if (!changed) return;
    statement(notes);
    save.update({ bank: B() });
    save.flush();
    onChange?.();
    if (paid || missed) thoughts.say(`${paid ? `阿咪銀行扣了今天的貸款 ${paid} 條。` : ''}${missed ? '有一期的小魚乾不夠扣，阿咪說沒關係，排到最後面。' : ''}`);
    if (shown()) render();
  }
  function start(kind, principal, house = '', houseId = '') {
    if (loan(kind) || !(principal > 0)) return false;
    const p = plan(kind, principal, houseId);
    B().loans[kind] = { kind, principal, total: p.total, per: p.per, days: p.days, owed: p.total, credit: 0, last: dayNow(), misses: 0, behind: 0, helper: false, house, since: clock.day };
    if (kind === 'cash') pay(principal);
    play('coin', 3);
    mail.post({
      id: `bank-start-${kind}-${B().paidOff}-${clock.day}`, title: `阿咪銀行：${KIND[kind]}核准了`, from: '阿咪銀行', date: `第 ${clock.day} 天`,
      body: `林慢慢你好：\n\n${KIND[kind]}${house ? `（${house}）` : ''} ${principal} 條核准了。固定利率 ${(BANK[kind].rate * 100).toFixed(1)}%，連利息一共 ${p.total} 條，從明天早上 7 點開始，每天扣 ${p.per} 條，${p.days} 天還完。\n\n有一天小魚乾不夠也沒關係，那一期會排到最後面，不罰錢。不綁約，想提早還清隨時來，利息只算借的天數（最少 3 天）。\n\n還款的這段時間，股票先不能買（可以賣），黃金照常可以買賣。\n\n阿咪`,
    });
    persist();
    return true;
  }
  // 慢慢房屋 asks: can this house be bought with a 房貸 right now? '' = yes, else why not
  // (共享世界, James 2026-12-05「阿咪銀行A不是已經蓋過了嗎」: the other player's 阿咪銀行 counts too;
  // civic.js tells, setBuilt)
  let builtElse = () => false;
  const built = () => !!save.data.civic?.lots?.bank?.built || builtElse();
  const downOf = (price) => Math.ceil(price * BANK.house.down);
  function houseWhy(price) {
    if (!built()) return '蓋好阿咪銀行才能辦房貸';
    if (loan('house')) return '房貸一次只能一筆，還清才能再辦';
    if ((save.data.fish || 0) < downOf(price)) return `房貸頭期款要 ${downOf(price)} 條`;
    return '';
  }
  // two taps: the first says what it means, the second (within 8 s) signs
  let asked = { key: '', t: 0 };
  function confirm(key, line) {
    if (asked.key === key && performance.now() - asked.t < 8000) { asked = { key: '', t: 0 }; return true; }
    asked = { key, t: performance.now() };
    thoughts.say(line);
    return false;
  }
  // 當房東 asks (landlord.js): rent from a house still under 房貸 goes to that day's instalment first
  // (James 2026-12-05 「照建議三個都補」); returns what was set aside
  function rentFor(id, got, days = 1) {
    const l = loan('house');
    if (!l || l.houseId !== id || !(got > 0)) return 0;
    const room = Math.max(0, Math.ceil(l.owed) - (l.credit || 0));
    const take = Math.min(got, room, Math.max(0, l.per * days - (l.credit || 0))); // only the instalments those days
    l.credit = r1((l.credit || 0) + take);
    save.update({ bank: B() });
    return take;
  }
  function mortgage(name, price, buyIt, houseId = '') {
    const no = houseWhy(price);
    if (no) { thoughts.say(no); return false; }
    const down = downOf(price);
    const lend = price - down;
    const p = plan('house', lend, houseId);
    if (!confirm(`house:${name}`, `房貸買${name}：自付 4 成 ${down} 條，銀行借 ${lend} 條，之後每天還 ${p.per} 條、${p.days} 天還完（一共 ${p.total}）。確定的話再按一次。`)) return false;
    pay(lend);
    if (!buyIt()) { pay(-lend); thoughts.say('買不成，錢先還給銀行了。'); return false; }
    start('house', lend, name, houseId);
    if (houseId) { loan('house').houseId = houseId; save.update({ bank: B() }); }
    return true;
  }
  function payOff(k) {
    const l = loan(k);
    if (!l) return;
    const n = payoffOf(l);
    if ((save.data.fish || 0) < n) return;
    if (!confirm(`off:${k}`, `${KIND[k]}一次還清 ${n} 條？確定的話再按一次。`)) return;
    pay(-n);
    l.owed = 0;
    l.credit = 0;
    finish(k, '你一次就還清了，利息只算借的天數。');
  }

  let pick = 0; // the 小額信貸 amount being looked at
  let tab = 'loan';
  // 資金狀態 (James 2026-12-05: 「銀行裡面新增一個功能 資金狀態，可以看現金、持股、所有貸款資訊、持有金子換算魚乾」)
  function money() {
    const a = assets();
    const cash = Math.round(save.data.fish || 0);
    const st = a.stocks || [];
    const stVal = st.reduce((s, x) => s + x.value, 0);
    const g = a.gold;
    const gVal = g?.n ? g.value : 0;
    const ls = KINDS.filter(loan).map((k) => ({ k, l: loan(k) }));
    const debt = ls.reduce((s, x) => s + Math.round(x.l.owed), 0);
    const net = cash + stVal + gVal - debt;
    const sign = (v) => `${v >= 0 ? '+' : ''}${v}`;
    return `<div class="bk-card"><span>淨資產（現金＋股票＋黃金－貸款）</span><b>${net} 條</b></div>
      <table class="bk-tbl">
        <tr><th>🐟 現金（小魚乾）</th><td>${cash}</td></tr>
        <tr><th>📈 股票市值</th><td>${stVal}</td></tr>
        ${st.map((x) => `<tr class="sub"><th>${x.name} ${x.n} 股 × ${x.px.toFixed(1)}</th><td>${x.value}<small class="${x.value - x.cost >= 0 ? 'up' : 'down'}">${sign(x.value - x.cost)}</small></td></tr>`).join('') || '<tr class="sub"><th>沒有持股</th><td></td></tr>'}
        <tr><th>🪙 黃金（照收購價換算）</th><td>${gVal}</td></tr>
        ${g?.n ? `<tr class="sub"><th>${g.n} 錢 × ${g.px.toFixed(1)}</th><td>${gVal}<small class="${gVal - g.cost >= 0 ? 'up' : 'down'}">${sign(Math.round(gVal - g.cost))}</small></td></tr>` : '<tr class="sub"><th>沒有黃金</th><td></td></tr>'}
        <tr><th>🏦 貸款還要還</th><td>${debt ? `−${debt}` : 0}</td></tr>
        ${ls.map(({ k, l }) => `<tr class="sub"><th>${KIND[k]}${l.house ? `・${l.house}` : ''}：借 ${l.principal}，每天扣 ${l.per}，約再 ${Math.ceil(l.owed / l.per)} 天${l.helper ? '・小幫手開著' : ''}</th><td>−${Math.round(l.owed)}</td></tr>`).join('') || '<tr class="sub"><th>沒有貸款</th><td></td></tr>'}
      </table>
      <p class="bk-note">股票照今天的價錢算，黃金照金鋪的收購價算，賣的時候還有手續費。</p>`;
  }
  function card(k) {
    const l = loan(k);
    const off = payoffOf(l);
    return `<div class="bk-card"><span>${KIND[k]}${l.house ? `・${l.house}` : ''}</span><b>還剩 ${Math.round(l.owed)} 條</b><small>每天早上 7 點扣 ${l.per} 條・大約再 ${Math.ceil(l.owed / l.per)} 天</small>
      <i class="bk-bar"><i style="width:${Math.round((1 - l.owed / l.total) * 100)}%"></i></i>
      ${l.misses ? `<small class="bk-soft">最近有 ${l.misses} 天沒扣到，那幾期排到最後面了，不罰錢。</small>` : ''}
      ${l.helper ? `<small class="bk-soft">還款小幫手開著：收到的小魚乾三成先拿來補（還差 ${Math.round(l.behind)} 條）。</small>` : ''}
      <button class="chip" data-off="${k}" ${(save.data.fish || 0) >= off ? '' : 'disabled'}>今天一次還清 ${off} 條（利息只算借的天數，最少 3 天）</button></div>`;
  }
  function render() {
    const b = B();
    const stars = b.stars ? '★'.repeat(b.stars) : '還沒有';
    // 每日扣款 (James 2026-12-05: 「銀行也要顯示 每日扣款是多少」): the total, then each loan
    const dues = KINDS.filter(loan).map((k) => ({ k, per: Math.min(loan(k).per, Math.ceil(loan(k).owed)) }));
    const daily = dues.reduce((t, x) => t + x.per, 0);
    const dailyBox = daily ? `<div class="bk-daily"><span>每日扣款（早上 7 點）</span><b>${daily} 條</b><small>${dues.map((x) => `${KIND[x.k]} ${x.per}`).join('＋')}</small></div>` : '';
    let html = `${dailyBox}<div class="bk-tabs"><button class="chip${tab === 'loan' ? ' on' : ''}" data-tab="loan">貸款</button><button class="chip${tab === 'money' ? ' on' : ''}" data-tab="money">資金狀態</button></div>`;
    if (tab === 'money') {
      body.innerHTML = html + money();
      body.querySelectorAll('[data-tab]').forEach((x) => { x.onclick = () => { tab = x.dataset.tab; render(); }; });
      return;
    }
    if (loan('cash')) html += card('cash');
    else {
      const max = limit();
      const amounts = [...new Set([Math.floor(max / 4 / 50) * 50, Math.floor(max / 2 / 50) * 50, max].filter((n) => n > 0))];
      if (!amounts.includes(pick)) pick = amounts[amounts.length - 1];
      const p = plan('cash', pick);
      html += `<div class="bk-card"><span>小額信貸額度</span><b>${max} 條</b><small>日薪 ${wage()} × 22${b.stars ? `・信用星星 ${stars}（+${Math.min(b.stars, BANK.maxStars) * 10}%）` : ''}</small>
        <div class="bk-amounts">${amounts.map((n) => `<button class="chip${n === pick ? ' on' : ''}" data-amt="${n}">${n} 條</button>`).join('')}</div>
        <small>借 <b>${pick}</b> 條，固定利率 3.5%，一共還 <b>${p.total}</b> 條：從明天起每天早上 7 點扣 ${p.per} 條，${p.days} 天還完。</small>
        <button class="chip" data-borrow>借 ${pick} 條</button></div>`;
    }
    html += loan('house') ? card('house') : '<p class="bk-note">🏠 房貸：在慢慢房屋買房子，自付 4 成、銀行出 6 成，固定利率 2.2%；每天扣房租的 52.5%，最多日薪 1.5 倍（最快 30 天還完），扣不完就多幾天。出租的話房租先拿去還款。一次一筆。</p>';
    html += `<p class="bk-soft">小魚乾不夠扣的那天不罰錢，那一期排到最後面。不綁約，隨時可以提前結清，利息只算借的天數（最少 3 天）。信貸還完才能再借下一次。</p>
      <p class="bk-note">有貸款的時候不能買股票（可以賣），黃金不受影響。信用星星：${stars}</p>`;
    body.innerHTML = html;
    body.querySelectorAll('[data-tab]').forEach((x) => { x.onclick = () => { tab = x.dataset.tab; render(); }; });
    body.querySelectorAll('[data-amt]').forEach((x) => { x.onclick = () => { pick = Number(x.dataset.amt); render(); }; });
    body.querySelectorAll('[data-off]').forEach((x) => { x.onclick = () => payOff(x.dataset.off); });
    const bb = body.querySelector('[data-borrow]');
    if (bb) bb.onclick = () => {
      const p = plan('cash', pick);
      if (!confirm(`cash:${pick}`, `借 ${pick} 條，之後每天還 ${p.per} 條、${p.days} 天還完。確定的話再按一次。`)) return;
      if (start('cash', pick)) thoughts.say(`借到 ${pick} 條了！明天早上 7 點開始每天還 ${p.per} 條。`);
    };
  }
  function open() { tick(); panel.classList.add('show'); render(); }
  function close() { panel.classList.remove('show'); }
  let wait = 0;
  return {
    // 賣房子 (James 2026-12-06, sell.js): what it takes to clear the 房貸 on this house today (the
    // early-payoff rule: interest only for the days used, at least 3), and clearing it from the sale
    houseDebt: (id) => { const l = loan('house'); return l && l.houseId === id ? payoffOf(l) : 0; },
    settleHouse: (id) => { const l = loan('house'); if (!l || l.houseId !== id) return 0; const n = payoffOf(l); l.owed = 0; finish('house', '你賣了房子，賣屋款先拿來還，'); return n; },
    setRentOf: (f) => { rentOf = f; }, setBuilt: (f) => { builtElse = f; }, open, close, mortgage, rentFor, houseWhy, blocked, limit, downOf, payOff,
    update(dt) { wait -= dt; if (wait > 0) return; wait = 3; if (any()) tick(); },
    get state() { return B(); },
  };
}
