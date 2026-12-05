// 孝親費 (James 2026-12-05, "拉拉跟高市長，兩人都會不定期（每1-5天隨機）給小咪孝親費 50-200不等 按照小咪幫忙他們買
// 飯以及洗碗的次數"): each of them, every 1–5 days at random, hands the cat some 小魚乾. How much goes by
// how often since the last time the cat brought them food (given, eaten together, delivered) and did
// the washing-up: 50 for a little help, up to 200 for a lot. No help at all, no 孝親費 that time.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const NAME = { lala: '拉拉', gao: '高市長' };
const LINES = {
  lala: ['小咪，這是孝親費🧧 謝謝你一直幫我買飯、洗碗，拿去買罐罐！', '最近都是你在照顧我們……這是孝親費，不准推辭❤️', '孝親費來囉～我的貓最孝順了🥹', '收下嘛，這是孝親費！碗洗得好乾淨。'],
  gao: ['小咪，孝親費。市長核發，免報帳。', '這段時間辛苦了。孝親費，拿去，別亂花。', '家裡的事你做很多，這筆孝親費是應得的。', '市長特別預算：孝親費一筆，撥給小咪。'],
};

export function createAllowance({ save, clock, thoughts, bubbles, phone, lala, gao, isHome, familyHouse, onCatWash }) {
  const people = { lala, gao };
  const next = () => clock.day + 1 + Math.floor(Math.random() * 5); // 1–5 days
  const S = () => {
    if (!save.data.allowance) save.update({ allowance: { lala: { n: 0, next: next() }, gao: { n: 0, next: next() }, total: 0 } });
    return save.data.allowance;
  };
  const persist = () => save.update({ allowance: S() });
  const help = (who, k = 1) => { S()[who].n += k; persist(); };
  lala.setOnGive?.(() => help('lala'));
  gao.setOnGive?.(() => help('gao'));
  onCatWash?.(() => { help('lala'); help('gao'); }); // the dishes are everyone's

  const amount = (n) => Math.max(50, Math.min(200, 30 + n * 25 + Math.floor(Math.random() * 21)));
  function pay(who) {
    const s = S();
    const st = s[who];
    st.next = next();
    if (!st.n) { persist(); return 0; }
    const fish = amount(st.n);
    st.n = 0;
    s.total = (s.total || 0) + fish;
    persist();
    save.addFish(fish);
    const p = people[who];
    const line = pick(LINES[who]);
    if (isHome() && familyHouse() && !p.away && !p.asleep) bubbles.show(p.item, line, 5.2, 4);
    else phone.receive(who, `${line}（${fish} 條已經轉給你）`);
    thoughts.say(`${NAME[who]}給了孝親費 ${fish} 條小魚乾！`);
    return fish;
  }
  clock.onHour(() => {
    const h = clock.hour;
    if (h < 9 || h > 21) return;
    for (const who of ['lala', 'gao']) {
      const st = S()[who];
      if (clock.day < st.next || people[who].asleep) continue;
      if (h < 21 && Math.random() < 0.6) continue; // some hour of that day
      pay(who);
    }
  });
  return { pay, help, amount, get state() { return S(); } };
}
