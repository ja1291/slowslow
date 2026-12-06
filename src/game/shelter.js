import * as THREE from 'three';
import { toon } from '../parts.js';
import { snap, img } from './thumbs.js';
import { play } from './sfx.js';
import { DISTRICTS } from './civic.js';
import { makeStray, STRAYS, STRAY_DOGS, AREA_SPOTS } from './explore.js';

// 動物之家 (James 2026-12-05: "街貓中心可以擴建成XX(地區)動物之家，因為玩家普遍喜歡小動物，思考如何把這個
// 當作建設其中一個亮點來吸引玩家完成其他地區的建設"; he chose the whole plan, adopting home included).
// The buildings are civic.js's (`shelter_<district>`, opened once the rest of that district is built,
// grown in three levels); this is what happens inside:
//
// Lv1 收容站: the district's street cats and 街犬 that are 小咪's friends are there, all in one place.
//   「看看大家」 once a day: 心情 +15, now and then one brings something.
// Lv2 動物醫療站: most days a hurt or poorly little animal is brought in (gently: a sore wing, a cold).
//   Looking after it gets it well and off home; how many are looked after counts in the 圖鑑.
//   The district's 招牌動物 moves in. Playing with it on three days makes it a friend.
// Lv3 認養廣場: a 招牌動物 that is a friend can be adopted; up to 3 live in the 三合院's yard, walk about
//   there and can be played with each day. Sent back to its 動物之家 to make room for another.
//
// save.data.shelter = { met: [star ids], bond: { id: n }, did: { key: day }, home: [ids], ever: [ids],
//                       patient: { district: { name, kind, day } }, rescued: n }

// one per district, only at its 動物之家
export const STARS = {
  home: { id: 'ayong', kind: 'cat', name: '阿勇', look: { coat: '#9a8468', belly: '#d9ccb6', stripes: '#5a4a3a' }, three: true, desc: '少了一隻後腳的虎斑貓，跑起來一跳一跳的，比誰都勇敢。', came: '金門街的阿姨在水溝邊撿到一隻受傷的虎斑貓，送來醫療站了。' },
  banxin: { id: 'fubo', kind: 'dog', name: '福伯', look: { coat: '#b8b2aa', belly: '#e0dad2' }, desc: '十四歲的老狗，眼睛有點霧了，最喜歡在門口曬太陽。', came: '新莊老街的廟公帶來一隻老狗，說牠的主人搬走了。' },
  sanchong: { id: 'daidai', kind: 'goose', name: '呆呆', desc: '在疏洪道撿到的小白鵝，把第一個看到的林慢慢當成媽媽。', came: '疏洪道草地上有一隻落單的小白鵝，被送來醫療站了。' },
  shilin: { id: 'mochi', kind: 'rabbit', name: '麻糬', desc: '花市角落被丟下的小白兔，一隻耳朵垂下來。', came: '花市的阿伯在花盆後面發現一隻小白兔，送來醫療站了。' },
  luzhou: { id: 'yaya', kind: 'duck', name: '鴨鴨', desc: '鴨母寮來的小黃鴨，走路搖搖擺擺，跟在人後面走。', came: '古厝後院的井邊有一隻迷路的小黃鴨，被送來醫療站了。' },
  // 大同、中山 (James 2026-12-05)
  datong: { id: 'acha', kind: 'turtle', name: '阿茶', desc: '迪化街茶行養了四十年的老烏龜，走得很慢，可是每天都要去門口曬太陽。', came: '老茶行要收起來了，老闆捨不得，把養了四十年的老烏龜阿茶送來動物之家。' },
  zhongshan: { id: 'xiaobaiwa', kind: 'egret', name: '小白襪', desc: '腳上一圈黃色，像穿了白襪子的小白鷺鷥，翅膀好了還是天天回來。', came: '花博公園的清潔阿姨發現一隻被釣線纏住腳的小白鷺鷥，送來醫療站了。' },
  // 北投、萬華、永和、信義 (James 2026-12-05「D好了」)
  yonghe: { id: 'doujiang', kind: 'pig', name: '豆漿', desc: '豆漿店後巷撿到的迷你小豬，粉粉的，最愛喝豆漿店倒掉的豆渣。', came: '永和豆漿店的老闆在後巷發現一隻走失的迷你小豬，送來動物之家。' },
  wanhua: { id: 'agui', kind: 'pigeon', name: '阿灰', desc: '龍山寺前廣場長大的灰鴿子，翅膀有一根白羽毛，誰叫牠都會咕咕回答。', came: '龍山寺前的廣場有一隻被風箏線纏住的灰鴿子，送來醫療站了。' },
  beitou: { id: 'lanlan', kind: 'magpie', name: '藍藍', desc: '從巢裡掉下來的台灣藍鵲寶寶，長大了尾巴好長，叫聲很大。', came: '北投公園的大樹下撿到一隻掉下來的藍鵲寶寶，送來醫療站了。' },
  xinyi: { id: 'xiaoxiang', kind: 'squirrel', name: '小象', desc: '象山下來的赤腹松鼠，尾巴蓬蓬的，會把堅果藏在你的口袋裡。', came: '象山步道口有一隻尾巴受傷的小松鼠，被登山的人送來醫療站了。' },
  // 永和起始線 (James 2026-12-05): 中和、新店、中正、大安
  zhonghe: { id: 'ajia', kind: 'pangolin', name: '阿甲', desc: '烘爐地山上下來的小穿山甲，一緊張就捲成一顆球，最愛吃螞蟻。', came: '烘爐地的登山客在步道邊發現一隻腳受傷的小穿山甲，送來醫療站了。' },
  xindian: { id: 'lvdou', kind: 'frog', name: '綠豆', desc: '和美山的台北樹蛙，綠綠的，下雨天會在水盆邊唱歌。', came: '和美山步道的水溝裡有一隻卡住的小樹蛙，被志工送來醫療站了。' },
  zhongzheng: { id: 'xiaowu', kind: 'barbet', name: '小五', desc: '植物園飛來的五色鳥，頭上有紅黃藍綠，叫聲像敲木魚。', came: '自由廣場的大樹下有一隻撞到玻璃的五色鳥，被送來醫療站了。' },
  daan: { id: 'mama', kind: 'bittern', name: '麻麻', desc: '大安森林公園的黑冠麻鷺，常常站著一動也不動，假裝自己是一根樹枝。', came: '大安森林公園的園丁發現一隻被風箏線纏住的黑冠麻鷺，送來醫療站了。' },
  // 永和線的支線 (James 2026-12-05): 景美、木柵、深坑
  jingmei: { id: 'cuicui', kind: 'kingfisher', name: '翠翠', desc: '景美溪的小翠鳥，背上藍得發亮，會停在水盆邊一直盯著水裡。', came: '景美溪河堤的釣客發現一隻撞到橋墩、暈頭轉向的小翠鳥，送來醫療站了。' },
  muzha: { id: 'gugu', kind: 'owl', name: '咕咕', desc: '政大樹上掉下來的領角鴞寶寶，眼睛圓圓大大的，白天都在打瞌睡。', came: '政大的學生在樹下撿到一隻從巢裡掉下來的領角鴞寶寶，送來醫療站了。' },
  shenkeng: { id: 'baibi', kind: 'civet', name: '白鼻', desc: '深坑山上的白鼻心，鼻子上一條白線，最愛偷吃水果。', came: '深坑的果農在網子裡發現一隻被纏住的白鼻心，送來醫療站了。' },
  tamsui: { id: 'xiaobai', kind: 'gull', name: '小白', desc: '翅膀受過傷的小海鷗，好了也不想飛走。', came: '漁人碼頭的漁夫抱來一隻翅膀受傷的小海鷗。' },
};
export const STAR_LIST = Object.entries(STARS).map(([d, s]) => ({ ...s, district: d }));
const PATIENTS = [
  { name: '翅膀受傷的綠繡眼', kind: 'bird', color: '#8fbf4a', well: '綠繡眼的翅膀好了，在窗邊唱了一首歌才飛走。' },
  { name: '淋雨感冒的小奶貓', kind: 'kitten', color: '#e6cfb0', well: '小奶貓不打噴嚏了，被一位姐姐接回家照顧。' },
  { name: '腳扭到的小黑狗', kind: 'puppy', color: '#2b2829', well: '小黑狗的腳好了，蹦蹦跳跳回到巷口。' },
  { name: '迷路的白頭翁', kind: 'bird', color: '#d8d4c8', well: '白頭翁吃飽睡飽，飛回公園的大樹上了。' },
  { name: '被魚線纏住的鴿子', kind: 'bird', color: '#9ea2a6', well: '鴿子腳上的魚線拆掉了，咕咕咕地飛走。' },
  { name: '肚子不舒服的小黃狗', kind: 'puppy', color: '#d6a45a', well: '小黃狗吃得下飯了，搖著尾巴回家。' },
];
// 動物區 (James 2026-12-05: "房屋也應該要能擴建動物區吧？不然家門口很擁擠"): the empty ground beside the
// left 護龍 of the 三合院. James: "一樣要花小魚干擴建" and "不擴建之前會先塞在家門口庭院": until it's built
// up to 3 adopted animals live crowded in the 埕 by the front door; 動物小院 moves them out there and
// takes 4, 動物樂園 all 6. Paid in 小魚乾 at the sign there and built by day like everything else.
export const PEN = [
  { name: '動物小院', fish: 200, days: 2, cap: 4, slots: 4, desc: '圍一圈白色木柵欄，鋪草地，放水碗，有 4 個位置可以擺東西。認養的動物搬出家門口的庭院，可以住 4 隻。' },
  { name: '動物樂園', fish: 500, days: 3, cap: 6, slots: 8, desc: '把地圍得更大，擺東西的位置變成 8 個。六隻招牌動物都住得下。' },
];
// (James 2026-12-05: was x -29..-17, z 8.5..19.5, right where the 地下車庫 ramp goes (x -23.9..-14.5, z 2..14.3).
// Now 4 further left and 7 further back, so the gate and the sign are clear of the ramp's back wall)
const PEN_RECT = { x0: -33, x1: -21, z0: 15.5, z1: 26.5 }; // the compound's frame (x along the street, z from the 埕's front)
const capOf = (lv) => (lv ? PEN[lv - 1].cap : 3);

// 動物樂園的擺飾 (James 2026-12-05: "動物樂園的擺飾配件應該要讓玩家用購買的取得"; he chose to sell them at
// each district's 動物之家 in a 愛心小舖 that opens with its Lv3 認養廣場). The pen itself is only fence,
// grass and water bowls; everything else is bought once and put on a fixed spot, swapped freely at the
// sign. Each 招牌動物 has its own home piece, which it really uses once it's out (climbs, swims,
// sleeps); the rest is decoration. So a full set means building every district.
// save.data.pen = { level, due, owned: [ids], slots: { A: id, … } }
export const PEN_ITEMS = {
  catTower: { name: '戶外貓跳台', shop: 'home', fish: 120, star: 'ayong', use: 'top', desc: '三層木頭跳台，阿勇一跳一跳也爬得到最上面。' },
  woodHut: { name: '小木屋', shop: 'home', fish: 40, desc: '紅屋頂的小木屋，下雨天大家都擠進去。' },
  shadeTree: { name: '遮蔭樹', shop: 'home', fish: 30, desc: '一棵小樹，夏天底下最涼。' },
  dogHouse: { name: '大狗屋', shop: 'banxin', fish: 120, star: 'fubo', use: 'front', desc: '有門簾的大狗屋，福伯最喜歡趴在門口曬太陽。' },
  haystack: { name: '稻草堆', shop: 'banxin', fish: 25, desc: '軟軟的稻草，躺上去會沙沙響。' },
  parasol: { name: '遮陽傘', shop: 'banxin', fish: 35, desc: '紅白條紋的大陽傘。' },
  pond: { name: '小水池', shop: 'sanchong', fish: 160, star: 'daidai', use: 'swim', desc: '石頭圍的淺水池，呆呆和鴨鴨都愛在裡面划水。' },
  tunnel: { name: '木頭隧道', shop: 'sanchong', fish: 30, desc: '一截空心的木頭，鑽過去再鑽回來。' },
  balls: { name: '玩具球', shop: 'sanchong', fish: 20, desc: '三顆不同顏色的球，滾來滾去。' },
  hutch: { name: '兔子窩', shop: 'shilin', fish: 120, star: 'mochi', use: 'front', desc: '有斜屋頂的木頭兔子窩，門口鋪了乾草。' },
  flowerBed: { name: '花圃', shop: 'shilin', fish: 35, desc: '士林花市的花，種成一圈。' },
  windmill: { name: '小風車', shop: 'shilin', fish: 45, desc: '有風就會轉的小風車。' },
  duckHouse: { name: '鴨子小屋', shop: 'luzhou', fish: 140, star: 'yaya', use: 'front', desc: '有小坡道的鴨子屋，鴨鴨每天晚上自己走回去。' },
  nameBoard: { name: '動物名牌', shop: 'luzhou', fish: 25, desc: '一塊木牌，寫著住在這裡的每一隻的名字。' },
  trough: { name: '古早石槽', shop: 'luzhou', fish: 40, desc: '老厝拆下來的石槽，裝水給大家喝。' },
  perch: { name: '海鷗棲木', shop: 'tamsui', fish: 120, star: 'xiaobai', use: 'top', desc: '漂流木做的高棲木，小白最愛站在上面看遠方。' },
  lights: { name: '燈串', shop: 'tamsui', fish: 40, desc: '兩根木柱拉一串小燈，晚上會亮。' },
  bench: { name: '漂流木長椅', shop: 'tamsui', fish: 45, desc: '淡水河邊撿來的漂流木做的長椅，小咪可以坐。' },
  stoneBasin: { name: '老石盆', shop: 'datong', fish: 140, star: 'acha', use: 'swim', desc: '茶行門口的老石盆，裝一點水，阿茶最喜歡泡在裡面。' },
  teaCrates: { name: '茶葉木箱', shop: 'datong', fish: 35, desc: '印著老茶行店號的木箱，疊起來大家都愛爬。' },
  redLanterns: { name: '紅燈籠', shop: 'datong', fish: 40, desc: '迪化街的紅燈籠，掛在木架上，晚上會亮。' },
  reedPool: { name: '蘆葦水窪', shop: 'zhongshan', fish: 140, star: 'xiaobaiwa', use: 'front', desc: '淺淺的水窪旁邊種一叢蘆葦，小白襪會站在旁邊單腳打盹。' },
  stump: { name: '樟樹樹墩', shop: 'zhongshan', fish: 30, desc: '中山北路老樟樹修剪下來的樹墩，香香的，可以磨爪子。' },
  flowerArch: { name: '花拱門', shop: 'zhongshan', fish: 50, desc: '花博的花拱門，大家進出都要從底下鑽過去。' },
  mudPool: { name: '泥巴小池', shop: 'yonghe', fish: 140, star: 'doujiang', use: 'swim', desc: '一池軟軟的泥巴，豆漿每天都要在裡面滾一滾。' },
  soyBarrel: { name: '豆漿木桶', shop: 'yonghe', fish: 35, desc: '豆漿老店淘汰的大木桶，躺倒放就是一個小隧道。' },
  stringLights: { name: '夜市燈串', shop: 'yonghe', fish: 40, desc: '樂華夜市的彩色燈串，掛在木架上，晚上會亮。' },
  pigeonLoft: { name: '鴿舍', shop: 'wanhua', fish: 140, star: 'agui', use: 'top', desc: '有小門的木頭鴿舍，阿灰最愛站在屋頂上咕咕叫。' },
  stoneLion: { name: '小石獅', shop: 'wanhua', fish: 50, desc: '廟口小石獅的縮小版，大家都愛靠著牠睡午覺。' },
  brickWall: { name: '紅磚矮牆', shop: 'wanhua', fish: 35, desc: '剝皮寮剩下來的紅磚砌成的矮牆，可以在上面走平衡木。' },
  perchTree: { name: '藍鵲棲木', shop: 'beitou', fish: 140, star: 'lanlan', use: 'top', desc: '一棵枝椏很多的小樹，藍藍每天站在最高的那根樹枝上。' },
  warmTub: { name: '小溫泉池', shop: 'beitou', fish: 60, desc: '冒著白煙的小木桶溫泉，冬天大家都搶著泡腳。' },
  maple: { name: '小楓樹', shop: 'beitou', fish: 40, desc: '北投溪邊的小楓樹，秋天會變紅。' },
  squirrelHouse: { name: '松鼠樹屋', shop: 'xinyi', fish: 140, star: 'xiaoxiang', use: 'top', desc: '樹幹上釘了一間小木屋，小象把堅果都藏在裡面。' },
  mini101: { name: '迷你 101', shop: 'xinyi', fish: 60, desc: '一比五百的 101 模型，晚上頂端會亮。' },
  glassBench: { name: '玻璃長椅', shop: 'xinyi', fish: 35, desc: '信義區廣場的透明長椅，坐上去好像浮在空中。' },
  antHill: { name: '螞蟻土丘', shop: 'zhonghe', fish: 140, star: 'ajia', use: 'front', desc: '一座軟軟的小土丘，阿甲每天都在旁邊挖來挖去。' },
  tinyTemple: { name: '迷你土地公廟', shop: 'zhonghe', fish: 50, desc: '烘爐地土地公廟的小模型，大家經過都會點個頭。' },
  sarongHammock: { name: '紗籠吊床', shop: 'zhonghe', fish: 40, desc: '華新街的花紗籠做成的小吊床，搖啊搖。' },
  lilyPond: { name: '睡蓮水盆', shop: 'xindian', fish: 140, star: 'lvdou', use: 'swim', desc: '一盆有睡蓮的淺水，綠豆每天都坐在葉子上唱歌。' },
  swanBoat: { name: '小天鵝船', shop: 'xindian', fish: 60, desc: '碧潭天鵝船的縮小版，可以躲在裡面睡午覺。' },
  ferryPost: { name: '渡船頭木樁', shop: 'xindian', fish: 30, desc: '老渡船頭的木樁，磨爪子剛剛好。' },
  barbetNest: { name: '樹洞鳥巢', shop: 'zhongzheng', fish: 140, star: 'xiaowu', use: 'top', desc: '一截有樹洞的枯木，小五每天從洞裡探出頭來。' },
  bookStack: { name: '舊書堆', shop: 'zhongzheng', fish: 35, desc: '牯嶺街的舊書疊成一座小塔，可以爬上去。' },
  whiteArch: { name: '白色小拱門', shop: 'zhongzheng', fish: 50, desc: '自由廣場拱門的小模型，大家進出都從底下鑽過去。' },
  reedBank: { name: '蘆葦水岸', shop: 'daan', fish: 140, star: 'mama', use: 'front', desc: '淺淺的水岸種一叢蘆葦，麻麻會站在旁邊假裝是樹枝。' },
  musicShell: { name: '迷你音樂台', shop: 'daan', fish: 60, desc: '森林公園音樂台的小模型，白白的圓屋頂。' },
  mangoCrate: { name: '芒果木箱', shop: 'daan', fish: 30, desc: '永康街冰店的芒果木箱，躲進去剛剛好。' },
  kingfisherPost: { name: '翠鳥釣竿架', shop: 'jingmei', fish: 140, star: 'cuicui', use: 'top', desc: '水盆邊的一根竹竿，翠翠每天停在上面盯著水看。' },
  nightLantern: { name: '夜市小燈籠', shop: 'jingmei', fish: 40, desc: '景美夜市的紅燈籠，晚上亮起來暖暖的。' },
  egretStatue: { name: '白鷺鷥木雕', shop: 'jingmei', fish: 35, desc: '景美溪邊的木雕白鷺鷥，大家都以為是真的。' },
  owlBox: { name: '貓頭鷹巢箱', shop: 'muzha', fish: 140, star: 'gugu', use: 'top', desc: '掛在木柱上的巢箱，咕咕白天就窩在裡面睡覺。' },
  pandaSlide: { name: '貓熊溜滑梯', shop: 'muzha', fish: 60, desc: '動物園前廣場貓熊的小版本，從肚子溜下來。' },
  teaCrate: { name: '茶葉木箱', shop: 'muzha', fish: 30, desc: '鐵觀音茶行的老木箱，聞起來香香的。' },
  fruitBasket: { name: '水果竹籃', shop: 'shenkeng', fish: 140, star: 'baibi', use: 'front', desc: '一大籃香蕉和木瓜，白鼻每天都蹲在旁邊挑最甜的。' },
  tofuStall: { name: '迷你豆腐攤', shop: 'shenkeng', fish: 50, desc: '深坑老街豆腐攤的小模型，大家經過都會聞一聞。' },
  bambooFence: { name: '竹籬笆', shop: 'shenkeng', fish: 35, desc: '竹林步道的竹子編成的矮籬笆，可以鑽來鑽去。' },
};
// the spots, in the compound's frame: Lv1 has the four corners, Lv2 four more (the path in from the
// gate, front middle, is kept clear)
const PEN_SLOTS = {
  A: { x: -30.5, z: 25, name: '後排左' }, B: { x: -23.5, z: 25, name: '後排右' },
  C: { x: -30.5, z: 18.6, name: '前排左' }, D: { x: -23.5, z: 18.6, name: '前排右' },
  E: { x: -27, z: 25, name: '後排中間' }, F: { x: -30.5, z: 21.8, name: '中間左' },
  G: { x: -27, z: 21.8, name: '正中間' }, H: { x: -23.5, z: 21.8, name: '中間右' },
};
const SLOT_ORDER = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
// where an animal stands when it uses its piece (relative to the spot), and how high
const USE_AT = { top: [0, 0, 2.45], front: [0, -1.5, 0], swim: [0, 0, 0.02] };

// the models: built round (0, 0) facing the gate (-z)
export function penItemModel(id) {
  const g = new THREE.Group();
  const part = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, toon(c)); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  switch (id) {
    case 'catTower':
      part(new THREE.CylinderGeometry(0.14, 0.14, 2.4, 8), '#d9c39a', 0.2, 1.2, 0);
      for (const [h, x] of [[0.8, -0.3], [1.6, 0.4], [2.4, 0]]) part(new THREE.BoxGeometry(1.1, 0.18, 1.1), '#c99a6a', x, h, 0);
      part(new THREE.BoxGeometry(1.5, 0.12, 1.5), '#b07a4a', 0, 0.06, 0);
      break;
    case 'woodHut':
      part(new THREE.BoxGeometry(2.6, 1.8, 2.2), '#a0764a', 0, 0.9, 0);
      part(new THREE.ConeGeometry(2.1, 1.2, 4), '#7a3f2f', 0, 2.4, 0).rotation.y = Math.PI / 4;
      part(new THREE.BoxGeometry(0.9, 1.1, 0.08), '#3a2f28', 0, 0.55, -1.12);
      break;
    case 'shadeTree':
      part(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 8), '#6b5040', 0, 1.1, 0);
      part(new THREE.SphereGeometry(1.5, 10, 8), '#4f8a3a', 0, 2.9, 0);
      part(new THREE.SphereGeometry(0.9, 8, 6), '#5f9a46', 0.8, 2.4, -0.4);
      break;
    case 'dogHouse':
      part(new THREE.BoxGeometry(1.8, 1.4, 1.8), '#c98a5a', 0, 0.7, 0.3);
      part(new THREE.ConeGeometry(1.5, 0.9, 4), '#7a3f2f', 0, 1.85, 0.3).rotation.y = Math.PI / 4;
      part(new THREE.BoxGeometry(0.8, 0.9, 0.06), '#3a2f28', 0, 0.45, -0.62);
      part(new THREE.CylinderGeometry(0.35, 0.3, 0.14, 12), '#d0574a', 0.9, 0.07, -0.9);
      break;
    case 'haystack':
      part(new THREE.CylinderGeometry(1.1, 1.3, 0.9, 12), '#e0c070', 0, 0.45, 0);
      part(new THREE.SphereGeometry(1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#e8cc80', 0, 0.9, 0);
      break;
    case 'parasol':
      part(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), '#f4f2ec', 0, 1.3, 0);
      for (let k = 0; k < 8; k++) { const c = part(new THREE.ConeGeometry(1.6, 0.6, 8, 1, true, (k * Math.PI) / 4, Math.PI / 4), k % 2 ? '#f4f2ec' : '#d0574a', 0, 2.6, 0); c.material.side = THREE.DoubleSide; }
      break;
    case 'pond': {
      const w = part(new THREE.CylinderGeometry(1.5, 1.5, 0.06, 20), '#6fb0d8', 0, 0.05, 0);
      w.scale.z = 0.8;
      for (let k = 0; k < 12; k++) part(new THREE.SphereGeometry(0.2, 6, 5), '#9a968c', Math.cos(k * 0.524) * 1.55, 0.1, Math.sin(k * 0.524) * 1.25);
      part(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), '#7fae5a', 0.5, 0.09, 0.3);
      break;
    }
    case 'tunnel': {
      const t = part(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 14, 1, true), '#8a6040', 0, 0.6, 0);
      t.rotation.z = Math.PI / 2; t.material.side = THREE.DoubleSide;
      break;
    }
    case 'balls':
      for (const [c, x, z] of [['#d0574a', -0.5, 0], ['#e0b030', 0.4, 0.3], ['#5a8ad0', 0.1, -0.5]]) part(new THREE.SphereGeometry(0.28, 10, 8), c, x, 0.28, z);
      break;
    case 'hutch':
      part(new THREE.BoxGeometry(1.8, 1, 1.3), '#d9b48a', 0, 0.5, 0.2);
      part(new THREE.BoxGeometry(1.9, 0.1, 1.5), '#7a3f2f', 0, 1.05, 0.2).rotation.x = 0.15;
      part(new THREE.BoxGeometry(0.6, 0.6, 0.05), '#3a2f28', 0, 0.35, -0.46);
      part(new THREE.BoxGeometry(1, 0.06, 0.6), '#e8cc80', 0, 0.03, -0.9);
      break;
    case 'flowerBed':
      part(new THREE.CylinderGeometry(1, 1.05, 0.35, 14), '#9a5a3e', 0, 0.17, 0);
      part(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 14), '#5a3f2a', 0, 0.36, 0);
      for (let k = 0; k < 9; k++) part(new THREE.SphereGeometry(0.17, 6, 5), ['#e06a8a', '#f0c040', '#ffffff', '#b07ad0'][k % 4], Math.cos(k * 0.7) * (k % 2 ? 0.55 : 0.25), 0.5, Math.sin(k * 0.7) * (k % 2 ? 0.55 : 0.25));
      break;
    case 'windmill': {
      part(new THREE.CylinderGeometry(0.2, 0.35, 2.2, 6), '#f4f2ec', 0, 1.1, 0);
      const hub = new THREE.Group(); hub.position.set(0, 2.2, -0.3); hub.name = 'spin'; g.add(hub);
      for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.04), toon(k % 2 ? '#d0574a' : '#f0c040')); b.position.set(Math.sin(k * Math.PI / 2) * 0.55, Math.cos(k * Math.PI / 2) * 0.55, 0); b.rotation.z = -k * Math.PI / 2; hub.add(b); }
      break;
    }
    case 'duckHouse':
      part(new THREE.BoxGeometry(1.4, 1, 1.2), '#f0e0b0', 0, 0.5, 0.3);
      part(new THREE.ConeGeometry(1.15, 0.7, 4), '#d0574a', 0, 1.35, 0.3).rotation.y = Math.PI / 4;
      part(new THREE.BoxGeometry(0.5, 0.06, 1), '#a0764a', 0, 0.22, -0.65).rotation.x = -0.35;
      break;
    case 'nameBoard':
      for (const x of [-0.6, 0.6]) part(new THREE.BoxGeometry(0.12, 1.2, 0.12), '#7a5a3e', x, 0.6, 0);
      part(new THREE.BoxGeometry(1.6, 0.6, 0.08), '#e9d6b0', 0, 1.05, 0);
      for (let k = 0; k < 3; k++) part(new THREE.BoxGeometry(1.1, 0.06, 0.02), '#5a3f2a', 0, 0.9 + k * 0.14, -0.05);
      break;
    case 'trough':
      part(new THREE.BoxGeometry(1.8, 0.6, 0.8), '#9a968c', 0, 0.3, 0);
      part(new THREE.BoxGeometry(1.5, 0.04, 0.55), '#6fb0d8', 0, 0.55, 0);
      break;
    case 'perch':
      part(new THREE.CylinderGeometry(0.12, 0.16, 2.4, 6), '#a89078', 0, 1.2, 0);
      part(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6), '#a89078', 0, 2.4, 0).rotation.z = Math.PI / 2;
      part(new THREE.CylinderGeometry(0.5, 0.6, 0.2, 10), '#9a968c', 0, 0.1, 0);
      break;
    case 'lights': {
      for (const x of [-1.2, 1.2]) part(new THREE.BoxGeometry(0.12, 2.2, 0.12), '#7a5a3e', x, 1.1, 0);
      part(new THREE.BoxGeometry(2.4, 0.03, 0.03), '#3a2f28', 0, 2.05, 0);
      for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: ['#ffd27a', '#ffb0a0', '#c0e0ff'][k % 3] })); b.position.set(-1.05 + k * 0.35, 1.95 - Math.sin((k / 6) * Math.PI) * 0.2, 0); g.add(b); }
      break;
    }
    case 'bench':
      part(new THREE.CylinderGeometry(0.3, 0.32, 2.2, 8), '#b8a088', 0, 0.55, 0).rotation.z = Math.PI / 2;
      for (const x of [-0.8, 0.8]) part(new THREE.BoxGeometry(0.3, 0.4, 0.5), '#8a7460', x, 0.2, 0);
      break;
    case 'stoneBasin':
      part(new THREE.CylinderGeometry(1.2, 1.0, 0.45, 16), '#9a968c', 0, 0.22, 0);
      part(new THREE.CylinderGeometry(1.0, 1.0, 0.05, 16), '#6fb0d8', 0, 0.4, 0);
      part(new THREE.SphereGeometry(0.16, 6, 5), '#4f8a3a', 0.5, 0.45, 0.3);
      break;
    case 'teaCrates':
      for (const [x, y, z] of [[-0.6, 0.35, 0], [0.6, 0.35, 0], [0, 1.05, 0]]) { part(new THREE.BoxGeometry(1.1, 0.7, 0.9), '#b8864a', x, y, z); part(new THREE.BoxGeometry(0.6, 0.3, 0.02), '#a8452e', x, y, -0.46); }
      break;
    case 'redLanterns': {
      for (const x of [-1.2, 1.2]) part(new THREE.BoxGeometry(0.12, 2.2, 0.12), '#5a3a28', x, 1.1, 0);
      part(new THREE.BoxGeometry(2.4, 0.08, 0.08), '#5a3a28', 0, 2.15, 0);
      for (const x of [-0.7, 0, 0.7]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: '#e0302a' })); l.scale.y = 1.25; l.position.set(x, 1.75, 0); g.add(l); part(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8), '#e0b030', x, 2.06, 0); }
      break;
    }
    case 'reedPool': {
      const w = part(new THREE.CylinderGeometry(1.3, 1.3, 0.05, 18), '#7ab8d0', 0, 0.04, 0);
      w.scale.z = 0.7;
      for (let k = 0; k < 9; k++) { const r = part(new THREE.CylinderGeometry(0.03, 0.04, 1.4 + (k % 3) * 0.3, 4), '#8aa860', 0.9 + (k % 3) * 0.2, 0.75, -0.5 + k * 0.12); r.rotation.z = ((k % 3) - 1) * 0.12; part(new THREE.CapsuleGeometry(0.05, 0.22, 3, 5), '#a08a5a', r.position.x, 1.5 + (k % 3) * 0.3, r.position.z); }
      break;
    }
    case 'stump':
      part(new THREE.CylinderGeometry(0.6, 0.7, 0.7, 14), '#8a6a4a', 0, 0.35, 0);
      part(new THREE.CylinderGeometry(0.58, 0.58, 0.04, 14), '#d9b88a', 0, 0.71, 0);
      break;
    case 'flowerArch': {
      const a = part(new THREE.TorusGeometry(1.2, 0.12, 6, 18, Math.PI), '#4f8a3a', 0, 0.9, 0);
      void a;
      for (const x of [-1.2, 1.2]) part(new THREE.BoxGeometry(0.2, 0.9, 0.2), '#4f8a3a', x, 0.45, 0);
      for (let k = 0; k <= 8; k++) { const t = (k / 8) * Math.PI; part(new THREE.SphereGeometry(0.16, 6, 5), ['#e05a7a', '#f6cf2a', '#ffffff', '#c27ab0'][k % 4], Math.cos(t) * 1.2, 0.9 + Math.sin(t) * 1.2, 0); }
      break;
    }
    case 'mudPool': {
      const w = part(new THREE.CylinderGeometry(1.2, 1.2, 0.08, 18), '#7a5a3e', 0, 0.04, 0);
      w.scale.z = 0.8;
      for (let k = 0; k < 6; k++) part(new THREE.SphereGeometry(0.18, 6, 5), '#8a8478', Math.cos(k) * 1.25, 0.1, Math.sin(k) * 1.0);
      break;
    }
    case 'soyBarrel': {
      const b = part(new THREE.CylinderGeometry(0.6, 0.6, 1.4, 14, 1, true), '#b8864a', 0, 0.6, 0);
      b.rotation.z = Math.PI / 2;
      b.material.side = THREE.DoubleSide;
      for (const x of [-0.5, 0.5]) part(new THREE.TorusGeometry(0.6, 0.04, 6, 16), '#5a5a5a', x, 0.6, 0).rotation.y = Math.PI / 2;
      break;
    }
    case 'stringLights': {
      for (const x of [-1.2, 1.2]) part(new THREE.BoxGeometry(0.1, 2, 0.1), '#5a3a28', x, 1, 0);
      for (let k = 0; k < 9; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: ['#ff6ad8', '#7af0ff', '#fff36a'][k % 3] })); l.position.set(-1.1 + k * 0.275, 1.85 - Math.sin((k / 8) * Math.PI) * 0.3, 0); g.add(l); }
      break;
    }
    case 'pigeonLoft':
      part(new THREE.BoxGeometry(0.2, 1.2, 0.2), '#7a5a3e', 0, 0.6, 0);
      part(new THREE.BoxGeometry(1.4, 0.8, 1), '#e8e2d4', 0, 1.6, 0);
      part(new THREE.ConeGeometry(1.1, 0.6, 4), '#a8452e', 0, 2.3, 0).rotation.y = Math.PI / 4;
      for (const x of [-0.4, 0, 0.4]) part(new THREE.BoxGeometry(0.22, 0.26, 0.02), '#3a2a20', x, 1.55, 0.51);
      break;
    case 'stoneLion':
      part(new THREE.BoxGeometry(0.9, 0.4, 0.9), '#9a968c', 0, 0.2, 0);
      part(new THREE.SphereGeometry(0.4, 10, 8), '#a8a49c', 0, 0.75, 0, [1, 1.1, 0.9]);
      part(new THREE.SphereGeometry(0.32, 10, 8), '#a8a49c', 0, 1.25, 0.15);
      for (let k = 0; k < 8; k++) part(new THREE.SphereGeometry(0.09, 5, 4), '#8a8478', Math.cos(k * 0.8) * 0.3, 1.25 + Math.sin(k * 0.8) * 0.3, 0.05);
      break;
    case 'brickWall':
      for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) part(new THREE.BoxGeometry(0.46, 0.2, 0.3), '#a8523a', -1 + k * 0.5 + (r % 2) * 0.25, 0.1 + r * 0.22, 0);
      break;
    case 'perchTree':
      part(new THREE.CylinderGeometry(0.12, 0.18, 2.4, 7), '#6b5040', 0, 1.2, 0);
      for (const [a, y] of [[0.6, 1.4], [2.6, 1.8], [4.4, 2.2]]) { const b = part(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 5), '#6b5040', Math.cos(a) * 0.35, y, Math.sin(a) * 0.35); b.rotation.z = Math.cos(a) * 0.9; b.rotation.x = -Math.sin(a) * 0.9; part(new THREE.SphereGeometry(0.4, 8, 6), '#4f8a4a', Math.cos(a) * 0.7, y + 0.35, Math.sin(a) * 0.7); }
      part(new THREE.SphereGeometry(0.6, 8, 6), '#3f7a45', 0, 2.6, 0);
      break;
    case 'warmTub': {
      part(new THREE.CylinderGeometry(0.8, 0.7, 0.5, 14), '#a0764a', 0, 0.25, 0);
      part(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 14), '#9ad0c8', 0, 0.46, 0);
      const st = part(new THREE.SphereGeometry(0.35, 8, 6), '#f4f6f4', 0.1, 0.9, 0);
      st.material.transparent = true;
      st.material.opacity = 0.4;
      break;
    }
    case 'maple':
      part(new THREE.CylinderGeometry(0.1, 0.14, 1.4, 7), '#6b5040', 0, 0.7, 0);
      part(new THREE.SphereGeometry(0.8, 9, 7), '#d84a2a', 0, 1.8, 0);
      part(new THREE.SphereGeometry(0.5, 8, 6), '#e0703a', 0.4, 1.5, 0.3);
      break;
    case 'squirrelHouse':
      part(new THREE.CylinderGeometry(0.2, 0.28, 2.6, 8), '#6b5040', 0, 1.3, 0);
      part(new THREE.BoxGeometry(0.8, 0.6, 0.6), '#b8864a', 0, 2, 0.35);
      part(new THREE.ConeGeometry(0.62, 0.4, 4), '#7a4a2a', 0, 2.5, 0.35).rotation.y = Math.PI / 4;
      part(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 10), '#2a1a10', 0, 2, 0.66).rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.7, 8, 6), '#3f7a45', 0, 3, 0);
      break;
    case 'mini101': {
      part(new THREE.BoxGeometry(0.6, 0.3, 0.6), '#8a9096', 0, 0.15, 0);
      for (let k = 0; k < 8; k++) part(new THREE.CylinderGeometry(0.2, 0.26, 0.26, 4), '#5a8a8a', 0, 0.42 + k * 0.26, 0).rotation.y = Math.PI / 4;
      part(new THREE.CylinderGeometry(0.03, 0.05, 0.7, 6), '#c9c8c4', 0, 2.8, 0);
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff36a' }));
      t.position.set(0, 3.18, 0);
      g.add(t);
      break;
    }
    case 'antHill':
      part(new THREE.SphereGeometry(0.9, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#8a6a4a', 0, 0, 0, [1, 0.6, 1]);
      for (let k = 0; k < 8; k++) part(new THREE.SphereGeometry(0.05, 5, 4), '#2a1a10', Math.cos(k * 0.8) * 0.5, 0.35 + (k % 3) * 0.05, Math.sin(k * 0.8) * 0.5);
      break;
    case 'tinyTemple':
      part(new THREE.BoxGeometry(0.9, 0.7, 0.7), '#c83a2a', 0, 0.35, 0);
      part(new THREE.ConeGeometry(0.75, 0.4, 4), '#e0b030', 0, 0.9, 0).rotation.y = Math.PI / 4;
      part(new THREE.BoxGeometry(0.3, 0.4, 0.02), '#2a1a10', 0, 0.3, 0.36);
      break;
    case 'sarongHammock': {
      for (const x of [-1.1, 1.1]) part(new THREE.BoxGeometry(0.1, 1.4, 0.1), '#6b5040', x, 0.7, 0);
      const h = part(new THREE.CylinderGeometry(0.5, 0.5, 2, 12, 1, true, 0, Math.PI), '#d85a8a', 0, 0.9, 0);
      h.rotation.z = Math.PI / 2;
      h.rotation.x = Math.PI;
      h.material.side = THREE.DoubleSide;
      break;
    }
    case 'lilyPond':
      part(new THREE.CylinderGeometry(1.1, 1, 0.3, 18), '#8a8478', 0, 0.15, 0);
      part(new THREE.CylinderGeometry(1, 1, 0.04, 18), '#5a9ab8', 0, 0.3, 0);
      for (const [x, z] of [[-0.4, 0.2], [0.3, -0.3], [0.4, 0.4]]) part(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 10), '#4f8a3a', x, 0.33, z);
      part(new THREE.SphereGeometry(0.1, 8, 6), '#f2b8c8', 0.3, 0.38, -0.3);
      break;
    case 'swanBoat':
      part(new THREE.SphereGeometry(0.7, 10, 8), '#f4f4f2', 0, 0.4, 0, [1, 0.6, 1.4]);
      part(new THREE.CylinderGeometry(0.1, 0.13, 0.8, 8), '#f4f4f2', 0, 0.9, 0.6);
      part(new THREE.SphereGeometry(0.2, 8, 6), '#f4f4f2', 0, 1.35, 0.68);
      part(new THREE.ConeGeometry(0.07, 0.2, 6), '#f08a2a', 0, 1.35, 0.9).rotation.x = Math.PI / 2;
      break;
    case 'ferryPost':
      part(new THREE.CylinderGeometry(0.18, 0.2, 1.1, 8), '#7a5a3e', 0, 0.55, 0);
      part(new THREE.TorusGeometry(0.22, 0.05, 6, 12), '#c9a46a', 0, 0.7, 0).rotation.x = Math.PI / 2;
      break;
    case 'kingfisherPost':
      part(new THREE.CylinderGeometry(0.9, 0.85, 0.25, 16), '#8a8478', 0, 0.12, 0);
      part(new THREE.CylinderGeometry(0.82, 0.82, 0.03, 16), '#5a9ab8', 0, 0.25, 0);
      part(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 6), '#c9b070', 0.7, 0.8, 0).rotation.z = -0.35;
      break;
    case 'nightLantern':
      part(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), '#5a3a28', 0, 0.7, 0);
      part(new THREE.SphereGeometry(0.3, 10, 8), '#e0402a', 0, 1.5, 0, [1, 1.3, 1]);
      break;
    case 'egretStatue':
      part(new THREE.SphereGeometry(0.25, 8, 6), '#e8e2d4', 0, 0.8, 0, [0.8, 0.8, 1.3]);
      part(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6), '#e8e2d4', 0, 1.15, 0.2);
      part(new THREE.SphereGeometry(0.1, 8, 6), '#e8e2d4', 0, 1.42, 0.25);
      part(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), '#a0764a', 0, 0.3, 0);
      break;
    case 'owlBox':
      part(new THREE.CylinderGeometry(0.08, 0.1, 2, 6), '#7a5a3e', 0, 1, 0);
      part(new THREE.BoxGeometry(0.6, 0.7, 0.5), '#a0764a', 0, 2.1, 0);
      part(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10), '#2a1a10', 0, 2.15, 0.26).rotation.x = Math.PI / 2;
      part(new THREE.BoxGeometry(0.75, 0.06, 0.65), '#5a3a28', 0, 2.48, 0);
      break;
    case 'pandaSlide':
      part(new THREE.SphereGeometry(0.6, 12, 9), '#f4f4f2', 0, 0.6, 0);
      part(new THREE.SphereGeometry(0.4, 12, 9), '#f4f4f2', 0, 1.3, 0.1);
      for (const s2 of [-1, 1]) part(new THREE.SphereGeometry(0.13, 8, 6), '#2a2a2a', s2 * 0.3, 1.62, 0.05);
      part(new THREE.BoxGeometry(0.4, 0.05, 1.2), '#f2cf4a', 0.7, 0.5, 0.4).rotation.x = 0.5;
      break;
    case 'teaCrate':
      part(new THREE.BoxGeometry(0.9, 0.6, 0.6), '#a0764a', 0, 0.3, 0);
      part(new THREE.BoxGeometry(0.5, 0.25, 0.02), '#5a3a28', 0, 0.35, 0.31);
      break;
    case 'fruitBasket':
      part(new THREE.CylinderGeometry(0.55, 0.4, 0.4, 12), '#c9a46a', 0, 0.2, 0);
      for (let k = 0; k < 5; k++) part(new THREE.SphereGeometry(0.14, 8, 6), ['#f2cf4a', '#e8903a', '#f2cf4a', '#e05a3a', '#8ac850'][k], Math.cos(k * 1.3) * 0.25, 0.45, Math.sin(k * 1.3) * 0.25, [k % 2 ? 1 : 1.8, 1, 1]);
      break;
    case 'tofuStall':
      part(new THREE.BoxGeometry(1, 0.6, 0.5), '#a0764a', 0, 0.3, 0);
      part(new THREE.BoxGeometry(0.8, 0.04, 0.3), '#2a2a2a', 0, 0.62, 0);
      for (let k = 0; k < 4; k++) part(new THREE.BoxGeometry(0.12, 0.05, 0.12), '#e8c890', -0.25 + k * 0.17, 0.67, 0);
      break;
    case 'bambooFence':
      for (let k = 0; k < 8; k++) part(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), '#7aa850', -0.7 + k * 0.2, 0.35, 0);
      part(new THREE.BoxGeometry(1.6, 0.04, 0.05), '#6a9a40', 0, 0.5, 0.04);
      break;
    case 'barbetNest':
      part(new THREE.CylinderGeometry(0.3, 0.38, 2.2, 9), '#7a6048', 0, 1.1, 0);
      part(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10), '#2a1a10', 0, 1.6, 0.31).rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.5, 8, 6), '#4f8a4a', 0.3, 2.3, 0);
      break;
    case 'bookStack':
      for (let k = 0; k < 6; k++) part(new THREE.BoxGeometry(0.8 - k * 0.05, 0.16, 0.55), ['#c8a070', '#8a6a4a', '#e0d0b0', '#6a8aa0'][k % 4], 0, 0.08 + k * 0.16, 0).rotation.y = k * 0.15;
      break;
    case 'whiteArch':
      for (const x of [-0.8, 0.8]) part(new THREE.BoxGeometry(0.4, 1.2, 0.4), '#f4f4f2', x, 0.6, 0);
      part(new THREE.BoxGeometry(2.2, 0.35, 0.5), '#2f5a9a', 0, 1.35, 0);
      break;
    case 'reedBank':
      part(new THREE.CylinderGeometry(1, 1, 0.06, 16), '#5a9ab8', 0, 0.03, 0, [1, 1, 0.7]);
      for (let k = 0; k < 9; k++) part(new THREE.CylinderGeometry(0.02, 0.03, 1.2, 4), '#8a9a4a', 0.6 + (k % 3) * 0.15, 0.6, -0.3 + Math.floor(k / 3) * 0.2);
      break;
    case 'musicShell':
      part(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 14), '#c9c2b4', 0, 0.1, 0);
      part(new THREE.SphereGeometry(0.8, 14, 8, 0, Math.PI, 0, Math.PI / 2), '#f4f4f2', 0, 0.2, -0.1).rotation.y = Math.PI;
      break;
    case 'mangoCrate':
      part(new THREE.BoxGeometry(1, 0.6, 0.7), '#c9a46a', 0, 0.3, 0);
      for (let k = 0; k < 3; k++) part(new THREE.SphereGeometry(0.15, 8, 6), '#f6a82a', -0.3 + k * 0.3, 0.65, 0);
      break;
    case 'glassBench': {
      const seat = part(new THREE.BoxGeometry(2, 0.12, 0.6), '#cfe6f0', 0, 0.5, 0);
      seat.material.transparent = true;
      seat.material.opacity = 0.55;
      for (const x of [-0.9, 0.9]) part(new THREE.BoxGeometry(0.08, 0.5, 0.5), '#8a9096', x, 0.25, 0);
      break;
    }
    default:
      break;
  }
  return g;
}
const BOND = 3;

// ---- the animals that aren't cats or dogs: small and simple ----
export function starModel(star, scale = 1) {
  let m;
  if (star.kind === 'cat' || star.kind === 'dog' || star.kind === 'kitten' || star.kind === 'puppy') {
    m = makeStray({ id: star.id, name: star.name, dog: star.kind === 'dog' || star.kind === 'puppy', ...(star.look || { coat: star.color, belly: '#f4efe6' }) });
    if (star.three && m.legs?.[3]) m.legs[3].visible = false;
  } else {
    const g = new THREE.Group();
    const part = (geo, c, x, y, z, s = null) => { const o = new THREE.Mesh(geo, toon(c)); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; g.add(o); return o; };
    const legs = [];
    if (star.kind === 'rabbit') {
      part(new THREE.SphereGeometry(0.42, 12, 9), '#f8f6f2', 0, 0.42, 0, [1, 0.9, 1.25]);
      part(new THREE.SphereGeometry(0.28, 12, 9), '#f8f6f2', 0, 0.78, 0.38);
      part(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), '#f8f6f2', -0.1, 1.18, 0.34).rotation.z = 0.15;
      const e = part(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), '#f8f6f2', 0.16, 1.02, 0.32);
      e.rotation.z = -1.0;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.04, 6, 5), '#3a2a2a', s * 0.11, 0.82, 0.62);
      part(new THREE.SphereGeometry(0.12, 8, 6), '#ffffff', 0, 0.5, -0.5);
    } else if (star.kind === 'turtle') {
      // 阿茶: an old tortoise, a domed shell with a pattern
      part(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#6b5a3a', 0, 0.22, 0, [1, 0.9, 1.2]);
      for (let k = 0; k < 6; k++) part(new THREE.SphereGeometry(0.14, 6, 5), '#8a7a4a', Math.cos(k * 1.05) * 0.3, 0.55, Math.sin(k * 1.05) * 0.36, [1, 0.35, 1]);
      part(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 14), '#c9b88a', 0, 0.22, 0, [1, 1, 1.2]);
      part(new THREE.SphereGeometry(0.17, 10, 8), '#8a8a5a', 0, 0.34, 0.74, [1, 0.9, 1.2]);
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.03, 6, 5), '#1a1a1a', s * 0.09, 0.4, 0.86);
      for (const [x, z] of [[-0.42, 0.42], [0.42, 0.42], [-0.42, -0.42], [0.42, -0.42]]) legs.push(part(new THREE.CylinderGeometry(0.09, 0.1, 0.22, 6), '#8a8a5a', x, 0.11, z));
      part(new THREE.ConeGeometry(0.06, 0.2, 5), '#8a8a5a', 0, 0.22, -0.72).rotation.x = -Math.PI / 2;
    } else if (star.kind === 'egret') {
      // 小白襪: a little egret, white, long neck and legs, yellow feet ("white socks")
      part(new THREE.SphereGeometry(0.34, 12, 9), '#fbfbf8', 0, 1.05, 0, [0.85, 0.8, 1.4]);
      part(new THREE.CylinderGeometry(0.07, 0.1, 0.6, 8), '#fbfbf8', 0, 1.45, 0.3).rotation.x = 0.35;
      part(new THREE.SphereGeometry(0.15, 10, 8), '#fbfbf8', 0, 1.78, 0.42);
      part(new THREE.ConeGeometry(0.045, 0.42, 6), '#2a2a2a', 0, 1.76, 0.7).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.03, 6, 5), '#e0b020', s * 0.08, 1.82, 0.52);
      part(new THREE.ConeGeometry(0.16, 0.5, 6), '#fbfbf8', 0, 1.0, -0.6).rotation.x = -Math.PI / 2 - 0.3;
      for (const s of [-1, 1]) {
        legs.push(part(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 5), '#2a2a2a', s * 0.1, 0.45, 0));
        part(new THREE.BoxGeometry(0.12, 0.03, 0.2), '#f2c230', s * 0.1, 0.03, 0.05);
      }
    } else if (star.kind === 'pig') {
      // 豆漿: a pink mini pig
      part(new THREE.SphereGeometry(0.45, 12, 9), '#f2b8b8', 0, 0.45, 0, [0.9, 0.85, 1.2]);
      part(new THREE.SphereGeometry(0.3, 10, 8), '#f2b8b8', 0, 0.55, 0.5);
      part(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10), '#e89a9a', 0, 0.5, 0.8).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.025, 5, 4), '#7a3a3a', s * 0.05, 0.5, 0.86); part(new THREE.SphereGeometry(0.035, 6, 5), '#2a2a2a', s * 0.12, 0.66, 0.74); part(new THREE.ConeGeometry(0.1, 0.18, 4), '#e89a9a', s * 0.17, 0.82, 0.45).rotation.z = -s * 0.3; }
      for (const [x, z] of [[-0.22, 0.3], [0.22, 0.3], [-0.22, -0.3], [0.22, -0.3]]) legs.push(part(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 6), '#e89a9a', x, 0.12, z));
      part(new THREE.TorusGeometry(0.07, 0.025, 5, 10), '#e89a9a', 0, 0.6, -0.55);
    } else if (star.kind === 'pangolin') {
      // 阿甲: a pangolin, scales in rows, a long tail
      for (let k = 0; k < 5; k++) part(new THREE.SphereGeometry(0.28 - Math.abs(k - 2) * 0.03, 10, 8), k % 2 ? '#8a6a48' : '#a07a52', 0, 0.32, 0.3 - k * 0.18, [1, 0.8, 0.7]);
      part(new THREE.ConeGeometry(0.14, 0.4, 8), '#c9a07a', 0, 0.28, 0.6).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.025, 6, 5), '#1a1a1a', s * 0.07, 0.33, 0.55);
      const tl = part(new THREE.ConeGeometry(0.16, 0.7, 8), '#8a6a48', 0, 0.22, -0.75); tl.rotation.x = -Math.PI / 2 - 0.2;
      for (const [x, z] of [[-0.18, 0.25], [0.18, 0.25], [-0.18, -0.25], [0.18, -0.25]]) legs.push(part(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 6), '#6a5038', x, 0.09, z));
    } else if (star.kind === 'frog') {
      // 綠豆: a Taipei tree frog
      part(new THREE.SphereGeometry(0.3, 12, 9), '#5ab040', 0, 0.25, 0, [1, 0.7, 1.1]);
      part(new THREE.SphereGeometry(0.2, 10, 8), '#e8e0a0', 0, 0.2, 0.08, [1, 0.6, 1]);
      for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.08, 8, 6), '#5ab040', s * 0.13, 0.43, 0.18); part(new THREE.SphereGeometry(0.045, 6, 5), '#1a1a1a', s * 0.15, 0.46, 0.23); }
      for (const [x, z] of [[-0.25, 0.2], [0.25, 0.2], [-0.3, -0.15], [0.3, -0.15]]) legs.push(part(new THREE.SphereGeometry(0.08, 6, 5), '#4a9a34', x, 0.06, z, [1.3, 0.5, 1]));
    } else if (star.kind === 'kingfisher') {
      // 翠翠: a common kingfisher, bright blue back, orange belly, a long beak
      part(new THREE.SphereGeometry(0.2, 10, 8), '#2f8ac8', 0, 0.42, 0, [0.85, 0.9, 1.2]);
      part(new THREE.SphereGeometry(0.16, 10, 8), '#e8803a', 0, 0.38, 0.06, [0.8, 0.7, 1]);
      part(new THREE.SphereGeometry(0.15, 10, 8), '#2f8ac8', 0, 0.62, 0.16);
      part(new THREE.ConeGeometry(0.04, 0.26, 6), '#2a2a2a', 0, 0.6, 0.38).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.025, 6, 5), '#1a1a1a', s * 0.08, 0.65, 0.25); part(new THREE.SphereGeometry(0.04, 6, 5), '#f4f2ec', s * 0.1, 0.58, 0.18); }
      part(new THREE.BoxGeometry(0.1, 0.03, 0.2), '#1f6aa8', 0, 0.36, -0.3).rotation.x = -0.3;
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 5), '#e05a3a', s * 0.07, 0.11, 0.02));
    } else if (star.kind === 'owl') {
      // 咕咕: a collared scops owl chick, round, big orange eyes, ear tufts
      part(new THREE.SphereGeometry(0.3, 12, 9), '#9a8468', 0, 0.42, 0, [1, 1.1, 0.9]);
      part(new THREE.SphereGeometry(0.2, 10, 8), '#d9ccb6', 0, 0.38, 0.12, [1, 1.1, 0.6]);
      part(new THREE.SphereGeometry(0.22, 12, 9), '#9a8468', 0, 0.76, 0.02);
      for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.07, 8, 6), '#f2a030', s * 0.08, 0.8, 0.18); part(new THREE.SphereGeometry(0.035, 6, 5), '#1a1a1a', s * 0.08, 0.8, 0.24); part(new THREE.ConeGeometry(0.05, 0.14, 5), '#7a6448', s * 0.13, 0.98, 0).rotation.z = -s * 0.3; }
      part(new THREE.ConeGeometry(0.03, 0.08, 5), '#5a4a3a', 0, 0.73, 0.22).rotation.x = Math.PI;
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 5), '#c9a46a', s * 0.1, 0.07, 0.02));
    } else if (star.kind === 'civet') {
      // 白鼻: a masked palm civet, grey-brown, a black face with a white stripe down the nose
      part(new THREE.SphereGeometry(0.3, 10, 8), '#8a7a6a', 0, 0.38, 0, [0.8, 0.8, 1.5]);
      part(new THREE.SphereGeometry(0.2, 10, 8), '#2f2b2c', 0, 0.48, 0.48, [0.9, 0.85, 1.1]);
      part(new THREE.BoxGeometry(0.05, 0.03, 0.3), '#f4f2ec', 0, 0.62, 0.5);
      part(new THREE.SphereGeometry(0.04, 6, 5), '#1a1a1a', 0, 0.45, 0.7);
      for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.03, 6, 5), '#f2e0a0', s * 0.08, 0.53, 0.62); part(new THREE.ConeGeometry(0.06, 0.12, 5), '#2f2b2c', s * 0.1, 0.66, 0.42); }
      const tl = part(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 8), '#6a5a4a', 0, 0.42, -0.75); tl.rotation.x = -Math.PI / 2 + 0.3;
      for (const [x, z] of [[-0.15, 0.25], [0.15, 0.25], [-0.15, -0.25], [0.15, -0.25]]) legs.push(part(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6), '#2f2b2c', x, 0.12, z));
    } else if (star.kind === 'barbet') {
      // 小五: a Taiwan barbet, green with a red, yellow and blue head
      part(new THREE.SphereGeometry(0.24, 10, 8), '#4fa83a', 0, 0.5, 0, [0.85, 0.9, 1.2]);
      part(new THREE.SphereGeometry(0.16, 10, 8), '#f2c230', 0, 0.72, 0.2);
      part(new THREE.SphereGeometry(0.1, 8, 6), '#d8302a', 0, 0.82, 0.24);
      part(new THREE.SphereGeometry(0.08, 8, 6), '#2f6ac8', 0, 0.74, 0.3);
      part(new THREE.ConeGeometry(0.05, 0.16, 6), '#2a2a2a', 0, 0.7, 0.4).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.025, 6, 5), '#1a1a1a', s * 0.08, 0.76, 0.3);
      part(new THREE.BoxGeometry(0.12, 0.03, 0.35), '#3f8a2f', 0, 0.42, -0.35).rotation.x = -0.4;
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 5), '#7a7a6a', s * 0.08, 0.14, 0.02));
    } else if (star.kind === 'bittern') {
      // 麻麻: a Malayan night heron, brown, a short black crest, standing very still
      part(new THREE.SphereGeometry(0.32, 10, 8), '#8a5a3a', 0, 0.75, 0, [0.8, 1.1, 1]);
      part(new THREE.SphereGeometry(0.18, 10, 8), '#a0683f', 0, 1.15, 0.12);
      part(new THREE.SphereGeometry(0.1, 8, 6), '#1a1a20', 0, 1.27, 0.06);
      part(new THREE.ConeGeometry(0.05, 0.22, 6), '#3a3a3a', 0, 1.12, 0.34).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.03, 6, 5), '#f2c230', s * 0.08, 1.18, 0.24);
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 5), '#8a8a5a', s * 0.1, 0.25, 0.02));
    } else if (star.kind === 'squirrel') {
      // 小象: a red-bellied squirrel from 象山, a big bushy tail
      part(new THREE.SphereGeometry(0.22, 10, 8), '#7a5a40', 0, 0.3, 0, [0.9, 1, 1.3]);
      part(new THREE.SphereGeometry(0.15, 10, 8), '#b8583a', 0, 0.26, 0.12, [0.8, 0.8, 0.8]);
      part(new THREE.SphereGeometry(0.15, 10, 8), '#7a5a40', 0, 0.5, 0.22);
      for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.025, 6, 5), '#1a1a1a', s * 0.07, 0.54, 0.34); part(new THREE.ConeGeometry(0.04, 0.1, 4), '#7a5a40', s * 0.07, 0.66, 0.2); }
      const tail = part(new THREE.CapsuleGeometry(0.13, 0.4, 4, 8), '#8a6a50', 0, 0.55, -0.3);
      tail.rotation.x = -0.4;
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 5), '#5a4030', s * 0.1, 0.06, 0.05));
    } else if (star.kind === 'magpie') {
      // 藍藍: a Taiwan blue magpie, blue body, black head, red beak, a long white-tipped tail
      part(new THREE.SphereGeometry(0.25, 10, 8), '#2f6ac8', 0, 0.55, 0, [0.85, 0.85, 1.3]);
      part(new THREE.SphereGeometry(0.16, 10, 8), '#1a1a20', 0, 0.75, 0.25);
      part(new THREE.ConeGeometry(0.05, 0.18, 6), '#d8302a', 0, 0.73, 0.43).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.03, 6, 5), '#f2c230', s * 0.08, 0.79, 0.34);
      const tl = part(new THREE.BoxGeometry(0.14, 0.03, 0.9), '#2f6ac8', 0, 0.55, -0.7);
      tl.rotation.x = -0.25;
      part(new THREE.BoxGeometry(0.14, 0.035, 0.12), '#f4f4f2', 0, 0.44, -1.14).rotation.x = -0.25;
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 5), '#d8302a', s * 0.08, 0.15, 0.02));
    } else {
      // a bird: goose (white, long neck), duck (yellow), gull (white and grey), pigeon (grey)
      const body = star.kind === 'goose' ? '#fbfaf6' : star.kind === 'duck' ? '#f6d24a' : star.kind === 'pigeon' ? '#8a8e9a' : '#f4f4f2';
      const beak = star.kind === 'gull' ? '#f2c230' : '#f08a2a';
      const big = star.kind === 'goose' ? 1.2 : star.kind === 'pigeon' ? 0.7 : 1;
      part(new THREE.SphereGeometry(0.4 * big, 12, 9), body, 0, 0.55 * big, 0, [0.9, 0.8, 1.3]);
      const neck = star.kind === 'goose' ? 0.5 : 0.2;
      part(new THREE.CylinderGeometry(0.1, 0.13, neck, 8), body, 0, 0.8 * big + neck / 2, 0.32);
      part(new THREE.SphereGeometry(0.22, 10, 8), body, 0, 0.9 * big + neck, 0.36);
      part(new THREE.ConeGeometry(0.08, 0.26, 6), beak, 0, 0.88 * big + neck, 0.6).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.035, 6, 5), '#2a2a2a', s * 0.12, 0.95 * big + neck, 0.5);
      for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.26 * big, 8, 6), star.kind === 'gull' ? '#b8bcc0' : body, s * 0.3 * big, 0.6 * big, -0.05, [0.35, 0.7, 1.2]);
      for (const s of [-1, 1]) legs.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), beak, s * 0.12, 0.15, 0.05));
    }
    m = { group: g, legs, tail: null };
  }
  m.group.scale.multiplyScalar(scale);
  return m;
}

export function createShelter(scene, { civic, world, city = null, save, clock, needs, thoughts, player, pick }) {
  const S = () => {
    const s = save.data.shelter || (save.data.shelter = {});
    s.met = s.met || [];
    s.bond = s.bond || {};
    s.did = s.did || {};
    s.home = s.home || [];
    s.ever = s.ever || [];
    s.patient = s.patient || {};
    s.rescued = s.rescued || 0;
    return s;
  };
  const persist = () => save.update({ shelter: S() });
  const say = (t) => thoughts.say(t);
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const doneToday = (key) => S().did[key] === clock.day;
  const mark = (key) => { S().did[key] = clock.day; persist(); };
  const areaOf = {};
  for (const [d, spots] of Object.entries(AREA_SPOTS)) for (const sp of spots) areaOf[sp] = d;
  const districtOf = (def) => def.district || areaOf[def.near] || 'home';
  const friendsIn = (d) => [...STRAYS, ...STRAY_DOGS].filter((c) => districtOf(c) === d && save.data.explore?.cats?.[c.id]?.friend);
  const starOf = (id) => STAR_LIST.find((q) => q.id === id);
  const lotId = (d) => `shelter_${d}`;
  const level = (d) => (civic.built(lotId(d)) ? civic.level(lotId(d)) : 0);
  const busy = (d) => civic.sites[lotId(d)] && save.data.civic?.lots?.[lotId(d)]?.due != null;

  // ---- what's at each 動物之家: the friends, the 招牌動物, today's patient ----
  const places = {};
  for (const d of Object.keys(STARS)) {
    const site = civic.sites[lotId(d)];
    if (!site) continue;
    const g = new THREE.Group();
    site.g.add(g);
    const P = { d, site, g, key: '' };
    places[d] = P;
    const door = site.W(0, -1.6);
    world.interactables.push({
      name: `shelter_${d}`, x: door.x, z: door.z, y: 0, r: 4,
      enabled: () => level(d) > 0 && !busy(d),
      get label() { return `進去${STARS[d] ? civic.lots.find((l) => l.id === lotId(d))?.name || '動物之家' : '動物之家'}`; },
      run: () => openPlace(d),
    });
  }
  // a fresh patient most days at a clinic (Lv2)
  function rollPatients() {
    const s = S();
    for (const d of Object.keys(places)) {
      if (level(d) < 2) continue;
      const p = s.patient[d];
      if (p && p.day === clock.day) continue;
      if (p && !p.cared && p.day === clock.day - 1) { p.day = clock.day; continue; } // still there, waiting
      if (s.did[`roll_${d}`] === clock.day) continue;
      s.did[`roll_${d}`] = clock.day;
      if (Math.random() < 0.6) { const q = pickOne(PATIENTS); s.patient[d] = { name: q.name, kind: q.kind, color: q.color, well: q.well, day: clock.day }; }
      else delete s.patient[d];
    }
    persist();
  }
  // draw who's there (only when it changes)
  function drawPlace(P) {
    const s = S();
    const lv = level(P.d);
    const star = STARS[P.d];
    const friends = lv ? friendsIn(P.d).slice(0, 6) : [];
    const pat = lv >= 2 ? s.patient[P.d] : null;
    const starHere = lv >= 2 && !s.home.includes(star.id);
    const key = [lv, busy(P.d), friends.map((f) => f.id).join(','), pat && !pat.cared ? pat.name : '', starHere].join('|');
    if (key === P.key) return;
    P.key = key;
    for (const o of [...P.g.children]) P.g.remove(o);
    if (!lv || busy(P.d)) return;
    const spots = [[-5, 1.5], [-3, 3.5], [-1, 1], [2, 2.8], [4.5, 1.2], [-6, 4.5]];
    friends.forEach((f, k) => {
      const m = makeStray(f);
      m.group.position.set(spots[k][0], 0, spots[k][1]);
      m.group.rotation.y = Math.PI + (k % 3 - 1) * 0.6;
      m.group.scale.multiplyScalar(f.dog ? 0.9 : 0.8);
      P.g.add(m.group);
    });
    if (starHere) {
      const m = starModel(star, star.kind === 'cat' || star.kind === 'dog' ? 0.85 : 1);
      m.group.position.set(1, 0, 5.2);
      m.group.rotation.y = Math.PI;
      P.g.add(m.group);
    }
    if (pat && !pat.cared) {
      const m = pat.kind === 'bird' ? starModel({ kind: 'gull' }, 0.45) : starModel({ id: 'patient', kind: pat.kind, color: pat.color }, 0.55);
      if (pat.kind === 'bird') m.group.children.forEach((o) => { if (o.material?.color && o.material.color.getHexString() === 'f4f4f2') o.material = toon(pat.color); });
      m.group.position.set(8, 0, -2.2);
      m.group.rotation.y = Math.PI;
      P.g.add(m.group);
      // a little basket
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.55, 0.35, 12), toon('#c9a46a'));
      basket.position.set(8, 0.17, -2.2);
      P.g.add(basket);
    }
  }

  // ---- inside: a little menu ----
  function openPlace(d) {
    // 共享世界 (James 2026-12-05): another player's 動物之家 can be looked at, only its owner looks after it
    const lot = civic.lots.find((l) => l.id === lotId(d));
    if (lot && civic.foreign?.(lot.district)) { say(`這是${civic.ownerName(lot.district)}的動物之家，大家都被照顧得好好的。照顧和認養只有${civic.ownerName(lot.district)}能做。`); return; }
    const s = S();
    const lv = level(d);
    const star = STARS[d];
    const friends = friendsIn(d);
    const opts = [];
    if (!doneToday(`visit_${d}`)) opts.push({ label: friends.length ? `看看大家（${friends.length} 個朋友在這裡）` : '看看動物之家', run: () => visit(d) });
    const pat = s.patient[d];
    if (lv >= 2 && pat && !pat.cared) opts.push({ label: `照顧${pat.name}`, run: () => care(d) });
    const starHere = lv >= 2 && !s.home.includes(star.id);
    if (starHere && !doneToday(`star_${star.id}`)) opts.push({ label: `陪${star.name}玩${(s.bond[star.id] || 0) < BOND ? `（${s.bond[star.id] || 0}/${BOND}）` : ''}`, run: () => playStar(star) });
    if (starHere && lv >= 3 && (s.bond[star.id] || 0) >= BOND) opts.push({ label: `認養${star.name}回家`, run: () => adopt(star) });
    if (lv >= 3) opts.push({ label: '🛍 愛心小舖（動物區的擺飾）', run: () => shop(d) });
    if (lv < 2) opts.push({ label: '（擴建成醫療站，招牌動物就會住進來）', run: () => civic.open(lotId(d)) });
    else if (lv < 3) opts.push({ label: '（擴建成認養廣場，就能認養回家）', run: () => civic.open(lotId(d)) });
    if (!opts.length || (opts.length === 1 && opts[0].label.startsWith('（'))) opts.unshift({ label: '今天大家都很好，明天再來', run: () => say('動物們都睡得好熟。') });
    pick(civic.lots.find((l) => l.id === lotId(d))?.name || '動物之家', opts);
  }
  function visit(d) {
    if (doneToday(`visit_${d}`)) return;
    mark(`visit_${d}`);
    const friends = friendsIn(d);
    needs?.bump('fun', 15);
    player.setMood?.('smile', 3);
    if (!friends.length) { say('動物之家還空空的。在這一區多交幾個街貓街犬朋友，牠們就會來這裡。'); return; }
    const f = pickOne(friends);
    if (Math.random() < 0.35) { const got = pickOne(['瓶蓋', '紙箱', '樹枝', '寶特瓶']); save.addItem(got, 1); say(`大家都圍過來了！${f.name}叼了一個${got}給我。`); }
    else say(pickOne([`${f.name}在窩裡睡得好香，肚子一起一伏的。`, `大家搶著要我摸，${f.name}擠在最前面。`, `幫大家添了飼料和水，${f.name}吃得好開心。`]));
  }
  function care(d) {
    const s = S();
    const p = s.patient[d];
    if (!p || p.cared) return;
    p.cared = true;
    s.rescued += 1;
    persist();
    needs?.bump('fun', 10);
    player.setMood?.('smile', 3);
    say(`輕輕幫${p.name.replace(/^(翅膀受傷的|淋雨感冒的|腳扭到的|迷路的|被魚線纏住的|肚子不舒服的)/, '')}擦乾淨、餵了一點東西……${p.well}（照顧過 ${s.rescued} 隻）`);
  }
  function playStar(star) {
    const s = S();
    if (doneToday(`star_${star.id}`)) return;
    mark(`star_${star.id}`);
    if (!s.met.includes(star.id)) s.met.push(star.id);
    s.bond[star.id] = Math.min(BOND, (s.bond[star.id] || 0) + 1);
    persist();
    needs?.bump('fun', 12);
    player.setMood?.('smile', 3);
    const lines = {
      cat: `${star.name}用三隻腳追著逗貓棒跑，一點都不輸別的貓！`,
      dog: `${star.name}慢慢走過來，把頭靠在我身上。`,
      goose: `${star.name}跟在我後面走來走去，叫得好大聲。`,
      rabbit: `${star.name}蹦到我旁邊，鼻子一直動。`,
      duck: `${star.name}在水盆裡洗澡，水都潑到我身上了！`,
      gull: `${star.name}拍拍翅膀，在我頭上繞了一圈又停回欄杆。`,
      turtle: `${star.name}慢慢把頭伸出來，聞了聞我的鼻子，又慢慢縮回去。`,
      egret: `${star.name}單腳站著，歪頭看我，然後把另一隻腳也放下來了。`,
      pig: `${star.name}用鼻子拱我的手，哼哼哼地要豆渣吃。`,
      pigeon: `${star.name}咕咕咕地繞著我轉圈，還點了三次頭。`,
      magpie: `${star.name}從樹枝上跳下來，用紅紅的嘴巴啄了一下我的鈴鐺。`,
      squirrel: `${star.name}爬上我的背，把一顆堅果塞進我的項圈裡。`,
      pangolin: `${star.name}捲成一顆球滾到我腳邊，又慢慢打開來看我。`,
      frog: `${star.name}跳到我的鼻子上，呱了一聲又跳回水盆。`,
      barbet: `${star.name}在樹洞口叩叩叩地叫，像在敲木魚。`,
      bittern: `${star.name}站著一動也不動……我跟牠比賽誰先動，我輸了。`,
      kingfisher: `${star.name}咻一下衝進水盆，叼起一片葉子，又飛回竹竿上。`,
      owl: `${star.name}張開一隻眼睛看我，咕了一聲，又閉起來睡覺了。`,
      civet: `${star.name}從水果籃後面探出頭，鼻子上的白線一動一動的。`,
    };
    say(`${lines[star.kind] || `陪${star.name}玩了一下。`}${s.bond[star.id] >= BOND ? `（${star.name}把我當朋友了！${level(star.district) >= 3 ? '可以認養了。' : '動物之家擴建成認養廣場就能認養。'}）` : `（${s.bond[star.id]}/${BOND}）`}`);
  }
  function adopt(star) {
    const s = S();
    if (s.home.includes(star.id)) return;
    const cap = capOf(penLevel());
    if (s.home.length >= cap) { say(penLevel() < PEN.length ? `家裡已經住了 ${cap} 隻，住不下了。到三合院旁邊的空地蓋${PEN[penLevel()].name}，就能住 ${PEN[penLevel()].cap} 隻（或先把一隻送回動物之家）。` : `家裡已經住了 ${cap} 隻了。先把一隻送回牠的動物之家，才能接${star.name}回家。`); return; }
    s.home.push(star.id);
    if (!s.ever.includes(star.id)) s.ever.push(star.id);
    persist();
    needs?.bump('fun', 20);
    player.setMood?.('smile', 5);
    say(`認養了${star.name}！牠會住在家裡的院子，回家就看得到牠。`);
    drawHome();
  }

  // ---- at home: the adopted ones walk about the 三合院's yard ----
  const F = world.homeFrame;
  const pets = {}; // id -> { m, x, z, tx, tz, wait }
  const yard = (x, z) => { const [wx, wz] = F.at(x, F.front + z); return [wx, wz]; };
  const randYard = () => {
    if (penLevel()) return [PEN_RECT.x0 + 0.8 + Math.random() * (PEN_RECT.x1 - PEN_RECT.x0 - 1.6), PEN_RECT.z0 + 0.8 + Math.random() * (PEN_RECT.z1 - PEN_RECT.z0 - 1.6)];
    // (James 2026-12-06 三合院擴建: the 埕 they roam grows with the house, the path to the door stays clear)
    const f = F.dims?.f || 1;
    let x = (-7 + Math.random() * 14) * f; if (Math.abs(x) < 1.6) x = Math.sign(x || 1) * (1.6 + Math.random() * 2); return [x, (1.5 + Math.random() * 9) * f];
  };
  // ---- the 動物區 beside the house ----
  const P = () => {
    const p = save.data.pen || (save.data.pen = { level: 0, due: null });
    if (!p.owned) {
      // pens built before the pieces were sold (earlier the same day) keep what they came with
      p.owned = []; p.slots = {};
      const give = (id, slot) => { p.owned.push(id); p.slots[slot] = id; };
      if (p.level >= 1) { give('woodHut', 'A'); give('shadeTree', 'B'); }
      if (p.level >= 2) { give('hutch', 'C'); give('dogHouse', 'D'); give('catTower', 'E'); give('pond', 'H'); give('perch', 'F'); }
    }
    return p;
  };
  const slotsOpen = () => (penLevel() ? SLOT_ORDER.slice(0, PEN[penLevel() - 1].slots) : []);
  const placed = () => { const p = P(); const out = {}; for (const k of slotsOpen()) if (p.slots[k]) out[k] = p.slots[k]; return out; };
  const penLevel = () => P().level || 0;
  const READY = 7 * 60;
  const penRoot = new THREE.Group();
  if (F) {
    const [ox, oz] = F.at(0, F.front);
    penRoot.matrixAutoUpdate = false;
    penRoot.matrix.set(F.u[0], 0, F.n[0], ox, 0, 1, 0, 0, F.u[1], 0, F.n[1], oz, 0, 0, 0, 1);
    scene.add(penRoot);
    penRoot.updateMatrixWorld(true);
  }
  let penShown = null;
  const spinners = [];
  let penKey = '';
  const penSolids = [];
  function drawPen() {
    if (!F) return;
    const p = P();
    const key = `${p.level}|${p.due != null}|${JSON.stringify(placed())}`;
    if (key === penKey) return;
    penKey = key;
    if (penShown) { penRoot.remove(penShown); penShown = null; }
    const g = new THREE.Group();
    const part = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, typeof c === 'string' ? toon(c) : c); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    const { x0, x1, z0, z1 } = PEN_RECT;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    if (p.due != null) {
      part(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), '#b9a58a', cx, 0.03, cz);
      for (let k = 0; k < 7; k++) part(new THREE.BoxGeometry(1.4, 1, 0.12), k % 2 ? '#f4f2ec' : '#e0703a', x0 + 1 + k * 1.6, 0.5, z0);
      part(new THREE.ConeGeometry(1.2, 1.1, 10), '#d9c08a', cx - 3, 0.55, cz + 2);
      part(new THREE.BoxGeometry(1.2, 1.2, 1.2), '#e0b030', cx + 3, 0.6, cz + 2);
    } else if (p.level) {
      part(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), '#8fbf6a', cx, 0.04, cz).castShadow = false;
      // the white fence, with a gate toward the 埕
      const post = (x, z) => part(new THREE.BoxGeometry(0.14, 1.1, 0.14), '#f4f2ec', x, 0.55, z);
      for (let x = x0; x <= x1 + 0.01; x += 1) { post(x, z1); if (Math.abs(x - cx) > 1.2) post(x, z0); }
      for (let z = z0; z <= z1 + 0.01; z += 1) { post(x0, z); post(x1, z); }
      for (const y of [0.4, 0.85]) {
        part(new THREE.BoxGeometry(x1 - x0, 0.08, 0.06), '#f4f2ec', cx, y, z1);
        for (const [a, b] of [[x0, cx - 1.2], [cx + 1.2, x1]]) part(new THREE.BoxGeometry(b - a, 0.08, 0.06), '#f4f2ec', (a + b) / 2, y, z0);
        for (const x of [x0, x1]) part(new THREE.BoxGeometry(0.06, 0.08, z1 - z0), '#f4f2ec', x, y, cz);
      }
      // water bowls by the gate; the rest is what's been bought and put out
      for (const x of [cx - 1, cx + 0.2]) { part(new THREE.CylinderGeometry(0.4, 0.32, 0.2, 12), '#e9e2cf', x, 0.1, z0 + 1.6); part(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 12), '#6fb0d8', x, 0.2, z0 + 1.6); }
      spinners.length = 0;
      for (const [k, id] of Object.entries(placed())) {
        const m = penItemModel(id);
        m.position.set(PEN_SLOTS[k].x, 0, PEN_SLOTS[k].z);
        m.traverse((o) => { if (o.name === 'spin') spinners.push(o); });
        g.add(m);
      }
    } else {
      // the empty ground: a low rope round it
      part(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), '#a8977c', cx, 0.03, cz).castShadow = false;
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) part(new THREE.BoxGeometry(0.18, 0.9, 0.18), '#c9a46a', x, 0.45, z);
      for (const z of [z0, z1]) part(new THREE.BoxGeometry(x1 - x0, 0.05, 0.05), '#e0703a', cx, 0.75, z);
      for (const x of [x0, x1]) part(new THREE.BoxGeometry(0.05, 0.05, z1 - z0), '#e0703a', x, 0.75, cz);
    }
    // the sign by the gate
    part(new THREE.BoxGeometry(0.12, 1.8, 0.12), '#7a5a3e', cx + 2, 0.9, z0 - 0.4);
    part(new THREE.BoxGeometry(1.6, 0.8, 0.08), '#f6efe0', cx + 2, 1.6, z0 - 0.4);
    penRoot.add(g);
    penShown = g;
    // the fence is solid (the gate stays open)
    for (const b of penSolids) b.enabled = false;
    penSolids.length = 0;
    if (p.level && city) {
      const box = (ax, az, bx, bz) => {
        const pts = [F.at(ax, F.front + az), F.at(bx, F.front + bz)];
        const b = { min: new THREE.Vector3(Math.min(pts[0][0], pts[1][0]) - 0.1, 0, Math.min(pts[0][1], pts[1][1]) - 0.1), max: new THREE.Vector3(Math.max(pts[0][0], pts[1][0]) + 0.1, 1.1, Math.max(pts[0][1], pts[1][1]) + 0.1), enabled: true };
        penSolids.push(b);
      };
      box(x0, z1, x1, z1); box(x0, z0, x0, z1); box(x1, z0, x1, z1); box(x0, z0, cx - 1.2, z0); box(cx + 1.2, z0, x1, z0);
      city.addColliders(penSolids);
    }
  }
  function penMenu() {
    const p = P();
    const lv = penLevel();
    if (p.due != null) { say(`${PEN[lv].name}施工中，第 ${Math.floor(p.due / 1440) + 1} 天早上 7 點完工。`); return; }
    const opts = [];
    const nx = PEN[lv];
    if (nx) {
      opts.push({ label: `${lv ? '擴建' : '蓋'}${nx.name}（${nx.fish} 條・${nx.days} 天）`, run: () => {
        if ((save.data.fish || 0) < nx.fish) { say(`${nx.name}要 ${nx.fish} 條小魚乾，身上只有 ${Math.floor(save.data.fish || 0)} 條。`); return; }
        save.addFish(-nx.fish);
        p.due = (Math.floor(clock.total / 1440) + nx.days) * 1440 + READY;
        save.update({ pen: p });
        drawPen();
        say(`${nx.name}開工了！${nx.desc.split('。')[0]}。第 ${Math.floor(p.due / 1440) + 1} 天早上 7 點完工。`);
      } });
    }
    if (lv) opts.push({ label: `布置${PEN[lv - 1].name}（${Object.keys(placed()).length}/${slotsOpen().length} 個位置）`, run: () => arrange() });
    const home = S().home.map((id) => starOf(id)?.name).filter(Boolean);
    opts.push({ label: `（現在可以住 ${capOf(lv)} 隻${home.length ? `：${home.join('、')}` : ''}）`, run: () => say(nx ? nx.desc : '六隻招牌動物都住得下了。') });
    pick(lv ? PEN[lv - 1].name : '動物區預定地', opts);
  }
  // ---- 布置: put the bought pieces on the spots ----
  const itemPic = (id) => snap(`penItem:${id}`, () => penItemModel(id), { angle: 0.6, tilt: 0.45, pad: 1.15 });
  const withPic = (id, text) => `<span class="pen-pick">${img(itemPic(id))}<span>${text}</span></span>`;
  function arrange() {
    const p = P();
    if (!p.owned.length) { say('還沒有東西可以擺。各區動物之家擴建成認養廣場以後，裡面的愛心小舖有賣。'); return; }
    pick(`布置${PEN[penLevel() - 1].name}：選一個位置`, slotsOpen().map((k) => ({
      label: p.slots[k] ? withPic(p.slots[k], `${PEN_SLOTS[k].name}：${PEN_ITEMS[p.slots[k]].name}`) : `${PEN_SLOTS[k].name}：（空的）`,
      run: () => arrangeSlot(k),
    })));
  }
  function arrangeSlot(k) {
    const p = P();
    const where = (id) => slotsOpen().find((q) => p.slots[q] === id);
    const opts = p.owned.filter((id) => id !== p.slots[k]).map((id) => ({
      label: withPic(id, `${PEN_ITEMS[id].name}${where(id) ? `（從${PEN_SLOTS[where(id)].name}搬過來）` : ''}`),
      run: () => {
        const from = where(id);
        if (from) delete p.slots[from];
        p.slots[k] = id;
        save.update({ pen: p });
        drawPen();
        play('place');
        say(`${PEN_ITEMS[id].name}放好了。`);
      },
    }));
    if (p.slots[k]) opts.push({ label: `把${PEN_ITEMS[p.slots[k]].name}收起來`, run: () => { delete p.slots[k]; save.update({ pen: p }); drawPen(); } });
    if (!opts.length) { say('沒有別的東西可以換了。'); return; }
    pick(`${PEN_SLOTS[k].name}要放什麼？`, opts);
  }
  // ---- 愛心小舖: each 動物之家's own pieces, once it's a 認養廣場 ----
  function shop(d) {
    const p = P();
    const items = Object.entries(PEN_ITEMS).filter(([, it]) => it.shop === d);
    pick(`${DISTRICTS[d]?.name || ''}動物之家・愛心小舖（收入都給動物之家）`, items.map(([id, it]) => {
      const has = p.owned.includes(id);
      const forWho = it.star ? `・${starOf(it.star)?.name}的家` : '';
      return {
        label: withPic(id, `${it.name}${forWho}　${has ? '✅ 已經有了' : `${it.fish} 條`}<small>${it.desc}</small>`),
        disabled: has,
        run: () => {
          if ((save.data.fish || 0) < it.fish) { say(`${it.name}要 ${it.fish} 條，身上只有 ${Math.floor(save.data.fish || 0)} 條。`); return; }
          save.addFish(-it.fish);
          p.owned.push(id);
          const free = slotsOpen().find((q) => !p.slots[q]);
          if (free) p.slots[free] = id;
          save.update({ pen: p });
          drawPen();
          play('pay', it.fish);
          say(!penLevel() ? `買了${it.name}！先收在家裡，蓋好三合院旁邊的動物區就能擺出來。` : free ? `買了${it.name}！已經擺在動物區的${PEN_SLOTS[free].name}，到告示牌可以換位置。` : `買了${it.name}！動物區的位置滿了，到告示牌「布置」換一下。`);
        },
      };
    }));
  }
  if (F) {
    const [sx, sz] = F.at((PEN_RECT.x0 + PEN_RECT.x1) / 2 + 2, F.front + PEN_RECT.z0 - 1.2);
    world.interactables.push({
      name: 'petPen', x: sx, z: sz, y: 0, r: 3,
      get label() { const p = P(); return p.due != null ? '動物區施工中' : penLevel() >= PEN.length ? `${PEN[PEN.length - 1].name}` : penLevel() ? `擴建成${PEN[penLevel()].name}` : '動物區預定地（給認養的動物住）'; },
      run: () => penMenu(),
    });
  }
  drawPen();
  function drawHome() {
    if (!F) return;
    const s = S();
    for (const id of Object.keys(pets)) if (!s.home.includes(id)) { scene.remove(pets[id].m.group); delete pets[id]; }
    for (const id of s.home) {
      if (pets[id]) continue;
      const star = starOf(id);
      if (!star) continue;
      const m = starModel(star, star.kind === 'cat' || star.kind === 'dog' ? 0.8 : 0.9);
      scene.add(m.group);
      const [x, z] = randYard();
      const pet = { m, star, x, z, tx: x, tz: z, wait: Math.random() * 3 };
      pets[id] = pet;
      world.interactables.push({
        name: `pet_${id}`, y: 0, r: 2.4,
        get x() { return pet.m.group.position.x; },
        get z() { return pet.m.group.position.z; },
        enabled: () => !!pets[id],
        get label() { return `${star.name}（認養的${{ cat: '貓', dog: '狗', goose: '鵝', rabbit: '兔子', duck: '鴨子', gull: '海鷗', turtle: '烏龜', egret: '白鷺鷥', pig: '小豬', pigeon: '鴿子', magpie: '藍鵲', squirrel: '松鼠', pangolin: '穿山甲', frog: '樹蛙', barbet: '五色鳥', bittern: '黑冠麻鷺', kingfisher: '翠鳥', owl: '領角鴞', civet: '白鼻心' }[star.kind]}）`; },
        run: () => petMenu(id),
      });
    }
  }
  function petMenu(id) {
    const pet = pets[id];
    if (!pet) return;
    const st = pet.star;
    const opts = [];
    if (!doneToday(`pet_${id}`)) opts.push({ label: `陪${st.name}玩`, run: () => { mark(`pet_${id}`); needs?.bump('fun', 12); player.setMood?.('smile', 3); say(pickOne([`${st.name}在院子裡跑來跑去，我追不到！`, `${st.name}窩在我旁邊曬太陽。`, `跟${st.name}在埕上玩了好久。`])); } });
    else opts.push({ label: `摸摸${st.name}`, run: () => say(`${st.name}很開心。今天已經玩過了，明天再一起玩。`) });
    opts.push({ label: `送${st.name}回${civic.lots.find((l) => l.id === lotId(st.district))?.name || '動物之家'}`, run: () => {
      const s = S();
      s.home = s.home.filter((q) => q !== id);
      persist();
      drawHome();
      say(`${st.name}回動物之家住了。想牠的時候去看看，隨時可以再接回來。`);
    } });
    pick(st.name, opts);
  }
  drawHome();
  // the 招牌動物 arrives with the clinic
  civic.setOnLevel((id, lv) => {
    const d = id.replace(/^shelter_/, '');
    if (!STARS[d]) return;
    if (lv === 1) say('動物之家蓋好了！這一區的街貓街犬朋友都會來這裡。');
    if (lv === 2) say(`${STARS[d].came}牠叫${STARS[d].name}，常去看牠吧。`);
    if (lv === 3) say(`認養廣場開好了！跟${STARS[d].name}變成好朋友，就能帶牠回家。`);
  });

  // ---- every frame / second ----
  let tick = 0;
  function update(dt) {
    tick -= dt;
    if (tick <= 0) {
      tick = 1;
      rollPatients();
      for (const Pl of Object.values(places)) drawPlace(Pl);
      if (Object.keys(pets).length !== S().home.length) drawHome();
      const pn = P();
      if (pn.due != null && clock.total >= pn.due) {
        pn.due = null;
        pn.level = (pn.level || 0) + 1;
        save.update({ pen: pn });
        drawPen();
        for (const pet of Object.values(pets)) { [pet.x, pet.z] = randYard(); [pet.tx, pet.tz] = [pet.x, pet.z]; }
        say(`${PEN[pn.level - 1].name}蓋好了！認養的動物可以住 ${capOf(pn.level)} 隻。`);
      }
    }
    if (!F) return;
    for (const o of spinners) o.rotation.z += dt * 1.5;
    const near = Object.keys(pets).length && Math.hypot(player.pos.x - yard(0, 6)[0], player.pos.z - yard(0, 6)[1]) < 120;
    for (const pet of Object.values(pets)) {
      pet.m.group.visible = !!near;
      if (!near) continue;
      if (pet.wait > 0) pet.wait -= dt;
      else {
        const dx = pet.tx - pet.x;
        const dz = pet.tz - pet.z;
        const L = Math.hypot(dx, dz);
        if (L < 0.2) {
          if (pet.going) { pet.on = pet.going; pet.going = null; pet.wait = 8 + Math.random() * 10; } // on its piece a good while
          else {
            pet.on = null;
            pet.wait = 2 + Math.random() * 5;
            const mine = penLevel() ? Object.entries(placed()).filter(([, id]) => PEN_ITEMS[id].star === pet.star.id || (id === 'pond' && ['yaya', 'daidai'].includes(pet.star.id))) : [];
            if (mine.length && Math.random() < 0.45) {
              const [k, id] = mine[Math.floor(Math.random() * mine.length)];
              const how = id === 'pond' ? 'swim' : PEN_ITEMS[id].use;
              const [ox, oz] = USE_AT[how];
              [pet.tx, pet.tz] = [PEN_SLOTS[k].x + ox + (how === 'swim' ? (Math.random() - 0.5) * 1.2 : 0), PEN_SLOTS[k].z + oz];
              pet.going = how;
            } else [pet.tx, pet.tz] = randYard();
          }
        }
        else {
          const sp = Math.min(L, dt * 1.1);
          pet.x += (dx / L) * sp;
          pet.z += (dz / L) * sp;
        }
      }
      const [wx, wz] = yard(pet.x, pet.z);
      const [ax, az] = yard(pet.x + (pet.tx - pet.x) * 0.01 + 0.0001, pet.z + (pet.tz - pet.z) * 0.01);
      // up on a cat tower or a perch, bobbing in the pond
      const up = pet.on === 'top' ? USE_AT.top[2] : pet.on === 'swim' ? -0.08 + Math.sin(performance.now() / 500) * 0.03 : 0;
      pet.y = (pet.y || 0) + (up - (pet.y || 0)) * Math.min(1, dt * 4);
      pet.m.group.position.set(wx, pet.y, wz);
      if (pet.wait <= 0) pet.m.group.rotation.y = Math.atan2(ax - wx, az - wz);
      const walk = pet.wait <= 0 ? Math.sin(performance.now() / 120) * 0.5 : 0;
      pet.m.legs?.forEach((l, k) => { l.rotation.x = (k % 2 ? 1 : -1) * walk; });
    }
  }
  return {
    update, open: openPlace,
    get state() { return S(); },
    debug: { places: () => places, pets: () => pets, roll: rollPatients, shop, arrange },
  };
}
