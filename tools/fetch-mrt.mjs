// 慢慢捷運 (James 2026-12-06「捷運地下化，移動方式為傳送」): where the stations of the game's six
// lines are, and where their street entrances are, from OpenStreetMap (© OpenStreetMap contributors,
// ODbL). Writes src/data/mrt.json in the same projection as map.json / districts.json. Runs in
// GitHub Actions (.github/workflows/mrt.yml); the game never calls OSM itself.
//
// Everything is underground in the game, so only two things are fetched: the station points with
// their entrances (the kiosks stand there), and the order of every real stop along each line, which
// is only used to draw the line's shape on the big map.
//
// OFFLINE=1 writes the file from the table below alone (rough positions, no entrances).
import { writeFileSync, mkdirSync } from 'node:fs';

const LAT0 = 25.03;
const LON0 = 121.47;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const KY = 110540;
const proj = (lat, lon) => [Math.round((lon - LON0) * KX), Math.round(-(lat - LAT0) * KY)];

// key (src/game/mrt.js MRT_STATIONS), the names OSM may use, and a rough position to tell the
// station from others of the same name and to fall back on
const STATIONS = [
  ['banqiao', ['板橋'], 25.0138, 121.4624],
  ['longshan', ['龍山寺'], 25.0353, 121.4999],
  ['tpe', ['台北車站', '臺北車站', '台北', '臺北'], 25.0461, 121.5174],
  ['zxfx', ['忠孝復興'], 25.0416, 121.5437],
  ['cityhall', ['市政府'], 25.0411, 121.5653],
  ['tamsui', ['淡水'], 25.1677, 121.4456],
  ['beitou', ['北投'], 25.1318, 121.4986],
  ['shilin', ['士林'], 25.0935, 121.5262],
  ['yuanshan', ['圓山'], 25.0713, 121.5201],
  ['minquan', ['民權西路'], 25.0629, 121.5193],
  ['cks', ['中正紀念堂'], 25.0327, 121.5183],
  ['daanpark', ['大安森林公園'], 25.0333, 121.5353],
  ['t101', ['台北101/世貿', '臺北101/世貿', '台北101／世貿', '台北101'], 25.033, 121.5635],
  ['nanshijiao', ['南勢角'], 24.99, 121.5091],
  ['dingxi', ['頂溪'], 25.0138, 121.5154],
  ['guting', ['古亭'], 25.0263, 121.5229],
  ['daqiaotou', ['大橋頭'], 25.0633, 121.5129],
  ['sanchong', ['三重'], 25.0556, 121.4844],
  ['luzhou', ['蘆洲'], 25.0915, 121.4645],
  ['xindian', ['新店'], 24.9577, 121.5377],
  ['dapinglin', ['大坪林'], 24.9828, 121.5413],
  ['jingmei', ['景美'], 24.993, 121.541],
  ['ximen', ['西門'], 25.0421, 121.5083],
  ['beimen', ['北門'], 25.0492, 121.5103],
  ['zoo', ['動物園'], 24.9982, 121.5795],
  ['techbuilding', ['科技大樓'], 25.0261, 121.5435],
  ['xinbeiind', ['新北產業園區'], 25.0616, 121.4599],
  ['zhonghe', ['中和'], 25.0022, 121.4963],
];
// the game's lines: OSM route refs to look for, and the stops the game keeps, in order
const LINES = {
  BL: { refs: ['BL'], stops: ['banqiao', 'longshan', 'tpe', 'zxfx', 'cityhall'] },
  R: { refs: ['R'], stops: ['tamsui', 'beitou', 'shilin', 'yuanshan', 'minquan', 'tpe', 'cks', 'daanpark', 't101'] },
  O: { refs: ['O'], stops: ['nanshijiao', 'dingxi', 'guting', 'minquan', 'daqiaotou', 'sanchong', 'luzhou'] },
  G: { refs: ['G'], stops: ['xindian', 'dapinglin', 'jingmei', 'guting', 'cks', 'ximen', 'beimen'] },
  BR: { refs: ['BR'], stops: ['zoo', 'techbuilding', 'zxfx'] },
  Y: { refs: ['Y'], stops: ['xinbeiind', 'banqiao', 'zhonghe', 'dapinglin'] },
};
const BOX = '24.94,121.40,25.19,121.63'; // south, west, north, east

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function overpass(label, q) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const ep = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const r = await fetch(ep, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'slowslow-game-map-builder (github.com/ja1291/slowslow)' },
        body: 'data=' + encodeURIComponent(q),
      });
      const t = await r.text();
      if (r.ok && t.startsWith('{')) {
        const j = JSON.parse(t);
        console.log(`${label}: ${j.elements.length} elements from ${ep}`);
        return j.elements;
      }
      console.log(`${label}: ${ep} -> ${r.status} ${t.slice(0, 80).replace(/\s+/g, ' ')}`);
    } catch (e) {
      console.log(`${label}: ${ep} -> ${e}`);
    }
    await sleep(5000 + attempt * 5000);
  }
  return null;
}
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let dmax = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = L < 2 ? Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax <= eps) return [a, b];
  return simplify(pts.slice(0, idx + 1), eps).slice(0, -1).concat(simplify(pts.slice(idx), eps));
}
const metres = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const at = (el) => (el.lat != null ? proj(el.lat, el.lon) : el.center ? proj(el.center.lat, el.center.lon) : null);
const clean = (n) => String(n || '').replace(/站$/, '').replace(/臺/g, '台').replace(/／/g, '/').trim();

async function main() {
  const out = { about: 'Projected from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0). Metres from 25.03N 121.47E, x east, z south.', built: new Date().toISOString().slice(0, 10), lines: {}, stations: [] };
  const rough = Object.fromEntries(STATIONS.map(([k, , lat, lon]) => [k, proj(lat, lon)]));
  const found = {};
  if (!process.env.OFFLINE) {
    const els = await overpass('stations', `[out:json][timeout:120];(nwr["railway"="station"]["station"="subway"](${BOX});nwr["railway"="station"]["subway"="yes"](${BOX});nwr["public_transport"="station"]["subway"="yes"](${BOX});nwr["public_transport"="station"]["station"="subway"](${BOX});nwr["railway"="station"]["network"~"捷運"](${BOX}););out center tags;`);
    const exits = await overpass('entrances', `[out:json][timeout:120];node["railway"="subway_entrance"](${BOX});out;`);
    for (const [key, names, , ] of STATIONS) {
      const want = names.map(clean);
      let best = null;
      for (const el of els || []) {
        const p = at(el);
        if (!p) continue;
        const nm = [el.tags?.name, el.tags?.['name:zh'], el.tags?.['name:zh-Hant']].map(clean);
        if (!nm.some((n) => want.includes(n))) continue;
        const d = metres(p, rough[key]);
        if (d < 700 && (!best || d < best.d)) best = { p, d };
      }
      if (best) found[key] = { at: best.p, exits: [] };
      else console.log(`not in OSM, rough position kept: ${key}`);
    }
    // an entrance belongs to the nearest of the game's stations, within 380 m
    const pos = (k) => found[k]?.at || rough[k];
    for (const e of exits || []) {
      const p = proj(e.lat, e.lon);
      let bk = null;
      let bd = 380;
      for (const [k] of STATIONS) { const d = metres(p, pos(k)); if (d < bd) { bd = d; bk = k; } }
      if (bk) (found[bk] || (found[bk] = { at: rough[bk], exits: [] })).exits.push([p, bd, e.tags?.ref || '']);
    }
    // the lines' course: the track itself (the route relation's ways joined end to end), between
    // the game's two ends, for the big map and for the viaduct of the stretches that run above
    // ground (淡水線 north of 圓山, 文湖線, 環狀線; James 2026-12-06). When a relation has no usable
    // ways, every real stop in order; when there is no relation at all the game draws it straight.
    for (const [ln, L] of Object.entries(LINES)) {
      const rels = await overpass(`route ${ln}`, `[out:json][timeout:180];relation["route"="subway"]["ref"~"^(${L.refs.join('|')})$"](${BOX});out geom;`);
      if (!rels) continue;
      const a = pos(L.stops[0]);
      const b = pos(L.stops[L.stops.length - 1]);
      let bestPts = null;
      let bestScore = Infinity;
      const cut = (pts, bonus) => {
        if (pts.length < 3) return;
        const near = (p) => pts.reduce((bi, s, i) => (metres(s, p) < metres(pts[bi], p) ? i : bi), 0);
        const ia = near(a);
        const ib = near(b);
        const score = metres(pts[ia], a) + metres(pts[ib], b) + bonus;
        if (ia === ib || score > 1200 || score >= bestScore) return;
        bestScore = score;
        bestPts = ia < ib ? pts.slice(ia, ib + 1) : pts.slice(ib, ia + 1).reverse();
      };
      for (const r of rels.filter((e) => e.type === 'relation')) {
        const ways = (r.members || []).filter((m) => m.type === 'way' && m.geometry && !/platform/.test(m.role || '')).map((m) => m.geometry.map((q) => proj(q.lat, q.lon)));
        if (ways.length) {
          let chain = ways[0].slice();
          for (const w of ways.slice(1)) {
            const end = chain[chain.length - 1];
            const head = chain[0];
            const d = [metres(end, w[0]), metres(end, w[w.length - 1]), metres(head, w[w.length - 1]), metres(head, w[0])];
            const k = d.indexOf(Math.min(...d));
            if (d[k] > 400) continue; // a siding or a branch somewhere else
            if (k === 0) chain = chain.concat(w);
            else if (k === 1) chain = chain.concat(w.slice().reverse());
            else if (k === 2) chain = w.concat(chain);
            else chain = w.slice().reverse().concat(chain);
          }
          cut(chain, 0);
        }
        const stops = (r.members || []).filter((m) => m.type === 'node' && /stop/.test(m.role || '') && m.lat != null).map((m) => proj(m.lat, m.lon));
        cut(stops, 600); // (only when no relation gave a track)
      }
      if (bestPts) out.lines[ln] = simplify(bestPts, 12);
      else console.log(`no usable route relation for ${ln}: the game draws it straight from station to station`);
    }
  }
  for (const [key, names] of STATIONS) {
    const f = found[key];
    // nearest entrances first, at most 4, none within 25 m of one already kept
    const ex = [];
    for (const [p] of (f?.exits || []).sort((p, q) => p[1] - q[1])) if (ex.length < 4 && !ex.some((q) => metres(p, q) < 25)) ex.push(p);
    out.stations.push({ k: key, n: names[0], at: f?.at || rough[key], exits: ex, ...(f && f.at !== rough[key] ? {} : { rough: 1 }) });
  }
  mkdirSync('src/data', { recursive: true });
  writeFileSync('src/data/mrt.json', JSON.stringify(out));
  console.log(`wrote src/data/mrt.json: ${out.stations.length} stations (${out.stations.filter((s) => !s.rough).length} from OSM, ${out.stations.reduce((a, s) => a + s.exits.length, 0)} entrances), ${Object.keys(out.lines).length} line shapes`);
}
main();
