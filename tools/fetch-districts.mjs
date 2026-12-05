// Fetches the streets of the later districts of the 中期 city (James 2026-12-05 中期規劃書: 士林,
// 蘆洲) from OpenStreetMap (© OpenStreetMap contributors, ODbL) and writes src/data/districts.json in
// the same projection and format as map.json. city.js adds them to map.json's roads (ways already
// in map.json are skipped there). Runs in GitHub Actions (.github/workflows/districts.yml); the game
// never calls OSM itself.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';

const LAT0 = 25.03;
const LON0 = 121.47;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const KY = 110540;
const proj = (lat, lon) => [Math.round((lon - LON0) * KX), Math.round(-(lat - LAT0) * KY)];

// south, west, north, east
const AREAS = {
  shilin: '25.079,121.505,25.106,121.545', // 士林: 百齡橋 to 芝山岩, 士林夜市, 中正路
  luzhou: '25.074,121.452,25.098,121.492', // 蘆洲: 三民路, 中正路, 湧蓮寺, 李宅, 淡水河邊
  // 淡水 (sixth stage): 淡水老街, 捷運淡水站, 紅毛城, 漁人碼頭; and the main roads up from 蘆洲 (關渡,
  // 竹圍) so it can be driven to
  tamsui: '25.158,121.405,25.186,121.455',
  tamsuiWay: '25.095,121.425,25.160,121.480',
  // 大同 and 中山 (James 2026-12-05「大同中山準備製作這兩區」): 大稻埕, 迪化街, 台北橋 to 三重; 中山北路,
  // 圓山, 花博公園, 美術館
  datong: '25.050,121.498,25.075,121.522',
  zhongshan: '25.048,121.515,25.078,121.545',
  // 北投、萬華、永和、信義 (James 2026-12-05 picked set D「D好了」): each district's box, and the main
  // roads that join it to the rest (`Way`: only the big roads, see CORRIDOR)
  beitou: '25.125,121.495,25.145,121.520', // 新北投溫泉、地熱谷、北投公園
  beitouWay: '25.100,121.490,25.128,121.525', // up from 士林 (承德路、中央北路、大度路)
  wanhua: '25.028,121.490,25.050,121.512', // 龍山寺、剝皮寮、西門町、華西街
  yonghe: '25.000,121.505,25.020,121.528', // 永和豆漿、樂華夜市、四號公園、福和橋
  yongheWay: '25.000,121.485,25.030,121.512', // from 板橋/中和 and over the 新店溪 bridges to 萬華
  xinyi: '25.025,121.555,25.045,121.575', // 台北101、市政府、四四南村、象山
  xinyiWay: '25.028,121.510,25.050,121.558', // 忠孝、信義、仁愛 from 萬華/中正 to 信義
  // 永和起始線 (James 2026-12-05「永和應該要有自己的一條發展線，然後再往中山大同那邊靠拢」): 中和 → 新店 →
  // 中正 → 大安, the third generation (g: 3)
  zhonghe: '24.978,121.482,25.000,121.515', // 中和: 烘爐地、南山福德宮、華新街、中和區公所
  xindian: '24.950,121.525,24.972,121.548', // 新店: 碧潭、碧潭吊橋、新店站、新店老街
  xindianWay: '24.968,121.505,25.004,121.545', // 秀朗橋、北新路、中正路 from 永和/中和 down to 新店
  zhongzheng: '25.008,121.510,25.042,121.531', // 中正: 公館水岸、中正紀念堂、南門市場、牯嶺街
  daan: '25.018,121.531,25.044,121.553', // 大安: 大安森林公園、師大、永康街、台大
  // 永和線的支線 (James 2026-12-05 picked「加永和線的新區」: when 中和/新店/中正 are already taken by the
  // other player in a shared world, the 永和 player can grow 景美 → 木柵 → 深坑), the fourth generation (g: 4)
  jingmei: '24.985,121.533,25.003,121.552', // 景美: 景美夜市、景美溪、景美站、仙跡岩
  jingmeiWay: '24.990,121.528,25.012,121.545', // 羅斯福路六段、景興路 from 公館 down to 景美
  muzha: '24.980,121.555,25.000,121.585', // 木柵: 動物園、政大、木柵市場、貓空纜車
  shenkeng: '24.995,121.605,25.010,121.625', // 深坑: 深坑老街、豆腐、景美溪上游
  shenkengWay: '24.985,121.575,25.008,121.610', // 木柵路、深坑街 from 木柵 to 深坑
};
// corridors: only the big roads (so the space between districts isn't filled with every lane)
const CORRIDOR = {
  beitouWay: 'motorway|trunk|primary|secondary|motorway_link|trunk_link|primary_link',
  yongheWay: 'trunk|primary|secondary|trunk_link|primary_link',
  xinyiWay: 'trunk|primary|trunk_link|primary_link',
  xindianWay: 'trunk|primary|secondary|trunk_link|primary_link',
  jingmeiWay: 'trunk|primary|secondary|trunk_link|primary_link',
  shenkengWay: 'trunk|primary|secondary|tertiary|trunk_link|primary_link',
};
// which generation a district's map data belongs to (city.js keeps each generation from moving the older ones)
const GEN2 = new Set(['beitou', 'beitouWay', 'wanhua', 'yonghe', 'yongheWay', 'xinyi', 'xinyiWay']);
const GEN3 = new Set(['zhonghe', 'xindian', 'xindianWay', 'zhongzheng', 'daan']);
const GEN4 = new Set(['jingmei', 'jingmeiWay', 'muzha', 'shenkeng', 'shenkengWay']);
const genTag = (k) => (GEN4.has(k) ? { g: 4 } : GEN3.has(k) ? { g: 3 } : GEN2.has(k) ? { g: 2 } : {});
// ADD=datong,zhongshan fetches only those and adds them to the districts.json already there, leaving
// every older district exactly as it was (a fresh fetch of those could move the game's lots)
const ADD = (process.env.ADD || '').split(',').filter(Boolean);
// the water of a district that map.json doesn't have (the 淡水河 mouth), cut to the area's box
const WATER = { tamsui: true, tamsuiWay: true, datong: true, wanhua: true, yonghe: true, xindian: true, xindianWay: true, zhongzheng: true, jingmei: true, muzha: true, shenkeng: true, shenkengWay: true };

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
// the old streets each district's places are on (the lanes that make it feel like that place)
const STREETS = {
  shilin: ['大東路', '大南路', '大西路', '大北路', '文林路', '基河路', '小北街', '至誠路一段', '雨聲街', '福德路', '芝玉路一段'],
  luzhou: ['得勝街', '中正路', '三民路', '民族路', '中山一路', '中山二路', '長安街', '光華路', '成功路', '集賢路', '復興路'],
  tamsui: ['中正路', '公明街', '重建街', '清水街', '真理街', '三民街', '中山路', '英專路', '學府路', '文化路', '觀海路', '沙崙路', '新民街', '水源街一段'],
  tamsuiWay: [],
  datong: ['迪化街一段', '迪化街二段', '民生西路', '民權西路', '南京西路', '延平北路二段', '延平北路三段', '歸綏街', '涼州街', '重慶北路二段', '環河北路一段', '貴德街', '西寧北路', '甘州街'],
  beitou: ['中山路', '光明路', '溫泉路', '幽雅路', '新民路', '大業路', '中和街', '北投路二段', '公館路', '泉源路', '七星街', '新興路'],
  wanhua: ['廣州街', '西園路一段', '康定路', '和平西路三段', '華西街', '西昌街', '貴陽街二段', '環河南路二段', '成都路', '漢中街', '峨眉街', '昆明街', '西寧南路', '長沙街二段', '三水街'],
  yonghe: ['永和路一段', '永和路二段', '中正路', '竹林路', '保生路', '永平路', '中山路一段', '福和路', '秀朗路一段', '文化路', '得和路', '民權路', '仁愛路', '成功路一段'],
  xinyi: ['信義路五段', '松仁路', '松智路', '松壽路', '松高路', '松德路', '忠孝東路五段', '基隆路一段', '莊敬路', '永吉路', '市府路', '吳興街', '松勤街'],
  zhonghe: ['中和路', '中山路二段', '中山路三段', '景平路', '員山路', '連城路', '興南路一段', '興南路二段', '華新街', '景新街', '安樂路', '中正路', '自強路', '宜安路'],
  xindian: ['北新路一段', '北新路二段', '中正路', '新店路', '碧潭路', '中興路一段', '中興路二段', '中華路', '光明街', '三民路', '文化路'],
  xindianWay: [],
  zhongzheng: ['羅斯福路三段', '羅斯福路四段', '汀州路三段', '思源街', '牯嶺街', '南昌路一段', '南昌路二段', '寧波西街', '杭州南路一段', '金山南路一段', '愛國東路', '同安街', '廈門街', '水源路'],
  daan: ['新生南路一段', '新生南路二段', '新生南路三段', '永康街', '金華街', '麗水街', '師大路', '龍泉街', '泰順街', '溫州街', '和平東路一段', '信義路二段', '信義路三段', '潮州街', '青田街'],
  jingmei: ['景美街', '景文街', '羅斯福路六段', '景興路', '景中街', '興隆路一段', '木新路一段', '試院路', '景後街', '萬隆街'],
  jingmeiWay: [],
  muzha: ['木柵路一段', '木柵路二段', '木柵路三段', '指南路一段', '指南路二段', '新光路一段', '新光路二段', '萬壽路', '興隆路四段', '保儀路', '木新路三段', '景美溪'],
  shenkeng: ['深坑街', '北深路一段', '北深路二段', '北深路三段', '文化街', '平埔街', '埔新街', '阿柔洋產業道路'],
  shenkengWay: [],
  zhongshan: ['中山北路一段', '中山北路二段', '中山北路三段', '林森北路', '民族東路', '玉門街', '酒泉街', '農安街', '雙城街', '長安西路', '南京東路一段', '新生北路二段', '錦州街'],
};
// keep the part of a closed ring inside a box (Sutherland–Hodgman)
function clipRing(ring, [x0, z0], [x1, z1]) {
  let pts = ring;
  const edges = [[(p) => p[0] >= x0, (a, b) => { const t = (x0 - a[0]) / (b[0] - a[0]); return [x0, Math.round(a[1] + t * (b[1] - a[1]))]; }],
    [(p) => p[0] <= x1, (a, b) => { const t = (x1 - a[0]) / (b[0] - a[0]); return [x1, Math.round(a[1] + t * (b[1] - a[1]))]; }],
    [(p) => p[1] >= z0, (a, b) => { const t = (z0 - a[1]) / (b[1] - a[1]); return [Math.round(a[0] + t * (b[0] - a[0])), z0]; }],
    [(p) => p[1] <= z1, (a, b) => { const t = (z1 - a[1]) / (b[1] - a[1]); return [Math.round(a[0] + t * (b[0] - a[0])), z1]; }]];
  for (const [inside, cut] of edges) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (inside(a)) { out.push(a); if (!inside(b)) out.push(cut(a, b)); } else if (inside(b)) out.push(cut(a, b));
    }
    pts = out;
    if (!pts.length) break;
  }
  return pts;
}

async function main() {
  const fresh = { about: 'Projected from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0). Metres from 25.03N 121.47E, x east, z south.', built: new Date().toISOString().slice(0, 10), areas: {}, roads: [], parks: [], landmarks: [], water: [] };
  const old = ADD.length && existsSync('src/data/districts.json') ? JSON.parse(readFileSync('src/data/districts.json', 'utf8')) : null;
  const out = old || fresh;
  const seen = new Set(out.roads.map((r) => r.id));
  if (old && existsSync('src/data/map.json')) for (const r of JSON.parse(readFileSync('src/data/map.json', 'utf8')).roads) seen.add(r.id);
  const oldParks = out.parks.length;
  for (const [key, box] of Object.entries(AREAS)) {
    if (old && !ADD.includes(key)) continue;
    const [s, w, n, e] = box.split(',').map(Number);
    out.areas[key] = [proj(n, w), proj(s, e)]; // [min corner, max corner] in projected metres
    const els = await overpass(`roads ${key}`, `[out:json][timeout:240];(
      way["highway"~"^(${CORRIDOR[key] || 'motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link'})$"](${box});
      ${(STREETS[key] || []).map((nm) => `way["highway"]["name"="${nm}"](${box});`).join('\n')}
    );out geom;`);
    for (const w2 of els) {
      if (seen.has(w2.id) || !w2.geometry || w2.geometry.length < 2) continue;
      seen.add(w2.id);
      const t = w2.tags || {};
      const kind = ROAD_KINDS[t.highway] || 'local';
      const lanes = Number(t.lanes) || ({ motorway: 3, trunk: 3, primary: 2, secondary: 2, tertiary: 1, link: 1, local: 1 })[kind];
      out.roads.push({
        id: w2.id, n: t.name || '', k: kind, l: lanes, ow: t.oneway === 'yes' ? 1 : 0,
        b: t.bridge && t.bridge !== 'no' ? 1 : 0, lv: Number(t.layer) || 0,
        p: line(w2.geometry, 4), e: [w2.nodes[0], w2.nodes[w2.nodes.length - 1]], d: key, ...genTag(key),
      });
    }
    await sleep(4000);
    const parkEls = await overpass(`parks ${key}`, `[out:json][timeout:240];(way["leisure"="park"](${box});relation["leisure"="park"](${box}););out geom;`);
    for (const el of parkEls) for (const r of rings(el, 8)) if (area(r) > 15000 && !out.parks.slice(0, oldParks).some((q) => q.n && q.n === el.tags?.name)) out.parks.push({ n: el.tags?.name || '', p: r, ...(old ? { d: key } : {}), ...genTag(key) });
    await sleep(4000);
    if (WATER[key]) {
      const wEls = await overpass(`water ${key}`, `[out:json][timeout:300];(way["natural"="water"](${box});relation["natural"="water"](${box});way["waterway"="riverbank"](${box});relation["waterway"="riverbank"](${box}););out geom;`);
      for (const el of wEls) for (const r of rings(el, 8)) { const c = clipRing(r, out.areas[key][0], out.areas[key][1]); if (c.length > 2 && area(c) > 20000) { if (old) (out.water2 = out.water2 || []).push({ d: key, p: c, ...genTag(key) }); else out.water.push(c); } }
      await sleep(4000);
    }
  }
  const NEW_NAMES = { datong: ['臺北霞海城隍廟', '台北霞海城隍廟', '霞海城隍廟', '永樂市場', '大稻埕碼頭', '台北橋', '臺北橋', '大稻埕慈聖宮', '慈聖宮', '迪化街'], zhongshan: ['圓山大飯店', '臺北市立美術館', '台北市立美術館', '花博公園', '臺北典藏植物園', '圓山公園', '中山站', '圓山站', '林安泰古厝', '晶華酒店'],
    beitou: ['北投溫泉博物館', '地熱谷', '新北投站', '新北投車站', '臺北市立圖書館北投分館', '北投公園', '北投文物館', '梅庭', '普濟寺', '凱達格蘭文化館'],
    wanhua: ['艋舺龍山寺', '龍山寺', '剝皮寮歷史街區', '剝皮寮', '西門紅樓', '華西街觀光夜市', '艋舺青山宮', '萬華車站', '龍山寺站', '西門站', '艋舺公園'],
    yonghe: ['世界豆漿大王', '永和豆漿大王', '樂華夜市', '永和四號公園', '永和國民運動中心', '頂溪站', '永安市場站', '永和區公所', '福和橋', '中正橋'],
    zhonghe: ['烘爐地南山福德宮', '南山福德宮', '烘爐地', '華新街', '中和區公所', '興南夜市', '南勢角站', '景安站', '中和四號公園', '圓通寺'],
    xindian: ['碧潭', '碧潭吊橋', '新店站', '新店老街', '碧潭風景區', '新店區公所', '新店渡', '和美山', '新店溪'],
    zhongzheng: ['國立中正紀念堂', '中正紀念堂', '自來水園區', '臺北自來水園區', '公館站', '寶藏巖', '南門市場', '牯嶺街小劇場', '紀州庵文學森林', '台電大樓站'],
    daan: ['大安森林公園', '永康街', '師大夜市', '國立臺灣大學', '國立臺灣師範大學', '大安森林公園站', '東門站', '青田七六', '台大醫院', '溫州公園'],
    jingmei: ['景美夜市', '景美站', '仙跡岩', '景美溪', '世新大學', '景美集應廟', '集應廟', '景美人權文化園區', '景美橋'],
    muzha: ['臺北市立動物園', '台北市立動物園', '動物園站', '國立政治大學', '政治大學', '木柵市場', '貓空纜車', '木柵公園', '道南橋', '萬芳醫院站'],
    shenkeng: ['深坑老街', '深坑區公所', '深坑黃氏永安居', '永安居', '德興居', '集順廟', '深坑國小', '炮子崙'],
    xinyi: ['台北101', '臺北101', '四四南村', '信義公民會館', '臺北市政府', '象山', '新光三越信義新天地', '國父紀念館', '市政府站', '台北101/世貿站'] };
  if (old) {
    const have = new Set(out.landmarks.map((l) => l.n));
    for (const k of ADD) {
      const names = NEW_NAMES[k] || [];
      if (!names.length) continue;
      const box = k === 'datong' || k === 'zhongshan' ? '25.04,121.49,25.09,121.55' : AREAS[k];
      const lmEls = await overpass(`landmarks ${k}`, `[out:json][timeout:240];(${names.map((n) => `nwr["name"="${n}"](${box});`).join('')});out geom;`);
      for (const el of lmEls) {
        const t = el.tags || {};
        if (have.has(t.name)) continue;
        const kind = t.shop || t.amenity || t.leisure || t.building || t.tourism || t.historic || t.landuse || '';
        let poly = null;
        let at = null;
        if (el.type === 'node') at = proj(el.lat, el.lon);
        else { const rs = rings(el, 4).sort((a, b) => area(b) - area(a)); if (rs.length) poly = rs[0]; }
        if (!poly && !at) continue;
        have.add(t.name);
        out.landmarks.push({ n: t.name, k: kind, h: Number(t.height) || Number(t['building:levels']) * 3.3 || 0, p: poly, at, d: GEN4.has(k) ? 'new4' : GEN3.has(k) ? 'new3' : GEN2.has(k) ? 'new2' : 'new', ...(GEN2.has(k) || GEN3.has(k) || GEN4.has(k) ? { a: k } : {}) });
      }
      await sleep(4000);
    }
    writeFileSync('src/data/districts.json', JSON.stringify(out));
    console.log(`added: roads ${out.roads.length}, parks ${out.parks.length}, landmarks ${out.landmarks.length}, water2 ${(out.water2 || []).length}`);
    return;
  }
  const NAMES = ['士林夜市', '芝山岩', '士林官邸', '士林區公所', '士林市場', '湧蓮寺', '蘆洲李宅古蹟', '蘆洲李宅', '蘆洲區公所', '蘆洲國小', '紅毛城', '淡水紅毛城', '淡水福佑宮', '福佑宮', '淡水漁人碼頭', '漁人碼頭', '淡水站', '真理大學', '滬尾砲台', '淡水禮拜堂', '小白宮'];
  const lmEls = await overpass('landmarks', `[out:json][timeout:240];(${NAMES.map((n) => `nwr["name"="${n}"](25.07,121.45,25.11,121.55);nwr["name"="${n}"](25.155,121.40,25.19,121.46);`).join('')});out geom;`);
  for (const el of lmEls) {
    const t = el.tags || {};
    const kind = t.shop || t.amenity || t.leisure || t.building || t.tourism || t.historic || t.landuse || '';
    let poly = null;
    let at = null;
    if (el.type === 'node') at = proj(el.lat, el.lon);
    else { const rs = rings(el, 4).sort((a, b) => area(b) - area(a)); if (rs.length) poly = rs[0]; }
    if (!poly && !at) continue;
    out.landmarks.push({ n: t.name, k: kind, h: Number(t.height) || Number(t['building:levels']) * 3.3 || 0, p: poly, at });
  }
  mkdirSync('src/data', { recursive: true });
  writeFileSync('src/data/districts.json', JSON.stringify(out));
  console.log(`roads ${out.roads.length}, parks ${out.parks.length}, landmarks ${out.landmarks.length}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
