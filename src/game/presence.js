// 共享世界・線上看到對方 (James 2026-12-06「我們在共享世界應該要能看到對方啊！」): while both players
// are in the game, each sees the other's cat in the city, walking or driving, with a name over
// her head, and can wave or send a heart. Each clock stays its own (James chose option A), so the
// sky can differ; only where the cat is and what she is doing is shared.
//
// Firestore worlds/{wid}/live/{uid} = { x, z, h, m, e, at } — m: 'walk' | 'car' | 'moto' | 'in'
// (indoors: not shown), e: { k: 'wave' | 'heart', n } (the last emote, n counts up).
// Written every 2 s while the other player is around and something changed (10 s otherwise);
// nothing is written while playing alone, so the free tier is plenty for two.
import * as THREE from 'three';

const SEND_MS = 2000;
const KEEP_MS = 10000;
const STALE_MS = 25000; // nothing heard for this long: the other cat goes away
const EMOTES = { wave: { icon: '👋', say: (n) => `${n}在跟我揮手！`, line: '揮手' }, heart: { icon: '💗', say: (n) => `${n}送我一顆愛心～`, line: '比愛心' } };

function nameSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 30px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  const w = Math.min(248, g.measureText(text).width + 28);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.beginPath();
  g.roundRect((256 - w) / 2, 8, w, 48, 24);
  g.fill();
  g.fillStyle = '#5a3f2f';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(4, 1, 1);
  s.renderOrder = 10;
  return s;
}

export function createPresence({ shared, cloud, scene, createCat, carModel, motoModel, player, rideOf, catHeading, isIndoors, thoughts, bubbles, onNear = () => {} }) {
  let unsub = null;
  let watching = null;
  let last = null; // the other player's latest record
  let sentAt = 0;
  let sentKey = '';
  let emoteN = 0;
  let myEmote = null;
  let shownEmote = -1;
  // the other cat
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const cat = createCat();
  root.add(cat.object);
  const vehicles = { car: carModel ? carModel.clone(true) : null, moto: motoModel ? motoModel.clone(true) : null };
  for (const v of Object.values(vehicles)) if (v) { v.visible = false; root.add(v); }
  let label = null;
  let labelName = '';
  const pos = new THREE.Vector3();
  const goal = new THREE.Vector3();
  let heading = 0;
  let goalH = 0;
  let speed = 0;
  let t = 0;
  const anchor = { x: 0, z: 0 }; // for the speech bubble

  const api = () => cloud.api;
  function listen() {
    const p = shared.partner;
    const a = api();
    const key = a && shared.active && p ? `${shared.world?.code}|${p.uid}` : null;
    if (key === watching) return;
    unsub?.();
    unsub = null;
    watching = key;
    last = null;
    if (!key) return;
    const wid = shared.wid;
    unsub = a.F.onSnapshot(a.F.doc(a.db, 'worlds', wid, 'live', p.uid), (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      const first = !last;
      last = { ...d, heard: Date.now() };
      if (first) { pos.set(d.x, 0, d.z); goal.copy(pos); heading = goalH = d.h || 0; }
    }, () => {});
  }

  // what this cat is doing now
  function mine() {
    const r = rideOf();
    const p = r ? r.object.position : player.pos;
    const m = isIndoors(player.pos) ? 'in' : r ? r.name === 'car' ? 'car' : 'moto' : 'walk';
    return { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, h: Math.round((r ? r.heading : catHeading()) * 100) / 100, m };
  }
  async function send(force = false) {
    const a = api();
    if (!a || !shared.active || !shared.partner || !shared.signedIn) return;
    // only while the other player is in the game (seen in the last few minutes) or watching us
    if (!force && !shared.online() && !(last && Date.now() - last.heard < STALE_MS)) return;
    const d = mine();
    const key = `${d.x}|${d.z}|${d.m}|${emoteN}`;
    const now = Date.now();
    if (!force && key === sentKey && now - sentAt < KEEP_MS) return;
    sentKey = key;
    sentAt = now;
    try {
      await a.F.setDoc(a.F.doc(a.db, 'worlds', shared.wid, 'live', shared.myUid()), { ...d, e: myEmote || null, at: now });
    } catch { /* offline: next time */ }
  }
  let sendT = 0;

  function emote(k) {
    if (!EMOTES[k]) return;
    emoteN++;
    myEmote = { k, n: emoteN };
    send(true);
    thoughts.say(`對${shared.partner?.name || '朋友'}${EMOTES[k].line}${EMOTES[k].icon}`);
  }

  // within this distance the other cat is drawn
  const SEE = 260;
  function update(dt) {
    t += dt;
    listen();
    sendT -= dt;
    if (sendT <= 0) { sendT = SEND_MS / 1000; send(); }
    const fresh = last && Date.now() - last.heard < STALE_MS && last.m !== 'in';
    if (!fresh) { root.visible = false; onNear(null); return; }
    const p = shared.partner;
    if (label === null || labelName !== p.name) {
      if (label) { root.remove(label); label.material.map.dispose(); }
      label = nameSprite(p.name || '朋友');
      labelName = p.name;
      root.add(label);
    }
    goal.set(last.x, 0, last.z);
    goalH = last.h || 0;
    // glide toward where they are (2 s between updates): fast enough to keep up with a car
    const gap = pos.distanceTo(goal);
    if (gap > 120) pos.copy(goal);
    else pos.lerp(goal, Math.min(1, dt * 1.6));
    speed = speed * 0.8 + (gap * 1.6) * 0.2;
    let dh = goalH - heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    heading += dh * Math.min(1, dt * 4);
    const d = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z);
    root.visible = d < SEE && !isIndoors(player.pos);
    const m = last.m;
    for (const [k, v] of Object.entries(vehicles)) if (v) v.visible = m === k;
    const v = vehicles[m];
    if (v) {
      v.position.set(pos.x, 0, pos.z);
      v.rotation.set(0, heading, 0);
      cat.object.position.set(pos.x, m === 'moto' ? 0.95 : 0.55, pos.z);
      cat.object.rotation.y = heading;
      cat.setAction('sit');
      cat.setMove(0);
    } else {
      cat.object.position.set(pos.x, 0, pos.z);
      cat.object.rotation.y = heading;
      if (speed > 0.4) { if (cat.getAction() !== 'move') cat.setAction('move'); cat.setMove(Math.min(14, speed)); } else { cat.setMove(0); if (cat.getAction() === 'move') cat.setAction('sit'); }
    }
    cat.update(t, dt);
    label.position.set(pos.x, (v ? 3.6 : 2.6), pos.z);
    anchor.x = pos.x;
    anchor.z = pos.z;
    // their emote
    if (last.e && last.e.n !== shownEmote) {
      const first = shownEmote === -1;
      shownEmote = last.e.n;
      if (!first && EMOTES[last.e.k]) {
        bubbles.show(anchor, EMOTES[last.e.k].icon, v ? 4.4 : 3.4, 3);
        if (root.visible) thoughts.say(EMOTES[last.e.k].say(p.name || '朋友'));
      }
    }
    onNear(root.visible && d < 40 ? p : null);
  }
  return {
    update, emote, get near() { return root.visible; }, EMOTES,
    // tests: pretend the other player's record arrived
    debug: { feed(d) { const first = !last; last = { ...d, heard: Date.now() }; if (first) { pos.set(d.x, 0, d.z); goal.copy(pos); heading = goalH = d.h || 0; } }, mine },
  };
}
