// Save data: where the cat is, the car, 小魚乾 (the currency), the backpack, what has been picked
// up and seen. Saved automatically to this browser; the storage is a small adapter so a cloud
// save behind a login can replace it later without touching the game.

const KEY = 'slowslow.save.v1';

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
  return {
    get data() { return data; },
    // the game calls this with live state; it is written out every few seconds
    update(patch) { Object.assign(data, patch); dirty = true; },
    addFish(n) { data.fish = Math.max(0, data.fish + n); dirty = true; listeners.forEach((f) => f(data)); },
    addItem(name, n = 1) { data.bag[name] = (data.bag[name] || 0) + n; dirty = true; listeners.forEach((f) => f(data)); },
    flush() {
      if (!dirty) return false;
      data.savedAt = Date.now();
      dirty = false;
      return store.save(data);
    },
    reset() { store.clear(); data = fresh(); listeners.forEach((f) => f(data)); },
    // take a whole save from elsewhere (the cloud): written locally, the page then reloads it
    replace(next) { store.save({ ...fresh(), ...next }); },
    onChange(f) { listeners.add(f); },
  };
}
