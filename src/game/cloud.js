import { CLOUD } from './cloud-config.js';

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
    if (!user || busy) return false;
    save.flush();
    const d = save.data;
    if (!force && d.savedAt <= lastUploaded) return false;
    busy = true;
    try {
      await api.F.setDoc(ref(), { json: JSON.stringify(d), savedAt: d.savedAt || Date.now(), updated: api.F.serverTimestamp(), device: navigator.userAgent.slice(0, 120) });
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

  async function syncOnLogin() {
    try {
      const snap = await api.F.getDoc(ref());
      if (!snap.exists()) { await upload(true); return; }
      const cloud = snap.data();
      const mine = save.data.savedAt || 0;
      if (cloud.savedAt > mine + 2000) {
        const when = new Date(cloud.savedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        if (confirm(`雲端有比較新的存檔（${when}）。要讀取雲端存檔嗎？\n\n按「取消」會用這台裝置的進度蓋掉雲端。`)) {
          save.replace(JSON.parse(cloud.json));
          location.reload();
          return;
        }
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
    login, logout, upload: () => upload(true),
    get user() { return user; },
    get status() { return status; },
    enabled: !!CLOUD,
  };
}
