import { ui } from './uiscale.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry } from './city.js';

// People on the pavements. They are generated around the cat, walk along the street, and react
// when they notice the cat (on foot or, more surprisingly, driving). Reactions only: a short line
// over their head, stopping to look, a phone photo. No conversations.

const COUNT = 21; // James 2026-12-03: 30 felt crowded, 3 成 fewer. Since 2026-12-14 the most there ever are
// 行人密度 (James 2026-12-14「行人數量根據該區域實際可能情況做設計 最多不超過現在的人潮 但有些路段我覺得人潮
// 太多了」): how many walk round the cat depends on where she is and the hour. A district has its own
// level (台北 shopping districts busy, 深坑 or the roads between districts quiet), crowds gather round
// the map's night markets, stations and malls at their hours, fast roads (快速道路、匝道) have almost
// nobody, and the night is empty. COUNT (21) is the ceiling: busiest place, busiest hour.
const AREA = {
  '': 0.55, // 板橋・新莊・三重 (the start's map)
  daan: 0.8, xinyi: 0.75, zhongshan: 0.75, zhongzheng: 0.7, wanhua: 0.65, datong: 0.6, shilin: 0.6,
  yonghe: 0.6, zhonghe: 0.55, luzhou: 0.5, xindian: 0.45, tamsui: 0.45, beitou: 0.4, jingmei: 0.45, muzha: 0.4, shenkeng: 0.3,
};
const WAY = 0.25; // the roads between districts (…Way)
// share of the ceiling by the hour (0–23), streets in general and round each kind of crowd spot
const HOURS = {
  street: [0.12, 0.08, 0.06, 0.06, 0.08, 0.15, 0.3, 0.6, 0.8, 0.6, 0.55, 0.65, 0.75, 0.65, 0.6, 0.6, 0.7, 0.85, 0.9, 0.85, 0.7, 0.5, 0.35, 0.2],
  night: [0.45, 0.25, 0.1, 0.06, 0.06, 0.1, 0.2, 0.3, 0.35, 0.35, 0.4, 0.5, 0.6, 0.5, 0.45, 0.5, 0.65, 0.85, 1, 1, 1, 1, 0.9, 0.7],
  station: [0.15, 0.08, 0.06, 0.06, 0.1, 0.25, 0.6, 1, 1, 0.7, 0.6, 0.7, 0.8, 0.7, 0.65, 0.7, 0.8, 1, 1, 0.9, 0.75, 0.6, 0.45, 0.3],
  mall: [0.1, 0.06, 0.05, 0.05, 0.06, 0.1, 0.2, 0.35, 0.5, 0.6, 0.75, 0.9, 1, 0.95, 0.9, 0.9, 0.95, 1, 1, 1, 0.9, 0.7, 0.4, 0.2],
  market: [0.1, 0.06, 0.05, 0.08, 0.15, 0.4, 0.8, 1, 1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.4, 0.45, 0.55, 0.6, 0.55, 0.45, 0.35, 0.25, 0.15, 0.1],
};
// the big crowd spots fill to the ceiling; a neighbourhood night market, a small station, an old street
// or a market less (James: 「有些路段我覺得人潮太多了」)
const BIG_SPOTS = new Set(['士林夜市', '西門紅樓', '台北101', '板橋車站', '環球購物中心', '大遠百', '板橋大遠百威秀影城', '市政府站', '宏匯廣場']);
const SPOT_PEAK = { night: 0.8, station: 0.7, mall: 0.75, market: 0.6 };
const SPOT_IN = 220; // full crowd within this of a crowd spot,
const SPOT_OUT = 480; // fading to the district's own level by here
// how much a street's pavement draws walkers (per metre): fast roads and ramps hardly any
const KIND_W = { tertiary: 1, local: 1, secondary: 0.9, primary: 0.75, trunk: 0.25, link: 0, motorway: 0, footway: 0.6 };
const SPACING = 9; // a new walker never appears within this of another
const SPAWN_MIN = 40;
const SPAWN_MAX = 150;
const DESPAWN = 190;
const SIDEWALK = 3.2;

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
function colored(geo, color) {
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.deleteAttribute('uv');
  return geo;
}

const SKIN = ['#f1d3b8', '#e5bf9c', '#d6a985', '#c38f6a'];
const HAIR = ['#24211f', '#3b2d25', '#5b4334', '#8a8a8a', '#c9c3ba'];
const TOPS = ['#e8e4da', '#5b6f8a', '#b85a4a', '#7fa37a', '#e0c45c', '#3d3f45', '#c27ab0', '#8fb3cf', '#f2f2ef'];
const BOTTOMS = ['#3d4656', '#2c2e33', '#6b6f75', '#8a7a62', '#26364d'];

const LINES = {
  walk: ['貓咪！', '好可愛……', '咦，是貓。', '喵～', '你要去哪裡呀？', '想摸……', '牠好像在逛街耶', '是誰家的貓？'],
  photo: ['拍一張！', '（喀嚓）', '等一下，別動！'],
  drive: ['貓……在開車？！', '欸欸欸，你看那台車！', '我是不是太累了……', '拍起來拍起來！', '那隻貓有駕照嗎', '好穩耶，比我會開'],
  police: ['嗶嗶！貓咪駕駛？……駕照呢？', '欸，那位貓先生……算了，開慢一點喔！', '嗶！記得禮讓行人喔。'],
};
const CAT_REPLY = {
  police: ['我有肉球，算嗎？', '我開很慢的，真的。', '好啦，我會乖乖的。'],
  photo: ['我的左臉比較好看。', '拍好看一點喔。'],
};

export function makePerson(rand, police) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const top = police ? '#2b3f66' : pick(TOPS);
  const bottom = police ? '#1f2c47' : pick(BOTTOMS);
  const skin = pick(SKIN);
  const tall = 3.9 + rand() * 0.7; // next to the toy-scale cars (~11 long), a person is ~4 tall
  const legH = tall * 0.45;
  const torsoH = tall * 0.36;
  const parts = [
    colored(new THREE.BoxGeometry(1.3, torsoH, 0.8).translate(0, legH + torsoH / 2, 0), top),
    colored(new THREE.BoxGeometry(0.38, torsoH * 0.9, 0.38).translate(0.85, legH + torsoH * 0.5, 0), top),
    colored(new THREE.BoxGeometry(0.38, torsoH * 0.9, 0.38).translate(-0.85, legH + torsoH * 0.5, 0), top),
    colored(new THREE.SphereGeometry(0.5, 10, 8).translate(0, legH + torsoH + 0.5, 0), skin),
    colored(new THREE.SphereGeometry(0.54, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, legH + torsoH + 0.58, -0.04), police ? '#1f2c47' : pick(HAIR)),
  ];
  if (police) parts.push(colored(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 12).translate(0, legH + torsoH + 0.86, 0.12), '#1f2c47'));
  const g = new THREE.Group();
  const body = new THREE.Mesh(mergeGeometries(parts), mat);
  body.castShadow = true;
  g.add(body);
  const legGeo = colored(new THREE.BoxGeometry(0.45, legH, 0.45).translate(0, -legH / 2, 0), bottom);
  const legs = [-0.32, 0.32].map((x) => {
    const m = new THREE.Mesh(legGeo, mat);
    m.position.set(x, legH, 0);
    m.castShadow = true;
    g.add(m);
    return m;
  });
  return { group: g, legs, height: tall + 0.4, dispose: () => { body.geometry.dispose(); legGeo.dispose(); } };
}

export function createPeople(scene, city, bubbles, { rand = mulberry(99), hour = () => 12 } = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const people = [];
  const hooks = { say: null, photo: null };

  // pick a piece of street by its length × how much its kind of street draws walkers (it used to be
  // one draw per piece, so a tangle of short alley pieces got far more people than a long avenue)
  let pool = null;
  function pickSeg(px, pz) {
    if (!pool || Math.hypot(pool.x - px, pool.z - pz) > 25) {
      const segs = city.segGrid.query(px - SPAWN_MAX, pz - SPAWN_MAX, px + SPAWN_MAX, pz + SPAWN_MAX);
      const cum = [];
      let tot = 0;
      for (const sg of segs) {
        const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az);
        tot += L < 5 ? 0 : L * (KIND_W[sg.road.kind] ?? 0.8) * (sg.road.bridge ? 0.3 : 1);
        cum.push(tot);
      }
      pool = { x: px, z: pz, segs, cum, tot };
    }
    if (!pool.tot) return null;
    const v = rand() * pool.tot;
    let lo = 0;
    let hi = pool.cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (pool.cum[m] < v) lo = m + 1; else hi = m; }
    return pool.segs[lo];
  }
  // past the end of a segment: the road's next piece, or (where the map splits one street into several
  // road objects) the road that carries on straight from this end (Fable review 2026-12-14: walkers
  // used to U-turn mid-street there). Keeps the walker on the same hand of their walking direction.
  // Returns { seg, t, dir, side } with t at the start of the new piece, or null at a real end.
  const tmpN = [];
  function carryOn(sg, fwd, dir, side) {
    const ni = sg.i + (fwd ? 1 : -1);
    if (ni >= 0 && ni < sg.road.pts.length - 1) {
      const nx = findSeg(sg.road, ni);
      return { seg: nx, t: fwd ? 0 : Math.hypot(nx.bx - nx.ax, nx.bz - nx.az), dir, side };
    }
    const ex = fwd ? sg.bx : sg.ax;
    const ez = fwd ? sg.bz : sg.az;
    const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az) || 1;
    const hx = ((sg.bx - sg.ax) / L) * (fwd ? 1 : -1);
    const hz = ((sg.bz - sg.az) / L) * (fwd ? 1 : -1);
    let best = null;
    let bd = 0.8;
    for (const o of city.segGrid.query(ex - 1, ez - 1, ex + 1, ez + 1, tmpN)) {
      if (o.road === sg.road || !(KIND_W[o.road.kind] ?? 0.8)) continue;
      const oL = Math.hypot(o.bx - o.ax, o.bz - o.az);
      if (oL < 2) continue;
      const last = o.road.pts.length - 2;
      for (const atA of [true, false]) {
        if (atA ? o.i !== 0 : o.i !== last) continue;
        const qx = atA ? o.ax : o.bx;
        const qz = atA ? o.az : o.bz;
        if (Math.hypot(qx - ex, qz - ez) > 0.8) continue;
        const ndir = atA ? 1 : -1;
        const dot = (((o.bx - o.ax) / oL) * hx + ((o.bz - o.az) / oL) * hz) * ndir;
        if (dot > bd && Math.abs(o.half - sg.half) < 2.5) { bd = dot; best = { seg: o, t: atA ? 0 : oL, dir: ndir, side: side * dir * ndir }; }
      }
    }
    return best;
  }

  // how far one can walk from (t) along this side of the street before something that turns a walker
  // back (a wall, a booth, water, the street's end). A crossing street doesn't count: they go round
  // the corner there. Used so nobody is put down in a pocket they can only pace up and down.
  function runFrom(sg, side, t, dir, max) {
    let s2 = sg;
    let tt = t;
    let L = Math.hypot(s2.bx - s2.ax, s2.bz - s2.az);
    for (let d = 2; d <= max; d += 2) {
      tt += 2 * dir;
      if (tt > L || tt < 0) {
        const over = tt > L ? tt - L : -tt;
        const nx = carryOn(s2, tt > L, dir, side);
        if (!nx) return d;
        s2 = nx.seg;
        dir = nx.dir;
        side = nx.side;
        L = Math.hypot(s2.bx - s2.ax, s2.bz - s2.az) || 1;
        tt = Math.max(0, Math.min(L, nx.t + over * dir));
      }
      const ux = (s2.bx - s2.ax) / L;
      const uz = (s2.bz - s2.az) / L;
      const off = s2.half + SIDEWALK * 0.5;
      const x = s2.ax + ux * tt - uz * off * side;
      const z = s2.az + uz * tt + ux * off * side;
      if (city.roadAt(x, z, 0.5)) return max; // a corner: the way on is round it
      if (solidAt(x, z) || (city.inWater(x, z) && !s2.road.bridge)) return d;
    }
    return max;
  }

  function spawn(px, pz, policeChance) {
    for (let tries = 0; tries < 10; tries++) {
      const sg = pickSeg(px, pz);
      if (!sg) return null;
      const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az);
      if (L < 5) continue;
      const ux = (sg.bx - sg.ax) / L;
      const uz = (sg.bz - sg.az) / L;
      const side = rand() < 0.5 ? 1 : -1;
      const off = sg.half + SIDEWALK * 0.5;
      const t = rand() * L;
      const x = sg.ax + ux * t - uz * off * side;
      const z = sg.az + uz * t + ux * off * side;
      const d = Math.hypot(x - px, z - pz);
      if (d < SPAWN_MIN || d > SPAWN_MAX) continue;
      if (city.inWater(x, z) && !sg.road.bridge) continue;
      if (city.roadAt(x, z, 0.5)) continue; // that bit of pavement is another street
      if (solidAt(x, z)) continue;
      if (people.some((q) => Math.abs(q.x - x) < SPACING && Math.abs(q.z - z) < SPACING)) continue; // no bunches
      if (runFrom(sg, side, t, 1, 24) + runFrom(sg, side, t, -1, 24) < 30) continue; // a dead-end pocket
      const police = rand() < policeChance;
      const p = makePerson(rand, police);
      group.add(p.group);
      const dir = rand() < 0.5 ? 1 : -1;
      const person = {
        ...p, police, seg: sg, side, t, dir, x, z, speed: 1.6 + rand() * 1.2, phase: rand() * 6,
        state: 'walk', timer: 0, cooldown: 0, seenDriving: false, heading: 0,
      };
      people.push(person);
      return person;
    }
    return null;
  }

  function despawn(i) {
    const p = people[i];
    group.remove(p.group);
    p.dispose();
    bubbles.drop(p);
    people.splice(i, 1);
  }

  function react(p, kind, cat) {
    const pick = (a) => a[Math.floor(rand() * a.length)];
    p.state = 'look';
    p.timer = 2.2 + rand() * 1.5;
    p.cooldown = 25 + rand() * 20;
    bubbles.show(p, pick(LINES[kind]), p.height + 0.6, 2.6);
    if (kind === 'photo') hooks.photo?.(p);
    if ((kind === 'police' || kind === 'photo') && rand() < 0.6) {
      setTimeout(() => hooks.say?.(pick(CAT_REPLY[kind])), 1400);
    }
    void cat;
  }

  // how many walkers this spot and hour should have (see AREA / HOURS above)
  const dens = { t: 0, want: COUNT, x: 1e9, z: 1e9, info: null };
  const tmpD = [];
  function density(px, pz) {
    const h = ((hour() % 24) + 24) % 24;
    const hi = Math.floor(h);
    const at = (row) => row[hi] + (row[(hi + 1) % 24] - row[hi]) * (h - hi);
    // the district: by length of street round the cat; fast roads' share thins the crowd out
    const by = new Map();
    let all = 0;
    let fast = 0;
    for (const sg of city.segGrid.query(px - 120, pz - 120, px + 120, pz + 120, tmpD)) {
      const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az);
      const d = sg.road.district || '';
      by.set(d, (by.get(d) || 0) + L);
      all += L;
      if ((KIND_W[sg.road.kind] ?? 0.8) < 0.5) fast += L;
    }
    let district = '';
    let best = -1;
    for (const [d, L] of by) if (L > best) { best = L; district = d; }
    const area = /Way$/.test(district) ? WAY : AREA[district] ?? 0.5;
    let level = area * at(HOURS.street);
    let spot = null;
    for (const s of city.hotspots || []) {
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d > SPOT_OUT) continue;
      const near = d < SPOT_IN ? 1 : 1 - (d - SPOT_IN) / (SPOT_OUT - SPOT_IN);
      const peak = BIG_SPOTS.has(s.name) ? 1 : SPOT_PEAK[s.kind] || 0.6;
      const v = near * peak * at(HOURS[s.kind] || HOURS.street) + (1 - near) * level;
      if (v > level) { level = v; spot = s.name; }
    }
    const fastShare = all ? fast / all : 0;
    level *= 1 - 0.7 * fastShare;
    const want = Math.max(2, Math.min(COUNT, Math.round(COUNT * level)));
    dens.info = { district: district || 'start', area, spot, fastShare: +fastShare.toFixed(2), hour: +h.toFixed(1), want };
    return want;
  }

  let clockT = 0;
  function update(dt, cat) {
    clockT += dt;
    const px = cat.x;
    const pz = cat.z;
    for (let i = people.length - 1; i >= 0; i--) {
      const q = people[i];
      const d = Math.hypot(q.x - px, q.z - pz);
      // someone who kept pacing a dead end slips away once out of the cat's sight
      if (q.done || d > DESPAWN || (q.leaving && ((q.leaving += dt) > 0 && d > 70 || (q.leaving > 45 && d > 40)))) despawn(i);
    }
    dens.t -= dt;
    if (dens.t <= 0 || Math.hypot(dens.x - px, dens.z - pz) > 40) { dens.t = 2; dens.x = px; dens.z = pz; dens.want = density(px, pz); }
    const walking = people.filter((q) => !q.crossing);
    let guard = 0;
    while (walking.length + guard < dens.want && guard < 3) { guard++; spawn(px, pz, 0.08); }
    // fewer wanted here than walk about (quieter street, later hour): the farthest one goes, out of sight
    if (walking.length > dens.want + 1) {
      dens.trim = (dens.trim || 0) - dt;
      if (dens.trim <= 0) {
        dens.trim = 1.5;
        let far = -1;
        let fd = 70;
        for (let i = 0; i < people.length; i++) { if (people[i].crossing) continue; const d = Math.hypot(people[i].x - px, people[i].z - pz); if (d > fd) { fd = d; far = i; } }
        if (far >= 0) despawn(far);
      }
    }

    for (const p of people) {
      if (p.crossing) {
        const c = p.crossing;
        c.t += p.speed * dt;
        p.x = c.x0 + c.ux * c.t;
        p.z = c.z0 + c.uz * c.t;
        p.phase += dt * p.speed * 3.2;
        const sw = Math.sin(p.phase) * 0.5;
        p.legs[0].rotation.x = sw;
        p.legs[1].rotation.x = -sw;
        p.group.position.set(p.x, 0, p.z);
        p.group.rotation.y = p.heading;
        if (c.t > c.len) p.done = true;
        continue;
      }
      p.cooldown -= dt;
      const dx = px - p.x;
      const dz = pz - p.z;
      const dist = Math.hypot(dx, dz);
      // notice the cat
      if (p.state === 'walk' && p.cooldown <= 0) {
        if (cat.driving && dist < 26 && !p.seenDriving) {
          p.seenDriving = true;
          react(p, p.police ? 'police' : 'drive', cat);
        } else if (!cat.driving && !cat.indoors && dist < 7.5 && rand() < dt * 1.5) {
          react(p, rand() < 0.3 ? 'photo' : 'walk', cat);
        }
      }
      if (p.state === 'look') {
        p.timer -= dt;
        p.heading = Math.atan2(dx, dz);
        if (p.timer <= 0) p.state = 'walk';
      } else {
        // walk along the pavement; at the end of a segment carry on along the road or turn back
        const sg = p.seg;
        const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az);
        p.t += p.speed * dt * p.dir;
        if (p.t > L || p.t < 0) {
          const next = carryOn(sg, p.t > L, p.dir, p.side);
          if (next) {
            if (next.seg.road !== sg.road) {
              // onto the next road object of the same street: glide over any small offset
              const nL = Math.hypot(next.seg.bx - next.seg.ax, next.seg.bz - next.seg.az) || 1;
              const off = next.seg.half + SIDEWALK * 0.5;
              const x = next.seg.ax + ((next.seg.bx - next.seg.ax) / nL) * next.t - ((next.seg.bz - next.seg.az) / nL) * off * next.side;
              const z = next.seg.az + ((next.seg.bz - next.seg.az) / nL) * next.t + ((next.seg.bx - next.seg.ax) / nL) * off * next.side;
              p.slide = { x: p.x - x + (p.slide?.x || 0), z: p.z - z + (p.slide?.z || 0) };
              p.x = x;
              p.z = z;
            }
            p.seg = next.seg;
            p.t = next.t;
            p.dir = next.dir;
            p.side = next.side;
          } else {
            // the street ends here
            p.t = Math.max(0, Math.min(L, p.t));
            turnBack(p);
          }
        }
        const s2 = p.seg;
        const L2 = Math.hypot(s2.bx - s2.ax, s2.bz - s2.az) || 1;
        const ux = (s2.bx - s2.ax) / L2;
        const uz = (s2.bz - s2.az) / L2;
        // keep to their own side of the pavement when passing someone coming the other way
        p.lane = (p.lane || 0) + ((p.laneT || 0) - (p.lane || 0)) * Math.min(1, dt * 3);
        p.laneT = (p.laneT || 0) * Math.max(0, 1 - dt * 0.6);
        const off = s2.half + SIDEWALK * 0.5 + p.lane * p.side;
        const nx2 = s2.ax + ux * p.t - uz * off * p.side;
        const nz2 = s2.az + uz * p.t + ux * off * p.side;
        // somebody (or the cat) right in front: give way
        let blockedBy = null;
        p.ignoreT = Math.max(0, (p.ignoreT || 0) - dt);
        for (const q of p.ignoreT > 0 || p.noYield ? [] : people) {
          if (q === p || Math.abs(q.x - nx2) > 1.6 || Math.abs(q.z - nz2) > 1.6) continue;
          const dNow = Math.hypot(q.x - p.x, q.z - p.z);
          const dNext = Math.hypot(q.x - nx2, q.z - nz2);
          if (dNext < 1.15 && dNext < dNow) { blockedBy = q; break; }
        }
        const catNear = !(p.ignoreT > 0) && !cat.driving && !cat.indoors && Math.hypot(px - nx2, pz - nz2) < 1.3 && Math.hypot(px - nx2, pz - nz2) < Math.hypot(px - p.x, pz - p.z);
        if (blockedBy || catNear) {
          p.t -= p.speed * dt * p.dir;
          p.yieldT = (p.yieldT || 0) + dt;
          // coming the other way: each steps to their own right and carries on
          if (blockedBy && blockedBy.dir !== p.dir) p.laneT = 0.9 * p.dir;
          else if (p.yieldT > 2.2) { p.laneT = (p.laneT ? -p.laneT : 0.9 * p.dir); p.yieldT = 0; }
          if (catNear && p.state === 'walk' && p.yieldT < dt * 1.5 && rand() < 0.35) bubbles.show(p, ['借過一下～', '喔，貓咪先走。', '小心別踩到你。'][Math.floor(rand() * 3)], p.height + 0.6, 1.8);
          stuck(p, dt, catNear ? 'cat' : 'person');
        } else if (solidAt(nx2, nz2)) {
          // something solid on the pavement (a booth, a post): turn back
          p.t -= p.speed * dt * p.dir;
          turnBack(p);
        } else if (city.roadAt(nx2, nz2, 0.5)) {
          // the pavement ends at a crossing street: mostly round the corner onto its pavement (James
          // 2026-12-14: they used to always turn back here, so a short block between two side streets
          // was a pocket they paced up and down, bunching into a knot), sometimes back the way they came
          p.t -= p.speed * dt * p.dir;
          const cs = city.roadAt(nx2, nz2, 0.5);
          const choose = recentBounces(p) < 2 && rand() < 0.25; // a voluntary turn back now and then
          if (choose) turnBack(p, true);
          else if (!corner(p, cs)) turnBack(p); // no way round this corner: as good as a wall (Fable review)
        } else if (cat.blockedAt && cat.blockedAt(nx2 + Math.sin(p.heading) * 0.8, nz2 + Math.cos(p.heading) * 0.8)) {
          // a car is parked across the pavement: stand and wait, then grumble and go round (stuck)
          p.t -= p.speed * dt * p.dir;
          stuck(p, dt, 'car');
        } else {
          p.wait = 0;
          p.stuckT = Math.max(0, (p.stuckT || 0) - dt * 2);
          p.x = nx2;
          p.z = nz2;
        }
        { const hs = p.seg; const hL = Math.hypot(hs.bx - hs.ax, hs.bz - hs.az) || 1; p.heading = Math.atan2(((hs.bx - hs.ax) / hL) * p.dir, ((hs.bz - hs.az) / hL) * p.dir); }
      }
      // a car rolled onto them: hop out of the way
      if (cat.blockedAt && cat.blockedAt(p.x, p.z)) {
        stuck(p, dt, 'car');
        const ax = p.x - (cat.carX ?? p.x);
        const az = p.z - (cat.carZ ?? p.z);
        const L = Math.hypot(ax, az) || 1;
        p.x += (ax / L) * 9 * dt;
        p.z += (az / L) * 9 * dt;
        p.dodged = true;
        if (p.cooldown <= 0 || !p.saidDodge) {
          p.saidDodge = true;
          bubbles.show(p, ['哇！', '嚇死我了！', '人行道欸！'][Math.floor(rand() * 3)], p.height + 0.6, 1.8);
        }
      } else if (p.dodged) {
        // back onto the pavement line
        p.dodged = false;
      }
      // standing still while blocked: no walking on the spot (James 2026-12-05)
      const stepping = p.state === 'walk' && !p.wait;
      p.phase += dt * (stepping ? p.speed * 3.2 : 0);
      const swing = stepping ? Math.sin(p.phase) * 0.5 : 0;
      p.legs[0].rotation.x = swing;
      p.legs[1].rotation.x = -swing;
      // round a corner the pavement line jumps a few metres: glide over it instead of popping
      if (p.slide) {
        const k = Math.max(0, 1 - dt * 2.5);
        p.slide.x *= k;
        p.slide.z *= k;
        if (Math.abs(p.slide.x) + Math.abs(p.slide.z) < 0.02) p.slide = null;
      }
      p.group.position.set(p.x + (p.slide?.x || 0), Math.abs(Math.sin(p.phase)) * 0.06, p.z + (p.slide?.z || 0));
      p.group.rotation.y = p.heading;
    }
  }

  // turn round. A wall/street end counts as a bounce; three within 40 s means the walker is stuck in
  // a dead-end pocket (James 2026-12-14「行人偶爾會卡在死胡同內堆成一團」): from then on they stop
  // giving way to people (no knots) and slip away once the cat isn't close (update above)
  function turnBack(p, corner = false) {
    p.dir = -p.dir;
    if (corner) return;
    const now = clockT;
    p.hits = (p.hits || []).filter((t) => now - t < 40);
    p.hits.push(now);
    if (p.hits.length >= 3 && !p.leaving) { p.leaving = 0.001; p.noYield = true; }
  }
  const recentBounces = (p) => (p.hits || []).filter((t) => clockT - t < 40).length;
  // round the corner onto the crossing street's pavement on this side, walking away from the street
  // they were on. False if there's no pavement there to stand on.
  function corner(p, cs) {
    if (!cs || cs.road === p.seg.road || !(KIND_W[cs.road.kind] ?? 0.8)) return false;
    const L2 = Math.hypot(cs.bx - cs.ax, cs.bz - cs.az);
    if (L2 < 2) return false;
    const ux = (cs.bx - cs.ax) / L2;
    const uz = (cs.bz - cs.az) / L2;
    const wx = p.x - cs.ax;
    const wz = p.z - cs.az;
    const side = wx * -uz + wz * ux >= 0 ? 1 : -1;
    // away from the old street: along its normal towards the walker
    const o = p.seg;
    const oL = Math.hypot(o.bx - o.ax, o.bz - o.az) || 1;
    const onx = (-(o.bz - o.az) / oL) * p.side;
    const onz = ((o.bx - o.ax) / oL) * p.side;
    const dir = ux * onx + uz * onz >= 0 ? 1 : -1;
    const off = cs.half + SIDEWALK * 0.5;
    let t = wx * ux + wz * uz;
    for (let k = 0; k < 4; k++, t += 1.5 * dir) {
      if (t < 0 || t > L2) return false;
      const x = cs.ax + ux * t - uz * off * side;
      const z = cs.az + uz * t + ux * off * side;
      if (Math.hypot(x - p.x, z - p.z) > 9) return false;
      if (city.roadAt(x, z, 0.5) || solidAt(x, z) || (city.inWater(x, z) && !cs.road.bridge)) continue;
      if (runFrom(cs, side, t, dir, 30) < 20) return false; // round the corner into a short pocket: no
      p.slide = { x: p.x - x + (p.slide?.x || 0), z: p.z - z + (p.slide?.z || 0) };
      p.seg = cs;
      p.side = side;
      p.t = t;
      p.dir = dir;
      p.lane = 0;
      p.laneT = 0;
      p.x = x;
      p.z = z;
      return true;
    }
    return false;
  }

  // 擋路 (James 2026-12-05): someone held up by a car, the cat or another walker doesn't keep
  // walking on the spot. They stand still (p.wait), and after 5–10 seconds of it they mutter
  // something and go round: the other side of the pavement, back the way they came, and for a few
  // seconds they don't stop for people again so they don't get caught straight away.
  const GRUMBLE = {
    car: ['車子停人行道上喔……', '這台車是要停多久啦。', '（碎碎念）擋成這樣，繞路好了。', '唉，走另一邊。'],
    cat: ['好啦好啦，我繞過去。', '貓咪你很會擋路欸。', '（碎碎念）不走就算了……'],
    person: ['走那麼慢……我繞過去好了。', '（碎碎念）借過也不讓。', '算了，走別條。'],
  };
  function stuck(p, dt, why) {
    if (!p.wait) p.patience = 5 + rand() * 5;
    p.wait = (p.wait || 0) + dt;
    p.stuckT = (p.stuckT || 0) + dt;
    if (p.stuckT < (p.patience || 7)) return;
    const lines = GRUMBLE[why] || GRUMBLE.car;
    bubbles.show(p, lines[Math.floor(rand() * lines.length)], p.height + 0.6, 2.8);
    p.dir = -p.dir;
    p.laneT = (p.lane || 0) > 0 ? -0.9 : 0.9;
    p.ignoreT = 4;
    p.yieldT = 0;
    p.wait = 0;
    p.stuckT = 0;
  }

  // is there anything solid (a building, a booth, a parked thing) at this spot?
  const tmpS = [];
  function solidAt(x, z) {
    for (const s of city.solids.query(x - 0.5, z - 0.5, x + 0.5, z + 0.5, tmpS)) {
      if (!s.enabled || s.max.y < 0.6 || s.min.y > 2 || s.ped) continue;
      if (s.poly) { let inside = false; const poly = s.poly; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i]; const [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside; } if (inside) return true; } else if (x > s.min.x - 0.4 && x < s.max.x + 0.4 && z > s.min.z - 0.4 && z < s.max.z + 0.4) return true;
    }
    return false;
  }
  function findSeg(road, i) {
    const [ax, az] = road.pts[i];
    const [bx, bz] = road.pts[i + 1];
    return { ax, az, bx, bz, half: road.half, road, i };
  }

  // someone crossing the street in front of the cat's car (not at a crossing, of course)
  function spawnCrossing(x, z, ux, uz, width) {
    const p = makePerson(rand, false);
    group.add(p.group);
    const person = {
      ...p, police: false, crossing: { x0: x - ux * width, z0: z - uz * width, ux, uz, len: width * 2, t: 0 },
      x: x - ux * width, z: z - uz * width, speed: 1.1, phase: 0, state: 'cross', timer: 0, cooldown: 99, heading: Math.atan2(ux, uz), seg: null,
    };
    people.push(person);
    bubbles.show(person, ['慢慢走……', '（看手機中）', '車子會停吧？'][Math.floor(rand() * 3)], p.height + 0.6, 3);
    return person;
  }

  return { update, people, hooks, spawnCrossing, get density() { return dens.info; }, debug: { solidAt, runFrom } };
}

// Little speech bubbles over NPC heads (DOM, positioned every frame)
export function createBubbles(container, camera, app) {
  const live = new Map();
  const v = new THREE.Vector3();
  function show(owner, text, height, seconds) {
    let b = live.get(owner);
    if (!b) {
      const el = document.createElement('div');
      el.className = 'npc-bubble';
      container.appendChild(el);
      b = { el, owner };
      live.set(owner, b);
    }
    b.el.textContent = text;
    b.height = height;
    b.t = seconds;
    b.el.classList.add('show');
  }
  function drop(owner) {
    const b = live.get(owner);
    if (b) { b.el.remove(); live.delete(owner); }
  }
  function update(dt) {
    for (const b of live.values()) {
      b.t -= dt;
      if (b.t <= 0) { drop(b.owner); continue; }
      v.set(b.owner.x, b.height, b.owner.z).project(camera);
      const behind = v.z > 1;
      b.el.style.display = behind ? 'none' : '';
      b.el.style.transform = `translate(-50%, -100%) translate(${((v.x * 0.5 + 0.5) * app.clientWidth) / ui()}px, ${((-v.y * 0.5 + 0.5) * app.clientHeight + app.offsetTop) / ui()}px)`;
    }
  }
  return { show, drop, update };
}
