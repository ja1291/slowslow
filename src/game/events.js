import * as THREE from 'three';
import { makeVehicle } from './traffic.js';
import { mulberry } from './city.js';

// Little things that happen on the road while the cat drives (so the daily commute isn't the
// same every time): a scooter squeezing through, a delivery rider in a hurry, a jam, someone
// crossing in the middle of the street, a shower of rain. Every 40–80 s of driving, one of them.

const vmat = new THREE.MeshLambertMaterial({ vertexColors: true });

export function createEvents(scene, { car, traffic, people, city, thoughts, bubbles, sky }) {
  const rand = mulberry(Date.now() % 100000);
  let next = 25 + rand() * 20;
  const scripted = [];
  const pick = (a) => a[Math.floor(rand() * a.length)];

  // ---- rain ----
  const DROPS = 1400;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(DROPS * 6);
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#6f8496', transparent: true, opacity: 0.7 }));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  const drops = Array.from({ length: DROPS }, () => [rand() * 160 - 80, rand() * 60, rand() * 160 - 80]);
  let raining = 0;
  let wet = 0;
  const dry = { bg: new THREE.Color('#cfe3ec') };
  const grey = new THREE.Color('#aab5bc');

  function startRain(seconds) {
    raining = seconds;
    rain.visible = true;
  }

  // ---- scripted scooters that weave past the car ----
  function weave(kind) {
    const p = car.object.position;
    const h = car.heading;
    const fx = Math.sin(h);
    const fz = Math.cos(h);
    const rx = Math.cos(h);
    const rz = -Math.sin(h);
    const m = makeVehicle('scooter', rand);
    const mesh = new THREE.Mesh(m.geo, vmat);
    mesh.castShadow = true;
    if (kind === 'delivery') {
      // a big square delivery box on the back
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), new THREE.MeshLambertMaterial({ color: pick(['#e85a4f', '#f2c230', '#3fb07a']) }));
      box.position.set(0, 3.2, -1.4);
      mesh.add(box);
    }
    scene.add(mesh);
    const side = rand() < 0.5 ? 1 : -1;
    const s = {
      mesh, kind, t: 0, s: -18, lat: side * 4.2, side, base: Math.max(12, Math.abs(car.speed)) + (kind === 'delivery' ? 14 : 9),
      x: p.x - fx * 18 + rx * side * 4.2, z: p.z - fz * 18 + rz * side * 4.2, height: 4.6,
    };
    scripted.push(s);
    return s;
  }

  function trigger(force) {
    const options = ['cutin', 'delivery', 'jam', 'crossing', 'rain'];
    const kind = force || pick(raining > 0 ? options.filter((o) => o !== 'rain') : options);
    const p = car.object.position;
    const h = car.heading;
    if (kind === 'cutin') {
      const s = weave('cutin');
      setTimeout(() => bubbles.show(s, pick(['借過借過！', '（鑽車縫中）', '讓一下讓一下！']), 4.8, 2), 600);
      setTimeout(() => thoughts.say(pick(['嚇死，機車又鑽車縫……', '你很趕喔？', '我差點踩煞車踩到肉球抽筋。'])), 2200);
    } else if (kind === 'delivery') {
      const s = weave('delivery');
      setTimeout(() => bubbles.show(s, pick(['外送要遲到了啦！', '餐要涼了！', '五星評價拜託！']), 5, 2.2), 500);
      setTimeout(() => thoughts.say(pick(['那個箱子裡會不會有罐罐？', '外送大哥辛苦了。'])), 2600);
    } else if (kind === 'jam') {
      const n = traffic.spawnJam(p.x, p.z, h, 6 + Math.floor(rand() * 4));
      if (!n) return false;
      thoughts.say(pick(['前面好像塞車了。', '塞車……早知道走堤外。', '又塞了，我來數車子好了。']));
    } else if (kind === 'crossing') {
      if (Math.abs(car.speed) < 6) return false;
      // a little ahead, across the street the car is on
      const fx = Math.sin(h);
      const fz = Math.cos(h);
      const ax = p.x + fx * 55;
      const az = p.z + fz * 55;
      const sg = city.roadAt(ax, az, 0);
      if (!sg) return false;
      people.spawnCrossing(ax, az, Math.cos(h), -Math.sin(h), sg.half + 2);
      setTimeout(() => thoughts.say(pick(['有人從車子中間走出來！', '阿嬤慢慢走，我等妳。', '這裡又不是斑馬線……'])), 400);
    } else if (kind === 'rain') {
      startRain(50 + rand() * 40);
      thoughts.say(pick(['下雨了。我沒有雨刷，但我有玻璃車頂。', '下雨了，路很滑，開慢一點。', '雨滴打在車頂好好聽。']));
    }
    return true;
  }

  function update(dt, { driving, focus, camera }) {
    // ---- schedule ----
    if (driving) {
      next -= dt;
      if (next <= 0) next = trigger() ? 40 + rand() * 40 : 6;
    }

    // ---- weaving scooters ----
    for (let i = scripted.length - 1; i >= 0; i--) {
      const s = scripted[i];
      s.t += dt;
      const p = car.object.position;
      const h = car.heading;
      const fx = Math.sin(h);
      const fz = Math.cos(h);
      const rx = Math.cos(h);
      const rz = -Math.sin(h);
      // relative to the car: come up from behind on one side, cut across in front, then pull away
      s.s += (s.base - Math.abs(car.speed)) * dt + 2 * dt;
      if (s.kind === 'cutin' && s.s > 4) s.lat += (-s.side * 1.5 - s.lat) * (1 - Math.exp(-dt * 2.2));
      s.x = p.x + fx * s.s + rx * s.lat;
      s.z = p.z + fz * s.s + rz * s.lat;
      s.mesh.position.set(s.x, 0, s.z);
      s.mesh.rotation.y = h + (s.kind === 'cutin' && s.s > 4 && s.s < 16 ? -s.side * 0.25 : 0);
      if (s.t > 7 || s.s > 70) {
        scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        bubbles.drop(s);
        scripted.splice(i, 1);
      }
    }

    // ---- rain ----
    if (raining > 0) raining -= dt;
    wet += ((raining > 0 ? 1 : 0) - wet) * (1 - Math.exp(-dt * 0.8));
    rain.visible = wet > 0.02;
    if (rain.visible) {
      const c = camera.position;
      const cx = focus.x;
      const cz = focus.z;
      for (let i = 0; i < DROPS; i++) {
        const d = drops[i];
        d[1] -= dt * 70;
        if (d[1] < 0) { d[1] += 60; d[0] = rand() * 160 - 80; d[2] = rand() * 160 - 80; }
        const x = cx + d[0];
        const z = cz + d[2];
        rainPos.set([x, d[1], z, x + 0.4, d[1] + 3.6, z], i * 6);
      }
      rainGeo.attributes.position.needsUpdate = true;
      rain.material.opacity = 0.7 * wet;
      void c;
    }
    sky.background.copy(dry.bg).lerp(grey, wet * 0.8);
    sky.fog.color.copy(sky.background);
  }

  return { update, isRaining: () => raining > 0, trigger };
}
