// 慢慢捷運 (James 2026-12-06「我接下來想做開通捷運的計畫」「捷運地下化，移動方式為傳送」): the lines and
// stations, as plain tables (city.js reads them to keep the entrances' lots, civic.js to sell them,
// mrt.js to ride). Real line courses and place names, but only the stops in districts the game has;
// the game's own name (慢慢捷運), mark and colours, nothing of the real operator's.
import MRT from '../data/mrt.json';

// stops in order along the line; two neighbours both built = that stretch runs
export const MRT_LINES = {
  BL: { name: '板南線', color: '#3f7fd0', stops: ['xikun', 'banqiao', 'longshan', 'tpe', 'zxfx', 'cityhall'] },
  R: { name: '淡水信義線', color: '#d9443a', stops: ['tamsui', 'beitou', 'shilin', 'yuanshan', 'minquan', 'tpe', 'cks', 'daanpark', 't101'] },
  O: { name: '中和新蘆線', color: '#e8962e', stops: ['nanshijiao', 'dingxi', 'guting', 'minquan', 'daqiaotou', 'sanchong', 'luzhou'] },
  G: { name: '松山新店線', color: '#2f9a5a', stops: ['xindian', 'dapinglin', 'jingmei', 'guting', 'cks', 'ximen', 'beimen'] },
  BR: { name: '文湖線', color: '#a0703a', stops: ['zoo', 'techbuilding', 'zxfx'] },
  Y: { name: '環狀線', color: '#e8c22e', stops: ['xinbeiind', 'banqiao', 'zhonghe', 'dapinglin'] },
};
// 分線 (James 2026-12-06「不同起始點的玩家 能做的路線不一樣 先以目前兩個起始點來分配」): which start builds
// which lines. 金門街's districts lie north and west (板橋、三重、士林、蘆洲、淡水、大同、中山…), 永和's
// south (永和、中和、新店、中正、大安、景美、木柵). A stop on two lines of different starts can be built
// from either (先捐先得). Alone, the other three open once a player's own three run end to end.
export const MRT_SIDE = { BL: 'kinmen', R: 'kinmen', O: 'kinmen', G: 'yonghe', Y: 'yonghe', BR: 'yonghe' };
// area: the district the station is in (areas: either of two, 台北車站). hub: a 轉乘站 (800 條, three
// entrances). 溪崑 is the game's own stop at 金門街 (the real line ends further east).
export const MRT_STATIONS = {
  xikun: { name: '溪崑', area: 'home', made: true },
  banqiao: { name: '板橋', area: 'banxin', hub: true },
  longshan: { name: '龍山寺', area: 'wanhua' },
  tpe: { name: '台北車站', areas: ['datong', 'zhongzheng'], hub: true, big: true },
  zxfx: { name: '忠孝復興', area: 'daan', hub: true },
  cityhall: { name: '市政府', area: 'xinyi' },
  tamsui: { name: '淡水', area: 'tamsui' },
  beitou: { name: '北投', area: 'beitou' },
  shilin: { name: '士林', area: 'shilin' },
  yuanshan: { name: '圓山', area: 'zhongshan' },
  minquan: { name: '民權西路', area: 'zhongshan', hub: true },
  cks: { name: '中正紀念堂', area: 'zhongzheng', hub: true },
  daanpark: { name: '大安森林公園', area: 'daan' },
  t101: { name: '台北101', area: 'xinyi' },
  nanshijiao: { name: '南勢角', area: 'zhonghe' },
  dingxi: { name: '頂溪', area: 'yonghe' },
  guting: { name: '古亭', area: 'zhongzheng', hub: true },
  daqiaotou: { name: '大橋頭', area: 'datong' },
  sanchong: { name: '三重', area: 'sanchong' },
  luzhou: { name: '蘆洲', area: 'luzhou' },
  xindian: { name: '新店', area: 'xindian' },
  dapinglin: { name: '大坪林', area: 'xindian', hub: true },
  jingmei: { name: '景美', area: 'jingmei' },
  ximen: { name: '西門', area: 'wanhua' },
  beimen: { name: '北門', area: 'datong' },
  zoo: { name: '動物園', area: 'muzha' },
  techbuilding: { name: '科技大樓', area: 'daan' },
  xinbeiind: { name: '新北產業園區', area: 'sanchong' },
  zhonghe: { name: '中和', area: 'zhonghe' },
};
for (const [k, s] of Object.entries(MRT_STATIONS)) { s.key = k; s.areas = s.areas || [s.area]; s.lines = Object.keys(MRT_LINES).filter((l) => MRT_LINES[l].stops.includes(k)); }

// positions in map metres (x east, z south), from src/data/mrt.json (tools/fetch-mrt.mjs)
const DATA = Object.fromEntries((MRT.stations || []).map((s) => [s.k, s]));
export const stationAt = (k) => DATA[k]?.at || null;
export const stationExits = (k) => DATA[k]?.exits || [];
// how many street entrances a station has (the first is its 預定地, the others come with it)
export const entrancesOf = (k) => (MRT_STATIONS[k].hub ? 3 : 2);
// the purpose of the city lot each entrance stands on
export const entranceLot = (k, i = 0) => (i ? `mrt_${k}_${i + 1}` : `mrt_${k}`);
// a line's course in map metres for the big map: every real stop in order when mrt.json has it,
// else straight from one of the game's stations to the next. `at` gives a station's point (溪崑's
// comes from where its entrance ended up).
export function lineCourse(ln, at = stationAt) {
  const stops = MRT_LINES[ln].stops.map((k) => at(k)).filter(Boolean);
  const real = MRT.lines?.[ln];
  if (!real || real.length < 2) return stops;
  // (溪崑 is west of the real line's end at 板橋 … 頂埔 side isn't in the game: join it on straight)
  const first = at(MRT_LINES[ln].stops[0]);
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const pts = d(real[0], stops[stops.length - 1]) < d(real[real.length - 1], stops[stops.length - 1]) ? [...real].reverse() : [...real];
  if (first && d(first, pts[0]) > 300) pts.unshift(first);
  return pts;
}

// ---- the stretches that run on a viaduct in reality (James 2026-12-06「現實高架的路段畫高架橋」) ----
// [line, a, b, where it dives: 'b' = down to the ground just before b, 'past' = just after b]
export const MRT_RAISED = [
  ['R', 'tamsui', 'beitou'], ['R', 'beitou', 'shilin'], ['R', 'shilin', 'yuanshan', 'past'],
  ['BR', 'zoo', 'techbuilding'], ['BR', 'techbuilding', 'zxfx'],
  ['Y', 'xinbeiind', 'banqiao'], ['Y', 'banqiao', 'zhonghe'], ['Y', 'zhonghe', 'dapinglin', 'b'],
];
// the line's course from stop a to stop b (and `past` metres on), in map metres, a first
export function coursePart(ln, a, b, past = 0) {
  const pts = lineCourse(ln);
  const A = stationAt(a);
  const B = stationAt(b);
  if (!A || !B || pts.length < 2) return [];
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const along = (p) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * (bx - ax) + (p[1] - az) * (bz - az)) / L2));
      const d = (p[0] - ax - (bx - ax) * t) ** 2 + (p[1] - az - (bz - az) * t) ** 2;
      if (d < bd) { bd = d; best = cum[i] + Math.sqrt(L2) * t; }
    }
    return best;
  };
  const at = (s) => {
    const q = Math.max(0, Math.min(cum[cum.length - 1], s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < q) i++;
    const t = (q - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  };
  const s0 = along(A);
  const sB = along(B);
  const dir = sB > s0 ? 1 : -1;
  const s1 = Math.max(0, Math.min(cum[cum.length - 1], sB + dir * past));
  const lo = Math.min(s0, s1);
  const hi = Math.max(s0, s1);
  const mid = pts.filter((_, i) => cum[i] > lo + 1 && cum[i] < hi - 1);
  if (dir < 0) mid.reverse();
  return [at(s0), ...mid, at(s1)];
}
