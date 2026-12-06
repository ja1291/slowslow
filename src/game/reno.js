import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { play } from './sfx.js';
import { TIERS, tierOf, jobOf } from './sanheyuan.js';
import { buildSanheyuanShell } from './sanheyuan-shell.js';
import { snap, img } from './thumbs.js';
import { errandQuote, offerErrand } from './errand.js';
import { MATERIALS, CATALOG } from './furniture.js';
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

const ON_SALE = [1]; // the tiers the crew offers so far (tier 2, the second floor, is not built yet)
const CARD = {
  1: {
    title: '三合院整體擴建',
    desc: '正身和兩邊護龍都加寬加深，屋裡大約變成 1.5 倍。',
    days: '兩天',
  },
};
const MAT_ORDER = ['brick', 'cement', 'wood', 'glass', 'paint'];
const UNIT = { at: (a, b) => [a, b], front: 0, u: [1, 0], n: [0, 1] }; // a frame at the origin, for the pictures
const WHERE = { home: '正身', 'home:kitchen': '廚房', 'home:bath': '浴室和走廊', 'home:collection': '收藏室' };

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
  const busy = () => !!job();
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

  // =================================================================== the card
  const pic = (t) => snap(`sanheyuan-t${t}`, () => { const g = new THREE.Group(); buildSanheyuanShell(g, UNIT, t); return g; }, { angle: Math.PI + 0.6, tilt: 0.52, pad: t ? 0.98 : 1.27 });
  const nextTier = () => tierOf(save.data) + 1;
  const garage = () => !!(basement.state?.garage || basement.state?.busy?.kind === 'garage');
  const familyHere = () => realty.family === 'home';
  const letNow = () => { try { return !!landlord()?.isLet('home'); } catch { return false; } };
  // what the whole thing costs today: the crew, and 跑跑腿 for the materials that are short
  function costOf(t) {
    const T = TIERS[t];
    const q = errandQuote(T.mats);
    return { T, q, total: T.fish + q.total, short: Math.max(0, Math.ceil(T.fish + q.total - save.data.fish)) };
  }
  // why the crew cannot start just now ('' = it can; 小魚乾 is asked separately)
  function refusal() {
    if (job()) return job().ready ? '師傅已經完工了，到大門口看看新家吧。' : '師傅已經在忙三合院了，到大門口可以看進度。';
    if (!ON_SALE.includes(nextTier())) return '三合院現在沒有可以再擴建的了。';
    if (letNow()) return '房子租出去了，要先收回來才能動工。';
    const wing = expand.busyOne('home');
    if (wing) return `師傅還在忙${wing[1].name}，等那邊完工再來。`;
    const dig = basement.state?.busy;
    if (dig) return `師傅還在忙${basement.names?.[dig.kind] || '地下室'}，等那邊完工再來。`;
    if (build.drafting) return '先確認或放棄施工預覽，再請師傅開工喔';
    if (save.data.errand) return '跑跑腿還在路上，等材料到了再開工';
    return '';
  }
  function progressHtml() {
    const j = job();
    if (j.ready) return '<div class="quote reno"><b>三合院整體擴建（完工了）</b><small>師傅都收拾好了，到大門口按「看看新家」。</small></div>';
    return `<div class="quote reno"><b>${CARD[j.tier]?.title || '三合院整體擴建'}（施工中）</b><small>${expand.whenText(j.done)}完工。屋子先進不去，${familyHere() ? `小咪這${CARD[j.tier]?.days || '幾天'}住屋後的慢慢旅社。` : '想就近看著的話，屋後的慢慢旅社可以住。'}</small>${expand.rushHtml(renoJob)}</div>`;
  }
  function cardHtml() {
    if (job()) return progressHtml();
    const t = nextTier();
    if (!ON_SALE.includes(t) || !CARD[t] || !TIERS[t]) return ''; // (tier 2 before it is built, or nothing left)
    const C = CARD[t];
    const { T, q, total, short } = costOf(t);
    const have = save.data.mats || {};
    const no = refusal();
    const mats = MAT_ORDER.filter((k) => T.mats[k]).map((k) => `${MATERIALS[k].name} ${T.mats[k]}（有 ${Math.min(have[k] || 0, 99999)}）`).join('、');
    const fests = [];
    for (let d = clock.day; d < clock.day + T.days; d++) { const f = dateOf(d).fest; if (f && FESTIVALS[f]) fests.push(FESTIVALS[f].name); }
    const notes = [
      familyHere() ? `施工的${C.days}屋子進不去，拉拉和高市長會去旅行` : `施工的${C.days}屋子進不去；家人住在${realty.nameOf(realty.family)}，不受影響`,
      familyHere() ? '小咪住屋後的慢慢旅社，一晚 100 條；不夠的話大廳沙發免費' : '想就近看著的話，屋後的慢慢旅社可以住，一晚 100 條',
      '完工後屋旁的菜圃會搬到屋子後面，種的菜都留著',
      ...(garage() ? ['車道會變窄一點，車子照樣開得下去'] : []),
      ...(fests.length && familyHere() ? [`這${C.days}剛好是${fests.join('、')}，家人不在，回來那天再一起過`] : []),
    ];
    const can = !no && !short;
    return `<div class="quote reno"><b>${C.title}</b>`
      + `<span class="reno-pics"><span>${img(pic(t - 1))}<em>現在</em></span><i>➜</i><span>${img(pic(t))}<em>擴建後</em></span></span>`
      + `<small>${C.desc}</small>`
      + `<small>工錢 ${T.fish} 條小魚乾，材料另外算：${mats}</small>`
      + (q.lack.length ? `<small class="warn">缺的材料請跑跑腿買，約 ${q.total} 條</small>` : '<small>材料都夠了。</small>')
      + `<small class="sum">一共要準備 ${total} 條（小魚乾持有 ${save.data.fish}）</small>`
      + `<small>工期 ${T.days} 天（現在請的話，第 ${clock.day + T.days} 天早上 7 點完工）</small>`
      + `<ul>${notes.map((n) => `<li>${n}</li>`).join('')}</ul>`
      + (no ? `<small class="warn">${no}</small>` : '')
      + `<button class="chip ${can ? 'buy' : ''}" data-reno="start" ${can ? '' : 'disabled'}>${no ? '現在還不能開工' : short ? `還差 ${short} 條小魚乾` : '請師傅開工'}</button></div>`;
  }
  // the card's own buttons, wherever it is shown (after the panel has bound its own)
  function wire(el, reopen) {
    el.querySelectorAll('[data-reno], [data-rush="reno"]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.rush) {
          expand.rush(renoJob, Number(b.dataset.h));
          if (job() && !job().ready) reopen?.(); else el.classList.remove('show');
          return;
        }
        el.classList.remove('show');
        if (b.dataset.reno === 'start') start();
        else if (b.dataset.reno === 'hotel') goHotel();
      };
    });
  }
  // the progress at the house door (and what the crew says when they start)
  function showProgress(head = '') {
    if (closing || !job()) return;
    const inn = hotel?.places?.().length && !job().ready;
    panel.innerHTML = `${head ? `<p>${head}</p>` : ''}${progressHtml()}${inn ? '<button class="chip buy" data-reno="hotel">帶我去慢慢旅社</button>' : ''}<button class="chip" data-reno="x">好</button>`;
    panel.classList.add('show');
    wire(panel, () => showProgress());
  }

  // =================================================================== overtime (expand.js rush)
  const renoJob = {
    key: 'reno', name: '三合院擴建', worker: '師傅',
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
  function start() {
    // 1. every reason not to: each with a line
    const no = refusal();
    if (no) { say(no); return false; }
    const t = nextTier();
    const { T, q, short } = costOf(t);
    if (short) { say(`還差 ${short} 條小魚乾`); return false; }
    // 2. short of materials: 跑跑腿 first, then back through here (every check again)
    if (q.lack.length) { offerErrand(T.mats, { then: start }); return false; }
    // 3. out of 布置 (no 施工預覽 is open: checked above, so this cannot ask anything)
    if (home.editing) setEditing(false);
    if (home.editing) return false;
    panel.classList.remove('show');
    // 4. ONE block: the payment and the job reach the disk together
    save.snapshot('mark', '三合院擴建前');
    save.addFish(-T.fish);
    const m = save.data.mats || (save.data.mats = {});
    for (const [k, n] of Object.entries(T.mats)) m[k] = (m[k] || 0) - n;
    const s = { ...(S() || {}) };
    s.tier = s.tier || 0;
    s.job = { tier: t, start: clock.total, done: expand.dueOf(clock.total, T.days), byDay: true };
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
  function buildSite() {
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
      const levels = [1.45, 2.9, h];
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
      }
    };
    const { MAIN, WL, WR } = D;
    const hM = D.wallH.side - 0.2;
    const hW = D.wallH.wing - 0.2;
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
    const ax = -(D.apronW / 2 - 2.1); // -12.9 at the first size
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
    // (the phone has no room for the crew: 拉拉 passes their call on, wherever she is)
    phone?.receive('lala', '師傅打電話來說完工了！小咪回家門口看看新家吧。');
    say('師傅說完工了！回家門口看看新家吧。');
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
      dark.textContent = '搬進新家中……';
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
        get: () => { const j = job(); return !j ? label() : j.ready ? (S()?.fail ? '看看新家（再試一次）' : '看看新家') : '三合院施工中（看進度）'; },
        set: (v) => { if (d && !d.get) d.value = v; },
      });
      it.run = (g) => { const j = job(); if (!j) return run(g); if (j.ready) return seeNewHome(); return showProgress(); };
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
  function letter(rv) {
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
    say('哇——家變大了！');
    player.setMood?.('smile', 3);
    rv.shown = true;
    save.update({ sanheyuan: s });
    save.flush();
    const [nm, ns] = countOf(rv);
    audit?.note(`三合院擴建套用：搬動 ${nm} 件、收進倉庫 ${ns} 件`);
    letterT = 3.5; // (a look at the house first; the 2 s check below posts it anyway if the game is closed before)
  }
  function reveal() {
    // in front of the 埕, facing the house, far enough back that the whole front is in view
    const [rx, rz] = hf.local(0, -2.5);
    if (!player.isDriving?.()) {
      player.teleport(new THREE.Vector3(rx, 0, rz), Math.atan2(hf.n[0], hf.n[1]));
      look(window.innerWidth < window.innerHeight ? 4 : 3, Math.atan2(-hf.n[0], -hf.n[1])); // (a phone held upright is narrow: as far back as the camera goes)
    }
    // the page has just loaded: sound needs a touch first
    const veil = document.createElement('div');
    veil.className = 'reno-tap';
    veil.innerHTML = '<button type="button"><b>點一下，看看新家</b><small>師傅都整理好了</small></button>';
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
  const places = () => { const rv = S()?.reveal; return rv && tierOf(save.data) >= 1 && clock.day <= (rv.day || 0) ? farmPlace : NONE; };

  // =================================================================== every frame, and every 2 s
  let tick = 1;
  let insideT = 0;
  let offered = false;
  function poll() {
    const s = S();
    const j = job();
    // the day has come
    if (j && !j.ready && clock.total >= j.done) makeReady();
    // nobody is in a closed house (a save from indoors, a fade that never ran)
    if (j && !closing && !fading() && indoorsHere()) { if (!fade(() => moveOut())) moveOut(); }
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
    if (renoTrip() && !j) {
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
  }
  function update(dt) {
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
    insideT = renoTrip() && !job() && isFamilyHome() && !fading() ? insideT + dt : 0;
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
      // a save from inside the closed house: at its door instead
      if (indoorsHere()) { if (realty.active !== 'home') realty.switchTo('home'); player.teleport(homeOut.pos, homeOut.heading); }
      if (j.ready) showRibbon(false); else showSite(false);
    }
    if (s?.reveal && !s.reveal.shown && tierOf(save.data) >= 1) reveal();
  }

  return {
    update, cardHtml, wire, start, busy, places, showProgress,
    get closing() { return closing; },
    rush: (hours) => expand.rush(renoJob, hours),
    hoursLeft: () => (job() ? expand.hoursLeftOf(renoJob) : 0),
    // for tests
    debug: {
      // what is missing is given first (小魚乾 and materials), then the real start()
      start(give = true) {
        const t = nextTier();
        if (give && TIERS[t] && ON_SALE.includes(t)) {
          const m = save.data.mats || (save.data.mats = {});
          for (const [k, n] of Object.entries(TIERS[t].mats)) m[k] = Math.max(m[k] || 0, n);
          if (save.data.fish < TIERS[t].fish) save.addFish(TIERS[t].fish - save.data.fish);
          save.update({ mats: m });
        }
        return start();
      },
      // the crew is finished now (the ribbon; nothing applied)
      ready() { const s = S(); const j = job(); if (!j) return false; j.done = Math.min(j.done, clock.total); save.update({ sanheyuan: s }); makeReady(); return !!j.ready; },
      // ...and the door is pressed: applies at the reload
      finish() { if (!this.ready()) return false; seeNewHome(); return true; },
      // the next boot's apply throws (sanheyuan.debugFail; the game itself never writes it)
      fail(on = true) { const s = S(); if (!s) return false; if (on) s.debugFail = true; else delete s.debugFail; save.update({ sanheyuan: s }); save.flush(); return true; },
      refusal, lines, homeOut,
      get site() { return site; },
      get ribbon() { return ribbon; },
    },
  };
}
