// 讀取加速 (James 2026-12-05「讀取加速三個都做」): where the city's lots and ordinary buildings go is
// worked out the same way on every start of the same build, so the first start after a deploy keeps
// the answer in the browser (IndexedDB: it is a couple of megabytes, too big to sit beside the save in
// localStorage) and later starts read it back. Keyed by the build id. Never used in dev, where the
// code changes under the same id (?citycache=1 turns it on for testing). Anything going wrong just
// means the city is worked out as before.
/* global __BUILD__ */
const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';
const ON = (() => { try { return !import.meta.env?.DEV || new URLSearchParams(location.search).has('citycache'); } catch { return false; } })();
const DB = 'slowslow-cache';
const STORE = 'city';

function open() {
  return new Promise((res, rej) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
export async function loadCityCache(ms = 1500) {
  if (!ON || typeof indexedDB === 'undefined') return null;
  const read = (async () => {
    const db = await open();
    const v = await new Promise((res, rej) => { const t = db.transaction(STORE).objectStore(STORE).get('city'); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); });
    db.close();
    return v && v.build === BUILD ? v : null;
  })();
  try { return await Promise.race([read, new Promise((r) => setTimeout(() => r(null), ms))]); } catch { return null; }
}
export async function saveCityCache(v) {
  if (!ON || typeof indexedDB === 'undefined' || !v) return;
  try {
    const db = await open();
    await new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put({ ...v, build: BUILD }, 'city'); t.oncomplete = res; t.onerror = () => rej(t.error); });
    db.close();
  } catch { /* no room: worked out again next time */ }
}
