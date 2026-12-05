import * as THREE from 'three';
import { toon, withOutline } from '../parts.js';
import { CLASS } from './classroom.js';

// 健諮中心辦公室 in 愛徒樓 (James 2026-12-04): where 林慢慢 works, with six colleagues, drawn as
// Animal Crossing-style villagers (big head, small body, on two legs): a pure white 柴犬, an
// ordinary red 柴犬, and four pigs (two women, two men; their colours picked at random once and
// kept in the save). No romance or breeding of any kind: they're colleagues. Through office hours
// they go about a school counselling centre's paperwork at random: typing up case notes,
// forms through the approval chain, photocopying, phoning teachers and parents, filing, timetabling
// sessions on the whiteboard, getting tea, case meetings, checking in with each other.
// The cat can say hello to each of them. Its own desk is here too.

export const OFFICE = new THREE.Vector3(CLASS.x - 150, 0, 0);
const W = 44; // x
const D = 32; // z
const HOURS = [7 * 60 + 50, 18 * 60 + 15];

// ---- the colleagues ----
const PIG_COLOURS = [
  { name: '粉紅', fur: '#f2b5b1', snout: '#e99a97' },
  { name: '淺粉', fur: '#f8d4cf', snout: '#eeb6b0' },
  { name: '黑', fur: '#3d3839', snout: '#5a5455' },
  { name: '黑白花', fur: '#f4efe8', snout: '#e7d9cf', spots: '#2f2b2c' },
  { name: '紅褐', fur: '#a8593c', snout: '#c17558' },
  { name: '灰', fur: '#9a9592', snout: '#b3aeab' },
  { name: '奶茶', fur: '#e6cfb0', snout: '#d9b994' },
];
// the six are all 輔導老師, the same job as the cat (James 2026-12-04); the 主任 is an old pig.
// Names (James 2026-12-04): 鴻境 (white Shiba), 怡侃 (red Shiba), the pigs 討人厭的同事A–D, and the
// 主任 社交大王老豬任.
// with a desk of their own
export const STAFF = [
  { id: 'mianhua', name: '鴻境', role: '輔導老師', species: 'shiba', white: true, cloth: '#7d93b4', she: true },
  { id: 'achai', name: '怡侃', role: '輔導老師', species: 'shiba', white: false, cloth: '#5f8a6e', she: false },
  { id: 'duoduo', name: '討人厭的同事A', role: '輔導老師', species: 'pig', she: true, cloth: '#e3a7b7' },
  { id: 'yuyuan', name: '討人厭的同事B', role: '輔導老師', species: 'pig', she: true, cloth: '#b6a3d4' },
  { id: 'mantou', name: '討人厭的同事C', role: '輔導老師', species: 'pig', she: false, cloth: '#d6b25e' },
  { id: 'dabao', name: '討人厭的同事D', role: '輔導老師', species: 'pig', she: false, cloth: '#6f9fc0' },
  { id: 'zhuren', name: '社交大王老豬任', role: '健諮中心主任', species: 'pig', old: true, cloth: '#8a6a4a', look: { fur: '#d9b8b2', snout: '#c99c95' } },
];

// what they get up to: where, how, how long (s), and what they say about it
const TASKS = {
  notes: { at: 'desk', pose: 'type', dur: [16, 30], w: 4, lines: ['今天的晤談紀錄要打完……', '個案紀錄，寫到一半又忘了要寫什麼', '輔導系統又登出了！'] },
  email: { at: 'desk', pose: 'type', dur: [10, 20], w: 3, lines: ['信箱又一百多封未讀', '回導師的信中', '這封要副本給學務處嗎？'] },
  sign: { at: 'desk', pose: 'stamp', dur: [8, 14], w: 2, lines: ['公文要跑三個處室才回得來', '蓋章蓋章蓋章', '這份簽呈要主任核章'] },
  receipt: { at: 'desk', pose: 'stamp', dur: [10, 16], w: 1.5, lines: ['收據要黏在黏貼憑證上……', '核銷期限是這週五！', '餐費單據少一張'] },
  test: { at: 'desk', pose: 'type', dur: [12, 20], w: 1.5, lines: ['測驗卷計分中，先不要吵我', '這班的量表回收率好低', '高關懷名單要再確認一次'] },
  phoneT: { at: 'desk', pose: 'phone', dur: [8, 14], w: 2, lines: ['王老師您好，我健諮中心……', '想跟您了解一下這位同學最近的狀況', '好的，那我們約下週三'] },
  phoneP: { at: 'desk', pose: 'phone', dur: [8, 14], w: 1.2, lines: ['家長您好，打擾了……', '孩子最近在學校適應得不錯喔', '我們會持續關心的'] },
  copy: { at: 'copier', pose: 'copy', dur: [8, 14], w: 2, lines: ['影印機又卡紙了！', '宣導單印兩百份', '碳粉快沒了，誰去叫廠商？'] },
  files: { at: 'files', pose: 'file', dur: [8, 14], w: 2, lines: ['個案資料要上鎖歸檔', '去年的紀錄放哪一櫃？', '轉介單要影本一份'] },
  board: { at: 'board', pose: 'write', dur: [8, 12], w: 1.5, lines: ['下週的晤談時段排滿了', '心理衛生週的活動排一下', '誰可以代我週四的班？'] },
  tea: { at: 'tea', pose: 'drink', dur: [6, 10], w: 1.8, lines: ['先喝口水再戰', '有人要泡咖啡嗎？', '茶包剩最後一包……'] },
  meeting: { at: 'meeting', pose: 'sit', dur: [14, 24], w: 1.2, lines: ['個案研討的資料準備好了嗎？', '下個月的宣導活動要辦什麼？', '這學期的成果報告誰來寫？'] },
  visit: { at: 'visit', pose: 'talk', dur: [6, 10], w: 1.5, lines: ['這個個案你怎麼看？', '這份表單要怎麼填？', '借我一下釘書機'] },
  stretch: { at: 'desk', pose: 'stretch', dur: [3, 5], w: 0.8, lines: ['坐太久了，伸個懶腰', '眼睛好酸……'] },
};
// what the 主任 does: approves everyone's paperwork, takes calls, walks round to check in
const BOSS_TASKS = {
  approve: { at: 'desk', pose: 'stamp', dur: [14, 24], w: 4, lines: ['這份公文我看一下……', '核章，核章，再核章', '這個預算再寫清楚一點'] },
  read: { at: 'desk', pose: 'type', dur: [12, 20], w: 2, lines: ['下週要跟校長報告', '學務處又來一份調查表', '這學期的成果報告……'] },
  call: { at: 'desk', pose: 'phone', dur: [10, 16], w: 2, lines: ['校長好，關於那個個案……', '學務長，我們這邊會處理', '好好好，我請老師聯絡家長'] },
  rounds: { at: 'visit', pose: 'talk', dur: [8, 12], w: 2.5, lines: ['最近個案量還好嗎？', '辛苦了，有困難要說喔', '這個個案要不要提個案研討？'] },
  meeting: { at: 'meeting', pose: 'sit', dur: [16, 26], w: 1.2, lines: ['來，我們來討論一下', '這個月的轉介有點多'] },
  tea: { at: 'tea', pose: 'drink', dur: [8, 12], w: 1.5, lines: ['年紀大了，要多喝熱茶', '大家辛苦了，喝杯茶吧'] },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---- a villager: head, body, arms and legs that can be posed ----
function buildVillager(s, look) {
  const M = (c) => toon(c);
  const g = new THREE.Group();
  const model = new THREE.Group();
  g.add(model);
  const mesh = (geo, color, x, y, z, parent = model, outline = 0.025) => {
    const m = new THREE.Mesh(geo, typeof color === 'string' ? M(color) : color);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    if (outline) withOutline(m, outline);
    return m;
  };
  const fur = look.fur;
  const LEG = 0.75;
  // legs (pivot at the hip)
  const legs = [-0.28, 0.28].map((x) => {
    const leg = new THREE.Group();
    leg.position.set(x, LEG, 0);
    model.add(leg);
    mesh(new THREE.CylinderGeometry(0.2, 0.18, LEG, 10), '#4a4d57', 0, -LEG / 2, 0, leg);
    mesh(new THREE.SphereGeometry(0.24, 10, 8), s.species === 'pig' ? '#5a3f37' : fur, 0, -LEG + 0.08, 0.08, leg, 0.02);
    return leg;
  });
  // body: a shirt, a lanyard with the staff card
  const body = new THREE.Group();
  body.position.y = LEG;
  model.add(body);
  const torso = mesh(new THREE.CylinderGeometry(0.5, 0.62, 1.05, 14), s.cloth, 0, 0.52, 0, body);
  torso.scale.z = 0.8;
  mesh(new THREE.BoxGeometry(0.34, 0.44, 0.05), '#f6f6f2', 0, 0.42, 0.5, body, 0);
  mesh(new THREE.BoxGeometry(0.3, 0.1, 0.06), s.species === 'pig' ? '#5c8fbf' : '#c0504d', 0, 0.58, 0.51, body, 0);
  if (s.species === 'pig' && !s.she && !s.old) mesh(new THREE.BoxGeometry(0.16, 0.5, 0.05), '#33445c', 0.0, 0.72, 0.47, body, 0); // a tie
  // arms (pivot at the shoulder); a hand at the end holds props
  const arms = [-1, 1].map((side) => {
    const a = new THREE.Group();
    a.position.set(side * 0.6, 0.92, 0);
    body.add(a);
    mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.75, 8), s.cloth, 0, -0.36, 0, a);
    const hand = mesh(new THREE.SphereGeometry(0.17, 10, 8), s.species === 'pig' ? look.snout : fur, 0, -0.78, 0, a, 0.02);
    return { a, hand };
  });
  // props in the right hand
  const props = {
    paper: mesh(new THREE.BoxGeometry(0.55, 0.06, 0.75), '#fbfbf7', 0, -0.9, 0.15, arms[1].a, 0),
    mug: mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.3, 10), '#e7e2d6', 0.05, -0.95, 0.12, arms[1].a, 0.015),
    phone: mesh(new THREE.BoxGeometry(0.14, 0.5, 0.12), '#2f3036', 0, -0.95, 0.1, arms[1].a, 0),
    pen: mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6), '#2f6db5', 0, -1.0, 0.1, arms[1].a, 0),
  };
  for (const p of Object.values(props)) p.visible = false;
  // head
  const head = new THREE.Group();
  head.position.y = 1.15;
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.95, 20, 16), fur, 0, 0.75, 0, head, 0.035);
  const eye = (x) => mesh(new THREE.SphereGeometry(0.09, 8, 6), '#1d1b1b', x, 0.85, 0.86, head, 0);
  const eyes = [eye(-0.32), eye(0.32)];
  if (s.species === 'shiba') {
    skull.scale.set(1.05, 0.92, 0.95);
    const light = s.white ? '#ffffff' : '#fbf5ea';
    // muzzle, nose, the white cheeks and eyebrow dots of a 柴犬 (a white one is white all over)
    const muzzle = mesh(new THREE.SphereGeometry(0.42, 14, 10), light, 0, 0.5, 0.72, head, 0.02);
    muzzle.scale.set(1.15, 0.75, 0.9);
    mesh(new THREE.SphereGeometry(0.12, 8, 6), '#1d1b1b', 0, 0.62, 1.08, head, 0);
    if (!s.white) {
      for (const x of [-0.5, 0.5]) { const c = mesh(new THREE.SphereGeometry(0.3, 10, 8), light, x, 0.42, 0.62, head, 0); c.scale.set(1, 0.8, 0.6); }
      for (const x of [-0.3, 0.3]) mesh(new THREE.SphereGeometry(0.07, 8, 6), light, x, 1.05, 0.83, head, 0);
    }
    for (const x of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.3, 0.62, 4), fur, x * 0.55, 1.55, -0.05, head, 0.025);
      ear.rotation.z = -x * 0.32;
      ear.rotation.y = Math.PI / 4;
      const inner = mesh(new THREE.ConeGeometry(0.16, 0.38, 4), s.white ? '#f3d9d3' : '#f6e7d6', x * 0.53, 1.5, 0.06, head, 0);
      inner.rotation.z = -x * 0.32;
      inner.rotation.y = Math.PI / 4;
    }
    // the curled tail
    const tail = mesh(new THREE.TorusGeometry(0.26, 0.11, 8, 14, Math.PI * 1.6), s.white ? '#ffffff' : fur, 0, 0.45, -0.52, body, 0.02);
    tail.rotation.set(0.3, Math.PI / 2, 0);
  } else {
    // pig: a snout disc with nostrils, ears flopping forward, a curly tail
    const snout = mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.26, 16), look.snout, 0, 0.5, 0.95, head, 0.02);
    snout.rotation.x = Math.PI / 2;
    for (const x of [-0.12, 0.12]) { const n = mesh(new THREE.SphereGeometry(0.07, 8, 6), '#5a3a36', x, 0.5, 1.08, head, 0); n.scale.set(0.7, 1.2, 0.4); }
    for (const x of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.32, 0.55, 3), fur, x * 0.6, 1.5, 0.15, head, 0.025);
      ear.rotation.set(0.75, 0, -x * 0.5);
    }
    if (look.spots) for (const [x, y, z, r] of [[0.5, 1.2, 0.55, 0.28], [-0.62, 0.55, 0.55, 0.22], [0.2, 0.3, -0.5, 0.3]]) mesh(new THREE.SphereGeometry(r, 10, 8), look.spots, x, y, z, head, 0).scale.set(1, 1, 0.45);
    const tail = mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 12, Math.PI * 1.8), fur, 0, 0.4, -0.52, body, 0.015);
    tail.rotation.set(0.2, Math.PI / 2, 0);
    if (s.old) {
      // the 主任: round glasses, bushy white eyebrows, a white tuft on top
      for (const x of [-0.32, 0.32]) {
        const ring = mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16), '#3a3a3a', x, 0.86, 0.9, head, 0);
        void ring;
        const brow = mesh(new THREE.SphereGeometry(0.13, 8, 6), '#f4f2ee', x, 1.14, 0.82, head, 0);
        brow.scale.set(1.5, 0.6, 0.6);
      }
      mesh(new THREE.BoxGeometry(0.24, 0.035, 0.035), '#3a3a3a', 0, 0.88, 0.95, head, 0);
      for (const [x, z] of [[0, 0.2], [-0.2, 0.05], [0.2, 0.05], [0, -0.1]]) mesh(new THREE.SphereGeometry(0.18, 8, 6), '#f4f2ee', x, 1.62, z, head, 0);
      for (const y of [0.25, 0.5, 0.75]) mesh(new THREE.SphereGeometry(0.045, 6, 4), '#e8d9b0', 0.12, y, 0.48, body, 0);
      body.rotation.x = 0.1; // a bit of a stoop
    } else if (s.she) {
      // a little flower clip by her ear
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; mesh(new THREE.SphereGeometry(0.1, 8, 6), '#f7f0b0', 0.62 + Math.cos(a) * 0.12, 1.25 + Math.sin(a) * 0.12, 0.62, head, 0); }
      mesh(new THREE.SphereGeometry(0.08, 8, 6), '#e58f6a', 0.62, 1.25, 0.66, head, 0);
    }
  }
  // cheeks
  for (const x of [-0.55, 0.55]) { const c = mesh(new THREE.SphereGeometry(0.13, 8, 6), '#f29a9a', x, 0.62, 0.76, head, 0); c.scale.set(1, 0.6, 0.3); }
  return { group: g, model, body, head, legs, arms, props, eyes };
}

// a colleague's figure for outside the office (便當攤 customers, James 2026-12-05): the same look
// as at their desk (the pigs' colours come from the save once the office has handed them out)
export function staffFigure(id, save) {
  const st = STAFF.find((x) => x.id === id);
  if (!st) return null;
  const pig = PIG_COLOURS.find((c) => c.name === save?.data?.office?.pigs?.find((p) => p.id === id)?.colour) || PIG_COLOURS[STAFF.indexOf(st) % PIG_COLOURS.length];
  const look = st.look || (st.species === 'pig' ? pig : { fur: st.white ? '#f7f4ee' : '#d9863f' });
  return buildVillager(st, look);
}

export function createOffice(scene, { save, bubbles, game, player, clock, needs, career = null, onPromote = null }) {
  const root = new THREE.Group();
  scene.add(root);
  const X = OFFICE.x;
  const Z = OFFICE.z;
  const colliders = [];
  const blocked = []; // office-local rects colleagues walk round
  const box = (w, h, d, x, y, z, color, solid = true, walkBlock = solid) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? toon(color) : color);
    m.position.set(X + x, y + h / 2, Z + z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    if (solid) colliders.push({ min: new THREE.Vector3(X + x - w / 2, y, Z + z - d / 2), max: new THREE.Vector3(X + x + w / 2, y + h, Z + z + d / 2), enabled: true, mesh: m });
    if (walkBlock) blocked.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
    return m;
  };
  const sign = (text, bg, w, h, x, y, z, ry = 0, fg = '#ffffff') => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.round((512 * h) / w);
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = fg;
    g.font = `bold ${Math.round(c.height * 0.5)}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, c.height / 2 + 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(X + x, y, Z + z);
    m.rotation.y = ry;
    root.add(m);
    return m;
  };

  // ---- the room ----
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a7aeb3' }));
  floor.position.set(X, 0.001, Z);
  floor.receiveShadow = true;
  root.add(floor);
  for (let i = -W / 2 + 4; i < W / 2; i += 4) for (const [w, d, x, z] of [[0.05, D, i, 0]]) {
    const seam = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#99a0a5' }));
    seam.position.set(X + x, 0.004, Z + z);
    root.add(seam);
  }
  const wallMat = new THREE.MeshLambertMaterial({ color: '#eef0ea' });
  const walls = [
    box(W + 1, 9, 1, 0, 0, -D / 2 - 0.5, wallMat, true, false),
    box(W + 1, 9, 1, 0, 0, D / 2 + 0.5, wallMat, true, false),
    box(1, 9, D, -W / 2 - 0.5, 0, 0, wallMat, true, false),
    box(1, 9, D, W / 2 + 0.5, 0, 0, wallMat, true, false),
  ];
  for (const w of walls) { const c = colliders.find((k) => k.mesh === w); if (c) c.occluder = true; }
  // windows along the east wall
  for (const z of [-9, 0, 9]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6), new THREE.MeshBasicMaterial({ color: '#bfe0ef' }));
    win.position.set(X + W / 2 - 0.01, 4.8, Z + z);
    win.rotation.y = -Math.PI / 2;
    root.add(win);
  }
  sign('健康暨諮商中心', '#4f7d6b', 12, 1.8, 6, 7.4, -D / 2 + 0.02);
  // doors: out to campus (south-west), to the classroom and 晤談室 (north-west)
  {
    // the door out sits in the south wall: hidden with it when it's between the camera and the cat
    const door = box(5, 7, 0.3, -14, 0, D / 2 - 0.1, '#9c7b58', false, false);
    colliders.push({ min: new THREE.Vector3(X - 16.5, 0, Z + D / 2 - 0.3), max: new THREE.Vector3(X - 11.5, 7, Z + D / 2 + 0.1), occluder: true, mesh: door, enabled: false });
  }
  sign('出口', '#3f7d55', 2.6, 1, -14, 7.7, D / 2 - 0.3, Math.PI);
  // two doors on the north wall: the classroom, and the 晤談室 (a room of its own since James 2026-12-04)
  box(5, 7, 0.3, -16, 0, -D / 2 + 0.1, '#9c7b58', false, false);
  sign('教室', '#7fa39a', 3, 1, -16, 7.7, -D / 2 + 0.3);
  box(5, 7, 0.3, -9, 0, -D / 2 + 0.1, '#9c7b58', false, false);
  sign('晤談室', '#c98f7a', 3.4, 1, -9, 7.7, -D / 2 + 0.3);

  // ---- desks: two islands of four, facing each other ----
  const desks = [];
  for (const cx of [-7, 9]) {
    for (const row of [-1, 1]) {
      for (const col of [-1, 1]) {
        const x = cx + col * 2.3;
        const z = -1 + row * 1.3;
        box(4.4, 2.0, 2.4, x, 0, z, '#c9b48f');
        // monitor, keyboard, a pile of papers, a mug
        box(1.8, 1.1, 0.14, x, 2.0 + 0.55, z - row * 0.55, '#2f3036', false, false);
        box(1.4, 0.05, 0.5, x, 2.02, z + row * 0.4, '#e8e4da', false, false);
        box(0.8, 0.25 + Math.random() * 0.4, 1.0, x + col * 1.4, 2.0, z, '#fbfbf5', false, false);
        // the chair, out on this desk's side
        const sz = z + row * 2.2;
        box(1.5, 1.2, 1.4, x, 0, sz, '#4a4f5a', false, false);
        box(1.5, 1.6, 0.25, x, 1.2, sz + row * 0.7, '#4a4f5a', false, false);
        desks.push({ x, z, seat: { x, y: 1.2, z: sz }, face: row > 0 ? Math.PI : 0, row });
      }
    }
  }
  // the 主任's desk, on its own in the north-east corner. Once the cat is 主任 he stays on at it as
  // 顧問, and the plate shows his own name, 王假玲 (James 2026-12-05)
  const bossPlateFor = (text) => sign(text, '#8a6a4a', 1.4, 0.45, 15, 2.35, -10 + 1.31);
  let bossPlate = null;
  {
    const x = 15;
    const z = -10;
    box(5.2, 2.0, 2.6, x, 0, z, '#a58560');
    box(1.8, 1.1, 0.14, x - 0.8, 2.55, z + 0.6, '#2f3036', false, false);
    box(1.2, 0.5, 1.2, x + 1.5, 2.0, z, '#fbfbf5', false, false);
    box(1.6, 1.4, 1.5, x, 0, z - 2.3, '#5a3f2c', false, false);
    box(1.6, 2.0, 0.3, x, 1.4, z - 3.0, '#5a3f2c', false, false);
    bossPlate = bossPlateFor(career?.rank >= 5 ? '王假玲' : '老豬任');
    desks.push({ x, z, seat: { x, y: 1.2, z: z - 2.3 }, face: 0, row: -1, boss: true });
  }
  // the cat's own desk (the one by the window), a nameplate on it
  const mine = desks[7];
  // the plate says her rank (升職, career.js, James 2026-12-05); a new one grows in as the old shrinks
  const plateFor = (text) => sign(text, '#e0a458', 1.8, 0.5, mine.x, 2.35, mine.z + 1.21);
  let plate = plateFor(career?.plate() || '小咪老師');
  const swaps = []; // { old, neu, t }: name plates changing
  const drop = (m) => { root.remove(m); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); };
  function swapSign(old, neu) {
    for (const s of swaps.filter((q) => q.neu === old)) { drop(s.old); s.old = null; s.t = 1; }
    neu.scale.set(0.001, 0.001, 1);
    swaps.push({ old, neu, t: 0 });
    return neu;
  }
  function setPlate(text) { plate = swapSign(plate, plateFor(text)); }
  // copier (west wall), filing cabinets (north wall), tea corner (east wall), whiteboard (west wall),
  // the round table for case meetings (south)
  box(2.6, 3.0, 2.4, -20.2, 0, 8, '#d8d8d2');
  box(2.4, 0.25, 2.0, -20.2, 3.0, 8, '#b9b9b3', false, false);
  box(1.6, 0.2, 1.0, -18.6, 2.2, 8, '#fbfbf5', false, false);
  for (const x of [4, 7.5, 11]) {
    box(3.2, 4.6, 1.6, x, 0, -D / 2 + 1, '#9aa3ab');
    for (const y of [1.2, 2.6, 4]) box(2.6, 0.08, 0.05, x, y, -D / 2 + 1.82, '#7b838b', false, false);
  }
  box(2.2, 2.6, 6, W / 2 - 1.2, 0, 8, '#c79a68');
  box(1.0, 1.8, 1.0, W / 2 - 1.2, 2.6, 6.5, '#e8eef2', false, false); // water dispenser
  box(0.6, 0.6, 0.6, W / 2 - 1.2, 2.6, 9.5, '#d55a4a', false, false); // kettle
  const wb = sign('本週晤談時段', '#fbfbf7', 7, 3.6, -W / 2 + 0.06, 4.6, -6, Math.PI / 2, '#2f6db5');
  void wb;
  box(0.3, 4.2, 7.6, -W / 2 + 0.1, 2.5, -6, '#c9ced3', false, false);
  const tableR = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.25, 24), toon('#c9b48f'));
  tableR.position.set(X + 9, 2.0, Z + 10);
  tableR.castShadow = true;
  root.add(tableR);
  box(0.6, 2.0, 0.6, 9, 0, 10, '#8a6a4a');
  colliders.push({ min: new THREE.Vector3(X + 6.2, 0, Z + 7.2), max: new THREE.Vector3(X + 11.8, 2.1, Z + 12.8), enabled: true });
  blocked.push([6.2, 11.8, 7.2, 12.8]);
  const meetSeats = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const sx = 9 + Math.cos(a) * 4.2;
    const sz = 10 + Math.sin(a) * 4.2;
    box(1.4, 1.2, 1.4, sx, 0, sz, '#4a4f5a', false, false);
    meetSeats.push({ x: sx, y: 1.2, z: sz, face: Math.atan2(9 - sx, 10 - sz) });
  }
  // plants, a poster
  for (const [x, z] of [[W / 2 - 1.5, -D / 2 + 1.5], [-W / 2 + 1.5, D / 2 - 1.5], [0, -D / 2 + 1.5]]) {
    box(1.2, 1.2, 1.2, x, 0, z, '#b48c62', true, true);
    const p = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), toon('#6f9a55'));
    p.position.set(X + x, 2.3, Z + z);
    root.add(p);
  }
  sign('心理衛生週・情緒天氣圖', '#e3a7b7', 6, 1.2, -6, 5.2, -D / 2 + 0.02, 0, '#ffffff');

  // ---- walking: a grid over the floor, round the furniture ----
  const G = 0.5;
  const NX = Math.round(W / G) + 1;
  const NZ = Math.round(D / G) + 1;
  const grid = new Uint8Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = -W / 2 + i * G;
    const z = -D / 2 + j * G;
    if (Math.abs(x) > W / 2 - 1 || Math.abs(z) > D / 2 - 1) { grid[j * NX + i] = 1; continue; }
    for (const [x0, x1, z0, z1] of blocked) if (x > x0 - 0.7 && x < x1 + 0.7 && z > z0 - 0.7 && z < z1 + 0.7) { grid[j * NX + i] = 1; break; }
  }
  const cell = (x, z) => [Math.round((x + W / 2) / G), Math.round((z + D / 2) / G)];
  const free = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && !grid[j * NX + i];
  function nearestFree(i, j) {
    if (free(i, j)) return [i, j];
    for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && free(i + di, j + dj)) return [i + di, j + dj];
    return null;
  }
  function path(sx, sz, tx, tz) {
    const a = nearestFree(...cell(sx, sz));
    const b = nearestFree(...cell(tx, tz));
    if (!a || !b) return null;
    const key = (i, j) => j * NX + i;
    const gS = new Float32Array(NX * NZ).fill(Infinity);
    const from = new Int32Array(NX * NZ).fill(-1);
    const open = [[0, a[0], a[1]]];
    gS[key(a[0], a[1])] = 0;
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let guard = 0;
    while (open.length && guard++ < 20000) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, i, j] = open.splice(bi, 1)[0];
      if (i === b[0] && j === b[1]) break;
      for (const [di, dj, c] of dirs) {
        const ni = i + di;
        const nj = j + dj;
        if (!free(ni, nj) || (di && dj && (!free(i + di, j) || !free(i, j + dj)))) continue;
        const gg = gS[key(i, j)] + c;
        if (gg < gS[key(ni, nj)]) { gS[key(ni, nj)] = gg; from[key(ni, nj)] = key(i, j); open.push([gg + Math.hypot(b[0] - ni, b[1] - nj), ni, nj]); }
      }
    }
    if (gS[key(b[0], b[1])] === Infinity) return null;
    const pts = [];
    for (let k = key(b[0], b[1]); k !== -1; k = from[k]) pts.push([-W / 2 + (k % NX) * G, -D / 2 + Math.floor(k / NX) * G]);
    pts.reverse();
    const out = [pts[0]];
    for (let k = 1; k < pts.length - 1; k++) {
      const [p0, p1, p2] = [out[out.length - 1], pts[k], pts[k + 1]];
      if ((p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) !== 0) out.push(p1);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  // ---- the colleagues: looks picked once (pigs' colours at random) and kept ----
  if (!save.data.office || !save.data.office.pigs) {
    const cols = [...PIG_COLOURS].sort(() => Math.random() - 0.5);
    save.update({ office: { pigs: STAFF.filter((s) => s.species === 'pig').map((s, i) => ({ id: s.id, colour: cols[i].name })) } });
  }
  const pigLook = (id) => PIG_COLOURS.find((c) => c.name === save.data.office.pigs.find((p) => p.id === id)?.colour) || PIG_COLOURS[0];
  // spots that only one can use at a time
  const SPOT = {
    copier: { x: -17.6, z: 8, face: -Math.PI / 2 },
    files: [{ x: 4, z: -12.6, face: Math.PI }, { x: 11, z: -12.6, face: Math.PI }],
    tea: { x: W / 2 - 3.6, z: 8, face: Math.PI / 2 },
    board: { x: -W / 2 + 2.6, z: -6, face: -Math.PI / 2 },
  };
  const taken = new Map(); // spot -> colleague
  const staff = STAFF.map((s, k) => {
    const look = s.look || (s.species === 'pig' ? pigLook(s.id) : { fur: s.white ? '#f7f4ee' : '#d9863f' });
    const v = buildVillager(s, look);
    root.add(v.group);
    const desk = s.old ? desks.find((d) => d.boss) : desks[k];
    const c = {
      ...s, look, v, desk, x: desk.seat.x, z: desk.seat.z, y: desk.seat.y, heading: desk.face,
      state: { kind: 'do', task: s.old ? 'approve' : 'notes', t: 0, dur: 4 + Math.random() * 8, spot: { ...desk.seat, face: desk.face, pose: s.old ? 'stamp' : 'type' } },
      walk: 0, cool: 3 + Math.random() * 10, hello: 0, sp: { x: 0, z: 0 }, pose: 'type',
      tasks: s.old ? BOSS_TASKS : TASKS, speed: s.old ? 1.8 : 2.6,
    };
    c.colourName = s.old ? '老豬' : s.species === 'pig' ? look.name : s.white ? '純白' : '赤柴';
    return c;
  });
  // a spot to stand next to someone's chair (for a chat)
  const besides = (o) => ({ x: o.desk.seat.x + 1.6, z: o.desk.seat.z, face: -Math.PI / 2, pose: 'talk', y: 0 });

  function spotFor(c, at) {
    if (at === 'desk') return { x: c.desk.seat.x, y: c.desk.seat.y, z: c.desk.seat.z, face: c.desk.face, seat: true };
    if (at === 'meeting') {
      const seat = meetSeats.find((m) => !taken.has(m));
      return seat ? { ...seat, seat: true, key: seat } : null;
    }
    if (at === 'visit') {
      const other = pick(staff.filter((o) => o !== c && o.state.kind === 'do' && o.state.spot?.seat && o.state.at === 'desk'));
      return other ? { ...besides(other), key: `visit-${other.id}` } : null;
    }
    const s = Array.isArray(SPOT[at]) ? SPOT[at].find((q) => !taken.has(q)) : !taken.has(SPOT[at]) ? SPOT[at] : null;
    return s ? { ...s, y: 0, key: s } : null;
  }
  function chooseTask(c) {
    const entries = Object.entries(c.tasks);
    for (let tries = 0; tries < 6; tries++) {
      let r = Math.random() * entries.reduce((a, [, t]) => a + t.w, 0);
      let name = entries[0][0];
      for (const [k, t] of entries) { r -= t.w; if (r <= 0) { name = k; break; } }
      const t = c.tasks[name];
      const spot = spotFor(c, t.at);
      if (spot) return { name, t, spot };
    }
    const fallback = Object.keys(c.tasks).find((k) => c.tasks[k].at === 'desk');
    return { name: fallback, t: c.tasks[fallback], spot: spotFor(c, 'desk') };
  }
  function release(c) { for (const [k, v] of taken) if (v === c) taken.delete(k); }
  function start(c) {
    release(c);
    const { name, t, spot } = chooseTask(c);
    if (spot.key) taken.set(spot.key, c);
    const dur = t.dur[0] + Math.random() * (t.dur[1] - t.dur[0]);
    const go = { kind: 'do', task: name, at: t.at, t: 0, dur, spot: { ...spot, pose: t.pose } };
    // already there (staying at the desk): just switch
    if (Math.hypot(spot.x - c.x, spot.z - c.z) < 0.6) { c.state = go; say(c, 0.5); return; }
    const p = path(c.x, c.z, spot.x, spot.z);
    if (!p) { c.state = go; c.x = spot.x; c.z = spot.z; return; }
    p.push([spot.x, spot.z]);
    c.y = 0;
    c.state = { kind: 'walk', path: p, i: 1, then: go };
  }
  function say(c, chance = 1) {
    if (Math.random() > chance || c.cool > 0) return;
    const s = c.state;
    if (s.kind !== 'do') return;
    c.cool = 14 + Math.random() * 16;
    bubbles.show(c.sp, pick(c.tasks[s.task].lines), headY(c) + 0.9, 3);
  }
  const headY = (c) => c.y + 3.9;

  // ---- poses ----
  const POSES = {
    stand: { sit: 0, armL: [0, 0.1], armR: [0, -0.1], head: 0 },
    type: { sit: 1, armL: [-1.25, 0.15], armR: [-1.25, -0.15], head: 0.12 },
    stamp: { sit: 1, armL: [-1.1, 0.2], armR: [-1.5, -0.1], head: 0.2, prop: 'paper' },
    phone: { sit: 1, armL: [-1.1, 0.2], armR: [-2.6, -0.45], head: 0.05, prop: 'phone' },
    copy: { sit: 0, armL: [-1.2, 0.15], armR: [-1.2, -0.15], head: 0.2, prop: 'paper' },
    file: { sit: 0, armL: [-2.0, 0.1], armR: [-1.6, -0.1], head: -0.15, prop: 'paper' },
    write: { sit: 0, armL: [0, 0.1], armR: [-2.4, -0.2], head: -0.1, prop: 'pen' },
    drink: { sit: 0, armL: [0, 0.1], armR: [-2.1, -0.35], head: -0.1, prop: 'mug' },
    sit: { sit: 1, armL: [-0.7, 0.25], armR: [-0.7, -0.25], head: 0 },
    talk: { sit: 0, armL: [-0.5, 0.3], armR: [-0.9, -0.3], head: 0 },
    stretch: { sit: 1, armL: [-3.0, 0.3], armR: [-3.0, -0.3], head: -0.25 },
  };
  function pose(c, dt, t) {
    const s = c.state;
    const walking = s.kind === 'walk';
    const P = walking ? POSES.stand : POSES[s.spot.pose] || POSES.stand;
    const k = 1 - Math.exp(-dt * 7);
    const cur = c.curPose || (c.curPose = JSON.parse(JSON.stringify(POSES.stand)));
    cur.sit += (P.sit - cur.sit) * k;
    cur.head += (P.head - cur.head) * k;
    for (const a of ['armL', 'armR']) for (let i = 0; i < 2; i++) cur[a][i] += (P[a][i] - cur[a][i]) * k;
    const v = c.v;
    const sw = walking ? Math.sin(c.walk) : 0;
    // sitting: thighs forward, hips down onto the seat
    v.legs.forEach((l, i) => { l.rotation.x = -cur.sit * 1.45 + (i ? -sw : sw) * 0.5; });
    v.model.position.y = cur.sit * 0.45 + (walking ? Math.abs(sw) * 0.05 : 0);
    const busy = !walking && s.kind === 'do';
    const tap = busy && s.spot.pose === 'type' ? Math.sin(t * 14 + c.desk.x) * 0.07 : 0;
    const stamp = busy && s.spot.pose === 'stamp' ? Math.max(0, Math.sin(t * 6 + c.desk.x)) * 0.35 : 0;
    const scribble = busy && s.spot.pose === 'write' ? Math.sin(t * 5) * 0.25 : 0;
    v.arms[0].a.rotation.set(cur.armL[0] - sw * 0.5 + tap, 0, cur.armL[1]);
    v.arms[1].a.rotation.set(cur.armR[0] + sw * 0.5 - tap - stamp, scribble, cur.armR[1]);
    v.head.rotation.x = cur.head;
    v.head.rotation.y = busy && s.spot.pose === 'talk' ? Math.sin(t * 1.3 + c.desk.x) * 0.2 : 0;
    for (const [name, m] of Object.entries(v.props)) m.visible = !walking && P.prop === name;
    const blink = (t + c.desk.x) % 4.5 < 0.12 ? 0.15 : 1;
    for (const e of v.eyes) e.scale.y = blink;
  }

  // ---- saying hello ----
  const HELLO = {
    notes: '在打晤談紀錄，等我一下下～',
    email: '回信回到手軟了。',
    sign: '公文跑流程中。你也有一份要簽喔。',
    receipt: '核銷中，數字不能錯……',
    test: '計分中，千萬不要讓我分心。',
    phoneT: '（摀著話筒）在跟導師講電話。',
    phoneP: '（小聲）家長電話，等我一下。',
    copy: '影印機今天很乖，難得。',
    files: '歸檔中。小咪你的轉介單交了嗎？',
    board: '你下週二下午可以接一個晤談嗎？',
    tea: '要不要喝水？貓可以喝溫水。',
    meeting: '個案研討中，等等再聊。',
    visit: '我們在討論個案，你也一起來聽？',
    stretch: '坐太久，腰好痠……',
    approve: '小咪啊，你的晤談紀錄我看過了，寫得很好。',
    read: '在看學務處的公文，眼睛都花了。',
    call: '（摀著話筒）校長打來的，等我一下。',
    rounds: '小咪啊，最近還習慣嗎？有事隨時來找我。',
  };
  const items = staff.map((c) => ({
    // (a promotion waiting: reachable from in front of his desk too, he sits behind it most of the day)
    name: 'colleague', y: 0, get r() { return c.old && career?.waiting() ? 5.5 : 3; },
    get x() { return c.x + X; },
    get z() { return c.z + Z; },
    get label() { return c.old && career?.waiting() ? '主任有事找你' : `跟${c.name}打招呼`; },
    enabled: () => c.v.group.visible && (c.hello <= 0 || (c.old && !!career?.waiting() && !handing)),
    run: () => {
      if (c.old && career?.waiting() && !handing) { handOver(c); return; }
      c.hello = 20;
      const s = c.state;
      const first = !c.met;
      c.met = true;
      const rk = career?.rank || 0;
      const intro = c.old ? (rk >= 5 ? '我是王假玲，以前大家叫我老豬任。現在是顧問，主任是你啦。' : '我是健諮中心主任，大家都叫我社交大王老豬任。') : `我是${c.name}，也是輔導老師。`;
      // the pigs: not exactly warm
      const rude = c.species === 'pig' && !c.old;
      const PIG_HELLO = ['嗯，早。（沒抬頭）', '打招呼可以，工作不要丟給我。', '喔，是你喔。', '你今天看起來很閒耶。', '有事嗎？沒事我要去泡茶了。'];
      // what her rank changes in a hello (text only): the Shibas ask the 督導 for advice, the pigs
      // cannot quite believe the 組長
      const senior = first || Math.random() >= 0.4 ? ''
        : c.old ? (rk >= 5 ? pick(['主任好～（叫得很開心）', '主任，校長找你吃飯，我就不去了。', '顧問的意思就是可以一直聊天。']) : '')
          : rude ? (rk >= 5 ? '主任好！（立正）' : rk >= 4 ? '組長好……（小聲）貓也能當組長喔。' : '')
            : rk >= 3 ? `${['督導', '組長', '主任'][rk - 3]}，這個個案可以請教你嗎？` : '';
      const line = senior || (rude ? (first ? `${c.name}。${pick(PIG_HELLO)}` : pick(PIG_HELLO)) : first ? `${intro}${s.kind === 'do' ? HELLO[s.task] : '我去拿個東西。'}` : s.kind === 'do' ? HELLO[s.task] : pick(['小咪早～', '辛苦了！', '今天學生多嗎？']));
      bubbles.show(c.sp, line, headY(c) + 0.9, 3.5);
      needs?.bump('fun', 3);
      player.setMood('smile', 2);
      game.say(pick([`跟${c.name}打招呼。`, `${c.name}今天也很忙。`, '同事都好可愛。']));
    },
  }));
  // ---- 王假玲 (James 2026-12-05: 「老豬任被取代後 名字改為 王假玲」) ----
  // Once the cat is 主任, the old 主任 stays on as 顧問 under his own name: on his desk plate, on
  // the button and in what he says. renameBoss(true) swaps the plate with the same grow/shrink.
  function renameBoss(animate = false) {
    const boss = staff.find((c) => c.old);
    if (!boss || !(career?.rank >= 5) || boss.name === '王假玲') return;
    boss.name = '王假玲';
    boss.role = '健諮中心顧問';
    if (animate && bossPlate) bossPlate = swapSign(bossPlate, bossPlateFor('王假玲'));
  }
  renameBoss();
  // ---- 升職: the 主任 hands it over (career.js, James 2026-12-05) ----
  // He calls her over once each time she walks in while a promotion is waiting; tapping him is the
  // hand-over: a word from him, the plate on her desk changes, the others react one after another, and the
  // card (main.js onPromote) says what changed. The 聘書 with the bonus comes by mail after the card.
  let handing = false;
  let called = false;
  function handOver(c) {
    const res = career.promote();
    if (!res) return;
    handing = true;
    c.hello = 20;
    c.cool = Math.max(c.cool, 14);
    // his whole speech is on the card (a bubble is one line); here he just starts it
    bubbles.show(c.sp, res.jump ? '小咪啊，不好意思……' : '小咪啊，恭喜！這個給你。', headY(c) + 0.9, 4);
    player.setMood('smile', 6);
    needs?.bump('fun', 12);
    setTimeout(() => setPlate(career.plate()), 900);
    if (res.to >= 5) setTimeout(() => renameBoss(true), 1500);
    // the colleagues nearest to her say something, one after another (far ones would be off screen)
    const near = (list) => list.filter((o) => o.v.group.visible).map((o) => [Math.hypot(player.pos.x - X - o.x, player.pos.z - Z - o.z), o]).filter(([d]) => d < 16).sort((a, b) => a[0] - b[0]).map(([, o]) => o);
    const shibas = near(staff.filter((o) => o.species !== 'pig')).slice(0, 2);
    const pig = near(staff.filter((o) => o.species === 'pig' && !o.old))[0];
    const cheers = ['恭喜小咪！', '晚上請喝飲料！'];
    shibas.forEach((o, i) => setTimeout(() => bubbles.show(o.sp, cheers[i], headY(o) + 0.9, 3), 1600 + i * 400));
    if (pig) setTimeout(() => bubbles.show(pig.sp, res.to >= 5 ? '……主任好。（小聲）完了。' : '喔～升官了喔，好棒棒喔。', headY(pig) + 0.9, 3.2), 1600 + shibas.length * 400);
    setTimeout(() => { handing = false; onPromote?.(res); }, 4600);
  }
  // the cat's own chair
  items.push({
    name: 'myDesk', x: X + mine.seat.x, z: Z + mine.seat.z, y: 0, r: 2.6, label: '坐自己的位子',
    run: () => game.rest({ x: X + mine.seat.x, y: 1.25, z: Z + mine.seat.z, action: 'sit', mood: 'smile', line: pick(['先把今天的晤談紀錄整理一下。', '桌上的公文又變多了……', '同事們都好認真。']), hop: true, kind: 'rest', face: mine.face }),
  });
  items.push({ name: 'toClass', x: X - 16, z: Z - D / 2 + 2.5, y: 0, r: 3.2, label: '去教室', run: () => game.travel('classIn', '去教室。') });
  items.push({ name: 'toCounsel', x: X - 9, z: Z - D / 2 + 2.5, y: 0, r: 3.2, label: '去晤談室', run: () => game.travel('counselIn', '去晤談室。') });
  items.push({ name: 'officeExit', x: X - 14, z: Z + D / 2 - 2.5, y: 0, r: 3.2, label: '離開愛徒樓', run: () => game.travel('classOut', '下班囉，出去走走。') });

  // ---- 討人厭的同事 (James 2026-12-04: "好，滿好笑的"): the four pigs make little digs when the
  // cat walks past, and now and then one of them wanders over and dumps a file on the cat's desk.
  // The pile sits there until the cat deals with it (it costs a bit of energy; nobody says thanks).
  const SNARK = ['喔～小咪老師今天也準時下班喔？', '你的貓毛又飄到我桌上了。', '欸，晤談紀錄寫完沒？借我抄一下。', '老豬任又在誇你了，好棒棒喔。', '這麼閒的話，影印機卡紙你去處理一下。', '肉球打字很快齁？', '剛剛是不是有人上班在打呼？', '貓也能當輔導老師喔？（小聲）', '你走路都沒聲音，嚇死人。', '今天的學生又指定找你喔，好紅喔。'];
  const DUMP = ['小咪～這份公文你幫我看一下，我等等要開會（並沒有）。', '這個你比較熟，交給你囉！（丟）', '老豬任說要給最有空的人，我想想……就你吧。', '這份明天要交，掰～', '我手很痠，這份拜託了，愛你喔（並沒有）。'];
  if (!save.data.office.pile) save.data.office.pile = 0;
  const pileG = new THREE.Group();
  root.add(pileG);
  function drawPile() {
    for (const c of [...pileG.children]) pileG.remove(c);
    const n = save.data.office.pile;
    for (let k = 0; k < n; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 1.3), toon(k % 2 ? '#f3efe2' : '#e9e2cc'));
      p.position.set(X + mine.x + 0.9, 2.45 + k * 0.36, Z + mine.z - 0.1);
      p.rotation.y = ((k % 3) - 1) * 0.15;
      p.castShadow = true;
      pileG.add(p);
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.5), toon('#d55a4a'));
      tag.position.set(X + mine.x + 0.9, 2.63 + k * 0.36, Z + mine.z - 0.1);
      pileG.add(tag);
    }
  }
  drawPile();
  let dumpT = 60 + Math.random() * 90;
  const pigs = () => staff.filter((c) => c.species === 'pig' && !c.old);
  function dumpOnDesk() {
    const c = pick(pigs().filter((q) => q.state.kind === 'do' && q.state.at === 'desk'));
    if (!c || save.data.office.pile >= (career?.pileCap() ?? 4)) return;
    const spot = { x: mine.seat.x + 1.6, y: 0, z: mine.seat.z, face: -Math.PI / 2, pose: 'talk' };
    const p = path(c.x, c.z, spot.x, spot.z);
    if (!p) return;
    p.push([spot.x, spot.z]);
    release(c);
    c.y = 0;
    c.state = { kind: 'walk', path: p, i: 1, then: { kind: 'do', task: 'notes', at: 'visit', t: 0, dur: 2.5, spot, dump: true } };
  }
  items.push({
    name: 'pile', x: X + mine.seat.x, z: Z + mine.seat.z + 1.2, y: 0, r: 2.6,
    get label() { return `處理被丟過來的公文（${save.data.office.pile} 份）`; },
    enabled: () => save.data.office.pile > 0,
    run: () => {
      const n = save.data.office.pile;
      save.data.office.pile = 0;
      save.update({ office: save.data.office });
      drawPile();
      needs?.bump('energy', -2 * n);
      needs?.bump('fun', -3);
      game.rest({ x: X + mine.seat.x, y: 1.25, z: Z + mine.seat.z, action: 'sit', mood: 'grumpy', line: pick([`${n} 份……我的桌子不是回收桶。`, '又是別人的公文。算了，做完比較快。', '一邊蓋章一邊翻白眼。', '……下次我要把貓毛夾在裡面還給他們。']), hop: true, kind: 'rest', face: mine.face });
    },
  });

  // ---- each frame ----
  const inside = (p) => Math.abs(p.x - X) < W / 2 + 2 && Math.abs(p.z - Z) < D / 2 + 2;
  let wasHours = null;
  function update(dt, t) {
    for (let i = swaps.length - 1; i >= 0; i--) {
      const s = swaps[i];
      s.t = Math.min(1, s.t + dt / 0.4);
      const k = s.t * s.t * (3 - 2 * s.t);
      s.neu.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1);
      if (s.old) s.old.scale.set(Math.max(0.001, 1 - k), Math.max(0.001, 1 - k), 1);
      if (s.t >= 1) { if (s.old) drop(s.old); swaps.splice(i, 1); }
    }
    const m = clock.dayMin;
    const hours = m >= HOURS[0] && m < HOURS[1];
    if (hours !== wasHours) {
      wasHours = hours;
      for (const c of staff) c.v.group.visible = hours;
      if (!hours) taken.clear();
    }
    if (!hours) return;
    if (inside(player.pos)) { dumpT -= dt; if (dumpT <= 0) { dumpT = 90 + Math.random() * 120; dumpOnDesk(); } }
    // a promotion waiting: the 主任 calls her over, once each time she comes in
    if (!inside(player.pos)) called = false;
    else if (!called && career?.waiting()) {
      const boss = staff.find((c) => c.old);
      // (his bubble is usually off screen from the door, so the cat says it too)
      if (boss?.v.group.visible) { called = true; bubbles.show(boss.sp, '小咪，來一下～', headY(boss) + 0.9, 4); game.say('主任好像在叫我……去他的位子找他。'); }
    }
    for (const c of staff) {
      c.cool -= dt;
      c.hello -= dt;
      const s = c.state;
      if (s.kind === 'walk') {
        const p = s.path[s.i];
        const dx = p[0] - c.x;
        const dz = p[1] - c.z;
        const d = Math.hypot(dx, dz);
        const sp = c.speed;
        if (d < sp * dt + 0.02) {
          c.x = p[0];
          c.z = p[1];
          s.i++;
          if (s.i >= s.path.length) {
            c.state = s.then;
            if (c.state.dump) {
              save.data.office.pile = Math.min(Math.max(career?.pileCap() ?? 4, save.data.office.pile), save.data.office.pile + 1);
              save.update({ office: save.data.office });
              drawPile();
              c.cool = 20;
              bubbles.show(c.sp, pick(DUMP), headY(c) + 0.9, 3.5);
              if (inside(player.pos)) game.say(pick(['……又來了。', `${c.name}，你給我記住。`, '我看到了喔。']));
            } else say(c, 0.45);
          }
        } else {
          // someone (a colleague, the cat) right in front: wait; after a while step round them
          const ux = dx / d;
          const uz = dz / d;
          const nx = c.x + ux * 1.1;
          const nz = c.z + uz * 1.1;
          const catX = player.pos.x - X;
          const catZ = player.pos.z - Z;
          const inWay = (ox, oz) => Math.hypot(ox - nx, oz - nz) < 1.0 && Math.hypot(ox - c.x, oz - c.z) > 0.3;
          const blocker = (inside(player.pos) && inWay(catX, catZ)) || staff.some((o) => o !== c && o.v.group.visible && inWay(o.x, o.z));
          if (blocker) {
            c.wait = (c.wait || 0) + dt;
            if (c.wait > 2.5) { c.x += -uz * 0.9 * dt * 2; c.z += ux * 0.9 * dt * 2; }
            if (c.wait > 2.5 && c.wait < 2.5 + dt * 1.5 && inside(player.pos) && inWay(catX, catZ)) bubbles.show(c.sp, c.species === 'pig' && !c.old ? '貓擋路欸。' : '小咪，借過一下～', headY(c) + 0.9, 2);
          } else {
            c.wait = 0;
            c.x += ux * sp * dt;
            c.z += uz * sp * dt;
          }
          c.heading = turn(c.heading, Math.atan2(dx, dz), dt * 8);
        }
        c.walk += dt * (c.wait > 0 && c.wait < 2.5 ? 0 : 8);
      } else {
        s.t += dt;
        c.heading = turn(c.heading, s.spot.face, dt * 6);
        if (s.t > s.dur) start(c);
        else if (inside(player.pos) && Math.hypot(player.pos.x - X - c.x, player.pos.z - Z - c.z) < 8) say(c, dt * 0.15);
      }
      // a dig as the cat goes past
      if (c.species === 'pig' && !c.old && inside(player.pos)) {
        c.snark = (c.snark ?? 10) - dt;
        if (c.snark <= 0 && Math.hypot(player.pos.x - X - c.x, player.pos.z - Z - c.z) < 4.5) {
          c.snark = 45 + Math.random() * 40;
          c.cool = Math.max(c.cool, 8);
          bubbles.show(c.sp, pick(career?.rank >= 5 ? SNARK.filter((l) => !/老豬任/.test(l)) : SNARK), headY(c) + 0.9, 3.2);
        }
      }
      c.v.group.position.set(X + c.x, c.y, Z + c.z);
      // solid to the cat while standing or walking (not while sat at a desk: the chair is)
      c.solid = c.solid || { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 3.6, z: 0 }, enabled: true, ped: true };
      c.solid.enabled = c.v.group.visible && c.y < 0.5;
      Object.assign(c.solid.min, { x: X + c.x - 0.7, z: Z + c.z - 0.7 });
      Object.assign(c.solid.max, { x: X + c.x + 0.7, z: Z + c.z + 0.7 });
      c.v.group.rotation.y = c.heading;
      c.sp.x = X + c.x;
      c.sp.z = Z + c.z;
      pose(c, dt, t);
    }
  }
  const turn = (a, b, k) => {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.min(1, k);
  };

  return {
    update, colliders, items, staff,
    solids: () => staff.map((c) => c.solid).filter((s) => s?.enabled),
    inside,
    entrance: { pos: new THREE.Vector3(X - 14, 0, Z + D / 2 - 4), heading: Math.PI },
    fromCounsel: { pos: new THREE.Vector3(X - 9, 0, Z - D / 2 + 4), heading: 0 },
    // for tests
    debug: { start, path, taken },
  };
}
