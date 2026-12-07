import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { play } from './sfx.js';
import { closedJob } from './sanheyuan.js';
import { snap, img } from './thumbs.js';

// 慢慢旅社，住宿 (James 2026-12-06 三合院擴建): what happens at the inn behind the 三合院. hotel.js is
// the building; this file hangs everything else on the hooks it documents (hotel.spots,
// hotel.interact, hotel.setRoomLit, hotel.petCorner) and changes nothing in it.
//
// The inn takes guests only while the crew is enlarging the 三合院 (a tier-1 job in the save, from
// the payment until the reload into the bigger house, any hour, also when the family lives in
// another house). The rest of the time the 老闆娘 says so kindly, and the bowl and the tray are put
// away.
//
//   老闆娘 at the door   no job: 「我們的房間是留給家裡正在施工的客人的…」. Job: the stay panel.
//   the stay            100 條 for the room until the next noon (noon today when she pays before
//                       06:00). ONE payment is one stay, not one lie-down: getting up (a stray thumb
//                       on the stick is enough) and going back to bed before that noon costs
//                       nothing. Under 100 條 only the sofa is offered, and nobody is turned away.
//                       Paying also cleans her up (a made room): needs.freshen().
//   the room            there is no interior: a fade, the cat is out of sight, the camera looks at
//                       the inn's front with one upstairs window lit and a Zzz over it; she rests
//                       (kind 'sleep', so the night runs fast as in her own bed) unseen on the apron,
//                       between the sign and that window (so the camera has both in one picture);
//                       waking puts her back at the door.
//   the sofa            free, any time during the work: the same sleep at half the rate
//                       (needs.setOutMult reads restMult()).
//   the bowl            needs.feed({ at }): the rules of the bowl at home, the free 乾乾 for an empty
//                       backpack included. The tray: needs.cleanLitter(), free.
//
// The stay is in the save as sanheyuan.hotel = { until } (game minutes), written with the payment.
//
// createHotelStay also puts on the hotel object what the design calls hotel.offers(),
// hotel.restMult() and hotel.until, and hotel.stay = what this returns.

const PRICE = 100;
const NO_ROOM = '我們的房間是留給家裡正在施工的客人的，等你家要整修再來喔。';
const SOFA_ONLY = '沒關係，沙發給你躺，不收錢。';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function createHotelStay({
  hotel, world, save, clock, game, player, cat, needs, bubbles,
  dom, // { panel }
  fade = () => false, // fade(mid) → false when one is already running
  land = () => {}, // (place): put her there, the camera with her, and save where she is
  look = () => {}, // (zoom, yaw): the outdoor camera
}) {
  const sp = hotel?.spots || {};
  if (!sp.door || !hotel.interact) return { offers: () => false, restMult: () => 1, update() {}, until: 0, debug: {} }; // (no inn on this street: nothing to hang on)
  const panel = dom.panel;
  const F = world.homeFrame;
  const S = () => save.data.sanheyuan || null;
  const offers = () => closedJob(save.data)?.tier === 1; // (the tier-1 job only: while the second floor is built the house is lived in, no room is offered. James 2026-12-06 三合院擴建)
  const paidUntil = () => S()?.hotel?.until || 0;
  const paid = () => offers() && clock.total < paidUntil();
  const lines = []; // what was said here, newest last (for tests)
  const say = (t) => { lines.push(t); if (lines.length > 30) lines.shift(); game.say(t); };

  // ---- where things are ----
  const door = { pos: new THREE.Vector3(sp.door.x, 0, sp.door.z), heading: sp.door.face };
  const [roomX] = F.toLocal(sp.room.x, sp.room.z);
  const [, doorZ] = F.toLocal(sp.door.x, sp.door.z);
  // asleep "in the room": out of sight on the apron, between the sign and the lit window (outside
  // the building's footprint: the walls stay in the picture, and her thought is not over the window)
  const bed = (() => { const [x, z] = F.local(roomX * 0.6, doorZ - 1.6); return { x, z, face: sp.door.face }; })();
  const winAt = { x: sp.room.x, z: sp.room.z }; // (for the Zzz)
  const [cx, cz] = F.toLocal(sp.clerk.x, sp.clerk.z);
  const clerkAt = { x: sp.clerk.x, z: sp.clerk.z };
  const yawIn = Math.atan2(-F.n[0], -F.n[1]); // the camera behind her, looking at the inn's front

  // ---- the 老闆娘 behind the counter: one small mesh in the inn's own painted material ----
  {
    const col = new THREE.Color();
    const parts = [];
    const put = (geo, color, x, y, z) => {
      const g = (geo.index ? geo.toNonIndexed() : geo).translate(x, y, z);
      col.set(color);
      const n = g.attributes.position.count;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      parts.push(g);
    };
    const SKIN = '#f3d2b3';
    const HAIR = '#6a5648';
    const DRESS = '#6f9a8d';
    put(new THREE.CylinderGeometry(0.5, 0.72, 2.0, 10), DRESS, 0, 1.0, 0); // skirt (behind the counter)
    put(new THREE.CylinderGeometry(0.44, 0.52, 1.3, 10), DRESS, 0, 2.6, 0); // body
    put(new THREE.BoxGeometry(0.62, 1.5, 0.08), '#fbf1dc', 0, 2.2, -0.5); // apron
    put(new THREE.BoxGeometry(0.5, 0.1, 0.1), '#e2b23a', 0, 2.95, -0.47);
    for (const sd of [-1, 1]) {
      put(new THREE.CylinderGeometry(0.13, 0.12, 1.0, 6).rotateX(-0.55).rotateZ(sd * 0.25), DRESS, sd * 0.56, 2.72, -0.22); // arms, hands on the counter
      put(new THREE.SphereGeometry(0.15, 6, 5), SKIN, sd * 0.44, 2.3, -0.52);
    }
    put(new THREE.CylinderGeometry(0.16, 0.18, 0.2, 8), SKIN, 0, 3.32, 0);
    put(new THREE.SphereGeometry(0.58, 12, 9), SKIN, 0, 3.9, 0);
    put(new THREE.SphereGeometry(0.61, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.52), HAIR, 0, 3.97, 0.06);
    put(new THREE.SphereGeometry(0.3, 8, 6), HAIR, 0, 4.52, 0.12); // a bun
    for (const sd of [-1, 1]) {
      put(new THREE.SphereGeometry(0.065, 6, 5), '#3a2a20', sd * 0.21, 3.92, -0.54);
      put(new THREE.SphereGeometry(0.1, 6, 5).scale(1, 0.7, 0.4), '#f0a79a', sd * 0.34, 3.74, -0.47);
    }
    const mesh = new THREE.Mesh(mergeGeometries(parts), hotel.petCorner.material);
    for (const g of parts) g.dispose();
    mesh.position.set(cx, 0, cz);
    mesh.name = 'hotelClerk';
    hotel.root.add(mesh);
    mesh.updateMatrixWorld(true);
  }

  // ---- a picture of the inn for the panel (anything paid for shows what it is) ----
  const mirrored = F.u[0] * F.n[1] - F.n[0] * F.u[1] < 0;
  const pic = () => snap('hotel-inn', () => {
    const g = new THREE.Group();
    for (const m of [...hotel.shell.children, ...hotel.root.children]) {
      if (!m.isMesh || !m.visible || m.name === 'hotelClerk' || m === hotel.petCorner) continue;
      if (m.parent === hotel.root && m !== hotel.root.children[1]) continue; // (of the ground only the lobby and apron: the signpost stands by the house)
      g.add(new THREE.Mesh(m.geometry.clone(), m.material)); // (snap() throws the geometry away afterwards)
    }
    if (mirrored) g.scale.x = -1; // (the sign's writing is turned for this street: turn it back)
    return g;
  }, { angle: Math.PI + 0.55, tilt: 0.3, pad: 0.86 });

  // =================================================================== the panel
  let mine = false; // the panel shows this file's card
  const close = () => { if (mine) panel.classList.remove('show'); mine = false; };
  const untilOf = () => { const day0 = clock.total - clock.dayMin; return clock.dayMin < 360 ? day0 + 720 : day0 + 1440 + 720; };
  const dayWord = (until) => (Math.floor(until / 1440) + 1 <= clock.day ? '今天' : '明天');
  function card(text, extra = '') {
    return `<div class="quote inn"><span class="inn-head">${img(pic())}<span><b>慢慢旅社</b><small>老闆娘</small></span></span><p>「${text}」</p>${extra}</div>`;
  }
  function show(html) {
    panel.innerHTML = html;
    panel.classList.add('show');
    mine = true;
    panel.querySelectorAll('[data-inn]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.inn;
        close();
        if (k === 'pay') pay();
        else if (k === 'room') toRoom();
        else if (k === 'sofa') nap();
      };
    });
  }
  function talk() {
    play('click');
    if (!offers()) {
      lines.push(NO_ROOM);
      bubbles?.show(clerkAt, '不好意思呀～', 5.4, 3);
      show(`${card(NO_ROOM)}<button class="chip" data-inn="x">好，謝謝</button>`);
      return;
    }
    const free = '<small>大廳的碗可以吃飯，貓砂可以借用，都不收錢。</small>';
    const fish = save.data.fish;
    if (paid()) {
      const line = `歡迎回來～房間幫你留到${dayWord(paidUntil())}中午，隨時上去睡。`;
      lines.push(line);
      show(`${card(line, free)}<button class="chip buy" data-inn="room">回房間睡</button><button class="chip" data-inn="sofa">在沙發瞇一下（免費）</button><button class="chip" data-inn="x">先不用</button>`);
    } else if (fish >= PRICE) {
      const w = dayWord(untilOf());
      const line = `家裡在施工對吧？辛苦了。住一晚 ${PRICE} 條，房間留到${w}中午，中間進進出出都不用再付。`;
      lines.push(line);
      bubbles?.show(clerkAt, '歡迎光臨～', 5.4, 3);
      show(`${card(line, `<small>小魚乾持有 ${fish} 條</small>${free}`)}<button class="chip buy" data-inn="pay">住到${w}中午（${PRICE} 條）</button><button class="chip" data-inn="sofa">在沙發瞇一下（免費）</button><button class="chip" data-inn="x">先不用</button>`);
    } else {
      lines.push(SOFA_ONLY);
      bubbles?.show(clerkAt, '歡迎光臨～', 5.4, 3);
      show(`${card(SOFA_ONLY, `<small>住一晚要 ${PRICE} 條（小魚乾持有 ${fish} 條）；沙發隨時可以躺，只是睡起來精神回得慢一點。</small>${free}`)}<button class="chip buy" data-inn="sofa">在沙發瞇一下（免費）</button><button class="chip" data-inn="x">先不用</button>`);
    }
  }

  // =================================================================== the stay
  let asleep = null; // { mode: 'room' | 'sofa', settled, t }
  let hid = false; // this file took the cat out of sight
  function pay() {
    if (!offers()) return false;
    if (paid()) { toRoom(); return true; }
    if (save.data.fish < PRICE) { say(SOFA_ONLY); return false; }
    // the payment and the stay reach the disk together
    save.addFish(-PRICE);
    const s = S();
    s.hotel = { until: untilOf() };
    save.update({ sanheyuan: s });
    needs.freshen(); // a made room: clean, nothing to clear up (it writes the save)
    save.flush();
    play('pay', PRICE);
    toRoom();
    return true;
  }
  function toRoom() {
    if (!paid()) return false;
    close();
    const go = () => {
      asleep = { mode: 'room', settled: false, t: 0 };
      bubbles?.drop?.(clerkAt); // (her 歡迎光臨 would hang over the sign all night. James 2026-12-06 三合院擴建)
      cat.object.visible = false;
      hid = true;
      hotel.setRoomLit(true);
      game.rest({ x: bed.x, y: 0, z: bed.z, action: 'loaf', mood: 'asleep', kind: 'sleep', face: bed.face });
      look(2.4, yawIn);
      const n = clock.hour >= 19 || clock.hour < 6;
      say(n ? '旅社的床鋪得好整齊……晚安。（推搖桿就起床）' : '旅社的床鋪得好整齊……睡個午覺。（推搖桿就起床）');
      zzzT = 0.8;
    };
    if (!fade(go)) go();
    return true;
  }
  function nap() {
    if (!offers()) return false;
    close();
    asleep = { mode: 'sofa', settled: false, t: 0 };
    bubbles?.drop?.(clerkAt);
    game.rest({ x: sp.sofa.x, y: sp.sofa.y, z: sp.sofa.z, action: 'loaf', mood: 'asleep', kind: 'sleep', face: sp.sofa.face, hop: true });
    say('大廳的沙發軟軟的……瞇一下。（沙發睡，精神回得慢一點）');
    return true;
  }
  function woke(a) {
    if (a.mode !== 'room') return;
    hotel.setRoomLit(false);
    bubbles?.drop?.(winAt);
    // down from the room and out at the door (unless something else has taken her somewhere meanwhile)
    const near = Math.hypot(player.pos.x - bed.x, player.pos.z - bed.z) < 4;
    const back = () => {
      if (near) land(door);
      cat.object.visible = true;
      hid = false;
      const h = clock.hour;
      say(h >= 5 && h < 11 ? '早安！旅社的床真好睡。' : '睡了一下，舒服多了。');
    };
    if (!near || !fade(back)) back();
  }
  const restMult = () => (asleep?.mode === 'sofa' ? 0.5 : 1);

  // =================================================================== what can be pressed
  hotel.interact('door', { name: 'hotelClerk', r: 3, get label() { return offers() ? '慢慢旅社（找老闆娘）' : '慢慢旅社（問問看）'; }, run: talk });
  hotel.interact('eat', { name: 'hotelBowl', r: 1.9, label: '吃飯', enabled: offers, run: () => needs.feed({ at: sp.eat }) });
  hotel.interact('tray', { name: 'hotelTray', r: 1.9, label: '借用貓砂', enabled: offers, run: () => needs.cleanLitter({ line: '借旅社的貓砂用了一下，神清氣爽。' }) });
  hotel.interact('sofa', { name: 'hotelSofa', r: 2.4, label: '在沙發瞇一下（免費）', enabled: offers, run: nap });

  // =================================================================== every frame
  let tick = 0;
  let zzzT = 0;
  hotel.petCorner.visible = offers();
  function update(dt) {
    if (asleep) {
      asleep.t += dt;
      const k = player.restKind();
      if (k === 'sleep') asleep.settled = true;
      else if (asleep.settled || asleep.t > 2 || !player.isBusy()) { const a = asleep; asleep = null; woke(a); }
      if (asleep?.mode === 'room') {
        zzzT -= dt;
        if (zzzT <= 0) { zzzT = 3.2; bubbles?.show(winAt, pick(['Zzz……', 'Zzz…… 呼嚕', '呼嚕呼嚕……']), 8.4, 3); }
      }
    } else if (hid) { cat.object.visible = true; hid = false; hotel.setRoomLit(false); }
    tick -= dt;
    if (tick > 0) return;
    tick = 1;
    const on = offers();
    if (hotel.petCorner.visible !== on) hotel.petCorner.visible = on;
    // walked away from the counter: the card closes
    if (mine && (!panel.classList.contains('show') || !panel.querySelector('.inn'))) mine = false;
    if (mine && Math.hypot(player.pos.x - door.pos.x, player.pos.z - door.pos.z) > 9) close();
    // a stay left over from a job that is finished
    const s = S();
    if (s?.hotel && !on) { s.hotel = null; save.update({ sanheyuan: s }); }
  }

  const api = {
    update, offers, restMult,
    get until() { return paidUntil(); },
    get asleep() { return asleep?.mode || null; },
    price: PRICE,
    debug: { lines, talk, pay, toRoom, nap, bed, door },
  };
  hotel.stay = api;
  hotel.offers = offers;
  hotel.restMult = restMult;
  Object.defineProperty(hotel, 'until', { configurable: true, get: paidUntil });
  return api;
}
