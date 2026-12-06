import { levelReq } from './homelevel.js';
import { HOUSE_GRADES } from './realty.js';
import { CATALOG, SHOPS, STYLES, FOOD, LALA_FOOD, MATERIALS, CROPS, seedName, FERTILIZER } from './furniture.js';
import { MODELS } from './vehicles.js';
import { GEO } from './city.js';
import * as THREE from 'three';
import { snap, img } from './thumbs.js';
import { CLOTHES, CAT_WEAR, STYLE_NAMES, SLOT_NAMES, PERSON_SLOTS, CAT_SLOTS, dressLook, catWear, MANNEQUIN } from './wardrobe.js';
import { buildPerson } from './lala.js';
import { iconOf, swatchOf } from './icons.js';
import { floorSample } from './build.js';
import { wallSample } from './home.js';

// thumbnails of what's on sale (James 2026-12-04): each item's real model, rendered once
export function thumbOf(kind, key) {
  if (kind === 'item') return snap(`i:${key}`, () => { const g = new THREE.Group(); CATALOG[key].build(g); return g; });
  if (kind === 'clothes') {
    const c = CLOTHES[key];
    let parts = null;
    return snap(`c:${key}`, () => { const L = buildPerson(dressLook(MANNEQUIN, { [c.slot]: key })); parts = L; return L.group; }, {
      focus: () => (c.onepiece ? [parts.torso, parts.legs.parent] : c.slot === 'top' ? parts.torso : c.slot === 'bottom' ? parts.legs.parent : c.slot === 'shoes' ? parts.legs : parts.head),
      angle: c.slot === 'shoes' ? 0.9 : c.slot === 'face' ? 0.3 : 0.35, tilt: c.slot === 'hat' ? 0.3 : c.slot === 'face' ? 0.08 : 0.2, pad: c.slot === 'shoes' ? 1.1 : c.slot === 'face' ? 0.95 : 1.15,
    });
  }
  if (kind === 'catWear') return snap(`w:${key}`, () => { const head = new THREE.Group(); const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshLambertMaterial({ color: '#c9c6c0' })); ball.scale.set(0.56, 0.47, 0.46); head.add(ball); catWear(head).set({ [CAT_WEAR[key].slot]: key }); return head; }, { angle: 0.5, tilt: 0.3, pad: 1.0 });
  return '';
}
const STARS = (n) => '★'.repeat(n || 1);
export const styleTag = (o) => (o.style ? `${{ ...STYLE_NAMES, eu: '歐式' }[o.style]}・${STARS(o.tier)}` : '');

// The shop panel: buy furniture, floors and wallpaper with 小魚乾. Furniture is delivered home
// (into storage); floors and wallpaper are yours to switch to in 布置.

export function createShop({ panel, list, title, balance, close, save, home, say, garage = null, homeLevel = null }) {
  let current = null;
  // 對折 at the storefronts the player funded (James 2026-12-05 gave 8折; James 2026-12-07: 8折 left
  // decimals, so 對折 instead and every price a whole number, 四捨五入: 2 → 1, 3 → 2)
  const off = () => (SHOPS[current]?.funded ? 0.5 : 1);
  const cost = (p) => Math.round(p * off());
  const tag = (p) => (off() < 1 ? `對折 ${cost(p)} 條（原價 ${p}）` : `售價 ${p} 條`);
  let realty = null; // set once the real estate is up (James 2026-12-04)
  let headlines = null; // 房價指數 (James 2026-12-06, headlines.js)
  let seller = null; // 賣房子 (James 2026-12-06, sell.js)
  let selling = null; // the house whose sale card is open
  let landlord = null; // 當房東 (James 2026-12-05)
  let bank = null; // 阿咪銀行 房貸 (James 2026-12-05)
  const owned = (kind, key) => (kind === 'floor' ? save.data.styles.ownedFloor : save.data.styles.ownedWall).includes(key);

  function row(name, desc, price, can, label, onBuy, thumb = null) {
    const li = document.createElement('li');
    li.className = 'shop-item' + (thumb !== null ? ' with-thumb' : '');
    li.innerHTML = `${thumb !== null ? img(thumb) : ''}<div><b>${name}</b><small>${desc}</small></div>`;
    const btn = document.createElement('button');
    btn.className = 'chip buy';
    btn.textContent = label;
    btn.disabled = !can;
    btn.onclick = onBuy;
    li.appendChild(btn);
    list.appendChild(li);
  }
  function head(text) {
    const li = document.createElement('li');
    li.className = 'shop-head';
    li.textContent = text;
    list.appendChild(li);
  }

  // 賣房子 (James 2026-12-06): a 賣出 button under the row of a place the cat owns, and a card with
  // the sum (市價, 仲介費 4%, 轉手稅 by days held, 房貸 cleared first, what comes to the cat)
  // (James 2026-12-06「我再慢慢房屋沒看到販售按鈕」: the button sat small under the house's row in the
  // long list of every house for sale; now the places the cat owns come first, each its own 賣出 row)
  function sellParts(p) {
    const no = seller.why(p.id);
    const q0 = seller.quote(p.id);
    const open = selling === p.id;
    row(p.name, no ? `不能賣：${no}` : `市價 ${q0.value} 條・實拿約 ${q0.net} 條${q0.rate && q0.tax ? `・持有 ${q0.held} 天，轉手稅 ${Math.round(q0.rate * 100)}%` : ''}`, q0.value, !no, open ? '收起' : '賣出', () => { selling = open ? null : p.id; render(); });
    const li = list.lastElementChild;
    li.querySelector('button')?.classList.add('sell-btn');
    if (!open || no) return;
    const q = q0;
    const card = document.createElement('li');
    card.className = 'shop-item sell-card';
    const line = (k, v, cls = '') => `<tr class="${cls}"><th>${k}</th><td>${v}</td></tr>`;
    const heldTxt = q.held == null ? '很久以前買的' : `持有 ${q.held} 天`;
    card.innerHTML = `<div><b>賣出 ${q.name}</b><table class="sell-sum">
      ${line(`市價${q.shell ? '（含外殼）' : ''}${q.rooms ? `＋加蓋房間 8 成 ${q.rooms}` : ''}`, `${q.value} 條`)}
      ${line('仲介費 4%', `−${q.fee}`)}
      ${line(`轉手稅（${heldTxt}，${q.rate ? `賺的 ${q.gain} 條扣 ${Math.round(q.rate * 100)}%` : q.gain ? '滿 21 天不扣' : '沒有賺'}）`, q.tax ? `−${q.tax}` : '0')}
      ${q.debt ? line('先還清這間的房貸', `−${q.debt}`) : ''}
      ${line('實拿', `${q.net} 條`, 'net')}
    </table><small>${q.paid != null ? `當初買 ${q.paid} 條。` : ''}${q.rate ? '未滿 7 天轉手稅 50%、7–20 天 25%、滿 21 天不扣。' : ''}${q.let ? '房客跟著新屋主，今天早上的房租照收。' : ''}屋裡的家具會收進三合院的倉庫。</small></div>`;
    const ok = document.createElement('button');
    ok.className = 'chip buy danger';
    ok.textContent = `確定賣出（實拿 ${q.net}）`;
    ok.onclick = () => {
      const r = seller.sell(p.id);
      selling = null;
      if (r) say(`${r.name}賣掉了，拿到 ${r.net} 條小魚乾。${r.moved ? `屋裡的 ${r.moved} 件家具收進三合院的倉庫了。` : ''}`);
      render();
    };
    card.appendChild(ok);
    li.after(card);
  }

  function render() {
    if (!current) return;
    const fish = save.data.fish;
    title.textContent = SHOPS[current].name;
    balance.textContent = `持有小魚乾 ${fish}`;
    list.innerHTML = '';
    const groups = [['furniture', '家具'], ['small', '小東西（可以放在桌上）'], ['wall', '掛在牆上']];
    for (const [cat, label] of groups) {
      const items = Object.entries(CATALOG).filter(([, it]) => (it.sold || []).includes(current) && (it.cat || 'furniture') === cat);
      if (!items.length) continue;
      head(label);
      for (const [id, it] of items) {
        const n = home.count(id);
        // 家的等級 (James 2026-12-05): the finest pieces wait for a home that's ready for them
        const req = levelReq(id);
        const locked = homeLevel && homeLevel.level() < req;
        row(it.name, `${styleTag(it) ? `${styleTag(it)}・` : ''}${it.desc}${n ? `・持有 ${n}` : ''}・舒適度 +${it.points || 0}${locked ? `・家的等級 Lv${req} 才賣` : ''}`, it.price, !locked && fish >= it.price, locked ? `Lv${req} 解鎖` : `售價 ${it.price} 條`, () => buy(id), thumbOf('item', id));
      }
    }
    const vk = SHOPS[current].vehicles;
    const farmShopFoot = (k) => (SHOPS[k].farm ? '種子和肥料放進背包；公園每天也撿得到幾包。菜圃在三合院右邊。' : '');
    const foot = document.getElementById('shop-foot');
    if (foot) foot.textContent = (SHOPS[current].funded ? '這家店是你捐的，買東西一律對折。' : '') + ((SHOPS[current].realty ? '房子和地都在地圖上標「售」。買了可以請家人搬過去，或直接按「出租」租出去（不用先搬進去）；也可以在選單設定停車的家。' : '') || (SHOPS[current].stall ? '家人肚子餓時會傳訊息點餐，買回家走到他們旁邊就能一起吃。' : '') || (SHOPS[current].clothes ? (SHOPS[current].clothes === 'cat' ? '在選單的「換衣服」幫小咪戴上。' : SHOPS[current].clothes === 'glasses' ? '家人的：回家走到拉拉或高市長旁邊選「換衣服」。小咪的：選單的「換衣服」。' : '回家走到拉拉或高市長旁邊，選「換衣服」幫他們換上。') : '') || farmShopFoot(current) || (vk ? '買了直接停在門口；買過的都在車庫，回來這裡隨時換。顏色在選單裡改。' : current === 'hardware' || SHOPS[current].mats ? '材料直接送到家，布置→施工時用。' : '買的東西會直接送到家，回家按「布置」拿出來擺。'));
    if (vk && garage) {
      head(vk === 'car' ? '汽車（買了直接停在門口，舊的收進車庫，隨時可以換回來）' : '機車（買了直接停在門口，舊的收進車庫，隨時可以換回來）');
      const base = MODELS[vk][0];
      // bars scale to the best model in the shop (James 2026-12-06: the 拉力跑車 is now ×2 the base)
      const top = (k) => Math.max(1.7, ...MODELS[vk].map((x) => x[k] || 1));
      const bar = (label, v, k) => `<span class="vstat"><em>${label}</em><b><i style="width:${Math.min(100, (v / top(k)) * 100).toFixed(0)}%"></i></b></span>`;
      for (const m of MODELS[vk]) {
        const owned = garage.owned(vk).includes(m.id);
        const using = garage.current(vk) === m.id;
        const li = document.createElement('li');
        li.className = 'shop-item vehicle with-thumb';
        li.innerHTML = `${img(iconOf('vehicle', [vk, m.id, save.data.colors?.[vk === 'car' ? 'car' : 'scooter'] || '#a9cbb8']))}<div><b>${m.name}${using ? '（現在騎／開這台）' : owned ? '（車庫裡）' : ''}</b><small>${m.desc}</small>${bar('極速', m.speed, 'speed')}${bar('加速', m.accel, 'accel')}${bar('操控', m.steer, 'steer')}<small>極速約 ${Math.round(garage.topSpeed(vk) * m.speed / (base.speed || 1))}</small></div>`;
        const b = document.createElement('button');
        b.className = 'chip buy';
        if (using) { b.textContent = '使用中'; b.disabled = true; } else if (owned) { b.textContent = '換這台'; b.onclick = () => { garage.use(vk, m.id); render(); }; } else {
          b.textContent = `售價 ${m.price} 條`;
          b.disabled = fish < m.price;
          b.onclick = () => { if (garage.buy(vk, m.id)) render(); };
        }
        li.appendChild(b);
        list.appendChild(li);
      }
    }
    if (SHOPS[current].realty && realty) {
      const here = realty.homePos();
      // 房價指數 (James 2026-12-06): each district's index, and the rises the paper has announced
      if (headlines) {
        const ds = headlines.openDistricts();
        const bits = ds.map((d) => { const i = headlines.index(d); const p = headlines.pendingOf(d); return `${headlines.nameOf(d)} ${i.toFixed(1)}${i > 100 ? '▲' : ''}${p ? '（快漲了）' : ''}`; });
        head(`房價指數（漲價前 2 天登在選單「今日頭條」）：${bits.join("、")}`);
      }
      // 賣房子 (James 2026-12-06): the places the cat owns, first
      const mineAll = seller ? realty.props.filter((p) => realty.owned(p.id)) : [];
      if (mineAll.length) {
        head('賣房子（照市價賣，扣仲介費 4%；賺的部分持有未滿 7 天扣 50%、7–20 天扣 25%、滿 21 天不扣；有房貸先還清；家具收進倉庫）');
        for (const p of mineAll) sellParts(p);
      }
      for (const type of ['house', 'apt', 'land']) {
        head(type === 'house' ? '透天厝（買了就能住，每間都有浴室）' : type === 'apt' ? '電梯大樓（房間全部蓋好，越貴越豪華）' : '空地（蓋外殼另付 200 條＋磚塊 120、水泥 80、木板 60、玻璃 12）');
        for (const p of realty.props.filter((q) => q.type === type)) {
          const mine = realty.owned(p.id);
          const far = Math.round(Math.hypot(p.door.x - here.x, p.door.z - here.z) / GEO / 10) * 10; // map units → metres
          const later = !mine && realty.forSale && !realty.forSale(p);
          // James 2026-12-05: 「房屋每日收租應該列在購買時的說明區，原先的說明可以再簡短一點」: one short
          // line on what the house is, one on what it brings in when let (當房東, landlord.js)
          const what = type === 'land' ? '空地' : HOUSE_GRADES[p.grade].short;
          const hd = headlines ? headlines.districtOf(p) : null;
          const up = realty.upOf ? realty.upOf(p) : 0;
          const soon = hd && headlines.pendingOf(hd);
          const dist = (far >= 1000 ? `${(far / 1000).toFixed(1)} 公里` : `${far} 公尺`) + (p.loc?.length ? `・地段：${p.loc.join('、')}` : '') // 地段 (James 2026-12-05)
            + (up > 0.0005 ? `・<b class="up-red">發展 ▲${(up * 100).toFixed(1)}%</b>` : '') + (soon ? `・<b class="up-red">${soon.at - headlines.state.m <= 1 ? '明天' : '後天'}漲價</b>` : '');
          const rent = landlord ? `<br>${type === 'land' ? '蓋好後' : ''}日租 ${landlord.rentOf(p.id)} 條・修繕 ${landlord.repairOf(p.id).join('～')} 條` : '';
          // James 2026-12-05 「我要直接去房仲那邊出租新房子」: once bought, the house's own row turns into its
          // 出租 button, so a new house can be let on the spot without moving in or even walking in
          if (mine && landlord) {
            const let2 = landlord.isLet(p.id);
            const no = landlord.why(p.id);
            const state = let2 ? (landlord.ending(p.id) ? '・房客明天早上 7 點搬走' : '・出租中') : p.id === realty.family ? '・我們家' : no ? `・${no}` : '';
            row(p.name, `${what}・離家 ${dist}${state}${rent}`, p.price, !let2 && !no, let2 ? '出租中' : no ? '已購買' : '出租', () => { if (landlord.start(p.id)) render(); });
            continue;
          }
          // 共享世界: the other player bought it (James 2026-12-06「別人買過的房子應該也要同步」)
          const other = !mine && realty.takenBy?.(p.id);
          if (other) { row(p.name, `${what}・離家 ${dist}・${other}已經買下了`, p.price, false, '已售出', () => {}); continue; }
          const bought = type === 'land' ? `買下${p.name}了！到現場請施工隊蓋房子。` : `買下${p.name}了！${type === 'apt' ? '到大樓門口搭電梯上樓' : '走到門口就能進去'}，也可以直接按這一列的「出租」租出去。`;
          // 阿咪銀行 房貸 (James 2026-12-05, bank.js): not enough for the whole price but 4 成 down → 房貸買
          const loanOk = bank && !mine && !later && fish < p.price && !bank.houseWhy(p.price);
          if (loanOk) { row(p.name, `${what}・離家 ${dist}${rent}<br>阿咪銀行房貸：自付 4 成 ${bank.downOf(p.price)} 條，銀行出 6 成，每天扣房租 52.5%（最多日薪 1.5 倍）`, p.price, true, `房貸買（頭期 ${bank.downOf(p.price)}）`, () => { if (bank.mortgage(p.name, p.price, () => realty.buy(p.id), p.id)) { say(bought); render(); } }); continue; }
          row(p.name, `${what}・離家 ${dist}${later ? `・${realty.gate.name(p.district)}開放後才賣` : ''}${rent}`, p.price, !mine && !later && fish >= p.price, mine ? '已購買' : later ? '還沒開賣' : `售價 ${p.price} 條`, () => { if (realty.buy(p.id)) { say(bought); render(); } });
        }
      }
    }
    // 當房東 (James 2026-12-05): the houses nobody lives in can be let from here
    if (SHOPS[current].realty && realty && landlord) {
      head('當房東（沒住的房子可出租，剛買的也可以直接租：每天早上 7 點房租寄到信箱，約 10 天修繕一次，從房租扣。出租中不能進屋，收回要等隔天早上）');
      for (const id of landlord.all()) {
        const rent = landlord.rentOf(id);
        const let2 = landlord.isLet(id);
        const no = landlord.why(id);
        row(realty.nameOf(id), let2 ? (landlord.ending(id) ? '房客明天早上 7 點搬走' : `出租中・日租 ${rent} 條`) : no ? `日租 ${rent} 條・${no}` : `日租 ${rent} 條・修繕一次 ${landlord.repairOf(id).join('～')} 條`, rent,
          let2 ? !landlord.ending(id) : !no, let2 ? (landlord.ending(id) ? '收回中' : '收回房子') : '出租', () => { if (let2 ? landlord.end(id) : landlord.start(id)) render(); });
      }
    }
    const ck = SHOPS[current].clothes;
    if (ck) {
      const W = wardrobe();
      // 小咪's own things: at her shop all of them, at 慢慢眼鏡行 what goes on the face (James 2026-12-05)
      const catRows = (slots) => {
        for (const slot of slots) {
          const items = Object.entries(CAT_WEAR).filter(([, c]) => c.slot === slot && !c.gift);
          head(`小咪・${SLOT_NAMES[slot]}`);
          for (const [id, c] of items) {
            const have = W.owned.includes(id);
            row(c.name, c.desc, c.price, !have && fish >= c.price, have ? '已擁有' : `售價 ${c.price} 條`, () => buyClothes(id, c), thumbOf('catWear', id));
          }
        }
      };
      if (ck === 'cat') catRows(CAT_SLOTS);
      else {
        for (const slot of PERSON_SLOTS) {
          const items = Object.entries(CLOTHES).filter(([, c]) => c.slot === slot && (c.shop || c.style) === ck);
          if (!items.length) continue;
          head(ck === 'glasses' ? `拉拉、高市長・${SLOT_NAMES[slot]}` : SLOT_NAMES[slot]);
          for (const [id, c] of items) {
            const have = W.owned.includes(id);
            row(c.name, `${ck === 'shoes' ? `${STYLE_NAMES[c.style]}・` : ''}${c.desc}${c.onepiece ? '（連身：衣服和褲裙一起）' : ''}${c.fit === 'f' ? '（拉拉穿）' : ''}`, c.price, !have && fish >= c.price, have ? '已擁有' : `售價 ${c.price} 條`, () => buyClothes(id, c), thumbOf('clothes', id));
          }
        }
        if (ck === 'glasses') catRows(['face']);
      }
    }
    const farmShop = SHOPS[current].farm;
    if (farmShop) {
      head('種子（放進背包，到三合院旁的菜圃種）');
      for (const [k, c] of Object.entries(CROPS)) {
        if (farmShop === 'veg' && c.kind !== 'veg') continue;
        if (!!c.rare !== !!SHOPS[current].rare && !(SHOPS[current].rare && c.kind === 'flower')) continue; // 士林花市: every flower, the rare ones only there
        const n = save.data.bag[seedName(k)] || 0;
        const out = c.kind === 'veg' ? `收成 3 份，一份賣 ${c.sell} 條` : `收成一盆盆栽，可以擺在家裡，或賣給植栽店一盆 ${c.buy} 條`;
        row(seedName(k), `${c.days} 天長好，每天要澆水・${out}${n ? `・持有 ${n}` : ''}`, c.seed, fish >= c.seed, `售價 ${c.seed} 條`, () => buyBag(seedName(k), c.seed), iconOf('seed', k));
      }
      const nf = save.data.bag[FERTILIZER.name] || 0;
      row(FERTILIZER.name, `${FERTILIZER.desc}${nf ? `・持有 ${nf}` : ''}`, FERTILIZER.price, fish >= FERTILIZER.price, `售價 ${FERTILIZER.price} 條`, () => buyBag(FERTILIZER.name, FERTILIZER.price), iconOf('fert'));
      if (farmShop === 'plants') {
        // 植栽店 buys the flowers the cat grew (James 2026-12-04): potted ones in the 倉庫, not the ones set out
        const flowers = Object.entries(CROPS).filter(([, c]) => c.kind === 'flower' && (save.data.storage?.[c.pot] || 0) > 0);
        head('賣自己種的花給老闆娘');
        if (!flowers.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = '倉庫裡沒有花的盆栽。種好了再拿來，擺在家裡的要先收回倉庫。'; list.appendChild(li); }
        for (const [ck2, c] of flowers) {
          const n = save.data.storage[c.pot];
          const li = document.createElement('li');
          li.className = 'shop-item with-thumb wrap';
          li.innerHTML = `${img(iconOf('crop', ck2))}<div><b>${CATALOG[c.pot]?.name || c.name}</b><small>倉庫裡 ${n} 盆・收購價一盆 ${c.buy} 條</small></div>`;
          const box = document.createElement('span');
          box.className = 'btns';
          for (const [label, q] of [['賣 1', 1], [`全賣（${n * c.buy}）`, n]]) {
            const b = document.createElement('button');
            b.className = 'chip buy';
            b.textContent = label;
            b.onclick = () => sellFlower(c, q);
            box.appendChild(b);
          }
          li.appendChild(box);
          list.appendChild(li);
        }
      }
      if (farmShop === 'veg') {
        const crops = Object.values(CROPS).filter((c) => c.kind === 'veg' && (save.data.bag[c.name] || 0) > 0);
        head('賣自己種的菜給阿嬤');
        if (!crops.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = '背包裡沒有菜。種好了再拿來，阿嬤都收。'; list.appendChild(li); }
        for (const [ck2, c] of Object.entries(CROPS).filter(([, c2]) => crops.includes(c2))) {
          const n = save.data.bag[c.name];
          const li = document.createElement('li');
          li.className = 'shop-item with-thumb wrap';
          li.innerHTML = `${img(iconOf('crop', ck2))}<div><b>${c.name}</b><small>持有 ${n} 份・收購價一份 ${c.sell} 條</small></div>`;
          const box = document.createElement('span');
          box.className = 'btns';
          for (const [label, q] of [['賣 1', 1], [`全賣（${n * c.sell}）`, n]]) {
            const b = document.createElement('button');
            b.className = 'chip buy';
            b.textContent = label;
            b.onclick = () => sellCrop(c, q);
            box.appendChild(b);
          }
          li.appendChild(box);
          list.appendChild(li);
        }
      }
    }
    if (current === 'hardware' || SHOPS[current].mats) {
      const bulk = !!SHOPS[current].mats; // 三重建材批發行 (James 2026-12-05): 20 or more at 85%
      head(bulk ? '批發建材（一次 20 份以上打 85 折，直接送到家）' : '蓋房子的材料（直接送到家，布置→施工用）');
      for (const [key, m] of Object.entries(MATERIALS)) {
        const n = save.data.mats?.[key] || 0;
        const li = document.createElement('li');
        li.className = 'shop-item with-thumb wrap';
        li.innerHTML = `${img(iconOf('mat', key))}<div><b>${m.name}</b><small>${m.desc}・售價一份 ${m.price} 條・持有 ${n}</small></div>`;
        const box = document.createElement('span');
        box.className = 'btns';
        for (const q of bulk ? [10, 20, 50] : [1, 5, 10]) {
          const price = bulk ? (q >= 20 ? Math.round(m.price * q * 0.85) : m.price * (q - 1)) : m.price * q - (q >= 10 ? m.price : 0); // buy 10, one is free
          const b = document.createElement('button');
          b.className = 'chip buy';
          b.textContent = `×${q}・售價 ${price}`;
          b.disabled = fish < price;
          b.onclick = () => buyMat(key, q, price, bulk);
          box.appendChild(b);
        }
        li.appendChild(box);
        list.appendChild(li);
      }
    }
    const foods = Object.entries(FOOD).filter(([, f]) => f.sold.includes(current));
    if (foods.length) {
      head('吃的（放進背包，回家在碗那邊吃）');
      for (const [key, f] of foods) {
        const n = save.data.bag[f.name] || 0;
        row(f.name, `${f.desc}${n ? `・持有 ${n}` : ''}`, cost(f.price), fish >= cost(f.price), tag(f.price), () => buyFood(key), iconOf('food', key));
      }
    }
    const human = Object.entries(LALA_FOOD).filter(([, f]) => f.sold.includes(current));
    if (human.length) {
      head(SHOPS[current].stall ? '外帶（放進背包，回家拿給拉拉或高市長，也可以一起吃）' : '幫拉拉買吃的（放進背包，回家拿給她）');
      for (const [key, f] of human) {
        const n = save.data.bag[f.name] || 0;
        row(f.name, `${f.desc}${n ? `・持有 ${n}` : ''}`, cost(f.price), fish >= cost(f.price), tag(f.price), () => buyLalaFood(key), iconOf('food', key));
      }
    }
    for (const [kind, label] of [['floor', '地板'], ['wall', '牆紙']]) {
      const items = Object.entries(STYLES[kind]).filter(([, st]) => (st.sold || []).includes(current));
      if (!items.length) continue;
      head(current === 'hardware' ? `裝修建材・${label}（買一次就能一直用，★ 越多越高級）` : label);
      items.sort((a, b) => (a[1].tier || 0) - (b[1].tier || 0) || a[1].price - b[1].price);
      for (const [key, st] of items) {
        const have = owned(kind, key);
        row(st.name, `${styleTag(st) ? `${styleTag(st)}・` : ''}${st.desc}・舒適度 +${st.points || 0}`, st.price, !have && fish >= st.price, have ? '已擁有' : `售價 ${st.price} 條`, () => buyStyle(kind, key), swatchOf(`${kind}:${key}`, (g, size) => (kind === 'floor' ? floorSample(g, key, size) : wallSample(g, key, size))));
      }
    }
  }

  function wardrobe() {
    const w = save.data.wardrobe || (save.data.wardrobe = {});
    w.owned = w.owned || [];
    w.wear = w.wear || { lala: {}, gao: {}, cat: {} };
    return w;
  }
  function buyClothes(id, c) {
    const W = wardrobe();
    if (W.owned.includes(id) || save.data.fish < c.price) return;
    save.addFish(-c.price);
    W.owned.push(id);
    save.update({ wardrobe: W });
    save.flush();
    say(CAT_WEAR[id] ? `買了${c.name}！在選單的「換衣服」可以戴上。` : `買了${c.name}。回家跟家人說「換衣服」就能幫他們換上。`);
    render();
  }
  function buyBag(name, price) {
    if (save.data.fish < price) return;
    save.addFish(-price);
    save.addItem(name, 1);
    save.flush();
    say(`買了${name}，放進背包。`);
    render();
  }
  function sellFlower(c, q) {
    const st = save.data.storage;
    const n = Math.min(q, st[c.pot] || 0);
    if (!n) return;
    st[c.pot] -= n;
    if (st[c.pot] <= 0) delete st[c.pot];
    save.update({ storage: st });
    save.addFish(n * c.buy);
    save.flush();
    say(n > 1 ? `賣了 ${n} 盆${c.name}，拿到 ${n * c.buy} 條小魚乾。老闆娘說照顧得很好。` : `賣了一盆${c.name}，${c.buy} 條小魚乾。`);
    render();
  }
  function sellCrop(c, q) {
    const n = Math.min(q, save.data.bag[c.name] || 0);
    if (!n) return;
    save.data.bag[c.name] -= n;
    if (save.data.bag[c.name] <= 0) delete save.data.bag[c.name];
    save.addFish(n * c.sell);
    save.flush();
    say(n > 1 ? `賣了 ${n} 份${c.name}，拿到 ${n * c.sell} 條小魚乾。阿嬤說菜很漂亮。` : `賣了一份${c.name}，${c.sell} 條小魚乾。`);
    render();
  }
  function buyMat(key, q, price, bulk = false) {
    if (save.data.fish < price) return;
    save.addFish(-price);
    const mats = save.data.mats || (save.data.mats = {});
    mats[key] = (mats[key] || 0) + q;
    save.update({ mats });
    save.flush();
    say(`買了 ${q} 份${MATERIALS[key].name}${bulk ? (q >= 20 ? '（批發價 85 折）' : '') : q >= 10 ? '（多送一份）' : ''}，送到家了。`);
    render();
  }
  function buyLalaFood(key) {
    const f = LALA_FOOD[key];
    if (save.data.fish < cost(f.price)) return;
    save.addFish(-cost(f.price));
    save.addItem(f.name, 1);
    save.flush();
    say(`買了${f.name}，帶回去給拉拉。`);
    render();
  }
  function buyFood(key) {
    const f = FOOD[key];
    if (save.data.fish < cost(f.price)) return;
    save.addFish(-cost(f.price));
    save.addItem(f.name, 1);
    save.flush();
    say(`買了${f.name}，放進背包。`);
    render();
  }

  function buy(id) {
    const it = CATALOG[id];
    if (save.data.fish < it.price || (homeLevel && homeLevel.level() < levelReq(id))) return;
    save.addFish(-it.price);
    save.data.storage[id] = (save.data.storage[id] || 0) + 1;
    save.update({ storage: save.data.storage });
    save.flush();
    say([`買了${it.name}！已經送到家了。`, `${it.name}，帶回家囉。`, `花了 ${it.price} 條小魚乾……值得。`][Math.floor(Math.random() * 3)]);
    render();
  }
  function buyStyle(kind, key) {
    const st = STYLES[kind][key];
    if (owned(kind, key) || save.data.fish < st.price) return;
    save.addFish(-st.price);
    (kind === 'floor' ? save.data.styles.ownedFloor : save.data.styles.ownedWall).push(key);
    save.update({ styles: save.data.styles });
    save.flush();
    say(kind === 'floor' ? `買了${st.name}，回家在「布置→施工→鋪地板」就能選。` : `買了${st.name}，回家按「布置」換上去。`);
    render();
  }

  // ---- the buy card: looking at one piece in a store ----
  function inspect(kind, key) {
    const card = document.getElementById('buy-card');
    const fish = save.data.fish;
    let name; let desc; let price; let note = ''; let can = true; let label;
    let pic = '';
    if (kind === 'clothes') {
      const c = CLOTHES[key] || CAT_WEAR[key];
      const have = wardrobe().owned.includes(key);
      name = c.name; desc = c.desc; price = c.price;
      note = CAT_WEAR[key] ? `小咪・${SLOT_NAMES[c.slot]}` : `${c.style ? `${STYLE_NAMES[c.style]}・` : '拉拉、高市長・'}${c.onepiece ? '連身（衣服＋褲裙）' : SLOT_NAMES[c.slot]}${c.fit === 'f' ? '・拉拉穿' : ''}`;
      label = have ? '已擁有' : `買（售價 ${price} 條）`;
      can = !have;
      pic = thumbOf(CAT_WEAR[key] ? 'catWear' : 'clothes', key);
    } else if (kind === 'item') {
      const it = CATALOG[key];
      name = it.name; desc = it.desc; price = it.price;
      pic = thumbOf('item', key);
      if (styleTag(it)) desc = `${styleTag(it)}・${desc}`;
      const n = home.count(key);
      note = `舒適度 +${it.points || 0}${n ? `・持有 ${n} 個` : ''}`;
      label = `買（售價 ${price} 條）`;
    } else if (kind === 'food') {
      const f = FOOD[key];
      name = f.name; desc = f.desc; price = cost(f.price);
      const n = save.data.bag[f.name] || 0;
      note = n ? `持有 ${n} 份` : '買了放進背包，回家在碗那邊吃';
      label = `買一份（售價 ${price} 條）`;
    } else {
      const st = STYLES[kind][key];
      name = st.name; desc = st.desc; price = st.price;
      const have = owned(kind, key);
      note = `${kind === 'floor' ? '地板' : '牆紙'}・舒適度 +${st.points || 0}`;
      label = have ? '已擁有' : `買（售價 ${price} 條）`;
      can = !have;
    }
    can = can && fish >= price;
    card.querySelector('#bc-img').innerHTML = pic ? img(pic, 'thumb big') : '';
    card.querySelector('#bc-name').textContent = name;
    card.querySelector('#bc-desc').textContent = desc;
    card.querySelector('#bc-note').textContent = note;
    card.querySelector('#bc-fish').textContent = `持有小魚乾 ${fish}`;
    const buyBtn = card.querySelector('#bc-buy');
    buyBtn.textContent = fish < price && label !== '已擁有' ? `小魚乾不夠（售價 ${price} 條）` : label;
    buyBtn.disabled = !can;
    buyBtn.onclick = () => {
      if (kind === 'item') buy(key);
      else if (kind === 'clothes') buyClothes(key, CLOTHES[key] || CAT_WEAR[key]);
      else if (kind === 'food') buyFood(key);
      else buyStyle(kind, key);
      inspect(kind, key); // refresh counts / balance
    };
    card.querySelector('#bc-close').onclick = () => card.classList.remove('show');
    card.classList.add('show');
  }

  function open(key) {
    current = key;
    render();
    panel.classList.add('show');
    say(SHOPS[key].greet);
  }
  close.onclick = () => { panel.classList.remove('show'); current = null; };
  save.onChange(render);

  return { open, inspect, isOpen: () => !!current, setRealty: (r) => { realty = r; }, setLandlord: (l) => { landlord = l; }, setBank: (b) => { bank = b; }, setHeadlines: (h) => { headlines = h; }, setSell: (x) => { seller = x; } };
}

// The 布置 drawer: storage by category (put out / sell back), floors and wallpaper you own.
export function createDrawer({ panel, tabs, list, home, save }) {
  let tab = 'furniture';
  // (floors are laid square by square in 施工 now)
  const TABS = [['furniture', '家具'], ['small', '小東西'], ['wall', '牆上'], ['sets', '套組'], ['wallpaper', '牆紙']];
  tabs.innerHTML = '';
  for (const [key, label] of TABS) {
    const b = document.createElement('button');
    b.className = 'chip tab';
    b.dataset.tab = key;
    b.textContent = label;
    b.onclick = () => { tab = key; render(); };
    tabs.appendChild(b);
  }
  function render() {
    tabs.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    list.innerHTML = '';
    const add = (name, desc, buttons, thumb = null) => {
      const li = document.createElement('li');
      li.className = 'shop-item' + (thumb !== null ? ' with-thumb' : '');
      li.innerHTML = `${thumb !== null ? img(thumb) : ''}<div><b>${name}</b><small>${desc}</small></div>`;
      const box = document.createElement('span');
      box.className = 'btns';
      for (const [label, fn, primary] of buttons) {
        const b = document.createElement('button');
        b.className = 'chip' + (primary ? ' buy' : '');
        b.textContent = label;
        b.onclick = fn;
        box.appendChild(b);
      }
      li.appendChild(box);
      list.appendChild(li);
    };
    if (tab === 'wallpaper' && !save?.data.house?.painted) {
      add('牆面還是水泥', '先在「施工」粉刷牆面（油漆 8），之後就能換牆紙。', []);
      return;
    }
    if (tab === 'sets') {
      // 主題套組: what's out, what's in storage, what still has to be bought (James 2026-12-04)
      for (const st of home.sets()) {
        const missing = st.items.filter((id) => !st.got.includes(id));
        const parts = missing.map((id) => `${CATALOG[id].name}${(home.storage()[id] || 0) > 0 ? '（倉庫有）' : ''}`);
        add(`${st.done ? '✅ ' : ''}${st.name}　${st.got.length} / ${st.items.length}`, st.done ? `整套都擺在這個房間，舒適度 +${st.bonus}。` : `全部擺在同一個房間，舒適度 +${st.bonus}。還差：${parts.join('、')}。在${st.where}買。`, [], thumbOf('item', st.items[0]));
      }
      return;
    }
    if (tab === 'floor' || tab === 'wallpaper') {
      const kind = tab === 'floor' ? 'floor' : 'wall';
      const st = home.styles();
      const ownedKeys = kind === 'floor' ? st.ownedFloor : st.ownedWall;
      for (const [key, s] of Object.entries(STYLES[kind])) {
        const have = ownedKeys.includes(key);
        const using = st[kind] === key;
        if (have) add(s.name, using ? '使用中' : s.desc, using ? [] : [['換上', () => { home.setStyle(kind, key); render(); }, true]]);
        else add(s.name, `${s.desc}・在${(s.sold || []).includes('shop') ? '巷口雜貨或' : ''}大遠百地板牆紙專櫃買（${s.price} 條）`, []);
      }
      return;
    }
    const items = Object.entries(home.storage()).filter(([id, n]) => n > 0 && (CATALOG[id].cat || 'furniture') === tab);
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = '倉庫裡沒有這類東西。去巷口雜貨或大遠百買，會直接送到家。';
      list.appendChild(li);
    }
    for (const [id, n] of items) {
      const it = CATALOG[id];
      add(it.name, `持有 ${n} 個・舒適度 +${it.points || 0}${it.souvenir ? '' : `・賣回 ${Math.floor(it.price / 2)} 條`}`, [
        ['賣', () => { home.sell(id); render(); }, false],
        ['擺出來', () => { if (home.fromStorage(id)) panel.classList.remove('show'); }, true],
      ], thumbOf('item', id));
    }
  }
  return {
    open() { render(); panel.classList.add('show'); },
    close() { panel.classList.remove('show'); },
    render,
  };
}
