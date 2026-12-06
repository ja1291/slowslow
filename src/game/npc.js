import { ui } from './uiscale.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry } from './city.js';

// People on the pavements. They are generated around the cat, walk along the street, and react
// when they notice the cat (on foot or, more surprisingly, driving). Reactions only: a short line
// over their head, stopping to look, a phone photo. No conversations.

const COUNT = 21; // James 2026-12-03: 30 felt crowded, 3 成 fewer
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

export function createPeople(scene, city, bubbles, { rand = mulberry(99) } = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const people = [];
  const hooks = { say: null, photo: null };

  function spawn(px, pz, policeChance) {
    const segs = city.segGrid.query(px - SPAWN_MAX, pz - SPAWN_MAX, px + SPAWN_MAX, pz + SPAWN_MAX);
    for (let tries = 0; tries < 10 && segs.length; tries++) {
      const sg = segs[Math.floor(rand() * segs.length)];
      if (sg.road.bridge && rand() < 0.7) continue;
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

  function update(dt, cat) {
    const px = cat.x;
    const pz = cat.z;
    for (let i = people.length - 1; i >= 0; i--) if (people[i].done || Math.hypot(people[i].x - px, people[i].z - pz) > DESPAWN) despawn(i);
    let guard = 0;
    while (people.filter((q) => !q.crossing).length < COUNT && guard++ < 3) spawn(px, pz, 0.08);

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
          const r = sg.road;
          const ni = sg.i + (p.t > L ? 1 : -1);
          const next = ni >= 0 && ni < r.pts.length - 1 ? findSeg(r, ni) : null;
          if (next) {
            p.seg = next;
            p.t = p.t > L ? 0 : Math.hypot(next.bx - next.ax, next.bz - next.az);
          } else {
            p.dir = -p.dir;
            p.t = Math.max(0, Math.min(L, p.t));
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
        for (const q of p.ignoreT > 0 ? [] : people) {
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
          p.dir = -p.dir;
          p.t -= p.speed * dt * p.dir * -1;
        } else if (city.roadAt(nx2, nz2, 0.5)) {
          // the pavement ends at a crossing street: turn back
          p.dir = -p.dir;
          p.t -= p.speed * dt * p.dir * -1;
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
        p.heading = Math.atan2(ux * p.dir, uz * p.dir);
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
      p.group.position.set(p.x, Math.abs(Math.sin(p.phase)) * 0.06, p.z);
      p.group.rotation.y = p.heading;
    }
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

  return { update, people, hooks, spawnCrossing };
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
