// 共享世界 (James 2026-12-05「兩個人、不同帳號、在同一個世界玩」, plan approved the same day; built
// after the 永和/萬華/北投/信義 districts as he asked). Phase 1: a shared city, not live play yet.
//
// - A player who has been playing makes a world and gets an invite code. Their save only gains
//   save.data.shared = { wid, name }; nothing else in it changes.
// - A friend signs in with their own Google account on a NEW save and types the code. They get the
//   first free district of STARTERS (永和 first) as their own, open from the start and at starter
//   prices (civic.js `starter`).
// - Every district belongs to one player: the one who first pays into a lot there (a Firestore
//   transaction, so two people can never get the same district). The world's maker owns, at once,
//   every district they have already put money into.
// - The other player's builds are shown and can be used, never built on. They are read from the
//   shared world record (worlds/{wid}/players/{uid}) and are never written into this player's
//   save (a copy is kept in localStorage only, so the town looks the same offline).
// - Opening a district counts the builds of everybody in the world (civic.js `builtIn`).
// - Houses: whoever buys one first owns it in the shared world too (claims/house_<id>, James
//   2026-12-06「別人買過的房子應該也要同步」); the other sees it as theirs, not for sale.
// - Money, stocks, the houses' insides and rent, the bank, 拉拉 and 高市長, street friends and the 圖鑑 stay per player.
// - Each player's clock stays their own and stops while they're away (James chose option A).
// - Gifts: something from the backpack, posted to the other player's mailbox (3 a real day).
//
// Firestore (rules in firestore.rules):
//   worlds/{wid}            { owner, members: [uid…] (≤2), names: { uid: name }, code, created }
//   worlds/{wid}/claims/{d} { uid, at }                       create once, never changed
//   worlds/{wid}/players/{uid} { name, lots: { id: { b, lv, busy } }, styles: { d: key }, seen, day }
//   worlds/{wid}/gifts/{id} { from, to, fromName, key, n, note, at }  deleted once received
//   invites/{code}          { wid, owner }

import { tierOf } from './sanheyuan.js';
export const STARTERS = ['yonghe', 'datong', 'luzhou', 'shilin', 'wanhua', 'tamsui', 'zhongshan', 'beitou', 'xinyi'];
export const MAX_PLAYERS = 2;
export const GIFTS_PER_DAY = 3;
const ONLINE_MS = 5 * 60000; // seen within 5 minutes = playing now
const BEAT_MS = 2 * 60000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createShared({ cloud, save, onChange = () => {} }) {
  const S = () => save.data.shared || null;
  let me = null; // the signed-in Firebase user
  let world = null;
  let claims = {}; // district → uid
  let partner = null; // { uid, name, lots, styles, seen }
  let unsub = [];
  let unsubPartner = null;
  let civic = null;
  let mail = null;
  let pubTimer = null;
  const api = () => cloud.api;
  const cacheKey = () => `slowslow.shared.cache.${S()?.wid}`;
  // the last known world, so the city looks the same before the sign-in answers or offline
  function loadCache() {
    try {
      const c = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
      if (c) { claims = c.claims || {}; partner = c.partner || null; world = c.world || null; }
    } catch { /* nothing cached */ }
  }
  function saveCache() {
    try { localStorage.setItem(cacheKey(), JSON.stringify({ claims, partner, world })); } catch { /* full */ }
  }
  const changed = () => { saveCache(); civic?.refreshShared?.(); onChange(); };
  if (S()?.wid) loadCache();

  const myUid = () => me?.uid || S()?.uid || null;
  const owner = (d) => claims[d] || null;
  const foreign = (d) => !!S()?.wid && !!claims[d] && claims[d] !== myUid();
  const mine = (d) => !!S()?.wid && claims[d] === myUid();
  const online = () => !!partner?.seen && Date.now() - partner.seen < ONLINE_MS;

  cloud.onUser((u) => { me = u; lostCheck = null; resub(); });

  function stop() {
    for (const f of unsub) f();
    unsub = [];
    unsubPartner?.();
    unsubPartner = null;
  }
  function resub() {
    stop();
    const a = api();
    if (!me || !a || !S()?.wid) { onChange(); return; }
    if (S().uid && S().uid !== me.uid) { onChange(); return; } // another account signed in on this save
    const { F, db } = a;
    const wid = S().wid;
    unsub.push(F.onSnapshot(F.doc(db, 'worlds', wid), (snap) => {
      if (!snap.exists()) return;
      world = snap.data();
      const p = (world.members || []).find((u) => u !== me.uid) || null;
      if (p && partner?.uid !== p) { partner = { uid: p, name: world.names?.[p] || '朋友', lots: {}, styles: {} }; }
      if (p) subPartner(p);
      changed();
    }, () => {}));
    unsub.push(F.onSnapshot(F.collection(db, 'worlds', wid, 'claims'), (qs) => {
      claims = {};
      qs.forEach((d) => { claims[d.id] = d.data().uid; });
      changed();
    }, () => {}));
    unsub.push(F.onSnapshot(F.query(F.collection(db, 'worlds', wid, 'gifts'), F.where('to', '==', me.uid)), (qs) => {
      for (const ch of qs.docChanges()) if (ch.type === 'added') receive(ch.doc);
    }, () => {}));
    publishSoon(1000);
    pointTo(wid);
  }
  // 斷線救回 (James 2026-12-06: yourulalalala's save came back without its world, the panel offered
  // 建立／加入 again while the world still listed her): the account's save document also keeps
  // which world it is in, outside the save itself, so a save replaced by another copy can be
  // reconnected from the panel. Cleared by 離開共享世界.
  let pointed = '';
  function pointTo(wid) {
    const a = api();
    if (!a || !me || pointed === `${me.uid}|${wid}`) return;
    pointed = `${me.uid}|${wid}`;
    a.F.setDoc(a.F.doc(a.db, 'saves', me.uid), { world: wid || a.F.deleteField() }, { merge: true }).catch(() => { pointed = ''; });
  }
  // a world this account is a member of but this save has lost: { wid, partner } or null
  let lostCheck = null;
  async function findLost() {
    const a = api();
    if (!a || !me || S()?.wid) return null;
    try {
      const doc = await a.F.getDoc(a.F.doc(a.db, 'saves', me.uid));
      const wid = doc.exists() ? doc.data().world : null;
      if (!wid) return null;
      const w = await a.F.getDoc(a.F.doc(a.db, 'worlds', wid));
      if (!w.exists() || !(w.data().members || []).includes(me.uid)) return null;
      const d = w.data();
      const p = d.members.find((u) => u !== me.uid);
      return { wid, world: d, partner: p ? d.names?.[p] || '朋友' : null };
    } catch { return null; }
  }
  // back into a world this account already belongs to (no new claim, no welcome money again)
  async function rejoin(wid, world0 = null) {
    const a = api();
    if (!a || !me) return { ok: false, why: '要先用 Google 登入。' };
    const { F, db } = a;
    let w = world0;
    try { if (!w) { const g = await F.getDoc(F.doc(db, 'worlds', wid)); w = g.exists() ? g.data() : null; } } catch (e) { return { ok: false, why: `雲端沒有回應（${e.code || e}），請稍後再試。` }; }
    if (!w || !(w.members || []).includes(me.uid)) return { ok: false, why: '這個世界裡沒有你。' };
    let mineP = null;
    try { const g = await F.getDoc(F.doc(db, 'worlds', wid, 'players', me.uid)); mineP = g.exists() ? g.data() : null; } catch { /* name from the world */ }
    let starter = null;
    try {
      const qs = await F.getDocs(F.collection(db, 'worlds', wid, 'claims'));
      claims = {};
      qs.forEach((d) => { claims[d.id] = d.data().uid; });
      if (w.owner !== me.uid) starter = STARTERS.find((d) => claims[d] === me.uid) || null;
    } catch { /* claims arrive with the listener */ }
    const name = mineP?.name || w.names?.[me.uid] || nameOf();
    save.update({ shared: { wid, uid: me.uid, name, ...(w.owner === me.uid ? { code: w.code } : {}), ...(starter ? { starter } : {}), since: Date.now() } });
    save.flush?.();
    lostCheck = null;
    resub();
    changed();
    return { ok: true, partner: (w.members || []).filter((u) => u !== me.uid).map((u) => w.names?.[u] || '朋友')[0] || null };
  }
  let partnerSub = null;
  function subPartner(p) {
    if (partnerSub === p && unsubPartner) return;
    unsubPartner?.();
    partnerSub = p;
    const { F, db } = api();
    unsubPartner = F.onSnapshot(F.doc(db, 'worlds', S().wid, 'players', p), (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      partner = { uid: p, name: d.name || world?.names?.[p] || '朋友', lots: d.lots || {}, styles: d.styles || {}, seen: d.seen?.toMillis?.() || 0, day: d.day || 0, home: d.home || null };
      changed();
    }, () => {});
  }

  // ---- publishing this player's builds ----
  function publishSoon(ms = 15000) {
    clearTimeout(pubTimer);
    pubTimer = setTimeout(publish, ms);
  }
  let noHomeKey = false;
  async function publish() {
    const a = api();
    if (!a || !S()?.wid || !me || (S().uid && S().uid !== me.uid)) return false;
    const ds = Object.keys(claims).filter((d) => claims[d] === me.uid && !d.startsWith('house_'));
    const { lots, styles } = civic?.mine(ds) || { lots: {}, styles: {} };
    const rec = { name: S().name || '', lots, styles, seen: a.F.serverTimestamp(), day: save.data.clock ? Math.floor(save.data.clock.min / 1440) + 1 : 1 };
    // where this player's 三合院 stands and how big (James 2026-12-06: the other player sees it there,
    // partner-home.js). Rules published before 2026-12-06 refuse the key: then it goes without it
    const home = { at: save.data.homeAt || 'kinmen', tier: tierOf(save.data) };
    const doc = a.F.doc(a.db, 'worlds', S().wid, 'players', me.uid);
    try {
      if (!noHomeKey) {
        try { await a.F.setDoc(doc, { ...rec, home }); return true; } catch (e) { if (e?.code !== 'permission-denied') return false; noHomeKey = true; }
      }
      await a.F.setDoc(doc, rec);
      return true;
    } catch { return false; }
  }
  setInterval(() => { if (!document.hidden && S()?.wid) publish(); }, BEAT_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S()?.wid) publish(); });

  // ---- making and joining a world ----
  const code6 = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
  const nameOf = (n) => String(n || me?.displayName || '玩家').trim().slice(0, 12) || '玩家';
  async function create(name, myDistricts) {
    const a = api();
    if (!a) return { ok: false, why: '要先用 Google 登入。' };
    if (S()?.wid) return { ok: false, why: '已經在共享世界裡了。' };
    const { F, db } = a;
    const wid = F.doc(F.collection(db, 'worlds')).id;
    const code = code6();
    name = nameOf(name);
    try {
      await F.setDoc(F.doc(db, 'worlds', wid), { owner: me.uid, members: [me.uid], names: { [me.uid]: name }, code, created: F.serverTimestamp() });
      await F.setDoc(F.doc(db, 'invites', code), { wid, owner: me.uid });
      for (const d of myDistricts) await F.setDoc(F.doc(db, 'worlds', wid, 'claims', d), { uid: me.uid, at: F.serverTimestamp() });
    } catch (e) { return { ok: false, why: `雲端沒有回應（${e.code || e}），請稍後再試。` }; }
    save.update({ shared: { wid, uid: me.uid, name, code, since: Date.now() } });
    save.flush?.();
    claims = Object.fromEntries(myDistricts.map((d) => [d, me.uid]));
    resub();
    changed();
    return { ok: true, code };
  }
  async function join(code, name, canJoin) {
    const a = api();
    if (!a) return { ok: false, why: '要先用 Google 登入。' };
    if (S()?.wid) return { ok: false, why: '已經在共享世界裡了。' };
    const { F, db } = a;
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) return { ok: false, why: '邀請碼是 6 個英文字母和數字。' };
    name = nameOf(name);
    let wid;
    try {
      const inv = await F.getDocFromServer(F.doc(db, 'invites', code));
      if (!inv.exists()) return { ok: false, why: '找不到這個邀請碼，再確認一次。' };
      wid = inv.data().wid;
      // already in that world (this save lost it): just reconnect
      try { const w = await F.getDoc(F.doc(db, 'worlds', wid)); if (w.exists() && (w.data().members || []).includes(me.uid)) return { ...(await rejoin(wid, w.data())), back: true }; } catch { /* not a member: carry on */ }
      if (inv.data().owner === me.uid) return { ok: false, why: '這是你自己的邀請碼，要給朋友用喔。' };
      const why = canJoin();
      if (why) return { ok: false, why };
      await F.updateDoc(F.doc(db, 'worlds', wid), { members: F.arrayUnion(me.uid), [`names.${me.uid}`]: name });
    } catch (e) {
      return { ok: false, why: e.code === 'permission-denied' ? `這個世界已經滿了（最多 ${MAX_PLAYERS} 人）。` : `雲端沒有回應（${e.code || e}），請稍後再試。` };
    }
    save.update({ shared: { wid, uid: me.uid, name, since: Date.now() } });
    save.flush?.();
    // the first free district becomes this player's own (open at once, starter prices)
    let starter = null;
    try {
      const qs = await F.getDocsFromServer(F.collection(db, 'worlds', wid, 'claims'));
      claims = {};
      qs.forEach((d) => { claims[d.id] = d.data().uid; });
      for (const d of STARTERS) {
        if (claims[d]) continue;
        if (await claim(d)) { starter = d; break; }
      }
    } catch { /* claimed on the next try below */ }
    save.update({ shared: { ...S(), starter } });
    welcome();
    save.flush?.();
    resub();
    changed();
    return { ok: true, starter };
  }
  // 受邀啟動資金 (James 2026-12-05): a player who joins with an invite code gets every letter ever
  // sent (mail.js reads save.data.invitedAt) and 5000 小魚乾 in a welcome letter, once per save
  // (invitedAt stays after leaving the world, so joining again gives nothing more)
  function welcome() {
    if (save.data.invitedAt) return;
    save.update({ invitedAt: Date.now() });
    mail?.post({
      id: 'world-invite-welcome', title: '歡迎來到共享世界！受邀啟動資金 5000 條 🐟', from: '林慢慢營運團隊', date: '共享世界',
      body: `${S()?.name || '你'}好：\n\n謝謝你接受朋友的邀請！送你 5000 條小魚乾當作受邀啟動資金，以前寄給大家的信也都補寄給你了，記得去信箱一封一封領。\n\n${S()?.starter ? `你的第一區是${{ yonghe: '永和', datong: '大同', luzhou: '蘆洲', shilin: '士林', wanhua: '萬華', tamsui: '淡水', zhongshan: '中山', beitou: '北投', xinyi: '信義' }[S().starter] || ''}，一開始就開放，建設都半價。` : ''}祝你們玩得開心！`,
      gifts: [{ kind: 'fish', n: 5000 }],
    });
    mail?.refresh?.();
  }
  // the first payment into a district not yet anybody's: it becomes this player's (once, for good)
  async function claim(d) {
    if (claims[d]) return claims[d] === myUid();
    const a = api();
    if (!a || !S()?.wid) return false;
    const { F, db } = a;
    const ref = F.doc(db, 'worlds', S().wid, 'claims', d);
    try {
      const got = await F.runTransaction(db, async (tx) => {
        const cur = await tx.get(ref);
        if (cur.exists()) return cur.data().uid;
        tx.set(ref, { uid: me.uid, at: F.serverTimestamp() });
        return me.uid;
      });
      claims[d] = got;
      changed();
      return got === me.uid;
    } catch {
      return false;
    }
  }
  // 賣房子 (James 2026-12-06): a house sold goes back on the market for both players; only one's own
  // house_<id> claim can be taken away (firestore.rules). If that fails the claim just stays.
  async function unclaim(d) {
    if (!d.startsWith('house_') || claims[d] !== myUid()) return false;
    const a = api();
    if (!a || !S()?.wid) return false;
    try {
      await a.F.deleteDoc(a.F.doc(a.db, 'worlds', S().wid, 'claims', d));
      delete claims[d];
      changed();
      return true;
    } catch {
      return false;
    }
  }
  // stop sharing on this save (the world record keeps what was built; the city goes back to solo)
  function leave() {
    stop();
    try { localStorage.removeItem(cacheKey()); } catch { /* ignore */ }
    save.update({ shared: null });
    pointTo(null);
    claims = {};
    partner = null;
    world = null;
    changed();
  }

  // ---- gifts ----
  const today = () => new Date().toLocaleDateString('sv');
  const sentToday = () => (S()?.giftDay === today() ? S().giftN || 0 : 0);
  async function sendGift(key, n, note = '') {
    const a = api();
    if (!a || !partner) return { ok: false, why: '對方還沒加入，或是你還沒登入。' };
    if (sentToday() >= GIFTS_PER_DAY) return { ok: false, why: `今天已經送了 ${GIFTS_PER_DAY} 次，明天再送吧。` };
    const have = save.data.bag?.[key] || 0;
    n = Math.max(1, Math.min(Math.floor(n) || 1, have, 20));
    if (!have) return { ok: false, why: '背包裡沒有這個了。' };
    const { F, db } = a;
    try {
      await F.addDoc(F.collection(db, 'worlds', S().wid, 'gifts'), { from: me.uid, to: partner.uid, fromName: S().name || '', key: String(key).slice(0, 40), n, note: String(note || '').slice(0, 60), at: F.serverTimestamp() });
    } catch (e) { return { ok: false, why: `沒送出去（${e.code || e}），請稍後再試。` }; }
    const bag = { ...save.data.bag };
    bag[key] -= n;
    if (bag[key] <= 0) delete bag[key];
    save.update({ bag, shared: { ...S(), giftDay: today(), giftN: sentToday() + 1 } });
    return { ok: true, n };
  }
  function receive(doc) {
    const g = doc.data();
    if (!mail || !g?.key) return;
    mail.post({
      id: `world-gift-${doc.id}`, title: `${g.fromName || '朋友'}送你禮物`, from: g.fromName || '朋友', date: '共享世界',
      body: `${g.fromName || '朋友'}從共享世界寄來一份禮物：${g.key} ×${g.n || 1}。${g.note ? `\n\n「${g.note}」` : ''}`,
      gifts: [{ kind: 'item', key: g.key, n: g.n || 1 }],
    });
    const a = api();
    if (a) a.F.deleteDoc(doc.ref).catch(() => {});
  }

  return {
    unclaim,
    get active() { return !!S()?.wid; },
    get wid() { return S()?.wid || null; },
    get signedIn() { return !!me; },
    get name() { return S()?.name || ''; },
    get code() { return world?.code || S()?.code || ''; },
    get world() { return world; },
    get partner() { return partner; },
    get starter() { return S()?.starter || null; },
    get claims() { return claims; },
    myUid, owner, foreign, mine, online, claim, create, join, rejoin, leave, sendGift, publishSoon,
    // a lost world for the panel (asked once per sign-in; null when none)
    lost() { if (!lostCheck) lostCheck = findLost(); return lostCheck; },
    sentToday, nameOfUid: (u) => (u === myUid() ? S()?.name || '我' : partner?.uid === u ? partner.name : world?.names?.[u] || '朋友'),
    // what the other player has built on a lot of a district of theirs: { b, lv, busy } or null
    lot: (id) => partner?.lots?.[id] || null,
    style: (d) => partner?.styles?.[d] || null,
    attach({ civic: c, mail: m }) { if (c) civic = c; if (m) mail = m; changed(); },
  };
}
