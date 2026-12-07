import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { play } from './sfx.js';
import { TIERS, tierOf, jobOf, closedJob, homeDims, STAIR_SPOTS, stairPlan, bestStair, staticsOf, committedHouse, edgeRectOf } from './sanheyuan.js';
import { navOf, blockedGridOf, flood, lostCells, PAD } from './navgrid.js';
import { buildSanheyuanShell } from './sanheyuan-shell.js';
import { snap, img } from './thumbs.js';
import { errandQuote, offerErrand, onErrandResume } from './errand.js';
import { MATERIALS, CATALOG, BUILD_COST, footprintOf } from './furniture.js';
import { dateOf, FESTIVALS } from './clock.js';

// 三合院整體擴建 (James 2026-12-06 三合院擴建): the job on the whole house, while the game runs.
// sanheyuan.js says what a tier is and moves the rooms (at boot, on a copy); this file is everything
// the player meets on the way there:
//
//   the crew's card   cardHtml(): what it really costs, added up (工錢 + the materials + what 跑跑腿
//                     would charge for the ones that are short), a picture of the house now and
//                     after, what the days of work mean. It heads the crew's quote outdoors
//                     (basement.js) and the 擴建 quote indoors (expand.js).
//   start()           every reason not to start answers with a line; short of materials goes through
//                     跑跑腿 and comes back here; then ONE block pays, sets the job, sends the family
//                     off and writes the save, and only after that anything is shown.
//   while it runs     save.data.sanheyuan.job exists (busy()): the house cannot be entered, its door
//                     shows the progress and takes overtime (expand.js rushHtml / rush, the same rule
//                     as the wings: 10 條 an hour), scaffolding stands on the outer walls.
//   ready             the day comes (or the overtime is paid up): scaffolding off, a red ribbon on
//                     the door. NOTHING is applied yet, wherever she is.
//   「看看新家」       the door: fade → job.apply → written → the page reloads; the boot applies the
//                     tier (main.js bootSanheyuan), the world is built at the new size.
//   the reveal        after that reload: she stands in front of the house facing it, a card to tap
//                     (a fresh page makes no sound before a touch), the chime, and a letter with what
//                     was moved or put in storage and where the 菜圃 went.
//   it went wrong     the boot could not apply it (sanheyuan.fail): the game is as it was, the ribbon
//                     is still up, the door tries again; one report goes to James.
//
// The size of the house never changes while the page is open: every number outdoors is read once at
// boot. So for the whole job the world is still the old one, and so is the house the scaffolding
// stands on.
//
// 家人出遊、心願 are trips.js (startReno / endReno) and wishes.js (hold); the stay at 慢慢旅社 is
// hotel-stay.js.
//
// 加蓋二樓 (tier 2, James 2026-12-06 三合院擴建) goes through the same card, the same overtime and the
// same reload, with these differences:
//   the house stays open   closed() (sanheyuan.js closedJob) is true for the tier-1 job only: no
//                     door wrap, nobody sent away, no inn. busy() still means "the crew has a job".
//   the stair picker  before paying she picks where the stairs go, out of three places, on a plan
//                     of the 正身 with what would have to move (sanheyuan.js stairPlan, the same
//                     function the boot runs); a place that would cut most of the house off from
//                     the door is refused. 「先看看屋裡」 folds the picker to a chip and leaves the
//                     three outlines on the real floor (upstairs.js showSpots).
//   the five days     tall scaffolding on the same outer faces, the yard on the apron, a soft sound
//                     of work in the daytime, the stair's place chalked on the 正身's floor
//                     (upstairs.js). Nothing indoors is moved.
//   ready             chime, phone, a line, the ribbon. No panel opens by itself, ever.
//   「看看二樓」       from the progress card (the crew outdoors, 施工 → 擴建 in any room) or the chalked
//                     site: the same fade → apply → reload. The furniture in the way is moved by
//                     that boot, and the letter `sanheyuan-up` says what was moved.

const ON_SALE = [1, 2]; // the tiers the crew offers (2 = the second floor. James 2026-12-06 三合院擴建)
const CARD = {
  1: {
    title: '三合院整體擴建',
    desc: '正身和兩邊護龍都加寬加深，屋裡大約變成 1.5 倍。',
    days: '兩天',
  },
  2: {
    title: '三合院加蓋二樓',
    desc: '正身和兩邊護龍都往上加蓋一層，樓梯蓋在正身裡。',
    days: '五天',
  },
};
const LETTER = ['甲', '乙', '丙']; // the three stair places, in STAIR_SPOTS' order
const SPOT_IDS = Object.keys(STAIR_SPOTS);
const MAT_ORDER = ['brick', 'cement', 'wood', 'glass', 'paint'];
const RESUME = 'sanheyuan2'; // 跑跑腿's resume kind for the second floor's start (errand.js)
const UNIT = { at: (a, b) => [a, b], front: 0, u: [1, 0], n: [0, 1] }; // a frame at the origin, for the pictures
const WHERE = { home: '正身', 'home:kitchen': '廚房', 'home:bath': '浴室和走廊', 'home:collection': '收藏室', 'home:up': '正身二樓', 'home:upL': '左護龍二樓', 'home:upR': '右護龍二樓' };

// ---- merged, vertex-coloured geometry: one draw call per mesh (as hotel.js) ----
const tmpC = new THREE.Color();
function bag() {
  const list = [];
  const put = (geo, color, x, y, z, rot) => {
    if (rot) geo.rotateX(rot[0] || 0).rotateY(rot[1] || 0).rotateZ(rot[2] || 0);
    geo.translate(x, y, z);
    const g = geo.index ? geo.toNonIndexed() : geo;
    tmpC.set(color);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = tmpC.r; a[i * 3 + 1] = tmpC.g; a[i * 3 + 2] = tmpC.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    list.push(g);
  };
  return {
    box: (w, h, d, x, y, z, color, rot) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rot),
    cyl: (r0, r1, h, x, y, z, color, seg = 8, rot) => put(new THREE.CylinderGeometry(r0, r1, h, seg), color, x, y, z, rot),
    ball: (r, x, y, z, color, sy = 1) => put(new THREE.SphereGeometry(r, 8, 6).scale(1, sy, 1), color, x, y, z),
    mesh(material) { const g = mergeGeometries(list); for (const q of list) q.dispose(); list.length = 0; const m = new THREE.Mesh(g, material); m.castShadow = false; m.receiveShadow = false; return m; },
  };
}

export function createReno(scene, {
  world, save, clock, game, thoughts, phone, mail, audit, realty, home, build, player, expand, basement, trips, hotel, car, moto, lala, gao,
  wishes = () => null, landlord = () => null, bento = () => null,
  upstairs = () => null, // (upstairs.js is made after this file: the outlines of the stair picker on the 正身's floor)
  isFamilyHome = () => false,
  dom, setEditing,
  fade, fading = () => false, // fade(mid) → false when one is already running
  land, // (place): put her there, the camera with her, and save where she is
  look = () => {}, // (zoom, yaw): the outdoor camera
  goHotel = () => {},
  addColliders = () => {}, // (city.addColliders: the yard's few solids)
  report = () => {},
}) {
  const S = () => save.data.sanheyuan || null;
  const job = () => jobOf(save.data);
  const busy = () => !!job(); // the crew has a job on the house: one at a time
  // the house cannot be entered: the tier-1 enlargement only. While the second floor is built the
  // house is lived in as usual (James 2026-12-06 三合院擴建)
  const closed = () => !!closedJob(save.data);
  const panel = dom.panel;
  const hf = world.homeFrame;
  const D = hf.dims; // (of the house as it stands this session)
  const lines = []; // what this file said, newest last (for tests)
  const say = (t) => { lines.push(t); if (lines.length > 30) lines.shift(); thoughts.say(t); };

  // ---- 家人出遊、心願: trips.js startReno(job) / endReno({ seen }), wishes.js hold(days) ----
  // Nothing else in this file depends on what they do, only on the state they leave behind
  // (save.data.trips.active.reno), which is read where it matters. (wishes.js is made after this
  // file, so it is asked for when the crew is paid.)
  const renoTrip = () => !!save.data.trips?.active?.reno; // this job sent them away, and they are not back

  // where she comes out of the 三合院, whichever house's door `lobbyOut` leads to just now
  const [ox, oz] = hf.local(D.lobbyOut[0], D.lobbyOut[1]);
  const homeOut = { pos: new THREE.Vector3(ox, 0, oz), heading: Math.atan2(-hf.n[0], -hf.n[1]) };
  world.places.homeOut = homeOut;
  const inSanheyuan = (id) => id === 'basement' || id === 'home' || String(id).startsWith('home:');
  const indoorsHere = () => world.isFlat(player.pos) && inSanheyuan(realty.active);
  const inMain = () => world.isFlat(player.pos) && realty.active === 'home';
  // 「看看二樓」 can be pressed here: in any room of the 三合院, or on foot outdoors at the house (the
  // 埕, the apron, the passages beside it). Driving, in the garage or elsewhere in the city: at home first.
  const nearHome = () => { const [lx, lz] = hf.toLocal(player.pos.x, player.pos.z); return Math.abs(lx) <= D.apronW / 2 && lz >= -9 && lz <= D.MAIN[3] + 3; };
  const canOpenHere = () => !player.isDriving?.() && (indoorsHere() || (!world.isIndoors(player.pos) && nearHome()));

  // =================================================================== the card
  const pic = (t) => snap(`sanheyuan-t${t}`, () => { const g = new THREE.Group(); buildSanheyuanShell(g, UNIT, t); return g; }, { angle: Math.PI + 0.6, tilt: 0.52, pad: t >= 2 ? 0.94 : t ? 0.98 : 1.27 }); // (two storeys: taller, so a little nearer)
  // ...the second floor's card: bigger and closer, so the new storey can be made out on a phone
  // (review round 1, James 2026-12-06 三合院擴建; the first job's card keeps its pictures)
  const picBig = (t) => snap(`sanheyuan-t${t}-big`, () => { const g = new THREE.Group(); buildSanheyuanShell(g, UNIT, t); return g; }, { angle: Math.PI + 0.6, tilt: 0.5, pad: 0.88, px: 300 });
  // a piece of furniture as the shops show it (the same cache key as shop.js thumbOf)
  const thumb = (id) => (CATALOG[id]?.build ? snap(`i:${id}`, () => { const g = new THREE.Group(); CATALOG[id].build(g); return g; }) : '');
  const nextTier = () => tierOf(save.data) + 1;
  const garage = () => !!(basement.state?.garage || basement.state?.busy?.kind === 'garage');
  const familyHere = () => realty.family === 'home';
  const letNow = () => { try { return !!landlord()?.isLet('home'); } catch { return false; } };
  const jobName = () => CARD[job()?.tier]?.title || CARD[1].title; // what the crew is busy with (expand.js, basement.js)
  // what the whole thing costs today: the crew, and 跑跑腿 for the materials that are short
  function costOf(t) {
    const T = TIERS[t];
    const q = errandQuote(T.mats);
    return { T, q, total: T.fish + q.total, short: Math.max(0, Math.ceil(T.fish + q.total - save.data.fish)) };
  }
  // why the crew cannot start just now ('' = it can; 小魚乾 is asked separately)
  function refusal() {
    const j = job();
    if (j?.tier === 2) return j.ready ? '二樓已經蓋好了，到正身的樓梯預定地按「看看二樓」。' : '師傅已經在加蓋二樓了，進度可以問施工隊，或看正身裡的樓梯預定地。';
    if (j) return j.ready ? '師傅已經完工了，到大門口看看新家吧。' : '師傅已經在忙三合院了，到大門口可以看進度。';
    if (!ON_SALE.includes(nextTier())) return '三合院現在沒有可以再擴建的了。';
    // a job of a tier this build does not know (a save from a newer build: jobOf hides it) is left
    // as it is, never replaced by the second floor. Review round 1, James 2026-12-06 三合院擴建
    if (nextTier() === 2 && S()?.job) return '師傅的本子上還有一項新的工程，要更新遊戲才看得懂，先不動工喔';
    if (letNow()) return '房子租出去了，要先收回來才能動工。';
    const wing = expand.busyOne('home');
    if (wing) return `師傅還在忙${wing[1].name}，等那邊完工再來。`;
    const dig = basement.state?.busy;
    if (dig) return `師傅還在忙${basement.names?.[dig.kind] || '地下室'}，等那邊完工再來。`;
    if (build.drafting) return '先確認或放棄施工預覽，再請師傅開工喔';
    if (save.data.errand) return '跑跑腿還在路上，等材料到了再開工';
    // (the second floor goes on the enlarged 正身: a house whose enlargement did not go through has none)
    if (nextTier() === 2 && !committedHouse(realty.houseOf('home'))?.size) return '師傅說屋子還要再整理一下，晚點再來';
    return '';
  }

  // =================================================================== the stairs: where, and what is in the way
  // (James 2026-12-06 三合院擴建) The 正身 as the boot will read it, wherever she stands (outdoors, in
  // a wing, in another house): the layout showing is in save.data, a put-away one in realty.
  function mainLayout() {
    const house = realty.houseOf('home');
    if (!house) return null;
    const live = realty.active === 'home';
    return { house, homeItems: (live ? save.data.homeItems : save.data.realty?.homeData?.homeItems) || [], wall: live ? save.data.styles?.wall : save.data.realty?.homeData?.wall };
  }
  // the family's path grid as rect lists (lala.js familyGrid: furniture on the floor padded as
  // furniture; partitions, the fixed wall and the flight as walls)
  function navRects(L, flight) {
    const out = [];
    for (const r of L.homeItems || []) {
      const it = CATALOG[r.id];
      if (!it || r.wall || it.flat || r.parent != null || r.preview) continue;
      const f = footprintOf(r.id, r.q || 0);
      if (f) out.push([r.x - f.hw, r.x + f.hw, r.z - f.hd, r.z + f.hd, PAD.furniture]);
    }
    const S0 = staticsOf(committedHouse(L.house));
    for (const w of S0.walls) out.push([w[0], w[1], w[2], w[3], PAD.wall]);
    for (const w of S0.fixed) out.push([w[0], w[1], w[2], w[3], PAD.wall]);
    if (flight) out.push([flight[0], flight[1], flight[2], flight[3], PAD.wall]);
    return out;
  }
  // The three places, each with its plan (sanheyuan.js stairPlan with the SAME fp and cost as the
  // boot, so the preview is what will happen), the path squares the flight would cut off from the
  // front door (navgrid.js lostCells), and whether the crew refuses it: more than a quarter of what
  // could be walked to from the door would be lost (a flight at 乙 can close a vestibule round the
  // entry and with it the whole house). → { L, plans: best first, by: { id: plan }, best, reach } or
  // null (no 正身 in tier-1 geometry). `best` is never a refused one (null when all three are).
  const REFUSE = 0.25;
  function plansNow() {
    const L = mainLayout();
    const h = L && committedHouse(L.house);
    if (!h?.size || h.size.nx !== 22 || h.stairs) return null;
    const S0 = staticsOf(h);
    const before = navRects(L, null);
    const r0 = flood(blockedGridOf(navOf(S0.sh), before), 0, -7.5);
    let reach = 0;
    for (let k = 0; k < r0.length; k++) reach += r0[k];
    const seen = new Map();
    const lostOf = (p) => { if (!seen.has(p)) seen.set(p, lostCells(S0.sh, before, navRects(p.layout, p.layout.house.stairs[0]))); return seen.get(p); };
    let plans;
    try { plans = bestStair(L, { fp: footprintOf, cost: BUILD_COST, lostOf }); } catch { return null; }
    for (const p of plans) {
      p.lost = lostOf(p);
      p.refused = p.lost > reach * REFUSE;
      p.n = p.moved.length + p.rehung.length;
      p.ns = p.stored.length;
    }
    return { L, S0, plans, by: Object.fromEntries(plans.map((p) => [p.spot.id, p])), best: plans.find((p) => !p.refused) || null, reach };
  }
  // how many pieces stand in the way of the job's own spot right now (the progress card)
  function inTheWay() {
    const j = job();
    if (j?.tier !== 2 || !STAIR_SPOTS[j.stair]) return 0;
    try { const L = mainLayout(); const p = stairPlan(L, j.stair, { fp: footprintOf, cost: BUILD_COST }); return p.moved.length + p.rehung.length + p.stored.length; } catch { return 0; }
  }
  const spotName = (sp) => `${sp.name}${sp.id === 'corner' && committedHouse(realty.houseOf('home'))?.stair ? '（地下室樓梯旁）' : ''}`;
  const matsText = (m) => MAT_ORDER.filter((k) => m?.[k]).map((k) => `${MATERIALS[k].name} ${m[k]}`).join('、');

  function progressHtml() {
    const j = job();
    if (j.tier === 2) {
      const sp = STAIR_SPOTS[j.stair];
      const n = inTheWay();
      const head = `<span class="reno-pics one"><span>${img(picBig(2))}</span></span>`;
      if (j.ready) {
        const can = canOpenHere();
        return `<div class="quote reno"><b>${CARD[2].title}（完工了）</b>${head}<small>二樓蓋好了！師傅都收拾好了。按「看看二樓」，${n ? `擋到樓梯的家具會挪到旁邊（${n} 件），然後就能上樓。` : '就能上樓了。'}</small>`
          + `<button class="chip ${can ? 'buy' : ''}" data-reno="open" ${can ? '' : 'disabled'}>${can ? (S()?.fail ? '看看二樓（再試一次）' : '看看二樓') : '回到家就能看二樓'}</button></div>`;
      }
      return `<div class="quote reno"><b>${CARD[2].title}（施工中）</b>${head}<small>${expand.whenText(j.done)}完工。這幾天照常住在家裡。${sp ? `樓梯會蓋在${spotName(sp)}${n ? `，現在還有 ${n} 件家具擋著，完工後按「看看二樓」那天師傅會挪開` : ''}。` : ''}</small>${expand.rushHtml(renoJob)}</div>`;
    }
    if (j.ready) return '<div class="quote reno"><b>三合院整體擴建（完工了）</b><small>師傅都收拾好了，到大門口按「看看新家」。</small></div>';
    return `<div class="quote reno"><b>${CARD[j.tier]?.title || '三合院整體擴建'}（施工中）</b><small>${expand.whenText(j.done)}完工。屋子先進不去，${familyHere() ? `小咪這${CARD[j.tier]?.days || '幾天'}住屋後的慢慢旅社。` : '想就近看著的話，屋後的慢慢旅社可以住。'}</small>${expand.rushHtml(renoJob)}</div>`;
  }
  function cardHtml() {
    if (job()) return progressHtml();
    const t = nextTier();
    if (!ON_SALE.includes(t) || !CARD[t] || !TIERS[t]) return ''; // (nothing left to offer)
    const C = CARD[t];
    const { T, q, total, short } = costOf(t);
    const have = save.data.mats || {};
    const no = refusal();
    const mats = MAT_ORDER.filter((k) => T.mats[k]).map((k) => `${MATERIALS[k].name} ${T.mats[k]}（有 ${Math.min(have[k] || 0, 99999)}）`).join('、');
    const fests = [];
    for (let d = clock.day; d < clock.day + T.days; d++) { const f = dateOf(d).fest; if (f && FESTIVALS[f]) fests.push(FESTIVALS[f].name); }
    const notes = t === 2 ? [
      `施工的${C.days}照常住在家裡，拉拉和高市長也不用出門`,
      '樓梯蓋在正身裡，位置可以先挑',
      '擋到樓梯的家具，完工後你按「看看二樓」那天師傅才會挪到旁邊；拆掉的隔間材料全數退還',
      '樓上是三間空房間（正身和兩邊護龍各一間），木地板、粉刷和窗戶都做好',
    ] : [
      familyHere() ? `施工的${C.days}屋子進不去，拉拉和高市長會去旅行` : `施工的${C.days}屋子進不去；家人住在${realty.nameOf(realty.family)}，不受影響`,
      familyHere() ? '小咪住屋後的慢慢旅社，一晚 100 條；不夠的話大廳沙發免費' : '想就近看著的話，屋後的慢慢旅社可以住，一晚 100 條',
      '完工後屋旁的菜圃會搬到屋子後面，種的菜都留著',
      ...(garage() ? ['車道會變窄一點，車子照樣開得下去'] : []),
      ...(fests.length && familyHere() ? [`這${C.days}剛好是${fests.join('、')}，家人不在，回來那天再一起過`] : []),
    ];
    const can = !no && !short;
    // (the second floor: looking at where the stairs could go is free, so its button only needs the crew to be able to come)
    const btn = t === 2
      ? `${!no && short ? `<small class="warn">還差 ${short} 條小魚乾，可以先看看樓梯位置</small>` : ''}<button class="chip ${no ? '' : 'buy'}" data-reno="stair" ${no ? 'disabled' : ''}>${no ? '現在還不能開工' : '挑樓梯的位置'}</button>`
      : `<button class="chip ${can ? 'buy' : ''}" data-reno="start" ${can ? '' : 'disabled'}>${no ? '現在還不能開工' : short ? `還差 ${short} 條小魚乾` : '請師傅開工'}</button>`;
    return `<div class="quote reno"><b>${C.title}</b>`
      + (t === 2
        ? `<span class="reno-pics big"><span>${img(picBig(1))}<em>現在</em></span><i>➜</i><span>${img(picBig(2))}<em>加蓋後</em></span></span>`
        : `<span class="reno-pics"><span>${img(pic(t - 1))}<em>現在</em></span><i>➜</i><span>${img(pic(t))}<em>擴建後</em></span></span>`)
      + `<small>${C.desc}</small>`
      + `<small>工錢 ${T.fish} 條小魚乾，材料另外算：${mats}</small>`
      + (q.lack.length ? `<small class="warn">缺的材料請跑跑腿買，約 ${q.total} 條</small>` : '<small>材料都夠了。</small>')
      + `<small class="sum">一共要準備 ${total} 條（小魚乾持有 ${save.data.fish}）</small>`
      + `<small>工期 ${T.days} 天（現在請的話，第 ${clock.day + T.days} 天早上 7 點完工）</small>`
      + `<ul>${notes.map((n) => `<li>${n}</li>`).join('')}</ul>`
      + (no ? `<small class="warn">${no}</small>` : '')
      + `${btn}</div>`;
  }

  // =================================================================== the stair picker (B4)
  // One panel, the crew's own: a plan of the 正身 seen from above (the door wall at the top), the
  // three places as buttons, what would have to move at the
  // chosen one. Nothing is paid or changed here.
  let picking = null; // { sel, P, reopen, peek: the floating chip or null }
  function drawPlan(cv, P, sel) {
    const { L, S0 } = P;
    const sh = S0.sh;
    const k = cv.width / (sh.x1 - sh.x0);
    const g = cv.getContext('2d');
    const X = (x) => (x - sh.x0) * k;
    const Z = (z) => (z - sh.z0) * k;
    const box = (r, fill, stroke, lw = 2, dash = null) => {
      g.setLineDash(dash || []);
      if (fill) { g.fillStyle = fill; g.fillRect(X(r[0]), Z(r[2]), (r[1] - r[0]) * k, (r[3] - r[2]) * k); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(X(r[0]), Z(r[2]), (r[1] - r[0]) * k, (r[3] - r[2]) * k); }
      g.setLineDash([]);
    };
    const text = (t, x, z, px, col, bold = true) => { g.font = `${bold ? 'bold ' : ''}${px}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, X(x), Z(z)); };
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, cv.width, cv.height);
    // the entry: nothing ever stands there
    box(S0.entry, 'rgba(176, 102, 26, 0.10)');
    const plan = P.by[sel] || null;
    const movedBy = new Map();
    for (const m of [...(plan?.moved || []), ...(plan?.rehung || [])]) movedBy.set(m.uid, m);
    const storedIds = new Set((plan?.stored || []).map((m) => m.uid));
    // furniture: rugs pale, pieces on the floor soft grey, what hangs as a tick on its wall
    const recs = (L.homeItems || []).filter((r) => CATALOG[r.id] && !r.preview && r.parent == null);
    const rectOf = (r, x = r.x, z = r.z) => { const f = footprintOf(r.id, r.q || 0); return f ? [x - f.hw, x + f.hw, z - f.hd, z + f.hd] : null; };
    for (const pass of ['flat', 'floor', 'wall']) {
      for (const r of recs) {
        const it = CATALOG[r.id];
        const kind = r.wall ? 'wall' : it.flat ? 'flat' : 'floor';
        if (kind !== pass) continue;
        const rc = rectOf(r);
        if (!rc) continue;
        const hit = movedBy.has(r.uid) || storedIds.has(r.uid);
        if (kind === 'wall') { const c = hit ? '#e8642c' : '#9b8f80'; g.fillStyle = c; g.fillRect(X(r.x) - 5, Z(r.z) - 5, 10, 10); continue; }
        box(rc, hit ? 'rgba(240, 130, 40, 0.55)' : kind === 'flat' ? 'rgba(170, 150, 120, 0.22)' : 'rgba(128, 118, 106, 0.42)', hit ? '#e8642c' : kind === 'flat' ? null : 'rgba(96, 86, 76, 0.55)', hit ? 3 : 1.5);
      }
    }
    // the two halves of the room, named over the furniture with a pale halo so a piece standing
    // there does not cut the name in half (390-wide phone check. James 2026-12-06 三合院擴建)
    const fx = S0.fixed.length ? (S0.fixed[0][0] + S0.fixed[0][1]) / 2 : null;
    const label = (t, x, z) => { g.font = 'bold 24px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255, 250, 240, 0.9)'; g.strokeText(t, X(x), Z(z)); g.fillStyle = 'rgba(120, 96, 70, 0.62)'; g.fillText(t, X(x), Z(z)); };
    if (fx != null) { label('大房間', (sh.x0 + fx) / 2, sh.z1 - 3); label('客廳', (fx + sh.x1) / 2 - 2, sh.z1 - 3); }
    // partitions (a doorway shows as its two posts), the fixed wall among them
    for (const w of S0.walls) box(w, '#7a5a40');
    // the basement stair
    if (S0.stairs[0]) { box(S0.stairs[0], '#d9d2c4', '#8b8172', 2); text('地下室', (S0.stairs[0][0] + S0.stairs[0][1]) / 2, (S0.stairs[0][2] + S0.stairs[0][3]) / 2, 15, '#6e6558'); }
    // the outside walls, with the front door and the doorways to the wings as gaps
    g.strokeStyle = '#5b4332';
    g.lineWidth = 8;
    g.strokeRect(4, 4, cv.width - 8, cv.height - 8);
    g.fillStyle = '#fffaf0';
    g.fillRect(X(-2.8), 0, 5.6 * k, 9);
    for (const e of S0.exits) g.fillRect(e[0] < 0 ? 0 : cv.width - 9, Z(e[2]), 9, (e[3] - e[2]) * k);
    text('大門', 0, sh.z0 + 1.5, 22, '#8a4b12');
    // what comes down (dashed red) and what gets a doorway (green)
    for (const key of plan?.walls || []) box(edgeRectOf(S0.g, key, 0.35), 'rgba(255, 250, 240, 0.85)', '#d0342c', 3, [8, 6]);
    for (const key of plan?.opened || []) box(edgeRectOf(S0.g, key, 0.35), '#fffaf0', '#2f8f5a', 3);
    // the three places
    SPOT_IDS.forEach((id, i) => {
      const sp = STAIR_SPOTS[id];
      const p = P.by[id];
      const on = id === sel;
      const b = sp.body;
      if (sp.foot) box(sp.foot, on ? 'rgba(240, 160, 48, 0.22)' : null, on ? '#c77a1c' : p.refused ? '#b5aca0' : '#7f9fb8', 2, [6, 5]);
      box(b, on ? '#f0a030' : p.refused ? 'rgba(160, 152, 142, 0.35)' : 'rgba(127, 159, 184, 0.28)', on ? '#a45f10' : p.refused ? '#9a9186' : '#5f7f9a', on ? 4 : 2.5);
      const cx = (b[0] + b[1]) / 2;
      const cz = (b[2] + b[3]) / 2;
      if (p.refused) {
        // (hatched: not on offer)
        g.save(); g.beginPath(); g.rect(X(b[0]), Z(b[2]), (b[1] - b[0]) * k, (b[3] - b[2]) * k); g.clip();
        g.strokeStyle = 'rgba(120, 112, 102, 0.6)'; g.lineWidth = 2;
        for (let d = -80; d < 160; d += 12) { g.beginPath(); g.moveTo(X(b[0]) + d, Z(b[3])); g.lineTo(X(b[0]) + d + 60, Z(b[2])); g.stroke(); }
        g.restore();
      }
      // its letter on a round badge inside the flight, at the low end; the chosen one with an
      // arrow up the flight beside it
      const [dx, dz] = sp.dir;
      const len = dx ? b[1] - b[0] : b[3] - b[2];
      const lx = on ? cx - dx * (len / 2 - 1.25) : cx;
      const lz = on ? cz - dz * (len / 2 - 1.25) : cz;
      if (on) {
        const a0 = len / 2 - 2.5; const a1 = len / 2 - 0.55;
        const ax = cx + dx * a1; const az = cz + dz * a1;
        g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(X(cx - dx * a0), Z(cz - dz * a0)); g.lineTo(X(ax), Z(az)); g.stroke();
        g.beginPath(); g.moveTo(X(ax - dx * 0.8 + dz * 0.55), Z(az - dz * 0.8 + dx * 0.55)); g.lineTo(X(ax), Z(az)); g.lineTo(X(ax - dx * 0.8 - dz * 0.55), Z(az - dz * 0.8 - dx * 0.55)); g.stroke();
      }
      g.beginPath(); g.arc(X(lx), Z(lz), 16, 0, Math.PI * 2);
      g.fillStyle = on ? '#8a4b12' : p.refused ? '#a39a8e' : '#5f7f9a'; g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke();
      text(LETTER[i], lx, lz + 0.07, 20, '#fff');
    });
    // where the pieces in the way go: a thin line to the new place, outlined
    for (const r of recs) {
      const m = movedBy.get(r.uid);
      if (!m) continue;
      g.strokeStyle = '#e8642c'; g.lineWidth = 2.5; g.setLineDash([]);
      g.beginPath(); g.moveTo(X(m.from[0]), Z(m.from[1])); g.lineTo(X(m.to[0]), Z(m.to[1])); g.stroke();
      const rc = rectOf(r, m.to[0], m.to[1]);
      if (r.wall) { g.fillStyle = '#fff'; g.fillRect(X(m.to[0]) - 5, Z(m.to[1]) - 5, 10, 10); g.strokeRect(X(m.to[0]) - 5, Z(m.to[1]) - 5, 10, 10); } else if (rc) box(rc, 'rgba(255, 255, 255, 0.6)', '#e8642c', 2.5, [7, 5]);
    }
  }
  // the rows under the plan: what happens at the chosen place
  function rowsHtml(p) {
    const rows = [];
    const group = (list, what) => {
      const by = new Map();
      for (const m of list) by.set(m.id, (by.get(m.id) || 0) + 1);
      for (const [id, n] of by) rows.push(`<span class="row">${img(thumb(id))}<span><b>${CATALOG[id]?.name || '一件家具'}${n > 1 ? ` ×${n}` : ''}</b><small>${what}</small></span></span>`);
    };
    group(p.moved, '挪到旁邊');
    group(p.rehung, '往旁邊掛');
    group(p.stored, '放不下，先收進倉庫');
    const shown = rows.length > 6 ? rows.slice(0, 5) : rows;
    let html = shown.length ? `<span class="reno-rows">${shown.join('')}</span>` : '';
    if (rows.length > 6) html += `<small>…還有 ${rows.length - 5} 件</small>`;
    if (p.walls.length) html += `<small class="tear">這裡的隔間牆 ${p.walls.length} 段${p.doors.length ? `、門 ${p.doors.length} 扇` : ''}會拆掉，材料全數退還：${matsText(p.refund) || '沒有用到材料'}</small>`;
    if (p.opened.length) html += `<small>這裡被隔間圍住了，師傅會幫忙開 ${p.opened.length} 個門口，才走得到樓梯</small>`;
    if (!rows.length && !p.walls.length && !p.opened.length) html += '<small class="fine">這裡什麼都不用動 👍</small>';
    return html;
  }
  function pickerHtml() {
    const { P, sel } = picking;
    const { total, short } = costOf(2);
    const p = sel ? P.by[sel] : null;
    const chips = SPOT_IDS.map((id, i) => {
      const q = P.by[id];
      // (each thing that happens there: moved, stored, partitions taken down. Review round 1)
      const parts = [q.n ? `挪 ${q.n} 件` : '', q.ns ? `收 ${q.ns} 件` : '', q.walls.length ? `拆 ${q.walls.length} 段牆` : ''].filter(Boolean);
      const tag = q.refused ? '這裡不行' : parts.length ? parts.join('・') : '不用挪';
      return `<button type="button" class="spot ${id === sel ? 'on' : ''} ${q.refused ? 'off' : ''}" data-spot="${id}" ${q.refused ? 'disabled aria-disabled="true"' : ''}>${P.best === q ? '<u>最不擋路</u>' : ''}<i>${LETTER[i]}</i><em>${q.spot.name}</em><small>${tag}</small></button>`;
    }).join('');
    const refused = SPOT_IDS.filter((id) => P.by[id].refused);
    // (one line for all the refused ones: two lines saying the same thing fill a phone's panel)
    const why = refused.length ? `<small class="warn">${refused.map((id) => `${LETTER[SPOT_IDS.indexOf(id)]}「${STAIR_SPOTS[id].name}」`).join('和')}現在不能蓋：樓梯一放下去，屋裡大半邊就被擋住走不進去了。把那附近的家具或隔間挪開一點，再回來挑就可以。</small>` : '';
    const no = refusal();
    const can = !!p && !no && !short;
    const here = inMain();
    return `<div class="quote reno reno-pick"><b>挑樓梯的位置</b>`
      + '<small>樓梯蓋在正身的客廳這一半，有三個地方可以選。點平面圖或下面的按鈕換位置（圖的上面是大門）。</small>'
      + '<canvas class="reno-plan" width="660" height="450" role="img" aria-label="正身的平面圖和三個樓梯位置"></canvas>'
      + `<span class="reno-spots">${chips}</span>${why}`
      + (p ? `<b class="at">${LETTER[SPOT_IDS.indexOf(sel)]}・${spotName(p.spot)}</b>${rowsHtml(p)}` : '<small class="warn">三個位置現在都會把路擋住，先挪一下家具再來挑。</small>')
      + (p && p.lost > 8 ? '<small class="warn">這裡蓋了以後，樓梯後面會有一小塊走不進去。</small>' : '')
      + '<small>完工後你按「看看二樓」那天，師傅才會動家具：到時候還擋在樓梯口的才會挪。這幾天可以先自己擺到喜歡的地方。</small>'
      + `<small class="sum">一共要準備 ${total} 條（小魚乾持有 ${save.data.fish}）</small>`
      + (no ? `<small class="warn">${no}</small>` : '')
      + `<span class="reno-go"><button class="chip go ${can ? 'buy' : ''}" data-reno="start" ${can ? '' : 'disabled'}>${!p || no ? '現在還不能開工' : short ? `還差 ${short} 條小魚乾` : '就蓋這裡，請師傅開工'}</button>`
      + `${here ? '<button class="chip" data-reno="peek">先看看屋裡</button>' : ''}<button class="chip" data-reno="back">再想想</button></span></div>`;
  }
  const spotsOnFloor = (id) => { try { upstairs()?.showSpots?.(id); } catch { /* (the outlines are only a help) */ } };
  function endPicking() {
    if (!picking) return;
    picking.peek?.remove();
    picking = null;
    spotsOnFloor(null);
  }
  function renderPicker(fresh = true) {
    panel.innerHTML = pickerHtml();
    panel.classList.add('show');
    if (fresh) panel.scrollTop = 0; // (the card it replaces was scrolled: the picker's heading was cut off)
    picking.el = panel.querySelector('.reno-pick'); // (update() asks el.isConnected, not the DOM, every frame)
    const cv = panel.querySelector('canvas.reno-plan');
    drawPlan(cv, picking.P, picking.sel);
    // a tap on the plan picks the place under the finger (each at least 44 px across)
    cv.onclick = (e) => {
      if (settling()) return;
      const bb = cv.getBoundingClientRect();
      const sh = picking.P.S0.sh;
      const u = (sh.x1 - sh.x0) / bb.width; // units a CSS pixel
      const x = sh.x0 + (e.clientX - bb.left) * u;
      const z = sh.z0 + (e.clientY - bb.top) * u;
      let best = null;
      for (const id of SPOT_IDS) {
        const sp = STAIR_SPOTS[id];
        const r = sp.foot ? [Math.min(sp.body[0], sp.foot[0]), Math.max(sp.body[1], sp.foot[1]), Math.min(sp.body[2], sp.foot[2]), Math.max(sp.body[3], sp.foot[3])] : sp.body;
        const cx = (r[0] + r[1]) / 2; const cz = (r[2] + r[3]) / 2;
        const hw = Math.max((r[1] - r[0]) / 2, 22 * u); const hd = Math.max((r[3] - r[2]) / 2, 22 * u);
        if (Math.abs(x - cx) > hw || Math.abs(z - cz) > hd) continue;
        const d = Math.hypot(x - cx, z - cz);
        if (!best || d < best[1]) best = [id, d];
      }
      if (best && !picking.P.by[best[0]].refused && best[0] !== picking.sel) choose(best[0]);
    };
    panel.querySelectorAll('[data-spot]').forEach((b) => { b.onclick = () => { if (!settling()) choose(b.dataset.spot); }; });
    wire(panel, picking.reopen, fresh);
    picking.here = inMain();
    spotsOnFloor(picking.here ? picking.sel || 'none' : null); // ('none': the three outlines, none of them chosen)
  }
  function choose(id) {
    if (!picking || !picking.P.by[id] || picking.P.by[id].refused) return;
    const top = panel.scrollTop;
    picking.sel = id;
    renderPicker(false); // (the same picker, another place: no new settling time)
    panel.scrollTop = top;
  }
  // opens the picker (again): the plans are worked out afresh, the choice is kept when it still can be built
  function openPicker(reopen = picking?.reopen || null, keep = picking?.sel || null) {
    const no = refusal();
    if (no) { say(no); return false; }
    if (nextTier() !== 2) return false;
    const P = plansNow();
    if (!P) { say('師傅說屋子還要再整理一下，晚點再來'); return false; }
    picking?.peek?.remove();
    picking = { P, sel: keep && P.by[keep] && !P.by[keep].refused ? keep : P.best?.spot.id || null, reopen, peek: null };
    renderPicker();
    return true;
  }
  // 「先看看屋裡」: the panel folds down to one chip, the three outlines stay on the floor
  function peek() {
    if (!picking) return;
    panel.classList.remove('show');
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip buy reno-peek';
    chip.textContent = '回到挑樓梯位置';
    chip.onclick = () => openPicker();
    document.body.appendChild(chip);
    picking.peek = chip;
    spotsOnFloor(picking.sel || 'none');
  }
  // A tap that has just opened the panel must not press what then appears under the finger (review
  // round 1, James 2026-12-06 三合院擴建): the crew's card opens on the action button's pointerdown,
  // and the same tap's click, or the next tap of a quick double tap, landed on 「挑樓梯的位置」, then
  // on 「就蓋這裡，請師傅開工」, which stand where the action button is: three quick taps paid
  // 4000 條 without the card or the picker being seen. So for SETTLE ms after the second floor's
  // card, its picker or its progress is put in the panel, a click on it does nothing. (The first
  // job's card is wired as it always was.)
  const SETTLE = 500;
  let shownAt = -1e9;
  const settling = () => performance.now() - shownAt < SETTLE;
  const secondFloor = () => (job() ? job().tier === 2 : nextTier() === 2 && ON_SALE.includes(2));
  // the card's own buttons, wherever it is shown (after the panel has bound its own)
  function wire(el, reopen, fresh = true) {
    const guard = !!picking || secondFloor();
    if (guard && fresh) shownAt = performance.now();
    el.querySelectorAll('[data-reno], [data-rush="reno"]').forEach((b) => {
      b.onclick = () => {
        if (guard && settling()) return;
        if (b.dataset.rush) {
          expand.rush(renoJob, Number(b.dataset.h));
          // (the second floor: she has just paid at this card, so it comes straight back in its
          // finished form; the tier-1 job's next step is the door, as before)
          if (job() && !job().ready) reopen?.(); else if (job()?.tier === 2) showProgress(); else el.classList.remove('show');
          return;
        }
        const what = b.dataset.reno;
        if (what === 'peek') { peek(); return; }
        const sel = picking?.sel || null;
        el.classList.remove('show');
        if (what === 'stair') openPicker(reopen, null);
        else if (what === 'back') { const back = picking?.reopen; endPicking(); back?.(); panel.scrollTop = 0; }
        else if (what === 'start') { const two = !!picking; endPicking(); if (two) start(sel); else start(); }
        else if (what === 'open') seeNewHome();
        else if (what === 'hotel') goHotel();
      };
    });
  }
  // the progress: at the house door (tier 1), at the crew, from 施工 → 擴建 and at the chalked site
  // (the second floor), and what the crew says when they start
  function showProgress(head = '') {
    if (closing || !job()) return;
    const inn = closed() && hotel?.places?.().length && !job().ready;
    panel.innerHTML = `${head ? `<p>${head}</p>` : ''}${progressHtml()}${inn ? '<button class="chip buy" data-reno="hotel">帶我去慢慢旅社</button>' : ''}<button class="chip" data-reno="x">好</button>`;
    panel.classList.add('show');
    wire(panel, () => showProgress());
  }

  // =================================================================== overtime (expand.js rush)
  const renoJob = {
    key: 'reno', get name() { return job()?.tier === 2 ? '二樓加蓋' : '三合院擴建'; }, worker: '師傅',
    get done() { return job()?.done; },
    set done(v) { const j = job(); if (j) j.done = v; },
    persist: () => save.update({ sanheyuan: S() }),
    onDone: () => makeReady(),
  };

  // =================================================================== start
  let closing = false; // the seconds between paying and standing outside: nothing else can be begun
  let closeT = 0;
  let bye = null; // waiting for the family to walk out of the door: { t }
  function endClosing() { closing = false; bye = null; clearTimeout(closeT); }
  // out of the house, in the dark: the layout back to the 正身, the cat at the door outside
  function moveOut() {
    if (!indoorsHere()) return false;
    if (realty.active !== 'home') realty.switchTo('home');
    land(homeOut);
    return true;
  }
  function start(spotId) {
    // 1. every reason not to: each with a line
    const no = refusal();
    if (no) { say(no); return false; }
    const t = nextTier();
    // (the second floor is never begun without a place for the stairs, whoever calls this; and
    // never at a place the crew refuses. James 2026-12-06 三合院擴建)
    if (t === 2) {
      if (!Object.hasOwn(STAIR_SPOTS, String(spotId))) { openPicker(); return false; }
      const P = plansNow();
      if (!P) { say('師傅說屋子還要再整理一下，晚點再來'); return false; }
      if (P.by[spotId].refused) { say(`${STAIR_SPOTS[spotId].name}現在不能蓋樓梯，會把屋裡擋住；換一個位置看看。`); openPicker(null, null); return false; }
    }
    const { T, q, short } = costOf(t);
    if (short) { say(`還差 ${short} 條小魚乾`); return false; }
    // 2. short of materials: 跑跑腿 first, then back through here (every check again). The chosen
    // place rides along: 跑跑腿 calls back with nothing. (The second floor: it rides in the save too,
    // so a page reloaded before the materials arrive still starts here when they do, see
    // onErrandResume below. Review round 1, James 2026-12-06 三合院擴建. The first job's start is
    // kept in memory only, as it has always been.)
    if (q.lack.length) { offerErrand(T.mats, t === 2 ? { then: () => start(spotId), resume: { kind: RESUME, stair: spotId } } : { then: start }); return false; }
    // 3. out of 布置 (no 施工預覽 is open: checked above, so this cannot ask anything)
    if (home.editing) setEditing(false);
    if (home.editing) return false;
    panel.classList.remove('show');
    endPicking();
    // 4. ONE block: the payment and the job reach the disk together
    save.snapshot('mark', t === 2 ? '加蓋二樓前' : '三合院擴建前');
    save.addFish(-T.fish);
    const m = save.data.mats || (save.data.mats = {});
    for (const [k, n] of Object.entries(T.mats)) m[k] = (m[k] || 0) - n;
    const s = { ...(S() || {}) };
    s.tier = s.tier || 0;
    s.job = { tier: t, start: clock.total, done: expand.dueOf(clock.total, T.days), byDay: true };
    if (t === 2) {
      // the second floor: the house stays open. Nobody is sent anywhere, no wish is held, nothing
      // is unbooked, no car is moved, and `closing` is never set. The place of the stairs is kept
      // twice: the job is dropped by the apply, the record stays (sanheyuan.js)
      s.job.stair = spotId;
      s.stair = { id: spotId };
      save.data.sanheyuan = s;
      mail?.drop?.((x) => x.id === 'sanheyuan-offer2'); // (the second offer is answered: out of the box)
      save.update({ sanheyuan: s, mats: m });
      save.flush();
      // 5. only now what is seen and heard
      showSite(true);
      play('saw', 3);
      setTimeout(() => play('hammer', 3), 1200);
      say(`師傅開工了！二樓第 ${clock.day + T.days} 天早上 7 點完工，這幾天照常住在家裡。`);
      showProgress('師傅開工了！'); // (the card under it says the day and 「這幾天照常住在家裡」. Review round 1)
      return true;
    }
    save.data.sanheyuan = s;
    const patch = { sanheyuan: s, mats: m };
    const trip = familyHere(); // (a family living in another house is not sent anywhere)
    let unbooked = false;
    if (trip) {
      trips.startReno(s.job); // who is away, until when (and their goodbye, which is saved with it)
      wishes()?.hold(T.days);
      try { unbooked = !!bento()?.unbook?.(clock.day, clock.day + T.days); } catch { unbooked = false; }
      if (save.data.trips) patch.trips = save.data.trips;
      if (save.data.wishes) patch.wishes = save.data.wishes;
    }
    // a car or scooter standing in the garage is brought up to the door (the stairs are closed)
    let drove = false;
    const sp = realty.spotsOf?.('home');
    for (const [v, at, key] of [[car, sp?.car, 'car'], [moto, sp?.moto, 'moto']]) {
      if (!v || !at || !basement.inGarage?.(v.object.position)) continue;
      v.place(at.pos.x, at.pos.z, at.heading);
      patch[key] = [at.pos.x, at.pos.z, at.heading];
      drove = true;
    }
    mail?.drop?.((x) => x.id === 'sanheyuan-offer'); // (the crew's offer is answered: out of the box. James 2026-12-06 三合院擴建)
    save.update(patch);
    save.flush();
    // 5. only now what is seen and heard
    closing = true;
    let pending = true; // (whichever comes first: the fade, or the 6 s below)
    const out = () => { if (!pending) return; pending = false; fadeWant = null; moveOut(); endClosing(); started(drove, unbooked); };
    clearTimeout(closeT);
    closeT = setTimeout(out, 6000); // (a fade that never comes must not leave the game locked)
    showSite(true);
    play('saw', 3);
    setTimeout(() => play('hammer', 3), 1200);
    // (E4: the family's own lines, by phone or said at the door, belong to trips.js startReno)
    if (!indoorsHere()) bye = { t: 0, max: 0.8, then: out }; // at the crew outdoors: nothing to walk out of
    // in the 正身 with them: they say goodbye and walk to the door; out when both are through it, or after 5 s
    else if (renoTrip() && realty.active === 'home' && seen(lala, gao)) bye = { t: 0, max: 5, family: true, then: () => fadeOut(out) };
    else fadeOut(out);
    return true;
  }
  const visible = (who) => !!(who?.group || who?.rig?.group)?.visible;
  const seen = (...who) => who.some(visible);
  let fadeWant = null; // a fade still to begin (another one was running)
  function fadeOut(mid) { if (!fade(mid)) fadeWant = mid; }
  function started(drove, unbooked) {
    const days = CARD[job()?.tier]?.days || '幾天';
    const line = familyHere() ? `師傅開工了！這${days}先去屋後的慢慢旅社住。` : `師傅開工了！三合院這${days}進不去，完工了會通知小咪。`;
    say(`${line}${drove ? '師傅先把車開到門口了。' : ''}`);
    showProgress(`${line}${drove ? '師傅先把車開到門口了。' : ''}${unbooked ? '跟拉拉約好的顧店先取消了，等她回來再約。' : ''}`);
  }

  // =================================================================== scaffolding and the ribbon
  // On the OUTER wall faces only (the back of the 正身, its two ends, the wings' gables on the
  // street side), at most 0.6 deep; a sand pile, a mixer, bricks and cones at the end of the apron,
  // away from the parking box. One material, nothing to bump into, no shadows. The 埕 stays clear.
  // The frames are one mesh per hall (the 正身, each wing) and not one for the whole house: a hall
  // that stands between the camera and the cat is taken out of the picture (city.js
  // updateOccluders hides its group), and its scaffolding has to go with it, or it would be left
  // standing round nothing. So: three small meshes and the yard, four draw calls while a job runs.
  const local = new THREE.Group(); // the compound's frame, as the shell's
  local.matrixAutoUpdate = false;
  { const [fx, fz] = hf.local(0, 0); local.matrix.set(hf.u[0], 0, hf.n[0], fx, 0, 1, 0, 0, hf.u[1], 0, hf.n[1], fz, 0, 0, 0, 1); }
  local.updateMatrixWorld(true);
  scene.add(local);
  let site = null; // { group, mat, k, to, parts: [mesh, the hall it stands on, …] }
  let ribbon = null;
  const halls = { main: world.homeSolid?.mesh || null, wl: world.homeExtra?.[0]?.mesh || null, wr: world.homeExtra?.[1]?.mesh || null };
  // (The second floor, James 2026-12-06 三合院擴建: world.js does not hand out homeExtra, so the wings'
  // frames above had no hall to follow, and they stood on in the air when a wing was cut away. Its
  // two wing solids are the first of world.rowSolids, the solids whose mesh is the 正身's sibling in
  // the shell; left and right by where they stand in the frame. Only for a tier-2 job: the first job's
  // scaffolding is left exactly as it has been.)
  const wingHalls = () => {
    if (halls.wl || halls.wr || !halls.main) return;
    for (const s of world.rowSolids || []) {
      if (!s?.mesh || s.mesh === halls.main || s.mesh.parent !== halls.main.parent) continue;
      const [lx] = hf.toLocal((s.min.x + s.max.x) / 2, (s.min.z + s.max.z) / 2);
      halls[lx < 0 ? 'wl' : 'wr'] = s.mesh;
    }
  };
  function buildSite() {
    // (James 2026-12-06 三合院擴建) The second floor: the world is still the one-storey house while
    // the frames stand, so they are built to the height the walls WILL have (homeDims(2)), with a
    // deck every 1.45 on the way up: they rise above the old eaves, which is what building upward
    // looks like. Same faces, same four draw calls.
    const tall = job()?.tier === 2;
    if (tall) wingHalls();
    const HW = tall ? homeDims(2).wallH : D.wallH;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0 });
    const B = bag();
    const POLE = '#c9b26a';
    const TIE = '#a98f4f';
    const PLANK = '#b98d5a';
    // a run along a wall face from a to b on the line `at`; axis 'x': the face is z = at, the frame
    // stands on the side `out` (±1) of it
    const run = (axis, at, a, b, out, h) => {
      const L = b - a;
      const n = Math.max(1, Math.round(L / 2.3));
      const P = (along, off, y) => (axis === 'x' ? [along, y, at + out * off] : [at + out * off, y, along]);
      const levels = [];
      if (tall) { for (let y = 1.45; y < h - 0.7; y += 1.45) levels.push(Math.round(y * 100) / 100); levels.push(h); } else levels.push(1.45, 2.9, h);
      for (let i = 0; i <= n; i++) {
        const along = a + (L * i) / n;
        for (const off of [0.1, 0.52]) B.box(0.09, h + 0.7, 0.09, ...(P(along, off, (h + 0.7) / 2)), POLE);
        for (const y of levels) B.box(axis === 'x' ? 0.07 : 0.5, 0.07, axis === 'x' ? 0.5 : 0.07, ...(P(along, 0.31, y)), TIE);
      }
      for (const y of levels) {
        for (const off of [0.1, 0.52]) B.box(axis === 'x' ? L + 0.3 : 0.07, 0.07, axis === 'x' ? 0.07 : L + 0.3, ...(P(a + L / 2, off, y)), POLE);
        if (y < h) B.box(axis === 'x' ? L : 0.36, 0.05, axis === 'x' ? 0.36 : L, ...(P(a + L / 2, 0.31, y + 0.07)), PLANK);
      }
      // a brace across every other bay, on the outside
      for (let i = 0; i < n; i += 2) {
        const w = L / n;
        const len = Math.hypot(w, 1.45);
        const ang = Math.atan2(1.45, w) * (i % 4 ? -1 : 1);
        B.box(axis === 'x' ? len : 0.06, 0.06, axis === 'x' ? 0.06 : len, ...(P(a + w * (i + 0.5), 0.57, 2.17)), TIE, axis === 'x' ? [0, 0, ang] : [-ang, 0, 0]);
        // (the tall frames: the same brace again two decks up, leaning the other way)
        if (tall && h > 5.8) B.box(axis === 'x' ? len : 0.06, 0.06, axis === 'x' ? 0.06 : len, ...(P(a + w * (i + 0.5), 0.57, 5.07)), TIE, axis === 'x' ? [0, 0, -ang] : [ang, 0, 0]);
      }
    };
    const { MAIN, WL, WR } = D;
    const hM = HW.side - 0.2;
    const hW = HW.wing - 0.2;
    run('x', MAIN[3], MAIN[0], MAIN[1], 1, hM); // the back of the 正身
    run('z', MAIN[1], MAIN[2] + 3, MAIN[3], 1, hM); // its two ends (clear of the garage ramp beside the wing)
    run('z', MAIN[0], MAIN[2] + 3, MAIN[3], -1, hM);
    const fMain = B.mesh(mat);
    run('x', WR[2], WR[0], WR[1], -1, hW); // the wings' gables on the street side
    const fWR = B.mesh(mat);
    run('x', WL[2], WL[0], WL[1], -1, hW);
    const fWL = B.mesh(mat);
    // the yard: on the apron (z < 0), at its far end from the parking box. (The box is x 1.5..14.5
    // and the car in it is nearly 10 long, so there is no room between its nose and the hotel's
    // signpost; this end is clear between the 便當攤, x -10.4, and the garage's ramp beyond -15.)
    // (The second floor: PINNED at -12.9. In the enlarged world the apron is wider, the formula
    // would give -17.4 and put the mixer on the garage ramp's gate (dims.ramp.gate [-17, -5]),
    // where the autopilot parks for 「開進地下停車場」. Nothing in front of the house moves with the
    // tier, so -12.9 is the same clear stretch as during the first job. James 2026-12-06 三合院擴建)
    const ax = tall ? -12.9 : -(D.apronW / 2 - 2.1); // -12.9 at the first size
    B.cyl(0.05, 1.15, 0.85, ax, 0.425, -2.3, '#dcc68c', 12); // sand
    B.cyl(0.04, 0.45, 0.32, ax - 0.85, 0.16, -1.2, '#d2bb80', 10);
    for (let k = 0; k < 9; k++) B.box(0.52, 0.22, 0.26, ax - 0.5 + (k % 3) * 0.56, 0.11 + Math.floor(k / 3) * 0.23, -7.3 + ((k * 7) % 3) * 0.02, k % 2 ? '#b8614a' : '#a9553f'); // bricks
    for (let k = 0; k < 4; k++) B.box(0.5, 0.2, 0.34, ax - 1.15, 0.1 + k * 0.21, -7.25, k % 2 ? '#c9c7c0' : '#b9b7b0'); // cement sacks
    // the mixer: a frame on two wheels, the drum tipped back
    B.box(1.3, 0.1, 0.8, ax, 0.45, -4.8, '#4a4d52');
    for (const sx of [-0.55, 0.55]) B.cyl(0.26, 0.26, 0.12, ax + sx, 0.26, -4.8 + 0.45, '#2f3036', 10, [Math.PI / 2, 0, 0]);
    for (const sx of [-0.55, 0.55]) B.box(0.08, 0.5, 0.08, ax + sx, 0.25, -5.15, '#4a4d52');
    B.cyl(0.34, 0.5, 0.95, ax, 1.02, -4.8, '#e8a030', 12, [0.5, 0, 0]);
    B.cyl(0.2, 0.34, 0.3, ax, 1.52, -4.52, '#d08a22', 12, [0.5, 0, 0]);
    // cones on the side people walk by
    for (const [cx, cz] of [[ax + 1.5, -1.2], [ax + 1.6, -3.9], [ax + 1.5, -6.4], [ax + 0.4, -8.3]]) {
      B.box(0.5, 0.05, 0.5, cx, 0.025, cz, '#2f3036');
      B.cyl(0.05, 0.2, 0.62, cx, 0.36, cz, '#e8642c', 10);
      B.cyl(0.105, 0.135, 0.12, cx, 0.4, cz, '#f4f1e8', 10);
    }
    // a few poles laid by
    for (let k = 0; k < 3; k++) B.cyl(0.05, 0.05, 3.2, ax - 1.1, 0.06 + (k === 2 ? 0.09 : 0), -3.6 + (k % 2) * 0.12 + (k === 2 ? 0.06 : 0), POLE, 6, [Math.PI / 2, 0, 0]);
    const yard = B.mesh(mat);
    const group = new THREE.Group();
    group.add(fMain, fWL, fWR, yard);
    group.visible = false;
    local.add(group);
    // the sand, the mixer and the brick pile are solid while they stand there (the frames on the walls
    // are not: they stand against the house). (James 2026-12-06 三合院擴建: the cat walked through the mixer)
    const box = (x0, x1, z0, z1, h) => {
      const pp = [hf.local(x0, z0), hf.local(x1, z0), hf.local(x1, z1), hf.local(x0, z1)];
      return { poly: pp, min: new THREE.Vector3(Math.min(...pp.map((q) => q[0])), 0, Math.min(...pp.map((q) => q[1]))), max: new THREE.Vector3(Math.max(...pp.map((q) => q[0])), h, Math.max(...pp.map((q) => q[1]))), enabled: false };
    };
    const cols = [box(ax - 1.1, ax + 1.1, -3.4, -1.2, 0.85), box(ax - 0.7, ax + 0.7, -5.25, -4.25, 1.9), box(ax - 1.45, ax + 0.85, -7.45, -7.05, 0.85)];
    addColliders(cols);
    return { group, mat, k: 0, to: 0, parts: [fMain, halls.main, fWL, halls.wl, fWR, halls.wr], cols };
  }
  // the red ribbon across the 正身's door, with a rosette (one mesh; the scaffolding is gone by then)
  function buildRibbon() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0 });
    const B = bag();
    const z = D.ZF - 0.62; // clear of the door leaves, the jambs and the drum stones
    const RED = '#f0392b';
    const DEEP = '#c9261b';
    const GOLD = '#ffd24a';
    const W = 6.4; // (the door and its couplets are red too: wider than both, and edged in gold)
    const Y = 2.05;
    B.box(W, 0.34, 0.05, 0, Y, z, RED);
    for (const dy of [-0.2, 0.2]) B.box(W, 0.07, 0.06, 0, Y + dy, z, GOLD);
    // a swag hanging down to each side of the big flower
    for (const sx of [-1, 1]) {
      B.box(1.7, 0.3, 0.05, sx * 1.55, Y - 0.42, z - 0.02, DEEP, [0, 0, sx * 0.3]);
      B.box(1.7, 0.06, 0.06, sx * 1.55, Y - 0.6, z - 0.03, GOLD, [0, 0, sx * 0.3]);
    }
    // 彩球: the big one in the middle, a smaller one at each end, gold hearts
    const flower = (x, y, r) => {
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; B.ball(r * 0.52, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, z - 0.12, k % 2 ? RED : DEEP, 1); }
      B.ball(r * 0.62, x, y, z - 0.2, RED, 1);
      B.ball(r * 0.3, x, y, z - 0.62 * r - 0.14, GOLD, 1);
    };
    flower(0, Y, 0.78);
    for (const sx of [-1, 1]) flower(sx * (W / 2), Y, 0.4);
    // tails, with gold ends
    for (const sx of [-1, 1]) {
      B.box(0.3, 1.25, 0.04, sx * 0.3, Y - 1.1, z - 0.1, sx > 0 ? RED : DEEP, [0, 0, sx * 0.2]);
      B.box(0.34, 0.14, 0.05, sx * 0.42, Y - 1.72, z - 0.1, GOLD, [0, 0, sx * 0.2]);
      B.box(0.2, 0.7, 0.04, sx * (W / 2), Y - 0.62, z - 0.06, DEEP);
      B.box(0.24, 0.1, 0.05, sx * (W / 2), Y - 1.0, z - 0.06, GOLD);
    }
    const mesh = B.mesh(mat);
    const group = new THREE.Group();
    group.add(mesh);
    group.visible = false;
    local.add(group);
    return { group, mat, k: 0, to: 0, parts: [mesh, halls.main] };
  }
  // seen only while the hall it is on is (see above)
  function follow(o) {
    const p = o.parts;
    for (let i = 0; i < p.length; i += 2) if (p[i + 1]) p[i].visible = p[i + 1].visible;
  }
  const FADE = 0.6;
  function setShown(o, on, slow) {
    o.to = on ? 1 : 0;
    if (!slow) o.k = o.to;
    apply(o);
  }
  function apply(o) {
    o.group.visible = o.k > 0.001;
    if (o.cols) for (const c of o.cols) c.enabled = o.group.visible;
    o.mat.opacity = o.k;
    const solid = o.k >= 0.999;
    if (o.mat.transparent === solid) { o.mat.transparent = !solid; o.mat.needsUpdate = true; }
  }
  function step(o, dt) {
    o.k = o.to > o.k ? Math.min(o.to, o.k + dt / FADE) : Math.max(o.to, o.k - dt / FADE);
    apply(o);
  }
  function showSite(slow) { site = site || buildSite(); setShown(site, true, slow); }
  function showRibbon(slow) {
    if (site) setShown(site, false, slow);
    ribbon = ribbon || buildRibbon();
    setShown(ribbon, true, slow);
  }

  // =================================================================== ready
  function makeReady() {
    const s = S();
    const j = job();
    if (!j || j.ready) return;
    j.ready = true;
    save.update({ sanheyuan: s });
    save.flush();
    play('chime');
    if (j.tier === 2) {
      // The second floor (James 2026-12-06 三合院擴建): the day comes at 07:00, most likely while she
      // sleeps, or drives, or has another panel open. So: the chime, 拉拉's message (it stays in the
      // phone), the line, the ribbon on the door as decoration. NO panel is opened here, and
      // nothing that would wake her. What leads her to 「看看二樓」 afterwards: the line each time
      // she comes indoors (update), the chalked site's rosette, the crew's label.
      phone?.receive('lala', '師傅說二樓蓋好了！回家到樓梯預定地按「看看二樓」吧。');
      say('師傅說二樓蓋好了！回家到樓梯預定地按「看看二樓」吧。');
    } else {
      // (the phone has no room for the crew: 拉拉 passes their call on, wherever she is)
      phone?.receive('lala', '師傅打電話來說完工了！小咪回家門口看看新家吧。');
      say('師傅說完工了！回家門口看看新家吧。');
    }
    showRibbon(true);
    if (panel.classList.contains('show') && panel.querySelector('.reno')) panel.classList.remove('show');
  }

  // =================================================================== the door
  let applying = false;
  let failSaid = false;
  const FAIL_LINE = '師傅說還要再整理一下，晚點再來看看';
  // 「看看新家」: fade → job.apply → written (checked) → reload. The boot does the rest.
  function seeNewHome() {
    if (applying || closing) return;
    const two = job()?.tier === 2;
    if (two) {
      // (the second floor is opened from a card, the crew or the chalked site, not from a door she
      // is standing at: each thing that must be settled first answers with a line)
      if (!job().ready) { showProgress(); return; }
      if (build.drafting) { say('先確認或放棄施工預覽，再去看二樓'); return; }
      if (player.isBusy?.()) { say('先起來，再去看二樓'); return; }
      if (!canOpenHere()) { say('回到家就能看二樓'); return; }
      if (home.editing) setEditing(false);
      if (home.editing) return;
      panel.classList.remove('show');
    }
    const ok = fade(() => {
      const s = S();
      const j = job();
      if (!j) { applying = false; return; }
      j.apply = true;
      save.update({ sanheyuan: s });
      if (!save.flush()) {
        delete j.apply;
        save.update({ sanheyuan: s });
        applying = false;
        say('存檔沒成功，再按一次看看');
        return;
      }
      // (stay dark until the new page is there)
      const dark = document.createElement('div');
      dark.className = 'reno-dark';
      dark.textContent = two ? '上樓看看……' : '搬進新家中……';
      document.body.appendChild(dark);
      location.reload();
    });
    if (ok) applying = true;
  }
  {
    // the house door, wrapped the way landlord.js wraps it (and before it does, so a let house still
    // answers as a let house)
    const it = world.interactables.find((i) => i.name === 'lobbyIn');
    if (it) {
      const run = it.run;
      const d = Object.getOwnPropertyDescriptor(it, 'label');
      const label = () => (d?.get ? d.get.call(it) : d?.value);
      Object.defineProperty(it, 'label', {
        configurable: true,
        get: () => { const j = closedJob(save.data); return !j ? label() : j.ready ? (S()?.fail ? '看看新家（再試一次）' : '看看新家') : '三合院施工中（看進度）'; }, // (the second floor: the door is the door)
        set: (v) => { if (d && !d.get) d.value = v; },
      });
      it.run = (g) => { const j = closedJob(save.data); if (!j) return run(g); if (j.ready) return seeNewHome(); return showProgress(); };
    }
  }

  // =================================================================== the reveal (after the reload)
  let letterT = -1;
  const countOf = (rv) => [rv.moved?.length || 0, (rv.stored || []).reduce((a, r) => a + (r.n || 1), 0)];
  // 「正身的書櫃、沙發 ×2；廚房的小板凳」
  function inWords(rows) {
    const by = new Map();
    for (const r of rows || []) {
      const w = WHERE[r.where] || realty.nameOf?.(r.where) || '屋裡';
      if (!by.has(w)) by.set(w, new Map());
      const m = by.get(w);
      m.set(r.id, (m.get(r.id) || 0) + (r.n || 1));
    }
    return [...by].map(([w, m]) => `${w}的${[...m].map(([id, n]) => `${CATALOG[id]?.name || '一件家具'}${n > 1 ? ` ×${n}` : ''}`).join('、')}`).join('；');
  }
  // the second floor's own letter (James 2026-12-06 三合院擴建): where the stairs are, what the
  // stair's place cost the room (moved, stored, partitions taken down and refunded, a doorway
  // opened). Its own id: a build that did not know the second floor may have posted
  // `sanheyuan-t2` with the 菜圃 text, and that leftover is taken out here.
  // (the rows of the second floor's letter are all in the 正身, where the stairs are: the names
  // alone, 「拉拉的書桌、太師椅 ×2」, with no 「正身的」 in front. Review round 1, James 2026-12-06 三合院擴建)
  function namesOf(rows) {
    const m = new Map();
    for (const r of rows || []) m.set(r.id, (m.get(r.id) || 0) + (r.n || 1));
    return [...m].map(([id, n]) => `${CATALOG[id]?.name || '一件家具'}${n > 1 ? ` ×${n}` : ''}`).join('、');
  }
  function letterUp(rv) {
    const [, ns] = countOf(rv);
    const t2 = rv.t2 || {};
    const sp = STAIR_SPOTS[t2.spot] || STAIR_SPOTS[S()?.stair?.id] || null;
    const refund = matsText(t2.refund);
    // what stood on the floor was moved aside; what hung on the wall there was hung again further along
    const floor = (rv.moved || []).filter((r) => !CATALOG[r.id]?.wall);
    const hung = (rv.moved || []).filter((r) => CATALOG[r.id]?.wall);
    const body = [
      `二樓蓋好了：正身和兩邊護龍都多了一層。${sp ? `樓梯蓋在${sp.name}，` : '樓梯在正身裡，'}走到樓梯口按「上二樓」，或直接走上去也可以。`,
      [
        floor.length ? `樓梯口原本擺著的，師傅挪到旁邊最近的空位：${namesOf(floor)}。` : '',
        hung.length ? `樓梯旁邊牆上掛的，師傅換到旁邊的牆面：${namesOf(hung)}。` : '',
        ns ? `實在放不下的先收進倉庫，打開「布置」的倉庫就能再擺出來：${namesOf(rv.stored)}。` : '',
        !floor.length && !hung.length && !ns ? '樓梯口本來就空著，家具一件都沒動。' : '',
        t2.walls ? `樓梯口的隔間牆 ${t2.walls} 段${t2.doors ? `、門 ${t2.doors} 扇` : ''}拆掉了，材料全數退還${refund ? `：${refund}` : ''}。` : '',
        t2.opened ? `樓梯口原本被隔間圍住，師傅開了 ${t2.opened} 個門口，才走得進去。` : '',
      ].filter(Boolean).join('<br>'),
      '樓上三間（正身和兩邊護龍各一間）都鋪了木地板、刷好牆、裝好窗，可以自己隔間、布置。拉拉和高市長還是住樓下。',
    ].join('<br><br>');
    mail.drop?.((x) => x.id === 'sanheyuan-t2');
    mail.post({ id: 'sanheyuan-up', title: '二樓整理清單', from: '施工隊', date: `第 ${clock.day} 天`, body, gifts: [] });
  }
  function letter(rv) {
    if (rv.tier === 2) { letterUp(rv); return; }
    const [nm, ns] = countOf(rv);
    const p1 = [
      '師傅把新家整理好了：正身和兩邊護龍都加寬加深，屋裡大了一圈，隔間、門窗和地板也都跟著放大。',
      nm || ns ? '家具都照原來的樣子擺回去了，靠牆的還是靠著同一面牆。' : '家具都照原來的樣子擺回去了，靠牆的還是靠著同一面牆，一件都沒有動到別的地方。',
      nm ? `有幾件剛好會擋到隔間或門口，師傅幫忙挪到旁邊最近的空位：${inWords(rv.moved)}。` : '',
      ns ? `實在找不到位置的先收進倉庫了，打開「布置」的倉庫就能再擺出來：${inWords(rv.stored)}。` : '',
    ];
    const p2 = [`屋旁的菜圃搬到屋子後面了，種的菜都還在，記得去澆水（今天地圖上有標「菜圃（搬到屋後）」）。${garage() ? '車道變窄了一點，開到車道口就可以開下去。' : ''}`];
    const p3 = [renoTrip() ? '拉拉和高市長旅行回來，就會看到新家了。' : '', '住得開心最重要，有什麼想調整的再跟我們說。'];
    const body = [p1, p2, p3].map((p) => p.filter(Boolean).join('<br>')).join('<br><br>');
    mail.post({ id: `sanheyuan-t${rv.tier}`, title: '新家整理清單', from: '施工隊', date: `第 ${clock.day} 天`, body, gifts: [] });
  }
  function tapped() {
    const s = S();
    const rv = s?.reveal;
    if (!rv || rv.shown) return;
    play('chime');
    say(rv.tier === 2 ? '哇——有二樓了！' : '哇——家變大了！');
    player.setMood?.('smile', 3);
    rv.shown = true;
    save.update({ sanheyuan: s });
    save.flush();
    const [nm, ns] = countOf(rv);
    if (rv.tier === 2) audit?.note(`三合院加蓋二樓：搬動 ${nm} 件、收進倉庫 ${ns} 件、退還材料 ${matsText(rv.t2?.refund) || '無'}`);
    else audit?.note(`三合院擴建套用：搬動 ${nm} 件、收進倉庫 ${ns} 件`);
    letterT = 3.5; // (a look at the house first; the 2 s check below posts it anyway if the game is closed before)
  }
  function reveal() {
    const two = S()?.reveal?.tier === 2;
    // (The second floor is opened from indoors as well, from a wing or the basement room too, and
    // the reload keeps that layout showing. Standing in the 埕 with a wing as the layout showing,
    // the family would count as "not present" until she next walked in through the door: the 正身
    // is put back first. At the boot and not before the write, so a failed write leaves her where
    // she was. James 2026-12-06 三合院擴建)
    if (two && !player.isDriving?.() && world.isFlat(player.pos) && inSanheyuan(realty.active) && realty.active !== 'home') realty.switchTo('home');
    // in front of the 埕, facing the house, far enough back that the whole front is in view
    const [rx, rz] = hf.local(0, -2.5);
    if (!player.isDriving?.()) {
      player.teleport(new THREE.Vector3(rx, 0, rz), Math.atan2(hf.n[0], hf.n[1]));
      look(window.innerWidth < window.innerHeight ? 4 : 3, Math.atan2(-hf.n[0], -hf.n[1])); // (a phone held upright is narrow: as far back as the camera goes)
    }
    // the page has just loaded: sound needs a touch first
    const veil = document.createElement('div');
    veil.className = 'reno-tap';
    veil.innerHTML = `<button type="button"><b>${two ? '點一下，看看二樓' : '點一下，看看新家'}</b><small>師傅都整理好了</small></button>`;
    const go = (e) => { e.preventDefault(); e.stopPropagation(); if (!veil.isConnected) return; veil.classList.add('gone'); setTimeout(() => veil.remove(), 450); tapped(); };
    veil.addEventListener('pointerdown', go);
    veil.addEventListener('keydown', go);
    document.body.appendChild(veil);
  }
  // the moved 菜圃 on the map, for the day of the move (the crops want water every day, and the
  // plots are a walk from where they were)
  const farmPlace = (() => {
    const F = D.farm;
    const [x, z] = hf.local(F.rect.x0 - 1, (F.gate.z0 + F.gate.z1) / 2);
    return [{ name: '菜圃（搬到屋後）', x, z, kind: 'home', major: true }];
  })();
  const NONE = [];
  const places = () => { const rv = S()?.reveal; return rv && (rv.tier || 1) === 1 && tierOf(save.data) >= 1 && clock.day <= (rv.day || 0) ? farmPlace : NONE; }; // (the 菜圃 moves with the enlargement only)

  // =================================================================== every frame, and every 2 s
  let tick = 1;
  let insideT = 0;
  let offered = false;
  let offered2 = false;
  function poll() {
    const s = S();
    const j = job();
    // the day has come
    if (j && !j.ready && clock.total >= j.done) makeReady();
    // nobody is in a closed house (a save from indoors, a fade that never ran). The second floor
    // does not close it.
    if (closed() && !closing && !fading() && indoorsHere()) { if (!fade(() => moveOut())) moveOut(); }
    // the boot could not apply it: one report, and the line
    const f = s?.fail;
    if (f && !f.told) {
      try { report(new Error(`三合院擴建沒有套用成功（第 ${f.n} 次）：${f.msg}`)); f.told = 1; save.update({ sanheyuan: s }); } catch { /* the reporter is made later than this file: next time round */ }
    }
    if (f && j?.ready && !failSaid) { failSaid = true; say(FAIL_LINE); }
    // the letter, if the game was closed between the tap and the post
    const rv = s?.reveal;
    if (rv?.shown && !rv.mailed && letterT < 0) { rv.mailed = 1; save.update({ sanheyuan: s }); letter(rv); }
    // the family comes home: she has been indoors with them for 5 s, or it is 20:00 on the day of the move
    // (`!closed()`: a second-floor job begun before they are back must not keep them away)
    if (renoTrip() && !closed()) {
      // (should they have moved to another house in between, the line is not about this one)
      if (insideT >= 5) { insideT = 0; trips.endReno({ seen: true, line: familyHere() ? null : '我們回來了！聽說三合院變大了，改天一起回去看～' }); } else if (!rv || (rv.shown && (clock.day > rv.day || clock.hour >= 20))) trips.endReno({ seen: false });
    }
    // the reveal is over once they are back and the day is out
    if (rv?.shown && rv.mailed && !renoTrip() && clock.day > (rv.day || 0)) { s.reveal = null; save.update({ sanheyuan: s }); }
    // the crew's letter, once, to a save that has played a little and has not enlarged the house
    if (!offered && !j && tierOf(save.data) === 0 && (save.data.playtime || 0) > 600) {
      offered = true;
      mail.postOnce?.({
        id: 'sanheyuan-offer', title: '三合院可以整體擴建了', from: '施工隊', date: `第 ${clock.day} 天`,
        body: `整座三合院現在可以一起擴建了：正身和兩邊護龍都加寬加深，屋裡大約變成 1.5 倍，家具會照原來的樣子擺回去。<br>工錢 ${TIERS[1].fish} 條小魚乾，另外要${MAT_ORDER.filter((k) => TIERS[1].mats[k]).map((k) => `${MATERIALS[k].name} ${TIERS[1].mats[k]}`).join('、')}（不夠的可以請跑跑腿買），工期 ${TIERS[1].days} 天。<br><br>想看報價的話，到埕上正身的大門旁邊找我們，或是在屋裡「布置 → 施工 → 擴建」。不急，等準備好了再說。`,
        gifts: [],
      });
    }
    // ...and the second one (James 2026-12-06 三合院擴建): only to a save whose house is enlarged,
    // with no job and the first move-in over. Out of the box again when the crew is paid.
    if (!offered2 && !j && !s?.job && !rv && tierOf(save.data) === 1 && ON_SALE.includes(2)) {
      offered2 = true;
      mail.postOnce?.({
        id: 'sanheyuan-offer2', title: '可以加蓋二樓了', from: '施工隊', date: `第 ${clock.day} 天`,
        body: `之前說的第二階段準備好了：三合院可以加蓋二樓！正身和兩邊護龍都往上多一層，樓梯蓋在正身裡，樓上多三間空房間（木地板、粉刷、窗戶都做好），可以自己隔間、布置。<br>工錢 ${TIERS[2].fish} 條小魚乾，另外要${matsText(TIERS[2].mats)}（不夠的可以請跑跑腿買），工期 ${TIERS[2].days} 天。這次不用搬出去，施工的時候照常住在家裡。<br><br>想看報價、挑樓梯位置的話，到埕上正身的大門旁邊找我們，或是在屋裡「布置 → 施工 → 擴建」。不急，等準備好了再說。`,
        gifts: [],
      });
    }
  }
  // ---- the second floor while it is built: a soft sound of work in the daytime, and the line when
  // she comes indoors after the crew has finished (James 2026-12-06 三合院擴建) ----
  let soundT = 4;
  let sounds = 0; // (for tests)
  let wasIn = null;
  let saidIn = -1e9;
  function update2(dt, j) {
    const inside = indoorsHere();
    if (j.ready) {
      // nothing pops up by itself when the day comes: coming indoors says where to go, at most once a minute
      if (wasIn === false && inside && !fading() && performance.now() - saidIn > 60000) { saidIn = performance.now(); say('二樓蓋好了！到地上畫線的樓梯預定地按「看看二樓」。'); }
      if (!fading()) wasIn = inside;
      return;
    }
    wasIn = inside;
    soundT -= dt;
    if (soundT > 0) return;
    // the crew keeps daytime hours; never while she sleeps, eats or bathes
    const day = clock.hour >= 8 && clock.hour < 18;
    if (inside) {
      soundT = 6 + Math.random() * 4;
      if (day && !player.isBusy?.()) { play('site', 0.12); sounds++; }
      return;
    }
    soundT = 2.4 + Math.random() * 2.6;
    if (!day || player.isBusy?.() || world.isIndoors(player.pos)) return;
    const [lx, lz] = hf.toLocal(player.pos.x, player.pos.z);
    const d = Math.hypot(lx, lz - D.MAIN[3] / 2);
    if (d < 40) { play('site', 0.5 / (1 + (d / 12) ** 2)); sounds++; }
  }
  function update(dt) {
    const j2 = job();
    if (j2?.tier === 2) update2(dt, j2);
    if (picking) {
      // the picker is left for good when its panel is closed by anything; folded to its chip it
      // lasts while she walks round the 正身
      const here = inMain();
      if (picking.peek) { if (!here) endPicking(); } else if (!panel.classList.contains('show') || !picking.el?.isConnected) endPicking();
      else if (here !== picking.here) { picking.here = here; spotsOnFloor(here ? picking.sel || 'none' : null); }
    }
    if (site && site.k !== site.to) step(site, dt);
    if (ribbon && ribbon.k !== ribbon.to) step(ribbon, dt);
    if (site?.group.visible) follow(site);
    if (ribbon?.group.visible) follow(ribbon);
    if (fadeWant && fade(fadeWant)) fadeWant = null;
    if (bye) {
      bye.t += dt;
      if (bye.t >= bye.max || (bye.family && bye.t > 0.5 && !seen(lala, gao))) { const then = bye.then; bye = null; then(); }
    }
    if (letterT >= 0) {
      letterT -= dt;
      if (letterT < 0) { const s = S(); const rv = s?.reveal; if (rv && !rv.mailed) { rv.mailed = 1; save.update({ sanheyuan: s }); letter(rv); } }
    }
    insideT = renoTrip() && !closed() && isFamilyHome() && !fading() ? insideT + dt : 0;
    tick -= dt;
    if (tick > 0) return;
    tick = 2;
    poll();
  }

  // =================================================================== at boot
  {
    const s = S();
    const j = job();
    if (j) {
      // a save from inside the closed house: at its door instead (the second floor closes nothing)
      if (closed() && indoorsHere()) { if (realty.active !== 'home') realty.switchTo('home'); player.teleport(homeOut.pos, homeOut.heading); }
      if (j.ready) showRibbon(false); else showSite(false);
    }
    if (s?.reveal && !s.reveal.shown && tierOf(save.data) >= 1) reveal();
    // 跑跑腿 arrived after a reload, with the second floor's start waiting on it: the start goes on
    // where the page left it (every check again; a reason not to is said, as when it is pressed)
    onErrandResume(RESUME, (r) => { if (!S()?.job && nextTier() === 2) start(r.stair); });
  }

  return {
    update, cardHtml, wire, start, busy, closed, jobName, places, showProgress, seeNewHome, openPicker,
    // what the crew outdoors is called while the second floor waits to be opened (basement.js), else null
    crewLabel: () => { const j = job(); return j?.tier === 2 && j.ready ? '二樓完工了（找施工隊）' : null; },
    // 「看看二樓」 as the chalked site reads it (upstairs.js)
    openLabel: () => (S()?.fail ? '看看二樓（再試一次）' : '看看二樓'),
    get closing() { return closing; },
    rush: (hours) => expand.rush(renoJob, hours),
    hoursLeft: () => (job() ? expand.hoursLeftOf(renoJob) : 0),
    // for tests
    debug: {
      // what is missing is given first (小魚乾 and materials), then the real start()
      // (the second floor: `spotId`, or the place the picker would have preselected)
      start(give = true, spotId = null) {
        const t = nextTier();
        if (give && TIERS[t] && ON_SALE.includes(t)) {
          const m = save.data.mats || (save.data.mats = {});
          for (const [k, n] of Object.entries(TIERS[t].mats)) m[k] = Math.max(m[k] || 0, n);
          if (save.data.fish < TIERS[t].fish) save.addFish(TIERS[t].fish - save.data.fish);
          save.update({ mats: m });
        }
        if (t === 2) return start(spotId || plansNow()?.best?.spot.id || null);
        return start();
      },
      // the crew is finished now (the ribbon; nothing applied)
      ready() { const s = S(); const j = job(); if (!j) return false; j.done = Math.min(j.done, clock.total); save.update({ sanheyuan: s }); makeReady(); return !!j.ready; },
      // ...and the door is pressed: applies at the reload
      finish() { if (!this.ready()) return false; seeNewHome(); return true; },
      // the next boot's apply throws (sanheyuan.debugFail; the game itself never writes it)
      fail(on = true) { const s = S(); if (!s) return false; if (on) s.debugFail = true; else delete s.debugFail; save.update({ sanheyuan: s }); save.flush(); return true; },
      refusal, lines, homeOut, plansNow, canOpenHere,
      get picking() { return picking ? { sel: picking.sel, peek: !!picking.peek, best: picking.P.best?.spot.id || null, refused: SPOT_IDS.filter((id) => picking.P.by[id].refused) } : null; },
      get sounds() { return sounds; },
      get settling() { return settling(); }, // (a click on the second floor's panel is still ignored: tests wait for this)
      get site() { return site; },
      get ribbon() { return ribbon; },
    },
  };
}
