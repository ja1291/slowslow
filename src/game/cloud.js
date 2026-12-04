import { CLOUD } from './cloud-config.js';
import { describe, worthKeeping } from './save.js';

// Cloud saves: sign in with Google, and the save follows you between phone and computer.
// The local save (this browser) stays the working copy; the cloud copy is uploaded every so often
// and when you leave the page. On sign-in, if the cloud copy is newer than this device's, you're
// asked whether to load it. Firebase is only downloaded once cloud saving is configured.

export function createCloud({ save, onStatus = () => {} }) {
  let user = null;
  let api = null;
  let lastUploaded = 0;
  let busy = false;
  let status = CLOUD ? '未登入' : '雲端存檔尚未設定';
  const set = (s) => { status = s; onStatus(); };

  async function init() {
    if (!CLOUD) return;
    const [{ initializeApp }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const app = initializeApp(CLOUD);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    api = { A, F, auth, db };
    A.getRedirectResult(auth).catch(() => {});
    A.onAuthStateChanged(auth, (u) => {
      user = u;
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
  async function upload(force) {
    if (!user || busy || save.locked) return false;
    save.flush();
    const d = save.data;
    if (!force && d.savedAt <= lastUploaded) return false;
    busy = true;
    try {
      // merge: the backup kept next to the save survives ordinary syncs
      await api.F.setDoc(ref(), { json: JSON.stringify(d), savedAt: d.savedAt || Date.now(), updated: api.F.serverTimestamp(), device: navigator.userAgent.slice(0, 120) }, { merge: true });
      lastUploaded = d.savedAt;
      set(`已同步到雲端（${new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}）`);
      return true;
    } catch (e) {
      set(`同步失敗：${e.code || e}`);
      return false;
    } finally {
      busy = false;
    }
  }

  // put a copy of a save beside the account's save (one slot: the latest copy wins)
  async function keepCloudCopy(d, why) {
    if (!user) return false;
    try {
      const snap = await api.F.getDoc(ref());
      const b = snap.exists() && snap.data().backup;
      if (b && worthKeeping({ at: b.at, data: JSON.parse(b.json) }, d)) return true;
      await api.F.setDoc(ref(), { backup: { json: JSON.stringify(d), savedAt: d.savedAt || 0, at: Date.now(), why } }, { merge: true });
      return true;
    } catch (e) {
      set(`雲端備份失敗：${e.code || e}`);
      return false;
    }
  }
  async function cloudCopy() {
    if (!user) return null;
    try {
      const snap = await api.F.getDoc(ref());
      const b = snap.exists() && snap.data().backup;
      return b ? { at: b.at, why: b.why, data: JSON.parse(b.json) } : null;
    } catch { return null; }
  }
  // 從頭開始 (or 復原備份) with an account: the account's save goes into the backup slot first, then
  // `next` replaces it. If the backup can't be written, nothing is touched.
  async function replaceSave(next) {
    if (!user) return true;
    busy = true;
    try {
      const snap = await api.F.getDoc(ref());
      const doc = snap.exists() ? snap.data() : {};
      const cur = doc.json ? JSON.parse(doc.json) : null;
      const mine = save.data;
      // whichever of the two has more progress is the one worth keeping, and an earlier backup
      // with even more progress (from the last month) is not pushed out by a smaller one
      let keep = !cur || (mine.playtime || 0) >= (cur.playtime || 0) ? mine : cur;
      const old = doc.backup ? { at: doc.backup.at, data: JSON.parse(doc.backup.json) } : null;
      const backup = worthKeeping(old, keep)
        ? doc.backup
        : { json: JSON.stringify(keep), savedAt: keep.savedAt || 0, at: Date.now(), why: 'reset' };
      // one write: the backup and the new save land together or not at all
      await api.F.setDoc(ref(), { json: JSON.stringify(next), savedAt: next.savedAt, updated: api.F.serverTimestamp(), device: navigator.userAgent.slice(0, 120), backup }, { merge: true });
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
      const snap = await api.F.getDoc(ref());
      if (!snap.exists()) { await upload(true); return; }
      const cloud = snap.data();
      const theirs = JSON.parse(cloud.json);
      const mine = save.data;
      const cloudNewer = cloud.savedAt > (mine.savedAt || 0) + 2000;
      // this device has barely been played (a new phone, or just started over here before signing
      // in) and the account has real progress: take the account's save, no question to get wrong
      const fresh = (mine.playtime || 0) < 180;
      if (fresh && (theirs.playtime || 0) > (mine.playtime || 0)) {
        save.backup(mine);
        save.replace(theirs);
        location.reload();
        return;
      }
      if (cloudNewer) {
        const when = new Date(cloud.savedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        if (confirm(`雲端有比較新的存檔（${when}）\n${describe(theirs)}\n\n這台裝置：\n${describe(mine)}\n\n按「確定」讀取雲端存檔。\n按「取消」用這台裝置的進度，雲端那份會留一份備份，選單裡可以復原。`)) {
          save.backup(mine);
          save.replace(theirs);
          location.reload();
          return;
        }
        // overwriting the account's save from this device: keep the account's copy first
        if (!(await keepCloudCopy(theirs, 'overwrite'))) return;
      }
      await upload(true);
    } catch (e) {
      set(`讀取雲端失敗：${e.code || e}`);
    }
  }

  setInterval(() => upload(false), 45000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) upload(false); });
  init();

  return {
    login, logout, upload: () => upload(true), replaceSave, cloudCopy, keepCloudCopy,
    get user() { return user; },
    get email() { return user?.email || ''; },
    get status() { return status; },
    enabled: !!CLOUD,
  };
}
