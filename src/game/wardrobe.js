import * as THREE from 'three';
import { toon, withOutline } from '../parts.js';

// Clothes (James 2026-12-04): the 2F of 大遠百 has 美式 / 日式 / 台式 clothing counters, a shoe shop
// and a shop just for 小咪. The cat buys clothes for 拉拉 and 高市長 (and itself), then dresses them
// from the family menu. Prices by style: 台式 cheap, 美式 middle, 日式 a bit dearer; the cat's
// things run from pocket money to a crown that takes a while to save for.
//
// People: slots top / bottom / shoes / hat. Each item says how it changes the person's look
// (colours, sleeves, a print, pants / shorts / skirt, the kind of shoe or hat). `fit: 'f'` items are
// only offered for 拉拉 (skirts). The cat: hat / neck / face accessories on its head.

export const STYLE_NAMES = { us: '美式', jp: '日式', tw: '台式' };
export const SLOT_NAMES = { top: '上衣', bottom: '下身', shoes: '鞋子', hat: '帽子', neck: '脖子', face: '臉上' };

export const CLOTHES = {
  // ---- 美式 ----
  usTee: { name: '寬版素T（白）', style: 'us', slot: 'top', price: 30, top: { color: '#f3f1ec', sleeves: 'short' }, desc: '洗到有點軟的厚磅白T。' },
  usFlannel: { name: '格紋法蘭絨襯衫', style: 'us', slot: 'top', price: 55, top: { color: '#b2392f', print: 'check', ink: '#2a2226', sleeves: 'long' }, desc: '紅黑格紋，秋天必備。' },
  usCollege: { name: '大學T（藏青）', style: 'us', slot: 'top', price: 48, top: { color: '#2c3a58', print: 'band', ink: '#e8e2d2', sleeves: 'long' }, desc: '胸前一條米白色寬條紋。' },
  usJeans: { name: '直筒牛仔褲', style: 'us', slot: 'bottom', price: 60, bottom: { color: '#3e5c86', cut: 'pants' }, desc: '洗得剛剛好的藍。' },
  usCargo: { name: '工裝短褲', style: 'us', slot: 'bottom', price: 42, bottom: { color: '#9a8a66', cut: 'shorts' }, desc: '口袋很多，可以裝小魚乾。' },
  usDenimSkirt: { name: '牛仔短裙', style: 'us', slot: 'bottom', price: 45, fit: 'f', bottom: { color: '#4a6a94', cut: 'skirt' }, desc: 'A 字版型，配白T。' },
  usCap: { name: '棒球帽（藏青）', style: 'us', slot: 'hat', price: 35, hat: { kind: 'cap', color: '#26324e' }, desc: '素面，沒有字。' },
  // ---- 日式 ----
  jpLinen: { name: '亞麻襯衫（燕麥色）', style: 'jp', slot: 'top', price: 78, top: { color: '#dcd0b8', sleeves: 'long' }, desc: '透氣的亞麻，皺皺的才好看。' },
  jpBorder: { name: '條紋針織衫', style: 'jp', slot: 'top', price: 70, top: { color: '#f1ede4', print: 'stripe', ink: '#2c3a58', sleeves: 'long' }, desc: '藏青細條紋，海邊小鎮的感覺。' },
  jpCardigan: { name: '開襟針織外套（苔綠）', style: 'jp', slot: 'top', price: 88, top: { color: '#6f7a4c', print: 'placket', ink: '#e6dcc6', sleeves: 'long' }, desc: '一排木頭釦子。' },
  jpWide: { name: '寬褲（卡其）', style: 'jp', slot: 'bottom', price: 82, bottom: { color: '#c7b18c', cut: 'pants' }, desc: '走路會飄的寬褲。' },
  jpPleats: { name: '百褶長裙（橄欖綠）', style: 'jp', slot: 'bottom', price: 90, fit: 'f', bottom: { color: '#7d8150', cut: 'skirt' }, desc: '走起來一褶一褶的。' },
  jpBucket: { name: '漁夫帽（米色）', style: 'jp', slot: 'hat', price: 58, hat: { kind: 'bucket', color: '#ddd2bd' }, desc: '軟軟的，可以折進包包。' },
  // ---- 台式 ----
  twUndershirt: { name: '白色汗衫', style: 'tw', slot: 'top', price: 12, top: { color: '#fbfbf8', sleeves: 'short' }, desc: '阿公也穿這件。夏天最涼。' },
  twAloha: { name: '花襯衫', style: 'tw', slot: 'top', price: 28, top: { color: '#2f7f8f', print: 'flower', ink: '#f2c94c', sleeves: 'short' }, desc: '去海邊、去喝喜酒都可以。' },
  twTrack: { name: '復古運動外套', style: 'tw', slot: 'top', price: 32, top: { color: '#21407a', print: 'track', ink: '#f6f4ee', sleeves: 'long' }, desc: '袖子兩條白線，國中體育課的回憶。' },
  twShorts: { name: '運動短褲（藍）', style: 'tw', slot: 'bottom', price: 15, bottom: { color: '#2a54a8', cut: 'shorts' }, desc: '鬆緊帶褲頭，舒服到不想換。' },
  twFloral: { name: '碎花裙', style: 'tw', slot: 'bottom', price: 26, fit: 'f', bottom: { color: '#e9c6c6', cut: 'skirt', print: 'flower', ink: '#c0504d' }, desc: '菜市場買的，但是很好看。' },
  twTrackPants: { name: '運動長褲（藏青）', style: 'tw', slot: 'bottom', price: 22, bottom: { color: '#1f2c4a', cut: 'pants' }, desc: '兩側白線，在家穿最對。' },
  twStraw: { name: '斗笠', style: 'tw', slot: 'hat', price: 18, hat: { kind: 'straw', color: '#d9b878' }, desc: '種菜的時候戴，遮陽一流。' },
  // ---- 鞋店 ----
  shCanvas: { name: '白色帆布鞋', style: 'us', slot: 'shoes', shop: 'shoes', price: 40, shoes: { color: '#f4f2ec', accent: '#d8d2c4' }, desc: '百搭，髒了也好看。' },
  shRunner: { name: '螢光跑鞋', style: 'us', slot: 'shoes', shop: 'shoes', price: 95, shoes: { color: '#e6ec4a', accent: '#2b2d33' }, desc: '穿上去好像跑得比較快。' },
  shLoafer: { name: '咖啡色樂福鞋', style: 'jp', slot: 'shoes', shop: 'shoes', price: 120, shoes: { color: '#6b4128', accent: '#4a2c1a', kind: 'loafer' }, desc: '皮的，要記得上油。' },
  shGeta: { name: '木屐', style: 'jp', slot: 'shoes', shop: 'shoes', price: 70, shoes: { color: '#c79a68', accent: '#b2392f', kind: 'slipper' }, desc: '夏日祭典限定的聲音。' },
  shBlueWhite: { name: '藍白拖', style: 'tw', slot: 'shoes', shop: 'shoes', price: 10, shoes: { color: '#f4f2ec', accent: '#2a54a8', kind: 'slipper' }, desc: '台灣之光。' },
  shRain: { name: '黃色雨鞋', style: 'tw', slot: 'shoes', shop: 'shoes', price: 25, shoes: { color: '#f0c419', accent: '#f0c419', kind: 'boot' }, desc: '下雨天去菜園。' },
  shBlack: { name: '黑色休閒鞋', style: 'us', slot: 'shoes', shop: 'shoes', price: 65, shoes: { color: '#25262a', accent: '#3b3b3e' }, desc: '上班也能穿。' },
};

// 小咪's own shop
export const CAT_WEAR = {
  catBandana: { name: '紅色領巾', slot: 'neck', price: 15, color: '#c0392b', desc: '綁在脖子上，像小牛仔。' },
  catBell: { name: '鈴鐺項圈', slot: 'neck', price: 20, color: '#2f6fb0', desc: '走路叮叮噹噹。' },
  catBowtie: { name: '格紋領結', slot: 'neck', price: 28, color: '#7a2f3a', desc: '正式場合用（例如吃罐罐）。' },
  catScarf: { name: '毛線圍巾', slot: 'neck', price: 35, color: '#e2b04a', desc: '冬天騎車戴。' },
  catBeret: { name: '貝雷帽', slot: 'hat', price: 32, color: '#b8473a', desc: '畫家貓。' },
  catBeanie: { name: '毛球毛帽', slot: 'hat', price: 30, color: '#7aa6c8', desc: '頂端有一顆毛球。' },
  catStraw: { name: '小草帽', slot: 'hat', price: 26, color: '#e6c77f', desc: '耳朵從帽沿兩邊鑽出來。' },
  catFlowers: { name: '花圈', slot: 'hat', price: 40, color: '#f3a6b8', desc: '在公園撿的花編的（其實是買的）。' },
  catCrown: { name: '小皇冠', slot: 'hat', price: 260, color: '#e6b422', desc: '純金（騙你的）。存很久才買得起。' },
  catRound: { name: '圓框眼鏡', slot: 'face', price: 45, color: '#3a3a3a', desc: '看起來很會讀書。' },
  catShades: { name: '墨鏡', slot: 'face', price: 55, color: '#1c1c1e', desc: '酷貓。騎車限定。' },
  // 學士帽 (James 2026-12-04): not sold anywhere; one was mailed to every save. `gift` keeps it out
  // of the shops.
  catGradCap: { name: '學士帽', slot: 'hat', price: 0, gift: true, color: '#23262f', desc: '營運團隊寄來的畢業禮物。戴上它，今天也是很會讀書的一天。' },
};

export const PERSON_SLOTS = ['top', 'bottom', 'shoes', 'hat'];
// a plain shop mannequin: everything a soft grey except the piece on show
export const MANNEQUIN = { shortHair: true, pants: true, colors: { skin: '#e9e4dc', hair: '#e9e4dc', top: '#dcd7cf', skirt: '#cfcac1', shoe: '#cfcac1', shoeAccent: '#cfcac1', sock: '#e9e4dc', blush: '#e9e4dc' } };
export const CAT_SLOTS = ['hat', 'neck', 'face'];

// a person's look: their base, with whatever they're wearing on top
export function dressLook(base, wear = {}) {
  const look = { ...base, colors: { ...(base.colors || {}) } };
  const t = CLOTHES[wear.top]?.top;
  if (t) {
    look.colors.top = t.color;
    look.shortSleeves = t.sleeves === 'short';
    look.topPrint = t.print ? { kind: t.print, ink: t.ink } : null;
  }
  const b = CLOTHES[wear.bottom]?.bottom;
  if (b) {
    look.colors.skirt = b.color;
    look.pants = b.cut === 'pants' || b.cut === 'shorts';
    look.shorts = b.cut === 'shorts';
    look.bottomPrint = b.print ? { kind: b.print, ink: b.ink } : null;
  }
  const s = CLOTHES[wear.shoes]?.shoes;
  if (s) {
    look.colors.shoe = s.color;
    look.colors.shoeAccent = s.accent;
    look.shoeKind = s.kind || 'sneaker';
  }
  const h = CLOTHES[wear.hat]?.hat;
  look.hat = h || null;
  return look;
}

// prints on a top / skirt: a small canvas texture tiled round the capsule
const printCache = new Map();
export function printTexture(base, p) {
  const key = `${base}|${p.kind}|${p.ink}`;
  if (printCache.has(key)) return printCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = p.ink;
  let rep = [3, 2];
  if (p.kind === 'stripe') { for (let y = 0; y < 64; y += 10) g.fillRect(0, y, 64, 4); rep = [1, 3]; }
  if (p.kind === 'check') {
    g.globalAlpha = 0.55;
    for (let x = 0; x < 64; x += 32) g.fillRect(x, 0, 14, 64);
    for (let y = 0; y < 64; y += 32) g.fillRect(0, y, 64, 14);
    g.globalAlpha = 1;
    g.fillRect(20, 0, 2, 64);
    g.fillRect(0, 20, 64, 2);
    rep = [3, 2];
  }
  if (p.kind === 'flower') {
    for (const [x, y] of [[12, 12], [44, 20], [24, 44], [54, 52], [6, 38]]) {
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.2, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#fff6d8';
      g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = p.ink;
    }
    rep = [3, 2];
  }
  if (p.kind === 'band') { g.fillRect(0, 22, 64, 14); rep = [1, 1]; }
  if (p.kind === 'placket') { g.fillRect(30, 0, 4, 64); for (let y = 6; y < 64; y += 14) { g.beginPath(); g.arc(32, y, 2.6, 0, Math.PI * 2); g.fill(); } rep = [1, 1]; }
  if (p.kind === 'track') { g.fillRect(0, 0, 4, 64); g.fillRect(8, 0, 4, 64); rep = [4, 1]; }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  printCache.set(key, t);
  return t;
}

// a hat on a person's head (head-space units: the skull is ~0.85 round)
export function personHat(h) {
  const g = new THREE.Group();
  const mat = toon(h.color);
  const mk = (geo, x, y, z, m = mat) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; withOutline(o, 0.025); g.add(o); return o; };
  if (h.kind === 'cap') {
    mk(new THREE.SphereGeometry(0.95, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 0.22, 0).scale.set(1.04, 0.85, 1.02);
    const brim = mk(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 18, 1, false, -Math.PI / 2, Math.PI), 0, 0.26, 0.6);
    brim.scale.set(1, 1, 0.9);
  } else if (h.kind === 'bucket') {
    mk(new THREE.CylinderGeometry(0.72, 0.92, 0.6, 20), 0, 0.62, 0);
    mk(new THREE.CylinderGeometry(1.28, 1.28, 0.05, 24), 0, 0.33, 0);
  } else if (h.kind === 'straw') {
    // 斗笠: a wide shallow cone
    mk(new THREE.ConeGeometry(1.6, 0.75, 24), 0, 0.82, 0);
    mk(new THREE.TorusGeometry(1.0, 0.03, 6, 20), 0, 0.5, 0, toon('#8a6a3a')).rotation.x = Math.PI / 2;
  } else {
    mk(new THREE.SphereGeometry(0.93, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 0.2, 0);
    mk(new THREE.TorusGeometry(0.88, 0.1, 8, 24), 0, 0.28, 0).rotation.x = Math.PI / 2;
  }
  return g;
}

// ---- the cat's accessories, on its head ----
export function catWear(head) {
  const root = new THREE.Group();
  head.add(root);
  const parts = { hat: null, neck: null, face: null };
  function make(id) {
    const it = CAT_WEAR[id];
    const g = new THREE.Group();
    const mat = toon(it.color);
    const mk = (geo, x, y, z, m = mat, outline = 0.02) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; if (outline) withOutline(o, outline); g.add(o); return o; };
    switch (id) {
      case 'catBandana': {
        mk(new THREE.TorusGeometry(0.32, 0.05, 6, 18), 0, -0.36, 0.02).rotation.x = Math.PI / 2 - 0.25;
        const tri = mk(new THREE.ConeGeometry(0.22, 0.34, 3), 0, -0.48, 0.3);
        tri.rotation.set(Math.PI + 0.35, 0, 0);
        tri.scale.set(1, 1, 0.35);
        break;
      }
      case 'catBell': {
        mk(new THREE.TorusGeometry(0.32, 0.045, 6, 18), 0, -0.36, 0.02).rotation.x = Math.PI / 2 - 0.25;
        mk(new THREE.SphereGeometry(0.08, 10, 8), 0, -0.47, 0.34, toon('#e6b422'));
        break;
      }
      case 'catBowtie': {
        for (const sd of [-1, 1]) { const w = mk(new THREE.ConeGeometry(0.1, 0.2, 4), sd * 0.1, -0.4, 0.34); w.rotation.z = sd * Math.PI / 2; w.scale.set(1, 1, 0.5); }
        mk(new THREE.SphereGeometry(0.05, 8, 6), 0, -0.4, 0.37);
        break;
      }
      case 'catScarf': {
        const ring = mk(new THREE.TorusGeometry(0.33, 0.09, 8, 20), 0, -0.37, 0.02);
        ring.rotation.x = Math.PI / 2 - 0.25;
        const tail = mk(new THREE.BoxGeometry(0.14, 0.38, 0.06), 0.16, -0.55, 0.3);
        tail.rotation.z = 0.2;
        break;
      }
      case 'catBeret': {
        const b = mk(new THREE.SphereGeometry(0.36, 18, 10), 0.05, 0.42, -0.06);
        b.scale.set(1, 0.32, 0.95);
        b.rotation.z = -0.2;
        mk(new THREE.CylinderGeometry(0.02, 0.03, 0.07, 6), 0.06, 0.53, -0.06);
        break;
      }
      case 'catBeanie': {
        mk(new THREE.SphereGeometry(0.3, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 0.33, -0.06);
        mk(new THREE.TorusGeometry(0.29, 0.05, 6, 18), 0, 0.34, -0.06).rotation.x = Math.PI / 2;
        mk(new THREE.SphereGeometry(0.09, 10, 8), 0, 0.66, -0.06, toon('#f4f2ec'));
        break;
      }
      case 'catStraw': {
        mk(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 24), 0, 0.38, -0.04);
        mk(new THREE.CylinderGeometry(0.26, 0.3, 0.2, 16), 0, 0.48, -0.04);
        mk(new THREE.CylinderGeometry(0.305, 0.305, 0.05, 16), 0, 0.42, -0.04, toon('#b8473a'), 0);
        break;
      }
      case 'catFlowers': {
        const cols = ['#f3a6b8', '#f7e27a', '#ffffff', '#b6d7f0'];
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          mk(new THREE.SphereGeometry(0.07, 8, 6), Math.cos(a) * 0.36, 0.34 + Math.sin(a) * 0.04, -0.05 + Math.sin(a) * 0.32, toon(cols[k % 4]), 0);
        }
        mk(new THREE.TorusGeometry(0.36, 0.025, 6, 24), 0, 0.33, -0.05, toon('#6f9a55'), 0).rotation.x = Math.PI / 2;
        break;
      }
      case 'catCrown': {
        const gold = toon('#e6b422');
        mk(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 14, 1, true), 0, 0.5, -0.04, gold).material.side = THREE.DoubleSide;
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; mk(new THREE.ConeGeometry(0.05, 0.12, 4), Math.cos(a) * 0.19, 0.61, -0.04 + Math.sin(a) * 0.19, gold, 0); }
        mk(new THREE.SphereGeometry(0.04, 8, 6), 0, 0.52, 0.17, toon('#c0392b'), 0);
        break;
      }
      case 'catGradCap': {
        // a mortarboard: a soft skull cap between the ears, the flat square board on top (square to
        // the face, narrow enough that the ears stay outside it), a button in the middle and a gold
        // tassel draped to the front-right corner and hanging over the edge
        const cap = new THREE.Group();
        cap.position.set(0, 0.43, -0.05);
        cap.rotation.set(-0.1, 0, -0.06);
        g.add(cap);
        const gold = toon('#e6b422');
        const add = (o, outline = 0.02) => { o.castShadow = true; if (outline) withOutline(o, outline); cap.add(o); return o; };
        const skull = add(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.17, 18), mat));
        skull.scale.z = 0.92;
        const board = add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.6), mat));
        board.position.y = 0.105;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 10), gold), 0).position.y = 0.137;
        // the cord across the board to the corner, then down over the edge
        const run = Math.hypot(0.26, 0.26);
        const cord = add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, run, 5), gold), 0);
        cord.position.set(0.13, 0.135, 0.13);
        cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 1).normalize());
        const drop = add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), gold), 0);
        drop.position.set(0.27, 0.05, 0.27);
        const tassel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.05, 0.14, 8), gold), 0.012);
        tassel.position.set(0.27, -0.09, 0.27);
        break;
      }
      case 'catRound': {
        for (const sd of [-1, 1]) mk(new THREE.TorusGeometry(0.13, 0.02, 6, 18), sd * 0.2, 0.0, 0.47, mat, 0).rotation.y = sd * 0.3;
        mk(new THREE.BoxGeometry(0.12, 0.02, 0.02), 0, 0.02, 0.5, mat, 0);
        break;
      }
      case 'catShades': {
        for (const sd of [-1, 1]) { const l = mk(new THREE.CircleGeometry(0.14, 16), sd * 0.2, 0.0, 0.485, new THREE.MeshBasicMaterial({ color: '#1c1c1e' }), 0); l.rotation.y = sd * 0.3; l.scale.y = 0.8; }
        mk(new THREE.BoxGeometry(0.62, 0.03, 0.02), 0, 0.06, 0.48, mat, 0);
        break;
      }
      default: break;
    }
    return g;
  }
  function set(wear = {}) {
    for (const slot of CAT_SLOTS) {
      if (parts[slot]) { root.remove(parts[slot]); parts[slot] = null; }
      const id = wear[slot];
      if (id && CAT_WEAR[id]) { parts[slot] = make(id); root.add(parts[slot]); }
    }
  }
  return { set, root, hideHat: (on) => { if (parts.hat) parts.hat.visible = !on; }, make };
}
