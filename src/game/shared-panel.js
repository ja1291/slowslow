// 共享世界 panel (選單 → 🌏 共享世界, James 2026-12-05): make a world and hand out its code, join
// a friend's with theirs, see who owns which district, send a present. See shared.js.
import { DISTRICTS } from './civic.js';
import { GIFTS_PER_DAY, MAX_PLAYERS } from './shared.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createSharedPanel({ shared, civic, save, panel, say = () => {}, login = () => {}, homeMove = null }) {
  const list = panel.querySelector('.shop-list');
  const foot = panel.querySelector('footer');
  panel.querySelector('.close').onclick = () => panel.classList.remove('show');
  let notice = '';
  let busy = false;
  let leaving = false;
  let lost; // undefined: not asked yet
  const tell = (t) => { notice = t; render(); };
  function row(title, desc, buttons = [], extra = '') {
    const li = document.createElement('li');
    li.className = 'shop-item';
    li.innerHTML = `<div><b>${title}</b><small>${desc}</small>${extra}</div>`;
    const box = document.createElement('span');
    box.className = 'btns';
    for (const [label, fn, primary] of buttons) {
      const b = document.createElement('button');
      b.className = `chip${primary ? ' buy' : ''}`;
      b.textContent = label;
      b.disabled = busy;
      b.onclick = fn;
      box.appendChild(b);
    }
    li.appendChild(box);
    list.appendChild(li);
    return li;
  }
  const field = (id, ph, max, val = '') => `<input id="${id}" class="world-in" maxlength="${max}" placeholder="${ph}" value="${esc(val)}">`;
  const val = (id) => panel.querySelector(`#${id}`)?.value || '';
  async function run(p) {
    busy = true;
    render();
    try { return await p; } finally { busy = false; }
  }
  const dName = (d) => DISTRICTS[d]?.name || d;
  const ago = (t) => { if (!t) return '還沒上線過'; const m = Math.round((Date.now() - t) / 60000); return m < 5 ? '現在在線上' : m < 60 ? `${m} 分鐘前在線上` : m < 1440 ? `${Math.round(m / 60)} 小時前在線上` : `${Math.round(m / 1440)} 天前在線上`; };

  function render() {
    if (!panel.classList.contains('show')) return;
    list.innerHTML = '';
    if (notice) row(`⚠️ ${esc(notice)}`, '', [['知道了', () => { notice = ''; render(); }, false]]);
    if (!shared.active) {
      row('兩個人、同一座城市', `每一區只屬於一個人：誰先在那一區捐款就是誰的。對方蓋好的地方你都能去逛、去用，但不能蓋。小魚乾、股票、房子、家人都各自一份。時間各走各的，離線就停。一個世界最多 ${MAX_PLAYERS} 人。`);
      if (!shared.signedIn) { row('先用 Google 登入', '共享世界要用 Google 帳號，兩個人各用自己的帳號。', [['用 Google 登入', () => login(), true]]); return; }
      // this account is still in a world this save has lost (James 2026-12-06): one button back
      if (lost === undefined) { lost = null; shared.lost().then((l) => { lost = l; if (l) render(); }); }
      if (lost) row(`🔌 連回共享世界${lost.partner ? `（和${esc(lost.partner)}）` : ''}`, '這個 Google 帳號還在這個共享世界裡，只是這份存檔沒有記到。按一下就連回去，區、建設都照舊。', [['連回去', async () => {
        const r = await run(shared.rejoin(lost.wid, lost.world));
        if (r.ok) { lost = undefined; say(r.partner ? `連回共享世界了！又看得到${r.partner}了。` : '連回共享世界了！'); notice = ''; render(); } else tell(r.why);
      }, true]]);
      row('建立我的世界', `拿到邀請碼傳給朋友。你的存檔不會變，你已經捐過的區都算你的。${field('world-name1', '你的名字（對方會看到）', 12, save.data.shared?.name || '')}`, [['建立，拿邀請碼', async () => {
        const r = await run(shared.create(val('world-name1'), civic.myDistricts()));
        if (r.ok) { say(`共享世界建好了！邀請碼是 ${r.code}`); notice = ''; render(); } else tell(r.why);
      }, true]]);
      row('加入朋友的世界', `要用新的存檔（新的 Google 帳號從頭開始）。你會從朋友還沒蓋的區開始，第一區一開始就開放、建設半價。${field('world-name2', '你的名字（對方會看到）', 12)}${field('world-code', '6 碼邀請碼', 8)}`, [['加入', async () => {
        const r = await run(shared.join(val('world-code'), val('world-name2'), civic.canJoin));
        if (r.ok && r.back) { say('連回共享世界了！'); notice = ''; render(); } else if (r.ok) { say(r.starter ? `加入共享世界了！${dName(r.starter)}是我的第一區，去看看吧。` : '加入共享世界了！'); notice = ''; render(); } else tell(r.why);
      }, true]]);
      foot.textContent = '';
      return;
    }
    const p = shared.partner;
    const code = shared.code;
    if (!p) {
      row(`邀請碼：${esc(code || '……')}`, `把這 6 個字傳給朋友。朋友用自己的 Google 帳號開新存檔，在「🌏 共享世界」輸入就能加入。`, code ? [['複製', () => { navigator.clipboard?.writeText(code).then(() => say('邀請碼複製好了，貼給朋友吧。'), () => {}); }, true]] : []);
    } else {
      row(`👥 ${esc(p.name)}`, `${ago(p.seen)}${p.day ? `・他的遊戲第 ${p.day} 天` : ''}`);
    }
    const claims = shared.claims;
    const ds = Object.keys(claims).filter((d) => !d.startsWith('house_')); // (house_<id>: who bought a house, main.js)
    const mine = ds.filter((d) => claims[d] === shared.myUid());
    const theirs = ds.filter((d) => claims[d] !== shared.myUid());
    row('我的區', mine.length ? mine.map(dName).join('、') : '還沒有（在一個沒人蓋的區捐款，那一區就是你的）');
    if (p) row(`${esc(p.name)}的區`, theirs.length ? theirs.map(dName).join('、') : '還沒有');
    if (!shared.signedIn) row('目前沒有登入 Google', '對方的建設先照上次看到的樣子。登入後會再更新。', [['用 Google 登入', () => login(), true]]);
    // a present from the backpack
    if (p) {
      const left = GIFTS_PER_DAY - shared.sentToday();
      const bag = Object.entries(save.data.bag || {}).filter(([, n]) => n > 0);
      row(`🎁 送禮給${esc(p.name)}`, `從背包挑一樣寄到對方的信箱，每天 ${GIFTS_PER_DAY} 次（今天還能送 ${Math.max(0, left)} 次）。${field('world-note', '想說的話（可以不寫）', 60)}`);
      if (!bag.length) row('', '背包是空的，去街上撿點東西吧。');
      for (const [key, n] of bag.slice(0, 30)) {
        row(esc(key), `背包裡有 ${n} 個`, left > 0 ? [['送 1 個', () => gift(key, 1), false], ...(n >= 5 ? [['送 5 個', () => gift(key, 5), false]] : [])] : []);
      }
    }
    // 你的第一區是永和: the 三合院 can move there too (James 2026-12-06「在永和蓋一條家的街」)
    const mv = homeMove?.(shared.starter);
    if (mv) row(`🏡 把家搬到${mv.name}`, `三合院和旁邊那排商店會整個搬到${mv.name}，家裡的家具、菜圃、院子的布置都跟著搬。車子和機車會停回新家門口。`, [['搬家', () => mv.go(), true]]);
    if (leaving) {
      row('確定要離開共享世界？', '這個存檔會回到一個人玩：對方的建設不會再顯示，你蓋的東西都還在。世界裡已經登記的區不會改。', [['確定離開', () => { leaving = false; shared.leave(); say('離開共享世界了。'); render(); }, true], ['取消', () => { leaving = false; render(); }, false]]);
    } else row('', '', [['離開共享世界', () => { leaving = true; render(); }, false]]);
    foot.textContent = '對方的建設會照他最後一次上線的樣子出現在城裡；他不在線上時，他的工程會暫停。';
  }
  async function gift(key, n) {
    const r = await run(shared.sendGift(key, n, val('world-note')));
    if (r.ok) { say(`把${key} ×${r.n} 寄給${shared.partner?.name || '朋友'}了。`); notice = ''; render(); } else tell(r.why);
  }
  return {
    open() { notice = ''; leaving = false; if (!shared.active) lost = undefined; panel.classList.add('show'); render(); },
    render,
  };
}
