import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, withOutline, withNormalOutline, outlineMat, markOutline } from '../parts.js';
import { bodyU } from '../body.js';
import { COLLAR } from '../rig.js';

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
  catBeret: { name: '貝雷帽', slot: 'hat', price: 32, color: '#b8473a', coversEars: true, desc: '畫家貓。' },
  catBeanie: { name: '毛球毛帽', slot: 'hat', price: 30, color: '#7aa6c8', desc: '頂端有一顆毛球。' },
  catStraw: { name: '小草帽', slot: 'hat', price: 26, color: '#e6c77f', coversEars: true, desc: '耳朵從帽沿兩邊鑽出來。' },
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
// a plain shop mannequin: everything a soft grey except the piece on show (`still`: it never
// moves or changes its face, so lala.buildPerson leaves out everything that is only there for that)
export const MANNEQUIN = { shortHair: true, bald: true, still: true, pants: true, colors: { skin: '#e9e4dc', hair: '#e9e4dc', top: '#dcd7cf', skirt: '#cfcac1', shoe: '#cfcac1', shoeAccent: '#cfcac1', sock: '#e9e4dc', blush: '#e9e4dc' } };
export const CAT_SLOTS = ['hat', 'face', 'neck'];

// put a piece on (or, id null, take off what is in `slot`): a one-piece and a bottom never go
// together. `wear` is one person's { hat, face, top, bottom, shoes }.
export function putOn(wear, slot, id) {
  if (slot === 'bottom' && CLOTHES[wear.top]?.onepiece) delete wear.top; // any change down there takes the one-piece off
  if (id) wear[slot] = id; else delete wear[slot];
  if (CLOTHES[wear.top]?.onepiece) delete wear.bottom;
  return wear;
}

// did `after` put on a piece that was not on in `before`? (not: took one off, or nothing changed)
export const putOnNew = (before, after) => PERSON_SLOTS.some((slot) => after[slot] && CLOTHES[after[slot]] && after[slot] !== before[slot]);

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
  c.width = c.height = 128; // (drawn in 64 units at twice the size: the flowers were a blur close up)
  const g = c.getContext('2d');
  g.scale(2, 2);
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
  person: { ex: 0.28, ey: -0.02, ez: 0.86, r: 0.19, yaw: 0.3, t: 0.03, arm: true }, // (a little up the face, so the blush shows under the frames)
  cat: { ex: 0.2, ey: 0, ez: 0.48, r: 0.13, yaw: 0.3, t: 0.02, arm: [[0.455, 0.3], [0.555, 0.15], [0.582, -0.03]] }, // (the arm bends twice to lie along the round head, a finger off it, back to its widest point: with one bend it stood off the cheek and showed from behind as a hook)
};
// An arm of a pair of glasses: from the outer edge of a rim (xr across, zr forward, at height y,
// on side sd) round the head to the ear, close to the skin and in under the hair (2026-12-05: it
// was a straight bar that stood off the cheek and stopped short of the ear).
export function templeArm(sd, xr, zr, y, t, mat) {
  const a = 0.885; // half across the head at the ears
  const b = zr / Math.sqrt(Math.max(0.05, 1 - (xr / a) ** 2));
  const u1 = Math.acos(Math.min(1, xr / a)); // at the rim (0 is the ear)
  const u0 = 0.05;
  const g = new THREE.Group();
  g.scale.set(a, 1, b);
  g.position.y = y;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(1, (t * 0.55) / 0.9, 4, 10, u1 - u0).rotateX(Math.PI / 2), mat);
  arc.rotation.y = sd > 0 ? -u0 : -(Math.PI - u1);
  g.add(arc);
  return g;
}
let heartGeo = null;
function heart() {
  if (heartGeo) return heartGeo;
  const s = new THREE.Shape(); // about 2 wide, centred
  s.moveTo(0, -0.9);
  s.bezierCurveTo(-1.6, 0.1, -0.9, 1.2, 0, 0.45);
  s.bezierCurveTo(0.9, 1.2, 1.6, 0.1, 0, -0.9);
  heartGeo = new THREE.ShapeGeometry(s, 10);
  heartGeo.userData.shared = true; // (every pair of heart glasses uses this one: never disposed with a pair)
  return heartGeo;
}
export function eyewear(kind, color, who = 'person') {
  const P = FACE_P[who];
  const { r, t } = P;
  const g = new THREE.Group();
  const frame = toon(color);
  const dark = new THREE.MeshBasicMaterial({ color: '#1c1c1e', side: THREE.DoubleSide }); // (seen from behind too)
  const tinted = kind === 'shades' || kind === 'heart';
  const bars = [];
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
      // solid pink hearts, the same on 拉拉 and on the cat (James 2026-12-05 建模: the cat's had
      // turned into thin frames with a faint tint; back to the pair that was already in the game)
      const rim = put(heart(), 0, -r * 0.05, -0.004, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), side: THREE.DoubleSide }));
      rim.scale.setScalar(r * 1.22);
      const lens = put(heart(), 0, -r * 0.05, 0, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      lens.scale.setScalar(r * 1.02);
    }
    // the arm: on people from the outer edge round to the ear; on the cat (James 2026-12-05 建模)
    // short straight pieces through the points in P.arm, back along the side of the round head
    if (P.arm === true) {
      const w = kind === 'catEye' ? 1.2 : kind === 'square' ? 1.16 : 1.1;
      g.add(templeArm(sd, P.ex + r * w * Math.cos(P.yaw), P.ez - r * w * Math.sin(P.yaw), P.ey + (tinted || kind === 'catEye' ? r * 0.3 : 0.01), t, frame));
    } else if (P.arm) {
      let ax = sd * (P.ex + r * Math.cos(P.yaw));
      let az = P.ez - r * Math.sin(P.yaw);
      for (const [px, pz] of P.arm) {
        const dx = sd * px - ax;
        const dz = pz - az;
        bars.push(new THREE.BoxGeometry(t, t, Math.hypot(dx, dz) + t * 0.5).rotateY(Math.atan2(dx, dz)).translate(ax + dx / 2, P.ey + (tinted ? r * 0.3 : 0), az + dz / 2));
        ax += dx;
        az += dz;
      }
    }
  }
  // across the nose: sunglasses have a bar along the top, the others a short bridge
  const bz = P.ez + r * Math.sin(P.yaw) * 0.85;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(tinted ? 2 * P.ex : 2 * (P.ex - r) + r * 0.5, t * (tinted ? 1.4 : 1), t), frame);
  bridge.position.set(0, P.ey + (tinted ? r * 0.42 : r * 0.12), bz);
  if (bars.length) {
    // (the cat's arms and the bridge are one mesh: seven draw calls for them was six too many)
    bars.push(bridge.geometry.translate(0, bridge.position.y, bz));
    bridge.position.set(0, 0, 0);
    bridge.geometry = mergeGeometries(bars);
    bars.forEach((b) => b.dispose());
  }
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
  // (2026-12-05) a crown that fits the head: a ball round the hair, cut off above the eyebrows
  // (the rim was on them), no wider there than the hair it sits on, with a soft band round the rim
  const RIM = 0.33;
  const crown = (band) => {
    const R = 0.925;
    const cut = Math.acos((RIM - 0.08) / R);
    mk(new THREE.SphereGeometry(R, 20, 8, 0, Math.PI * 2, 0, cut), 0, 0.08, 0).scale.set(1.065, 1, 1.035); // (no finer than the head under it: with the band this was twice the triangles of the old cap)
    // (the band's outline is a fatter ring, not a bigger one: scaled up, it cut through the top of
    // a thick cuff in a broken hair of ink. James 2026-12-05 建模)
    const rr = R * Math.sin(cut) - 0.012;
    const b = new THREE.Mesh(new THREE.TorusGeometry(rr, band, 8, 20), mat);
    b.position.set(0, RIM + band * 0.5, 0);
    b.rotation.x = Math.PI / 2;
    b.scale.set(1.065, 1.035, 1);
    b.castShadow = true;
    const hull = new THREE.Mesh(new THREE.TorusGeometry(rr, band + 0.025, 8, 20), outlineMat);
    hull.renderOrder = -1;
    b.add(markOutline(hull));
    g.add(b);
  };
  if (h.kind === 'cap') {
    crown(0.035);
    // the peak: out over the brow, dipping a little, and the button on top
    const brim = mk(new THREE.CylinderGeometry(0.6, 0.6, 0.055, 18, 1, false, -Math.PI / 2, Math.PI), 0, RIM + 0.02, 0.62);
    brim.scale.set(1, 1, 0.92);
    brim.rotation.x = 0.2;
    mk(new THREE.SphereGeometry(0.07, 10, 8), 0, 1.0, 0).scale.y = 0.6;
  } else if (h.kind === 'bucket') {
    mk(new THREE.CylinderGeometry(0.74, 0.95, 0.7, 20), 0, 0.67, 0);
    mk(new THREE.CylinderGeometry(1.28, 1.28, 0.05, 24), 0, 0.33, 0);
  } else if (h.kind === 'catEar') {
    // a soft beanie with two cat ears (pink inside). (James 2026-12-05 建模: the same crown as the
    // knitted hat now. Its own ball sat higher than the hair and cut through it in a ragged line.)
    crown(0.085);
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
  } else crown(0.085); // a knitted hat: the same crown with a thick turned-up cuff
  return g;
}

// ---- the cat's accessories ----
// On the cat herself the head (cat.js) offers places to put things, each a group that the cat
// moves (James 2026-12-05 建模):
//   hat    on the head; lifted off while the scooter helmet is on
//   neck   the collar: its centre, y its axis, z its front. It sits round the join of head and
//          chest whatever her pose (rig.js); hung from the head it floated under the chin as a
//          hoop whenever she stood
//   hang   the front of the collar, upright: a bell or a scarf end hangs from here, and lies out
//          on the floor in front of her when she lies down instead of going through it
//   back   her back: the cape lays itself on it
// A bare stand-in head (shop thumbnail, mall stand) has none of them: there everything sits on
// the head, where it is on the cat when she sits.
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();

// One line weight for everything she wears, in her own units whatever the piece's size (James
// 2026-12-05 建模: withOutline takes the mesh's scale for its size, so on these small ready-sized
// shapes the line came out a hair wide, next to the full line of the collar they hang from). Rings
// get the normal-pushed line; the rest a copy grown by `t` on every side.
function wearLine(o, t) {
  const geo = o.geometry;
  if (geo.type === 'TorusGeometry') return withNormalOutline(o, t);
  if (!geo.boundingBox) geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const half = V1.set(Math.max(-min.x, max.x), Math.max(-min.y, max.y), Math.max(-min.z, max.z)); // (from its own origin, which the copy grows from)
  const hull = markOutline(new THREE.Mesh(geo, outlineMat));
  hull.scale.set(1 + t / Math.max(half.x * o.scale.x, 1e-3), 1 + t / Math.max(half.y * o.scale.y, 1e-3), 1 + t / Math.max(half.z * o.scale.z, 1e-3));
  hull.renderOrder = -1;
  o.add(hull);
  return o;
}

// The cape's cloth (小英雄披風): a sheet that lies on her back from the collar to the rump,
// following the spine in every pose, standing a little further off the coat towards its rounded
// hem, and lifting and rippling at the hem with the wind of her own speed. `surface` is where her
// back is (body.js). The dark line round it is a band along the sheet's edge (a single sheet has
// no back for the usual inside-out hull to show).
// (James 2026-12-05 建模: it was a stiff board with no line, its hem in the air when she sat.)
const CAPE = { nu: 9, nv: 8, from: bodyU(0.87), side: bodyU(0.26), mid: bodyU(0.1), wide: [0.8, 1.2], lift: [0.02, 0.05], line: 0.024 };
const capeLineMat = new THREE.MeshBasicMaterial({ color: outlineMat.color, side: THREE.DoubleSide });
function capeCloth(color, surface) {
  const { nu, nv } = CAPE;
  const index = [];
  for (let j = 0; j < nv - 1; j++) {
    for (let i = 0; i < nu - 1; i++) {
      const a = j * nu + i;
      index.push(a, a + nu, a + 1, a + 1, a + nu, a + nu + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(nu * nv * 3), 3);
  const nor = new THREE.BufferAttribute(new Float32Array(nu * nv * 3), 3);
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', nor);
  geo.setIndex(index);
  const cloth = new THREE.Mesh(geo, toon(color));
  cloth.material.side = THREE.DoubleSide;
  cloth.castShadow = true;
  // the edge, once round: [vertex, the one or two neighbours it points away from] each
  const round = [];
  for (let i = 0; i < nu; i++) round.push(i, i + nu, i === 0 ? 1 : i === nu - 1 ? nu - 2 : -1);
  for (let j = 1; j < nv - 1; j++) round.push(j * nu + nu - 1, j * nu + nu - 2, -1);
  for (let i = nu - 1; i >= 0; i--) { const k = (nv - 1) * nu + i; round.push(k, k - nu, i === 0 ? k + 1 : i === nu - 1 ? k - 1 : -1); }
  for (let j = nv - 2; j >= 1; j--) round.push(j * nu, j * nu + 1, -1);
  const n = round.length / 3;
  const edge = new THREE.BufferAttribute(new Float32Array(n * 6), 3);
  const band = new THREE.BufferGeometry();
  band.setAttribute('position', edge);
  band.setIndex(Array.from({ length: n }, (_, m) => { const a = m * 2; const b = ((m + 1) % n) * 2; return [a, a + 1, b, b, a + 1, b + 1]; }).flat());
  const rim = markOutline(new THREE.Mesh(band, capeLineMat));
  cloth.add(rim);
  cloth.frustumCulled = rim.frustumCulled = false; // (re-laid every frame)
  const P = pos.array;
  // air: 0 still .. 1 running flat out or riding fast; shown: 0 .. 1 as it unrolls down her back
  // when it is put on
  cloth.userData.lay = (t = 0, air = 0, shown = 1) => {
    for (let j = 0; j < nv; j++) {
      const k = (j / (nv - 1)) * shown; // 0 at the collar .. 1 at the hem
      for (let i = 0; i < nu; i++) {
        const x = (i / (nu - 1)) * 2 - 1; // across
        const u = CAPE.from + (CAPE.side + (CAPE.mid - CAPE.side) * (1 - x * x) - CAPE.from) * k;
        const a = x * (CAPE.wide[0] + (CAPE.wide[1] - CAPE.wide[0]) * k);
        const lift = CAPE.lift[0] + (CAPE.lift[1] - CAPE.lift[0]) * k + air * k * k * (1 - 0.8 * x * x) * (0.12 + 0.05 * Math.sin(t * 13 - k * 5 + x * 2.2));
        surface(u, a, lift, V1, V2);
        V1.toArray(P, (j * nu + i) * 3);
        V2.toArray(nor.array, (j * nu + i) * 3);
      }
    }
    for (let m = 0; m < n; m++) {
      V1.fromArray(P, round[m * 3] * 3).toArray(edge.array, m * 6);
      V3.copy(V1).addScaledVector(V2.fromArray(P, round[m * 3 + 1] * 3).sub(V1).normalize(), -CAPE.line);
      if (round[m * 3 + 2] >= 0) V3.addScaledVector(V2.fromArray(P, round[m * 3 + 2] * 3).sub(V1).normalize(), -CAPE.line);
      V3.toArray(edge.array, m * 6 + 3);
    }
    pos.needsUpdate = nor.needsUpdate = edge.needsUpdate = true;
  };
  return cloth;
}
// where a stand-in head's "back" is: straight down behind it
function standBack(u, a, lift, point, normal) {
  const d = (CAPE.from - u) * 1.15;
  normal.set(Math.sin(a), 0.2 * Math.cos(a), -Math.cos(a)).normalize();
  point.set(0.33 * Math.sin(a), -0.34 - d, 0.02 - 0.33 * Math.cos(a) - d * 0.2).addScaledVector(normal, lift);
}

// (a stand-in's collar: tipped as the cat's is when she sits, and just high enough under the ball
// that the ball fills the ring; any lower and the ring hung clear of it, a hoop with the
// thumbnail's white showing through)
const STAND_NECK = -0.4;

export function catWear(head) {
  const root = new THREE.Group();
  head.add(root);
  const on = head.userData;
  const at = { hat: on.hat || root, neck: on.neck, hang: on.hang, back: on.back || root };
  if (!at.neck) {
    at.neck = new THREE.Group();
    at.neck.position.set(0, STAND_NECK, 0.03);
    at.neck.rotation.x = 0.18;
    at.hang = new THREE.Group();
    at.hang.position.set(0, STAND_NECK - Math.sin(0.18) * COLLAR, 0.03 + Math.cos(0.18) * COLLAR);
    root.add(at.neck, at.hang);
  }
  const parts = { hat: null, neck: null, face: null };
  // one thing she can wear: `g` goes on her head (a hat on the hat mount), and it may have a
  // `ring` for round her neck, things `hung` from the ring's front (`length` = how far down they
  // reach, `lean` = how far back of straight down their end is, an angle) and a `cloth` for her
  // back
  function make(id) {
    const it = CAT_WEAR[id];
    const g = new THREE.Group();
    const mat = toon(it.color);
    const w = { id, g, ring: null, hung: null, cloth: null, length: 0, lean: 0, k: 1 };
    const lined = [];
    const mk = (geo, x, y, z, m = mat, outline = 0.018, into = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; if (outline) lined.push([o, outline]); into.add(o); return o; };
    if (it.eyewear) { g.add(eyewear(it.eyewear, it.color, 'cat')); return w; }
    // a band round the neck, its outline following it all the way round. Every neck item hangs
    // off this one (James 2026-12-05 建模: the others' rings sat half inside the head and showed
    // as a ragged sliver under the chin).
    const collar = (tube) => {
      w.ring = new THREE.Group();
      w.hung = new THREE.Group();
      mk(new THREE.TorusGeometry(COLLAR, tube, 6, 20).rotateX(Math.PI / 2), 0, 0, 0, mat, 0.024, w.ring);
      return w.hung;
    };
    switch (id) {
      case 'catBandana': {
        // with its corner hanging down the chest
        const hung = collar(0.045);
        const tri = mk(new THREE.ConeGeometry(0.2, 0.3, 3), 0, -0.085, -0.035, mat, 0.016, hung);
        tri.rotation.set(Math.PI + 0.42, 0, 0);
        tri.scale.set(1, 1, 0.35);
        // (its corner lies back against the chest)
        w.length = 0.3;
        w.lean = 0.41;
        break;
      }
      case 'catBell': {
        const hung = collar(0.04);
        mk(new THREE.SphereGeometry(0.08, 10, 8), 0, -0.1, 0.03, toon('#e6b422'), 0.016, hung);
        w.length = 0.19;
        break;
      }
      case 'catBowtie': {
        for (const sd of [-1, 1]) { const b = mk(new THREE.ConeGeometry(0.1, 0.2, 4), sd * 0.1, -0.4, 0.34); b.rotation.z = sd * Math.PI / 2; b.scale.set(1, 1, 0.5); }
        mk(new THREE.SphereGeometry(0.05, 8, 6), 0, -0.4, 0.37);
        break;
      }
      case 'catScarf': {
        const hung = collar(0.075);
        const tail = mk(new THREE.BoxGeometry(0.14, 0.36, 0.06), 0.15, -0.2, 0.02, mat, 0.016, hung);
        tail.rotation.z = 0.2;
        w.length = 0.4;
        break;
      }
      case 'catBeret': {
        // (the small flat beret tipped over one ear that players already own; the model work
        // had made it a wide one over the whole crown, which nobody asked for: James 2026-12-05
        // 建模, what was shipped keeps its look)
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
        const hung = collar(0.04);
        mk(new THREE.SphereGeometry(0.05, 8, 6), 0, -0.01, 0.045, toon('#e6b422'), 0, hung);
        w.cloth = capeCloth(it.color, at.back.userData.surface || standBack);
        break;
      }
      case 'catFishBib': {
        const hung = collar(0.035);
        // (the round side down: it used to hang sideways, one half of it missing)
        const bib = mk(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14, 1, false, -Math.PI / 2, Math.PI), 0, 0, 0.01, mat, 0.016, hung);
        bib.rotation.x = Math.PI / 2 - 0.12;
        const fish = mk(new THREE.SphereGeometry(0.05, 8, 6), 0, -0.1, 0.045, toon('#f08a3a'), 0, hung);
        fish.scale.set(1.8, 0.8, 0.5);
        w.length = 0.24;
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
        const skull = mk(new THREE.CylinderGeometry(0.23, 0.27, 0.17, 18), 0, 0, 0, mat, 0.018, cap);
        skull.scale.z = 0.92;
        mk(new THREE.BoxGeometry(0.6, 0.04, 0.6), 0, 0.105, 0, mat, 0.018, cap);
        mk(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 10), 0, 0.137, 0, gold, 0, cap);
        // the cord across the board to the corner, then down over the edge
        const run = Math.hypot(0.26, 0.26);
        const cord = mk(new THREE.CylinderGeometry(0.012, 0.012, run, 5), 0.13, 0.135, 0.13, gold, 0, cap);
        cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 1).normalize());
        mk(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), 0.27, 0.05, 0.27, gold, 0, cap);
        mk(new THREE.CylinderGeometry(0.022, 0.05, 0.14, 8), 0.27, -0.09, 0.27, gold, 0.012, cap);
        break;
      }
      default: break;
    }
    // (now that every piece has its final scale)
    for (const [o, t] of lined) wearLine(o, t);
    return w;
  }
  // what is taken off is thrown away properly: its shapes and materials leave the graphics card
  // (James 2026-12-05 建模: every change of clothes used to leave them there for good). The line
  // materials and the heart shape are shared and stay.
  function discard(w) {
    for (const o of [w.g, w.ring, w.hung, w.cloth]) {
      if (!o) continue;
      o.removeFromParent();
      o.traverse((m) => {
        if (!m.isMesh) return;
        if (!m.geometry.userData.shared) m.geometry.dispose();
        if (!m.userData.outline) m.material.dispose();
      });
    }
  }
  // On the cat herself nothing pops on or off (James 2026-12-05 建模: every change is animated):
  // a piece grows into place and shrinks away again, a hat from the crown of the head, glasses
  // from the nose, a collar from the neck, and the cape unrolls down her back. cat.js calls
  // `tick` every frame. A stand-in head just shows the piece.
  const live = !!on.back;
  const FROM = { hat: [0, 0.45, 0], face: [0, 0, 0.42], neck: [0, -0.4, 0.3] };
  const leaving = [];
  let first = true;
  // what hangs from the collar now (rig.js tips `hang` forward by these when she lies down). On
  // the cat herself they go over to a new piece's, or to nothing, in a moment and not at once:
  // lying down, the piece being taken off swung to a new angle in one frame before it shrank away.
  const reach = { length: 0, lean: 0 };
  if (live) Object.assign(at.hang.userData, reach);
  function show(w, k) {
    w.k = k;
    const e = Math.max(k * k * (3 - 2 * k), 1e-3);
    for (const o of [w.g, w.ring, w.hung]) if (o) o.scale.setScalar(e);
    w.g.position.fromArray(FROM[CAT_WEAR[w.id].slot]).multiplyScalar(1 - e);
  }
  function tick(t, dt, air) {
    const hung = at.hang.userData;
    const ease = 1 - Math.exp(-dt * 12);
    hung.length += (reach.length - hung.length) * ease;
    hung.lean += (reach.lean - hung.lean) * ease;
    for (const slot of CAT_SLOTS) {
      const w = parts[slot];
      if (w && w.k < 1) show(w, Math.min(w.k + dt / 0.2, 1));
      if (w && w.cloth) w.cloth.userData.lay(t, air, w.k * (2 - w.k));
    }
    for (let i = leaving.length - 1; i >= 0; i--) {
      const w = leaving[i];
      if (w.k - dt / 0.14 <= 0) { discard(w); leaving.splice(i, 1); continue; }
      show(w, w.k - dt / 0.14);
      if (w.cloth) w.cloth.userData.lay(t, air, w.k * w.k);
    }
  }
  if (live) on.tick = tick;
  function set(wear = {}) {
    for (const slot of CAT_SLOTS) {
      const id = wear[slot] && CAT_WEAR[wear[slot]] ? wear[slot] : null;
      // (only what changed is rebuilt)
      if ((parts[slot] ? parts[slot].id : null) === id) continue;
      if (parts[slot]) {
        if (live && !first) leaving.push(parts[slot]);
        else discard(parts[slot]);
      }
      parts[slot] = null;
      if (!id) continue;
      const w = make(id);
      parts[slot] = w;
      (slot === 'hat' ? at.hat : root).add(w.g);
      if (w.ring) { at.neck.add(w.ring); at.hang.add(w.hung); }
      if (w.cloth) at.back.add(w.cloth);
      if (live && !first) show(w, 0);
      else if (w.cloth) w.cloth.userData.lay();
    }
    reach.length = parts.neck ? parts.neck.length : 0;
    reach.lean = parts.neck ? parts.neck.lean : 0;
    if (live && first) Object.assign(at.hang.userData, reach);
    first = false;
    // the fur tufts in her ears (cat.js) draw in under a hat that covers them: they would poke
    // through it. A crown or a hair clip leaves them be.
    if (on.setEarTufts) on.setEarTufts(!(parts.hat && CAT_WEAR[parts.hat.id].coversEars));
  }
  // (on the cat herself the hat mount puts the hat away for the helmet, see cat.js)
  return { set, root };
}
