// Fetches 東吳大學外雙溪校區 in detail from OpenStreetMap (© OpenStreetMap contributors, ODbL):
// the campus boundary, every building outline (with name and number of floors), paths and
// campus roads, sports grounds, the stream, car parks. Writes src/data/campus.json in the same
// projection as map.json (metres from 25.03 N 121.47 E, x east, z south).
// Runs in GitHub Actions (.github/workflows/campus.yml); the game never calls OSM itself.
import { writeFileSync } from 'node:fs';

const LAT0 = 25.03;
const LON0 = 121.47;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const KY = 110540;
const proj = (lat, lon) => [Math.round((lon - LON0) * KX * 10) / 10, Math.round(-(lat - LAT0) * KY * 10) / 10];
const BOX = '25.0895,121.5375,25.0995,121.5530';
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function overpass(q) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const ep = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const r = await fetch(ep, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'slowslow-game-map-builder (github.com/ja1291/slowslow)' },
        body: 'data=' + encodeURIComponent(q),
      });
      const t = await r.text();
      if (r.ok && t.startsWith('{')) return JSON.parse(t).elements;
      console.log(`${ep} -> ${r.status} ${t.slice(0, 80).replace(/\s+/g, ' ')}`);
    } catch (e) {
      console.log(`${ep} -> ${e}`);
    }
    await sleep(5000 + attempt * 5000);
  }
  throw new Error('overpass failed');
}
const pts = (geom) => geom.map((g) => proj(g.lat, g.lon));
function outer(el) {
  if (el.type === 'way') return el.geometry ? [pts(el.geometry)] : [];
  const parts = (el.members || []).filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => pts(m.geometry));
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
    if (ring.length > 3) out.push(ring);
  }
  return out;
}

const els = await overpass(`[out:json][timeout:180];(
  nwr["amenity"="university"](${BOX});
  way["building"](${BOX}); relation["building"](${BOX});
  way["highway"](${BOX});
  way["leisure"~"^(pitch|track|sports_centre|park|garden|stadium)$"](${BOX});
  way["waterway"](${BOX}); way["natural"="water"](${BOX});
  way["amenity"~"^(parking|library)$"](${BOX});
  way["landuse"~"^(grass|forest)$"](${BOX}); way["natural"~"^(wood|scrub)$"](${BOX});
  node["name"](${BOX});
);out geom tags;`);

const out = { about: 'From OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0). Metres from 25.03N 121.47E, x east, z south.', built: new Date().toISOString().slice(0, 10), campus: [], buildings: [], paths: [], grounds: [], water: [], parking: [], green: [], labels: [] };
for (const el of els) {
  const t = el.tags || {};
  if (el.type === 'node') {
    if (t.name) out.labels.push({ n: t.name, k: t.amenity || t.shop || t.building || t.entrance || t.highway || t.tourism || t.leisure || '', at: proj(el.lat, el.lon) });
    continue;
  }
  if (t.amenity === 'university') { for (const r of outer(el)) out.campus.push({ n: t.name || '', p: r }); continue; }
  if (t.building) {
    for (const r of outer(el)) out.buildings.push({ n: t.name || '', k: t.building, lv: Number(t['building:levels']) || 0, h: Number(t.height) || 0, p: r });
    continue;
  }
  if (t.highway && el.geometry) { out.paths.push({ n: t.name || '', k: t.highway, s: t.steps ? 1 : 0, p: pts(el.geometry) }); continue; }
  if (t.leisure) { for (const r of outer(el)) out.grounds.push({ n: t.name || '', k: t.leisure, sp: t.sport || '', p: r }); continue; }
  if (t.waterway && el.geometry) { out.water.push({ n: t.name || '', k: t.waterway, p: pts(el.geometry) }); continue; }
  if (t.natural === 'water') { for (const r of outer(el)) out.water.push({ n: t.name || '', k: 'area', p: r }); continue; }
  if (t.amenity) { for (const r of outer(el)) out.parking.push({ n: t.name || '', k: t.amenity, p: r }); continue; }
  for (const r of outer(el)) out.green.push({ k: t.landuse || t.natural, p: r });
}
writeFileSync('src/data/campus.json', JSON.stringify(out));
console.log(Object.entries(out).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(', '));
console.log('named buildings:', out.buildings.filter((b) => b.n).map((b) => b.n).join('、'));
