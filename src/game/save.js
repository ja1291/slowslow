// the things picked up off the street that go to 高市長's recycling (main.js RECYCLE)
export const RECYCLABLE = new Set(['落葉', '小石頭', '樹枝', '瓶蓋', '彈珠', '毛線球', '紙箱', '寶特瓶', '舊拖鞋']);
// a save from before the lifetime count: what it already handed in plus what's still in the bag
export const lifeStart = (d) => (d.recycled || 0) + [...RECYCLABLE].reduce((a, k) => a + (d.bag?.[k] || 0), 0);
// Save data: where the cat is, the car, 小魚乾 (the currency), the backpack, what has been picked
// up and seen. Saved automatically to this browser every few seconds and whenever the page is
// hidden or closed; the storage is a small adapter so the cloud save can sit behind it.
//
// Safety net (James 2026-12-04: power cuts, lost connection, a pull-to-refresh, starting over by
// mistake), the way bigger games do it:
// - the working save is checked before it is written, and the copy it replaces is kept as
//   `.prev` (Minecraft's level.dat_old): a broken save on load falls back to that, then to the
//   newest snapshot, and the game says so
// - rolling snapshots (Factorio-style autosave slots, in tiers so they reach back further the
//   older they get): every 5 minutes of play (last 6), every real hour (last 8), every game
//   morning (last 7 days), and "重要" ones taken right before anything drastic (從頭開始, 復原,
//   a cloud copy replacing this one) and after payday (last 6)

const KEY = 'slowslow.save.v1';
const PREV = 'slowslow.save.v1.prev';
const SNAPS = 'slowslow.snaps.v1';
const LEGACY_BACKUP = 'slowslow.save.backup.v1';
export const SNAP_KEEP = { auto: 6, hour: 8, day: 7, mark: 6 };
export const SNAP_NAMES = { auto: '自動', hour: '每小時', day: '每天', mark: '重要' };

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
export const describe = (d) => {
  const s = summarize(d);
  if (!s) return '';
  const t = s.hours >= 1 ? `${s.hours.toFixed(1)} 小時` : `${Math.max(1, Math.round(s.playtime / 60))} 分鐘`;
  return `第 ${s.day} 天・小魚乾 ${s.fish}・家具 ${s.furniture} 件・背包 ${s.bag} 樣・玩了 ${t}`;
};
export const when = (t) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

// is this a save the game can load? (a bug writing NaN or losing a field must not reach the disk)
export function valid(d) {
  if (!d || typeof d !== 'object' || d.v !== 1) return false;
  if (!Number.isFinite(d.fish) || !Number.isFinite(d.playtime || 0)) return false;
  if (d.pos && !(Array.isArray(d.pos) && d.pos.every(Number.isFinite))) return false;
  if (d.clock && !Number.isFinite(d.clock.min)) return false;
  if (typeof d.bag !== 'object' || !Array.isArray(d.picked)) return false;
  return true;
}
const read = (k) => {
  try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; }
};

export const localStore = {
  // the working save, or the one before it, or the newest snapshot: whichever is the first good one
  load() {
    const raw = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    // there was a working save, but it can't be used (cut off half-way, or a bug wrote junk)
    const broken = raw(KEY) !== null;
    const main = read(KEY);
    if (valid(main)) return { data: main, from: null };
    const prev = read(PREV);
    if (valid(prev)) return { data: prev, from: broken ? 'prev' : null };
    const snaps = (read(SNAPS) || []).filter((s) => valid(s.data)).sort((a, b) => b.at - a.at);
    if (snaps.length) return { data: snaps[0].data, from: broken || raw(PREV) !== null ? 'snap' : null, at: snaps[0].at };
    return { data: null, from: null };
  },
  save(data) {
    if (!valid(data)) return false;
    try {
      const old = localStorage.getItem(KEY);
      if (old && valid(JSON.parse(old))) localStorage.setItem(PREV, old);
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch { return false; }
  },
  clear() { try { localStorage.removeItem(KEY); localStorage.removeItem(PREV); } catch { /* private mode */ } },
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

// 小魚乾 are whole numbers, 四捨五入 (James 2026-12-07 「把小魚乾的小數點刪除 如果會有小數點都四捨五入」);
// −1.5 rounds to −2 like 1.5 rounds to 2
export const wholeFish = (v) => { const n = Number(v) || 0; return Math.sign(n) * Math.round(Math.abs(n)); };

export function createSave(store = localStore) {
  const loaded = store.load();
  let data = { ...fresh(), ...(loaded.data || {}) };
  data.fish = Math.max(0, wholeFish(data.fish)); // old saves kept tenths (8折 shops): round them once
  data.storage = data.storage || {};
  data.homeItems = data.homeItems || [];
  data.colors = { car: '#a9cbb8', scooter: '#f4f3ee', ...(data.colors || {}) };
  const listeners = new Set();
  let dirty = false;
  let locked = false;

  // ---- snapshots ----
  const allSnaps = () => {
    const list = (read(SNAPS) || []).filter((s) => valid(s.data));
    // the single backup slot from before (kept so an old 從頭開始 can still be undone)
    const legacy = read(LEGACY_BACKUP);
    if (legacy && valid(legacy.data) && !list.some((s) => s.data.savedAt === legacy.data.savedAt)) list.push({ kind: 'mark', label: '從頭開始前', at: legacy.at, data: legacy.data });
    return list.sort((a, b) => b.at - a.at);
  };
  function snapshot(kind, label = '', d = data) {
    if (!valid(d)) return null;
    let list = allSnaps();
    // nothing changed since the newest of this kind: no point keeping two of the same
    const same = list.find((s) => s.kind === kind);
    if (same && same.data.savedAt === d.savedAt && kind !== 'mark') return same;
    // one per game morning (coming back to the game at 7 o'clock must not take another)
    if (kind === 'day' && list.some((x) => x.kind === 'day' && x.label === label)) return null;
    const s = { kind, label, at: Date.now(), data: JSON.parse(JSON.stringify(d)) };
    list.unshift(s);
    const count = {};
    list = list.filter((x) => (count[x.kind] = (count[x.kind] || 0) + 1) <= (SNAP_KEEP[x.kind] || 3));
    // out of room: drop the oldest five-minute ones first, then the oldest of the rest
    for (;;) {
      try {
        localStorage.setItem(SNAPS, JSON.stringify(list));
        try { localStorage.removeItem(LEGACY_BACKUP); } catch { /* fine */ }
        return s;
      } catch {
        const i = list.map((x) => x.kind).lastIndexOf('auto');
        if (list.length <= 1) return null;
        list.splice(i > 0 ? i : list.length - 1, 1);
      }
    }
  }

  return {
    get data() { return data; },
    get locked() { return locked; },
    // where the save came from when the working copy was broken ('prev' / 'snap'), for a notice
    get recovered() { return loaded.from ? { from: loaded.from, at: loaded.at } : null; },
    // the game calls this with live state; it is written out every few seconds
    update(patch) { Object.assign(data, patch); dirty = true; },
    addFish(n) { data.fish = Math.max(0, wholeFish(data.fish) + wholeFish(n)); // 小魚乾 are whole numbers (James 2026-12-07 「把小魚乾的小數點刪除」)
      dirty = true; listeners.forEach((f) => f(data)); },
    addItem(name, n = 1) {
      data.bag[name] = (data.bag[name] || 0) + n;
      // 生涯 count of the street's small things picked up (James 2026-12-05: district gates count a
      // lifetime total, not what was handed in after the gate appeared)
      if (n > 0 && RECYCLABLE.has(name)) data.pickedLife = (data.pickedLife ?? lifeStart(data)) + n;
      dirty = true; listeners.forEach((f) => f(data));
    },
    flush() {
      if (!dirty || locked) return false;
      data.savedAt = Date.now();
      dirty = false;
      return store.save(data);
    },
    reset() { store.clear(); data = fresh(); listeners.forEach((f) => f(data)); },
    snapshot,
    get snapshots() { return allSnaps(); },
    // take a whole save from elsewhere (the cloud, a snapshot): written locally, the page then
    // reloads it (and from then on, until the page reloads, nothing the game does is written over
    // it: the page-hide save and the cloud's last sync would otherwise put the old progress back)
    replace(next) { locked = true; dirty = false; return store.save({ ...fresh(), ...next }); },
    onChange(f) { listeners.add(f); },
  };
}
