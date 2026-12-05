// 升職 (James 2026-12-05: 「工作要製作升職管道以及升職的條件」). The cat starts as a 約聘輔導老師 and
// can rise five steps: 專任, 資深, 督導, 諮商輔導組組長 and at last 主任 (James the same day:
// 「什麼時候可以取代老豬任？…它是這個職場範圍的最高職位 薪資80每日」, and 「老豬任被取代後 名字改為
// 王假玲」: he stays on as 顧問 under that name, office.js). Each step has conditions the job
// already measures, a higher day wage and a one-time bonus that comes as a 聘書 in the mailbox.
//
//   * conditions: workdays (save.data.job.days), individual sessions handled well (a 晤談 that
//     scored +10), 班級輔導 stars, crises handled (good or so-so, not missed), thank-you letters
//     from former students (save.data.alumni.n). The workday count is the gate that binds for a
//     careful player, so playing well cannot rush the ladder: about workday 5 / 15 / 35 / 70 / 105.
//   * pay: 40 / 45 / 51 / 58 / 66 / 80 a day, bonuses 30 / 60 / 100 / 200 / 300. Simulated over 200
//     game days a typical player earns about a third more from the job than before (about +16 條 a
//     game day up to 組長; 主任 adds about 860 條 in the last 40 workdays), less than the stock
//     market or the rent of the cheapest house.
//   * the promotion is handed over by the 主任 in the office (office.js); the payday card and the
//     menu's 上班 fold-out say when one is waiting. Nothing is stored about "waiting": it is worked
//     out from the counters each time.
//   * save.data.career = { rank, good, stars, crisis, pending? } is a key of its own: save.data.job
//     is rebuilt every morning (classroom.js newDay) and would lose the counters.
//   * a save from before: the counters are filled in from the workdays at a typical player's rate
//     (1 good session, 2 stars a day, a crisis every 8 days), silently; the 主任 then hands over
//     every rank she has earned in one go, with one letter carrying the bonuses added up.
export const RANKS = [
  { title: '約聘輔導老師', plate: '小咪老師', wage: 40, bonus: 0, need: {} },
  {
    title: '專任輔導老師', plate: '專任 小咪', wage: 45, bonus: 30, need: { days: 5, good: 4 },
    line: '小咪啊，試用期滿了。轉正公文我親自跑了三個處室蓋章，每一間都聊了半小時。恭喜，從今天起是專任了！',
    think: '專任……聽起來好大人。',
  },
  {
    title: '資深輔導老師', plate: '資深 小咪', wage: 51, bonus: 60, need: { days: 15, good: 12, stars: 25 },
    line: '學生的回饋單我都看了，寫你的那幾張字特別多。從今天起你是資深輔導老師，新人有問題就找你。',
    think: '資深的貓。聽起來毛比較多。',
  },
  {
    title: '督導', plate: '督導 小咪', wage: 58, bonus: 100, need: { days: 35, good: 28, stars: 60, crisis: 2, letters: 2 },
    line: '危機來的時候，你每次都接得住。以後實習心理師交給你帶，個案研討也由你主持。別緊張，我會坐旁邊吃便當。',
    think: '督導……換我聽別人怎麼聽了。',
  },
  {
    title: '諮商輔導組組長', plate: '組長 小咪', wage: 66, bonus: 200, need: { days: 70, good: 55, stars: 120, crisis: 5, letters: 6 },
    line: '諮商輔導組的組長，就是你了。陪校長吃飯、開一整天的會，那個我來；學生那邊，交給你。',
    think: '組長。本貓的肉球，責任重大。',
  },
  {
    title: '主任', plate: '主任 小咪', wage: 80, bonus: 300, need: { days: 105, good: 85, stars: 185, crisis: 7, letters: 9 },
    line: '小咪啊，主任的章交給你了。我轉任顧問，位子不搬，這張桌子我坐習慣了。陪校長吃飯？從今天起也是你的事。',
    think: '主任小咪。……陪校長吃飯，有魚嗎？',
  },
];
export const TOP = RANKS.length - 1;
const NEED = {
  days: ['上班', '天'],
  good: ['晤談接住學生', '位'],
  stars: ['班級輔導星星', '顆'],
  crisis: ['妥善處理突發事件', '件'],
  letters: ['學生的感謝信', '封'],
};
const CATCH_UP = '小咪啊，你的升等公文在我桌上壓了好一陣子……不好意思，今天一次補給你。';

export function createCareer({ save, clock, post }) {
  if (!save.data.career) {
    const d = save.data.job?.days || 0;
    save.update({ career: { rank: 0, good: d, stars: d * 2, crisis: Math.floor(d / 8) } });
  }
  const C = () => save.data.career;
  const rank = () => Math.min(TOP, Math.max(0, C().rank | 0));
  const have = (k) => (k === 'days' ? save.data.job?.days || 0 : k === 'letters' ? save.data.alumni?.n || 0 : C()[k] || 0);
  const meets = (r) => Object.entries(RANKS[r].need).every(([k, n]) => have(k) >= n);
  // the rank a promotion is ready for (every step up to it earned), or 0
  function waiting() {
    let r = rank();
    while (r < TOP && meets(r + 1)) r++;
    return r > rank() ? r : 0;
  }
  // the next rank's conditions: [{ text, ok }]
  function rows() {
    if (rank() >= TOP) return [];
    return Object.entries(RANKS[rank() + 1].need).map(([k, n]) => ({ key: k, ok: have(k) >= n, text: `${NEED[k][0]} ${Math.min(have(k), n)}/${n} ${NEED[k][1]}` }));
  }
  // what is still short for the next rank, in a few words ('' at the top or when nothing is)
  function missing() {
    if (rank() >= TOP) return '';
    return Object.entries(RANKS[rank() + 1].need).filter(([k, n]) => have(k) < n).map(([k, n]) => `${NEED[k][0]} ${n - have(k)} ${NEED[k][1]}`).join('、');
  }
  function add(k, n = 1) {
    if (!(k in NEED) || k === 'days' || k === 'letters') return;
    save.update({ career: { ...C(), [k]: (C()[k] || 0) + n } });
  }
  // the hand-over: up to the highest rank earned. The 聘書 with the bonus is owed (pending) until
  // deliver() posts it, so closing the game with the card still open loses nothing.
  let handedAt = -1e9; // this session only: the hand-over is playing (office.js), the card comes next
  function promote() {
    const to = waiting();
    if (!to) return null;
    handedAt = performance.now();
    const from = rank();
    let bonus = 0;
    for (let r = from + 1; r <= to; r++) bonus += RANKS[r].bonus;
    const p = C().pending;
    save.update({ career: { ...C(), rank: to, pending: { from: p ? p.from : from, to, bonus: (p?.bonus || 0) + bonus, day: clock.day } } });
    save.flush();
    return { from, to, bonus, jump: to - from > 1, line: to - from > 1 ? CATCH_UP : RANKS[to].line, think: RANKS[to].think };
  }
  function deliver() {
    const p = C().pending;
    if (!p) return false;
    const t = RANKS[p.to];
    post({
      id: `promo-${p.to}`, title: `聘書：${t.title}`, from: '東吳大學人事室', date: `第 ${p.day || clock.day} 天`,
      body: `林慢慢老師：\n\n自即日起改聘為健康暨諮商中心「${t.title}」，日薪 ${t.wage} 條小魚乾。${p.to - p.from > 1 ? '之前幾次升等的公文一併補發，' : ''}隨信附上升等獎金 ${p.bonus} 條。\n\n主任在公文上多寫了一行：「這隻貓，學生很喜歡。」\n\n東吳大學人事室`,
      gifts: [{ kind: 'fish', n: p.bonus }],
    });
    const c = { ...C() };
    delete c.pending;
    save.update({ career: c });
    save.flush();
    return true;
  }
  return {
    get rank() { return rank(); },
    title: () => RANKS[rank()].title,
    plate: () => RANKS[rank()].plate,
    wage: () => RANKS[rank()].wage,
    next: () => (rank() < TOP ? RANKS[rank() + 1] : null),
    // 討人厭的同事 dump fewer files on a senior cat's desk: 4, then 2 from 資深, 1 for the 組長, and
    // nobody dumps anything on the 主任
    pileCap: () => (rank() >= 5 ? 0 : rank() >= 4 ? 1 : rank() >= 2 ? 2 : 4),
    // the rank the player has been told about: a promotion counts once its card is closed (the 聘書
    // posted), so the achievement does not pop up before the 主任 has finished speaking
    shown: () => (C().pending ? C().pending.from : rank()),
    waiting, rows, missing, add, promote, deliver, have,
    owed: () => !!C().pending,
    // the ceremony of a promotion just taken is still on screen (the letter waits for its card)
    fresh: () => performance.now() - handedAt < 9000,
  };
}
