import * as THREE from 'three';
import { toon } from '../parts.js';
import { mulberry, DISTRICT_AREAS, GEO } from './city.js';
import { makePerson } from './npc.js';
import { gridPlan } from './walkpilot.js';
import { seedName, CATALOG } from './furniture.js';
import { CLOTHES, CAT_WEAR } from './wardrobe.js';
import { NAP_SPOTS, napSpotOf, napProp, DREAMS } from './nap.js';

// 探索 (James 2026-12-05): three things to find on foot.
//
// 1. 祕密景點: ten hidden places (pocket gardens down the lanes, old low roofs to climb up crate by
//    crate, quiet spots on the riverbanks). The first time the cat gets there: a thought, a small
//    reward, and an entry in the 圖鑑. Found ones show on the map.
// 2. 街貓: four street cats, one to an area. Feed one (乾乾、罐罐 or 肉泥 from the backpack, once a
//    game day) three times and it is a friend: it trots after 小咪 round its patch, and it will lead
//    the way to the secret places it knows that 小咪 has not found yet.
// 3. 每日隨機事件: each game day a handful of things turn up in different places: a snack cart, a
//    busker, something someone dropped (with them looking for it nearby).
//
// save.data.explore = { spots: [ids found], cats: { id: { fed, day, friend } },
//                       events: { day, done: [ids] } }

const SIDEWALK = 3.2;
// the middle of 三重 in the game's metres (OSM 重陽路一帶 × GEO)
export const SANCHONG = [690, -1300];
// 永和起始線 (James 2026-12-05): the middle of each new district's fetched box, in world units
const areaMid = (k, fb) => { const a = DISTRICT_AREAS[k]; return a ? [((a[0][0] + a[1][0]) / 2) * GEO, ((a[0][1] + a[1][1]) / 2) * GEO] : fb; };
const ZH = areaMid('zhonghe', [1150, 1820]);
const XD = areaMid('xindian', [2310, 2950]);
const ZZ = areaMid('zhongzheng', [1690, 140]);
const DA = areaMid('daan', [2560, 230]);
const JM = areaMid('jingmei', [2926, 1592]);
const MZ = areaMid('muzha', [4036, 1769]);
const SK = areaMid('shenkeng', [5852, 1216]);

// ---- the secret places ----
// lot: a lot city.js keeps free (purpose); river: a riverbank found near a place at runtime
export const SPOTS = [
  { id: 'gardenHome', lot: 'spotGardenHome', kind: 'garden', name: '金門街的祕密花園', line: '兩棟公寓中間藏著一個小花園……有人每天在澆花。', desc: '巷子底的小花園，有長椅和開不完的花。', fish: 8, seed: 'marigold' },
  { id: 'roofHome', lot: 'spotRoofHome', kind: 'roof', name: '老公寓的鐵皮屋頂', line: '從屋頂看下去，金門街的屋頂連成一片。風好舒服。', desc: '踩著箱子和冷氣機爬上去的鐵皮屋頂，看得到整條街。', fish: 10 },
  { id: 'riverHome', river: 'home', kind: 'river', name: '浮洲河堤的夕陽', line: '河堤上好安靜，大漢溪慢慢流。等一下太陽會掉進河裡吧。', desc: '大漢溪邊的小木平台，傍晚會有很漂亮的夕陽。', fish: 10 },
  { id: 'gardenLin', lot: 'spotGardenLin', kind: 'garden', name: '林家花園後巷的小庭院', line: '林家花園後面還有一個小庭院！我們林家果然很大。', desc: '老房子後面的小庭院，石燈籠旁邊很涼。', fish: 8, seed: 'rose' },
  { id: 'roofStation', lot: 'spotRoofStation', kind: 'roof', name: '車站旁的屋頂', line: '這裡看得到火車進站，一班接一班。', desc: '板橋車站附近的老屋頂，數火車的好地方。', fish: 12 },
  { id: 'gardenTemple', lot: 'spotGardenTemple', kind: 'garden', name: '慈祐宮後的小廟埕', line: '廟後面的小埕，阿伯在這裡泡茶下棋。好香。', desc: '新莊老街廟後的小空地，下午有人泡茶。', fish: 8, seed: 'sunflower' },
  { id: 'roofXinzhuang', lot: 'spotRoofXinzhuang', kind: 'roof', name: '新莊的老屋頂', line: '爬上來了！遠遠看得到新莊體育館。', desc: '新莊一棟老房子的屋頂，晚上看得到球場的燈。', fish: 12 },
  { id: 'riverXinzhuang', river: 'xinzhuang', kind: 'river', name: '新莊河濱的蘆葦叢', line: '蘆葦比我還高，風一吹沙沙響。', desc: '大漢溪新莊這一側的河濱，蘆葦長得好高。', fish: 10 },
  { id: 'gardenSCU', lot: 'spotGardenSCU', kind: 'garden', name: '外雙溪山腳的小平台', line: '山腳下的小平台，聽得到溪水聲。上班前可以來這裡發呆。', desc: '東吳附近山腳的小平台，有一棵老樹。', fish: 10, seed: 'sunflower' },
  { id: 'riverSCU', river: 'scu', kind: 'river', name: '外雙溪的大石頭', line: '溪邊的大石頭曬得暖暖的，好適合躺。', desc: '外雙溪邊被太陽曬暖的大石頭。', fish: 10 },
  // 三重 (James 2026-12-05 中期規劃書): only once 三重 is open (civic.js); district: gated by explore.gate
  { id: 'riverSanchong', river: 'sanchong', district: 'sanchong', kind: 'river', name: '疏洪道河堤', line: '河堤好寬，風很大。對岸是新莊，阿伯在這裡釣豆仔魚。', desc: '三重的河堤，看得到整片疏洪道的草原。', fish: 12 },
  { id: 'gardenSanchong', lot: 'spotGardenSanchong', district: 'sanchong', kind: 'garden', name: '老廟埕後的小庭院', line: '廟後面還有一個小庭院，金爐的煙飄過來，香香的。', desc: '三重老廟後面的小庭院，阿嬤在這裡摺金紙。', fish: 10, seed: 'marigold' },
  { id: 'riverShilin', river: 'shilin', district: 'shilin', kind: 'river', name: '基隆河畔的自行車道', line: '基隆河在這裡轉了一個彎，對面是大直的高樓。騎腳踏車的人一直按鈴。', desc: '百齡橋下的河濱，有長長的自行車道。', fish: 12 },
  { id: 'gardenShilin', lot: 'spotGardenShilin', district: 'shilin', kind: 'garden', name: '芝山岩的老樟樹', line: '爬上芝山岩，老樟樹下好涼。猴子……應該不會出現吧？', desc: '芝山岩步道上的老樟樹，樹下有石椅。', fish: 12, seed: 'tulip' },
  { id: 'roofShilin', lot: 'spotRoofShilin', district: 'shilin', kind: 'roof', name: '士林老社區的屋頂', line: '從屋頂看得到士林夜市的招牌一個一個亮起來。', desc: '士林老社區的公寓屋頂，晚上聞得到夜市的香味。', fish: 14 },
  // 蘆洲 (fifth stage)
  { id: 'riverLuzhou', river: 'luzhou', district: 'luzhou', kind: 'river', name: '疏洪道邊的老渡口', line: '以前從這裡坐船到對岸。現在只剩一個小碼頭，阿伯在這裡釣鱸魚。', desc: '蘆洲疏洪道邊的小碼頭，河口的魚會游進來。', fish: 12 },
  { id: 'gardenLuzhou', lot: 'spotGardenLuzhou', district: 'luzhou', kind: 'garden', name: '李宅古厝的後院', line: '古厝後面的小院子，紅磚牆長滿了青苔。好安靜，像一百年前。', desc: '蘆洲李宅後面的小院子，有一口老井。', fish: 12, seed: 'lily' },
  { id: 'roofLuzhou', lot: 'spotRoofLuzhou', district: 'luzhou', kind: 'roof', name: '老街巷弄的屋頂', line: '巷子窄到兩邊的屋頂快碰在一起，一路跳過去都不用下來。', desc: '蘆洲老街巷子上的屋頂，聞得到切仔麵的香味。', fish: 14 },
  // 淡水 (sixth stage)
  { id: 'riverTamsui', river: 'tamsui', district: 'tamsui', kind: 'river', name: '淡水河岸的夕陽', line: '河對面是觀音山，太陽準備掉進海裡了。整條河都變成橘色的。', desc: '淡水老街旁的河岸，看夕陽最好的地方。', fish: 15 },
  { id: 'gardenTamsui', lot: 'spotGardenTamsui', district: 'tamsui', kind: 'garden', name: '紅毛城後的小坡', line: '紅磚城堡後面的小草坡，大榕樹下好涼，聽得到教堂的鐘聲。', desc: '紅毛城和真理大學中間的小坡，有一棵大榕樹。', fish: 15, seed: 'orchid' },
  { id: 'roofTamsui', lot: 'spotRoofTamsui', district: 'tamsui', kind: 'roof', name: '老街的屋頂', line: '從老街的屋頂看過去，一邊是河，一邊是山上的老房子。', desc: '淡水老街二樓的屋頂，看得到渡船頭。', fish: 16 },
  // 大同、中山 (James 2026-12-05)
  { id: 'riverDatong', lot: 'spotRiverDatong', district: 'datong', kind: 'river', name: '大稻埕的河堤', line: '台北橋就在旁邊，機車一台接一台。河對面是三重，傍晚的天空變成粉紅色。', desc: '大稻埕碼頭旁的河堤，看得到台北橋和夕陽。', fish: 14 },
  { id: 'gardenDatong', lot: 'spotGardenDatong', district: 'datong', kind: 'garden', name: '慈聖宮前的老樹下', line: '廟前的大榕樹下擺滿了小吃攤，阿伯在樹下打盹。', desc: '大稻埕慈聖宮前的老榕樹，樹下好涼。', fish: 14, seed: 'marigold' },
  { id: 'roofDatong', lot: 'spotRoofDatong', district: 'datong', kind: 'roof', name: '迪化街洋樓的屋頂', line: '洋樓上面有好多雕花，從這裡看得到一整排老房子的山牆。', desc: '迪化街老洋樓的屋頂，山牆上刻著老店號。', fish: 15 },
  { id: 'riverZhongshan', river: 'zhongshan', district: 'zhongshan', kind: 'river', name: '基隆河的河濱草地', line: '基隆河在這裡好寬，對面是大直的摩天輪。飛機從頭上飛過去，好大聲！', desc: '大佳河濱公園的草地，看得到飛機降落。', fish: 14 },
  { id: 'gardenZhongshan', lot: 'spotGardenZhongshan', district: 'zhongshan', kind: 'garden', name: '林安泰古厝的後院', line: '古厝後面的小池塘，鯉魚游得好慢，時間好像停住了。', desc: '林安泰古厝後面的庭院，有一個月洞門。', fish: 15, seed: 'lily' },
  { id: 'roofZhongshan', lot: 'spotRoofZhongshan', district: 'zhongshan', kind: 'roof', name: '中山北路的老公寓頂樓', line: '樟樹的樹冠在腳下連成一條綠色的河，一路流到圓山。', desc: '中山北路老公寓的頂樓，看得到整排樟樹。', fish: 16 },
  // 北投、萬華、永和、信義 (James 2026-12-05「D好了」)
  { id: 'riverYonghe', lot: 'spotRiverYonghe', district: 'yonghe', kind: 'river', name: '中正橋下的河濱', line: '新店溪在這裡轉一個彎，對岸就是台北。橋上的機車聲轟隆隆的。', desc: '中正橋下的河濱草地，看得到對岸的台北。', fish: 12 },
  { id: 'gardenYonghe', lot: 'spotGardenYonghe', district: 'yonghe', kind: 'garden', name: '眷村老榕樹下', line: '老榕樹的鬍鬚垂到地上，樹下有人在下象棋。', desc: '永和老社區裡的大榕樹，樹下好涼。', fish: 12, seed: 'marigold' },
  { id: 'roofYonghe', lot: 'spotRoofYonghe', district: 'yonghe', kind: 'roof', name: '豆漿店樓上的頂樓', line: '一大早樓下就在磨豆漿，香味一路飄上來。', desc: '永和豆漿老店樓上的頂樓。', fish: 13 },
  { id: 'riverWanhua', lot: 'spotRiverWanhua', district: 'wanhua', kind: 'river', name: '淡水河的老堤防', line: '以前船都停在這裡，叫艋舺。現在只剩河風和騎腳踏車的人。', desc: '萬華河濱的老堤防，看得到華中橋。', fish: 14 },
  { id: 'gardenWanhua', lot: 'spotGardenWanhua', district: 'wanhua', kind: 'garden', name: '青草巷的小天井', line: '一整條巷子都是青草的味道，天井裡曬著一簍一簍的藥草。', desc: '龍山寺旁青草巷裡的小天井。', fish: 14, seed: 'basil' },
  { id: 'roofWanhua', lot: 'spotRoofWanhua', district: 'wanhua', kind: 'roof', name: '看得到龍山寺的屋頂', line: '龍山寺的屋脊上有好多龍，在夕陽裡金閃閃的。', desc: '看得到龍山寺屋脊的老公寓頂樓。', fish: 15 },
  { id: 'gardenBeitou', lot: 'spotGardenBeitou', district: 'beitou', kind: 'garden', name: '溫泉溪邊的小石頭', line: '溪水冒著白煙，石頭摸起來暖暖的，坐上去屁股好熱！', desc: '北投溫泉溪邊的一塊大石頭。', fish: 15, seed: 'lily' },
  { id: 'roofBeitou', lot: 'spotRoofBeitou', district: 'beitou', kind: 'roof', name: '老湯屋的屋頂', line: '屋頂上看得到一整片冒煙的山谷，硫磺的味道好重。', desc: '新北投老湯屋的木屋頂。', fish: 16 },
  { id: 'valleyBeitou', lot: 'spotValleyBeitou', district: 'beitou', kind: 'garden', name: '地熱谷的祕密小徑', line: '綠色的湖冒著大大的白煙，好像在煮一鍋很大的湯。', desc: '地熱谷旁邊沒什麼人知道的小徑。', fish: 16, seed: 'hydrangea' },
  { id: 'gardenXinyi', lot: 'spotGardenXinyi', district: 'xinyi', kind: 'garden', name: '101 腳下的小花園', line: '抬頭看 101，脖子都酸了。花園裡的人都在拍照。', desc: '101 旁邊一個安靜的小花園。', fish: 16, seed: 'tulip' },
  { id: 'roofXinyi', lot: 'spotRoofXinyi', district: 'xinyi', kind: 'roof', name: '眷村老屋的屋頂', line: '矮矮的老屋頂旁邊就是 101，一高一矮好好笑。', desc: '四四南村老屋的屋頂，抬頭就是 101。', fish: 16 },
  { id: 'hillXinyi', lot: 'spotHillXinyi', district: 'xinyi', kind: 'garden', name: '象山的大石頭', line: '爬上大石頭，整個台北都在腳下，101 就在對面。', desc: '象山步道上大家拍 101 的大石頭。', fish: 17, seed: 'sunflower' },
  // 永和起始線 (James 2026-12-05): 中和、新店、中正、大安
  { id: 'gardenZhonghe', lot: 'spotGardenZhonghe', district: 'zhonghe', kind: 'garden', name: '南山福德宮後的石階', line: '石階一路往上，香爐的煙飄得好高，回頭看得到整個中和。', desc: '烘爐地土地公廟後面的老石階。', fish: 13, seed: 'marigold' },
  { id: 'roofZhonghe', lot: 'spotRoofZhonghe', district: 'zhonghe', kind: 'roof', name: '華新街的頂樓', line: '樓下飄上來咖哩和奶茶的香味，曬衣架上掛著花花的紗籠。', desc: '緬甸街老公寓的頂樓。', fish: 13 },
  { id: 'riverZhonghe', lot: 'spotRiverZhonghe', district: 'zhonghe', kind: 'garden', name: '中和公園的老榕樹', line: '老榕樹的根爬滿了石頭，樹下好涼。', desc: '中和公園裡的大榕樹。', fish: 13, seed: 'sunflower' },
  { id: 'riverXindian', lot: 'spotRiverXindian', district: 'xindian', kind: 'river', name: '碧潭的大石頭', line: '潭水綠到看不到底，吊橋在頭頂上輕輕晃。', desc: '碧潭邊的一塊大石頭，看得到吊橋。', fish: 14 },
  { id: 'gardenXindian', lot: 'spotGardenXindian', district: 'xindian', kind: 'garden', name: '和美山的螢火蟲步道', line: '天快黑了，草叢裡一閃一閃的，是螢火蟲！', desc: '和美山上的一小段步道，春天有螢火蟲。', fish: 15, seed: 'hydrangea' },
  { id: 'roofXindian', lot: 'spotRoofXindian', district: 'xindian', kind: 'roof', name: '新店老街的屋頂', line: '屋頂上看得到渡船頭，一艘小船慢慢划過去。', desc: '新店老街老房子的屋頂。', fish: 14 },
  { id: 'riverZhongzheng', lot: 'spotRiverZhongzheng', district: 'zhongzheng', kind: 'river', name: '寶藏巖下的河岸', line: '山坡上的小房子一層疊一層，河邊的風好舒服。', desc: '寶藏巖下面的新店溪河岸。', fish: 15 },
  { id: 'gardenZhongzheng', lot: 'spotGardenZhongzheng', district: 'zhongzheng', kind: 'garden', name: '紀州庵的老院子', line: '日式老房子的院子，老樹下有人在看書。', desc: '紀州庵文學森林的院子。', fish: 15, seed: 'lily' },
  { id: 'roofZhongzheng', lot: 'spotRoofZhongzheng', district: 'zhongzheng', kind: 'roof', name: '看得到紀念堂的屋頂', line: '藍色的大屋頂就在眼前，鴿子一群一群飛過去。', desc: '看得到中正紀念堂的頂樓。', fish: 16 },
  { id: 'gardenDaan', lot: 'spotGardenDaan', district: 'daan', kind: 'garden', name: '青田街的老樹下', line: '日式宿舍的老樹好高，巷子裡只聽得到蟬叫。', desc: '青田街日式宿舍旁的大樹。', fish: 16, seed: 'tulip' },
  { id: 'roofDaan', lot: 'spotRoofDaan', district: 'daan', kind: 'roof', name: '永康街的屋頂', line: '樓下排隊買芒果冰的人一路排到巷口。', desc: '永康街老公寓的頂樓。', fish: 16 },
  { id: 'pondDaan', lot: 'spotPondDaan', district: 'daan', kind: 'garden', name: '森林公園的祕密水池', line: '公園最裡面的水池，鷺鷥站在石頭上，好像睡著了。', desc: '大安森林公園深處的小水池。', fish: 17, seed: 'orchid' },
  { id: 'roofSanchong', lot: 'spotRoofSanchong', district: 'sanchong', kind: 'roof', name: '三重的鐵皮屋頂', line: '一整片鐵皮屋頂！遠遠看得到台北的高樓。', desc: '三重老公寓頂樓加蓋的鐵皮屋頂，曬滿了衣服。', fish: 14 },
];

// ---- the street cats ----
// near: the secret place it hangs around (its patch), off: how far along the street from there.
// spots: the secret places it will lead 小咪 to. (James 2026-12-05: 10 cats and 8 dogs)
export const STRAYS = [
  { id: 'orange', name: '橘子', coat: '#e39a4b', belly: '#f6dcbc', near: 'gardenHome', off: 0, spots: ['gardenHome', 'roofHome', 'riverHome'], desc: '金門街的橘貓，很胖，最愛罐罐。' },
  { id: 'tabby', name: '虎斑', coat: '#9a8468', belly: '#d9ccb6', stripes: '#5a4a3a', near: 'roofHome', off: 10, spots: ['roofHome', 'gardenHome'], desc: '在老公寓冷氣機上睡午覺的虎斑貓，跳得最高。' },
  { id: 'grey', name: '灰灰', coat: '#8e9196', belly: '#c9cbce', near: 'riverHome', off: -12, spots: ['riverHome', 'roofHome'], desc: '浮洲河堤的灰貓，常常坐著看釣魚的阿伯。' },
  { id: 'black', name: '黑糖', coat: '#2f2b2c', belly: '#3d3839', eyes: '#e0b030', near: 'gardenLin', off: 0, spots: ['gardenLin', 'roofStation'], desc: '林家花園一帶的黑貓，眼睛是金色的。' },
  { id: 'tux', name: '紳士', coat: '#2f2b2c', belly: '#f4f1ea', near: 'roofStation', off: 12, spots: ['roofStation', 'gardenLin'], desc: '板橋車站旁的賓士貓，胸前白白的像打了領結。' },
  { id: 'white', name: '麻糬', coat: '#f4f1ea', belly: '#ffffff', near: 'gardenTemple', off: 0, spots: ['gardenTemple', 'roofXinzhuang', 'riverXinzhuang'], desc: '新莊老街的白貓，廟公都叫牠麻糬。' },
  { id: 'cream', name: '奶茶', coat: '#e6cfb0', belly: '#f6ead8', near: 'roofXinzhuang', off: -10, spots: ['roofXinzhuang', 'gardenTemple'], desc: '新莊體育館附近的奶茶色貓，聽到球聲就會躲起來。' },
  { id: 'tortie', name: '玳瑁', coat: '#3d3230', belly: '#5a4a40', patches: ['#c8742f', '#e0a050'], near: 'riverXinzhuang', off: 12, spots: ['riverXinzhuang', 'gardenTemple'], desc: '新莊河濱蘆葦叢裡的玳瑁貓，花色很像烤焦的布丁。' },
  { id: 'calico', name: '三花', coat: '#f4efe8', belly: '#ffffff', patches: ['#e08a3a', '#2f2b2c'], near: 'gardenSCU', off: 0, spots: ['gardenSCU', 'riverSCU'], desc: '東吳校園附近的三花貓，學生都會餵牠。' },
  { id: 'sanOrange', district: 'sanchong', name: '滷蛋', coat: '#d9893a', belly: '#f0d0a0', stripes: '#a8602a', near: 'gardenSanchong', off: 0, spots: ['gardenSanchong', 'roofSanchong', 'riverSanchong'], desc: '三重老廟的橘虎斑，滷肉飯攤的阿姨都叫牠滷蛋。' },
  { id: 'sanGrey', district: 'sanchong', name: '鐵皮', coat: '#a8aaae', belly: '#e0e0e0', near: 'roofSanchong', off: 12, spots: ['roofSanchong', 'gardenSanchong'], desc: '住在鐵皮屋頂上的灰白貓，下雨天會躲進水塔下面。' },
  { id: 'shilinPearl', district: 'shilin', name: '珍珠', coat: '#f4f1ea', belly: '#ffffff', patches: ['#2f2b2c', '#2f2b2c'], near: 'roofShilin', off: 10, spots: ['roofShilin', 'gardenShilin', 'riverShilin'], desc: '士林夜市後巷的白底黑點貓，攤販收攤後會分牠一點魚。' },
  { id: 'shilinRoll', district: 'shilin', name: '花捲', coat: '#a8865a', belly: '#e6d6bc', stripes: '#6a4a2a', near: 'gardenShilin', off: 0, spots: ['gardenShilin', 'roofShilin'], desc: '芝山岩步道上的虎斑貓，尾巴捲捲的，爬山的阿伯都認識牠。' },
  { id: 'luTabby', district: 'luzhou', name: '粿仔', coat: '#c9a070', belly: '#f0e0c4', stripes: '#8a6a44', near: 'gardenLuzhou', off: 0, spots: ['gardenLuzhou', 'roofLuzhou', 'riverLuzhou'], desc: '李宅古厝的米色虎斑，常睡在老井的蓋子上。' },
  { id: 'luBlack', district: 'luzhou', name: '烏梅', coat: '#2f2b2c', belly: '#3d3839', eyes: '#7fc06a', near: 'roofLuzhou', off: 10, spots: ['roofLuzhou', 'gardenLuzhou'], desc: '蘆洲老街屋頂上的黑貓，綠眼睛，粉圓店老闆說牠是招財貓。' },
  { id: 'siamese', name: '咖啡', coat: '#efe3cf', belly: '#f6ede0', points: '#5a4334', eyes: '#4f8fd8', near: 'riverSCU', off: -10, spots: ['riverSCU', 'gardenSCU'], desc: '外雙溪邊的暹羅貓，臉和腳都像沾了咖啡。' },
];
export const STRAY_DOGS = [
  { id: 'dogBlack', dog: true, name: '小黑', coat: '#2b2829', belly: '#3a3637', near: 'gardenHome', off: 22, spots: ['gardenHome', 'riverHome', 'roofHome'], desc: '金門街巷口的台灣土狗，看起來兇，其實很怕鞭炮。' },
  { id: 'dogYellow', dog: true, name: '阿黃', coat: '#d6a45a', belly: '#f0d6a8', near: 'riverHome', off: 20, spots: ['riverHome', 'gardenHome'], desc: '浮洲河堤的黃狗，每天陪晨跑的人跑一段。' },
  { id: 'dogWhite', dog: true, name: '白白', coat: '#f2efe8', belly: '#ffffff', near: 'gardenLin', off: -18, spots: ['gardenLin', 'roofStation'], desc: '林家花園外的白狗，總是在門口迎接遊客。' },
  { id: 'dogSpot', dog: true, name: '斑點', coat: '#f2efe8', belly: '#ffffff', patches: ['#2f2b2c', '#2f2b2c'], near: 'roofStation', off: -20, spots: ['roofStation', 'gardenLin'], desc: '車站前的花斑狗，會跟著下班的人走到捷運口。' },
  { id: 'dogBrown', dog: true, name: '可可', coat: '#7a4a2a', belly: '#b07a50', near: 'gardenTemple', off: 20, spots: ['gardenTemple', 'riverXinzhuang'], desc: '慈祐宮的廟狗，拜拜的人都會分牠一點東西。' },
  { id: 'dogShiba', dog: true, name: '柴柴', coat: '#d0803a', belly: '#f6e6d0', near: 'roofXinzhuang', off: 22, spots: ['roofXinzhuang', 'gardenTemple', 'riverXinzhuang'], desc: '新莊體育館附近的柴犬，不知道為什麼總是在笑。' },
  { id: 'dogGrey', dog: true, name: '灰熊', coat: '#6f6a66', belly: '#a8a29c', near: 'riverXinzhuang', off: -20, spots: ['riverXinzhuang', 'roofXinzhuang'], desc: '新莊河濱的大灰狗，個子大，脾氣超好。' },
  { id: 'dogSanBlack', dog: true, district: 'sanchong', name: '豆豆', coat: '#2b2829', belly: '#f2efe8', near: 'riverSanchong', off: 20, spots: ['riverSanchong', 'gardenSanchong'], desc: '三重河堤的黑白狗，會追著腳踏車跑一小段。' },
  { id: 'dogSanTan', dog: true, district: 'sanchong', name: '米糕', coat: '#c99a5a', belly: '#f0dcb8', near: 'gardenSanchong', off: -20, spots: ['gardenSanchong', 'roofSanchong', 'riverSanchong'], desc: '老廟前的米黃色土狗，每天等米糕攤收攤分牠一口。' },
  { id: 'dogShilin', dog: true, district: 'shilin', name: '大餅', coat: '#e0c090', belly: '#f6ead0', near: 'riverShilin', off: 20, spots: ['riverShilin', 'roofShilin'], desc: '基隆河畔的大黃狗，耳朵一隻站一隻垂。' },
  { id: 'dogLuzhou', dog: true, district: 'luzhou', name: '黑豆', coat: '#3a3330', belly: '#c9a070', near: 'riverLuzhou', off: 20, spots: ['riverLuzhou', 'roofLuzhou'], desc: '老渡口的黑底黃腳街犬，每天陪釣魚的阿伯等魚上鉤。' },
  { id: 'dogLuzhou2', dog: true, district: 'luzhou', name: '粉圓', coat: '#e9dcc8', belly: '#f8f0e4', near: 'gardenLuzhou', off: -20, spots: ['gardenLuzhou', 'riverLuzhou'], desc: '古厝門口的米白色街犬，圓滾滾的，遊客都以為牠是吉祥物。' },
  { id: 'dogCream', dog: true, name: '饅頭', coat: '#e9d8b8', belly: '#f6ecd8', near: 'gardenSCU', off: 20, spots: ['gardenSCU', 'riverSCU'], desc: '東吳校狗，學生幫牠掛了學生證。' },
];

const BOND_TO_VISIT = 3; // friend, then visited on 3 different days (James 2026-12-05)
const FEEDS_TO_FRIEND = 3;
const CAT_FOOD = ['乾乾', '罐罐', '肉泥'];

// ---- daily events ----
const SNACKS = [
  { name: '雞蛋糕', price: 1, food: 15, fun: 8 },
  { name: '烤地瓜', price: 1, food: 25, fun: 4 },
  { name: '豆花', price: 2, food: 20, fun: 10 },
  { name: '車輪餅', price: 1, food: 18, fun: 6 },
  { name: '糖葫蘆', price: 1, food: 10, fun: 12 },
];
// gift: what each gives back for a tip (James 2026-12-05), collected in the 圖鑑
export const BUSKERS = [
  { name: '吉他手', prop: 'guitar', line: '（彈著木吉他唱歌）', gift: { name: '吉他彈片', desc: '三角形的彈片，上面有他簽的名字。', thanks: '謝謝小貓咪！這個彈片給你，當作紀念～' } },
  { name: '拉小提琴的人', prop: 'violin', line: '（拉著很溫柔的曲子）', gift: { name: '手寫樂譜', desc: '剛剛那首曲子，用鉛筆抄的。', thanks: '謝謝你！這首曲子的譜送你。' } },
  { name: '吹薩克斯風的阿伯', prop: 'sax', line: '（吹著老歌）', gift: { name: '老唱片', desc: '阿伯年輕時錄的黑膠唱片。', thanks: '小貓咪有眼光！阿伯以前錄的唱片，送你啦。' } },
  { name: '吹泡泡的人', prop: 'bubbles', line: '（泡泡飄得滿街都是）', gift: { name: '泡泡水', desc: '一小罐泡泡水，附一支吹泡泡的圈圈。', thanks: '謝謝！這罐泡泡水給你，回家也可以吹～' } },
];
const LOST = [
  { name: '錢包', color: '#7a4a2a', thanks: '我的錢包！裡面有我的學生證，謝謝你！' },
  { name: '鑰匙圈', color: '#e0b030', thanks: '啊，我的鑰匙！不然今天進不了家門了。' },
  { name: '悠遊卡', color: '#3f86d8', thanks: '我的悠遊卡！剛剛找了好久，謝謝小貓咪！' },
  { name: '小熊吊飾', color: '#c98a5a', thanks: '這是我女兒送我的吊飾……真的太謝謝你了。' },
  { name: '手套', color: '#c0504d', thanks: '我的手套！掉了一隻好冷。謝謝你～' },
];

// ---- 每區至少 20 隻 (James 2026-12-05: every district has a 街貓街犬中心, so at least 20 street
// animals in each; 街犬 is now called 街犬). The hand-made ones above, plus these, make 12 cats and 8
// dogs in each district: 本里 (金門街・浮洲), 板橋新莊 (林家花園・車站・新莊), 三重, 士林 (with 外雙溪).
// Each hangs around one secret place (near) and leads to that district's others; they stand further
// along the street than the first ones (off) so they don't crowd. Models are only built once 小咪
// first comes near (updateCat), so the 80 of them cost nothing far away.
const CAT_COATS = {
  orange: { coat: '#e39a4b', belly: '#f6dcbc' },
  ginger: { coat: '#d9893a', belly: '#f0d0a0', stripes: '#a8602a' },
  tabby: { coat: '#9a8468', belly: '#d9ccb6', stripes: '#5a4a3a' },
  grey: { coat: '#8e9196', belly: '#c9cbce' },
  greyTabby: { coat: '#9ea2a6', belly: '#dfe1e3', stripes: '#5f6368' },
  black: { coat: '#2f2b2c', belly: '#3d3839', eyes: '#e0b030' },
  tux: { coat: '#2f2b2c', belly: '#f4f1ea' },
  white: { coat: '#f4f1ea', belly: '#ffffff' },
  cream: { coat: '#e6cfb0', belly: '#f6ead8' },
  calico: { coat: '#f4efe8', belly: '#ffffff', patches: ['#e08a3a', '#2f2b2c'] },
  tortie: { coat: '#3d3230', belly: '#5a4a40', patches: ['#c8742f', '#e0a050'] },
  cow: { coat: '#f4f1ea', belly: '#ffffff', patches: ['#2f2b2c', '#2f2b2c'] },
};
const DOG_COATS = {
  black: { coat: '#2b2829', belly: '#3a3637' },
  yellow: { coat: '#d6a45a', belly: '#f0d6a8' },
  white: { coat: '#f2efe8', belly: '#ffffff' },
  spot: { coat: '#f2efe8', belly: '#ffffff', patches: ['#2f2b2c', '#2f2b2c'] },
  brown: { coat: '#7a4a2a', belly: '#b07a50' },
  shiba: { coat: '#d0803a', belly: '#f6e6d0', prick: true },
  grey: { coat: '#6f6a66', belly: '#a8a29c' },
  tan: { coat: '#c99a5a', belly: '#f0dcb8' },
  blackWhite: { coat: '#2b2829', belly: '#f2efe8' },
  cream: { coat: '#e9d8b8', belly: '#f6ecd8' },
};
export const AREA_SPOTS = {
  home: ['gardenHome', 'roofHome', 'riverHome'],
  banxin: ['gardenLin', 'roofStation', 'gardenTemple', 'roofXinzhuang', 'riverXinzhuang'],
  sanchong: ['gardenSanchong', 'roofSanchong', 'riverSanchong'],
  shilin: ['roofShilin', 'gardenShilin', 'riverShilin', 'gardenSCU', 'riverSCU'],
  luzhou: ['gardenLuzhou', 'roofLuzhou', 'riverLuzhou'],
  tamsui: ['riverTamsui', 'gardenTamsui', 'roofTamsui'],
  datong: ['riverDatong', 'gardenDatong', 'roofDatong'],
  zhongshan: ['riverZhongshan', 'gardenZhongshan', 'roofZhongshan'],
  yonghe: ['riverYonghe', 'gardenYonghe', 'roofYonghe'],
  wanhua: ['riverWanhua', 'gardenWanhua', 'roofWanhua'],
  beitou: ['gardenBeitou', 'roofBeitou', 'valleyBeitou'],
  xinyi: ['gardenXinyi', 'roofXinyi', 'hillXinyi'],
  zhonghe: ['gardenZhonghe', 'roofZhonghe', 'riverZhonghe'],
  xindian: ['riverXindian', 'gardenXindian', 'roofXindian'],
  zhongzheng: ['riverZhongzheng', 'gardenZhongzheng', 'roofZhongzheng'],
  daan: ['gardenDaan', 'roofDaan', 'pondDaan'],
  // 永和線的支線 (James 2026-12-05): their places are the eight below (MORE_SPOTS)
  jingmei: [], muzha: [], shenkeng: [],
};
// 祕密景點的寶物 (James 2026-12-05: 「解鎖秘密基地的好處是裡面會隨機刷出一些好東西 好的獎勵有特殊裝飾品
// 或是服裝…普通的話就是魚乾（10-20個）或是罐罐（1-2個）」): the rare ones, made just for this
export const SPOT_LOOT = [
  ...Object.entries(CATALOG).filter(([, it]) => it.spot).map(([key, it]) => ({ key, kind: 'furniture', name: it.name, desc: it.desc })),
  ...Object.entries(CAT_WEAR).filter(([, it]) => it.spot).map(([key, it]) => ({ key, kind: 'catWear', name: it.name, desc: it.desc })),
  ...Object.entries(CLOTHES).filter(([, it]) => it.spot).map(([key, it]) => ({ key, kind: 'clothes', name: it.name, desc: it.desc })),
];
const LOOT_DAILY = 0.5; // the chance each found place has something today
const LOOT_RARE = 0.12; // the chance that something is one of the rare things (while any are left)
// how many found, for the 圖鑑 achievements
export const SPOT_MILESTONES = [5, 10, 20, 30, 45];
// ---- more secret places (James 2026-12-05: 「請再擴增秘密基地 每區至少要有10個以上」) ----
// eight more to each area, on lots city.js keeps free last of all (purpose spot_<area>_<i>, see
// city.js SPOT_MORE), so every older lot and building stays where it was.
// [kind, style, name, line, desc, seed]  style: a garden's pond / shrine / plain; a roof's wall colour
export const MORE_SPOTS = {
  home: [
    ['garden', 'pond', '巷底的錦鯉池', '巷子走到底，居然有一個小池塘！錦鯉游過來以為我要餵牠。', '巷子底的小水池，有三條胖錦鯉。', 'tulip'],
    ['roof', '#e3c9a8', '麵包店的頂樓', '一爬上來就聞到奶油香，樓下的麵包剛出爐。', '早上會飄來麵包香的頂樓。'],
    ['garden', 'shrine', '土地公廟旁的小空地', '小小的土地公廟旁邊，有人放了一張板凳。拜一下好了。', '巷口土地公廟旁邊的空地，阿伯常來泡茶。', 'marigold'],
    ['roof', '#cfd6dc', '水塔下的陰涼處', '水塔的影子剛好遮住太陽，躺在這裡好涼。', '大水塔下面，夏天最涼的地方。'],
    ['garden', 'plain', '阿嬤的盆栽巷', '整條巷子都是阿嬤種的盆栽，繡球花開得好大朵。', '阿嬤把巷子當花園，種滿了盆栽。', 'hydrangea'],
    ['roof', '#d9c2c2', '曬棉被的頂樓', '整排棉被曬得暖烘烘，鑽進去就不想出來了。', '天氣好的時候，整個頂樓都在曬棉被。'],
    ['garden', 'pond', '社區後面的小水池', '社區後面有個小水池，烏龜在石頭上曬太陽。', '社區大樓後面的水池，住著一家烏龜。', 'rose'],
    ['roof', '#bfc9b8', '看得到 101 的屋頂', '站在這裡，遠遠看得到 101！晚上一定很漂亮。', '天氣好的時候看得到 101 的屋頂。'],
  ],
  banxin: [
    ['garden', 'shrine', '老街旁的小土地公', '新莊老街的巷子裡，藏著一間只有我膝蓋高的土地公廟。', '老街巷子裡的迷你土地公廟。', 'marigold'],
    ['roof', '#d8cbb4', '府中站上面的屋頂', '腳下是捷運站，樓下的人走來走去，好像螞蟻。', '府中捷運站旁邊的老屋頂。'],
    ['garden', 'pond', '文化公園的祕密角落', '公園最裡面的角落，有一個沒人知道的小池塘。', '板橋文化公園深處的小池塘。', 'sunflower'],
    ['roof', '#e0d2c0', '老戲院的屋頂', '這棟以前是戲院，招牌上的字都褪色了。', '老戲院頂樓，看得到舊招牌。'],
    ['garden', 'plain', '新莊廟街的後院', '廟街後面的院子，曬著一整排菜脯。好香！', '老店後院，曬滿了菜脯和蘿蔔乾。', 'tulip'],
    ['roof', '#c9d2d8', '體育館旁的天台', '聽得到體育館裡的加油聲，好熱鬧。', '比賽的時候聽得到歡呼聲的天台。'],
  ],
  sanchong: [
    ['garden', 'shrine', '先嗇宮後的小巷', '廟後面的小巷，香爐的煙慢慢飄。好安靜。', '先嗇宮後面的小巷，有一張石椅。', 'marigold'],
    ['roof', '#e3c9a8', '三和夜市上的屋頂', '腳下是夜市，香味一直飄上來。肚子餓了。', '三和夜市旁邊的屋頂，晚上很香。'],
    ['garden', 'pond', '菜市場後面的小池', '市場後面有個小池子，阿伯在這裡洗菜。', '菜市場後面的洗菜池，旁邊種著九層塔。', 'sunflower'],
    ['roof', '#cfd6dc', '鐵工廠的鐵皮屋頂', '鐵皮屋頂被曬得好燙！腳掌要燒起來了。', '老鐵工廠的鐵皮屋頂，下午很燙。'],
    ['garden', 'plain', '機車行旁的小花圃', '機車行老闆在店旁邊種花，還用輪胎當花盆。', '用舊輪胎當花盆的小花圃。', 'rose'],
    ['roof', '#d9c2c2', '頂樓的鴿子籠', '好多鴿子！咕咕咕……好想撲過去。', '頂樓加蓋的鴿舍，鴿子一大群。'],
    ['garden', 'pond', '疏洪道邊的小水塘', '草叢裡有一個小水塘，青蛙呱呱叫。', '疏洪道公園旁的小水塘，晚上很多青蛙。', 'lily'],
    ['roof', '#bfc9b8', '看得到台北橋的屋頂', '從這裡看得到台北橋，機車瀑布一路往台北去。', '早上看得到台北橋機車瀑布的屋頂。'],
  ],
  shilin: [
    ['garden', 'shrine', '慈諴宮旁的小埕', '夜市旁邊的廟埕，阿嬤在這裡賣玉蘭花。', '慈諴宮旁邊的小廟埕，有玉蘭花香。', 'lavender'],
    ['roof', '#e3c9a8', '夜市招牌後面', '躲在大招牌後面，整個夜市的燈都在腳下。', '士林夜市大招牌後面的屋頂。'],
    ['garden', 'pond', '官邸旁的小池', '樹好多，池子裡有鴨子。這裡好像森林。', '士林官邸旁邊的小池塘，有一群鴨子。', 'hydrangea'],
    ['roof', '#cfd6dc', '捷運高架旁的天台', '捷運的高架橋就在旁邊，橋上的風一陣一陣吹過來。', '士林捷運高架旁邊的天台。'],
    ['garden', 'plain', '花市後面的苗圃', '花市後面還有一個苗圃，到處都是小盆栽。', '花市後面的苗圃，花香好濃。', 'orchid'],
    ['roof', '#d9c2c2', '老眷村的屋頂', '紅瓦屋頂連成一片，像回到很久以前。', '老眷村的紅瓦屋頂。'],
  ],
  luzhou: [
    ['garden', 'shrine', '湧蓮寺後的小庭院', '湧蓮寺後面的院子，觀音像靜靜地看著我。', '湧蓮寺後面的小庭院，很安靜。', 'lily'],
    ['roof', '#e3c9a8', '切仔麵店的頂樓', '從煙囪飄出來的是滷肉香……好想下去吃。', '老麵店頂樓，煙囪飄出滷肉香。'],
    ['garden', 'pond', '古井旁的小水池', '老井旁邊有一個小水池，水好清。', '老街古井旁邊的小水池。', 'sunflower'],
    ['roof', '#cfd6dc', '市場上的鐵皮屋頂', '下面是傳統市場，叫賣聲一直傳上來。', '蘆洲市場上面的鐵皮屋頂。'],
    ['garden', 'plain', '老街的曬穀場', '以前是曬穀場，現在種了一排向日葵。', '老街旁的舊曬穀場，種了向日葵。', 'sunflower'],
    ['roof', '#d9c2c2', '燕尾屋脊旁', '燕尾翹得好高，燕子在這裡築巢。', '古厝燕尾屋脊旁邊，燕子來來去去。'],
    ['garden', 'pond', '疏洪道的蓮花池', '一整池的蓮花！葉子大到可以當傘。', '疏洪道公園裡的蓮花池。', 'lily'],
    ['roof', '#bfc9b8', '看得到觀音山的屋頂', '遠遠就是觀音山，傍晚山會變成紫色。', '蘆洲最高的老公寓頂樓。'],
  ],
  tamsui: [
    ['garden', 'shrine', '福佑宮後的石階', '廟後面的石階一路往上，貓咪最喜歡爬樓梯了。', '福佑宮後面的老石階。', 'orchid'],
    ['roof', '#e3c9a8', '阿給店的屋頂', '樓下就是阿給店，客人排好長。', '老街阿給店的二樓屋頂。'],
    ['garden', 'pond', '真理街的小池塘', '老樹下的小池塘，學生坐在旁邊看書。', '真理大學旁邊老樹下的小池塘。', 'hydrangea'],
    ['roof', '#cfd6dc', '渡船頭旁的倉庫頂', '渡輪開過去，浪一波一波打在岸邊。', '渡船頭旁邊的老倉庫屋頂。'],
    ['garden', 'plain', '紅樓旁的小花園', '紅色的洋樓前面有個小花園，蝴蝶蘭開了。', '老洋樓前面的小花園。', 'orchid'],
    ['roof', '#d9c2c2', '老街的瓦片屋頂', '一片一片的瓦片，走起來喀啦喀啦響。', '老街上的瓦片屋頂。'],
    ['garden', 'shrine', '清水巖的小巷', '小巷子彎彎曲曲，盡頭是一間老廟。', '清水巖附近的彎曲小巷。', 'marigold'],
    ['roof', '#bfc9b8', '看得到漁人碼頭的屋頂', '遠遠看得到情人橋，晚上會亮起來吧。', '看得到漁人碼頭情人橋的屋頂。'],
  ],
  datong: [
    ['garden', 'shrine', '城隍廟旁的窄巷', '霞海城隍廟旁邊的小巷，好多人來拜月老，空氣裡都是香的味道。', '霞海城隍廟旁邊的窄巷，常有人在這裡許願。', 'rose'],
    ['roof', '#e3c9a8', '永樂市場的頂樓', '樓下是布市，一捆一捆的花布從窗戶看得到。', '永樂市場頂樓，看得到整個大稻埕。'],
    ['garden', 'pond', '老洋樓的天井', '老房子中間有一個天井，下雨的時候水會滴進小水缸。', '迪化街老屋裡的天井，有一口小水缸。', 'hydrangea'],
    ['roof', '#cfd6dc', '中藥行的曬藥台', '頂樓曬滿了中藥材，聞起來苦苦的又有點甜。', '老中藥行頂樓曬藥材的平台。'],
    ['garden', 'plain', '大稻埕的老碼頭邊', '老碼頭邊有一片空地，以前的船都在這裡卸貨。', '碼頭旁邊的空地，看得到淡水河。', 'sunflower'],
    ['roof', '#d9c2c2', '茶行的焙茶間屋頂', '屋頂下面在焙茶，屋瓦都暖暖的，躺著好舒服。', '老茶行焙茶間的屋頂。'],
    ['garden', 'shrine', '法主公廟前的小埕', '小小的廟埕，阿嬤坐在這裡剝花生。', '法主公廟前面的小廟埕。', 'marigold'],
    ['roof', '#bfc9b8', '看得到煙火的屋頂', '七夕的時候，聽說從這裡看得到河上的煙火。', '大稻埕看煙火最好的屋頂。'],
  ],
  zhongshan: [
    ['garden', 'shrine', '行天宮後的小巷', '廟後面的巷子好安靜，阿姨在這裡收驚。', '行天宮後面的小巷，有一張長椅。', 'lily'],
    ['roof', '#e3c9a8', '晴光市場的屋頂', '樓下在賣紅豆餅，香味一直飄上來。', '晴光市場上面的鐵皮屋頂。'],
    ['garden', 'pond', '美術館旁的小池', '美術館後面的池子，倒影裡的房子好像一幅畫。', '美術館旁邊的倒影池。', 'hydrangea'],
    ['roof', '#cfd6dc', '圓山的老旅館屋頂', '看得到圓山大飯店，紅紅的大屋頂像在發光。', '看得到圓山大飯店的老旅館頂樓。'],
    ['garden', 'plain', '花博的祕密花圃', '花博公園最裡面的花圃，花工阿伯說這裡的花最香。', '花博公園深處的小花圃。', 'tulip'],
    ['roof', '#d9c2c2', '條通的老屋頂', '巷子窄窄的，招牌一個疊一個，晚上一定很熱鬧。', '中山條通裡的老屋頂。'],
    ['garden', 'pond', '林森公園的小水池', '公園的水池邊，烏龜疊在一起曬太陽。', '林森公園裡的小水池。', 'sunflower'],
    ['roof', '#bfc9b8', '看得到飛機的屋頂', '飛機好低，好像伸手就摸得到！', '松山機場航道下面的頂樓。'],
  ],  yonghe: [
    ['garden', 'plain', '四號公園的樹洞', '大樹下有一個洞，小朋友都說裡面住著精靈。', '四號公園大樹下的樹洞。', 'sunflower'],
    ['roof', '#e3c9a8', '樂華夜市的頂樓', '樓下是夜市，香味和吵鬧聲一起飄上來。', '樂華夜市樓上的頂樓。'],
    ['garden', 'shrine', '保福宮旁的小巷', '廟旁邊的小巷，阿嬤在這裡曬菜脯。', '保福宮旁邊的小巷。', 'marigold'],
    ['roof', '#cfd6dc', '看得到福和橋的屋頂', '週末福和橋下有跳蚤市場，從這裡看得到一整排攤子。', '看得到福和橋的頂樓。'],
    ['garden', 'pond', '社區大學的小池塘', '池塘裡有一隻好大的烏龜，在石頭上曬殼。', '永和社區大學裡的小池塘。', 'lily'],
    ['roof', '#d9c2c2', '巷弄裡的老公寓頂樓', '永和的巷子好像迷宮，從上面看才知道怎麼走。', '永和巷弄迷宮上面的頂樓。'],
    ['garden', 'plain', '堤防邊的菜園', '阿伯在堤防邊種了一小塊菜，絲瓜爬滿了架子。', '堤防旁邊阿伯的小菜園。', 'tomato'],
    ['roof', '#bfc9b8', '看得到台北燈火的屋頂', '晚上對岸的台北亮晶晶的，像撒了一把星星。', '看得到台北夜景的頂樓。'],
  ],
  wanhua: [
    ['garden', 'shrine', '青山宮前的小埕', '青山王出巡的時候，這裡會擠滿人。今天好安靜。', '艋舺青山宮前面的小廟埕。', 'marigold'],
    ['roof', '#e3c9a8', '西門町的招牌後面', '招牌後面有一個小平台，霓虹燈的光一閃一閃。', '西門町大招牌後面的小平台。'],
    ['garden', 'pond', '剝皮寮的老井', '紅磚巷子裡有一口老井，往下看黑黑的，有回音。', '剝皮寮紅磚巷裡的老井。', 'hydrangea'],
    ['roof', '#cfd6dc', '紅樓的屋頂', '八角形的紅樓，屋頂上看得到一整片西門町。', '西門紅樓旁邊的屋頂。'],
    ['garden', 'plain', '艋舺公園的角落', '公園角落有一張長椅，阿公每天在這裡餵鴿子。', '艋舺公園安靜的角落。', 'sunflower'],
    ['roof', '#d9c2c2', '華西街的老屋頂', '樓下的夜市好熱鬧，屋頂上卻好安靜。', '華西街夜市上面的老屋頂。'],
    ['garden', 'shrine', '祖師廟後的小巷', '廟後面的小巷，牆上畫著一條好長的龍。', '艋舺祖師廟後面的小巷。', 'rose'],
    ['roof', '#bfc9b8', '看得到華中橋的屋頂', '傍晚的華中橋一整排車燈，好像一條會動的項鍊。', '看得到華中橋的頂樓。'],
  ],
  beitou: [
    ['garden', 'pond', '溫泉博物館旁的池子', '池子裡的水是溫的，錦鯉都游得好慢。', '北投溫泉博物館旁的小池。', 'lily'],
    ['roof', '#e3c9a8', '新北投站的老車站屋頂', '老車站的木頭屋頂，從這裡看得到整條溫泉路。', '新北投老車站的屋頂。'],
    ['garden', 'shrine', '普濟寺的石階', '石階上長滿了青苔，走上去要小心。', '普濟寺前面的老石階。', 'hydrangea'],
    ['roof', '#cfd6dc', '綠色圖書館的屋頂', '屋頂上種滿了草，跟公園連在一起。', '北投圖書館的草屋頂。'],
    ['garden', 'plain', '溪邊的櫻花樹下', '春天的時候花瓣會掉進溫泉溪裡。', '北投溪邊的櫻花樹。', 'rose'],
    ['roof', '#d9c2c2', '溫泉旅館的頂樓', '頂樓的露天浴池冒著煙，好想跳進去。', '溫泉旅館頂樓的露天平台。'],
    ['garden', 'pond', '硫磺谷的小水塘', '水塘是乳白色的，聞起來像煮過頭的蛋。', '硫磺谷旁邊的乳白色小水塘。', 'lavender'],
    ['roof', '#bfc9b8', '看得到觀音山的屋頂', '遠遠的觀音山躺在河的另一邊，好像在睡覺。', '看得到觀音山的頂樓。'],
  ],
  xinyi: [
    ['garden', 'plain', '市政府前的草地', '草地好大，可以一直滾一直滾。', '市政府前面的大草地。', 'sunflower'],
    ['roof', '#e3c9a8', '百貨公司的空中花園', '百貨公司頂樓藏著一個小花園，看得到 101 的尖頂。', '百貨公司頂樓的空中花園。'],
    ['garden', 'pond', '松菸的生態池', '池子裡有好多蝌蚪，旁邊的老菸廠好安靜。', '松山文創園區的生態池。', 'lily'],
    ['roof', '#cfd6dc', '看得到跨年煙火的屋頂', '聽說跨年的時候，101 的煙火從這裡看最清楚。', '看 101 跨年煙火最好的頂樓。'],
    ['garden', 'shrine', '吳興街的土地公廟', '大樓中間夾著一間小小的土地公廟，香煙裊裊。', '吳興街巷子裡的小土地公廟。', 'marigold'],
    ['roof', '#d9c2c2', '虎山步道的觀景台', '從另一座山看 101，又是不一樣的樣子。', '虎山步道上的小觀景台。'],
    ['garden', 'plain', '國父紀念館的樹下', '大樹下有人在打太極拳，動作好慢好慢。', '國父紀念館旁邊的老樹下。', 'tulip'],
    ['roof', '#bfc9b8', '最高的停車場屋頂', '停車場的頂樓沒有人，風好大，101 好近。', '信義區停車場的頂樓。'],
  ],
  zhonghe: [
    ['garden', 'shrine', '圓通寺的石階', '山上的老寺，石階兩邊都是青苔，好安靜。', '中和圓通寺前的老石階。', 'lily'],
    ['roof', '#e3c9a8', '興南夜市的頂樓', '樓下的夜市好熱鬧，屋頂上卻吹得到山風。', '興南夜市樓上的頂樓。'],
    ['garden', 'pond', '四號公園的小水池', '水池邊的阿伯在餵魚，魚都游過來了。', '中和四號公園裡的小水池。', 'sunflower'],
    ['roof', '#cfd6dc', '看得到烘爐地的屋頂', '晚上烘爐地的土地公亮起來，好像在山上看著大家。', '看得到烘爐地的頂樓。'],
    ['garden', 'plain', '緬甸街的小巷', '巷子裡曬著一排香料，聞起來好香。', '華新街旁邊的小巷。', 'basil'],
    ['roof', '#d9c2c2', '南勢角的老公寓頂樓', '頂樓的阿嬤種了一整排辣椒，紅通通的。', '南勢角老公寓的頂樓。'],
    ['garden', 'shrine', '巷口的小土地公', '小小的土地公廟前面放了一盤水果。', '中和巷口的小土地公廟。', 'marigold'],
    ['roof', '#bfc9b8', '看得到捷運的屋頂', '黃色的高架橋從屋頂旁邊彎過去，一路彎到看不見。', '看得到捷運高架的頂樓。'],
  ],
  xindian: [
    ['garden', 'pond', '碧潭邊的小水灣', '小水灣裡有好多小魚，游來游去。', '碧潭旁邊的小水灣。', 'lily'],
    ['roof', '#e3c9a8', '渡船頭旁的屋頂', '從這裡看得到渡船慢慢划過潭面。', '新店渡船頭旁邊的屋頂。'],
    ['garden', 'shrine', '太平宮前的老樹', '廟前的老樹好大，樹下的阿公在泡茶。', '新店太平宮前面的老樹。', 'marigold'],
    ['roof', '#cfd6dc', '看得到吊橋的頂樓', '晚上吊橋亮燈，白白的一條線掛在潭上。', '看得到碧潭吊橋的頂樓。'],
    ['garden', 'plain', '溪邊的茶園小徑', '小徑兩邊是一排排的茶樹，聞起來好清香。', '新店溪邊的茶園小徑。', 'lavender'],
    ['roof', '#d9c2c2', '北新路的老公寓頂樓', '頂樓的鴿子籠裡有好多鴿子，咕咕咕。', '北新路老公寓的頂樓。'],
    ['garden', 'pond', '和美山腳的小池塘', '池塘邊有一隻青蛙，看到我就跳進水裡。', '和美山山腳的小池塘。', 'hydrangea'],
    ['roof', '#bfc9b8', '看得到山的屋頂', '四面都是綠綠的山，好像住在森林裡。', '看得到群山的頂樓。'],
  ],
  zhongzheng: [
    ['garden', 'pond', '植物園的荷花池', '一整池的荷花，葉子上的水珠滾來滾去。', '台北植物園的荷花池。', 'lily'],
    ['roof', '#e3c9a8', '牯嶺街的老屋頂', '老屋頂上曬著一疊舊書，風一吹就翻頁。', '牯嶺街舊書攤樓上的屋頂。'],
    ['garden', 'shrine', '南門市場後的小巷', '市場後面的小巷，阿姨在包粽子。', '南門市場後面的小巷。', 'basil'],
    ['roof', '#cfd6dc', '公館的頂樓', '樓下都是學生，騎腳踏車的、背書包的。', '公館老公寓的頂樓。'],
    ['garden', 'plain', '自來水園區的草坡', '老水廠旁邊的草坡，可以一路滾下去。', '自來水園區旁邊的草坡。', 'sunflower'],
    ['roof', '#d9c2c2', '寶藏巖的小屋頂', '山坡上的小屋頂，一間疊一間，像積木。', '寶藏巖山坡上的小屋頂。'],
    ['garden', 'pond', '二二八公園的水池', '水池裡的烏龜疊在一起曬太陽。', '二二八公園的水池。', 'hydrangea'],
    ['roof', '#bfc9b8', '看得到總統府的屋頂', '紅磚的總統府好大，鐘塔好高。', '看得到總統府的頂樓。'],
  ],
  daan: [
    ['garden', 'plain', '溫州公園的樹下', '公園小小的，大樹下有人在下棋。', '溫州街旁的小公園。', 'sunflower'],
    ['roof', '#e3c9a8', '師大夜市的頂樓', '樓下的鹽酥雞好香，香到屋頂上來了。', '師大夜市樓上的頂樓。'],
    ['garden', 'shrine', '龍泉街的小廟', '巷子裡的小廟，貓咪睡在香爐旁邊。', '龍泉街巷子裡的小廟。', 'marigold'],
    ['roof', '#cfd6dc', '看得到台大的屋頂', '椰林大道好長，騎腳踏車的人來來去去。', '看得到台大椰林大道的頂樓。'],
    ['garden', 'pond', '青田七六的院子', '日式老房子的院子，有一口小水缸。', '青田七六的院子。', 'hydrangea'],
    ['roof', '#d9c2c2', '麗水街的老公寓頂樓', '頂樓種滿了九重葛，紫紫紅紅的。', '麗水街老公寓的頂樓。'],
    ['garden', 'plain', '大安森林公園的竹林', '竹林裡風一吹就沙沙響，好涼。', '大安森林公園裡的小竹林。', 'tulip'],
    ['roof', '#bfc9b8', '看得到 101 的屋頂', '遠遠的 101 晚上亮起來，像一根蠟燭。', '看得到 101 的大安頂樓。'],
  ],
  // 永和線的支線 (James 2026-12-05「加永和線的新區」): 景美、木柵、深坑
  jingmei: [
    ['garden', 'shrine', '集應廟前的老榕樹', '廟前的榕樹好老，樹下的阿公在下象棋。', '景美集應廟前面的大榕樹。', 'marigold'],
    ['roof', '#e3c9a8', '景美夜市的頂樓', '樓下的臭豆腐好香，香到屋頂上來了。', '景美夜市樓上的頂樓。'],
    ['garden', 'pond', '景美溪邊的小水灣', '白鷺鷥站在淺淺的水裡，一動也不動。', '景美溪旁邊的小水灣。', 'lily'],
    ['roof', '#cfd6dc', '看得到仙跡岩的屋頂', '山上的大石頭，聽說有仙人的腳印。', '看得到仙跡岩的頂樓。'],
    ['garden', 'plain', '仙跡岩下的竹林', '竹林裡涼涼的，風一吹就沙沙響。', '仙跡岩山腳下的小竹林。', 'hydrangea'],
    ['roof', '#d9c2c2', '景美老街的屋頂', '紅磚屋頂上長了一叢小草，在風裡點頭。', '景美老街老房子的屋頂。'],
    ['garden', 'shrine', '巷口的小土地公', '小小的土地公廟前面，有人放了一顆橘子。', '景美巷子裡的小土地公廟。', 'basil'],
    ['roof', '#bfc9b8', '看得到捷運的屋頂', '景美站的出入口人來人往，大家都趕著下去搭車。', '看得到景美站出口的頂樓。'],
    // 補到 11 個 (James 2026-12-06「補上」)
    ['garden', 'pond', '景美溪的河堤草地', '河堤上的草好軟，躺下來看得到好多雲。', '景美溪河堤下的一小片草地。', 'sunflower'],
    ['roof', '#e3c9a8', '景美市場的屋頂', '早上的菜市場好熱鬧，屋頂上聽得到叫賣聲。', '景美市場樓上的屋頂。'],
    ['garden', 'shrine', '仙跡岩的半山腰', '爬到一半回頭看，整個景美都在腳下。', '仙跡岩步道半山腰的小平台。', 'lavender'],
  ],
  muzha: [
    ['garden', 'plain', '動物園外的草坡', '圍牆後面傳來大象的叫聲，好近好近。', '動物園圍牆外的小草坡。', 'sunflower'],
    ['roof', '#e3c9a8', '看得到貓纜的屋頂', '纜車一台一台往山上爬，好像一串糖葫蘆。', '看得到貓空纜車的頂樓。'],
    ['garden', 'pond', '醉夢溪的小池子', '政大裡的小溪，鴨子排成一排游過去。', '政大醉夢溪旁邊的小池子。', 'lily'],
    ['roof', '#cfd6dc', '木柵市場的屋頂', '早上的市場好吵，屋頂上卻好安靜。', '木柵市場樓上的屋頂。'],
    ['garden', 'shrine', '指南宮的石階', '石階好長好長，兩邊掛滿了紅燈籠。', '往指南宮的老石階。', 'marigold'],
    ['roof', '#d9c2c2', '茶行的老屋頂', '屋頂上曬著一竹篩的茶葉，聞起來好香。', '木柵老茶行的屋頂。'],
    ['garden', 'plain', '貓空的茶園小徑', '一排排的茶樹，山下的台北好小。', '貓空山上的茶園小徑。', 'lavender'],
    ['roof', '#bfc9b8', '看得到河堤的頂樓', '河堤上的人在慢跑，狗狗跑在最前面。', '看得到景美溪河堤的頂樓。'],
    // 補到 11 個 (James 2026-12-06「補上」)
    ['garden', 'plain', '動物園外的竹林小路', '竹林後面傳來猴子的叫聲，好像在聊天。', '動物園圍牆外的小竹林。', 'basil'],
    ['roof', '#d9c2c2', '政大旁的老公寓頂樓', '大學生在樓下彈吉他，唱得有點走音。', '政大附近老公寓的頂樓。'],
    ['garden', 'pond', '木柵公園的小池塘', '池塘裡的烏龜排成一排曬太陽。', '木柵公園裡的小池塘。', 'lily'],
  ],
  shenkeng: [
    ['garden', 'plain', '老茄苳樹下', '好大好老的茄苳樹，樹下比冷氣房還涼。', '深坑老街口的老茄苳樹下。', 'sunflower'],
    ['roof', '#c9a070', '紅磚街屋的屋頂', '紅磚屋頂上，聞得到樓下炭烤豆腐的香味。', '深坑老街紅磚街屋的屋頂。'],
    ['garden', 'shrine', '集順廟的廟埕', '廟埕上曬著一片蘿蔔乾，阿嬤坐在旁邊顧。', '深坑集順廟前的廟埕。', 'marigold'],
    ['roof', '#d9c2c2', '永安居的屋簷', '老古厝的屋簷翹翹的，燕子在屋簷下築巢。', '黃氏永安居古厝的屋簷。'],
    ['garden', 'pond', '景美溪上游的淺灘', '溪水好清，看得到底下的小石頭和小魚。', '深坑景美溪上游的淺灘。', 'lily'],
    ['roof', '#e3c9a8', '豆腐店的頂樓', '頂樓上一排一排的木盤，在曬豆皮。', '深坑豆腐店的頂樓。'],
    ['garden', 'plain', '山邊的竹林小路', '竹林裡有一條小路，走到底是一片菜園。', '深坑山邊的竹林小路。', 'basil'],
    ['roof', '#bfc9b8', '看得到群山的屋頂', '四面都是山，雲停在山頂上不走了。', '看得到深坑群山的頂樓。'],
    // 補到 11 個 (James 2026-12-06「補上」)
    ['garden', 'shrine', '老街尾的小土地公', '小小的土地公廟前面，擺了一盤豆腐。', '深坑老街尾的小土地公廟。', 'marigold'],
    ['roof', '#cfd6dc', '炭烤攤樓上的屋頂', '炭火的煙一陣一陣飄上來，聞得好餓。', '深坑炭烤豆腐攤樓上的屋頂。'],
    ['garden', 'plain', '溪邊的老榕樹下', '老榕樹的根伸進溪裡，小魚在根旁邊游。', '景美溪邊的老榕樹下。', 'hydrangea'],
  ],
};
const MORE_DISTRICT = { sanchong: 'sanchong', shilin: 'shilin', luzhou: 'luzhou', tamsui: 'tamsui', datong: 'datong', zhongshan: 'zhongshan', yonghe: 'yonghe', wanhua: 'wanhua', beitou: 'beitou', xinyi: 'xinyi', zhonghe: 'zhonghe', xindian: 'xindian', zhongzheng: 'zhongzheng', daan: 'daan', jingmei: 'jingmei', muzha: 'muzha', shenkeng: 'shenkeng' };
for (const [area, rows] of Object.entries(MORE_SPOTS)) {
  rows.forEach(([kind, style, name, line, desc, seed], i) => {
    const id = `${kind}_${area}_${i}`;
    SPOTS.push({ id, lot: `spot_${area}_${i}`, kind, name, line, desc, fish: 10 + (i % 3) * 2 + (MORE_DISTRICT[area] ? 2 : 0), ...(seed ? { seed } : {}), ...(kind === 'garden' ? { style } : { wall: style }), ...(MORE_DISTRICT[area] ? { district: MORE_DISTRICT[area] } : {}), area });
    AREA_SPOTS[area].push(id);
  });
}
for (const [area, ids] of Object.entries(AREA_SPOTS)) for (const id of ids) { const s = SPOTS.find((q) => q.id === id); if (s) s.area = s.area || area; }
// [name, coat, near, desc]
const MORE_CATS = {
  home: [
    ['布丁', 'cream', 'gardenHome', '金門街早餐店門口的奶油色貓，等蛋餅掉下來。'],
    ['阿肥', 'orange', 'roofHome', '胖到跳不上冷氣機的橘貓，只好睡在機車坐墊上。'],
    ['小虎', 'tabby', 'riverHome', '浮洲河堤草叢裡的虎斑，會抓蚱蜢。'],
    ['芝麻', 'black', 'gardenHome', '巷口雜貨店的黑貓，老闆說牠會招財。'],
    ['湯圓', 'white', 'riverHome', '河堤公園的白貓，晨跑的人都會跟牠打招呼。'],
    ['咪寶', 'calico', 'gardenHome', '金門街花園裡的三花，喜歡躺在花盆中間。'],
    ['雪球', 'greyTabby', 'roofHome', '屋頂上的灰虎斑，冬天會擠在熱水器旁邊。'],
    ['豆花', 'cow', 'riverHome', '浮洲橋下的黑白貓，常常坐著看河。'],
    ['橘醬', 'ginger', 'roofHome', '老公寓樓梯間的橘虎斑，每一層樓都有人餵。'],
  ],
  banxin: [
    ['元宵', 'white', 'gardenLin', '林家花園池塘邊的白貓，盯著錦鯉看一整天。'],
    ['墨墨', 'black', 'roofStation', '車站屋頂的黑貓，火車一來就豎起耳朵。'],
    ['糖葫蘆', 'ginger', 'gardenTemple', '新莊老街糖葫蘆攤旁邊的橘虎斑。'],
    ['球球', 'greyTabby', 'roofXinzhuang', '體育館外的灰虎斑，聽到哨音就跑。'],
    ['蘆葦', 'tabby', 'riverXinzhuang', '躲在蘆葦叢裡的虎斑，很害羞。'],
    ['鳳梨酥', 'orange', 'gardenTemple', '老餅店門口的橘貓，身上有奶油香。'],
    ['月餅', 'calico', 'gardenLin', '林家花園假山上的三花，像在站崗。'],
  ],
  sanchong: [
    ['油飯', 'ginger', 'gardenSanchong', '廟口油飯攤的橘虎斑，最愛香菇。'],
    ['肉圓', 'orange', 'roofSanchong', '圓滾滾的橘貓，睡在頂樓水塔上。'],
    ['老灰', 'grey', 'gardenSanchong', '廟埕最老的灰貓，香客都認識牠。'],
    ['紅龜', 'tortie', 'gardenSanchong', '玳瑁貓，顏色像紅龜粿烤焦的邊。'],
    ['小籠包', 'cream', 'riverSanchong', '疏洪道草地上的奶茶色小貓。'],
    ['蚵仔', 'greyTabby', 'riverSanchong', '河堤的灰虎斑，聞到魚味就跑來。'],
    ['黑糖糕', 'black', 'roofSanchong', '鐵皮屋頂上的黑貓，下午曬得發燙也不走。'],
    ['綠豆', 'cow', 'gardenSanchong', '老街機車行的黑白貓，身上有機油味。'],
    ['麵線', 'tabby', 'roofSanchong', '頂樓加蓋的虎斑，常常跟鴿子對看。'],
    ['花生', 'calico', 'riverSanchong', '河濱公園的三花，會陪散步的人走一小段。'],
  ],
  shilin: [
    ['雞排', 'ginger', 'roofShilin', '士林夜市雞排攤後面的橘虎斑。'],
    ['大腸包', 'tabby', 'roofShilin', '夜市後巷的虎斑，聞到香腸就出現。'],
    ['奶蓋', 'cream', 'riverShilin', '基隆河自行車道邊的奶茶色貓。'],
    ['芋圓', 'greyTabby', 'gardenShilin', '芝山岩步道入口的灰虎斑。'],
    ['書書', 'tux', 'gardenSCU', '東吳圖書館門口的賓士貓，期末考週特別多人摸。'],
    ['溪溪', 'white', 'riverSCU', '外雙溪邊的白貓，喜歡聽溪水的聲音。'],
    ['仙草', 'black', 'gardenShilin', '芝山岩老廟的黑貓，眼睛亮亮的。'],
    ['蚵仔煎', 'tortie', 'roofShilin', '夜市蚵仔煎攤的玳瑁貓。'],
  ],
  luzhou: [
    ['紅燒', 'ginger', 'roofLuzhou', '切仔麵店後門的橘虎斑，等老闆切紅燒肉剩下的邊。'],
    ['古古', 'tabby', 'gardenLuzhou', '李宅古厝屋簷下的虎斑，遊客拍照牠會擺姿勢。'],
    ['渡渡', 'grey', 'riverLuzhou', '老渡口的灰貓，坐在船頭像在等船開。'],
    ['米苔目', 'white', 'roofLuzhou', '老街冰店門口的白貓，夏天躺在冰櫃旁邊。'],
    ['燕子', 'tux', 'gardenLuzhou', '古厝燕尾屋脊上的賓士貓，燕子都怕牠。'],
    ['阿公', 'greyTabby', 'gardenLuzhou', '古厝前埕最老的灰虎斑，鬍子都白了。'],
    ['油麵', 'cream', 'roofLuzhou', '麵店屋頂的奶茶色貓，身上有油蔥香。'],
    ['菱角', 'black', 'riverLuzhou', '疏洪道邊的黑貓，躲在水門下面。'],
    ['花磚', 'calico', 'gardenLuzhou', '老屋花磚地上睡覺的三花，花色跟地磚一樣。'],
    ['鹹粿', 'tortie', 'roofLuzhou', '老街市場的玳瑁貓，攤販都說牠會挑貨。'],
  ],
  tamsui: [
    ['夕陽', 'ginger', 'riverTamsui', '淡水河岸的橘虎斑，每天傍晚準時坐在欄杆上看夕陽。'],
    ['阿給', 'cream', 'roofTamsui', '老街阿給店門口的奶茶色貓，客人都會拍牠。'],
    ['鐵蛋', 'black', 'roofTamsui', '老街屋頂上的黑貓，身體硬朗，跳很高。'],
    ['紅磚', 'tortie', 'gardenTamsui', '紅毛城紅磚牆邊的玳瑁貓，顏色跟牆一樣。'],
    ['鐘聲', 'white', 'gardenTamsui', '禮拜堂旁邊的白貓，鐘一響就抬頭。'],
    ['觀音', 'greyTabby', 'riverTamsui', '渡船頭的灰虎斑，看著對面的觀音山發呆。'],
    ['魚酥', 'orange', 'riverTamsui', '魚酥店後面的胖橘貓，身上有炸魚的香味。'],
    ['老街', 'tabby', 'roofTamsui', '老街上最資深的虎斑，認識每一家店的老闆。'],
    ['小白宮', 'tux', 'gardenTamsui', '小白宮前面的賓士貓，遊客拍照都會拍到牠。'],
    ['漁夫', 'calico', 'riverTamsui', '漁人碼頭的三花貓，漁船回來就跑去等魚。'],
  ],
  datong: [
    ['米粉', 'cream', 'gardenDatong', '永樂市場米粉湯攤的奶茶色貓，最愛喝湯。'],
    ['香菇', 'tabby', 'roofDatong', '南北貨行門口的虎斑，睡在香菇袋子上。'],
    ['烏魚子', 'ginger', 'roofDatong', '迪化街年貨大街的橘虎斑，過年最忙。'],
    ['月老', 'white', 'gardenDatong', '城隍廟的白貓，大家都說摸牠會有好姻緣。'],
    ['花布', 'calico', 'roofDatong', '布市裡的三花，花色跟布一樣。'],
    ['茶茶', 'tortie', 'gardenDatong', '老茶行的玳瑁貓，身上有烏龍茶香。'],
    ['碼頭', 'greyTabby', 'riverDatong', '大稻埕碼頭的灰虎斑，每天看貨櫃市集開門。'],
    ['煙火', 'black', 'riverDatong', '河堤上的黑貓，眼睛像煙火一樣亮。'],
    ['杏仁', 'cream', 'gardenDatong', '杏仁茶攤旁邊的小奶貓。'],
    ['古董', 'grey', 'roofDatong', '老洋樓窗台上的老灰貓，一動也不動。'],
    ['橋橋', 'orange', 'riverDatong', '台北橋下的胖橘貓，機車瀑布一來就躲起來。'],
    ['掌櫃', 'tux', 'roofDatong', '中藥行櫃台上的賓士貓，好像在幫忙算帳。'],
  ],
  zhongshan: [
    ['樟樟', 'tabby', 'roofZhongshan', '中山北路樟樹上的虎斑，從樹上跳到騎樓。'],
    ['紅豆餅', 'ginger', 'gardenZhongshan', '晴光市場紅豆餅攤的橘虎斑。'],
    ['花花', 'calico', 'riverZhongshan', '花博公園的三花，整天在花叢裡打滾。'],
    ['畫畫', 'white', 'gardenZhongshan', '美術館門口的白貓，常被畫進寫生裡。'],
    ['飛機', 'greyTabby', 'riverZhongshan', '河濱草地的灰虎斑，飛機一飛過就抬頭看。'],
    ['條條', 'black', 'roofZhongshan', '條通巷子裡的黑貓，晚上在招牌下散步。'],
    ['圓圓', 'orange', 'gardenZhongshan', '圓山老站的胖橘貓，坐在月台上等車。'],
    ['古厝', 'tortie', 'gardenZhongshan', '林安泰古厝的玳瑁貓，躲在月洞門後面。'],
    ['拿鐵', 'cream', 'roofZhongshan', '咖啡街的奶茶色貓，客人都會拍牠。'],
    ['公園', 'tux', 'riverZhongshan', '林森公園的賓士貓，會陪人散步一圈。'],
    ['飯店', 'grey', 'roofZhongshan', '老飯店門口的灰貓，像門僮一樣站得直直的。'],
    ['小美', 'cow', 'gardenZhongshan', '美術公園的黑白貓，最愛坐在雕塑上。'],
  ],  yonghe: [
    ['豆漿', 'cream', 'roofYonghe', '豆漿店門口的奶茶色貓，鼻子上常沾著豆漿泡泡。'],
    ['油條', 'ginger', 'roofYonghe', '燒餅油條攤旁邊的橘虎斑，身體長長的像油條。'],
    ['樂樂', 'calico', 'gardenYonghe', '樂華夜市的三花，夜市一開就出來巡攤。'],
    ['四號', 'tabby', 'gardenYonghe', '四號公園的虎斑，最愛躺在溜冰場旁邊曬太陽。'],
    ['小籠', 'white', 'riverYonghe', '中正橋下的白貓，聽到機車聲也不怕。'],
    ['阿福', 'orange', 'riverYonghe', '福和橋下的胖橘貓，週末在跳蚤市場撿寶。'],
    ['棋子', 'tux', 'gardenYonghe', '老榕樹下的賓士貓，阿公下棋的時候在旁邊看。'],
    ['竹林', 'greyTabby', 'roofYonghe', '竹林路上的灰虎斑，喜歡在巷子裡繞來繞去。'],
    ['蛋餅', 'cream', 'gardenYonghe', '早餐店的小奶貓，等蛋餅皮掉下來。'],
    ['夜景', 'black', 'riverYonghe', '堤防上的黑貓，晚上看對岸的燈。'],
    ['巷巷', 'tortie', 'roofYonghe', '永和巷弄迷宮裡的玳瑁貓，只有牠不會迷路。'],
    ['阿嬤', 'grey', 'gardenYonghe', '保福宮旁邊的老灰貓，阿嬤們都叫牠阿嬤。'],
  ],
  wanhua: [
    ['龍龍', 'orange', 'gardenWanhua', '龍山寺旁邊的胖橘貓，香客都會摸牠的頭。'],
    ['青草', 'tabby', 'gardenWanhua', '青草巷的虎斑，身上有薄荷的味道。'],
    ['紅磚', 'ginger', 'roofWanhua', '剝皮寮紅磚牆上的橘虎斑，顏色跟磚頭一樣。'],
    ['西西', 'white', 'roofWanhua', '西門町的白貓，被觀光客拍了好多照片。'],
    ['看板', 'calico', 'roofWanhua', '電影看板下面的三花，好像也是明星。'],
    ['艋舺', 'greyTabby', 'riverWanhua', '老堤防上的灰虎斑，看船已經不來了也還在等。'],
    ['米糕', 'cream', 'gardenWanhua', '米糕攤的小奶貓，最愛吃肉燥。'],
    ['老書', 'grey', 'roofWanhua', '老書店的灰貓，睡在一疊舊雜誌上。'],
    ['鴿鴿', 'tux', 'gardenWanhua', '龍山寺前廣場的賓士貓，每天跟鴿子對看。'],
    ['夜夜', 'black', 'riverWanhua', '華中橋下的黑貓，晚上眼睛亮亮的。'],
    ['戲戲', 'tortie', 'gardenWanhua', '廟口戲台下的玳瑁貓，布袋戲一開演就坐好。'],
    ['阿紅', 'cow', 'roofWanhua', '紅樓門口的黑白貓，像穿著燕尾服。'],
  ],
  beitou: [
    ['溫溫', 'cream', 'gardenBeitou', '溫泉溪邊的奶茶色貓，最愛趴在暖暖的石頭上。'],
    ['湯湯', 'ginger', 'roofBeitou', '老湯屋屋頂的橘虎斑，身上總是暖呼呼的。'],
    ['蛋蛋', 'white', 'gardenBeitou', '溫泉蛋攤旁邊的白貓，圓得像一顆蛋。'],
    ['硫磺', 'tabby', 'valleyBeitou', '地熱谷小徑上的虎斑，不怕臭味。'],
    ['楓楓', 'orange', 'gardenBeitou', '楓樹下的胖橘貓，秋天跟楓葉一樣紅。'],
    ['書書', 'tux', 'roofBeitou', '綠色圖書館的賓士貓，每天在窗邊看書。'],
    ['煙煙', 'grey', 'valleyBeitou', '地熱谷的灰貓，躲在白煙裡忽隱忽現。'],
    ['車站', 'greyTabby', 'roofBeitou', '新北投老車站的灰虎斑，坐在木頭月台上。'],
    ['櫻櫻', 'calico', 'gardenBeitou', '櫻花樹下的三花，春天身上都是花瓣。'],
    ['泉泉', 'tortie', 'valleyBeitou', '溫泉旅館的玳瑁貓，客人泡完湯都會摸牠。'],
    ['阿北', 'black', 'roofBeitou', '北投市場的黑貓，菜頭粿攤的常客。'],
    ['小觀', 'cow', 'gardenBeitou', '看得到觀音山的頂樓上的黑白貓。'],
  ],
  xinyi: [
    ['一零一', 'grey', 'gardenXinyi', '101 腳下的灰貓，每天抬頭看大樓。'],
    ['象象', 'tabby', 'hillXinyi', '象山步道上的虎斑，陪登山客爬到頂。'],
    ['眷眷', 'ginger', 'roofXinyi', '四四南村的橘虎斑，老兵爺爺留下來的貓。'],
    ['煙火', 'black', 'roofXinyi', '眷村屋頂的黑貓，跨年的時候最興奮。'],
    ['貝貝', 'cream', 'gardenXinyi', '貝果店門口的奶茶色貓，客人都分牠一口。'],
    ['市長', 'tux', 'gardenXinyi', '市政府前草地的賓士貓，走路像在巡視。'],
    ['松松', 'calico', 'hillXinyi', '跟松鼠搶堅果的三花，從來沒搶贏過。'],
    ['逛逛', 'white', 'gardenXinyi', '百貨公司門口的白貓，最愛看櫥窗。'],
    ['湯包', 'orange', 'roofXinyi', '湯包店後巷的胖橘貓，圓得像一顆湯包。'],
    ['燈燈', 'tortie', 'gardenXinyi', '空中步道下面的玳瑁貓，晚上看燈變顏色。'],
    ['石石', 'greyTabby', 'hillXinyi', '象山大石頭上的灰虎斑，跟 101 一起拍照。'],
    ['阿信', 'cow', 'roofXinyi', '信義區巷子裡的黑白貓，穿得像上班族。'],
  ],
  zhonghe: [
    ['阿烘', 'orange', 'gardenZhonghe', '烘爐地石階上的胖橘貓，香客都會摸摸牠。'],
    ['咖哩', 'ginger', 'roofZhonghe', '華新街的橘虎斑，身上有咖哩的香味。'],
    ['紗籠', 'calico', 'roofZhonghe', '曬紗籠的頂樓上的三花，跟紗籠一樣花。'],
    ['榕榕', 'tabby', 'riverZhonghe', '中和公園老榕樹下的虎斑，最愛睡在樹根上。'],
    ['土地', 'grey', 'gardenZhonghe', '土地公廟前的老灰貓，像在幫土地公顧門。'],
    ['南勢', 'black', 'roofZhonghe', '南勢角的黑貓，晚上眼睛亮晶晶。'],
    ['奶茶', 'cream', 'roofZhonghe', '奶茶鋪門口的奶茶色貓，名字就這樣來的。'],
    ['阿景', 'greyTabby', 'riverZhonghe', '景平路上的灰虎斑，每天在公車站等人。'],
    ['小興', 'white', 'riverZhonghe', '興南夜市的白貓，攤販都偷偷餵牠。'],
    ['圓圓', 'tortie', 'gardenZhonghe', '圓通寺的玳瑁貓，跟師父一樣安靜。'],
    ['舞舞', 'tux', 'riverZhonghe', '跳土風舞的阿姨們養的賓士貓。'],
    ['辣辣', 'cow', 'roofZhonghe', '頂樓辣椒盆旁邊的黑白貓。'],
  ],
  xindian: [
    ['碧碧', 'white', 'riverXindian', '碧潭邊的白貓，常常坐在大石頭上看天鵝船。'],
    ['吊橋', 'greyTabby', 'riverXindian', '吊橋下的灰虎斑，走吊橋一點都不怕晃。'],
    ['渡渡', 'orange', 'roofXindian', '渡船頭的胖橘貓，以前會跟著渡船過河。'],
    ['包種', 'cream', 'roofXindian', '老茶行的奶茶色貓，最愛睡在茶葉罐旁邊。'],
    ['螢螢', 'black', 'gardenXindian', '和美山的黑貓，晚上跟螢火蟲一起出來。'],
    ['小溪', 'tabby', 'riverXindian', '溪邊的虎斑，會用爪子撈小魚。'],
    ['碗粿', 'ginger', 'roofXindian', '碗粿攤的橘虎斑，等著老闆掉一小塊。'],
    ['茶茶', 'calico', 'gardenXindian', '茶園小徑的三花，身上有茶香。'],
    ['山山', 'grey', 'gardenXindian', '山腳下的老灰貓，看起來好有智慧。'],
    ['天鵝', 'white', 'riverXindian', '天鵝船碼頭的小白貓，以為自己是天鵝。'],
    ['北新', 'tux', 'roofXindian', '北新路的賓士貓，每天在騎樓巡邏。'],
    ['小美', 'tortie', 'gardenXindian', '和美山步道口的玳瑁貓。'],
  ],
  zhongzheng: [
    ['紀念', 'white', 'roofZhongzheng', '紀念堂廣場的白貓，跟鴿子一起曬太陽。'],
    ['公公', 'orange', 'riverZhongzheng', '公館河岸的胖橘貓，學生都叫牠公公。'],
    ['舊書', 'grey', 'gardenZhongzheng', '牯嶺街舊書攤的灰貓，睡在一疊詩集上。'],
    ['寶寶', 'calico', 'riverZhongzheng', '寶藏巖的三花，住在山坡上的小房子裡。'],
    ['南南', 'ginger', 'gardenZhongzheng', '南門市場的橘虎斑，最愛聞粽子香。'],
    ['荷荷', 'cream', 'gardenZhongzheng', '植物園荷花池邊的奶茶色貓。'],
    ['紀州', 'tabby', 'gardenZhongzheng', '紀州庵老院子的虎斑，跟作家一樣愛發呆。'],
    ['水水', 'greyTabby', 'riverZhongzheng', '自來水園區的灰虎斑，喜歡聽水聲。'],
    ['小劇', 'tux', 'roofZhongzheng', '小劇場門口的賓士貓，像穿了禮服。'],
    ['夜夜', 'black', 'riverZhongzheng', '河岸音樂會的黑貓，聽到鼓聲就出來。'],
    ['廈廈', 'tortie', 'roofZhongzheng', '廈門街的玳瑁貓，喜歡在老洋房的窗台上睡覺。'],
    ['黑膠', 'cow', 'roofZhongzheng', '黑膠唱片行的黑白貓，跟唱片一樣黑白分明。'],
  ],
  daan: [
    ['森森', 'tabby', 'pondDaan', '大安森林公園的虎斑，最愛在草地上打滾。'],
    ['芒果', 'orange', 'roofDaan', '芒果冰店門口的胖橘貓，顏色跟芒果一樣。'],
    ['小籠', 'cream', 'roofDaan', '小籠包店的奶茶色貓，等蒸籠打開的那一刻。'],
    ['青田', 'grey', 'gardenDaan', '青田街日式宿舍的老灰貓，好有氣質。'],
    ['師師', 'calico', 'roofDaan', '師大夜市的三花，大學生都愛跟牠拍照。'],
    ['椰林', 'white', 'gardenDaan', '台大椰林大道的白貓，在腳踏車之間鑽來鑽去。'],
    ['鷺鷺', 'greyTabby', 'pondDaan', '森林公園水池邊的灰虎斑，每天跟鷺鷥對看。'],
    ['溫溫', 'ginger', 'gardenDaan', '溫州街的橘虎斑，咖啡館的客人都認識牠。'],
    ['麗麗', 'tortie', 'roofDaan', '麗水街九重葛下的玳瑁貓。'],
    ['音樂', 'tux', 'pondDaan', '露天音樂台的賓士貓，演出的時候坐第一排。'],
    ['竹竹', 'black', 'pondDaan', '竹林裡的黑貓，躲起來就找不到。'],
    ['安安', 'cow', 'gardenDaan', '大安巷子裡的黑白貓，阿嬤們都很疼牠。'],
  ],
  // 永和線的支線 (James 2026-12-05): 12 cats each
  jingmei: [
    ['臭臭', 'orange', 'roof_jingmei_1', '景美夜市臭豆腐攤的胖橘貓，老闆說牠是招牌。'],
    ['榕榕', 'tabby', 'garden_jingmei_0', '集應廟老榕樹下的虎斑，跟阿公一起看棋。'],
    ['鷺鷥', 'white', 'garden_jingmei_2', '景美溪邊的小白貓，以為自己是白鷺鷥。'],
    ['仙仙', 'grey', 'roof_jingmei_3', '仙跡岩山腳的灰貓，每天上山找仙人的腳印。'],
    ['竹筍', 'cream', 'garden_jingmei_4', '竹林裡的奶油色貓，躲在竹子後面偷看人。'],
    ['磚磚', 'ginger', 'roof_jingmei_5', '老街紅磚屋頂上的橘虎斑。'],
    ['橘子', 'calico', 'garden_jingmei_6', '土地公廟前的三花，盯著供桌上的橘子。'],
    ['捷捷', 'tux', 'roof_jingmei_7', '景美站出口的賓士貓，每天看大家上下班。'],
    ['夜夜', 'black', 'roof_jingmei_1', '夜市收攤後才出來的黑貓。'],
    ['溪溪', 'greyTabby', 'garden_jingmei_2', '景美溪河堤的灰虎斑，會跟著腳踏車跑一小段。'],
    ['阿美', 'tortie', 'garden_jingmei_0', '景美老街的玳瑁貓，阿嬤們都叫牠阿美。'],
    ['小景', 'cow', 'roof_jingmei_3', '景美巷子裡的黑白貓，最愛曬屋頂。'],
  ],
  muzha: [
    ['熊熊', 'tux', 'garden_muzha_0', '動物園外的黑白貓，長得像一隻小貓熊。'],
    ['纜纜', 'grey', 'roof_muzha_1', '看貓纜的灰貓，纜車經過就抬頭。'],
    ['鴨鴨', 'white', 'garden_muzha_2', '醉夢溪邊的白貓，跟鴨子一起散步。'],
    ['市場', 'orange', 'roof_muzha_3', '木柵市場的胖橘貓，魚攤老闆的好朋友。'],
    ['燈籠', 'ginger', 'garden_muzha_4', '指南宮石階上的橘虎斑，一階一階陪人爬山。'],
    ['觀音', 'cream', 'roof_muzha_5', '鐵觀音茶行的奶茶色貓，身上有烘茶的香味。'],
    ['茶茶', 'calico', 'garden_muzha_6', '貓空茶園的三花，在茶樹下打盹。'],
    ['堤堤', 'tabby', 'roof_muzha_7', '景美溪河堤的虎斑，看人慢跑。'],
    ['政政', 'greyTabby', 'garden_muzha_2', '政大校園裡的灰虎斑，常常跑進教室聽課。'],
    ['阿柵', 'black', 'roof_muzha_3', '木柵路的黑貓，騎樓下的老大。'],
    ['象象', 'tortie', 'garden_muzha_0', '動物園門口的玳瑁貓，每天聽大象叫。'],
    ['空空', 'cow', 'garden_muzha_6', '貓空山上的黑白貓，看得到整個台北。'],
  ],
  shenkeng: [
    ['豆腐', 'white', 'roof_shenkeng_5', '豆腐店的白貓，白白嫩嫩，跟豆腐一樣。'],
    ['茄苳', 'tabby', 'garden_shenkeng_0', '老茄苳樹下的虎斑，夏天都睡在樹根上。'],
    ['紅磚', 'ginger', 'roof_shenkeng_1', '紅磚街屋上的橘虎斑。'],
    ['蘿蔔', 'orange', 'garden_shenkeng_2', '廟埕上的胖橘貓，幫阿嬤顧蘿蔔乾。'],
    ['燕燕', 'tux', 'roof_shenkeng_3', '永安居屋簷下的賓士貓，每天看燕子飛進飛出。'],
    ['清清', 'grey', 'garden_shenkeng_4', '景美溪上游的灰貓，會在淺灘抓小魚。'],
    ['豆皮', 'cream', 'roof_shenkeng_5', '曬豆皮的頂樓上的奶油色貓。'],
    ['竹竹', 'black', 'garden_shenkeng_6', '竹林小路的黑貓，走著走著就不見了。'],
    ['雲雲', 'greyTabby', 'roof_shenkeng_7', '看山的灰虎斑，雲來了就瞇眼睛。'],
    ['炭炭', 'tortie', 'roof_shenkeng_1', '炭烤豆腐攤旁的玳瑁貓，顏色像烤焦的豆腐。'],
    ['阿坑', 'calico', 'garden_shenkeng_2', '深坑老街的三花，遊客都搶著拍牠。'],
    ['古古', 'cow', 'roof_shenkeng_3', '古厝裡的黑白貓，好像住了一百年。'],
  ],
};
const MORE_DOGS = {
  home: [
    ['阿福', 'yellow', 'gardenHome', '金門街市場口的黃狗，攤販都會留骨頭給牠。'],
    ['黑輪', 'black', 'riverHome', '浮洲河堤的黑狗，跑得超快。'],
    ['皮蛋', 'blackWhite', 'roofHome', '一樓機車行的狗，看到安全帽就搖尾巴。'],
    ['旺財', 'brown', 'gardenHome', '巷口的看門狗，看到郵差就叫兩聲。'],
    ['雪花', 'white', 'riverHome', '河堤上的白狗，下雨天會躲到橋下。'],
    ['麻吉', 'tan', 'riverHome', '河堤自行車道的狗，跟著騎車的人跑。'],
  ],
  banxin: [
    ['阿吉', 'shiba', 'roofStation', '車站前排班計程車司機養的柴犬。'],
    ['老虎', 'yellow', 'gardenTemple', '廟口的大黃狗，名字很兇，其實很溫柔。'],
    ['跳跳', 'spot', 'riverXinzhuang', '新莊河濱的花斑狗，看到飛盤就跳起來。'],
  ],
  sanchong: [
    ['阿忠', 'yellow', 'gardenSanchong', '廟口的老黃狗，每天陪廟公開門。'],
    ['黑妞', 'black', 'riverSanchong', '疏洪道的黑狗，最愛在草地上打滾。'],
    ['肉鬆', 'cream', 'roofSanchong', '頂樓鐵皮屋的毛狗，叫聲很小聲。'],
    ['菜頭', 'white', 'gardenSanchong', '市場菜攤的白狗，會幫忙顧菜。'],
    ['大頭', 'brown', 'riverSanchong', '河堤的土狗，頭真的很大。'],
    ['咖哩', 'tan', 'roofSanchong', '巷口咖哩飯店門口的狗。'],
  ],
  shilin: [
    ['學長', 'cream', 'gardenSCU', '東吳校園裡最老的狗，學生都叫牠學長。'],
    ['豪大', 'brown', 'roofShilin', '夜市大雞排攤的狗，體型也很大。'],
    ['小芝', 'shiba', 'gardenShilin', '芝山岩的柴犬，每天陪阿伯爬山。'],
    ['阿河', 'grey', 'riverShilin', '基隆河畔的灰狗，會等渡船。'],
    ['石頭', 'spot', 'riverSCU', '外雙溪大石頭上曬太陽的花斑狗。'],
    ['黑皮', 'black', 'roofShilin', '夜市收攤後巡邏的黑狗。'],
  ],
  luzhou: [
    ['阿蘆', 'yellow', 'gardenLuzhou', '古厝門口的大黃狗，像在幫忙顧門。'],
    ['船長', 'brown', 'riverLuzhou', '老渡口的土狗，每天站在碼頭最前面。'],
    ['麵麵', 'cream', 'roofLuzhou', '切仔麵店老闆養的毛狗，會幫忙叫客人。'],
    ['墨魚', 'black', 'riverLuzhou', '疏洪道草地上的黑狗，喜歡追蝴蝶。'],
    ['阿嬤', 'tan', 'gardenLuzhou', '老街雜貨店的老狗，走路慢慢的。'],
    ['小鴨', 'white', 'roofLuzhou', '巷弄裡的白狗，走路搖搖擺擺像鴨子。'],
  ],
  tamsui: [
    ['渡船', 'yellow', 'riverTamsui', '渡船頭的大黃狗，每一班船都去送。'],
    ['海風', 'white', 'riverTamsui', '河岸邊的白狗，耳朵被風吹得翻來翻去。'],
    ['城主', 'brown', 'gardenTamsui', '紅毛城門口的土狗，好像在幫忙收門票。'],
    ['老船長', 'grey', 'riverTamsui', '漁人碼頭最老的灰狗，鬍子跟船長一樣。'],
    ['魚丸', 'cream', 'roofTamsui', '魚丸店門口的毛狗，圓滾滾的。'],
    ['阿淡', 'shiba', 'roofTamsui', '老街上的柴犬，每天跟遊客一起逛街。'],
  ],
  datong: [
    ['阿稻', 'yellow', 'gardenDatong', '慈聖宮前小吃攤的大黃狗，等客人掉肉。'],
    ['南北', 'brown', 'roofDatong', '南北貨行的看門狗，聞到干貝就流口水。'],
    ['河堤', 'black', 'riverDatong', '大稻埕河堤的黑狗，跟著騎車的人跑。'],
    ['布丁狗', 'cream', 'roofDatong', '布莊阿姨養的毛狗，身上常沾著線頭。'],
    ['城隍', 'tan', 'gardenDatong', '城隍廟口的老狗，每天看人拜拜。'],
    ['夕夕', 'white', 'riverDatong', '碼頭邊的白狗，傍晚坐著看夕陽。'],
    ['阿茶狗', 'spot', 'gardenDatong', '茶行門口的花斑狗，最愛聞茶葉。'],
    ['老闆', 'shiba', 'roofDatong', '迪化街雜貨店的柴犬，像老闆一樣巡店。'],
  ],
  zhongshan: [
    ['花博', 'yellow', 'riverZhongshan', '花博公園的大黃狗，在花海裡跑來跑去。'],
    ['圓山', 'brown', 'gardenZhongshan', '圓山老站的土狗，聽到火車聲會叫（其實已經沒有火車了）。'],
    ['樟腦', 'black', 'roofZhongshan', '中山北路的黑狗，睡在樟樹下。'],
    ['咖啡', 'tan', 'roofZhongshan', '咖啡街的狗，客人都會分牠一口鬆餅。'],
    ['河濱', 'white', 'riverZhongshan', '基隆河邊的白狗，跟著散步的人跑。'],
    ['晴光', 'cream', 'gardenZhongshan', '晴光市場的毛狗，攤販都叫牠小老闆。'],
    ['美美', 'spot', 'gardenZhongshan', '美術公園的花斑狗，喜歡在雕塑旁邊拍照。'],
    ['阿機', 'shiba', 'riverZhongshan', '河濱草地上的柴犬，對著飛機叫。'],
  ],  yonghe: [
    ['阿豆', 'yellow', 'roofYonghe', '豆漿店門口的大黃狗，每天等第一鍋油條。'],
    ['樂華', 'brown', 'gardenYonghe', '樂華夜市的土狗，攤販都叫牠夜市保全。'],
    ['四四', 'black', 'gardenYonghe', '四號公園的黑狗，跟著溜冰的小朋友跑。'],
    ['福福', 'white', 'riverYonghe', '福和橋下的白狗，週末陪跳蚤市場的阿伯顧攤。'],
    ['堤堤', 'tan', 'riverYonghe', '堤防上的狗，跟著騎單車的人跑。'],
    ['阿棋', 'spot', 'gardenYonghe', '老榕樹下的花斑狗，阿公下棋時趴在腳邊。'],
    ['毛毛', 'cream', 'roofYonghe', '巷子裡的毛狗，認得每一戶人家。'],
    ['小柴', 'shiba', 'riverYonghe', '中正橋下的柴犬，對著機車叫。'],
  ],
  wanhua: [
    ['阿艋', 'yellow', 'gardenWanhua', '龍山寺前的大黃狗，每天看人拜拜。'],
    ['紅紅', 'brown', 'roofWanhua', '剝皮寮的土狗，睡在紅磚拱廊下。'],
    ['老堤', 'black', 'riverWanhua', '老堤防的黑狗，跟著河風散步。'],
    ['街街', 'tan', 'roofWanhua', '西門町的狗，跟著街頭藝人轉圈。'],
    ['草草', 'cream', 'gardenWanhua', '青草巷的毛狗，鼻子靈得不得了。'],
    ['阿華', 'spot', 'gardenWanhua', '華西街的花斑狗，攤販都分牠肉圓。'],
    ['白白', 'white', 'riverWanhua', '華中橋下的白狗，晚上坐著看車燈。'],
    ['阿戲', 'shiba', 'gardenWanhua', '廟口戲台旁的柴犬，鑼一響就叫。'],
  ],
  beitou: [
    ['泡泡', 'yellow', 'gardenBeitou', '泡腳池邊的大黃狗，最愛把腳伸進水裡。'],
    ['湯屋', 'brown', 'roofBeitou', '老湯屋門口的土狗，像在顧店。'],
    ['阿谷', 'black', 'valleyBeitou', '地熱谷的黑狗，在白煙裡跑來跑去。'],
    ['楓葉', 'tan', 'gardenBeitou', '楓樹下的狗，秋天喜歡在落葉裡打滾。'],
    ['小溫', 'cream', 'gardenBeitou', '溫泉溪邊的毛狗，毛總是濕濕暖暖的。'],
    ['圖圖', 'spot', 'roofBeitou', '圖書館前的花斑狗，安安靜靜地趴著。'],
    ['阿投', 'white', 'valleyBeitou', '溫泉路上的白狗，陪觀光客走到地熱谷。'],
    ['柴柴', 'shiba', 'roofBeitou', '北投市場的柴犬，最愛溫泉蛋。'],
  ],
  xinyi: [
    ['信信', 'yellow', 'gardenXinyi', '市政府前的大黃狗，看大家跑步。'],
    ['象山', 'brown', 'hillXinyi', '象山步道的土狗，每天爬到山頂再下來。'],
    ['四四', 'black', 'roofXinyi', '四四南村的黑狗，爺爺們都認得牠。'],
    ['舞台', 'tan', 'gardenXinyi', '廣場舞台旁的狗，音樂一響就搖尾巴。'],
    ['樹樹', 'cream', 'gardenXinyi', '聖誕樹下的毛狗，看燈看到睡著。'],
    ['阿石', 'spot', 'hillXinyi', '象山大石頭旁的花斑狗。'],
    ['步步', 'white', 'roofXinyi', '空中步道上的白狗，跟上班族一起走。'],
    ['小一', 'shiba', 'gardenXinyi', '101 前廣場的柴犬，每天對著大樓叫。'],
  ],
  zhonghe: [
    ['阿福', 'yellow', 'gardenZhonghe', '烘爐地土地公廟的大黃狗，每天陪香客爬石階。'],
    ['咖咖', 'brown', 'roofZhonghe', '華新街的土狗，攤販都餵牠吃烤餅。'],
    ['興興', 'black', 'riverZhonghe', '興南夜市的黑狗，夜市一開就出來。'],
    ['景景', 'white', 'riverZhonghe', '景平路的白狗，每天陪阿伯散步。'],
    ['小柴', 'shiba', 'riverZhonghe', '中和公園的柴犬，跟著跳舞的阿姨轉圈。'],
    ['點點', 'spot', 'gardenZhonghe', '圓通寺山腳的花斑狗。'],
    ['阿南', 'tan', 'roofZhonghe', '南勢角巷口的米色狗，會幫忙看機車。'],
    ['奶奶', 'cream', 'gardenZhonghe', '奶茶鋪老闆娘養的老狗，最愛趴在門口。'],
  ],
  xindian: [
    ['碧碧', 'yellow', 'riverXindian', '碧潭邊的大黃狗，每天在吊橋下游泳。'],
    ['渡伯', 'brown', 'roofXindian', '渡船頭的老土狗，船夫說牠以前也會坐船。'],
    ['小山', 'black', 'gardenXindian', '和美山步道的黑狗，會帶登山客走到山頂。'],
    ['茶茶', 'tan', 'gardenXindian', '茶園的米色狗，喜歡在茶樹之間追蝴蝶。'],
    ['阿新', 'shiba', 'roofXindian', '新店老街的柴犬，跟每個人打招呼。'],
    ['雪球', 'white', 'riverXindian', '碧潭邊的白狗，跑起來像一顆雪球。'],
    ['花花', 'spot', 'riverXindian', '天鵝船碼頭的花斑狗，看到船就叫。'],
    ['米糕', 'cream', 'roofXindian', '碗粿攤旁的奶油色狗，乖乖等老闆收攤。'],
  ],
  zhongzheng: [
    ['大公', 'yellow', 'riverZhongzheng', '公館河岸的大黃狗，學生都會分牠麵包。'],
    ['寶藏', 'brown', 'riverZhongzheng', '寶藏巖的土狗，守著山坡上的小房子。'],
    ['小黑', 'black', 'roofZhongzheng', '紀念堂附近的黑狗，跟著儀隊走正步。'],
    ['南南', 'tan', 'gardenZhongzheng', '南門市場的米色狗，最愛聞滷肉香。'],
    ['阿柴', 'shiba', 'gardenZhongzheng', '植物園的柴犬，在荷花池邊散步。'],
    ['白白', 'white', 'roofZhongzheng', '廈門街的白狗，會在老洋房門口睡午覺。'],
    ['點點', 'spot', 'riverZhongzheng', '河岸音樂會的花斑狗，聽到音樂就搖尾巴。'],
    ['書書', 'cream', 'gardenZhongzheng', '舊書攤老闆的老狗，比老闆還愛看書。'],
  ],
  daan: [
    ['森林', 'yellow', 'pondDaan', '大安森林公園的大黃狗，每天在草坪上跑好幾圈。'],
    ['小安', 'brown', 'gardenDaan', '溫州街的土狗，咖啡館的常客。'],
    ['黑皮', 'black', 'roofDaan', '師大夜市的黑狗，鹽酥雞攤的好朋友。'],
    ['芒芒', 'tan', 'roofDaan', '永康街的米色狗，夏天最愛躺在冰店門口。'],
    ['柴柴', 'shiba', 'pondDaan', '森林公園的柴犬，跟鷺鷥比賽誰站得久。'],
    ['棉花', 'white', 'gardenDaan', '青田街的白狗，乾乾淨淨像一團棉花。'],
    ['斑斑', 'spot', 'gardenDaan', '台大椰林大道的花斑狗，跟著腳踏車跑。'],
    ['布丁', 'cream', 'pondDaan', '音樂台旁邊的奶油色狗，聽音樂會從不缺席。'],
  ],
  // 永和線的支線 (James 2026-12-05): 8 dogs each
  jingmei: [
    ['阿景', 'yellow', 'garden_jingmei_0', '集應廟前的大黃狗，每天陪阿公看棋。'],
    ['夜夜', 'black', 'roof_jingmei_1', '景美夜市的黑狗，收攤的時候大家都餵牠。'],
    ['白白', 'white', 'garden_jingmei_2', '景美溪河堤的白狗，跑起來像一朵雲。'],
    ['岩岩', 'brown', 'roof_jingmei_3', '仙跡岩步道的土狗，會帶登山客上山。'],
    ['竹子', 'tan', 'garden_jingmei_4', '竹林裡的米色狗，最愛在竹葉上打滾。'],
    ['小柴', 'shiba', 'roof_jingmei_5', '景美老街的柴犬，對每個人笑。'],
    ['斑斑', 'spot', 'garden_jingmei_6', '巷口土地公廟的花斑狗。'],
    ['捷運', 'grey', 'roof_jingmei_7', '景美站出口的灰狗，等主人下班。'],
  ],
  muzha: [
    ['阿政', 'yellow', 'garden_muzha_2', '政大的校狗，學生都認識牠。'],
    ['河堤', 'black', 'roof_muzha_7', '河堤上的黑狗，每天跟慢跑的人跑一圈。'],
    ['阿柵', 'brown', 'roof_muzha_3', '木柵市場的土狗，肉攤老闆的好朋友。'],
    ['指指', 'tan', 'garden_muzha_4', '指南宮石階的米色狗，一口氣爬到頂。'],
    ['茶葉', 'cream', 'garden_muzha_6', '貓空茶園的奶油色狗，在茶樹間追蝴蝶。'],
    ['大象', 'grey', 'garden_muzha_0', '動物園外的大灰狗，個子大大的，脾氣好好的。'],
    ['纜車', 'shiba', 'roof_muzha_1', '貓纜站旁的柴犬，對著纜車叫。'],
    ['觀音', 'blackWhite', 'roof_muzha_5', '茶行門口的黑白狗，聞到烘茶就搖尾巴。'],
  ],
  shenkeng: [
    ['豆豆', 'cream', 'roof_shenkeng_5', '豆腐店的奶油色狗，乖乖等豆花。'],
    ['阿茄', 'yellow', 'garden_shenkeng_0', '老茄苳樹下的大黃狗，深坑老街的老大。'],
    ['磚頭', 'brown', 'roof_shenkeng_1', '紅磚街屋前的土狗，結實得像一塊磚。'],
    ['廟廟', 'black', 'garden_shenkeng_2', '集順廟的黑狗，晚上幫廟公顧廟。'],
    ['古厝', 'tan', 'roof_shenkeng_3', '永安居的米色狗，在曬穀場上曬太陽。'],
    ['溪溪', 'white', 'garden_shenkeng_4', '景美溪上游的白狗，最愛跳進淺灘玩水。'],
    ['竹竹', 'spot', 'garden_shenkeng_6', '竹林小路的花斑狗，帶你走到菜園。'],
    ['山山', 'grey', 'roof_shenkeng_7', '山邊的灰狗，看雲看一整天。'],
  ],
};
const GATED = { sanchong: 'sanchong', shilin: 'shilin', luzhou: 'luzhou', tamsui: 'tamsui', datong: 'datong', zhongshan: 'zhongshan', yonghe: 'yonghe', wanhua: 'wanhua', beitou: 'beitou', xinyi: 'xinyi', zhonghe: 'zhonghe', xindian: 'xindian', zhongzheng: 'zhongzheng', daan: 'daan', jingmei: 'jingmei', muzha: 'muzha', shenkeng: 'shenkeng' }; // 本里 and 板橋新莊 are open from the start
const FAR_OFF = [30, -32, 40, -42, 50, -52, 60, -62];
for (const [list, more, dog] of [[STRAYS, MORE_CATS, false], [STRAY_DOGS, MORE_DOGS, true]]) {
  for (const [area, rows] of Object.entries(more)) {
    const n = {};
    rows.forEach(([name, coat, near, desc], i) => {
      const k = (n[near] = (n[near] ?? (dog ? 4 : 0)) + 1) - 1; // dogs take the further places
      const at = near.endsWith('SCU') ? null : GATED[area];
      list.push({
        id: `${dog ? 'dog' : 'cat'}_${area}_${i}`, ...(dog ? { dog: true } : {}), ...(at ? { district: at } : {}),
        name, ...(dog ? DOG_COATS : CAT_COATS)[coat], near, off: FAR_OFF[k % FAR_OFF.length] + Math.floor(k / FAR_OFF.length) * 8,
        spots: [near, ...AREA_SPOTS[area].filter((sp) => sp !== near)], desc,
      });
    });
  }
}
// every street animal knows every secret place in its area (the nearest one not found yet first)
for (const def of [...STRAYS, ...STRAY_DOGS]) {
  const area = Object.keys(AREA_SPOTS).find((a) => AREA_SPOTS[a].includes(def.near));
  if (area) def.spots = [...new Set([...def.spots, ...AREA_SPOTS[area]])];
}

// ---- a street cat: small and simple (no rig), a bit smaller than 小咪 ----
export function makeStray(def) {
  const g = new THREE.Group();
  const coat = toon(def.coat);
  const belly = toon(def.belly);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 9), coat);
  body.scale.set(0.85, 0.75, 1.35);
  body.position.set(0, 0.75, 0);
  body.castShadow = true;
  g.add(body);
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), belly);
  tummy.scale.set(0.8, 0.6, 1.2);
  tummy.position.set(0, 0.6, 0.05);
  g.add(tummy);
  const head = new THREE.Group();
  head.position.set(0, 1.2, 0.62);
  g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), coat);
  skull.scale.set(1.1, 0.95, 0.95);
  skull.castShadow = true;
  head.add(skull);
  const dog = !!def.dog;
  const pts = def.points ? toon(def.points) : coat; // a siamese's darker face, ears, legs and tail
  // a dog: a longer snout, a black nose and its ears flopped or pricked (a 柴犬's stand up)
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), dog ? coat : def.points ? pts : belly);
  muzzle.scale.set(dog ? 1.1 : 1.2, dog ? 0.85 : 0.8, dog ? 1.9 : 0.8);
  muzzle.position.set(0, -0.1, dog ? 0.42 : 0.33);
  head.add(muzzle);
  for (const s of [-1, 1]) {
    if (dog && def.id !== 'dogShiba' && !def.prick) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.24), toon(def.ears || def.coat));
      ear.position.set(0.36 * s, 0.12, -0.02);
      ear.rotation.z = 0.35 * s;
      head.add(ear);
    } else {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 4), pts);
      ear.position.set(0.24 * s, 0.38, 0);
      ear.rotation.z = -0.25 * s;
      head.add(ear);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshBasicMaterial({ color: def.eyes || '#2b2d33' }));
    eye.position.set(0.15 * s, 0.05, 0.36);
    head.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(dog ? 0.08 : 0.04, 6, 4), new THREE.MeshBasicMaterial({ color: dog ? '#2b2829' : '#d98a8a' }));
  nose.position.set(0, dog ? -0.02 : -0.04, dog ? 0.8 : 0.48);
  head.add(nose);
  if (def.stripes) for (let k = 0; k < 4; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.14), toon(def.stripes));
    st.position.set(0, 1.12, -0.45 + k * 0.3);
    g.add(st);
  }
  if (def.patches) {
    def.patches.forEach((c, k) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), toon(c));
      p.scale.set(1, 0.6, 1.2);
      p.position.set(k ? -0.28 : 0.25, 0.98, k ? -0.25 : 0.15);
      g.add(p);
    });
    const hp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), toon(def.patches[0]));
    hp.position.set(0.18, 0.2, -0.05);
    head.add(hp);
  }
  const legs = [];
  for (const [x, z] of [[-0.22, 0.38], [0.22, 0.38], [-0.22, -0.4], [0.22, -0.4]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.62, z);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.62, 6), pts);
    leg.position.y = -0.31;
    pivot.add(leg);
    g.add(pivot);
    legs.push(pivot);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.95, -0.7);
  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, dog ? 0.6 : 0.8, 6), pts);
  t1.position.y = dog ? 0.3 : 0.4;
  tail.add(t1);
  tail.rotation.x = -0.5;
  g.add(tail);
  // dogs are bigger than 小咪 (and longer in the leg)
  if (dog) g.scale.set(1.45, 1.55, 1.5);
  else g.scale.setScalar(1.05);
  return { group: g, head, legs, tail, body };
}

function makeTex(text, bg, fg = '#ffffff', w = 256, h = 64) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${Math.round(h * 0.55)}px "Noto Sans TC", "PingFang TC", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createExplore(scene, { city, world, save, clock, game, player, needs, bubbles, thoughts, home, sfx, give }) {
  const root = new THREE.Group();
  scene.add(root);
  const E = () => {
    const e = save.data.explore || (save.data.explore = {});
    e.spots = e.spots || [];
    e.cats = e.cats || {};
    e.events = e.events || { day: 0, done: [] };
    return e;
  };
  const persist = () => save.update({ explore: E() });
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const tmpQ = [];
  // free ground: not road, not water, nothing solid standing there
  const freeAt = (x, z, rad) => {
    if (city.inWater(x, z) || city.roadAt(x, z, rad)) return false;
    for (const s of city.solids.query(x - rad, z - rad, x + rad, z + rad, tmpQ)) if (s.enabled && s.max.y > 0.3 && x > s.min.x - rad && x < s.max.x + rad && z > s.min.z - rad && z < s.max.z + rad) return false;
    return true;
  };

  // ---- where the riverbank spots go: beside a road, with water just beyond the kerb ----
  const lmAt = (re) => { const z = city.zones.find((q) => re.test(q.name)); return z ? [(z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2] : null; };
  const homeXZ = [home.x, home.z];
  const RIVER_AT = {
    home: [homeXZ, 1100],
    xinzhuang: [lmAt(/慈祐宮/) || lmAt(/新莊體育館/) || homeXZ, 1100],
    scu: [lmAt(/東吳大學/) || [city.route.at(-1)[0], city.route.at(-1)[1]], 700],
    shilin: [[1690, -2560], 600, 25], // 百齡橋, 基隆河
    sanchong: [[290, -675], 400, 25], // 重新堤外道, just outside the levee by 重新橋: the water is a little further off
    tamsui: [[-1220, -6190], 500, 28], // 淡水老街, 中正路 by the river
    luzhou: [[-607, -2129], 300, 28], // 疏洪六路, along the 二重疏洪道 (the 淡水河 side has no street near the water)
    zhongshan: [[2600, -1990], 400, 28], // 大佳河濱, the 基隆河
  };
  const usedRiver = [];
  function riverbank(key) {
    const [[tx, tz], R, reach = 13] = RIVER_AT[key];
    let best = null;
    let bd = Infinity;
    const later = !['home', 'xinzhuang', 'scu', 'sanchong'].includes(key); // the later districts' streets only for their own places
    for (const r of city.roads) {
      if (r.elevated || r.bridge || (r.extra && !later)) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        if (Math.hypot(ax - tx, az - tz) > R + 300) continue;
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 10) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        for (let t = 4; t < L - 4; t += 10) {
          const x = ax + ux * t;
          const z = az + uz * t;
          const d = Math.hypot(x - tx, z - tz);
          if (d > R || d >= bd) continue;
          for (const side of [-1, 1]) {
            const nx = -uz * side;
            const nz = ux * side;
            const o = r.half + SIDEWALK;
            const px = x + nx * (o + 4);
            const pz = z + nz * (o + 4);
            if (![13, 18, 23, 28].some((dd) => dd <= reach && city.inWater(x + nx * (o + dd), z + nz * (o + dd)))) continue;
            if (city.inWater(px, pz) || !freeAt(px, pz, 3)) continue;
            if (usedRiver.some(([qx, qz]) => Math.hypot(qx - px, qz - pz) < 300)) continue;
            bd = d;
            best = { x: px, z: pz, nx, nz, ux, uz, kerb: [x + nx * (r.half + 1), z + nz * (r.half + 1)] };
          }
        }
      }
    }
    if (best) usedRiver.push([best.x, best.z]);
    return best;
  }

  // ---- build the secret places ----
  const box = (g, w, h, d, x, y, z, color, cast = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? toon(color) : color);
    m.position.set(x, y + h / 2, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  // a solid box in world space, from a lot's local frame
  const solid = (g, lx, lz, w, h, d, y0 = 0) => {
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
    const c = Math.abs(Math.cos(g.rotation.y));
    const s = Math.abs(Math.sin(g.rotation.y));
    const ex = (c * w + s * d) / 2;
    const ez = (s * w + c * d) / 2;
    city.addColliders([{ min: new THREE.Vector3(p.x - ex, y0, p.z - ez), max: new THREE.Vector3(p.x + ex, y0 + h, p.z + ez), enabled: true }]);
  };
  const spots = [];
  for (const def of SPOTS) {
    let at = null;
    if (def.lot) {
      const lot = city.lots.find((l) => l.purpose === def.lot);
      if (lot) at = { x: lot.x, z: lot.z, nx: lot.nx, nz: lot.nz, ux: lot.ux, uz: lot.uz, w: lot.w, d: lot.d, kerb: lot.kerb };
    } else at = riverbank(def.river);
    if (!at) continue;
    const g = new THREE.Group();
    g.position.set(at.x, 0, at.z);
    g.rotation.y = Math.atan2(-at.nx, -at.nz); // local +z faces the road
    root.add(g);
    g.updateMatrixWorld(true);
    const sp = { def, x: at.x, z: at.z, ux: at.ux, uz: at.uz, g, kerb: at.kerb, entry: null, found: () => E().spots.includes(def.id) };
    if (def.kind === 'garden') {
      // low hedges round three sides, an opening onto the lane; flower beds, a tree, a bench
      const hedge = toon('#5f8f4a');
      box(g, 14, 1.4, 0.8, 0, 0, -6.5, hedge);
      box(g, 0.8, 1.4, 13, -6.8, 0, 0, hedge);
      box(g, 0.8, 1.4, 13, 6.8, 0, 0, hedge);
      box(g, 4.5, 1.4, 0.8, -4.6, 0, 6.2, hedge);
      box(g, 4.5, 1.4, 0.8, 4.6, 0, 6.2, hedge);
      for (const [lx, lz, w, h, d] of [[0, -6.5, 14, 1.4, 0.8], [-6.8, 0, 0.8, 1.4, 13], [6.8, 0, 0.8, 1.4, 13], [-4.6, 6.2, 4.5, 1.4, 0.8], [4.6, 6.2, 4.5, 1.4, 0.8]]) solid(g, lx, lz, w, h, d);
      const grass = new THREE.Mesh(new THREE.PlaneGeometry(13, 12.5).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8fbf6a' }));
      grass.position.y = 0.04;
      grass.receiveShadow = true;
      g.add(grass);
      const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 7).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d8cdb8' }));
      path.position.set(0, 0.06, 3);
      g.add(path);
      const flowers = ['#f0a020', '#d9304a', '#f6cf2a', '#c27ab0', '#ffffff'];
      if (def.style === 'pond') {
        // a little pond on the left with a few fat carp
        const pond = new THREE.Mesh(new THREE.CircleGeometry(2.2, 18).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#6fa8c8' }));
        pond.position.set(-3.4, 0.08, 0.6);
        g.add(pond);
        const rim = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 18).rotateX(-Math.PI / 2), toon('#a9a49a'));
        rim.position.set(-3.4, 0.1, 0.6);
        g.add(rim);
        for (const [fx, fz, c] of [[-3.9, 0.2, '#f08a3a'], [-2.8, 1.2, '#ffffff'], [-3.2, -0.3, '#e85a3a']]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), toon(c)); f.scale.set(1, 0.4, 2); f.position.set(fx, 0.12, fz); g.add(f); }
      }
      if (def.style === 'shrine') {
        // a knee-high 土地公 shrine at the back, red with a little roof and incense
        box(g, 1.6, 1.4, 1.2, 1.6, 0, -5.4, '#c8463a');
        box(g, 2.0, 0.25, 1.6, 1.6, 1.4, -5.4, '#6f4a3a');
        box(g, 0.6, 0.6, 0.1, 1.6, 0.5, -4.78, '#f6d27a');
        box(g, 0.5, 0.35, 0.5, 1.6, 0, -4.3, '#8a7a6a');
        solid(g, 1.6, -5.2, 2, 1.6, 1.8);
      }
      for (let k = 0; k < 18; k++) {
        if (def.style === 'pond' && k % 2 === 0) continue;
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), toon(flowers[k % flowers.length]));
        const side = k % 2 ? 1 : -1;
        f.position.set(side * (3.2 + (k % 3) * 0.9), 0.4, -5 + Math.floor(k / 2) * 0.9);
        g.add(f);
      }
      const trunk = box(g, 0.6, 3, 0.6, 4.2, 0, -3.8, '#7a5a3e');
      void trunk;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), toon('#5f9a4a'));
      crown.position.set(4.2, 4.4, -3.8);
      crown.castShadow = true;
      g.add(crown);
      solid(g, 4.2, -3.8, 0.8, 3, 0.8);
      box(g, 3.6, 0.9, 1.2, -2, 0, -4.6, '#a0764a');
      box(g, 3.6, 1.0, 0.3, -2, 0.9, -5.2, '#a0764a');
      solid(g, -2, -4.6, 3.6, 0.9, 1.2);
      // a little lantern
      box(g, 0.5, 1.8, 0.5, -4.8, 0, 2.5, '#9a9a92');
      box(g, 0.8, 0.7, 0.8, -4.8, 1.8, 2.5, '#fff1c9');
      sp.entry = { x: at.x, z: at.z, r: 5 };
      sp.inside = (p) => Math.hypot(p.x - at.x, p.z - at.z) < 5 && p.y < 2;
      sp.lootAt = (() => { const q = new THREE.Vector3(2.2, 0, 0.5).applyMatrix4(g.matrixWorld); return { x: q.x, y: 0, z: q.z }; })();
      world.interactables.push({ name: `spotBench_${def.id}`, y: 0, r: 2.6, label: '坐長椅', enabled: () => sp.found(), ...(() => { const p = new THREE.Vector3(-2, 0, -3.6).applyMatrix4(g.matrixWorld); return { x: p.x, z: p.z }; })(), run: () => { const p = new THREE.Vector3(-2, 0, -4.6).applyMatrix4(g.matrixWorld); game.rest({ x: p.x, y: 0.95, z: p.z, action: 'sit', mood: 'smile', line: '坐一下。這裡好安靜。', hop: true, kind: 'rest', face: g.rotation.y }); } });
    } else if (def.kind === 'roof') {
      // an old two-storey with a flat tin roof; crates and an AC unit at the front corner are the steps
      const H = 7.2;
      box(g, 12, H, 10, 0, 0, -1.5, def.wall || '#d8cbb4');
      box(g, 12.4, 0.4, 10.4, 0, H, -1.5, '#9aa3ab');
      // the house's collider as 2×2 blocks: one box round a turned house is an axis-aligned square much
      // bigger than the house, and it swallowed the crate and the AC beside it (James 2026-12-05:
      // 「第二個箱子跳不上去」)
      for (let bx = -5; bx <= 5; bx += 2) for (let bz = -5.5; bz <= 2.5; bz += 2) solid(g, bx, bz, 2, H + 0.4, 2);
      for (const [x, y] of [[-3.5, 2.5], [3.5, 2.5], [-3.5, 5.3], [3.5, 5.3]]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ color: '#9fb8c4' }));
        win.position.set(x, y, 3.52);
        g.add(win);
      }
      const door = box(g, 1.8, 2.6, 0.2, 0, 0, 3.55, '#7a5a3e');
      const doorway = box(g, 1.7, 2.5, 0.05, 0, 0, 3.5, '#2b2622', false);
      doorway.visible = false;
      // steps up: a crate (2.4), the AC unit on its bracket (top 4.8), then the roof (7.6). On the
      // side with nothing tall next door (James 2026-12-05: some crates couldn't be climbed).
      // (The AC's solid used to run from 3.1 up to 7.9, above the roof, so it couldn't be stood on.)
      const sideFree = (sx) => {
        const q = new THREE.Vector3(8.3 * sx, 0, 1.7).applyMatrix4(g.matrixWorld);
        return !city.solids.query(q.x - 2.5, q.z - 2.5, q.x + 2.5, q.z + 2.5, []).some((o) => o.enabled && o.max.y > 2.5 && q.x > o.min.x - 2 && q.x < o.max.x + 2 && q.z > o.min.z - 2 && q.z < o.max.z + 2);
      };
      const sx = sideFree(1) || !sideFree(-1) ? 1 : -1;
      // (a little way off the wall and apart from each other, so their colliders never overlap however the lot is turned)
      box(g, 2.2, 2.4, 2.2, 8.2 * sx, 0, 3.4, '#b88a5a');
      solid(g, 8.2 * sx, 3.4, 2.2, 2.4, 2.2);
      box(g, 1.8, 0.15, 0.15, 7.1 * sx, 4.4, 0, '#6f6a64');
      box(g, 2.4, 0.3, 2.2, 8.4 * sx, 4.5, 0, '#6f6a64');
      box(g, 2.2, 1.7, 1.8, 8.4 * sx, 3.1, 0, '#e8eaea');
      solid(g, 8.4 * sx, 0, 2.4, 1.7, 2.2, 3.1);
      // on the roof: a water tank, potted plants, a washing line
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 14), toon('#e0e4e6'));
      tank.position.set(-3.6, H + 0.4 + 1.1, -4.4);
      tank.castShadow = true;
      g.add(tank);
      solid(g, -3.6, -4.4, 2.2, 2.2, 2.2, H + 0.4);
      for (const k of [0, 1, 2]) {
        box(g, 0.8, 0.7, 0.8, -1 + k * 1.3, H + 0.4, -5.6, '#b48c62');
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), toon(['#6f9a55', '#7fa35a', '#5f8f4a'][k]));
        p.position.set(-1 + k * 1.3, H + 1.5, -5.6);
        g.add(p);
      }
      for (const x of [2, 5]) box(g, 0.15, 2.4, 0.15, x, H + 0.4, -4.5, '#8a8f96');
      box(g, 3, 0.05, 0.05, 3.5, H + 2.7, -4.5, '#cfd2d4', false);
      for (const [x, c] of [[2.8, '#e3a7b7'], [3.6, '#7d93b4'], [4.3, '#f2efe6']]) box(g, 0.6, 0.8, 0.05, x, H + 1.9, -4.5, c, false);
      const roofY = H + 0.4;
      const c = new THREE.Vector3(0, 0, -1.5).applyMatrix4(g.matrixWorld);
      sp.entry = (() => { const p = new THREE.Vector3(8.2 * sx, 0, 5.8).applyMatrix4(g.matrixWorld); return { x: p.x, z: p.z, r: 3 }; })();
      // the front door opens too: up the stairwell to the roof (James 2026-12-05: 「門也打不開」)
      {
        const dp = new THREE.Vector3(0, 0, 4.6).applyMatrix4(g.matrixWorld);
        world.interactables.push({
          name: `spotDoor_${def.id}`, x: dp.x, z: dp.z, y: 0, r: 2.4, label: '開門・走樓梯上屋頂', enabled: () => true,
          run: () => {
            door.visible = false;
            doorway.visible = true;
            sfx?.door?.();
            const top = new THREE.Vector3(-1, roofY + 0.05, 0.5).applyMatrix4(g.matrixWorld);
            setTimeout(() => {
              player.teleport(top, g.rotation.y);
              thoughts.say('推開老舊的鐵門，沿著樓梯一路爬到頂樓。');
            }, 450);
            setTimeout(() => { door.visible = true; doorway.visible = false; }, 3000);
          },
        });
      }
      sp.inside = (p) => p.y > roofY - 0.5 && Math.hypot(p.x - c.x, p.z - c.z) < 8;
      sp.lootAt = (() => { const q = new THREE.Vector3(2, 0, -1).applyMatrix4(g.matrixWorld); return { x: q.x, y: roofY, z: q.z }; })();
      // a hint at the bottom: it looks climbable
      sp.hintAt = sp.entry;
    } else {
      // the riverbank: a small timber deck with a rail on the water side, and tall grass
      box(g, 8, 0.4, 6, 0, 0, -1, '#a0764a');
      for (let k = -3; k <= 3; k++) box(g, 0.2, 1.4, 0.2, k * 1.3, 0.4, -3.9, '#7a5a3e');
      box(g, 8, 0.15, 0.2, 0, 1.6, -3.9, '#7a5a3e');
      solid(g, 0, -3.9, 8, 1.8, 0.3);
      box(g, 3, 0.8, 1, 1.5, 0.4, -2.5, '#8a6a4a');
      const reed = toon('#b8b070');
      for (let k = 0; k < 14; k++) {
        const r = new THREE.Mesh(new THREE.ConeGeometry(0.25, 2.6 + (k % 3) * 0.5, 4), reed);
        r.position.set(-5.2 + (k % 2) * 10.4 + ((k * 0.37) % 1) * 0.6 - 0.3, 1.3, -3.5 + Math.floor(k / 2) * 0.9);
        g.add(r);
      }
      sp.entry = { x: at.x, z: at.z, r: 4.5 };
      sp.inside = (p) => Math.hypot(p.x - at.x, p.z - at.z) < 4.5;
      sp.lootAt = (() => { const q = new THREE.Vector3(-2, 0, -0.5).applyMatrix4(g.matrixWorld); return { x: q.x, y: 0.4, z: q.z }; })();
      world.interactables.push({ name: `spotSit_${def.id}`, y: 0.4, r: 2.6, label: '坐著看河', enabled: () => sp.found(), ...(() => { const p = new THREE.Vector3(1.5, 0, -1.6).applyMatrix4(g.matrixWorld); return { x: p.x, z: p.z }; })(), run: () => { const p = new THREE.Vector3(1.5, 0, -2.5).applyMatrix4(g.matrixWorld); game.rest({ x: p.x, y: 1.2, z: p.z, action: 'sit', mood: 'smile', line: '看河水慢慢流。', hop: true, kind: 'rest', face: g.rotation.y + Math.PI }); } });
    }
    spots.push(sp);
  }
  const spotById = (id) => spots.find((s) => s.def.id === id);

  // a later district's places, cats and dogs stay out of reach until it opens (civic.js sets gate.open)
  const gate = { open: () => true };
  const feedsNeeded = () => FEEDS_TO_FRIEND;
  const openFor = (def) => !def.district || gate.open(def.district);
  function discover(sp) {
    const e = E();
    if (e.spots.includes(sp.def.id)) return;
    if (!openFor(sp.def)) return;
    e.spots.push(sp.def.id);
    persist();
    save.addFish(sp.def.fish);
    if (sp.def.seed) save.addItem(seedName(sp.def.seed), 2);
    player.setMood('smile', 3);
    needs?.bump('fun', 15);
    thoughts.say(`發現祕密景點「${sp.def.name}」！${sp.def.line}`);
    if (SPOT_MILESTONES.includes(e.spots.length)) setTimeout(() => { sfx?.chime?.(); thoughts.say(`找到 ${e.spots.length} 個祕密景點了！圖鑑有成就可以領。`); }, 5200);
    rollLoot(true);
    hooks.onFind?.(sp.def);
  }

  // ---- 寶物: each game day, about half the places already found have something lying there ----
  // save: explore.loot = [rare keys found], explore.drops = { day, at: { spotId: { k, n } | taken } }
  const lootRoot = new THREE.Group();
  root.add(lootRoot);
  const lootMesh = {};
  const giftModel = (rare) => {
    const g = new THREE.Group();
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), toon(rare ? '#f3a6b8' : '#e9d3a0'));
    bx.position.y = 0.3;
    bx.castShadow = true;
    g.add(bx);
    const rib = toon(rare ? '#e6b422' : '#d8505a');
    for (const r of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.58, 0.12), rib); b.position.y = 0.3; b.rotation.y = r; g.add(b); }
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 12), rib);
    bow.position.y = 0.66;
    g.add(bow);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: rare ? '#ffd6e6' : '#fff4c0', transparent: true, opacity: 0.25, depthWrite: false }));
    glow.position.y = 0.4;
    g.add(glow);
    g.userData.glow = glow;
    return g;
  };
  function rollLoot(fresh = false) {
    const e = E();
    e.loot = e.loot || [];
    if (!e.drops || e.drops.day !== clock.day) e.drops = { day: clock.day, at: {} };
    for (const sp of spots) {
      if (!sp.found() || !sp.lootAt || sp.def.id in e.drops.at) continue;
      // a place found just now always has something waiting (a welcome); others half the time
      const isNew = fresh && e.spots[e.spots.length - 1] === sp.def.id;
      if (!isNew && Math.random() > LOOT_DAILY) { e.drops.at[sp.def.id] = null; continue; }
      const left = SPOT_LOOT.filter((l) => !e.loot.includes(l.key) && !Object.values(e.drops.at).some((d) => d?.k === l.key));
      if (left.length && Math.random() < LOOT_RARE) e.drops.at[sp.def.id] = { k: left[Math.floor(Math.random() * left.length)].key };
      else if (Math.random() < 0.6) e.drops.at[sp.def.id] = { k: 'fish', n: 10 + Math.floor(Math.random() * 11) };
      else e.drops.at[sp.def.id] = { k: '罐罐', n: 1 + Math.floor(Math.random() * 2) };
    }
    persist();
    syncLoot();
  }
  function syncLoot() {
    const at = E().drops?.at || {};
    for (const sp of spots) {
      const d = at[sp.def.id];
      const want = !!d && !d.taken;
      let m = lootMesh[sp.def.id];
      if (want && !m) {
        m = lootMesh[sp.def.id] = giftModel(d.k !== 'fish' && d.k !== '罐罐');
        m.position.set(sp.lootAt.x, sp.lootAt.y, sp.lootAt.z);
        lootRoot.add(m);
      }
      if (m) m.visible = want;
    }
  }
  function takeLoot(sp) {
    const e = E();
    const d = e.drops?.at?.[sp.def.id];
    if (!d || d.taken) return;
    d.taken = true;
    const rare = SPOT_LOOT.find((l) => l.key === d.k);
    if (rare) {
      e.loot.push(rare.key);
      give?.(rare.kind === 'furniture' ? { kind: 'furniture', key: rare.key, n: 1 } : { kind: 'clothes', key: rare.key });
      sfx?.chime?.();
      player.setMood('smile', 4);
      needs?.bump('fun', 15);
      thoughts.say(`閃閃發亮的盒子裡是……「${rare.name}」！${rare.kind === 'furniture' ? '放進儲藏室了，可以拿回家布置。' : '收進衣櫥了，快去換上！'}（限定款）`);
    } else if (d.k === 'fish') {
      save.addFish(d.n);
      sfx?.coin?.(2);
      thoughts.say(`盒子裡有 ${d.n} 條小魚乾！大概是街貓藏的私房錢。`);
    } else {
      save.addItem(d.k, d.n);
      sfx?.pickup?.();
      thoughts.say(`盒子裡有 ${d.n} 個${d.k}！今天的點心有著落了。`);
    }
    persist();
    syncLoot();
    hooks.onLoot?.(d);
  }
  for (const sp of spots) {
    if (!sp.lootAt) continue;
    world.interactables.push({
      name: `spotLoot_${sp.def.id}`, x: sp.lootAt.x, z: sp.lootAt.z, y: sp.lootAt.y, r: 2.2,
      get label() { const d = E().drops?.at?.[sp.def.id]; return d && SPOT_LOOT.some((l) => l.key === d.k) ? '打開閃閃發亮的盒子' : '打開小盒子'; },
      enabled: () => { const e = E(); const d = e.drops?.day === clock.day && e.drops.at[sp.def.id]; return !!d && !d.taken && sp.found(); },
      run: () => takeLoot(sp),
    });
  }

  // ---- street cats ----
  // its patch: on the pavement by the secret place it hangs round, a little way along the street
  const homeOf = (def) => {
    // 街貓街犬爆量 (James 2026-12-06「為啥有玩家的野貓野犬爆量了在路上閒晃?」): 中和/新店/中正/大安's
    // named places (gardenZhonghe…) have no lot on the map, so their 80 animals all fell back to
    // spots[0], the 本里 garden, and crowded the streets round home once those districts opened (a
    // 永和 player, or the shared world where the other player's districts are open). Now an animal whose
    // place is missing lives by another place of its own district, spread one per place; with none, it
    // isn't put anywhere (never in another district).
    let sp = spotById(def.near);
    if (!sp) {
      const own = def.spots.map(spotById).filter(Boolean);
      const i = Number(/_(\d+)$/.exec(def.id)?.[1] || 0);
      sp = own.length ? own[i % own.length] : null;
    }
    if (!sp) return null;
    const [kx, kz] = sp.kerb || [sp.x, sp.z];
    const ux = sp.ux ?? 1;
    const uz = sp.uz ?? 0;
    for (const o of [def.off, def.off * 0.6, def.off * 1.4, -def.off, 0]) {
      const x = kx + ux * o;
      const z = kz + uz * o;
      if (!city.inWater(x, z) && freeAt(x, z, 0.8)) return [x, z];
    }
    return [kx, kz];
  };
  const cats = [];
  for (const def of [...STRAYS, ...STRAY_DOGS]) {
    const at = homeOf(def);
    if (!at) continue;
    const c = {
      def, m: null, hx: at[0], hz: at[1], x: at[0], z: at[1], heading: 0, speed: 0,
      state: 'idle', t: Math.random() * 4, tx: at[0], tz: at[1], path: null, pi: 0, lead: null, waitT: 0,
      sp: { x: at[0], z: at[1] },
    };
    cats.push(c);
  }
  // done for today (fed, or a friend already spent time with): it wanders off and leaves room for the
  // others (James 2026-12-05: 「如果街貓街犬已被滿足需求 會離開小咪旁邊」)
  const satisfied = (c) => { const s = catSave(c); return s.friend ? s.bondDay === clock.day : s.day === clock.day; };
  const catSave = (c) => { const e = E(); return e.cats[c.def.id] || (e.cats[c.def.id] = { fed: 0, day: 0, friend: false }); };
  const foodInBag = () => CAT_FOOD.find((n) => (save.data.bag?.[n] || 0) > 0);
  const undiscovered = (c) => c.def.spots.map(spotById).filter((s) => s && !s.found() && openFor(s.def)).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z));
  for (const c of cats) {
    world.interactables.push({
      name: `stray_${c.def.id}`, y: 0,
      get r() { return satisfied(c) ? 1.3 : 2.8; }, // the ones done for today don't crowd the button
      get x() { return c.x; },
      get z() { return c.z; },
      enabled: () => !['lead', 'fetch', 'pounce', 'sitwith', 'napwith'].includes(c.state) && !!c.m?.group.visible,
      get label() {
        const s = catSave(c);
        if (s.friend) return `陪${c.def.name}（${napTime() ? '午睡・' : ''}摸摸・玩・散步${undiscovered(c).length ? '・帶路' : ''}）`;
        if (napTime()) return `${c.def.name}（一起午睡・${s.day === clock.day ? '摸摸' : '餵食'}）`;
        if (s.day === clock.day) return `摸摸${c.def.name}`;
        const f = foodInBag();
        return f ? `餵${c.def.name}${f}` : `跟${c.def.name}打招呼`;
      },
      run: () => interactCat(c),
    });
  }
  // what each kind says
  const SAY = {
    cat: { purr: '呼嚕呼嚕……', meh: '喵。', ask: '喵？', love: '喵嗚～（蹭蹭）', lead: '喵！（跟我來）', wait: '喵～（快點）', here: '喵！（就是這裡）', befriend: '吃完蹭了蹭我', bag: '一直盯著我的背包' },
    dog: { purr: '（尾巴搖到看不見）', meh: '汪。', ask: '汪？', love: '汪汪！（撲上來舔臉）', lead: '汪！（跟我來）', wait: '汪汪！（快點）', here: '汪！（就是這裡）', befriend: '吃完繞著我轉圈圈，還翻肚子', bag: '一直聞我的背包' },
  };
  const said = (c) => SAY[c.def.dog ? 'dog' : 'cat'];
  function interactCat(c) {
    const s = catSave(c);
    const n = c.def.name;
    const w = said(c);
    hideToys(c);
    c.state = 'idle';
    c.t = 3;
    face(c, player.pos.x, player.pos.z);
    if (s.friend) {
      // 好感 (James 2026-12-05): a visit on another day after becoming friends makes the bond deeper;
      // at BOND_TO_VISIT the friend may turn up at home with recyclables (doorstep below)
      if (s.bondDay !== clock.day) {
        s.bondDay = clock.day;
        s.bond = (s.bond || 0) + 1;
        persist();
        if (s.bond === BOND_TO_VISIT) setTimeout(() => thoughts.say(`${n}好像把我當家人了。說不定哪天會來家裡找我。`), 2600);
      }
      bubbles.show(c.sp, w.purr, bh(c), 2);
      if (c.def.dog) sfx?.woof?.(1); else sfx?.meow?.(1.1);
      openPet(c);
      return;
    }
    // 一起午睡 with any street animal, friend or not (James 2026-12-06「有些街貓犬沒有跳出選項」: only
    // friends had the menu, so 12:00–15:00 a cat not yet befriended offered no nap). Not a friend yet:
    // a short menu, the usual feed / hello and the nap.
    if (napTime() && !c.napAsk) {
      const f0 = foodInBag();
      const first = s.day === clock.day ? ['pat', `🤚 摸摸${n}`, '今天吃過了'] : f0 ? ['feed', `🍖 餵${f0}`, `變成朋友 ${s.fed || 0}/${feedsNeeded()}`] : ['pat', '👋 打招呼', '背包沒有吃的'];
      c.state = 'sitwith';
      c.t = 30;
      c.purrT = 6;
      pel.innerHTML = `<div class="who">${n}</div><div class="sub">還不是朋友，不過牠好像也想睡午覺了</div>
        <div class="grid"><button class="chip" data-a="nap">💤 一起午睡<small>牠想睡在${napSpotOf(c.def, c.def.dog ? STRAY_DOGS : STRAYS).name}</small></button><button class="chip" data-a="${first[0]}">${first[1]}<small>${first[2]}</small></button></div>
        <button class="chip" data-a="x">先這樣</button>`;
      pel.querySelectorAll('button').forEach((bt) => {
        bt.onclick = () => {
          const a = bt.dataset.a;
          closePet();
          c.state = 'idle';
          c.t = 2;
          if (a === 'nap') askNap(c);
          else if (a !== 'x') { c.napAsk = true; try { interactCat(c); } finally { c.napAsk = false; } }
        };
      });
      petOf = c;
      pel.classList.add('show');
      return;
    }
    if (s.day === clock.day) {
      bubbles.show(c.sp, w.meh, bh(c), 1.6);
      thoughts.say(`${n}今天吃過了，明天再來。`);
      return;
    }
    const f = foodInBag();
    if (!f) {
      bubbles.show(c.sp, w.ask, bh(c), 1.6);
      thoughts.say(`${n}${w.bag}……身上沒有乾乾、罐罐或肉泥，下次帶來。`);
      return;
    }
    save.addItem(f, -1);
    if ((save.data.bag[f] || 0) <= 0) delete save.data.bag[f];
    s.fed += 1;
    s.day = clock.day;
    c.state = 'eat';
    c.t = 4;
    player.setMood('smile', 2);
    needs?.bump('fun', 6);
    if (s.fed >= feedsNeeded()) {
      s.friend = true;
      bubbles.show(c.sp, w.love, bh(c), 2.5);
      thoughts.say(`${n}${w.befriend}。我們是朋友了！牠好像想帶我去哪裡。`);
      hooks.onFriend?.(c.def);
    } else {
      bubbles.show(c.sp, '（大口吃）', bh(c), 2);
      thoughts.say(`${c.def.dog ? `分了一點${f}給${n}` : `${n}吃了${f}`}。${s.fed === 1 ? '還是有點怕我。' : '靠近一點了。'}（${s.fed}/${feedsNeeded()}）`);
    }
    persist();
  }
  function face(c, x, z) { c.heading = Math.atan2(x - c.x, z - c.z); }
  function startLead(c, sp) {
    const to = sp.entry;
    const path = gridPlan(city, c.x, c.z, to.x, to.z, 260000, 60);
    c.path = path && path.length > 1 ? path : [{ x: c.x, z: c.z }, { x: to.x, z: to.z }];
    c.pi = 1;
    c.lead = sp;
    c.state = 'lead';
    c.waitT = 0;
    bubbles.show(c.sp, said(c).lead, bh(c), 2.5);
    thoughts.say(`${c.def.name}往前走了幾步，回頭看我。我就跟著牠走吧！（推搖桿可以自己走）`);
    lf.c = c;
    lf.crumbs = [{ x: c.x, z: c.z }];
  }
  // 自動跟隨 (James 2026-12-05: 「貓咪帶玩家去秘密基地…要有自動跟隨功能」): while a friend leads
  // the way, 小咪 walks its exact track by herself (main.js pushes the stick), a few steps behind;
  // touching the stick hands it back
  const lf = { c: null, crumbs: [] };
  const leadFollow = {
    get active() { return !!lf.c; },
    get name() { return lf.c?.def.name || ''; },
    stop() { lf.c = null; lf.crumbs = []; lf.stuckT = 0; lf.best = Infinity; lf.skipped = false; },
    steer(dt, pos) {
      const c = lf.c;
      if (!c || c.state !== 'lead') { leadFollow.stop(); return null; }
      while (lf.crumbs.length > 1 && Math.hypot(lf.crumbs[0].x - pos.x, lf.crumbs[0].z - pos.z) < 1.6) lf.crumbs.shift();
      const dC = Math.hypot(c.x - pos.x, c.z - pos.z);
      if (dC < 3.2) { lf.stuckT = 0; return { x: 0, y: 0, run: false }; }
      // blocked (a parked car, a scooter, someone in the way) — James 2026-12-05 「被汽車擋住就會卡死」:
      // not moving while pushing → first edge sideways round it, then skip ahead along the track,
      // and if still stuck squeeze past to just behind the friend
      // (stuck = falling behind and not getting any closer; normally 小咪 keeps ~6 behind)
      if (dC < 9 || dC < (lf.best ?? Infinity) - 0.4) { lf.best = dC; lf.stuckT = 0; } else lf.stuckT = (lf.stuckT || 0) + dt;
      if (lf.stuckT > 4) {
        lf.stuckT = 0;
        const back = c.heading + Math.PI;
        player.teleport(new THREE.Vector3(c.x + Math.sin(back) * 3, pos.y, c.z + Math.cos(back) * 3), c.heading);
        lf.crumbs = [{ x: c.x, z: c.z }];
        lf.best = Infinity;
        thoughts.say('前面被擋住了……從旁邊的縫鑽過去！');
        return { x: 0, y: 0, run: false };
      }
      if (lf.stuckT > 2 && lf.crumbs.length > 2 && !lf.skipped) { lf.crumbs.splice(0, Math.min(3, lf.crumbs.length - 1)); lf.skipped = true; }
      if (lf.stuckT === 0) lf.skipped = false;
      const q = lf.crumbs[0] || c;
      let dx = q.x - pos.x;
      let dz = q.z - pos.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
      if (lf.stuckT > 0.8) { const sd = Math.floor(lf.stuckT / 0.9) % 2 ? 1 : -1; const nx = dx + -dz * sd * 1.4; const nz = dz + dx * sd * 1.4; const L = Math.hypot(nx, nz); dx = nx / L; dz = nz / L; }
      return { x: dx, y: -dz, run: dC > 9 };
    },
  };

  // ---- time with a friend (James 2026-12-05: 「增加跟街貓街犬的互動」) ----
  // brush, play (a feather wand for a cat, a ball to fetch for a dog), a treat, sit together,
  // a walk round the streets, or let it lead to a secret place. The first of each per animal per day
  // counts for more; after that it's still nice, just smaller.
  const bh = (c) => (c.def.dog ? 2.7 : 1.9);
  const pcss = document.createElement('style');
  pcss.textContent = `
  .petmenu { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(10px + env(safe-area-inset-bottom)); width: min(360px, calc(94vw / var(--vz, 1))); background: #fffdf8; border-radius: 18px; padding: 10px 12px 12px; z-index: 40; display: none; text-align: center; box-shadow: 0 10px 30px rgba(43,45,51,0.22); font-size: 14px; }
  .petmenu.show { display: block; }
  .petmenu .who { font-weight: 700; font-size: 16px; }
  .petmenu .sub { font-size: 12px; opacity: 0.7; margin: 2px 0 8px; }
  .petmenu .sub b { color: #e0607e; font-weight: 400; letter-spacing: 1px; }
  .petmenu .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
  .petmenu .grid .chip { font-size: 14px; min-height: 44px; padding: 6px 8px; white-space: normal; line-height: 1.3; }
  .petmenu .grid .chip small { display: block; font-size: 11px; opacity: 0.6; }
  .petmenu .chip:disabled { opacity: 0.45; }
  `;
  document.head.appendChild(pcss);
  const pel = document.createElement('div');
  pel.className = 'petmenu';
  document.body.appendChild(pel);
  let petOf = null;
  function closePet() { petOf = null; pel.classList.remove('show'); }
  function openPet(c) {
    const s = catSave(c);
    const dog = !!c.def.dog;
    const f = foodInBag();
    const done = (k) => s[k] === clock.day;
    const b = s.bond || 0;
    const hearts = b > 5 ? `♥ ×${b}` : '♥'.repeat(b) + '♡'.repeat(5 - b);
    const opts = [
      ['brush', '🪮 梳梳毛', done('brushDay') ? '今天梳過了' : '牠最喜歡'],
      ['play', dog ? '🎾 丟球' : '🪶 逗貓棒', done('playDay') ? '再玩一次' : dog ? '牠會撿回來' : '看牠撲'],
      ['sit', '🪑 一起坐一下', '在牠旁邊休息'],
      ['walk', c.walk ? '🏠 散步到這裡' : '🐾 一起散步', c.walk ? `走了 ${Math.round(c.walkD || 0)} 公尺` : '牠會跟著我走'],
      ['treat', '🍖 給點心', f || '背包沒有'],
    ];
    if (undiscovered(c).length) opts.push(['lead', '🗺️ 帶我去', '牠知道祕密的地方']);
    // 午睡 (James 2026-12-06): 12:00–15:00, first in the list
    if (napTime()) opts.unshift(['nap', '💤 一起午睡', `牠想睡在${napSpotOf(c.def, dog ? STRAY_DOGS : STRAYS).name}`]);
    pel.innerHTML = `<div class="who">${c.def.name}</div><div class="sub">好感 <b>${hearts}</b></div>
      <div class="grid">${opts.map(([k, l, sub]) => `<button class="chip" data-a="${k}"${k === 'treat' && !f ? ' disabled' : ''}>${l}<small>${sub}</small></button>`).join('')}</div>
      <button class="chip" data-a="x">先這樣</button>`;
    pel.querySelectorAll('button').forEach((bt) => { bt.onclick = () => { const a = bt.dataset.a; closePet(); if (a !== 'x') petDo(c, a); }; });
    petOf = c;
    pel.classList.add('show');
  }
  const BRUSH = {
    cat: ['{n}舒服到眼睛瞇成一條線，梳下一大團毛。', '{n}翻過來露出肚子……這是陷阱嗎？', '梳完之後{n}的毛亮亮的，一直舔我的手。'],
    dog: ['{n}躺平讓我梳，後腳一直踢。', '梳下來的毛都可以再做一隻{n}了。', '{n}梳完甩甩身體，好像很滿意。'],
  };
  // the toys: one feather wand and one ball, shared, shown only while playing
  const wand = new THREE.Group();
  {
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 4), toon('#8a7a6a'));
    string.position.y = 0.6;
    wand.add(string);
    const fm = toon('#ee8aa8');
    for (let i = 0; i < 3; i++) {
      const fe = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), i === 1 ? toon('#f6c84c') : fm);
      fe.position.y = -0.15;
      fe.rotation.set(Math.PI + (i - 1) * 0.4, 0, (i - 1) * 0.3);
      wand.add(fe);
    }
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), toon('#e0b23a'));
    wand.add(bell);
    wand.scale.setScalar(2);
    wand.visible = false;
    root.add(wand);
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 9), toon('#cfe04a'));
  ball.castShadow = true;
  ball.visible = false;
  root.add(ball);
  function hideToys(c) {
    if (c.state === 'pounce') wand.visible = false;
    if (c.state === 'fetch') ball.visible = false;
  }
  // a straight run on free pavement: no road, no water, nothing in the way
  const clearLine = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(L / 2));
    for (let i = 1; i <= n; i++) if (!freeAt(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, 0.6)) return false;
    return true;
  };
  function petDo(c, a) {
    const s = catSave(c);
    const n = c.def.name;
    const dog = !!c.def.dog;
    const first = (k) => { if (s[k] === clock.day) return false; s[k] = clock.day; persist(); return true; };
    face(c, player.pos.x, player.pos.z);
    if (a === 'lead') { const todo = undiscovered(c); if (todo.length) startLead(c, todo[0]); return; }
    if (a === 'nap') { askNap(c); return; }
    if (a === 'brush') {
      const f1 = first('brushDay');
      c.state = 'brush';
      c.t = 4.5;
      bubbles.show(c.sp, dog ? '（瞇眼，後腳一直踢）' : '呼嚕呼嚕……（翻肚）', bh(c), 3);
      if (dog) sfx?.woof?.(1); else sfx?.purr?.(4);
      player.setMood('smile', 4);
      needs?.bump('fun', f1 ? 8 : 2);
      thoughts.say(pick(Math.random, BRUSH[dog ? 'dog' : 'cat']).replaceAll('{n}', n));
      return;
    }
    if (a === 'play') {
      const f1 = first('playDay');
      needs?.bump('energy', -2);
      if (!dog) {
        // the wand dangles between us; the cat wiggles and pounces
        const p = player.pos;
        const d = Math.hypot(p.x - c.x, p.z - c.z) || 1;
        const k = Math.min(1.6, d * 0.6);
        c.toyAt = [c.x + ((p.x - c.x) / d) * k, c.z + ((p.z - c.z) / d) * k];
        c.toyPx = (p.z - c.z) / d;
        c.toyPz = -(p.x - c.x) / d;
        c.state = 'pounce';
        c.t = 6;
        c.first = f1;
        wand.visible = true;
        sfx?.meow?.(1.25);
        bubbles.show(c.sp, '喵！（屁股扭扭）', bh(c), 2);
        thoughts.say(`我揮著逗貓棒，${n}屁股扭扭……撲！`);
        return;
      }
      startFetch(c, f1);
      return;
    }
    if (a === 'treat') {
      const f = foodInBag();
      if (!f) return;
      save.addItem(f, -1);
      if ((save.data.bag[f] || 0) <= 0) delete save.data.bag[f];
      const f1 = first('treatDay');
      c.state = 'eat';
      c.t = 4;
      sfx?.eat?.();
      player.setMood('smile', 3);
      needs?.bump('fun', f1 ? 6 : 2);
      bubbles.show(c.sp, '（大口吃）', bh(c), 2);
      thoughts.say(`${n}吃了${f}，吃完舔舔嘴巴，${dog ? '尾巴搖個不停。' : '蹭了蹭我的腳。'}`);
      return;
    }
    if (a === 'sit') {
      // sit on the pavement right beside it, both looking the same way
      const h = c.heading;
      let at = null;
      for (const side of [1, -1]) {
        const x = c.x + Math.cos(h) * 1.3 * side;
        const z = c.z - Math.sin(h) * 1.3 * side;
        if (freeAt(x, z, 0.5)) { at = [x, z]; break; }
      }
      at = at || [player.pos.x, player.pos.z];
      const f1 = first('sitDay');
      player.rest({ x: at[0], y: player.pos.y, z: at[1], action: 'sit', mood: 'smile', face: h, kind: 'rest', line: `在${n}旁邊坐下。${dog ? '牠把下巴靠在我腳上。' : '牠靠過來，尾巴繞著我。'}` });
      c.state = 'sitwith';
      c.t = 1.5;
      c.purrT = 6;
      if (!dog) sfx?.purr?.(3);
      needs?.bump('fun', f1 ? 6 : 2);
      return;
    }
    if (a === 'walk') {
      if (c.walk) { endWalk(c, 'asked'); return; }
      for (const o of cats) if (o.walk) endWalk(o, 'swap');
      c.walk = true;
      c.walkD = 0;
      c.state = 'follow';
      first('walkDay');
      s.walks = (s.walks || 0) + 1;
      persist();
      bubbles.show(c.sp, dog ? '汪汪！（尾巴狂搖）' : '喵～', bh(c), 2);
      if (dog) sfx?.woof?.(2);
      thoughts.say(`${n}跟在我後面。去哪裡走走好呢？（走太遠牠會自己回家）`);
    }
  }
  function endWalk(c, why) {
    if (!c.walk) return;
    c.walk = false;
    c.walkFar = false;
    c.riding = false;
    const m = Math.round(c.walkD || 0);
    if (m >= 30) { needs?.bump('fun', Math.min(15, Math.round(m / 25))); player.setMood('smile', 2); }
    if (why === 'asked') thoughts.say(`跟${c.def.name}說再見，牠慢慢走回去了。今天一起走了大約 ${m} 公尺。`);
    else if (why === 'far') thoughts.say(`${c.def.name}走到這裡就不肯再走了，回頭往家的方向跑。（一起走了大約 ${m} 公尺）`);
    else if (why === 'home') thoughts.say(`${c.def.name}在門口看我進去，然後自己回去了。（一起走了大約 ${m} 公尺）`);
    if (c.state === 'follow') c.state = 'home';
  }
  function startFetch(c, f1) {
    const p = player.pos;
    const base = Math.atan2(c.x - p.x, c.z - p.z);
    let to = null;
    for (let k = 0; k < 16 && !to; k++) {
      const a = base + (Math.random() - 0.5) * (k < 8 ? 1.3 : 4);
      const L = k < 12 ? 9 + Math.random() * 7 : 4 + Math.random() * 3;
      const x = c.x + Math.sin(a) * L;
      const z = c.z + Math.cos(a) * L;
      if (clearLine(c.x, c.z, x, z)) to = [x, z];
    }
    if (!to) {
      // too tight for a throw (or the street is right there): a tug of war instead
      c.state = 'brush';
      c.t = 3;
      needs?.bump('fun', f1 ? 8 : 2);
      bubbles.show(c.sp, '（咬住球不放）', bh(c), 2);
      thoughts.say(`這裡太窄了，球丟出去會滾到馬路上。改成跟${c.def.name}拔河。`);
      return;
    }
    c.state = 'fetch';
    c.fetch = { ph: 'fly', k: 0, fx: p.x, fz: p.z, tx: to[0], tz: to[1], first: f1 };
    ball.position.set(p.x, 1, p.z);
    ball.visible = true;
    sfx?.woof?.(2);
    bubbles.show(c.sp, '汪！', bh(c), 1.4);
    thoughts.say(`球丟出去囉！${c.def.name}衝了出去。`);
  }

  // ---- 一起午睡 (James 2026-12-06: 中午到下午太長，選了「街貓午睡＋陪睡快轉」) ----
  // 12:00–15:00 a friend can be asked to nap together. It curls up on its favourite spot (nap.js), 小咪
  // lies down beside it and time runs 40× (like the night) to the hour picked: an hour, two, or
  // 18:00 when the evening side jobs open. Getting up early (moving) ends it there. The first nap
  // with each spot fills a page of the 圖鑑 (午睡地點); on waking a dream, and now and then a
  // small thank-you left by the friend.
  const NAP_FROM = 12 * 60;
  const NAP_TO = 15 * 60;
  const napTime = () => clock.dayMin >= NAP_FROM && clock.dayMin < NAP_TO && !nap;
  let nap = null; // { c, spot, prop, from, to }
  const hhmm = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  const napBar = document.createElement('div');
  napBar.className = 'napbar';
  const ncss = document.createElement('style');
  ncss.textContent = `
  .napbar { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(96px + env(safe-area-inset-bottom)); background: rgba(255,253,248,0.95); border-radius: 16px; padding: 8px 10px 8px 14px; z-index: 39; display: none; align-items: center; gap: 10px; box-shadow: 0 6px 20px rgba(43,45,51,0.18); font-size: 14px; }
  .napbar.show { display: flex; }
  .napbar b { font-size: 15px; }
  .napbar small { display: block; opacity: 0.65; font-size: 12px; }
  .napbar .chip { min-height: 36px; padding: 4px 12px; }
  `;
  document.head.appendChild(ncss);
  document.body.appendChild(napBar);
  function askNap(c) {
    const now = clock.total;
    const day0 = now - clock.dayMin;
    const spot = napSpotOf(c.def, c.def.dog ? STRAY_DOGS : STRAYS);
    const opts = [['1', '睡 1 小時', `到 ${hhmm(now + 60)}`, now + 60], ['2', '睡 2 小時', `到 ${hhmm(now + 120)}`, now + 120]];
    // it waits while she decides (else a friend already seen today wanders off and the menu closes)
    c.state = 'sitwith';
    c.t = 30;
    c.purrT = 6;
    if (day0 + 18 * 60 - now > 150) opts.push(['18', '睡到 18:00', '晚上的兼差開始了', day0 + 18 * 60]);
    pel.innerHTML = `<div class="who">💤 和${c.def.name}一起午睡</div><div class="sub">牠想睡在${spot.name}。睡多久？（中途想起來，動一下就醒了）</div>
      <div class="grid">${opts.map(([k, l, sub]) => `<button class="chip" data-k="${k}">${l}<small>${sub}</small></button>`).join('')}</div>
      <button class="chip" data-k="x">先不要</button>`;
    pel.querySelectorAll('button').forEach((bt) => {
      bt.onclick = () => {
        const o = opts.find((q) => q[0] === bt.dataset.k);
        closePet();
        if (o) startNap(c, o[3]);
        else { c.state = 'idle'; c.t = 2; }
      };
    });
    petOf = c;
    pel.classList.add('show');
  }
  function startNap(c, to) {
    if (nap) return;
    const spot = napSpotOf(c.def, c.def.dog ? STRAY_DOGS : STRAYS);
    if (c.walk) endWalk(c, 'asked');
    const pr = napProp(spot.id);
    pr.group.position.set(c.x, 0, c.z);
    pr.group.rotation.y = c.heading;
    root.add(pr.group);
    // 小咪 lies on the ground beside it (beside the prop's edge, wherever there is room)
    const h = c.heading;
    let at = null;
    for (const side of [1, -1]) for (const d of [1.8, 2.4]) {
      if (at) break;
      const x = c.x + Math.cos(h) * d * side;
      const z = c.z - Math.sin(h) * d * side;
      if (freeAt(x, z, 0.5)) at = [x, z];
    }
    at = at || [player.pos.x, player.pos.z];
    c.state = 'napwith';
    c.napLift = pr.top;
    c.purrT = 4;
    nap = { c, spot, prop: pr.group, from: clock.total, to, t0: performance.now() };
    player.rest({ x: at[0], y: player.pos.y, z: at[1], action: 'loaf', mood: 'asleep', face: h, kind: 'sleep', line: `${c.def.name}${c.def.dog ? '趴' : '窩'}在${spot.name}，我在旁邊躺下。${spot.line}` });
    clock.fastTo(to, 40);
    if (!c.def.dog) sfx?.purr?.(4);
    napBar.innerHTML = `<span>💤</span><span><b>和${c.def.name}睡午覺</b><small class="nt"></small></span><button class="chip" data-x>醒來</button>`;
    napBar.querySelector('[data-x]').onclick = () => endNap(true);
    napBar.classList.add('show');
  }
  function napTick() {
    if (!nap) return;
    const t0 = napBar.querySelector('.nt');
    if (t0) t0.textContent = `${hhmm(clock.total)} → ${hhmm(nap.to)}`;
    const k = player.restKind();
    if (k === 'sleep') nap.lay = true;
    if (clock.total >= nap.to - 0.01) endNap(true);
    else if (nap.lay ? k !== 'sleep' : performance.now() - nap.t0 > 4000) endNap(false); // got up (moved)
  }
  function endNap(wake) {
    const n = nap;
    if (!n) return;
    nap = null;
    clock.stopFast();
    napBar.classList.remove('show');
    root.remove(n.prop);
    const c = n.c;
    c.napLift = 0;
    c.state = 'idle';
    c.t = 4;
    if (wake && player.restKind()) player.teleport(player.pos.clone());
    const slept = clock.total - n.from;
    if (slept < 20) { thoughts.say(`才躺下就起來了，${c.def.name}看了我一眼，又繼續睡。`); return; }
    const s = catSave(c);
    const f1 = s.napDay !== clock.day;
    s.napDay = clock.day;
    const e = E();
    e.naps = e.naps || [];
    const isNew = !e.naps.includes(n.spot.id);
    if (isNew) e.naps.push(n.spot.id);
    e.napCount = (e.napCount || 0) + 1;
    persist();
    needs?.bump('energy', Math.min(30, Math.round(slept / 60 * 10)));
    needs?.bump('fun', f1 ? 8 : 3);
    player.setMood('smile', 4);
    bubbles.show(c.sp, c.def.dog ? '（伸了個大懶腰）' : '喵～（伸懶腰）', bh(c), 2.5);
    thoughts.say(`睡醒了。${pick(Math.random, DREAMS)}`);
    if (isNew) setTimeout(() => thoughts.say(`午睡圖鑑多了一個地方：「${n.spot.name}」。（${e.naps.length}/${NAP_SPOTS.length}）`), 2800);
    // a thank-you now and then (only after a real nap)
    if (slept >= 50 && s.friend && Math.random() < (f1 ? 0.35 : 0.15)) {
      const g = Math.random() < 0.6 ? { kind: 'fish', n: 8 + Math.floor(Math.random() * 8) } : { kind: 'item', key: '罐罐', n: 1 };
      setTimeout(() => {
        give?.(g);
        thoughts.say(`${c.def.name}${c.def.dog ? '叼來' : '推過來'}${g.kind === 'fish' ? `${g.n} 條小魚乾` : '一個罐罐'}，好像是謝謝我陪牠睡覺。`);
      }, isNew ? 5600 : 2800);
    }
  }

  // roaming (James 2026-12-05: 「讓他們的遊走範圍加大」): from its corner it strolls a few legs along
  // the pavement and round corners, out to ~65 (a dog ~85) from home, never onto a road, then rests
  function pickLeg(c) {
    const R = c.def.dog ? 85 : 65;
    const dh = Math.hypot(c.x - c.hx, c.z - c.hz);
    for (let k = 0; k < 8; k++) {
      let a = c.heading + (Math.random() - 0.5) * (k < 4 ? 1.6 : Math.PI * 2);
      if (dh > R * 0.7 && k < 5) a = Math.atan2(c.hx - c.x, c.hz - c.z) + (Math.random() - 0.5) * 1.2;
      const L = k < 6 ? 5 + Math.random() * 12 : 2 + Math.random() * 3;
      const x = c.x + Math.sin(a) * L;
      const z = c.z + Math.cos(a) * L;
      if (Math.hypot(x - c.hx, z - c.hz) > R) continue;
      if (clearLine(c.x, c.z, x, z)) return [x, z];
    }
    return null;
  }
  const napHour = (h) => (h >= 12 && h < 15) || h >= 22 || h < 5;
  let plx = 0;
  let plz = 0;
  let pvx = 0;
  let pvz = 0;
  let pStill = 0;

  // ---- daily events ----
  const spotAt = (id) => { const s = spotById(id); return s ? [s.x, s.z] : null; };
  const REGIONS = () => [
    { key: 'home', at: [home.x, home.z], r0: 60, r1: 420, n: 3 },
    { key: 'banqiao', at: spotAt('roofStation') || lmAt(/板橋車站/), r0: 20, r1: 300, n: 1 },
    { key: 'xinzhuang', at: spotAt('gardenTemple') || lmAt(/慈祐宮/), r0: 20, r1: 300, n: 1 },
    { key: 'scu', at: spotAt('gardenSCU') || [city.route.at(-1)[0], city.route.at(-1)[1]], r0: 20, r1: 320, n: 1 },
    { key: 'sanchong', at: spotAt('gardenSanchong') || SANCHONG, r0: 20, r1: 300, n: 1, district: 'sanchong' },
    { key: 'shilin', at: spotAt('roofShilin') || [2224, -2600], r0: 20, r1: 300, n: 1, district: 'shilin' },
    { key: 'luzhou', at: spotAt('roofLuzhou') || [150, -2420], r0: 20, r1: 300, n: 1, district: 'luzhou' },
    { key: 'tamsui', at: spotAt('roofTamsui') || [-1200, -6200], r0: 20, r1: 300, n: 1, district: 'tamsui' },
    { key: 'datong', at: spotAt('roofDatong') || [1650, -1200], r0: 20, r1: 300, n: 1, district: 'datong' },
    { key: 'zhongshan', at: spotAt('roofZhongshan') || [2100, -1300], r0: 20, r1: 300, n: 1, district: 'zhongshan' },
    { key: 'yonghe', at: spotAt('roofYonghe') || [1856, 840], r0: 20, r1: 300, n: 1, district: 'yonghe' },
    { key: 'wanhua', at: spotAt('roofWanhua') || [1211, -398], r0: 20, r1: 300, n: 1, district: 'wanhua' },
    { key: 'beitou', at: spotAt('roofBeitou') || [1493, -4687], r0: 20, r1: 300, n: 1, district: 'beitou' },
    { key: 'xinyi', at: spotAt('roofXinyi') || [3834, -177], r0: 20, r1: 300, n: 1, district: 'xinyi' },
    { key: 'zhonghe', at: spotAt('roofZhonghe') || ZH, r0: 20, r1: 300, n: 1, district: 'zhonghe' },
    { key: 'xindian', at: spotAt('roofXindian') || XD, r0: 20, r1: 300, n: 1, district: 'xindian' },
    { key: 'zhongzheng', at: spotAt('roofZhongzheng') || ZZ, r0: 20, r1: 300, n: 1, district: 'zhongzheng' },
    { key: 'daan', at: spotAt('roofDaan') || DA, r0: 20, r1: 300, n: 1, district: 'daan' },
    { key: 'jingmei', at: spotAt('roof_jingmei_1') || JM, r0: 20, r1: 300, n: 1, district: 'jingmei' },
    { key: 'muzha', at: spotAt('roof_muzha_3') || MZ, r0: 20, r1: 300, n: 1, district: 'muzha' },
    { key: 'shenkeng', at: spotAt('roof_shenkeng_1') || SK, r0: 20, r1: 260, n: 1, district: 'shenkeng' },
  ];
  // sidewalk points per region, gathered once
  const walkPts = {};
  for (const rg of REGIONS()) {
    if (!rg.at) continue;
    const list = [];
    for (const r of city.roads) {
      if (r.elevated || r.bridge) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 8) continue;
        const mx = (ax + bx) / 2;
        const mz = (az + bz) / 2;
        const d = Math.hypot(mx - rg.at[0], mz - rg.at[1]);
        if (d < rg.r0 || d > rg.r1) continue;
        const ux = (bx - ax) / L;
        const uz = (bz - az) / L;
        for (const side of [-1, 1]) {
          const nx = -uz * side;
          const nz = ux * side;
          const o = r.half + 1.9;
          const x = mx + nx * o;
          const z = mz + nz * o;
          if (city.inWater(x, z) || !freeAt(x + nx * 1.2, z + nz * 1.2, 1.2)) continue;
          list.push({ x, z, nx, nz, ux, uz });
        }
      }
    }
    walkPts[rg.key] = list;
  }
  let evDay = -1;
  const events = [];
  const evRoot = new THREE.Group();
  root.add(evRoot);
  function clearEvents() {
    for (const ev of events) for (const it of ev.items) { const k = world.interactables.indexOf(it); if (k >= 0) world.interactables.splice(k, 1); }
    events.length = 0;
    evRoot.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    evRoot.clear();
  }
  const doneEv = (id) => E().events.done.includes(id);
  const markEv = (id) => { const e = E(); if (!e.events.done.includes(id)) e.events.done.push(id); persist(); };
  function makeEvents(day) {
    clearEvents();
    evDay = day;
    const e = E();
    if (e.events.day !== day) { e.events = { day, done: [] }; persist(); }
    for (const rg of REGIONS()) {
      const pts = walkPts[rg.key];
      if (!pts?.length || (rg.district && !gate.open(rg.district))) continue;
      const r = mulberry(day * 7919 + rg.key.length * 131 + Math.round(rg.r1));
      const kinds = rg.key === 'home' ? ['cart', 'busker', 'lost'] : [pick(r, ['cart', 'busker', 'lost'])];
      const taken = [];
      kinds.forEach((kind, k) => {
        let p = null;
        for (let tries = 0; tries < 20 && !p; tries++) {
          const q = pts[Math.floor(r() * pts.length)];
          if (taken.some((t) => Math.hypot(t.x - q.x, t.z - q.z) < 40)) continue;
          p = q;
        }
        if (!p) return;
        taken.push(p);
        const id = `${rg.key}${k}`;
        if (kind === 'cart') events.push(makeCart(id, p, pick(r, SNACKS), r));
        else if (kind === 'busker') events.push(makeBusker(id, p, pick(r, BUSKERS), r));
        else events.push(makeLost(id, p, pick(r, LOST), r));
      });
    }
    for (const ev of events) world.interactables.push(...ev.items);
  }
  const place = (g, p) => { g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(-p.nx, -p.nz); evRoot.add(g); };
  function makeCart(id, p, snack, r) {
    const g = new THREE.Group();
    place(g, p);
    box(g, 3, 1.5, 1.6, 0, 0.5, 0, '#c0504d');
    box(g, 3.2, 0.12, 1.8, 0, 2.0, 0, '#e9e2cf');
    for (const x of [-1.1, 1.1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12), toon('#2f3036')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.45, 0.85); g.add(w); }
    box(g, 0.1, 3.4, 0.1, 1.3, 2.1, -0.6, '#8a8f96');
    const umb = new THREE.Mesh(new THREE.ConeGeometry(2.4, 0.9, 8), toon(['#f2c230', '#3f86d8', '#e08a2a'][Math.floor(r() * 3)]));
    umb.position.set(1.3, 5.7, -0.6);
    g.add(umb);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshBasicMaterial({ map: makeTex(snack.name, '#7a3a2a') }));
    sign.position.set(0, 1.4, 0.81);
    g.add(sign);
    const v = makePerson(r, false);
    v.group.position.set(0, 0, -1.6);
    g.add(v.group);
    g.updateMatrixWorld(true);
    const front = new THREE.Vector3(0, 0, 2.2).applyMatrix4(g.matrixWorld);
    const vsp = { x: p.x, z: p.z };
    let bought = 0;
    const item = {
      name: `ev_${id}`, x: front.x, z: front.z, y: 0, r: 3.2,
      get label() { return `買${snack.name}（${snack.price} 條）`; },
      run: () => {
        if ((save.data.fish || 0) < snack.price) { thoughts.say(`小魚乾不夠……${snack.name}好香。`); return; }
        save.addFish(-snack.price);
        needs?.bump('food', snack.food);
        needs?.bump('fun', snack.fun);
        player.setMood('smile', 2);
        bought++;
        bubbles.show(vsp, bought > 1 ? '再一份！小心燙喔。' : '來，小貓咪的份！', 5, 2);
        thoughts.say(`${snack.name}！熱熱的，好好吃。`);
        markEv(id);
      },
    };
    return { id, kind: 'cart', name: snack.name, x: p.x, z: p.z, g, items: [item], intro: `那邊有${snack.name}的攤子！好香。`, said: false };
  }
  function makeBusker(id, p, b, r) {
    const g = new THREE.Group();
    place(g, p);
    const v = makePerson(r, false);
    v.group.position.set(0, 0, -0.4);
    g.add(v.group);
    if (b.prop === 'guitar') { box(g, 0.9, 1.6, 0.3, 0.3, 1.6, 0.5, '#b8733a'); box(g, 0.15, 1.2, 0.1, 0.3, 3.2, 0.5, '#5a3a2a'); }
    if (b.prop === 'violin') { box(g, 0.5, 0.9, 0.2, 0.6, 3.1, 0.3, '#8a4a2a'); box(g, 0.05, 1.4, 0.05, 0.2, 3.4, 0.6, '#d8cdb8'); }
    if (b.prop === 'sax') { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 1.8, 10), toon('#e0b030')); s.position.set(0.3, 2.4, 0.6); s.rotation.x = 0.3; g.add(s); }
    if (b.prop === 'bubbles') for (let k = 0; k < 7; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.25 + (k % 3) * 0.12, 10, 8), new THREE.MeshLambertMaterial({ color: '#cfe8f6', transparent: true, opacity: 0.45 })); s.position.set(-1.5 + k * 0.5, 3 + (k % 3) * 0.7, 1 + (k % 2)); s.userData.float = k; g.add(s); }
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.3, 12), toon('#3b3e46'));
    hat.position.set(-0.9, 0.15, 1.1);
    g.add(hat);
    const notes = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeTex('♪ ♫', 'rgba(0,0,0,0)', '#3f86d8', 128, 64), transparent: true, depthWrite: false }));
    notes.scale.set(1.8, 0.9, 1);
    notes.position.set(0.4, 5.2, 0);
    g.add(notes);
    g.updateMatrixWorld(true);
    const front = new THREE.Vector3(0, 0, 2.4).applyMatrix4(g.matrixWorld);
    const vsp = { x: p.x, z: p.z };
    let listened = false;
    let tipped = false;
    const item = {
      name: `ev_${id}`, x: front.x, z: front.z, y: 0, r: 3.4,
      get label() { return !listened ? `聽${b.name}表演` : tipped ? `再聽一下` : '打賞 1 條小魚乾'; },
      run: () => {
        if (!listened) {
          listened = true;
          needs?.bump('fun', 12);
          player.setMood('smile', 4);
          bubbles.show(vsp, b.line, 5, 3);
          thoughts.say(b.prop === 'bubbles' ? '泡泡！好想撲……忍住，我是大貓了。' : '好好聽。尾巴忍不住跟著打拍子。');
          markEv(id);
          return;
        }
        if (!tipped && (save.data.fish || 0) >= 1) {
          tipped = true;
          save.addFish(-1);
          needs?.bump('fun', 8);
          player.setMood('smile', 4);
          // a little something back (James 2026-12-05): the first time from each kind goes in the 圖鑑
          const e = E();
          e.gifts = e.gifts || [];
          const first = !e.gifts.includes(b.prop);
          if (first) e.gifts.push(b.prop);
          persist();
          save.addItem(b.gift.name, 1);
          bubbles.show(vsp, b.gift.thanks, 5, 3);
          thoughts.say(`放了一條小魚乾在帽子裡，收到${b.gift.name}！${first ? '' : '又一個，可以送人。'}`);
          return;
        }
        needs?.bump('fun', 2);
        player.setMood('smile', 2);
        thoughts.say('再聽一首就走。');
      },
    };
    return { id, kind: 'busker', name: b.name, x: p.x, z: p.z, g, notes, items: [item], intro: `好像有人在表演，是${b.name}。`, said: false };
  }
  function makeLost(id, p, l, r) {
    const g = new THREE.Group();
    // the thing on the pavement, a little way along from where its owner is looking
    const thing = new THREE.Group();
    thing.position.set(p.x + p.ux * 9, 0, p.z + p.uz * 9);
    evRoot.add(thing);
    box(thing, 0.7, 0.25, 0.5, 0, 0, 0, l.color);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.05, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.8 }));
    glow.position.y = 0.05;
    thing.add(glow);
    place(g, p);
    const owner = makePerson(r, false);
    g.add(owner.group);
    const osp = { x: p.x, z: p.z };
    let carrying = doneEv(id);
    let returned = doneEv(id);
    thing.visible = !carrying;
    if (returned) g.visible = false;
    const pickItem = {
      name: `ev_${id}_pick`, x: thing.position.x, z: thing.position.z, y: 0, r: 2.6,
      label: `撿起${l.name}`,
      enabled: () => !carrying && !returned,
      run: () => {
        carrying = true;
        thing.visible = false;
        thoughts.say(`有人掉了${l.name}。旁邊那個人好像在找東西……`);
      },
    };
    const giveItem = {
      name: `ev_${id}_give`, x: p.x, z: p.z, y: 0, r: 3.2,
      get label() { return carrying ? `把${l.name}還給他` : '（他好像在找東西）'; },
      enabled: () => !returned,
      run: () => {
        if (!carrying) { bubbles.show(osp, `我的${l.name}掉在哪裡了……`, 5, 2.5); return; }
        returned = true;
        const fish = 3 + Math.floor(Math.random() * 6);
        save.addFish(fish);
        needs?.bump('fun', 10);
        player.setMood('smile', 4);
        bubbles.show(osp, l.thanks, 5, 3.5);
        thoughts.say(`他一直說謝謝，還塞了 ${fish} 條小魚乾給我。做好事心情真好。`);
        markEv(id);
        setTimeout(() => { g.visible = false; }, 4000);
      },
    };
    return { id, kind: 'lost', name: l.name, x: p.x, z: p.z, g, thing, glow, owner, items: [pickItem, giveItem], intro: `那個人在地上找來找去……掉了什麼嗎？`, said: returned };
  }

  // ---- every frame ----
  let t = 0;
  let checkT = 0;
  const hooks = { onFind: null, onFriend: null };
  // ---- 街貓送回收物來 (James 2026-12-05: 街貓好感度足夠後，會將回收送到小咪家門口並按門鈴) ----
  // A friend visited on BOND_TO_VISIT different days (cats and 街犬 alike) may, at most once a day
  // and about every other day, bring 1–3 recyclables to the 三合院's front, by the mailbox. If 小咪 is
  // home the doorbell rings and the friend waits a while by the parcel; either way the parcel stays
  // until it's taken (one at a time). Recyclables are worth 1–3 條 each at 高市長's draw, so it's a
  // small surprise, not an income.
  // save.data.explore.doorstep = { id, items: { name: n }, day } while one waits; visitDay: the last day
  const BRING = [['瓶蓋', 3], ['寶特瓶', 3], ['紙箱', 2], ['彈珠', 2], ['樹枝', 2], ['落葉', 2], ['毛線球', 1]];
  const hf = world.homeFrame;
  const doorAt = hf ? hf.at(-5, hf.front - 1) : null;
  const doorRoot = new THREE.Group();
  scene.add(doorRoot);
  let parcel = null;
  let visitor = null; // { c, m, t }
  let visitAt = null; // the minute of today's visit, if one is due
  let toldParcel = false;
  const bondedFriends = () => cats.filter((c) => openFor(c.def) && catSave(c).friend && (catSave(c).bond || 0) >= BOND_TO_VISIT);
  function showParcel() {
    if (parcel || !doorAt) return;
    parcel = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), toon('#c9a26b'));
    b.position.y = 0.3;
    b.castShadow = true;
    parcel.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), toon('#e0533a'));
    cap.position.set(0.15, 0.63, 0.1);
    parcel.add(cap);
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8), new THREE.MeshLambertMaterial({ color: '#cfe8ef', transparent: true, opacity: 0.8 }));
    bottle.position.set(-0.2, 0.7, 0);
    bottle.rotation.z = 0.5;
    parcel.add(bottle);
    parcel.position.set(doorAt[0], 0, doorAt[1]);
    doorRoot.add(parcel);
  }
  function hideParcel() { if (parcel) { doorRoot.remove(parcel); parcel = null; } }
  function deliver(force = false) {
    const e = E();
    if (!doorAt || e.doorstep) return null;
    const pool = bondedFriends();
    if (!pool.length) return null;
    const c = pool[Math.floor(Math.random() * pool.length)];
    const items = {};
    const kinds = 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < kinds; k++) { const [name, max] = BRING[Math.floor(Math.random() * BRING.length)]; items[name] = Math.min(max, (items[name] || 0) + 1 + Math.floor(Math.random() * 2)); }
    let total = Object.values(items).reduce((a, b2) => a + b2, 0);
    while (total > 3) { const k = Object.keys(items).find((q) => items[q] > 1) || Object.keys(items)[0]; items[k]--; if (!items[k]) delete items[k]; total--; }
    e.doorstep = { id: c.def.id, items, day: clock.day };
    e.visitDay = clock.day;
    persist();
    showParcel();
    toldParcel = false;
    // 小咪 at home (indoors there, or around the 三合院): the doorbell, and the friend waiting by the parcel
    const p = player.pos;
    const near = Math.hypot(p.x - doorAt[0], p.z - doorAt[1]) < 90 || (force !== 'away' && world.isFlat?.(p) && lastIndoors);
    if (near) {
      sfx?.doorbell?.();
      const m = makeStray(c.def);
      const a = Math.atan2(-hf.n[0], -hf.n[1]);
      m.group.position.set(doorAt[0] + hf.u[0] * 1.2, 0, doorAt[1] + hf.u[1] * 1.2);
      m.group.rotation.y = a;
      doorRoot.add(m.group);
      visitor = { c, m, t: 45 };
      bubbles.show({ x: m.group.position.x, z: m.group.position.z }, said(c).love, bh(c), 3);
      thoughts.say(`叮咚！有人按門鈴……是${c.def.name}！牠在門口放了東西。`);
      toldParcel = true;
    }
    return c;
  }
  function doorstepUpdate(dt) {
    const e = E();
    if (e.doorstep && !parcel) showParcel();
    if (visitor) {
      visitor.t -= dt;
      const m = visitor.m;
      m.tail.rotation.z = Math.sin(t * 3) * 0.5;
      if (visitor.t <= 0) { doorRoot.remove(m.group); visitor = null; }
    }
    if (!doorAt) return;
    // today's visit: decided once a day; about every other day there is one, sometime 09:00–19:00
    if (visitAt?.day !== clock.day) visitAt = { day: clock.day, min: e.visitDay === clock.day || Math.random() > 0.5 ? null : (9 + Math.random() * 10) * 60 };
    const mins = clock.dayMin;
    if (visitAt.min != null && !e.doorstep && mins >= visitAt.min) { visitAt.min = null; deliver(); }
    // coming home to a parcel nobody saw arrive
    if (e.doorstep && !toldParcel) {
      const p = player.pos;
      if (Math.hypot(p.x - doorAt[0], p.z - doorAt[1]) < 25) {
        toldParcel = true;
        const c = cats.find((q) => q.def.id === e.doorstep.id);
        thoughts.say(`門口有一個小紙箱……${c ? `是${c.def.name}送來的` : '是街貓朋友送來的'}！`);
      }
    }
  }
  let lastIndoors = false;
  if (doorAt) {
    world.interactables.push({
      name: 'doorstepGift', x: doorAt[0], z: doorAt[1], y: 0, r: 2.6,
      enabled: () => !!E().doorstep,
      get label() { const d = E().doorstep; const c = d && cats.find((q) => q.def.id === d.id); return `收下${c ? c.def.name : '街貓朋友'}送來的東西`; },
      run: () => {
        const e = E();
        const d = e.doorstep;
        if (!d) return;
        for (const [name, k] of Object.entries(d.items)) save.addItem(name, k);
        delete e.doorstep;
        persist();
        hideParcel();
        const c = cats.find((q) => q.def.id === d.id);
        if (visitor) bubbles.show({ x: visitor.m.group.position.x, z: visitor.m.group.position.z }, c?.def.dog ? '汪！' : '喵～', c?.def.dog ? 2.7 : 1.9, 2);
        player.setMood('smile', 3);
        needs?.bump('fun', 5);
        thoughts.say(`${c ? c.def.name : '街貓朋友'}送來${Object.entries(d.items).map(([n2, k]) => `${n2} ${k} 個`).join('、')}。是回收物！可以拿給高市長。`);
      },
    });
  }

  let rideNow = null; // where the passenger sits while 小咪 drives or rides (main.js), else null
  function update(dt, { indoors, ride = null }) {
    rideNow = ride;
    t += dt;
    if (clock.day !== evDay) makeEvents(clock.day);
    if (E().drops?.day !== clock.day) rollLoot();
    lastIndoors = indoors;
    doorstepUpdate(dt);
    napTick();
    root.visible = !indoors;
    if (indoors) {
      if (petOf) closePet();
      for (const c of cats) if (c.walk) endWalk(c, 'home');
      return;
    }
    const p = player.pos;
    if (dt > 0) {
      const k = Math.min(1, dt * 4);
      pvx += ((p.x - plx) / dt - pvx) * k;
      pvz += ((p.z - plz) / dt - pvz) * k;
      pStill = Math.hypot(p.x - plx, p.z - plz) < dt * 0.4 ? pStill + dt : 0;
    }
    plx = p.x;
    plz = p.z;
    if (petOf && Math.hypot(petOf.x - p.x, petOf.z - p.z) > 6) closePet();
    checkT -= dt;
    if (checkT <= 0) {
      checkT = 0.25;
      for (const sp of spots) if (!sp.found() && sp.inside(p)) discover(sp);
      for (const ev of events) {
        if (ev.said) continue;
        if (Math.hypot(ev.x - p.x, ev.z - p.z) < 28) { ev.said = true; if (!doneEv(ev.id)) thoughts.say(ev.intro); }
      }
    }
    for (const ev of events) {
      if (Math.abs(ev.x - p.x) > 120 || Math.abs(ev.z - p.z) > 120) continue;
      if (ev.notes) { ev.notes.position.y = 5.2 + Math.sin(t * 2) * 0.25; ev.notes.material.opacity = 0.6 + Math.sin(t * 3) * 0.3; }
      if (ev.glow) ev.glow.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
      if (ev.kind === 'lost' && ev.g.visible) ev.owner.group.rotation.y = Math.sin(t * 0.9) * 1.2;
      if (ev.kind === 'busker') ev.g.children.forEach((o) => { if (o.userData.float != null) o.position.y = 3 + ((t * 0.6 + o.userData.float * 0.4) % 3); });
    }
    for (const c of cats) updateCat(c, dt, p);
    for (const m of Object.values(lootMesh)) if (m.visible && Math.abs(m.position.x - p.x) < 120 && Math.abs(m.position.z - p.z) < 120) { m.rotation.y += dt * 0.8; m.userData.glow.scale.setScalar(1 + Math.sin(t * 3) * 0.15); }
  }
  function updateCat(c, dt, p) {
    // 一起上車 (James 2026-12-05: 「如果有動物跟隨小咪的話 騎車會是雙載狀態 開車會跟著一起上車」): the friend
    // out on a walk hops on the back of the scooter, or into the passenger seat, and hops off again with her
    if (c.walk && rideNow && c.m) {
      if (!c.riding) {
        if (Math.hypot(p.x - c.x, p.z - c.z) > 60) { endWalk(c, 'far'); return; }
        c.riding = true;
        c.walkFar = true;
        hideToys(c);
        c.state = 'follow';
        bubbles.show(c.sp, c.def.dog ? '汪！' : '喵！', bh(c), 1.5);
        const line = rideNow.moto ? `${c.def.name}跳上機車後座坐好了。雙載出發！` : `${c.def.name}跳進副駕駛座，把頭靠在窗邊。`;
        setTimeout(() => thoughts.say(line), 2600); // after 小咪's own line on getting in
      }
      const g = c.m.group;
      c.x = rideNow.x;
      c.z = rideNow.z;
      c.heading = rideNow.h;
      c.sp.x = c.x;
      c.sp.z = c.z;
      c.lowK = 1;
      g.visible = true;
      g.position.set(c.x, rideNow.y - 0.32 * (c.def.dog ? 0.6 : 1), c.z);
      g.rotation.y = c.heading;
      c.m.legs.forEach((l) => { l.rotation.x = 0; });
      c.m.tail.rotation.z = Math.sin(t * 2) * 0.3;
      c.m.head.rotation.x = 0;
      c.m.head.rotation.y = Math.sin(t * 0.7) * 0.4;
      return;
    }
    if (c.riding) {
      c.riding = false;
      // off again beside 小咪, still out on the walk
      for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
        const x = p.x + Math.sin(c.heading + a) * 1.6;
        const z = p.z + Math.cos(c.heading + a) * 1.6;
        if (!city.inWater(x, z)) { c.x = x; c.z = z; break; }
      }
      if (c.walk) thoughts.say(`${c.def.name}也跟著跳下來了。`);
    }
    const far = Math.abs(c.x - p.x) > 200 || Math.abs(c.z - p.z) > 200 || !openFor(c.def);
    if (!far && !c.m) { c.m = makeStray(c.def); root.add(c.m.group); c.m.group.position.set(c.x, 0, c.z); c.lowK = 0; } // built on first sight
    if (c.m) c.m.group.visible = !far;
    if ((far || !c.m) && c.state !== 'lead') {
      if (c.walk) endWalk(c, 'far');
      hideToys(c);
      c.x = c.hx; c.z = c.hz; c.state = 'idle';
      return;
    }
    const s = catSave(c);
    const dP = Math.hypot(p.x - c.x, p.z - c.z);
    const homeD = Math.hypot(c.x - c.hx, c.z - c.hz);
    const outside = player.pos.y < 2 && !world.isFlat?.(p);
    let tx = c.x;
    let tz = c.z;
    let speed = 0;
    c.t -= dt;
    c.pose = null; // 'low' lying down, 'sniff' nose to the ground, 'groom', 'brush' (chin up)
    c.hop = 0;
    if (c.walk && (!outside || dP > 60 || (!c.walkFar && homeD > 350))) endWalk(c, 'far');
    if (c.state === 'lead') {
      const goal = c.path[c.pi];
      if (dP > 16) {
        // wait for 小咪, looking back
        c.waitT += dt;
        face(c, p.x, p.z);
        if (c.waitT > 1.5 && c.waitT < 1.5 + dt * 1.5) bubbles.show(c.sp, said(c).wait, bh(c), 1.6);
        if (dP > 70) { c.state = 'idle'; c.lead = null; thoughts.say(`${c.def.name}等不到我，自己走掉了。下次再找牠帶路。`); }
      } else {
        c.waitT = 0;
        if (lf.c === c) { const last = lf.crumbs[lf.crumbs.length - 1]; if (!last || Math.hypot(last.x - c.x, last.z - c.z) > 1.5) lf.crumbs.push({ x: c.x, z: c.z }); }
        tx = goal.x;
        tz = goal.z;
        speed = dP < 6 ? 7.5 : 5.5;
        if (Math.hypot(goal.x - c.x, goal.z - c.z) < 1.2) {
          c.pi++;
          if (c.pi >= c.path.length) {
            const sp = c.lead;
            c.state = 'arrived';
            c.t = 25;
            c.lead = null;
            bubbles.show(c.sp, said(c).here, bh(c), 2.5);
            thoughts.say(sp.def.kind === 'roof' ? (c.def.dog ? `${c.def.name}對著屋角的箱子一直叫……箱子、冷氣機，好像可以一路跳上屋頂！` : `${c.def.name}跳上箱子，又跳上冷氣機……原來可以爬上屋頂！`) : `${c.def.name}停下來了。這裡是……`);
          }
        }
      }
    } else if (c.state === 'eat') {
      if (c.t <= 0) c.state = 'idle';
    } else if (c.state === 'brush') {
      c.pose = 'brush';
      if (c.t <= 0) { c.state = 'idle'; c.t = 3; }
    } else if (c.state === 'pounce') {
      // the wand swings and bobs; the cat tracks it and springs when it dips low
      const sw = Math.sin(t * 2.3) * 0.9;
      wand.position.set(c.toyAt[0] + c.toyPx * sw, 0.35 + Math.abs(Math.sin(t * 3.1)) * 1.1, c.toyAt[1] + c.toyPz * sw);
      face(c, wand.position.x, wand.position.z);
      c.hop = wand.position.y < 0.75 ? Math.max(0, Math.sin(t * 9)) * 0.55 : 0;
      c.pose = wand.position.y < 0.75 ? null : 'crouch';
      if (c.t <= 0 || dP > 8) {
        wand.visible = false;
        c.state = 'idle';
        c.t = 3;
        if (dP <= 8) {
          needs?.bump('fun', c.first ? 12 : 4);
          player.setMood('smile', 3);
          bubbles.show(c.sp, '喵嗚～（抓到了！）', bh(c), 2);
          thoughts.say(`${c.def.name}終於抓到羽毛，抱著猛踢。玩得好開心。`);
        }
      }
    } else if (c.state === 'fetch') {
      const F = c.fetch;
      if (dP > 40) { ball.visible = false; c.state = 'idle'; c.t = 2; }
      else if (F.ph === 'fly') {
        F.k += dt / 0.9;
        const k = Math.min(1, F.k);
        ball.position.set(F.fx + (F.tx - F.fx) * k, 1 + Math.sin(Math.PI * k) * 3 - k * 0.78, F.fz + (F.tz - F.fz) * k);
        tx = F.tx; tz = F.tz; speed = k > 0.25 ? 9 : 0;
        if (k >= 1) F.ph = 'get';
      } else if (F.ph === 'get') {
        tx = F.tx; tz = F.tz; speed = 9;
        if (Math.hypot(F.tx - c.x, F.tz - c.z) < 0.9) F.ph = 'back';
      } else {
        tx = p.x; tz = p.z; speed = 7.5;
        ball.position.set(c.x + Math.sin(c.heading) * 1.05, 0.95, c.z + Math.cos(c.heading) * 1.05);
        if (dP < 2.2) {
          ball.position.set(c.x + Math.sin(c.heading) * 1.3, 0.22, c.z + Math.cos(c.heading) * 1.3);
          setTimeout(() => { if (c.state !== 'fetch') ball.visible = false; }, 1500);
          c.state = 'idle';
          c.t = 3;
          face(c, p.x, p.z);
          needs?.bump('fun', F.first ? 12 : 4);
          player.setMood('smile', 3);
          sfx?.woof?.(2);
          bubbles.show(c.sp, '汪汪！（再丟一次！）', bh(c), 2);
          thoughts.say(`${c.def.name}把球叼回來，放在我腳邊，尾巴搖得好用力。`);
        }
      }
    } else if (c.state === 'napwith') {
      c.pose = 'low';
      c.purrT -= dt;
      if (c.purrT <= 0) { c.purrT = 9 + Math.random() * 6; bubbles.show(c.sp, c.def.dog ? '（呼……呼……）' : '呼嚕……zzZ', bh(c), 2); }
      if (!nap || nap.c !== c) { c.state = 'idle'; c.t = 2; }
    } else if (c.state === 'sitwith') {
      c.pose = 'low';
      c.purrT -= dt;
      if (c.purrT <= 0) { c.purrT = 8 + Math.random() * 6; bubbles.show(c.sp, c.def.dog ? '（打了個大呵欠）' : '呼嚕……', bh(c), 2); if (!c.def.dog) sfx?.purr?.(3); }
      if (c.t <= 0 && (!player.restKind() || dP > 3)) { c.state = 'idle'; c.t = 2; }
    } else if (outside && (c.walk || s.friend && !satisfied(c) && dP < 22 && homeD < 120)) {
      // a friend trots after 小咪 (on a walk: anywhere, until it's too far from home), and doesn't
      // just trail behind: it stops to sniff, runs ahead, a dog circles, and when she stops it lies down beside her
      c.state = 'follow';
      c.antT = (c.antT ?? 4) - dt;
      if (c.antT <= 0) {
        c.antT = 5 + Math.random() * 6;
        const r = Math.random();
        c.ant = r < 0.3 ? 'sniff' : r < 0.55 ? 'ahead' : r < 0.72 && c.def.dog ? 'circle' : null;
        c.antD = c.ant === 'sniff' ? 1.8 : 2.6;
      }
      if (c.ant) { c.antD -= dt; if (c.antD <= 0) c.ant = null; }
      const pv = Math.hypot(pvx, pvz);
      if (pStill > 2 && dP < 5) { c.pose = 'low'; }
      else if (pStill > 0.6 && dP < 4.5) { face(c, p.x, p.z); }
      else if (c.ant === 'sniff' && dP < 12) { c.pose = 'sniff'; }
      else if (c.ant === 'ahead' && pv > 1.5) { tx = p.x + (pvx / pv) * 5; tz = p.z + (pvz / pv) * 5; speed = 9.5; }
      else if (c.ant === 'circle' && dP < 8) { const a = t * 2.4; tx = p.x + Math.sin(a) * 3; tz = p.z + Math.cos(a) * 3; speed = 7; }
      else if (dP > 3.5) { tx = p.x; tz = p.z; speed = Math.min(9.5, dP * 1.4); }
    } else {
      if (c.state === 'follow' || c.state === 'arrived' && c.t <= 0) c.state = 'home';
      if (c.state === 'home') {
        tx = c.hx;
        tz = c.hz;
        speed = 4;
        if (homeD < 1.5) c.state = 'idle';
        if (homeD > 60 && dP > 40) { c.x = c.hx; c.z = c.hz; c.state = 'idle'; }
      } else if (c.state === 'nap') {
        c.pose = 'low';
        if (c.t <= 0) { c.state = 'idle'; c.t = 2; }
      } else if (c.state === 'idle' || c.state === 'stroll') {
        if (c.state === 'idle' && dP < 8 && satisfied(c)) {
          // move off a little way, away from 小咪
          const away = Math.atan2(c.x - p.x, c.z - p.z);
          for (let k = 0; k < 10; k++) {
            const a = away + (Math.random() - 0.5) * (k < 6 ? 1.2 : 2.6);
            const L = 10 + Math.random() * 6;
            const x = c.x + Math.sin(a) * L;
            const z = c.z + Math.cos(a) * L;
            if (clearLine(c.x, c.z, x, z)) { c.state = 'stroll'; c.tx = x; c.tz = z; c.legs = 1; c.t = 20; break; }
          }
          if (c.state === 'idle') { const leg = pickLeg(c); if (leg) { c.state = 'stroll'; [c.tx, c.tz] = leg; c.legs = 2; c.t = 20; } }
        }
        if (c.t <= 0) {
          const r = Math.random();
          const napP = napHour(clock.dayMin / 60) ? 0.4 : 0.1;
          const leg = r >= napP && r < napP + 0.55 ? pickLeg(c) : null;
          if (r < napP) { c.state = 'nap'; c.t = 15 + Math.random() * 30; }
          else if (leg) { c.state = 'stroll'; [c.tx, c.tz] = leg; c.legs = 1 + Math.floor(Math.random() * 4); c.t = 25; }
          else { c.state = 'idle'; c.t = 3 + Math.random() * 5; c.groom = Math.random() < 0.5; }
        }
        if (c.state === 'stroll') {
          tx = c.tx;
          tz = c.tz;
          speed = c.def.dog ? 3 : 2.4;
          if (Math.hypot(tx - c.x, tz - c.z) < 0.5) {
            const leg = --c.legs > 0 ? pickLeg(c) : null;
            if (leg) [c.tx, c.tz] = leg;
            else { c.state = 'idle'; c.t = 2 + Math.random() * 5; c.groom = Math.random() < 0.5; }
          }
        } else {
          if (c.groom) c.pose = 'groom';
          if (dP < 5) face(c, p.x, p.z);
        }
      }
    }
    if (speed > 0) {
      const dx = tx - c.x;
      const dz = tz - c.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const step = Math.min(d, speed * dt);
        const nx = c.x + (dx / d) * step;
        const nz = c.z + (dz / d) * step;
        // keep off the road: only a friend right at 小咪's side crosses with her; going home or
        // leading the way may cross; everyone else waits at the kerb
        const mayCross = c.state === 'lead' || c.state === 'home' || c.state === 'follow' && dP < 10;
        if (!mayCross && city.roadAt(nx, nz, 0) && !city.roadAt(c.x, c.z, 0)) {
          speed = 0;
          if (c.state === 'stroll') { c.state = 'idle'; c.t = 1 + Math.random() * 2; }
        } else {
          c.x = nx;
          c.z = nz;
          if (c.walk) c.walkD = (c.walkD || 0) + step;
        }
        const want = Math.atan2(dx, dz);
        c.heading += Math.atan2(Math.sin(want - c.heading), Math.cos(want - c.heading)) * Math.min(1, dt * 10);
      } else speed = 0;
    }
    c.speed += ((speed > 0 ? speed : 0) - c.speed) * Math.min(1, dt * 8);
    const low = c.pose === 'low';
    c.lowK += ((low ? 1 : 0) - c.lowK) * Math.min(1, dt * 4);
    const g = c.m.group;
    g.position.set(c.x, -0.32 * c.lowK + c.hop + (c.napLift || 0), c.z);
    g.rotation.y = c.heading;
    c.sp.x = c.x;
    c.sp.z = c.z;
    // legs, tail, head; lying down tucks the legs under (below the pavement) and curls the tail
    const swing = c.speed > 0.3 ? Math.sin(t * (6 + c.speed)) * 0.6 : 0;
    c.m.legs.forEach((l, k) => { l.rotation.x = k === 0 || k === 3 ? swing : -swing; });
    const happy = c.state === 'follow' || c.state === 'lead' || c.state === 'brush' || c.state === 'fetch' || c.state === 'pounce';
    c.m.tail.rotation.z = Math.sin(t * (c.def.dog && happy ? 9 : 2) + c.hx) * (c.state === 'nap' ? 0.1 : 0.4);
    c.m.tail.rotation.x = happy ? -0.15 : low ? -1.1 : -0.5;
    const hx = c.state === 'eat' ? 0.6 + Math.sin(t * 8) * 0.1
      : c.pose === 'sniff' ? 0.7 + Math.sin(t * 6) * 0.08
      : c.pose === 'brush' ? -0.35 + Math.sin(t * 3) * 0.05
      : c.pose === 'crouch' ? -0.2
      : c.state === 'nap' || c.state === 'napwith' ? 0.45 : 0;
    c.m.head.rotation.x += (hx - c.m.head.rotation.x) * Math.min(1, dt * 8);
    c.m.head.rotation.y = c.pose === 'groom' ? Math.sin(t * 2.5) * 0.6 : c.pose === 'brush' ? Math.sin(t * 1.7) * 0.25 : 0;
    c.m.body.position.y = c.pose === 'crouch' ? 0.62 : c.state === 'idle' && c.speed < 0.2 ? 0.68 : 0.75;
    c.m.body.scale.y = c.state === 'nap' || c.state === 'napwith' ? 0.75 * (1 + Math.sin(t * 1.6) * 0.03) : 0.75;
  }

  return {
    update, hooks, spots, cats, gate, leadFollow,
    // the map: found secret places and today's events
    places: () => [
      ...spots.filter((s) => s.found()).map((s) => ({ name: s.def.name, x: s.x, z: s.z, kind: 'park', major: false })),
      ...events.filter((ev) => !doneEv(ev.id) || ev.kind !== 'lost').map((ev) => ({ name: ev.kind === 'cart' ? `今日小攤：${ev.name}` : ev.kind === 'busker' ? `街頭表演：${ev.name}` : `有人掉了${ev.name}`, x: ev.x, z: ev.z, kind: 'food', major: false })),
    ],
    get found() { return E().spots.length; },
    get friends() { return Object.values(E().cats).filter((s) => s.friend).length; },
    // 管家 (James 2026-12-06, keeper.js): the housekeeper drops by the friends living nearest the
    // family's home (at most `max`, within `r`) and spends a while with each, which deepens the bond
    // as a visit from 小咪 does (one a day: a friend he saw today is 'done' for today, as after hers).
    nearFriends(x, z, max = 10, r = 400, fresh = false) {
      return cats.filter((c) => openFor(c.def) && catSave(c).friend && !(fresh && catSave(c).bondDay === clock.day) && Math.hypot(c.hx - x, c.hz - z) < r)
        .sort((a, b) => Math.hypot(a.hx - x, a.hz - z) - Math.hypot(b.hx - x, b.hz - z)).slice(0, max);
    },
    keeperVisit(x, z, max = 10, r = 400) {
      const out = [];
      for (const c of this.nearFriends(x, z, max, r, true)) {
        const s = catSave(c);
        s.bondDay = clock.day;
        s.bond = (s.bond || 0) + 1;
        out.push({ name: c.def.name, dog: !!c.def.dog, bond: s.bond, visits: s.bond === BOND_TO_VISIT });
      }
      if (out.length) persist();
      return out;
    },
    debug: {
      tp: (id) => { const s = spotById(id); return s ? { ...s.entry, inside: s.def.kind } : null; },
      feed: (id, n = 3) => { const c = cats.find((q) => q.def.id === id); const s = catSave(c); s.fed = n; s.friend = n >= feedsNeeded(); s.day = 0; persist(); return c; },
      cat: (id) => cats.find((q) => q.def.id === id),
      nap: () => (nap ? { id: nap.c.def.id, spot: nap.spot.id, to: nap.to } : null),
      napWith: (id, to) => startNap(cats.find((q) => q.def.id === id), to),
      events: () => events.map((e) => ({ id: e.id, kind: e.kind, name: e.name, x: e.x, z: e.z })),
      newDay: () => makeEvents(clock.day),
      deliver: (away) => deliver(away ? 'away' : true),
      loot: (id, k, n = 1) => { const e = E(); e.drops = e.drops?.day === clock.day ? e.drops : { day: clock.day, at: {} }; e.drops.at[id] = { k, n }; persist(); syncLoot(); return spotById(id)?.lootAt; },
    },
  };
}
