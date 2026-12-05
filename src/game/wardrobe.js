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
//
// 穿搭區塊 (James 2026-12-05 「總共有 頭 面部 身體衣服 褲子（裙子） 鞋子 … 如果是連身裙 會是一次涵蓋
// 衣服跟褲子區塊」): a person has five regions, hat / face / top / bottom / shoes, in that order.
//   * face: what sits on the face. For now eyewear from 2F 慢慢眼鏡行 (`shop: 'glasses'`, a `face`
//     payload { kind, color }); the cat's eyewear is the same shapes on its own head (`eyewear`).
//   * a one-piece (`onepiece: 'skirt' | 'pants' | 'shorts'`) is a `top` that also fills the bottom
//     region: wearing it takes the bottom off, and picking a bottom takes the one-piece off
//     (`putOn` below keeps the two in step).

export const STYLE_NAMES = { us: '美式', jp: '日式', tw: '台式' };
export const SLOT_NAMES = { hat: '頭部', face: '面部', top: '衣服', bottom: '褲子（裙子）', shoes: '鞋子', neck: '脖子' };
// where a piece is sold, for the hints
export const shopOf = (c) => (c.spot ? '祕密景點' : c.shop === 'glasses' ? '慢慢眼鏡行' : c.shop === 'shoes' ? '鞋店' : `${STYLE_NAMES[c.style]}服飾`);

export const CLOTHES = {
  // ---- 美式 ----
  usTee: { name: '寬版素T（白）', style: 'us', slot: 'top', price: 30, top: { color: '#f3f1ec', sleeves: 'short' }, desc: '洗到有點軟的厚磅白T。' },
  usFlannel: { name: '格紋法蘭絨襯衫', style: 'us', slot: 'top', price: 55, top: { color: '#b2392f', print: 'check', ink: '#2a2226', sleeves: 'long' }, desc: '紅黑格紋，秋天必備。' },
  usCollege: { name: '大學T（藏青）', style: 'us', slot: 'top', price: 48, top: { color: '#2c3a58', print: 'band', ink: '#e8e2d2', sleeves: 'long' }, desc: '胸前一條米白色寬條紋。' },
  usJeans: { name: '直筒牛仔褲', style: 'us', slot: 'bottom', price: 60, bottom: { color: '#3e5c86', cut: 'pants' }, desc: '洗得剛剛好的藍。' },
  usCargo: { name: '工裝短褲', style: 'us', slot: 'bottom', price: 42, bottom: { color: '#9a8a66', cut: 'shorts' }, desc: '口袋很多，可以裝小魚乾。' },
  usDenimSkirt: { name: '牛仔短裙', style: 'us', slot: 'bottom', price: 45, fit: 'f', bottom: { color: '#4a6a94', cut: 'skirt' }, desc: 'A 字版型，配白T。' },
  usBoiler: { name: '連身工作服（丹寧）', style: 'us', slot: 'top', onepiece: 'pants', price: 98, top: { color: '#4f6f9a', sleeves: 'short' }, desc: '上衣和褲子連在一起，修車、種菜都帥。' },
  usShirtDress: { name: '格紋襯衫洋裝', style: 'us', slot: 'top', onepiece: 'skirt', fit: 'f', price: 92, top: { color: '#3f6b52', print: 'check', ink: '#1f2a24', sleeves: 'long' }, desc: '一件就出門，綠格紋。' },
  usCap: { name: '棒球帽（藏青）', style: 'us', slot: 'hat', price: 35, hat: { kind: 'cap', color: '#26324e' }, desc: '素面，沒有字。' },
  // ---- 日式 ----
  jpLinen: { name: '亞麻襯衫（燕麥色）', style: 'jp', slot: 'top', price: 78, top: { color: '#dcd0b8', sleeves: 'long' }, desc: '透氣的亞麻，皺皺的才好看。' },
  jpBorder: { name: '條紋針織衫', style: 'jp', slot: 'top', price: 70, top: { color: '#f1ede4', print: 'stripe', ink: '#2c3a58', sleeves: 'long' }, desc: '藏青細條紋，海邊小鎮的感覺。' },
  jpCardigan: { name: '開襟針織外套（苔綠）', style: 'jp', slot: 'top', price: 88, top: { color: '#6f7a4c', print: 'placket', ink: '#e6dcc6', sleeves: 'long' }, desc: '一排木頭釦子。' },
  jpWide: { name: '寬褲（卡其）', style: 'jp', slot: 'bottom', price: 82, bottom: { color: '#c7b18c', cut: 'pants' }, desc: '走路會飄的寬褲。' },
  jpPleats: { name: '百褶長裙（橄欖綠）', style: 'jp', slot: 'bottom', price: 90, fit: 'f', bottom: { color: '#7d8150', cut: 'skirt' }, desc: '走起來一褶一褶的。' },
  jpDress: { name: '亞麻連身裙（霧藍）', style: 'jp', slot: 'top', onepiece: 'skirt', fit: 'f', price: 150, top: { color: '#8fa6b8', sleeves: 'long' }, desc: '寬寬的版型，風吹過來很舒服。' },
  jpJinbei: { name: '甚平（藏青細條）', style: 'jp', slot: 'top', onepiece: 'shorts', price: 120, top: { color: '#2c3a58', print: 'stripe', ink: '#51618a', sleeves: 'short' }, desc: '夏天在家穿的一整套，短袖短褲。' },
  jpBucket: { name: '漁夫帽（米色）', style: 'jp', slot: 'hat', price: 58, hat: { kind: 'bucket', color: '#ddd2bd' }, desc: '軟軟的，可以折進包包。' },
  // ---- 台式 ----
  twUndershirt: { name: '白色汗衫', style: 'tw', slot: 'top', price: 12, top: { color: '#fbfbf8', sleeves: 'short' }, desc: '阿公也穿這件。夏天最涼。' },
  twAloha: { name: '花襯衫', style: 'tw', slot: 'top', price: 28, top: { color: '#2f7f8f', print: 'flower', ink: '#f2c94c', sleeves: 'short' }, desc: '去海邊、去喝喜酒都可以。' },
  twTrack: { name: '復古運動外套', style: 'tw', slot: 'top', price: 32, top: { color: '#21407a', print: 'track', ink: '#f6f4ee', sleeves: 'long' }, desc: '袖子兩條白線，國中體育課的回憶。' },
  twShorts: { name: '運動短褲（藍）', style: 'tw', slot: 'bottom', price: 15, bottom: { color: '#2a54a8', cut: 'shorts' }, desc: '鬆緊帶褲頭，舒服到不想換。' },
  twFloral: { name: '碎花裙', style: 'tw', slot: 'bottom', price: 26, fit: 'f', bottom: { color: '#e9c6c6', cut: 'skirt', print: 'flower', ink: '#c0504d' }, desc: '菜市場買的，但是很好看。' },
  twTrackPants: { name: '運動長褲（藏青）', style: 'tw', slot: 'bottom', price: 22, bottom: { color: '#1f2c4a', cut: 'pants' }, desc: '兩側白線，在家穿最對。' },
  twFlowerDress: { name: '碎花洋裝', style: 'tw', slot: 'top', onepiece: 'skirt', fit: 'f', price: 36, top: { color: '#f3e3c8', print: 'flower', ink: '#d2667a', sleeves: 'short' }, desc: '阿嬤說這件最襯膚色。' },
  // 祕密景點的限定款 (James 2026-12-05): not sold (shop 'spot' matches no counter); found in the secret places
  spPawTee: { name: '貓掌印花T', slot: 'top', shop: 'spot', spot: true, gift: true, price: 0, top: { color: '#fbe3ea', print: 'paw', ink: '#e98aa5', sleeves: 'short' }, desc: '粉粉的，印滿了小貓掌。' },
  spCatEars: { name: '貓耳毛帽', slot: 'hat', shop: 'spot', spot: true, gift: true, price: 0, hat: { kind: 'catEar', color: '#f3e6d0' }, desc: '戴上去就跟小咪一樣有耳朵了。' },
  spStarDress: { name: '星星洋裝', slot: 'top', onepiece: 'skirt', fit: 'f', shop: 'spot', spot: true, gift: true, price: 0, top: { color: '#34407a', print: 'dot', ink: '#f6d27a', sleeves: 'short' }, desc: '深藍色的布上灑滿小星星，像淡水的夜空。' },
  spBunnySlippers: { name: '兔兔拖鞋', slot: 'shoes', shop: 'spot', spot: true, gift: true, price: 0, shoes: { color: '#fbe9ef', accent: '#f3a6b8', kind: 'slipper' }, desc: '毛茸茸的，走路沒有聲音。' },
  twStraw: { name: '斗笠', style: 'tw', slot: 'hat', price: 18, hat: { kind: 'straw', color: '#d9b878' }, desc: '種菜的時候戴，遮陽一流。' },
  // ---- 鞋店 ----
  shCanvas: { name: '白色帆布鞋', style: 'us', slot: 'shoes', shop: 'shoes', price: 40, shoes: { color: '#f4f2ec', accent: '#d8d2c4' }, desc: '百搭，髒了也好看。' },
  shRunner: { name: '螢光跑鞋', style: 'us', slot: 'shoes', shop: 'shoes', price: 95, shoes: { color: '#e6ec4a', accent: '#2b2d33' }, desc: '穿上去好像跑得比較快。' },
  shLoafer: { name: '咖啡色樂福鞋', style: 'jp', slot: 'shoes', shop: 'shoes', price: 120, shoes: { color: '#6b4128', accent: '#4a2c1a', kind: 'loafer' }, desc: '皮的，要記得上油。' },
  shGeta: { name: '木屐', style: 'jp', slot: 'shoes', shop: 'shoes', price: 70, shoes: { color: '#c79a68', accent: '#b2392f', kind: 'slipper' }, desc: '夏日祭典限定的聲音。' },
  shBlueWhite: { name: '藍白拖', style: 'tw', slot: 'shoes', shop: 'shoes', price: 10, shoes: { color: '#f4f2ec', accent: '#2a54a8', kind: 'slipper' }, desc: '台灣之光。' },
  shRain: { name: '黃色雨鞋', style: 'tw', slot: 'shoes', shop: 'shoes', price: 25, shoes: { color: '#f0c419', accent: '#f0c419', kind: 'boot' }, desc: '下雨天去菜園。' },
  shBlack: { name: '黑色休閒鞋', style: 'us', slot: 'shoes', shop: 'shoes', price: 65, shoes: { color: '#25262a', accent: '#3b3b3e' }, desc: '上班也能穿。' },
  // ---- 慢慢眼鏡行 (James 2026-12-05): the face region ----
  fcRound: { name: '圓框眼鏡（金）', slot: 'face', shop: 'glasses', price: 60, face: { kind: 'round', color: '#b98b3a' }, desc: '細細的金屬圓框，文青必備。' },
  fcSquare: { name: '黑框眼鏡', slot: 'face', shop: 'glasses', price: 55, face: { kind: 'square', color: '#232428' }, desc: '粗黑框，看起來很認真。' },
  fcCatEye: { name: '貓眼眼鏡（酒紅）', slot: 'face', shop: 'glasses', price: 75, face: { kind: 'catEye', color: '#9a2f45' }, desc: '眼尾往上翹，復古又俏皮。' },
  fcShades: { name: '墨鏡', slot: 'face', shop: 'glasses', price: 90, face: { kind: 'shades', color: '#1c1c1e' }, desc: '戴上去就是大明星。' },
  fcHeart: { name: '愛心墨鏡', slot: 'face', shop: 'glasses', price: 85, face: { kind: 'heart', color: '#e85a8a' }, desc: '粉紅色愛心鏡片，拍照專用。' },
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
  catRound: { name: '小圓框眼鏡', slot: 'face', eyewear: 'round', price: 45, color: '#3a3a3a', desc: '看起來很會讀書。' },
  catShades: { name: '小墨鏡', slot: 'face', eyewear: 'shades', price: 55, color: '#1c1c1e', desc: '酷貓。騎車限定。' },
  // (James 2026-12-05) more for the face, from 慢慢眼鏡行
  catSquare: { name: '小黑框眼鏡', slot: 'face', eyewear: 'square', price: 40, color: '#232428', desc: '戴上去像在審公文。' },
  catCatEye: { name: '小貓眼眼鏡', slot: 'face', eyewear: 'catEye', price: 50, color: '#9a2f45', desc: '貓戴貓眼眼鏡，天經地義。' },
  catHeart: { name: '小愛心墨鏡', slot: 'face', eyewear: 'heart', price: 60, color: '#e85a8a', desc: '粉紅色愛心鏡片，跟拉拉一人一副。' },
  // 學士帽 (James 2026-12-04): not sold anywhere; one was mailed to every save. `gift` keeps it out
  // of the shops.
  // 明星墨鏡 (James 2026-12-05 「全服發放一副墨鏡，貓用的」): mailed to every save, not sold
  catGoldShades: { name: '金框明星墨鏡', slot: 'face', eyewear: 'shades', price: 0, gift: true, color: '#d4a63a', desc: '營運團隊寄來的金框墨鏡。戴上它，走在路上大家都會多看兩眼。' },
  catGradCap: { name: '學士帽', slot: 'hat', price: 0, gift: true, color: '#23262f', desc: '營運團隊寄來的畢業禮物。戴上它，今天也是很會讀書的一天。' },
  // 祕密景點的限定款 (James 2026-12-05: 「服裝（另外製作的特殊款，盡量可愛一點）」): not sold; found in the secret places
  catLeaf: { name: '葉子小帽', slot: 'hat', price: 0, gift: true, spot: true, color: '#7fbf5a', desc: '祕密花園撿到的大葉子，戴在頭上剛剛好遮太陽。' },
  catBunny: { name: '兔耳髮箍', slot: 'hat', price: 0, gift: true, spot: true, color: '#fbe9ef', desc: '貓戴兔耳朵，四隻耳朵一起動。' },
  catSakura: { name: '櫻花髮夾', slot: 'hat', price: 0, gift: true, spot: true, color: '#f6b8c8', desc: '兩朵小櫻花夾在耳朵旁邊，春天限定的可愛。' },
  catCape: { name: '小英雄披風', slot: 'neck', price: 0, gift: true, spot: true, color: '#d8505a', desc: '紅色小披風，跑起來會飄。巷弄小英雄出動！' },
  catFishBib: { name: '小魚圍兜', slot: 'neck', price: 0, gift: true, spot: true, color: '#8fc6e8', desc: '繡著一條小魚的圍兜。吃罐罐不怕弄髒。' },
};

export const PERSON_SLOTS = ['hat', 'face', 'top', 'bottom', 'shoes'];
// a plain shop mannequin: everything a soft grey except the piece on show
export const MANNEQUIN = { shortHair: true, pants: true, colors: { skin: '#e9e4dc', hair: '#e9e4dc', top: '#dcd7cf', skirt: '#cfcac1', shoe: '#cfcac1', shoeAccent: '#cfcac1', sock: '#e9e4dc', blush: '#e9e4dc' } };
export const CAT_SLOTS = ['hat', 'face', 'neck'];

// put a piece on (or, id null, take off what is in `slot`): a one-piece and a bottom never go
// together. `wear` is one person's { hat, face, top, bottom, shoes }.
export function putOn(wear, slot, id) {
  if (slot === 'bottom' && CLOTHES[wear.top]?.onepiece) delete wear.top; // any change down there takes the one-piece off
  if (id) wear[slot] = id; else delete wear[slot];
  if (CLOTHES[wear.top]?.onepiece) delete wear.bottom;
  return wear;
}

// a person's look: their base, with whatever they're wearing on top
export function dressLook(base, wear = {}) {
  const look = { ...base, colors: { ...(base.colors || {}) } };
  const t = CLOTHES[wear.top]?.top;
  if (t) {
    look.colors.top = t.color;
    look.shortSleeves = t.sleeves === 'short';
    look.topPrint = t.print ? { kind: t.print, ink: t.ink } : null;
  }
  const one = CLOTHES[wear.top]?.onepiece;
  look.onepiece = !!one;
  const b = CLOTHES[wear.bottom]?.bottom;
  if (one) {
    // the same cloth all the way down
    look.colors.skirt = t.color;
    look.pants = one !== 'skirt';
    look.shorts = one === 'shorts';
    look.bottomPrint = look.topPrint;
  } else if (b) {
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
  // something on the face: 高市長's own clear frames come off while it is on
  const f = CLOTHES[wear.face]?.face;
  look.face = f || null;
  if (f) look.glasses = false;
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
  if (p.kind === 'paw') {
    // little cat paws: a pad and four toes
    for (const [x, y] of [[14, 14], [46, 22], [26, 46], [56, 54]]) {
      g.beginPath(); g.ellipse(x, y + 2, 4.5, 3.6, 0, 0, Math.PI * 2); g.fill();
      for (const [dx, dy] of [[-5, -4], [-2, -7], [2, -7], [5, -4]]) { g.beginPath(); g.arc(x + dx, y + dy, 1.8, 0, Math.PI * 2); g.fill(); }
    }
    rep = [3, 2];
  }
  if (p.kind === 'dot') {
    // tiny stars (five-pointed), scattered
    const star = (x, y, r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5; const rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
    for (const [x, y, r] of [[10, 10, 4], [40, 16, 3], [26, 34, 4.5], [54, 40, 3], [12, 52, 3.5], [44, 58, 4]]) star(x, y, r);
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

// ---- eyewear (James 2026-12-05 面部裝飾): one set of shapes for people and for the cat. P says
// where that head's eyes are, how big a lens is and how thick the frame. In head space, facing +z.
const FACE_P = {
  person: { ex: 0.28, ey: -0.03, ez: 0.86, r: 0.19, yaw: 0.3, t: 0.03, arm: [0.84, 0.3] }, // (the arm ends inside the short hair: further out it came back through it as a loose dash)
  cat: { ex: 0.2, ey: 0, ez: 0.48, r: 0.13, yaw: 0.3, t: 0.02, arm: null },
};
let heartGeo = null;
function heart() {
  if (heartGeo) return heartGeo;
  const s = new THREE.Shape(); // about 2 wide, centred
  s.moveTo(0, -0.9);
  s.bezierCurveTo(-1.6, 0.1, -0.9, 1.2, 0, 0.45);
  s.bezierCurveTo(0.9, 1.2, 1.6, 0.1, 0, -0.9);
  heartGeo = new THREE.ShapeGeometry(s, 10);
  return heartGeo;
}
export function eyewear(kind, color, who = 'person') {
  const P = FACE_P[who];
  const { r, t } = P;
  const g = new THREE.Group();
  const frame = toon(color);
  const dark = new THREE.MeshBasicMaterial({ color: '#1c1c1e', side: THREE.DoubleSide }); // (seen from behind too)
  const tinted = kind === 'shades' || kind === 'heart';
  for (const sd of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(sd * P.ex, P.ey, P.ez);
    eye.rotation.y = sd * P.yaw;
    g.add(eye);
    const put = (geo, x, y, z, m = frame) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); eye.add(o); return o; };
    if (kind === 'round') put(new THREE.TorusGeometry(r, t, 6, 20), 0, 0, 0).scale.set(1.12, 0.95, 1);
    else if (kind === 'square') {
      const w = r * 2.25;
      const h = r * 1.6;
      const k = t * 1.7;
      put(new THREE.BoxGeometry(w + k, k, k), 0, h / 2, 0);
      put(new THREE.BoxGeometry(w + k, k, k), 0, -h / 2, 0);
      put(new THREE.BoxGeometry(k, h, k), -w / 2, 0, 0);
      put(new THREE.BoxGeometry(k, h, k), w / 2, 0, 0);
    } else if (kind === 'catEye') {
      put(new THREE.TorusGeometry(r, t * 1.3, 6, 20), 0, 0, 0).scale.set(1.2, 0.8, 1);
      // the upswept corner
      const wing = put(new THREE.ConeGeometry(t * 2.6, r * 0.95, 4), sd * r * 1.22, r * 0.72, 0);
      wing.rotation.z = -sd * 0.95;
      wing.scale.z = 0.45;
    } else if (kind === 'shades') {
      put(new THREE.CircleGeometry(r * 1.12, 18), 0, 0, 0, dark).scale.y = 0.84;
      put(new THREE.TorusGeometry(r * 1.12, t * 0.8, 6, 20), 0, 0, 0).scale.y = 0.84;
    } else if (kind === 'heart') {
      const rim = put(heart(), 0, -r * 0.05, -0.004, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), side: THREE.DoubleSide }));
      rim.scale.setScalar(r * 1.22);
      const lens = put(heart(), 0, -r * 0.05, 0, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      lens.scale.setScalar(r * 1.02);
    }
    // the arm, from the outer edge back into the hair (people only: the cat's sit on its nose)
    if (P.arm) {
      const ax = sd * (P.ex + r * Math.cos(P.yaw));
      const az = P.ez - r * Math.sin(P.yaw);
      const dx = sd * P.arm[0] - ax;
      const dz = P.arm[1] - az;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(t, t, Math.hypot(dx, dz)), frame);
      arm.position.set(ax + dx / 2, P.ey + (tinted ? r * 0.3 : 0), az + dz / 2);
      arm.rotation.y = Math.atan2(dx, dz);
      g.add(arm);
    }
  }
  // across the nose: sunglasses have a bar along the top, the others a short bridge
  const bz = P.ez + r * Math.sin(P.yaw) * 0.85;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(tinted ? 2 * P.ex : 2 * (P.ex - r) + r * 0.5, t * (tinted ? 1.4 : 1), t), frame);
  bridge.position.set(0, P.ey + (tinted ? r * 0.42 : r * 0.12), bz);
  g.add(bridge);
  return g;
}
// what a person has on the face (look.face)
export const personFace = (f) => eyewear(f.kind, f.color, 'person');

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
  } else if (h.kind === 'catEar') {
    // a soft beanie with two cat ears (pink inside)
    mk(new THREE.SphereGeometry(0.93, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 0.2, 0);
    for (const s of [-1, 1]) {
      const ear = mk(new THREE.ConeGeometry(0.3, 0.5, 4), s * 0.5, 1.0, 0);
      ear.rotation.z = -s * 0.3;
      const inner = mk(new THREE.ConeGeometry(0.17, 0.3, 4), s * 0.5, 0.98, 0.1, toon('#f3a6b8'));
      inner.rotation.z = -s * 0.3;
    }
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
    if (it.eyewear) { g.add(eyewear(it.eyewear, it.color, 'cat')); return g; }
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
      case 'catLeaf': {
        const leaf = mk(new THREE.SphereGeometry(0.42, 12, 8), 0, 0.42, -0.04);
        leaf.scale.set(1, 0.12, 0.75);
        leaf.rotation.z = 0.15;
        mk(new THREE.CylinderGeometry(0.015, 0.02, 0.2, 5), 0.02, 0.52, -0.04, toon('#5f8f3a'), 0);
        mk(new THREE.BoxGeometry(0.6, 0.01, 0.02), 0, 0.47, -0.04, toon('#5f9a4a'), 0);
        break;
      }
      case 'catBunny': {
        mk(new THREE.TorusGeometry(0.33, 0.025, 6, 20, Math.PI), 0, 0.28, -0.05, toon('#f3a6b8'), 0).rotation.y = Math.PI / 2;
        for (const s of [-1, 1]) {
          const e = mk(new THREE.SphereGeometry(0.1, 10, 8), s * 0.12, 0.72, -0.05);
          e.scale.set(0.9, 2.8, 0.6);
          e.rotation.z = -s * 0.15;
          const inner = mk(new THREE.SphereGeometry(0.06, 8, 6), s * 0.12, 0.72, 0.0, toon('#f3a6b8'), 0);
          inner.scale.set(0.8, 2.8, 0.4);
          inner.rotation.z = -s * 0.15;
        }
        break;
      }
      case 'catSakura': {
        for (const s of [-1, 1]) {
          const cx = s * 0.3;
          for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; mk(new THREE.SphereGeometry(0.05, 8, 6), cx + Math.cos(a) * 0.06, 0.36 + Math.sin(a) * 0.06, 0.12, mat, 0); }
          mk(new THREE.SphereGeometry(0.03, 6, 5), cx, 0.36, 0.15, toon('#f7e27a'), 0);
        }
        break;
      }
      case 'catCape': {
        mk(new THREE.TorusGeometry(0.32, 0.04, 6, 18), 0, -0.36, 0.02).rotation.x = Math.PI / 2 - 0.25;
        const cape = mk(new THREE.BoxGeometry(0.62, 0.05, 0.7), 0, -0.42, -0.4);
        cape.rotation.x = 0.35;
        mk(new THREE.SphereGeometry(0.05, 8, 6), 0, -0.44, 0.33, toon('#e6b422'), 0);
        break;
      }
      case 'catFishBib': {
        mk(new THREE.TorusGeometry(0.32, 0.035, 6, 18), 0, -0.36, 0.02).rotation.x = Math.PI / 2 - 0.25;
        const bib = mk(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14, 1, false, 0, Math.PI), 0, -0.5, 0.3);
        bib.rotation.set(Math.PI / 2 - 0.3, 0, Math.PI);
        const fish = mk(new THREE.SphereGeometry(0.05, 8, 6), 0, -0.55, 0.35, toon('#f08a3a'), 0);
        fish.scale.set(1.8, 0.8, 0.5);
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
