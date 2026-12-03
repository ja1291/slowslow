// Fetches the real map for 林慢慢 from OpenStreetMap (© OpenStreetMap contributors, ODbL) and the
// commute route from OSRM, and writes a compact, already-projected src/data/map.json.
// Runs in GitHub Actions (see .github/workflows/osm.yml); the game never calls these services.
//
// Coordinates: metres from (25.03 N, 121.47 E); x east, z south (so north is -z, like the game).
// No home address is stored: the commute starts at a public junction (金門街 × 大觀路三段).
import { writeFileSync, mkdirSync } from 'node:fs';

const LAT0 = 25.03;
const LON0 = 121.47;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const KY = 110540;
const proj = (lat, lon) => [Math.round((lon - LON0) * KX), Math.round(-(lat - LAT0) * KY)];

// 板橋 + 新莊 (+ the edge of 三重 up to the river): full road network down to tertiary
const CORE = '24.975,121.415,25.078,121.495';
// the whole commute area, for rivers and named landmarks along the way
const WIDE = '24.975,121.40,25.105,121.56';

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
  throw new Error(`overpass failed: ${label}`);
}

// Douglas–Peucker on projected points (closed rings are split in two first, otherwise the
// zero-length baseline would collapse the whole ring)
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const f = pts[0];
  const l = pts[pts.length - 1];
  if (pts.length > 4 && f[0] === l[0] && f[1] === l[1]) {
    const m = Math.floor(pts.length / 2);
    return simplify(pts.slice(0, m + 1), eps).slice(0, -1).concat(simplify(pts.slice(m), eps));
  }
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let dmax = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax <= eps) return [a, b];
  return simplify(pts.slice(0, idx + 1), eps).slice(0, -1).concat(simplify(pts.slice(idx), eps));
}
const line = (geom, eps) => simplify(geom.map((g) => proj(g.lat, g.lon)), eps);

function area(ring) {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    s += x1 * z2 - x2 * z1;
  }
  return Math.abs(s / 2);
}

// join relation member ways into closed outer rings
function rings(el, eps) {
  if (el.type === 'way') return el.geometry ? [line(el.geometry, eps)] : [];
  const parts = (el.members || []).filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => m.geometry.map((g) => proj(g.lat, g.lon)));
  const out = [];
  const key = (p) => p[0] + ',' + p[1];
  while (parts.length) {
    let ring = parts.shift();
    let grew = true;
    while (grew && key(ring[0]) !== key(ring[ring.length - 1])) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const end = key(ring[ring.length - 1]);
        if (key(p[0]) === end) ring = ring.concat(p.slice(1));
        else if (key(p[p.length - 1]) === end) ring = ring.concat(p.slice(0, -1).reverse());
        else continue;
        parts.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (ring.length > 3) out.push(simplify(ring, eps));
  }
  return out;
}

const ROAD_KINDS = { motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', motorway_link: 'link', trunk_link: 'link', primary_link: 'link', residential: 'local' };

async function main() {
  // ---- roads ----
  const roadEls = await overpass('roads', `[out:json][timeout:240];(
    way["highway"~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link)$"](${CORE});
    way["highway"]["name"="金門街"](${CORE});
  );out geom;`);
  const roads = [];
  for (const w of roadEls) {
    if (!w.geometry || w.geometry.length < 2) continue;
    const t = w.tags || {};
    const kind = ROAD_KINDS[t.highway] || 'local';
    const lanes = Number(t.lanes) || ({ motorway: 3, trunk: 3, primary: 2, secondary: 2, tertiary: 1, link: 1, local: 1 })[kind];
    roads.push({
      id: w.id, n: t.name || '', k: kind, l: lanes, ow: t.oneway === 'yes' ? 1 : 0,
      b: t.bridge && t.bridge !== 'no' ? 1 : 0, lv: Number(t.layer) || 0,
      p: line(w.geometry, 4),
      e: [w.nodes[0], w.nodes[w.nodes.length - 1]],
    });
  }
  await sleep(4000);

  // ---- water: the rivers (大漢溪, 新店溪, 淡水河, 基隆河) as areas ----
  const waterEls = await overpass('water', `[out:json][timeout:240];(
    relation["natural"="water"]["water"="river"](${WIDE});
    way["natural"="water"]["water"="river"](${WIDE});
    way["waterway"="riverbank"](${WIDE});
  );out geom;`);
  const water = [];
  for (const el of waterEls) for (const r of rings(el, 12)) if (area(r) > 20000) water.push(r);
  await sleep(4000);

  // ---- green: big parks and riverside parks ----
  const parkEls = await overpass('parks', `[out:json][timeout:240];(
    way["leisure"="park"](${CORE});
    relation["leisure"="park"](${CORE});
    way["landuse"="grass"](${CORE});
  );out geom;`);
  const parks = [];
  for (const el of parkEls) {
    for (const r of rings(el, 8)) if (area(r) > 15000) parks.push({ n: el.tags?.name || '', p: r });
  }
  await sleep(4000);

  // ---- named landmarks (exact OSM names) ----
  const NAMES = ['大遠百', '板橋車站', '新北市政府大樓', '林家花園', '林本源園邸', '板橋435藝文特區', '新莊體育館', '輔仁大學', '宏匯廣場',
    '東吳大學', '國立故宮博物院', '溪洲國小', '溪崑國中', '板橋第一運動場', '新北大都會公園', '新莊運動公園', '慈祐宮', '新北市立圖書館總館',
    '環球購物中心', '新莊棒球場', '士林夜市', '板橋大遠百威秀影城', '新北市立板橋高級中學', '新北市立新莊高級中學', '新莊車站', '浮洲車站'];
  const lmEls = await overpass('landmarks', `[out:json][timeout:240];(${NAMES.map((n) => `nwr["name"="${n}"](${WIDE});`).join('')});out geom;`);
  const landmarks = [];
  for (const el of lmEls) {
    const t = el.tags || {};
    const kind = t.shop || t.amenity || t.leisure || t.building || t.tourism || t.railway || t.office || t.historic || t.landuse || '';
    let poly = null;
    let at = null;
    if (el.type === 'node') at = proj(el.lat, el.lon);
    else {
      const rs = rings(el, 4).sort((a, b) => area(b) - area(a));
      if (rs.length) poly = rs[0];
    }
    if (!poly && !at) continue;
    landmarks.push({ n: t.name, k: kind, h: Number(t.height) || Number(t['building:levels']) * 3.3 || 0, p: poly, at });
  }

  // ---- commute route (OSRM), via 環漢路 (inside the levee), 重陽路, 重陽橋 ----
  const VIA = [[121.4339, 24.9927], [121.4364, 25.0090], [121.4919, 25.0703], [121.5050, 25.0855], [121.5458, 25.0945]];
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${VIA.map((v) => v.join(',')).join(';')}?overview=full&geometries=geojson&steps=true`);
  const j = await r.json();
  const R = j.routes[0];
  const route = {
    m: Math.round(R.distance),
    p: simplify(R.geometry.coordinates.map(([lon, lat]) => proj(lat, lon)), 3),
    steps: [],
  };
  for (const leg of R.legs) for (const s of leg.steps) {
    if (!s.name) continue;
    const last = route.steps[route.steps.length - 1];
    if (last && last[0] === s.name) continue;
    route.steps.push([s.name, ...proj(s.maneuver.location[1], s.maneuver.location[0])]);
  }

  const out = {
    about: 'Projected from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) and OSRM. Metres from 25.03N 121.47E, x east, z south.',
    built: new Date().toISOString().slice(0, 10),
    roads, water, parks, landmarks, route,
  };
  mkdirSync('src/data', { recursive: true });
  writeFileSync('src/data/map.json', JSON.stringify(out));
  console.log(`roads ${roads.length}, water ${water.length}, parks ${parks.length}, landmarks ${landmarks.length}, route ${route.p.length} pts / ${route.m} m`);
}

main().catch((e) => { console.error(e); process.exit(1); });
