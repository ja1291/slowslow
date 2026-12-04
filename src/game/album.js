import { CATALOG, CROPS, DISHES, LALA_FOOD, FOOD, SHOPS } from './furniture.js';
import { FINDS } from './pickups.js';
import { iconOf } from './icons.js';
import { img } from './thumbs.js';
import { thumbOf } from './shop.js';

// 圖鑑與成就 (James 2026-12-04): a record of everything the cat has had in its paws, and the
// milestones it has reached. Nothing else in the game has to report here: the album looks at the
// save every couple of seconds (the backpack, the storeroom, what's out in the house, the job, the
// houses) and lights up whatever is new. Entries never go dark again once seen.
//
// save.data.album = { seen: { crop: [...], dish: [...], ... }, ach: { id: game day reached },
//                     claimed: [ids], count: { sessions: n }, last: { sessions: n, day: d } }

const shopNames = (sold) => (sold || []).map((s) => SHOPS[s]?.name).filter(Boolean).join('、');

// ---- what can be collected ----
function buildPages() {
  const crops = Object.entries(CROPS).map(([k, c]) => ({
    id: k, name: c.name, pic: () => iconOf('crop', k),
    // vegetables turn up in the backpack by name; flowers come up as a potted plant (furniture)
    bag: c.kind === 'flower' ? null : c.name, item: c.pot || null,
    hint: `${c.kind === 'flower' ? '花' : '蔬果'}・種 ${c.days} 天。種子在花花植栽店、阿嬤蔬果行，公園也撿得到。`,
  }));
  const dishes = Object.entries(DISHES).map(([k, d]) => ({
    id: k, name: d.name, bag: d.name, pic: () => iconOf('food', k),
    hint: `用瓦斯爐煮。材料：${Object.entries(d.uses).map(([n, c]) => `${n} ${c}`).join('、')}`,
    desc: d.desc,
  }));
  const foods = [
    ...Object.entries(LALA_FOOD).filter(([, f]) => !f.home).map(([k, f]) => ({ id: k, name: f.name, bag: f.name, pic: () => iconOf('food', k), hint: `${shopNames(f.sold) || '店裡'}有賣。`, desc: f.desc })),
    ...Object.entries(FOOD).map(([k, f]) => ({ id: `cat:${k}`, name: f.name, bag: f.name, pic: () => iconOf('food', k), hint: `${shopNames(f.sold) || '店裡'}有賣。`, desc: f.desc })),
  ];
  const finds = FINDS.map((f) => ({ id: f.name, name: f.name, bag: f.name, hint: '路邊的人行道上撿得到。' }));
  const souvenirs = Object.entries(CATALOG).filter(([, it]) => it.souvenir).map(([k, it]) => ({ id: k, name: it.name, item: k, pic: () => thumbOf('item', k), hint: '和拉拉、高市長去旅行帶回來的。', desc: it.desc }));
  const potIds = new Set(Object.values(CROPS).map((c) => c.pot).filter(Boolean));
  const furniture = Object.entries(CATALOG).filter(([k, it]) => !it.souvenir && !potIds.has(k)).map(([k, it]) => ({
    id: k, name: it.name, item: k, desc: it.desc, pic: () => thumbOf('item', k),
    hint: (it.sold || []).length ? `${shopNames(it.sold) || '大遠百的專櫃'}有賣。` : it.starter ? '一開始就有。' : '不是買來的，要靠別的方式得到。',
  }));
  return [
    { key: 'crop', name: '作物', list: crops },
    { key: 'dish', name: '料理', list: dishes },
    { key: 'food', name: '小吃', list: foods },
    { key: 'find', name: '撿到的', list: finds },
    { key: 'souvenir', name: '伴手禮', list: souvenirs },
    { key: 'furniture', name: '家具', list: furniture },
  ];
}

export function createAlbum({ save, clock, home, say, sfx, panel, badge }) {
  const PAGES = buildPages();
  const fresh = !save.data.album;
  if (fresh) save.update({ album: { seen: {}, ach: {}, claimed: [], count: {}, last: {} } });
  const A = () => {
    const a = save.data.album;
    a.seen = a.seen || {}; a.ach = a.ach || {}; a.claimed = a.claimed || []; a.count = a.count || {}; a.last = a.last || {};
    return a;
  };
  const seenOf = (key) => A().seen[key] || (A().seen[key] = []);
  const countSeen = (key) => seenOf(key).length;
  const total = (key) => PAGES.find((p) => p.key === key).list.length;

  // ---- milestones: [id, name, what to do, reward in 小魚乾, reached?] ----
  const job = () => save.data.job || {};
  const houses = () => {
    const out = [save.data.house];
    const r = save.data.realty;
    if (r?.homeData?.house) out.push(r.homeData.house);
    for (const o of Object.values(r?.owned || {})) if (o?.data?.house) out.push(o.data.house);
    if (save.data.basement?.roomData?.house) out.push(save.data.basement.roomData.house);
    return out.filter(Boolean);
  };
  const anyHouse = (f) => houses().some(f);
  const ACH = [
    ['firstPay', '第一份薪水', '完成一天的工作，領到薪水', 10, () => (job().days || 0) >= 1],
    ['work7', '全勤一週', '累計上班 7 天', 40, () => (job().days || 0) >= 7],
    ['work30', '資深輔導老師', '累計上班 30 天', 120, () => (job().days || 0) >= 30],
    ['talk10', '傾聽者', '完成 10 場個別晤談', 30, () => (A().count.sessions || 0) >= 10],
    ['talk50', '學生的靠山', '完成 50 場個別晤談', 100, () => (A().count.sessions || 0) >= 50],
    ['firstWall', '第一面牆', '在家裡砌一段牆', 10, () => anyHouse((h) => (h.walls || []).length >= 1)],
    ['likeHome', '像個家了', '同一間房子有門、有窗，牆也粉刷好', 30, () => anyHouse((h) => (h.doors || []).length >= 1 && (h.windows || []).length >= 1 && h.painted)],
    ['comfort60', '住得舒服', '舒適度到 60', 20, () => home.comfort() >= 60],
    ['comfort150', '捨不得出門', '舒適度到 150', 60, () => home.comfort() >= 150],
    ['crops6', '小農夫', '收成過 6 種作物', 20, () => countSeen('crop') >= 6],
    ['cropsAll', '綠手指', '每一種作物都收成過', 80, () => countSeen('crop') >= total('crop')],
    ['cook3', '開伙了', '煮過 3 道菜', 20, () => countSeen('dish') >= 3],
    ['cookAll', '家常菜大師', '每一道菜都煮過', 80, () => countSeen('dish') >= total('dish')],
    ['food8', '巷口美食家', '吃過 8 種小吃', 20, () => countSeen('food') >= 8],
    ['foodAll', '什麼都吃過', '每一種小吃都買過', 60, () => countSeen('food') >= total('food')],
    ['findAll', '撿寶達人', '路邊的每一種東西都撿過', 30, () => countSeen('find') >= total('find')],
    ['furn20', '布置控', '擁有過 20 種家具', 40, () => countSeen('furniture') >= 20],
    ['trip1', '第一次全家旅行', '帶回第一個伴手禮', 20, () => countSeen('souvenir') >= 1],
    ['trip5', '旅行達人', '收集 5 個伴手禮', 60, () => countSeen('souvenir') >= 5],
    ['landlord', '有殼一族', '買下一間房子或一塊地', 50, () => Object.keys(save.data.realty?.owned || {}).length >= 1],
    ['basement', '地下王國', '蓋好地下室房間或地下停車場', 40, () => !!(save.data.basement?.room || save.data.basement?.garage)],
    ['dresser', '衣櫃滿滿', '擁有 6 件衣服', 20, () => (save.data.wardrobe?.owned || []).length >= 6],
    ['saver', '小富翁', '身上有 500 條小魚乾', 20, () => (save.data.fish || 0) >= 500],
  ];
  const unclaimed = () => ACH.filter(([id]) => A().ach[id] != null && !A().claimed.includes(id)).length;

  // ---- look at the save: anything new? ----
  function scan(quiet = false) {
    const a = A();
    const bag = save.data.bag || {};
    const own = new Set([...Object.keys(save.data.storage || {}).filter((k) => save.data.storage[k] > 0), ...(save.data.homeItems || []).filter((i) => !i.preview).map((i) => i.id)]);
    const fresh2 = [];
    for (const page of PAGES) {
      const seen = seenOf(page.key);
      for (const e of page.list) {
        if (seen.includes(e.id)) continue;
        if ((e.bag && bag[e.bag] > 0) || (e.item && own.has(e.item))) { seen.push(e.id); fresh2.push(e.name); }
      }
    }
    // individual sessions finished (the job only keeps today's count)
    const j = job();
    if (j.day != null) {
      if (a.last.day === j.day && j.sessions > (a.last.sessions || 0)) a.count.sessions = (a.count.sessions || 0) + (j.sessions - a.last.sessions);
      a.last.day = j.day;
      a.last.sessions = j.sessions || 0;
    }
    const got = [];
    for (const [id, name, , , test] of ACH) {
      if (a.ach[id] != null) continue;
      let ok = false;
      try { ok = !!test(); } catch { ok = false; }
      if (ok) { a.ach[id] = clock.day; got.push(name); }
    }
    if (fresh2.length || got.length) {
      save.update({ album: a });
      badge.textContent = unclaimed() ? String(unclaimed()) : '';
      if (panel.classList.contains('show')) render();
      if (!quiet) {
        if (got.length) { sfx?.ding?.(); say(`達成成就「${got.join('」「')}」！到選單的「圖鑑與成就」領獎勵。`); }
        else say(`圖鑑新增：${fresh2.slice(0, 3).join('、')}${fresh2.length > 3 ? ` 等 ${fresh2.length} 樣` : ''}。`);
      }
    }
  }

  // ---- the panel ----
  let tab = 'ach';
  const tabsEl = panel.querySelector('.tabs');
  const listEl = panel.querySelector('.list');
  const footEl = panel.querySelector('footer');
  function claim(id) {
    const a = A();
    const row = ACH.find((r) => r[0] === id);
    if (!row || a.ach[id] == null || a.claimed.includes(id)) return;
    a.claimed.push(id);
    save.update({ album: a });
    save.addFish(row[3]);
    sfx?.ding?.();
    say(`「${row[1]}」的獎勵：${row[3]} 條小魚乾。`);
    badge.textContent = unclaimed() ? String(unclaimed()) : '';
    render();
  }
  function render() {
    const a = A();
    const done = ACH.filter(([id]) => a.ach[id] != null).length;
    const tabs = [['ach', `成就 ${done}/${ACH.length}`], ...PAGES.map((p) => [p.key, `${p.name} ${countSeen(p.key)}/${p.list.length}`])];
    tabsEl.innerHTML = tabs.map(([k, n]) => `<button class="chip tab${k === tab ? ' on' : ''}" data-k="${k}">${n}</button>`).join('');
    tabsEl.querySelectorAll('button').forEach((b) => { b.onclick = () => { tab = b.dataset.k; render(); listEl.scrollTop = 0; }; });
    if (tab === 'ach') {
      // waiting to be claimed first, then still to do, then claimed
      const rank = ([id]) => (a.ach[id] == null ? 1 : a.claimed.includes(id) ? 2 : 0);
      listEl.innerHTML = [...ACH].sort((x, y) => rank(x) - rank(y)).map(([id, name, how, fish]) => {
        const got = a.ach[id] != null;
        const claimed = a.claimed.includes(id);
        return `<li class="shop-item ach${got ? ' got' : ''}"><div><b>${got ? '🏅' : '▫️'} ${name}</b><small>${how}${got ? `・第 ${a.ach[id]} 天達成` : ''}</small></div>${got && !claimed ? `<button class="chip buy" data-id="${id}">領 ${fish} 條</button>` : `<span class="muted">${claimed ? '已領' : `${fish} 條`}</span>`}</li>`;
      }).join('');
      listEl.querySelectorAll('button[data-id]').forEach((b) => { b.onclick = () => claim(b.dataset.id); });
      footEl.textContent = '達成後按「領」拿小魚乾。之前就做到的事，也會自動算進來。';
      return;
    }
    const page = PAGES.find((p) => p.key === tab);
    const seen = seenOf(page.key);
    listEl.innerHTML = page.list.map((e) => (seen.includes(e.id)
      ? `<li class="shop-item entry got${e.pic ? ' with-thumb' : ''}">${e.pic ? img(e.pic()) : ''}<div><b>${e.name}</b>${e.desc ? `<small>${e.desc}</small>` : ''}</div></li>`
      : `<li class="shop-item entry${e.pic ? ' with-thumb' : ''}">${e.pic ? '<span class="thumb none unknown">？</span>' : ''}<div><b>？？？</b><small>${e.hint}</small></div></li>`)).join('');
    footEl.textContent = `第一次拿到就會記進圖鑑。${page.name}：${seen.length} / ${page.list.length}`;
  }
  function show() { scan(true); render(); panel.classList.add('show'); }
  panel.querySelector('.close').onclick = () => panel.classList.remove('show');

  // what the save already holds counts from the start, without a pile of announcements
  scan(true);
  badge.textContent = unclaimed() ? String(unclaimed()) : '';
  save.onChange(() => scan());
  setInterval(() => scan(), 2500);

  return { show, scan, unclaimed, pages: PAGES, achievements: ACH };
}
