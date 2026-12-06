import * as THREE from 'three';
import { toon } from '../parts.js';

// 午睡圖鑑 (James 2026-12-06 picked「A 街貓午睡＋陪睡快轉」for the empty 12:00–18:00 stretch).
// Between 12:00 and 15:00 a street friend can be asked to nap together: it curls up on its own
// favourite spot (a cardboard box, a scooter seat, an air-conditioner …), 小咪 lies down beside it
// and time runs fast to the hour she picked. Each animal has one favourite spot, so filling this
// page means napping with many different friends. The models are small props placed under the
// animal only while they sleep.

export const NAP_SPOTS = [
  { id: 'box', name: '紙箱', cat: true, desc: '剛好塞得下一隻貓的紙箱，邊邊被咬得爛爛的。', line: '紙箱裡暖暖的，有一點舊報紙的味道。' },
  { id: 'scooter', name: '機車座墊', cat: true, desc: '曬過太陽的機車座墊，溫度剛剛好。', line: '座墊被太陽曬得暖烘烘的，像一塊熱毛巾。' },
  { id: 'planter', name: '花台邊', cat: true, desc: '騎樓前的花台，九重葛垂下來剛好遮住陽光。', line: '花瓣一直掉在我們頭上，香香的。' },
  { id: 'ac', name: '冷氣室外機上', cat: true, desc: '老公寓的冷氣室外機，嗡嗡嗡的很好睡。', line: '室外機嗡嗡嗡地震，像有人在幫我們按摩。' },
  { id: 'sun', name: '一小塊陽光', cat: true, desc: '地墊上剛好一隻貓大小的陽光，會慢慢移動。', line: '陽光慢慢移走了，我們就跟著它挪一下。' },
  { id: 'basket', name: '洗衣籃', cat: true, desc: '自助洗衣店門口的空洗衣籃，有柔軟精的味道。', line: '洗衣籃有柔軟精的味道，睡起來毛都香香的。' },
  { id: 'bench', name: '長椅上', cat: true, desc: '公園的木頭長椅，阿伯走了之後就是牠的。', line: '長椅上的樹影晃來晃去，好像在搖籃裡。' },
  { id: 'tiles', name: '騎樓的涼磁磚', dog: true, desc: '騎樓下冰冰涼涼的磁磚，夏天的狗都知道。', line: '磁磚涼涼的，肚子貼上去好舒服。' },
  { id: 'tire', name: '舊輪胎', dog: true, desc: '修車行門口的舊輪胎，剛好圍成一個窩。', line: '輪胎圍成一個圓圓的窩，有一點橡膠的味道。' },
  { id: 'leaves', name: '樹下的落葉堆', dog: true, desc: '大樹下掃成一堆的落葉，躺下去沙沙響。', line: '落葉沙沙響，風一吹就有葉子蓋在身上。' },
  { id: 'steps', name: '廟口的石階', dog: true, desc: '廟口被曬暖的石階，香的味道飄過來。', line: '石階暖暖的，廟裡的香味飄過來，好想睡。' },
];
const CAT_SPOTS = NAP_SPOTS.filter((s) => s.cat);
const DOG_SPOTS = NAP_SPOTS.filter((s) => s.dog);

// each street friend's favourite spot: spread evenly over the kinds, by its place in the list,
// so every kind has animals that like it
export function napSpotOf(def, list) {
  const own = list.filter((d) => !!d.dog === !!def.dog);
  const i = Math.max(0, own.findIndex((d) => d.id === def.id));
  const kinds = def.dog ? DOG_SPOTS : CAT_SPOTS;
  return kinds[i % kinds.length];
}

// what 小咪 dreams about (one at random on waking)
export const DREAMS = [
  '夢到一整片會飛的小魚乾，怎麼抓都抓不完。',
  '夢到拉拉煮了一大鍋魚湯，高市長在旁邊偷喝。',
  '夢到自己變成很大很大的貓，可以趴在大遠百屋頂上。',
  '夢到學生們都變成小貓，上課一直在打呵欠。',
  '夢到在雲上面散步，雲是棉花糖做的。',
  '夢到捷運列車裡坐滿了街貓，大家都要去河邊。',
  '夢到一個紙箱，紙箱裡面還有一個紙箱。',
  '夢到釣到一條會說話的魚，牠說「再睡一下」。',
  '什麼都沒夢到，睡得好熟。',
  '夢到小時候第一次見到拉拉的那天。',
  '夢到逗貓棒變成一棵樹，上面長滿羽毛。',
  '夢到下雨了，可是雨滴都是罐罐。',
];

// the props (about the size of the street animal lying on it; y = where it lies)
export function napProp(id) {
  const g = new THREE.Group();
  const add = (geo, color, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, typeof color === 'string' ? toon(color) : color); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  let top = 0.1;
  if (id === 'box') {
    add(new THREE.BoxGeometry(1.6, 0.7, 1.9), '#c89a64', 0, 0.35, 0);
    add(new THREE.BoxGeometry(1.4, 0.05, 1.7), '#9a7048', 0, 0.71, 0);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.5, 1.9), '#b88a5c', 0.8 * s + 0.2 * s, 0.85, 0).rotation.z = -0.7 * s;
    top = 0.4;
  } else if (id === 'scooter') {
    add(new THREE.BoxGeometry(1.1, 0.9, 2.6), '#d9d4cc', 0, 0.45, 0);
    add(new THREE.BoxGeometry(1.15, 0.22, 1.9), '#3a3636', 0, 1.0, -0.1);
    for (const z of [-1.1, 1.1]) add(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14), '#2b2829', 0, 0.38, z).rotation.z = Math.PI / 2;
    top = 1.1;
  } else if (id === 'planter') {
    add(new THREE.BoxGeometry(3.4, 0.6, 1.3), '#b9a08a', 0, 0.3, -0.9);
    for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.3, 8, 6), i % 2 ? '#e86aa0' : '#5e9a4a', -1.4 + i * 0.56, 0.75, -0.9);
    add(new THREE.BoxGeometry(1.6, 0.04, 1.6), '#d8cfc4', 0, 0.02, 0.4);
    top = 0.05;
  } else if (id === 'ac') {
    add(new THREE.BoxGeometry(2.0, 1.1, 1.3), '#e6e4df', 0, 0.55, 0);
    const fan = add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 18), '#8f8f8f', 0.35, 0.55, 0.66);
    fan.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.1, 0.1, 0.1), '#666', 0.35, 0.55, 0.7);
    top = 1.1;
  } else if (id === 'sun') {
    add(new THREE.BoxGeometry(1.8, 0.04, 1.3), '#a8c7c0', 0, 0.02, 0);
    const s = add(new THREE.CircleGeometry(0.95, 24), new THREE.MeshBasicMaterial({ color: '#fff1a8', transparent: true, opacity: 0.55, depthWrite: false }), 0, 0.05, 0);
    s.rotation.x = -Math.PI / 2;
    s.scale.set(1.1, 1.3, 1);
    s.castShadow = false;
    top = 0.05;
  } else if (id === 'basket') {
    add(new THREE.CylinderGeometry(1.0, 0.85, 0.6, 18, 1, true), new THREE.MeshToonMaterial({ color: '#8ec5e0', side: THREE.DoubleSide }), 0, 0.3, 0);
    add(new THREE.CylinderGeometry(0.86, 0.86, 0.04, 18), '#7ab3d0', 0, 0.02, 0);
    add(new THREE.TorusGeometry(0.98, 0.05, 6, 20), '#6aa3c2', 0, 0.6, 0).rotation.x = Math.PI / 2;
    top = 0.12;
  } else if (id === 'bench') {
    add(new THREE.BoxGeometry(3.0, 0.14, 1.1), '#a8744a', 0, 0.95, 0);
    add(new THREE.BoxGeometry(3.0, 0.6, 0.1), '#a8744a', 0, 1.35, -0.55);
    for (const x of [-1.3, 1.3]) add(new THREE.BoxGeometry(0.12, 0.9, 1.0), '#4a4a4a', x, 0.45, 0);
    top = 1.02;
  } else if (id === 'tiles') {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) add(new THREE.BoxGeometry(0.98, 0.03, 0.98), (i + j) % 2 ? '#d9e2e4' : '#b8c8cc', (i - 1) * 1.0, 0.015, (j - 1) * 1.0);
    top = 0.03;
  } else if (id === 'tire') {
    const t = add(new THREE.TorusGeometry(1.1, 0.38, 10, 22), '#2f2c2c', 0, 0.38, 0);
    t.rotation.x = Math.PI / 2;
    top = 0.15;
  } else if (id === 'leaves') {
    const cols = ['#c8843a', '#d9a440', '#a8602a', '#8a9a3a'];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 0.25 + (i % 7) * 0.2;
      const l = add(new THREE.SphereGeometry(0.28, 6, 4), cols[i % 4], Math.cos(a) * r, 0.06 + (i % 3) * 0.04, Math.sin(a) * r * 1.2);
      l.scale.set(1, 0.18, 0.7);
      l.rotation.y = a;
    }
    top = 0.15;
  } else if (id === 'steps') {
    add(new THREE.BoxGeometry(3.2, 0.35, 1.2), '#a8a29a', 0, 0.175, 0.6);
    add(new THREE.BoxGeometry(3.2, 0.7, 1.2), '#9a948c', 0, 0.35, -0.6);
    add(new THREE.BoxGeometry(0.5, 1.4, 0.5), '#c8402a', -1.9, 0.7, -0.9);
    top = 0.35;
  }
  return { group: g, top };
}
