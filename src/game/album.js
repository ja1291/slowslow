import { CATALOG, CROPS, DISHES, LALA_FOOD, FOOD, SHOPS, seedName, FERTILIZER } from './furniture.js';
import { FIXED_DOORS } from './build.js';
import { giftName } from './mail.js';
import { iconByName } from './icons.js';
import { FINDS } from './pickups.js';
import { iconOf } from './icons.js';
import { img } from './thumbs.js';
import { thumbOf } from './shop.js';
import { CLOTHES, CAT_WEAR, SLOT_NAMES, STYLE_NAMES } from './wardrobe.js';
import { SPOTS, STRAYS, STRAY_DOGS } from './explore.js';
import { FISH } from './fishing.js';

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
    ...Object.entries(LALA_FOOD).filter(([, f]) => !f.home || f.festival).map(([k, f]) => ({ id: k, name: f.name, bag: f.name, pic: () => iconOf('food', k), hint: f.festival ? `${f.festival}限定。` : `${shopNames(f.sold) || '店裡'}有賣。`, desc: f.desc })),
    ...Object.entries(FOOD).map(([k, f]) => ({ id: `cat:${k}`, name: f.name, bag: f.name, pic: () => iconOf('food', k), hint: `${shopNames(f.sold) || '店裡'}有賣。`, desc: f.desc })),
  ];
  const finds = FINDS.map((f) => ({ id: f.name, name: f.name, bag: f.name, hint: '路邊的人行道上撿得到。' }));
  const souvenirs = Object.entries(CATALOG).filter(([, it]) => it.souvenir).map(([k, it]) => ({ id: k, name: it.name, item: k, pic: () => thumbOf('item', k), hint: '和拉拉、高市長去旅行帶回來的。', desc: it.desc }));
  const potIds = new Set(Object.values(CROPS).map((c) => c.pot).filter(Boolean));
  const furniture = Object.entries(CATALOG).filter(([k, it]) => !it.souvenir && !potIds.has(k)).map(([k, it]) => ({
    id: k, name: it.name, item: k, desc: it.desc, pic: () => thumbOf('item', k),
    hint: (it.sold || []).length ? `${shopNames(it.sold) || '大遠百的專櫃'}有賣。` : it.starter ? '一開始就有。' : '不是買來的，要靠別的方式得到。',
  }));
  // clothes and the cat's accessories (James 2026-12-04, with the 學士帽): counted once they're in
  // the wardrobe
  const wear = [
    ...Object.entries(CAT_WEAR).map(([k, c]) => ({ id: k, name: c.name, worn: k, desc: c.desc, pic: () => thumbOf('catWear', k), hint: c.gift ? '小咪的配件。店裡買不到，只在信箱的禮物裡出現過。' : '小咪的配件。大遠百 2F「小咪的衣櫥」有賣。' })),
    ...Object.entries(CLOTHES).map(([k, c]) => ({ id: k, name: c.name, worn: k, desc: c.desc, pic: () => thumbOf('clothes', k), hint: `${SLOT_NAMES[c.slot]}。大遠百 2F 的${c.shop === 'shoes' ? '鞋店' : `${STYLE_NAMES[c.style]}服飾`}有賣。` })),
  ];
  // 探索 (James 2026-12-05): the secret places found, and the street cats made friends with
  const KIND = { garden: '藏在巷子裡的小地方', roof: '要爬上去才看得到', river: '在河邊' };
  const spots = SPOTS.map((s) => ({ id: s.id, name: s.name, desc: s.desc, flag: (ex) => (ex.spots || []).includes(s.id), hint: `${KIND[s.kind]}。街貓朋友會帶路。` }));
  const AREA = (id) => ({ gardenHome: '金門街', roofHome: '金門街', riverHome: '浮洲河堤', gardenLin: '林家花園', roofStation: '板橋車站', gardenTemple: '新莊老街', roofXinzhuang: '新莊體育館', riverXinzhuang: '新莊河濱', gardenSCU: '外雙溪', riverSCU: '外雙溪' }[id] || '街上');
  const strays = STRAYS.map((c) => ({ id: c.id, name: `街貓・${c.name}`, desc: c.desc, flag: (ex) => !!ex.cats?.[c.id]?.friend, hint: `常在${AREA(c.near)}一帶出沒。餵牠三天就會變成朋友。` }));
  const dogs = STRAY_DOGS.map((c) => ({ id: c.id, name: `街狗・${c.name}`, desc: c.desc, flag: (ex) => !!ex.cats?.[c.id]?.friend, hint: `常在${AREA(c.near)}一帶出沒。分牠三天吃的就會變成朋友。` }));
  // 魚種圖鑑 (James 2026-12-05 河堤釣魚): every species once it's been caught (fishing.js)
  const WATER = { home: '浮洲大漢溪', xinzhuang: '新莊河濱', scu: '外雙溪' };
  const fish = FISH.map((f) => ({
    id: f.id, name: f.name, fished: f.name, pic: () => iconOf('fish', f.id),
    desc: `${f.desc}（${f.where.map((w) => WATER[w]).join('、')}・${f.cm[0]}–${f.cm[1]} 公分）`,
    hint: `在${f.where.map((w) => WATER[w]).join('、')}的河堤釣得到。${f.hard >= 3 ? '很少見，力氣也很大。' : ''}`,
  }));
  // the secret places by kind, for the achievements
  const spotsOf = (kind) => SPOTS.filter((s) => s.kind === kind).map((s) => s.id);
  return [
    { key: 'spot', name: '祕密景點', list: spots },
    { key: 'fish', name: '魚種', list: fish },
    { key: 'stray', name: '街貓朋友', list: strays },
    { key: 'dog', name: '街狗朋友', list: dogs },
    { key: 'crop', name: '作物', list: crops },
    { key: 'dish', name: '料理', list: dishes },
    { key: 'food', name: '小吃', list: foods },
    { key: 'find', name: '撿到的', list: finds },
    { key: 'souvenir', name: '伴手禮', list: souvenirs },
    { key: 'furniture', name: '家具', list: furniture },
    { key: 'wear', name: '衣服配件', list: wear },
  ];
}

export function createAlbum({ save, clock, home, say, sfx, panel, badge, give }) {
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
  const kindSeen = (kind) => seenOf('spot').filter((id) => SPOTS.find((s) => s.id === id)?.kind === kind).length;
  const spotsOf = (kind) => SPOTS.filter((s) => s.kind === kind);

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
  // (a 施工預覽 in progress is not built yet: look at the house as it stood before the preview)
  const real = (h) => { if (!h?.draftOf) return h; try { return JSON.parse(h.draftOf); } catch { return h; } };
  const most = (f) => Math.max(0, ...houses().map((h) => f(real(h))));
  // the 三合院 comes with one doorway of its own (FIXED_DOORS): that is a door too
  const doorsOf = (h) => (h.doors || []).length + (h.noFixed ? 0 : FIXED_DOORS.length);
  // 門、窗、粉刷 of the house that is furthest along
  const homeParts = () => {
    let best = [false, false, false];
    for (const h0 of houses()) {
      const h = real(h0);
      const parts = [doorsOf(h) >= 1, (h.windows || []).length >= 1, !!h.painted];
      if (parts.filter(Boolean).length > best.filter(Boolean).length) best = parts;
    }
    return best;
  };
  const days = () => job().days || 0;
  const setsDone = () => save.data.setsDone || [];
  // rewards fit the field (James 2026-12-04): building and decorating give building materials,
  // planting gives seeds and fertiliser, cooking and eating give vegetables and fruit; work, travel
  // and saving stay 小魚乾
  const mat = (key, n) => ({ kind: 'mat', key, n });
  const item = (key, n) => ({ kind: 'item', key, n });
  const seed = (k, n) => item(seedName(k), n);
  const crop = (k, n) => item(CROPS[k].name, n);
  // [id, name, what to do, 小魚乾, progress: () => [now, goal, what is still missing?], other rewards]
  const ACH = [
    ['firstPay', '第一份薪水', '完成一天的工作，領到薪水', 10, () => [days(), 1]],
    ['work7', '全勤一週', '累計上班 7 天', 40, () => [days(), 7]],
    ['work30', '資深輔導老師', '累計上班 30 天', 120, () => [days(), 30]],
    ['talk10', '傾聽者', '完成 10 場個別晤談', 30, () => [A().count.sessions || 0, 10]],
    ['talk50', '學生的靠山', '完成 50 場個別晤談', 100, () => [A().count.sessions || 0, 50]],
    ['firstWall', '第一面牆', '在家裡自己砌一段牆', 0, () => [most((h) => (h.walls || []).length), 1], [mat('brick', 10), mat('cement', 5)]],
    ['likeHome', '像個家了', '同一間房子有門、有窗，牆也粉刷好', 0, () => {
      const parts = homeParts();
      return [parts.filter(Boolean).length, 3, ['門', '窗戶', '粉刷'].filter((_, k) => !parts[k]).join('、')];
    }, [mat('wood', 15), mat('glass', 4), mat('cement', 10)]],
    ['comfort60', '住得舒服', '舒適度到 60', 0, () => [Math.round(home.comfort()), 60], [mat('wood', 20), mat('brick', 10)]],
    ['comfort150', '捨不得出門', '舒適度到 150', 0, () => [Math.round(home.comfort()), 150], [mat('wood', 30), mat('brick', 30), mat('cement', 20)]],
    // 主題套組 (James 2026-12-04): a whole series out in one room
    ['setRetro', '阿嬤家的味道', '湊齊「復古台味套組」', 0, () => [setsDone().includes('retro') ? 1 : 0, 1], [mat('wood', 15), mat('brick', 10)]],
    ['setWafu', '和室時光', '湊齊「和室套組」', 0, () => [setsDone().includes('wafu') ? 1 : 0, 1], [mat('wood', 25), mat('paint', 5)]],
    ['setCat', '貓咪遊樂場', '湊齊「貓咪遊樂場」套組', 0, () => [setsDone().includes('catPark') ? 1 : 0, 1], [mat('wood', 15), mat('cement', 5)]],
    ['setEuro', '小咪的宮殿', '湊齊「歐式宮廷套組」', 0, () => [setsDone().includes('euro') ? 1 : 0, 1], [mat('glass', 15), mat('cement', 20), mat('paint', 10)]],
    ['crops6', '小農夫', '收成過 6 種作物', 0, () => [countSeen('crop'), 6], [seed('tomato', 3), seed('corn', 3), item(FERTILIZER.name, 3)]],
    ['cropsAll', '綠手指', '每一種作物都收成過', 0, () => [countSeen('crop'), total('crop')], [seed('strawberry', 4), seed('pumpkin', 4), seed('watermelon', 4), item(FERTILIZER.name, 6)]],
    ['cook3', '開伙了', '煮過 3 道菜', 0, () => [countSeen('dish'), 3], [crop('tomato', 4), crop('scallion', 4), crop('cabbage', 2)]],
    ['cookAll', '家常菜大師', '每一道菜都煮過', 0, () => [countSeen('dish'), total('dish')], [crop('pumpkin', 3), crop('corn', 4), crop('eggplant', 4), crop('strawberry', 3), crop('watermelon', 3)]],
    ['food8', '巷口美食家', '吃過 8 種小吃', 0, () => [countSeen('food'), 8], [crop('strawberry', 2), crop('watermelon', 1)]],
    ['foodAll', '什麼都吃過', '每一種小吃都買過', 20, () => [countSeen('food'), total('food')], [crop('strawberry', 4), crop('watermelon', 2), crop('corn', 4)]],
    ['spot3', '小小探險家', '找到 3 個祕密景點', 15, () => [countSeen('spot'), 3]],
    ['spotAll', '城市的祕密', '每一個祕密景點都找到了', 60, () => [countSeen('spot'), total('spot')]],
    ['spotGarden', '巷弄裡的花園', '找到每一個藏在巷子裡的小花園', 20, () => [kindSeen('garden'), spotsOf('garden').length]],
    ['spotRoof', '屋頂上的貓', '爬上每一個老屋頂', 25, () => [kindSeen('roof'), spotsOf('roof').length]],
    ['spotRiver', '河堤散步', '找到每一個河邊的祕密景點', 20, () => [kindSeen('river'), spotsOf('river').length]],
    ['stray1', '第一個街貓朋友', '和一隻街貓變成朋友', 10, () => [countSeen('stray'), 1]],
    ['stray5', '貓緣很好', '和 5 隻街貓變成朋友', 25, () => [countSeen('stray'), 5]],
    ['strayAll', '街貓的老大', '10 隻街貓都是朋友', 60, () => [countSeen('stray'), total('stray')]],
    ['dog1', '第一個街狗朋友', '和一隻街狗變成朋友', 10, () => [countSeen('dog'), 1]],
    ['dog4', '狗狗也喜歡我', '和 4 隻街狗變成朋友', 25, () => [countSeen('dog'), 4]],
    ['dogAll', '貓狗一家親', '8 隻街狗都是朋友', 50, () => [countSeen('dog'), total('dog')]],
    // 河堤釣魚 (James 2026-12-05)
    ['fish1', '第一條魚', '在河堤釣到一條魚', 10, () => [countSeen('fish'), 1]],
    ['fish6', '小小釣手', '釣到 6 種不同的魚', 25, () => [countSeen('fish'), 6]],
    ['fishAll', '河川博物學家', '魚種圖鑑全部集滿', 60, () => [countSeen('fish'), total('fish')]],
    ['fish30', '釣魚達人', '總共釣到 30 條魚', 30, () => [Object.values(save.data.fishing?.caught || {}).reduce((a, b) => a + b, 0), 30]],
    ['findAll', '撿寶達人', '路邊的每一種東西都撿過', 20, () => [countSeen('find'), total('find')], [item(FERTILIZER.name, 4)]],
    ['furn20', '布置控', '擁有過 20 種家具', 0, () => [countSeen('furniture'), 20], [mat('wood', 30), mat('glass', 6)]],
    ['trip1', '第一次全家旅行', '帶回第一個伴手禮', 20, () => [countSeen('souvenir'), 1]],
    ['trip5', '旅行達人', '收集 5 個伴手禮', 60, () => [countSeen('souvenir'), 5]],
    ['landlord', '有殼一族', '買下一間房子或一塊地', 0, () => [Object.keys(save.data.realty?.owned || {}).length, 1], [mat('brick', 40), mat('cement', 30)]],
    ['basement', '地下王國', '蓋好地下室房間或地下停車場', 0, () => [save.data.basement?.room || save.data.basement?.garage ? 1 : 0, 1], [mat('cement', 30), mat('wood', 20)]],
    ['dresser', '衣櫃滿滿', '擁有 6 件衣服', 20, () => [(save.data.wardrobe?.owned || []).length, 6]],
    ['saver', '小富翁', '身上有 500 條小魚乾', 20, () => [Math.floor(save.data.fish || 0), 500]],
  ];
  const rewardsOf = (row) => [...(row[3] ? [{ kind: 'fish', n: row[3] }] : []), ...(row[5] || [])];
  const rewardText = (row) => rewardsOf(row).map(giftName).join('、');
  const rewardHtml = (row) => rewardsOf(row).map((g) => {
    const name = giftName(g);
    const pic = g.kind === 'fish' ? '' : iconByName(name.replace(/ ×\d+$/, ''));
    return `<span class="rw">${pic ? `<img class="thumb mini" src="${pic}" alt="">` : g.kind === 'fish' ? '🐟' : ''}${name}</span>`;
  }).join('');
  const progress = (row) => {
    try { const [now, goal, miss] = row[4](); return [Math.max(0, Math.min(goal, now || 0)), goal, miss || '']; } catch { return [0, 1, '']; }
  };
  const unclaimed = () => ACH.filter(([id]) => A().ach[id] != null && !A().claimed.includes(id)).length;

  // ---- look at the save: anything new? ----
  function scan(quiet = false) {
    const a = A();
    const bag = save.data.bag || {};
    const own = new Set([...Object.keys(save.data.storage || {}).filter((k) => save.data.storage[k] > 0), ...(save.data.homeItems || []).filter((i) => !i.preview).map((i) => i.id)]);
    const worn = new Set(save.data.wardrobe?.owned || []);
    const fresh2 = [];
    for (const page of PAGES) {
      const seen = seenOf(page.key);
      for (const e of page.list) {
        if (seen.includes(e.id)) continue;
        if ((e.bag && bag[e.bag] > 0) || (e.item && own.has(e.item)) || (e.worn && worn.has(e.worn)) || (e.flag && e.flag(save.data.explore || {})) || (e.fished && save.data.fishing?.caught?.[e.fished] > 0)) { seen.push(e.id); fresh2.push(e.name); }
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
    for (const row of ACH) {
      const [id, name] = row;
      if (a.ach[id] != null) continue;
      const [now, goal] = progress(row);
      if (now >= goal) { a.ach[id] = clock.day; got.push(name); }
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
    for (const g of rewardsOf(row)) give(g);
    sfx?.ding?.();
    say(`「${row[1]}」的獎勵：${rewardText(row)}。`);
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
      const wait = unclaimed();
      const head = `<li class="ach-sum"><b>已完成 ${done} / ${ACH.length}</b><span class="bar"><i style="width:${Math.round((done / ACH.length) * 100)}%"></i></span><small>${wait ? `有 ${wait} 個獎勵還沒領` : done === ACH.length ? '全部達成了！' : `還有 ${ACH.length - done} 個等你完成`}</small></li>`;
      listEl.innerHTML = head + [...ACH].sort((x, y) => rank(x) - rank(y)).map((row) => {
        const [id, name, how] = row;
        const got = a.ach[id] != null;
        const claimed = a.claimed.includes(id);
        // how far along: 已完成／總數 (James 2026-12-04)
        const [now, goal, miss] = got ? [0, 0, ''] : progress(row);
        const prog = got || goal <= 1 ? '' : `<small class="prog"><span class="bar"><i style="width:${Math.round((now / goal) * 100)}%"></i></span>${now} / ${goal}${miss ? `・還差${miss}` : ''}</small>`;
        return `<li class="shop-item ach${got ? ' got' : ''}"><div><b>${got ? '🏅' : '▫️'} ${name}</b><small>${how}${got ? `・第 ${a.ach[id]} 天達成` : ''}</small>${prog}${claimed ? '' : `<small class="rws">獎勵：${rewardHtml(row)}</small>`}</div>${got && !claimed ? `<button class="chip buy" data-id="${id}">領取</button>` : `<span class="muted">${claimed ? '已領' : ''}</span>`}</li>`;
      }).join('');
      listEl.querySelectorAll('button[data-id]').forEach((b) => { b.onclick = () => claim(b.dataset.id); });
      footEl.textContent = '達成後按「領取」拿獎勵。之前就做到的事，也會自動算進來。';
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
