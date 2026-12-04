// Save data: where the cat is, the car, 小魚乾 (the currency), the backpack, what has been picked
// up and seen. Saved automatically to this browser; the storage is a small adapter so a cloud
// save behind a login can replace it later without touching the game.

const KEY = 'slowslow.save.v1';
// the save as it was just before 從頭開始 (or before the cloud copy was overwritten), so it can be
// brought back (James 2026-12-04: with Google sign-in, starting over used to wipe the account too)
const BACKUP = 'slowslow.save.backup.v1';

// how much progress a save holds, for the "are you sure" screens and to tell a real save from a
// brand-new one
export function summarize(d) {
  if (!d) return null;
  const furniture = (d.homeItems || []).length + Object.values(d.storage || {}).reduce((a, n) => a + n, 0);
  const min = d.clock?.min || 0;
  return {
    day: Math.floor(min / 1440) + 1,
    fish: d.fish ?? 0,
    furniture,
    bag: Object.values(d.bag || {}).reduce((a, n) => a + n, 0),
    hours: (d.playtime || 0) / 3600,
    playtime: d.playtime || 0,
  };
}
// an existing backup stays when it has more progress than the new copy and is under a month old
export const worthKeeping = (old, d) => !!old && Date.now() - (old.at || 0) < 30 * 86400000 && (old.data?.playtime || 0) > (d?.playtime || 0);
export const describe = (d) => {
  const s = summarize(d);
  if (!s) return '';
  const t = s.hours >= 1 ? `${s.hours.toFixed(1)} 小時` : `${Math.max(1, Math.round(s.playtime / 60))} 分鐘`;
  return `第 ${s.day} 天・小魚乾 ${s.fish}・家具 ${s.furniture} 件・背包 ${s.bag} 樣・玩了 ${t}`;
};

export const localStore = {
  load() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
  },
  save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
  },
  clear() { try { localStorage.removeItem(KEY); } catch { /* private mode */ } },
};

export function fresh() {
  return {
    v: 1,
    place: 'flat',          // 'flat' (upstairs at home) or 'city'
    pos: null,              // [x, y, z]; null = default spawn for the place
    heading: Math.PI,
    driving: false,
    car: null,              // [x, z, heading]; null = parked at home
    fish: 20,               // 小魚乾
    bag: {},                // item name -> count
    picked: [],             // ids of world pickups already taken
    seen: [],               // zones already visited (OS lines said)
    storage: {},            // furniture bought but not put out: id -> count
    homeItems: [],          // furniture in the flat: { uid, id, x, z, q, on }
    colors: { car: '#a9cbb8', scooter: '#f4f3ee' }, // vehicle paint
    playtime: 0,
    savedAt: 0,
  };
}

export function createSave(store = localStore) {
  let data = { ...fresh(), ...(store.load() || {}) };
  data.storage = data.storage || {};
  data.homeItems = data.homeItems || [];
  data.colors = { car: '#a9cbb8', scooter: '#f4f3ee', ...(data.colors || {}) };
  const listeners = new Set();
  let dirty = false;
  let locked = false;
  return {
    get data() { return data; },
    get locked() { return locked; },
    // the game calls this with live state; it is written out every few seconds
    update(patch) { Object.assign(data, patch); dirty = true; },
    addFish(n) { data.fish = Math.max(0, data.fish + n); dirty = true; listeners.forEach((f) => f(data)); },
    addItem(name, n = 1) { data.bag[name] = (data.bag[name] || 0) + n; dirty = true; listeners.forEach((f) => f(data)); },
    flush() {
      if (!dirty || locked) return false;
      data.savedAt = Date.now();
      dirty = false;
      return store.save(data);
    },
    reset() { store.clear(); data = fresh(); listeners.forEach((f) => f(data)); },
    // keep a copy of a save on this device (the current one by default)
    backup(d = data) {
      if (worthKeeping(this.backupCopy, d)) return true;
      try { localStorage.setItem(BACKUP, JSON.stringify({ at: Date.now(), data: d })); return true; } catch { return false; }
    },
    get backupCopy() {
      try { return JSON.parse(localStorage.getItem(BACKUP) || 'null'); } catch { return null; }
    },
    dropBackup() { try { localStorage.removeItem(BACKUP); } catch { /* private mode */ } },
    // take a whole save from elsewhere (the cloud): written locally, the page then reloads it
    // (and from then on, until the page reloads, nothing the game does is written over it: the
    // page-hide save and the cloud's last sync would otherwise put the old progress back)
    replace(next) { locked = true; dirty = false; store.save({ ...fresh(), ...next }); },
    onChange(f) { listeners.add(f); },
  };
}
