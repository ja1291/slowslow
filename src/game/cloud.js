import { CLOUD } from './cloud-config.js';
import { describe, when } from './save.js';

// Cloud saves: sign in with Google, and the save follows you between phone and computer.
// The local save (this browser) stays the working copy; the cloud copy is uploaded every 30
// seconds and when you leave the page. Firestore keeps its own offline queue on this device
// (IndexedDB), so a save made while the connection is down, or one still on its way when the page
// is closed, goes up by itself the next time the game is open and online.
//
// Next to the save the account keeps snapshots (one document, `snaps`): the last 6 hourly ones,
// one per game morning for a week, and 4 "重要" ones (before 從頭開始 / 復原 / a device's copy
// replacing the account's). Firebase is only downloaded once cloud saving is configured.

const SLOTS = { hour: 6, day: 7, mark: 4 };
const TIMEOUT = 10000;

export function createCloud({ save, onStatus = () => {} }) {
  let user = null;
  let api = null;
  let lastUploaded = 0;
  // the save as this device last left it. Load-time fix-ups (a room moved over to a new layout)
  // write the save before the sign-in answers, and that write must not make an old save look new.
  const loadedAt = save.data.savedAt || 0;
  let busy = false;
  const userListeners = []; // 共享世界 (shared.js) follows the sign-in too
  let status = CLOUD ? '未登入' : '雲端存檔尚未設定';
  const set = (s) => { status = s; onStatus(); };
  // a write that hasn't been confirmed in time is still queued on this device and will go up later
  const timed = (p) => Promise.race([p.then(() => true), new Promise((r) => setTimeout(() => r(false), TIMEOUT))]);

  async function init() {
    if (!CLOUD) return;
    const [{ initializeApp }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const app = initializeApp(CLOUD);
    const auth = A.getAuth(app);
    // local test only: `localStorage['slowslow.emu'] = '1'` talks to the Firebase emulators
    // (firestore 8085, auth 9099, memory cache) and signs in as `slowslow.emuUid`; never set on real devices
    let emu = null;
    try { emu = localStorage.getItem('slowslow.emu') && (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? localStorage.getItem('slowslow.emuUid') || 'emu' : null; } catch { /* no storage */ }
    let db;
    try {
      db = emu ? F.initializeFirestore(app, { experimentalForceLongPolling: true }) : F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
    } catch {
      db = F.getFirestore(app); // private mode / no IndexedDB: online only
    }
    api = { A, F, auth, db };
    if (emu) {
      F.connectFirestoreEmulator(db, '127.0.0.1', 8085);
      A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
      const now = Math.floor(Date.now() / 1000);
      A.signInWithCustomToken(auth, `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit', iat: now, exp: now + 3600, iss: 'x', sub: 'x', uid: emu })}.`).catch((e) => console.error('emu sign-in', e));
    }
    A.getRedirectResult(auth).catch(() => {});
    A.onAuthStateChanged(auth, (u) => {
      user = u;
      for (const f of userListeners) { try { f(u); } catch (e) { console.error(e); } }
      if (u) { set('已登入，同步中……'); syncOnLogin(); } else set('未登入');
    });
  }

  async function login() {
    if (!api) return;
    const { A, auth } = api;
    const provider = new A.GoogleAuthProvider();
    try {
      await A.signInWithPopup(auth, provider);
    } catch (e) {
      // pop-ups blocked (some phone browsers): go the redirect way
      if (/popup|cancelled/.test(String(e.code || e))) await A.signInWithRedirect(auth, provider);
      else set(`登入失敗：${e.code || e}`);
    }
  }
  async function logout() {
    if (!api) return;
    await upload(true);
    await api.A.signOut(api.auth);
  }

  const ref = () => api.F.doc(api.db, 'saves', user.uid);
  const meta = () => ({ updated: api.F.serverTimestamp(), device: navigator.userAgent.slice(0, 120) });
  // the account's document as the server has it now (falls back to this device's cached copy)
  async function fetchDoc(serverOnly = false) {
    try {
      return await api.F.getDocFromServer(ref());
    } catch (e) {
      if (serverOnly) throw e;
      return api.F.getDoc(ref());
    }
  }
  // which slot a snapshot goes in: rotating through the slots of its kind
  function slot(kind, at, day) {
    if (kind === 'day') return `d${(day || 0) % SLOTS.day}`;
    if (kind === 'hour') return `h${Math.floor(at / 3600000) % SLOTS.hour}`;
    let n = 0;
    try { n = (+localStorage.getItem('slowslow.markslot') || 0) + 1; localStorage.setItem('slowslow.markslot', n); } catch { n = Math.floor(at / 1000); }
    return `m${n % SLOTS.mark}`;
  }
  // 雲端存檔塞滿 (James 2026-12-06): the account's document holds the save and up to 17 snapshots,
  // each a full copy of the save. A late-game save is ~80 KB (Chinese text is 3 bytes a character),
  // so a player's document reached Firestore's 1 MB limit and every upload after that was refused:
  // their cloud save stayed on day 36 while they played on to day 46. Snapshots are now stored
  // gzipped (`gz`, base64, about a fifth of the size), and a document that still holds plain ones is
  // packed the next time the game signs in, or as soon as a write is refused for its size.
  const canZip = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  async function zip(str) {
    const buf = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    const b = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  async function unzip(b64) {
    const bin = atob(b64);
    const b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  const snapEntry = async (s) => {
    const json = JSON.stringify(s.data);
    const base = { at: s.at, kind: s.kind, label: s.label || '', savedAt: s.data.savedAt || 0 };
    if (canZip) { try { return { ...base, gz: await zip(json) }; } catch { /* plain below */ } }
    return { ...base, json };
  };
  const entryData = async (e) => JSON.parse(e.gz ? await unzip(e.gz) : e.json);
  const tooBig = (e) => e?.code === 'invalid-argument' || /maximum|too large|exceeds|size/i.test(String(e?.message || ''));
  // the plain snapshots in the account's document, gzipped in place (one write)
  let slimming = null;
  async function slim(doc = null) {
    if (!canZip || !user || split) return false;
    if (slimming) return slimming;
    slimming = (async () => {
      try {
        if (!doc) { const snap = await fetchDoc(true); if (!snap.exists()) return false; doc = snap.data(); }
        const up = {};
        for (const [k, e] of Object.entries(doc.snaps || {})) if (e && e.json && !e.gz) up[k] = { gz: await zip(e.json), json: api.F.deleteField() };
        if (!Object.keys(up).length) return false;
        return await timed(api.F.setDoc(ref(), { snaps: up }, { merge: true }));
      } catch (e) { console.error('slim', e); return false; }
    })();
    const p = slimming;
    p.finally(() => { if (slimming === p) slimming = null; });
    return p;
  }
  // a write refused because the document is too big: pack the snapshots and send the save again
  const watch = (p) => { p.catch((e) => { if (tooBig(e)) slim().then((ok) => ok && upload(true)); }); return p; };

  // 存檔拆分 (James 2026-12-06 「思考如何設計存檔」, then 「開始，…還是要留一份目前最新的檔案當做備份」):
  // the account's document holds only the save; each snapshot is its own document in
  // saves/{uid}/snaps/{slot} (gzipped, ~30 KB each, the same 17 slots), so no document gets near
  // Firestore's 1 MB again. Moving an account over happens once, at sign-in:
  //   1. a backup that is never changed or deleted: saves/{uid}/backup/{at}-cloud (the account's
  //      save as the server has it) and {at}-device (this device's save), both listed in 存檔紀錄;
  //   2. every old snapshot copied to its own document;
  //   3. all of them read back from the server and checked (same time, same save inside);
  //   4. only then the old snapshots are taken out of the account's document and it is marked
  //      `split: 1`. Anything failing (no network, rules not published yet) leaves the account as it
  //      was, still working the old way (snapshots gzipped inside the document), and it is tried
  //      again next time.
  let split = false;
  const snapRef = (k) => api.F.doc(api.db, 'saves', user.uid, 'snaps', k);
  const snapsCol = () => api.F.collection(api.db, 'saves', user.uid, 'snaps');
  const backupCol = () => api.F.collection(api.db, 'saves', user.uid, 'backup');
  async function migrate(doc) {
    if (split) return true;
    if (doc?.split) { split = true; return true; }
    if (!canZip || !navigator.onLine) return false;
    const { F } = api;
    try {
      const at = Date.now();
      const backups = [];
      if (doc?.json) backups.push({ id: `${at}-cloud`, json: doc.json, savedAt: doc.savedAt || 0, at, label: '拆分前備份（雲端那份）' });
      backups.push({ id: `${at}-device`, json: JSON.stringify(save.data), savedAt: save.data.savedAt || 0, at, label: '拆分前備份（這台裝置）' });
      // (a try that stopped halfway already left its backup: kept, not made again)
      const had = (await F.getDocsFromServer(backupCol())).docs.filter((x) => /拆分前/.test(x.data().label || ''));
      if (had.length >= 2) backups.length = 0;
      for (const b of backups) {
        const { id, ...rest } = b;
        if (!(await timed(F.setDoc(F.doc(backupCol(), id), rest)))) return false;
      }
      const old = doc?.snaps || {};
      const copies = {};
      for (const [k, e] of Object.entries(old)) {
        if (!e || !/^[dhm]\d+$/.test(k) || (!e.gz && !e.json)) continue;
        copies[k] = { at: e.at || 0, kind: e.kind || 'mark', label: e.label || '', savedAt: e.savedAt || 0, gz: e.gz || await zip(e.json) };
      }
      for (const [k, e] of Object.entries(copies)) if (!(await timed(F.setDoc(snapRef(k), e)))) return false;
      // read everything back from the server before anything is removed
      for (const b of backups) {
        const got = await F.getDocFromServer(F.doc(backupCol(), b.id));
        if (!got.exists() || got.data().json !== b.json) return false;
        JSON.parse(got.data().json);
      }
      const there = await F.getDocsFromServer(snapsCol());
      const byId = Object.fromEntries(there.docs.map((x) => [x.id, x.data()]));
      for (const [k, e] of Object.entries(copies)) {
        const g = byId[k];
        if (!g || g.at !== e.at || g.gz !== e.gz) return false;
        const data = JSON.parse(await unzip(g.gz));
        if ((data.savedAt || 0) !== (e.savedAt || data.savedAt || 0)) return false;
      }
      if (!(await timed(F.setDoc(ref(), { split: 1, snaps: F.deleteField() }, { merge: true })))) return false;
      split = true;
      return true;
    } catch (e) {
      console.warn('存檔拆分先不做', e?.code || e);
      return false;
    }
  }
  // one snapshot written to where this account keeps them
  function writeSnap(k, entry) {
    if (split) return api.F.setDoc(snapRef(k), entry);
    return api.F.setDoc(ref(), { snaps: { [k]: entry } }, { merge: true });
  }

  async function upload(force) {
    if (!user || busy || save.locked) return false;
    save.flush();
    const d = save.data;
    if (!force && d.savedAt <= lastUploaded) return false;
    busy = true;
    try {
      // merge: the snapshots kept next to the save survive ordinary syncs
      const ok = await timed(watch(api.F.setDoc(ref(), { json: JSON.stringify(d), savedAt: d.savedAt || Date.now(), ...meta() }, { merge: true })));
      lastUploaded = d.savedAt;
      set(ok ? `已同步到雲端（${new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}）` : '網路不穩，存檔先留在這台裝置，連上網路會自動補傳');
      return ok;
    } catch (e) {
      set(`同步失敗：${e.code || e}`);
      return false;
    } finally {
      busy = false;
    }
  }

  // a snapshot from this device goes into the account's slots too
  async function pushSnap(s, day = 0) {
    if (!user || !lastUploaded || !s) return false;
    // (old layout only) keep the account's document well under Firestore's 1 MB: big saves skip the hourly ones
    if (!split && s.kind === 'hour' && JSON.stringify(s.data).length > 40000) return false;
    try {
      const entry = await snapEntry(s);
      return await timed(watch(writeSnap(slot(s.kind, s.at, day), entry)));
    } catch { return false; }
  }
  // every snapshot the account holds, newest first
  async function cloudSnaps() {
    if (!user) return [];
    try {
      const snap = await fetchDoc();
      if (!snap.exists()) return [];
      const doc = snap.data();
      const list = [];
      for (const e of Object.values(doc.snaps || {})) { try { list.push({ kind: e.kind, label: e.label, at: e.at, data: await entryData(e), where: 'cloud' }); } catch { /* a broken one is left out */ } }
      if (doc.backup) list.push({ kind: 'mark', label: '從頭開始前', at: doc.backup.at, data: JSON.parse(doc.backup.json), where: 'cloud' });
      // the snapshots in their own documents, and the backups made when the account was split
      const more = async (col) => { try { return (await api.F.getDocs(col)).docs.map((x) => x.data()); } catch { return []; } };
      if (doc.split) for (const e of await more(snapsCol())) { try { list.push({ kind: e.kind, label: e.label, at: e.at, data: await entryData(e), where: 'cloud' }); } catch { /* left out */ } }
      for (const e of await more(backupCol())) { try { list.push({ kind: 'mark', label: e.label || '備份', at: e.at, data: JSON.parse(e.json), where: 'cloud' }); } catch { /* left out */ } }
      return list.sort((a, b) => b.at - a.at);
    } catch { return []; }
  }

  // 從頭開始 / 復原 with an account: the account's save and this device's go into 重要 slots, and
  // `next` replaces the save, all in one write. Online only: if the server doesn't confirm,
  // nothing is changed on this device either.
  async function replaceSave(next, label) {
    if (!user) return true;
    if (!navigator.onLine) { set('目前離線，連上網路再試'); return false; }
    busy = true;
    try {
      const snap = await fetchDoc(true);
      const doc = snap.exists() ? snap.data() : {};
      if (doc.split) split = true;
      const cur = doc.json ? JSON.parse(doc.json) : null;
      const at = Date.now();
      const snaps = { [slot('mark', at)]: await snapEntry({ kind: 'mark', label, at, data: save.data }) };
      if (cur && cur.savedAt !== save.data.savedAt) snaps[slot('mark', at)] = await snapEntry({ kind: 'mark', label: `${label}（雲端那份）`, at, data: cur });
      let ok;
      if (split || doc.split) { // one batch: the two snapshots in their own documents, the save in the account's
        const b = api.F.writeBatch(api.db);
        for (const [k, e] of Object.entries(snaps)) b.set(snapRef(k), e);
        b.set(ref(), { json: JSON.stringify(next), savedAt: next.savedAt, ...meta() }, { merge: true });
        ok = await timed(b.commit());
      } else ok = await timed(api.F.setDoc(ref(), { json: JSON.stringify(next), savedAt: next.savedAt, snaps, ...meta() }, { merge: true }));
      if (!ok) { set('雲端沒有回應，這次先不動'); return false; }
      lastUploaded = next.savedAt;
      return true;
    } catch (e) {
      set(`雲端寫入失敗：${e.code || e}`);
      return false;
    } finally {
      busy = false;
    }
  }

  async function syncOnLogin() {
    try {
      const snap = await fetchDoc();
      if (!snap.exists()) { if (await upload(true)) await migrate({}); return; }
      const cloud = snap.data();
      // move the account over to its own snapshot documents (backup first); until that works, the
      // old plain snapshots are at least packed so the document fits again
      if (!(await migrate(cloud))) await slim(cloud);
      const theirs = JSON.parse(cloud.json);
      const mine = save.data;
      // 作息守護跟著帳號走 (James 2026-12-07): whichever save wins below, the parent's newest lock
      // settings and today's larger used time are kept, so 「用這台裝置的進度」 can't drop the lock
      if (theirs.guard && (theirs.guard.setAt || 0) > (mine.guard?.setAt || 0)) save.update({ guard: theirs.guard });
      else if (mine.guard && (mine.guard.setAt || 0) > (theirs.guard?.setAt || 0)) theirs.guard = mine.guard;
      {
        const a = mine.guardUsed;
        const b = theirs.guardUsed;
        const best = !a ? b : !b ? a : a.day !== b.day ? (a.day > b.day ? a : b) : { day: a.day, sec: Math.max(a.sec || 0, b.sec || 0), extra: Math.max(a.extra || 0, b.extra || 0) };
        if (best) { save.update({ guardUsed: best }); theirs.guardUsed = best; }
      }
      const cloudNewer = cloud.savedAt > Math.max(loadedAt, lastUploaded) + 2000;
      // this device has barely been played (a new phone, or just started over here before signing
      // in) and the account has real progress: take the account's save, no question to get wrong
      const fresh = (mine.playtime || 0) < 180;
      if (fresh && (theirs.playtime || 0) > (mine.playtime || 0)) {
        save.snapshot('mark', '讀取雲端前', mine);
        save.replace(theirs);
        location.reload();
        return;
      }
      if (cloudNewer) {
        if (confirm(`雲端有比較新的存檔（${when(cloud.savedAt)}）\n${describe(theirs)}\n\n這台裝置：\n${describe(mine)}\n\n按「確定」讀取雲端存檔。\n按「取消」用這台裝置的進度，雲端那份會留在「存檔紀錄」裡。`)) {
          save.snapshot('mark', '讀取雲端前', mine);
          save.replace(theirs);
          location.reload();
          return;
        }
        // this device's copy is replacing the account's: keep the account's copy first
        lastUploaded = lastUploaded || 1;
        if (!(await pushSnap({ kind: 'mark', label: '被這台裝置取代前', at: Date.now(), data: theirs }))) return;
      }
      await upload(true);
    } catch (e) {
      set(`讀取雲端失敗：${e.code || e}`);
    }
  }

  setInterval(() => upload(false), 30000);
  // leaving: hand the latest save to Firestore's queue (it goes up now, or next time if cut off)
  const leave = () => upload(false);
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  window.addEventListener('pagehide', leave);
  window.addEventListener('online', () => upload(true));
  init();

  // problem reports (James 2026-12-04): written to `reports`, only readable in the Firebase console
  async function report(data) {
    if (!api) return false;
    try {
      const { F, db } = api;
      return await timed(F.addDoc(F.collection(db, 'reports'), { ...data, uid: user?.uid || '', at: F.serverTimestamp() }));
    } catch { return false; }
  }

  return {
    login, logout, upload: () => upload(true), replaceSave, pushSnap, cloudSnaps, report,
    get user() { return user; },
    get api() { return user ? api : null; },
    onUser(f) { userListeners.push(f); if (api) f(user); },
    get email() { return user?.email || ''; },
    get status() { return status; },
    enabled: !!CLOUD,
  };
}
